import { v4 as uuidv4 } from '../../../utils/uuid';
import type { ChatMessage, SpatialPin } from '../../../types';
import { tidyUpLayers } from '../../../utils/layoutUtils';
import { buildLivePropertyA2UISurface, type A2UISurface } from '../../../services/a2uiProtocol';
import {
  getActiveArtboard,
  getActiveBrandKit,
  resolveTargetLayerForCopilot,
  type UnifiedStoreGet,
  type UnifiedStoreSet,
} from './sharedHelpers';

/**
 * Route Handler: `copilot_mutation`
 * Executes local 1-click grid Tidy Up or delegates targeted layer mutations to
 * the conversational copilot, then surfaces live property sliders for the edited layer.
 */
export async function handleCopilotMutationRoute(params: {
  trimmed: string;
  now: number;
  overridePin?: SpatialPin | null;
  get: UnifiedStoreGet;
  set: UnifiedStoreSet;
  upsertActiveSurface: (surface: A2UISurface, replaceKind?: A2UISurface['kind']) => void;
}): Promise<void> {
  const { trimmed, now, overridePin, get, set, upsertActiveSurface } = params;
  const wantsTidyUp =
    /\b(tidy\s*up|clean\s*up\s*(?:the\s*)?spacing|align\s+and\s+distribute|auto-align\s+layers|fix\s+layer\s+spacing)\b/i.test(
      trimmed
    );

  if (wantsTidyUp) {
    const curState = get();
    curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
    const board = getActiveArtboard(curState);
    const boardLayers = Array.isArray(board?.layers) ? board.layers : [];
    const selectedIds = new Set(curState.selectedLayerIds || []);
    const selectedTargets = boardLayers.filter((l: any) => selectedIds.has(l.id) && !l.locked);
    const fallbackTargets = boardLayers.filter(
      (l: any) => l.visible !== false && !l.locked && !/\b(bg|background|backdrop|canvas)\b/i.test(l.name || '')
    );
    const targets = selectedTargets.length >= 3 ? selectedTargets : fallbackTargets;

    if (targets.length >= 3) {
      const updatesArr = tidyUpLayers(targets);
      const patchMap: Record<string, any> = {};
      updatesArr.forEach((u) => {
        patchMap[u.id] = u.changes;
      });
      curState.saveToHistory?.();
      curState.updateLayers?.(patchMap);
      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: `Automatic grid tidy-up (local rule-based, 0 credits, no model call) aligned and distributed ${targets.length} layers on the active artboard. Press Ctrl+Z or click Undo if you want to revert.`,
        timestamp: Date.now(),
        didMutate: true,
      });
    } else {
      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: 'Select or add at least 3 unlocked layers on the active artboard to run 1-click Tidy Up spacing.',
        timestamp: Date.now(),
        didMutate: false,
      });
    }
    return;
  }

  await get().sendMessage(trimmed, overridePin);
  const afterState = get();
  const hist = afterState.conversationHistory || [];
  const latestMsg = hist[hist.length - 1];
  if (latestMsg && latestMsg.role === 'assistant' && latestMsg.didMutate && !latestMsg.a2uiSurface) {
    const targetLayer = resolveTargetLayerForCopilot(afterState, trimmed);
    if (targetLayer) {
      const curBoard = getActiveArtboard(afterState);
      const propSurface = buildLivePropertyA2UISurface({
        layer: targetLayer,
        artboardBackgroundColor: curBoard?.backgroundColor,
        brandKit: getActiveBrandKit(afterState),
      });
      upsertActiveSurface(propSurface, 'live_properties');
      set((s: any) => ({
        conversationHistory: (s.conversationHistory || []).map((m: ChatMessage) =>
          m.id === latestMsg.id ? { ...m, a2uiSurface: propSurface } : m
        ),
      }));
    }
  }
}
