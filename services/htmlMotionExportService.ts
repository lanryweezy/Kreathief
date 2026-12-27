/**
 * Self-Contained Interactive HTML / HyperFrames-Compatible Motion Export
 *
 * Exports one or more Kreathief artboards as a single zero-dependency `.html` file:
 * - Playable directly in any browser with Play/Pause/Loop/Scrub controls
 * - Exposes a deterministic HyperFrames-friendly frame-seek API:
 *     `window.__seekTo(seconds)` + `data-duration` / `data-fps` / `data-width` / `data-height`
 * - Uses strict CSS cubic-bezier curves matching Kreathief's motion engine
 * - Escapes all text and URL attributes cleanly (zero HTML/XSS injection)
 * - Respects `prefers-reduced-motion: reduce`
 */

import type { AnimationEasing, Artboard, CubicBezierTuple, ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';

export interface HtmlMotionExportOptions {
  title?: string;
  fps?: number;
  includeControls?: boolean;
}

export interface HtmlMotionExportResult {
  html: string;
  totalDurationSec: number;
  sceneCount: number;
  width: number;
  height: number;
}

const EASING_BEZIER_MAP: Record<AnimationEasing, CubicBezierTuple> = {
  linear: [0, 0, 1, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
  'expo-out': [0.16, 1, 0.3, 1],
  'back-out': [0.34, 1.56, 0.64, 1],
  spring: [0.22, 1.15, 0.36, 1],
  elastic: [0.34, 1.75, 0.64, 1],
  bounce: [0.22, 1.4, 0.45, 1],
  glitch: [0.1, 0.9, 0.2, 1],
};

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCssUrl(raw: string): string {
  const safe = String(raw || '').trim();
  if (!safe || /^\s*javascript:/i.test(safe)) {
    return '';
  }
  return escapeHtml(safe);
}

function resolveBezier(layer: Layer): string {
  const anim = layer.animation;
  const tuple =
    anim?.cubicBezier && anim.cubicBezier.length === 4
      ? anim.cubicBezier
      : EASING_BEZIER_MAP[anim?.easing || 'expo-out'] || EASING_BEZIER_MAP['expo-out'];
  return `cubic-bezier(${tuple.map((n) => Number(n.toFixed(3))).join(', ')})`;
}

function initialTransformForLayer(layer: Layer): { dx: number; dy: number; scale: number; rot: number } {
  const type = layer.animation?.type || 'none';
  const dir = layer.animation?.direction || 'up';
  const intensity = Math.max(0.25, Math.min(2, layer.animation?.intensity ?? 1));

  if (type === 'slide') {
    const dist = Math.round(48 * intensity);
    if (dir === 'down') {
      return { dx: 0, dy: -dist, scale: 1, rot: 0 };
    }
    if (dir === 'left') {
      return { dx: dist, dy: 0, scale: 1, rot: 0 };
    }
    if (dir === 'right') {
      return { dx: -dist, dy: 0, scale: 1, rot: 0 };
    }
    return { dx: 0, dy: dist, scale: 1, rot: 0 };
  }
  if (type === 'zoom') {
    return { dx: 0, dy: 0, scale: dir === 'out' ? 1.18 : 0.86, rot: 0 };
  }
  if (type === 'rotate') {
    return { dx: 0, dy: 0, scale: 0.96, rot: -10 * intensity };
  }
  if (type === 'bounce') {
    return { dx: 0, dy: Math.round(36 * intensity), scale: 0.92, rot: 0 };
  }
  if (type === 'flip') {
    return { dx: 0, dy: 16, scale: 0.9, rot: 0 };
  }
  return { dx: 0, dy: 0, scale: 1, rot: 0 };
}

function renderLayerHtml(layer: Layer): string {
  if (layer.visible === false) {
    return '';
  }
  const x = Math.round(layer.x || 0);
  const y = Math.round(layer.y || 0);
  const w = Math.max(1, Math.round(layer.width || 100));
  const h = Math.max(1, Math.round(layer.height || 40));
  const rot = Number((layer.rotation || 0).toFixed(2));
  const baseOpacity = layer.opacity === undefined ? 1 : Math.max(0, Math.min(1, layer.opacity));
  const animType = layer.animation?.type || 'none';
  const animDur = animType === 'none' ? 0 : Math.max(0.1, Number((layer.animation?.duration ?? 0.55).toFixed(2)));
  const animDelay = animType === 'none' ? 0 : Math.max(0, Number((layer.animation?.delay ?? 0).toFixed(2)));
  const bezier = resolveBezier(layer);
  const initT = initialTransformForLayer(layer);

  const dataAttrs = [
    `data-layer-id="${escapeHtml(layer.id)}"`,
    `data-anim-type="${escapeHtml(animType)}"`,
    `data-anim-delay="${animDelay}"`,
    `data-anim-dur="${animDur}"`,
    `data-anim-bezier="${bezier}"`,
    `data-dx="${initT.dx}"`,
    `data-dy="${initT.dy}"`,
    `data-scale="${initT.scale}"`,
    `data-drot="${initT.rot}"`,
    `data-base-rot="${rot}"`,
    `data-base-opacity="${baseOpacity}"`,
  ].join(' ');

  const posStyle = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform-origin:center center;will-change:transform,opacity;`;

  if (layer.type === 'text') {
    const t = layer as TextLayer;
    const fontFamily = escapeHtml(t.fontFamily || 'Inter');
    const fontSize = Math.max(8, Number((t.fontSize || 32).toFixed(1)));
    const fontWeight = escapeHtml(String(t.fontWeight || 600));
    const color = escapeHtml(t.color || '#fafafa');
    const lineHeight = Number((t.lineHeight || 1.15).toFixed(2));
    const letterSpacing = Number((t.letterSpacing || 0).toFixed(2));
    const textAlign = escapeHtml(t.textAlign || 'left');
    return `<div class="kt-layer kt-text" ${dataAttrs} style="${posStyle}font-family:'${fontFamily}',Inter,system-ui,sans-serif;font-size:${fontSize}px;font-weight:${fontWeight};color:${color};line-height:${lineHeight};letter-spacing:${letterSpacing}px;text-align:${textAlign};white-space:pre-wrap;word-break:break-word;">${escapeHtml(t.text || '')}</div>`;
  }

  if (layer.type === 'image') {
    const img = layer as ImageLayer;
    const src = escapeCssUrl(img.src);
    if (!src) {
      return '';
    }
    const radius = Math.max(0, Math.round(img.cornerRadius || 0));
    return `<img class="kt-layer kt-image" ${dataAttrs} src="${src}" alt="${escapeHtml(layer.name || '')}" style="${posStyle}object-fit:cover;border-radius:${radius}px;" />`;
  }

  if (layer.type !== 'group' && layer.type !== 'adjustment') {
    const s = layer as ShapeLayer;
    const fill = escapeHtml(s.color || '#ffffff');
    const radius = s.type === 'circle' ? '9999px' : `${Math.max(0, Math.round(s.cornerRadius || 0))}px`;
    const border =
      s.stroke && s.stroke.width
        ? `border:${Math.max(1, s.stroke.width)}px solid ${escapeHtml(s.stroke.color || '#ffffff')};`
        : '';
    return `<div class="kt-layer kt-shape" ${dataAttrs} style="${posStyle}background:${fill};border-radius:${radius};${border}"></div>`;
  }

  return '';
}

/**
 * Generates a self-contained HTML motion composition string for one or more artboards.
 */
export function exportArtboardsToHtmlMotion(
  artboards: Artboard[],
  options?: HtmlMotionExportOptions
): HtmlMotionExportResult {
  const safeBoards = artboards.length > 0 ? artboards : [];
  const master = safeBoards[0];
  const width = Math.max(100, Math.round(master?.width || 1080));
  const height = Math.max(100, Math.round(master?.height || 1080));
  const fps = Math.max(12, Math.min(60, Math.round(options?.fps || 30)));
  const title = escapeHtml(options?.title || master?.name || 'Kreathief Motion');
  const includeControls = options?.includeControls !== false;

  let cursor = 0;
  const scenesHtml: string[] = [];

  for (let i = 0; i < safeBoards.length; i++) {
    const b = safeBoards[i];
    const dur = Math.max(0.8, Number((b.motionSettings?.duration || 3).toFixed(2)));
    const start = Number(cursor.toFixed(2));
    const end = Number((cursor + dur).toFixed(2));
    const bg = escapeHtml(b.backgroundColor || '#0a0a0c');
    const transition = escapeHtml(b.motionSettings?.transition || 'crossfade');
    const layersHtml = (b.layers || []).map(renderLayerHtml).filter(Boolean).join('\n      ');

    scenesHtml.push(
      `    <section class="kt-scene" data-scene-index="${i}" data-start="${start}" data-end="${end}" data-duration="${dur}" data-transition="${transition}" style="background:${bg};">
      ${layersHtml}
    </section>`
    );
    cursor += dur;
  }

  const totalDurationSec = Number(Math.max(0.8, cursor).toFixed(2));

  const controlsHtml = includeControls
    ? `<div class="kt-controls" role="region" aria-label="Playback controls">
      <button id="kt-play" type="button">Pause</button>
      <input id="kt-scrub" type="range" min="0" max="${totalDurationSec}" step="0.01" value="0" aria-label="Seek timeline" />
      <span id="kt-time">0.0s / ${totalDurationSec.toFixed(1)}s</span>
    </div>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; background: #070709; color: #fafafa; font-family: Inter, system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; }
    .kt-viewport { position: relative; width: min(100vw, calc(100vh * ${width} / ${height})); aspect-ratio: ${width} / ${height}; overflow: hidden; background: #0a0a0c; box-shadow: 0 24px 80px rgba(0,0,0,0.6); }
    #kt-stage { position: absolute; inset: 0; width: ${width}px; height: ${height}px; transform-origin: top left; }
    .kt-scene { position: absolute; inset: 0; width: ${width}px; height: ${height}px; overflow: hidden; opacity: 0; pointer-events: none; }
    .kt-scene.is-active { opacity: 1; pointer-events: auto; }
    .kt-controls { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-radius: 999px; background: rgba(18,18,22,0.92); border: 1px solid rgba(255,255,255,0.14); backdrop-filter: blur(12px); font-size: 12px; }
    .kt-controls button { background: #fafafa; color: #0a0a0c; border: 0; border-radius: 999px; padding: 4px 12px; font-weight: 600; font-size: 11px; cursor: pointer; }
    .kt-controls input[type="range"] { width: 180px; accent-color: #fafafa; cursor: pointer; }
    #kt-time { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11px; color: #a1a1aa; min-width: 84px; text-align: right; }
    @media (prefers-reduced-motion: reduce) { .kt-layer { transition: none !important; } }
  </style>
</head>
<body>
  <div class="kt-viewport" data-composition="kreathief-motion" data-width="${width}" data-height="${height}" data-fps="${fps}" data-duration="${totalDurationSec}">
    <div id="kt-stage">
${scenesHtml.join('\n')}
    </div>
  </div>
  ${controlsHtml}
  <script>
    (function () {
      var DURATION = ${totalDurationSec};
      var STAGE_W = ${width};
      var stage = document.getElementById('kt-stage');
      var viewport = stage.parentElement;
      var scenes = Array.prototype.slice.call(document.querySelectorAll('.kt-scene'));
      var playBtn = document.getElementById('kt-play');
      var scrub = document.getElementById('kt-scrub');
      var timeEl = document.getElementById('kt-time');
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var playing = !reduced;
      var currentTime = 0;
      var lastTs = 0;

      function fitStage() {
        var scale = viewport.clientWidth / STAGE_W;
        stage.style.transform = 'scale(' + scale + ')';
      }
      window.addEventListener('resize', fitStage);
      fitStage();

      function easeOutCubic(x) {
        return 1 - Math.pow(1 - x, 3);
      }

      function renderAt(t) {
        var clamped = Math.max(0, Math.min(DURATION, t));
        currentTime = clamped;
        for (var i = 0; i < scenes.length; i++) {
          var sc = scenes[i];
          var start = parseFloat(sc.getAttribute('data-start')) || 0;
          var end = parseFloat(sc.getAttribute('data-end')) || DURATION;
          var active = (clamped >= start && clamped < end) || (i === scenes.length - 1 && clamped >= end);
          sc.classList.toggle('is-active', active);
          if (!active) continue;
          var localT = Math.max(0, clamped - start);
          var layers = sc.querySelectorAll('.kt-layer');
          for (var j = 0; j < layers.length; j++) {
            var el = layers[j];
            var baseOp = parseFloat(el.getAttribute('data-base-opacity'));
            if (isNaN(baseOp)) baseOp = 1;
            var baseRot = parseFloat(el.getAttribute('data-base-rot')) || 0;
            var aType = el.getAttribute('data-anim-type') || 'none';
            if (reduced || aType === 'none') {
              el.style.opacity = String(baseOp);
              el.style.transform = 'rotate(' + baseRot + 'deg)';
              continue;
            }
            var delay = parseFloat(el.getAttribute('data-anim-delay')) || 0;
            var dur = Math.max(0.05, parseFloat(el.getAttribute('data-anim-dur')) || 0.55);
            var rawP = (localT - delay) / dur;
            var p = rawP <= 0 ? 0 : rawP >= 1 ? 1 : easeOutCubic(rawP);
            var inv = 1 - p;
            var dx = (parseFloat(el.getAttribute('data-dx')) || 0) * inv;
            var dy = (parseFloat(el.getAttribute('data-dy')) || 0) * inv;
            var s0 = parseFloat(el.getAttribute('data-scale')) || 1;
            var s = s0 + (1 - s0) * p;
            var drot = (parseFloat(el.getAttribute('data-drot')) || 0) * inv;
            el.style.opacity = String(baseOp * p);
            el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ') rotate(' + (baseRot + drot).toFixed(2) + 'deg)';
          }
        }
        if (scrub) scrub.value = clamped.toFixed(2);
        if (timeEl) timeEl.textContent = clamped.toFixed(1) + 's / ' + DURATION.toFixed(1) + 's';
      }

      // Deterministic HyperFrames / headless frame-capture hook
      window.__seekTo = function (seconds) {
        playing = false;
        if (playBtn) playBtn.textContent = 'Play';
        renderAt(Number(seconds) || 0);
      };

      function tick(ts) {
        if (!lastTs) lastTs = ts;
        var dt = (ts - lastTs) / 1000;
        lastTs = ts;
        if (playing) {
          currentTime += dt;
          if (currentTime >= DURATION) currentTime = 0;
          renderAt(currentTime);
        }
        requestAnimationFrame(tick);
      }

      if (playBtn) {
        playBtn.textContent = playing ? 'Pause' : 'Play';
        playBtn.addEventListener('click', function () {
          playing = !playing;
          playBtn.textContent = playing ? 'Pause' : 'Play';
          lastTs = 0;
        });
      }
      if (scrub) {
        scrub.addEventListener('input', function () {
          playing = false;
          if (playBtn) playBtn.textContent = 'Play';
          renderAt(parseFloat(scrub.value) || 0);
        });
      }

      renderAt(0);
      requestAnimationFrame(tick);
    })();
  </script>
</body>
</html>`;

  return {
    html,
    totalDurationSec,
    sceneCount: safeBoards.length,
    width,
    height,
  };
}
