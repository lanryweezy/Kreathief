import type { StoreState } from '../../useStore';
import { computeDefaultChromePadding, computeFitRectViewport } from '../../../utils/viewportZoom';
import { recordLatestGenerationOutcome } from '../../../services/aiDirector/onlineEvalTelemetry';

export type UnifiedStoreSet = (partial: Partial<StoreState> | ((state: StoreState) => Partial<StoreState>)) => void;
export type UnifiedStoreGet = () => StoreState;

export function getActiveBrandKit(state: StoreState) {
  if (!state.activeBrandKitId || state.useBrandInPrompts === false) {
    return null;
  }
  return (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || null;
}

export function getActiveArtboard(state: StoreState) {
  return (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0] || null;
}

export function resolveSurfaceFxPatch(fxId: string): Record<string, any> {
  switch (fxId) {
    case 'liquid-chrome':
      return {
        metallicFinish: { enabled: true, style: 'silver', shine: 0.9 },
        gradient: { enabled: true, type: 'linear', angle: 135, colors: ['#F8FAFC', '#94A3B8', '#E2E8F0', '#475569'] },
        shadow: { color: 'rgba(0,0,0,0.55)', blur: 18, offsetX: 0, offsetY: 6 },
      };
    case 'gold-chrome':
      return {
        color: '#FDE047',
        metallicFinish: { enabled: true, style: 'gold', shine: 0.92 },
        gradient: { enabled: true, type: 'linear', angle: 135, colors: ['#FEF08A', '#D4AF37', '#FDE68A', '#854D0E'] },
        shadow: { color: 'rgba(133,77,14,0.5)', blur: 16, offsetX: 0, offsetY: 5 },
      };
    case 'neon-glow':
      return {
        color: '#38BDF8',
        metallicFinish: undefined,
        gradient: undefined,
        shadow: { color: 'rgba(56,189,248,0.85)', blur: 24, offsetX: 0, offsetY: 0 },
        stroke: { enabled: true, color: '#E0F2FE', width: 1 },
      };
    case 'hard-shadow':
      return {
        metallicFinish: undefined,
        shadow: { color: 'rgba(0,0,0,0.85)', blur: 0, offsetX: 6, offsetY: 6 },
      };
    case 'flat':
    default:
      return {
        metallicFinish: undefined,
        gradient: undefined,
        shadow: undefined,
      };
  }
}

export function triggerBrowserBlobDownload(blob: Blob, filename: string) {
  recordLatestGenerationOutcome('exported');
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const dlUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
}

export function repairPrintPreflightBoard(artboard: any) {
  const w = artboard.width || 1080;
  const h = artboard.height || 1080;
  let repairedCount = 0;

  const layers = (artboard.layers || []).map((layer: any) => {
    let next = layer;
    if (layer.type === 'text' && (layer.fontSize || 16) < 12) {
      next = { ...next, fontSize: 14 };
      repairedCount++;
    }
    const lw = next.width || 0;
    const lh = next.height || 0;
    if (lw > 0 && lh > 0) {
      const ix = Math.max(0, Math.min((next.x || 0) + lw, w) - Math.max(next.x || 0, 0));
      const iy = Math.max(0, Math.min((next.y || 0) + lh, h) - Math.max(next.y || 0, 0));
      if ((ix * iy) / (lw * lh) < 0.5) {
        const clampedX = Math.max(24, Math.min(Math.max(24, w - lw - 24), next.x || 0));
        const clampedY = Math.max(24, Math.min(Math.max(24, h - lh - 24), next.y || 0));
        next = { ...next, x: clampedX, y: clampedY };
        repairedCount++;
      }
    }
    return next;
  });

  return { artboard: { ...artboard, layers }, repairedCount };
}

export function resolveTargetLayerForCopilot(state: StoreState, prompt: string) {
  const board = getActiveArtboard(state);
  if (!board || !Array.isArray(board.layers) || board.layers.length === 0) {
    return null;
  }
  const selectedId = state.selectedLayerIds?.[0];
  if (selectedId) {
    const found = board.layers.find((l: any) => l.id === selectedId);
    if (found) {
      return found;
    }
  }
  const textLayers = board.layers.filter((l: any) => l.type === 'text');
  if (
    textLayers.length > 0 &&
    /\b(headline|title|heading|subhead|text|font|copy|pop|contrast|spacing|word|tagline)\b/i.test(prompt)
  ) {
    return textLayers.reduce((best: any, cur: any) => ((cur.fontSize || 0) > (best.fontSize || 0) ? cur : best));
  }
  return textLayers[0] || board.layers[board.layers.length - 1] || null;
}

export function fitArtboardInViewport(get: UnifiedStoreGet, firstBoard: any) {
  if (!firstBoard || typeof requestAnimationFrame !== 'function' || typeof document === 'undefined') {
    return;
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const stageParent = document.querySelector('[data-testid="canvas-stage"]')?.parentElement;
      if (!stageParent) {
        return;
      }
      const vw = stageParent.clientWidth || window.innerWidth;
      const vh = stageParent.clientHeight || window.innerHeight;
      const { padX, padY } = computeDefaultChromePadding(vw, vh, true);
      const { zoom: fitZoom, pan } = computeFitRectViewport(
        { x: firstBoard.x, y: firstBoard.y, width: firstBoard.width, height: firstBoard.height },
        vw,
        vh,
        padX,
        padY,
        0.1,
        1
      );
      const liveState = get();
      liveState.setZoom?.(fitZoom);
      liveState.setPanOffset?.(pan);
    });
  });
}
