/**
 * Design Reverse-Engineering & Structured AST Prompt Synthesis Engine
 * Converts canvas compositions into 50+ category structured design specifications
 * and generates production-grade master reproduction prompts covering:
 * - Canvas & Composition
 * - Typography (metrics, hierarchy, effects)
 * - Objects & Imagery
 * - Materials & Lighting
 * - Brand Identity
 * - Negative Prompting
 * - Text Accuracy & Preservation
 */

import { v4 as uuidv4 } from '../utils/uuid';
import { Artboard, Layer, TextLayer, ShapeLayer, ImageLayer } from '../types';
import { classifyLayerRole } from './smartResizeEngine';
import { getContrastRatio } from '../utils/colorUtils';

export interface ReverseEngineeringPromptSpec {
  canvasAndComposition: string;
  visualHierarchy: string;
  typography: string;
  objectsAndImagery: string;
  materialsAndLighting: string;
  brandIdentity: string;
  negativePrompt: string;
  textAccuracy: string;
  fullMasterPrompt: string;
}

export interface KreathiefSceneNode {
  id: string;
  name: string;
  type: 'shape' | 'text' | 'raster_asset' | 'group' | 'container';
  role: string;
  zIndex: number;
  transform: {
    bounds: { x: number; y: number; width: number; height: number };
    rotation: number;
  };
  style: Record<string, any>;
  children?: KreathiefSceneNode[];
}

export interface KreathiefSceneGraphAST {
  schemaVersion: '1.0.0';
  document: {
    id: string;
    name: string;
    canvas: {
      width: number;
      height: number;
      aspectRatio: string;
      orientation: 'square' | 'portrait' | 'landscape';
    };
    safeArea: { top: number; right: number; bottom: number; left: number };
  };
  designSystem: {
    tokens: {
      colors: Record<string, string>;
      typography: {
        headlineFont: string;
        bodyFont: string;
      };
    };
  };
  sceneGraph: {
    rootLayerId: string;
    layers: KreathiefSceneNode[];
  };
}

/**
 * Decompiles an Artboard into a standardized Kreathief Scene Graph AST.
 */
export function decompileArtboardToAST(artboard: Artboard, options?: DecompileOptions): KreathiefSceneGraphAST {
  const W = artboard.width || 1080;
  const H = artboard.height || 1080;
  const ratio = W / Math.max(1, H);
  const orientation = ratio === 1 ? 'square' : ratio < 1 ? 'portrait' : 'landscape';

  const layers: KreathiefSceneNode[] = artboard.layers.map((l, idx) => {
    const role = classifyLayerRole(l, artboard.layers, W, H);
    const normX = Number((l.x / W).toFixed(4));
    const normY = Number((l.y / H).toFixed(4));
    const normW = Number(((l.width || 100) / W).toFixed(4));
    const normH = Number(((l.height || 50) / H).toFixed(4));

    const node: KreathiefSceneNode = {
      id: l.id,
      name: l.name || `Layer_${idx + 1}`,
      type: l.type === 'text' ? 'text' : l.type === 'image' ? 'raster_asset' : 'shape',
      role,
      zIndex: l.zIndex ?? idx,
      transform: {
        bounds: { x: normX, y: normY, width: normW, height: normH },
        rotation: l.rotation || 0,
      },
      style: {
        originalType: l.type,
        color: (l as any).color || '#ffffff',
        opacity: l.opacity ?? 1,
      },
    };

    if ((l as any).gradient) {
      node.style.gradient = (l as any).gradient;
    }
    if ((l as any).filters) {
      node.style.filters = (l as any).filters;
    }
    if ((l as any).blendMode) {
      node.style.blendMode = (l as any).blendMode;
    }
    if ((l as any).surfaceEffect) {
      node.style.surfaceEffect = structuredClone((l as any).surfaceEffect);
    }
    if ((l as any).stickerEffect) {
      node.style.stickerEffect = structuredClone((l as any).stickerEffect);
    }
    if ((l as any).gradientMap) {
      node.style.gradientMap = (l as any).gradientMap;
    }
    if ((l as any).isFrame) {
      node.style.isFrame = true;
      if ((l as any).frameShape) {
        node.style.frameShape = (l as any).frameShape;
      }
      if ((l as any).imageUrl) {
        node.style.imageUrl = (l as any).imageUrl;
      }
    }
    if ((l as any).pathData) {
      node.style.pathData = (l as any).pathData;
    }

    if (l.type === 'text') {
      const txt = l as TextLayer;
      node.style.content = txt.text;
      node.style.fontFamily = txt.fontFamily || 'Inter';
      node.style.fontSize = txt.fontSize || 24;
      node.style.fontWeight = txt.fontWeight || 'normal';
      node.style.fontStyle = txt.fontStyle || 'normal';
      node.style.textDecoration = txt.textDecoration || 'none';
      node.style.lineHeight = txt.lineHeight ?? 1.2;
      node.style.textTransform = txt.textTransform || 'none';
      node.style.letterSpacing = txt.letterSpacing || 0;
      node.style.textAlign = txt.textAlign || 'left';
      if (txt.neonGlow) {
        node.style.neonGlow = txt.neonGlow;
      }
      if (txt.textStroke) {
        node.style.textStroke = txt.textStroke;
      }
      if (txt.textShadow) {
        node.style.textShadow = txt.textShadow;
      }
      if ((txt as any).textWarp) {
        node.style.textWarp = (txt as any).textWarp;
      }
    } else if (l.type === 'image') {
      const img = l as ImageLayer;
      node.style.src = img.src;
      if (img.flipX) {
        node.style.flipX = img.flipX;
      }
      if (img.flipY) {
        node.style.flipY = img.flipY;
      }
    } else {
      const shp = l as ShapeLayer;
      if (shp.cornerRadius) {
        node.style.cornerRadius = shp.cornerRadius;
      }
      if (shp.stroke) {
        node.style.stroke = shp.stroke;
      }
      if (shp.shadow) {
        node.style.shadow = shp.shadow;
      }
    }

    return node;
  });

  const finalLayers = options?.hierarchical ? groupNodesIntoSemanticHierarchy(layers) : layers;

  return {
    schemaVersion: '1.0.0',
    document: {
      id: artboard.id,
      name: artboard.name || 'Untitled Graphic',
      canvas: {
        width: W,
        height: H,
        aspectRatio: `${W}:${H}`,
        orientation,
      },
      safeArea: {
        top: Math.round(H * 0.05),
        right: Math.round(W * 0.05),
        bottom: Math.round(H * 0.05),
        left: Math.round(W * 0.05),
      },
    },
    designSystem: {
      tokens: {
        colors: {
          background: artboard.backgroundColor || '#090a15',
          primary: (artboard.layers[0] as any)?.color || '#3b82f6',
        },
        typography: {
          headlineFont: 'Kreathief001',
          bodyFont: 'Inter',
        },
      },
    },
    sceneGraph: {
      rootLayerId: 'root',
      layers: finalLayers,
    },
  };
}

export interface DecompileOptions {
  hierarchical?: boolean;
}

/**
 * Groups raw AST scene nodes into structured semantic compound components
 * (CTA button clusters, badge clusters, header/footer groupings).
 */
export function groupNodesIntoSemanticHierarchy(nodes: KreathiefSceneNode[]): KreathiefSceneNode[] {
  const result: KreathiefSceneNode[] = [];
  const consumed = new Set<string>();

  // 1. Group CTA Button clusters (cta_button shape + cta_label text)
  const buttons = nodes.filter((n) => n.role === 'cta_button' && !consumed.has(n.id));
  for (const btn of buttons) {
    const overlappingLabel = nodes.find((n) => {
      if (consumed.has(n.id) || n.id === btn.id) {
        return false;
      }
      const b = btn.transform.bounds;
      const nb = n.transform.bounds;
      const overlaps =
        nb.x >= b.x - 0.05 &&
        nb.x + nb.width <= b.x + b.width + 0.05 &&
        nb.y >= b.y - 0.05 &&
        nb.y + nb.height <= b.y + b.height + 0.05;
      return (n.role === 'cta_label' || (n.type === 'text' && n.role !== 'hero_badge')) && overlaps;
    });

    if (overlappingLabel) {
      consumed.add(btn.id);
      consumed.add(overlappingLabel.id);
      const b1 = btn.transform.bounds;
      const b2 = overlappingLabel.transform.bounds;
      result.push({
        id: `group_cta_${uuidv4().slice(0, 8)}`,
        name: 'CTA Button Component',
        type: 'container',
        role: 'cta_cluster',
        zIndex: Math.max(btn.zIndex, overlappingLabel.zIndex),
        transform: {
          bounds: {
            x: Math.min(b1.x, b2.x),
            y: Math.min(b1.y, b2.y),
            width: Math.max(b1.x + b1.width, b2.x + b2.width) - Math.min(b1.x, b2.x),
            height: Math.max(b1.y + b1.height, b2.y + b2.height) - Math.min(b1.y, b2.y),
          },
          rotation: btn.transform.rotation || 0,
        },
        style: {
          componentType: 'interactive_cta',
        },
        children: [btn, overlappingLabel],
      });
    }
  }

  // 2. Group Badge clusters (hero_badge text + underlying pill)
  const badges = nodes.filter((n) => n.role === 'hero_badge' && !consumed.has(n.id));
  for (const badge of badges) {
    const underlyingShape = nodes.find((n) => {
      if (consumed.has(n.id) || n.id === badge.id) {
        return false;
      }
      const b = badge.transform.bounds;
      const nb = n.transform.bounds;
      const surrounds =
        nb.x <= b.x + 0.05 &&
        nb.x + nb.width >= b.x + b.width - 0.05 &&
        nb.y <= b.y + 0.05 &&
        nb.y + nb.height >= b.y + b.height - 0.05;
      return n.type === 'shape' && surrounds;
    });

    if (underlyingShape) {
      consumed.add(badge.id);
      consumed.add(underlyingShape.id);
      const b1 = underlyingShape.transform.bounds;
      const b2 = badge.transform.bounds;
      result.push({
        id: `group_badge_${uuidv4().slice(0, 8)}`,
        name: 'Hero Badge Component',
        type: 'container',
        role: 'badge_cluster',
        zIndex: Math.max(underlyingShape.zIndex, badge.zIndex),
        transform: {
          bounds: {
            x: Math.min(b1.x, b2.x),
            y: Math.min(b1.y, b2.y),
            width: Math.max(b1.x + b1.width, b2.x + b2.width) - Math.min(b1.x, b2.x),
            height: Math.max(b1.y + b1.height, b2.y + b2.height) - Math.min(b1.y, b2.y),
          },
          rotation: underlyingShape.transform.rotation || 0,
        },
        style: {
          componentType: 'hero_badge',
        },
        children: [underlyingShape, badge],
      });
    }
  }

  // 3. Add remaining ungrouped nodes
  for (const n of nodes) {
    if (!consumed.has(n.id)) {
      result.push(n);
    }
  }

  return result.sort((a, b) => a.zIndex - b.zIndex);
}

/**
 * Decompiles an Artboard directly into a hierarchical Kreathief Scene Graph AST.
 */
export function decompileArtboardToHierarchicalAST(artboard: Artboard): KreathiefSceneGraphAST {
  return decompileArtboardToAST(artboard, { hierarchical: true });
}

/**
 * Reconstructs a full set of concrete editable Canvas Layers from a Kreathief Scene Graph AST.
 * Handles nested compound containers and sets up correct group mappings.
 */
export function reconstructLayersFromAST(ast: KreathiefSceneGraphAST): Layer[] {
  const W = ast.document.canvas.width || 1080;
  const H = ast.document.canvas.height || 1080;
  const flatLayers: Layer[] = [];

  const processNode = (node: KreathiefSceneNode, parentGroupId?: string) => {
    const absX = Math.round(node.transform.bounds.x * W);
    const absY = Math.round(node.transform.bounds.y * H);
    const absW = Math.round(node.transform.bounds.width * W);
    const absH = Math.round(node.transform.bounds.height * H);

    if (node.children && node.children.length > 0) {
      // Create group container layer
      const groupLayerId = node.id || `grp_${uuidv4().slice(0, 8)}`;
      flatLayers.push({
        id: groupLayerId,
        type: 'rectangle',
        name: node.name,
        isGroup: true,
        x: absX,
        y: absY,
        width: absW,
        height: absH,
        rotation: node.transform.rotation || 0,
        opacity: node.style.opacity ?? 1,
        visible: true,
        locked: false,
        zIndex: node.zIndex,
        groupId: parentGroupId,
      } as any);

      // Unpack children with this group as parent
      node.children.forEach((child) => processNode(child, groupLayerId));
      return;
    }

    const sharedExtras: Record<string, any> = {};
    if (node.style.blendMode) {
      sharedExtras.blendMode = node.style.blendMode;
    }
    if (node.style.filters) {
      sharedExtras.filters = node.style.filters;
    }
    if (node.style.gradient) {
      sharedExtras.gradient = node.style.gradient;
    }
    if (node.style.surfaceEffect) {
      sharedExtras.surfaceEffect = structuredClone(node.style.surfaceEffect);
    }
    if (node.style.stickerEffect) {
      sharedExtras.stickerEffect = structuredClone(node.style.stickerEffect);
    }
    if (node.style.gradientMap) {
      sharedExtras.gradientMap = node.style.gradientMap;
    }
    if (node.style.isFrame) {
      sharedExtras.isFrame = true;
      if (node.style.frameShape) {
        sharedExtras.frameShape = node.style.frameShape;
      }
      if (node.style.imageUrl) {
        sharedExtras.imageUrl = node.style.imageUrl;
      }
    }

    if (node.type === 'text') {
      const textLayer: TextLayer = {
        id: node.id,
        type: 'text',
        name: node.name,
        text: node.style.content || 'Text',
        x: absX,
        y: absY,
        width: absW,
        height: absH,
        rotation: node.transform.rotation || 0,
        opacity: node.style.opacity ?? 1,
        visible: true,
        locked: false,
        zIndex: node.zIndex,
        color: node.style.color || '#ffffff',
        fontFamily: node.style.fontFamily || 'Inter',
        fontSize: node.style.fontSize || 24,
        fontWeight: node.style.fontWeight || 'normal',
        letterSpacing: node.style.letterSpacing || 0,
        textAlign: node.style.textAlign || 'left',
        fontStyle: node.style.fontStyle || 'normal',
        textDecoration: node.style.textDecoration || 'none',
        lineHeight: node.style.lineHeight ?? 1.2,
        textTransform: node.style.textTransform || 'none',
        groupId: parentGroupId,
        neonGlow: node.style.neonGlow,
        textStroke: node.style.textStroke,
        textShadow: node.style.textShadow,
        ...sharedExtras,
      };
      flatLayers.push(textLayer);
    } else if (node.type === 'raster_asset') {
      const imgLayer: ImageLayer = {
        id: node.id,
        type: 'image',
        name: node.name,
        src: node.style.src || '',
        flipX: Boolean(node.style.flipX),
        flipY: Boolean(node.style.flipY),
        naturalWidth: absW,
        naturalHeight: absH,
        x: absX,
        y: absY,
        width: absW,
        height: absH,
        rotation: node.transform.rotation || 0,
        opacity: node.style.opacity ?? 1,
        visible: true,
        locked: false,
        zIndex: node.zIndex,
        groupId: parentGroupId,
        ...sharedExtras,
      };
      flatLayers.push(imgLayer);
    } else {
      const shapeLayer: ShapeLayer = {
        id: node.id,
        type: (node.style.originalType as any) || 'rectangle',
        name: node.name,
        color: node.style.color || '#3b82f6',
        x: absX,
        y: absY,
        width: absW,
        height: absH,
        rotation: node.transform.rotation || 0,
        opacity: node.style.opacity ?? 1,
        visible: true,
        locked: false,
        zIndex: node.zIndex,
        groupId: parentGroupId,
        cornerRadius: node.style.cornerRadius,
        stroke: node.style.stroke,
        shadow: node.style.shadow,
        ...(node.style.pathData ? { pathData: node.style.pathData } : {}),
        ...sharedExtras,
      };
      flatLayers.push(shapeLayer);
    }
  };

  ast.sceneGraph.layers.forEach((node) => processNode(node));
  return flatLayers;
}

/**
 * Generates an exhaustive, production-ready reproduction prompt from an Artboard.
 */
export function generateReverseEngineeredPrompt(artboard: Artboard): ReverseEngineeringPromptSpec {
  const W = artboard.width || 1080;
  const H = artboard.height || 1080;
  const textLayers = artboard.layers.filter((l) => l.type === 'text') as TextLayer[];
  const shapeLayers = artboard.layers.filter((l) => l.type === 'rectangle' || l.type === 'circle');
  const imageLayers = artboard.layers.filter((l) => l.type === 'image');

  const headline = textLayers.find((l) => classifyLayerRole(l, artboard.layers, W, H) === 'headline');
  const badge = textLayers.find((l) => classifyLayerRole(l, artboard.layers, W, H) === 'hero_badge');
  const subheadline = textLayers.find((l) => classifyLayerRole(l, artboard.layers, W, H) === 'subheadline');
  const cta = textLayers.find((l) => classifyLayerRole(l, artboard.layers, W, H) === 'cta_label');

  // Canvas & Composition
  const canvasAndComposition = `Aspect ratio ${W}:${H} (${W >= H ? (W === H ? '1:1 square' : '16:9 widescreen') : '9:16 portrait'}) graphic design canvas. Background color is ${artboard.backgroundColor || '#090a15'}. Structured layout with high optical balance and safe-zone margins.`;

  // Visual Hierarchy
  const visualHierarchy = `Top-level focal prominence anchored by primary headline ("${headline?.text || 'HEADLINE'}"), supported by secondary descriptive text and interactive CTA button at the base.`;

  // Typography
  const typoItems = textLayers.map((t) => {
    return `- "${t.text}" rendered in ${t.fontFamily || 'Sans-serif'}, weight ${t.fontWeight || 'bold'}, size ${t.fontSize || 24}px, color ${t.color || '#ffffff'}.`;
  });
  const typography = `Exact visible text elements:\n${typoItems.join('\n')}`;

  // Objects & Imagery
  const objectsAndImagery =
    imageLayers.length > 0
      ? `Features ${imageLayers.length} photographic/3D asset layers with crisp cutout masking, high surface detail, and ambient ground contact shadows.`
      : `Features structured vector shapes, glassmorphism cards, and decorative geometric accents.`;

  // Materials & Lighting
  const materialsAndLighting = `Studio rim lighting, subtle drop shadows, smooth gradient transitions, and high contrast visibility conforming to WCAG AAA standards.`;

  // Brand Identity
  const brandIdentity = `Consistent color palette: Background ${artboard.backgroundColor || '#090a15'}, with high-contrast text and crisp callout highlights.`;

  // Negative Prompt
  const negativePrompt = `Dull colors, misspelled words, blurry typography, messy alignment, bad hands, low resolution artifacts, cropped text blocks.`;

  // Text Accuracy
  const exactTexts = textLayers.map((t) => `"${t.text}"`).join(', ');
  const textAccuracy = `Must strictly preserve all verbatim copy: ${exactTexts}.`;

  const fullMasterPrompt = `Canvas & Composition: ${canvasAndComposition}
Visual Hierarchy: ${visualHierarchy}
Typography:
${typography}
Objects & Imagery: ${objectsAndImagery}
Materials & Lighting: ${materialsAndLighting}
Brand Identity: ${brandIdentity}
Negative Prompt: ${negativePrompt}
Text Accuracy: ${textAccuracy}`;

  return {
    canvasAndComposition,
    visualHierarchy,
    typography,
    objectsAndImagery,
    materialsAndLighting,
    brandIdentity,
    negativePrompt,
    textAccuracy,
    fullMasterPrompt,
  };
}

export interface ReferenceFacets {
  layoutScore: number;
  colorPalette: string[];
  typographyMood: 'editorial_serif' | 'streetwear_display' | 'minimal_sans' | 'playful_bubble';
  surfaceFX: 'flat' | 'liquid-chrome' | 'gold-chrome' | 'rose-chrome' | 'bubble-gloss' | 'thermal';
  hasHeroFrame: boolean;
  layerCount: number;
}

export interface RemixFacetControls {
  layoutFidelity: number;
  colorMatch: 'reference' | 'brand';
  typographyMood: 'reference' | 'brand';
  surfaceFX: 'flat' | 'liquid-chrome' | 'gold-chrome' | 'bubble-gloss' | 'thermal';
}

export const DEFAULT_REMIX_FACET_CONTROLS: RemixFacetControls = {
  layoutFidelity: 85,
  colorMatch: 'brand',
  typographyMood: 'brand',
  surfaceFX: 'flat',
};

export interface FlatImageExtractedBlock {
  role: 'eyebrow' | 'headline' | 'subheadline' | 'cta';
  text: string;
  normX?: number;
  normY?: number;
  normW?: number;
  normH?: number;
}

export function extractEditableASTFromFlatImage(
  imageLayer: ImageLayer,
  canvasSize: { width: number; height: number },
  extractedBlocks?: FlatImageExtractedBlock[],
  paletteHint?: string[]
): KreathiefSceneGraphAST {
  const W = canvasSize.width || 1080;
  const H = canvasSize.height || 1350;
  const cleanTitle =
    (imageLayer.name || 'NEW EDITION')
      .replace(/\.(png|jpg|jpeg|webp)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim()
      .slice(0, 28)
      .toUpperCase() || 'STUDIO EDITION';

  const blocks: FlatImageExtractedBlock[] =
    extractedBlocks && extractedBlocks.length > 0
      ? extractedBlocks
      : [
          { role: 'eyebrow', text: 'LIMITED STUDIO RELEASE', normX: 0.08, normY: 0.07, normW: 0.84, normH: 0.03 },
          { role: 'headline', text: cleanTitle, normX: 0.08, normY: 0.12, normW: 0.84, normH: 0.1 },
          {
            role: 'subheadline',
            text: 'Crafted from your reference composition with 100% editable layers.',
            normX: 0.08,
            normY: 0.76,
            normW: 0.84,
            normH: 0.05,
          },
          { role: 'cta', text: 'EXPLORE DROP', normX: 0.08, normY: 0.85, normW: 0.34, normH: 0.05 },
        ];

  const syntheticBoard: Artboard = {
    id: `ref_ast_${uuidv4().slice(0, 6)}`,
    name: imageLayer.name || 'Reference Remix',
    x: 0,
    y: 0,
    width: W,
    height: H,
    backgroundColor: paletteHint?.[0] || '#0B0B0D',
    layers: [
      {
        id: `ref_frame_${uuidv4().slice(0, 6)}`,
        type: 'rectangle',
        name: 'Reference Hero Clipping Frame',
        x: Math.round(W * 0.08),
        y: Math.round(H * 0.25),
        width: Math.round(W * 0.84),
        height: Math.round(H * 0.47),
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        color: paletteHint?.[3] || '#18181B',
        cornerRadius: 24,
        isFrame: true,
        frameShape: 'rounded',
        imageUrl: imageLayer.src,
      } as any,
      ...blocks.map((b, idx) => ({
        id: `ref_txt_${idx}_${uuidv4().slice(0, 5)}`,
        type: 'text' as const,
        name:
          b.role === 'headline'
            ? 'Main Headline'
            : b.role === 'eyebrow'
              ? 'Eyebrow Tag'
              : b.role === 'cta'
                ? 'CTA Label'
                : 'Supporting Subhead',
        text: b.text,
        x: Math.round((b.normX ?? 0.08) * W),
        y: Math.round((b.normY ?? 0.12 + idx * 0.15) * H),
        width: Math.round((b.normW ?? 0.84) * W),
        height: Math.round((b.normH ?? 0.06) * H),
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        color: '#F8FAFC',
        fontFamily: b.role === 'headline' ? 'Playfair Display' : 'Inter',
        fontSize:
          b.role === 'headline' ? Math.round(W * 0.068) : b.role === 'eyebrow' ? 20 : b.role === 'cta' ? 22 : 26,
        fontWeight: b.role === 'headline' || b.role === 'cta' ? 'bold' : 'normal',
        fontStyle: 'normal' as const,
        textDecoration: 'none' as const,
        textAlign: 'left' as const,
        lineHeight: 1.15,
        letterSpacing: b.role === 'eyebrow' ? 3 : 0,
        textTransform: b.role === 'subheadline' ? ('none' as const) : ('uppercase' as const),
      })),
    ],
  };

  return decompileArtboardToHierarchicalAST(syntheticBoard);
}

export function extractReferenceFacets(ast: KreathiefSceneGraphAST): ReferenceFacets {
  const flat = reconstructLayersFromAST(ast);
  const colors = Array.from(
    new Set(
      flat.map((l: any) => l.color || l.fill).filter((c): c is string => typeof c === 'string' && c.startsWith('#'))
    )
  ).slice(0, 6);

  const headlineFont = (ast.designSystem.tokens.typography.headlineFont || 'Inter').toLowerCase();
  let typographyMood: ReferenceFacets['typographyMood'] = 'minimal_sans';
  if (/playfair|cormorant|bodoni|didot|serif|cinzel/i.test(headlineFont)) {
    typographyMood = 'editorial_serif';
  } else if (/fredoka|bubble|baloo|bangers/i.test(headlineFont)) {
    typographyMood = 'playful_bubble';
  } else if (/anton|bebas|syne|oswald|impact|kreathief/i.test(headlineFont)) {
    typographyMood = 'streetwear_display';
  }

  let surfaceFX: ReferenceFacets['surfaceFX'] = 'flat';
  for (const l of flat as any[]) {
    if (l.surfaceEffect?.type) {
      surfaceFX = l.surfaceEffect.type;
      break;
    }
    if (l.gradientMap === 'thermal-heatmap') {
      surfaceFX = 'thermal';
      break;
    }
  }

  const hasHeroFrame = flat.some((l: any) => Boolean(l.isFrame) || l.type === 'image');
  const layoutScore = Math.min(100, Math.max(25, flat.length * 11 + (hasHeroFrame ? 20 : 0)));

  return {
    layoutScore,
    colorPalette: colors.length > 0 ? colors : ['#0B0B0D', '#FFFFFF', '#D4AF37'],
    typographyMood,
    surfaceFX,
    hasHeroFrame,
    layerCount: flat.length,
  };
}

export function buildSpeculativeLayoutSkeleton(
  prompt: string,
  canvasSize: { width: number; height: number },
  brandKit?: BrandRemixTokenKit,
  facets?: ReferenceFacets | null,
  controls: RemixFacetControls = DEFAULT_REMIX_FACET_CONTROLS
): BrandRemixedVariantDraft {
  const W = canvasSize.width || 1080;
  const H = canvasSize.height || 1350;
  const useBrandColors = controls.colorMatch === 'brand' && brandKit?.colors && brandKit.colors.length >= 2;
  const palette = useBrandColors
    ? brandKit!.colors!
    : facets?.colorPalette?.length
      ? facets.colorPalette
      : ['#0B0B0D', '#F8FAFC', '#D4AF37', '#18181B'];

  const fontHeading = Array.isArray(brandKit?.fonts) ? brandKit?.fonts[0] : brandKit?.fonts?.heading;
  const fontBody = Array.isArray(brandKit?.fonts) ? brandKit?.fonts[1] || brandKit?.fonts[0] : brandKit?.fonts?.body;
  const headlineFont =
    controls.typographyMood === 'brand' && fontHeading
      ? fontHeading
      : facets?.typographyMood === 'editorial_serif'
        ? 'Playfair Display'
        : 'Syne';
  const bodyFont = controls.typographyMood === 'brand' && fontBody ? fontBody : 'Inter';

  const cleanTopic =
    (prompt || 'NEW COLLECTION')
      .replace(/^(create|design|make|build|generate|launch)\s+(a|an|me\s+a|my|new)?\s*/i, '')
      .split(/[.,\n]/)[0]
      .trim()
      .slice(0, 28)
      .toUpperCase() || 'NEW DROP';

  const surfaceFxPatch =
    controls.surfaceFX === 'liquid-chrome' ||
    controls.surfaceFX === 'gold-chrome' ||
    controls.surfaceFX === 'bubble-gloss'
      ? { surfaceEffect: { type: controls.surfaceFX, intensity: 0.85 } }
      : {};

  const safeX = Math.round(W * 0.07);
  const bg = palette[0] || '#0B0B0D';
  const ink = '#F8FAFC';
  const accent = palette[2] || palette[1] || '#D4AF37';

  const layers: Layer[] = [
    {
      id: `skel_frame_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Hero Product Frame',
      x: safeX,
      y: Math.round(H * 0.24),
      width: Math.round(W * 0.86),
      height: Math.round(H * 0.5),
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: palette[3] || '#18181B',
      cornerRadius: 24,
      isFrame: true,
      frameShape: 'rounded',
    } as any,
    {
      id: `skel_eyebrow_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Brand Eyebrow',
      text: `${(brandKit?.name || 'STUDIO EDITION').toUpperCase()} · DROP 01`,
      x: safeX,
      y: Math.round(H * 0.06),
      width: Math.round(W * 0.86),
      height: 36,
      rotation: 0,
      opacity: 0.85,
      visible: true,
      locked: false,
      color: accent,
      fontFamily: bodyFont,
      fontSize: 22,
      fontWeight: 'bold',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      lineHeight: 1.2,
      letterSpacing: 3,
      textTransform: 'uppercase',
    } as any,
    {
      id: `skel_headline_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Hero Headline',
      text: cleanTopic,
      x: safeX,
      y: Math.round(H * 0.11),
      width: Math.round(W * 0.86),
      height: 120,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: ink,
      fontFamily: headlineFont,
      fontSize: Math.round(W * 0.072),
      fontWeight: '900',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      lineHeight: 1.05,
      letterSpacing: -1,
      textTransform: 'uppercase',
      ...surfaceFxPatch,
    } as any,
    {
      id: `skel_cta_bg_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'CTA Pill',
      x: safeX,
      y: Math.round(H * 0.82),
      width: 300,
      height: 68,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: accent,
      cornerRadius: 34,
    } as any,
    {
      id: `skel_cta_txt_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'CTA Label',
      text: 'SHOP THE DROP',
      x: safeX + 32,
      y: Math.round(H * 0.82) + 20,
      width: 236,
      height: 32,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: '#09090B',
      fontFamily: bodyFont,
      fontSize: 22,
      fontWeight: 'bold',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'center',
      lineHeight: 1.2,
      letterSpacing: 1.5,
      textTransform: 'uppercase',
    } as any,
  ];

  return {
    id: `speculative_${uuidv4().slice(0, 8)}`,
    themeIdea: `${brandKit?.name || 'Studio'} — Instant Speculative Draft`,
    width: W,
    height: H,
    backgroundColor: bg,
    layers,
    source: 'reverse_remix',
  };
}

export interface BrandRemixTokenKit {
  name?: string;
  colors?: string[];
  fonts?:
    | string[]
    | {
        heading?: string;
        body?: string;
      };
}

export interface BrandRemixedVariantDraft {
  id: string;
  themeIdea: string;
  width: number;
  height: number;
  backgroundColor: string;
  layers: Layer[];
  source: 'reverse_remix';
}

export function synthesizeBrandRemixedVariantsFromAST(
  ast: KreathiefSceneGraphAST,
  brandKit?: BrandRemixTokenKit,
  controls: RemixFacetControls = DEFAULT_REMIX_FACET_CONTROLS
): BrandRemixedVariantDraft[] {
  const W = ast.document.canvas.width || 1080;
  const H = ast.document.canvas.height || 1350;
  const refFacets = extractReferenceFacets(ast);
  const useBrandPalette = controls.colorMatch === 'brand' && brandKit?.colors && brandKit.colors.length >= 2;
  const palette = useBrandPalette
    ? brandKit!.colors!
    : refFacets.colorPalette.length >= 2
      ? refFacets.colorPalette
      : ['#0B0B0D', '#F5F2EB', '#D4AF37', '#1E1E24'];
  const fontHeading = Array.isArray(brandKit?.fonts) ? brandKit.fonts[0] : brandKit?.fonts?.heading;
  const fontBody = Array.isArray(brandKit?.fonts) ? brandKit.fonts[1] || brandKit.fonts[0] : brandKit?.fonts?.body;
  const headingFont =
    controls.typographyMood === 'brand' && fontHeading
      ? fontHeading
      : ast.designSystem.tokens.typography.headlineFont || 'Playfair Display';
  const bodyFont =
    controls.typographyMood === 'brand' && fontBody ? fontBody : ast.designSystem.tokens.typography.bodyFont || 'Inter';
  const brandLabel = brandKit?.name || 'Brand';

  const baseLayers = reconstructLayersFromAST(ast);

  const buildVariant = (
    label: string,
    bgColor: string,
    primaryText: string,
    accentColor: string,
    surfaceColor: string
  ): BrandRemixedVariantDraft => {
    const remixedLayers = baseLayers.map((layer) => {
      const cloned: any = structuredClone(layer);
      cloned.id = `${layer.id.slice(0, 8)}_${uuidv4().slice(0, 6)}`;
      if (cloned.type === 'text') {
        const isHeadline = (cloned.fontSize || 24) >= 40;
        cloned.fontFamily = isHeadline ? headingFont : bodyFont;
        cloned.color = primaryText;
        if (
          isHeadline &&
          (controls.surfaceFX === 'liquid-chrome' ||
            controls.surfaceFX === 'gold-chrome' ||
            controls.surfaceFX === 'bubble-gloss')
        ) {
          cloned.surfaceEffect = { type: controls.surfaceFX, intensity: 0.85 };
        }
      } else if (cloned.type === 'image' || cloned.isFrame) {
        if (controls.surfaceFX === 'thermal') {
          cloned.gradientMap = 'thermal-heatmap';
        }
      } else {
        const isSmallAccent = (cloned.width || 0) < W * 0.5 && (cloned.height || 0) < H * 0.25;
        cloned.color = isSmallAccent ? accentColor : surfaceColor;
      }
      return cloned as Layer;
    });

    return {
      id: `remix_${uuidv4().slice(0, 8)}`,
      themeIdea: `${brandLabel} — ${label}`,
      width: W,
      height: H,
      backgroundColor: bgColor,
      layers: remixedLayers,
      source: 'reverse_remix',
    };
  };

  const darkBg = palette[0] || '#0B0B0D';
  const lightInk = '#F8FAFC';
  const accent = palette[2] || palette[1] || '#D4AF37';
  const surface = palette[3] || '#18181B';

  return [
    buildVariant('Brand Flagship Remix', darkBg, lightInk, accent, surface),
    buildVariant('High-Contrast Editorial Remix', '#09090B', '#FFFFFF', accent, '#141418'),
    buildVariant('Minimal Gallery Light Remix', '#F5F2EB', '#0B0B0D', darkBg, '#E7E2D8'),
  ];
}
