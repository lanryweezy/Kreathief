import { v4 as uuidv4 } from '../utils/uuid';
import type { Gradient, GroupLayer, ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';
import type { GradientFill } from '../types/design';
import type { ClipPathDefinition, CreativeObjectMetadata, Matrix2D, TransformMetadata } from '../types/creativeIr';
import { IDENTITY_MATRIX, buildTransformMetadata, multiplyMatrix, svgToDesignNodes } from '../utils/svgIngest';
import { ensureReadableColorOnBg, getHexContrastRatio } from './designCompositionEngine';
import { buildDesignIntentGraph, type DesignIntentGraph } from './designIntentGraph';
import { matchBestStudioFont } from '../utils/fontMatching';

export interface SvgCompileOptions {
  /** Clean redundant anchor points on vector paths. Default true. */
  cleanPaths?: boolean;
  /** Deterministically heal WCAG AA (< 4.5:1) failing text fills in <1ms locally. Default true. */
  autoHealWcag?: boolean;
  /** Fallback artboard background hex when no full-bleed background <rect> is present. Default '#0A0A0C'. */
  fallbackBackgroundHex?: string;
  /** Promote a full-bleed bottom <rect> into `backgroundColor` instead of a movable rectangle layer. Default false. */
  extractFullBleedBackground?: boolean;
  /** Preserve semantic <g> containers as real Kreathief GroupLayers with parent/child links. Default true. */
  preserveGroups?: boolean;
  /** Optional provenance tag attached to compiled layers. */
  modelId?: string;
  /** Safety limit on SVG bytes. */
  maxBytes?: number;
  /** Safety limit on element count. */
  maxElements?: number;
}

export interface CompiledSvgStats {
  totalLayers: number;
  textCount: number;
  shapeCount: number;
  imageCount: number;
  groupCount: number;
  wcagHealedCount: number;
  openPathCount: number;
  sourceViewBox: { width: number; height: number };
}

export interface CompiledSvgDocument {
  layers: Layer[];
  detectedBackgroundColor: string;
  transformsById: Record<string, TransformMetadata>;
  clipPaths: Record<string, ClipPathDefinition>;
  clipPathRefsById: Record<string, string>;
  objectsById: Record<string, CreativeObjectMetadata>;
  intentGraph: DesignIntentGraph;
  warnings: string[];
  stats: CompiledSvgStats;
}

const KNOWN_STUDIO_FONTS = new Set([
  'inter',
  'playfair display',
  'cormorant garamond',
  'lora',
  'bebas neue',
  'oswald',
  'syne',
  'space grotesk',
  'montserrat',
  'poppins',
  'dm sans',
  'roboto',
  'jetbrains mono',
]);

function resolveFontFromStack(stack?: string[], primary?: string): string {
  const candidates = Array.isArray(stack) && stack.length > 0 ? stack : primary ? [primary] : ['Inter'];
  // 1. Prefer first candidate that matches a known studio Google Font directly or via pattern
  for (const raw of candidates) {
    const clean = raw.trim().replace(/^["']|["']$/g, '');
    if (!clean || /^(sans-serif|serif|monospace|cursive|fantasy|system-ui)$/i.test(clean)) {
      continue;
    }
    const matched = matchBestStudioFont(clean);
    if (KNOWN_STUDIO_FONTS.has(matched.toLowerCase())) {
      return matched;
    }
  }
  // 2. Fallback to generic family hint in stack
  for (const raw of candidates) {
    const lower = raw.trim().toLowerCase();
    if (lower === 'serif') {
      return 'Playfair Display';
    }
    if (lower === 'monospace') {
      return 'JetBrains Mono';
    }
    if (lower === 'sans-serif' || lower === 'system-ui') {
      return 'Inter';
    }
  }
  return matchBestStudioFont(candidates[0]);
}

function toLayerGradient(fill: GradientFill): Gradient {
  return {
    enabled: true,
    type: fill.type,
    angle: fill.angle ?? 135,
    colors: fill.stops.map((s) => ({
      color: s.color,
      position: Math.max(0, Math.min(100, Math.round(s.offset * 100))),
    })),
  };
}

function isHexLike(color: unknown): color is string {
  return typeof color === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.trim());
}

/**
 * Universal SVG Compiler 2.0:
 * Compiles any W3C SVG document (Nano Banana 3 `svg-layering`, Qwen3.7/LLM SVG, Recraft vectors,
 * or uploaded `.svg` artwork) directly into native Kreathief `Artboard.layers`, preserving:
 *  - Authoritative 2D affine transforms (`Matrix2D` localMatrix + worldMatrix)
 *  - Nested `<g>` hierarchy (`GroupLayer` + `groupId`, opacity, mix-blend-mode)
 *  - Explicit `<clipPath>` definitions (`userSpaceOnUse` and `objectBoundingBox`)
 *  - Explicit SVG `Z/z` path closure metadata for CMYK prepress
 *  - Font fallback resolution + deterministic <1ms WCAG AA contrast healing
 *  - Semantic `DesignIntentGraph`
 */
export function compileSvgToKreathiefLayers(
  svgSource: string,
  targetWidth: number,
  targetHeight: number,
  options: SvgCompileOptions = {}
): CompiledSvgDocument {
  const {
    cleanPaths = true,
    autoHealWcag = true,
    fallbackBackgroundHex = '#0A0A0C',
    extractFullBleedBackground = false,
    preserveGroups = true,
    modelId = 'nano-banana-3-svg',
    maxBytes,
    maxElements,
  } = options;

  const parsed = svgToDesignNodes(svgSource, {
    clean: cleanPaths,
    idPrefix: 'nb3svg',
    ...(maxBytes !== undefined ? { maxBytes } : {}),
    ...(maxElements !== undefined ? { maxElements } : {}),
  });

  const srcW = parsed.viewBox.width > 0 ? parsed.viewBox.width : parsed.width || targetWidth;
  const srcH = parsed.viewBox.height > 0 ? parsed.viewBox.height : parsed.height || targetHeight;
  const scaleX = targetWidth / srcW;
  const scaleY = targetHeight / srcH;
  const fontScale = Math.min(scaleX, scaleY);
  const viewBoxToArtboard: Matrix2D = [scaleX, 0, 0, scaleY, -parsed.viewBox.x * scaleX, -parsed.viewBox.y * scaleY];

  let detectedBackgroundColor = fallbackBackgroundHex;
  const solidRectBgs: Array<{ x: number; y: number; width: number; height: number; hex: string }> = [];

  for (let i = 0; i < parsed.nodes.length; i++) {
    const n = parsed.nodes[i];
    if (n.type === 'rect' && isHexLike(n.fill)) {
      const box = {
        x: (n.x - parsed.viewBox.x) * scaleX,
        y: (n.y - parsed.viewBox.y) * scaleY,
        width: n.width * scaleX,
        height: n.height * scaleY,
        hex: n.fill,
      };
      solidRectBgs.push(box);
      if (i === 0 && n.width >= srcW * 0.9 && n.height >= srcH * 0.9) {
        detectedBackgroundColor = n.fill;
      }
    }
  }

  const transformsById: Record<string, TransformMetadata> = {};
  const clipPathRefsById: Record<string, string> = {};
  const objectsById: Record<string, CreativeObjectMetadata> = {};

  // Build GroupLayer shells for non-empty SVG <g> records when preserveGroups is enabled
  const svgGroupToLayerId = new Map<string, string>();
  const groupLayerMap = new Map<string, GroupLayer>();

  if (preserveGroups && parsed.groups.length > 0) {
    const nonEmptyGroupIds = new Set<string>();
    for (const g of parsed.groups) {
      if (g.childNodeIds.length > 0 || g.childGroupIds.length > 0) {
        nonEmptyGroupIds.add(g.id);
      }
    }
    for (const g of parsed.groups) {
      if (!nonEmptyGroupIds.has(g.id)) {
        continue;
      }
      const layerId = uuidv4();
      svgGroupToLayerId.set(g.id, layerId);
      const scaledTransform = buildTransformMetadata(
        g.transform.localMatrix,
        multiplyMatrix(viewBoxToArtboard, IDENTITY_MATRIX)
      );
      const worldScaled = multiplyMatrix(viewBoxToArtboard, g.transform.worldMatrix);
      transformsById[layerId] = {
        ...scaledTransform,
        localMatrix: g.transform.localMatrix,
        worldMatrix: worldScaled,
      };
      if (g.clipPathRef) {
        clipPathRefsById[layerId] = g.clipPathRef;
      }
      const grpLayer: GroupLayer = {
        id: layerId,
        name: g.svgId || `Group ${svgGroupToLayerId.size}`,
        type: 'group',
        x: 0,
        y: 0,
        width: targetWidth,
        height: targetHeight,
        rotation: g.transform.rotationDeg || 0,
        opacity: g.opacity,
        locked: false,
        visible: true,
        ...(g.blendMode ? { blendMode: g.blendMode } : {}),
        children: [],
        aiProvenance: {
          source: 'generated',
          modelId,
        },
      };
      groupLayerMap.set(g.id, grpLayer);
      objectsById[layerId] = {
        layerId,
        editability: 'native',
        ...(g.svgId ? { sourceGroupId: g.svgId } : {}),
        provenance: { source: 'generated', modelId },
      };
    }

    // Link nested GroupLayer parent/child relationships
    for (const g of parsed.groups) {
      const grpLayer = groupLayerMap.get(g.id);
      if (!grpLayer || !g.parentGroupId) {
        continue;
      }
      const parentLayerId = svgGroupToLayerId.get(g.parentGroupId);
      const parentGrp = groupLayerMap.get(g.parentGroupId);
      if (parentLayerId && parentGrp) {
        grpLayer.groupId = parentLayerId;
        parentGrp.children.push(grpLayer.id);
      }
    }
  }

  const leafLayers: Layer[] = [];
  let textCount = 0;
  let shapeCount = 0;
  let imageCount = 0;
  let wcagHealedCount = 0;
  let openPathCount = 0;

  for (let i = 0; i < parsed.nodes.length; i++) {
    const node = parsed.nodes[i];
    if (
      extractFullBleedBackground &&
      i === 0 &&
      node.type === 'rect' &&
      isHexLike(node.fill) &&
      node.width >= srcW * 0.92 &&
      node.height >= srcH * 0.92
    ) {
      continue;
    }

    const x = Math.round((node.x - parsed.viewBox.x) * scaleX);
    const y = Math.round((node.y - parsed.viewBox.y) * scaleY);
    const width = Math.max(4, Math.round(node.width * scaleX));
    const height = Math.max(4, Math.round(node.height * scaleY));
    const opacity = typeof node.opacity === 'number' && Number.isFinite(node.opacity) ? node.opacity : 1;
    const rotation = typeof node.rotation === 'number' && Number.isFinite(node.rotation) ? node.rotation : 0;
    const parentGroupLayerId = node.parentId ? svgGroupToLayerId.get(node.parentId) : undefined;
    const parentGroupLayer = node.parentId ? groupLayerMap.get(node.parentId) : undefined;

    const rawMeta: TransformMetadata | undefined = node.transformMeta;
    const layerId = uuidv4();
    const worldScaled = rawMeta
      ? multiplyMatrix(viewBoxToArtboard, rawMeta.worldMatrix)
      : multiplyMatrix(viewBoxToArtboard, IDENTITY_MATRIX);
    transformsById[layerId] = rawMeta
      ? { ...rawMeta, worldMatrix: worldScaled }
      : buildTransformMetadata(IDENTITY_MATRIX, viewBoxToArtboard);

    if (typeof node.clipPathRef === 'string' && node.clipPathRef) {
      clipPathRefsById[layerId] = node.clipPathRef;
    }

    const attachGroupLink = (l: Layer) => {
      if (parentGroupLayerId && parentGroupLayer) {
        l.groupId = parentGroupLayerId;
        parentGroupLayer.children.push(l.id);
      }
    };

    if (node.type === 'image' && node.imageUrl) {
      const flipX = Boolean(rawMeta && typeof rawMeta.scaleX === 'number' && rawMeta.scaleX < 0);
      const flipY = Boolean(rawMeta && typeof rawMeta.scaleY === 'number' && rawMeta.scaleY < 0);
      const imgLayer: ImageLayer = {
        id: layerId,
        name: node.name || `SVG Raster Plate ${imageCount + 1}`,
        type: 'image',
        src: node.imageUrl,
        x,
        y,
        width,
        height,
        rotation,
        opacity,
        locked: false,
        visible: true,
        flipX,
        flipY,
        ...(node.blendMode ? { blendMode: node.blendMode } : {}),
        aiProvenance: {
          source: 'generated',
          modelId,
        },
      };
      attachGroupLink(imgLayer);
      leafLayers.push(imgLayer);
      objectsById[layerId] = {
        layerId,
        editability: 'raster_only',
        ...(parentGroupLayerId ? { sourceGroupId: parentGroupLayerId } : {}),
        provenance: { source: 'generated', modelId },
      };
      imageCount++;
      continue;
    }

    if (node.type === 'text' && node.text) {
      const rawFill = typeof node.fill === 'string' && node.fill ? node.fill : '#FFFFFF';
      const normalizedFill = isHexLike(rawFill) ? rawFill : '#FFFFFF';

      const cx = x + width / 2;
      const cy = y + height / 2;
      let localBg = detectedBackgroundColor;
      for (const rect of solidRectBgs) {
        if (cx >= rect.x && cx <= rect.x + rect.width && cy >= rect.y && cy <= rect.y + rect.height) {
          localBg = rect.hex;
        }
      }

      const fontSize = Math.max(10, Math.round((node.fontSize || 24) * fontScale));
      const minRatio = fontSize >= 36 ? 3.0 : 4.5;
      let finalColor = normalizedFill;
      if (autoHealWcag && isHexLike(localBg)) {
        if (getHexContrastRatio(normalizedFill, localBg) < minRatio) {
          finalColor = ensureReadableColorOnBg(normalizedFill, localBg, '#FAFAFA', '#0A0A0C', minRatio);
          if (finalColor.toLowerCase() !== normalizedFill.toLowerCase()) {
            wcagHealedCount++;
          }
        }
      }

      const align =
        node.textAlign === 'center' || node.textAlign === 'right' || node.textAlign === 'justify'
          ? node.textAlign
          : 'left';
      const fontStack: string[] = Array.isArray(node.fontFallbackStack)
        ? node.fontFallbackStack
        : [node.fontFamily || 'Inter'];
      const resolvedFont = resolveFontFromStack(fontStack, node.fontFamily);

      const textLayer: TextLayer = {
        id: layerId,
        name: node.text.split('\n')[0].slice(0, 28) || `Text ${textCount + 1}`,
        type: 'text',
        text: node.text,
        x,
        y,
        width: Math.max(width, fontSize * 2),
        height: Math.max(height, Math.round(fontSize * 1.25)),
        rotation,
        opacity,
        locked: false,
        visible: true,
        ...(node.blendMode ? { blendMode: node.blendMode } : {}),
        fontSize,
        fontFamily: resolvedFont,
        fontWeight: String(node.fontWeight || '600'),
        fontStyle: node.fontStyle === 'italic' ? 'italic' : 'normal',
        textDecoration: 'none',
        color: finalColor,
        textAlign: align,
        letterSpacing: Math.round((Number(node.letterSpacing) || 0) * fontScale * 10) / 10,
        lineHeight: 1.2,
        textTransform: 'none',
        aiProvenance: {
          source: 'generated',
          modelId,
        },
      };
      attachGroupLink(textLayer);
      leafLayers.push(textLayer);
      objectsById[layerId] = {
        layerId,
        editability: 'native',
        ...(parentGroupLayerId ? { sourceGroupId: parentGroupLayerId } : {}),
        fontFallbackStack: fontStack,
        provenance: { source: 'generated', modelId },
      };
      textCount++;
      continue;
    }

    // Vector shapes: rect | ellipse | path
    const isGrad = typeof node.fill === 'object' && node.fill !== null && 'stops' in node.fill;
    const isOutlineOnly = node.fill === 'none';
    const solidColor = isOutlineOnly
      ? 'transparent'
      : typeof node.fill === 'string' && node.fill
        ? node.fill
        : isGrad
          ? (node.fill as GradientFill).stops[0]?.color || '#7C3AED'
          : '#7C3AED';

    const shapeType = node.type === 'rect' ? 'rectangle' : node.type === 'ellipse' ? 'circle' : 'path';
    const flipX = Boolean(rawMeta && typeof rawMeta.scaleX === 'number' && rawMeta.scaleX < 0);
    const flipY = Boolean(rawMeta && typeof rawMeta.scaleY === 'number' && rawMeta.scaleY < 0);
    const isClosedPath = shapeType === 'path' ? Boolean(node.isClosedPath) : true;
    if (shapeType === 'path' && !isClosedPath) {
      openPathCount++;
    }

    const shapeLayer: ShapeLayer = {
      id: layerId,
      name: node.name || `Vector ${shapeType} ${shapeCount + 1}`,
      type: shapeType,
      x,
      y,
      width,
      height,
      rotation,
      opacity,
      locked: false,
      visible: true,
      ...(node.blendMode ? { blendMode: node.blendMode } : {}),
      ...(flipX ? { flipX: true } : {}),
      ...(flipY ? { flipY: true } : {}),
      color: solidColor,
      cornerRadius: node.cornerRadius ? Math.round(node.cornerRadius * fontScale) : 0,
      ...(isGrad ? { gradient: toLayerGradient(node.fill as GradientFill) } : {}),
      ...(shapeType === 'path' && node.pathData
        ? {
            pathData: node.pathData,
            viewBox: `${node.x} ${node.y} ${Math.max(1, node.width)} ${Math.max(1, node.height)}`,
          }
        : {}),
      ...(node.stroke
        ? {
            stroke: {
              color: node.stroke,
              width: Math.max(1, Math.round((node.strokeWidth || 1) * fontScale)),
              opacity: 1,
            },
          }
        : {}),
      aiProvenance: {
        source: 'generated',
        modelId,
      },
    };
    attachGroupLink(shapeLayer);
    leafLayers.push(shapeLayer);
    objectsById[layerId] = {
      layerId,
      editability: 'native',
      ...(parentGroupLayerId ? { sourceGroupId: parentGroupLayerId } : {}),
      prepress: { isClosedPath },
      provenance: { source: 'generated', modelId },
    };
    shapeCount++;
  }

  // Compute tight bounding boxes for populated GroupLayers and prune empty shells
  const populatedGroups: GroupLayer[] = [];
  const layerById = new Map<string, Layer>();
  for (const l of leafLayers) {
    layerById.set(l.id, l);
  }
  const allGroupsOrdered = Array.from(groupLayerMap.values());
  for (const g of allGroupsOrdered) {
    layerById.set(g.id, g);
  }
  // Bottom-up bbox aggregation
  for (let idx = allGroupsOrdered.length - 1; idx >= 0; idx--) {
    const grp = allGroupsOrdered[idx];
    const validChildren = grp.children.filter((cid) => layerById.has(cid));
    grp.children = validChildren;
    if (validChildren.length === 0) {
      layerById.delete(grp.id);
      delete transformsById[grp.id];
      delete objectsById[grp.id];
      continue;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const cid of validChildren) {
      const c = layerById.get(cid);
      if (!c) {
        continue;
      }
      if (c.x < minX) {
        minX = c.x;
      }
      if (c.y < minY) {
        minY = c.y;
      }
      if (c.x + c.width > maxX) {
        maxX = c.x + c.width;
      }
      if (c.y + c.height > maxY) {
        maxY = c.y + c.height;
      }
    }
    if (Number.isFinite(minX)) {
      grp.x = Math.round(minX);
      grp.y = Math.round(minY);
      grp.width = Math.max(4, Math.round(maxX - minX));
      grp.height = Math.max(4, Math.round(maxY - minY));
    }
    populatedGroups.push(grp);
  }
  populatedGroups.reverse();
  const populatedGroupById = new Map(populatedGroups.map((g) => [g.id, g]));
  const emittedGroupIds = new Set<string>();
  const layers: Layer[] = [];

  const ensureGroupAncestorsEmitted = (groupId?: string) => {
    if (!groupId || emittedGroupIds.has(groupId)) {
      return;
    }
    const grp = populatedGroupById.get(groupId);
    if (!grp) {
      return;
    }
    if (grp.groupId) {
      ensureGroupAncestorsEmitted(grp.groupId);
    }
    emittedGroupIds.add(grp.id);
    layers.push(grp);
  };

  for (const leaf of leafLayers) {
    ensureGroupAncestorsEmitted(leaf.groupId);
    layers.push(leaf);
  }
  const intentGraph = buildDesignIntentGraph(layers, { width: targetWidth, height: targetHeight });

  return {
    layers,
    detectedBackgroundColor,
    transformsById,
    clipPaths: parsed.clipPaths,
    clipPathRefsById,
    objectsById,
    intentGraph,
    warnings: parsed.warnings,
    stats: {
      totalLayers: layers.length,
      textCount,
      shapeCount,
      imageCount,
      groupCount: populatedGroups.length,
      wcagHealedCount,
      openPathCount,
      sourceViewBox: { width: srcW, height: srcH },
    },
  };
}
