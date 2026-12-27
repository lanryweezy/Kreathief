/**
 * Tiered OpenRouter Cost Router (Pillar 4, Item 25)
 *
 * Cuts blended AI API costs by ~70%+ by routing lightweight copy/rewrite/polish tasks
 * and free-tier requests through ultra-low-cost/free NVIDIA Nemotron & Mistral 5 Flash models,
 * reserving frontier Claude Sonnet 5.6 / Opus 5.6 / GPT-6.3 Astra strictly for Pro full-canvas
 * layout architecture and complex spatial reasoning.
 */

export type AiDesignTaskKind =
  | 'rewrite'
  | 'quick_copy'
  | 'prompt_polish'
  | 'alt_text'
  | 'color_naming'
  | 'creative_directions'
  | 'carousel_storyboard'
  | 'spatial_edit'
  | 'full_canvas_layout';

export type UserPlanTier = 'free' | 'starter' | 'pro' | 'agency' | 'enterprise';

export interface RoutedModelDecision {
  model: string;
  fallbackModel: string;
  tier: 'economy-free' | 'fast-value' | 'frontier-pro';
  estimatedInputPer1MUsd: number;
  estimatedOutputPer1MUsd: number;
  reason: string;
}

export const TIERED_OPENROUTER_MODELS = {
  NEMOTRON_FREE: 'nvidia/llama-3.3-nemotron-super-49b-v1.5',
  MISTRAL_5_FLASH: 'mistralai/mistral-5-flash',
  GEMINI_FLASH_LITE: 'google/gemini-2.5-flash-lite',
  CLAUDE_SONNET_56: 'anthropic/claude-sonnet-5.6',
  CLAUDE_OPUS_56: 'anthropic/claude-opus-5.6',
  GPT_63_ASTRA: 'openai/gpt-6.3-astra',
} as const;

const LIGHTWEIGHT_TASKS = new Set<AiDesignTaskKind>([
  'rewrite',
  'quick_copy',
  'prompt_polish',
  'alt_text',
  'color_naming',
]);

const PRO_TIERS = new Set<UserPlanTier>(['pro', 'agency', 'enterprise']);

/**
 * Selects the optimal OpenRouter model given task complexity, plan tier, and optional user preference.
 */
export function selectTieredOpenRouterModel(options: {
  task: AiDesignTaskKind;
  plan?: UserPlanTier | string;
  preferredProModel?: string;
}): RoutedModelDecision {
  const normalizedPlan = String(options.plan || 'free').toLowerCase() as UserPlanTier;
  const isPro = PRO_TIERS.has(normalizedPlan);

  // 1. All lightweight tasks (rewrite, quick copy, prompt polish) ALWAYS route to Nemotron / Mistral 5 Flash
  if (LIGHTWEIGHT_TASKS.has(options.task)) {
    const useMistral = options.task === 'rewrite' || options.task === 'quick_copy';
    return {
      model: useMistral ? TIERED_OPENROUTER_MODELS.MISTRAL_5_FLASH : TIERED_OPENROUTER_MODELS.NEMOTRON_FREE,
      fallbackModel: TIERED_OPENROUTER_MODELS.GEMINI_FLASH_LITE,
      tier: 'economy-free',
      estimatedInputPer1MUsd: useMistral ? 0.12 : 0.08,
      estimatedOutputPer1MUsd: useMistral ? 0.35 : 0.25,
      reason: `Lightweight ${options.task} routed to low-cost fast model to protect API margins.`,
    };
  }

  // 2. Free / Starter users always route through NVIDIA Nemotron / Mistral 5 Flash
  if (!isPro) {
    return {
      model: TIERED_OPENROUTER_MODELS.NEMOTRON_FREE,
      fallbackModel: TIERED_OPENROUTER_MODELS.MISTRAL_5_FLASH,
      tier: 'economy-free',
      estimatedInputPer1MUsd: 0.08,
      estimatedOutputPer1MUsd: 0.25,
      reason: `Free-tier ${options.task} routed to NVIDIA Nemotron / Mistral 5 Flash.`,
    };
  }

  // 3. Pro / Agency users on full-canvas layouts, spatial edits, or carousels get Frontier Pro models
  const allowedFrontier = new Set<string>([
    TIERED_OPENROUTER_MODELS.CLAUDE_SONNET_56,
    TIERED_OPENROUTER_MODELS.CLAUDE_OPUS_56,
    TIERED_OPENROUTER_MODELS.GPT_63_ASTRA,
  ]);
  const chosenFrontier =
    options.preferredProModel && allowedFrontier.has(options.preferredProModel)
      ? options.preferredProModel
      : options.task === 'full_canvas_layout'
        ? TIERED_OPENROUTER_MODELS.CLAUDE_SONNET_56
        : TIERED_OPENROUTER_MODELS.CLAUDE_SONNET_56;

  const isOpus = chosenFrontier === TIERED_OPENROUTER_MODELS.CLAUDE_OPUS_56;
  const isGpt63 = chosenFrontier === TIERED_OPENROUTER_MODELS.GPT_63_ASTRA;

  return {
    model: chosenFrontier,
    fallbackModel: TIERED_OPENROUTER_MODELS.CLAUDE_SONNET_56,
    tier: 'frontier-pro',
    estimatedInputPer1MUsd: isGpt63 ? 8.0 : isOpus ? 4.0 : 2.0,
    estimatedOutputPer1MUsd: isGpt63 ? 40.0 : isOpus ? 20.0 : 10.0,
    reason: `Pro-tier ${options.task} routed to frontier layout model (${chosenFrontier}).`,
  };
}

/**
 * Computes blended monthly API cost reduction vs routing 100% of studio traffic to Opus 5.6.
 */
export function estimateTieredRoutingSavingsPct(workload: {
  rewriteCalls: number;
  freeLayoutCalls: number;
  proLayoutCalls: number;
  avgInputTokens?: number;
  avgOutputTokens?: number;
}): { baselineUsd: number; tieredUsd: number; savingsPct: number } {
  const inTok = workload.avgInputTokens ?? 2800;
  const outTok = workload.avgOutputTokens ?? 1800;
  const totalCalls = Math.max(1, workload.rewriteCalls + workload.freeLayoutCalls + workload.proLayoutCalls);

  const costFor = (inRate: number, outRate: number) => (inTok * inRate + outTok * outRate) / 1_000_000;
  const opusPerCall = costFor(4.0, 20.0);
  const sonnetPerCall = costFor(2.0, 10.0);
  const economyPerCall = costFor(0.1, 0.3);

  const baselineUsd = totalCalls * opusPerCall;
  const tieredUsd =
    (workload.rewriteCalls + workload.freeLayoutCalls) * economyPerCall + workload.proLayoutCalls * sonnetPerCall;
  const savingsPct = Number(Math.max(0, ((baselineUsd - tieredUsd) / Math.max(1e-9, baselineUsd)) * 100).toFixed(1));

  return {
    baselineUsd: Number(baselineUsd.toFixed(4)),
    tieredUsd: Number(tieredUsd.toFixed(4)),
    savingsPct,
  };
}
