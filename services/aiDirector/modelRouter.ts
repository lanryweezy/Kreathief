/**
 * Agent Model Router & System-Prompt Prefix Caching (Roadmap Phase 3 / Sprint 4 Hygiene)
 *
 * Routes each agent sub-task directly to verified, zero-fallback OpenRouter model tiers:
 *   - intent_routing -> tiny fast model (google/gemini-3.5-flash-lite)
 *   - copywriting    -> fast creative model (google/gemini-3.8-flash)
 *   - planning       -> strong reasoning model (anthropic/claude-sonnet-5.6)
 *   - execution      -> balanced tool-calling model (user-selected or anthropic/claude-sonnet-5.6)
 *   - vision_critique / judge -> cross-model independent judge (NEVER same family as generator)
 *
 * Also structures stable system prompts with Anthropic/OpenRouter ephemeral cache_control
 * blocks so repeated ReAct steps reuse the cached studio instructions & Studio Rules prefix.
 */

import { AI_MODEL_ROLES } from '../../config/aiModelRegistry';
import { selectIndependentJudgeModel } from './specialistSubagents';
import { selectTieredOpenRouterModel, type UserPlanTier } from './tieredModelRouter';

export type AgentModelTask = 'intent_routing' | 'copywriting' | 'planning' | 'execution' | 'vision_critique' | 'judge';

export interface ModelRoutingDecision {
  task: AgentModelTask;
  model: string;
  tier: 'tiny' | 'fast' | 'reasoning' | 'independent-judge';
  reason: string;
}

/**
 * Unified role-based model tiers backed by config/aiModelRegistry.ts.
 */
export const MODEL_TIERS = {
  tiny: AI_MODEL_ROLES.tiny,
  fast: AI_MODEL_ROLES.fast,
  reasoning: AI_MODEL_ROLES.reasoning,
  visionJudgeAlt: AI_MODEL_ROLES.vision,
} as const;

export function selectModelForAgentTask(
  task: AgentModelTask,
  userSelectedModel?: string | null,
  plan?: UserPlanTier | string
): ModelRoutingDecision {
  switch (task) {
    case 'intent_routing':
      return {
        task,
        model: MODEL_TIERS.tiny,
        tier: 'tiny',
        reason: 'Low-latency tiny model for intent classification and tool scoping.',
      };
    case 'copywriting': {
      const tiered = selectTieredOpenRouterModel({ task: 'quick_copy', plan: plan || 'pro' });
      return {
        task,
        model: tiered.model,
        tier: 'fast',
        reason: tiered.reason,
      };
    }
    case 'planning':
      return {
        task,
        model: MODEL_TIERS.reasoning,
        tier: 'reasoning',
        reason: 'Strong reasoning model for multi-step Plan Mode decomposition.',
      };
    case 'vision_critique':
    case 'judge': {
      const independent = selectIndependentJudgeModel(userSelectedModel || MODEL_TIERS.reasoning);
      return {
        task,
        model: independent,
        tier: 'independent-judge',
        reason: `Cross-family independent judge (${independent}) to prevent self-evaluation bias.`,
      };
    }
    case 'execution':
    default: {
      if (plan) {
        const tiered = selectTieredOpenRouterModel({
          task: 'full_canvas_layout',
          plan,
          preferredProModel: userSelectedModel || undefined,
        });
        return {
          task: 'execution',
          model: tiered.model,
          tier: tiered.tier === 'frontier-pro' ? 'reasoning' : 'fast',
          reason: tiered.reason,
        };
      }
      return {
        task: 'execution',
        model: userSelectedModel || MODEL_TIERS.reasoning,
        tier: 'reasoning',
        reason: 'Primary tool-calling studio execution model.',
      };
    }
  }
}

export interface CacheableSystemPart {
  type: 'text';
  text: string;
  cache_control?: { type: 'ephemeral' };
}

/**
 * Splits a system prompt into a stable cacheable prefix (studio rules + tool contract)
 * and a dynamic per-turn suffix (live canvas layer tree & selection), enabling prompt
 * prefix caching on Anthropic/OpenRouter providers.
 */
export function buildCacheableSystemPrompt(staticPrefix: string, dynamicContext: string): CacheableSystemPart[] {
  const parts: CacheableSystemPart[] = [];
  const cleanStatic = (staticPrefix || '').trim();
  const cleanDynamic = (dynamicContext || '').trim();
  if (cleanStatic) {
    parts.push({
      type: 'text',
      text: cleanStatic,
      cache_control: { type: 'ephemeral' },
    });
  }
  if (cleanDynamic) {
    parts.push({
      type: 'text',
      text: cleanDynamic,
    });
  }
  return parts;
}
