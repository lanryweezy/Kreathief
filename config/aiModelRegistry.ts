/**
 * Shared AI Model Registry — Single Source of Truth for Client and Server.
 *
 * Centralizes role-based model routing, allowlisted OpenRouter model slugs,
 * verified 1-hop fallbacks, and per-1M-token USD pricing so client and server
 * never drift or misprice frontier models.
 */

export type AiModelRole = 'tiny' | 'fast' | 'economy' | 'vision' | 'planning' | 'reasoning' | 'frontier';

export interface ModelPricing {
  inputPer1MUsd: number;
  outputPer1MUsd: number;
  creditCost: number;
}

export const AI_MODEL_ROLES: Record<AiModelRole, string> = {
  tiny: 'google/gemini-3.5-flash-lite',
  fast: 'google/gemini-3.8-flash',
  economy: 'mistralai/mistral-5-flash',
  vision: 'google/gemini-3.8-flash',
  planning: 'anthropic/claude-sonnet-5.6',
  reasoning: 'anthropic/claude-sonnet-5.6',
  frontier: 'anthropic/claude-opus-5.6',
};

export const ALLOWED_OPENROUTER_MODELS: readonly string[] = [
  'google/gemini-4-neon',
  'google/gemini-4-hydrogen',
  'google/gemini-4-carbon',
  'google/gemini-4-argon',
  'google/gemini-3.8-flash',
  'google/gemini-3.7-flash',
  'google/gemini-3.6-flash',
  'google/gemini-3.5-flash',
  'google/gemini-3.5-flash-lite',
  'google/gemini-3.1-pro-preview',
  'google/gemini-3-flash-preview',
  'google/gemini-2.5-flash',
  'google/gemini-2.5-flash-lite',
  'google/gemini-2.5-pro',
  'google/gemini-2.5-pro-preview',
  'openai/gpt-4o',
  'openai/gpt-4o-mini',
  'openai/o3',
  'openai/gpt-6-sol',
  'openai/gpt-6.2-astra',
  'openai/gpt-6.3-astra',
  'anthropic/claude-sonnet-4',
  'anthropic/claude-opus-4',
  'anthropic/claude-sonnet-5.5',
  'anthropic/claude-sonnet-5.6',
  'anthropic/claude-opus-5.5',
  'anthropic/claude-opus-5.6',
  'anthropic/claude-haiku-5.5',
  'deepseek/deepseek-v4.1-flash',
  'qwen/qwen-4-max',
  'meta-llama/llama-4-scout',
  'nvidia/llama-3.3-nemotron-super-49b-v1.5',
  'nvidia/nemotron-4-mini',
  'mistralai/mistral-5-flash',
  'mistralai/mistral-5-nano',
];

export const OPENROUTER_MODEL_FALLBACKS: Record<string, string> = {
  'anthropic/claude-sonnet-5.6': 'anthropic/claude-sonnet-5.5',
  'anthropic/claude-opus-5.6': 'anthropic/claude-opus-5.5',
  'anthropic/claude-sonnet-5.5': 'anthropic/claude-sonnet-4',
  'anthropic/claude-opus-5.5': 'anthropic/claude-opus-4',
  'anthropic/claude-haiku-5.5': 'google/gemini-3.5-flash',
  'google/gemini-4-neon': 'google/gemini-4-carbon',
  'google/gemini-4-hydrogen': 'google/gemini-4-carbon',
  'google/gemini-4-carbon': 'google/gemini-3.8-flash',
  'google/gemini-4-argon': 'google/gemini-3.8-flash',
  'google/gemini-3.8-flash': 'google/gemini-3.5-flash',
  'google/gemini-3.7-flash': 'google/gemini-3.5-flash',
  'google/gemini-3.6-flash': 'google/gemini-3.5-flash',
  'google/gemini-3.5-flash': 'google/gemini-3.5-flash-lite',
  'google/gemini-3.5-flash-lite': 'mistralai/mistral-5-flash',
  'openai/gpt-6-sol': 'openai/gpt-6.2-sol',
  'openai/gpt-6.2-astra': 'openai/gpt-6.2-sol',
  'openai/gpt-6.3-astra': 'openai/gpt-6.2-astra',
  'deepseek/deepseek-v4.1-flash': 'google/gemini-3.5-flash',
  'qwen/qwen-4-max': 'anthropic/claude-sonnet-4',
  'nvidia/llama-3.3-nemotron-super-49b-v1.5': 'google/gemini-3.5-flash-lite',
  'nvidia/nemotron-4-mini': 'google/gemini-3.5-flash-lite',
  'mistralai/mistral-5-flash': 'google/gemini-3.5-flash-lite',
  'mistralai/mistral-5-nano': 'google/gemini-3.5-flash-lite',
};

/**
 * Legacy short-name aliases mapped transparently to their canonical OpenRouter IDs.
 * Role names ('tiny', 'fast', 'vision', etc.) are preferred for new call sites.
 */
export const LEGACY_MODEL_ALIASES: Record<string, string> = {
  tiny: AI_MODEL_ROLES.tiny,
  fast: AI_MODEL_ROLES.fast,
  economy: AI_MODEL_ROLES.economy,
  vision: AI_MODEL_ROLES.vision,
  planning: AI_MODEL_ROLES.planning,
  reasoning: AI_MODEL_ROLES.reasoning,
  frontier: AI_MODEL_ROLES.frontier,
  'gemini-4-neon': 'google/gemini-4-neon',
  'gemini-4-hydrogen': 'google/gemini-4-hydrogen',
  'gemini-3.8-flash': 'google/gemini-3.8-flash',
  'gemini-3.5-flash': 'google/gemini-3.5-flash',
  'gemini-3.5-flash-lite': 'google/gemini-3.5-flash-lite',
  'gemini-3.1-pro': 'google/gemini-3.1-pro-preview',
  'gemini-3-flash': 'google/gemini-3-flash-preview',
  'gemini-2.0-flash': 'google/gemini-2.5-flash',
  'gemini-2.5-flash': 'google/gemini-2.5-flash',
  'gemini-2.5-flash-preview': 'google/gemini-2.5-flash',
  'gemini-2.5-pro': 'google/gemini-2.5-pro',
  'gemini-2.5-pro-preview': 'google/gemini-2.5-pro',
  'claude-sonnet-4': 'anthropic/claude-sonnet-4',
  'claude-opus-4': 'anthropic/claude-opus-4',
  'claude-sonnet-5.5': 'anthropic/claude-sonnet-5.5',
  'claude-sonnet-5.6': 'anthropic/claude-sonnet-5.6',
  'claude-opus-5.5': 'anthropic/claude-opus-5.5',
  'claude-opus-5.6': 'anthropic/claude-opus-5.6',
  'claude-haiku-5.5': 'anthropic/claude-haiku-5.5',
  'gpt-4o': 'openai/gpt-4o',
  'gpt-4o-mini': 'openai/gpt-4o-mini',
  'gpt-6-sol': 'openai/gpt-6-sol',
  'gpt-6.2-astra': 'openai/gpt-6.2-astra',
  'gpt-6.3-astra': 'openai/gpt-6.3-astra',
  'deepseek-v4.1-flash': 'deepseek/deepseek-v4.1-flash',
  'qwen-4-max': 'qwen/qwen-4-max',
  o3: 'openai/o3',
  'llama-4-scout': 'meta-llama/llama-4-scout',
};

export const MODEL_PRICING_PER_1M: Record<string, ModelPricing> = {
  'anthropic/claude-opus-5.6': { inputPer1MUsd: 5.0, outputPer1MUsd: 25.0, creditCost: 2 },
  'anthropic/claude-opus-5.5': { inputPer1MUsd: 5.0, outputPer1MUsd: 25.0, creditCost: 2 },
  'anthropic/claude-opus-4': { inputPer1MUsd: 15.0, outputPer1MUsd: 75.0, creditCost: 2 },
  'anthropic/claude-sonnet-5.6': { inputPer1MUsd: 3.0, outputPer1MUsd: 15.0, creditCost: 1 },
  'anthropic/claude-sonnet-5.5': { inputPer1MUsd: 3.0, outputPer1MUsd: 15.0, creditCost: 1 },
  'anthropic/claude-sonnet-4': { inputPer1MUsd: 3.0, outputPer1MUsd: 15.0, creditCost: 1 },
  'anthropic/claude-haiku-5.5': { inputPer1MUsd: 0.8, outputPer1MUsd: 4.0, creditCost: 1 },
  'openai/gpt-6.3-astra': { inputPer1MUsd: 8.0, outputPer1MUsd: 40.0, creditCost: 2 },
  'openai/gpt-6.2-astra': { inputPer1MUsd: 6.0, outputPer1MUsd: 30.0, creditCost: 2 },
  'openai/gpt-6-sol': { inputPer1MUsd: 2.5, outputPer1MUsd: 10.0, creditCost: 1 },
  'openai/o3': { inputPer1MUsd: 10.0, outputPer1MUsd: 40.0, creditCost: 2 },
  'openai/gpt-4o': { inputPer1MUsd: 2.5, outputPer1MUsd: 10.0, creditCost: 1 },
  'openai/gpt-4o-mini': { inputPer1MUsd: 0.15, outputPer1MUsd: 0.6, creditCost: 1 },
  'google/gemini-4-neon': { inputPer1MUsd: 2.5, outputPer1MUsd: 15.0, creditCost: 2 },
  'google/gemini-4-hydrogen': { inputPer1MUsd: 2.0, outputPer1MUsd: 12.0, creditCost: 1 },
  'google/gemini-3.8-flash': { inputPer1MUsd: 0.3, outputPer1MUsd: 2.5, creditCost: 1 },
  'google/gemini-3.5-flash': { inputPer1MUsd: 0.3, outputPer1MUsd: 2.5, creditCost: 1 },
  'google/gemini-3.5-flash-lite': { inputPer1MUsd: 0.1, outputPer1MUsd: 0.4, creditCost: 1 },
  'google/gemini-2.5-pro': { inputPer1MUsd: 1.25, outputPer1MUsd: 10.0, creditCost: 1 },
  'google/gemini-2.5-flash': { inputPer1MUsd: 0.15, outputPer1MUsd: 0.6, creditCost: 1 },
  'google/gemini-2.5-flash-lite': { inputPer1MUsd: 0.08, outputPer1MUsd: 0.3, creditCost: 1 },
  'mistralai/mistral-5-flash': { inputPer1MUsd: 0.12, outputPer1MUsd: 0.35, creditCost: 1 },
  'mistralai/mistral-5-nano': { inputPer1MUsd: 0.05, outputPer1MUsd: 0.2, creditCost: 1 },
  'nvidia/llama-3.3-nemotron-super-49b-v1.5': { inputPer1MUsd: 0.08, outputPer1MUsd: 0.25, creditCost: 1 },
  'nvidia/nemotron-4-mini': { inputPer1MUsd: 0.06, outputPer1MUsd: 0.2, creditCost: 1 },
  'deepseek/deepseek-v4.1-flash': { inputPer1MUsd: 0.14, outputPer1MUsd: 0.42, creditCost: 1 },
};

const DEFAULT_PRICING: ModelPricing = { inputPer1MUsd: 1.0, outputPer1MUsd: 4.0, creditCost: 1 };

export function resolveModelId(modelOrRole?: string | null, defaultRole: AiModelRole = 'reasoning'): string {
  const trimmed = typeof modelOrRole === 'string' ? modelOrRole.trim() : '';
  if (!trimmed) {
    return AI_MODEL_ROLES[defaultRole];
  }
  if (trimmed.includes('/')) {
    return trimmed;
  }
  return LEGACY_MODEL_ALIASES[trimmed] || AI_MODEL_ROLES[defaultRole];
}

export function getModelPricing(modelId?: string | null): ModelPricing {
  if (!modelId) {
    return DEFAULT_PRICING;
  }
  return MODEL_PRICING_PER_1M[modelId] || DEFAULT_PRICING;
}

/**
 * Computes USD cost using OpenRouter's provider-reported usage.cost first,
 * falling back to exact model token rates from MODEL_PRICING_PER_1M.
 */
export function computeActualCallCostUsd(
  modelId: string,
  usage?: {
    cost?: number;
    total_cost?: number;
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  }
): { usd: number; source: 'provider' | 'registry_tokens' } {
  const providerCost = Number(usage?.cost ?? usage?.total_cost);
  if (Number.isFinite(providerCost) && providerCost > 0) {
    return { usd: Number(providerCost.toFixed(6)), source: 'provider' };
  }
  const pricing = getModelPricing(modelId);
  const promptTok = Number(usage?.prompt_tokens || 0);
  const completionTok = Number(usage?.completion_tokens || 0);
  if (promptTok > 0 || completionTok > 0) {
    const usd = (promptTok * pricing.inputPer1MUsd + completionTok * pricing.outputPer1MUsd) / 1_000_000;
    return { usd: Number(usd.toFixed(6)), source: 'registry_tokens' };
  }
  const totalTok = Number(usage?.total_tokens || 0);
  if (totalTok > 0) {
    // Assume ~65% input / 35% output split when only total_tokens is returned
    const usd = (totalTok * 0.65 * pricing.inputPer1MUsd + totalTok * 0.35 * pricing.outputPer1MUsd) / 1_000_000;
    return { usd: Number(usd.toFixed(6)), source: 'registry_tokens' };
  }
  return { usd: 0, source: 'registry_tokens' };
}
