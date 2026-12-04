import { useState, useEffect, useRef } from 'react';
import { Layer } from '../../types';
import { getBrushConfig } from '../../services/brushEngine';
import { computeContiguousBitmapSegments, BitmapSegmentPlan } from '../../utils/drawingGeometry';

export interface CachedBitmapSegment {
  id: string;
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  layerIds: string[];
}

function buildSegmentSvg(plan: BitmapSegmentPlan): string {
  const svgContent = plan.layers
    .map((shapeLayer) => {
      const config = getBrushConfig(shapeLayer.brushType || 'basic');
      const strokeWidth = Math.max(1, (shapeLayer.stroke?.width ?? 1) * config.strokeWidthMultiplier);
      const opacity = Math.max(0, Math.min(1, (shapeLayer.opacity ?? 1) * config.opacity));
      const dashAttr = config.dashArray ? ` stroke-dasharray="${config.dashArray}"` : '';
      const tx = (shapeLayer.x ?? 0) - plan.x;
      const ty = (shapeLayer.y ?? 0) - plan.y;
      return `<path d="${shapeLayer.pathData}" fill="none" stroke="${shapeLayer.color}" stroke-width="${strokeWidth}" stroke-linecap="${config.lineCap}" stroke-linejoin="${config.lineJoin}"${dashAttr} opacity="${opacity}" transform="translate(${tx}, ${ty})" />`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${plan.width}" height="${plan.height}" viewBox="0 0 ${plan.width} ${plan.height}">${svgContent}</svg>`;
}

function rasterizeSegmentPlan(plan: BitmapSegmentPlan, rasterScale: number): Promise<CachedBitmapSegment> {
  return new Promise((resolve) => {
    const svgString = buildSegmentSvg(plan);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    const finalize = (url: string) => {
      resolve({
        id: plan.id,
        url,
        x: plan.x,
        y: plan.y,
        width: plan.width,
        height: plan.height,
        zIndex: plan.zIndex,
        layerIds: plan.layerIds,
      });
    };

    let canRasterizeOffscreen = false;
    if (typeof Image !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
      try {
        canRasterizeOffscreen = Boolean(new OffscreenCanvas(1, 1).getContext('2d'));
      } catch {
        canRasterizeOffscreen = false;
      }
    }

    if (!canRasterizeOffscreen) {
      finalize(svgUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const pixelW = Math.max(1, Math.round(plan.width * rasterScale));
        const pixelH = Math.max(1, Math.round(plan.height * rasterScale));
        const canvas = new OffscreenCanvas(pixelW, pixelH);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(rasterScale, rasterScale);
          ctx.drawImage(img, 0, 0, plan.width, plan.height);
          canvas
            .convertToBlob({ type: 'image/webp', quality: 0.95 })
            .then((webpBlob) => {
              const webpUrl = URL.createObjectURL(webpBlob);
              URL.revokeObjectURL(svgUrl);
              finalize(webpUrl);
            })
            .catch(() => finalize(svgUrl));
          return;
        }
      } catch {
        // Fallback to direct SVG blob URL
      }
      finalize(svgUrl);
    };
    img.onerror = () => finalize(svgUrl);
    img.src = svgUrl;
  });
}

export const useBitmapCache = (layers: Layer[], selectedLayerIds: string[], zoom: number, isInteracting?: boolean) => {
  const [cachedSegments, setCachedSegments] = useState<CachedBitmapSegment[]>([]);
  const [cachedLayerIds, setCachedLayerIds] = useState<Set<string>>(new Set());
  const activeUrlsRef = useRef<string[]>([]);
  const cacheTimeoutRef = useRef<number | null>(null);

  const replaceSegments = (nextSegments: CachedBitmapSegment[], nextIds: Set<string>) => {
    const nextUrlSet = new Set(nextSegments.map((s) => s.url));
    for (const oldUrl of activeUrlsRef.current) {
      if (!nextUrlSet.has(oldUrl)) {
        URL.revokeObjectURL(oldUrl);
      }
    }
    activeUrlsRef.current = nextSegments.map((s) => s.url);
    setCachedSegments(nextSegments);
    setCachedLayerIds(nextIds);
  };

  useEffect(() => {
    let cancelled = false;
    if (cacheTimeoutRef.current) {
      clearTimeout(cacheTimeoutRef.current);
      cacheTimeoutRef.current = null;
    }

    if (isInteracting) {
      return;
    }

    cacheTimeoutRef.current = window.setTimeout(() => {
      const plans = computeContiguousBitmapSegments(layers, selectedLayerIds, 1);

      if (plans.length === 0) {
        if (activeUrlsRef.current.length > 0) {
          replaceSegments([], new Set());
        }
        return;
      }

      const rasterScale = Math.min(2, Math.max(1, Number.isFinite(zoom) ? zoom : 1));
      Promise.all(plans.map((plan) => rasterizeSegmentPlan(plan, rasterScale))).then((builtSegments) => {
        if (cancelled) {
          for (const seg of builtSegments) {
            URL.revokeObjectURL(seg.url);
          }
          return;
        }
        const ids = new Set<string>();
        for (const seg of builtSegments) {
          for (const lid of seg.layerIds) {
            ids.add(lid);
          }
        }
        replaceSegments(builtSegments, ids);
      });
    }, 500);

    return () => {
      cancelled = true;
      if (cacheTimeoutRef.current) {
        clearTimeout(cacheTimeoutRef.current);
        cacheTimeoutRef.current = null;
      }
    };
  }, [layers, selectedLayerIds, isInteracting, zoom]);

  useEffect(() => {
    return () => {
      for (const oldUrl of activeUrlsRef.current) {
        URL.revokeObjectURL(oldUrl);
      }
      activeUrlsRef.current = [];
    };
  }, []);

  return {
    cachedSegments,
    cachedUrl: cachedSegments[0]?.url || null,
    cachedLayerIds,
  };
};
