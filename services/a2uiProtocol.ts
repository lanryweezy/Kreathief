/**
 * Kreathief A2UI (Agent-to-UI) v0.9 Protocol & Deterministic Surface Builders
 *
 * Implements Google A2UI-inspired declarative surfaces using a strict, trusted
 * Kreathief studio component catalog. Surfaces are generated in <2ms on the client
 * and rendered inline inside AssistantPanel with reactive data-model bindings.
 */

import { v4 as uuidv4 } from '../utils/uuid';
import { Artboard, BrandKit, Layer, ShapeLayer, TextLayer } from '../types';
import { computeWcagContrastRatio } from './canvasDesignLinter';
import { auditArtboardAgainstBrandKit, BrandGuardrailAuditResult } from './brandGuardrailsEngine';
import { AI_CREDIT_COSTS } from '../config/creditCosts';
import type { ClarificationResult } from './clarificationEngine';
import type { HybridExplodeResult } from './hybridLayerExploder';

export type A2UISurfaceKind =
  | 'art_direction'
  | 'post_explode'
  | 'live_properties'
  | 'brand_guardrail'
  | 'billing_upgrade';

export const A2UI_TRUSTED_CATALOG = [
  'Column',
  'Row',
  'SectionHeader',
  'ColorSwatchPicker',
  'ChoicePills',
  'TextInput',
  'FontSelector',
  'SliderControl',
  'CopyEditorList',
  'ContrastBadge',
  'ExportCard',
  'GuardrailChecklist',
  'ActionBar',
] as const;

export type A2UIComponentType = (typeof A2UI_TRUSTED_CATALOG)[number];

const TRUSTED_CATALOG_SET = new Set<string>(A2UI_TRUSTED_CATALOG);

export interface A2UIComponentNode {
  id: string;
  type: A2UIComponentType;
  props: Record<string, unknown>;
}

export interface A2UISurface {
  version: '0.9';
  surfaceId: string;
  kind: A2UISurfaceKind;
  title: string;
  subtitle?: string;
  rootId: string;
  components: Record<string, A2UIComponentNode>;
  dataModel: Record<string, unknown>;
  createdAt: number;
  dismissed?: boolean;
  hasMutations?: boolean;
}

export interface A2UIUserAction {
  surfaceId: string;
  surfaceKind: A2UISurfaceKind;
  action: string;
  payload?: Record<string, unknown>;
  dataModel: Record<string, unknown>;
}

export type A2UIMessageEnvelope =
  | { type: 'surfaceUpdate'; surface: A2UISurface }
  | { type: 'dataModelUpdate'; surfaceId: string; patch: Record<string, unknown> }
  | { type: 'deleteSurface'; surfaceId: string };

/**
 * Validates that an A2UI surface contains only trusted catalog components,
 * a valid root node, and an acyclic component tree.
 */
export function validateA2UISurface(surface: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!surface || typeof surface !== 'object') {
    return { valid: false, errors: ['Surface must be an object.'] };
  }

  const s = surface as Partial<A2UISurface>;
  if (!s.surfaceId || typeof s.surfaceId !== 'string') {
    errors.push('Missing or invalid surfaceId.');
  }
  if (!s.rootId || typeof s.rootId !== 'string') {
    errors.push('Missing or invalid rootId.');
  }
  if (!s.components || typeof s.components !== 'object') {
    return { valid: false, errors: [...errors, 'Missing components dictionary.'] };
  }

  const components = s.components as Record<string, A2UIComponentNode>;
  if (s.rootId && !components[s.rootId]) {
    errors.push(`rootId "${s.rootId}" does not exist in components.`);
  }

  for (const [id, node] of Object.entries(components)) {
    if (!node || typeof node !== 'object') {
      errors.push(`Component "${id}" is not an object.`);
      continue;
    }
    if (!TRUSTED_CATALOG_SET.has(node.type)) {
      errors.push(`Untrusted component type "${String(node.type)}" on node "${id}".`);
    }
    if (!node.props || typeof node.props !== 'object') {
      errors.push(`Component "${id}" is missing props.`);
    }
  }

  // Detect cycles across Column / Row children
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (nodeId: string) => {
    if (visiting.has(nodeId)) {
      errors.push(`Cycle detected at component "${nodeId}".`);
      return;
    }
    if (visited.has(nodeId)) {
      return;
    }
    const node = components[nodeId];
    if (!node) {
      return;
    }
    visiting.add(nodeId);
    const children = Array.isArray(node.props?.children) ? (node.props.children as string[]) : [];
    for (const childId of children) {
      if (typeof childId === 'string') {
        if (!components[childId]) {
          errors.push(`Child "${childId}" referenced by "${nodeId}" does not exist.`);
        } else {
          visit(childId);
        }
      }
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
  };

  if (s.rootId && components[s.rootId]) {
    visit(s.rootId);
  }

  return { valid: errors.length === 0, errors };
}

/** Reads a dot-separated path (e.g. "copy.layer_1") from an A2UI dataModel. */
export function getDataAtPath(dataModel: Record<string, unknown>, path: string): unknown {
  if (!path) {
    return undefined;
  }
  const parts = path.split('.').filter(Boolean);
  let cursor: any = dataModel;
  for (const part of parts) {
    if (cursor === null || cursor === undefined || typeof cursor !== 'object') {
      return undefined;
    }
    cursor = cursor[part];
  }
  return cursor;
}

/** Immutably writes a dot-separated path into an A2UI dataModel. */
export function setDataAtPath(
  dataModel: Record<string, unknown>,
  path: string,
  value: unknown
): Record<string, unknown> {
  const parts = path.split('.').filter(Boolean);
  if (parts.length === 0) {
    return { ...dataModel };
  }
  const nextRoot: Record<string, unknown> = { ...dataModel };
  let cursor: Record<string, unknown> = nextRoot;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const existing = cursor[key];
    const clonedChild =
      existing && typeof existing === 'object' && !Array.isArray(existing)
        ? { ...(existing as Record<string, unknown>) }
        : {};
    cursor[key] = clonedChild;
    cursor = clonedChild;
  }
  cursor[parts[parts.length - 1]] = value;
  return nextRoot;
}

export interface PaletteOption {
  id: string;
  label: string;
  colors: string[];
}

export const ART_DIRECTION_RATIO_OPTIONS = [
  { id: '4:5', label: '4:5 Portrait', width: 1080, height: 1350, note: '1080x1350' },
  { id: '9:16', label: '9:16 Story', width: 1080, height: 1920, note: '1080x1920' },
  { id: '1:1', label: '1:1 Square', width: 1080, height: 1080, note: '1080x1080' },
  { id: '16:9', label: '16:9 Wide', width: 1280, height: 720, note: '1280x720' },
  { id: 'A4', label: 'A4 Print', width: 2480, height: 3508, note: '2480x3508' },
] as const;

export const ART_DIRECTION_PALETTES: PaletteOption[] = [
  { id: 'obsidian-gold', label: 'Obsidian & Gold', colors: ['#0B0B0D', '#F8FAFC', '#D4AF37', '#1C1917'] },
  { id: 'editorial-ivory', label: 'Editorial Ivory', colors: ['#FAF6EE', '#18181B', '#9A6B2F', '#E7DEC8'] },
  { id: 'cyber-electric', label: 'Cyber Electric', colors: ['#070B19', '#F1F5F9', '#38BDF8', '#A855F7'] },
  { id: 'warm-terracotta', label: 'Warm Terracotta', colors: ['#1E1410', '#FFF7ED', '#EA580C', '#FDBA74'] },
];

export const SURFACE_FX_OPTIONS = [
  { id: 'flat', label: 'Flat Clean' },
  { id: 'liquid-chrome', label: 'Liquid Chrome' },
  { id: 'gold-chrome', label: 'Gold Chrome' },
  { id: 'neon-glow', label: 'Neon Glow' },
  { id: 'hard-shadow', label: 'Hard Shadow' },
] as const;

function inferAspectRatioId(size?: { width: number; height: number }): string {
  if (!size) {
    return '4:5';
  }
  const match = ART_DIRECTION_RATIO_OPTIONS.find((r) => r.width === size.width && r.height === size.height);
  if (match) {
    return match.id;
  }
  if (size.height > size.width * 1.55) {
    return '9:16';
  }
  if (size.width > size.height * 1.4) {
    return '16:9';
  }
  if (size.width === size.height) {
    return '1:1';
  }
  return '4:5';
}

/**
 * Surface 1: Dynamic Clarification & Art-Direction Surface.
 * Replaces plain-text clarification Q&A with interactive palette swatches,
 * aspect ratio pills, mood choices, and 1-click direction launch.
 */
export function buildArtDirectionA2UISurface(params: {
  prompt: string;
  brandKit?: BrandKit | null;
  currentSize?: { width: number; height: number };
  clarification?: ClarificationResult | null;
}): A2UISurface {
  const surfaceId = `a2ui_art_${uuidv4().slice(0, 8)}`;
  const palettes: PaletteOption[] = [];

  if (params.brandKit && Array.isArray(params.brandKit.colors) && params.brandKit.colors.length > 0) {
    palettes.push({
      id: `brand:${params.brandKit.id}`,
      label: `${params.brandKit.name} Kit`,
      colors: params.brandKit.colors.slice(0, 4),
    });
  }
  palettes.push(...ART_DIRECTION_PALETTES);

  const defaultPaletteId = palettes[0].id;
  const defaultRatioId = inferAspectRatioId(params.currentSize);

  const rootChildren: string[] = ['header'];
  const components: Record<string, A2UIComponentNode> = {
    header: {
      id: 'header',
      type: 'SectionHeader',
      props: {
        title: 'Art Direction Studio',
        subtitle: `Configure visual tokens for "${params.prompt.slice(0, 64)}"`,
        badge: 'Interactive Brief',
        tone: 'brand',
      },
    },
  };

  // Embed non-visual missing brief questions (e.g., subject, headline, audience) directly inside this single A2UI surface
  const extraQuestions = (params.clarification?.questions || [])
    .filter((q) => !/^(palette|format|dimensions|size|tone|mood|style)$/i.test(String(q.requirementKey)))
    .slice(0, 2);

  for (const q of extraQuestions) {
    const key = String(q.requirementKey);
    const bindPath = `answers.${key}`;
    if (Array.isArray(q.options) && q.options.length > 0) {
      const choiceId = `q_choice_${key}`;
      rootChildren.push(choiceId);
      components[choiceId] = {
        id: choiceId,
        type: 'ChoicePills',
        props: {
          label: q.question,
          fieldKey: key,
          bindPath,
          action: 'art_direction.answer_field',
          options: q.options.map((opt) => ({ id: opt, label: opt })),
        },
      };
    }
    if (q.allowFreeText !== false || !q.options || q.options.length === 0) {
      const inputId = `q_input_${key}`;
      rootChildren.push(inputId);
      components[inputId] = {
        id: inputId,
        type: 'TextInput',
        props: {
          label: q.options && q.options.length > 0 ? 'Or type your own details' : q.question,
          placeholder: q.suggestedDefault || 'Type your answer...',
          fieldKey: key,
          bindPath,
          action: 'art_direction.answer_field',
        },
      };
    }
  }

  rootChildren.push('palette', 'ratio', 'mood', 'actions');

  components.palette = {
    id: 'palette',
    type: 'ColorSwatchPicker',
    props: {
      label: 'Color Direction',
      mode: 'palette',
      bindPath: 'paletteId',
      action: 'art_direction.select_palette',
      palettes,
    },
  };
  components.ratio = {
    id: 'ratio',
    type: 'ChoicePills',
    props: {
      label: 'Canvas Format',
      bindPath: 'aspectRatio',
      action: 'art_direction.select_ratio',
      options: ART_DIRECTION_RATIO_OPTIONS.map((r) => ({
        id: r.id,
        label: r.label,
        hint: r.note,
      })),
    },
  };
  components.mood = {
    id: 'mood',
    type: 'ChoicePills',
    props: {
      label: 'Visual Mood',
      bindPath: 'mood',
      action: 'art_direction.select_mood',
      options: [
        { id: 'Editorial Luxury', label: 'Editorial Luxury' },
        { id: 'Bold Streetwear', label: 'Bold Streetwear' },
        { id: 'Swiss Minimal', label: 'Swiss Minimal' },
        { id: 'Liquid Glass', label: 'Liquid Glass' },
      ],
    },
  };
  components.actions = {
    id: 'actions',
    type: 'ActionBar',
    props: {
      buttons: [
        {
          id: 'apply_generate',
          label: 'Apply Direction & Generate',
          action: 'art_direction.apply_and_generate',
          variant: 'primary',
          creditCost: AI_CREDIT_COSTS.generatePro,
        },
        {
          id: 'use_judgment',
          label: 'Use AI Judgment',
          action: 'art_direction.proceed_assumptions',
          variant: 'ghost',
        },
        {
          id: 'edit_prompt',
          label: 'Edit Prompt',
          action: 'art_direction.dismiss',
          variant: 'ghost',
        },
      ],
    },
  };
  components.root = {
    id: 'root',
    type: 'Column',
    props: {
      children: rootChildren,
      gap: 'md',
    },
  };

  return {
    version: '0.9',
    surfaceId,
    kind: 'art_direction',
    title: 'Art Direction Studio',
    subtitle: 'Pick palette, format, and mood directly before generating.',
    rootId: 'root',
    components,
    dataModel: {
      prompt: params.prompt,
      paletteId: defaultPaletteId,
      aspectRatio: defaultRatioId,
      mood: 'Editorial Luxury',
      answers: {},
      palettes,
    },
    createdAt: Date.now(),
  };
}

/**
 * Surface 2: Context-Aware Post-Explode Surface.
 * Adapts to what `hybridLayerExploder` actually found (editable copy inputs + 1-click translate,
 * active Brand Kit application toggle, and .PSD / Video / 6x Campaign exports).
 */
export function buildPostExplodeA2UISurface(params: {
  result: HybridExplodeResult;
  sourceLayerName: string;
  brandKit?: BrandKit | null;
}): A2UISurface {
  const surfaceId = `a2ui_explode_${uuidv4().slice(0, 8)}`;
  const { result, sourceLayerName, brandKit } = params;
  const textItems = (result.textLayers || []).slice(0, 6).map((tl) => ({
    layerId: tl.id,
    label: tl.name || 'Text Layer',
    bindPath: `copy.${tl.id}`,
    text: tl.text || '',
  }));

  const copyMap: Record<string, string> = {};
  for (const item of textItems) {
    copyMap[item.layerId] = item.text;
  }

  const rootChildren: string[] = ['header'];
  const components: Record<string, A2UIComponentNode> = {
    header: {
      id: 'header',
      type: 'SectionHeader',
      props: {
        title: 'Exploded Layers Ready',
        subtitle: `${result.stats.rgbaCount} RGBA object(s), ${result.stats.shapeCount} vector shape(s), ${result.stats.textCount} editable text layer(s) from "${sourceLayerName}".`,
        badge: result.stats.backgroundTextCleaned ? 'Text Cleaned' : 'Layered',
        tone: 'cyan',
      },
    },
  };

  if (textItems.length > 0) {
    rootChildren.push('copyEditor');
    components.copyEditor = {
      id: 'copyEditor',
      type: 'CopyEditorList',
      props: {
        label: 'Quick-Edit Extracted Copy & Localize',
        items: textItems,
        editAction: 'post_explode.edit_copy',
        translateAction: 'post_explode.translate_copy',
        languages: ['French', 'Spanish', 'Yoruba', 'Arabic', 'Pidgin'],
      },
    };
  }

  if (brandKit) {
    rootChildren.push('brandBar');
    components.brandBar = {
      id: 'brandBar',
      type: 'ActionBar',
      props: {
        buttons: [
          {
            id: 'apply_brand',
            label: `Apply Brand Kit (${brandKit.name})`,
            action: 'post_explode.apply_brand_kit',
            variant: 'amber',
          },
        ],
      },
    };
  }

  rootChildren.push('exportCard');
  components.exportCard = {
    id: 'exportCard',
    type: 'ExportCard',
    props: {
      label: 'Next Studio Actions',
      items: [
        {
          id: 'psd',
          label: 'Download .PSD',
          description: 'Multi-layer Photoshop file',
          action: 'post_explode.export_psd',
          creditCost: AI_CREDIT_COSTS.exportPsd,
        },
        {
          id: 'video',
          label: 'Render 4s Video',
          description: 'Kinetic motion reel',
          action: 'post_explode.export_video',
          creditCost: AI_CREDIT_COSTS.videoReelLocal,
        },
        {
          id: 'campaign',
          label: 'Multiply to 6 Formats',
          description: 'Carousel, Reel, Thumb & Flyer',
          action: 'post_explode.multiply_campaign',
          creditCost: AI_CREDIT_COSTS.multiplyCampaign,
        },
      ],
    },
  };

  components.root = {
    id: 'root',
    type: 'Column',
    props: {
      children: rootChildren,
      gap: 'md',
    },
  };

  return {
    version: '0.9',
    surfaceId,
    kind: 'post_explode',
    title: 'Exploded Layers Ready',
    rootId: 'root',
    components,
    dataModel: {
      sourceLayerName,
      explodedTextLayerIds: result.textLayers.map((t) => t.id),
      explodedShapeLayerIds: result.shapeLayers.map((s) => s.id),
      explodedLayerIds: result.allLayers.map((l) => l.id),
      copy: copyMap,
    },
    createdAt: Date.now(),
  };
}

function buildContrastProps(fgColor: string, bgColor: string): Record<string, unknown> {
  const ratio = computeWcagContrastRatio(fgColor, bgColor);
  const roundedRatio = ratio ? Math.round(ratio * 100) / 100 : null;
  const passesAA = roundedRatio !== null ? roundedRatio >= 4.5 : true;
  const passesAAA = roundedRatio !== null ? roundedRatio >= 7.0 : true;
  return {
    fgColor,
    bgColor,
    ratio: roundedRatio,
    passesAA,
    passesAAA,
    fixAction: !passesAA ? 'layer.fix_contrast' : undefined,
    fixLabel: 'Auto-Fix Contrast',
  };
}

/**
 * Updates ContrastBadge node props and color in a `live_properties` A2UI surface.
 */
export function refreshLiveContrastInSurface(surface: A2UISurface, fgColor: string, bgColor: string): A2UISurface {
  const nextDataModel = setDataAtPath(surface.dataModel, 'color', fgColor);
  const contrastNode = surface.components.contrast;
  if (!contrastNode || contrastNode.type !== 'ContrastBadge') {
    return { ...surface, dataModel: nextDataModel };
  }
  return {
    ...surface,
    dataModel: nextDataModel,
    components: {
      ...surface.components,
      contrast: {
        ...contrastNode,
        props: buildContrastProps(fgColor, bgColor),
      },
    },
  };
}

/**
 * Surface 3: Live Property Sliders Inline in Chat.
 * Emitted immediately after a Copilot mutation so the designer can fine-tune font size,
 * letter spacing, surface FX, typography, color, and contrast without hunting panels.
 */
export function buildLivePropertyA2UISurface(params: {
  layer: Layer;
  artboardBackgroundColor?: string;
  brandKit?: BrandKit | null;
}): A2UISurface {
  const surfaceId = `a2ui_props_${uuidv4().slice(0, 8)}`;
  const { layer, brandKit } = params;
  const bgColor = params.artboardBackgroundColor || '#0B0B0D';

  const swatchSet = new Set<string>();
  for (const c of brandKit?.colors || []) {
    if (c && c.startsWith('#')) {
      swatchSet.add(c);
    }
  }
  for (const fallback of ['#FFFFFF', '#0B0B0D', '#D4AF37', '#F43F5E', '#38BDF8', '#A855F7']) {
    swatchSet.add(fallback);
  }
  const colorSwatches = Array.from(swatchSet).slice(0, 8);

  const fontSet = new Set<string>();
  for (const f of brandKit?.fonts || []) {
    if (f) {
      fontSet.add(f);
    }
  }
  for (const f of [
    'Playfair Display',
    'Space Grotesk',
    'Montserrat',
    'Inter',
    'Bebas Neue',
    'Cormorant Garamond',
    'Syne',
  ]) {
    fontSet.add(f);
  }
  const fontOptions = Array.from(fontSet);

  const components: Record<string, A2UIComponentNode> = {};
  const rootChildren: string[] = ['header'];
  const dataModel: Record<string, unknown> = {
    layerId: layer.id,
    layerType: layer.type,
    artboardBackgroundColor: bgColor,
    opacityPct: Math.round((layer.opacity ?? 1) * 100),
  };

  if (layer.type === 'text') {
    const tl = layer as TextLayer;
    const fgColor = tl.color || '#FFFFFF';
    dataModel.fontSize = Math.round(tl.fontSize || 48);
    dataModel.letterSpacing = Math.round(tl.letterSpacing || 0);
    dataModel.fontFamily = tl.fontFamily || 'Inter';
    dataModel.color = fgColor;
    dataModel.surfaceFX = (tl as any).metallicFinish
      ? 'liquid-chrome'
      : tl.shadow && (tl.shadow.blur > 0 || tl.shadow.offsetX !== 0 || tl.shadow.offsetY !== 0)
        ? 'hard-shadow'
        : 'flat';

    components.header = {
      id: 'header',
      type: 'SectionHeader',
      props: {
        title: 'Live Text Controls',
        subtitle: (tl.text || '').slice(0, 48) || tl.name || 'Text Layer',
        badge: tl.name || 'Text',
        tone: 'brand',
      },
    };
    components.fontSize = {
      id: 'fontSize',
      type: 'SliderControl',
      props: {
        label: 'Font Size',
        bindPath: 'fontSize',
        propKey: 'fontSize',
        min: 12,
        max: 220,
        step: 2,
        unit: 'px',
        action: 'layer.update_prop',
      },
    };
    components.letterSpacing = {
      id: 'letterSpacing',
      type: 'SliderControl',
      props: {
        label: 'Tracking',
        bindPath: 'letterSpacing',
        propKey: 'letterSpacing',
        min: -5,
        max: 35,
        step: 1,
        unit: 'px',
        action: 'layer.update_prop',
      },
    };
    components.fx = {
      id: 'fx',
      type: 'ChoicePills',
      props: {
        label: 'Surface FX',
        bindPath: 'surfaceFX',
        action: 'layer.apply_surface_fx',
        options: SURFACE_FX_OPTIONS.map((fx) => ({ id: fx.id, label: fx.label })),
      },
    };
    components.fontFamily = {
      id: 'fontFamily',
      type: 'FontSelector',
      props: {
        label: 'Font Family',
        bindPath: 'fontFamily',
        propKey: 'fontFamily',
        fonts: fontOptions,
        action: 'layer.update_prop',
      },
    };
    components.color = {
      id: 'color',
      type: 'ColorSwatchPicker',
      props: {
        label: 'Fill Color',
        mode: 'single',
        bindPath: 'color',
        propKey: 'color',
        swatches: colorSwatches,
        action: 'layer.update_prop',
      },
    };
    components.contrast = {
      id: 'contrast',
      type: 'ContrastBadge',
      props: buildContrastProps(fgColor, bgColor),
    };
    rootChildren.push('fontSize', 'letterSpacing', 'fx', 'fontFamily', 'color', 'contrast');
  } else {
    const sl = layer as ShapeLayer;
    components.header = {
      id: 'header',
      type: 'SectionHeader',
      props: {
        title: 'Live Layer Controls',
        subtitle: `Fine-tune "${layer.name || layer.type}" in real time`,
        badge: layer.type,
        tone: 'brand',
      },
    };
    components.opacity = {
      id: 'opacity',
      type: 'SliderControl',
      props: {
        label: 'Opacity',
        bindPath: 'opacityPct',
        propKey: 'opacityPct',
        min: 10,
        max: 100,
        step: 5,
        unit: '%',
        action: 'layer.update_prop',
      },
    };
    rootChildren.push('opacity');

    if (layer.type !== 'image') {
      dataModel.cornerRadius = Math.round(sl.cornerRadius || 0);
      dataModel.color = sl.color || '#D4AF37';
      components.cornerRadius = {
        id: 'cornerRadius',
        type: 'SliderControl',
        props: {
          label: 'Corner Radius',
          bindPath: 'cornerRadius',
          propKey: 'cornerRadius',
          min: 0,
          max: 120,
          step: 2,
          unit: 'px',
          action: 'layer.update_prop',
        },
      };
      components.color = {
        id: 'color',
        type: 'ColorSwatchPicker',
        props: {
          label: 'Shape Color',
          mode: 'single',
          bindPath: 'color',
          propKey: 'color',
          swatches: colorSwatches,
          action: 'layer.update_prop',
        },
      };
      rootChildren.push('cornerRadius', 'color');
    } else {
      components.imageActions = {
        id: 'imageActions',
        type: 'ActionBar',
        props: {
          buttons: [
            {
              id: 'explode_img',
              label: 'Explode Into Layers',
              action: 'layer.trigger_explode',
              variant: 'primary',
              creditCost: AI_CREDIT_COSTS.explodeFull,
            },
          ],
        },
      };
      rootChildren.push('imageActions');
    }
  }

  components.root = {
    id: 'root',
    type: 'Column',
    props: {
      children: rootChildren,
      gap: 'sm',
    },
  };

  return {
    version: '0.9',
    surfaceId,
    kind: 'live_properties',
    title: layer.type === 'text' ? 'Live Text Controls' : 'Live Layer Controls',
    rootId: 'root',
    components,
    dataModel,
    createdAt: Date.now(),
  };
}

export interface GuardrailChecklistItem {
  id: string;
  code: string;
  severity: 'error' | 'warning' | 'pass';
  detail: string;
  layerId?: string;
  layerName?: string;
  autoRepairable: boolean;
}

/**
 * Surface 4: Interactive Brand Guardrail & Print Preflight Card.
 * Audits active artboard against BrandKit guardrails + print geometry rules and
 * offers 1-click Fix All + 300 DPI CMYK PDF/X export.
 */
export function buildBrandGuardrailA2UISurface(params: {
  artboard: Artboard;
  brandKit?: BrandKit | null;
  auditResult?: BrandGuardrailAuditResult;
}): A2UISurface {
  const surfaceId = `a2ui_guardrail_${uuidv4().slice(0, 8)}`;
  const { artboard, brandKit } = params;
  const audit = params.auditResult || auditArtboardAgainstBrandKit(artboard, brandKit);

  const items: GuardrailChecklistItem[] = audit.violations.map((v, idx) => ({
    id: `brand_${idx}_${v.code}`,
    code: v.code,
    severity: 'error',
    detail: v.detail,
    layerId: v.layerId,
    layerName: v.layerName,
    autoRepairable: v.code !== 'forbidden_word',
  }));

  const w = artboard.width || 1080;
  const h = artboard.height || 1080;
  for (const layer of artboard.layers || []) {
    if (layer.type === 'text') {
      const fontSize = (layer as TextLayer).fontSize || 16;
      if (fontSize < 12) {
        items.push({
          id: `preflight_small_font_${layer.id}`,
          code: 'print_min_font',
          severity: 'warning',
          detail: `Text "${layer.name || 'Layer'}" is ${Math.round(fontSize)}px (below 12px print legibility minimum).`,
          layerId: layer.id,
          layerName: layer.name,
          autoRepairable: true,
        });
      }
    }
    const lx = layer.x || 0;
    const ly = layer.y || 0;
    const lw = layer.width || 0;
    const lh = layer.height || 0;
    if (lw > 0 && lh > 0) {
      const ix = Math.max(0, Math.min(lx + lw, w) - Math.max(lx, 0));
      const iy = Math.max(0, Math.min(ly + lh, h) - Math.max(ly, 0));
      const visibleRatio = (ix * iy) / (lw * lh);
      if (visibleRatio < 0.5) {
        items.push({
          id: `preflight_clipped_${layer.id}`,
          code: 'clipped_bounds',
          severity: 'warning',
          detail: `Layer "${layer.name || layer.type}" is more than 50% outside artboard bounds.`,
          layerId: layer.id,
          layerName: layer.name,
          autoRepairable: true,
        });
      }
    }
  }

  const warningCount = items.filter((i) => i.severity === 'warning').length;
  const errorCount = items.filter((i) => i.severity === 'error').length;
  const effectiveScore = Math.max(0, Math.min(audit.score, 100 - errorCount * 18 - warningCount * 8));
  const hasAutoFixable = items.some((i) => i.autoRepairable);

  if (items.length === 0) {
    items.push({
      id: 'all_clear',
      code: 'passed',
      severity: 'pass',
      detail: brandKit
        ? `All layers comply with "${brandKit.name}" guardrails and print preflight checks.`
        : 'All layers pass canvas bounds and print legibility preflight checks.',
      autoRepairable: false,
    });
  }

  const rootChildren: string[] = ['header', 'checklist', 'footerActions'];
  const components: Record<string, A2UIComponentNode> = {
    root: {
      id: 'root',
      type: 'Column',
      props: {
        children: rootChildren,
        gap: 'md',
      },
    },
    header: {
      id: 'header',
      type: 'SectionHeader',
      props: {
        title: 'Brand Guardrails & Print Preflight',
        subtitle: brandKit
          ? `Audited "${artboard.name}" against ${brandKit.name}`
          : `Print preflight on "${artboard.name}"`,
        badge: `${effectiveScore}/100`,
        tone: errorCount > 0 ? 'red' : warningCount > 0 ? 'amber' : 'emerald',
      },
    },
    checklist: {
      id: 'checklist',
      type: 'GuardrailChecklist',
      props: {
        items,
        hasAutoFixable,
        selectLayerAction: 'guardrail.select_layer',
        fixAllAction: hasAutoFixable ? 'guardrail.fix_all' : undefined,
        fixAllLabel: 'Fix All Automatically',
      },
    },
    footerActions: {
      id: 'footerActions',
      type: 'ActionBar',
      props: {
        buttons: [
          ...(hasAutoFixable
            ? [
                {
                  id: 'fix_all_btn',
                  label: 'Fix All & Re-Check',
                  action: 'guardrail.fix_all',
                  variant: 'primary',
                },
              ]
            : []),
          {
            id: 'print_pdf_btn',
            label: 'Export Print PDF (3mm Bleed)',
            action: 'guardrail.export_print_pdf',
            variant: hasAutoFixable ? 'secondary' : 'primary',
          },
        ],
      },
    },
  };

  return {
    version: '0.9',
    surfaceId,
    kind: 'brand_guardrail',
    title: 'Brand Guardrails & Print Preflight',
    rootId: 'root',
    components,
    dataModel: {
      artboardId: artboard.id,
      score: effectiveScore,
      errorCount,
      warningCount,
      violationCount: errorCount + warningCount,
    },
    createdAt: Date.now(),
  };
}

/**
 * Surface 5: Inline Zero-Credit Billing & Pro Upgrade Card.
 * Streams inside AssistantPanel on a 402 response so creators can top up via
 * Paystack (NGN) or Stripe (USD) without losing chat context.
 */
export function buildBillingUpgradeA2UISurface(params: {
  remainingCredits: number;
  requiredCredits?: number;
  reason?: string;
  isAfrica?: boolean;
}): A2UISurface {
  const surfaceId = `a2ui_billing_${uuidv4().slice(0, 8)}`;
  const remaining = Math.max(0, Math.round(params.remainingCredits));
  const subtitle = params.reason
    ? params.reason
    : params.requiredCredits
      ? `This action needs ${params.requiredCredits} AI credits (${remaining} remaining). Choose a plan or top-up below.`
      : `You have ${remaining} AI credits remaining. Choose a plan or credit pack to continue creating.`;

  const isAfrica = Boolean(params.isAfrica);

  const components: Record<string, A2UIComponentNode> = {
    root: {
      id: 'root',
      type: 'Column',
      props: {
        children: ['header', 'tiers', 'actions'],
        gap: 'md',
      },
    },
    header: {
      id: 'header',
      type: 'SectionHeader',
      props: {
        title: 'AI Credits Needed',
        subtitle,
        badge: `${remaining} left`,
        tone: 'amber',
      },
    },
    tiers: {
      id: 'tiers',
      type: 'ChoicePills',
      props: {
        label: 'Select Upgrade or Pack',
        bindPath: 'planTier',
        action: 'billing.select_tier',
        options: [
          { id: 'pro_monthly', label: 'Studio Pro Monthly (NGN 28,500 / $19)' },
          { id: 'pro_annual', label: 'Studio Pro Annual (Save 20%)' },
          { id: 'credit_pack', label: '1,000 Credits Top-Up (NGN 15,000)' },
        ],
      },
    },
    actions: {
      id: 'actions',
      type: 'ActionBar',
      props: {
        buttons: [
          {
            id: 'pay_paystack',
            label: 'Pay with Paystack (NGN)',
            action: 'billing.checkout_paystack',
            variant: isAfrica ? 'primary' : 'secondary',
          },
          {
            id: 'pay_stripe',
            label: 'Pay with Stripe (USD)',
            action: 'billing.checkout_stripe',
            variant: isAfrica ? 'secondary' : 'primary',
          },
          {
            id: 'compare_plans',
            label: 'Compare All Plans',
            action: 'billing.open_pricing_modal',
            variant: 'ghost',
          },
        ],
      },
    },
  };

  return {
    version: '0.9',
    surfaceId,
    kind: 'billing_upgrade',
    title: 'AI Credits Needed',
    subtitle,
    rootId: 'root',
    components,
    dataModel: {
      remainingCredits: remaining,
      planTier: 'pro_monthly',
      isAfrica,
    },
    createdAt: Date.now(),
  };
}
