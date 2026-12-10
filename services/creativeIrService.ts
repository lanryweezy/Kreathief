import type {
  Artboard,
  BrandKit,
  GroupLayer,
  ImageLayer,
  Layer,
  SemanticLayerRole,
  ShapeLayer,
  TextLayer,
} from '../types';
import type {
  ArtboardSyncProjection,
  ClipPathDefinition,
  CreativeDocumentBundle,
  CreativeDocumentIR,
  CreativeDocumentOperation,
  CreativeMetadata,
  CreativeObjectMetadata,
  DocumentOperationResult,
  KcibScoreBreakdown,
  Matrix2D,
  TransformMetadata,
} from '../types/creativeIr';
import { IDENTITY_MATRIX, buildTransformMetadata, hasExplicitClosePath } from '../utils/svgIngest';
import { buildDesignIntentGraph, type DesignIntentGraph } from './designIntentGraph';
import { compileSvgToKreathiefLayers, type SvgCompileOptions } from './svgDocumentCompiler';

export interface ArtboardToIrOptions {
  brandKit?: BrandKit | null;
  protectedRoles?: SemanticLayerRole[];
  transformsById?: Record<string, TransformMetadata>;
  clipPaths?: Record<string, ClipPathDefinition>;
  clipPathRefsById?: Record<string, string>;
}

export interface SvgToIrOptions extends SvgCompileOptions {
  artboardId?: string;
  name?: string;
  brandKit?: BrandKit | null;
  protectedRoles?: SemanticLayerRole[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isIdentityMatrix(m: Matrix2D): boolean {
  return (
    Math.abs(m[0] - 1) < 1e-6 &&
    Math.abs(m[1]) < 1e-6 &&
    Math.abs(m[2]) < 1e-6 &&
    Math.abs(m[3] - 1) < 1e-6 &&
    Math.abs(m[4]) < 1e-6 &&
    Math.abs(m[5]) < 1e-6
  );
}

/**
 * Projects an existing Kreathief `Artboard` into the cleanly separated three-part bundle:
 *  - `ir`: authoritative document structure
 *  - `intentGraph`: semantic roles, hierarchy, and protected locks
 *  - `metadata`: editability, prepress, provenance, and metrics
 */
export function artboardToCreativeIR(artboard: Artboard, options: ArtboardToIrOptions = {}): CreativeDocumentBundle {
  const layers = artboard.layers.map((l) => ({ ...l }));
  const intentGraph = buildDesignIntentGraph(
    layers,
    { width: artboard.width, height: artboard.height },
    {
      protectedRoles: options.protectedRoles,
    }
  );

  const transformsById: Record<string, TransformMetadata> = { ...(options.transformsById || {}) };
  const objectsById: Record<string, CreativeObjectMetadata> = {};
  let textCount = 0;
  let shapeCount = 0;
  let imageCount = 0;
  let groupCount = 0;
  let openPathCount = 0;

  for (const layer of layers) {
    if (!transformsById[layer.id]) {
      const rad = ((layer.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const local: Matrix2D = [cos, sin, -sin, cos, layer.x || 0, layer.y || 0];
      transformsById[layer.id] = buildTransformMetadata(local, IDENTITY_MATRIX);
    }

    const isGroup = layer.type === 'group';
    const isImage = layer.type === 'image';
    const isText = layer.type === 'text';
    if (isGroup) {
      groupCount++;
    } else if (isImage) {
      imageCount++;
    } else if (isText) {
      textCount++;
    } else {
      shapeCount++;
    }

    let isClosedPath: boolean | undefined;
    if (layer.type === 'path') {
      isClosedPath = hasExplicitClosePath((layer as ShapeLayer).pathData || '');
      if (!isClosedPath) {
        openPathCount++;
      }
    }

    objectsById[layer.id] = {
      layerId: layer.id,
      editability: isImage ? 'raster_only' : 'native',
      ...(layer.groupId ? { sourceGroupId: layer.groupId } : {}),
      ...(isClosedPath !== undefined ? { prepress: { isClosedPath } } : {}),
      ...(layer.aiProvenance
        ? {
            provenance: {
              source: layer.aiProvenance.source,
              modelId: layer.aiProvenance.modelId,
              prompt: layer.aiProvenance.prompt,
            },
          }
        : {}),
    };
  }

  const leafTotal = Math.max(1, textCount + shapeCount + imageCount);
  const nativeEditableRatio = Math.round(((textCount + shapeCount) / leafTotal) * 1000) / 1000;

  const ir: CreativeDocumentIR = {
    version: '2.0',
    artboardId: artboard.id,
    name: artboard.name || 'Untitled Artboard',
    canvas: {
      width: artboard.width,
      height: artboard.height,
      backgroundColor: artboard.backgroundColor || '#0A0A0C',
    },
    layers,
    transformsById,
    clipPaths: { ...(options.clipPaths || {}) },
    clipPathRefsById: { ...(options.clipPathRefsById || {}) },
    ...(options.brandKit?.id ? { brandKitId: options.brandKit.id } : {}),
  };

  const metadata: CreativeMetadata = {
    objectsById,
    warnings: [],
    metrics: {
      totalLayers: layers.length,
      nativeEditableRatio,
      textCount,
      shapeCount,
      imageCount,
      groupCount,
      wcagHealedCount: 0,
      openPathCount,
    },
  };

  return { ir, intentGraph, metadata };
}

/**
 * Compiles any W3C SVG string (NB3 svg-layering, Qwen3.7/LLM SVG, Recraft, uploaded .svg)
 * into the separated `{ ir, intentGraph, metadata }` bundle.
 */
export function svgToCreativeIR(
  svgSource: string,
  targetWidth: number,
  targetHeight: number,
  options: SvgToIrOptions = {}
): CreativeDocumentBundle {
  const compiled = compileSvgToKreathiefLayers(svgSource, targetWidth, targetHeight, options);
  const intentGraph = options.protectedRoles?.length
    ? buildDesignIntentGraph(
        compiled.layers,
        { width: targetWidth, height: targetHeight },
        {
          protectedRoles: options.protectedRoles,
        }
      )
    : compiled.intentGraph;

  const leafTotal = Math.max(1, compiled.stats.textCount + compiled.stats.shapeCount + compiled.stats.imageCount);
  const nativeEditableRatio =
    Math.round(((compiled.stats.textCount + compiled.stats.shapeCount) / leafTotal) * 1000) / 1000;

  const ir: CreativeDocumentIR = {
    version: '2.0',
    artboardId: options.artboardId || 'artboard-svg',
    name: options.name || 'Compiled SVG Document',
    canvas: {
      width: targetWidth,
      height: targetHeight,
      backgroundColor: compiled.detectedBackgroundColor,
    },
    layers: compiled.layers,
    transformsById: compiled.transformsById,
    clipPaths: compiled.clipPaths,
    clipPathRefsById: compiled.clipPathRefsById,
    ...(options.brandKit?.id ? { brandKitId: options.brandKit.id } : {}),
  };

  const metadata: CreativeMetadata = {
    objectsById: compiled.objectsById,
    warnings: compiled.warnings,
    metrics: {
      totalLayers: compiled.stats.totalLayers,
      nativeEditableRatio,
      textCount: compiled.stats.textCount,
      shapeCount: compiled.stats.shapeCount,
      imageCount: compiled.stats.imageCount,
      groupCount: compiled.stats.groupCount,
      wcagHealedCount: compiled.stats.wcagHealedCount,
      openPathCount: compiled.stats.openPathCount,
    },
  };

  return { ir, intentGraph, metadata };
}

/**
 * Projects a CreativeDocumentIR onto an Artboard patch for Zustand store updates / Undo batching.
 */
export function projectIRToArtboard(ir: CreativeDocumentIR): ArtboardSyncProjection {
  const layers = ir.layers.map((l) => ({ ...l }));
  return {
    layers,
    artboardPatch: {
      width: ir.canvas.width,
      height: ir.canvas.height,
      backgroundColor: ir.canvas.backgroundColor,
      layers,
    },
  };
}

// ---------------------------------------------------------------------------
// Centralized Protected-Role Document Operation Dispatcher (Unbypassable)
// ---------------------------------------------------------------------------

function isLayerProtected(layerId: string, ir: CreativeDocumentIR, intentGraph: DesignIntentGraph): boolean {
  const layer = ir.layers.find((l) => l.id === layerId);
  if (layer?.locked) {
    return true;
  }
  const intentNode = intentGraph.nodes.find((n) => n.layerId === layerId);
  if (intentNode?.protected_) {
    return true;
  }
  // If a parent group is protected, its children are also protected from destructive ops
  if (layer?.groupId) {
    return isLayerProtected(layer.groupId, ir, intentGraph);
  }
  return false;
}

/**
 * Authoritative operation gate for AI agents and programmatic document edits.
 * Every operation (`update_layer`, `update_by_role`, `delete_layer`, `reorder_layer`, `restyle_layer`)
 * checks `DesignIntentGraph.nodes[].protected_` and `layer.locked` BEFORE mutating.
 */
export function applyDocumentOperation(
  ir: CreativeDocumentIR,
  intentGraph: DesignIntentGraph,
  op: CreativeDocumentOperation
): DocumentOperationResult {
  if (op.type === 'update_layer') {
    if (isLayerProtected(op.layerId, ir, intentGraph)) {
      return {
        applied: false,
        blockedByProtection: true,
        blockedLayerIds: [op.layerId],
        reason: `Layer "${op.layerId}" is protected and cannot be modified by update_layer.`,
        ir,
      };
    }
    const idx = ir.layers.findIndex((l) => l.id === op.layerId);
    if (idx === -1) {
      return { applied: false, blockedByProtection: false, blockedLayerIds: [], reason: 'Layer not found.', ir };
    }
    const nextLayers = ir.layers.map((l) => (l.id === op.layerId ? ({ ...l, ...op.patch, id: l.id } as Layer) : l));
    return { applied: true, blockedByProtection: false, blockedLayerIds: [], ir: { ...ir, layers: nextLayers } };
  }

  if (op.type === 'update_by_role') {
    const targets = intentGraph.nodes.filter((n) => n.role === op.role);
    if (targets.length === 0) {
      return {
        applied: false,
        blockedByProtection: false,
        blockedLayerIds: [],
        reason: `No layers matched semantic role "${op.role}".`,
        ir,
      };
    }
    const blocked = targets.filter((t) => isLayerProtected(t.layerId, ir, intentGraph)).map((t) => t.layerId);
    if (blocked.length > 0) {
      return {
        applied: false,
        blockedByProtection: true,
        blockedLayerIds: blocked,
        reason: `Role "${op.role}" includes protected layer(s): ${blocked.join(', ')}.`,
        ir,
      };
    }
    const targetSet = new Set(targets.map((t) => t.layerId));
    const nextLayers = ir.layers.map((l) => (targetSet.has(l.id) ? ({ ...l, ...op.patch, id: l.id } as Layer) : l));
    return { applied: true, blockedByProtection: false, blockedLayerIds: [], ir: { ...ir, layers: nextLayers } };
  }

  if (op.type === 'delete_layer') {
    if (isLayerProtected(op.layerId, ir, intentGraph)) {
      return {
        applied: false,
        blockedByProtection: true,
        blockedLayerIds: [op.layerId],
        reason: `Layer "${op.layerId}" is protected and cannot be deleted.`,
        ir,
      };
    }
    const exists = ir.layers.some((l) => l.id === op.layerId);
    if (!exists) {
      return { applied: false, blockedByProtection: false, blockedLayerIds: [], reason: 'Layer not found.', ir };
    }
    const nextLayers = ir.layers
      .filter((l) => l.id !== op.layerId)
      .map((l) =>
        l.type === 'group'
          ? ({ ...l, children: (l as GroupLayer).children.filter((cid) => cid !== op.layerId) } as GroupLayer)
          : l
      );
    return { applied: true, blockedByProtection: false, blockedLayerIds: [], ir: { ...ir, layers: nextLayers } };
  }

  if (op.type === 'reorder_layer') {
    if (isLayerProtected(op.layerId, ir, intentGraph)) {
      return {
        applied: false,
        blockedByProtection: true,
        blockedLayerIds: [op.layerId],
        reason: `Layer "${op.layerId}" is protected and cannot be reordered.`,
        ir,
      };
    }
    const fromIdx = ir.layers.findIndex((l) => l.id === op.layerId);
    if (fromIdx === -1) {
      return { applied: false, blockedByProtection: false, blockedLayerIds: [], reason: 'Layer not found.', ir };
    }
    const clampedTo = Math.max(0, Math.min(ir.layers.length - 1, Math.round(op.toIndex)));
    const nextLayers = [...ir.layers];
    const [moved] = nextLayers.splice(fromIdx, 1);
    nextLayers.splice(clampedTo, 0, moved);
    return { applied: true, blockedByProtection: false, blockedLayerIds: [], ir: { ...ir, layers: nextLayers } };
  }

  if (op.type === 'restyle_layer') {
    if (isLayerProtected(op.layerId, ir, intentGraph)) {
      return {
        applied: false,
        blockedByProtection: true,
        blockedLayerIds: [op.layerId],
        reason: `Layer "${op.layerId}" is protected and cannot be restyled.`,
        ir,
      };
    }
    const idx = ir.layers.findIndex((l) => l.id === op.layerId);
    if (idx === -1) {
      return { applied: false, blockedByProtection: false, blockedLayerIds: [], reason: 'Layer not found.', ir };
    }
    const nextLayers = ir.layers.map((l) => {
      if (l.id !== op.layerId) {
        return l;
      }
      const patch: Record<string, unknown> = {};
      if (op.opacity !== undefined) {
        patch.opacity = op.opacity;
      }
      if (op.color !== undefined && (l.type === 'text' || (l.type !== 'image' && l.type !== 'group'))) {
        patch.color = op.color;
      }
      if (op.fontFamily !== undefined && l.type === 'text') {
        patch.fontFamily = op.fontFamily;
      }
      return { ...l, ...patch } as Layer;
    });
    return { applied: true, blockedByProtection: false, blockedLayerIds: [], ir: { ...ir, layers: nextLayers } };
  }

  return { applied: false, blockedByProtection: false, blockedLayerIds: [], reason: 'Unsupported operation.', ir };
}

// ---------------------------------------------------------------------------
// Round-Trip Serializer: CreativeDocumentIR -> W3C SVG
// ---------------------------------------------------------------------------

function serializeClipPath(cp: ClipPathDefinition): string {
  const shapesXml = cp.shapes
    .map((s) => {
      if (s.kind === 'rect') {
        return `<rect x="${s.x ?? 0}" y="${s.y ?? 0}" width="${s.width ?? 0}" height="${s.height ?? 0}"${s.rx ? ` rx="${s.rx}"` : ''} />`;
      }
      if (s.kind === 'circle') {
        return `<circle cx="${s.cx ?? 0}" cy="${s.cy ?? 0}" r="${s.r ?? 0}" />`;
      }
      if (s.kind === 'ellipse') {
        return `<ellipse cx="${s.cx ?? 0}" cy="${s.cy ?? 0}" rx="${s.rx ?? 0}" ry="${s.ry ?? 0}" />`;
      }
      if (s.kind === 'path' && s.pathData) {
        return `<path d="${escapeXml(s.pathData)}" />`;
      }
      if (s.kind === 'polygon' && s.points) {
        return `<polygon points="${escapeXml(s.points)}" />`;
      }
      return '';
    })
    .filter(Boolean)
    .join('');
  return `<clipPath id="${escapeXml(cp.id)}" clipPathUnits="${cp.units}">${shapesXml}</clipPath>`;
}

/**
 * Serializes a CreativeDocumentIR back to clean W3C SVG (preserving `<clipPath>` definitions,
 * nested `<g>` hierarchy with opacity & blendMode, shapes, live `<text>`, and `<image>` plates).
 */
export function creativeIRToSvg(ir: CreativeDocumentIR): string {
  const clipDefs = Object.values(ir.clipPaths).map(serializeClipPath).join('');
  const defsBlock = clipDefs ? `<defs>${clipDefs}</defs>` : '';

  const layerById = new Map<string, Layer>();
  for (const l of ir.layers) {
    layerById.set(l.id, l);
  }

  const renderLayer = (layer: Layer): string => {
    if (!layer.visible) {
      return '';
    }
    const clipId = ir.clipPathRefsById[layer.id];
    const clipAttr = clipId ? ` clip-path="url(#${escapeXml(clipId)})"` : '';
    const opAttr = layer.opacity !== undefined && layer.opacity < 1 ? ` opacity="${layer.opacity}"` : '';
    const styleAttr = layer.blendMode ? ` style="mix-blend-mode:${escapeXml(layer.blendMode)}"` : '';

    const rotAttr =
      layer.type !== 'group' && layer.type !== 'path' && Math.abs(layer.rotation || 0) > 0.01
        ? ` transform="rotate(${layer.rotation} ${Math.round((layer.x + layer.width / 2) * 100) / 100} ${Math.round((layer.y + layer.height / 2) * 100) / 100})"`
        : '';

    if (layer.type === 'group') {
      const grp = layer as GroupLayer;
      const inner = grp.children
        .map((cid) => layerById.get(cid))
        .filter((c): c is Layer => Boolean(c))
        .map(renderLayer)
        .join('');
      return `<g id="${escapeXml(grp.name || grp.id)}"${opAttr}${styleAttr}${clipAttr}>${inner}</g>`;
    }

    if (layer.type === 'image') {
      const img = layer as ImageLayer;
      return `<image id="${escapeXml(img.name || img.id)}" href="${escapeXml(img.src)}" x="${img.x}" y="${img.y}" width="${img.width}" height="${img.height}"${rotAttr}${opAttr}${styleAttr}${clipAttr} />`;
    }

    if (layer.type === 'text') {
      const txt = layer as TextLayer;
      const anchor = txt.textAlign === 'center' ? 'middle' : txt.textAlign === 'right' ? 'end' : 'start';
      const tx = anchor === 'middle' ? txt.x + txt.width / 2 : anchor === 'end' ? txt.x + txt.width : txt.x;
      const ty = Math.round(txt.y + txt.fontSize * 0.85);
      const lines = (txt.text || '').split('\n');
      const inner =
        lines.length > 1
          ? lines
              .map(
                (line, i) =>
                  `<tspan x="${tx}"${i > 0 ? ` dy="${Math.round(txt.fontSize * 1.2)}"` : ''}>${escapeXml(line)}</tspan>`
              )
              .join('')
          : escapeXml(txt.text || '');
      return `<text id="${escapeXml(txt.name || txt.id)}" x="${tx}" y="${ty}" fill="${escapeXml(txt.color)}" font-family="${escapeXml(txt.fontFamily)}" font-size="${txt.fontSize}" font-weight="${escapeXml(txt.fontWeight)}" text-anchor="${anchor}"${rotAttr}${opAttr}${styleAttr}${clipAttr}>${inner}</text>`;
    }

    const shape = layer as ShapeLayer;
    const fillAttr = shape.color === 'transparent' ? 'none' : escapeXml(shape.color);
    const strokeAttr = shape.stroke
      ? ` stroke="${escapeXml(shape.stroke.color)}" stroke-width="${shape.stroke.width}"`
      : '';

    if (shape.type === 'rectangle') {
      return `<rect id="${escapeXml(shape.name || shape.id)}" x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}"${shape.cornerRadius ? ` rx="${shape.cornerRadius}"` : ''}${rotAttr} fill="${fillAttr}"${strokeAttr}${opAttr}${styleAttr}${clipAttr} />`;
    }
    if (shape.type === 'circle') {
      const rx = shape.width / 2;
      const ry = shape.height / 2;
      return `<ellipse id="${escapeXml(shape.name || shape.id)}" cx="${shape.x + rx}" cy="${shape.y + ry}" rx="${rx}" ry="${ry}"${rotAttr} fill="${fillAttr}"${strokeAttr}${opAttr}${styleAttr}${clipAttr} />`;
    }
    if (shape.type === 'path' && shape.pathData) {
      const meta = ir.transformsById[shape.id];
      const pathMatAttr =
        meta && !isIdentityMatrix(meta.worldMatrix) ? ` transform="matrix(${meta.worldMatrix.join(' ')})"` : '';
      return `<path id="${escapeXml(shape.name || shape.id)}" d="${escapeXml(shape.pathData)}"${pathMatAttr} fill="${fillAttr}"${strokeAttr}${opAttr}${styleAttr}${clipAttr} />`;
    }
    return '';
  };

  // Render top-level layers only (children are rendered inside their parent <g>)
  const topLevel = ir.layers.filter((l) => !l.groupId || !layerById.has(l.groupId));
  const body = topLevel.map(renderLayer).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ir.canvas.width}" height="${ir.canvas.height}" viewBox="0 0 ${ir.canvas.width} ${ir.canvas.height}">${defsBlock}${body}</svg>`;
}

// ---------------------------------------------------------------------------
// Kreathief Creative Intelligence Benchmark (KCIB) Automated Scorer
// ---------------------------------------------------------------------------

export function scoreCreativeDocumentKCIB(bundle: CreativeDocumentBundle): KcibScoreBreakdown {
  const { ir, intentGraph, metadata } = bundle;
  const notes: string[] = [];

  // 1. Visual Fidelity & Transform Preservation (0..20)
  const hasTransforms = Object.keys(ir.transformsById).length >= ir.layers.length;
  const visualFidelity = ir.layers.length > 0 ? (hasTransforms ? 20 : 14) : 0;

  // 2. Editability (0..20)
  const editability = Math.round(metadata.metrics.nativeEditableRatio * 20);
  if (metadata.metrics.nativeEditableRatio < 0.5) {
    notes.push('More than half of leaf layers are raster-only.');
  }

  // 3. Design Structure & Grouping (0..15)
  const designStructure =
    ir.layers.length === 0 ? 0 : metadata.metrics.groupCount > 0 ? 15 : ir.layers.length >= 3 ? 11 : 6;

  // 4. Semantic Clarity (0..15)
  const distinctRoles = new Set(intentGraph.nodes.map((n) => n.role)).size;
  const semanticClarity = Math.min(15, distinctRoles * 4);

  // 5. Typography Quality (0..10)
  const typography = metadata.metrics.textCount > 0 ? 10 : 4;

  // 6. Prepress Readiness (0..10)
  const prepressPenalty = Math.min(6, metadata.metrics.openPathCount * 2);
  const prepressReadiness = Math.max(0, 10 - prepressPenalty);
  if (metadata.metrics.openPathCount > 0) {
    notes.push(`${metadata.metrics.openPathCount} open path(s) lack explicit Z closepath for print trapping.`);
  }

  // 7. Safety & Cleanliness (0..10)
  const safetyPenalty = Math.min(8, metadata.warnings.length * 3);
  const safetyAndCleanliness = Math.max(0, 10 - safetyPenalty);
  if (metadata.warnings.length > 0) {
    notes.push(...metadata.warnings);
  }

  const total =
    visualFidelity +
    editability +
    designStructure +
    semanticClarity +
    typography +
    prepressReadiness +
    safetyAndCleanliness;

  return {
    total,
    visualFidelity,
    editability,
    designStructure,
    semanticClarity,
    typography,
    prepressReadiness,
    safetyAndCleanliness,
    notes,
  };
}
