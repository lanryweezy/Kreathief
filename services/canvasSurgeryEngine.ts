/**
 * Phase 4: Autonomous Multi-Step Execution & Canvas Surgery Engine
 *
 * Pure, deterministic canvas-surgery intelligence covering 10 capabilities:
 *  1. Inspect-Before-Edit Discipline (live spatial layer tree & neighbor-spacing snapshot)
 *  2. True Multi-Step Tool Chaining (autonomous end-to-end chain planner)
 *  3. Spatial Pin Precision ("Edit Right Here" scope enforcement)
 *  4. @Layer, @Artboard, and @BrandKit Grounding (deterministic ID binding onto tool args)
 *  5. Product Packaging & Identity Lock (aspect-ratio + src immutability + contact shadow)
 *  6. Reference-Image DNA Deconstruction (layout, contrast, lighting & color DNA without copying text/logos)
 *  7. Intelligent Auto-Reflow on Content Change (vertical sibling push-down on headline expansion)
 *  8. Smart Layer Grouping & Semantic Naming (clean studio names + grouped CTA/badge lockups)
 *  9. One-Command Campaign Pack Expansion (9:16 Story, 16:9 Banner, 4:5 Portrait, 3D Product Mockup)
 * 10. Failure-Aware Self-Recovery (error classification + graceful fallback routing)
 */

import { v4 as uuidv4 } from '../utils/uuid';
import type {
  Artboard,
  BrandKit,
  ImageLayer,
  Layer,
  LockedProductReference,
  ShapeLayer,
  SpatialPin,
  TextLayer,
} from '../types';
import { rectIntersectionArea, type Rect, type VisualAssetInspection } from './visualAssetInspector';
import {
  assignPaletteRoles603010,
  enforcePlatformSafeZones,
  gradePaletteFromHeroPhoto,
  type PaletteRoles603010,
} from './artDirectionEngine';
import { selectContrastTypographyPairing } from './typographyPairingEngine';
import { enforceLockedProductReferenceOnLayers, fitRectPreservingAspectRatio } from './productReferenceLock';

// ─── #1 Inspect-Before-Edit Discipline ────────────────────────────────────────

export interface SpatialLayerNode {
  id: string;
  name: string;
  type: Layer['type'];
  zIndex: number;
  bounds: Rect & { right: number; bottom: number };
  nearestBelowId?: string;
  gapBelowPx?: number;
  overlappingIds: string[];
  lockedProduct?: boolean;
}

export interface SpatialTreeSnapshot {
  artboardId: string;
  artboardName: string;
  width: number;
  height: number;
  layerCount: number;
  nodes: SpatialLayerNode[];
  digest: string;
}

export function buildSpatialLayerTreeSnapshot(artboard: Artboard | null): SpatialTreeSnapshot | null {
  if (!artboard) {
    return null;
  }
  const cw = artboard.width || 1080;
  const ch = artboard.height || 1080;
  const layers = artboard.layers || [];

  const rects = layers.map((l) => {
    const x = Math.round(l.x || 0);
    const y = Math.round(l.y || 0);
    const width = Math.max(1, Math.round(l.width || 100));
    const height = Math.max(1, Math.round(l.height || 40));
    return { id: l.id, x, y, width, height, right: x + width, bottom: y + height };
  });

  const nodes: SpatialLayerNode[] = layers.map((layer, idx) => {
    const me = rects[idx];
    let nearestBelowId: string | undefined;
    let gapBelowPx: number | undefined;
    const overlappingIds: string[] = [];

    const isBg = layer.aiProvenance?.role === 'background' || (me.width >= cw * 0.88 && me.height >= ch * 0.88);

    if (!isBg) {
      for (let j = 0; j < layers.length; j++) {
        if (j === idx) {
          continue;
        }
        const otherLayer = layers[j];
        const other = rects[j];
        const otherIsBg =
          otherLayer.aiProvenance?.role === 'background' || (other.width >= cw * 0.88 && other.height >= ch * 0.88);
        if (otherIsBg) {
          continue;
        }

        const inter = rectIntersectionArea(me, other);
        if (inter > 4) {
          overlappingIds.push(other.id);
        }

        const horizOverlap = Math.min(me.right, other.right) - Math.max(me.x, other.x);
        if (horizOverlap > 12 && other.y >= me.bottom - 4) {
          const gap = Math.max(0, other.y - me.bottom);
          if (gapBelowPx === undefined || gap < gapBelowPx) {
            gapBelowPx = gap;
            nearestBelowId = other.id;
          }
        }
      }
    }

    return {
      id: layer.id,
      name: layer.name || layer.type,
      type: layer.type,
      zIndex: (layer as any).zIndex ?? idx,
      bounds: { x: me.x, y: me.y, width: me.width, height: me.height, right: me.right, bottom: me.bottom },
      ...(nearestBelowId ? { nearestBelowId, gapBelowPx } : {}),
      overlappingIds,
      lockedProduct: layer.aiProvenance?.role === 'locked_product_reference',
    };
  });

  const digestLines = nodes.map((n) => {
    const neighborNote = n.nearestBelowId ? ` | below:[${n.nearestBelowId}] gap=${n.gapBelowPx}px` : '';
    const overlapNote = n.overlappingIds.length ? ` | overlaps:[${n.overlappingIds.slice(0, 3).join(',')}]` : '';
    const lockNote = n.lockedProduct ? ' [LOCKED-PRODUCT-ASPECT]' : '';
    return `  - [${n.id}] "${n.name}" (${n.type}, z:${n.zIndex}) rect=(${n.bounds.x},${n.bounds.y},${n.bounds.width}x${n.bounds.height})${neighborNote}${overlapNote}${lockNote}`;
  });

  return {
    artboardId: artboard.id,
    artboardName: artboard.name || 'Main Artboard',
    width: cw,
    height: ch,
    layerCount: nodes.length,
    nodes,
    digest: `PRE-EDIT SPATIAL LAYER TREE (${nodes.length} layers, ${cw}x${ch}px):\n${digestLines.join('\n')}`,
  };
}

// ─── #2 True Multi-Step Tool Chaining ─────────────────────────────────────────

export interface AutonomousChainPlan {
  isMultiStep: boolean;
  steps: string[];
  directive: string;
}

export function planAutonomousToolChain(userPrompt: string): AutonomousChainPlan {
  const lower = (userPrompt || '').toLowerCase();
  const steps: string[] = [];

  const asksGenerateImage =
    /\b(generate|create|render|make)\b.{0,40}\b(image|photo|product|cutout|sneaker|bottle|watch|portrait|hero|visual|illustration)\b/.test(
      lower
    );
  const asksCutout =
    /\b(remove\s+background|cutout|transparent|isolated|behind\s+(?:the\s+)?(?:cutout|subject|bottle|sneaker|person|product)|depth\s+sandwich)\b/.test(
      lower
    );
  const asksText = /\b(headline|text|title|copy|subhead|cta|button|caption|typography)\b/.test(lower);
  const asksDepthReorder =
    /\b(behind|in\s+front\s+of|send\s+back|bring\s+forward|overlap|depth\s+sandwich|z-?order)\b/.test(lower);
  const asksCampaign =
    /\b(campaign\s+pack|story\s+and\s+banner|9:16.*16:9|resize\s+to\s+all|expand\s+campaign|omnichannel)\b/.test(lower);
  const asksReferenceDna = /\b(reference\s+(?:poster|image|design)|deconstruct|dna|match\s+the\s+layout\s+of)\b/.test(
    lower
  );

  if (asksCampaign) {
    steps.push('inspect_canvas', 'generate_campaign_pack');
  } else if (asksReferenceDna) {
    steps.push('inspect_canvas', 'deconstruct_reference_dna', 'audit_and_fix_contrast');
  } else {
    if (asksGenerateImage) {
      steps.push('generate_image_asset');
    }
    if (asksCutout) {
      steps.push('remove_layer_background');
    }
    if (asksGenerateImage && !steps.includes('add_image_layer')) {
      steps.push('add_image_layer');
    }
    if (asksText) {
      steps.push('add_text_layer');
    }
    if (asksDepthReorder) {
      steps.push('reorder_layer_z');
    }
    if (steps.length >= 2) {
      steps.push('audit_and_fix_contrast');
    }
  }

  const isMultiStep = steps.length >= 2;
  const directive = isMultiStep
    ? `AUTONOMOUS MULTI-STEP CHAIN: Execute the full tool chain end-to-end without stopping to ask permission between intermediate steps: ${steps.join(' -> ')}. Verify contrast on the final step.`
    : '';

  return { isMultiStep, steps, directive };
}

// ─── #3 Spatial Pin Precision ("Edit Right Here") ─────────────────────────────

export interface SpatialPinScopeCheck {
  allowed: boolean;
  blockedLayerIds: string[];
  reason?: string;
}

const PIN_MUTATING_TARGET_TOOLS = new Set([
  'update_layers_batch',
  'delete_layers',
  'reorder_layer_z',
  'apply_surface_fx',
  'set_typography_style',
  'apply_blend_and_filters',
  'set_gradient_fill',
]);

export function enforceSpatialPinScope(
  toolName: string,
  args: Record<string, any>,
  spatialPin: SpatialPin | null | undefined,
  artboard: Artboard | null,
  explicitMentionedLayerIds: string[] = []
): SpatialPinScopeCheck {
  if (!spatialPin || !artboard || !PIN_MUTATING_TARGET_TOOLS.has(toolName)) {
    return { allowed: true, blockedLayerIds: [] };
  }

  const targetIds: string[] = [];
  if (toolName === 'update_layers_batch' && Array.isArray(args.patches)) {
    for (const p of args.patches) {
      if (p?.id) {
        targetIds.push(String(p.id));
      }
    }
  } else if (toolName === 'delete_layers' && Array.isArray(args.layerIds)) {
    for (const id of args.layerIds) {
      targetIds.push(String(id));
    }
  } else if (args.layerId) {
    targetIds.push(String(args.layerId));
  }

  if (targetIds.length === 0) {
    return { allowed: true, blockedLayerIds: [] };
  }

  const explicitSet = new Set(explicitMentionedLayerIds);
  const layersById = new Map((artboard.layers || []).map((l) => [l.id, l]));
  const pinnedLayer = spatialPin.targetLayerId ? layersById.get(spatialPin.targetLayerId) : null;
  const pinnedGroupId = pinnedLayer?.groupId;

  const PIN_RADIUS_PX = 140;
  const blockedLayerIds: string[] = [];

  for (const id of targetIds) {
    if (explicitSet.has(id)) {
      continue;
    }
    if (spatialPin.targetLayerId && id === spatialPin.targetLayerId) {
      continue;
    }
    const candidate = layersById.get(id);
    if (!candidate) {
      continue;
    }
    if (pinnedGroupId && candidate.groupId === pinnedGroupId) {
      continue;
    }

    // Check if the candidate bounding box contains or is within PIN_RADIUS_PX of the pin point
    const lx = candidate.x || 0;
    const ly = candidate.y || 0;
    const lw = candidate.width || 0;
    const lh = candidate.height || 0;
    const nearX = Math.max(lx, Math.min(spatialPin.x, lx + lw));
    const nearY = Math.max(ly, Math.min(spatialPin.y, ly + lh));
    const dist = Math.hypot(spatialPin.x - nearX, spatialPin.y - nearY);

    if (dist > PIN_RADIUS_PX) {
      blockedLayerIds.push(id);
    }
  }

  if (blockedLayerIds.length > 0) {
    return {
      allowed: false,
      blockedLayerIds,
      reason: `Spatial Pin Precision blocked edits to distant layer(s) [${blockedLayerIds.join(', ')}]. Constrain changes strictly to pinned target ${spatialPin.targetLayerId ? `[${spatialPin.targetLayerId}]` : `zone (${spatialPin.x}, ${spatialPin.y})`} so the rest of the composition stays untouched.`,
    };
  }

  return { allowed: true, blockedLayerIds: [] };
}

// ─── #4 @Layer, @Artboard, and @BrandKit Deterministic Grounding ──────────────

export interface MentionGroundings {
  matchedLayers: Array<{ token: string; layerId: string; layerName: string; layerType: string }>;
  matchedArtboards: Array<{ token: string; artboardId: string; artboardName: string }>;
  matchedBrandKits: Array<{ token: string; brandKitId: string; brandKitName: string }>;
}

export function bindMentionTargetsToToolArgs(
  toolName: string,
  args: Record<string, any>,
  mentions: MentionGroundings,
  artboard: Artboard | null
): { args: Record<string, any>; boundNotes: string[] } {
  const nextArgs = { ...args };
  const boundNotes: string[] = [];
  const validLayerIds = new Set((artboard?.layers || []).map((l) => l.id));

  // Bind @BrandKit deterministically onto apply_brand_kit
  if (toolName === 'apply_brand_kit' && mentions.matchedBrandKits.length > 0) {
    const kit = mentions.matchedBrandKits[0];
    if (nextArgs.brandKitId !== kit.brandKitId) {
      nextArgs.brandKitId = kit.brandKitId;
      boundNotes.push(`Bound ${kit.token} -> brandKitId "${kit.brandKitId}"`);
    }
  }

  // Bind @Artboard deterministically onto switch_artboard
  if (toolName === 'switch_artboard' && mentions.matchedArtboards.length > 0) {
    const board = mentions.matchedArtboards[0];
    if (nextArgs.artboardId !== board.artboardId) {
      nextArgs.artboardId = board.artboardId;
      boundNotes.push(`Bound ${board.token} -> artboardId "${board.artboardId}"`);
    }
  }

  // Bind @Layer deterministically onto single-layer tools
  const SINGLE_LAYER_TOOLS = new Set([
    'reorder_layer_z',
    'apply_surface_fx',
    'set_typography_style',
    'apply_blend_and_filters',
    'set_gradient_fill',
    'remove_layer_background',
    'upscale_image_layer',
    'edit_image_region',
  ]);
  if (SINGLE_LAYER_TOOLS.has(toolName) && mentions.matchedLayers.length > 0) {
    const primary = mentions.matchedLayers[0];
    if (!nextArgs.layerId || !validLayerIds.has(String(nextArgs.layerId))) {
      nextArgs.layerId = primary.layerId;
      boundNotes.push(`Bound ${primary.token} -> layerId "${primary.layerId}"`);
    }
  }

  // Bind @Layer deterministically onto update_layers_batch patches when fuzzy/invalid ID passed
  if (toolName === 'update_layers_batch' && Array.isArray(nextArgs.patches) && mentions.matchedLayers.length > 0) {
    nextArgs.patches = nextArgs.patches.map((patch: any, idx: number) => {
      if (patch?.id && validLayerIds.has(String(patch.id))) {
        return patch;
      }
      const matched =
        mentions.matchedLayers.find(
          (m) =>
            m.layerName.toLowerCase() === String(patch?.id || '').toLowerCase() ||
            m.token.slice(1).toLowerCase() === String(patch?.id || '').toLowerCase()
        ) ||
        mentions.matchedLayers[idx] ||
        mentions.matchedLayers[0];
      if (matched) {
        boundNotes.push(`Bound ${matched.token} -> patch id "${matched.layerId}"`);
        return { ...patch, id: matched.layerId };
      }
      return patch;
    });
  }

  return { args: nextArgs, boundNotes };
}

// ─── #5 Product Packaging & Identity Lock ─────────────────────────────────────

export function guardLockedProductMutations(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  lockedProduct?: LockedProductReference | null
): { layers: Layer[]; protected: boolean; addedContactShadow: boolean; adjustments: string[] } {
  if (!lockedProduct || !lockedProduct.src) {
    return { layers, protected: false, addedContactShadow: false, adjustments: [] };
  }

  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  const lockedLayers = enforceLockedProductReferenceOnLayers(layers, cw, ch, lockedProduct);

  // Ensure a grounded directional studio contact shadow sits directly underneath the locked product cutout
  const hero = lockedLayers.find((l) => l.type === 'image' && l.aiProvenance?.role === 'locked_product_reference');
  const hasShadow = lockedLayers.some((l) => /contact shadow/i.test(l.name || ''));
  let addedContactShadow = false;
  const finalLayers = [...lockedLayers];

  if (hero && !hasShadow) {
    const shadowW = Math.round((hero.width || cw * 0.4) * 0.72);
    const shadowH = Math.max(18, Math.round((hero.height || ch * 0.4) * 0.08));
    const shadowX = Math.round((hero.x || 0) + ((hero.width || 0) - shadowW) / 2);
    const shadowY = Math.min(ch - shadowH - 8, Math.round((hero.y || 0) + (hero.height || 0) - shadowH * 0.55));
    const heroIdx = finalLayers.findIndex((l) => l.id === hero.id);
    const shadow: ShapeLayer = {
      id: `locked_product_shadow_${hero.id.slice(0, 8)}`,
      type: 'circle',
      name: 'Contact Shadow',
      x: shadowX,
      y: shadowY,
      width: shadowW,
      height: shadowH,
      rotation: 0,
      opacity: 0.34,
      visible: true,
      locked: false,
      color: '#050608',
      cornerRadius: 0,
      filters: {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        grayscale: 0,
        blur: 18,
        sepia: 0,
        hueRotate: 0,
        vignette: 0,
        opacity: 1,
      },
      aiProvenance: { source: 'procedural', role: 'decorative' },
    };
    finalLayers.splice(Math.max(0, heroIdx), 0, shadow);
    addedContactShadow = true;
  }

  return {
    layers: finalLayers,
    protected: true,
    addedContactShadow,
    adjustments: [
      `Locked real product "${lockedProduct.name}" aspect ratio (${(lockedProduct.aspectRatio || 1).toFixed(2)}) and immutable label source${addedContactShadow ? ' with grounded studio contact shadow' : ''}`,
    ],
  };
}

// ─── #6 Reference-Image DNA Deconstruction ────────────────────────────────────

export interface ReferenceDnaBlueprint {
  lightingMood: 'high-contrast-noir' | 'dramatic-chiaroscuro' | 'soft-daylight-editorial' | 'bright-minimal';
  layoutGeometry: {
    heroZone: Rect;
    headlineZone: Rect;
    ctaZone: Rect;
    asymmetric: boolean;
  };
  fontWeightContrast: {
    displayWeight: string;
    bodyWeight: string;
    scaleRatio: number;
    headingFont: string;
    bodyFont: string;
    accentFont: string;
  };
  paletteRoles: PaletteRoles603010;
  originalLayers: Layer[];
  copiedReferenceTextOrLogos: false;
  summary: string;
}

export function deconstructReferenceImageDna(
  inspection: VisualAssetInspection,
  userContent: {
    eyebrow?: string;
    headline: string;
    subhead?: string;
    ctaText?: string;
    prompt?: string;
  }
): ReferenceDnaBlueprint {
  const cw = inspection.canvasWidth || 1080;
  const ch = inspection.canvasHeight || 1080;
  const marginX = Math.round(cw * 0.07);
  const marginY = Math.round(ch * 0.08);

  // 1. Infer lighting mood from overall luminance + regional variance
  const lum = inspection.overallLuminance;
  const flatVar = inspection.varianceGrid.flat();
  const avgVar = flatVar.length ? flatVar.reduce((a, b) => a + b, 0) / flatVar.length : 0.1;
  const lightingMood: ReferenceDnaBlueprint['lightingMood'] =
    lum < 0.22
      ? avgVar > 0.14
        ? 'dramatic-chiaroscuro'
        : 'high-contrast-noir'
      : avgVar > 0.14
        ? 'soft-daylight-editorial'
        : 'bright-minimal';

  // 2. Sample 60-30-10 color ratios directly from reference pixels
  const paletteRoles = inspection.sampledPalette
    ? gradePaletteFromHeroPhoto(inspection.sampledPalette)
    : assignPaletteRoles603010(lum < 0.35 ? '#0D0F14' : '#F4F1EA');

  // 3. Extract layout geometry (hero focal zone + highest-scoring negative-space zone for user headline)
  const heroZone: Rect = {
    x: inspection.subjectBounds.x,
    y: inspection.subjectBounds.y,
    width: Math.max(Math.round(cw * 0.32), inspection.subjectBounds.width),
    height: Math.max(Math.round(ch * 0.32), inspection.subjectBounds.height),
  };
  const asymmetric = Math.abs(inspection.subjectBounds.centerX - cw / 2) > cw * 0.08;
  const bestClean = inspection.negativeSpaceRegions[0];
  const headlineZone: Rect = bestClean?.rect || {
    x: marginX,
    y: marginY + 40,
    width: Math.round(cw * 0.5),
    height: Math.round(ch * 0.24),
  };
  const ctaW = Math.min(340, Math.max(220, Math.round(headlineZone.width * 0.65)));
  const ctaH = 56;
  const ctaZone: Rect = {
    x: headlineZone.x,
    y: Math.min(ch - marginY - ctaH, headlineZone.y + headlineZone.height + 76),
    width: ctaW,
    height: ctaH,
  };

  // 4. Select contrast-by-era typography pairing matching lighting mood + prompt
  const pairing = selectContrastTypographyPairing(
    `${userContent.prompt || ''} ${lightingMood === 'dramatic-chiaroscuro' ? 'luxury editorial' : 'modern editorial'}`
  );
  const fontWeightContrast = {
    displayWeight: lightingMood === 'high-contrast-noir' ? '900' : '800',
    bodyWeight: '400',
    scaleRatio: 4.8,
    headingFont: pairing.heading,
    bodyFont: pairing.body,
    accentFont: pairing.accent || 'JetBrains Mono',
  };

  // 5. Reconstruct fresh editable layers containing STRICTLY the user's own copy (never copying reference text/logos)
  const eyebrowText = (userContent.eyebrow || 'NEW EDITION').toUpperCase();
  const headlineText = userContent.headline.trim() || 'ORIGINAL STUDIO EDITION';
  const subheadText = userContent.subhead || 'Rebuilt from structural DNA with your original brand content.';
  const ctaText = (userContent.ctaText || 'EXPLORE NOW').toUpperCase();
  const textAlign = bestClean?.recommendedTextAlign || 'left';
  const ctaGroupId = 'group_primary_cta';

  const originalLayers: Layer[] = [
    {
      id: `dna_bg_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Background Stage',
      x: 0,
      y: 0,
      width: cw,
      height: ch,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: paletteRoles.ground60,
      cornerRadius: 0,
      aiProvenance: { source: 'procedural', role: 'background' },
    } as ShapeLayer,
    {
      id: `dna_surface_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Hero Framing Stage',
      x: heroZone.x,
      y: heroZone.y,
      width: heroZone.width,
      height: heroZone.height,
      rotation: 0,
      opacity: 0.9,
      visible: true,
      locked: false,
      color: paletteRoles.surface30,
      cornerRadius: 16,
      aiProvenance: { source: 'procedural', role: 'decorative' },
    } as ShapeLayer,
    {
      id: `dna_eyebrow_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Eyebrow Label',
      text: eyebrowText,
      x: headlineZone.x,
      y: Math.max(marginY, headlineZone.y - 36),
      width: headlineZone.width,
      height: 24,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontSize: 15,
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: paletteRoles.accent10,
      fontFamily: fontWeightContrast.accentFont,
      textAlign,
      letterSpacing: 3,
      lineHeight: 1.2,
      textTransform: 'uppercase',
    } as TextLayer,
    {
      id: `dna_headline_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Display Headline',
      text: headlineText,
      x: headlineZone.x,
      y: headlineZone.y,
      width: headlineZone.width,
      height: Math.min(220, headlineZone.height),
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontSize: 74,
      fontWeight: fontWeightContrast.displayWeight,
      fontStyle: 'normal',
      textDecoration: 'none',
      color: paletteRoles.inkOnGround,
      fontFamily: fontWeightContrast.headingFont,
      textAlign,
      letterSpacing: -2.5,
      lineHeight: 0.98,
      textTransform: 'none',
    } as TextLayer,
    {
      id: `dna_subhead_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Subheadline',
      text: subheadText,
      x: headlineZone.x,
      y: headlineZone.y + Math.min(220, headlineZone.height) + 16,
      width: headlineZone.width,
      height: 52,
      rotation: 0,
      opacity: 0.86,
      visible: true,
      locked: false,
      fontSize: 22,
      fontWeight: fontWeightContrast.bodyWeight,
      fontStyle: 'normal',
      textDecoration: 'none',
      color: paletteRoles.inkOnGround,
      fontFamily: fontWeightContrast.bodyFont,
      textAlign,
      letterSpacing: 0,
      lineHeight: 1.35,
      textTransform: 'none',
    } as TextLayer,
    {
      id: `dna_cta_bg_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Primary CTA Background',
      x: ctaZone.x,
      y: ctaZone.y,
      width: ctaZone.width,
      height: ctaZone.height,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: paletteRoles.accent10,
      cornerRadius: 28,
      groupId: ctaGroupId,
      aiProvenance: { source: 'procedural', role: 'cta' },
    } as ShapeLayer,
    {
      id: `dna_cta_text_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Primary CTA Label',
      text: ctaText,
      x: ctaZone.x,
      y: ctaZone.y + Math.round((ctaZone.height - 22) / 2),
      width: ctaZone.width,
      height: 24,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontSize: 15,
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: paletteRoles.inkOnAccent,
      fontFamily: fontWeightContrast.accentFont,
      textAlign: 'center',
      letterSpacing: 2.2,
      lineHeight: 1.2,
      textTransform: 'uppercase',
      groupId: ctaGroupId,
      aiProvenance: { source: 'procedural', role: 'cta' },
    } as TextLayer,
  ];

  return {
    lightingMood,
    layoutGeometry: { heroZone, headlineZone, ctaZone, asymmetric },
    fontWeightContrast,
    paletteRoles,
    originalLayers,
    copiedReferenceTextOrLogos: false,
    summary: `Deconstructed reference DNA (${lightingMood}, ${asymmetric ? 'asymmetric' : 'balanced'} geometry, 60-30-10 palette ${paletteRoles.ground60}/${paletteRoles.surface30}/${paletteRoles.accent10}, ${fontWeightContrast.headingFont} + ${fontWeightContrast.bodyFont}) into fresh editable layers with zero copied text or logos.`,
  };
}

// ─── #7 Intelligent Auto-Reflow on Content Change ─────────────────────────────

export interface AutoReflowResult {
  layers: Layer[];
  reflowedLayerIds: string[];
  verticalDeltaPx: number;
  adjustments: string[];
}

function estimateTextBlockHeight(txt: TextLayer): number {
  const fontSize = Math.max(10, txt.fontSize || 24);
  const lineHeight = txt.lineHeight || 1.2;
  const width = Math.max(80, txt.width || 400);
  const paragraphs = String(txt.text || '').split('\n');
  const avgCharW = fontSize * 0.56;
  const charsPerLine = Math.max(4, Math.floor(width / avgCharW));
  let totalLines = 0;
  for (const para of paragraphs) {
    totalLines += Math.max(1, Math.ceil(para.length / charsPerLine));
  }
  return Math.ceil(totalLines * fontSize * lineHeight * 1.06);
}

export function autoReflowSiblingsAfterTextEdit(
  beforeLayers: Layer[],
  afterLayers: Layer[],
  editedLayerIds: string[],
  canvasSize: { width: number; height: number }
): AutoReflowResult {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  const bottomMargin = Math.round(ch * 0.05);

  const beforeById = new Map(beforeLayers.map((l) => [l.id, l]));
  const working = afterLayers.map((l) => ({ ...l }));
  const reflowedLayerIds = new Set<string>();
  const adjustments: string[] = [];
  let maxDeltaApplied = 0;

  for (const editedId of editedLayerIds) {
    const prev = beforeById.get(editedId);
    const currIdx = working.findIndex((l) => l.id === editedId);
    if (!prev || currIdx < 0 || prev.type !== 'text' || working[currIdx].type !== 'text') {
      continue;
    }

    const prevTxt = prev as TextLayer;
    const currTxt = working[currIdx] as TextLayer;
    const textChanged = prevTxt.text !== currTxt.text;
    const fontSizeChanged = prevTxt.fontSize !== currTxt.fontSize;
    if (!textChanged && !fontSizeChanged) {
      continue;
    }

    const prevHeight = Math.max(prevTxt.height || 0, estimateTextBlockHeight(prevTxt));
    const neededHeight = estimateTextBlockHeight(currTxt);
    const prevBottom = (prevTxt.y || 0) + prevHeight;

    // Update the edited text box height to fit its expanded content
    const nextHeight = Math.max(currTxt.height || 0, neededHeight);
    const deltaY = nextHeight - prevHeight;
    if (deltaY <= 4) {
      continue;
    }

    working[currIdx] = { ...currTxt, height: nextHeight };
    maxDeltaApplied = Math.max(maxDeltaApplied, deltaY);

    const editedLeft = currTxt.x || 0;
    const editedRight = editedLeft + (currTxt.width || cw * 0.5);
    const newBottom = (currTxt.y || 0) + nextHeight;

    // Push down every non-background sibling below this text block in the same horizontal column
    const siblingsBelow = working
      .map((l, idx) => ({ l, idx }))
      .filter(({ l }) => {
        if (l.id === editedId) {
          return false;
        }
        const isBg =
          l.aiProvenance?.role === 'background' || ((l.width || 0) >= cw * 0.88 && (l.height || 0) >= ch * 0.88);
        if (isBg) {
          return false;
        }
        const sx = l.x || 0;
        const sr = sx + (l.width || 80);
        const horizOverlap = Math.min(editedRight, sr) - Math.max(editedLeft, sx);
        const isBelow = (l.y || 0) >= prevBottom - 16;
        return horizOverlap > 16 && isBelow;
      })
      .sort((a, b) => (a.l.y || 0) - (b.l.y || 0));

    for (const { l, idx } of siblingsBelow) {
      const nextY = Math.min(ch - bottomMargin - (l.height || 24), Math.round((l.y || 0) + deltaY));
      if (nextY !== (l.y || 0)) {
        // Ensure no overlap with the expanded headline itself
        const safeY = Math.max(nextY, newBottom + 10);
        working[idx] = { ...l, y: Math.min(ch - bottomMargin - (l.height || 20), safeY) };
        reflowedLayerIds.add(l.id);
      }
    }

    if (reflowedLayerIds.size > 0) {
      adjustments.push(
        `Auto-reflowed ${reflowedLayerIds.size} sibling layer(s) down by ${deltaY}px after "${currTxt.name || currTxt.id}" expanded`
      );
    }
  }

  return {
    layers: working,
    reflowedLayerIds: Array.from(reflowedLayerIds),
    verticalDeltaPx: maxDeltaApplied,
    adjustments,
  };
}

// ─── #8 Smart Layer Grouping & Semantic Naming ────────────────────────────────

const MESSY_NAME_RE = /^(?:layer|text|rect|rectangle|shape|circle|img|image|box|item|el|element)[_\s-]?\d*$/i;

export interface SemanticGroupingResult {
  layers: Layer[];
  renamedCount: number;
  groupsCreated: string[];
  adjustments: string[];
}

export function applySemanticNamingAndGrouping(
  layers: Layer[],
  canvasSize: { width: number; height: number }
): SemanticGroupingResult {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  let renamedCount = 0;
  const groupsCreated: string[] = [];

  const textSorted = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));
  const topHeadlineId = textSorted[0]?.id;
  const secondTextId = textSorted[1]?.id;

  const working: Layer[] = layers.map((layer) => {
    const cloned = { ...layer };
    const rawName = (cloned.name || '').trim();
    const isMessy = !rawName || MESSY_NAME_RE.test(rawName);
    const role = cloned.aiProvenance?.role;

    const isBg =
      role === 'background' ||
      ((cloned.width || 0) >= cw * 0.88 && (cloned.height || 0) >= ch * 0.88 && cloned.type !== 'text');

    if (isMessy) {
      let cleanName = rawName || 'Studio Layer';
      if (isBg) {
        cleanName = 'Background Stage';
      } else if (cloned.type === 'image') {
        cleanName = role === 'locked_product_reference' ? 'Locked Product Cutout' : 'Hero Cutout';
      } else if (cloned.type === 'text') {
        if (cloned.id === topHeadlineId) {
          cleanName = 'Display Headline';
        } else if (role === 'cta') {
          cleanName = 'Primary CTA Label';
        } else if ((cloned as TextLayer).fontSize <= 18 && (cloned as TextLayer).textTransform === 'uppercase') {
          cleanName = 'Eyebrow Label';
        } else if (cloned.id === secondTextId) {
          cleanName = 'Subheadline';
        } else {
          cleanName = 'Supporting Copy';
        }
      } else if (cloned.type === 'rectangle' || cloned.type === 'circle' || cloned.type === 'triangle') {
        if (role === 'cta') {
          cleanName = 'Primary CTA Background';
        } else if ((cloned.height || 0) <= 3) {
          cleanName = 'Editorial Divider';
        } else if ((cloned.width || 0) <= cw * 0.32 && (cloned.height || 0) <= 90) {
          cleanName = 'Offer Badge';
        } else {
          cleanName = 'Accent Surface';
        }
      }

      if (cleanName !== rawName) {
        cloned.name = cleanName;
        renamedCount++;
      }
    }

    return cloned;
  });

  // Group spatially paired CTA Background + CTA Label and Offer Badge + Badge Text so they drag as 1 unit
  const shapes = working.filter(
    (l): l is ShapeLayer =>
      (l.type === 'rectangle' || l.type === 'circle') &&
      (l.width || 0) < cw * 0.7 &&
      (l.height || 0) >= 24 &&
      (l.height || 0) <= 140
  );

  let ctaIdx = 0;
  let badgeIdx = 0;

  for (const shape of shapes) {
    const sRect: Rect = { x: shape.x || 0, y: shape.y || 0, width: shape.width || 1, height: shape.height || 1 };
    const pairedTexts = working.filter((l): l is TextLayer => {
      if (l.type !== 'text') {
        return false;
      }
      const tRect: Rect = { x: l.x || 0, y: l.y || 0, width: l.width || 1, height: l.height || 1 };
      const overlap = rectIntersectionArea(sRect, tRect);
      const tArea = Math.max(1, tRect.width * tRect.height);
      return overlap / tArea >= 0.45;
    });

    if (pairedTexts.length === 0) {
      continue;
    }

    const isCta =
      shape.aiProvenance?.role === 'cta' ||
      /cta|button|shop|buy|book|start|get|order/i.test(`${shape.name} ${pairedTexts[0].text}`);

    const groupId =
      shape.groupId ||
      (isCta
        ? `group_primary_cta${ctaIdx++ > 0 ? `_${ctaIdx}` : ''}`
        : `group_offer_badge${badgeIdx++ > 0 ? `_${badgeIdx}` : ''}`);
    if (!groupsCreated.includes(groupId)) {
      groupsCreated.push(groupId);
    }

    const sIndex = working.findIndex((l) => l.id === shape.id);
    if (sIndex >= 0) {
      working[sIndex] = {
        ...working[sIndex],
        groupId,
        name: isCta ? 'Primary CTA Background' : 'Offer Badge',
      };
    }

    for (const pt of pairedTexts) {
      const tIndex = working.findIndex((l) => l.id === pt.id);
      if (tIndex >= 0) {
        working[tIndex] = {
          ...working[tIndex],
          groupId,
          name: isCta ? 'Primary CTA Label' : 'Offer Badge Label',
        };
      }
    }
  }

  const adjustments: string[] = [];
  if (renamedCount > 0 || groupsCreated.length > 0) {
    adjustments.push(
      `Semantic naming & grouping applied (${renamedCount} layer(s) named, ${groupsCreated.length} draggable lockup group(s): ${groupsCreated.join(', ') || 'none'})`
    );
  }

  return { layers: working, renamedCount, groupsCreated, adjustments };
}

// ─── #9 One-Command Campaign Pack Expansion ───────────────────────────────────

export interface CampaignPackExpansionResult {
  artboards: Artboard[];
  formatsGenerated: Array<'9:16 Story' | '16:9 Banner' | '4:5 Portrait' | '3D Product Mockup'>;
  summary: string;
}

function cloneForArtboard(layers: Layer[]): Layer[] {
  return layers.map((l) => ({
    ...structuredClone(l),
    id: `${l.id.slice(0, 8)}_${uuidv4().slice(0, 6)}`,
  }));
}

function isHeroVisual(layer: Layer, srcW: number, srcH: number): boolean {
  if (layer.type !== 'image') {
    return false;
  }
  const isBg =
    layer.aiProvenance?.role === 'background' ||
    ((layer.width || 0) >= srcW * 0.88 && (layer.height || 0) >= srcH * 0.88);
  return !isBg;
}

function isBgRectOrImg(layer: Layer, srcW: number, srcH: number): boolean {
  return (
    layer.aiProvenance?.role === 'background' ||
    ((layer.type === 'image' || layer.type === 'rectangle') &&
      (layer.width || 0) >= srcW * 0.88 &&
      (layer.height || 0) >= srcH * 0.88)
  );
}

function recomposeVerticalFormat(
  hero: Artboard,
  dstW: number,
  dstH: number,
  label: string,
  offsetX: number,
  applySocialSafeZone: boolean,
  lockedProduct?: LockedProductReference | null
): Artboard {
  const srcW = hero.width || 1080;
  const srcH = hero.height || 1080;
  const safeLeft = Math.round(dstW * 0.08);
  const contentW = Math.round(dstW * 0.84);
  let textY = applySocialSafeZone ? Math.round(dstH * 0.14) : Math.round(dstH * 0.08);

  let layers = cloneForArtboard(hero.layers || []).map((layer) => {
    if (isBgRectOrImg(layer, srcW, srcH)) {
      return { ...layer, x: 0, y: 0, width: dstW, height: dstH };
    }
    if (isHeroVisual(layer, srcW, srcH)) {
      const origRatio = (layer.width || 1) / Math.max(1, layer.height || 1);
      const box = fitRectPreservingAspectRatio(
        {
          x: safeLeft,
          y: Math.round(dstH * 0.36),
          width: contentW,
          height: Math.round(dstH * 0.36),
        },
        origRatio
      );
      return { ...layer, ...box };
    }
    if (layer.type === 'text') {
      const txt = layer as TextLayer;
      const isCta = txt.aiProvenance?.role === 'cta' || /cta/i.test(txt.name || '');
      const nextFontSize = Math.max(14, Math.min(112, Math.round((txt.fontSize || 32) * (dstW / srcW) * 0.96)));
      if (isCta) {
        const ctaY = applySocialSafeZone ? Math.round(dstH * 0.74) : Math.round(dstH * 0.86);
        return { ...txt, x: safeLeft, y: ctaY, width: Math.min(contentW, 380), fontSize: nextFontSize };
      }
      const placedY = textY;
      const estH = Math.max(36, Math.round(nextFontSize * 1.4));
      textY += estH + 18;
      return {
        ...txt,
        x: safeLeft,
        y: placedY,
        width: contentW,
        height: estH,
        fontSize: nextFontSize,
      };
    }
    // CTA button shapes
    if (layer.aiProvenance?.role === 'cta' || /cta/i.test(layer.name || '')) {
      const ctaY = applySocialSafeZone ? Math.round(dstH * 0.73) : Math.round(dstH * 0.85);
      return { ...layer, x: safeLeft, y: ctaY, width: Math.min(contentW, 380), height: 58 };
    }
    // Scale other shapes preserving proportion
    const scale = Math.min(dstW / srcW, dstH / srcH);
    return {
      ...layer,
      x: Math.round((layer.x || 0) * (dstW / srcW)),
      y: Math.round((layer.y || 0) * (dstH / srcH)),
      width: Math.max(12, Math.round((layer.width || 40) * scale)),
      height: Math.max(1, Math.round((layer.height || 20) * scale)),
    };
  });

  if (lockedProduct) {
    layers = enforceLockedProductReferenceOnLayers(layers, dstW, dstH, lockedProduct);
  }
  if (applySocialSafeZone) {
    layers = enforcePlatformSafeZones(layers, { width: dstW, height: dstH }, 'Instagram Reel 9:16 Story').layers;
  }

  return {
    id: `ab_pack_${uuidv4().slice(0, 6)}`,
    name: `${hero.name || 'Campaign'} — ${label}`,
    x: offsetX,
    y: hero.y || 0,
    width: dstW,
    height: dstH,
    backgroundColor: hero.backgroundColor || '#0D0F14',
    layers,
  };
}

function recomposeHorizontalBanner(
  hero: Artboard,
  dstW: number,
  dstH: number,
  offsetX: number,
  lockedProduct?: LockedProductReference | null
): Artboard {
  const srcW = hero.width || 1080;
  const srcH = hero.height || 1080;
  const padX = Math.round(dstW * 0.06);
  const leftColW = Math.round(dstW * 0.46);
  let textCursorY = Math.round(dstH * 0.16);

  let layers = cloneForArtboard(hero.layers || []).map((layer) => {
    if (isBgRectOrImg(layer, srcW, srcH)) {
      return { ...layer, x: 0, y: 0, width: dstW, height: dstH };
    }
    if (isHeroVisual(layer, srcW, srcH)) {
      const origRatio = (layer.width || 1) / Math.max(1, layer.height || 1);
      const box = fitRectPreservingAspectRatio(
        {
          x: Math.round(dstW * 0.54),
          y: Math.round(dstH * 0.09),
          width: Math.round(dstW * 0.4),
          height: Math.round(dstH * 0.82),
        },
        origRatio
      );
      return { ...layer, ...box };
    }
    if (layer.type === 'text') {
      const txt = layer as TextLayer;
      const isCta = txt.aiProvenance?.role === 'cta' || /cta/i.test(txt.name || '');
      const nextFontSize = Math.max(16, Math.min(116, Math.round((txt.fontSize || 32) * 1.05)));
      if (isCta) {
        return {
          ...txt,
          x: padX,
          y: Math.round(dstH * 0.77),
          width: 340,
          fontSize: Math.max(15, Math.min(20, nextFontSize)),
          textAlign: 'center' as const,
        };
      }
      const placedY = Math.min(Math.round(dstH * 0.68), textCursorY);
      const estH = Math.max(38, Math.round(nextFontSize * 1.35));
      textCursorY += estH + 22;
      return {
        ...txt,
        x: padX,
        y: placedY,
        width: leftColW,
        height: estH,
        fontSize: nextFontSize,
        textAlign: 'left' as const,
      };
    }
    if (layer.aiProvenance?.role === 'cta' || /cta/i.test(layer.name || '')) {
      return { ...layer, x: padX, y: Math.round(dstH * 0.75), width: 340, height: 60 };
    }
    return {
      ...layer,
      x: padX,
      y: Math.min(Math.round(dstH * 0.86), Math.round((layer.y || 0) * (dstH / srcH))),
      width: Math.min(leftColW, Math.round((layer.width || 120) * (dstW / srcW))),
      height: Math.max(1, Math.round((layer.height || 12) * (dstH / srcH))),
    };
  });

  if (lockedProduct) {
    layers = enforceLockedProductReferenceOnLayers(layers, dstW, dstH, lockedProduct);
  }

  return {
    id: `ab_pack_banner_${uuidv4().slice(0, 6)}`,
    name: `${hero.name || 'Campaign'} — 16:9 Banner`,
    x: offsetX,
    y: hero.y || 0,
    width: dstW,
    height: dstH,
    backgroundColor: hero.backgroundColor || '#0D0F14',
    layers,
  };
}

function buildProductMockupArtboard(
  hero: Artboard,
  offsetX: number,
  lockedProduct?: LockedProductReference | null
): Artboard {
  const W = 1200;
  const H = 1200;
  const srcW = hero.width || 1080;
  const srcH = hero.height || 1080;

  const heroImage = (hero.layers || []).find((l) => isHeroVisual(l, srcW, srcH)) as ImageLayer | undefined;
  const headline = (hero.layers || [])
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];

  const bgHex = hero.backgroundColor || '#0E1015';
  const roles = assignPaletteRoles603010(bgHex);

  const layers: Layer[] = [
    {
      id: `mockup_studio_bg_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Studio Cyclorama Stage',
      x: 0,
      y: 0,
      width: W,
      height: H,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: roles.ground60,
      cornerRadius: 0,
      aiProvenance: { source: 'procedural', role: 'background' },
    } as ShapeLayer,
    {
      id: `mockup_floor_shadow_${uuidv4().slice(0, 6)}`,
      type: 'circle',
      name: 'Contact Shadow',
      x: 240,
      y: 950,
      width: 720,
      height: 76,
      rotation: 0,
      opacity: 0.42,
      visible: true,
      locked: false,
      color: '#030406',
      cornerRadius: 0,
      filters: {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        grayscale: 0,
        blur: 24,
        sepia: 0,
        hueRotate: 0,
        vignette: 0,
        opacity: 1,
      },
      aiProvenance: { source: 'procedural', role: 'decorative' },
    } as ShapeLayer,
    {
      id: `mockup_card_frame_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: '3D Poster Mockup Frame',
      x: 210,
      y: 150,
      width: 780,
      height: 820,
      rotation: -4,
      opacity: 1,
      visible: true,
      locked: false,
      color: roles.surface30,
      cornerRadius: 24,
      stroke: { color: roles.inkOnGround, width: 1, opacity: 0.16 },
      shadow: { color: 'rgba(0,0,0,0.45)', blur: 40, offsetX: 16, offsetY: 28 },
      aiProvenance: { source: 'procedural', role: 'decorative' },
    } as ShapeLayer,
  ];

  if (heroImage) {
    const origRatio = lockedProduct?.aspectRatio || (heroImage.width || 1) / Math.max(1, heroImage.height || 1);
    const box = fitRectPreservingAspectRatio({ x: 310, y: 240, width: 580, height: 520 }, origRatio);
    layers.push({
      ...structuredClone(heroImage),
      id: `mockup_hero_${uuidv4().slice(0, 6)}`,
      name: 'Mockup Hero Subject',
      ...box,
      rotation: -4,
    });
  }

  if (headline) {
    layers.push({
      ...structuredClone(headline),
      id: `mockup_title_${uuidv4().slice(0, 6)}`,
      name: 'Display Headline',
      x: 270,
      y: 780,
      width: 660,
      height: 120,
      fontSize: Math.min(68, Math.max(34, Math.round((headline.fontSize || 56) * 0.78))),
      textAlign: 'center',
      rotation: -4,
    });
  }

  const finalLayers = lockedProduct ? enforceLockedProductReferenceOnLayers(layers, W, H, lockedProduct) : layers;

  return {
    id: `ab_pack_mockup_${uuidv4().slice(0, 6)}`,
    name: `${hero.name || 'Campaign'} — 3D Product Mockup`,
    x: offsetX,
    y: hero.y || 0,
    width: W,
    height: H,
    backgroundColor: roles.ground60,
    layers: finalLayers,
  };
}

export function expandHeroToCampaignPack(
  heroArtboard: Artboard,
  _brandKit?: BrandKit | null,
  lockedProduct?: LockedProductReference | null
): CampaignPackExpansionResult {
  const GAP = 160;
  let cursorX = (heroArtboard.x || 0) + (heroArtboard.width || 1080) + GAP;

  const story = recomposeVerticalFormat(heroArtboard, 1080, 1920, '9:16 Story', cursorX, true, lockedProduct);
  cursorX += story.width + GAP;

  const banner = recomposeHorizontalBanner(heroArtboard, 1920, 1080, cursorX, lockedProduct);
  cursorX += banner.width + GAP;

  const portrait = recomposeVerticalFormat(heroArtboard, 1080, 1350, '4:5 Portrait', cursorX, false, lockedProduct);
  cursorX += portrait.width + GAP;

  const mockup = buildProductMockupArtboard(heroArtboard, cursorX, lockedProduct);

  const artboards = [story, banner, portrait, mockup];
  const formatsGenerated: CampaignPackExpansionResult['formatsGenerated'] = [
    '9:16 Story',
    '16:9 Banner',
    '4:5 Portrait',
    '3D Product Mockup',
  ];

  return {
    artboards,
    formatsGenerated,
    summary: `Expanded "${heroArtboard.name || 'Hero'}" into 4 re-composed campaign artboards: ${formatsGenerated.join(', ')}.`,
  };
}

// ─── #10 Failure-Aware Self-Recovery ──────────────────────────────────────────

export type ToolFailureCategory =
  | 'provider_timeout'
  | 'rate_limit'
  | 'invalid_cutout'
  | 'missing_layer_id'
  | 'asset_unavailable'
  | 'unknown';

export interface ToolRecoveryPlan {
  category: ToolFailureCategory;
  recoverable: boolean;
  strategy:
    | 'fallback_stock_photo'
    | 'preserve_framed_image'
    | 'resolve_closest_layer_id'
    | 'retry_with_fallback_model'
    | 'none';
  reason: string;
  suggestedTool?: string;
  suggestedArgs?: Record<string, any>;
}

export function classifyToolFailureAndPlanRecovery(
  toolName: string,
  args: Record<string, any>,
  errorMessage: string,
  artboard: Artboard | null
): ToolRecoveryPlan {
  const errLower = (errorMessage || '').toLowerCase();

  // 1. Image generation timeout / rate limit / provider outage -> fallback stock photography
  if (toolName === 'generate_image_asset') {
    const isTimeout = /timeout|timed out|abort|network|504|502|503|unavailable/.test(errLower);
    const isRateLimit = /429|rate limit|quota|too many requests/.test(errLower);
    const category: ToolFailureCategory = isRateLimit
      ? 'rate_limit'
      : isTimeout
        ? 'provider_timeout'
        : 'asset_unavailable';

    const query = String(args.prompt || args.name || 'studio editorial photography')
      .replace(/\b(isolated|transparent|alpha|4k|8k|photorealistic|no text|no watermarks)\b/gi, '')
      .trim()
      .slice(0, 60);

    return {
      category,
      recoverable: true,
      strategy: 'fallback_stock_photo',
      reason: `Image generator encountered ${category} ("${errorMessage}"). Gracefully switching to curated stock photography for "${query || 'editorial visual'}".`,
      suggestedTool: 'search_stock_photos',
      suggestedArgs: { query: query || 'editorial studio photography', limit: 3 },
    };
  }

  // 2. Background removal failure -> preserve original image with crisp framed border/shadow
  if (toolName === 'remove_layer_background') {
    return {
      category: 'invalid_cutout',
      recoverable: Boolean(args.layerId),
      strategy: 'preserve_framed_image',
      reason: `Cutout provider failed ("${errorMessage}"). Preserving intact subject image with clean editorial framing instead of leaving a broken cutout.`,
      suggestedTool: 'update_layers_batch',
      suggestedArgs: args.layerId
        ? {
            patches: [
              {
                id: args.layerId,
                updates: {
                  cornerRadius: 16,
                  shadow: { color: 'rgba(0,0,0,0.35)', blur: 28, offsetX: 0, offsetY: 14 },
                },
              },
            ],
          }
        : undefined,
    };
  }

  // 3. Unknown / missing layer ID -> match closest layer from live tree
  if (/unknown layer|not found|missing/i.test(errLower) && artboard?.layers?.length) {
    const requestedToken = String(
      args.layerId || (Array.isArray(args.patches) ? args.patches[0]?.id : '') || ''
    ).toLowerCase();
    const match =
      artboard.layers.find((l) => (l.name || '').toLowerCase().includes(requestedToken)) ||
      artboard.layers.find((l) => l.type === 'text') ||
      artboard.layers[artboard.layers.length - 1];

    if (match) {
      return {
        category: 'missing_layer_id',
        recoverable: true,
        strategy: 'resolve_closest_layer_id',
        reason: `Layer ID "${requestedToken}" was missing; self-recovered by binding to live layer [${match.id}] "${match.name}".`,
        suggestedTool: toolName,
        suggestedArgs:
          toolName === 'update_layers_batch' && Array.isArray(args.patches)
            ? {
                patches: args.patches.map((p: any, i: number) => (i === 0 ? { ...p, id: match.id } : p)),
              }
            : { ...args, layerId: match.id },
      };
    }
  }

  return {
    category: 'unknown',
    recoverable: false,
    strategy: 'none',
    reason: errorMessage || `Tool ${toolName} failed without an automatic fallback.`,
  };
}
