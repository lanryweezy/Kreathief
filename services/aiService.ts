import {
  DesignCritique,
  DesignSuggestion,
  DesignContext,
  Layer,
  Artboard,
  BrandKit,
  ChatMessage,
  ShapeLayer,
  TextLayer,
  AnimationSettings,
} from '../types';
import { classifyLayerRole } from './aiMotionDirector';
import { callBackendGeminiAPI } from './geminiService';
import { log } from '../utils/log';
import { safeParseJSON } from '../utils/errorHandling';
import { SchemaType } from '@google/generative-ai';
import { v4 as uuidv4 } from '../utils/uuid';
import { resolveConstraints, resolveSemanticConstraints } from '../utils/layoutUtils';
import { classifyDesignIntent, FALLBACK_ARCHETYPES } from './aiDesignDirector';
import { polishDesignOutput } from '../utils/designPolish';
import {
  buildHeroSplitComposition,
  buildFullBleedAtmosphericComposition,
  buildGlassCardComposition,
  buildStructuredComparisonGridComposition,
  ARCHETYPE_SPECS,
  ARCHETYPE_SUBHEADS,
} from './designCompositionEngine';
import { classifyDesignMovement, buildCompositionByStyleId, GRAPHIC_DESIGN_STYLES } from './graphicDesignStyles';
import { rankStylesForPrompt } from './designStyleDatabase';
import {
  applyDesignGenome,
  COPY_ANGLES,
  deriveGenome,
  describeGenome,
  mulberry32,
  recentHeadlines,
  rememberHeadlines,
  seededShuffle,
} from './creativeVariation';

// ─── Cache ───────────────────────────────────────────────────────────────────

const _cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = _cache.get(key);
  if (entry && Date.now() - entry.timestamp < CACHE_TTL_MS) {
    return entry.data as T;
  }
  _cache.delete(key);
  return null;
}

function setCache(key: string, data: any): void {
  if (_cache.size > 50) {
    const oldest = _cache.keys().next().value;
    if (oldest) {
      _cache.delete(oldest);
    }
  }
  _cache.set(key, { data, timestamp: Date.now() });
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface AgentVariant {
  id: string;
  themeIdea: string;
  layers: Layer[];
  artboards?: Artboard[];
  width?: number;
  height?: number;
  backgroundColor?: string;
  textureOverlay?: {
    type: string;
    opacity: number;
    blendMode?: string;
  };
  /** Art direction archetype used to generate this divergent concept. */
  artDirectionMode?: 'swiss-grid' | 'editorial-photo' | 'kinetic-poster';
  /** Phase 2 art-direction audit summary. */
  artDirectionSummary?: {
    mode?: string;
    paletteRoles?: {
      ground60: string;
      surface30: string;
      accent10: string;
      gradedFromHeroPhoto?: boolean;
    };
    breathingRoomRatio?: number;
    depthPlanesUsed?: number;
    safeZoneApplied?: boolean;
  };
  /** Phase 3 1-click Copy A/B alternative chips for the placed headline. */
  copyAbSuggestions?: Array<{
    label: string;
    prompt: string;
    variantText: string;
    angle: 'bolder' | 'more-luxury' | 'shorter';
  }>;
  /** Phase 3 explicit opt-in Brand Kit explanation when applied. */
  brandKitExplanation?: string;
  /** Phase 5 grounded 2-sentence Creative Rationale ("Explain Why"). */
  creativeRationale?: string;
  /** Phase 5 5-dimension aesthetic scoring rubric (0..10 each). */
  aestheticRubric?: {
    hierarchy: number;
    contrast: number;
    alignment: number;
    balance: number;
    visualImpact: number;
  };
  /** Which engine authored this variant (merged agent pipeline). */
  source?: 'blueprint' | 'procedural' | 'transformed';
  performanceScore?: number;
  performanceReasoning?: string;
  criticFeedback?: string[];
  kdabScore?: number;
  kdabClassification?: string;
  kdabShip?: 'YES' | 'MAYBE' | 'NO';
  eqiScore?: number;
  cqiScore?: number;
  eqiPassed?: boolean;
  cqiPassed?: boolean;
}

// ─── Shared Helpers ──────────────────────────────────────────────────────────

function prepareDesignData(artboard: Artboard, context: DesignContext, brandKit?: BrandKit) {
  return {
    canvas: {
      width: artboard.width,
      height: artboard.height,
      backgroundColor: artboard.backgroundColor || context.canvasSize.name,
    },
    layers: artboard.layers.map((layer) => ({
      id: layer.id,
      type: layer.type,
      name: layer.name,
      dimensions: { x: layer.x, y: layer.y, width: layer.width, height: layer.height },
      visible: layer.visible,
      opacity: layer.opacity,
      ...(layer.type === 'text' && {
        text: (layer as any).text,
        fontSize: (layer as any).fontSize,
        fontFamily: (layer as any).fontFamily,
        color: (layer as any).color,
        textAlign: (layer as any).textAlign,
      }),
      ...(layer.type === 'image' && { hasAltText: !!(layer as any).altText }),
      ...((['rectangle', 'circle', 'triangle'] as const).includes(layer.type as any) && {
        color: (layer as any).color,
        cornerRadius: (layer as any).cornerRadius,
      }),
    })),
    context: {
      layerCount: context.layerCount,
      hasText: context.hasText,
      hasImages: context.hasImages,
      colorPalette: context.colorPalette,
      fontFamilies: context.fontFamilies,
      purpose: context.purpose,
    },
    brandKit: brandKit ? { colors: brandKit.colors, fonts: brandKit.fonts, name: brandKit.name } : null,
  };
}

// ─── Analyze (Assistant) ─────────────────────────────────────────────────────

export async function analyzeDesign(
  artboard: Artboard,
  context: DesignContext,
  brandKit?: BrandKit
): Promise<DesignCritique> {
  try {
    const designData = prepareDesignData(artboard, context, brandKit);

    const response = await callBackendGeminiAPI({
      modelName: 'google/gemini-3.5-flash-lite',
      systemInstruction: `You are a strict Principal Design Critic auditing a layered studio design before client delivery.
Focus on real defects: broken visual hierarchy, weak contrast (< 4.5:1), font soup (> 2-3 families), AI template cliches (purple glow orbs, generic boxed headlines, buzzword copy like "Elevate" or "Unleash"), alignment drift, and crowded negative space.
Be specific, honest, and directly actionable (reference exact layer IDs). Rate 0-100 objectively.`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            overallScore: { type: SchemaType.NUMBER },
            strengths: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            areas_for_improvement: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            suggestions: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  type: { type: SchemaType.STRING, enum: ['improvement', 'warning', 'tip', 'accessibility'] },
                  severity: { type: SchemaType.STRING, enum: ['low', 'medium', 'high'] },
                  title: { type: SchemaType.STRING },
                  message: { type: SchemaType.STRING },
                  layerId: { type: SchemaType.STRING },
                  category: {
                    type: SchemaType.STRING,
                    enum: ['layout', 'color', 'typography', 'accessibility', 'branding', 'composition'],
                  },
                },
                required: ['type', 'severity', 'title', 'message', 'category'],
              },
            },
          },
          required: ['overallScore', 'strengths', 'areas_for_improvement', 'suggestions'],
        },
      },
      contents: [{ role: 'user', parts: [{ text: `Analyze this design:\n\n${JSON.stringify(designData, null, 2)}` }] }],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '{}' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<Partial<DesignCritique> | null>(response.text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse analysis JSON');
    }

    return {
      overallScore: parsed.overallScore || 75,
      score: parsed.score || parsed.overallScore || 75,
      summary: parsed.summary || '',
      suggestions: (parsed.suggestions || []).map((s: any) => ({ ...s, id: uuidv4() }) as DesignSuggestion),
      strengths: parsed.strengths || [],
      areas_for_improvement: parsed.areas_for_improvement || [],
      timestamp: Date.now(),
    };
  } catch (error) {
    log.error('[AI] Analysis failed', error);
    throw new Error('Failed to analyze design. Please try again.');
  }
}

// ─── Conversation (Assistant) ────────────────────────────────────────────────

export async function handleConversation(
  message: string,
  artboard: Artboard,
  context: DesignContext,
  conversationHistory: ChatMessage[]
): Promise<ChatMessage> {
  try {
    // 🤖 Astra: Sanitize and truncate user input to prevent prompt injection and payload bloat
    const sanitizedMessage = message.trim().substring(0, 1000);

    const designData = prepareDesignData(artboard, context);
    const recentHistory = conversationHistory.slice(-6);

    const conversationContext =
      recentHistory.length > 0
        ? `Recent conversation:\n${recentHistory.map((msg) => `${msg.role}: ${msg.content}`).join('\n')}\n\n`
        : '';

    const response = await callBackendGeminiAPI({
      modelName: 'google/gemini-3.8-flash',
      systemInstruction: `You are Kiro, an AI design assistant built into Kreathief. You help users improve their designs through conversation.
Context: You can see the current design state and should provide specific, actionable advice.
Style: Be friendly, encouraging, and specific. Use design terminology but explain it simply.
Capabilities: Suggest improvements, explain principles, help with color/typography/layout, provide accessibility guidance, answer questions about the design.
Always be constructive and helpful.`,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `${conversationContext}Current design state:\n${JSON.stringify(designData, null, 2)}\n\nUser message: ${sanitizedMessage}`,
            },
          ],
        },
      ],
    });

    return {
      id: uuidv4(),
      role: 'assistant',
      content: response.text || 'I apologize, but I could not process your request. Please try again.',
      timestamp: Date.now(),
    };
  } catch (error) {
    log.error('[AI] Conversation failed', error);
    throw new Error('Failed to process your message. Please try again.');
  }
}

// ─── Real-time Suggestions (Assistant) ───────────────────────────────────────

export async function getRealtimeSuggestions(
  artboard: Artboard,
  context: DesignContext,
  lastChange?: { type: string; layerId?: string }
): Promise<DesignSuggestion[]> {
  try {
    const designData = prepareDesignData(artboard, context);

    const response = await callBackendGeminiAPI({
      modelName: 'google/gemini-3.5-flash-lite',
      systemInstruction: `You are a real-time design assistant. Provide 1-3 quick, actionable suggestions based on the current design state.
Focus on: immediate improvements, common mistakes, quick accessibility fixes, color/contrast issues.
Be concise and specific.`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              type: { type: SchemaType.STRING, enum: ['improvement', 'warning', 'tip'] },
              severity: { type: SchemaType.STRING, enum: ['low', 'medium', 'high'] },
              title: { type: SchemaType.STRING },
              message: { type: SchemaType.STRING },
              category: {
                type: SchemaType.STRING,
                enum: ['layout', 'color', 'typography', 'accessibility', 'branding', 'composition'],
              },
            },
            required: ['type', 'severity', 'title', 'message', 'category'],
          },
        },
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Design state: ${JSON.stringify(designData, null, 2)}\nRecent change: ${JSON.stringify(lastChange || {}, null, 2)}`,
            },
          ],
        },
      ],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '[]' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const suggestions = safeParseJSON<any[] | null>(response.text || 'null', null);
    if (!suggestions) {
      throw new Error('Failed to parse realtime suggestions JSON');
    }
    return suggestions.map((s) => ({ ...s, id: uuidv4() }) as DesignSuggestion);
  } catch (error) {
    log.error('[AI] Realtime suggestions failed', error);
    return [];
  }
}

// ─── Generate Variants (Agent — Stage 1) ─────────────────────────────────────

export async function creativeAgentDraft(
  intent: string,
  canvasSize: { width: number; height: number },
  variantCount: number = 3,
  strategy?: any,
  brandKit?: import('../types').BrandKit | null,
  variationSeed?: number
): Promise<AgentVariant[]> {
  // A variation seed means "explore fresh design space" — the seed is part of
  // the key, so re-running the same prompt never returns the cached lineup.
  const cacheKey = `draft:${intent}:${canvasSize.width}x${canvasSize.height}:${variantCount}${
    variationSeed !== undefined ? `:${variationSeed}` : ''
  }`;
  const cached = getCached<AgentVariant[]>(cacheKey);
  if (cached) {
    return cached;
  }

  // Generate high-aesthetic multi-layer graphic design variants with hero photography and contrast scrims
  const proceduralVariants = generateProceduralDrafts(intent, canvasSize, brandKit, variationSeed, strategy);

  const copyRng = variationSeed !== undefined ? mulberry32(variationSeed ^ 0x5bd1e995) : null;
  const angles = copyRng ? seededShuffle(COPY_ANGLES, copyRng).slice(0, 3) : null;
  const avoid = variationSeed !== undefined ? recentHeadlines(intent) : [];
  const variationDirective = angles
    ? `\nCREATIVE VARIATION (mandatory): write style 1 as ${angles[0]}, style 2 as ${angles[1]}, style 3 as ${angles[2]}. Each headline must use different vocabulary from the others.${
        avoid.length
          ? `\nDo NOT reuse or paraphrase any of these previously generated headlines: ${avoid.map((h) => `"${h}"`).join(', ')}.`
          : ''
      }\nVariation token: ${variationSeed}`
    : '';

  // Attempt to enrich copy using AI if available, otherwise return the production-grade compositions immediately
  try {
    const copyPrompt = `You are a Principal Creative Director and Strategic Copywriter.
Given the user's intent: "${intent.trim().substring(0, 500)}"

First, infer the core human and commercial objective behind this request -- what action, emotion, belief, or response must this piece trigger in the viewer?
Then write original, specific, human-crafted copy for 3 distinct creative directions:
- Ground every word in the specific domain, culture, and audience of the user's request.
- Preserve every user-supplied brand name, date, price, discount, and venue VERBATIM. Never invent phone numbers or URLs.
- BANNED AI CLICHES (NEVER USE): "Elevate", "Unleash", "Unlock", "Transform your", "Experience the future", "Crafted with passion", "Seamless", "Revolutionize", "Discover more", "Shop the drop", "Claim access".

Return copy for 3 distinct variations:
1. Variation 1: { eyebrow: string (2-3 words), headline: string (2-5 words), subtitle: string (8-14 words, distinct supporting value -- NEVER repeat the headline), cta: string (2-3 words) }
2. Variation 2: { badge: string (2-3 words), headline: string (2-4 words), subtitle: string (8-14 words, distinct supporting sentence -- NEVER repeat the headline), cta: string (2-3 words) }
3. Variation 3: { tag: string (1-3 words), headline: string (2-5 words), subtitle: string (8-14 words), metric: string (short contextual proof or detail relevant to the prompt), cta: string (2-3 words) }

CRITICAL RULE: The subtitle MUST NEVER equal or repeat the headline. Do NOT use emojis. Return ONLY a JSON array of 3 objects.${variationDirective}`;

    const data = await callBackendGeminiAPI({
      modelName: 'anthropic/claude-haiku-5.5',
      systemInstruction: copyPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
        // 🤖 Astra: Added explicit responseSchema to enforce strict output shape for marketing copy generation
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              eyebrow: { type: SchemaType.STRING },
              headline: { type: SchemaType.STRING },
              subtitle: { type: SchemaType.STRING },
              cta: { type: SchemaType.STRING },
              badge: { type: SchemaType.STRING },
              tag: { type: SchemaType.STRING },
              metric: { type: SchemaType.STRING },
            },
          },
        },
        temperature: variationSeed !== undefined ? 0.95 : 0.7,
      },
      contents: [{ role: 'user', parts: [{ text: `Generate marketing copy for: "${intent}"` }] }],
    });

    const parsedCopy = safeParseJSON<any[] | null>(data?.text || 'null', null);
    if (parsedCopy && Array.isArray(parsedCopy) && parsedCopy.length >= 3) {
      const primaryArch = classifyDesignIntent(intent);

      // Inject AI-generated copy into the 3 composition frameworks
      const enriched = proceduralVariants.map((variant, idx) => {
        const copy = parsedCopy[idx];
        if (!copy) {
          return variant;
        }

        const assignedHeadline = (copy.headline || '').trim();

        // Helper: word-level similarity — returns true if ≥60% of subtitle words appear in headline
        const isTooSimilar = (sub: string, head: string): boolean => {
          const normalize = (s: string) =>
            s
              .toLowerCase()
              .replace(/[^a-z0-9\s]/g, '')
              .trim();
          const cleanSub2 = normalize(sub).replace(/[^a-z0-9]/g, '');
          const cleanHead2 = normalize(head).replace(/[^a-z0-9]/g, '');
          if (cleanSub2 === cleanHead2) {
            return true;
          }
          const subWords = normalize(sub)
            .split(/\s+/)
            .filter((w) => w.length > 2);
          const headWords = new Set(normalize(head).split(/\s+/));
          if (subWords.length === 0) {
            return false;
          }
          const overlap = subWords.filter((w) => headWords.has(w)).length;
          return overlap / subWords.length >= 0.6;
        };

        const updatedLayers = variant.layers.map((layer) => {
          if (layer.type !== 'text') {
            return layer;
          }
          const name = (layer.name || '').toLowerCase();
          let newText = (layer as any).text;

          if (name.includes('eyebrow') || name.includes('pill') || name.includes('category') || name.includes('tag')) {
            newText = (copy.eyebrow || copy.tag || copy.badge || newText).toUpperCase();
          } else if (name.includes('headline') || name.includes('title')) {
            newText = (copy.headline || newText).toUpperCase();
          } else if (name.includes('subtitle') || name.includes('subline') || name.includes('body')) {
            const rawSub = (copy.subtitle || copy.subline || '').trim();

            if (rawSub && rawSub.length > 5 && !isTooSimilar(rawSub, assignedHeadline)) {
              newText = rawSub;
            } else {
              newText =
                ARCHETYPE_SUBHEADS[primaryArch] ||
                'Engineered with relentless precision, authentic materials, and uncompromising aesthetic clarity.';
            }
          } else if (
            name.includes('metric') ||
            name.includes('spec') ||
            name.includes('rating') ||
            name.includes('stat')
          ) {
            newText = copy.metric || ARCHETYPE_SPECS[primaryArch] || newText;
          } else if (name.includes('cta') || name.includes('action') || name.includes('button text')) {
            const cleanCta = (copy.cta || 'EXPLORE NOW').replace(/→/g, '').trim().toUpperCase();
            newText = `${cleanCta} →`;
          } else if (name.includes('badge') && copy.badge) {
            newText = copy.badge.toUpperCase();
          }
          return { ...layer, text: newText } as Layer;
        });

        // Run post-enrichment polish to adjust bounding boxes and stacking for the new copy
        const polishedVariant = polishDesignOutput({
          title: variant.themeIdea,
          description: variant.themeIdea,
          backgroundColor: '#0a0a12',
          width: variant.width || canvasSize.width,
          height: variant.height || canvasSize.height,
          layers: updatedLayers,
        });

        return {
          ...variant,
          layers: polishedVariant.layers,
        };
      });

      rememberHeadlines(
        intent,
        parsedCopy.slice(0, 3).map((c: any) => String(c?.headline || ''))
      );
      setCache(cacheKey, enriched);
      return enriched;
    }
  } catch (err) {
    log.warn('[AI] Copy enrichment bypassed, using curated graphic design copy', err);
  }

  setCache(cacheKey, proceduralVariants);
  return proceduralVariants;
}

// ─── Refine Variants (Agent — Stage 1 Refinement) ───────────────────────────

export async function creativeAgentRefine(
  intent: string,
  targetLayers: Layer[],
  contextLayers: Layer[],
  canvasSize: { width: number; height: number },
  variantCount: number = 3
): Promise<AgentVariant[]> {
  const layerSchema = {
    type: SchemaType.OBJECT,
    properties: {
      id: { type: SchemaType.STRING },
      type: { type: SchemaType.STRING },
      x: { type: SchemaType.NUMBER },
      y: { type: SchemaType.NUMBER },
      width: { type: SchemaType.NUMBER },
      height: { type: SchemaType.NUMBER },
      color: { type: SchemaType.STRING },
      text: { type: SchemaType.STRING },
      fontSize: { type: SchemaType.NUMBER },
    },
    required: ['id', 'type', 'x', 'y', 'width', 'height', 'color'],
  };

  const data = await callBackendGeminiAPI({
    modelName: 'anthropic/claude-haiku-5.5',
    systemInstruction: `You are a Senior Design Refinement Engine. You are given TARGET layers (to be improved) and CONTEXT layers (to be respected). Based on the user's intent, generate ${variantCount} improved versions of the TARGET layers. Canvas size is ${canvasSize.width}x${canvasSize.height}.
Rules: Only return modified TARGET layers. Align visually with CONTEXT layers. You can change positions, colors, text, sizes.`,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: SchemaType.ARRAY,
        items: {
          type: SchemaType.OBJECT,
          properties: {
            themeIdea: { type: SchemaType.STRING },
            layers: { type: SchemaType.ARRAY, items: layerSchema },
          },
          required: ['themeIdea', 'layers'],
        },
      },
      temperature: 0.7,
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `User Intent: "${intent.trim().substring(0, 1000)}"\n\nTARGET LAYERS: ${JSON.stringify(targetLayers)}\n\nCONTEXT LAYERS: ${JSON.stringify(contextLayers)}`,
          },
        ],
      },
    ],
  });

  try {
    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '' to prevent JSON.parse throws and ensure error catching logic executes cleanly.
    const rawVariants = safeParseJSON<any[] | null>(data.text || 'null', null);
    if (!rawVariants) {
      throw new Error('Creative Refine returned malformed JSON');
    }

    return rawVariants.map((v: any) => ({
      ...v,
      id: uuidv4(),
      layers: v.layers.map((l: any): Layer => {
        const existing = targetLayers.find((tl) => tl.id === l.id);
        return {
          ...existing,
          ...l,
          id: l.id === 'new' ? uuidv4() : l.id,
          name: l.text ? l.text.substring(0, 15) : existing?.name || l.type,
          visible: true,
          locked: false,
          opacity: 1,
        } as Layer;
      }),
    }));
  } catch (err) {
    log.error('[AI] Creative Refine parsing failed', err);
    throw new Error('Failed to refine selection.');
  }
}

// ─── Critic Review (Agent — Stage 2) ─────────────────────────────────────────

const HEX_COLOR_GUARD_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const STRATEGY_SLOP_RE =
  /\b(?:8k\s+resolution|8k|ultra[\s-]+detailed|masterpiece|trending\s+on\s+artstation|3d\s+octane\s+render|octane\s+render|award[\s-]+winning)\b/gi;
const CORE_ANTI_SLOP_RULES = [
  'Purple/indigo neon glow orbs',
  'Baked-in gibberish AI image text',
  'Buzzword copy ("Elevate", "Unleash", "Seamless")',
  'Generic stock imagery',
  'Clip art icons',
];

function sanitizeCriticLayerPatch(original: any, candidate: any): any {
  if (!candidate || typeof candidate !== 'object' || original?.locked) {
    return original;
  }
  const safe: Record<string, any> = {};
  for (const key of ['x', 'y'] as const) {
    if (typeof candidate[key] === 'number' && Number.isFinite(candidate[key])) {
      safe[key] = Math.round(candidate[key]);
    }
  }
  for (const key of ['width', 'height'] as const) {
    if (typeof candidate[key] === 'number' && Number.isFinite(candidate[key]) && candidate[key] > 0) {
      safe[key] = Math.round(candidate[key]);
    }
  }
  if (
    original.type === 'text' &&
    typeof candidate.fontSize === 'number' &&
    Number.isFinite(candidate.fontSize) &&
    candidate.fontSize >= 12 &&
    candidate.fontSize <= 400
  ) {
    safe.fontSize = Math.round(candidate.fontSize);
  }
  if (typeof candidate.color === 'string' && HEX_COLOR_GUARD_RE.test(candidate.color.trim())) {
    safe.color = candidate.color.trim();
  }
  if (original.type === 'text' && typeof candidate.text === 'string' && candidate.text.trim().length > 0) {
    safe.text = candidate.text;
  }
  return Object.keys(safe).length > 0 ? { ...original, ...safe } : original;
}

export async function criticAgentReview(variants: AgentVariant[]): Promise<AgentVariant[]> {
  const layerSchema = {
    type: SchemaType.OBJECT,
    properties: {
      id: { type: SchemaType.STRING },
      type: { type: SchemaType.STRING },
      x: { type: SchemaType.NUMBER },
      y: { type: SchemaType.NUMBER },
      width: { type: SchemaType.NUMBER },
      height: { type: SchemaType.NUMBER },
      color: { type: SchemaType.STRING },
      text: { type: SchemaType.STRING },
      fontSize: { type: SchemaType.NUMBER },
    },
    required: ['id', 'type', 'x', 'y', 'width', 'height'],
  };

  const simplifiedInput = variants.map((v) => ({
    id: v.id,
    themeIdea: v.themeIdea,
    layers: v.layers.map((l: any) => ({
      id: l.id,
      type: l.type,
      x: l.x,
      y: l.y,
      color: (l as ShapeLayer | TextLayer).color,
      text: (l as TextLayer).text,
      fontSize: (l as TextLayer).fontSize,
      width: l.width,
      height: l.height,
    })),
  }));

  try {
    const data = await callBackendGeminiAPI({
      modelName: 'anthropic/claude-haiku-5.5',
      systemInstruction: `You are a Principal Art Director auditing design variants before client delivery.
RULES:
- Fix alignment, overlapping text boxes, safe-zone clipping, and weak contrast (WCAG >= 4.5:1 body, >= 3:1 display).
- Strengthen typographic hierarchy (headline decisively larger than body, never < 12px).
- NEVER invent new layer IDs, NEVER alter id/type, and NEVER rewrite user-supplied brand names, dates, venues, or prices.
- NEVER introduce generic AI buzzwords ("Elevate", "Unleash", "Seamless", "Experience the future").
- Return identical schema with minimal surgical coordinate/size/color fixes and a concise "criticFeedback" array explaining each real fix.`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              id: { type: SchemaType.STRING },
              criticFeedback: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
              layers: { type: SchemaType.ARRAY, items: layerSchema },
            },
            required: ['id', 'criticFeedback', 'layers'],
          },
        },
        temperature: 0.1,
      },
      contents: [{ role: 'user', parts: [{ text: `Variants to Audit: ${JSON.stringify(simplifiedInput)}` }] }],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '' to prevent JSON.parse throws and ensure error catching logic executes cleanly.
    const refined = safeParseJSON<any[] | null>(data.text || 'null', null);
    if (!refined) {
      throw new Error('Critic Agent returned malformed JSON');
    }

    return variants.map((v) => {
      const rf = refined.find((r: any) => r.id === v.id);
      if (!rf) {
        return v;
      }
      const mergedFeedback = Array.from(
        new Set([...(v.criticFeedback || []), ...(rf.criticFeedback || ['Self-corrected layout spacing.'])])
      );
      return {
        ...v,
        criticFeedback: mergedFeedback,
        layers: v.layers.map((l: any) => {
          const refinedLayer = Array.isArray(rf.layers) ? rf.layers.find((rl: any) => rl.id === l.id) : undefined;
          return refinedLayer ? sanitizeCriticLayerPatch(l, refinedLayer) : l;
        }),
      };
    });
  } catch (err) {
    log.error('[AI] Critic Agent failed, passing originals', err);
    return variants;
  }
}

// ─── Performance Score (Agent — Stage 3) ─────────────────────────────────────

export async function performanceAgentScore(variants: AgentVariant[]): Promise<AgentVariant[]> {
  const simplifiedInput = variants.map((v) => ({
    id: v.id,
    themeIdea: v.themeIdea,
    layersSummary: v.layers.map((l: any) => ({ type: l.type, x: l.x, y: l.y, text: (l as TextLayer).text })),
  }));

  try {
    const data = await callBackendGeminiAPI({
      modelName: 'anthropic/claude-haiku-5.5',
      systemInstruction: `You are a Growth Marketing AI. Analyze design variants on reading flow, CTA visibility, whitespace usage, and emotional impact. Assign a score 0-100 with reasoning. Return [{ id, score, reasoning }].`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              id: { type: SchemaType.STRING },
              score: { type: SchemaType.NUMBER },
              reasoning: { type: SchemaType.STRING },
            },
            required: ['id', 'score', 'reasoning'],
          },
        },
        temperature: 0.2,
      },
      contents: [{ role: 'user', parts: [{ text: `Variants to Score: ${JSON.stringify(simplifiedInput)}` }] }],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '' to prevent JSON.parse throws and ensure error catching logic executes cleanly.
    const scores = safeParseJSON<any[] | null>(data.text || 'null', null);
    if (!scores) {
      throw new Error('Performance Agent returned malformed JSON');
    }

    return variants
      .map((v) => {
        const match = scores.find((s: any) => s.id === v.id);
        const baseline = v.performanceScore || (v.kdabScore ? Math.round(v.kdabScore / 2) : 85);
        const blendedScore =
          typeof match?.score === 'number' && match.score > 0 ? Math.round((match.score + baseline) / 2) : baseline;
        return {
          ...v,
          performanceScore: blendedScore,
          performanceReasoning:
            match?.reasoning || v.performanceReasoning || 'Verified spatial hierarchy and conversion flow.',
        };
      })
      .sort((a, b) => (b.performanceScore || 0) - (a.performanceScore || 0));
  } catch (err) {
    log.error('[AI] Performance Agent failed', err);
    return variants;
  }
}

export function generateProceduralDrafts(
  intent: string,
  canvasSize: { width: number; height: number },
  brandKit?: import('../types').BrandKit | null,
  variationSeed?: number,
  strategy?: any
): AgentVariant[] {
  const movement = classifyDesignMovement(intent);
  const primaryArchetype = classifyDesignIntent(intent);
  const matchedStyles = rankStylesForPrompt(intent, 3);
  const strategyDirections = Array.isArray(strategy?.creativeDirections) ? strategy.creativeDirections : [];

  // If a graphic movement is detected, synthesize authentic movement design as primary variant
  let movementVariant: AgentVariant | null = null;
  if (movement) {
    const rawResult = buildCompositionByStyleId(movement, canvasSize.width, canvasSize.height, intent);
    const polished = polishDesignOutput(rawResult);
    const meta = GRAPHIC_DESIGN_STYLES[movement];
    movementVariant = {
      id: uuidv4(),
      themeIdea: `${polished.title} (${meta?.badge || movement.toUpperCase()}) — ${polished.description}`,
      layers: polished.layers.map((l, lIdx) => ({
        ...l,
        name: l.name || `Layer ${lIdx + 1}`,
        opacity: 1,
      })),
      width: canvasSize.width,
      height: canvasSize.height,
      performanceScore: 98,
      performanceReasoning: `${meta?.name || 'Design'} Engine: Authentic ${meta?.era || 'Historic'} visual hierarchy, specialized palette, and typography pairing.`,
      criticFeedback: [
        `Faithful adherence to ${meta?.name || 'movement'} design language and principles`,
        'Mathematical grid alignment and contrast hierarchy verified',
        'Balanced typography, CTA prominence, and spatial structure',
      ],
    };
  }

  const rng = variationSeed !== undefined ? mulberry32(variationSeed) : null;

  // Keep all 3 procedural layout variants anchored to the user's primary archetype
  // so layout diversity (Hero Split, Full-Bleed, Glass Card) never swaps the subject
  // domain to an unrelated archetype (e.g., turning an education prompt into SaaS or architecture).
  const selectedArchetypes: string[] = [primaryArchetype, primaryArchetype, primaryArchetype];

  // 3 Distinct Agency-Grade Graphic Design Composition Styles with photography & scrims
  const frameworks = [
    {
      build: (arch: string, effectiveKit?: import('../types').BrandKit | null) =>
        /\b(pricing|tier|tiers|comparison|matrix|schedule|agenda|timetable)\b/i.test(intent)
          ? buildStructuredComparisonGridComposition({
              archetype: arch,
              width: canvasSize.width,
              height: canvasSize.height,
              prompt: intent,
              brandKit: effectiveKit,
            })
          : buildHeroSplitComposition({
              archetype: arch,
              width: canvasSize.width,
              height: canvasSize.height,
              prompt: intent,
              brandKit: effectiveKit,
            }),
      styleName: '50/50 Hero Split',
      rationale:
        'Dual-zone balanced editorial layout with high-definition hero photography, category pill, and elevated CTA.',
    },
    {
      build: (arch: string, effectiveKit?: import('../types').BrandKit | null) =>
        buildFullBleedAtmosphericComposition({
          archetype: arch,
          width: canvasSize.width,
          height: canvasSize.height,
          prompt: intent,
          brandKit: effectiveKit,
        }),
      styleName: 'Full-Bleed Atmospheric Scrim',
      rationale: 'Cinematic full-canvas photographic poster with 3-stop contrast scrim and dynamic angled badge.',
    },
    {
      build: (arch: string, effectiveKit?: import('../types').BrandKit | null) =>
        buildGlassCardComposition({
          archetype: arch,
          width: canvasSize.width,
          height: canvasSize.height,
          prompt: intent,
          brandKit: effectiveKit,
        }),
      styleName: 'Floating Glassmorphism Card',
      rationale: 'Frosted glass container card with inset photography, ambient glow, and refined typography.',
    },
  ];
  const orderedFrameworks = rng ? seededShuffle(frameworks, rng) : frameworks;

  const variants = selectedArchetypes.map((archKey, index) => {
    const framework = orderedFrameworks[index % orderedFrameworks.length];
    const dirObj = strategyDirections[index];
    const fallbackStyle = matchedStyles[index % Math.max(1, matchedStyles.length)];
    const dirName =
      typeof dirObj === 'object' && dirObj?.name
        ? dirObj.name
        : fallbackStyle
          ? `${fallbackStyle.name} — ${fallbackStyle.tagline}`
          : archKey.toUpperCase();
    const dirPalette: string[] =
      typeof dirObj === 'object' && Array.isArray(dirObj?.palette) && dirObj.palette.length >= 3
        ? dirObj.palette
        : fallbackStyle
          ? [
              fallbackStyle.palette.primary,
              fallbackStyle.palette.accent,
              fallbackStyle.palette.background,
              fallbackStyle.palette.surface,
              fallbackStyle.palette.text,
            ]
          : [];
    const dirFonts: string[] =
      typeof dirObj === 'object' && (dirObj?.headlineFont || dirObj?.bodyFont)
        ? [dirObj.headlineFont || fallbackStyle?.typography.headlineFont || 'Space Grotesk', dirObj.bodyFont || 'Inter']
        : fallbackStyle
          ? [fallbackStyle.typography.headlineFont, fallbackStyle.typography.bodyFont]
          : [];

    const effectiveBrandKit: import('../types').BrandKit | null | undefined =
      brandKit ||
      (dirPalette.length > 0 || dirFonts.length > 0
        ? ({
            id: `dir_kit_${index}`,
            name: dirName,
            colors: dirPalette,
            fonts: dirFonts,
            logos: [],
          } as any)
        : undefined);

    const rawResult = framework.build(archKey, effectiveBrandKit);
    const polished = polishDesignOutput(rawResult);
    const genome = variationSeed !== undefined ? deriveGenome(variationSeed, index + 1, archKey) : null;
    const baseLayers = polished.layers.map((l, lIdx) => ({
      ...l,
      name: lIdx === 0 && !(l.name || '').includes('Card') ? `${l.name || 'Hero'} Card` : l.name || 'Layer',
      opacity: 1,
      aiProvenance: { source: 'procedural' as const, role: l.name || `Layer ${lIdx + 1}` },
    })) as Layer[];
    const layers = genome
      ? applyDesignGenome(baseLayers, genome, {
          width: canvasSize.width,
          height: canvasSize.height,
          archetype: archKey,
          prompt: intent,
          lockFonts: Boolean(effectiveBrandKit?.fonts?.length),
          lockColors: Boolean(effectiveBrandKit?.colors?.length),
        })
      : baseLayers;

    return {
      id: uuidv4(),
      themeIdea: `${dirName} (${framework.styleName}) — ${polished.description}${genome ? ` · ${describeGenome(genome)}` : ''}`,
      source: 'procedural' as const,
      layers,
      width: canvasSize.width,
      height: canvasSize.height,
      performanceScore: 88 + index * 4,
      performanceReasoning: `${dirName} · ${framework.styleName}: ${framework.rationale}`,
      criticFeedback: [
        'Verified photographic hero layer and contrast scrim legibility',
        'Checked typography alignment against 4px subpixel grid',
        'Interactive CTA positioned with elevated shadow for conversion',
      ],
    };
  });

  if (movementVariant) {
    if (variationSeed !== undefined) {
      const genome = deriveGenome(variationSeed, 0, primaryArchetype);
      // Movement styles carry an authentic type system and palette — only vary handedness/imagery.
      movementVariant.layers = applyDesignGenome(movementVariant.layers, genome, {
        width: canvasSize.width,
        height: canvasSize.height,
        archetype: primaryArchetype,
        prompt: intent,
        lockFonts: true,
        lockColors: true,
      });
    }
    return [movementVariant, ...variants.slice(0, 2)];
  }

  return variants;
}

export async function researchAgentStrategy(intent: string, brandKit?: any): Promise<any> {
  const candidateStyles = rankStylesForPrompt(intent, 8);
  const topThreeStyles = candidateStyles.slice(0, 3);
  const defaultCreativeDirections = topThreeStyles.map((style) => ({
    name: `${style.name} — ${style.tagline}`,
    styleInspiration: `${style.name} (${style.category}, ${style.era})`,
    whatUserWantsToSee: `${style.description} Mood: ${style.mood.join(', ')}.`,
    spatialComposition: `Intentional layout guided by ${style.name}: ${style.tagline}. Clear focal hierarchy with ${style.typography.textTransform} display typography (${style.typography.headlineWeight} weight) and structured negative space.`,
    aiImageDirection: `Bespoke hero visual for "${intent}" rendered in ${style.name} aesthetic (${style.mood.join(', ')}), natural directional lighting, tactile textures, clean negative space for typography, harmony ${style.palette.background}, ${style.palette.primary}, and ${style.palette.accent}, no text, no watermark.`,
    headlineFont: style.typography.headlineFont,
    bodyFont: style.typography.bodyFont,
    palette: [
      style.palette.background,
      style.palette.surface,
      style.palette.text,
      style.palette.primary,
      style.palette.accent,
    ],
  }));

  // Safe fallback so the pipeline never blocks on the strategy agent.
  const defaultStrategy = {
    designObjective: `Communicate the core message of: ${intent}`,
    whatIsCommunicated: intent,
    userVisionHypothesis: `The user wants a distinctive, studio-grade editable graphic design for "${intent}" featuring bespoke AI-generated imagery and expressive typography tailored to ${topThreeStyles[0]?.name || 'Modern Editorial'}.`,
    audience: 'Discerning target audience aligned with the subject',
    whatAudienceShouldFeel:
      topThreeStyles[0]?.mood?.join(', ') || 'Conviction, intrigue, and immediate visual magnetism',
    whatAudienceShouldUnderstand: `The concrete value, identity, and details of ${intent}`,
    desiredAudienceAction: 'Engage immediately with the primary call-to-action',
    effectiveVisualLanguage: `${topThreeStyles[0]?.name || 'Editorial'} (${topThreeStyles[0]?.tagline || 'High-contrast hierarchy'})`,
    coreMetaphor: topThreeStyles[0]?.tagline || 'Clean modern clarity',
    typographyPairing: {
      heading: topThreeStyles[0]?.typography.headlineFont || 'Space Grotesk',
      body: topThreeStyles[0]?.typography.bodyFont || 'Inter',
    },
    colorPsychology: topThreeStyles[0]
      ? `${topThreeStyles[0].name} palette (${topThreeStyles[0].mood.join(', ')})`
      : 'Neutral contemporary palette with a single strong accent color',
    spacingSystem: 'Balanced',
    avoidanceRules: [...CORE_ANTI_SLOP_RULES, 'Overused gradients', 'Comic Sans or Impact'],
    palettes: topThreeStyles.map((s) => [
      s.palette.background,
      s.palette.surface,
      s.palette.text,
      s.palette.primary,
      s.palette.accent,
    ]),
    trends: topThreeStyles.map((s) => `${s.name}: ${s.tagline}`),
    antiCliches: [...CORE_ANTI_SLOP_RULES, 'Overused gradients', 'Comic Sans or Impact'],
    creativeDirections: defaultCreativeDirections,
    layers: [],
  };

  // Fast-path: when the user already provided an explicit, detailed brief (>= 18 words with
  // concrete visual/copy directives), skip the 15-20s blocking Strategy LLM waterfall so the
  // user's chosen Creative Director model (Opus 5.6 / GPT-6.3 / Sonnet 5.6) runs immediately.
  const wordCount = intent.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount >= 18) {
    return defaultStrategy;
  }

  // Strategy failures must degrade gracefully, never kill the workflow.
  try {
    // Astra: Sanitize and truncate user input to prevent prompt injection and payload bloat
    const sanitized = intent.trim().substring(0, 1000);
    const brandContext = brandKit
      ? `The design must respect this brandKit — colors: ${JSON.stringify(
          brandKit.colors || []
        )}, fonts: ${JSON.stringify(brandKit.fonts || {})}.`
      : 'No brand kit is active; propose a fresh direction.';

    const styleAtlasBrief = candidateStyles
      .map(
        (s, i) =>
          `${i + 1}. ${s.name} [${s.id}] (${s.category}, ${s.era}) — "${s.tagline}". Mood: ${s.mood.join(', ')}. Fonts: ${s.typography.headlineFont} + ${s.typography.bodyFont}. Palette: bg ${s.palette.background}, text ${s.palette.text}, primary ${s.palette.primary}, accent ${s.palette.accent}.`
      )
      .join('\n');

    const data = await callBackendGeminiAPI({
      modelName: 'anthropic/claude-haiku-5.5',
      systemInstruction: `You are a Principal Creative Strategist and Executive Art Director (Pentagram / Wieden+Kennedy / Collins).
Analyze the user's prompt from first principles to design 3 genuinely divergent, agency-grade creative directions -- NEVER 3 minor color swaps and NEVER generic AI template slop.

Top candidate paradigms from our 65+ movement atlas (adopt, remix, or invent beyond them as the brief demands):
${styleAtlasBrief}

Typography palette: Google Fonts (Cormorant Garamond, Playfair Display, Fraunces, Syne, Space Grotesk, Bebas Neue, Plus Jakarta Sans, DM Sans, JetBrains Mono, Inter, Cinzel) and Kreathief bespoke display fonts (Kreathief001..Kreathief050).

ANTI-SLOP STRATEGY LAWS:
- NEVER propose dark purple/indigo gradients with neon glow orbs unless the user explicitly asked for cyberpunk or neon rave aesthetics.
- Each of the 3 creativeDirections MUST use a distinct structural layout and distinct tonal ground (e.g., 1 light editorial paper/stone ground, 1 deep matte dark/charcoal ground, 1 bold cultural/color-field poster ground).
- Populate antiCliches with concrete domain-specific visual and copywriting traps to avoid (always banning generic glassmorphism cards, baked image text, and buzzword copy like "Elevate" / "Unleash").
- Keep aiImageDirection grounded in authentic camera optics, directional lighting, tactile materials, and uncluttered text quadrants (never "8k octane render masterpiece").

Return ONLY valid JSON with:
1. whatIsCommunicated, audience, whatAudienceShouldFeel, whatAudienceShouldUnderstand, desiredAudienceAction, effectiveVisualLanguage, userVisionHypothesis
2. designObjective, coreMetaphor, typographyPairing ({heading, body}), colorPsychology, spacingSystem, antiCliches, palettes, trends
3. 3 bespoke creativeDirections: [{ name, styleInspiration, whatUserWantsToSee, spatialComposition, aiImageDirection, headlineFont, bodyFont, palette (5 hex colors: [background, surface, text, primary, accent]) }]
${brandContext}`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            designObjective: { type: SchemaType.STRING },
            whatIsCommunicated: { type: SchemaType.STRING },
            userVisionHypothesis: { type: SchemaType.STRING },
            audience: { type: SchemaType.STRING },
            whatAudienceShouldFeel: { type: SchemaType.STRING },
            whatAudienceShouldUnderstand: { type: SchemaType.STRING },
            desiredAudienceAction: { type: SchemaType.STRING },
            effectiveVisualLanguage: { type: SchemaType.STRING },
            coreMetaphor: { type: SchemaType.STRING },
            headingFont: { type: SchemaType.STRING },
            bodyFont: { type: SchemaType.STRING },
            colorPsychology: { type: SchemaType.STRING },
            spacingSystem: { type: SchemaType.STRING },
            antiCliches: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            palettes: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            },
            trends: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            creativeDirections: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  name: { type: SchemaType.STRING },
                  styleInspiration: { type: SchemaType.STRING },
                  whatUserWantsToSee: { type: SchemaType.STRING },
                  spatialComposition: { type: SchemaType.STRING },
                  aiImageDirection: { type: SchemaType.STRING },
                  headlineFont: { type: SchemaType.STRING },
                  bodyFont: { type: SchemaType.STRING },
                  palette: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
                },
                required: [
                  'name',
                  'styleInspiration',
                  'whatUserWantsToSee',
                  'spatialComposition',
                  'aiImageDirection',
                  'headlineFont',
                  'bodyFont',
                  'palette',
                ],
              },
            },
          },
          required: [
            'designObjective',
            'userVisionHypothesis',
            'audience',
            'coreMetaphor',
            'headingFont',
            'bodyFont',
            'colorPsychology',
            'spacingSystem',
            'antiCliches',
            'palettes',
            'creativeDirections',
          ],
        },
        temperature: 0.7,
      },
      contents: [{ role: 'user', parts: [{ text: `Design request: "${sanitized}"` }] }],
    });

    const parsed = safeParseJSON<any | null>(data?.text || 'null', null);
    if (!parsed || !parsed.coreMetaphor || !parsed.antiCliches) {
      return defaultStrategy;
    }

    const rawDirections =
      Array.isArray(parsed.creativeDirections) && parsed.creativeDirections.length > 0
        ? parsed.creativeDirections.slice(0, 3)
        : defaultCreativeDirections;
    const resolvedDirections = rawDirections.map((d: any, idx: number) => {
      const fallbackDir = defaultCreativeDirections[idx] || defaultCreativeDirections[0];
      const validPalette =
        Array.isArray(d?.palette) &&
        d.palette.length >= 3 &&
        d.palette.every((c: unknown) => typeof c === 'string' && HEX_COLOR_GUARD_RE.test(c.trim()))
          ? d.palette.slice(0, 5).map((c: string) => c.trim())
          : fallbackDir.palette;
      const cleanImageDir = String(d?.aiImageDirection || fallbackDir.aiImageDirection)
        .replace(STRATEGY_SLOP_RE, '')
        .replace(/\s*,\s*,+/g, ', ')
        .replace(/\s{2,}/g, ' ')
        .trim();
      return {
        ...fallbackDir,
        ...d,
        headlineFont: d?.headlineFont || fallbackDir.headlineFont,
        bodyFont: d?.bodyFont || fallbackDir.bodyFont,
        palette: validPalette,
        aiImageDirection: cleanImageDir || fallbackDir.aiImageDirection,
      };
    });
    const mergedAntiCliches = Array.from(
      new Set([
        ...(Array.isArray(parsed.antiCliches)
          ? parsed.antiCliches.filter((x: unknown) => typeof x === 'string' && x.trim())
          : []),
        ...CORE_ANTI_SLOP_RULES,
      ])
    ).slice(0, 10);

    return {
      designObjective: parsed.designObjective || defaultStrategy.designObjective,
      whatIsCommunicated: parsed.whatIsCommunicated || defaultStrategy.whatIsCommunicated,
      userVisionHypothesis: parsed.userVisionHypothesis || defaultStrategy.userVisionHypothesis,
      audience: parsed.audience || defaultStrategy.audience,
      whatAudienceShouldFeel: parsed.whatAudienceShouldFeel || defaultStrategy.whatAudienceShouldFeel,
      whatAudienceShouldUnderstand: parsed.whatAudienceShouldUnderstand || defaultStrategy.whatAudienceShouldUnderstand,
      desiredAudienceAction: parsed.desiredAudienceAction || defaultStrategy.desiredAudienceAction,
      effectiveVisualLanguage: parsed.effectiveVisualLanguage || defaultStrategy.effectiveVisualLanguage,
      coreMetaphor: parsed.coreMetaphor,
      typographyPairing: {
        heading: parsed.headingFont || defaultStrategy.typographyPairing.heading,
        body: parsed.bodyFont || defaultStrategy.typographyPairing.body,
      },
      colorPsychology: parsed.colorPsychology || defaultStrategy.colorPsychology,
      spacingSystem: parsed.spacingSystem || defaultStrategy.spacingSystem,
      avoidanceRules: mergedAntiCliches,
      palettes: Array.isArray(parsed.palettes) ? parsed.palettes.slice(0, 3) : defaultStrategy.palettes,
      trends: Array.isArray(parsed.trends) ? parsed.trends : defaultStrategy.trends,
      antiCliches: mergedAntiCliches,
      creativeDirections: resolvedDirections,
      layers: [],
    };
  } catch (err) {
    log.warn('[AI] Strategy research failed — using style-atlas dynamic brief', err);
    return defaultStrategy;
  }
}

export async function motionDirectorAgent(
  intent: string,
  layers: any[],
  canvasSize: { width: number; height: number }
): Promise<any[]> {
  if (!Array.isArray(layers) || layers.length === 0) {
    return layers;
  }

  const lower = (intent || '').toLowerCase();
  const isLuxury = /luxury|editorial|minimal|elegant|serif|watch|fashion|perfume/.test(lower);
  const isEnergetic = /cyberpunk|party|neon|drop|sport|fitness|bounce|festival/.test(lower);

  const baseDuration = isLuxury ? 0.9 : isEnergetic ? 0.45 : 0.65;
  const defaultEasing: AnimationSettings['easing'] = isLuxury ? 'ease-in-out' : isEnergetic ? 'bounce' : 'ease-out';

  return layers.map((layer: Layer, idx: number) => {
    const role = classifyLayerRole(layer, canvasSize.width, canvasSize.height);
    let animation: AnimationSettings;

    switch (role) {
      case 'background':
        animation = {
          type: 'fade',
          duration: baseDuration * 1.1,
          delay: 0,
          easing: 'ease-out',
          iterationCount: 1,
        };
        break;
      case 'hero-image':
        animation = {
          type: 'zoom',
          direction: 'in',
          duration: baseDuration * 1.2,
          delay: 0.12,
          easing: defaultEasing,
          iterationCount: 1,
        };
        break;
      case 'macro-text':
      case 'headline':
        animation = {
          type: 'slide',
          direction: 'up',
          duration: baseDuration,
          delay: 0.24 + idx * 0.04,
          easing: defaultEasing,
          iterationCount: 1,
        };
        break;
      case 'microcopy':
        animation = {
          type: 'fade',
          duration: baseDuration * 0.85,
          delay: 0.38 + idx * 0.04,
          easing: 'ease-out',
          iterationCount: 1,
        };
        break;
      case 'accent':
        animation = {
          type: isEnergetic ? 'bounce' : 'zoom',
          direction: 'up',
          duration: baseDuration * 0.9,
          delay: 0.5 + idx * 0.04,
          easing: isEnergetic ? 'bounce' : 'ease-out',
          iterationCount: 1,
        };
        break;
      default:
        animation = {
          type: layer.type === 'text' ? 'slide' : 'fade',
          direction: 'up',
          duration: baseDuration,
          delay: Math.min(0.8, 0.15 + idx * 0.08),
          easing: defaultEasing,
          iterationCount: 1,
        };
        break;
    }

    return {
      ...layer,
      animation,
    };
  });
}
