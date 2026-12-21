/**
 * Agent Plan Mode (Roadmap Phase 1, Item 1)
 *
 * Mirrors IDE agent "Plan Mode": for big or multi-part requests, the agent first proposes a
 * numbered, read-only plan the user can approve in full, run step by step, or cancel.
 * Small single edits stay instant.
 */

import type { Artboard } from '../../types';

export interface AgentPlanStep {
  id: string;
  title: string;
  detail?: string;
  status?: 'pending' | 'done' | 'skipped';
}

export interface AgentPlan {
  id: string;
  summary: string;
  originalPrompt: string;
  steps: AgentPlanStep[];
  createdAt: number;
}

const BIG_REQUEST_RE =
  /\b(redesign|rework|overhaul|revamp|restyle|rebrand|make (it|this) (better|pro|professional|premium|pop)|improve (everything|the whole|the design)|full|complete|whole (design|flyer|poster)|all (artboards|slides|pages|formats|sizes)|every (artboard|slide|page)|campaign|from scratch|start over|turn (this|it) into)\b/i;

const SMALL_EDIT_RE =
  /^\s*(make|change|set|turn|move|delete|remove|add|bold|center|align|rotate|duplicate|recolor|resize)\b[^,.;]{0,60}$/i;

/**
 * Decides whether a request is large enough to deserve a reviewable plan first.
 */
export function shouldProposeAgentPlan(prompt: string, board: Artboard | null | undefined): boolean {
  const text = (prompt || '').trim();
  if (!text || text.length < 12) {
    return false;
  }
  if (/^\s*(no plan|just do it|skip plan|quick:)/i.test(text)) {
    return false;
  }
  if (SMALL_EDIT_RE.test(text) && text.length <= 70) {
    return false;
  }

  const layerCount = board?.layers?.length || 0;
  const clauseCount = text
    .split(/(?:,|;|\bthen\b|\band also\b|\bplus\b|\n|\.\s)/i)
    .filter((c) => c.trim().length > 6).length;
  const andCount = (text.match(/\band\b/gi) || []).length;

  if (BIG_REQUEST_RE.test(text) && layerCount >= 3) {
    return true;
  }
  if (clauseCount >= 3 && layerCount >= 2) {
    return true;
  }
  if (andCount >= 3 && text.length > 90) {
    return true;
  }
  return text.length > 220 && layerCount >= 2;
}

function titleCase(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * Deterministic fallback plan builder (used offline or if the planning model fails).
 */
export function buildDeterministicAgentPlan(prompt: string): AgentPlan {
  const clauses = prompt
    .split(/(?:,|;|\bthen\b|\band also\b|\bplus\b|\n|\.\s|\band\b)/i)
    .map((c) => c.trim().replace(/[.!]+$/, ''))
    .filter((c) => c.length > 4)
    .slice(0, 6);

  const steps: AgentPlanStep[] = (clauses.length > 0 ? clauses : [prompt]).map((c, i) => ({
    id: `step_${i + 1}`,
    title: titleCase(c).slice(0, 90),
    status: 'pending',
  }));

  steps.push({
    id: `step_${steps.length + 1}`,
    title: 'Check spacing, contrast, and safe zones, then polish',
    detail: 'Automatic design-lint verification on every edited layer.',
    status: 'pending',
  });

  return {
    id: `plan_${Date.now().toString(36)}`,
    summary: `Proposed ${steps.length}-step plan for: "${prompt.slice(0, 80)}${prompt.length > 80 ? '...' : ''}"`,
    originalPrompt: prompt,
    steps,
    createdAt: Date.now(),
  };
}

/** Function-calling schema used to get a strictly structured plan from the planning model. */
export const PROPOSE_PLAN_TOOL = {
  type: 'function' as const,
  function: {
    name: 'propose_plan',
    description:
      'Propose a concise, ordered, read-only plan of canvas edits for the user to approve BEFORE any change is made. 2-7 steps. Each step is one concrete, verifiable design action referencing real layer names when possible.',
    parameters: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: 'One sentence describing the overall art direction.' },
        steps: {
          type: 'array',
          minItems: 2,
          maxItems: 7,
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short imperative step, e.g. "Swap headline font to Bebas Neue".' },
              detail: { type: 'string', description: 'Optional one-line specifics (layers, colors, sizes).' },
            },
            required: ['title'],
          },
        },
      },
      required: ['summary', 'steps'],
    },
  },
};

/** Normalizes raw model plan arguments into a safe AgentPlan. */
export function normalizeAgentPlanArgs(raw: unknown, prompt: string): AgentPlan | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as { summary?: unknown; steps?: unknown };
  if (!Array.isArray(obj.steps)) {
    return null;
  }
  const steps: AgentPlanStep[] = obj.steps
    .map((s: any, i: number) => ({
      id: `step_${i + 1}`,
      title: String(s?.title || '')
        .trim()
        .slice(0, 110),
      detail: s?.detail ? String(s.detail).trim().slice(0, 200) : undefined,
      status: 'pending' as const,
    }))
    .filter((s) => s.title.length > 0)
    .slice(0, 7);
  if (steps.length < 2) {
    return null;
  }
  return {
    id: `plan_${Date.now().toString(36)}`,
    summary:
      String(obj.summary || '')
        .trim()
        .slice(0, 220) || `Proposed ${steps.length}-step plan`,
    originalPrompt: prompt,
    steps,
    createdAt: Date.now(),
  };
}

/**
 * Builds the system-prompt directive that executes an approved plan (all steps or one step).
 */
export function formatApprovedPlanDirective(plan: AgentPlan, stepIndex?: number | null): string {
  if (typeof stepIndex === 'number' && plan.steps[stepIndex]) {
    const step = plan.steps[stepIndex];
    return `APPROVED PLAN — EXECUTE ONLY STEP ${stepIndex + 1} of ${plan.steps.length}:\n"${step.title}"${step.detail ? `\nDetails: ${step.detail}` : ''}\nDo NOT perform any other plan steps in this turn. Overall goal for context: ${plan.summary}`;
  }
  const lines = plan.steps.map((s, i) => `${i + 1}. ${s.title}${s.detail ? ` — ${s.detail}` : ''}`).join('\n');
  return `APPROVED PLAN — The user reviewed and approved this plan. Execute every step in order using your tools, then summarize what changed:\n${lines}`;
}
