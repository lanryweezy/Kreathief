/**
 * Prompt Version Registry — Ties every AI generation, critique, and eval trace
 * to an immutable prompt version so before/after quality regressions are traceable.
 */

export const PROMPT_VERSIONS = {
  layout_director: 'layout-director@2.4.0',
  studio_agent: 'studio-agent@3.1.0',
  visual_critic: 'visual-critic@2.2.0',
  design_critique: 'design-critique@2.1.0',
  intent_router: 'intent-router@1.2.0',
  ad_batch: 'ad-batch@1.3.0',
  launch_drop: 'launch-drop@1.1.0',
} as const;

export type PromptSurface = keyof typeof PROMPT_VERSIONS;

export function getPromptVersion(surface: PromptSurface): string {
  return PROMPT_VERSIONS[surface];
}
