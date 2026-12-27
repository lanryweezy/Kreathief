import type { Artboard, CubicBezierTuple, Layer, ShapeLayer, TextLayer } from '../types';
import { getArtboardMotionDuration } from '../utils/motion/motionEngine';

/**
 * Open Interactive Runtime Exporter — Bodymovin / Lottie JSON (5.12.1) & Interactive HTML Embed
 * Pure zero-dependency serializer so product teams can ship Kreathief motion to web, iOS, and Android.
 */

export interface LottieExportOptions {
  fps?: number;
  durationSec?: number;
  name?: string;
}

interface LottieKeyframe<T> {
  t: number;
  s: T;
  o?: { x: number[]; y: number[] };
  i?: { x: number[]; y: number[] };
}

function hexToLottieRgba(hex: string | undefined, fallback: [number, number, number, number] = [1, 1, 1, 1]): number[] {
  if (!hex || typeof hex !== 'string') {
    return fallback;
  }
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255, 1];
    }
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255, 1];
    }
  }
  return fallback;
}

function easingToBezierTuple(easing?: string, custom?: CubicBezierTuple): CubicBezierTuple {
  if (custom) {
    return [Math.max(0, Math.min(1, custom[0])), custom[1], Math.max(0, Math.min(1, custom[2])), custom[3]];
  }
  switch (easing) {
    case 'linear':
      return [0, 0, 1, 1];
    case 'ease-in':
      return [0.32, 0, 0.67, 0];
    case 'ease-in-out':
      return [0.65, 0, 0.35, 1];
    case 'expo-out':
      return [0.16, 1, 0.3, 1];
    case 'back-out':
    case 'spring':
    case 'elastic':
    case 'bounce':
      return [0.34, 1.56, 0.64, 1];
    default:
      return [0.33, 1, 0.68, 1];
  }
}

function makeAnimatedProp<T>(
  startFrame: number,
  endFrame: number,
  startVal: T,
  endVal: T,
  bezier: CubicBezierTuple
): { a: 1; k: Array<LottieKeyframe<T>> } {
  const [x1, y1, x2, y2] = bezier;
  return {
    a: 1,
    k: [
      {
        t: Math.round(startFrame),
        s: startVal,
        o: { x: [x1], y: [y1] },
        i: { x: [x2], y: [y2] },
      },
      {
        t: Math.round(endFrame),
        s: endVal,
      },
    ],
  };
}

function buildLayerTransform(layer: Layer, fps: number, totalFrames: number) {
  const cx = (layer.x || 0) + (layer.width || 0) / 2;
  const cy = (layer.y || 0) + (layer.height || 0) / 2;
  const baseOpacity = Math.round(((layer.opacity ?? 1) as number) * 100);
  const baseRot = layer.rotation || 0;
  const anim = layer.animation;
  const bezier = easingToBezierTuple(anim?.easing, anim?.cubicBezier);

  const startF = Math.max(0, Math.round((anim?.delay || 0) * fps));
  const endF = Math.min(
    totalFrames,
    Math.max(startF + 1, Math.round(((anim?.delay || 0) + (anim?.duration || 0.6)) * fps))
  );

  let p: Record<string, unknown> = { a: 0, k: [cx, cy, 0] };
  let s: Record<string, unknown> = { a: 0, k: [100, 100, 100] };
  let r: Record<string, unknown> = { a: 0, k: baseRot };
  let o: Record<string, unknown> = { a: 0, k: baseOpacity };

  if (anim?.type === 'fade') {
    o = makeAnimatedProp(startF, endF, [0], [baseOpacity], bezier);
  } else if (anim?.type === 'slide') {
    const dist = 120 * (anim.intensity ?? 1);
    const sx = anim.direction === 'left' ? cx + dist : anim.direction === 'right' ? cx - dist : cx;
    const sy = anim.direction === 'up' ? cy + dist : anim.direction === 'down' ? cy - dist : cy;
    p = makeAnimatedProp(startF, endF, [sx, sy, 0], [cx, cy, 0], bezier);
    o = makeAnimatedProp(startF, endF, [0], [baseOpacity], bezier);
  } else if (anim?.type === 'zoom' || anim?.type === 'bounce') {
    s = makeAnimatedProp(startF, endF, [40, 40, 100], [100, 100, 100], bezier);
    o = makeAnimatedProp(startF, endF, [0], [baseOpacity], bezier);
  } else if (anim?.type === 'rotate') {
    r = makeAnimatedProp(startF, endF, [baseRot - 45], [baseRot], bezier);
    o = makeAnimatedProp(startF, endF, [0], [baseOpacity], bezier);
  }

  // Per-property precision keyframes override preset curves when present
  if (anim?.keyframes && anim.keyframes.length > 0) {
    for (const track of anim.keyframes) {
      if (!track.keyframes || track.keyframes.length < 2) {
        continue;
      }
      const sorted = [...track.keyframes].sort((a, b) => a.time - b.time);
      const frames: Array<LottieKeyframe<number[]>> = sorted.map((kf, idx) => {
        const isLast = idx === sorted.length - 1;
        const tup = easingToBezierTuple(anim.easing, kf.cubicBezier || anim.cubicBezier);
        const mapped =
          track.property === 'opacity'
            ? [Math.round(kf.value * 100)]
            : track.property === 'scaleX' || track.property === 'scaleY'
              ? [Math.round(kf.value * 100), Math.round(kf.value * 100), 100]
              : track.property === 'x'
                ? [cx + kf.value, cy, 0]
                : track.property === 'y'
                  ? [cx, cy + kf.value, 0]
                  : [kf.value];
        return isLast
          ? { t: Math.round(kf.time * fps), s: mapped }
          : {
              t: Math.round(kf.time * fps),
              s: mapped,
              o: { x: [tup[0]], y: [tup[1]] },
              i: { x: [tup[2]], y: [tup[3]] },
            };
      });
      if (track.property === 'opacity') {
        o = { a: 1, k: frames };
      } else if (track.property === 'rotation') {
        r = { a: 1, k: frames };
      } else if (track.property === 'scaleX' || track.property === 'scaleY') {
        s = { a: 1, k: frames };
      } else if (track.property === 'x' || track.property === 'y') {
        p = { a: 1, k: frames };
      }
    }
  }

  return {
    o,
    r,
    p,
    a: { a: 0, k: [(layer.width || 0) / 2, (layer.height || 0) / 2, 0] },
    s,
  };
}

export function exportArtboardToLottieJson(
  artboard: Artboard,
  options: LottieExportOptions = {}
): Record<string, unknown> {
  const fps = Math.max(12, Math.min(60, Math.round(options.fps || 30)));
  const visibleLayers = (artboard.layers || []).filter((l) => l && l.visible !== false);
  const durationSec = Math.max(
    1,
    options.durationSec || artboard.motionSettings?.duration || getArtboardMotionDuration(visibleLayers, 5)
  );
  const totalFrames = Math.round(durationSec * fps);

  // Assign stable 1-based Lottie layer indices for null/layer parenting
  const layerIndexById = new Map<string, number>();
  visibleLayers.forEach((layer, idx) => {
    layerIndexById.set(layer.id, idx + 1);
  });

  const lottieLayers: Array<Record<string, unknown>> = [...visibleLayers].reverse().map((layer) => {
    const ind = layerIndexById.get(layer.id)!;
    const parentId = layer.animation?.parentLayerId;
    const parentInd = parentId && parentId !== layer.id ? layerIndexById.get(parentId) : undefined;
    const ks = buildLayerTransform(layer, fps, totalFrames);
    const base = {
      ddd: 0,
      ind,
      nm: layer.name || layer.type,
      sr: 1,
      ks,
      ao: 0,
      ip: 0,
      op: totalFrames,
      st: 0,
      bm: 0,
      ...(parentInd ? { parent: parentInd } : {}),
    };

    if (layer.type === 'text') {
      const tLayer = layer as TextLayer;
      const color = hexToLottieRgba(typeof tLayer.color === 'string' ? tLayer.color : '#ffffff');
      return {
        ...base,
        ty: 5,
        t: {
          d: {
            k: [
              {
                s: {
                  s: tLayer.fontSize || 48,
                  f: tLayer.fontFamily || 'Inter',
                  t: tLayer.text || '',
                  j: tLayer.textAlign === 'center' ? 2 : tLayer.textAlign === 'right' ? 1 : 0,
                  tr: Math.round((tLayer.letterSpacing || 0) * 10),
                  lh: Math.round((tLayer.fontSize || 48) * (tLayer.lineHeight || 1.2)),
                  fc: color.slice(0, 3),
                },
                t: 0,
              },
            ],
          },
          p: {},
          m: { g: 1, a: { a: 0, k: [0, 0] } },
          a: [],
        },
      };
    }

    const sLayer = layer as ShapeLayer;
    const fillHex = typeof sLayer.color === 'string' ? sLayer.color : '#18181b';
    const w = layer.width || 100;
    const h = layer.height || 100;
    const items: Array<Record<string, unknown>> = [];

    if (layer.type === 'circle') {
      items.push({
        ty: 'el',
        d: 1,
        s: { a: 0, k: [w, h] },
        p: { a: 0, k: [w / 2, h / 2] },
        nm: 'Ellipse',
      });
    } else {
      items.push({
        ty: 'rc',
        d: 1,
        s: { a: 0, k: [w, h] },
        p: { a: 0, k: [w / 2, h / 2] },
        r: { a: 0, k: (sLayer.cornerRadius as number) || 0 },
        nm: 'Rectangle',
      });
    }

    if (layer.animation?.trimPath?.enabled) {
      const tp = layer.animation.trimPath;
      items.push({
        ty: 'tm',
        s: { a: 0, k: tp.start },
        e: { a: 0, k: tp.end },
        o: { a: 0, k: tp.offset || 0 },
        m: 1,
        nm: 'Trim Paths',
      });
    }

    if (sLayer.stroke && typeof sLayer.stroke === 'object' && sLayer.stroke.width > 0) {
      items.push({
        ty: 'st',
        c: { a: 0, k: hexToLottieRgba(sLayer.stroke.color, [1, 1, 1, 1]) },
        o: { a: 0, k: 100 },
        w: { a: 0, k: sLayer.stroke.width },
        lc: 2,
        lj: 2,
        nm: 'Stroke',
      });
    }

    items.push({
      ty: 'fl',
      c: { a: 0, k: hexToLottieRgba(fillHex, [0.1, 0.1, 0.12, 1]) },
      o: { a: 0, k: 100 },
      r: 1,
      nm: 'Fill',
    });

    items.push({
      ty: 'tr',
      p: { a: 0, k: [0, 0] },
      a: { a: 0, k: [0, 0] },
      s: { a: 0, k: [100, 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
      nm: 'Transform',
    });

    return {
      ...base,
      ty: 4,
      shapes: [
        {
          ty: 'gr',
          it: items,
          nm: layer.name || 'Shape Group',
        },
      ],
    };
  });

  // Include artboard background as bottom solid layer
  const bgHex = artboard.backgroundColor || '#09090b';
  lottieLayers.push({
    ddd: 0,
    ind: visibleLayers.length + 1,
    ty: 1,
    nm: 'Background',
    sr: 1,
    ks: {
      o: { a: 0, k: 100 },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [artboard.width / 2, artboard.height / 2, 0] },
      a: { a: 0, k: [artboard.width / 2, artboard.height / 2, 0] },
      s: { a: 0, k: [100, 100, 100] },
    },
    sw: artboard.width || 1080,
    sh: artboard.height || 1080,
    sc: bgHex,
    ao: 0,
    ip: 0,
    op: totalFrames,
    st: 0,
    bm: 0,
  });

  return {
    v: '5.12.1',
    fr: fps,
    ip: 0,
    op: totalFrames,
    w: artboard.width || 1080,
    h: artboard.height || 1080,
    nm: options.name || artboard.name || 'Kreathief Motion',
    ddd: 0,
    assets: [],
    layers: lottieLayers,
  };
}

/**
 * Exports a self-contained interactive HTML5 embed wrapping the Lottie JSON payload
 * with play/pause, speed, loop, and scrub controls for product landing pages and docs.
 */
export function exportArtboardToLottieEmbedHtml(artboard: Artboard, options: LottieExportOptions = {}): string {
  const payload = exportArtboardToLottieJson(artboard, options);
  const title = String(options.name || artboard.name || 'Kreathief Motion')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const jsonSafe = JSON.stringify(payload).replace(/<\/script>/gi, '<\\/script>');
  const w = artboard.width || 1080;
  const h = artboard.height || 1080;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #09090b; color: #f4f4f5; font-family: system-ui, -apple-system, sans-serif; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; }
    #stage { width: min(92vw, 720px); aspect-ratio: ${w} / ${h}; background: ${artboard.backgroundColor || '#09090b'}; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; overflow: hidden; }
    .controls { display: flex; align-items: center; gap: 10px; background: #18181b; border: 1px solid rgba(255,255,255,0.08); padding: 8px 12px; border-radius: 10px; }
    button, select { background: #27272a; color: #f4f4f5; border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
    input[type="range"] { width: 160px; accent-color: #f4f4f5; }
  </style>
</head>
<body>
  <div id="stage"></div>
  <div class="controls">
    <button id="toggle" type="button">Pause</button>
    <input id="scrub" type="range" min="0" max="100" value="0" />
    <select id="speed">
      <option value="0.5">0.5x</option>
      <option value="1" selected>1x</option>
      <option value="1.5">1.5x</option>
      <option value="2">2x</option>
    </select>
  </div>
  <script id="lottie-data" type="application/json">${jsonSafe}</script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js"></script>
  <script>
    const data = JSON.parse(document.getElementById('lottie-data').textContent);
    const anim = window.lottie.loadAnimation({
      container: document.getElementById('stage'),
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: data
    });
    const toggle = document.getElementById('toggle');
    const scrub = document.getElementById('scrub');
    const speed = document.getElementById('speed');
    let playing = true;
    toggle.addEventListener('click', () => {
      playing = !playing;
      if (playing) anim.play(); else anim.pause();
      toggle.textContent = playing ? 'Pause' : 'Play';
    });
    speed.addEventListener('change', () => anim.setSpeed(Number(speed.value)));
    scrub.addEventListener('input', () => {
      const frame = (Number(scrub.value) / 100) * Math.max(1, anim.totalFrames - 1);
      anim.goToAndStop(frame, true);
      playing = false;
      toggle.textContent = 'Play';
    });
    anim.addEventListener('enterFrame', () => {
      if (anim.totalFrames > 1) scrub.value = String(Math.round((anim.currentFrame / (anim.totalFrames - 1)) * 100));
    });
  </script>
</body>
</html>`;
}
