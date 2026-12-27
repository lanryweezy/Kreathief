/**
 * Modular Studio Tool Intent Router & Shared Utilities
 * Extracted from studioToolRegistry.ts to keep tool-routing rules, schema types,
 * and WCAG contrast math cleanly separated from individual tool executors.
 */

import type { ChatQuickReply } from '../../types';

export interface OpenRouterFunctionTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

export interface StudioToolExecutionOutcome {
  success: boolean;
  summary: string;
  didMutate: boolean;
  touchedLayerIds: string[];
  data?: Record<string, any>;
  error?: string;
  clarification?: {
    question: string;
    quickReplies: ChatQuickReply[];
  };
}

export interface StudioToolMeta {
  name: string;
  label: string;
  description: string;
  mutatesCanvas: boolean;
  parameters: Record<string, any>;
}

export interface ToolSelectionContext {
  hasLayers?: boolean;
  hasSelectedImage?: boolean;
  hasSelectedText?: boolean;
  hasBrandKit?: boolean;
}

export const CORE_STUDIO_TOOLS = [
  'inspect_canvas',
  'update_layers_batch',
  'add_text_layer',
  'add_shape_layer',
  'delete_layers',
  'ask_clarifying_questions',
] as const;

export const INTENT_TOOL_RULES: Array<{ pattern: RegExp; tools: string[] }> = [
  {
    pattern:
      /\b(font|text|title|headline|subhead|copy|serif|sans|type|typography|italic|bold|tracking|kerning|leading|cta|button|wording|rewrite|caption|label)\b/i,
    tools: ['set_typography_style', 'edit_by_semantic_role', 'audit_and_fix_contrast', 'align_and_distribute'],
  },
  {
    pattern:
      /\b(color|colour|recolor|recolour|colorway|palette|contrast|dark|light|warm|cool|vibrant|muted|backdrop|bg\s+color|change\s+(the\s+)?background|background\s+(color|colour|gradient|to)|gradient|theme|harmonize|readable|readability|wcag|legib|bright|moody|luxury|minimal|neon|pastel|terracotta|emerald)\b/i,
    tools: [
      'apply_theme_switch',
      'generative_recolor_artboard',
      'set_artboard_background',
      'set_gradient_fill',
      'audit_and_fix_contrast',
      'harmonize_palette_from_hero',
      'edit_by_semantic_role',
    ],
  },
  {
    pattern:
      /\b(align|center|centre|space|spacing|grid|layout|move|shift|order|front|back|behind|above|group|ungroup|overlap|collision|clip|clipped|overflow|safe.?zone|margin|tidy|clean|balance|hierarchy|bigger|smaller|position|rearrange|recompose|polish|fix|markup|circle|arrow|pin|scribble|annotate)\b/i,
    tools: [
      'apply_canvas_markup_note',
      'fix_layout_and_safe_zones',
      'align_and_distribute',
      'reorder_layer_z',
      'group_layers',
      'ungroup_layers',
      'edit_by_semantic_role',
    ],
  },
  {
    pattern:
      /\b(add|insert|place|put|prop|3d|cutout|sticker|icon|photo|image|picture|object|christmas|xmas|holiday|ornament|gift|new\s*year|streetwear|hoodie|album|vinyl|y2k|chrome|crypto|bitcoin|fintech|coffee|food|beauty|watch|bottle|sneaker|champagne|firework|sparkle|graphic|illustration|vector|svg|church|gospel|bible|dove|pastor|club|dj|disco|rave|lagos|abuja|danfo|jollof|burger|pizza)\b/i,
    tools: [
      'search_studio_3d_assets',
      'add_studio_3d_asset',
      'search_stock_photos',
      'search_vector_icons',
      'add_image_layer',
      'generate_image_asset',
      'generate_bespoke_svg',
      'add_svg_path_layer',
    ],
  },
  {
    pattern:
      /\b(remove\s*(the\s*)?(bg|background)|background\s+removal|isolate\s+(the\s+)?(subject|object)|upscale|4k|explode|decompose|inpaint|retouch|replace|edit\s*(the\s*)?(photo|image|product)|nb3|nano\s*banana|mask|clip|filter|blur|blend|shadow|glow|brightness|saturation|sharpen|harmonize|relight|lighting|spotlight|rim\s*light|turn\s*angle|rotate\s*(object|product|angle|3d)|top.?down|3\/4\s*view)\b/i,
    tools: [
      'edit_image_with_nb3',
      'harmonize_layer_with_scene',
      'relight_image_with_nb3',
      'rotate_object_with_nb3',
      'remove_layer_background',
      'decompose_image_with_nb3',
      'upsample_image_4k_nb3',
      'edit_image_region',
      'explode_image_layer',
      'upscale_image_layer',
      'apply_clipping_mask',
      'apply_blend_and_filters',
    ],
  },
  {
    pattern:
      /\b(rhinestone|bedazzle|gem|dither|xerox|halftone|riso|risograph|collage|torn|rip|tape|staple|paper|ink|sketch|hand.?drawn|foil|emboss|texture|grain|surface|vintage|retro)\b/i,
    tools: ['apply_surface_fx', 'apply_collage_fx', 'apply_blend_and_filters'],
  },
  {
    pattern:
      /\b(brand|kit|guideline|dna|on.?brand|identity|audit|compliance|extract|reference|remake|clone|screenshot)\b/i,
    tools: [
      'apply_brand_kit',
      'extract_brand_dna',
      'run_brand_guardrails',
      'deconstruct_reference_dna',
      'remake_reference_flyer',
    ],
  },
  {
    pattern:
      /\b(resize|reframe|aspect|ratio|9:16|16:9|4:5|1:1|a4|format|story|stories|reel|reels|tiktok|youtube|thumbnail|banner|instagram|linkedin|carousel|swipe|campaign|pack|artboard|artboards|every\s*(slide|page|artboard)|all\s*(slides|pages|artboards)|sync|drift|consistency|cohesion|deck|page|slide|mockup|t-?shirt|packaging|export|pdf|cmyk|png|print|download)\b/i,
    tools: [
      'audit_and_sync_campaign_consistency',
      'intelligent_reframe_artboard',
      'create_scroll_stopping_carousel',
      'sync_style_across_all_artboards',
      'clone_layer_to_artboards',
      'fix_layout_and_safe_zones',
      'resize_artboard_smart',
      'generate_campaign_pack',
      'create_artboard',
      'switch_artboard',
      'compose_3d_mockup',
      'export_deliverable',
    ],
  },
  {
    pattern: /\b(undo|revert|roll\s*back|go\s*back|redo|previous\s*state)\b/i,
    tools: ['undo_or_redo_canvas'],
  },
  {
    pattern:
      /\b(pattern|seamless|tileable|wallpaper|motif|swatch|toile|jacquard|terrazzo|retype|identify\s*font|what\s*font|find\s*font|extract\s*text|editable\s*text\s*from\s*(image|flyer|poster|logo))\b/i,
    tools: ['generate_seamless_pattern', 'retype_image_to_editable_text', 'set_typography_style'],
  },
  {
    pattern:
      /\b(animate|animation|motion|motion\s*graphic|storyboard|scene|scenes|reel|reels|reel\s*video|promo\s*video|intro\s*video|entrance|exit|loop|bounce|fade|pulse|kinetic|typewriter|glitch|word\s*pop|mask\s*rise|camera|ken\s*burns|dolly|crash\s*zoom|360\s*orbit|fpv|crane|beat\s*punch|handheld|bpm|beat\s*sync|gold\s*dust|confetti|laser\s*sweep|light\s*leak|video|voiceover|voiced|narrat(?:e|ion|or)|tts|minimax|elevenlabs|kokoro|caption|captions|subtitle|subtitles|karaoke|whisper|cinema|kling|veo|seedance)\b/i,
    tools: [
      'choreograph_motion',
      'animate_layers_motion',
      'direct_camera_and_fx',
      'sync_motion_to_bpm',
      'create_motion_storyboard',
      'turn_flyer_into_voiced_reel',
      'generate_voiceover',
      'generate_auto_captions',
      'animate_artboard_to_cinema_video',
    ],
  },
  {
    pattern:
      /\b(bedazzled|rhinestone|crystal.?pave|sparkle.?drop|collage.?drop|phone.?collage|airdrop|digicam|lofi.?dither|bitmap.?dither|atkinson|floyd.?steinberg|1.?bit|riso.?dither|whimsical|mascot|googly|ai.?ugc|hyperreal|2027\s*trend)\b/i,
    tools: [
      'apply_2027_trend_workflow',
      'search_studio_3d_assets',
      'add_studio_3d_asset',
      'apply_collage_fx',
      'harmonize_layer_with_scene',
      'relight_image_with_nb3',
      'audit_and_fix_contrast',
    ],
  },
  {
    pattern:
      /\b(director|critique|anti.?pattern|thumbnail\s*test|saul\s*bass|chip\s*kidd|vignelli|paul\s*rand|paula\s*scher|jessica\s*walsh|david\s*carson|brodovitch|lubalin|milton\s*glaser|greiman|sachin\s*teng|kalman|pop\s*art|book\s*cover|novel\s*cover|storyboard|title\s*sequence|swiss\s*grid)\b/i,
    tools: [
      'audit_master_design_critique',
      'apply_master_art_direction',
      'search_studio_3d_assets',
      'add_studio_3d_asset',
      'fix_layout_and_safe_zones',
      'audit_and_fix_contrast',
    ],
  },
  {
    pattern:
      /\b(from\s*scratch|new\s*design|redesign|start\s*over|create\s+a\s+(poster|flyer|ad|banner|cover|thumbnail|card|post|invite|menu)|generate\s+directions|concepts|explore\s+directions|taste\s+matrix|2x2\s+matrix|surprise2refine)\b/i,
    tools: [
      'explore_2d_taste_matrix',
      'generate_new_directions',
      'search_studio_3d_assets',
      'add_studio_3d_asset',
      'generate_image_asset',
      'set_artboard_background',
      'set_typography_style',
    ],
  },
  {
    pattern:
      /\b(attention|heatmap|fogmap|eye.?track|saliency|clarity\s*score|retention|first.?glance|visual\s*hierarchy|boost\s*cta|focal\s*point)\b/i,
    tools: ['audit_and_boost_attention', 'audit_master_design_critique', 'audit_and_fix_contrast'],
  },
  {
    pattern:
      /\b(menu|price\s*list|pricing\s*(sheet|table|card|tier)|schedule|agenda|itinerary|program\s*of\s*events|timetable|kpi|metric\s*grid|stat\s*grid|scoreboard|rate\s*card)\b/i,
    tools: ['compile_structured_editorial_layout', 'apply_theme_switch', 'audit_and_fix_contrast'],
  },
  {
    pattern:
      /\b(locali[sz]e|translat(?:e|ion)|transcreat(?:e|ion)|multi.?language|rtl|arabic|french|spanish|german|portuguese|yoruba|pidgin|swahili|japanese|naira|currency|dubai|mena|francophone|latam)\b/i,
    tools: ['localize_and_transcreate_artboard', 'audit_and_sync_campaign_consistency', 'audit_and_fix_contrast'],
  },
];

export function getRelativeLuminanceFromHex(hex: string): number {
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return 0.5;
  }
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(cleaned.slice(0, 2), 16));
  const g = toLinear(parseInt(cleaned.slice(2, 4), 16));
  const b = toLinear(parseInt(cleaned.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function collectTargetedLayerIds(name: string, args: Record<string, any>): string[] {
  const ids = new Set<string>();
  if (typeof args.layerId === 'string' && args.layerId) {
    ids.add(args.layerId);
  }
  if (typeof args.groupId === 'string' && args.groupId && name === 'ungroup_layers') {
    ids.add(args.groupId);
  }
  if (Array.isArray(args.layerIds)) {
    for (const id of args.layerIds) {
      if (typeof id === 'string' && id) {
        ids.add(id);
      }
    }
  }
  if (Array.isArray(args.patches)) {
    for (const p of args.patches) {
      if (p && typeof p.id === 'string' && p.id) {
        ids.add(p.id);
      }
    }
  }
  return [...ids];
}

export function selectToolsFromMetasForIntent(
  metas: StudioToolMeta[],
  prompt: string,
  context: ToolSelectionContext = {}
): OpenRouterFunctionTool[] {
  const allowed = new Set<string>(CORE_STUDIO_TOOLS);
  const cleanPrompt = (prompt || '').trim();
  let matchedRuleCount = 0;

  for (const rule of INTENT_TOOL_RULES) {
    if (rule.pattern.test(cleanPrompt)) {
      matchedRuleCount += 1;
      for (const toolName of rule.tools) {
        allowed.add(toolName);
      }
    }
  }

  if (context.hasSelectedText) {
    allowed.add('set_typography_style');
    allowed.add('audit_and_fix_contrast');
  }
  if (context.hasSelectedImage) {
    allowed.add('edit_image_with_nb3');
    allowed.add('remove_layer_background');
    allowed.add('apply_blend_and_filters');
    allowed.add('apply_collage_fx');
  }
  if (context.hasBrandKit) {
    allowed.add('apply_brand_kit');
    allowed.add('run_brand_guardrails');
  }
  if (context.hasLayers === false) {
    allowed.add('generate_new_directions');
    allowed.add('set_artboard_background');
    allowed.add('search_studio_3d_assets');
    allowed.add('add_studio_3d_asset');
    allowed.add('generate_image_asset');
  }

  if (matchedRuleCount === 0) {
    [
      'set_typography_style',
      'set_artboard_background',
      'audit_and_fix_contrast',
      'align_and_distribute',
      'reorder_layer_z',
      'edit_by_semantic_role',
      'search_studio_3d_assets',
      'add_studio_3d_asset',
    ].forEach((t) => allowed.add(t));
  }

  return metas
    .filter((meta) => allowed.has(meta.name))
    .map((meta) => ({
      type: 'function',
      function: {
        name: meta.name,
        description: meta.description,
        parameters: meta.parameters,
      },
    }));
}
