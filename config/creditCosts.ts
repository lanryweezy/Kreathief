/**
 * Pre-Action AI Credit Cost Registry
 *
 * Mirrors server-side metering rules in `api/_credits.ts`, `api/openrouter.ts`,
 * and `api/fal.ts` so every AI/export CTA displays an honest credit badge before
 * the user commits an action.
 */

export const AI_CREDIT_COSTS = {
  agentChatEdit: 1,
  generateFast: 1,
  generatePro: 3,
  generateMultiLayer: 3,
  magicExpand: 1,
  explodeFull: 3,
  explodeRgbaOnly: 3,
  explodeTextOnly: 1,
  videoReelAi: 5,
  videoReelLocal: 0,
  multiplyCampaign: 1,
  translateCopy: 1,
  exportPsd: 0,
} as const;

export function getGenerationCreditCost(opts: { mode?: string; quality?: string; isCopilotEdit?: boolean }): number {
  if (opts.isCopilotEdit) {
    return AI_CREDIT_COSTS.agentChatEdit;
  }
  const modeLower = String(opts.mode || '').toLowerCase();
  if (modeLower === 'multi-layer' || modeLower === 'multi_layer') {
    return AI_CREDIT_COSTS.generateMultiLayer;
  }
  if (modeLower === 'edit' || modeLower === 'theme') {
    return AI_CREDIT_COSTS.generateFast;
  }
  if (String(opts.quality || '').toLowerCase() === 'hd') {
    return AI_CREDIT_COSTS.generatePro;
  }
  if (modeLower === 'generate' || modeLower === 'imagine') {
    return AI_CREDIT_COSTS.generateFast;
  }
  return AI_CREDIT_COSTS.generatePro;
}

export function formatCreditCost(credits: number): string {
  return credits <= 0 ? 'Free' : `${credits} cr`;
}

export function hasEnoughCredits(balance: number | undefined, cost: number): boolean {
  return cost <= 0 || balance === undefined || balance >= cost;
}
