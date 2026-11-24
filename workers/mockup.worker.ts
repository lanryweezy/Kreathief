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

interface MockupWorkerData {
  bgBitmap: ImageBitmap;
  designBitmap: ImageBitmap;
  placement: any;
  cornerPoints?: CornerPoints;
  shadowIntensity: number;
  reflectionIntensity: number;
  lightingBrightness: number;
  lightingContrast: number;
  substrateColor?: string;
  displacementIntensity?: number;
  useCylindricalWrap?: boolean;
  substrateType?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device';
  printFinish?: PrintFinish;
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
      placement,
      cornerPoints,
      shadowIntensity,
      reflectionIntensity,
      lightingBrightness,
      lightingContrast,
      substrateColor,
      displacementIntensity = 0,
      useCylindricalWrap = false,
      substrateType,
      printFinish = 'auto',
    } = e.data;

    const width = bgBitmap.width;
    const height = bgBitmap.height;

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', {
      alpha: false,
      willReadFrequently: true,
    }) as OffscreenCanvasRenderingContext2D;
    if (!ctx) {
      throw new Error('Could not get 2d context in worker');
    }

    // 1. Draw base product photography
    ctx.drawImage(bgBitmap, 0, 0, width, height);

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
        for (let i = 0; i < d.length; i += 16) {
          if (d[i + 3] < 10) {
            continue;
          }
          const dist = Math.hypot(d[i] - bgR, d[i + 1] - bgG, d[i + 2] - bgB);
          if (dist > 28) {
            fgLumSum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
            fgCount++;
          }
        }
        const fgMeanLum = clamp(fgCount > 20 ? fgLumSum / fgCount : 0.55, 0.1, 0.88);

        const baseStrength = 0.86;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 10) {
            continue;
          }
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];

          // Soft distance from backdrop color protects studio walls/floors
          const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
          const mask = clamp((dist - 12) / 36, 0, 1);
          if (mask <= 0.01) {
            continue;
          }

          const strength = baseStrength * mask;
          const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const foldRatio = clamp(lum / fgMeanLum, 0.16, 1.38);
          const sf = Math.pow(foldRatio, 0.78);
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

    // 3. Ambient Ground Shadow (subtle vignette floor grounding)
    if (shadowIntensity > 0) {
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
    designCtx.drawImage(designBitmap, 0, 0);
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

    if (useCornerPinning && cornerPoints) {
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

    // Fast 3x3 box blur on luminance map so displacement follows macro folds, not JPEG noise
    const smoothLum = new Float32Array(boxW * boxH);
    for (let py = 0; py < boxH; py++) {
      const y0 = py > 0 ? py - 1 : 0;
      const y2 = py < boxH - 1 ? py + 1 : boxH - 1;
      for (let px = 0; px < boxW; px++) {
        const x0 = px > 0 ? px - 1 : 0;
        const x2 = px < boxW - 1 ? px + 1 : boxW - 1;
        smoothLum[py * boxW + px] =
          (lumMap[y0 * boxW + x0] +
            lumMap[y0 * boxW + px] +
            lumMap[y0 * boxW + x2] +
            lumMap[py * boxW + x0] +
            lumMap[py * boxW + px] +
            lumMap[py * boxW + x2] +
            lumMap[y2 * boxW + x0] +
            lumMap[y2 * boxW + px] +
            lumMap[y2 * boxW + x2]) /
          9;
      }
    }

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
      out[3] = a;
      return true;
    };

    // Map screen pixel -> normalized design (u, v) + cylindrical cosine shading
    const mapToUV = (screenX: number, screenY: number): { u: number; v: number; cylShade: number } | null => {
      if (useCornerPinning && cornerPoints) {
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

        // Alpha composite over substrate
        const invA = 1 - effAlpha;
        bgData[idx] = clamp255(Math.round(outR * effAlpha + bgR * invA));
        bgData[idx + 1] = clamp255(Math.round(outG * effAlpha + bgG * invA));
        bgData[idx + 2] = clamp255(Math.round(outB * effAlpha + bgB * invA));
      }
    }

    ctx.putImageData(bgRegion, minX, minY);

    // 6. Optional Studio Glare / Gloss Reflection Overlay
    if (reflectionIntensity > 0) {
      ctx.save();
      const refCanvas = new OffscreenCanvas(width, height);
      const rctx = refCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
      const g = rctx.createLinearGradient(x, y, x + w * 0.9, y + h * 0.9);
      g.addColorStop(0, 'rgba(255,255,255,0.28)');
      g.addColorStop(0.42, 'rgba(255,255,255,0.06)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      g.addColorStop(1, 'rgba(255,255,255,0.0)');
      rctx.fillStyle = g;
      rctx.fillRect(x, y, w, h);

      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = clamp(reflectionIntensity, 0, 1);
      ctx.drawImage(refCanvas, 0, 0);
      ctx.restore();
    }

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
    self.postMessage({ type: 'SUCCESS', payload: blob });

    bgBitmap.close();
    designBitmap.close();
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
