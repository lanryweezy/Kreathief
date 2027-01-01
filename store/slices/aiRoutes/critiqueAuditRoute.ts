import { v4 as uuidv4 } from '../../../utils/uuid';
import { auditArtboardAgainstBrandKit } from '../../../services/brandGuardrailsEngine';
import { computeWcagContrastRatio } from '../../../services/canvasDesignLinter';
import { getActiveArtboard, getActiveBrandKit, type UnifiedStoreGet } from './sharedHelpers';

/**
 * Route Handler: `critique_audit`
 * Runs automatic local WCAG contrast repair (0 credits, clearly labeled) or
 * invokes AI-assisted design critique + brand guardrail preflight audit.
 */
export async function handleCritiqueAuditRoute(params: {
  trimmed: string;
  now: number;
  get: UnifiedStoreGet;
}): Promise<void> {
  const { trimmed, now, get } = params;
  const wantsContrastRepair =
    /\b(contrast|wcag|unreadable|legib|readability)\b/i.test(trimmed) &&
    /\b(fix|repair|improve|boost|increase|auto[\s-]?fix|make\s+.*(readable|legible))\b/i.test(trimmed);
  const curStateBefore = get();
  const activeBoard = getActiveArtboard(curStateBefore);

  if (wantsContrastRepair && activeBoard && Array.isArray(activeBoard.layers) && activeBoard.layers.length > 0) {
    curStateBefore.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
    const boardBg = activeBoard.backgroundColor || '#09090B';
    const shapes = activeBoard.layers.filter(
      (l: any) => l.visible !== false && l.type !== 'text' && l.type !== 'image' && typeof l.color === 'string'
    );
    const textLayers = activeBoard.layers.filter((l: any) => l.visible !== false && !l.locked && l.type === 'text');

    const patchMap: Record<string, any> = {};
    const fixedSummaries: string[] = [];
    let worstBefore = 21;
    let bestAfterMin = 21;

    for (const tl of textLayers as any[]) {
      const cx = (tl.x || 0) + (tl.width || 0) / 2;
      const cy = (tl.y || 0) + (tl.height || 0) / 2;
      const tlIdx = activeBoard.layers.findIndex((l: any) => l.id === tl.id);
      let surfaceHex = boardBg;
      for (let i = tlIdx - 1; i >= 0; i--) {
        const candidate: any = activeBoard.layers[i];
        if (
          shapes.includes(candidate) &&
          cx >= candidate.x &&
          cx <= candidate.x + candidate.width &&
          cy >= candidate.y &&
          cy <= candidate.y + (candidate.height || candidate.width)
        ) {
          surfaceHex = candidate.color;
          break;
        }
      }

      const currentColor = typeof tl.color === 'string' && tl.color.startsWith('#') ? tl.color : '#888888';
      const ratioBefore = computeWcagContrastRatio(currentColor, surfaceHex) ?? 1;
      if (ratioBefore < worstBefore) {
        worstBefore = ratioBefore;
      }

      if (ratioBefore < 4.5) {
        const lightRatio = computeWcagContrastRatio('#FAFAFA', surfaceHex) ?? 1;
        const darkRatio = computeWcagContrastRatio('#111113', surfaceHex) ?? 1;
        const bestHex = lightRatio >= darkRatio ? '#FAFAFA' : '#111113';
        const ratioAfter = Math.max(lightRatio, darkRatio);
        if (ratioAfter < bestAfterMin) {
          bestAfterMin = ratioAfter;
        }
        patchMap[tl.id] = { color: bestHex };
        fixedSummaries.push(`"${tl.name || 'Text'}" (${ratioBefore.toFixed(2)}:1 -> ${ratioAfter.toFixed(2)}:1)`);
      } else if (ratioBefore < bestAfterMin) {
        bestAfterMin = ratioBefore;
      }
    }

    if (fixedSummaries.length > 0) {
      curStateBefore.saveToHistory?.();
      curStateBefore.updateLayers?.(patchMap);
      curStateBefore.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: `Automatic WCAG contrast check (local rule-based, 0 credits, no model call) repaired ${fixedSummaries.length} low-contrast text layer${
          fixedSummaries.length === 1 ? '' : 's'
        } (min contrast ${worstBefore.toFixed(2)}:1 -> ${bestAfterMin.toFixed(2)}:1): ${fixedSummaries
          .slice(0, 4)
          .join(', ')}. Press Ctrl+Z to revert.`,
        timestamp: Date.now(),
        didMutate: true,
      });
    } else {
      curStateBefore.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: `Automatic WCAG contrast check passed (local rule-based, 0 credits, no model call): all ${textLayers.length} visible text layers meet WCAG AA with a minimum contrast ratio of ${worstBefore.toFixed(
          2
        )}:1.`,
        timestamp: Date.now(),
        didMutate: false,
      });
    }
    return;
  }

  await get().analyzeDesignEnhanced();
  const curState = get();
  const curBoard = getActiveArtboard(curState);
  const bk = getActiveBrandKit(curState);
  if (curBoard && bk && auditArtboardAgainstBrandKit(curBoard, bk).violations.length > 0) {
    curState.runBrandGuardrailA2UIAudit();
  }
}
