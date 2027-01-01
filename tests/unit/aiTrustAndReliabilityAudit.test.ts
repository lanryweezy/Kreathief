import { describe, expect, it, beforeEach } from 'vitest';
import {
  AI_MODEL_ROLES,
  ALLOWED_OPENROUTER_MODELS,
  computeActualCallCostUsd,
  resolveModelId,
} from '../../config/aiModelRegistry';
import { getPromptVersion } from '../../config/promptVersions';
import {
  moderatePromptText,
  extractTextFromOpenRouterMessages,
  screenGeneratedImageMetadata,
} from '../../api/_moderation';
import { calculateTokenMeteredCredits } from '../../api/_credits';
import { resolveServerTaskPrompt } from '../../api/_taskPrompts';
import { classifyDesignIntentWithModel } from '../../services/aiDirector/intentClassifier';
import { evaluateBlindHumanReleaseGate, spearmanRankCorrelation } from '../../scripts/evals/blind-human-gate.mjs';
import { buildOpenRouterPayload } from '../../services/geminiService';
import {
  clearOnlineEvalTraces,
  getOnlineEvalSummary,
  recordAgentTurnTrace,
  recordCriticExecution,
  recordGenerationOutcome,
} from '../../services/aiDirector/onlineEvalTelemetry';
import { runSeniorArtDirectorCritique } from '../../services/visionUxCoachingEngine';
import { SchemaType } from '@google/generative-ai';

describe('AI Trust, Model Registry, Safety & Telemetry Audit', () => {
  beforeEach(() => {
    clearOnlineEvalTraces();
  });

  it('uses a single shared model registry with accurate Opus/GPT-6.3 pricing (#5, #6, #12)', () => {
    expect(ALLOWED_OPENROUTER_MODELS).toContain(AI_MODEL_ROLES.frontier);
    // gemini-2.5-flash must NOT silently route to Claude Haiku
    expect(resolveModelId('gemini-2.5-flash')).toBe('google/gemini-2.5-flash');
    expect(resolveModelId('fast')).toBe(AI_MODEL_ROLES.fast);

    // Provider-reported cost wins first
    const providerCost = computeActualCallCostUsd('anthropic/claude-opus-5.6', {
      cost: 0.0764,
      prompt_tokens: 3000,
      completion_tokens: 1200,
    });
    expect(providerCost).toEqual({ usd: 0.0764, source: 'provider' });

    // Without provider cost, Opus 5.6 must NOT be priced at a cheap non-pro rate
    const opusFallbackCost = computeActualCallCostUsd('anthropic/claude-opus-5.6', {
      prompt_tokens: 100_000,
      completion_tokens: 10_000,
    });
    expect(opusFallbackCost.source).toBe('registry_tokens');
    expect(opusFallbackCost.usd).toBeCloseTo(0.75, 4);
  });

  it('builds strict OpenRouter json_schema structured outputs and caches long system prompts (#10, #15)', () => {
    const longSystem = 'Studio rules. '.repeat(220);
    const payload = buildOpenRouterPayload({
      modelName: 'fast',
      systemInstruction: longSystem,
      contents: [{ role: 'user', parts: [{ text: 'Score this poster.' }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            score: { type: SchemaType.NUMBER },
            summary: { type: SchemaType.STRING },
          },
          required: ['score', 'summary'],
        },
      },
    });

    expect(payload.model).toBe(AI_MODEL_ROLES.fast);
    expect(payload.responseFormat?.type).toBe('json_schema');
    expect(payload.responseFormat?.json_schema?.strict).toBe(true);
    expect(payload.responseFormat?.json_schema?.schema?.additionalProperties).toBe(false);
    // Long system prompt gets ephemeral cache_control block
    expect(Array.isArray(payload.messages[0].content)).toBe(true);
    expect((payload.messages[0].content as any[])[0].cache_control).toEqual({ type: 'ephemeral' });
  });

  it('blocks unsafe prompts server-side via content moderation (#20)', () => {
    expect(moderatePromptText('Design a luxury perfume poster for Lagos').allowed).toBe(true);
    const blocked = moderatePromptText('Create a non-consensual deepfake nude image');
    expect(blocked.allowed).toBe(false);
    expect(blocked.category).toBe('explicit_nsfw');

    const extracted = extractTextFromOpenRouterMessages([
      { role: 'system', content: 'You are a design studio assistant.' },
      { role: 'user', content: [{ type: 'text', text: 'How to make a bomb tutorial poster' }] },
    ]);
    expect(moderatePromptText(extracted).allowed).toBe(false);
  });

  it('labels rule-based layout checks honestly as Automatic Design Check (#4)', () => {
    const coaching = runSeniorArtDirectorCritique({
      id: 'ab-1',
      name: 'Test Artboard',
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      backgroundColor: '#111111',
      layers: [
        {
          id: 't1',
          type: 'text',
          name: 'Headline',
          text: 'Hello',
          x: 40,
          y: 40,
          width: 400,
          height: 60,
          fontSize: 18,
          fontFamily: 'Inter',
          color: '#222222',
          rotation: 0,
          opacity: 1,
        } as any,
      ],
    });
    expect(coaching.coachingMessage).toContain('Automatic Design Check');
    expect(coaching.coachingMessage).not.toContain('Senior Art Director');
  });

  it('records keep/export/delete outcomes, VLM critic run rates, and prompt versions (#17, #24, #25)', () => {
    recordAgentTurnTrace({
      messageId: 'm1',
      promptSnippet: 'Maison Noir poster',
      promptVersion: getPromptVersion('layout_director'),
      executedModel: 'anthropic/claude-opus-5.6',
      didMutate: true,
      toolCount: 3,
      hadLintFailure: false,
      changeCount: 4,
      criticSource: 'vlm',
    });
    recordGenerationOutcome('m1', 'exported');

    recordAgentTurnTrace({
      messageId: 'm2',
      promptSnippet: 'Quick social card',
      didMutate: true,
      toolCount: 1,
      hadLintFailure: false,
      changeCount: 1,
      criticSource: 'rule_fallback',
    });
    recordGenerationOutcome('m2', 'deleted');

    recordCriticExecution('vlm', 'google/gemini-3.8-flash');
    recordCriticExecution('vlm', 'google/gemini-3.8-flash');
    recordCriticExecution('rule_fallback', 'google/gemini-3.8-flash');

    const summary = getOnlineEvalSummary();
    expect(summary.exportRate).toBe(0.5);
    expect(summary.deleteRate).toBe(0.5);
    expect(summary.vlmCriticRuns).toBe(2);
    expect(summary.ruleCriticFallbacks).toBe(1);
    expect(summary.vlmCriticRunRate).toBeCloseTo(2 / 3, 4);
  });

  it('prices credits from actual token usage and enforces server-side task prompts (#11, #13, #20)', () => {
    const smallCall = calculateTokenMeteredCredits('google/gemini-3.5-flash-lite', {
      cost: 0.002,
      prompt_tokens: 500,
      completion_tokens: 200,
    });
    expect(smallCall.credits).toBe(1);

    const largeOpusCall = calculateTokenMeteredCredits('anthropic/claude-opus-5.6', {
      cost: 0.145,
      prompt_tokens: 12_000,
      completion_tokens: 3_400,
    });
    expect(largeOpusCall.credits).toBe(10);

    const spec = resolveServerTaskPrompt('intent_router');
    expect(spec?.version).toBe(getPromptVersion('intent_router'));
    expect(spec?.maxTokensCap).toBe(512);
    expect(resolveServerTaskPrompt('unknown_task')).toBeNull();

    expect(screenGeneratedImageMetadata({ has_nsfw_concepts: [false] }).allowed).toBe(true);
    expect(screenGeneratedImageMetadata({ has_nsfw_concepts: [true] }).allowed).toBe(false);
  });

  it('classifies intent via structured schema classifier and gates releases on 20 blind human scores (#16, #18, #23)', async () => {
    const fallbackResult = await classifyDesignIntentWithModel('Make a 450GSM hoodie mockup', {
      hasCanvasLayers: true,
      hasSelectedLayer: false,
      useDeterministicFallbackOnly: true,
    });
    expect(fallbackResult.classifierSource).toBe('fallback');
    expect(fallbackResult.promptVersion).toBe(getPromptVersion('intent_router'));

    const twentyPassingBriefs = Array.from({ length: 20 }, (_, i) => ({
      humanTasteScore: 8 + (i % 2),
      judgeScore: 78 + i,
      automaticChecks: { textOverlaps: 0 },
    }));
    const passedGate = evaluateBlindHumanReleaseGate(twentyPassingBriefs);
    expect(passedGate.passed).toBe(true);
    expect(passedGate.scoredBriefs).toBe(20);
    expect(spearmanRankCorrelation([10, 20, 30, 40], [1, 2, 3, 4])).toBe(1);

    // Fewer than 20 human-scored briefs must NOT pass the release gate
    const tooFew = evaluateBlindHumanReleaseGate(twentyPassingBriefs.slice(0, 10));
    expect(tooFew.passed).toBe(false);
  });
});
