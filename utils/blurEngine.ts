import type { BlurMode, LayerFilters, CanvasFilters } from '../types';

export interface NormalizedImageFilters {
  brightness: number;
  contrast: number;
  saturation: number;
  sepia: number;
  grayscale: number;
  blur: number;
  blurType: BlurMode;
  blurAngle: number;
  blurCenterX: number;
  blurCenterY: number;
  hueRotate: number;
  vignette: number;
  opacity: number;
}

export const DEFAULT_BLUR_MODE: BlurMode = 'gaussian';

const clamp = (val: number, min: number, max: number): number => Math.max(min, Math.min(max, val));

const finiteOr = (val: unknown, fallback: number): number =>
  typeof val === 'number' && Number.isFinite(val) ? val : fallback;

export function normalizeImageFilters(filters?: Partial<LayerFilters & CanvasFilters> | null): NormalizedImageFilters {
  const rawType = filters?.blurType;
  const blurType: BlurMode =
    rawType === 'motion' || rawType === 'spin' || rawType === 'zoom' || rawType === 'tilt-shift' ? rawType : 'gaussian';

  return {
    brightness: clamp(finiteOr(filters?.brightness, 100), 0, 300),
    contrast: clamp(finiteOr(filters?.contrast, 100), 0, 300),
    saturation: clamp(finiteOr(filters?.saturation, 100), 0, 300),
    sepia: clamp(finiteOr(filters?.sepia, 0), 0, 100),
    grayscale: clamp(finiteOr(filters?.grayscale, 0), 0, 100),
    blur: clamp(finiteOr(filters?.blur, 0), 0, 100),
    blurType,
    blurAngle: ((finiteOr(filters?.blurAngle, 0) % 360) + 360) % 360,
    blurCenterX: clamp(finiteOr(filters?.blurCenterX, 50), 0, 100),
    blurCenterY: clamp(finiteOr(filters?.blurCenterY, 50), 0, 100),
    hueRotate: clamp(finiteOr(filters?.hueRotate, 0), -360, 360),
    vignette: clamp(finiteOr(filters?.vignette, 0), 0, 100),
    opacity: clamp(finiteOr(filters?.opacity, 1), 0, 1),
  };
}

export function isDefaultImageFilters(filters?: Partial<LayerFilters & CanvasFilters> | null): boolean {
  if (!filters) {
    return true;
  }
  const n = normalizeImageFilters(filters);
  return (
    n.brightness === 100 &&
    n.contrast === 100 &&
    n.saturation === 100 &&
    n.sepia === 0 &&
    n.grayscale === 0 &&
    n.blur === 0 &&
    n.vignette === 0 &&
    n.hueRotate === 0
  );
}

export function getImageFilterCacheKey(filters?: Partial<LayerFilters & CanvasFilters> | null): string {
  if (!filters) {
    return '';
  }
  const n = normalizeImageFilters(filters);
  return `${n.brightness}-${n.contrast}-${n.saturation}-${n.sepia}-${n.grayscale}-${n.blur}-${n.blurType}-${n.blurAngle}-${n.blurCenterX}-${n.blurCenterY}-${n.vignette}-${n.hueRotate}`;
}

export function buildColorOnlyFilterString(n: NormalizedImageFilters): string {
  const parts: string[] = [];
  if (n.brightness !== 100) {
    parts.push(`brightness(${n.brightness}%)`);
  }
  if (n.contrast !== 100) {
    parts.push(`contrast(${n.contrast}%)`);
  }
  if (n.saturation !== 100) {
    parts.push(`saturate(${n.saturation}%)`);
  }
  if (n.sepia > 0) {
    parts.push(`sepia(${n.sepia}%)`);
  }
  if (n.grayscale > 0) {
    parts.push(`grayscale(${n.grayscale}%)`);
  }
  if (n.hueRotate !== 0) {
    parts.push(`hue-rotate(${n.hueRotate}deg)`);
  }
  return parts.join(' ') || 'none';
}

type CanvasLike = OffscreenCanvas | HTMLCanvasElement;
type Ctx2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function createScratchCanvas(width: number, height: number): CanvasLike {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function get2d(canvas: CanvasLike): Ctx2D | null {
  return canvas.getContext('2d') as Ctx2D | null;
}

function supportsCanvasFilter(ctx: Ctx2D): boolean {
  try {
    const prev = ctx.filter;
    ctx.filter = 'blur(1px)';
    const supported = ctx.filter === 'blur(1px)';
    ctx.filter = prev || 'none';
    return supported;
  } catch {
    return false;
  }
}

/**
 * Separable box-blur fallback (3 passes approximates Gaussian closely) for runtimes
 * where OffscreenCanvasRenderingContext2D.filter is unavailable (e.g. older WebKit/Safari).
 */
function applyBoxBlurFallback(ctx: Ctx2D, width: number, height: number, radiusPx: number): void {
  const r = Math.max(1, Math.min(40, Math.round(radiusPx)));
  const imgData = ctx.getImageData(0, 0, width, height);
  const src = imgData.data;
  const tmp = new Uint8ClampedArray(src.length);

  for (let pass = 0; pass < 2; pass++) {
    // Horizontal pass
    for (let y = 0; y < height; y++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      const windowSize = r * 2 + 1;
      for (let k = -r; k <= r; k++) {
        const cx = clamp(k, 0, width - 1);
        const idx = (y * width + cx) * 4;
        rSum += src[idx];
        gSum += src[idx + 1];
        bSum += src[idx + 2];
        aSum += src[idx + 3];
      }
      for (let x = 0; x < width; x++) {
        const outIdx = (y * width + x) * 4;
        tmp[outIdx] = rSum / windowSize;
        tmp[outIdx + 1] = gSum / windowSize;
        tmp[outIdx + 2] = bSum / windowSize;
        tmp[outIdx + 3] = aSum / windowSize;

        const removeX = clamp(x - r, 0, width - 1);
        const addX = clamp(x + r + 1, 0, width - 1);
        const remIdx = (y * width + removeX) * 4;
        const addIdx = (y * width + addX) * 4;
        rSum += src[addIdx] - src[remIdx];
        gSum += src[addIdx + 1] - src[remIdx + 1];
        bSum += src[addIdx + 2] - src[remIdx + 2];
        aSum += src[addIdx + 3] - src[remIdx + 3];
      }
    }

    // Vertical pass
    for (let x = 0; x < width; x++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      const windowSize = r * 2 + 1;
      for (let k = -r; k <= r; k++) {
        const cy = clamp(k, 0, height - 1);
        const idx = (cy * width + x) * 4;
        rSum += tmp[idx];
        gSum += tmp[idx + 1];
        bSum += tmp[idx + 2];
        aSum += tmp[idx + 3];
      }
      for (let y = 0; y < height; y++) {
        const outIdx = (y * width + x) * 4;
        src[outIdx] = rSum / windowSize;
        src[outIdx + 1] = gSum / windowSize;
        src[outIdx + 2] = bSum / windowSize;
        src[outIdx + 3] = aSum / windowSize;

        const removeY = clamp(y - r, 0, height - 1);
        const addY = clamp(y + r + 1, 0, height - 1);
        const remIdx = (removeY * width + x) * 4;
        const addIdx = (addY * width + x) * 4;
        rSum += tmp[addIdx] - tmp[remIdx];
        gSum += tmp[addIdx + 1] - tmp[remIdx + 1];
        bSum += tmp[addIdx + 2] - tmp[remIdx + 2];
        aSum += tmp[addIdx + 3] - tmp[remIdx + 3];
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Draws Gaussian blur with edge-extension padding so edges stay solid and never turn dark/translucent.
 */
function renderGaussianBlur(
  targetCtx: Ctx2D,
  source: CanvasLike,
  width: number,
  height: number,
  blurRadius: number
): void {
  if (supportsCanvasFilter(targetCtx)) {
    const pad = Math.min(120, Math.ceil(blurRadius * 2.5));
    const padded = createScratchCanvas(width + pad * 2, height + pad * 2);
    const pCtx = get2d(padded);
    if (pCtx) {
      // Stretch border pixels into padding so blur kernel samples edge colors rather than transparent black
      pCtx.drawImage(source as any, 0, 0, width, height, 0, 0, width + pad * 2, height + pad * 2);
      pCtx.drawImage(source as any, pad, pad, width, height);

      targetCtx.save();
      targetCtx.filter = `blur(${blurRadius}px)`;
      targetCtx.drawImage(padded as any, -pad, -pad);
      targetCtx.filter = 'none';
      targetCtx.restore();
      return;
    }
  }

  targetCtx.drawImage(source as any, 0, 0, width, height);
  applyBoxBlurFallback(targetCtx, width, height, blurRadius);
}

/**
 * Directional linear Motion Blur along blurAngle (0-360 deg).
 */
function renderMotionBlur(
  targetCtx: Ctx2D,
  source: CanvasLike,
  width: number,
  height: number,
  blurRadius: number,
  angleDeg: number
): void {
  const rad = (angleDeg * Math.PI) / 180;
  const maxDist = blurRadius * 2.2;
  const steps = Math.max(12, Math.min(36, Math.round(blurRadius * 1.4)));
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);

  // Pre-soften very slightly to eliminate stepping artifacts on high-contrast edges
  let sampleSource: CanvasLike = source;
  if (blurRadius > 6 && supportsCanvasFilter(targetCtx)) {
    const pre = createScratchCanvas(width, height);
    const preCtx = get2d(pre);
    if (preCtx) {
      preCtx.filter = `blur(${Math.max(0.5, blurRadius * 0.12)}px)`;
      preCtx.drawImage(source as any, 0, 0);
      preCtx.filter = 'none';
      sampleSource = pre;
    }
  }

  targetCtx.save();
  targetCtx.clearRect(0, 0, width, height);
  // Base opaque draw prevents alpha washout at edges
  targetCtx.globalAlpha = 1;
  targetCtx.drawImage(sampleSource as any, 0, 0, width, height);

  for (let i = 0; i < steps; i++) {
    const t = steps > 1 ? (i / (steps - 1)) * 2 - 1 : 0; // -1 .. +1
    const ox = dx * t * maxDist;
    const oy = dy * t * maxDist;
    targetCtx.globalAlpha = 1 / (i + 2);
    targetCtx.drawImage(sampleSource as any, ox, oy, width, height);
  }
  targetCtx.restore();
}

/**
 * Rotational Spin Blur around (centerX%, centerY%).
 */
function renderSpinBlur(
  targetCtx: Ctx2D,
  source: CanvasLike,
  width: number,
  height: number,
  blurRadius: number,
  centerXPct: number,
  centerYPct: number
): void {
  const cx = (centerXPct / 100) * width;
  const cy = (centerYPct / 100) * height;
  const maxAngleRad = (Math.min(45, blurRadius * 0.9) * Math.PI) / 180;
  const steps = Math.max(14, Math.min(36, Math.round(blurRadius * 1.3)));

  targetCtx.save();
  targetCtx.clearRect(0, 0, width, height);
  targetCtx.globalAlpha = 1;
  targetCtx.drawImage(source as any, 0, 0, width, height);

  for (let i = 0; i < steps; i++) {
    const t = steps > 1 ? (i / (steps - 1)) * 2 - 1 : 0;
    const angle = t * maxAngleRad;
    targetCtx.save();
    targetCtx.globalAlpha = 1 / (i + 2);
    targetCtx.translate(cx, cy);
    targetCtx.rotate(angle);
    targetCtx.translate(-cx, -cy);
    targetCtx.drawImage(source as any, 0, 0, width, height);
    targetCtx.restore();
  }
  targetCtx.restore();
}

/**
 * Radial Zoom Blur bursting outward from (centerX%, centerY%).
 */
function renderZoomBlur(
  targetCtx: Ctx2D,
  source: CanvasLike,
  width: number,
  height: number,
  blurRadius: number,
  centerXPct: number,
  centerYPct: number
): void {
  const cx = (centerXPct / 100) * width;
  const cy = (centerYPct / 100) * height;
  const maxScaleBoost = Math.min(0.45, blurRadius * 0.0085);
  const steps = Math.max(12, Math.min(32, Math.round(blurRadius * 1.2)));

  targetCtx.save();
  targetCtx.clearRect(0, 0, width, height);
  targetCtx.globalAlpha = 1;
  targetCtx.drawImage(source as any, 0, 0, width, height);

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sc = 1 + t * maxScaleBoost;
    targetCtx.save();
    targetCtx.globalAlpha = 1 / (i + 1.5);
    targetCtx.translate(cx, cy);
    targetCtx.scale(sc, sc);
    targetCtx.translate(-cx, -cy);
    targetCtx.drawImage(source as any, 0, 0, width, height);
    targetCtx.restore();
  }
  targetCtx.restore();
}

/**
 * Tilt-Shift / Miniature Lens Blur: crisp focus band at centerY% rotated by angleDeg,
 * smoothly fading into Gaussian bokeh above and below.
 */
function renderTiltShiftBlur(
  targetCtx: Ctx2D,
  source: CanvasLike,
  width: number,
  height: number,
  blurRadius: number,
  angleDeg: number,
  centerXPct: number,
  centerYPct: number
): void {
  // 1. Render full blurred background onto target
  renderGaussianBlur(targetCtx, source, width, height, blurRadius);

  // 2. Build a feathered linear focus mask on a scratch canvas containing the sharp source
  const sharpLayer = createScratchCanvas(width, height);
  const sCtx = get2d(sharpLayer);
  if (!sCtx) {
    return;
  }

  sCtx.drawImage(source as any, 0, 0, width, height);
  sCtx.globalCompositeOperation = 'destination-in';

  const cx = (centerXPct / 100) * width;
  const cy = (centerYPct / 100) * height;
  const rad = (angleDeg * Math.PI) / 180;
  const span = Math.max(width, height) * 0.45;
  const nx = -Math.sin(rad) * span;
  const ny = Math.cos(rad) * span;

  const grad = sCtx.createLinearGradient(cx - nx, cy - ny, cx + nx, cy + ny);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.32, 'rgba(0,0,0,1)');
  grad.addColorStop(0.5, 'rgba(0,0,0,1)');
  grad.addColorStop(0.68, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, width, height);

  targetCtx.save();
  targetCtx.globalCompositeOperation = 'source-over';
  targetCtx.drawImage(sharpLayer as any, 0, 0);
  targetCtx.restore();
}

/**
 * Renders color adjustments + selected BlurMode (Gaussian, Motion, Spin, Zoom, Tilt-Shift) + Vignette
 * onto targetCtx cleanly with 100% normalized defaults.
 */
export function applyImageFiltersToCanvas(
  source: ImageBitmap | HTMLImageElement | CanvasLike,
  targetCtx: Ctx2D,
  width: number,
  height: number,
  filtersInput?: Partial<LayerFilters & CanvasFilters> | null,
  options?: { blurScale?: number }
): void {
  const n = normalizeImageFilters(filtersInput);
  const blurScale =
    options?.blurScale && Number.isFinite(options.blurScale) && options.blurScale > 0 ? options.blurScale : 1;
  const effectiveBlur = n.blur * blurScale;
  const colorFilter = buildColorOnlyFilterString(n);

  // Step 1: Draw color-adjusted base into a clean scratch buffer
  const baseCanvas = createScratchCanvas(width, height);
  const baseCtx = get2d(baseCanvas);
  if (!baseCtx) {
    targetCtx.drawImage(source as any, 0, 0, width, height);
    return;
  }

  if (colorFilter !== 'none' && supportsCanvasFilter(baseCtx)) {
    baseCtx.filter = colorFilter;
    baseCtx.drawImage(source as any, 0, 0, width, height);
    baseCtx.filter = 'none';
  } else {
    baseCtx.drawImage(source as any, 0, 0, width, height);
  }

  // Step 2: Apply selected blur mode
  if (effectiveBlur > 0.05) {
    switch (n.blurType) {
      case 'motion':
        renderMotionBlur(targetCtx, baseCanvas, width, height, effectiveBlur, n.blurAngle);
        break;
      case 'spin':
        renderSpinBlur(targetCtx, baseCanvas, width, height, effectiveBlur, n.blurCenterX, n.blurCenterY);
        break;
      case 'zoom':
        renderZoomBlur(targetCtx, baseCanvas, width, height, effectiveBlur, n.blurCenterX, n.blurCenterY);
        break;
      case 'tilt-shift':
        renderTiltShiftBlur(
          targetCtx,
          baseCanvas,
          width,
          height,
          effectiveBlur,
          n.blurAngle,
          n.blurCenterX,
          n.blurCenterY
        );
        break;
      case 'gaussian':
      default:
        renderGaussianBlur(targetCtx, baseCanvas, width, height, effectiveBlur);
        break;
    }
  } else {
    targetCtx.drawImage(baseCanvas as any, 0, 0, width, height);
  }

  // Step 3: Vignette overlay
  if (n.vignette > 0) {
    const radius = Math.max(width, height) / 1.5;
    const gradient = targetCtx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, radius);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, `rgba(0,0,0,${n.vignette / 100})`);
    targetCtx.save();
    targetCtx.filter = 'none';
    targetCtx.fillStyle = gradient;
    targetCtx.fillRect(0, 0, width, height);
    targetCtx.restore();
  }
}
