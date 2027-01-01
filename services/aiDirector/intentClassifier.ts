/**
 * Schema-Validated Small-Model Intent Classifier (#16).
 *
 * Replaces fragile keyword-only routing with a fast, low-cost model call using
 * strict JSON Schema structured outputs (`task: 'intent_router'`). Falls back to
 * deterministic classification ONLY when offline/unreachable or in unit tests,
 * and explicitly reports `classifierSource: 'llm' | 'fallback'` so telemetry stays honest.
 */

import { SchemaType } from '@google/generative-ai';
import { AI_MODEL_ROLES } from '../../config/aiModelRegistry';
import { getPromptVersion } from '../../config/promptVersions';
import { callBackendGeminiAPI } from '../geminiService';
import { classifyUserIntentFast, type UserIntentCategory } from '../systemOneDecisionEngine';
import { safeParseJSON } from '../../utils/errorHandling';
import { log } from '../../utils/log';
import type { CanvasSize } from '../../types';

export type ClassifiedIntent =
  | 'generate_layout'
  | 'edit_selected_layer'
  | 'batch_ads'
  | 'mockup'
  | 'motion_video'
  | 'critique'
  | 'chat_question'
  | 'undo_or_revert';

export interface StructuredIntentClassification {
  intent: ClassifiedIntent;
  mappedLegacyCategory: UserIntentCategory;
  confidence: number;
  requiresCanvasMutation: boolean;
  targetScope: 'selection' | 'artboard' | 'multi_format' | 'none';
  reason: string;
  classifierSource: 'llm' | 'fallback';
  modelUsed: string;
  promptVersion: string;
}

const VALID_INTENTS = new Set<ClassifiedIntent>([
  'generate_layout',
  'edit_selected_layer',
  'batch_ads',
  'mockup',
  'motion_video',
  'critique',
  'chat_question',
  'undo_or_revert',
]);

const INTENT_TO_LEGACY_CATEGORY: Record<ClassifiedIntent, UserIntentCategory> = {
  generate_layout: 'fresh_composition',
  edit_selected_layer: 'in_place_transform',
  batch_ads: 'omnichannel_campaign',
  mockup: 'product_mockup',
  motion_video: 'video_generation',
  critique: 'accessibility_audit',
  chat_question: 'copy_refinement',
  undo_or_revert: 'in_place_transform',
};

const LEGACY_TO_STRUCTURED_INTENT: Record<UserIntentCategory, ClassifiedIntent> = {
  fresh_composition: 'generate_layout',
  steal_and_remix: 'generate_layout',
  in_place_transform: 'edit_selected_layer',
  color_retheme: 'edit_selected_layer',
  copy_refinement: 'edit_selected_layer',
  raster_background: 'generate_layout',
  vector_icon_search: 'generate_layout',
  accessibility_audit: 'critique',
  video_generation: 'motion_video',
  omnichannel_campaign: 'batch_ads',
  text_effects_agent: 'edit_selected_layer',
  product_mockup: 'mockup',
};

const INTENT_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    intent: { type: SchemaType.STRING },
    confidence: { type: SchemaType.NUMBER },
    requiresCanvasMutation: { type: SchemaType.BOOLEAN },
    targetScope: { type: SchemaType.STRING },
    reason: { type: SchemaType.STRING },
  },
  required: ['intent', 'confidence', 'requiresCanvasMutation', 'targetScope', 'reason'],
};

const DEFAULT_CANVAS_SIZE: CanvasSize = { width: 1080, height: 1080, name: 'Square' };

export async function classifyDesignIntentWithModel(
  prompt: string,
  context: {
    hasCanvasLayers: boolean;
    hasSelectedLayer: boolean;
    hasStyleReference?: boolean;
    activeLayerCount?: number;
    canvasSize?: CanvasSize;
    activeTab?: string;
    signal?: AbortSignal;
    useDeterministicFallbackOnly?: boolean;
  }
): Promise<StructuredIntentClassification> {
  const promptVersion = getPromptVersion('intent_router');
  const tinyModel = AI_MODEL_ROLES.tiny;

  const buildFallback = (reasonPrefix: string): StructuredIntentClassification => {
    const fast = classifyUserIntentFast({
      prompt,
      hasStyleReference: Boolean(context.hasStyleReference),
      activeLayerCount: context.activeLayerCount ?? (context.hasCanvasLayers ? 1 : 0),
      canvasSize: context.canvasSize ?? DEFAULT_CANVAS_SIZE,
    });
    const intent = LEGACY_TO_STRUCTURED_INTENT[fast.decision] || 'generate_layout';
    return {
      intent,
      mappedLegacyCategory: fast.decision,
      confidence: fast.confidence,
      requiresCanvasMutation: intent !== 'chat_question' && intent !== 'critique',
      targetScope: context.hasSelectedLayer ? 'selection' : context.hasCanvasLayers ? 'artboard' : 'none',
      reason: `${reasonPrefix}: ${fast.reasoningBrief}`,
      classifierSource: 'fallback',
      modelUsed: 'deterministic-rules',
      promptVersion,
    };
  };

  if (context.useDeterministicFallbackOnly || !prompt.trim()) {
    return buildFallback('Deterministic fallback requested');
  }

  try {
    const response = await callBackendGeminiAPI({
      modelName: tinyModel,
      task: 'intent_router',
      signal: context.signal,
      systemInstruction: `Classify a graphic design studio user request into exactly one intent:
- generate_layout: create a new poster, flyer, banner, carousel, or full artboard design
- edit_selected_layer: modify text, color, alignment, size, shadow, or style of existing layer(s)
- batch_ads: generate multiple static ad variations or campaign packs
- mockup: place artwork onto a 3D garment, hoodie, tee, packaging, or device mockup
- motion_video: create or animate a launch video, reel, or motion timeline
- critique: audit contrast, overlaps, typography, or layout quality without overwriting unless asked
- chat_question: general question, brainstorming, or clarification needing no canvas change
- undo_or_revert: undo, revert, or restore a prior state

Return ONLY valid JSON matching the schema.`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: INTENT_SCHEMA,
        temperature: 0,
        maxOutputTokens: 256,
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                prompt: prompt.slice(0, 600),
                hasCanvasLayers: context.hasCanvasLayers,
                hasSelectedLayer: context.hasSelectedLayer,
                activeTab: context.activeTab || 'canvas',
              }),
            },
          ],
        },
      ],
    });

    const parsed = safeParseJSON<Record<string, unknown> | null>(response?.text || 'null', null);
    const rawIntent = String(parsed?.intent || '') as ClassifiedIntent;
    if (!parsed || !VALID_INTENTS.has(rawIntent)) {
      throw new Error(`Invalid intent returned by classifier: ${String(parsed?.intent)}`);
    }

    const rawScope = String(parsed.targetScope || 'artboard');
    const targetScope: StructuredIntentClassification['targetScope'] =
      rawScope === 'selection' || rawScope === 'artboard' || rawScope === 'multi_format' || rawScope === 'none'
        ? rawScope
        : 'artboard';

    return {
      intent: rawIntent,
      mappedLegacyCategory: INTENT_TO_LEGACY_CATEGORY[rawIntent],
      confidence: Math.max(0, Math.min(1, Number(parsed.confidence ?? 0.85))),
      requiresCanvasMutation: Boolean(parsed.requiresCanvasMutation),
      targetScope,
      reason: String(parsed.reason || 'Classified by small schema-enforced model.').slice(0, 200),
      classifierSource: 'llm',
      modelUsed: (response as any)?.executedModel || tinyModel,
      promptVersion,
    };
  } catch (err) {
    log.warn('[IntentClassifier] Tiny-model classification failed; using deterministic fallback', String(err));
    return buildFallback('LLM classifier unavailable');
  }
}
