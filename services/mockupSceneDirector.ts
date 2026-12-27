import { aiModelsService } from './aiModelsService';
import { authFetch } from '../utils/authFetch';
import { log } from '../utils/log';
import type { CornerPoints } from './perspectiveTransform';
import type { PrintFinish } from '../workers/mockup.worker';

export interface SmartSurfaceDetectionResult {
  surfaceName: string;
  substrateType: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device';
  recommendedFinish: PrintFinish;
  lightingDirection: 'top-left' | 'top-right' | 'center' | 'backlit';
  placement: {
    top: number;
    left: number;
    width: number;
    rotate: number;
    skewX: number;
    skewY: number;
  };
  normalizedCorners: {
    topLeft: { x: number; y: number };
    topRight: { x: number; y: number };
    bottomLeft: { x: number; y: number };
    bottomRight: { x: number; y: number };
  };
}

export const AI_SCENE_PRESETS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Lagos Golden Hour',
    prompt:
      'minimalist architectural concrete studio in Lagos at golden hour, warm directional sunlight casting soft natural shadows, editorial product photography, 8k',
  },
  {
    label: 'Marble Counter',
    prompt:
      'luxury travertine and white marble bathroom counter with soft morning window sunbeams, botanical shadow, clean commercial product photography',
  },
  {
    label: 'Tokyo Rain',
    prompt:
      'moody streetwear editorial in Tokyo rain at night, wet asphalt reflections, subtle neon bokeh in background, high contrast studio lighting',
  },
  {
    label: 'Warm Studio',
    prompt:
      'clean Scandinavian cyclorama studio with warm diffused softbox lighting, subtle plaster texture backdrop, crisp commercial lookbook photo',
  },
];

async function urlToImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

async function blobOrUrlToDataUrl(src: string): Promise<string> {
  if (src.startsWith('data:')) {
    return src;
  }
  const res = await fetch(src);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Synthesizes a procedural studio lighting + architectural gobo environment
 * when cloud inpainting is unavailable or unauthenticated, ensuring 100% reliability.
 */
function renderProceduralStudioScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  baseImg: HTMLImageElement,
  scenePrompt: string
): void {
  const p = scenePrompt.toLowerCase();
  const isGolden = p.includes('golden') || p.includes('lagos') || p.includes('sunset') || p.includes('warm');
  const isTokyo = p.includes('tokyo') || p.includes('rain') || p.includes('neon') || p.includes('night');
  const isMarble = p.includes('marble') || p.includes('counter') || p.includes('morning');

  // Draw base image first with atmospheric relighting
  ctx.save();
  if (isTokyo) {
    ctx.filter = 'brightness(88%) contrast(116%) saturate(112%)';
  } else if (isGolden) {
    ctx.filter = 'brightness(102%) contrast(108%) saturate(110%)';
  } else if (isMarble) {
    ctx.filter = 'brightness(105%) contrast(104%) saturate(96%)';
  } else {
    ctx.filter = 'brightness(103%) contrast(106%)';
  }
  ctx.drawImage(baseImg, 0, 0, W, H);
  ctx.restore();

  // Apply directional studio lighting & gobo shadow overlays on the environment
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, W, H);
  if (isGolden) {
    grad.addColorStop(0, 'rgba(255, 176, 84, 0.24)');
    grad.addColorStop(0.55, 'rgba(255, 140, 56, 0.08)');
    grad.addColorStop(1, 'rgba(28, 18, 12, 0.28)');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle architectural window sunbeam gobo bars in background corners
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = 'rgba(255, 224, 178, 0.14)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(W * (0.05 + i * 0.18), 0);
      ctx.lineTo(W * (0.14 + i * 0.18), 0);
      ctx.lineTo(W * (0.32 + i * 0.18), H);
      ctx.lineTo(W * (0.23 + i * 0.18), H);
      ctx.closePath();
      ctx.fill();
    }
  } else if (isTokyo) {
    grad.addColorStop(0, 'rgba(0, 210, 255, 0.22)');
    grad.addColorStop(0.5, 'rgba(18, 22, 38, 0.18)');
    grad.addColorStop(1, 'rgba(255, 42, 133, 0.22)');
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  } else if (isMarble) {
    grad.addColorStop(0, 'rgba(255, 252, 245, 0.22)');
    grad.addColorStop(0.6, 'rgba(235, 230, 220, 0.06)');
    grad.addColorStop(1, 'rgba(160, 152, 140, 0.18)');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  } else {
    grad.addColorStop(0, 'rgba(255, 248, 238, 0.18)');
    grad.addColorStop(1, 'rgba(30, 28, 26, 0.18)');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/**
 * Generates a custom lifestyle/studio background around the Tier 1 physically warped product
 * while keeping the product + artwork pixel-locked so logos and text never mutate.
 */
export async function generateLogoSafeAIScene(
  compositeUrl: string,
  artworkRectPct: { top: number; left: number; width: number },
  scenePrompt: string
): Promise<string> {
  const compositeDataUrl = await blobOrUrlToDataUrl(compositeUrl);
  const baseImg = await urlToImage(compositeDataUrl);
  const W = baseImg.naturalWidth || 1024;
  const H = baseImg.naturalHeight || 1024;

  // 1. Isolate foreground product via Bria RMBG 2.0 (falls back to artwork-centered protection mask)
  let cutoutImg: HTMLImageElement | null = null;
  try {
    const cutoutUrl = await aiModelsService.removeBackgroundBria(compositeDataUrl);
    if (cutoutUrl) {
      cutoutImg = await urlToImage(cutoutUrl);
    }
  } catch (err) {
    log.warn('[MockupSceneDirector] Bria cutout unavailable, falling back to artwork lock mask', err);
  }

  // 2. Build inpainting mask: white (255) = AI outpaint area, black (0) = pixel-locked product/artwork
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  mctx.fillStyle = '#ffffff';
  mctx.fillRect(0, 0, W, H);

  if (cutoutImg) {
    const alphaCanvas = document.createElement('canvas');
    alphaCanvas.width = W;
    alphaCanvas.height = H;
    const actx = alphaCanvas.getContext('2d');
    if (actx) {
      actx.drawImage(cutoutImg, 0, 0, W, H);
      actx.globalCompositeOperation = 'source-in';
      actx.fillStyle = '#000000';
      actx.fillRect(0, 0, W, H);
      mctx.drawImage(alphaCanvas, 0, 0);
    }
  } else {
    const cx = ((artworkRectPct.left + artworkRectPct.width / 2) / 100) * W;
    const cy = ((artworkRectPct.top + artworkRectPct.width * 0.5) / 100) * H;
    mctx.fillStyle = '#000000';
    mctx.beginPath();
    mctx.ellipse(cx, cy, W * 0.3, H * 0.36, 0, 0, Math.PI * 2);
    mctx.fill();
  }

  // Always hard-lock the artwork bounding box + 4% safety margin in black
  const padX = W * 0.04;
  const padY = H * 0.04;
  const artX = Math.max(0, (artworkRectPct.left / 100) * W - padX);
  const artY = Math.max(0, (artworkRectPct.top / 100) * H - padY);
  const artW = Math.min(W - artX, (artworkRectPct.width / 100) * W + padX * 2);
  const artH = Math.min(H - artY, artW * 1.15);
  mctx.fillStyle = '#000000';
  mctx.fillRect(artX, artY, artW, artH);

  const maskDataUrl = maskCanvas.toDataURL('image/png');

  // 3. Primary: Google Nano Banana 3 studio scene staging (with FLUX.1 Pro Fill / SDXL fallback)
  const enrichedPrompt = `${scenePrompt}, commercial studio photography, softbox key light, controlled specular reflections, natural contact shadows, crisp edge fidelity around the foreground product while preserving the exact product shape and artwork, no text, no watermark`;
  let aiImg: HTMLImageElement | null = null;
  try {
    let aiSceneUrl: string | undefined;
    try {
      aiSceneUrl = await aiModelsService.editImageWithNB3(compositeDataUrl, enrichedPrompt);
    } catch (nb3Err) {
      log.warn('[MockupSceneDirector] Nano Banana 3 staging failed, falling back to FLUX Pro Fill', nb3Err);
      aiSceneUrl = await aiModelsService.generativeFillSDXL(compositeDataUrl, maskDataUrl, enrichedPrompt);
    }
    if (aiSceneUrl) {
      aiImg = await urlToImage(aiSceneUrl);
    }
  } catch (err) {
    log.warn('[MockupSceneDirector] Cloud generative fill unavailable, using studio relighting synthesizer', err);
  }

  // 4. Pixel-lock restoration: composite the exact Tier 1 cutout/artwork pixels back over the AI scene
  //    so logos and typography remain 100% crisp and unaltered.
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = W;
  finalCanvas.height = H;
  const fctx = finalCanvas.getContext('2d');
  if (!fctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  if (aiImg) {
    fctx.drawImage(aiImg, 0, 0, W, H);
  } else {
    renderProceduralStudioScene(fctx, W, H, baseImg, scenePrompt);
  }

  if (cutoutImg) {
    fctx.drawImage(cutoutImg, 0, 0, W, H);
  }

  // Hard-restore the exact pixel-locked artwork bounding box with soft feathered perimeter
  // so the logo/text has zero AI distortion or color drift.
  fctx.save();
  fctx.beginPath();
  fctx.roundRect(artX, artY, artW, artH, Math.min(16, artW * 0.05));
  fctx.clip();
  fctx.drawImage(baseImg, 0, 0, W, H);
  fctx.restore();

  return finalCanvas.toDataURL('image/jpeg', 0.95);
}

const VISION_TIMEOUT_MS = 15_000;
const ENUMS = {
  substrate: ['fabric', 'cylindrical', 'flat', 'glass', 'paper', 'device'],
  finish: ['dtg', 'screen_print', 'glossy', 'deboss'],
  lighting: ['top-left', 'top-right', 'center', 'backlit'],
} as const;
const clampNum = (v: unknown, min: number, max: number, fb = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb;
const isNormPt = (pt: any): pt is { x: number; y: number } =>
  !!pt && Number.isFinite(pt.x) && Number.isFinite(pt.y) && pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1;

/** Validates vision SmartSurface JSON (markdown fences, 4 corners in [0,1], placement bounds, enums). */
export function parseSmartSurfaceDetectionResponse(rawContent: string): SmartSurfaceDetectionResult | null {
  if (!rawContent || typeof rawContent !== 'string') {
    return null;
  }
  let parsed: any;
  try {
    parsed = JSON.parse(
      rawContent
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim()
    );
  } catch {
    return null;
  }
  const { normalizedCorners: c, placement: p } = parsed || {};
  if (!c || !isNormPt(c.topLeft) || !isNormPt(c.topRight) || !isNormPt(c.bottomLeft) || !isNormPt(c.bottomRight)) {
    return null;
  }
  if (!p || !Number.isFinite(p.top) || !Number.isFinite(p.left) || !Number.isFinite(p.width)) {
    return null;
  }
  return {
    surfaceName:
      typeof parsed.surfaceName === 'string' && parsed.surfaceName.trim()
        ? parsed.surfaceName.trim()
        : 'Custom Product Surface',
    substrateType: ENUMS.substrate.includes(parsed.substrateType) ? parsed.substrateType : 'fabric',
    recommendedFinish: ENUMS.finish.includes(parsed.recommendedFinish) ? parsed.recommendedFinish : 'dtg',
    lightingDirection: ENUMS.lighting.includes(parsed.lightingDirection) ? parsed.lightingDirection : 'center',
    placement: {
      top: clampNum(p.top, 0, 80, 28),
      left: clampNum(p.left, 0, 80, 28),
      width: clampNum(p.width, 10, 90, 42),
      rotate: clampNum(p.rotate, -45, 45, 0),
      skewX: clampNum(p.skewX, -30, 30, 0),
      skewY: clampNum(p.skewY, -30, 30, 0),
    },
    normalizedCorners: {
      topLeft: c.topLeft,
      topRight: c.topRight,
      bottomLeft: c.bottomLeft,
      bottomRight: c.bottomRight,
    },
  };
}

/**
 * Analyzes any uploaded product photo via multimodal vision (/api/openrouter)
 * to detect 4 perspective corners, substrate type, lighting direction, and print finish.
 * Falls back to local variance + quadrant lighting gradient analysis if offline/unauthenticated.
 */
export async function detectSmartSurfaceFromPhoto(photoSrc: string): Promise<SmartSurfaceDetectionResult> {
  const dataUrl = await blobOrUrlToDataUrl(photoSrc);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), VISION_TIMEOUT_MS) : null;

  try {
    const res = await authFetch('/api/openrouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        model: 'anthropic/claude-haiku-5.5',
        max_tokens: 512,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Analyze this blank product photo for a graphic design mockup tool.
Return ONLY valid JSON with these exact keys:
{
  "surfaceName": string (e.g. "Cotton T-Shirt", "Coffee Mug", "Packaging Box", "Billboard"),
  "substrateType": one of ["fabric", "cylindrical", "flat", "glass", "paper", "device"],
  "recommendedFinish": one of ["dtg", "screen_print", "glossy", "deboss"],
  "lightingDirection": one of ["top-left", "top-right", "center", "backlit"],
  "placement": { "top": number (0-80), "left": number (0-80), "width": number (10-90), "rotate": number (-45 to 45), "skewX": number (-30 to 30), "skewY": number (-30 to 30) },
  "normalizedCorners": {
    "topLeft": { "x": number (0-1), "y": number (0-1) },
    "topRight": { "x": number (0-1), "y": number (0-1) },
    "bottomLeft": { "x": number (0-1), "y": number (0-1) },
    "bottomRight": { "x": number (0-1), "y": number (0-1) }
  }
}
Place the 4 corners tightly around the primary printable/screen area of the product.`,
              },
              {
                type: 'image_url',
                image_url: { url: dataUrl },
              },
            ],
          },
        ],
      }),
    });

    if (res.ok) {
      const payload = await res.json();
      const rawContent = payload?.choices?.[0]?.message?.content;
      const validated = typeof rawContent === 'string' ? parseSmartSurfaceDetectionResponse(rawContent) : null;
      if (validated) {
        return validated;
      }
    }
  } catch (err) {
    log.warn('[MockupSceneDirector] Vision surface detection failed, using local geometry fallback', err);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }

  // Deterministic local luminance-variance + quadrant lighting gradient detector
  const img = await urlToImage(dataUrl);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = Math.min(img.naturalWidth || 600, 600);
  canvas.height = Math.round((canvas.width * (img.naturalHeight || 600)) / Math.max(1, img.naturalWidth || 600));

  let bestTop = 28;
  let bestLeft = 28;
  let bestWidth = 42;
  let lightingDirection: SmartSurfaceDetectionResult['lightingDirection'] = 'center';
  let substrateType: SmartSurfaceDetectionResult['substrateType'] = 'fabric';
  let recommendedFinish: PrintFinish = 'dtg';

  if (ctx) {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let bestVar = Infinity;
    const grid = 12;
    const rw = canvas.width / grid;
    const rh = canvas.height / grid;

    // Measure quadrant luminance to detect lighting direction
    let tlLum = 0;
    let trLum = 0;
    let centerLum = 0;
    let edgeLum = 0;
    let tlCount = 0;
    let trCount = 0;
    let centerCount = 0;
    let edgeCount = 0;

    for (let y = 0; y < canvas.height; y += 6) {
      for (let x = 0; x < canvas.width; x += 6) {
        const idx = (y * canvas.width + x) * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        if (y < canvas.height * 0.5 && x < canvas.width * 0.5) {
          tlLum += lum;
          tlCount++;
        } else if (y < canvas.height * 0.5 && x >= canvas.width * 0.5) {
          trLum += lum;
          trCount++;
        }
        if (
          x > canvas.width * 0.25 &&
          x < canvas.width * 0.75 &&
          y > canvas.height * 0.25 &&
          y < canvas.height * 0.75
        ) {
          centerLum += lum;
          centerCount++;
        } else {
          edgeLum += lum;
          edgeCount++;
        }
      }
    }

    const avgTL = tlLum / Math.max(1, tlCount);
    const avgTR = trLum / Math.max(1, trCount);
    const avgCenter = centerLum / Math.max(1, centerCount);
    const avgEdge = edgeLum / Math.max(1, edgeCount);

    if (avgEdge - avgCenter > 28) {
      lightingDirection = 'backlit';
    } else if (avgTL - avgTR > 12) {
      lightingDirection = 'top-left';
    } else if (avgTR - avgTL > 12) {
      lightingDirection = 'top-right';
    } else {
      lightingDirection = 'center';
    }

    for (let gy = 3; gy < grid - 4; gy++) {
      for (let gx = 3; gx < grid - 4; gx++) {
        const sx = Math.floor(gx * rw);
        const sy = Math.floor(gy * rh);
        const sw = Math.floor(rw * 4);
        const sh = Math.floor(rh * 4);
        let sum = 0;
        let sumSq = 0;
        let count = 0;
        for (let py = sy; py < sy + sh; py += 4) {
          for (let px = sx; px < sx + sw; px += 4) {
            const idx = (py * canvas.width + px) * 4;
            const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
            sum += lum;
            sumSq += lum * lum;
            count++;
          }
        }
        const mean = sum / Math.max(1, count);
        const variance = sumSq / Math.max(1, count) - mean * mean;
        if (variance < bestVar) {
          bestVar = variance;
          bestLeft = (sx / canvas.width) * 100;
          bestTop = (sy / canvas.height) * 100;
          bestWidth = (sw / canvas.width) * 100;
        }
      }
    }

    // Heuristic substrate classification from micro-texture variance
    if (bestVar < 18) {
      substrateType = 'flat';
      recommendedFinish = 'screen_print';
    } else if (bestVar > 140) {
      substrateType = 'cylindrical';
      recommendedFinish = 'glossy';
    } else {
      substrateType = 'fabric';
      recommendedFinish = 'dtg';
    }
  }

  const l = bestLeft / 100;
  const t = bestTop / 100;
  const w = bestWidth / 100;
  const h = w * 0.9;

  return {
    surfaceName: 'Detected Product Surface',
    substrateType,
    recommendedFinish,
    lightingDirection,
    placement: { top: bestTop, left: bestLeft, width: bestWidth, rotate: 0, skewX: 0, skewY: 0 },
    normalizedCorners: {
      topLeft: { x: l, y: t },
      topRight: { x: l + w, y: t },
      bottomLeft: { x: l, y: t + h },
      bottomRight: { x: l + w, y: t + h },
    },
  };
}

export function scaleNormalizedCorners(
  normalized: SmartSurfaceDetectionResult['normalizedCorners'],
  containerWidth: number,
  containerHeight: number
): CornerPoints {
  return {
    topLeft: { x: normalized.topLeft.x * containerWidth, y: normalized.topLeft.y * containerHeight },
    topRight: { x: normalized.topRight.x * containerWidth, y: normalized.topRight.y * containerHeight },
    bottomLeft: { x: normalized.bottomLeft.x * containerWidth, y: normalized.bottomLeft.y * containerHeight },
    bottomRight: { x: normalized.bottomRight.x * containerWidth, y: normalized.bottomRight.y * containerHeight },
  };
}
