interface CornerPoints {
  topLeft: { x: number; y: number };
  topRight: { x: number; y: number };
  bottomLeft: { x: number; y: number };
  bottomRight: { x: number; y: number };
}

export type PrintFinish =
  | 'auto'
  | 'dtg'
  | 'screen_print'
  | 'puff_print'
  | 'vintage_cracked'
  | 'embroidery'
  | 'gold_foil'
  | 'silver_foil'
  | 'deboss'
  | 'glossy';

export type BackdropMode =
  | 'original'
  | 'warm-sand'
  | 'studio-mist'
  | 'obsidian'
  | 'gradient'
  | 'transparent'
  | 'custom';
export type MockupCanvasAspect = '1:1' | '4:5' | '9:16' | '16:9';
export type StudioGradientId = 'sunset' | 'ocean' | 'sage' | 'violet';
export type StudioGoboOverlay = 'none' | 'blinds' | 'palm' | 'window' | 'sunbeam';
export type FabricWashTexture = 'clean' | 'heavy-cotton' | 'acid-wash' | 'heather';
export type PatternRepeatStyle = 'brick' | 'grid' | 'diagonal';
export type ArtworkMaskShape = 'none' | 'rounded' | 'circle' | 'soft-fade';

export interface SecondaryPrintZoneConfig {
  enabled: boolean;
  zoneId: 'neck_tag' | 'left_sleeve' | 'right_sleeve' | 'hem_patch';
  top: number;
  left: number;
  width: number;
  rotate?: number;
  opacity?: number;
  finish?: PrintFinish;
}

interface MockupWorkerData {
  bgBitmap: ImageBitmap;
  designBitmap: ImageBitmap;
  secondaryBitmap?: ImageBitmap;
  placement: any;
  secondaryPlacement?: SecondaryPrintZoneConfig;
  cornerPoints?: CornerPoints;
  shadowIntensity: number;
  reflectionIntensity: number;
  lightingBrightness: number;
  lightingContrast: number;
  substrateColor?: string;
  backdropMode?: BackdropMode;
  customBackdropColor?: string;
  gradientPreset?: StudioGradientId;
  canvasAspect?: MockupCanvasAspect;
  goboOverlay?: StudioGoboOverlay;
  fabricWash?: FabricWashTexture;
  watermarkText?: string;
  allOverPattern?: boolean;
  patternRepeatStyle?: PatternRepeatStyle;
  artworkMaskShape?: ArtworkMaskShape;
  displacementIntensity?: number;
  useCylindricalWrap?: boolean;
  substrateType?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device';
  surfaceTone?: 'light' | 'dark';
  printFinish?: PrintFinish;
  previewMaxDim?: number;
  exportFormat?: 'jpg' | 'png' | 'webp';
}

const clamp255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);
const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);

function resolveFinish(
  finish: PrintFinish | undefined,
  substrateType: MockupWorkerData['substrateType']
): Exclude<PrintFinish, 'auto'> {
  if (finish && finish !== 'auto') {
    return finish;
  }
  switch (substrateType) {
    case 'fabric':
      return 'dtg';
    case 'cylindrical':
    case 'glass':
    case 'device':
      return 'glossy';
    case 'paper':
      return 'screen_print';
    default:
      return 'dtg';
  }
}

self.onmessage = async (e: MessageEvent<MockupWorkerData>) => {
  try {
    const {
      bgBitmap,
      designBitmap,
      secondaryBitmap,
      placement,
      secondaryPlacement,
      cornerPoints,
      shadowIntensity,
      reflectionIntensity,
      lightingBrightness,
      lightingContrast,
      substrateColor,
      backdropMode = 'original',
      customBackdropColor = '',
      gradientPreset = 'sunset',
      canvasAspect = '1:1',
      goboOverlay = 'none',
      fabricWash = 'clean',
      watermarkText = '',
      allOverPattern = false,
      patternRepeatStyle = 'brick',
      artworkMaskShape = 'none',
      displacementIntensity = 0,
      useCylindricalWrap = false,
      substrateType,
      surfaceTone,
      printFinish = 'auto',
      previewMaxDim,
      exportFormat = 'jpg',
    } = e.data;

    const rawW = bgBitmap.width;
    const rawH = bgBitmap.height;
    const downScale =
      previewMaxDim && !cornerPoints && Math.max(rawW, rawH) > previewMaxDim ? previewMaxDim / Math.max(rawW, rawH) : 1;
    const width = Math.max(1, Math.round(rawW * downScale));
    const height = Math.max(1, Math.round(rawH * downScale));

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', {
      alpha: true,
      willReadFrequently: true,
    }) as OffscreenCanvasRenderingContext2D;
    if (!ctx) {
      throw new Error('Could not get 2d context in worker');
    }

    // 1. Draw base product photography
    ctx.drawImage(bgBitmap, 0, 0, width, height);

    // 1b. Shared Border-Connected Studio Background Mask (powers Backdrop Replacement, All-Over Print, & Garment Recolor)
    // Uses 4-edge flood-fill from the studio wall color so white shirt collars/prints stay 100% intact.
    let studioBgMask: Uint8Array | null = null;
    let activeBackdropRgb: [number, number, number] | null = null;
    let savedShadowMap: Float32Array | null = null;
    let savedSw = 0;
    let savedSh = 0;
    let savedShOffX = 0;
    let savedShOffY = 0;
    if (
      (backdropMode && backdropMode !== 'original') ||
      allOverPattern ||
      Boolean(substrateColor && substrateColor !== '') ||
      (fabricWash && fabricWash !== 'clean')
    ) {
      const bImg = ctx.getImageData(0, 0, width, height);
      const bd = bImg.data;
      const sampleIdx = [0, (width - 1) * 4, (height - 1) * width * 4, ((height - 1) * width + (width - 1)) * 4];
      let cR = 0;
      let cG = 0;
      let cB = 0;
      for (const si of sampleIdx) {
        cR += bd[si];
        cG += bd[si + 1];
        cB += bd[si + 2];
      }
      cR /= 4;
      cG /= 4;
      cB /= 4;

      // Verify all 4 corners share a consistent studio sweep color before running cutout matting;
      // lifestyle/desk/concrete scenes skip cutout flood-fill and use Shots.so Floating Showcase framing instead.
      let maxCornerSpread = 0;
      for (const si of sampleIdx) {
        const sp = Math.hypot(bd[si] - cR, bd[si + 1] - cG, bd[si + 2] - cB);
        if (sp > maxCornerSpread) {
          maxCornerSpread = sp;
        }
      }

      const totalPx = width * height;
      const isBg = new Uint8Array(totalPx);
      const queue = new Int32Array(totalPx);
      let head = 0;
      let tail = 0;
      const isLightGarment = surfaceTone === 'light';
      const maxBgDist = isLightGarment ? 15 : 36;
      const maxStepDist = isLightGarment ? 11 : 28;

      const seedIfMatches = (px: number, py: number, fromR?: number, fromG?: number, fromB?: number) => {
        const p = py * width + px;
        if (isBg[p]) {
          return;
        }
        const i = p * 4;
        const dist = Math.hypot(bd[i] - cR, bd[i + 1] - cG, bd[i + 2] - cB);
        if (dist > maxBgDist) {
          return;
        }
        if (fromR !== undefined && fromG !== undefined && fromB !== undefined) {
          const stepDist = Math.hypot(bd[i] - fromR, bd[i + 1] - fromG, bd[i + 2] - fromB);
          if (stepDist > maxStepDist) {
            return;
          }
        }
        isBg[p] = 1;
        queue[tail++] = p;
      };

      let perimeterMatched = 0;
      const perimeterTotal = width * 2 + Math.max(0, height - 2) * 2;
      if (maxCornerSpread <= 30) {
        for (let x0 = 0; x0 < width; x0++) {
          seedIfMatches(x0, 0);
          if (isBg[x0]) {
            perimeterMatched++;
          }
          seedIfMatches(x0, height - 1);
          if (isBg[(height - 1) * width + x0]) {
            perimeterMatched++;
          }
        }
        for (let y0 = 1; y0 < height - 1; y0++) {
          seedIfMatches(0, y0);
          if (isBg[y0 * width]) {
            perimeterMatched++;
          }
          seedIfMatches(width - 1, y0);
          if (isBg[y0 * width + (width - 1)]) {
            perimeterMatched++;
          }
        }
      }

      const perimeterRatio = perimeterMatched / Math.max(1, perimeterTotal);
      const isCleanStudioSweep = maxCornerSpread <= 30 && perimeterRatio >= 0.78;

      if (isCleanStudioSweep) {
        while (head < tail) {
          const p = queue[head++];
          const pi = p * 4;
          const pr = bd[pi];
          const pg = bd[pi + 1];
          const pb = bd[pi + 2];
          const px = p % width;
          const py = (p - px) / width;
          if (px > 0) {
            seedIfMatches(px - 1, py, pr, pg, pb);
          }
          if (px + 1 < width) {
            seedIfMatches(px + 1, py, pr, pg, pb);
          }
          if (py > 0) {
            seedIfMatches(px, py - 1, pr, pg, pb);
          }
          if (py + 1 < height) {
            seedIfMatches(px, py + 1, pr, pg, pb);
          }
        }

        const bgAreaRatio = tail / Math.max(1, totalPx);
        if (bgAreaRatio >= 0.12 && bgAreaRatio <= 0.92) {
          studioBgMask = isBg;
        }
      }

      if (studioBgMask && backdropMode && backdropMode !== 'original') {
        const parseHexRgb = (hex: string): [number, number, number] => {
          const clean = (hex || '').replace('#', '').trim();
          if (/^[0-9a-fA-F]{6}$/.test(clean)) {
            return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
          }
          return [234, 227, 214];
        };
        const customRgb = parseHexRgb(customBackdropColor);
        const backdropRgb: Record<Exclude<BackdropMode, 'original' | 'transparent'>, [number, number, number]> = {
          'warm-sand': [234, 227, 214],
          'studio-mist': [216, 220, 227],
          obsidian: [17, 18, 24],
          gradient: [232, 206, 198],
          custom: customRgb,
        };
        if (backdropMode !== 'transparent') {
          activeBackdropRgb = backdropRgb[backdropMode];
        }

        // 2-ring edge defringe & color decontamination pass (eliminates 1-2px white studio fringe on dark garments)
        const ringDist = new Uint8Array(totalPx);
        for (let p = 0; p < totalPx; p++) {
          if (isBg[p]) {
            continue;
          }
          const px = p % width;
          const py = (p - px) / width;
          if (
            (px > 0 && isBg[p - 1]) ||
            (px + 1 < width && isBg[p + 1]) ||
            (py > 0 && isBg[p - width]) ||
            (py + 1 < height && isBg[p + width])
          ) {
            ringDist[p] = 1;
          }
        }
        for (let p = 0; p < totalPx; p++) {
          if (isBg[p] || ringDist[p] === 1) {
            continue;
          }
          const px = p % width;
          const py = (p - px) / width;
          if (
            (px > 0 && ringDist[p - 1] === 1) ||
            (px + 1 < width && ringDist[p + 1] === 1) ||
            (py > 0 && ringDist[p - width] === 1) ||
            (py + 1 < height && ringDist[p + width] === 1)
          ) {
            ringDist[p] = 2;
          }
        }

        // Fast 1/4-res soft offset ambient contact shadow on replaced solid/custom cyclorama backdrops
        let shadowMap: Float32Array | null = null;
        let sw = 0;
        let sh = 0;
        if (backdropMode !== 'transparent') {
          sw = Math.max(16, Math.round(width / 4));
          sh = Math.max(16, Math.round(height / 4));
          const fgSmall = new Float32Array(sw * sh);
          for (let sy = 0; sy < sh; sy++) {
            const srcY = Math.min(height - 1, sy * 4);
            for (let sx = 0; sx < sw; sx++) {
              const srcX = Math.min(width - 1, sx * 4);
              fgSmall[sy * sw + sx] = isBg[srcY * width + srcX] ? 0 : 1;
            }
          }
          // 2-pass separable box blur (radius=4 at 1/4 res ~= 16px soft studio shadow)
          const tmp = new Float32Array(sw * sh);
          const blurred = new Float32Array(sw * sh);
          const rad = 4;
          const boxBlur = (src: Float32Array, dst: Float32Array) => {
            for (let y = 0; y < sh; y++) {
              const row = y * sw;
              for (let x = 0; x < sw; x++) {
                let sum = 0;
                let cnt = 0;
                for (let k = -rad; k <= rad; k++) {
                  const nx = x + k;
                  if (nx >= 0 && nx < sw) {
                    sum += src[row + nx];
                    cnt++;
                  }
                }
                tmp[row + x] = sum / cnt;
              }
            }
            for (let x = 0; x < sw; x++) {
              for (let y = 0; y < sh; y++) {
                let sum = 0;
                let cnt = 0;
                for (let k = -rad; k <= rad; k++) {
                  const ny = y + k;
                  if (ny >= 0 && ny < sh) {
                    sum += tmp[ny * sw + x];
                    cnt++;
                  }
                }
                dst[y * sw + x] = sum / cnt;
              }
            }
          };
          boxBlur(fgSmall, blurred);
          boxBlur(blurred, fgSmall);
          shadowMap = fgSmall;
        }
        const shOffX = Math.max(1, Math.round(sw * 0.009));
        const shOffY = Math.max(2, Math.round(sh * 0.017));
        savedShadowMap = shadowMap;
        savedSw = sw;
        savedSh = sh;
        savedShOffX = shOffX;
        savedShOffY = shOffY;

        for (let p = 0; p < totalPx; p++) {
          const i = p * 4;
          if (isBg[p]) {
            if (backdropMode === 'transparent') {
              bd[i + 3] = 0;
            } else {
              const [tr, tg, tb] = backdropRgb[backdropMode];
              const px = p % width;
              const py = (p - px) / width;
              let contactDarken = 1;
              if (shadowMap) {
                const sx = Math.min(sw - 1, Math.max(0, (px >> 2) - shOffX));
                const sy = Math.min(sh - 1, Math.max(0, (py >> 2) - shOffY));
                const sVal = shadowMap[sy * sw + sx];
                if (sVal > 0.02) {
                  contactDarken = 1 - sVal * (backdropMode === 'obsidian' ? 0.32 : 0.14);
                }
              }
              if (backdropMode === 'obsidian') {
                const nd = Math.hypot((px / width - 0.5) * 1.4, (py / height - 0.45) * 1.4);
                const boost = clamp(1 - nd, 0, 1) * 18;
                bd[i] = clamp255(Math.round((tr + boost) * contactDarken));
                bd[i + 1] = clamp255(Math.round((tg + boost) * contactDarken));
                bd[i + 2] = clamp255(Math.round((tb + boost * 1.15) * contactDarken));
              } else if (backdropMode === 'gradient') {
                // 4 Shots.so-grade editorial studio mesh gradients (Sunset, Ocean, Sage, Midnight Violet)
                const u = px / Math.max(1, width - 1);
                const v = py / Math.max(1, height - 1);
                const t = clamp(u * 0.55 + v * 0.45, 0, 1);
                const stops: Record<StudioGradientId, [[number, number, number], [number, number, number]]> = {
                  sunset: [
                    [247, 216, 198],
                    [186, 196, 224],
                  ],
                  ocean: [
                    [204, 232, 248],
                    [164, 186, 232],
                  ],
                  sage: [
                    [216, 238, 224],
                    [190, 212, 206],
                  ],
                  violet: [
                    [48, 36, 74],
                    [18, 20, 34],
                  ],
                };
                const [c0, c1] = stops[gradientPreset] || stops.sunset;
                const gr = c0[0] * (1 - t) + c1[0] * t;
                const gg = c0[1] * (1 - t) + c1[1] * t;
                const gb = c0[2] * (1 - t) + c1[2] * t;
                bd[i] = clamp255(Math.round(gr * contactDarken));
                bd[i + 1] = clamp255(Math.round(gg * contactDarken));
                bd[i + 2] = clamp255(Math.round(gb * contactDarken));
              } else {
                const nd = Math.hypot((px / width - 0.5) * 1.25, (py / height - 0.38) * 1.25);
                const cycFalloff = 1.03 - clamp(nd, 0, 1.15) * 0.07;
                const origL =
                  (0.2126 * bd[i] + 0.7152 * bd[i + 1] + 0.0722 * bd[i + 2]) /
                  Math.max(1, 0.2126 * cR + 0.7152 * cG + 0.0722 * cB);
                const shade = clamp(origL * cycFalloff * contactDarken, 0.58, 1.04);
                bd[i] = clamp255(Math.round(tr * shade));
                bd[i + 1] = clamp255(Math.round(tg * shade));
                bd[i + 2] = clamp255(Math.round(tb * shade));
              }
            }
            continue;
          }

          // Defringe 1-2px anti-aliased edge pixels touching the studio backdrop
          const ring = ringDist[p];
          if (ring > 0) {
            const dist = Math.hypot(bd[i] - cR, bd[i + 1] - cG, bd[i + 2] - cB);
            const maxEdgeDist = ring === 1 ? 130 : 88;
            if (dist < maxEdgeDist) {
              const edgeAlpha = clamp((dist - 24) / (maxEdgeDist - 24), 0, 1);
              const safeA = Math.max(0.28, edgeAlpha);
              const cleanR = clamp255(Math.round((bd[i] - cR * (1 - edgeAlpha)) / safeA));
              const cleanG = clamp255(Math.round((bd[i + 1] - cG * (1 - edgeAlpha)) / safeA));
              const cleanB = clamp255(Math.round((bd[i + 2] - cB * (1 - edgeAlpha)) / safeA));

              if (backdropMode === 'transparent') {
                bd[i] = cleanR;
                bd[i + 1] = cleanG;
                bd[i + 2] = cleanB;
                bd[i + 3] = Math.round(bd[i + 3] * edgeAlpha);
              } else {
                const [tr, tg, tb] = backdropRgb[backdropMode];
                bd[i] = clamp255(Math.round(cleanR * edgeAlpha + tr * (1 - edgeAlpha)));
                bd[i + 1] = clamp255(Math.round(cleanG * edgeAlpha + tg * (1 - edgeAlpha)));
                bd[i + 2] = clamp255(Math.round(cleanB * edgeAlpha + tb * (1 - edgeAlpha)));
              }
            }
          }
        }
        ctx.putImageData(bImg, 0, 0);
      }
    }

    // 2. Smart Substrate Color Recoloring (protects neutral studio backdrop at corners)
    if (substrateColor && substrateColor !== '') {
      const clean = substrateColor.replace('#', '');
      const tR = parseInt(clean.substring(0, 2), 16);
      const tG = parseInt(clean.substring(2, 4), 16);
      const tB = parseInt(clean.substring(4, 6), 16);

      if (!isNaN(tR) && !isNaN(tG) && !isNaN(tB)) {
        const imgData = ctx.getImageData(0, 0, width, height);
        const d = imgData.data;

        // Sample 4 corners to estimate studio backdrop color for soft masking
        const sampleIdx = [0, (width - 1) * 4, (height - 1) * width * 4, ((height - 1) * width + (width - 1)) * 4];
        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        for (const idx of sampleIdx) {
          bgR += d[idx];
          bgG += d[idx + 1];
          bgB += d[idx + 2];
        }
        bgR /= 4;
        bgG /= 4;
        bgB /= 4;

        // First pass: measure mean luminance of foreground product pixels so both dark and light garments recolor accurately
        let fgLumSum = 0;
        let fgCount = 0;
        for (let p = 0; p < width * height; p += 4) {
          const i = p * 4;
          if (d[i + 3] < 10) {
            continue;
          }
          if (studioBgMask) {
            if (studioBgMask[p]) {
              continue;
            }
          } else {
            const dist = Math.hypot(d[i] - bgR, d[i + 1] - bgG, d[i + 2] - bgB);
            if (dist <= 28) {
              continue;
            }
          }
          fgLumSum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
          fgCount++;
        }
        const fgMeanLum = clamp(fgCount > 20 ? fgLumSum / fgCount : 0.55, 0.1, 0.92);

        const baseStrength = 0.9;
        for (let p = 0; p < width * height; p++) {
          const i = p * 4;
          if (d[i + 3] < 10) {
            continue;
          }
          if (studioBgMask && studioBgMask[p]) {
            continue;
          }
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];

          const mask = studioBgMask ? 1 : clamp((Math.hypot(r - bgR, g - bgG, b - bgB) - 12) / 36, 0, 1);
          if (mask <= 0.01) {
            continue;
          }

          const strength = baseStrength * mask;
          const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const foldRatio = clamp(lum / fgMeanLum, 0.18, 1.32);
          const sf = Math.pow(foldRatio, 0.82);
          const nr = clamp255(Math.round(tR * sf));
          const ng = clamp255(Math.round(tG * sf));
          const nb = clamp255(Math.round(tB * sf));

          d[i] = clamp255(Math.round(r * (1 - strength) + nr * strength));
          d[i + 1] = clamp255(Math.round(g * (1 - strength) + ng * strength));
          d[i + 2] = clamp255(Math.round(b * (1 - strength) + nb * strength));
        }
        ctx.putImageData(imgData, 0, 0);
      }
    }

    // 2b. Procedural Streetwear Garment Wash & Fabric Texture Physics (450GSM Cotton Grain, Acid Wash, Heather Fleece — $0 credits)
    if (fabricWash && fabricWash !== 'clean' && (studioBgMask || substrateType === 'fabric')) {
      const fImg = ctx.getImageData(0, 0, width, height);
      const fd = fImg.data;
      const hash2 = (x: number, y: number): number => {
        const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
        return n - Math.floor(n);
      };
      const valueNoise = (x: number, y: number): number => {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const a = hash2(ix, iy);
        const b = hash2(ix + 1, iy);
        const c = hash2(ix, iy + 1);
        const d0 = hash2(ix + 1, iy + 1);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d0) * ux * uy;
      };

      // Corner background estimate when studioBgMask is absent (lifestyle apparel photos)
      const cSamples = [0, (width - 1) * 4, (height - 1) * width * 4, ((height - 1) * width + (width - 1)) * 4];
      let estBgR = 0;
      let estBgG = 0;
      let estBgB = 0;
      for (const si of cSamples) {
        estBgR += fd[si];
        estBgG += fd[si + 1];
        estBgB += fd[si + 2];
      }
      estBgR /= 4;
      estBgG /= 4;
      estBgB /= 4;

      const invW = 1 / Math.max(1, width);
      const invH = 1 / Math.max(1, height);

      for (let p = 0; p < width * height; p++) {
        if (studioBgMask && studioBgMask[p]) {
          continue;
        }
        const i = p * 4;
        if (fd[i + 3] < 20) {
          continue;
        }
        const r0 = fd[i];
        const g0 = fd[i + 1];
        const b0 = fd[i + 2];
        const fgWeight = studioBgMask ? 1 : clamp((Math.hypot(r0 - estBgR, g0 - estBgG, b0 - estBgB) - 14) / 38, 0, 1);
        if (fgWeight <= 0.02) {
          continue;
        }

        const px = p % width;
        const py = (p - px) / width;
        const lum = (0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0) / 255;

        if (fabricWash === 'acid-wash') {
          // 4-octave mineral pigment acid wash + Comfort Colors / Rue Porter vintage mineral mottling
          const nx = px * invW * 6.8;
          const ny = py * invH * 6.8;
          const macroCloud =
            valueNoise(nx, ny) * 0.5 +
            valueNoise(nx * 2.15 + 11.4, ny * 2.15 + 5.7) * 0.28 +
            valueNoise(nx * 4.7 + 27.1, ny * 4.7 + 19.3) * 0.14 +
            valueNoise(nx * 9.5 + 3.2, ny * 9.5 + 41.8) * 0.08;
          // Authentic mineral pigment frost lifts dark blacks into vintage washed charcoal while keeping fold depth
          const darkLiftBoost = 1 + (1 - lum) * 0.72;
          const frost = Math.max(0, macroCloud - 0.3) * 74 * darkLiftBoost;
          const microFleece = (hash2(px, py) - 0.5) * 6;
          const mult = 0.86 + macroCloud * 0.28;
          const nr = clamp255(Math.round(r0 * mult + frost * 0.94 + microFleece));
          const ng = clamp255(Math.round(g0 * mult + frost * 0.96 + microFleece));
          const nb = clamp255(Math.round(b0 * mult + frost * 1.03 + microFleece));
          fd[i] = clamp255(Math.round(r0 + (nr - r0) * fgWeight));
          fd[i + 1] = clamp255(Math.round(g0 + (ng - g0) * fgWeight));
          fd[i + 2] = clamp255(Math.round(b0 + (nb - b0) * fgWeight));
        } else if (fabricWash === 'heavy-cotton') {
          // 450GSM Rue Porter heavyweight combed cotton slub grain (organic, zero grid moire)
          const slubWarp = (valueNoise(px * invW * 135, py * invH * 42) - 0.5) * 14;
          const slubWeft = (valueNoise(px * invW * 38, py * invH * 155) - 0.5) * 12;
          const microKnit = (hash2(px, py) - 0.5) * 9;
          const delta = (slubWarp + slubWeft + microKnit) * (0.78 + lum * 0.35) * fgWeight;
          fd[i] = clamp255(Math.round(r0 + delta));
          fd[i + 1] = clamp255(Math.round(g0 + delta));
          fd[i + 2] = clamp255(Math.round(b0 + delta));
        } else if (fabricWash === 'heather') {
          // Tri-blend marled heather fleece yarn dashes (multi-length horizontal fiber flecks)
          const dashShort = (hash2(Math.floor(px / 3), py) - 0.5) * 26;
          const dashMed = (hash2(Math.floor(px / 8) + 19, Math.floor(py / 2)) - 0.5) * 18;
          const speckSeed = hash2(px, py);
          const speck = speckSeed > 0.85 ? 20 : speckSeed < 0.13 ? -14 : 0;
          const delta = (dashShort + dashMed * 0.65 + speck) * (0.75 + lum * 0.42) * fgWeight;
          fd[i] = clamp255(Math.round(r0 + delta));
          fd[i + 1] = clamp255(Math.round(g0 + delta));
          fd[i + 2] = clamp255(Math.round(b0 + delta * 1.04));
        }
      }
      ctx.putImageData(fImg, 0, 0);
    }

    // 3. Ambient Ground Shadow (subtle vignette floor grounding — skipped on transparent PNG cutout)
    if (shadowIntensity > 0 && backdropMode !== 'transparent') {
      ctx.save();
      const shadowGradient = ctx.createRadialGradient(
        width * 0.5,
        height * 0.84,
        10,
        width * 0.5,
        height * 0.84,
        Math.max(width, height) * 0.65
      );
      shadowGradient.addColorStop(0, `rgba(0,0,0,${0.26 * shadowIntensity})`);
      shadowGradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadowGradient;
      ctx.save();
      ctx.translate(0, height * 0.18);
      ctx.scale(1, 0.42);
      ctx.fillRect(0, 0, width, height * 2.2);
      ctx.restore();
      ctx.restore();
    }

    // 4. Prepare Design Source Buffer (with brightness/contrast pre-applied)
    const designW = designBitmap.width;
    const designH = designBitmap.height;
    const designCanvas = new OffscreenCanvas(designW, designH);
    const designCtx = designCanvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
    designCtx.filter = `brightness(${lightingBrightness}%) contrast(${lightingContrast}%)`;
    if (placement?.flipX) {
      designCtx.save();
      designCtx.translate(designW, 0);
      designCtx.scale(-1, 1);
      designCtx.drawImage(designBitmap, 0, 0);
      designCtx.restore();
    } else {
      designCtx.drawImage(designBitmap, 0, 0);
    }
    designCtx.filter = 'none';
    const designPixels = designCtx.getImageData(0, 0, designW, designH).data;

    // Smart White-Bounding-Box Knockout for fabric, cylindrical, and paper substrates:
    // If all 4 corners of the artwork are opaque white (#f7f7f7+), smoothly knock out the white background box
    // so logos/graphics print as die-cut ink without an opaque white square patch on dark or colored garments.
    if (
      (substrateType === 'fabric' || substrateType === 'cylindrical' || substrateType === 'paper') &&
      designW > 8 &&
      designH > 8
    ) {
      const cIdx = [0, (designW - 1) * 4, (designH - 1) * designW * 4, ((designH - 1) * designW + (designW - 1)) * 4];
      const allCornersOpaqueWhite = cIdx.every(
        (ci) =>
          designPixels[ci + 3] > 245 &&
          designPixels[ci] > 246 &&
          designPixels[ci + 1] > 246 &&
          designPixels[ci + 2] > 246
      );
      if (allCornersOpaqueWhite) {
        for (let i = 0; i < designPixels.length; i += 4) {
          const r = designPixels[i];
          const g = designPixels[i + 1];
          const b = designPixels[i + 2];
          const minC = Math.min(r, g, b);
          const maxC = Math.max(r, g, b);
          if (minC > 236 && maxC - minC < 12) {
            const keep = clamp((252 - minC) / 16, 0, 1);
            designPixels[i + 3] = Math.round(designPixels[i + 3] * keep);
          }
        }
      }
    }

    // Determine target placement rectangle
    const {
      top,
      left,
      width: pWidth,
      rotate = 0,
      skewX = 0,
      skewY = 0,
      opacity = 0.94,
      useCornerPinning,
      curve = 0,
    } = placement;
    const x = (left / 100) * width;
    const y = (top / 100) * height;
    const w = Math.max(4, (pWidth / 100) * width);
    const aspect = designW / Math.max(1, designH);
    const h = Math.max(4, w / aspect);

    const activeFinish = resolveFinish(printFinish, substrateType);
    const effDisplacement =
      displacementIntensity > 0
        ? displacementIntensity
        : substrateType === 'fabric'
          ? 10
          : substrateType === 'paper'
            ? 3
            : 0;
    const effCylindrical = useCylindricalWrap || substrateType === 'cylindrical';

    // 5. Render Warped Artwork Layer into a full-size (or cropped) buffer using:
    //    - 4-point corner pinning OR affine rotate/skew OR cylindrical 3D projection
    //    - Real luminance-gradient displacement map derived from underlying substrate
    const pad = Math.ceil(Math.max(w, h) * 0.35 + effDisplacement * 2 + 12);
    let minX = 0;
    let minY = 0;
    let maxX = width;
    let maxY = height;

    if (allOverPattern) {
      minX = 0;
      minY = 0;
      maxX = width;
      maxY = height;
    } else if (useCornerPinning && cornerPoints) {
      minX = clamp(Math.floor(Math.min(cornerPoints.topLeft.x, cornerPoints.bottomLeft.x)) - 8, 0, width - 1);
      maxX = clamp(Math.ceil(Math.max(cornerPoints.topRight.x, cornerPoints.bottomRight.x)) + 8, 1, width);
      minY = clamp(Math.floor(Math.min(cornerPoints.topLeft.y, cornerPoints.topRight.y)) - 8, 0, height - 1);
      maxY = clamp(Math.ceil(Math.max(cornerPoints.bottomLeft.y, cornerPoints.bottomRight.y)) + 8, 1, height);
    } else {
      minX = clamp(Math.floor(x - pad), 0, width - 1);
      maxX = clamp(Math.ceil(x + w + pad), 1, width);
      minY = clamp(Math.floor(y - pad), 0, height - 1);
      maxY = clamp(Math.ceil(y + h + pad), 1, height);
    }

    const boxW = Math.max(1, maxX - minX);
    const boxH = Math.max(1, maxY - minY);

    // Read underlying substrate pixels in the bounding box
    const bgRegion = ctx.getImageData(minX, minY, boxW, boxH);
    const bgData = bgRegion.data;

    // Build smoothed luminance buffer for displacement gradients + fold shadow bleed + specular pass
    const lumMap = new Float32Array(boxW * boxH);
    let lumSum = 0;
    for (let i = 0, p = 0; i < bgData.length; i += 4, p++) {
      const l = 0.2126 * bgData[i] + 0.7152 * bgData[i + 1] + 0.0722 * bgData[i + 2];
      lumMap[p] = l;
      lumSum += l;
    }
    const meanLum = Math.max(28, lumSum / Math.max(1, lumMap.length));

    // 2-pass smoothed luminance map so displacement follows broad garment folds — NEVER high-frequency fabric grain/wash noise!
    const smoothTmp = new Float32Array(boxW * boxH);
    const smoothLum = new Float32Array(boxW * boxH);
    const blurLumPass = (src: Float32Array, dst: Float32Array, r: number) => {
      for (let py = 0; py < boxH; py++) {
        const row = py * boxW;
        for (let px = 0; px < boxW; px++) {
          let sum = 0;
          let cnt = 0;
          for (let k = -r; k <= r; k++) {
            const nx = px + k;
            if (nx >= 0 && nx < boxW) {
              sum += src[row + nx];
              cnt++;
            }
          }
          smoothTmp[row + px] = sum / cnt;
        }
      }
      for (let px = 0; px < boxW; px++) {
        for (let py = 0; py < boxH; py++) {
          let sum = 0;
          let cnt = 0;
          for (let k = -r; k <= r; k++) {
            const ny = py + k;
            if (ny >= 0 && ny < boxH) {
              sum += smoothTmp[ny * boxW + px];
              cnt++;
            }
          }
          dst[py * boxW + px] = sum / cnt;
        }
      }
    };
    blurLumPass(lumMap, smoothLum, 4);

    // Precompute inverse affine transform for non-pinned placement
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rad = (-rotate * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const skX = Math.tan((-skewX * Math.PI) / 180);
    const skY = Math.tan((-skewY * Math.PI) / 180);

    // Scale displacement proportionally to image resolution (so 2400px exports match 600px previews)
    const resScale = width / 600;
    const dispScale = effDisplacement * 0.14 * resScale;

    // Sample design RGBA with bilinear filtering
    const sampleDesign = (u: number, v: number, out: [number, number, number, number]): boolean => {
      if (u < 0 || u >= 1 || v < 0 || v >= 1) {
        return false;
      }
      const sx = u * (designW - 1);
      const sy = v * (designH - 1);
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = x0 + 1 < designW ? x0 + 1 : x0;
      const y1 = y0 + 1 < designH ? y0 + 1 : y0;
      const dx = sx - x0;
      const dy = sy - y0;
      const w00 = (1 - dx) * (1 - dy);
      const w10 = dx * (1 - dy);
      const w01 = (1 - dx) * dy;
      const w11 = dx * dy;

      const i00 = (y0 * designW + x0) * 4;
      const i10 = (y0 * designW + x1) * 4;
      const i01 = (y1 * designW + x0) * 4;
      const i11 = (y1 * designW + x1) * 4;

      const a =
        designPixels[i00 + 3] * w00 +
        designPixels[i10 + 3] * w10 +
        designPixels[i01 + 3] * w01 +
        designPixels[i11 + 3] * w11;
      if (a < 2) {
        return false;
      }

      // Optional 1-click Artwork Shape Mask (Rounded Patch, Circular Badge, or Soft Vintage Concert-Tee Fade)
      let maskAlpha = 1;
      if (artworkMaskShape === 'circle') {
        const d = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2);
        if (d >= 1) {
          return false;
        }
        if (d > 0.96) {
          maskAlpha = clamp((1 - d) / 0.04, 0, 1);
        }
      } else if (artworkMaskShape === 'rounded') {
        const r = 0.14;
        const ax = Math.max(0, Math.abs(u - 0.5) - (0.5 - r));
        const ay = Math.max(0, Math.abs(v - 0.5) - (0.5 - r));
        const d = Math.hypot(ax, ay);
        if (d >= r) {
          return false;
        }
        if (d > r - 0.015) {
          maskAlpha = clamp((r - d) / 0.015, 0, 1);
        }
      } else if (artworkMaskShape === 'soft-fade') {
        const d = Math.hypot((u - 0.5) * 2.05, (v - 0.5) * 2.05);
        if (d >= 1) {
          return false;
        }
        if (d > 0.58) {
          const t = clamp((1 - d) / 0.42, 0, 1);
          maskAlpha = t * t * (3 - 2 * t); // smoothstep feathered vintage concert-tee edge
        }
      }

      const finalA = a * maskAlpha;
      if (finalA < 2) {
        return false;
      }

      out[0] = designPixels[i00] * w00 + designPixels[i10] * w10 + designPixels[i01] * w01 + designPixels[i11] * w11;
      out[1] =
        designPixels[i00 + 1] * w00 +
        designPixels[i10 + 1] * w10 +
        designPixels[i01 + 1] * w01 +
        designPixels[i11 + 1] * w11;
      out[2] =
        designPixels[i00 + 2] * w00 +
        designPixels[i10 + 2] * w10 +
        designPixels[i01 + 2] * w01 +
        designPixels[i11 + 2] * w11;
      out[3] = finalA;
      return true;
    };

    // Map screen pixel -> normalized design (u, v) + cylindrical cosine shading
    const mapToUV = (screenX: number, screenY: number): { u: number; v: number; cylShade: number } | null => {
      if (allOverPattern) {
        minX = 0;
        minY = 0;
        maxX = width;
        maxY = height;
      } else if (useCornerPinning && cornerPoints) {
        const src = getBilinearUV(screenX, screenY, cornerPoints, width, height);
        return { u: src.u, v: src.v, cylShade: 1 };
      }

      // Inverse rotate & skew around placement center
      const relX = screenX - cx;
      const relY = screenY - cy;
      const rx = relX * cosR - relY * sinR;
      const ry = relX * sinR + relY * cosR;
      const ux = rx + ry * skX;
      const uy = ry + rx * skY;

      let u = (ux + w / 2) / w;
      let v = (uy + h / 2) / h;

      if (allOverPattern) {
        // Luxury All-Over Print (AOP) repeat: Brick, Grid, or Diagonal (30 deg fashion monogram)
        const scalePitch = 0.56;
        let pu = u;
        let pv = v;
        if (patternRepeatStyle === 'diagonal') {
          const dCos = 0.8660254; // cos(30 deg)
          const dSin = 0.5; // sin(30 deg)
          pu = u * dCos - v * dSin;
          pv = u * dSin + v * dCos;
        }
        const rowIdx = Math.floor(pv / scalePitch);
        const stagger = patternRepeatStyle === 'grid' ? 0 : rowIdx & 1 ? 0.5 : 0;
        const colCoord = pu / scalePitch + stagger;
        const rowCoord = pv / scalePitch;
        const cellU = colCoord - Math.floor(colCoord);
        const cellV = rowCoord - Math.floor(rowCoord);
        const padMargin = 0.08;
        if (cellU < padMargin || cellU > 1 - padMargin || cellV < padMargin || cellV > 1 - padMargin) {
          return null;
        }
        return {
          u: (cellU - padMargin) / (1 - padMargin * 2),
          v: (cellV - padMargin) / (1 - padMargin * 2),
          cylShade: 1,
        };
      }

      if (Math.abs(curve) > 0.1) {
        // Parabolic / sinusoidal vertical arc curvature for curved surfaces and arched chest prints
        const clampedU = clamp(u, 0, 1);
        const arcShift = Math.sin(clampedU * Math.PI) * (curve / 90) * 0.28;
        v -= arcShift;
      }

      if (u < -0.05 || u > 1.05 || v < -0.05 || v > 1.05) {
        return null;
      }

      let cylShade = 1;
      if (effCylindrical) {
        // True cylindrical surface projection: u in [0,1] -> [-1,1] -> asin foreshortening
        const nu = u * 2 - 1;
        if (Math.abs(nu) >= 0.995) {
          return null;
        }
        const theta = Math.asin(clamp(nu, -0.995, 0.995));
        const cosT = Math.cos(theta);
        // Subtle vertical perspective curvature across cylinder
        const arcOffset = (1 - cosT) * 0.055;
        u = (theta / (Math.PI / 2)) * 0.5 + 0.5;
        v = v - arcOffset;
        cylShade = 0.72 + 0.28 * cosT;
      }

      return { u, v, cylShade };
    };

    // First pass: render warped + displaced artwork into local RGBA buffer (for bevel/emboss/deboss support)
    const artBuf = new Float32Array(boxW * boxH * 4);
    const cylBuf = new Float32Array(boxW * boxH);
    const tmpRgba: [number, number, number, number] = [0, 0, 0, 0];

    for (let py = 0; py < boxH; py++) {
      const sy = minY + py;
      const yPrev = py > 0 ? py - 1 : 0;
      const yNext = py < boxH - 1 ? py + 1 : boxH - 1;
      for (let px = 0; px < boxW; px++) {
        const sx = minX + px;
        // Strictly mask All-Over Print strictly inside foreground product silhouette (zero backdrop spill)
        if (allOverPattern && studioBgMask && studioBgMask[sy * width + sx] === 1) {
          continue;
        }
        let sampleX = sx;
        let sampleY = sy;

        if (dispScale > 0.01) {
          const xPrev = px > 0 ? px - 1 : 0;
          const xNext = px < boxW - 1 ? px + 1 : boxW - 1;
          const gx = (smoothLum[py * boxW + xNext] - smoothLum[py * boxW + xPrev]) * 0.5;
          const gy = (smoothLum[yNext * boxW + px] - smoothLum[yPrev * boxW + px]) * 0.5;
          sampleX += gx * dispScale;
          sampleY += gy * dispScale;
        }

        const mapped = mapToUV(sampleX, sampleY);
        if (!mapped) {
          continue;
        }

        if (sampleDesign(mapped.u, mapped.v, tmpRgba)) {
          const idx = (py * boxW + px) * 4;
          artBuf[idx] = tmpRgba[0];
          artBuf[idx + 1] = tmpRgba[1];
          artBuf[idx + 2] = tmpRgba[2];
          artBuf[idx + 3] = tmpRgba[3];
          cylBuf[py * boxW + px] = mapped.cylShade;
        }
      }
    }

    // Second & Third Pass: Physical Material Shading + Fold Shadow Bleed + Specular Highlight Screen
    const shadowBleedStrength =
      activeFinish === 'dtg'
        ? 0.88
        : activeFinish === 'screen_print'
          ? 0.65
          : activeFinish === 'embroidery'
            ? 0.72
            : activeFinish === 'glossy'
              ? 0.55
              : 0.75;

    const specularStrength =
      activeFinish === 'glossy'
        ? 0.65 + reflectionIntensity * 0.35
        : activeFinish === 'gold_foil' || activeFinish === 'silver_foil'
          ? 0.85
          : activeFinish === 'screen_print'
            ? 0.18
            : activeFinish === 'embroidery'
              ? 0.25
              : 0.08;

    for (let py = 0; py < boxH; py++) {
      const yPrev = py > 0 ? py - 1 : 0;
      const yNext = py < boxH - 1 ? py + 1 : boxH - 1;
      for (let px = 0; px < boxW; px++) {
        const pIdx = py * boxW + px;
        const idx = pIdx * 4;
        const artA = artBuf[idx + 3];
        if (artA < 2) {
          continue;
        }

        const bgR = bgData[idx];
        const bgG = bgData[idx + 1];
        const bgB = bgData[idx + 2];
        const lum = lumMap[pIdx];
        const cylShade = cylBuf[pIdx] || 1;

        // Normalized fold shadow factor: preserves white ink on dark shirts while darkening folds
        const rawFold = clamp(lum / meanLum, 0.32, 1.14);
        const foldShade = (1 - shadowBleedStrength + shadowBleedStrength * rawFold) * cylShade;

        let outR = artBuf[idx];
        let outG = artBuf[idx + 1];
        let outB = artBuf[idx + 2];
        let effAlpha = (artA / 255) * opacity;

        if (activeFinish === 'dtg') {
          // Subtle cotton weave micro-texture from raw vs smoothed luminance
          const microGrain = clamp(1 + (lum - smoothLum[pIdx]) * 0.008, 0.86, 1.1);
          outR *= foldShade * microGrain;
          outG *= foldShade * microGrain;
          outB *= foldShade * microGrain;
          effAlpha *= 0.94;
        } else if (activeFinish === 'screen_print') {
          outR *= foldShade;
          outG *= foldShade;
          outB *= foldShade;
        } else if (activeFinish === 'puff_print') {
          const xPrev2 = px > 1 ? px - 2 : 0;
          const xNext2 = px < boxW - 2 ? px + 2 : boxW - 1;
          const yPrev2 = py > 1 ? py - 2 : 0;
          const yNext2 = py < boxH - 2 ? py + 2 : boxH - 1;
          const alphaTL = artBuf[(yPrev2 * boxW + xPrev2) * 4 + 3];
          const alphaBR = artBuf[(yNext2 * boxW + xNext2) * 4 + 3];
          const puffBevel = (alphaBR - alphaTL) / 255;
          const pillowHighlight = puffBevel > 0 ? puffBevel * 34 : 0;
          const pillowShadow = puffBevel < 0 ? 1 + puffBevel * 0.36 : 1;
          const rubberGrain = 0.98 + 0.03 * Math.sin(px * 0.7 + py * 0.7);
          outR = outR * foldShade * pillowShadow * rubberGrain + pillowHighlight;
          outG = outG * foldShade * pillowShadow * rubberGrain + pillowHighlight;
          outB = outB * foldShade * pillowShadow * rubberGrain + pillowHighlight;
          effAlpha = clamp(effAlpha * 1.04, 0, 1);
        } else if (activeFinish === 'vintage_cracked') {
          const crackleWave =
            Math.sin(px * 0.21 + Math.cos(py * 0.17) * 3.6) * Math.cos(py * 0.27 - Math.sin(px * 0.13) * 3.1);
          const washFade = 0.91 + (lum - smoothLum[pIdx]) * 0.01;
          outR = outR * foldShade * washFade + 8;
          outG = outG * foldShade * washFade + 8;
          outB = outB * foldShade * washFade + 8;
          if (crackleWave > 0.76) {
            const fissure = clamp((crackleWave - 0.76) / 0.22, 0, 0.85);
            effAlpha *= 1 - fissure;
          } else {
            effAlpha *= 0.9;
          }
        } else if (activeFinish === 'embroidery') {
          const xPrev = px > 0 ? px - 1 : 0;
          const xNext = px < boxW - 1 ? px + 1 : boxW - 1;
          const bevel = (artBuf[(yPrev * boxW + xPrev) * 4 + 3] - artBuf[(yNext * boxW + xNext) * 4 + 3]) / 255;
          // Diagonal thread ridge pattern
          const stitch = 0.93 + 0.14 * Math.sin((px + py) * 1.15);
          const relief = 1 + bevel * 0.28;
          outR = outR * foldShade * stitch * relief;
          outG = outG * foldShade * stitch * relief;
          outB = outB * foldShade * stitch * relief;
        } else if (activeFinish === 'gold_foil' || activeFinish === 'silver_foil') {
          const diag = (px / boxW) * 0.65 + (py / boxH) * 0.35;
          const shimmer = 0.72 + 0.38 * Math.sin(diag * Math.PI * 3.2 + (lum / 255) * 2.5);
          if (activeFinish === 'gold_foil') {
            outR = 236 * shimmer * foldShade;
            outG = 192 * shimmer * foldShade;
            outB = 92 * shimmer * foldShade;
          } else {
            outR = 224 * shimmer * foldShade;
            outG = 230 * shimmer * foldShade;
            outB = 238 * shimmer * foldShade;
          }
        } else if (activeFinish === 'deboss') {
          const xPrev = px > 0 ? px - 1 : 0;
          const xNext = px < boxW - 1 ? px + 1 : boxW - 1;
          const bevel = (artBuf[(yNext * boxW + xNext) * 4 + 3] - artBuf[(yPrev * boxW + xPrev) * 4 + 3]) / 255;
          const depthFactor = 0.74 + bevel * 0.28;
          outR = bgR * depthFactor;
          outG = bgG * depthFactor;
          outB = bgB * depthFactor;
          effAlpha = (artA / 255) * 0.88;
        } else {
          // Glossy / device / ceramic
          outR *= foldShade;
          outG *= foldShade;
          outB *= foldShade;
        }

        // Specular Highlight Screen Pass (glossy highlights & sunlit ridges shine OVER artwork)
        if (specularStrength > 0.01 && lum > 195) {
          const spec = clamp(((lum - 195) / 60) * specularStrength, 0, 0.85);
          outR = 255 - (255 - clamp255(outR)) * (1 - spec);
          outG = 255 - (255 - clamp255(outG)) * (1 - spec);
          outB = 255 - (255 - clamp255(outB)) * (1 - spec);
        }

        // Alpha-masked Studio Glare / Gloss Reflection Pass (strictly clipped to non-transparent ink pixels — zero rectangular halo!)
        if (reflectionIntensity > 0.01) {
          const diagPos = (px / Math.max(1, boxW)) * 0.55 + (py / Math.max(1, boxH)) * 0.45;
          if (diagPos < 0.55) {
            const finishGlareScale =
              activeFinish === 'glossy' || activeFinish === 'gold_foil' || activeFinish === 'silver_foil'
                ? 0.34
                : activeFinish === 'puff_print' || activeFinish === 'screen_print'
                  ? 0.22
                  : 0.1;
            const glareFalloff = Math.max(0, 1 - diagPos / 0.55);
            const glare = clamp(glareFalloff * glareFalloff * finishGlareScale * reflectionIntensity, 0, 0.45);
            outR = 255 - (255 - clamp255(outR)) * (1 - glare);
            outG = 255 - (255 - clamp255(outG)) * (1 - glare);
            outB = 255 - (255 - clamp255(outB)) * (1 - glare);
          }
        }

        // Alpha composite over substrate
        const invA = 1 - effAlpha;
        bgData[idx] = clamp255(Math.round(outR * effAlpha + bgR * invA));
        bgData[idx + 1] = clamp255(Math.round(outG * effAlpha + bgG * invA));
        bgData[idx + 2] = clamp255(Math.round(outB * effAlpha + bgB * invA));
      }
    }

    ctx.putImageData(bgRegion, minX, minY);

    // 5b. Multi-Zone 2nd Print Hit (Neck Tag, Left/Right Sleeve, Hem Patch) with INDEPENDENT Print Finish & Fold Warp ($0 credits)
    if (secondaryPlacement?.enabled && !allOverPattern) {
      const secBmp = secondaryBitmap || designBitmap;
      const secW = secBmp.width;
      const secH = secBmp.height;
      const secCanvas = new OffscreenCanvas(secW, secH);
      const secCtx = secCanvas.getContext('2d', {
        willReadFrequently: true,
      }) as OffscreenCanvasRenderingContext2D | null;
      if (secCtx) {
        secCtx.filter = `brightness(${lightingBrightness}%) contrast(${lightingContrast}%)`;
        secCtx.drawImage(secBmp, 0, 0);
        secCtx.filter = 'none';
        const secPx = secCtx.getImageData(0, 0, secW, secH).data;

        // Smart white-box knockout on uploaded JPEG secondary logos/patches
        if (secW > 8 && secH > 8) {
          const cIdx = [0, (secW - 1) * 4, (secH - 1) * secW * 4, ((secH - 1) * secW + (secW - 1)) * 4];
          const allWhite = cIdx.every(
            (ci) => secPx[ci + 3] > 245 && secPx[ci] > 246 && secPx[ci + 1] > 246 && secPx[ci + 2] > 246
          );
          if (allWhite) {
            for (let i = 0; i < secPx.length; i += 4) {
              const minC = Math.min(secPx[i], secPx[i + 1], secPx[i + 2]);
              const maxC = Math.max(secPx[i], secPx[i + 1], secPx[i + 2]);
              if (minC > 236 && maxC - minC < 12) {
                secPx[i + 3] = Math.round(secPx[i + 3] * clamp((252 - minC) / 16, 0, 1));
              }
            }
          }
        }

        const secFinish =
          secondaryPlacement.finish && secondaryPlacement.finish !== 'auto' ? secondaryPlacement.finish : activeFinish;
        const sx = (secondaryPlacement.left / 100) * width;
        const sy = (secondaryPlacement.top / 100) * height;
        const swPx = Math.max(8, (secondaryPlacement.width / 100) * width);
        const shPx = Math.max(8, swPx / Math.max(0.1, secW / Math.max(1, secH)));
        const secAngle = ((secondaryPlacement.rotate || 0) * Math.PI) / 180;
        const secCos = Math.cos(-secAngle);
        const secSin = Math.sin(-secAngle);
        const secCx = sx + swPx / 2;
        const secCy = sy + shPx / 2;
        const secOp = secondaryPlacement.opacity ?? 0.92;

        const sPad = Math.ceil(Math.hypot(swPx, shPx) * 0.55) + 6;
        const sMinX = Math.max(0, Math.floor(secCx - sPad));
        const sMinY = Math.max(0, Math.floor(secCy - sPad));
        const sMaxX = Math.min(width, Math.ceil(secCx + sPad));
        const sMaxY = Math.min(height, Math.ceil(secCy + sPad));
        const sRegW = sMaxX - sMinX;
        const sRegH = sMaxY - sMinY;

        if (sRegW > 0 && sRegH > 0) {
          const sReg = ctx.getImageData(sMinX, sMinY, sRegW, sRegH);
          const sd = sReg.data;

          // Build smoothed local luminance map so 2nd hit wraps over macro garment folds without grain jitter
          const secLum = new Float32Array(sRegW * sRegH);
          let secLumSum = 0;
          for (let p = 0, i = 0; p < secLum.length; p++, i += 4) {
            const l = 0.2126 * sd[i] + 0.7152 * sd[i + 1] + 0.0722 * sd[i + 2];
            secLum[p] = l;
            secLumSum += l;
          }
          const secMeanLum = Math.max(28, secLumSum / Math.max(1, secLum.length));
          const secSmoothTmp = new Float32Array(sRegW * sRegH);
          const secSmoothLum = new Float32Array(sRegW * sRegH);
          const sr = 3;
          for (let py = 0; py < sRegH; py++) {
            const row = py * sRegW;
            for (let px = 0; px < sRegW; px++) {
              let sum = 0;
              let cnt = 0;
              for (let k = -sr; k <= sr; k++) {
                const nx = px + k;
                if (nx >= 0 && nx < sRegW) {
                  sum += secLum[row + nx];
                  cnt++;
                }
              }
              secSmoothTmp[row + px] = sum / cnt;
            }
          }
          for (let px = 0; px < sRegW; px++) {
            for (let py = 0; py < sRegH; py++) {
              let sum = 0;
              let cnt = 0;
              for (let k = -sr; k <= sr; k++) {
                const ny = py + k;
                if (ny >= 0 && ny < sRegH) {
                  sum += secSmoothTmp[ny * sRegW + px];
                  cnt++;
                }
              }
              secSmoothLum[py * sRegW + px] = sum / cnt;
            }
          }

          // Pass 1: Bilinear warped & fold-displaced secondary artwork buffer (needed for 3D puff/embroidery/deboss bevels)
          const secArt = new Uint8ClampedArray(sRegW * sRegH * 4);
          const dispScale = effDisplacement * 0.012;
          for (let py = 0; py < sRegH; py++) {
            const absY = sMinY + py;
            const y0 = py > 0 ? py - 1 : 0;
            const y2 = py < sRegH - 1 ? py + 1 : sRegH - 1;
            for (let px = 0; px < sRegW; px++) {
              const absX = sMinX + px;
              if (studioBgMask && studioBgMask[absY * width + absX]) {
                continue;
              }
              const x0 = px > 0 ? px - 1 : 0;
              const x2 = px < sRegW - 1 ? px + 1 : sRegW - 1;
              const gradX = (secSmoothLum[py * sRegW + x2] - secSmoothLum[py * sRegW + x0]) * dispScale;
              const gradY = (secSmoothLum[y2 * sRegW + px] - secSmoothLum[y0 * sRegW + px]) * dispScale;

              const dx = absX + gradX - secCx;
              const dy = absY + gradY - secCy;
              const rx = dx * secCos - dy * secSin + swPx / 2;
              const ry = dx * secSin + dy * secCos + shPx / 2;
              const u = rx / swPx;
              const v = ry / shPx;
              if (u < 0 || u >= 1 || v < 0 || v >= 1) {
                continue;
              }

              // Bilinear texture lookup for crisp small sleeve patches & woven neck tags
              const fx = u * (secW - 1);
              const fy = v * (secH - 1);
              const ix = Math.floor(fx);
              const iy = Math.floor(fy);
              const ix1 = Math.min(secW - 1, ix + 1);
              const iy1 = Math.min(secH - 1, iy + 1);
              const wx = fx - ix;
              const wy = fy - iy;
              const i00 = (iy * secW + ix) * 4;
              const i10 = (iy * secW + ix1) * 4;
              const i01 = (iy1 * secW + ix) * 4;
              const i11 = (iy1 * secW + ix1) * 4;
              const w00 = (1 - wx) * (1 - wy);
              const w10 = wx * (1 - wy);
              const w01 = (1 - wx) * wy;
              const w11 = wx * wy;
              const artA = secPx[i00 + 3] * w00 + secPx[i10 + 3] * w10 + secPx[i01 + 3] * w01 + secPx[i11 + 3] * w11;
              if (artA < 3) {
                continue;
              }
              const oIdx = (py * sRegW + px) * 4;
              secArt[oIdx] = secPx[i00] * w00 + secPx[i10] * w10 + secPx[i01] * w01 + secPx[i11] * w11;
              secArt[oIdx + 1] =
                secPx[i00 + 1] * w00 + secPx[i10 + 1] * w10 + secPx[i01 + 1] * w01 + secPx[i11 + 1] * w11;
              secArt[oIdx + 2] =
                secPx[i00 + 2] * w00 + secPx[i10 + 2] * w10 + secPx[i01 + 2] * w01 + secPx[i11 + 2] * w11;
              secArt[oIdx + 3] = Math.round(artA);
            }
          }

          // Pass 2: Independent Material Finish Shading (Puff Ink, Embroidery, Vintage, DTG, Foil, Deboss)
          const secShadowBleed =
            secFinish === 'gold_foil' || secFinish === 'silver_foil'
              ? 0.28
              : secFinish === 'puff_print' || secFinish === 'embroidery'
                ? 0.4
                : 0.56;

          for (let py = 0; py < sRegH; py++) {
            const yPrev = py > 0 ? py - 1 : 0;
            const yNext = py < sRegH - 1 ? py + 1 : sRegH - 1;
            const yPrev2 = py > 1 ? py - 2 : 0;
            const yNext2 = py < sRegH - 2 ? py + 2 : sRegH - 1;
            for (let px = 0; px < sRegW; px++) {
              const pIdx = py * sRegW + px;
              const bi = pIdx * 4;
              const artA = secArt[bi + 3];
              if (artA < 3) {
                continue;
              }
              const bgR = sd[bi];
              const bgG = sd[bi + 1];
              const bgB = sd[bi + 2];
              const lum = secLum[pIdx];
              const rawFold = clamp(lum / secMeanLum, 0.36, 1.14);
              const foldShade = 1 - secShadowBleed + secShadowBleed * rawFold;

              let outR = secArt[bi];
              let outG = secArt[bi + 1];
              let outB = secArt[bi + 2];
              let effA = (artA / 255) * secOp;

              if (secFinish === 'puff_print') {
                const xPrev2 = px > 1 ? px - 2 : 0;
                const xNext2 = px < sRegW - 2 ? px + 2 : sRegW - 1;
                const puffBevel =
                  (secArt[(yNext2 * sRegW + xNext2) * 4 + 3] - secArt[(yPrev2 * sRegW + xPrev2) * 4 + 3]) / 255;
                const hi = puffBevel > 0 ? puffBevel * 36 : 0;
                const sh = puffBevel < 0 ? 1 + puffBevel * 0.36 : 1;
                const grain = 0.98 + 0.03 * Math.sin(px * 0.75 + py * 0.75);
                outR = outR * foldShade * sh * grain + hi;
                outG = outG * foldShade * sh * grain + hi;
                outB = outB * foldShade * sh * grain + hi;
                effA = clamp(effA * 1.04, 0, 1);
              } else if (secFinish === 'embroidery') {
                const xPrev = px > 0 ? px - 1 : 0;
                const xNext = px < sRegW - 1 ? px + 1 : sRegW - 1;
                const bevel = (secArt[(yPrev * sRegW + xPrev) * 4 + 3] - secArt[(yNext * sRegW + xNext) * 4 + 3]) / 255;
                const stitch = 0.92 + 0.16 * Math.sin((px + py) * 1.35);
                const relief = 1 + bevel * 0.32;
                outR = outR * foldShade * stitch * relief;
                outG = outG * foldShade * stitch * relief;
                outB = outB * foldShade * stitch * relief;
              } else if (secFinish === 'vintage_cracked') {
                const crackle =
                  Math.sin(px * 0.25 + Math.cos(py * 0.21) * 3.4) * Math.cos(py * 0.31 - Math.sin(px * 0.17) * 3.0);
                outR = outR * foldShade * 0.91 + 8;
                outG = outG * foldShade * 0.91 + 8;
                outB = outB * foldShade * 0.91 + 8;
                if (crackle > 0.74) {
                  effA *= 1 - clamp((crackle - 0.74) / 0.22, 0, 0.84);
                } else {
                  effA *= 0.9;
                }
              } else if (secFinish === 'gold_foil' || secFinish === 'silver_foil') {
                const diag = (px / Math.max(1, sRegW)) * 0.65 + (py / Math.max(1, sRegH)) * 0.35;
                const shimmer = 0.74 + 0.36 * Math.sin(diag * Math.PI * 3.4 + (lum / 255) * 2.4);
                if (secFinish === 'gold_foil') {
                  outR = 236 * shimmer * foldShade;
                  outG = 192 * shimmer * foldShade;
                  outB = 92 * shimmer * foldShade;
                } else {
                  outR = 224 * shimmer * foldShade;
                  outG = 230 * shimmer * foldShade;
                  outB = 238 * shimmer * foldShade;
                }
              } else if (secFinish === 'deboss') {
                const xPrev = px > 0 ? px - 1 : 0;
                const xNext = px < sRegW - 1 ? px + 1 : sRegW - 1;
                const bevel = (secArt[(yNext * sRegW + xNext) * 4 + 3] - secArt[(yPrev * sRegW + xPrev) * 4 + 3]) / 255;
                const depth = 0.74 + bevel * 0.28;
                outR = bgR * depth;
                outG = bgG * depth;
                outB = bgB * depth;
                effA = (artA / 255) * 0.88;
              } else if (secFinish === 'dtg') {
                const weave = 0.96 + 0.06 * Math.sin(px * 1.4) * Math.cos(py * 1.4);
                outR *= foldShade * weave;
                outG *= foldShade * weave;
                outB *= foldShade * weave;
                effA *= 0.94;
              } else {
                outR *= foldShade;
                outG *= foldShade;
                outB *= foldShade;
              }

              const invA = 1 - effA;
              sd[bi] = clamp255(Math.round(outR * effA + bgR * invA));
              sd[bi + 1] = clamp255(Math.round(outG * effA + bgG * invA));
              sd[bi + 2] = clamp255(Math.round(outB * effA + bgB * invA));
            }
          }
          ctx.putImageData(sReg, sMinX, sMinY);
        }
      }
    }

    const paintStudioBackdropCanvas = (
      targetCtx: OffscreenCanvasRenderingContext2D,
      bw: number,
      bh: number,
      mode: Exclude<BackdropMode, 'original' | 'transparent'>,
      customHex: string,
      gradId: StudioGradientId
    ) => {
      const clean = (customHex || '').replace('#', '').trim();
      const customRgb: [number, number, number] = /^[0-9a-fA-F]{6}$/.test(clean)
        ? [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)]
        : [234, 227, 214];
      const paletteMap: Record<Exclude<BackdropMode, 'original' | 'transparent'>, [number, number, number]> = {
        'warm-sand': [234, 227, 214],
        'studio-mist': [216, 220, 227],
        obsidian: [17, 18, 24],
        gradient: [232, 206, 198],
        custom: customRgb,
      };
      const [tr, tg, tb] = paletteMap[mode];
      const cx = bw * 0.5;
      const cy = bh * 0.4;
      const rOuter = Math.hypot(bw * 0.65, bh * 0.65);

      if (mode === 'obsidian') {
        const grad = targetCtx.createRadialGradient(cx, cy, rOuter * 0.06, cx, cy, rOuter);
        grad.addColorStop(0, `rgb(${clamp255(tr + 20)}, ${clamp255(tg + 20)}, ${clamp255(tb + 24)})`);
        grad.addColorStop(1, `rgb(${tr}, ${tg}, ${tb})`);
        targetCtx.fillStyle = grad;
        targetCtx.fillRect(0, 0, bw, bh);
      } else if (mode === 'gradient') {
        const lin = targetCtx.createLinearGradient(0, 0, bw, bh);
        const gradStops: Record<StudioGradientId, [string, string, string]> = {
          sunset: ['rgb(247, 216, 198)', 'rgb(224, 206, 212)', 'rgb(186, 196, 224)'],
          ocean: ['rgb(204, 232, 248)', 'rgb(184, 210, 240)', 'rgb(164, 186, 232)'],
          sage: ['rgb(216, 238, 224)', 'rgb(203, 226, 215)', 'rgb(190, 212, 206)'],
          violet: ['rgb(52, 38, 82)', 'rgb(30, 26, 54)', 'rgb(16, 18, 32)'],
        };
        const [s0, s1, s2] = gradStops[gradId] || gradStops.sunset;
        lin.addColorStop(0, s0);
        lin.addColorStop(0.52, s1);
        lin.addColorStop(1, s2);
        targetCtx.fillStyle = lin;
        targetCtx.fillRect(0, 0, bw, bh);

        // Soft studio top-left key-light bloom for dimensional Shots.so depth
        const bloom = targetCtx.createRadialGradient(
          bw * 0.25,
          bh * 0.2,
          0,
          bw * 0.25,
          bh * 0.2,
          Math.max(bw, bh) * 0.65
        );
        bloom.addColorStop(0, gradId === 'violet' ? 'rgba(139, 92, 246, 0.22)' : 'rgba(255, 255, 255, 0.22)');
        bloom.addColorStop(1, 'rgba(255, 255, 255, 0)');
        targetCtx.fillStyle = bloom;
        targetCtx.fillRect(0, 0, bw, bh);
      } else if (mode === 'custom') {
        // Dimensional Shots.so-style studio lighting on any custom/Brand hex color
        const lin = targetCtx.createLinearGradient(0, 0, bw, bh);
        const hiR = clamp255(Math.round(tr + (255 - tr) * 0.14));
        const hiG = clamp255(Math.round(tg + (255 - tg) * 0.14));
        const hiB = clamp255(Math.round(tb + (255 - tb) * 0.14));
        const loR = clamp255(Math.round(tr * 0.78));
        const loG = clamp255(Math.round(tg * 0.78));
        const loB = clamp255(Math.round(tb * 0.82));
        lin.addColorStop(0, `rgb(${hiR}, ${hiG}, ${hiB})`);
        lin.addColorStop(0.5, `rgb(${tr}, ${tg}, ${tb})`);
        lin.addColorStop(1, `rgb(${loR}, ${loG}, ${loB})`);
        targetCtx.fillStyle = lin;
        targetCtx.fillRect(0, 0, bw, bh);

        const bloom = targetCtx.createRadialGradient(
          bw * 0.24,
          bh * 0.18,
          0,
          bw * 0.24,
          bh * 0.18,
          Math.max(bw, bh) * 0.65
        );
        bloom.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
        bloom.addColorStop(1, 'rgba(255, 255, 255, 0)');
        targetCtx.fillStyle = bloom;
        targetCtx.fillRect(0, 0, bw, bh);
      } else {
        const grad = targetCtx.createRadialGradient(cx, cy, rOuter * 0.06, cx, cy, rOuter);
        grad.addColorStop(
          0,
          `rgb(${clamp255(Math.round(tr * 1.03))}, ${clamp255(Math.round(tg * 1.03))}, ${clamp255(Math.round(tb * 1.03))})`
        );
        grad.addColorStop(
          1,
          `rgb(${clamp255(Math.round(tr * 0.94))}, ${clamp255(Math.round(tg * 0.94))}, ${clamp255(Math.round(tb * 0.94))})`
        );
        targetCtx.fillStyle = grad;
        targetCtx.fillRect(0, 0, bw, bh);
      }
    };

    let outputCanvas: OffscreenCanvas = canvas;
    if (!studioBgMask && backdropMode && backdropMode !== 'original' && backdropMode !== 'transparent') {
      // Shots.so-grade Editorial Floating Showcase Card for lifestyle & device photographs
      const targetRatio =
        canvasAspect === '4:5'
          ? 4 / 5
          : canvasAspect === '9:16'
            ? 9 / 16
            : canvasAspect === '16:9'
              ? 16 / 9
              : width >= height
                ? Math.min(1.5, Math.max(1, width / Math.max(1, height)))
                : 1;
      const baseDim = Math.max(width, height);
      const outW = targetRatio >= 1 ? baseDim : Math.round(baseDim * targetRatio);
      const outH = targetRatio >= 1 ? Math.round(baseDim / targetRatio) : baseDim;

      const showcase = new OffscreenCanvas(outW, outH);
      const sctx = showcase.getContext('2d', { alpha: true }) as OffscreenCanvasRenderingContext2D | null;
      if (sctx) {
        paintStudioBackdropCanvas(sctx, outW, outH, backdropMode, customBackdropColor, gradientPreset);

        const padX = Math.round(outW * 0.085);
        const padY = Math.round(outH * 0.085);
        const availW = Math.max(64, outW - padX * 2);
        const availH = Math.max(64, outH - padY * 2);
        const fitScale = Math.min(availW / Math.max(1, width), availH / Math.max(1, height));
        const cardW = Math.round(width * fitScale);
        const cardH = Math.round(height * fitScale);
        const cardX = Math.round((outW - cardW) / 2);
        const cardY = Math.round((outH - cardH) / 2);
        const radius = Math.max(12, Math.round(Math.min(cardW, cardH) * 0.038));
        const isDarkBg = backdropMode === 'obsidian' || (backdropMode === 'gradient' && gradientPreset === 'violet');

        // Multi-layer elevated studio card shadow
        sctx.save();
        sctx.shadowColor = isDarkBg ? 'rgba(0, 0, 0, 0.62)' : 'rgba(15, 23, 42, 0.26)';
        sctx.shadowBlur = Math.max(18, Math.round(Math.min(outW, outH) * 0.06));
        sctx.shadowOffsetX = 0;
        sctx.shadowOffsetY = Math.max(8, Math.round(Math.min(outW, outH) * 0.024));
        sctx.fillStyle = isDarkBg ? '#0f1118' : '#ffffff';
        sctx.beginPath();
        sctx.roundRect(cardX, cardY, cardW, cardH, radius);
        sctx.fill();
        sctx.restore();

        // Rounded clip + crisp photograph composite
        sctx.save();
        sctx.beginPath();
        sctx.roundRect(cardX, cardY, cardW, cardH, radius);
        sctx.clip();
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(canvas, cardX, cardY, cardW, cardH);
        sctx.restore();

        // Frosted glass edge rim highlight
        sctx.save();
        sctx.strokeStyle = isDarkBg ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.58)';
        sctx.lineWidth = Math.max(1, Math.round(outW / 700));
        sctx.beginPath();
        sctx.roundRect(cardX + 0.5, cardY + 0.5, cardW - 1, cardH - 1, radius);
        sctx.stroke();
        sctx.restore();

        outputCanvas = showcase;
      }
    } else if (canvasAspect && canvasAspect !== '1:1') {
      const targetRatio = canvasAspect === '4:5' ? 4 / 5 : canvasAspect === '9:16' ? 9 / 16 : 16 / 9;
      let outW = width;
      let outH = height;
      if (width / height > targetRatio) {
        outH = Math.round(width / targetRatio);
      } else {
        outW = Math.round(height * targetRatio);
      }
      const framed = new OffscreenCanvas(outW, outH);
      const fctx = framed.getContext('2d', { alpha: true }) as OffscreenCanvasRenderingContext2D;
      if (fctx) {
        if (backdropMode !== 'transparent' && backdropMode !== 'original' && activeBackdropRgb && studioBgMask) {
          // Draw ONE continuous unified radial studio cyclorama across the entire outW x outH frame (0% seam)
          paintStudioBackdropCanvas(fctx, outW, outH, backdropMode, customBackdropColor, gradientPreset);

          // Convert inner square's background pixels to pure transparent + soft contact drop shadow
          const tileImg = ctx.getImageData(0, 0, width, height);
          const td = tileImg.data;
          const shadowStrength = backdropMode === 'obsidian' ? 95 : 42;
          for (let p = 0; p < width * height; p++) {
            if (!studioBgMask[p]) {
              continue;
            }
            const i = p * 4;
            let sAlpha = 0;
            if (savedShadowMap && savedSw > 0 && savedSh > 0) {
              const px = p % width;
              const py = (p - px) / width;
              const sx = Math.min(savedSw - 1, Math.max(0, (px >> 2) - savedShOffX));
              const sy = Math.min(savedSh - 1, Math.max(0, (py >> 2) - savedShOffY));
              const sVal = savedShadowMap[sy * savedSw + sx];
              if (sVal > 0.02) {
                sAlpha = clamp255(Math.round(sVal * shadowStrength));
              }
            }
            td[i] = 0;
            td[i + 1] = 0;
            td[i + 2] = 0;
            td[i + 3] = sAlpha;
          }
          ctx.putImageData(tileImg, 0, 0);
        } else if (backdropMode !== 'transparent') {
          // Original studio backdrop: sample edge midpoints & softly feather outer 24px margin
          const samples =
            outW > width
              ? [
                  ctx.getImageData(0, Math.floor(height * 0.25), 1, 1).data,
                  ctx.getImageData(0, Math.floor(height * 0.5), 1, 1).data,
                  ctx.getImageData(0, Math.floor(height * 0.75), 1, 1).data,
                  ctx.getImageData(width - 1, Math.floor(height * 0.25), 1, 1).data,
                  ctx.getImageData(width - 1, Math.floor(height * 0.5), 1, 1).data,
                  ctx.getImageData(width - 1, Math.floor(height * 0.75), 1, 1).data,
                ]
              : [
                  ctx.getImageData(Math.floor(width * 0.25), 0, 1, 1).data,
                  ctx.getImageData(Math.floor(width * 0.5), 0, 1, 1).data,
                  ctx.getImageData(Math.floor(width * 0.75), 0, 1, 1).data,
                  ctx.getImageData(Math.floor(width * 0.25), height - 1, 1, 1).data,
                  ctx.getImageData(Math.floor(width * 0.5), height - 1, 1, 1).data,
                  ctx.getImageData(Math.floor(width * 0.75), height - 1, 1, 1).data,
                ];
          const er = Math.round(samples.reduce((s, p) => s + p[0], 0) / samples.length);
          const eg = Math.round(samples.reduce((s, p) => s + p[1], 0) / samples.length);
          const eb = Math.round(samples.reduce((s, p) => s + p[2], 0) / samples.length);
          fctx.fillStyle = `rgb(${er}, ${eg}, ${eb})`;
          fctx.fillRect(0, 0, outW, outH);

          const featherPx = Math.max(16, Math.round(Math.min(width, height) * 0.04));
          const tileImg = ctx.getImageData(0, 0, width, height);
          const td = tileImg.data;
          if (outW > width) {
            for (let y = 0; y < height; y++) {
              for (let x = 0; x < featherPx; x++) {
                const t = x / featherPx;
                const li = (y * width + x) * 4;
                const ri = (y * width + (width - 1 - x)) * 4;
                td[li] = Math.round(td[li] * t + er * (1 - t));
                td[li + 1] = Math.round(td[li + 1] * t + eg * (1 - t));
                td[li + 2] = Math.round(td[li + 2] * t + eb * (1 - t));
                td[ri] = Math.round(td[ri] * t + er * (1 - t));
                td[ri + 1] = Math.round(td[ri + 1] * t + eg * (1 - t));
                td[ri + 2] = Math.round(td[ri + 2] * t + eb * (1 - t));
              }
            }
          } else if (outH > height) {
            for (let y = 0; y < featherPx; y++) {
              const t = y / featherPx;
              for (let x = 0; x < width; x++) {
                const ti = (y * width + x) * 4;
                const bi = ((height - 1 - y) * width + x) * 4;
                td[ti] = Math.round(td[ti] * t + er * (1 - t));
                td[ti + 1] = Math.round(td[ti + 1] * t + eg * (1 - t));
                td[ti + 2] = Math.round(td[ti + 2] * t + eb * (1 - t));
                td[bi] = Math.round(td[bi] * t + er * (1 - t));
                td[bi + 1] = Math.round(td[bi + 1] * t + eg * (1 - t));
                td[bi + 2] = Math.round(td[bi + 2] * t + eb * (1 - t));
              }
            }
          }
          ctx.putImageData(tileImg, 0, 0);
        }
        const ox = Math.round((outW - width) / 2);
        const oy = Math.round((outH - height) / 2);
        fctx.drawImage(canvas, ox, oy);
        outputCanvas = framed;
      }
    }

    // 6. Studio Gobo Light & Environmental Shadow Overlay (Studio Innate / Editorial Lookbook Physics, $0 credits)
    if (goboOverlay && goboOverlay !== 'none') {
      const gw = outputCanvas.width;
      const gh = outputCanvas.height;
      const gCtx = outputCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D | null;
      if (gCtx) {
        const goboCanvas = new OffscreenCanvas(gw, gh);
        const mCtx = goboCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D | null;
        if (mCtx) {
          const blurPx = Math.max(8, Math.round(Math.min(gw, gh) * 0.022));
          mCtx.filter = `blur(${blurPx}px)`;
          if (goboOverlay === 'blinds') {
            mCtx.save();
            mCtx.translate(gw * 0.5, gh * 0.5);
            mCtx.rotate(-0.46);
            mCtx.fillStyle = 'rgba(18, 22, 32, 0.28)';
            const diag = Math.hypot(gw, gh);
            const step = Math.max(24, Math.round(diag * 0.075));
            const barH = Math.round(step * 0.44);
            for (let y = -diag * 0.65; y < diag * 0.65; y += step) {
              mCtx.fillRect(-diag * 0.7, y, diag * 1.4, barH);
            }
            mCtx.restore();
          } else if (goboOverlay === 'palm') {
            mCtx.save();
            mCtx.fillStyle = 'rgba(20, 24, 28, 0.25)';
            const drawFrond = (ox: number, oy: number, angle: number, len: number, leaves: number) => {
              mCtx.save();
              mCtx.translate(ox, oy);
              mCtx.rotate(angle);
              mCtx.fillRect(0, -4, len, 8);
              for (let k = 1; k <= leaves; k++) {
                const t = k / leaves;
                const x = len * t;
                const leafLen = len * (0.28 + 0.14 * Math.sin(t * Math.PI));
                const leafW = Math.max(10, len * 0.042);
                mCtx.save();
                mCtx.translate(x, 0);
                mCtx.rotate(0.68);
                mCtx.beginPath();
                mCtx.ellipse(leafLen * 0.5, 0, leafLen * 0.5, leafW, 0, 0, Math.PI * 2);
                mCtx.fill();
                mCtx.restore();
                mCtx.save();
                mCtx.translate(x, 0);
                mCtx.rotate(-0.68);
                mCtx.beginPath();
                mCtx.ellipse(leafLen * 0.5, 0, leafLen * 0.5, leafW, 0, 0, Math.PI * 2);
                mCtx.fill();
                mCtx.restore();
              }
              mCtx.restore();
            };
            drawFrond(gw * 1.06, -gh * 0.04, 2.38, Math.min(gw, gh) * 0.85, 8);
            drawFrond(-gw * 0.06, gh * 0.82, -0.58, Math.min(gw, gh) * 0.68, 7);
            mCtx.restore();
          } else if (goboOverlay === 'window') {
            mCtx.save();
            mCtx.fillStyle = 'rgba(16, 20, 28, 0.26)';
            mCtx.fillRect(0, 0, gw, gh);
            mCtx.globalCompositeOperation = 'destination-out';
            mCtx.translate(gw * 0.5, gh * 0.48);
            mCtx.rotate(-0.22);
            const paneW = gw * 0.34;
            const paneH = gh * 0.34;
            const mullion = Math.max(18, Math.round(Math.min(gw, gh) * 0.045));
            mCtx.fillStyle = '#000000';
            mCtx.fillRect(-paneW - mullion * 0.5, -paneH - mullion * 0.5, paneW, paneH);
            mCtx.fillRect(mullion * 0.5, -paneH - mullion * 0.5, paneW, paneH);
            mCtx.fillRect(-paneW - mullion * 0.5, mullion * 0.5, paneW, paneH);
            mCtx.fillRect(mullion * 0.5, mullion * 0.5, paneW, paneH);
            mCtx.restore();
          } else if (goboOverlay === 'sunbeam') {
            mCtx.save();
            const shadowGrad = mCtx.createLinearGradient(0, 0, gw, gh);
            shadowGrad.addColorStop(0, 'rgba(16, 18, 28, 0.28)');
            shadowGrad.addColorStop(0.32, 'rgba(16, 18, 28, 0.0)');
            shadowGrad.addColorStop(0.68, 'rgba(16, 18, 28, 0.0)');
            shadowGrad.addColorStop(1, 'rgba(16, 18, 28, 0.34)');
            mCtx.fillStyle = shadowGrad;
            mCtx.fillRect(0, 0, gw, gh);
            mCtx.restore();
          }
          mCtx.filter = 'none';

          // Respect transparent PNG cutouts by clipping gobo to existing opaque alpha
          gCtx.save();
          gCtx.globalCompositeOperation = backdropMode === 'transparent' ? 'source-atop' : 'multiply';
          gCtx.drawImage(goboCanvas, 0, 0);
          if (goboOverlay === 'sunbeam' && backdropMode !== 'transparent') {
            gCtx.globalCompositeOperation = 'screen';
            const warmBeam = gCtx.createLinearGradient(gw * 0.15, 0, gw * 0.85, gh);
            warmBeam.addColorStop(0, 'rgba(255, 224, 178, 0)');
            warmBeam.addColorStop(0.48, 'rgba(255, 228, 185, 0.16)');
            warmBeam.addColorStop(1, 'rgba(255, 224, 178, 0)');
            gCtx.fillStyle = warmBeam;
            gCtx.fillRect(0, 0, gw, gh);
          }
          gCtx.restore();
        }
      }
    }

    // 7. Optional Client Proof / Anti-Theft Studio Watermark ($0 credits, subtle diagonal repeat)
    const trimmedWatermark = (watermarkText || '').trim();
    if (trimmedWatermark) {
      const ww = outputCanvas.width;
      const wh = outputCanvas.height;
      const wCtx = outputCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D | null;
      if (wCtx) {
        wCtx.save();
        wCtx.translate(ww / 2, wh / 2);
        wCtx.rotate(-0.42);
        const fontSize = Math.max(16, Math.round(Math.min(ww, wh) * 0.036));
        wCtx.font = `700 ${fontSize}px Inter, Arial, sans-serif`;
        wCtx.textAlign = 'center';
        wCtx.textBaseline = 'middle';
        const label = trimmedWatermark.toUpperCase();
        const textW = Math.max(fontSize * 4, wCtx.measureText(label).width);
        const stepX = Math.round(textW + fontSize * 2.8);
        const stepY = Math.round(fontSize * 4.4);
        const diag = Math.ceil(Math.hypot(ww, wh) * 0.72);
        for (let y = -diag; y <= diag; y += stepY) {
          const rowOffset = Math.abs(Math.round(y / stepY)) % 2 === 1 ? Math.round(stepX / 2) : 0;
          for (let x = -diag - rowOffset; x <= diag + rowOffset; x += stepX) {
            wCtx.fillStyle = 'rgba(0, 0, 0, 0.14)';
            wCtx.fillText(label, x + 1, y + 1);
            wCtx.fillStyle = 'rgba(255, 255, 255, 0.24)';
            wCtx.fillText(label, x, y);
          }
        }
        wCtx.restore();
      }
    }

    const resolvedFormat = backdropMode === 'transparent' && exportFormat === 'jpg' ? 'png' : exportFormat;
    const blob =
      resolvedFormat === 'png'
        ? await outputCanvas.convertToBlob({ type: 'image/png' })
        : resolvedFormat === 'webp'
          ? await outputCanvas.convertToBlob({ type: 'image/webp', quality: 0.94 })
          : await outputCanvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
    self.postMessage({ type: 'SUCCESS', payload: blob });

    bgBitmap.close();
    designBitmap.close();
    if (secondaryBitmap) {
      secondaryBitmap.close();
    }
  } catch (err: any) {
    self.postMessage({ type: 'ERROR', error: err?.message || 'Mockup render failed' });
  }
};

const getBilinearUV = (
  x: number,
  y: number,
  corners: CornerPoints,
  canvasWidth: number,
  canvasHeight: number
): { u: number; v: number } => {
  const minX = Math.min(corners.topLeft.x, corners.bottomLeft.x);
  const maxX = Math.max(corners.topRight.x, corners.bottomRight.x);
  const minY = Math.min(corners.topLeft.y, corners.topRight.y);
  const maxY = Math.max(corners.bottomLeft.y, corners.bottomRight.y);

  const u = (x - minX) / Math.max(1, maxX - minX);
  const v = (y - minY) / Math.max(1, maxY - minY);

  if (u < 0 || u > 1 || v < 0 || v > 1) {
    return { u: -1, v: -1 };
  }

  // Refine with 2-step Newton inversion of bilinear quad for accurate perspective mapping
  let bu = u;
  let bv = v;
  for (let iter = 0; iter < 2; iter++) {
    const px =
      (1 - bu) * (1 - bv) * corners.topLeft.x +
      bu * (1 - bv) * corners.topRight.x +
      (1 - bu) * bv * corners.bottomLeft.x +
      bu * bv * corners.bottomRight.x;
    const py =
      (1 - bu) * (1 - bv) * corners.topLeft.y +
      bu * (1 - bv) * corners.topRight.y +
      (1 - bu) * bv * corners.bottomLeft.y +
      bu * bv * corners.bottomRight.y;

    const ex = x - px;
    const ey = y - py;
    const dxdu =
      (1 - bv) * (corners.topRight.x - corners.topLeft.x) + bv * (corners.bottomRight.x - corners.bottomLeft.x);
    const dxdv =
      (1 - bu) * (corners.bottomLeft.x - corners.topLeft.x) + bu * (corners.bottomRight.x - corners.topRight.x);
    const dydu =
      (1 - bv) * (corners.topRight.y - corners.topLeft.y) + bv * (corners.bottomRight.y - corners.bottomLeft.y);
    const dydv =
      (1 - bu) * (corners.bottomLeft.y - corners.topLeft.y) + bu * (corners.bottomRight.y - corners.topRight.y);

    const det = dxdu * dydv - dxdv * dydu;
    if (Math.abs(det) < 1e-4) {
      break;
    }
    bu += (ex * dydv - ey * dxdv) / det;
    bv += (ey * dxdu - ex * dydu) / det;
  }

  // Keep canvasWidth/canvasHeight referenced to preserve signature clarity
  void canvasWidth;
  void canvasHeight;
  return { u: bu, v: bv };
};
