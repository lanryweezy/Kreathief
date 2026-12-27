/**
 * artboardTransitions.ts
 * Ported & Engineered from TIMEFRAME- `components/TransitionLibrary.tsx`
 *
 * Deterministic Canvas2D renderers for 19 cinematic multi-artboard transitions
 * used inside `exportSlideshowToVideo()` for CapCut-grade multi-scene MP4 Reels.
 */

export type ArtboardTransitionId =
  | 'crossfade'
  | 'dip-black'
  | 'dip-white'
  | 'wipe-left'
  | 'wipe-right'
  | 'wipe-up'
  | 'wipe-down'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'zoom-in'
  | 'zoom-out'
  | 'rotate-cw'
  | 'rotate-ccw'
  | 'blur-dissolve'
  | 'flash-cut'
  | 'iris-circle'
  | 'split-curtain';

export const ARTBOARD_TRANSITION_OPTIONS: ReadonlyArray<{ id: ArtboardTransitionId; label: string }> = [
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'dip-black', label: 'Dip to Black' },
  { id: 'dip-white', label: 'Dip to White' },
  { id: 'wipe-left', label: 'Wipe Left' },
  { id: 'wipe-right', label: 'Wipe Right' },
  { id: 'wipe-up', label: 'Wipe Up' },
  { id: 'wipe-down', label: 'Wipe Down' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'rotate-cw', label: 'Rotate CW' },
  { id: 'rotate-ccw', label: 'Rotate CCW' },
  { id: 'blur-dissolve', label: 'Blur Dissolve' },
  { id: 'flash-cut', label: 'Flash Cut' },
  { id: 'iris-circle', label: 'Iris Circle' },
  { id: 'split-curtain', label: 'Split Curtain' },
];

/**
 * Renders a deterministic transition composite between `ctx` (already holding `from` frame)
 * and `incomingCanvas` (holding the live `to` frame) at eased progress `t` in [0, 1].
 */
export function renderArtboardTransition(
  ctx: CanvasRenderingContext2D,
  incomingCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  rawT: number,
  transition: ArtboardTransitionId = 'crossfade'
): void {
  const t = Math.max(0, Math.min(1, rawT));
  ctx.save();

  switch (transition) {
    case 'dip-black':
    case 'dip-white': {
      const fill = transition === 'dip-white' ? '#FFFFFF' : '#000000';
      if (t < 0.5) {
        ctx.globalAlpha = t * 2;
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.drawImage(incomingCanvas, 0, 0, width, height);
        ctx.globalAlpha = (1 - t) * 2;
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, width, height);
      }
      break;
    }

    case 'flash-cut': {
      if (t >= 0.5) {
        ctx.drawImage(incomingCanvas, 0, 0, width, height);
      }
      const flashAlpha = 1 - Math.abs(t - 0.5) * 2;
      ctx.globalAlpha = Math.pow(flashAlpha, 1.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case 'wipe-left':
      ctx.beginPath();
      ctx.rect(width * (1 - t), 0, width * t, height);
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0, width, height);
      break;

    case 'wipe-right':
      ctx.beginPath();
      ctx.rect(0, 0, width * t, height);
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0, width, height);
      break;

    case 'wipe-up':
      ctx.beginPath();
      ctx.rect(0, height * (1 - t), width, height * t);
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0, width, height);
      break;

    case 'wipe-down':
      ctx.beginPath();
      ctx.rect(0, 0, width, height * t);
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0, width, height);
      break;

    case 'slide-left':
      ctx.drawImage(incomingCanvas, width * (1 - t), 0, width, height);
      break;

    case 'slide-right':
      ctx.drawImage(incomingCanvas, -width * (1 - t), 0, width, height);
      break;

    case 'slide-up':
      ctx.drawImage(incomingCanvas, 0, height * (1 - t), width, height);
      break;

    case 'slide-down':
      ctx.drawImage(incomingCanvas, 0, -height * (1 - t), width, height);
      break;

    case 'zoom-in': {
      const scale = 1.35 - 0.35 * t;
      ctx.globalAlpha = t;
      ctx.translate(width / 2, height / 2);
      ctx.scale(scale, scale);
      ctx.drawImage(incomingCanvas, -width / 2, -height / 2, width, height);
      break;
    }

    case 'zoom-out': {
      const scale = 0.72 + 0.28 * t;
      ctx.globalAlpha = t;
      ctx.translate(width / 2, height / 2);
      ctx.scale(scale, scale);
      ctx.drawImage(incomingCanvas, -width / 2, -height / 2, width, height);
      break;
    }

    case 'rotate-cw':
    case 'rotate-ccw': {
      const dir = transition === 'rotate-cw' ? 1 : -1;
      const angle = dir * (1 - t) * (Math.PI / 6);
      const scale = 1.15 - 0.15 * t;
      ctx.globalAlpha = t;
      ctx.translate(width / 2, height / 2);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.drawImage(incomingCanvas, -width / 2, -height / 2, width, height);
      break;
    }

    case 'blur-dissolve': {
      const blurPx = (1 - t) * 14;
      // Overscan beyond the full 3-sigma Gaussian blur tail so dark/transparent borders never bleed inward
      const marginPx = blurPx * 3.2;
      const edgeOverscan = Math.max(1 + (marginPx * 2) / Math.max(1, width), 1 + (marginPx * 2) / Math.max(1, height));
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      ctx.globalAlpha = t;
      if ('filter' in ctx && blurPx > 0.4) {
        ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
      }
      ctx.translate(width / 2, height / 2);
      ctx.scale(edgeOverscan, edgeOverscan);
      ctx.drawImage(incomingCanvas, -width / 2, -height / 2, width, height);
      break;
    }

    case 'iris-circle': {
      const maxR = Math.hypot(width, height) * 0.52;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, Math.max(0.5, maxR * t), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0, width, height);
      break;
    }

    case 'split-curtain': {
      const halfW = (width / 2) * t;
      ctx.beginPath();
      ctx.rect(width / 2 - halfW, 0, halfW * 2, height);
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0, width, height);
      break;
    }

    case 'crossfade':
    default:
      ctx.globalAlpha = t;
      ctx.drawImage(incomingCanvas, 0, 0, width, height);
      break;
  }

  ctx.restore();
}
