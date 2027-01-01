import { SchemaType } from '@google/generative-ai';
import { multiJudgeEval } from './vectorQuality/metrics';
import { Layer, LayerBase, Gradient, CornerRadius, AutoLayoutSettings, AspectRatio } from '../types';
import { planSemanticDesign } from './aiSemanticPlanner';
import { callBackendGeminiAPI } from './geminiService';
import { getSelectedAiModel } from './aiModelRegistry';
import { log } from '../utils/log';
import { fallbackMatchLive3DCutout } from './aiDirector/live3DCutoutIngredientResolver';
import { safeParseJSON } from '../utils/errorHandling';
import { v4 as uuidv4 } from '../utils/uuid';
import { polishDesignOutput } from '../utils/designPolish';
import { buildCompositionForArchetype, getHexContrastRatio, pickHighContrastText } from './designCompositionEngine';
import { classifyDesignMovement, buildCompositionByStyleId, GraphicDesignStyleId } from './graphicDesignStyles';
import { classifyStyleFromPrompt, getStyleById, DesignStyleEntry } from './designStyleDatabase';
import { generateImageWithModel } from './imageGenService';
import { buildCreativePlanProposal, formatReasoningScratchpadDirective } from './preFlightBriefEngine';
import { formatPhase2ArtDirectionDirective } from './artDirectionEngine';
import { formatPhase3CopyBrandDirective } from './copyBrandIntelligenceEngine';
import { formatCalRagDirectiveForPrompt } from './aiDirector/calRagExemplarRetriever';
import { buildRequirementLedger, formatLedgerDirectiveForPrompt } from './aiDirector/requirementLedger';
import { formatBrandBrainDirective } from './aiDirector/evoDesignBrandBrain';
import {
  DEFAULT_CUTOUT_MODEL,
  DEFAULT_VECTOR_ACCENT_MODEL,
  DEFAULT_BACKGROUND_MODEL,
  getImageModel,
} from '../config/imageModels';
import { vectorTracer } from './vectorTracer';
import { aiModelsService } from './aiModelsService';
import { inspectVisualAsset } from './visualAssetInspector';
import { resolveContextualIconUrl, fetchIconifyInlineDataUrl } from './iconifyService';
import { persistTemporaryMediaUrl } from './assetPersistenceService';
import { fitAndMeasureTypographyLayers, recomposeLayersAroundAsset } from './typographyFittingEngine';
import { ARTBOARD_SCHEMA } from './aiDirector/directorSchemas';
import { selectRotatedExemplars, formatRotatedExemplarsForPrompt } from './aiDirector/rotatedExemplarLibrary';

/**
 * Feature switch for Variety Changes #1 (8->3 divergent ideation) & #2 (rotated examples).
 * Defaults to false so the baseline generator remains untouched unless explicitly enabled
 * via options, VITE_DIVERGENT_VARIETY=1, or localStorage `kreathief_divergent_variety=1`.
 */
export function isDivergentVarietyEnabled(override?: boolean): boolean {
  if (typeof override === 'boolean') {
    return override;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage?.getItem('kreathief_divergent_variety') === '1') {
      return true;
    }
  } catch {
    // ignore storage access errors
  }
  try {
    if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_DIVERGENT_VARIETY === '1') {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export interface BlueprintGenerationOptions {
  enableDivergentVariety?: boolean;
  rotatedExemplarExcludeIds?: string[];
  temperature?: number;
}

/**
 * ============================================
 * NEW TWO-STAGE AI DESIGN WORKFLOW
 * Stage 1: Design Planner - creates JSON blueprint
 * Stage 2: Asset Generator - creates image assets
 * ============================================
 */

export interface DesignBlueprintLayer {
  id: string;
  type: 'shape' | 'text' | 'generated-image' | 'background' | 'gradient' | 'svg-icon' | 'group';
  name: string;
  zIndex: number;
  /**
   * Specialist role — the asset router dispatches each layer to its dedicated model:
   *   'background'    -> FLUX.1.1 Pro Ultra (atmospheric stage, zero text)
   *   'vector-accent' -> Recraft V3 SVG (pure editable vector paths)
   *   'hero-cutout'   -> Qwen-Image-2.1 (native RGBA transparent PNG)
   *   'typography'    -> Kreathief native canvas text engine
   *   'cta'           -> canvas shape + text engine
   * Absent = legacy image gen path + optional Freepik background removal.
   */
  role?: 'background' | 'vector-accent' | 'hero-cutout' | 'typography' | 'cta';
  properties: {
    // Shape properties
    fill?: string;
    gradient?: Gradient;
    cornerRadius?: CornerRadius | number;
    stroke?: { color: string; width: number };
    shadow?: { color: string; blur: number; offsetX: number; offsetY: number };
    // Image properties
    prompt?: string;
    removeBackground?: boolean;
    imageUrl?: string;
    // Text properties
    text?: string;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: string;
    align?: 'left' | 'center' | 'right';
    color?: string;
    letterSpacing?: number;
    lineHeight?: number;
    textTransform?: 'none' | 'uppercase' | 'lowercase';
    fontStyle?: 'normal' | 'italic';
    styleType?: 'normal' | 'hollow' | 'lift' | 'echo' | 'emboss' | 'deboss';
    depth?: number;
    depthColor?: string;
    warpStyle?: 'none' | 'arc' | 'flag' | 'rise' | 'wave' | 'fish' | 'bulge' | 'squeeze' | 'perspective';
    curve?: number;
    // Position & size
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    rotation?: number;
    opacity?: number;
    blendMode?: string;
    // SVG icon
    svgContent?: string;
    // Group
    children?: string[];
  };
}

export interface DesignBlueprint {
  canvas: {
    width: number;
    height: number;
    background: string;
    backgroundGradient?: Gradient;
  };
  layers: DesignBlueprintLayer[];
  metadata?: {
    title?: string;
    description?: string;
    archetype?: string;
    colorPalette?: string[];
  };
}

export interface TwoStageDesignResult {
  blueprint: DesignBlueprint;
  layers: Layer[];
  generatedAssets: Map<string, string>; // layerId -> imageUrl
}

export interface MultiLayerDesignNode {
  type: 'shape' | 'text' | 'container';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  color?: string;
  gradient?: Gradient;
  shapeType?: 'rect' | 'ellipse' | 'polygon' | 'star';
  cornerRadius?: CornerRadius | number;
  stroke?: {
    color: string;
    width: number;
  };
  shadow?: {
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };
  // Text specific
  text?: string;
  fontSize?: number;
  fontWeight?: string;
  fontFamily?: string;
  textAlign?: 'left' | 'center' | 'right';
  letterSpacing?: number;
  lineHeight?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase';
  // Auto-layout / Button specific
  autoLayout?: AutoLayoutSettings;
  groupId?: string;
  isGroup?: boolean;
}

export interface ArtboardDesignResult {
  title: string;
  description: string;
  width: number;
  height: number;
  backgroundColor: string;
  backgroundGradient?: Gradient;
  layers: Layer[];
  textureOverlay?: any;
}

import { FALLBACK_ARCHETYPES, ARCHETYPE_KEYWORDS, type ArchetypeScore } from './ai/fallbackArchetypes';
export { FALLBACK_ARCHETYPES };

/**
 * Classify a prompt into the best-matching archetype using weighted keyword scoring.
 * Primary keywords score 3 points, secondary 1 point, negative keywords subtract 2.
 * Also checks the comprehensive design style database (65+ styles) for more specific matches.
 */
export function classifyDesignIntent(prompt: string): string {
  const pLower = prompt.toLowerCase();

  // Subject-matter archetypes win over aesthetic style signals: a "luxury
  // apartment listing" is a realEstate brief even though "luxury"/"modern"
  // also appear in the 65-style aesthetic database.
  const scores: ArchetypeScore[] = Object.entries(ARCHETYPE_KEYWORDS).map(([archetype, kw]) => {
    let score = 0;
    kw.primary.forEach((k) => {
      if (pLower.includes(k)) {
        score += 3;
      }
    });
    kw.secondary.forEach((k) => {
      if (pLower.includes(k)) {
        score += 1;
      }
    });
    kw.negative.forEach((k) => {
      if (pLower.includes(k)) {
        score -= 2;
      }
    });
    return { archetype, score };
  });

  scores.sort((a, b) => b.score - a.score);

  // A primary-keyword hit (>=3) is a confident subject classification.
  if (scores[0].score >= 3) {
    return scores[0].archetype;
  }

  // Otherwise consult the comprehensive style database (65+ styles)
  const styleMatch = classifyStyleFromPrompt(prompt);
  if (styleMatch) {
    const style = getStyleById(styleMatch);
    if (style) {
      log.info(`[DesignDirector] Style database match: ${style.name} (${styleMatch})`);
      // Map style categories to archetypes for backward compatibility
      const categoryToArchetype: Record<string, string> = {
        classical: 'luxury',
        modernist: 'editorial',
        retro: 'cyberpunk',
        raw: 'cyberpunk',
        dark: 'cyberpunk',
        organic: 'editorial',
        playful: 'editorial',
        typography: 'editorial',
        digital: 'saas',
        fantasy: 'luxury',
        trending: 'editorial',
      };
      return categoryToArchetype[style.category] || 'editorial';
    }
  }

  // Fall back to the best weak subject signal before giving up
  return scores[0].score > 0 ? scores[0].archetype : 'editorial';
}

/**
 * Get the full style entry for a prompt, if matched from the style database.
 * Use this to provide style-specific guidance beyond the archetype.
 */
export function getMatchedStyle(prompt: string): DesignStyleEntry | null {
  const styleId = classifyStyleFromPrompt(prompt);
  return styleId ? (getStyleById(styleId) ?? null) : null;
}

// â”€â”€â”€ Typography Pairing Rules â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const TYPOGRAPHY_PAIRINGS: Record<string, { headline: string; body: string; accent: string }> = {
  cyberpunk: { headline: 'Orbitron', body: 'Rajdhani', accent: 'Share Tech Mono' },
  editorial: { headline: 'Fraunces', body: 'Plus Jakarta Sans', accent: 'IBM Plex Mono' },
  saas: { headline: 'Space Grotesk', body: 'Plus Jakarta Sans', accent: 'JetBrains Mono' },
  luxury: { headline: 'Cormorant Garamond', body: 'Plus Jakarta Sans', accent: 'Cinzel' },
  food: { headline: 'Fraunces', body: 'DM Sans', accent: 'IBM Plex Mono' },
  africanMarket: { headline: 'Syne', body: 'Plus Jakarta Sans', accent: 'JetBrains Mono' },
  fitness: { headline: 'Bebas Neue', body: 'Space Grotesk', accent: 'JetBrains Mono' },
  fashion: { headline: 'Playfair Display', body: 'DM Sans', accent: 'IBM Plex Mono' },
  realEstate: { headline: 'Cormorant Garamond', body: 'DM Sans', accent: 'IBM Plex Mono' },
  event: { headline: 'Bebas Neue', body: 'JetBrains Mono', accent: 'Syne' },
  education: { headline: 'Sora', body: 'DM Sans', accent: 'IBM Plex Mono' },
  ecommerce: { headline: 'Syne', body: 'Plus Jakarta Sans', accent: 'JetBrains Mono' },
};

export function getTypographyConstraint(archetype: string): string {
  const pairing = TYPOGRAPHY_PAIRINGS[archetype] || TYPOGRAPHY_PAIRINGS.editorial;
  return `TYPOGRAPHY PAIRING for this design:
- Headlines: "${pairing.headline}" (weight 700-900, large size)
- Body/Subtitle: "${pairing.body}" (weight 400-500)
- Eyebrows/Tags/Accents: "${pairing.accent}" (weight 600-700, UPPERCASE, letter-spacing 2-4px)
- NEVER use the same font for headlines and body text.`;
}

// â”€â”€â”€ Few-Shot Example â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FEW_SHOT_EXAMPLE = `
EXAMPLE OUTPUT (clean, restrained editorial craft -- never default to purple glow-orb SaaS boxes):
{
  "title": "Architectural Monograph Exhibition",
  "description": "Warm stone Swiss editorial grid with decisive serif-sans contrast and disciplined negative space",
  "backgroundColor": "#F4EFE6",
  "layers": [
    { "type": "rect", "name": "Warm Stone Ground", "x": 0, "y": 0, "width": 1080, "height": 1080, "opacity": 1, "color": "#F4EFE6" },
    { "type": "text", "name": "Eyebrow", "text": "AUTUMN MONOGRAPH  /  LAGOS", "x": 76, "y": 80, "width": 520, "height": 28, "fontSize": 15, "fontWeight": "600", "fontFamily": "Space Mono", "color": "#6B5D4D", "letterSpacing": 3.5, "lineHeight": 1.2, "textAlign": "left", "textTransform": "uppercase" },
    { "type": "rect", "name": "Top Hairline Rule", "x": 76, "y": 122, "width": 928, "height": 2, "opacity": 0.28, "color": "#1A1613" },
    { "type": "text", "name": "Headline", "text": "FORM &\\nSHADOW", "x": 72, "y": 176, "width": 920, "height": 260, "fontSize": 136, "fontWeight": "800", "fontFamily": "Cormorant Garamond", "color": "#1A1613", "letterSpacing": -3, "lineHeight": 0.92, "textAlign": "left", "textTransform": "uppercase" },
    { "type": "rect", "name": "Editorial Accent Block", "x": 640, "y": 460, "width": 364, "height": 420, "opacity": 1, "color": "#231E1A", "cornerRadius": {"tl":4,"tr":4,"br":4,"bl":4} },
    { "type": "text", "name": "Subtitle", "text": "A curated study of tropical brutalism, concrete acoustics, and natural courtyard light.", "x": 76, "y": 500, "width": 500, "height": 120, "fontSize": 24, "fontWeight": "400", "fontFamily": "DM Sans", "color": "#3B332C", "letterSpacing": 0, "lineHeight": 1.45, "textAlign": "left" },
    { "type": "rect", "name": "CTA Button", "x": 76, "y": 790, "width": 280, "height": 64, "opacity": 1, "color": "#B84A27", "cornerRadius": {"tl":6,"tr":6,"br":6,"bl":6} },
    { "type": "text", "name": "CTA Text", "text": "RESERVE PASS", "x": 76, "y": 811, "width": 280, "height": 24, "fontSize": 16, "fontWeight": "700", "fontFamily": "DM Sans", "color": "#F4EFE6", "letterSpacing": 2, "lineHeight": 1.2, "textAlign": "center", "textTransform": "uppercase" },
    { "type": "text", "name": "Footnote", "text": "OCT 18 - NOV 02  |  VICTORIA ISLAND GALLERY", "x": 76, "y": 968, "width": 928, "height": 24, "fontSize": 14, "fontWeight": "600", "fontFamily": "Space Mono", "color": "#6B5D4D", "letterSpacing": 2, "lineHeight": 1.2, "textAlign": "left", "textTransform": "uppercase" }
  ]
}`;

/**
 * Main AI Multi-Layer Design Engine
 */
export const generateMultiLayerDesign = async (
  prompt: string,
  width: number = 1080,
  height: number = 1080,
  archetypeHint?: string
): Promise<ArtboardDesignResult> => {
  const combinedPrompt = prompt + ' ' + (archetypeHint || '');
  const archetype = classifyDesignIntent(combinedPrompt);
  const typographyConstraint = getTypographyConstraint(archetype);

  // Try calling AI structured output model
  try {
    const systemInstruction = `You are an elite Principal Art Director (Pentagram, Collins, Wieden+Kennedy).

Your job: given a design prompt and canvas dimensions (${width}x${height}), generate a COMPLETE, STUDIO-GRADE, EDITABLE MULTI-LAYER artboard in JSON.

DETECTED DESIGN CATEGORY: ${archetype.toUpperCase()}

ANTI-SLOP DESIGN LAWS (MANDATORY):
1. NEVER default to dark purple/indigo gradients, neon violet/cyan glow orbs, or generic glassmorphism cards unless explicitly requested.
2. RESTRAINT OVER CLUTTER: 6 to 11 purposeful layers beat 16 noisy layers. Every layer must earn its place. NEVER add gratuitous glow orbs, random sparkles, or tilted "NEW" badges just to fill space.
3. NEGATIVE SPACE: Reserve 30%-45% of the canvas as clean open breathing room. Commit to ONE consistent alignment axis (left-aligned editorial column OR disciplined center axis).
4. COLOR DISCIPLINE (60-30-10): 60% dominant ground, 30% supporting surface tone, 10% single crisp accent tailored to "${archetype}". Maintain WCAG >= 4.5:1 contrast for body and >= 3:1 for display headlines.
5. ${typographyConstraint} Headline MUST be 3.5x-6x larger than body/micro text. Max 2 font families per artboard.
6. COPYWRITING ANTI-SLOP: Write crisp, brief-specific copy (1-5 word headline, 6-14 word subtitle). NEVER use AI cliches ("Elevate", "Unleash", "Unlock", "Transform your", "Experience the future", "Seamless", "Discover more"). Preserve every user-given brand name, date, price, and venue verbatim.
7. ZERO OVERLAPS & SAFE MARGINS: Keep all text at least 64px inside the ${width}x${height} canvas with zero colliding text boxes.

${FEW_SHOT_EXAMPLE}

Return ONLY valid JSON, no markdown, no explanation:
{
  "title": string,
  "description": string,
  "backgroundColor": string (hex),
  "backgroundGradient": {
    "type": "linear" | "radial",
    "angle": number,
    "colors": [{"color": string (hex or rgba), "position": number (0-1)}]
  },
  "layers": [
    {
      "type": "rect" | "ellipse" | "text",
      "name": string (descriptive layer name),
      "x": number,
      "y": number,
      "width": number,
      "height": number,
      "rotation": number (degrees, default 0),
      "opacity": number (0-1, default 1),
      "color": string (hex or rgba),
      "gradient": {
        "type": "linear" | "radial",
        "angle": number,
        "colors": [{"color": string, "position": number}]
      } (optional, for shapes),
      "cornerRadius": {"tl": number, "tr": number, "br": number, "bl": number} (for rects),
      "stroke": {"color": string, "width": number} (optional),
      "shadow": {"color": string (rgba), "blur": number, "offsetX": number, "offsetY": number} (optional),
      "blendMode": "normal" | "screen" | "multiply" | "overlay" (optional),
      "text": string (text layers only),
      "fontSize": number (text layers only, in px),
      "fontWeight": "300" | "400" | "500" | "600" | "700" | "800" | "900",
      "fontFamily": "Outfit" | "Inter" | "Playfair Display" | "Montserrat" | "Cinzel" | "DM Sans" | "Sora" | "Space Grotesk" | "Space Mono" | "Cormorant Garamond" | "Bebas Neue" | "Roboto",
      "textAlign": "left" | "center" | "right",
      "letterSpacing": number (px, default 0),
      "lineHeight": number (multiplier, e.g. 1.2),
      "textTransform": "none" | "uppercase" | "lowercase",
      "textShadow": {"color": string, "blur": number, "offsetX": number, "offsetY": number} (optional)
    }
  ]
}`;

    const response = await callBackendGeminiAPI({
      modelName: getSelectedAiModel() || 'anthropic/claude-sonnet-5.6',
      systemInstruction,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Design brief: "${prompt}"
Canvas: ${width}x${height}px
Goal: Production-ready, highly polished multi-layer artboard with at least 10 distinct, well-placed layers. Make it WOW.`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.75,
        // Added explicit responseSchema to enforce valid structural output and eliminate empty parsing crashes
        responseSchema: ARTBOARD_SCHEMA,
      },
    });

    let rawText = '';
    const resAny = response as any;
    if (typeof response === 'string') {
      rawText = response;
    } else if (resAny?.candidates?.[0]?.content?.parts?.[0]?.text) {
      rawText = resAny.candidates[0].content.parts[0].text;
    } else if (resAny?.choices?.[0]?.message?.content) {
      rawText = resAny.choices[0].message.content;
    }

    // Passed 'null' fallback string to safeParseJSON to ensure error catching logic executes cleanly on empty responses.
    const parsed = safeParseJSON<any>(rawText || 'null', null);
    if (parsed && Array.isArray(parsed.layers) && parsed.layers.length > 0) {
      const sanitizedLayers: Layer[] = parsed.layers.map((l: any, i: number) => {
        const id = `${l.type || 'layer'}_${uuidv4().slice(0, 8)}`;
        return {
          id,
          type: l.type || 'rect',
          name: l.name || `Layer ${i + 1}`,
          x: Math.max(-width * 0.5, Math.min(width * 1.5, Number(l.x) || 0)),
          y: Math.max(-height * 0.5, Math.min(height * 1.5, Number(l.y) || 0)),
          width: Math.max(10, Math.min(width * 3, Number(l.width) || 100)),
          height: Math.max(10, Math.min(height * 3, Number(l.height) || 50)),
          rotation: Number(l.rotation) || 0,
          opacity: typeof l.opacity === 'number' ? Math.max(0, Math.min(1, l.opacity)) : 1,
          color: l.color || '#3b82f6',
          locked: false,
          visible: true,
          cornerRadius: l.cornerRadius
            ? l.cornerRadius
            : typeof l.cornerRadius === 'number'
              ? { tl: l.cornerRadius, tr: l.cornerRadius, br: l.cornerRadius, bl: l.cornerRadius }
              : undefined,
          gradient: l.gradient,
          stroke: l.stroke,
          shadow: l.shadow,
          blendMode: l.blendMode,
          text: l.text,
          fontSize: l.fontSize || 24,
          fontWeight: l.fontWeight || '600',
          fontFamily: l.fontFamily || 'Inter',
          textAlign: l.textAlign || 'center',
          letterSpacing: l.letterSpacing || 0,
          lineHeight: l.lineHeight || 1.2,
          textTransform: l.textTransform || 'none',
          textShadow: l.textShadow,
        } as Layer;
      });

      return polishDesignOutput({
        title: parsed.title || 'AI Generated Artboard',
        description: parsed.description || prompt,
        width,
        height,
        backgroundColor: parsed.backgroundColor || '#0f172a',
        backgroundGradient: parsed.backgroundGradient,
        layers: sanitizedLayers,
      });
    }
  } catch (err) {
    log.error('[aiDesignDirector] Structured AI layout call failed', err);
    throw new Error('AI layout director failed to generate a design. Please retry.');
  }

  throw new Error('AI layout director returned no valid layers. Please retry.');
};
/**
 * ============================================
 * STAGE 1: DESIGN PLANNER
 * Converts user brief into a structured JSON blueprint
 * ============================================
 */
const DESIGN_PLANNER_SYSTEM_INSTRUCTION = `You are Kreathief's Principal Art Director (Pentagram, Collins, Wieden+Kennedy, Vogue). Compose a studio-grade, editable multi-layer artboard as strict JSON.

ANTI-SLOP LAWS:
- NEVER default to purple/indigo gradients, neon glow orbs, or generic glassmorphism cards unless explicitly requested.
- 6 to 10 purposeful layers beat 16 noisy layers. Reserve 30%-45% open negative space. Commit to ONE consistent alignment axis (left editorial column OR centered axis).
- 60-30-10 color discipline with WCAG >= 4.5:1 body contrast and >= 3:1 display contrast.
- Headline 3.5x-6x larger than body copy. Max 2 font families per artboard. Keep all critical text >= 64px from canvas edges with zero overlapping text boxes.
- NEVER bake text/letters/logos into image prompts. Preserve ALL user-supplied brand names, dates, venues, prices, URLs, and quoted phrases VERBATIM. Never use AI cliches ("Elevate", "Unleash", "Unlock", "Seamless", "Transform your").
- NEVER put a font family name (e.g., "Cormorant", "Space Grotesk", "Playfair Display", "Inter", "DM Sans", "Syne") into any layer's visible "text" field unless the user explicitly asks for a font specimen. The hero headline MUST contain the user's requested brand name or quoted headline.

2027 HUMAN CRAFT & ANTI-SLOP VOCABULARY (use when brief fits handmade, mascot, process, tactile, surreal, zine, or riso aesthetics):
- Handmade / Analog Craft: warm uncoated cotton paper grounds (#EFE7D8, #F4EFE6), monospace stamp metadata, clean breathing room for physical tape/Polaroid/wax-seal accents, zero plastic CGI lighting.
- Friendly Brand Mascots: isolate one charming matte-vinyl or illustrated character cutout with crisp silhouette contrast and clear gaze toward the headline/CTA.
- Process-Driven ("Show Your Working"): clean drafting/graph grid structure, crisp 1px architectural rules, numbered monospace specs, and bold cobalt/vermilion focal accents.
- Surrealism & Real Textures: pair one bold unexpected scale juxtaposition or tactile 35mm analog subject with >= 40% clean negative space.
- Custom Zine / Risograph Anti-Slop: commit to 2-3 high-contrast spot ink colors (cobalt #1D4ED8, vermilion #EF4444, chartreuse #8ACE00, matte ink #111113) on uncoated stock with strong display type (Syne, Anton, Bebas Neue, Playfair Display).

LAYER ROLES:
- "background" (zIndex 1): Solid color, editorial gradient, or clean text-free photo backdrop.
- "vector-accent" (zIndex 2-3 or 8): Optional thin 1-2px hairline rule or single geometric accent.
- "hero-cutout" (zIndex 6): Isolated foreground subject (>= 40% canvas) when the brief names a physical product/person. Prompt MUST end with: "isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark" and set removeBackground: false.
- "typography" (zIndex 4 behind cutout, or 8-10 foreground): Live text layers. Approved fonts: "Cormorant Garamond", "Playfair Display", "Fraunces", "Bebas Neue", "Syne", "Space Grotesk", "Plus Jakarta Sans", "DM Sans", "Outfit", "Inter", "JetBrains Mono", "Cinzel", "Montserrat", "Sora".
- "cta" (zIndex 10-11): Clean button shape + centered text label only when brief includes an action/CTA.

COMPACT JSON EXAMPLE (7 layers, asymmetric luxury editorial):
{"artDirectionScratchpad":{"focalPoint":"Right-center bottle (x:470..990)","readingOrder":"1. Serif masthead -> 2. Bottle -> 3. Footer details","negativeSpaceRatio":"38%","layoutRationale":"Asymmetric gallery grid on warm stone"},"canvas":{"width":1080,"height":1080,"background":"#F4EFE6"},"layers":[{"id":"bg_1","type":"background","role":"background","name":"Warm Stone Ground","zIndex":1,"properties":{"fill":"#F4EFE6","x":0,"y":0,"width":1080,"height":1080}},{"id":"tag_1","type":"text","role":"typography","name":"Edition Tag","zIndex":8,"properties":{"text":"EDITION 04 / LAGOS","fontFamily":"JetBrains Mono","fontSize":16,"fontWeight":"600","align":"left","color":"#5C4D3C","letterSpacing":3,"lineHeight":1.2,"textTransform":"uppercase","x":72,"y":76,"width":420,"height":28}},{"id":"head_1","type":"text","role":"typography","name":"Hero Masthead","zIndex":8,"properties":{"text":"ORISHA\\nAMBER","fontFamily":"Cormorant Garamond","fontSize":124,"fontWeight":"700","align":"left","color":"#1A1512","letterSpacing":-3,"lineHeight":0.9,"textTransform":"uppercase","x":72,"y":130,"width":520,"height":240}},{"id":"hero_1","type":"generated-image","role":"hero-cutout","name":"Amber Bottle","zIndex":6,"properties":{"prompt":"Studio macro photo of fluted amber glass perfume bottle with matte black cap, crisp side light, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark","removeBackground":false,"x":490,"y":210,"width":510,"height":740}},{"id":"rule_1","type":"shape","role":"vector-accent","name":"Hairline Rule","zIndex":8,"properties":{"fill":"#8C5A2B","opacity":0.8,"x":72,"y":835,"width":320,"height":3}},{"id":"sub_1","type":"text","role":"typography","name":"Notes","zIndex":9,"properties":{"text":"Smoked cedar, bergamot rind, warm vetiver.","fontFamily":"Plus Jakarta Sans","fontSize":22,"fontWeight":"400","align":"left","color":"#3A3128","letterSpacing":0,"lineHeight":1.4,"x":72,"y":862,"width":370,"height":76}},{"id":"foot_1","type":"text","role":"typography","name":"Footer Details","zIndex":9,"properties":{"text":"IN STORES FRIDAY | 50ML","fontFamily":"JetBrains Mono","fontSize":15,"fontWeight":"600","align":"left","color":"#8C5A2B","letterSpacing":2,"lineHeight":1.2,"textTransform":"uppercase","x":72,"y":968,"width":440,"height":26}}],"metadata":{"title":"Orisha Amber","description":"Asymmetric editorial poster","archetype":"luxury","colorPalette":["#F4EFE6","#1A1512","#8C5A2B"]}}

Return ONLY valid raw JSON matching the example structure. No markdown fences, no commentary.`;

export const generateDesignBlueprint = async (
  prompt: string,
  width: number = 1080,
  height: number = 1080,
  strategyContext?: string,
  creativeDirection?: string,
  options?: BlueprintGenerationOptions
): Promise<DesignBlueprint> => {
  log.info('[DesignPlanner] Generating blueprint for prompt:', prompt);

  // Lean single-source-of-truth user brief (eliminates 30K+ chars of stacked duplicate directives)
  const rawCutIdx = String(prompt || '').search(/\n\s*(?:===|PRE-FLIGHT)/i);
  const cleanUserBrief = (rawCutIdx > 0 ? prompt.slice(0, rawCutIdx) : prompt).trim();

  const useDivergentVariety = isDivergentVarietyEnabled(options?.enableDivergentVariety);
  let systemInstruction = DESIGN_PLANNER_SYSTEM_INSTRUCTION;
  let rotatedExemplarIds: string[] = [];

  if (useDivergentVariety) {
    // Change #2: Strip the static cream (#F4EFE6) + Cormorant Garamond + Lagos example
    // and inject 2 dynamically rotated, structurally diverse industry/mood examples instead.
    const staticExampleIdx = DESIGN_PLANNER_SYSTEM_INSTRUCTION.indexOf('COMPACT JSON EXAMPLE');
    const baseRulesOnly =
      staticExampleIdx > 0
        ? DESIGN_PLANNER_SYSTEM_INSTRUCTION.slice(0, staticExampleIdx).trim()
        : DESIGN_PLANNER_SYSTEM_INSTRUCTION;
    const rotated = selectRotatedExemplars(cleanUserBrief, 2, options?.rotatedExemplarExcludeIds || []);
    rotatedExemplarIds = rotated.map((e) => e.id);
    systemInstruction = `${baseRulesOnly}\n\n${formatRotatedExemplarsForPrompt(rotated)}\n\nReturn ONLY valid raw JSON matching the schema structure. Adapt palette, typography, and composition strictly to the user brief and assigned Divergent Concept — NEVER copy the examples' brand names or colors verbatim.`;
  }

  const calRagExemplarDirective = useDivergentVariety
    ? ''
    : formatCalRagDirectiveForPrompt(cleanUserBrief, { width, height }, 1);
  const requirementLedgerDirective = formatLedgerDirectiveForPrompt(buildRequirementLedger(cleanUserBrief));
  const brandBrainDirective = formatBrandBrainDirective();
  const compactDirection = creativeDirection ? creativeDirection.slice(0, 1100) : '';

  const userMessage = `USER REQUEST (NON-NEGOTIABLE -- fulfill every visual, headline, color, and fact verbatim):
"${cleanUserBrief}"

Canvas: ${width}x${height}px
${requirementLedgerDirective ? `\n${requirementLedgerDirective}` : ''}
${calRagExemplarDirective ? `\n${calRagExemplarDirective}` : ''}
${brandBrainDirective ? `\n${brandBrainDirective.slice(0, 400)}` : ''}
${compactDirection ? `\nCREATIVE DIRECTION:\n${compactDirection}` : ''}

Return ONLY valid raw JSON (artDirectionScratchpad, canvas, layers, metadata). Keep all text crisp, zero overlaps, >=64px edge margin.`;

  const targetTemp = options?.temperature ?? (useDivergentVariety ? 0.65 : 0.45);

  try {
    const response = await callBackendGeminiAPI({
      modelName: getSelectedAiModel() || 'anthropic/claude-sonnet-5.6',
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: targetTemp,
        maxOutputTokens: 6144,
      },
    });

    let rawText = '';
    const resAny = response as any;
    if (typeof response === 'string') {
      rawText = response;
    } else if (resAny?.candidates?.[0]?.content?.parts?.[0]?.text) {
      rawText = resAny.candidates[0].content.parts[0].text;
    } else if (resAny?.choices?.[0]?.message?.content) {
      rawText = resAny.choices[0].message.content;
    }

    // Passed 'null' fallback string to safeParseJSON to ensure error catching logic executes cleanly on empty responses.
    const blueprint = safeParseJSON<DesignBlueprint | null>(rawText || 'null', null);

    if (blueprint && blueprint.canvas && blueprint.layers) {
      // Guard against lightweight models leaking font-family names (e.g. "Cormorant", "Space Grotesk", "Inter")
      // into visible headline copy instead of the user's brand name or quoted headline (QA-BUG-005).
      const FONT_NAME_ONLY_RE =
        /^(?:cormorant(?:\s+garamond)?|space\s+grotesk|space\s+mono|playfair(?:\s+display)?|fraunces|bebas\s+neue|plus\s+jakarta\s+sans|dm\s+sans|jetbrains\s+mono|inter|syne|sora|outfit|cinzel|montserrat|roboto|ibm\s+plex\s+mono)$/i;
      const quotedHeadlineMatch = cleanUserBrief.match(/["']([^"']{3,48})["']/);
      const brandForMatch =
        cleanUserBrief.match(
          /\bfor\s+(?:a\s+)?(?:fictional\s+)?(?:[a-z]+\s+){0,3}(?:called|named)\s+([A-Z][A-Za-z0-9\s/-]{1,28})/i
        ) || cleanUserBrief.match(/\bfor\s+([A-Z][A-Z0-9\s/-]{2,26})\b/);
      const fallbackHeroCopy = (
        quotedHeadlineMatch?.[1] ||
        brandForMatch?.[1] ||
        blueprint.metadata?.title ||
        ''
      ).trim();

      // Ensure all layers have IDs and clean typography copy
      blueprint.layers = blueprint.layers.map((layer, i) => {
        const nextLayer = {
          ...layer,
          id: layer.id || `layer_${i + 1}`,
        };
        if (nextLayer.type === 'text' && nextLayer.properties?.text) {
          const rawTxt = String(nextLayer.properties.text).trim();
          const normalizedTxt = rawTxt.replace(/\s+/g, ' ');
          if (
            FONT_NAME_ONLY_RE.test(normalizedTxt) &&
            !new RegExp(normalizedTxt.replace(/\s+/g, '\\s+'), 'i').test(cleanUserBrief)
          ) {
            if (fallbackHeroCopy) {
              nextLayer.properties = {
                ...nextLayer.properties,
                text: fallbackHeroCopy,
              };
            }
          }
        }
        return nextLayer;
      });

      if (rotatedExemplarIds.length > 0) {
        (blueprint.metadata as any) = {
          ...(blueprint.metadata || {}),
          rotatedExemplarIds,
          varietyMode: 'divergent_v2',
        };
      }

      log.info(`[DesignPlanner] Blueprint generated with ${blueprint.layers.length} layers`);
      return blueprint;
    }

    throw new Error('Invalid blueprint structure');
  } catch (err) {
    log.error('[DesignPlanner] Failed to generate blueprint:', err);
    throw err;
  }
};

/**
 * ============================================
 * STAGE 2: ASSET GENERATOR
 * Processes blueprint and generates all image assets
 * ============================================
 */
/**
 * ==================================================================
 * MULTI-MODEL LAYER ASSET ROUTER
 * ==================================================================
 * Dispatches each blueprint layer to its specialist model based on
 * the layer's "role" field — the same role the Art Director LLM
 * assigns in the Design Blueprint JSON.
 *
 * Hero Cutout   -> Qwen-Image-2.1  (native RGBA transparent PNG)
 * Vector Accent -> Recraft V3 SVG (pure editable SVG paths)
 * Background    -> FLUX.1.1 Ultra (clean atmospheric raster, no text)
 * Default       -> Default image model + optional Freepik bg removal
 * ==================================================================
 */
/**
 * Telemetry & Smart Fallback Cache per specialist asset role (Item #13):
 * Tracks success/failure counts and remembers recently resolved asset URLs by role+prompt
 * so duplicate or retried layer generations resolve without broken placeholders.
 */
export interface AssetRoleTelemetry {
  attempts: number;
  successes: number;
  fallbacks: number;
  failures: number;
}

const ASSET_ROLE_TELEMETRY: Record<string, AssetRoleTelemetry> = {
  'hero-cutout': { attempts: 0, successes: 0, fallbacks: 0, failures: 0 },
  'vector-accent': { attempts: 0, successes: 0, fallbacks: 0, failures: 0 },
  background: { attempts: 0, successes: 0, fallbacks: 0, failures: 0 },
  default: { attempts: 0, successes: 0, fallbacks: 0, failures: 0 },
};

const ASSET_PROMPT_CACHE = new Map<string, string>();

export const getAssetRouterTelemetry = (): Record<string, AssetRoleTelemetry> => ({
  'hero-cutout': { ...ASSET_ROLE_TELEMETRY['hero-cutout'] },
  'vector-accent': { ...ASSET_ROLE_TELEMETRY['vector-accent'] },
  background: { ...ASSET_ROLE_TELEMETRY.background },
  default: { ...ASSET_ROLE_TELEMETRY.default },
});

const persistGeneratedAssetSafely = async (url: string, folder: string): Promise<string> => {
  if (!url || !/^https?:\/\//i.test(url)) {
    return url;
  }
  try {
    const persisted = await persistTemporaryMediaUrl(url, { folder });
    return persisted || url;
  } catch {
    return url;
  }
};

const generateLayerAsset = async (layer: DesignBlueprintLayer): Promise<string> => {
  const props = layer.properties;
  const prompt = props.prompt || '';
  const width = props.width || 512;
  const height = props.height || 512;
  const ratio = width / Math.max(1, height);
  const aspectRatio =
    ratio >= 1.5
      ? AspectRatio.LANDSCAPE
      : ratio >= 1.18
        ? AspectRatio.WIDE
        : ratio <= 0.65
          ? AspectRatio.PORTRAIT
          : ratio <= 0.86
            ? AspectRatio.TALL
            : AspectRatio.SQUARE;
  const roleKey =
    layer.role === 'hero-cutout' || layer.role === 'vector-accent' || layer.role === 'background'
      ? layer.role
      : 'default';
  const cacheKey = `${roleKey}:${aspectRatio}:${prompt.trim().toLowerCase()}`;
  const cached = ASSET_PROMPT_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }
  ASSET_ROLE_TELEMETRY[roleKey].attempts++;

  try {
    // Hero Cutout: route product-fidelity, photoreal, or hex-exact prompts to Nano Banana 3 (native RGBA),
    // otherwise use DEFAULT_CUTOUT_MODEL; match prompt style to model alpha capability to prevent checkerboards
    if (layer.role === 'hero-cutout') {
      const wantsProductFidelity =
        /#[0-9a-f]{3,8}\b|\b(product|bottle|packaging|label|photoreal|studio\s+shot|recolor|realistic|photo)\b/i.test(
          prompt
        );
      const cutoutModelId = wantsProductFidelity ? 'nano-banana-3' : DEFAULT_CUTOUT_MODEL;
      const modelHasAlpha = Boolean(getImageModel(cutoutModelId)?.capabilities.nativeTransparency);
      log.info(`[AssetRouter] hero-cutout -> ${cutoutModelId} (alpha=${modelHasAlpha})`, { name: layer.name });
      const isSculpturalType =
        /\b(lettering|typography|3d\s+text|chrome\s+type|chrome\s+letters|wordmark|bubble\s+letters|inflatable\s+letters|metallic\s+letters|3d\s+font)\b/i.test(
          prompt
        );
      const isolationClause = modelHasAlpha
        ? 'isolated subject on transparent alpha background, clean edges, no floor shadow'
        : 'isolated single subject centered on a clean uniform solid pure white (#FFFFFF) studio backdrop for crisp masking, zero checkerboard pattern, no floor shadow';
      const cutoutPrompt = isSculpturalType
        ? `${prompt} -- sculptural 3D studio render, crisp specular highlights, rim lighting, ${isolationClause}.`
        : `${prompt} -- authentic natural texture, crisp studio silhouette, zero plastic CGI sheen, ${isolationClause}. This is ONE layer of an editable composition; contain absolutely NO text, letters, gibberish labels, or watermarks.`;
      try {
        const imageUrl = await generateImageWithModel(cutoutPrompt, {
          modelId: cutoutModelId,
          aspectRatio,
        });
        if (imageUrl) {
          let finalUrl = imageUrl;
          if (!modelHasAlpha) {
            try {
              const briaCutout = await aiModelsService.removeBackgroundBria(imageUrl);
              if (briaCutout) {
                finalUrl = briaCutout;
              }
            } catch (rmErr) {
              log.warn('[AssetRouter] Bria RMBG 2.0 failed on cutout, keeping Fal hero render', rmErr);
            }
          }
          finalUrl = await persistGeneratedAssetSafely(finalUrl, 'agent-cutouts');
          ASSET_ROLE_TELEMETRY['hero-cutout'].successes++;
          ASSET_PROMPT_CACHE.set(cacheKey, finalUrl);
          return finalUrl;
        }
      } catch (e) {
        log.warn('[AssetRouter] Primary cutout model failed, retrying with Fal failover + Bria RMBG 2.0', e);
        ASSET_ROLE_TELEMETRY['hero-cutout'].fallbacks++;
        const fallbackUrl = await generateImageWithModel(cutoutPrompt, { aspectRatio });
        if (fallbackUrl) {
          let resolved = fallbackUrl;
          try {
            const briaCutout = await aiModelsService.removeBackgroundBria(fallbackUrl);
            if (briaCutout) {
              resolved = briaCutout;
            }
          } catch {}
          resolved = await persistGeneratedAssetSafely(resolved, 'agent-cutouts');
          ASSET_PROMPT_CACHE.set(cacheKey, resolved);
          return resolved;
        }
      }
      ASSET_ROLE_TELEMETRY['hero-cutout'].failures++;
      return '';
    }

    // Vector Accent: use Recraft Vector for large bespoke illustrations; Iconify for crisp UI icons/badges
    if (layer.role === 'vector-accent') {
      const maxDim = Math.max(width, height);
      const isSmallIconOrBadge =
        maxDim <= 180 ||
        /\b(icon|badge|emblem|flag|arrow|check|star|logo|whatsapp|phone|location)\b/i.test(
          `${layer.name || ''} ${prompt}`
        );

      if (!isSmallIconOrBadge) {
        log.info(`[AssetRouter] vector-accent (bespoke ${width}x${height}) -> Recraft Vector SVG`, {
          name: layer.name,
        });
        try {
          const svgStr = await aiModelsService.generateVectorRecraft(
            `${prompt}. Clean minimalist vector illustration on transparent background, no text, no watermark.`
          );
          if (svgStr) {
            const svgDataUrl = svgStr.startsWith('<svg')
              ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr.trim())}`
              : svgStr;
            ASSET_ROLE_TELEMETRY['vector-accent'].successes++;
            ASSET_PROMPT_CACHE.set(cacheKey, svgDataUrl);
            return svgDataUrl;
          }
        } catch (vecErr) {
          log.warn('[AssetRouter] Recraft bespoke vector failed, falling back to Iconify SVG', vecErr);
          ASSET_ROLE_TELEMETRY['vector-accent'].fallbacks++;
        }
      }

      log.info(`[AssetRouter] vector-accent -> Kreathief Iconify SVG`, { name: layer.name });
      try {
        const archetype = classifyDesignIntent(prompt);
        const accentHex = typeof props.color === 'string' && props.color.startsWith('#') ? props.color : '#facc15';
        const iconUrl = resolveContextualIconUrl(`${layer.name || ''} ${prompt}`, archetype, accentHex);
        const match = iconUrl.match(/api\.iconify\.design\/([^/]+)\/([^.?]+)\.svg/i);
        const resolvedSvg = match
          ? await fetchIconifyInlineDataUrl(decodeURIComponent(match[1]), decodeURIComponent(match[2]), accentHex)
          : iconUrl;
        if (resolvedSvg) {
          ASSET_ROLE_TELEMETRY['vector-accent'].successes++;
          ASSET_PROMPT_CACHE.set(cacheKey, resolvedSvg);
          return resolvedSvg;
        }
      } catch (e) {
        log.warn('[AssetRouter] Iconify vector-accent resolution failed', e);
      }
      ASSET_ROLE_TELEMETRY['vector-accent'].failures++;
      return '';
    }

    // Atmospheric Background: FLUX.1.1 Pro Ultra
    if (layer.role === 'background') {
      log.info(`[AssetRouter] background -> FLUX.1.1 Pro Ultra`, { name: layer.name });
      const bgPrompt = `${prompt} -- clean atmospheric background stage with uncluttered negative space in text quadrants, natural tonal lighting, authentic photographic grain. MUST contain absolutely NO text, NO letters, NO words, NO logos, NO watermarks, NO busy clutter. Pure environmental backdrop for a layered graphic design composition.`;
      try {
        const imageUrl = await generateImageWithModel(bgPrompt, {
          modelId: DEFAULT_BACKGROUND_MODEL,
          aspectRatio,
        });
        if (imageUrl) {
          const persisted = await persistGeneratedAssetSafely(imageUrl, 'agent-backgrounds');
          ASSET_ROLE_TELEMETRY.background.successes++;
          ASSET_PROMPT_CACHE.set(cacheKey, persisted);
          return persisted;
        }
      } catch (e) {
        log.warn('[AssetRouter] FLUX background failed, retrying with simplified fallback prompt', e);
        ASSET_ROLE_TELEMETRY.background.fallbacks++;
        try {
          const cleanFallback = `${prompt.slice(0, 140)} -- clean minimalist atmospheric background, no text.`;
          const fallbackBg = await generateImageWithModel(cleanFallback, { aspectRatio });
          if (fallbackBg) {
            const persisted = await persistGeneratedAssetSafely(fallbackBg, 'agent-backgrounds');
            ASSET_PROMPT_CACHE.set(cacheKey, persisted);
            return persisted;
          }
        } catch {}
      }
      ASSET_ROLE_TELEMETRY.background.failures++;
      return '';
    }

    // Default path (legacy): any image layer without a specialist role
    const assetPrompt = `${prompt}. This image is one layer of an editable design: contain no text, letters, numbers, words or watermarks; keep deliberate clean negative space where headlines and labels will be placed.`;
    const imageUrl = await generateImageWithModel(assetPrompt, { aspectRatio });

    if (!imageUrl) {
      throw new Error('Image generation returned empty result');
    }

    if (props.removeBackground) {
      try {
        const transparentUrl = await aiModelsService.removeBackgroundBria(imageUrl);
        if (transparentUrl) {
          return await persistGeneratedAssetSafely(transparentUrl, 'agent-assets');
        }
      } catch (bgErr) {
        log.warn('[AssetRouter] Bria RMBG 2.0 background removal failed, keeping Fal image:', bgErr);
      }
    }
    return await persistGeneratedAssetSafely(imageUrl, 'agent-assets');
  } catch (err) {
    log.error('[AssetRouter] Failed to generate asset for layer:', layer.name, { error: String(err) });

    return '';
  }
};

const REROLL_ANGLES = [
  'Alternate studio lighting angle: directional softbox key from camera right, crisp edge separation, clean breathing room',
  'Editorial three-quarter framing variation, subtle depth of field, authentic tactile surface grain',
  'Sculptural low-angle composition with motivated rim light and controlled natural shadow falloff',
];

/**
 * Re-rolls a single canvas image layer using its stored `aiProvenance` (prompt + specialist role)
 * so the user can swap just that image, cutout, or vector accent without rebuilding the layout.
 */
export const regenerateSingleLayerAsset = async (layer: Layer, customPrompt?: string): Promise<string | null> => {
  const basePrompt =
    customPrompt?.trim() ||
    layer.aiProvenance?.prompt?.trim() ||
    (layer.name || 'Studio visual subject').replace(/\s*—\s*.*$/, '').trim();
  const angle = REROLL_ANGLES[Math.floor(Math.random() * REROLL_ANGLES.length)];
  const rawRole = layer.aiProvenance?.role || '';
  const knownRoles = ['background', 'vector-accent', 'hero-cutout', 'typography', 'cta'] as const;
  const routedRole = (knownRoles as readonly string[]).includes(rawRole)
    ? (rawRole as DesignBlueprintLayer['role'])
    : undefined;

  const url = await generateLayerAsset({
    id: layer.id,
    type: 'generated-image',
    name: layer.name || 'Layer Asset',
    zIndex: (layer as any).zIndex ?? 1,
    role: routedRole,
    properties: {
      prompt: `${basePrompt}. ${angle}`,
      removeBackground: routedRole === 'hero-cutout',
      width: layer.width || 512,
      height: layer.height || 512,
    },
  });

  if (!url) {
    return null;
  }
  if (url.trim().startsWith('<svg')) {
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(url)))}`;
  }
  return url;
};

/**
 * Convert a DesignBlueprintLayer to a Layer for the canvas
 */
export const convertBlueprintLayerToCanvasLayer = (blueprintLayer: DesignBlueprintLayer, imageUrl?: string): Layer => {
  const props = blueprintLayer.properties;
  const layerId = blueprintLayer.id || `layer_${uuidv4().slice(0, 8)}`;

  // Base layer properties (preserve zIndex & specialist role so Magazine-Cover Depth and Per-Layer Re-Roll stay intact)
  const baseLayer: LayerBase & { zIndex?: number } = {
    id: layerId,
    name: blueprintLayer.name,
    x: props.x || 0,
    y: props.y || 0,
    width: props.width || 200,
    height: props.height || 200,
    rotation: props.rotation || 0,
    opacity: props.opacity ?? 1,
    blendMode: props.blendMode,
    locked: false,
    visible: true,
    zIndex: blueprintLayer.zIndex,
    aiProvenance: {
      source: imageUrl ? 'generated' : blueprintLayer.type === 'generated-image' ? 'stock' : 'blueprint',
      prompt: props.prompt || undefined,
      role: blueprintLayer.role || blueprintLayer.name,
    },
  };

  switch (blueprintLayer.type) {
    case 'background':
      if (imageUrl) {
        return {
          ...baseLayer,
          type: 'image',
          src: imageUrl,
          flipX: false,
          flipY: false,
          naturalWidth: props.width || 1080,
          naturalHeight: props.height || 1080,
        };
      }
      return {
        ...baseLayer,
        type: 'rectangle',
        color: props.fill || '#ffffff',
        cornerRadius: 0,
        gradient: props.gradient,
      };

    case 'shape': {
      const cr = props.cornerRadius;
      const shapeHint = ((props as any).shapeType || blueprintLayer.name || '').toLowerCase();
      const minDim = Math.min(baseLayer.width || 200, baseLayer.height || 200);
      const isCircle =
        shapeHint.includes('circle') ||
        (typeof cr === 'number' &&
          cr >= minDim / 2 &&
          Math.abs((baseLayer.width || 200) - (baseLayer.height || 200)) <= 4);
      const isStar = shapeHint.includes('star');
      return {
        ...baseLayer,
        type: isStar ? 'star' : isCircle ? 'circle' : 'rectangle',
        color: props.fill || '#3b82f6',
        gradient: props.gradient,
        cornerRadius: typeof cr === 'number' ? cr : 0,
        cornerRadiusPerCorner: typeof cr === 'object' && cr ? cr : undefined,
        stroke: props.stroke,
        shadow: props.shadow,
      } as Layer;
    }

    case 'text':
      return {
        ...baseLayer,
        type: 'text',
        text: props.text || '',
        fontFamily: props.fontFamily || 'Inter',
        fontSize: props.fontSize || 24,
        fontWeight: props.fontWeight || '600',
        fontStyle: props.fontStyle || 'normal',
        textDecoration: 'none',
        color: props.color || '#000000',
        textAlign: props.align || 'center',
        letterSpacing: props.letterSpacing || 0,
        lineHeight: props.lineHeight || 1.2,
        textTransform: props.textTransform || 'none',
        styleType: props.styleType,
        depth: props.depth,
        depthColor: props.depthColor,
        warpStyle: props.warpStyle,
        curve: props.curve,
        gradient: props.gradient as any,
      };

    case 'generated-image': {
      // Never silently swap a canned Unsplash stock photo into an AI generation.
      let resolvedSrc = imageUrl || props.imageUrl || '';
      if (resolvedSrc.trim().startsWith('<svg')) {
        resolvedSrc = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(resolvedSrc)))}`;
      }
      return {
        ...baseLayer,
        type: 'image',
        src: resolvedSrc,
        flipX: false,
        flipY: false,
        naturalWidth: props.width || 200,
        naturalHeight: props.height || 200,
      };
    }

    case 'svg-icon':
      return {
        ...baseLayer,
        type: 'path',
        pathData: props.svgContent || '',
        color: props.color || '#000000',
        cornerRadius: 0,
      };

    case 'gradient':
      return {
        ...baseLayer,
        type: 'rectangle',
        color: 'transparent',
        cornerRadius: 0,
        gradient: props.gradient,
      };

    default:
      return {
        ...baseLayer,
        type: 'rectangle',
        color: props.fill || '#3b82f6',
        cornerRadius: 0,
      };
  }
};

export interface ProcessBlueprintOptions {
  onAssetGenerated?: (layerId: string, imageUrl: string) => void;
  onProgress?: (current: number, total: number, layerName: string) => void;
  /** Optional layerId -> transparent asset URL map pre-grounded from the NB3 3D cutout library. */
  preHydratedAssets?: Map<string, string>;
}

/**
 * Stage 4 Post-Flight Harness Guard:
 * Clamps text layers into safe margins (>= 16px), enforces minimum readable fontSize (>= 12px),
 * checks local backing-shape or canvas WCAG 4.5:1 contrast, and inserts a dark scrim pill
 * behind unprotected headlines over full-bleed photos.
 */
export const healGeneratedLayers = (
  inputLayers: Layer[],
  cw: number,
  ch: number,
  canvasBackground?: string,
  hasBackgroundGradient = false
): Layer[] => {
  const solidBg = /^#[0-9a-f]{6}$/i.test(canvasBackground || '') && !hasBackgroundGradient;
  const hasFullBleedImage = inputLayers.some(
    (l) => l.type === 'image' && (l.width || 0) >= cw * 0.9 && (l.height || 0) >= ch * 0.9
  );
  const scrimLayersToInsert: Layer[] = [];
  const healedLayers = inputLayers.map((layer) => {
    const isBg =
      layer.aiProvenance?.role === 'background' || ((layer.width || 0) >= cw * 0.9 && (layer.height || 0) >= ch * 0.9);
    if (isBg) {
      return layer;
    }
    if (layer.type === 'text') {
      const clampedW = Math.min(layer.width || cw - 80, cw - 32);
      const clampedX = Math.max(16, Math.min(layer.x ?? 16, Math.max(16, cw - clampedW - 16)));
      const clampedY = Math.max(16, Math.min(layer.y ?? 16, Math.max(16, ch - (layer.height || 40) - 16)));
      const safeFontSize = Math.max(12, (layer as any).fontSize || 16);
      let color = (layer as any).color;
      const backingShape = inputLayers.find(
        (o) =>
          o !== layer &&
          (o.type === 'rectangle' || o.type === 'circle' || (o as any).type === 'shape') &&
          (o.x ?? 0) <= (layer.x ?? 0) + 12 &&
          (o.y ?? 0) <= (layer.y ?? 0) + 12 &&
          (o.x ?? 0) + (o.width || 0) >= (layer.x ?? 0) + (layer.width || 0) - 12 &&
          (o.y ?? 0) + (o.height || 0) >= (layer.y ?? 0) + (layer.height || 0) - 12
      ) as any;
      if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
        const backingHex = backingShape && (backingShape.fill || backingShape.color);
        if (backingHex && /^#[0-9a-f]{6}$/i.test(backingHex)) {
          if (getHexContrastRatio(color, backingHex) < 4.5) {
            color = pickHighContrastText(backingHex);
          }
        } else if (solidBg && !hasFullBleedImage && canvasBackground) {
          if (getHexContrastRatio(color, canvasBackground) < 4.5) {
            color = pickHighContrastText(canvasBackground);
          }
        } else if (hasFullBleedImage && !backingShape && safeFontSize >= 36) {
          // Use a single subtle full-width edge gradient scrim per top/bottom band rather than
          // slapping chunky rounded boxes behind every headline.
          const band = clampedY < ch * 0.5 ? 'top' : 'bottom';
          const scrimId = `scrim_edge_${band}`;
          if (!scrimLayersToInsert.some((s) => s.id === scrimId)) {
            const bandHeight = Math.round(ch * 0.44);
            scrimLayersToInsert.push({
              id: scrimId,
              type: 'rectangle',
              name: `${band === 'top' ? 'Top' : 'Bottom'} Editorial Scrim`,
              x: 0,
              y: band === 'top' ? 0 : ch - bandHeight,
              width: cw,
              height: bandHeight,
              color: '#090a0f',
              gradient: {
                type: 'linear',
                angle: band === 'top' ? 180 : 0,
                colors: [
                  { color: 'rgba(9, 10, 15, 0.58)', position: 0 },
                  { color: 'rgba(9, 10, 15, 0)', position: 1 },
                ],
              },
              cornerRadius: 0,
              opacity: 1,
              rotation: 0,
              locked: false,
              visible: true,
            } as any);
          }
          if (getHexContrastRatio(color, '#090a0f') < 3.0) {
            color = '#ffffff';
          }
        }
      }
      return { ...layer, x: clampedX, y: clampedY, width: clampedW, fontSize: safeFontSize, color };
    }
    return layer;
  });

  if (scrimLayersToInsert.length > 0) {
    const firstTextIdx = Math.max(
      1,
      healedLayers.findIndex((l) => l.type === 'text')
    );
    healedLayers.splice(firstTextIdx, 0, ...scrimLayersToInsert);
  }

  return healedLayers;
};

export const processDesignBlueprint = async (
  blueprint: DesignBlueprint,
  options: ProcessBlueprintOptions = {}
): Promise<TwoStageDesignResult> => {
  log.info(`[AssetGenerator] Processing blueprint with ${blueprint.layers.length} layers`);

  const generatedAssets = new Map<string, string>();

  // Find all layers that need image generation (including atmospheric backgrounds with prompts)
  const imageLayers = blueprint.layers.filter(
    (layer) => (layer.type === 'generated-image' || layer.type === 'background') && Boolean(layer.properties.prompt)
  );

  log.info(`[AssetGenerator] Found ${imageLayers.length} layers requiring image generation`);

  // Asynchronous Progressive Asset Hydration: execute image generation concurrently
  const assetJobs = imageLayers.map(async (layer, idx) => {
    const props = layer.properties;
    const prompt = props.prompt || '';
    const removeBackground = props.removeBackground ?? true;
    const width = props.width || 512;
    const height = props.height || 512;

    options.onProgress?.(idx + 1, imageLayers.length, layer.name);

    const preGroundedUrl = options.preHydratedAssets?.get(layer.id);
    if (preGroundedUrl) {
      generatedAssets.set(layer.id, preGroundedUrl);
      options.onAssetGenerated?.(layer.id, preGroundedUrl);
      log.info('[AssetGenerator] Pre-grounded layer from NB3 3D studio library ($0 FAL):', layer.name);
      return;
    }

    try {
      // Dispatch by layer.role (hero-cutout / vector-accent / background / default).
      const imageUrl = await generateLayerAsset({
        ...layer,
        properties: { ...props, prompt, removeBackground, width, height },
      });
      if (imageUrl) {
        generatedAssets.set(layer.id, imageUrl);
        options.onAssetGenerated?.(layer.id, imageUrl);
        log.info('[AssetGenerator] Progressive asset hydrated for layer:', layer.name);
        return;
      }
    } catch (err) {
      log.warn(`[AssetGenerator] Failed to generate asset for layer: ${layer.name}`, { error: String(err) });
    }

    // Fallback: if external image generation failed for a non-background slot, try matching a live 3D studio cutout
    // instead of leaving an empty dead placeholder box on the canvas.
    if (layer.role !== 'background' && layer.type === 'generated-image') {
      try {
        const fallback = await fallbackMatchLive3DCutout(
          layer.name,
          prompt,
          `${blueprint.metadata?.title || ''} ${blueprint.metadata?.description || ''}`
        );
        if (fallback?.src) {
          generatedAssets.set(layer.id, fallback.src);
          options.onAssetGenerated?.(layer.id, fallback.src);
          log.info('[AssetGenerator] Hydrated failed image slot with live 3D cutout fallback:', {
            layer: layer.name,
            assetId: fallback.id,
            score: fallback.score,
          });
        }
      } catch (fallbackErr) {
        log.warn('[AssetGenerator] Fallback 3D cutout lookup skipped', fallbackErr);
      }
    }
  });

  // Concurrently settle all asset jobs (parallel instead of sequential)
  await Promise.allSettled(assetJobs);

  // Convert blueprint layers to canvas layers, dropping any generated-image slot that still failed to hydrate
  // so dead empty placeholder boxes never reach the artboard.
  let canvasLayers: Layer[] = blueprint.layers
    .sort((a, b) => a.zIndex - b.zIndex) // Ensure proper z-order
    .map((blueprintLayer) => {
      const imageUrl = generatedAssets.get(blueprintLayer.id);
      return convertBlueprintLayerToCanvasLayer(blueprintLayer, imageUrl);
    })
    .filter((layer) => {
      if (layer.type === 'image') {
        const src = typeof (layer as any).src === 'string' ? (layer as any).src.trim() : '';
        if (!src) {
          log.warn('[AssetGenerator] Dropped unhydrated empty image placeholder layer:', layer.name);
          return false;
        }
      }
      return true;
    });

  // Stage 3: Visual Understanding & Physical Typography Composition
  // Inspect all generated hero cutout assets (preferring 'hero-cutout' over background images)
  // so typography avoids obscuring multiple focal subjects (e.g. dual podcast hosts or hero + product)
  // and fits physical font metrics without overflow.
  const heroCutoutLayers = canvasLayers.filter(
    (l) => l.type === 'image' && l.aiProvenance?.role === 'hero-cutout' && (l as any).src
  ) as Array<Layer & { src?: string }>;
  const inspectTargets =
    heroCutoutLayers.length > 0
      ? heroCutoutLayers
      : (canvasLayers.filter((l) => l.type === 'image' && (l as any).src).slice(0, 1) as Array<
          Layer & { src?: string }
        >);

  if (inspectTargets.length > 0) {
    try {
      for (const targetLayer of inspectTargets) {
        if (!targetLayer.src) {
          continue;
        }
        const inspection = await inspectVisualAsset(targetLayer.src, blueprint.canvas.width, blueprint.canvas.height, {
          hintPrompt: targetLayer.aiProvenance?.prompt || targetLayer.name,
          isCutout: targetLayer.aiProvenance?.role === 'hero-cutout',
          layerFrame: {
            x: targetLayer.x || 0,
            y: targetLayer.y || 0,
            width: targetLayer.width || blueprint.canvas.width,
            height: targetLayer.height || blueprint.canvas.height,
          },
        });
        const recomposed = recomposeLayersAroundAsset(
          canvasLayers,
          { width: blueprint.canvas.width, height: blueprint.canvas.height },
          inspection
        );
        canvasLayers = recomposed.layers;
      }
    } catch (inspectErr) {
      log.warn('[AssetGenerator] Visual asset inspection skipped', inspectErr);
      canvasLayers = fitAndMeasureTypographyLayers(canvasLayers, {
        width: blueprint.canvas.width,
        height: blueprint.canvas.height,
      }).layers;
    }
  } else {
    canvasLayers = fitAndMeasureTypographyLayers(canvasLayers, {
      width: blueprint.canvas.width,
      height: blueprint.canvas.height,
    }).layers;
  }

  // Apply polish to the output
  const polishedResult = polishDesignOutput({
    title: blueprint.metadata?.title || 'AI Generated Design',
    description: blueprint.metadata?.description || '',
    width: blueprint.canvas.width,
    height: blueprint.canvas.height,
    backgroundColor: blueprint.canvas.background,
    backgroundGradient: blueprint.canvas.backgroundGradient,
    layers: canvasLayers,
  });

  // Stage 4: Deterministic Post-Flight Harness Guard (clamp stray text/CTAs into safe bounds & enforce local contrast)
  const cw = blueprint.canvas.width;
  const ch = blueprint.canvas.height;
  const solidBg = /^#[0-9a-f]{6}$/i.test(blueprint.canvas.background || '') && !blueprint.canvas.backgroundGradient;
  const hasFullBleedImage = polishedResult.layers.some(
    (l) => l.type === 'image' && l.width >= cw * 0.9 && l.height >= ch * 0.9
  );
  const scrimLayersToInsert: Layer[] = [];
  const healedLayers = polishedResult.layers.map((layer) => {
    const isBg = layer.aiProvenance?.role === 'background' || (layer.width >= cw * 0.9 && layer.height >= ch * 0.9);
    if (isBg) {
      return layer;
    }
    if (layer.type === 'text') {
      const clampedW = Math.min(layer.width || cw - 80, cw - 32);
      const clampedX = Math.max(16, Math.min(layer.x ?? 16, Math.max(16, cw - clampedW - 16)));
      const clampedY = Math.max(16, Math.min(layer.y ?? 16, Math.max(16, ch - (layer.height || 40) - 16)));
      const safeFontSize = Math.max(12, (layer as any).fontSize || 16);
      let color = (layer as any).color;
      const backingShape = polishedResult.layers.find(
        (o) =>
          o !== layer &&
          (o.type === 'rectangle' || o.type === 'circle' || (o as any).type === 'shape') &&
          (o.x ?? 0) <= (layer.x ?? 0) + 12 &&
          (o.y ?? 0) <= (layer.y ?? 0) + 12 &&
          (o.x ?? 0) + (o.width || 0) >= (layer.x ?? 0) + (layer.width || 0) - 12 &&
          (o.y ?? 0) + (o.height || 0) >= (layer.y ?? 0) + (layer.height || 0) - 12
      ) as any;
      if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
        const backingHex = backingShape && (backingShape.fill || backingShape.color);
        if (backingHex && /^#[0-9a-f]{6}$/i.test(backingHex)) {
          if (getHexContrastRatio(color, backingHex) < 4.5) {
            color = pickHighContrastText(backingHex);
          }
        } else if (solidBg && !hasFullBleedImage) {
          if (getHexContrastRatio(color, blueprint.canvas.background) < 4.5) {
            color = pickHighContrastText(blueprint.canvas.background);
          }
        } else if (hasFullBleedImage && !backingShape && safeFontSize >= 36) {
          // Insert a subtle dark atmospheric scrim directly behind unprotected headline text (explicit zIndex)
          color = '#ffffff';
          const textZ = typeof (layer as any).zIndex === 'number' ? (layer as any).zIndex : 8;
          scrimLayersToInsert.push({
            id: `scrim_${layer.id}`,
            type: 'rectangle',
            name: `${layer.name || 'Text'} Scrim`,
            x: Math.max(8, clampedX - 20),
            y: Math.max(8, clampedY - 14),
            width: Math.min(cw - 16, clampedW + 40),
            height: (layer.height || Math.round(safeFontSize * 1.3)) + 28,
            color: '#09090b',
            gradient: {
              type: 'linear',
              angle: 180,
              colors: [
                { color: 'rgba(9, 9, 11, 0.56)', position: 0 },
                { color: 'rgba(9, 9, 11, 0.36)', position: 100 },
              ],
            },
            cornerRadius: 20,
            opacity: 0.72,
            zIndex: Math.max(1.5, textZ - 0.5),
            rotation: 0,
            locked: false,
            visible: true,
          } as any);
        }
      }
      return { ...layer, x: clampedX, y: clampedY, width: clampedW, fontSize: safeFontSize, color };
    }
    return layer;
  });

  if (scrimLayersToInsert.length > 0) {
    // Place scrims right after the background layer so they sit behind foreground text
    const firstNonBgIdx = Math.max(
      1,
      healedLayers.findIndex((l) => l.type === 'text')
    );
    healedLayers.splice(firstNonBgIdx, 0, ...scrimLayersToInsert);
  }

  log.info('[AssetGenerator] Blueprint processing complete');

  return {
    blueprint,
    layers: healedLayers,
    generatedAssets,
  };
};

/**
 * ============================================
 * MAIN TWO-STAGE GENERATION FUNCTION
 * Combines Stage 1 + Stage 2
 * ============================================
 */
export const generateDesignFromBrief = async (
  prompt: string,
  width: number = 1080,
  height: number = 1080,
  options: ProcessBlueprintOptions = {}
): Promise<TwoStageDesignResult> => {
  log.info('[TwoStageDesign] Starting semantic generation for prompt:', prompt);

  // Stage 1: Generate semantic design AST & Solve Layout mathematically
  const { blueprint, layers: solvedLayers } = await planSemanticDesign(prompt, width, height);

  // Stage 2: Process generated asset layers
  const generatedAssets = new Map<string, string>();

  const imageLayers = solvedLayers.filter((l) => l.aiProvenance?.source === 'generated');
  log.info(`[AssetGenerator] Found ${imageLayers.length} layers requiring image generation`);

  let processedCount = 0;
  await Promise.allSettled(
    imageLayers.map(async (layer) => {
      const role = layer.aiProvenance?.role || 'hero-cutout';
      const assetPrompt = layer.aiProvenance?.prompt || prompt;
      const removeBackground = role !== 'background';

      try {
        const knownRoles = ['background', 'vector-accent', 'hero-cutout', 'typography', 'cta'] as const;
        const routedRole = (knownRoles as readonly string[]).includes(role)
          ? (role as DesignBlueprintLayer['role'])
          : undefined;
        const imageUrl = await generateLayerAsset({
          id: layer.id,
          type: 'generated-image',
          name: layer.name || 'Asset',
          zIndex: 1,
          role: routedRole,
          properties: { prompt: assetPrompt, removeBackground, width: layer.width, height: layer.height },
        });

        if (imageUrl) {
          generatedAssets.set(layer.id, imageUrl);
          options.onAssetGenerated?.(layer.id, imageUrl);
          log.info('[AssetGenerator] Generated asset for layer:', layer.name);

          layer.type = 'image';
          (layer as any).src = imageUrl;
          delete (layer as any).color;
        }
      } catch (err) {
        log.warn(`[AssetGenerator] Failed to generate asset for layer: ${layer.name}`, { error: String(err) });
      } finally {
        processedCount++;
        options.onProgress?.(processedCount, imageLayers.length, layer.name || 'Asset');
      }
    })
  );

  // Apply polish to the output
  const polishedResult = polishDesignOutput({
    title: blueprint.metadata?.theme || 'AI Generated Design',
    description: blueprint.metadata?.vibe || '',
    width: blueprint.canvas.width,
    height: blueprint.canvas.height,
    backgroundColor: blueprint.canvas.backgroundColor || (blueprint.canvas as any).background || '#ffffff',
    layers: solvedLayers,
  });

  log.info('[AssetGenerator] Blueprint processing complete');

  return {
    blueprint: blueprint as any, // satisfy older type constraints temporarily if needed
    layers: polishedResult.layers,
    generatedAssets,
  };
};
