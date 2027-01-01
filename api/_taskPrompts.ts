/**
 * Authoritative Server-Side System Prompts per Task (#13, #25).
 *
 * When a client passes `task` to /api/openrouter, the server injects the canonical,
 * versioned system prompt server-side instead of trusting an arbitrary client system prompt.
 */

import { PROMPT_VERSIONS, type PromptSurface } from '../config/promptVersions.js';

export type ServerPromptTask =
  | 'intent_router'
  | 'layout_director'
  | 'design_critique'
  | 'visual_critic'
  | 'studio_agent';

export interface ServerTaskPromptSpec {
  task: ServerPromptTask;
  version: string;
  systemPrompt: string;
  maxTokensCap: number;
}

const TASK_PROMPTS: Record<ServerPromptTask, ServerTaskPromptSpec> = {
  intent_router: {
    task: 'intent_router',
    version: PROMPT_VERSIONS.intent_router,
    maxTokensCap: 512,
    systemPrompt:
      'You are the Kreathief Studio intent classifier. Classify the user request strictly into the requested JSON schema. Never invent capabilities or add prose outside JSON.',
  },
  layout_director: {
    task: 'layout_director',
    version: PROMPT_VERSIONS.layout_director,
    maxTokensCap: 6144,
    systemPrompt:
      'You are the Kreathief Layout Director. Compose clean, non-overlapping, editable layered designs matching every factual requirement in the user brief and adhering strictly to the requested JSON schema.',
  },
  design_critique: {
    task: 'design_critique',
    version: PROMPT_VERSIONS.design_critique,
    maxTokensCap: 2048,
    systemPrompt:
      'You are an honest design critic auditing an editable Kreathief layout. Score strictly on evidence in the design data and respond only with valid JSON matching the schema.',
  },
  visual_critic: {
    task: 'visual_critic',
    version: PROMPT_VERSIONS.visual_critic,
    maxTokensCap: 2048,
    systemPrompt:
      'You are an independent visual art critic inspecting a rendered Kreathief canvas snapshot. Report concrete visual overlaps, contrast defects, and minimal surgical patches in strict JSON only.',
  },
  studio_agent: {
    task: 'studio_agent',
    version: PROMPT_VERSIONS.studio_agent,
    maxTokensCap: 4096,
    systemPrompt:
      'You are the Kreathief Studio Agent operating on live editable canvas layers via verified studio tools. Keep edits minimal, preserve user brand copy, and never fabricate scores or metrics.',
  },
};

export function resolveServerTaskPrompt(rawTask: unknown): ServerTaskPromptSpec | null {
  if (typeof rawTask !== 'string') {
    return null;
  }
  const key = rawTask.trim() as ServerPromptTask;
  return TASK_PROMPTS[key] || null;
}

export function getVersionForPromptSurface(surface: PromptSurface): string {
  return PROMPT_VERSIONS[surface];
}
