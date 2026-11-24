// Multi-Angle Lookbook & Social Pack Generator
// Generates 3 persistent high-resolution slides from the physically warped Tier 1/Tier 3 composite:
// 1. Studio Hero (Full physically warped product composite)
// 2. Macro Texture Detail (1.8x macro zoom centered on the physically warped artwork/fabric weave)
// 3. Editorial Campaign Grade (Golden-hour lookbook sunbeam gobo & editorial film grade)

import { MockupPlacement, getMockupById } from './enhancedMockupsLibrary';

export interface ScenePackResult {
  slides: SceneSlide[];
  mockupName: string;
}

export interface SceneSlide {
  label: string;
  blobUrl: string;
  width: number;
  height: number;
  description: string;
}

async function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load: ${src}`));
    img.src = src;
  });
}

/**
 * Generates a 3-slide multi-angle lookbook pack for a given mockup.
 * Uses the physically warped Tier 1 / Tier 3 composite (`compositeSrc`) when provided,
 * and returns persistent data URLs so canvas layers never break when preview blobs are revoked.
 */
export async function generateScenePack(
  designUrl: string,
  mockupId: string,
  compositeSrc?: string | null,
  activePlacement?: MockupPlacement
): Promise<ScenePackResult | null> {
  const mockup = getMockupById(mockupId);
  const mockupName = mockup?.name || 'Studio Mockup';
  const dp = activePlacement ||
    mockup?.defaultPlacement || {
      top: 30,
      left: 30,
      width: 36,
      rotate: 0,
      skewX: 0,
      skewY: 0,
      opacity: 0.92,
      blendMode: 'multiply',
    };

  try {
    let baseCompositeImg: HTMLImageElement;

    if (compositeSrc) {
      baseCompositeImg = await loadImg(compositeSrc);
    } else if (mockup) {
      // Fallback if compositeSrc not yet ready
      const [bgImg, designImg] = await Promise.all([loadImg(mockup.bg), loadImg(designUrl)]);
      const tmp = document.createElement('canvas');
      tmp.width = bgImg.naturalWidth || 1200;
      tmp.height = bgImg.naturalHeight || 1200;
      const tctx = tmp.getContext('2d');
      if (!tctx) {
        return null;
      }
      tctx.drawImage(bgImg, 0, 0, tmp.width, tmp.height);
      const dw = (dp.width / 100) * tmp.width;
      const dh = dw / Math.max(0.1, designImg.naturalWidth / Math.max(1, designImg.naturalHeight));
      const dx = (dp.left / 100) * tmp.width;
      const dy = (dp.top / 100) * tmp.height;
      tctx.save();
      tctx.globalAlpha = dp.opacity ?? 0.92;
      tctx.globalCompositeOperation =
        mockup.surfaceTone === 'dark' ? 'source-over' : ((dp.blendMode || 'multiply') as GlobalCompositeOperation);
      tctx.drawImage(designImg, dx, dy, dw, dh);
      tctx.restore();
      baseCompositeImg = await loadImg(tmp.toDataURL('image/jpeg', 0.94));
    } else {
      return null;
    }

    const W = baseCompositeImg.naturalWidth || 1200;
    const H = baseCompositeImg.naturalHeight || 1200;
    const slides: SceneSlide[] = [];

    // --- Slide 1: Studio Hero ---
    const heroCanvas = document.createElement('canvas');
    heroCanvas.width = W;
    heroCanvas.height = H;
    const hctx = heroCanvas.getContext('2d');
    if (hctx) {
      hctx.drawImage(baseCompositeImg, 0, 0, W, H);
      slides.push({
        label: `${mockupName} — 1. Studio Hero`,
        blobUrl: heroCanvas.toDataURL('image/jpeg', 0.94),
        width: W,
        height: H,
        description: 'Primary studio hero shot with full physical composite',
      });
    }

    // --- Slide 2: Macro Texture & Print Detail (1.8x Zoom centered on artwork region) ---
    const macroCanvas = document.createElement('canvas');
    macroCanvas.width = W;
    macroCanvas.height = H;
    const mctx = macroCanvas.getContext('2d');
    if (mctx) {
      const zoom = 1.85;
      const cropW = W / zoom;
      const cropH = H / zoom;
      const artCenterX = ((dp.left + dp.width * 0.5) / 100) * W;
      const artCenterY = ((dp.top + dp.width * 0.45) / 100) * H;
      const sx = Math.max(0, Math.min(W - cropW, artCenterX - cropW / 2));
      const sy = Math.max(0, Math.min(H - cropH, artCenterY - cropH / 2));

      mctx.filter = 'contrast(104%)';
      mctx.drawImage(baseCompositeImg, sx, sy, cropW, cropH, 0, 0, W, H);
      mctx.filter = 'none';

      slides.push({
        label: `${mockupName} — 2. Macro Print Detail`,
        blobUrl: macroCanvas.toDataURL('image/jpeg', 0.94),
        width: W,
        height: H,
        description: '1.85x macro close-up highlighting fabric weave and print finish',
      });
    }

    // --- Slide 3: Editorial Campaign Grade (Golden-Hour Sunbeam Gobo & Lookbook Frame) ---
    const lookbookCanvas = document.createElement('canvas');
    lookbookCanvas.width = W;
    lookbookCanvas.height = H;
    const lctx = lookbookCanvas.getContext('2d');
    if (lctx) {
      lctx.filter = 'brightness(102%) contrast(108%) saturate(106%)';
      lctx.drawImage(baseCompositeImg, 0, 0, W, H);
      lctx.filter = 'none';

      // Warm golden-hour directional studio wash
      lctx.save();
      const grad = lctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, 'rgba(255, 184, 96, 0.18)');
      grad.addColorStop(0.55, 'rgba(255, 148, 68, 0.05)');
      grad.addColorStop(1, 'rgba(20, 14, 10, 0.22)');
      lctx.globalCompositeOperation = 'soft-light';
      lctx.fillStyle = grad;
      lctx.fillRect(0, 0, W, H);

      // Subtle editorial gallery border
      const pad = Math.round(Math.min(W, H) * 0.035);
      lctx.globalCompositeOperation = 'source-over';
      lctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      lctx.lineWidth = Math.max(2, Math.round(W * 0.002));
      lctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      lctx.restore();

      slides.push({
        label: `${mockupName} — 3. Editorial Campaign`,
        blobUrl: lookbookCanvas.toDataURL('image/jpeg', 0.94),
        width: W,
        height: H,
        description: 'Warm golden-hour editorial lookbook campaign grade',
      });
    }

    return { slides, mockupName };
  } catch {
    return null;
  }
}
