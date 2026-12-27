import { v4 as uuidv4 } from '../utils/uuid';
import type { ImageLayer, Layer, LockedProductReference } from '../types';

export interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Fits a target aspect ratio (width / height) cleanly centered inside `box`
 * without cropping or distorting packaging geometry.
 */
export function fitRectPreservingAspectRatio(box: BoxRect, aspectRatio?: number): BoxRect {
  const safeW = Math.max(24, Math.round(box.width || 120));
  const safeH = Math.max(24, Math.round(box.height || 120));
  if (!aspectRatio || !Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    return {
      x: Math.round(box.x || 0),
      y: Math.round(box.y || 0),
      width: safeW,
      height: safeH,
    };
  }

  let nextW = safeW;
  let nextH = Math.round(nextW / aspectRatio);
  if (nextH > safeH) {
    nextH = safeH;
    nextW = Math.round(nextH * aspectRatio);
  }
  nextW = Math.max(24, nextW);
  nextH = Math.max(24, nextH);

  const cx = (box.x || 0) + safeW / 2;
  const cy = (box.y || 0) + safeH / 2;

  return {
    x: Math.round(cx - nextW / 2),
    y: Math.round(cy - nextH / 2),
    width: nextW,
    height: nextH,
  };
}

function isBackgroundImageLayer(layer: Layer, canvasW: number, canvasH: number): boolean {
  if (layer.type !== 'image') {
    return false;
  }
  const area = (layer.width || 0) * (layer.height || 0);
  const canvasArea = Math.max(1, canvasW * canvasH);
  const role = String((layer as any).aiProvenance?.role || '').toLowerCase();
  if (role === 'background' || /background|backdrop/i.test(layer.name || '')) {
    return area >= canvasArea * 0.65;
  }
  return area >= canvasArea * 0.85;
}

/**
 * Enforces a pinned product/subject cutout reference across generated variants and
 * omnichannel campaign formats: locks image source, preserves exact aspect ratio,
 * clears flips/skews/crop distortion, and inserts the subject if missing.
 */
export function enforceLockedProductReferenceOnLayers(
  layers: Layer[],
  canvasW: number,
  canvasH: number,
  lockedProduct?: LockedProductReference | null
): Layer[] {
  if (!lockedProduct || !lockedProduct.src) {
    return layers;
  }

  const ratio = lockedProduct.aspectRatio && lockedProduct.aspectRatio > 0 ? lockedProduct.aspectRatio : 1;

  // Locate target slot in priority order: explicit role, sourceLayerId, matching src, or largest hero cutout
  let targetIdx = layers.findIndex(
    (l) => l.type === 'image' && (l as any).aiProvenance?.role === 'locked_product_reference'
  );
  if (targetIdx === -1 && lockedProduct.sourceLayerId) {
    targetIdx = layers.findIndex((l) => l.type === 'image' && l.id === lockedProduct.sourceLayerId);
  }
  if (targetIdx === -1) {
    targetIdx = layers.findIndex(
      (l) => l.type === 'image' && (l as any).src === lockedProduct.src && !isBackgroundImageLayer(l, canvasW, canvasH)
    );
  }
  if (targetIdx === -1) {
    let bestArea = -1;
    layers.forEach((l, idx) => {
      if (l.type === 'image' && !isBackgroundImageLayer(l, canvasW, canvasH)) {
        const area = (l.width || 0) * (l.height || 0);
        if (area > bestArea) {
          bestArea = area;
          targetIdx = idx;
        }
      }
    });
  }

  if (targetIdx >= 0) {
    return layers.map((layer, idx) => {
      if (idx !== targetIdx) {
        return layer;
      }
      const img = layer as ImageLayer;
      const fitted = fitRectPreservingAspectRatio(
        {
          x: img.x || 0,
          y: img.y || 0,
          width: img.width || Math.round(canvasW * 0.45),
          height: img.height || Math.round(canvasH * 0.45),
        },
        ratio
      );

      return {
        ...img,
        name: lockedProduct.name || img.name || 'Locked Product',
        src: lockedProduct.src,
        x: fitted.x,
        y: fitted.y,
        width: fitted.width,
        height: fitted.height,
        flipX: false,
        flipY: false,
        skewX: 0,
        skewY: 0,
        crop: undefined,
        aiProvenance: {
          source: img.aiProvenance?.source || 'user',
          prompt: img.aiProvenance?.prompt || lockedProduct.name,
          modelId: img.aiProvenance?.modelId || 'product-reference-lock',
          role: 'locked_product_reference',
        },
      };
    });
  }

  // No hero image slot present -> insert centered product cutout at ~45% canvas footprint
  const maxBoxW = Math.round(canvasW * 0.45);
  const maxBoxH = Math.round(canvasH * 0.45);
  const fitted = fitRectPreservingAspectRatio(
    {
      x: Math.round((canvasW - maxBoxW) / 2),
      y: Math.round((canvasH - maxBoxH) / 2),
      width: maxBoxW,
      height: maxBoxH,
    },
    ratio
  );

  const insertedLayer: ImageLayer = {
    id: `prod_lock_${uuidv4().slice(0, 8)}`,
    type: 'image',
    name: lockedProduct.name || 'Locked Product',
    src: lockedProduct.src,
    x: fitted.x,
    y: fitted.y,
    width: fitted.width,
    height: fitted.height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      blur: 0,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
    skewX: 0,
    skewY: 0,
    aiProvenance: {
      source: 'user',
      prompt: lockedProduct.name || 'Locked Product Cutout',
      modelId: 'product-reference-lock',
      role: 'locked_product_reference',
    },
  };

  // Place above background images/shapes and below foreground headline text layers
  const firstTextIdx = layers.findIndex((l) => l.type === 'text');
  if (firstTextIdx === -1) {
    return [...layers, insertedLayer];
  }
  const next = [...layers];
  next.splice(firstTextIdx, 0, insertedLayer);
  return next;
}
