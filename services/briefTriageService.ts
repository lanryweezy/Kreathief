import {
  assessDesignRequest,
  type ClarificationContext,
  type ClarificationQuestion,
  type ClarificationResult,
} from './clarificationEngine';
import { callBackendGeminiAPI } from './geminiService';
import { safeParseJSON } from '../utils/errorHandling';
import { log } from '../utils/log';

const TRIAGE_TIMEOUT_MS = 2600;

interface LlmTriageQuestion {
  requirementKey: string;
  question: string;
  options: string[];
  optionSwatches?: Record<string, string[]>;
  optionDescriptions?: Record<string, string>;
  allowFreeText?: boolean;
}

interface LlmTriagePayload {
  needsQuestions: boolean;
  questions?: LlmTriageQuestion[];
  assumptions?: Array<{ category: string; statement: string }>;
  creativePlan?: {
    concept?: string;
    palette?: Array<{ role: string; hex: string; name?: string }>;
    displayFont?: string;
    bodyFont?: string;
    typographyNote?: string;
    heroVisual?: string;
    focalPoint?: string;
    readingOrder?: 'Z-pattern' | 'F-pattern' | 'Central Focal';
    negativeSpaceRatio?: string;
  };
}

/**
 * Art-Director Adaptive Brief Triage:
 * - Zero latency (<1ms) when a brief is already clear and actionable.
 * - When underspecified, enriches clarification with bespoke, domain-specific
 *   visual direction choices, curated color swatches, and an assumption ledger
 *   using fast Claude Haiku 5.5 (<2.6s hard timeout) with deterministic fallback.
 */
export async function triageDesignBriefWithLLM(
  intent: string,
  context: ClarificationContext,
  externalSignal?: AbortSignal
): Promise<ClarificationResult> {
  const baseline = assessDesignRequest(intent, context);

  // Fast path: clear briefs or test environments execute immediately with 0 extra LLM latency
  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const wantsLlmEnrichment = baseline.status === 'needs_questions' || baseline.status === 'needs_plan_approval';
  if (!wantsLlmEnrichment || isTest || externalSignal?.aborted) {
    return baseline;
  }

  // If the user already wrote a detailed brief (14+ words) and only needs minor questions, skip LLM delay
  const wordCount = intent.trim().split(/\s+/).filter(Boolean).length;
  if (baseline.status === 'needs_questions' && wordCount >= 14) {
    return baseline;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onExternalAbort = () => controller?.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = setTimeout(() => controller?.abort(), TRIAGE_TIMEOUT_MS);

  try {
    const allowedKeys = baseline.questions.map((q) => q.requirementKey);
    const isPlanMode = baseline.status === 'needs_plan_approval';
    const systemInstruction = isPlanMode
      ? `You are a $500/hr Senior Creative Director preparing a 4-line Art Direction Plan BEFORE spending generation credits.
Return strict JSON:
{
  "needsQuestions": false,
  "creativePlan": {
    "concept": "1 crisp sentence defining the visual concept and metaphor",
    "palette": [
      { "role": "Ground (60%)", "hex": "#09090B", "name": "Obsidian" },
      { "role": "Surface (30%)", "hex": "#18181B", "name": "Charcoal" },
      { "role": "Accent (10%)", "hex": "#D4AF37", "name": "Warm Gold" }
    ],
    "displayFont": "Playfair Display",
    "bodyFont": "Inter",
    "typographyNote": "1 short line explaining hierarchy & tracking",
    "heroVisual": "1 crisp sentence describing the focal visual, lighting, and depth separation",
    "focalPoint": "Where the viewer's eye lands first",
    "readingOrder": "Z-pattern",
    "negativeSpaceRatio": "35%"
  }
}
RULES:
- Zero emojis.
- Honor every negative constraint strictly (${(baseline.extractedNegativeConstraints || []).join(', ') || 'None'}).
- Tailor palette, fonts, and hero visual specifically to the topic and goal (${baseline.designGoal?.label || 'Brand Awareness'}).`
      : `You are a $500/hr Senior Creative Director triaging a graphic design request before drafting.
Your job: ask AT MOST 2 razor-sharp, domain-specific taste questions (never robotic forms) that materially elevate the artwork.
Return strict JSON:
{
  "needsQuestions": boolean,
  "questions": [
    {
      "requirementKey": one of ${JSON.stringify(allowedKeys)},
      "question": "Short sharp question (max 14 words)",
      "options": ["Option A", "Option B", "Option C"],
      "optionSwatches": { "Option A": ["#09090B", "#D4AF37", "#FAFAFA"] },
      "optionDescriptions": { "Option A": "3-6 word aesthetic summary" },
      "allowFreeText": true
    }
  ],
  "assumptions": [
    { "category": "Palette", "statement": "Clear reversible default assumption if skipped" }
  ]
}
RULES:
- Zero emojis.
- Tailor every option and hex swatch specifically to the user's topic (e.g. artisanal espresso tones for coffee, editorial obsidian/ivory for luxury fashion).
- Keep options to 3-4 crisp labels (2-4 words each).
- Honor negative constraints strictly: ${(baseline.extractedNegativeConstraints || []).join(', ') || 'None'}.
- Never drop formatMismatch or assetAvailability questions when they are in allowedKeys.
- If the prompt is actually clear enough to design boldly right now, set "needsQuestions": false.`;

    const res = await callBackendGeminiAPI({
      modelName: 'anthropic/claude-haiku-5.5',
      systemInstruction,
      signal: controller?.signal,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `USER BRIEF: "${intent.trim()}"\nCANVAS: ${context.canvasSize?.width || 1080}x${context.canvasSize?.height || 1080}\nBRAND KIT: ${context.hasBrandKit ? context.brandName || 'Active' : 'None'}\nCOMPLETENESS: ${baseline.completenessScore?.thinkingAloudSummary || 'N/A'}\nGOAL: ${baseline.designGoal?.label || 'Awareness'}\nCHANNEL: ${baseline.channelFraming?.label || 'Digital'}\nMISSING DIMENSIONS: ${allowedKeys.join(', ')}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    });

    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);

    const rawText = typeof res === 'string' ? res : res?.text || '';
    const parsed = safeParseJSON<LlmTriagePayload | null>(rawText || 'null', null);
    if (!parsed) {
      return baseline;
    }

    if (isPlanMode && parsed.creativePlan && baseline.creativePlan) {
      const cp = parsed.creativePlan;
      const enrichedPlan = {
        ...baseline.creativePlan,
        concept:
          typeof cp.concept === 'string' && cp.concept.trim() ? cp.concept.trim() : baseline.creativePlan.concept,
        palette:
          Array.isArray(cp.palette) && cp.palette.length >= 2
            ? cp.palette.slice(0, 4).map((p) => ({
                role: String(p.role || 'Accent'),
                hex: /^#[0-9a-f]{3,8}$/i.test(String(p.hex || '')) ? String(p.hex) : '#FAFAFA',
                name: p.name ? String(p.name) : undefined,
              }))
            : baseline.creativePlan.palette,
        typographyPairing: {
          displayFont:
            typeof cp.displayFont === 'string' && cp.displayFont.trim()
              ? cp.displayFont.trim()
              : baseline.creativePlan.typographyPairing.displayFont,
          bodyFont:
            typeof cp.bodyFont === 'string' && cp.bodyFont.trim()
              ? cp.bodyFont.trim()
              : baseline.creativePlan.typographyPairing.bodyFont,
          note:
            typeof cp.typographyNote === 'string' && cp.typographyNote.trim()
              ? cp.typographyNote.trim()
              : baseline.creativePlan.typographyPairing.note,
        },
        heroVisual:
          typeof cp.heroVisual === 'string' && cp.heroVisual.trim()
            ? cp.heroVisual.trim()
            : baseline.creativePlan.heroVisual,
        scratchpad: {
          ...baseline.creativePlan.scratchpad,
          focalPoint:
            typeof cp.focalPoint === 'string' && cp.focalPoint.trim()
              ? cp.focalPoint.trim()
              : baseline.creativePlan.scratchpad.focalPoint,
          readingOrder:
            cp.readingOrder === 'Z-pattern' || cp.readingOrder === 'F-pattern' || cp.readingOrder === 'Central Focal'
              ? cp.readingOrder
              : baseline.creativePlan.scratchpad.readingOrder,
          negativeSpaceRatio:
            typeof cp.negativeSpaceRatio === 'string' && cp.negativeSpaceRatio.trim()
              ? cp.negativeSpaceRatio.trim()
              : baseline.creativePlan.scratchpad.negativeSpaceRatio,
        },
      };
      return {
        ...baseline,
        creativePlan: enrichedPlan,
        brief: { ...baseline.brief, creativePlan: enrichedPlan },
      };
    }

    if (parsed.needsQuestions === false && !baseline.formatMismatch && !baseline.assetCheck) {
      return {
        ...baseline,
        status: 'ready_with_assumptions',
        executionMode: 'direct',
        questions: [],
      };
    }

    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return baseline;
    }

    const enrichedQuestions: ClarificationQuestion[] = parsed.questions.slice(0, 2).map((q, idx) => {
      const fallbackQ = baseline.questions[idx] || baseline.questions[0];
      const validKey = allowedKeys.includes(q.requirementKey as any)
        ? (q.requirementKey as ClarificationQuestion['requirementKey'])
        : fallbackQ.requirementKey;
      const cleanOptions = Array.isArray(q.options)
        ? q.options
            .map((o) => String(o).trim())
            .filter(Boolean)
            .slice(0, 4)
        : fallbackQ.options;

      return {
        ...fallbackQ,
        requirementKey: validKey,
        question: typeof q.question === 'string' && q.question.trim() ? q.question.trim() : fallbackQ.question,
        options: cleanOptions.length >= 2 ? cleanOptions : fallbackQ.options,
        optionSwatches:
          q.optionSwatches && typeof q.optionSwatches === 'object' ? q.optionSwatches : fallbackQ.optionSwatches,
        optionDescriptions:
          q.optionDescriptions && typeof q.optionDescriptions === 'object'
            ? q.optionDescriptions
            : fallbackQ.optionDescriptions,
        allowFreeText: q.allowFreeText !== false,
        interactionType:
          q.optionSwatches && Object.keys(q.optionSwatches).length > 0 ? 'visual_board' : fallbackQ.interactionType,
      };
    });

    const mergedAssumptions =
      Array.isArray(parsed.assumptions) && parsed.assumptions.length > 0
        ? parsed.assumptions.slice(0, 4).map((a, i) => ({
            id: `triage_a_${i}`,
            category: String(a.category || 'Direction'),
            statement: String(a.statement || ''),
            source: 'inferred' as const,
            reversible: true,
            userConfirmed: false,
          }))
        : baseline.assumptions;

    return {
      ...baseline,
      questions: enrichedQuestions,
      assumptions: mergedAssumptions,
    };
  } catch (err) {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    log.debug('[BriefTriage] Falling back to deterministic clarification', err);
    return baseline;
  }
}
