import { log } from '../utils/log';
import { aiModelsService } from './aiModelsService';

/**
 * Call AI inpainting API directly using base64 image and mask data.
 * Routed through the /api/fal proxy (SDXL inpainting) — fal.ai accepts
 * data URIs for image_url/mask_url.
 */
export async function aiInpaintBase64(
  imageDataUrl: string,
  maskDataUrl: string,
  prompt: string
): Promise<string | null> {
  try {
    const resultUrl = await aiModelsService.generativeFillSDXL(imageDataUrl, maskDataUrl, prompt);
    return resultUrl || null;
  } catch (err) {
    log.warn('[InpaintService] AI inpaint request failed', { error: err });
    return null;
  }
}

/**
 * Call AI inpainting API to fill empty regions for canvases.
 */
export async function aiInpaint(
  transformedCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement,
  rotateX: number,
  rotateY: number
): Promise<HTMLCanvasElement | null> {
  const imageDataUrl = transformedCanvas.toDataURL('image/png');
  const maskDataUrl = maskCanvas.toDataURL('image/png');

  // Determine which edges need filling based on rotation direction
  const emptyRegion =
    Math.abs(rotateY) > Math.abs(rotateX) ? (rotateY > 0 ? 'right' : 'left') : rotateX > 0 ? 'bottom' : 'top';

  const prompt = `Fill in the transparent areas of this image that became visible after a ${Math.round(Math.sqrt(rotateX * rotateX + rotateY * rotateY))}-degree 3D rotation. The empty ${emptyRegion} areas should be filled with content that matches the style, lighting, colors, and context of the original image. Make it look natural and continuous.`;

  const imgUrl = await aiInpaintBase64(imageDataUrl, maskDataUrl, prompt);

  if (imgUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    return new Promise((resolve) => {
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = transformedCanvas.width;
        canvas.height = transformedCanvas.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas);
      };
      img.onerror = () => resolve(null);
      img.src = imgUrl;
    });
  }
  return null;
}

/**
 * Remove an object from an image based on a mask, automatically filling the background.
 */
export async function aiRemoveObject(
  imageSrc: string,
  maskPath: string,
  width: number,
  height: number
): Promise<string | null> {
  return new Promise((resolve) => {
    // 1. Draw original image to get its data URL
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      const imgCanvas = document.createElement('canvas');
      imgCanvas.width = width;
      imgCanvas.height = height;
      const imgCtx = imgCanvas.getContext('2d')!;
      imgCtx.drawImage(img, 0, 0, width, height);
      const imageDataUrl = imgCanvas.toDataURL('image/png');

      // 2. Draw mask to get its data URL
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = width;
      maskCanvas.height = height;
      const maskCtx = maskCanvas.getContext('2d')!;
      // Fill background black
      maskCtx.fillStyle = 'black';
      maskCtx.fillRect(0, 0, width, height);
      // Fill path white
      const p = new Path2D(maskPath);
      maskCtx.fillStyle = 'white';
      maskCtx.fill(p);
      const maskDataUrl = maskCanvas.toDataURL('image/png');

      // 3. Call inpainting
      const prompt =
        'Remove the object highlighted by the mask perfectly. Seamlessly fill in the background using the surrounding textures, colors, and lighting. Make it look like the object was never there.';
      const resultUrl = await aiInpaintBase64(imageDataUrl, maskDataUrl, prompt);
      resolve(resultUrl);
    };
    img.onerror = () => resolve(null);
    img.src = imageSrc;
  });
}

/**
 * Remove an object from an image using a pre-rendered binary mask canvas.
 */
export async function aiRemoveObjectWithCanvas(
  imageSrc: string,
  maskCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  prompt: string = 'Remove the object highlighted by the mask perfectly. Seamlessly fill in the background using the surrounding textures, colors, and lighting. Make it look like the object was never there.'
): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      const imgCanvas = document.createElement('canvas');
      imgCanvas.width = width;
      imgCanvas.height = height;
      const imgCtx = imgCanvas.getContext('2d')!;
      imgCtx.drawImage(img, 0, 0, width, height);
      const imageDataUrl = imgCanvas.toDataURL('image/png');
      const maskDataUrl = maskCanvas.toDataURL('image/png');

      const resultUrl = await aiInpaintBase64(imageDataUrl, maskDataUrl, prompt);
      resolve(resultUrl);
    };
    img.onerror = () => resolve(null);
    img.src = imageSrc;
  });
}

let sharedLamaWorker: Worker | null = null;
let lamaPrewarmScheduled = false;

/**
 * Lazily pre-warms the local LaMa ONNX Web Worker during browser idle time when an
 * image layer is selected, eliminating multi-second cold-start latency on first click.
 */
export function prewarmLamaWorker(): void {
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (lamaPrewarmScheduled || sharedLamaWorker || typeof Worker === 'undefined' || isJsdom) {
    return;
  }
  lamaPrewarmScheduled = true;

  const initWorker = () => {
    try {
      if (!sharedLamaWorker) {
        sharedLamaWorker = new Worker(new URL('../workers/lamaWorker.ts', import.meta.url), {
          type: 'module',
        });
        sharedLamaWorker.postMessage({ type: 'INIT' });
      }
    } catch {
      // Non-fatal: will fall back to cloud inpainting
    }
  };

  if (typeof window !== 'undefined' && typeof (window as any).requestIdleCallback === 'function') {
    (window as any).requestIdleCallback(initWorker, { timeout: 2500 });
  } else {
    setTimeout(initWorker, 600);
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Zero-COGS local LaMa ONNX inpainting in a Web Worker for small text-erasure masks.
 * Runs completely on-device without calling paid cloud APIs; returns null if unavailable.
 */
export async function inpaintSmallMaskLocally(imageDataUrl: string, maskDataUrl: string): Promise<string | null> {
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (typeof Worker === 'undefined' || typeof document === 'undefined' || isJsdom) {
    return null;
  }

  try {
    const [img, maskImg] = await Promise.all([loadImageElement(imageDataUrl), loadImageElement(maskDataUrl)]);
    if (!img || !maskImg) {
      return null;
    }

    const size = 512;
    const imgCanvas = document.createElement('canvas');
    imgCanvas.width = size;
    imgCanvas.height = size;
    const imgCtx = imgCanvas.getContext('2d');

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = size;
    maskCanvas.height = size;
    const maskCtx = maskCanvas.getContext('2d');

    if (!imgCtx || !maskCtx) {
      return null;
    }

    imgCtx.drawImage(img, 0, 0, size, size);
    maskCtx.drawImage(maskImg, 0, 0, size, size);

    const imageData = imgCtx.getImageData(0, 0, size, size);
    const maskData = maskCtx.getImageData(0, 0, size, size);

    if (!sharedLamaWorker) {
      sharedLamaWorker = new Worker(new URL('../workers/lamaWorker.ts', import.meta.url), {
        type: 'module',
      });
      sharedLamaWorker.postMessage({ type: 'INIT' });
    }

    const worker = sharedLamaWorker;
    return await new Promise<string | null>((resolve) => {
      let settled = false;
      const done = (val: string | null) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        worker.removeEventListener('message', onMessage);
        resolve(val);
      };

      const timer = setTimeout(() => done(null), 6000);
      const onMessage = (e: MessageEvent) => {
        const { type, data } = e.data || {};
        if (type === 'ERROR') {
          done(null);
        } else if (type === 'INPAINT_RESULT' && data) {
          const outCanvas = document.createElement('canvas');
          outCanvas.width = size;
          outCanvas.height = size;
          const outCtx = outCanvas.getContext('2d');
          if (outCtx) {
            outCtx.putImageData(data as ImageData, 0, 0);
            done(outCanvas.toDataURL('image/png'));
          } else {
            done(null);
          }
        }
      };

      worker.addEventListener('message', onMessage);
      worker.postMessage({ type: 'INPAINT', imageData, maskData });
    });
  } catch (err) {
    log.warn('[InpaintService] Local LaMa inpaint unavailable, will fall back to cloud', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/**
 * Cost-aware text erasure router:
 * - For small text masks (<= 18% of canvas area), runs zero-cost local LaMa ONNX first.
 * - Falls back to cloud fal.ai inpainting for large/complex masks or if local WASM fails.
 */
export async function smartTextEraseInpaint(
  imageDataUrl: string,
  maskDataUrl: string,
  prompt: string,
  maskAreaRatio: number = 0.1,
  localInpaintFn: (img: string, mask: string) => Promise<string | null> = inpaintSmallMaskLocally,
  cloudInpaintFn: (img: string, mask: string, p: string) => Promise<string | null> = aiInpaintBase64
): Promise<string | null> {
  if (maskAreaRatio <= 0.18) {
    const localResult = await localInpaintFn(imageDataUrl, maskDataUrl);
    if (localResult) {
      return localResult;
    }
  }
  return cloudInpaintFn(imageDataUrl, maskDataUrl, prompt);
}
