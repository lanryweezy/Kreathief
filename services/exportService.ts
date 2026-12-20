import { removeSelfIntersections } from '../utils/geometry/intersections';
// SVG & Canvas export service
// Mirrors canvas engine rendering logic exactly — same gradient computation,
// same path construction, same effect parameters. Both surfaces derive from
// the same formulas so visual output is identical.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { StaticLayerRenderer } from '../components/StaticLayerRenderer';
import { log } from '../utils/log';
import { DesignNode, GradientFill, Effect, VectorPoint } from '../types/design';
import { canvas as canvasTokens, content, surface } from '../lib/tokens';
import { hexToRgba } from '../lib/utils';
import { resolveTextLines } from '../utils/textRendering';
import {
  getShapeDefinition,
  isRegistryPolygonShape,
  parseShapePolygonPoints,
  shapePolygonToSvgPath,
} from '../utils/layers/shapeRegistry';
import { buildFilterString } from '../utils/layers/styleUtils';
import { buildVariableStrokeOutline, profileWidthFn } from '../utils/variableStroke';
import { cleanPathData, type CleanOptions } from '../geometry/simplify';
import { type ExportOptions, resolveExportNodeType } from './export/exportTypes';
import { authFetch } from '../utils/authFetch';
import { buildRhinestoneFilterPrimitives, isRhinestonePreset } from '../utils/rhinestoneFilter';
import {
  buildSurfaceTintMatrix,
  buildSurfaceHighlightColor,
  buildCustomGradientMapTables,
  parseHexToRgb01,
} from '../utils/surfaceTint';
import { clampCropRect } from '../utils/imageEdgeResize';
import { applyImageFiltersToCanvas, isDefaultImageFilters } from '../utils/blurEngine';
import {
  applyAdjustmentLayerToCanvas,
  collectEmbeddedFontCss,
  computeImageDrawRect,
  loadCorsSafeImage,
  preloadDesignFonts,
  renderBackdropBlurBehindNode,
  stableSortNodesByZIndex,
  traceNodeClipPath,
} from './export/wysiwygHelpers';

export type { ExportOptions };
const resolveNodeType = resolveExportNodeType;

const MAX_SERVER_CMYK_PNG_BYTES = 3_200_000;
const SERVER_CMYK_TIMEOUT_MS = 25_000;

type AvgInkBreakdown = { c: number; m: number; y: number; k: number };

type ServerCmykSeparationOutcome =
  | {
      ok: true;
      jpegBytes: Uint8Array;
      profile: string;
      maxTac?: number;
      avgInk?: AvgInkBreakdown;
      jpegQuality?: number;
    }
  | { ok: false; reason: string };

function normalizeServerCmykProfile(colorProfile?: ColorProfile): 'FOGRA39' | 'SWOP' | 'GRACoL' | 'cmyk' | null {
  if (!colorProfile) {
    return null;
  }
  const normalized = colorProfile.trim().toLowerCase();
  if (normalized === 'fogra39') {
    return 'FOGRA39';
  }
  if (normalized === 'swop') {
    return 'SWOP';
  }
  if (normalized === 'gracol') {
    return 'GRACoL';
  }
  if (normalized === 'cmyk') {
    return 'cmyk';
  }
  return null;
}

function getClientPdfXOutputIntentMetadata(profile: string): {
  identifier: string;
  condition: string;
  info: string;
} {
  const upper = profile.toUpperCase();
  if (upper === 'FOGRA39') {
    return {
      identifier: 'FOGRA39L',
      condition: 'Offset commercial printing ISO 12647-2:2004 (FOGRA39, 300% TAC)',
      info: 'Coated FOGRA39L (VIGC 300%)',
    };
  }
  if (upper === 'SWOP') {
    return {
      identifier: 'CGATS TR 003',
      condition: 'US Web Coated (SWOP) v2',
      info: 'SWOP 2006 Coated3 v2',
    };
  }
  if (upper === 'GRACOL') {
    return {
      identifier: 'CGATS TR 006',
      condition: 'CRPC6 Coated Commercial Offset (GRACoL 2013)',
      info: 'CGATS21 CRPC6 (GRACoL 2013)',
    };
  }
  return {
    identifier: 'CMYK',
    condition: 'Generic DeviceCMYK',
    info: 'Generic CMYK',
  };
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function mapHttpCmykErrorReason(status: number): string {
  if (status === 401 || status === 403) {
    return 'sign in required for server CMYK';
  }
  if (status === 429) {
    return 'CMYK rate limit reached, retry shortly';
  }
  if (status === 413) {
    return 'artwork exceeded server CMYK payload limit';
  }
  return 'server CMYK service unavailable';
}

async function convertRasterToServerCmykJpeg(
  rasterBytes: Uint8Array,
  mimeType: 'image/png' | 'image/jpeg',
  colorProfile?: ColorProfile
): Promise<ServerCmykSeparationOutcome | null> {
  const profile = normalizeServerCmykProfile(colorProfile);
  if (!profile) {
    return null;
  }
  if (rasterBytes.byteLength === 0 || rasterBytes.byteLength > MAX_SERVER_CMYK_PNG_BYTES) {
    log.warn('Skipping server CMYK separation due to payload size', {
      byteLength: rasterBytes.byteLength,
      maxBytes: MAX_SERVER_CMYK_PNG_BYTES,
      mimeType,
      profile,
    });
    return { ok: false, reason: 'artwork exceeded server CMYK payload limit' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SERVER_CMYK_TIMEOUT_MS);

  try {
    const bodyPayload = JSON.stringify({
      imageDataUrl: `data:${mimeType};base64,${uint8ArrayToBase64(rasterBytes)}`,
      profile,
      output: 'jpeg',
    });

    let response: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      response = await authFetch('/api/export-cmyk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyPayload,
        signal: controller.signal,
      });
      if (attempt === 0 && (response.status === 502 || response.status === 503 || response.status === 504)) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      break;
    }

    if (!response) {
      return { ok: false, reason: 'server CMYK service unavailable' };
    }

    if (!response.ok) {
      log.warn('Server CMYK separation returned non-OK status; falling back to RGB PNG', {
        status: response.status,
        profile,
      });
      return { ok: false, reason: mapHttpCmykErrorReason(response.status) };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('image/jpeg')) {
      log.warn('Server CMYK separation returned unexpected Content-Type; falling back to RGB PNG', {
        contentType,
        profile,
      });
      return { ok: false, reason: 'server CMYK service unavailable' };
    }

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength === 0) {
      return { ok: false, reason: 'server CMYK service unavailable' };
    }

    const rawMaxTac = response.headers.get('X-CMYK-Max-TAC');
    const parsedMaxTac = rawMaxTac ? Number(rawMaxTac) : NaN;
    const rawQuality = response.headers.get('X-CMYK-Quality');
    const parsedQuality = rawQuality ? Number(rawQuality) : NaN;
    const rawAvgInk = response.headers.get('X-CMYK-Avg-Ink');
    let avgInk: AvgInkBreakdown | undefined;
    if (rawAvgInk) {
      const parts = rawAvgInk.split(',').map((v) => Number(v.trim()));
      if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
        avgInk = { c: parts[0], m: parts[1], y: parts[2], k: parts[3] };
      }
    }

    return {
      ok: true,
      jpegBytes: new Uint8Array(arrayBuf),
      profile: response.headers.get('X-CMYK-Profile') || profile,
      maxTac: Number.isFinite(parsedMaxTac) ? parsedMaxTac : undefined,
      avgInk,
      jpegQuality: Number.isFinite(parsedQuality) ? parsedQuality : undefined,
    };
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    log.warn('Server CMYK separation failed; falling back to RGB PNG', { err, profile, isTimeout });
    return {
      ok: false,
      reason: isTimeout ? 'CMYK separation timed out' : 'server CMYK service unavailable',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function tryLocalWasmSoftProofPng(
  pngBytes: Uint8Array,
  profile: 'FOGRA39' | 'SWOP' | 'GRACoL'
): Promise<{ pngBytes: Uint8Array; maxTac: number; avgInk: AvgInkBreakdown } | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  try {
    const { colorManagement } = await import('./colorManagement');
    const ready = await colorManagement.loadCachedProfileOnly(profile);
    if (!ready) {
      return null;
    }

    const url = URL.createObjectURL(new Blob([pngBytes as unknown as BlobPart], { type: 'image/png' }));
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const imageEl = new Image();
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) {
            return;
          }
          settled = true;
          reject(new Error('Timed out decoding PNG for offline soft-proofing'));
        }, 5_000);
        imageEl.onload = () => {
          if (settled) {
            return;
          }
          settled = true;
          clearTimeout(timer);
          resolve(imageEl);
        };
        imageEl.onerror = () => {
          if (settled) {
            return;
          }
          settled = true;
          clearTimeout(timer);
          reject(new Error('Failed to decode PNG for offline soft-proofing'));
        };
        imageEl.src = url;
      });

      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        return null;
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof ctx.getImageData !== 'function' || typeof ctx.putImageData !== 'function') {
        return null;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const coverage = colorManagement.estimateImageInkCoverage(imageData.data, w, h);
      const proofed = colorManagement.softProofImageData(imageData.data, w, h);

      if (typeof ImageData !== 'undefined') {
        ctx.putImageData(new ImageData(new Uint8ClampedArray(proofed), w, h), 0, 0);
      } else if (typeof ctx.createImageData === 'function') {
        const outData = ctx.createImageData(w, h);
        outData.data.set(proofed);
        ctx.putImageData(outData, 0, 0);
      } else {
        return null;
      }

      const outBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
      if (!outBlob || outBlob.size === 0) {
        return null;
      }
      return {
        pngBytes: new Uint8Array(await outBlob.arrayBuffer()),
        maxTac: coverage.maxTac,
        avgInk: coverage.avgInk,
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (err) {
    log.warn('Offline LittleCMS2 WASM soft-proof fallback skipped', { err, profile });
    return null;
  }
}

function parseCssGradientToFill(colorStr: string | undefined): GradientFill | null {
  if (!colorStr || typeof colorStr !== 'string') {
    return null;
  }
  const isLinear = colorStr.startsWith('linear-gradient(');
  const isRadial = colorStr.startsWith('radial-gradient(');
  if (!isLinear && !isRadial) {
    return null;
  }

  try {
    const content = colorStr.slice(colorStr.indexOf('(') + 1, colorStr.lastIndexOf(')'));
    const parts = content.split(/,(?![^(]*\))/).map((s) => s.trim());
    let angle = 90;
    let colorParts = parts;

    if (isLinear) {
      const firstPart = parts[0].toLowerCase();
      if (firstPart.includes('deg')) {
        angle = parseFloat(firstPart.replace('deg', '').trim()) || 90;
        colorParts = parts.slice(1);
      } else if (firstPart.includes('rad')) {
        angle = ((parseFloat(firstPart.replace('rad', '').trim()) || 0) * 180) / Math.PI;
        colorParts = parts.slice(1);
      } else if (firstPart.includes('turn')) {
        angle = (parseFloat(firstPart.replace('turn', '').trim()) || 0) * 360;
        colorParts = parts.slice(1);
      } else if (firstPart.startsWith('to ')) {
        const dir = firstPart.replace('to ', '').trim();
        if (dir === 'top') {
          angle = 0;
        } else if (dir === 'top right' || dir === 'right top') {
          angle = 45;
        } else if (dir === 'right') {
          angle = 90;
        } else if (dir === 'bottom right' || dir === 'right bottom') {
          angle = 135;
        } else if (dir === 'bottom') {
          angle = 180;
        } else if (dir === 'bottom left' || dir === 'left bottom') {
          angle = 225;
        } else if (dir === 'left') {
          angle = 270;
        } else if (dir === 'top left' || dir === 'left top') {
          angle = 315;
        }
        colorParts = parts.slice(1);
      }
    } else if (isRadial && (parts[0].includes('circle') || parts[0].includes('ellipse') || parts[0].includes('at '))) {
      colorParts = parts.slice(1);
    }

    const stops = colorParts.map((part, idx) => {
      const trimmed = part.trim();
      const lastSpaceIdx = trimmed.lastIndexOf(' ');
      let color = trimmed;
      let offset = idx / Math.max(1, colorParts.length - 1);

      if (lastSpaceIdx !== -1) {
        const possibleOffset = trimmed.slice(lastSpaceIdx + 1).trim();
        if (possibleOffset.endsWith('%')) {
          offset = parseFloat(possibleOffset) / 100;
          color = trimmed.slice(0, lastSpaceIdx).trim();
        } else if (!isNaN(Number(possibleOffset)) && possibleOffset !== '') {
          const val = parseFloat(possibleOffset);
          offset = val > 1 ? val / 100 : val;
          color = trimmed.slice(0, lastSpaceIdx).trim();
        }
      }

      return {
        color: color || '#000000',
        offset: Math.max(0, Math.min(1, isNaN(offset) ? idx / Math.max(1, colorParts.length - 1) : offset)),
      };
    });

    return {
      type: isRadial ? 'radial' : 'linear',
      angle,
      stops,
    };
  } catch {
    return null;
  }
}

function resolveNodeFill(layer: any): string | GradientFill {
  const cssGrad =
    parseCssGradientToFill(layer.color) ||
    parseCssGradientToFill(layer.fill) ||
    parseCssGradientToFill(layer.backgroundColor) ||
    parseCssGradientToFill(layer.background);
  if (cssGrad) {
    return cssGrad;
  }

  const g = layer.textGradient || layer.gradient || layer.backgroundGradient || layer.gradientOverlay;
  if (g && g.enabled !== false && (g.colors || g.stops || g.startColor)) {
    let stops: Array<{ color: string; offset: number }> = [];
    const rawStops = Array.isArray(g.stops) ? g.stops : Array.isArray(g.colors) ? g.colors : null;

    if (rawStops && rawStops.length > 0) {
      stops = rawStops.map((c: any, idx: number) => {
        if (typeof c === 'string') {
          return {
            color: c || '#000000',
            offset: Math.max(0, Math.min(1, idx / Math.max(1, rawStops.length - 1))),
          };
        }
        const rawPos =
          typeof c.position === 'number' ? c.position : typeof c.offset === 'number' ? c.offset : undefined;
        let offset = idx / Math.max(1, rawStops.length - 1);
        if (typeof rawPos === 'number') {
          offset = rawPos > 1 ? rawPos / 100 : rawPos;
        }
        return {
          color: c.color || '#000000',
          offset: Math.max(0, Math.min(1, isNaN(offset) ? 0 : offset)),
        };
      });
    } else if (g.startColor && g.endColor) {
      stops = [
        { color: g.startColor, offset: 0 },
        { color: g.endColor, offset: 1 },
      ];
    }

    if (stops.length > 0) {
      return {
        type: g.type || 'linear',
        angle: g.angle ?? 90,
        stops,
      };
    }
  }

  return layer.fill || layer.color || surface[3];
}

function resolveNodeStroke(layer: any): { stroke?: string; strokeWidth?: number } {
  if (typeof layer.stroke === 'string') {
    return { stroke: layer.stroke, strokeWidth: layer.strokeWidth || 1 };
  }
  if (layer.stroke && typeof layer.stroke === 'object') {
    return { stroke: layer.stroke.color, strokeWidth: layer.stroke.width };
  }
  return {};
}

function resolveNodeEffects(layer: any): Effect[] {
  const effects: Effect[] = [];
  if (layer.shadow) {
    effects.push({
      id: `shadow-${layer.id || '1'}`,
      type: 'shadow',
      enabled: true,
      params: {
        x: layer.shadow.offsetX ?? 0,
        y: layer.shadow.offsetY ?? 4,
        blur: layer.shadow.blur ?? 8,
        color: layer.shadow.color ?? content.inverse,
        opacity: layer.shadow.opacity ?? 0.25,
      },
    } as any);
  }
  if (layer.filters?.blur) {
    effects.push({
      id: `blur-${layer.id || '1'}`,
      type: 'blur',
      enabled: true,
      params: { radius: layer.filters.blur },
    } as any);
  }
  return effects;
}

function resolveVectorPoints(layer: any): VectorPoint[] | undefined {
  if (!layer.vectorPath?.points) {
    return undefined;
  }
  return layer.vectorPath.points.map((p: any) => ({
    x: p.x,
    y: p.y,
    handleIn: p.handleIn,
    handleOut: p.handleOut,
  }));
}

/**
 * Bridges the editor Layer model (from types.ts) to the canonical DesignNode format.
 * Ensures 100% WYSIWYG fidelity for shapes, colors, images, text, gradients, shadows, and strokes.
 */
export function layerToDesignNode(layer: any): DesignNode {
  if (!layer) {
    return {
      id: 'empty',
      type: 'rect',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 0,
      opacity: 1,
      fill: surface[3],
    } as DesignNode;
  }

  // If already a canonical DesignNode format, return pass-through
  if (layer.fill && (layer.type === 'rect' || layer.type === 'ellipse') && typeof layer.color === 'undefined') {
    return layer as DesignNode;
  }

  const rawType = (layer.type || 'rectangle').toLowerCase();
  const type = resolveNodeType(rawType, layer);
  const fill = resolveNodeFill(layer);
  const { stroke, strokeWidth } = resolveNodeStroke(layer);
  const effects = resolveNodeEffects(layer);
  const points = resolveVectorPoints(layer);
  const cornerRadius = typeof layer.cornerRadius === 'number' ? layer.cornerRadius : 0;
  const imageUrl = layer.optimizedSrc || layer.src || layer.url || layer.imageUrl;

  return {
    ...layer,
    id: layer.id || 'layer',
    name: layer.name,
    type,
    x: layer.x || 0,
    y: layer.y || 0,
    width: layer.width || 100,
    height: layer.height || 100,
    rotation: layer.rotation || 0,
    opacity: layer.opacity ?? 1,
    visible: layer.visible !== false,
    isMasking: Boolean(layer.isMasking),
    groupId: layer.groupId,
    maskLayerId: layer.maskLayerId,
    blendMode: layer.blendMode || 'normal',
    fill,
    stroke,
    strokeWidth,
    cornerRadius,
    cornerRadiusPerCorner: layer.cornerRadiusPerCorner,
    text: layer.text,
    fontSize: layer.fontSize,
    fontFamily: layer.fontFamily,
    fontWeight: layer.fontWeight,
    fontStyle: layer.fontStyle,
    textAlign: layer.textAlign,
    lineHeight: layer.lineHeight,
    letterSpacing: layer.letterSpacing,
    textTransform: layer.textTransform,
    writingMode: layer.writingMode,
    textShadow: layer.textShadow,
    textStroke: layer.textStroke,
    textTextureUrl: layer.textTextureUrl,
    neonGlow: layer.neonGlow,
    imageUrl,
    crop: layer.crop,
    flipX: layer.flipX,
    flipY: layer.flipY,
    imageFill: layer.imageFill,
    patternFill: layer.patternFill,
    backgroundImage: layer.backgroundImage,
    viewBox: layer.viewBox || '0 0 100 100',
    effects,
    filters: layer.filters,
    points,
    pathData: layer.pathData,
    shapeType: layer.shapeType || (isRegistryPolygonShape(rawType) ? rawType : undefined),
    brushType: layer.brushType,
    strokeProfile: layer.strokeProfile,
    strokeDasharray: layer.strokeDasharray,
    pathEffects: layer.pathEffects,
    inpaintNodes: layer.inpaintNodes,
    stickerEffect: layer.stickerEffect,
    surfaceEffect: layer.surfaceEffect,
    colorTint: layer.colorTint,
    children: layer.children || layer.layerIds,
    zIndex: layer.zIndex ?? 0,
  } as DesignNode;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolveFill(node: DesignNode): string {
  return typeof node.fill === 'string' ? node.fill : surface[3];
}

// ── SVG gradient defs ───────────────────────────────────────────────
// Same angle→coordinate math as canvasEngine.createGradient

function renderGradientDef(id: string, fill: GradientFill, node: DesignNode, offsetX = 0, offsetY = 0): string {
  let nx = node.x - offsetX;
  let ny = node.y - offsetY;
  let w = node.width || 100;
  let h = node.height || 100;

  if (node.type === 'path' && (node.pathData || node.shapeType)) {
    const vbStr = node.viewBox || '0 0 100 100';
    const vbParts = vbStr.split(/\s+/).map(Number);
    nx = 0;
    ny = 0;
    w = vbParts[2] || 100;
    h = vbParts[3] || 100;
  }

  const cx = nx + w / 2;
  const cy = ny + h / 2;

  if (fill.type === 'linear') {
    const angleDeg = fill.angle ?? 90;
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    const dx = (Math.cos(rad) * w) / 2;
    const dy = (Math.sin(rad) * h) / 2;
    const x1 = cx - dx;
    const y1 = cy - dy;
    const x2 = cx + dx;
    const y2 = cy + dy;
    const stops = fill.stops
      .map((s) => `<stop offset="${Math.max(0, Math.min(1, s.offset ?? 0))}" stop-color="${s.color || '#000000'}" />`)
      .join('');
    return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`;
  }

  const r = Math.max(1, Math.max(w, h) / 2);
  const stops = fill.stops
    .map((s) => `<stop offset="${Math.max(0, Math.min(1, s.offset ?? 0))}" stop-color="${s.color || '#000000'}" />`)
    .join('');
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops}</radialGradient>`;
}

// ── SVG filter defs ─────────────────────────────────────────────────

function renderEffectDefs(
  nodeId: string,
  effects: Effect[] = [],
  neonGlow?: any,
  stickerEffect?: any,
  surfaceEffect?: any
): string {
  let filterPrimitives = '';
  let hasFilter = false;

  if (stickerEffect?.enabled) {
    const sWidth = stickerEffect.width || 4;
    const sColor = stickerEffect.color || '#ffffff';
    const sBlur = stickerEffect.shadowBlur || 4;
    const sShadowColor = stickerEffect.shadowColor || '#000000';
    filterPrimitives += `<feMorphology in="SourceAlpha" operator="dilate" radius="${sWidth}" result="dilated" /><feFlood flood-color="${sColor}" result="flood" /><feComposite in="flood" in2="dilated" operator="in" result="outline" /><feDropShadow dx="0" dy="0" stdDeviation="${sBlur}" flood-color="${sShadowColor}" result="shadow" /><feMerge><feMergeNode in="shadow" /><feMergeNode in="outline" /><feMergeNode in="SourceGraphic" /></feMerge>`;
    hasFilter = true;
  }

  if (surfaceEffect?.enabled && surfaceEffect.preset && surfaceEffect.preset !== 'none') {
    const intensity = Math.max(0.4, Math.min(1.6, surfaceEffect.intensity ?? 1));
    const gradientMaps: Record<string, { r: string; g: string; b: string }> = {
      'thermal-heatmap': {
        r: '0.05 0.08 0.12 0.98 1.00 1.00',
        g: '0.02 0.14 0.78 0.90 0.42 0.22',
        b: '0.32 0.78 0.85 0.12 0.06 0.12',
      },
      'infrared-cyber': {
        r: '0.05 0.36 0.88 1.00 1.00',
        g: '0.02 0.06 0.14 0.38 0.42',
        b: '0.14 0.62 0.66 0.82 0.88',
      },
      'acid-duotone': {
        r: '0.04 0.18 0.56 0.77',
        g: '0.05 0.30 0.78 0.95',
        b: '0.04 0.07 0.14 0.21',
      },
      'cobalt-chrome': {
        r: '0.03 0.10 0.18 0.22',
        g: '0.06 0.32 0.62 0.78',
        b: '0.24 0.86 0.96 1.00',
      },
      'sunset-vapor': {
        r: '0.12 0.72 0.98 1.00',
        g: '0.04 0.14 0.48 0.84',
        b: '0.26 0.44 0.20 0.28',
      },
      'xerox-noir': {
        r: '0.04 0.04 0.96 0.98',
        g: '0.04 0.04 0.95 0.97',
        b: '0.04 0.04 0.92 0.95',
      },
    };
    const customTint =
      surfaceEffect.tintColor && parseHexToRgb01(surfaceEffect.tintColor) ? surfaceEffect.tintColor : null;
    const customTintMatrix = customTint ? buildSurfaceTintMatrix(customTint) : null;
    if (isRhinestonePreset(surfaceEffect.preset)) {
      const baseRs = buildRhinestoneFilterPrimitives({
        variant: surfaceEffect.preset,
        scale: surfaceEffect.scale,
        intensity,
        prefix: `rs${nodeId.replace(/[^a-zA-Z0-9]/g, '')}`,
      });
      filterPrimitives += customTintMatrix
        ? `${baseRs}<feColorMatrix type="matrix" values="${customTintMatrix}" result="customTint" /><feComposite in="customTint" in2="SourceAlpha" operator="in" />`
        : baseRs;
    } else if (gradientMaps[surfaceEffect.preset]) {
      const gm = (customTint && buildCustomGradientMapTables(customTint)) || gradientMaps[surfaceEffect.preset];
      filterPrimitives += `<feColorMatrix in="SourceGraphic" type="saturate" values="0" result="gmMono" /><feComponentTransfer in="gmMono" result="gmMapped"><feFuncR type="table" tableValues="${gm.r}" /><feFuncG type="table" tableValues="${gm.g}" /><feFuncB type="table" tableValues="${gm.b}" /></feComponentTransfer><feComposite in="gmMapped" in2="SourceAlpha" operator="in" />`;
    } else if (surfaceEffect.preset === 'bubble-gloss') {
      const bLight = customTint ? buildSurfaceHighlightColor(customTint) : '#ffffff';
      const bTail = customTintMatrix
        ? `<feColorMatrix in="sInflated" type="matrix" values="${customTintMatrix}" result="sTintedBubble" /><feComposite in="sTintedBubble" in2="SourceAlpha" operator="in" result="sBubbleClipped" /><feDropShadow in="sBubbleClipped" dx="0" dy="6" stdDeviation="4" flood-color="#09090b" flood-opacity="0.35" />`
        : `<feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#09090b" flood-opacity="0.35" />`;
      filterPrimitives += `<feGaussianBlur in="SourceAlpha" stdDeviation="${4.5 * intensity}" result="sBlur" /><feSpecularLighting in="sBlur" surfaceScale="${7 * intensity}" specularConstant="${1.35 * intensity}" specularExponent="22" lighting-color="${bLight}" result="sSpec"><fePointLight x="-120" y="-160" z="240" /></feSpecularLighting><feComposite in="sSpec" in2="SourceAlpha" operator="in" result="sSpecMask" /><feComposite in="SourceGraphic" in2="sSpecMask" operator="arithmetic" k1="0" k2="1" k3="0.92" k4="0" result="sInflated" />${bTail}`;
    } else {
      const isGold = surfaceEffect.preset === 'gold-chrome';
      const isRose = surfaceEffect.preset === 'rose-chrome';
      const lightColor = customTint
        ? buildSurfaceHighlightColor(customTint)
        : isGold
          ? '#fef08a'
          : isRose
            ? '#fbcfe8'
            : '#f8fafc';
      const tintMatrix =
        customTintMatrix ||
        (isGold
          ? '1.15 0 0 0 0.08  0.88 0 0 0 0.02  0.22 0 0 0 0  0 0 0 1 0'
          : isRose
            ? '1.12 0 0 0 0.08  0.66 0 0 0 0.02  0.86 0 0 0 0.06  0 0 0 1 0'
            : '0.96 0 0 0 0.02  1.00 0 0 0 0.03  1.08 0 0 0 0.06  0 0 0 1 0');
      filterPrimitives += `<feColorMatrix in="SourceGraphic" type="saturate" values="0" result="sMono" /><feGaussianBlur in="SourceAlpha" stdDeviation="${3.2 * intensity}" result="sBevel" /><feSpecularLighting in="sBevel" surfaceScale="${6.5 * intensity}" specularConstant="${1.65 * intensity}" specularExponent="26" lighting-color="${lightColor}" result="sSpec"><fePointLight x="-110" y="-150" z="220" /></feSpecularLighting><feComposite in="sSpec" in2="SourceAlpha" operator="in" result="sSpecMask" /><feComponentTransfer in="sMono" result="sCurve"><feFuncR type="table" tableValues="0.92 0.14 0.96 0.24 1.0" /><feFuncG type="table" tableValues="0.94 0.16 0.97 0.26 1.0" /><feFuncB type="table" tableValues="0.98 0.22 1.00 0.32 1.0" /></feComponentTransfer><feComposite in="sCurve" in2="sSpecMask" operator="arithmetic" k1="0" k2="0.82" k3="0.95" k4="0" result="sMetal" /><feColorMatrix in="sMetal" type="matrix" values="${tintMatrix}" result="sTinted" /><feComposite in="sTinted" in2="SourceAlpha" operator="in" result="sClipped" /><feDropShadow dx="0" dy="5" stdDeviation="4.5" flood-color="#020617" flood-opacity="0.48" />`;
    }
    hasFilter = true;
  }

  if (neonGlow?.enabled) {
    const blur = (neonGlow.blur || 10) * (neonGlow.intensity || 1);
    const color = neonGlow.color || '#00ffff';
    filterPrimitives += `<feDropShadow dx="0" dy="0" stdDeviation="${blur / 2}" flood-color="${color}" flood-opacity="0.8" /><feDropShadow dx="0" dy="0" stdDeviation="${blur}" flood-color="${color}" flood-opacity="0.5" />`;
    hasFilter = true;
  }

  for (const effect of effects) {
    if (!effect.enabled) {
      continue;
    }
    if ((effect.type as any) === 'shadow') {
      const p = (effect as any).params;
      filterPrimitives += `<feDropShadow dx="${p.x ?? 0}" dy="${p.y ?? 4}" stdDeviation="${p.blur ?? 8}" flood-color="${p.color ?? content.inverse}" flood-opacity="${p.opacity ?? 0.25}" />`;
      hasFilter = true;
    }
    if ((effect.type as any) === 'blur') {
      filterPrimitives += `<feGaussianBlur in="SourceGraphic" stdDeviation="${(effect as any).params.radius ?? 4}" />`;
      hasFilter = true;
    }
    if ((effect.type as any) === 'glow') {
      const p = (effect as any).params;
      filterPrimitives += `<feDropShadow dx="0" dy="0" stdDeviation="${p.blur ?? 12}" flood-color="${p.color ?? content.primary}" flood-opacity="${p.opacity ?? 0.6}" />`;
      hasFilter = true;
    }
  }

  return hasFilter
    ? `<filter id="filter-${nodeId}" x="-30%" y="-30%" width="160%" height="160%">${filterPrimitives}</filter>`
    : '';
}

// ── SVG path data from VectorPoint[] ────────────────────────────────

function pointsToSvgPath(points: VectorPoint[]): string {
  if (points.length < 2) {
    return '';
  }
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const prev = points[i - 1];
    if (prev.handleOut || p.handleIn) {
      const cp1x = prev.x + (prev.handleOut?.x ?? 0);
      const cp1y = prev.y + (prev.handleOut?.y ?? 0);
      const cp2x = p.x + (p.handleIn?.x ?? 0);
      const cp2y = p.y + (p.handleIn?.y ?? 0);
      d += ` C${cp1x} ${cp1y} ${cp2x} ${cp2y} ${p.x} ${p.y}`;
    } else {
      d += ` L${p.x} ${p.y}`;
    }
  }
  return d;
}

// ── Single node → SVG element ───────────────────────────────────────

interface ExportHierarchyContext {
  nodesMap: Map<string, DesignNode>;
  referencedMaskIds: Set<string>;
  groupChildrenMap: Map<string, string[]>;
  groupedChildIds: Set<string>;
  parentGroupByChildId: Map<string, string>;
}

function buildExportHierarchyContext(nodes: DesignNode[]): ExportHierarchyContext {
  const nodesMap = new Map<string, DesignNode>();
  const referencedMaskIds = new Set<string>();
  const groupChildrenMap = new Map<string, string[]>();
  const groupedChildIds = new Set<string>();
  const parentGroupByChildId = new Map<string, string>();

  for (const node of nodes) {
    nodesMap.set(node.id, node);
    if ((node as any).maskLayerId) {
      referencedMaskIds.add((node as any).maskLayerId);
    }
  }

  const addGroupChild = (groupId: string, childId: string) => {
    if (groupId === childId || !nodesMap.has(groupId) || !nodesMap.has(childId)) {
      return;
    }
    const existing = groupChildrenMap.get(groupId) || [];
    if (!existing.includes(childId)) {
      existing.push(childId);
      groupChildrenMap.set(groupId, existing);
    }
    groupedChildIds.add(childId);
    if (!parentGroupByChildId.has(childId)) {
      parentGroupByChildId.set(childId, groupId);
    }
  };

  for (const node of nodes) {
    if (node.type === 'group' || node.type === 'frame' || (node as any).isGroup) {
      for (const childId of node.children || []) {
        addGroupChild(node.id, childId);
      }
    }
  }

  for (const node of nodes) {
    const parentId = (node as any).groupId;
    if (parentId && nodesMap.has(parentId)) {
      const parent = nodesMap.get(parentId);
      if (parent && (parent.type === 'group' || parent.type === 'frame' || (parent as any).isGroup)) {
        addGroupChild(parentId, node.id);
      }
    }
  }

  return {
    nodesMap,
    referencedMaskIds,
    groupChildrenMap,
    groupedChildIds,
    parentGroupByChildId,
  };
}

function isNodeHiddenInHierarchy(node: DesignNode, hierarchy: ExportHierarchyContext): boolean {
  if (node.visible === false || (node as any).isMasking || hierarchy.referencedMaskIds.has(node.id)) {
    return true;
  }
  const visited = new Set<string>([node.id]);
  let parentId = (node as any).groupId || hierarchy.parentGroupByChildId.get(node.id);
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = hierarchy.nodesMap.get(parentId);
    if (!parent) {
      break;
    }
    if (parent.visible === false) {
      return true;
    }
    parentId = (parent as any).groupId || hierarchy.parentGroupByChildId.get(parent.id);
  }
  return false;
}

function getEffectiveNodeOpacity(node: DesignNode, hierarchy: ExportHierarchyContext): number {
  let opacity = node.opacity ?? 1;
  const visited = new Set<string>([node.id]);
  let parentId = (node as any).groupId || hierarchy.parentGroupByChildId.get(node.id);
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = hierarchy.nodesMap.get(parentId);
    if (!parent) {
      break;
    }
    opacity *= parent.opacity ?? 1;
    parentId = (parent as any).groupId || hierarchy.parentGroupByChildId.get(parent.id);
  }
  return opacity;
}

function renderNodeToSvg(
  node: DesignNode,
  nodesMap: Map<string, DesignNode>,
  offsetX: number,
  offsetY: number,
  ctx: { outlineText?: boolean; hierarchy?: ExportHierarchyContext; visited?: Set<string> } = {}
): string {
  if (
    node.visible === false ||
    (node as any).isMasking ||
    node.type === 'adjustment' ||
    ctx.hierarchy?.referencedMaskIds.has(node.id)
  ) {
    return '';
  }
  if (ctx.visited?.has(node.id)) {
    return '';
  }
  const visited = ctx.visited || new Set<string>();
  visited.add(node.id);
  const x = node.x - offsetX;
  const y = node.y - offsetY;
  const fill = resolveFill(node);
  const strokeDash = (node as any).strokeDasharray ? ` stroke-dasharray="${(node as any).strokeDasharray}"` : '';
  const stroke = node.stroke ? `stroke="${node.stroke}" stroke-width="${node.strokeWidth || 1}"${strokeDash}` : '';
  const opacity = (node.opacity ?? 1) < 1 ? ` opacity="${node.opacity ?? 1}"` : '';

  const transforms: string[] = [];
  if (node.rotation) {
    transforms.push(`rotate(${node.rotation} ${x + node.width / 2} ${y + node.height / 2})`);
  }
  if (node.flipX || node.flipY) {
    const fx = node.flipX ? -1 : 1;
    const fy = node.flipY ? -1 : 1;
    transforms.push(
      `translate(${x + node.width / 2} ${y + node.height / 2}) scale(${fx} ${fy}) translate(${-(x + node.width / 2)} ${-(y + node.height / 2)})`
    );
  }
  if ((node as any).skewX || (node as any).skewY) {
    if ((node as any).skewX) {
      transforms.push(`skewX(${(node as any).skewX})`);
    }
    if ((node as any).skewY) {
      transforms.push(`skewY(${(node as any).skewY})`);
    }
  }
  const transform = transforms.length > 0 ? ` transform="${transforms.join(' ')}"` : '';

  const blendMode = node.blendMode && node.blendMode !== 'normal' ? ` style="mix-blend-mode:${node.blendMode}"` : '';
  const hasFilterDefs =
    node.effects?.some((e) => e.enabled) ||
    node.neonGlow?.enabled ||
    (node as any).stickerEffect?.enabled ||
    ((node as any).surfaceEffect?.enabled && (node as any).surfaceEffect?.preset !== 'none');
  const filterAttr = hasFilterDefs ? ` filter="url(#filter-${node.id})"` : '';

  let fillAttr: string;
  const hasGradient = node.fill && typeof node.fill === 'object' && 'stops' in node.fill;
  if ((node as any).textTextureUrl) {
    fillAttr = `fill="url(#pattern-${node.id})"`;
  } else if (hasGradient) {
    fillAttr = `fill="url(#grad-${node.id})"`;
  } else {
    fillAttr = `fill="${fill}"`;
  }

  if (node.type === 'group' || node.type === 'frame') {
    const childIds = ctx.hierarchy?.groupChildrenMap.get(node.id) || node.children || [];
    const childSvgs = childIds
      .map((id) => nodesMap.get(id))
      .filter((child): child is DesignNode => {
        if (!child) {
          return false;
        }
        if (ctx.hierarchy) {
          return child.type !== 'adjustment' && !isNodeHiddenInHierarchy(child, ctx.hierarchy);
        }
        return child.visible !== false && !(child as any).isMasking && child.type !== 'adjustment';
      })
      .map((child) => renderNodeToSvg(child, nodesMap, offsetX, offsetY, { ...ctx, visited }))
      .filter(Boolean)
      .join('\n    ');
    const fillBg =
      node.type === 'frame'
        ? `<rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" ${fillAttr}${stroke} />`
        : '';
    if (!fillBg && !childSvgs) {
      return '';
    }
    return `<g id="${node.id}"${opacity}${blendMode}${filterAttr}>\n    ${fillBg}\n    ${childSvgs}\n  </g>`;
  }

  switch (node.type) {
    case 'rect': {
      const radius = node.cornerRadiusPerCorner || node.cornerRadius || 0;
      const rVal = typeof radius === 'object' ? Math.max(radius.tl || 0, radius.tr || 0) : radius;
      const rxAttr = rVal > 0 ? ` rx="${rVal}" ry="${rVal}"` : '';
      const shapeImgSrc = (node as any).imageFill?.src || (node as any).backgroundImage;
      const pat = (node as any).patternFill;

      if (pat && pat.enabled && pat.src) {
        const tilePx = Math.max(32, Math.round(((pat.scale || 100) / 100) * 200));
        const rot = Number(pat.rotation || 0);
        const patOp = Math.max(0, Math.min(1, Number(pat.opacity ?? 1)));
        const patId = `pat-rect-${node.id}`;
        const patDef = `<pattern id="${patId}" patternUnits="userSpaceOnUse" width="${tilePx}" height="${tilePx}"${rot ? ` patternTransform="rotate(${rot})"` : ''}><image href="${escapeXml(pat.src)}" width="${tilePx}" height="${tilePx}" preserveAspectRatio="xMidYMid slice" /></pattern>`;
        return `<defs>${patDef}</defs><g id="${node.id}"${opacity}${transform}${blendMode}${filterAttr}><rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" ${fillAttr}${rxAttr} /><rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" fill="url(#${patId})" fill-opacity="${patOp}"${stroke}${rxAttr} /></g>`;
      }

      if (shapeImgSrc) {
        const ar = (node as any).imageFill?.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice';
        const clipDef = `<clipPath id="clip-rect-${node.id}"><rect x="${x}" y="${y}" width="${node.width}" height="${node.height}"${rxAttr} /></clipPath>`;
        const strokeSvg = stroke
          ? `<rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" fill="none" ${stroke}${rxAttr} />`
          : '';
        return `<defs>${clipDef}</defs><g id="${node.id}"${opacity}${transform}${blendMode}${filterAttr}><rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" ${fillAttr}${rxAttr} /><image x="${x}" y="${y}" width="${node.width}" height="${node.height}" href="${escapeXml(shapeImgSrc)}" preserveAspectRatio="${ar}" clip-path="url(#clip-rect-${node.id})" />${strokeSvg}</g>`;
      }

      return `<rect id="${node.id}" x="${x}" y="${y}" width="${node.width}" height="${node.height}" ${fillAttr}${stroke}${rxAttr}${opacity}${transform}${blendMode}${filterAttr} />`;
    }

    case 'ellipse': {
      const shapeImgSrc = (node as any).imageFill?.src || (node as any).backgroundImage;
      const pat = (node as any).patternFill;
      if (pat && pat.enabled && pat.src) {
        const tilePx = Math.max(32, Math.round(((pat.scale || 100) / 100) * 200));
        const rot = Number(pat.rotation || 0);
        const patOp = Math.max(0, Math.min(1, Number(pat.opacity ?? 1)));
        const patId = `pat-ellipse-${node.id}`;
        const patDef = `<pattern id="${patId}" patternUnits="userSpaceOnUse" width="${tilePx}" height="${tilePx}"${rot ? ` patternTransform="rotate(${rot})"` : ''}><image href="${escapeXml(pat.src)}" width="${tilePx}" height="${tilePx}" preserveAspectRatio="xMidYMid slice" /></pattern>`;
        return `<defs>${patDef}</defs><g id="${node.id}"${opacity}${transform}${blendMode}${filterAttr}><ellipse cx="${x + node.width / 2}" cy="${y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" ${fillAttr} /><ellipse cx="${x + node.width / 2}" cy="${y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" fill="url(#${patId})" fill-opacity="${patOp}"${stroke} /></g>`;
      }
      if (shapeImgSrc) {
        const ar = (node as any).imageFill?.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice';
        const clipDef = `<clipPath id="clip-ellipse-${node.id}"><ellipse cx="${x + node.width / 2}" cy="${y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" /></clipPath>`;
        const strokeSvg = stroke
          ? `<ellipse cx="${x + node.width / 2}" cy="${y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" fill="none" ${stroke} />`
          : '';
        return `<defs>${clipDef}</defs><g id="${node.id}"${opacity}${transform}${blendMode}${filterAttr}><ellipse cx="${x + node.width / 2}" cy="${y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" ${fillAttr} /><image x="${x}" y="${y}" width="${node.width}" height="${node.height}" href="${escapeXml(shapeImgSrc)}" preserveAspectRatio="${ar}" clip-path="url(#clip-ellipse-${node.id})" />${strokeSvg}</g>`;
      }

      return `<ellipse id="${node.id}" cx="${x + node.width / 2}" cy="${y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" ${fillAttr}${stroke}${opacity}${transform}${blendMode}${filterAttr} />`;
    }

    case 'text': {
      const fontSize = node.fontSize || 16;
      const textFill =
        (node as any).styleType === 'hollow'
          ? 'none'
          : hasGradient
            ? `url(#grad-${node.id})`
            : (node as any).textTextureUrl
              ? `url(#pattern-${node.id})`
              : node.fill && typeof node.fill === 'string'
                ? node.fill
                : content.inverse;
      const lineHeight = (node as any).lineHeight || 1.2;
      const letterSpacing = (node as any).letterSpacing || 0;
      const textAnchor = node.textAlign === 'center' ? 'middle' : node.textAlign === 'right' ? 'end' : 'start';
      const tx = node.textAlign === 'center' ? x + node.width / 2 : node.textAlign === 'right' ? x + node.width : x;
      const ls = letterSpacing ? ` letter-spacing="${letterSpacing}"` : '';
      const tStroke = (node as any).textStroke;
      const strokeAttr =
        tStroke && tStroke.width > 0
          ? ` stroke="${tStroke.color || '#000000'}" stroke-width="${tStroke.width}" paint-order="stroke"`
          : (node as any).styleType === 'hollow'
            ? ` stroke="${node.fill && typeof node.fill === 'string' ? node.fill : '#7d2ae8'}" stroke-width="1.5" paint-order="stroke"`
            : '';
      const fontStyleAttr =
        (node as any).fontStyle && (node as any).fontStyle !== 'normal'
          ? ` font-style="${(node as any).fontStyle}"`
          : '';

      // Outline mode: when requested AND a precomputed glyph outline exists on the
      // node (populated by exportToSvgWithTextOutlines via the browser text->path
      // pipeline), emit it as editable <path> geometry instead of <text>. This is the
      // "fonts are guaranteed present" export designers need for print/handoff. When
      // no outline is available we fall through to <text>, never dropping the glyphs.
      if (ctx.outlineText) {
        const outlines = (node as any).textOutlinePaths as Array<{ d: string; fill?: string }> | undefined;
        if (outlines && outlines.length > 0) {
          const box = (node as any).textOutlineBox as { width: number; height: number } | undefined;
          const sx = box && box.width ? node.width / box.width : 1;
          const sy = box && box.height ? node.height / box.height : 1;
          const scaleAttr = sx !== 1 || sy !== 1 ? ` scale(${sx} ${sy})` : '';
          const solidFill = typeof textFill === 'string' ? textFill : content.inverse;
          const paths = outlines
            .map(
              (o) =>
                `<path d="${cleanPathData(o.d, { decimals: 2 })}" fill="${
                  o.fill && typeof o.fill === 'string' ? o.fill : solidFill
                }"${strokeAttr} />`
            )
            .join('\n    ');
          return `<g id="${node.id}"${opacity}${transform}${blendMode}${filterAttr}>\n    <g transform="translate(${x} ${y})${scaleAttr}">\n    ${paths}\n    </g>\n  </g>`;
        }
      }

      const warpStyle = (node as any).warpStyle;
      if (warpStyle === 'arc' || warpStyle === 'wave') {
        const textH = Math.max(120, fontSize * 2.5);
        const curve = (node as any).curve ?? 45;
        const pathD =
          warpStyle === 'arc'
            ? `M 10 ${Math.max(60, fontSize * 1.25)} Q ${node.width / 2} ${Math.max(60, fontSize * 1.25) - curve * 1.8} ${node.width - 10} ${Math.max(60, fontSize * 1.25)}`
            : `M 10 ${Math.max(60, fontSize * 1.25)} Q ${node.width / 4} ${Math.max(60, fontSize * 1.25) - curve * 1.2} ${node.width / 2} ${Math.max(60, fontSize * 1.25)} T ${node.width - 10} ${Math.max(60, fontSize * 1.25)}`;
        return `<g id="${node.id}" transform="translate(${x} ${y})"${opacity}${blendMode}${filterAttr}>
    <defs><path id="path-${node.id}" d="${pathD}" fill="none" /></defs>
    <text fill="${textFill}" font-size="${fontSize}" font-family="${node.fontFamily || 'system-ui'}" font-weight="${node.fontWeight || 400}"${fontStyleAttr} text-anchor="middle"${ls}${strokeAttr}>
      <textPath href="#path-${node.id}" startOffset="50%">${escapeXml(node.text || '')}</textPath>
    </text>
  </g>`;
      }

      const lines = resolveTextLines(node as any);
      const yStep = fontSize * lineHeight;
      const isVertical = (node as any).writingMode === 'vertical-rl';
      const verticalAttr = isVertical
        ? ' writing-mode="tb" style="writing-mode: vertical-rl; text-orientation: mixed;"'
        : '';
      if (isVertical) {
        const vx = x + Math.max(fontSize * 0.6, node.width - fontSize * 0.5);
        return `<text id="${node.id}" x="${vx}" y="${y}" fill="${textFill}" font-size="${fontSize}" font-family="${node.fontFamily || 'system-ui'}" font-weight="${node.fontWeight || 400}"${fontStyleAttr}${verticalAttr}${ls}${strokeAttr}${opacity}${transform}${blendMode}${filterAttr}>${escapeXml(node.text || '')}</text>`;
      }
      if (lines.length === 1) {
        return `<text id="${node.id}" x="${tx}" y="${y + fontSize}" fill="${textFill}" font-size="${fontSize}" font-family="${node.fontFamily || 'system-ui'}" font-weight="${node.fontWeight || 400}"${fontStyleAttr} text-anchor="${textAnchor}"${ls}${strokeAttr}${opacity}${transform}${blendMode}${filterAttr}>${escapeXml(lines[0])}</text>`;
      }
      const tspans = lines
        .map((line, i) => `<tspan x="${tx}" dy="${i === 0 ? 0 : yStep}">${escapeXml(line)}</tspan>`)
        .join('');
      return `<text id="${node.id}" x="${tx}" y="${y + fontSize}" fill="${textFill}" font-size="${fontSize}" font-family="${node.fontFamily || 'system-ui'}" font-weight="${node.fontWeight || 400}"${fontStyleAttr} text-anchor="${textAnchor}"${ls}${strokeAttr}${opacity}${transform}${blendMode}${filterAttr}>${tspans}</text>`;
    }

    case 'line':
      return `<line id="${node.id}" x1="${x}" y1="${y}" x2="${x + node.width}" y2="${y + node.height}" stroke="${fill}" stroke-width="${node.strokeWidth || 1}"${strokeDash}${opacity}${transform}${blendMode}${filterAttr} />`;

    case 'path': {
      const vbStr = node.viewBox || '0 0 100 100';
      const vbParts = vbStr.split(/\s+/).map(Number);
      const vbW = vbParts[2] || 100;
      const vbH = vbParts[3] || 100;
      const sx = node.width / vbW;
      const sy = node.height / vbH;

      let d = '';
      if (node.pathData) {
        // Opt-in "clean vector" pass: reduces node count + coordinate precision
        // without changing the visible shape. Off unless node.cleanVector is set.
        d = node.cleanVector
          ? cleanPathData(node.pathData, (typeof node.cleanVector === 'object' ? node.cleanVector : {}) as CleanOptions)
          : node.pathData;
      } else if (node.shapeType) {
        const clipPath = getShapeDefinition(node.shapeType);
        if (clipPath) {
          d = shapePolygonToSvgPath(clipPath, vbW, vbH) || '';
        }
      }

      if (d) {
        const shapeImgSrc = (node as any).imageFill?.src || (node as any).backgroundImage;
        let innerSvg = '';
        if (shapeImgSrc) {
          innerSvg = `<defs><clipPath id="clip-path-${node.id}"><path d="${d}" /></clipPath></defs><image x="0" y="0" width="${vbW}" height="${vbH}" href="${escapeXml(shapeImgSrc)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-path-${node.id})" />`;
        } else {
          innerSvg = `<path d="${d}" ${fillAttr} />`;
        }

        let strokeElement = '';
        if (node.stroke) {
          const profile = (node as any).strokeProfile || 'uniform';
          if (profile !== 'uniform' && node.strokeWidth) {
            const widthFn = profileWidthFn(profile, node.strokeWidth);
            const outline = buildVariableStrokeOutline(d, widthFn, 64);
            if (outline) {
              strokeElement = `<path d="${outline}" fill="${node.stroke}" />`;
            }
          } else {
            const sw = (node.strokeWidth || 1) / ((sx + sy) / 2 || 1);
            strokeElement = `<path d="${d}" fill="none" stroke="${node.stroke}" stroke-width="${sw}"${strokeDash} />`;
          }
        }

        const rotTransform = node.rotation ? `rotate(${node.rotation} ${vbW / 2} ${vbH / 2})` : '';
        return `<g id="${node.id}" transform="translate(${x} ${y}) scale(${sx} ${sy}) ${rotTransform}"${opacity}${blendMode}${filterAttr}>
    ${innerSvg}
    ${strokeElement}
  </g>`;
      }

      if (!node.points || node.points.length < 2) {
        return '';
      }

      const translated = node.points.map((p: any) => ({
        ...p,
        x: p.x - offsetX,
        y: p.y - offsetY,
        handleIn: p.handleIn ? { x: p.handleIn.x, y: p.handleIn.y } : undefined,
        handleOut: p.handleOut ? { x: p.handleOut.x, y: p.handleOut.y } : undefined,
      }));
      const pointsPath = pointsToSvgPath(translated);
      return `<path id="${node.id}" d="${pointsPath}" ${fillAttr}${stroke}${opacity}${transform}${blendMode}${filterAttr} />`;
    }

    case 'image':
      if (node.imageUrl) {
        const ar =
          node.imageFit === 'contain' ? 'xMidYMid meet' : node.imageFit === 'cover' ? 'xMidYMid slice' : 'none';
        const radius = node.cornerRadiusPerCorner || node.cornerRadius || 0;
        const rVal = typeof radius === 'object' ? Math.max(radius.tl || 0, radius.tr || 0) : radius;
        const rxAttr = rVal > 0 ? ` rx="${rVal}" ry="${rVal}"` : '';

        let clipDef = '';
        let clipAttr = '';
        if ((node as any).maskPath) {
          clipDef = `<clipPath id="clip-mask-${node.id}"><path d="${(node as any).maskPath}" /></clipPath>`;
          clipAttr = ` clip-path="url(#clip-mask-${node.id})"`;
        } else if (rVal > 0 || node.crop) {
          clipDef = `<clipPath id="clip-${node.id}"><rect x="${x}" y="${y}" width="${node.width}" height="${node.height}"${rxAttr} /></clipPath>`;
          clipAttr = ` clip-path="url(#clip-${node.id})"`;
        }

        let imgX = x;
        let imgY = y;
        let imgW = node.width;
        let imgH = node.height;
        let imgAr = ar;
        if (node.crop && node.crop.width > 0 && node.crop.height > 0) {
          const natW = (node as any).naturalWidth || node.crop.width;
          const natH = (node as any).naturalHeight || node.crop.height;
          const safeCrop = clampCropRect(node.crop, natW, natH);
          const sx = node.width / Math.max(1e-6, safeCrop.width);
          const sy = node.height / Math.max(1e-6, safeCrop.height);
          imgX = x - safeCrop.x * sx;
          imgY = y - safeCrop.y * sy;
          imgW = natW * sx;
          imgH = natH * sy;
          imgAr = 'none';
        }

        const strokeSvg = stroke
          ? `<rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" fill="none" ${stroke}${rxAttr} />`
          : '';

        // Inpaint patches overlay
        let inpaintSvg = '';
        if ((node as any).inpaintNodes?.length) {
          for (const patch of (node as any).inpaintNodes) {
            if (patch.enabled && patch.patchSrc) {
              inpaintSvg += `<image x="${x}" y="${y}" width="${node.width}" height="${node.height}" href="${escapeXml(patch.patchSrc)}" opacity="${patch.opacity ?? 1}" preserveAspectRatio="${ar}"${clipAttr} />`;
            }
          }
        }

        // Color tint overlay
        let tintSvg = '';
        if ((node as any).colorTint && (node as any).colorTint.enabled && (node as any).colorTint.color) {
          const tint = (node as any).colorTint;
          const tintOp = typeof tint.opacity === 'number' ? tint.opacity : 0.5;
          const tintBlend = tint.blendMode || 'color';
          tintSvg = `<rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" fill="${tint.color}" opacity="${tintOp}" style="mix-blend-mode:${tintBlend}"${rxAttr}${clipAttr} />`;
        }

        return `${clipDef ? `<defs>${clipDef}</defs>` : ''}<g id="${node.id}"${opacity}${transform}${blendMode}${filterAttr}><image x="${imgX}" y="${imgY}" width="${imgW}" height="${imgH}" href="${escapeXml(node.imageUrl)}" preserveAspectRatio="${imgAr}"${clipAttr} />${tintSvg}${inpaintSvg}${strokeSvg}</g>`;
      }
      return `<g id="${node.id}"${opacity}${transform}${blendMode}${filterAttr}>
    <rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" fill="${surface[3]}" />
    <text x="${x + node.width / 2}" y="${y + node.height / 2}" fill="${content.muted}" font-size="12" text-anchor="middle" dominant-baseline="central">image</text>
  </g>`;

    default:
      return `<rect id="${node.id}" x="${x}" y="${y}" width="${node.width}" height="${node.height}" ${fillAttr}${opacity}${transform}${blendMode}${filterAttr} />`;
  }
}

// ── Main SVG export ─────────────────────────────────────────────────

import { cleanSvgMarkup } from '../utils/svgSanitize';
export { cleanSvgMarkup };

export function exportToSvg(
  nodesInput: (DesignNode | any)[],
  background: boolean | string = true,
  width?: number,
  height?: number,
  backgroundColor?: string,
  options: { outlineText?: boolean; extraStyleCss?: string; textureOverlay?: any } = {}
): string {
  const nodes = (nodesInput || []).map(layerToDesignNode);
  if (nodes.length === 0 && width === undefined && height === undefined && !background) {
    return '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
  }

  const hierarchy = buildExportHierarchyContext(nodes);
  const nodesMap = hierarchy.nodesMap;
  const visibleNodes = nodes.filter((n) => n.type !== 'adjustment' && !isNodeHiddenInHierarchy(n, hierarchy));

  // If width/height are not provided (legacy usage), compute bounds
  let w = width || 1080;
  let h = height || 1080;
  let minX = 0,
    minY = 0;

  const boundsSource = visibleNodes.length > 0 ? visibleNodes : nodes;
  if ((width === undefined || height === undefined) && boundsSource.length > 0) {
    minX = Infinity;
    minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    boundsSource.forEach((n) => {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    });
    w = maxX - minX;
    h = maxY - minY;
  }

  const defs: string[] = [];
  visibleNodes.forEach((node) => {
    if (node.fill && typeof node.fill === 'object' && 'stops' in node.fill) {
      defs.push(renderGradientDef(`grad-${node.id}`, node.fill, node, minX, minY));
    }
    if ((node as any).textTextureUrl) {
      defs.push(
        `<pattern id="pattern-${node.id}" width="100%" height="100%" patternContentUnits="objectBoundingBox"><image href="${escapeXml((node as any).textTextureUrl)}" width="1" height="1" preserveAspectRatio="none" /></pattern>`
      );
    }
    if (
      node.effects?.length ||
      node.neonGlow?.enabled ||
      (node as any).stickerEffect?.enabled ||
      ((node as any).surfaceEffect?.enabled && (node as any).surfaceEffect?.preset !== 'none')
    ) {
      const filterDef = renderEffectDefs(
        node.id,
        node.effects,
        node.neonGlow,
        (node as any).stickerEffect,
        (node as any).surfaceEffect
      );
      if (filterDef) {
        defs.push(filterDef);
      }
    }
  });

  // Inject font declarations for custom fonts used in text layers.
  // Kreathief fonts are local TTFs served at /fonts/; all others use Google CDN.
  const fontFamilies = new Set<string>();
  const genericFamilies = new Set([
    'arial',
    'helvetica',
    'times new roman',
    'times',
    'courier new',
    'courier',
    'georgia',
    'verdana',
    'sans-serif',
    'serif',
    'monospace',
    'system-ui',
    'inherit',
  ]);
  visibleNodes.forEach((node) => {
    if (node.type === 'text' && node.fontFamily) {
      const cleanFont = node.fontFamily.replace(/['"]/g, '').trim();
      if (cleanFont && !genericFamilies.has(cleanFont.toLowerCase())) {
        fontFamilies.add(cleanFont);
      }
    }
  });
  if (fontFamilies.size > 0) {
    const styleLines: string[] = [];
    fontFamilies.forEach((font) => {
      if (font.startsWith('Kreathief')) {
        // Local brand font — WOFF2 first with TTF fallback pointing to /fonts/
        styleLines.push(
          `@font-face { font-family: '${font}'; src: url('/fonts/${font}.woff2') format('woff2'), url('/fonts/${font}.ttf') format('truetype'); font-display: swap; }`
        );
      } else {
        // Google Fonts CDN for web fonts
        styleLines.push(
          `@import url('https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@300;400;500;600;700;800;900&display=swap');`
        );
      }
    });
    if (options.extraStyleCss) {
      styleLines.push(options.extraStyleCss);
    }
    if (styleLines.length > 0) {
      defs.unshift(`<style>\n      ${styleLines.join('\n      ')}\n    </style>`);
    }
  } else if (options.extraStyleCss) {
    defs.unshift(`<style>\n      ${options.extraStyleCss}\n    </style>`);
  }

  let textureOverlayMarkup = '';
  if (options.textureOverlay?.svgDataUri) {
    const texOp = options.textureOverlay.opacity ?? 0.35;
    const texBlend =
      options.textureOverlay.blendMode && options.textureOverlay.blendMode !== 'normal'
        ? ` style="mix-blend-mode:${options.textureOverlay.blendMode}"`
        : '';
    const texScale = options.textureOverlay.scale || 1;
    const patSize = Math.max(32, Math.round(300 * texScale));
    defs.push(
      `<pattern id="artboard-texture-overlay" width="${patSize}" height="${patSize}" patternUnits="userSpaceOnUse"><image href="${escapeXml(options.textureOverlay.svgDataUri)}" width="${patSize}" height="${patSize}" preserveAspectRatio="xMidYMid slice" /></pattern>`
    );
    textureOverlayMarkup = `\n  <rect x="0" y="0" width="${w}" height="${h}" fill="url(#artboard-texture-overlay)" opacity="${texOp}"${texBlend} />`;
  }

  const bgStr = typeof background === 'string' ? background : backgroundColor || (background ? '#ffffff' : '');
  let bg = '';
  if (bgStr && bgStr !== 'transparent') {
    const bgGrad = parseCssGradientToFill(bgStr);
    if (bgGrad) {
      const dummyBgNode: DesignNode = {
        id: 'artboard-bg',
        type: 'rect',
        x: 0,
        y: 0,
        width: w,
        height: h,
        fill: bgGrad,
      };
      defs.unshift(renderGradientDef('grad-artboard-bg', bgGrad, dummyBgNode, 0, 0));
      bg = `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#grad-artboard-bg)" />`;
    } else {
      bg = `<rect x="0" y="0" width="${w}" height="${h}" fill="${bgStr}" />`;
    }
  }

  const topLevelNodes = visibleNodes.filter((n) => !hierarchy.groupedChildIds.has(n.id));
  const inner = stableSortNodesByZIndex(topLevelNodes)
    .map((n) => renderNodeToSvg(n, nodesMap, minX, minY, { ...options, hierarchy }))
    .filter(Boolean)
    .map((svg) => `  ${svg}`)
    .join('\n');

  const defsBlock = defs.length > 0 ? `<defs>\n    ${defs.join('\n    ')}\n  </defs>\n` : '';

  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  ${defsBlock}${bg}
  ${inner}${textureOverlayMarkup}
</svg>`;
  return cleanSvgMarkup(rawSvg);
}

/**
 * Async bridge for "text as outlines" SVG export.
 *
 * Runs each text node through the browser glyph pipeline
 * (utils/textRendering.convertTextToOutlines -> canvas + ImageTracer), parses the
 * resulting SVG back into path data with the pure `svgToDesignNodes` kernel, then
 * hands off to the synchronous exportToSvg in outline mode. If a glyph conversion
 * fails for any node we keep it as editable <text> rather than dropping it, so the
 * export is never worse than the default. Requires a browser (canvas/ImageTracer);
 * the sync exportToSvg({ outlineText }) path is what unit tests exercise directly.
 */
export async function exportToSvgWithTextOutlines(
  nodesInput: (DesignNode | any)[],
  background: boolean | string = true,
  width?: number,
  height?: number,
  backgroundColor?: string,
  outlineOptions?: { scale?: number }
): Promise<string> {
  const nodes = (nodesInput || []).map(layerToDesignNode);
  for (const n of nodes) {
    if (n.type !== 'text' || (n as any).textOutlinePaths) {
      continue;
    }
    try {
      const { convertTextToOutlines } = await import('../utils/textRendering');
      const { svgToDesignNodes } = await import('../utils/svgIngest');
      const traced = await convertTextToOutlines(n as any, outlineOptions);
      const { nodes: outlineNodes, width: ow, height: oh } = svgToDesignNodes(traced, { clean: true });
      const paths = outlineNodes
        .filter((x) => x.type === 'path' && x.pathData)
        .map((x) => ({ d: x.pathData as string, fill: typeof x.fill === 'string' ? x.fill : undefined }));
      if (paths.length > 0) {
        (n as any).textOutlinePaths = paths;
        (n as any).textOutlineBox = { width: ow, height: oh };
      }
    } catch (e) {
      log.warn('[exportService] text outline conversion failed, keeping editable <text>', e);
    }
  }
  return exportToSvg(nodes, background, width, height, backgroundColor, { outlineText: true });
}

// ── Canvas (raster) export ──────────────────────────────────────────

function hasPerLayerSvgFx(node: any): boolean {
  if (!node) {
    return false;
  }
  if (node.surfaceEffect?.enabled && node.surfaceEffect.preset && node.surfaceEffect.preset !== 'none') {
    return true;
  }
  if (node.stickerEffect?.enabled) {
    return true;
  }
  return false;
}

async function bakeLayerSvgFxToImage(
  node: DesignNode,
  logicalW: number,
  logicalH: number
): Promise<HTMLImageElement | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  try {
    const svgMarkup = await exportToSVG(
      Math.max(1, Math.round(logicalW)),
      Math.max(1, Math.round(logicalH)),
      'transparent',
      [node]
    );
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      return await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

export async function exportToCanvas(
  canvas: HTMLCanvasElement,
  nodesInput: (DesignNode | any)[],
  options: ExportOptions
): Promise<Blob | null> {
  const allNodes = (nodesInput || []).map(layerToDesignNode);

  // 1. CORS-safe image preloader — reuse caller-provided cache across animated video frames.
  const imageCache = options.preloadedImageCache || new Map<string, HTMLImageElement>();
  const imageUrls = Array.from(
    new Set(
      [
        ...allNodes.flatMap((n: any) => [
          n.imageUrl,
          n.imageFill?.src,
          n.backgroundImage,
          n.src,
          n.textTextureUrl,
          ...(n.inpaintNodes || []).map((p: any) => p.patchSrc),
        ]),
        options.textureOverlay?.svgDataUri,
      ].filter((url): url is string => typeof url === 'string' && url.length > 0 && !imageCache.has(url))
    )
  );
  await Promise.all(
    imageUrls.map(async (url) => {
      const loaded = await loadCorsSafeImage(url);
      if (loaded) {
        imageCache.set(url, loaded);
      }
    })
  );

  // 2. Preload EVERY font family + weight + style used in text nodes (Google Fonts + Kreathief fonts)
  await preloadDesignFonts(allNodes);

  const scale = options.scale || 1;
  const logicalW = Math.max(1, canvas.width || 1080);
  const logicalH = Math.max(1, canvas.height || 1080);
  const outW = Math.max(1, Math.round((options as any).outputWidth || logicalW * scale));
  const outH = Math.max(1, Math.round((options as any).outputHeight || logicalH * scale));
  const scaleX = outW / logicalW;
  const scaleY = outH / logicalH;

  // 3. Pre-bake per-layer SVG surface/sticker FX (rhinestone, chrome, thermal, sticker outline)
  // onto isolated images before synchronous 2D compositing so fonts & sibling layers are unaffected.
  const bakedFxImages = new Map<string, HTMLImageElement>();
  const fxNodes = allNodes.filter((n) => n.visible !== false && hasPerLayerSvgFx(n));
  if (fxNodes.length > 0) {
    await Promise.all(
      fxNodes.map(async (n) => {
        const baked = await bakeLayerSvgFxToImage(n, logicalW, logicalH);
        if (baked && baked.naturalWidth > 0) {
          bakedFxImages.set(n.id, baked);
        }
      })
    );
  }

  return new Promise((resolve) => {
    const nodes = allNodes;
    if (nodes.length === 0 && !options.background) {
      resolve(null);
      return;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = outW;
    offscreen.height = outH;
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    ctx.scale(scaleX, scaleY);

    if (options.background) {
      const bgVal =
        typeof options.background === 'string'
          ? options.background
          : (options as any).backgroundColor || canvasTokens.export.background;

      if (bgVal && bgVal !== 'transparent') {
        const bgGrad = parseCssGradientToFill(bgVal);
        if (bgGrad) {
          const dummyBgNode: DesignNode = {
            id: 'artboard-bg',
            type: 'rect',
            x: 0,
            y: 0,
            width: logicalW,
            height: logicalH,
            fill: bgGrad,
          };
          ctx.fillStyle = createCanvasGradient(ctx, bgGrad, dummyBgNode);
        } else {
          ctx.fillStyle = bgVal;
        }
        ctx.fillRect(0, 0, logicalW, logicalH);
      }
    }

    const hierarchy = buildExportHierarchyContext(nodes);
    const referencedMaskIds = new Set<string>();
    for (const n of nodes) {
      if (n.maskLayerId) {
        referencedMaskIds.add(n.maskLayerId);
      }
    }
    const drawableNodes = nodes.filter(
      (n) =>
        n.type !== 'group' &&
        !(n as any).isGroup &&
        !(n.isMasking && referencedMaskIds.has(n.id)) &&
        !isNodeHiddenInHierarchy(n, hierarchy)
    );
    const sorted = stableSortNodesByZIndex(drawableNodes);

    for (const node of sorted) {
      const effectiveOpacity = getEffectiveNodeOpacity(node, hierarchy);

      // Adjustment layers grade underlying pixels directly in stacking order
      if (node.type === 'adjustment') {
        applyAdjustmentLayerToCanvas(ctx, offscreen, node, (scaleX + scaleY) / 2, effectiveOpacity);
        continue;
      }

      const x = node.x;
      const y = node.y;

      ctx.save();
      ctx.globalAlpha = effectiveOpacity;

      if (node.blendMode && node.blendMode !== 'normal') {
        ctx.globalCompositeOperation = node.blendMode as GlobalCompositeOperation;
      }

      // Sibling clipping mask support (maskLayerId)
      if (node.maskLayerId) {
        const maskNode = hierarchy.nodesMap.get(node.maskLayerId);
        if (maskNode) {
          if (maskNode.rotation || maskNode.flipX || maskNode.flipY) {
            ctx.translate(maskNode.x + maskNode.width / 2, maskNode.y + maskNode.height / 2);
            if (maskNode.rotation) {
              ctx.rotate((maskNode.rotation * Math.PI) / 180);
            }
            if (maskNode.flipX || maskNode.flipY) {
              ctx.scale(maskNode.flipX ? -1 : 1, maskNode.flipY ? -1 : 1);
            }
            ctx.translate(-(maskNode.x + maskNode.width / 2), -(maskNode.y + maskNode.height / 2));
            const needsClip = traceNodeClipPath(ctx, maskNode);
            if (needsClip) {
              ctx.clip();
            }
            // Undo mask transform so the masked layer draws in its own coordinates
            ctx.translate(maskNode.x + maskNode.width / 2, maskNode.y + maskNode.height / 2);
            if (maskNode.flipX || maskNode.flipY) {
              ctx.scale(maskNode.flipX ? -1 : 1, maskNode.flipY ? -1 : 1);
            }
            if (maskNode.rotation) {
              ctx.rotate((-maskNode.rotation * Math.PI) / 180);
            }
            ctx.translate(-(maskNode.x + maskNode.width / 2), -(maskNode.y + maskNode.height / 2));
          } else {
            const needsClip = traceNodeClipPath(ctx, maskNode);
            if (needsClip) {
              ctx.clip();
            }
          }
        }
      }

      // If this layer has pre-baked surfaceEffect/stickerEffect, draw the exact SVG-filtered bitmap directly
      const bakedFx = bakedFxImages.get(node.id);
      if (bakedFx && bakedFx.naturalWidth > 0) {
        ctx.drawImage(bakedFx, 0, 0, logicalW, logicalH);
        ctx.restore();
        continue;
      }

      if (node.rotation || node.flipX || node.flipY || (node as any).skewX || (node as any).skewY) {
        ctx.translate(x + node.width / 2, y + node.height / 2);
        if (node.rotation) {
          ctx.rotate((node.rotation * Math.PI) / 180);
        }
        if (node.flipX || node.flipY) {
          ctx.scale(node.flipX ? -1 : 1, node.flipY ? -1 : 1);
        }
        if ((node as any).skewX || (node as any).skewY) {
          const radX = (((node as any).skewX || 0) * Math.PI) / 180;
          const radY = (((node as any).skewY || 0) * Math.PI) / 180;
          ctx.transform(1, Math.tan(radY), Math.tan(radX), 1, 0, 0);
        }
        ctx.translate(-(x + node.width / 2), -(y + node.height / 2));
      }

      // Consolidate Canvas Editor (LayerItems/CanvasRenderer) & Export Service onto shared buildFilterString
      if (node.filters) {
        const fStr = buildFilterString(node.filters);
        if (fStr !== 'none') {
          ctx.filter = fStr;
        }
      }

      if (node.effects?.length) {
        for (const effect of node.effects) {
          if (!effect.enabled) {
            continue;
          }
          if ((effect.type as any) === 'shadow') {
            const p = (effect as any).params;
            ctx.shadowOffsetX = p.x ?? 0;
            ctx.shadowOffsetY = p.y ?? 4;
            ctx.shadowBlur = p.blur ?? 8;
            ctx.shadowColor = hexToRgba(p.color ?? content.inverse, p.opacity ?? 0.25);
          }
          if ((effect.type as any) === 'blur') {
            const blurToken = `blur(${(effect as any).params.radius ?? 4}px)`;
            if (!ctx.filter || ctx.filter === 'none') {
              ctx.filter = blurToken;
            } else if (!ctx.filter.includes('blur(')) {
              ctx.filter = `${ctx.filter} ${blurToken}`;
            }
          }
          if ((effect.type as any) === 'glow') {
            const p = (effect as any).params;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            ctx.shadowBlur = p.blur ?? 12;
            ctx.shadowColor = hexToRgba(p.color ?? content.primary, p.opacity ?? 0.6);
          }
        }
      }

      // Configure dashed stroke if specified on layer
      if ((node as any).strokeDasharray) {
        const dashes = String((node as any).strokeDasharray)
          .split(/[\s,]+/)
          .map(Number)
          .filter((n) => !isNaN(n));
        if (dashes.length > 0) {
          ctx.setLineDash(dashes);
        } else {
          ctx.setLineDash([]);
        }
      } else {
        ctx.setLineDash([]);
      }

      const hasGradient = node.fill && typeof node.fill === 'object' && 'stops' in node.fill;
      if (hasGradient) {
        ctx.fillStyle = createCanvasGradient(ctx, node.fill as GradientFill, node);
      } else {
        ctx.fillStyle = resolveFill(node);
      }

      switch (node.type) {
        case 'rect': {
          const radius = node.cornerRadiusPerCorner || node.cornerRadius || 0;
          const hasRadius = typeof radius === 'object' ? radius.tl || radius.tr || radius.br || radius.bl : radius > 0;
          const shapeImgSrc = (node as any).imageFill?.src || (node as any).backgroundImage;
          const shapeImg = shapeImgSrc ? imageCache.get(shapeImgSrc) : null;

          if ((node as any).filters?.backdropBlur > 0) {
            renderBackdropBlurBehindNode(ctx, offscreen, node, (scaleX + scaleY) / 2);
          }

          if (hasRadius) {
            canvasRoundRect(ctx, x, y, node.width, node.height, radius);
            ctx.fill();
          } else {
            ctx.fillRect(x, y, node.width, node.height);
          }

          if (shapeImg && shapeImg.naturalWidth > 0) {
            ctx.save();
            if (hasRadius) {
              canvasRoundRect(ctx, x, y, node.width, node.height, radius);
              ctx.clip();
            } else {
              ctx.beginPath();
              ctx.rect(x, y, node.width, node.height);
              ctx.clip();
            }
            const imgFill = (node as any).imageFill;
            const rect = computeImageDrawRect(
              shapeImg.naturalWidth,
              shapeImg.naturalHeight,
              x,
              y,
              node.width,
              node.height,
              imgFill?.fit || 'cover',
              null,
              imgFill?.offsetX || 0,
              imgFill?.offsetY || 0,
              imgFill?.scale || 1
            );
            ctx.drawImage(shapeImg, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
            ctx.restore();
          }

          if (node.stroke) {
            ctx.strokeStyle = node.stroke;
            ctx.lineWidth = node.strokeWidth || 0;
            if (hasRadius) {
              canvasRoundRect(ctx, x, y, node.width, node.height, radius);
              ctx.stroke();
            } else {
              ctx.strokeRect(x, y, node.width, node.height);
            }
          }
          break;
        }

        case 'ellipse': {
          const shapeImgSrc = (node as any).imageFill?.src || (node as any).backgroundImage;
          const shapeImg = shapeImgSrc ? imageCache.get(shapeImgSrc) : null;

          if ((node as any).filters?.backdropBlur > 0) {
            renderBackdropBlurBehindNode(ctx, offscreen, node, (scaleX + scaleY) / 2);
          }

          ctx.beginPath();
          ctx.ellipse(x + node.width / 2, y + node.height / 2, node.width / 2, node.height / 2, 0, 0, Math.PI * 2);
          ctx.fill();

          if (shapeImg && shapeImg.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(x + node.width / 2, y + node.height / 2, node.width / 2, node.height / 2, 0, 0, Math.PI * 2);
            ctx.clip();
            const imgFill = (node as any).imageFill;
            const rect = computeImageDrawRect(
              shapeImg.naturalWidth,
              shapeImg.naturalHeight,
              x,
              y,
              node.width,
              node.height,
              imgFill?.fit || 'cover',
              null,
              imgFill?.offsetX || 0,
              imgFill?.offsetY || 0,
              imgFill?.scale || 1
            );
            ctx.drawImage(shapeImg, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
            ctx.restore();
          }

          if (node.stroke) {
            ctx.strokeStyle = node.stroke;
            ctx.lineWidth = node.strokeWidth || 0;
            ctx.beginPath();
            ctx.ellipse(x + node.width / 2, y + node.height / 2, node.width / 2, node.height / 2, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }

        case 'text': {
          const fontSize = node.fontSize || 16;
          const lineHeight = (node as any).lineHeight || 1.2;
          const letterSpacing = (node as any).letterSpacing || 0;
          ctx.font = `${(node as any).fontStyle || 'normal'} ${node.fontWeight || 400} ${fontSize}px ${node.fontFamily || 'system-ui'}`;
          ctx.textAlign = (node.textAlign as CanvasTextAlign) || 'left';
          ctx.textBaseline = 'top';

          if ((node as any).textTextureUrl) {
            const texImg = imageCache.get((node as any).textTextureUrl);
            if (texImg) {
              const pattern = ctx.createPattern(texImg, 'repeat');
              if (pattern) {
                ctx.fillStyle = pattern;
              }
            }
          }

          // Text gradient: resolve from node.gradient object if fill is not already a GradientFill
          const tGrad = (node as any).gradient;
          if (tGrad && tGrad.enabled !== false && (tGrad.colors || (tGrad.startColor && tGrad.endColor))) {
            const gradStops: Array<{ color: string; offset: number }> = Array.isArray(tGrad.colors)
              ? tGrad.colors.map((c: any, i: number) => ({
                  color: c.color,
                  offset: typeof c.position === 'number' ? c.position : i / Math.max(1, tGrad.colors.length - 1),
                }))
              : [
                  { color: tGrad.startColor, offset: 0 },
                  { color: tGrad.endColor, offset: 1 },
                ];
            const gradFill: GradientFill = { type: tGrad.type || 'linear', angle: tGrad.angle ?? 90, stops: gradStops };
            ctx.fillStyle = createCanvasGradient(ctx, gradFill, node);
          }

          // Shared resolver: textTransform + tracked word wrap to layer width, matching the editor.
          // Measure before applying ctx.letterSpacing so tracking is never double-counted.
          if ('letterSpacing' in ctx) {
            ctx.letterSpacing = '0px';
          }
          const lines = resolveTextLines(node as any, (t) => ctx.measureText(t).width);
          if (letterSpacing && 'letterSpacing' in ctx) {
            ctx.letterSpacing = `${letterSpacing}px`;
          }
          const yStep = fontSize * lineHeight;
          // ctx.textAlign anchors at the given x, so shift it to the box center/right edge.
          const tx = node.textAlign === 'center' ? x + node.width / 2 : node.textAlign === 'right' ? x + node.width : x;

          if (node.neonGlow?.enabled) {
            ctx.shadowColor = node.neonGlow.color || '#00ffff';
            ctx.shadowBlur = (node.neonGlow.blur || 10) * (node.neonGlow.intensity || 1);
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
          } else {
            const tShadow = (node as any).textShadow;
            if (tShadow) {
              ctx.shadowOffsetX = tShadow.offsetX ?? 0;
              ctx.shadowOffsetY = tShadow.offsetY ?? 0;
              ctx.shadowBlur = tShadow.blur ?? 0;
              ctx.shadowColor = tShadow.color ?? 'rgba(0,0,0,0.5)';
            }
          }

          const isHollow = (node as any).styleType === 'hollow';
          const tStroke =
            (node as any).textStroke ||
            (isHollow ? { width: 1.5, color: typeof node.fill === 'string' ? node.fill : '#7d2ae8' } : undefined);

          for (let i = 0; i < lines.length; i++) {
            if (tStroke && tStroke.width > 0) {
              ctx.strokeStyle = tStroke.color || '#000000';
              ctx.lineWidth = tStroke.width;
              ctx.lineJoin = 'round';
              ctx.strokeText(lines[i], tx, y + i * yStep);
            }
            if (!isHollow) {
              ctx.fillText(lines[i], tx, y + i * yStep);
            }
          }
          break;
        }

        case 'line':
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + node.width, y + node.height);
          ctx.strokeStyle = resolveFill(node);
          ctx.lineWidth = node.strokeWidth || 1;
          ctx.stroke();
          break;

        case 'path': {
          if (!node.pathData && node.shapeType) {
            const clipPath = getShapeDefinition(node.shapeType);
            const polygonPoints = clipPath ? parseShapePolygonPoints(clipPath, node.width, node.height, false) : [];
            if (polygonPoints.length >= 3) {
              const tracePoly = () => {
                ctx.beginPath();
                polygonPoints.forEach((pt, idx) => {
                  if (idx === 0) {
                    ctx.moveTo(x + pt.x, y + pt.y);
                  } else {
                    ctx.lineTo(x + pt.x, y + pt.y);
                  }
                });
                ctx.closePath();
              };

              const imgSrc = node.imageFill?.src || node.backgroundImage;
              const imgEl = imgSrc ? imageCache.get(imgSrc) : null;

              tracePoly();
              if (imgEl && imgEl.naturalWidth > 0) {
                ctx.save();
                ctx.clip();
                const imgFill = (node as any).imageFill;
                const rect = computeImageDrawRect(
                  imgEl.naturalWidth,
                  imgEl.naturalHeight,
                  x,
                  y,
                  node.width,
                  node.height,
                  imgFill?.fit || 'cover',
                  null,
                  imgFill?.offsetX || 0,
                  imgFill?.offsetY || 0,
                  imgFill?.scale || 1
                );
                ctx.drawImage(imgEl, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
                ctx.restore();
              } else {
                ctx.fill();
              }

              if (node.stroke) {
                ctx.strokeStyle = node.stroke;
                ctx.lineWidth = node.strokeWidth || 1;
                tracePoly();
                ctx.stroke();
              }
              break;
            }
          }

          if (node.pathData && typeof Path2D !== 'undefined') {
            const vbStr = node.viewBox || '0 0 100 100';
            const vbParts = vbStr.split(/\s+/).map(Number);
            const vbW = vbParts[2] || 100;
            const vbH = vbParts[3] || 100;
            const sx = node.width / vbW;
            const sy = node.height / vbH;

            const pathObj = new Path2D(node.pathData);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(sx, sy);

            if (hasGradient) {
              const localNode: DesignNode = {
                ...node,
                x: 0,
                y: 0,
                width: vbW,
                height: vbH,
              };
              ctx.fillStyle = createCanvasGradient(ctx, node.fill as GradientFill, localNode);
            }

            const imgSrc = node.imageFill?.src || node.backgroundImage;
            const imgEl = imgSrc ? imageCache.get(imgSrc) : null;

            if (imgEl && imgEl.naturalWidth > 0) {
              ctx.save();
              ctx.clip(pathObj);
              const imgFill = (node as any).imageFill;
              const rect = computeImageDrawRect(
                imgEl.naturalWidth,
                imgEl.naturalHeight,
                0,
                0,
                vbW,
                vbH,
                imgFill?.fit || 'cover',
                null,
                imgFill?.offsetX || 0,
                imgFill?.offsetY || 0,
                imgFill?.scale || 1
              );
              ctx.drawImage(imgEl, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
              ctx.restore();
            } else {
              ctx.fill(pathObj);
            }

            if (node.stroke) {
              const profile = (node as any).strokeProfile || 'uniform';
              if (profile !== 'uniform' && node.strokeWidth && node.pathData) {
                const widthFn = profileWidthFn(profile, node.strokeWidth);
                const outline = buildVariableStrokeOutline(node.pathData, widthFn, 128);
                if (outline) {
                  ctx.fillStyle = node.stroke;
                  ctx.fill(new Path2D(outline));
                }
              } else {
                ctx.strokeStyle = node.stroke;
                ctx.lineWidth = (node.strokeWidth || 1) / ((sx + sy) / 2 || 1);
                ctx.stroke(pathObj);
              }
            }
            ctx.restore();
          } else if (node.points && node.points.length >= 2) {
            ctx.beginPath();
            ctx.moveTo(x + node.points[0].x, y + node.points[0].y);
            for (let i = 1; i < node.points.length; i++) {
              const p = node.points[i];
              const prev = node.points[i - 1];
              if (prev.handleOut || p.handleIn) {
                const cp1x = x + prev.x + (prev.handleOut?.x ?? 0);
                const cp1y = y + prev.y + (prev.handleOut?.y ?? 0);
                const cp2x = x + p.x + (p.handleIn?.x ?? 0);
                const cp2y = y + p.y + (p.handleIn?.y ?? 0);
                ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x + p.x, y + p.y);
              } else {
                ctx.lineTo(x + p.x, y + p.y);
              }
            }
            ctx.fill();
            if (node.stroke) {
              ctx.strokeStyle = node.stroke;
              ctx.lineWidth = node.strokeWidth || 0;
              ctx.stroke();
            }
          }
          break;
        }

        case 'image': {
          const img = node.imageUrl ? imageCache.get(node.imageUrl) : undefined;
          const radius = node.cornerRadiusPerCorner || node.cornerRadius || 0;
          const hasRadius = typeof radius === 'object' ? radius.tl || radius.tr || radius.br || radius.bl : radius > 0;

          ctx.save();
          if ((node as any).maskPath) {
            ctx.clip(new Path2D((node as any).maskPath));
          } else if (hasRadius) {
            canvasRoundRect(ctx, x, y, node.width, node.height, radius);
            ctx.clip();
          } else {
            ctx.beginPath();
            ctx.rect(x, y, node.width, node.height);
            ctx.clip();
          }

          if (img && img.naturalWidth > 0) {
            // If multi-mode blur (motion/spin/zoom/tilt-shift) or Gaussian blur is active on this node,
            // pre-render through the shared blurEngine so canvas export matches the live studio 1:1.
            let drawSource: HTMLImageElement | HTMLCanvasElement = img;
            const nodeFilters = (node as any).filters;
            const hasSpecialBlur =
              nodeFilters &&
              typeof nodeFilters.blur === 'number' &&
              nodeFilters.blur > 0 &&
              nodeFilters.blurType &&
              nodeFilters.blurType !== 'gaussian';
            if (hasSpecialBlur && typeof document !== 'undefined') {
              const filteredCanvas = document.createElement('canvas');
              filteredCanvas.width = img.naturalWidth;
              filteredCanvas.height = img.naturalHeight;
              const fCtx = filteredCanvas.getContext('2d');
              if (fCtx) {
                const blurScale = Math.max(1, Math.min(3, Math.max(img.naturalWidth, img.naturalHeight) / 1000));
                applyImageFiltersToCanvas(img, fCtx, img.naturalWidth, img.naturalHeight, nodeFilters, { blurScale });
                drawSource = filteredCanvas;
                ctx.filter = 'none';
              }
            }

            const rect = computeImageDrawRect(
              img.naturalWidth,
              img.naturalHeight,
              x,
              y,
              node.width,
              node.height,
              (node.imageFit as 'cover' | 'contain' | 'fill') || 'cover',
              node.crop || null
            );
            ctx.drawImage(drawSource, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);

            if (node.inpaintNodes && node.inpaintNodes.length > 0) {
              for (const patch of node.inpaintNodes) {
                if (!patch.enabled || !patch.patchSrc) {
                  continue;
                }
                const patchImg = imageCache.get(patch.patchSrc);
                if (patchImg && patchImg.naturalWidth > 0) {
                  ctx.save();
                  ctx.globalAlpha = (node.opacity ?? 1) * (patch.opacity ?? 1);
                  ctx.drawImage(patchImg, x, y, node.width, node.height);
                  ctx.restore();
                }
              }
            }
          } else {
            ctx.fillStyle = surface[3];
            ctx.fillRect(x, y, node.width, node.height);
          }

          // Vignette overlay: applied on top of the image, matching the web worker approach
          const vignetteAmount = (node as any).filters?.vignette ?? 0;
          if (vignetteAmount > 0) {
            ctx.filter = 'none';
            const radius2 = Math.max(node.width, node.height) / 1.5;
            const vgGrad = ctx.createRadialGradient(
              x + node.width / 2,
              y + node.height / 2,
              0,
              x + node.width / 2,
              y + node.height / 2,
              radius2
            );
            vgGrad.addColorStop(0, 'rgba(0,0,0,0)');
            vgGrad.addColorStop(1, `rgba(0,0,0,${vignetteAmount / 100})`);
            ctx.fillStyle = vgGrad;
            ctx.fillRect(x, y, node.width, node.height);
          }

          // Color tint overlay
          if ((node as any).colorTint && (node as any).colorTint.enabled && (node as any).colorTint.color) {
            const tint = (node as any).colorTint;
            const tintOp = typeof tint.opacity === 'number' ? tint.opacity : 0.5;
            if (tintOp > 0) {
              ctx.save();
              ctx.globalAlpha = (node.opacity ?? 1) * tintOp;
              const tintBlend = tint.blendMode || 'color';
              if (tintBlend && tintBlend !== 'normal') {
                ctx.globalCompositeOperation = tintBlend as GlobalCompositeOperation;
              }
              ctx.fillStyle = tint.color;
              ctx.fillRect(x, y, node.width, node.height);
              ctx.restore();
            }
          }

          ctx.restore();

          if (node.stroke) {
            ctx.strokeStyle = node.stroke;
            ctx.lineWidth = node.strokeWidth || 1;
            if (hasRadius) {
              canvasRoundRect(ctx, x, y, node.width, node.height, radius);
              ctx.stroke();
            } else {
              ctx.strokeRect(x, y, node.width, node.height);
            }
          }
          break;
        }

        case 'group':
        case 'frame':
        case 'adjustment':
          break;

        default:
          break;
      }

      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';

      ctx.restore();
    }

    // Composite artboard-level texture overlay (matches CanvasRenderer z-[999] overlay)
    if (options.textureOverlay?.svgDataUri) {
      const texImg = imageCache.get(options.textureOverlay.svgDataUri);
      if (texImg) {
        ctx.save();
        ctx.globalAlpha = options.textureOverlay.opacity ?? 0.35;
        if (options.textureOverlay.blendMode && options.textureOverlay.blendMode !== 'normal') {
          ctx.globalCompositeOperation = options.textureOverlay.blendMode as GlobalCompositeOperation;
        }
        if (options.textureOverlay.invert) {
          ctx.filter = 'invert(1)';
        }
        const pattern = ctx.createPattern(texImg, 'repeat');
        if (pattern) {
          if (options.textureOverlay.scale && options.textureOverlay.scale !== 1 && typeof DOMMatrix !== 'undefined') {
            const texScale = (logicalW * options.textureOverlay.scale) / Math.max(1, texImg.width || 300);
            pattern.setTransform(new DOMMatrix().scale(texScale, texScale));
          }
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, logicalW, logicalH);
        }
        ctx.restore();
      }
    }

    // Apply artboard-level color grading / multi-mode blur filters if configured
    let finalSurface: HTMLCanvasElement = offscreen;
    const artboardFilters = (options as any).filters;
    if (artboardFilters && !isDefaultImageFilters(artboardFilters)) {
      const graded = document.createElement('canvas');
      graded.width = outW;
      graded.height = outH;
      const gCtx = graded.getContext('2d');
      if (gCtx) {
        applyImageFiltersToCanvas(offscreen, gCtx, outW, outH, artboardFilters, {
          blurScale: Math.max(1, (scaleX + scaleY) / 2),
        });
        finalSurface = graded;
      }
    }

    // Mirror rendered offscreen buffer back onto the caller's target canvas so
    // live stream recorders (videoExportService / canvas.captureStream) capture every layer.
    const targetCtx = canvas.getContext('2d');
    if (targetCtx) {
      targetCtx.save();
      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.clearRect(0, 0, canvas.width, canvas.height);
      targetCtx.drawImage(finalSurface, 0, 0, canvas.width, canvas.height);
      targetCtx.restore();
    }

    const format = (options.format || 'png').toLowerCase();
    const mimeType =
      format === 'jpg' || format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';

    const qualityValue =
      typeof options.quality === 'number' ? (options.quality > 1 ? options.quality / 100 : options.quality) : 0.95;

    finalSurface.toBlob((blob) => resolve(blob), mimeType, qualityValue);
  });
}

function createCanvasGradient(ctx: CanvasRenderingContext2D, fill: GradientFill, node: DesignNode): CanvasGradient {
  const nx = node.x;
  const ny = node.y;
  const w = node.width || 100;
  const h = node.height || 100;
  const cx = nx + w / 2;
  const cy = ny + h / 2;

  if (fill.type === 'linear') {
    const angleDeg = fill.angle ?? 90;
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    const dx = (Math.cos(rad) * w) / 2;
    const dy = (Math.sin(rad) * h) / 2;
    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    fill.stops.forEach((s) => {
      const offset = Math.max(0, Math.min(1, s.offset ?? 0));
      grad.addColorStop(offset, s.color || '#000000');
    });
    return grad;
  }

  const r = Math.max(1, Math.max(w, h) / 2);
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  fill.stops.forEach((s) => {
    const offset = Math.max(0, Math.min(1, s.offset ?? 0));
    grad.addColorStop(offset, s.color || '#000000');
  });
  return grad;
}

function canvasRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | { tl?: number; tr?: number; br?: number; bl?: number }
) {
  const tl = typeof r === 'object' ? r.tl || 0 : r || 0;
  const tr = typeof r === 'object' ? r.tr || 0 : r || 0;
  const br = typeof r === 'object' ? r.br || 0 : r || 0;
  const bl = typeof r === 'object' ? r.bl || 0 : r || 0;

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) {
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  }
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) {
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  }
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) {
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  }
  ctx.lineTo(x, y + tl);
  if (tl > 0) {
    ctx.quadraticCurveTo(x, y, x + tl, y);
  }
  ctx.closePath();
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Export helpers for compatibility ─────────────────────────────────

export type ColorProfile = 'srgb' | 'cmyk' | 'p3' | 'FOGRA39' | 'GRACoL' | 'SWOP' | 'CMYK' | 'sRGB';

export interface PrintPDFExportResult {
  colorSpace: 'DeviceCMYK' | 'DeviceRGB';
  profile: string;
  engine: 'sharp-lcms2' | 'lcms2-wasm-softproof' | 'client-rgb';
  maxTac?: number;
  avgInk?: { c: number; m: number; y: number; k: number };
  jpegQuality?: number;
  fallbackReason?: string;
  dpi?: number;
  trimSizePt?: { width: number; height: number };
}

export interface PDFExportOptions {
  format?: 'pdf';
  bleed?: number;
  cropMarks?: boolean;
  colorProfile?: ColorProfile;
  targetDPI?: number;
  onResult?: (result: PrintPDFExportResult) => void;
}

/**
 * Detects whether any visible layer (or cloned artboard DOM) uses SVG filter FX
 * (Rhinestone, Crystal Pave, Liquid/Gold/Rose/Cobalt Chrome, Bubble Gloss, Thermal, Xerox,
 * Sticker outline) or CSS `background-clip: text` gradients that html2canvas drops or flattens.
 */
export function hasHtml2CanvasUnsupportedFx(nodes: any[], sourceEl?: HTMLElement | null): boolean {
  if (Array.isArray(nodes)) {
    for (const node of nodes) {
      if (!node || node.visible === false) {
        continue;
      }
      if (node.surfaceEffect?.enabled && node.surfaceEffect.preset && node.surfaceEffect.preset !== 'none') {
        return true;
      }
      if (node.stickerEffect?.enabled) {
        return true;
      }
      if (node.blendMode && node.blendMode !== 'normal') {
        return true;
      }
      if (node.maskLayerId || node.maskPath) {
        return true;
      }
      if (node.type === 'adjustment') {
        return true;
      }
      if (node.filters?.backdropBlur && node.filters.backdropBlur > 0) {
        return true;
      }
      if (
        node.filters?.blur &&
        node.filters.blur > 0 &&
        node.filters.blurType &&
        node.filters.blurType !== 'gaussian'
      ) {
        return true;
      }
      if (node.neonGlow?.enabled) {
        return true;
      }
      const isText = node.type === 'text';
      if (isText) {
        const grad = node.textGradient || node.gradient;
        if (grad && grad.enabled !== false && (grad.startColor || grad.stops?.length || grad.colors?.length)) {
          return true;
        }
        if (typeof node.color === 'string' && /^(linear|radial|conic)-gradient\(/i.test(node.color.trim())) {
          return true;
        }
        if (node.fill && typeof node.fill === 'object') {
          return true;
        }
        if (node.textStroke?.width && node.textStroke.width > 0) {
          return true;
        }
      }
    }
  }
  if (sourceEl && typeof sourceEl.querySelectorAll === 'function') {
    const els = sourceEl.querySelectorAll<HTMLElement>('*');
    for (let i = 0; i < els.length; i += 1) {
      const s = els[i].style;
      if (
        s.webkitBackgroundClip === 'text' ||
        s.backgroundClip === 'text' ||
        s.webkitTextFillColor === 'transparent' ||
        (s.mixBlendMode && s.mixBlendMode !== 'normal') ||
        (s.backdropFilter && s.backdropFilter !== 'none') ||
        (typeof s.filter === 'string' && s.filter.includes('url(#'))
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Renders layers through the browser's native W3C SVG engine (with all images & fonts base64-inlined)
 * onto an HTML5 Canvas so Rhinestone, Chrome, Thermal, Texture Overlay, and Text-Gradient FX export pixel-faithfully.
 */
async function renderDesignViaNativeSvgToBlob(
  nodes: any[],
  options: {
    width: number;
    height: number;
    baseWidth?: number;
    baseHeight?: number;
    background?: boolean;
    backgroundColor?: string;
    textureOverlay?: any;
    filters?: any;
    mimeType: string;
    quality: number;
  }
): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || !Array.isArray(nodes) || nodes.length === 0) {
    return null;
  }
  try {
    await preloadDesignFonts(nodes);
    const baseW = Math.max(1, Math.round(options.baseWidth || options.width));
    const baseH = Math.max(1, Math.round(options.baseHeight || options.height));
    const bgStr =
      options.background === false
        ? options.mimeType === 'image/jpeg'
          ? '#ffffff'
          : 'transparent'
        : options.backgroundColor || '#ffffff';

    const svgMarkup = await exportToSVG(baseW, baseH, bgStr, nodes, { textureOverlay: options.textureOverlay });
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Native SVG rasterization failed to decode'));
        el.src = svgUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(options.width));
      canvas.height = Math.max(1, Math.round(options.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return null;
      }
      if (options.mimeType === 'image/jpeg') {
        ctx.fillStyle = options.backgroundColor || '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (options.filters && !isDefaultImageFilters(options.filters)) {
        applyImageFiltersToCanvas(img, ctx, canvas.width, canvas.height, options.filters, {
          blurScale: Math.max(1, canvas.width / Math.max(1, baseW)),
        });
      } else {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }

      const outBlob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), options.mimeType, options.quality);
      });
      return outBlob && outBlob.size > 0 ? outBlob : null;
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  } catch (err) {
    log.warn('[exportService] Native SVG FX rasterization failed; falling back to 2D canvas', err);
    return null;
  }
}

export async function exportDesignToImage(
  nodes: (DesignNode | any)[],
  options: {
    width: number;
    height: number;
    format?: string;
    quality?: number;
    background?: boolean;
    backgroundColor?: string;
    textureOverlay?: any;
    filters?: any;
    artboardId?: string;
    baseWidth?: number;
    baseHeight?: number;
  } = {
    width: 1080,
    height: 1080,
  }
): Promise<Blob> {
  const format = options.format || 'png';
  const quality = options.quality ?? 0.95;
  const mimeType =
    format === 'jpeg' || format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';

  const targetW = Math.max(1, Math.round(options.width || 1080));
  const targetH = Math.max(1, Math.round(options.height || 1080));

  // Resolve logical artboard coordinate dimensions so 2x/3x/custom-DPI exports scale every layer cleanly
  let resolvedBaseW = options.baseWidth || 0;
  let resolvedBaseH = options.baseHeight || 0;
  if ((!resolvedBaseW || !resolvedBaseH) && typeof document !== 'undefined') {
    const targetSelector = options.artboardId
      ? `[data-artboard-content="${options.artboardId}"]`
      : '[data-artboard-content]';
    const artboardEl = document.querySelector(targetSelector) as HTMLElement | null;
    if (artboardEl) {
      resolvedBaseW = resolvedBaseW || parseFloat(artboardEl.style.width) || artboardEl.offsetWidth || targetW;
      resolvedBaseH = resolvedBaseH || parseFloat(artboardEl.style.height) || artboardEl.offsetHeight || targetH;
    }
  }
  const baseW = Math.max(1, Math.round(resolvedBaseW || targetW));
  const baseH = Math.max(1, Math.round(resolvedBaseH || targetH));

  // 1. PRIMARY WYSIWYG ENGINE: Deterministic 2D Canvas Compositor (exportToCanvas)
  // Eliminates html2canvas bugs (blend-mode drops, clip-path/mask drops, backdrop-filter drops,
  // object-cover filter race, and image crop shifting) while honoring full Google/custom font preloading,
  // CORS-safe image loading, sibling clipping masks, adjustment layers, gradient backgrounds, and SVG-FX baking.
  if (typeof document !== 'undefined' && Array.isArray(nodes)) {
    const adaptedNodes = nodes.map(layerToDesignNode);
    const shouldRenderBackgroundOnly = adaptedNodes.length === 0 && options.background !== false;
    if (adaptedNodes.length > 0 || shouldRenderBackgroundOnly) {
      try {
        const logicalCanvas = document.createElement('canvas');
        logicalCanvas.width = baseW;
        logicalCanvas.height = baseH;
        const primaryBlob = await exportToCanvas(logicalCanvas, adaptedNodes, {
          format: format as any,
          scale: targetW / Math.max(1, baseW),
          outputWidth: targetW,
          outputHeight: targetH,
          selectionOnly: false,
          quality,
          background: options.background === false ? (mimeType === 'image/jpeg' ? '#ffffff' : false) : true,
          backgroundColor:
            options.background === false
              ? mimeType === 'image/jpeg'
                ? '#ffffff'
                : 'transparent'
              : options.backgroundColor || '#ffffff',
          textureOverlay: options.textureOverlay,
          filters: options.filters,
        } as any);

        if (primaryBlob && primaryBlob.size > 0) {
          return primaryBlob;
        }
      } catch (canvasErr) {
        log.warn('[exportService] Primary deterministic 2D canvas export failed, trying fallbacks', canvasErr);
      }
    }
  }

  // 2. Fallback: Native W3C SVG Rasterizer (with WOFF2 font embedding, texture overlay & filters)
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && Array.isArray(nodes) && nodes.length > 0) {
    const svgRasterBlob = await renderDesignViaNativeSvgToBlob(nodes, {
      width: targetW,
      height: targetH,
      baseWidth: baseW,
      baseHeight: baseH,
      background: options.background,
      backgroundColor: options.backgroundColor,
      textureOverlay: options.textureOverlay,
      filters: options.filters,
      mimeType,
      quality,
    });
    if (svgRasterBlob && svgRasterBlob.size > 0) {
      return svgRasterBlob;
    }
  }

  // 3. Final Emergency Fallback: DOM capture (supports gradient backgrounds & texture overlays)
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.body) {
    try {
      const targetSelector = options.artboardId
        ? `[data-artboard-content="${options.artboardId}"]`
        : '[data-artboard-content]';
      let sourceArtboardEl = document.querySelector(targetSelector) as HTMLElement | null;

      if (!sourceArtboardEl) {
        const outer = document.querySelector(
          options.artboardId ? `[data-artboard-id="${options.artboardId}"]` : '.design-artboard'
        );
        if (outer) {
          sourceArtboardEl = (outer.querySelector('[data-artboard-content]') ||
            outer.querySelector(':scope > div:last-child') ||
            outer) as HTMLElement;
        }
      }

      if (sourceArtboardEl && !hasOverrideLayers(nodes, sourceArtboardEl)) {
        const baseWidth = parseFloat(sourceArtboardEl.style.width) || sourceArtboardEl.offsetWidth || options.width;
        const baseHeight = parseFloat(sourceArtboardEl.style.height) || sourceArtboardEl.offsetHeight || options.height;
        const scaleX = options.width / Math.max(1, baseWidth);
        const scaleY = options.height / Math.max(1, baseHeight);
        const captureScale = Math.max(scaleX, scaleY, 1);

        const clone = sourceArtboardEl.cloneNode(true) as HTMLElement;
        clone.classList.remove('ring-2', 'ring-1', 'ring-brand-600/50', 'ring-white/10');
        const unwanted = clone.querySelectorAll(
          '[data-export-ignore="true"], #multi-selection-box, .selection-handle, .selection-box, .crop-overlay, [data-testid="selection-box"], [data-testid^="hover-outline-"], [data-testid^="group-context-outline-"], [data-testid="social-safe-zones-overlay"]'
        );
        unwanted.forEach((el) => el.remove());

        if (options.background === false) {
          clone.style.background = 'transparent';
        } else if (options.backgroundColor) {
          clone.style.background = options.backgroundColor;
        }

        // Canvas-level filters are applied cleanly on the final 2D canvas so html2canvas does not drop them
        clone.style.filter = 'none';
        clone.style.width = `${baseWidth}px`;
        clone.style.height = `${baseHeight}px`;
        clone.style.transform = 'none';
        clone.style.position = 'relative';
        clone.style.left = '0';
        clone.style.top = '0';
        clone.style.boxShadow = 'none';
        clone.scrollTop = 0;
        clone.scrollLeft = 0;

        // Fix html2canvas incompatibilities so export matches the live canvas:
        // 1) Ensure image elements are never clipped by Tailwind max-width: 100%
        // 2) Only replace object-cover/object-contain <img> without inline crop transforms
        clone.querySelectorAll('img').forEach((img) => {
          img.style.maxWidth = 'none';
          img.style.maxHeight = 'none';
          const hasInlineCropTransform = Boolean(img.style.transform && img.style.transform.includes('translate'));
          if (hasInlineCropTransform) {
            return;
          }
          const fit =
            img.style.objectFit ||
            (img.className.includes('object-cover')
              ? 'cover'
              : img.className.includes('object-contain')
                ? 'contain'
                : '');
          if ((fit === 'cover' || fit === 'contain') && img.src) {
            const replacement = document.createElement('div');
            replacement.className = img.className;
            replacement.style.cssText = img.style.cssText;
            replacement.style.width = img.style.width || '100%';
            replacement.style.height = img.style.height || '100%';
            replacement.style.backgroundImage = `url("${img.src}")`;
            replacement.style.backgroundSize = fit;
            replacement.style.backgroundPosition = img.style.objectPosition || 'center';
            replacement.style.backgroundRepeat = 'no-repeat';
            img.replaceWith(replacement);
          }
        });

        // 2) Prevent background-clip: text from rendering as an opaque rectangle in html2canvas
        clone.querySelectorAll<HTMLElement>('*').forEach((el) => {
          const s = el.style;
          if (
            s.webkitBackgroundClip === 'text' ||
            s.backgroundClip === 'text' ||
            s.webkitTextFillColor === 'transparent'
          ) {
            const bg = s.backgroundImage || '';
            const colorMatch = bg.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/);
            s.backgroundImage = 'none';
            s.webkitBackgroundClip = 'border-box';
            s.backgroundClip = 'border-box';
            s.webkitTextFillColor = colorMatch ? colorMatch[0] : '#ffffff';
            s.color = colorMatch ? colorMatch[0] : '#ffffff';
          }
        });

        // Mount at origin (0, 0) behind the app shell rather than -99999px so html2canvas
        // never suffers viewport/scroll clipping on tall or wide artboards.
        const wrapper = document.createElement('div');
        wrapper.style.position = 'fixed';
        wrapper.style.left = '0';
        wrapper.style.top = '0';
        wrapper.style.width = `${baseWidth}px`;
        wrapper.style.height = `${baseHeight}px`;
        wrapper.style.overflow = 'hidden';
        wrapper.style.pointerEvents = 'none';
        wrapper.style.zIndex = '-99999';
        wrapper.appendChild(clone);
        document.body.appendChild(wrapper);

        try {
          if (document.fonts?.ready) {
            await document.fonts.ready;
          }

          // Ensure every cloned image has finished decoding before rasterizing
          const clonedImgs = Array.from(clone.querySelectorAll('img'));
          await Promise.all(
            clonedImgs.map(async (img) => {
              if (!img.complete) {
                await new Promise<void>((resolve) => {
                  img.onload = () => resolve();
                  img.onerror = () => resolve();
                });
              }
              if (typeof img.decode === 'function') {
                await img.decode().catch(() => {});
              }
              // Bake any un-baked CSS filter (e.g. blur/brightness/contrast) directly onto an offscreen canvas
              // because html2canvas silently ignores CSS filter on <img>.
              const rawFilter = img.style.filter;
              if (rawFilter && rawFilter !== 'none' && img.naturalWidth > 0 && img.naturalHeight > 0) {
                try {
                  const tempC = document.createElement('canvas');
                  tempC.width = img.naturalWidth;
                  tempC.height = img.naturalHeight;
                  const tCtx = tempC.getContext('2d');
                  if (tCtx) {
                    tCtx.filter = rawFilter;
                    tCtx.drawImage(img, 0, 0);
                    img.src = tempC.toDataURL('image/png');
                    img.style.filter = 'none';
                  }
                } catch {
                  // Ignore CORS-tainted canvas fallback
                }
              }
            })
          );

          const { default: html2canvas } = await import('html2canvas');
          const resolvedBgColor =
            options.background === false
              ? mimeType === 'image/jpeg'
                ? '#ffffff'
                : null
              : options.backgroundColor || '#ffffff';
          const capturedCanvas = await html2canvas(clone, {
            x: 0,
            y: 0,
            width: baseWidth,
            height: baseHeight,
            scale: captureScale,
            scrollX: 0,
            scrollY: 0,
            windowWidth: Math.max(window.innerWidth || 0, Math.ceil(baseWidth)),
            windowHeight: Math.max(window.innerHeight || 0, Math.ceil(baseHeight)),
            useCORS: true,
            allowTaint: false,
            backgroundColor: resolvedBgColor,
            logging: false,
          });

          const targetW = Math.max(1, Math.round(options.width));
          const targetH = Math.max(1, Math.round(options.height));
          const needsCanvasFilters = options.filters && !isDefaultImageFilters(options.filters);
          const needsResize = capturedCanvas.width !== targetW || capturedCanvas.height !== targetH;

          let finalCanvas = capturedCanvas;
          if (needsResize || needsCanvasFilters) {
            finalCanvas = document.createElement('canvas');
            finalCanvas.width = targetW;
            finalCanvas.height = targetH;
            const finalCtx = finalCanvas.getContext('2d');
            if (finalCtx) {
              if (resolvedBgColor) {
                finalCtx.fillStyle = resolvedBgColor;
                finalCtx.fillRect(0, 0, targetW, targetH);
              }
              if (needsCanvasFilters) {
                applyImageFiltersToCanvas(capturedCanvas, finalCtx, targetW, targetH, options.filters, {
                  blurScale: Math.max(1, targetW / Math.max(1, baseWidth)),
                });
              } else {
                finalCtx.drawImage(capturedCanvas, 0, 0, targetW, targetH);
              }
            }
          }

          const blob = await new Promise<Blob | null>((resolve) => {
            finalCanvas.toBlob((b) => resolve(b), mimeType, quality);
          });
          if (blob && blob.size > 0) {
            return blob;
          }
        } finally {
          wrapper.remove();
        }
      }

      // Approach B: Offscreen rendering with React + StaticLayerRenderer
      // Handles custom layer selections, single layer exports, or hidden artboards
      if (Array.isArray(nodes) && nodes.length > 0 && typeof createRoot === 'function') {
        const baseWidth = options.baseWidth || options.width;
        const baseHeight = options.baseHeight || options.height;
        const scaleX = options.width / Math.max(1, baseWidth);
        const scaleY = options.height / Math.max(1, baseHeight);
        const captureScale = Math.max(scaleX, scaleY, 1);

        const wrapper = document.createElement('div');
        wrapper.style.position = 'fixed';
        wrapper.style.left = '0';
        wrapper.style.top = '0';
        wrapper.style.width = `${baseWidth}px`;
        wrapper.style.height = `${baseHeight}px`;
        wrapper.style.overflow = 'hidden';
        wrapper.style.pointerEvents = 'none';
        wrapper.style.zIndex = '-99999';
        document.body.appendChild(wrapper);

        const root = createRoot(wrapper);
        try {
          flushSync(() => {
            root.render(
              React.createElement(
                'div',
                {
                  style: {
                    width: `${baseWidth}px`,
                    height: `${baseHeight}px`,
                    background: options.background === false ? 'transparent' : options.backgroundColor || '#ffffff',
                    position: 'relative',
                    overflow: 'hidden',
                  },
                },
                React.createElement(StaticLayerRenderer, {
                  layers: nodes as any,
                  scale: 1,
                  width: baseWidth,
                  height: baseHeight,
                }),
                options.textureOverlay?.svgDataUri
                  ? React.createElement('div', {
                      style: {
                        position: 'absolute',
                        inset: 0,
                        pointerEvents: 'none',
                        backgroundImage: `url("${options.textureOverlay.svgDataUri}")`,
                        backgroundRepeat: 'repeat',
                        backgroundSize: options.textureOverlay.scale
                          ? `${Math.round(300 * options.textureOverlay.scale)}px`
                          : 'auto',
                        opacity: options.textureOverlay.opacity ?? 0.35,
                        mixBlendMode: (options.textureOverlay.blendMode || 'normal') as any,
                        filter: options.textureOverlay.invert ? 'invert(1)' : undefined,
                      },
                    })
                  : null
              )
            );
          });

          if (document.fonts?.ready) {
            await document.fonts.ready;
          }

          const imgElements = Array.from(wrapper.querySelectorAll('img'));
          await Promise.all(
            imgElements.map(async (img) => {
              img.style.maxWidth = 'none';
              img.style.maxHeight = 'none';
              if (!img.complete) {
                await new Promise<void>((resolve) => {
                  img.onload = () => resolve();
                  img.onerror = () => resolve();
                });
              }
              if (typeof img.decode === 'function') {
                await img.decode().catch(() => {});
              }
              const rawFilter = img.style.filter;
              if (rawFilter && rawFilter !== 'none' && img.naturalWidth > 0 && img.naturalHeight > 0) {
                try {
                  const tempC = document.createElement('canvas');
                  tempC.width = img.naturalWidth;
                  tempC.height = img.naturalHeight;
                  const tCtx = tempC.getContext('2d');
                  if (tCtx) {
                    tCtx.filter = rawFilter;
                    tCtx.drawImage(img, 0, 0);
                    img.src = tempC.toDataURL('image/png');
                    img.style.filter = 'none';
                  }
                } catch {
                  // Ignore CORS-tainted canvas fallback
                }
              }
            })
          );

          const targetEl = (wrapper.firstElementChild as HTMLElement) || wrapper;
          const { default: html2canvas } = await import('html2canvas');
          const resolvedBgColor =
            options.background === false
              ? mimeType === 'image/jpeg'
                ? '#ffffff'
                : null
              : options.backgroundColor || '#ffffff';
          const capturedCanvas = await html2canvas(targetEl, {
            x: 0,
            y: 0,
            width: baseWidth,
            height: baseHeight,
            scale: captureScale,
            scrollX: 0,
            scrollY: 0,
            windowWidth: Math.max(window.innerWidth || 0, Math.ceil(baseWidth)),
            windowHeight: Math.max(window.innerHeight || 0, Math.ceil(baseHeight)),
            useCORS: true,
            allowTaint: false,
            backgroundColor: resolvedBgColor,
            logging: false,
          });

          const targetW = Math.max(1, Math.round(options.width));
          const targetH = Math.max(1, Math.round(options.height));
          const needsCanvasFilters = options.filters && !isDefaultImageFilters(options.filters);
          const needsResize = capturedCanvas.width !== targetW || capturedCanvas.height !== targetH;

          let finalCanvas = capturedCanvas;
          if (needsResize || needsCanvasFilters) {
            finalCanvas = document.createElement('canvas');
            finalCanvas.width = targetW;
            finalCanvas.height = targetH;
            const finalCtx = finalCanvas.getContext('2d');
            if (finalCtx) {
              if (resolvedBgColor) {
                finalCtx.fillStyle = resolvedBgColor;
                finalCtx.fillRect(0, 0, targetW, targetH);
              }
              if (needsCanvasFilters) {
                applyImageFiltersToCanvas(capturedCanvas, finalCtx, targetW, targetH, options.filters, {
                  blurScale: Math.max(1, targetW / Math.max(1, baseWidth)),
                });
              } else {
                finalCtx.drawImage(capturedCanvas, 0, 0, targetW, targetH);
              }
            }
          }

          const blob = await new Promise<Blob | null>((resolve) => {
            finalCanvas.toBlob((b) => resolve(b), mimeType, quality);
          });
          if (blob && blob.size > 0) {
            return blob;
          }
        } finally {
          root.unmount();
          wrapper.remove();
        }
      }
    } catch (domErr) {
      log.warn('[exportService] DOM-based export failed, falling back to canvas export', domErr);
    }
  }

  // Fallback: manual 2D canvas export (used in Node/Vitest test environment or on error)
  const adaptedNodes = (nodes || []).map(layerToDesignNode);
  if (!Array.isArray(adaptedNodes) || adaptedNodes.length === 0) {
    return new Blob(['<svg></svg>'], { type: 'image/svg+xml' });
  }
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;
  const result = await exportToCanvas(canvas, adaptedNodes, {
    format: (options.format || 'png') as any,
    scale: 1,
    selectionOnly: false,
    quality: options.quality || 0.95,
    background: options.background !== false,
    backgroundColor: options.backgroundColor,
    textureOverlay: options.textureOverlay,
    filters: options.filters,
  } as any);
  return result || new Blob();
}

function hasOverrideLayers(nodes: any[], artboardEl: HTMLElement): boolean {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return false;
  }
  // If count of nodes is different from child layers in the artboard element, it's an override selection
  const layerElements = artboardEl.querySelectorAll(
    '[data-layer-id], .image-layer-item, .text-layer, .shape-layer, .adjustment-layer-item'
  );
  return layerElements.length > 0 && nodes.length !== layerElements.length;
}

export async function exportDesignToBlob(
  nodes: (DesignNode | any)[],
  options: { width: number; height: number; format?: string; quality?: number } = { width: 1080, height: 1080 }
): Promise<Blob> {
  return exportDesignToImage(nodes, options);
}

async function inlineUrlAsDataUri(url: string): Promise<string> {
  if (!url || url.startsWith('data:') || typeof fetch !== 'function') {
    return url;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return url;
    }
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : url);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

export async function exportToSVG(
  width: number,
  height: number,
  background: string,
  layers: any[],
  options: { outlineText?: boolean; textureOverlay?: any } = {}
): Promise<string> {
  const rawNodes: DesignNode[] = (layers || []).map(layerToDesignNode);

  // Inline EVERY external/relative/blob image asset (imageUrl, imageFill, backgroundImage, textTextureUrl, inpaintNodes, textureOverlay)
  // as base64 data URIs so standalone SVGs render identically in browsers, Illustrator, CorelDRAW, and Figma.
  const nodes: DesignNode[] = await Promise.all(
    rawNodes.map(async (node) => {
      const next: any = { ...node };
      if (next.imageUrl && !next.imageUrl.startsWith('data:')) {
        next.imageUrl = await inlineUrlAsDataUri(next.imageUrl);
      }
      if (next.imageFill?.src && !next.imageFill.src.startsWith('data:')) {
        next.imageFill = { ...next.imageFill, src: await inlineUrlAsDataUri(next.imageFill.src) };
      }
      if (next.backgroundImage && !next.backgroundImage.startsWith('data:')) {
        next.backgroundImage = await inlineUrlAsDataUri(next.backgroundImage);
      }
      if (next.textTextureUrl && !next.textTextureUrl.startsWith('data:')) {
        next.textTextureUrl = await inlineUrlAsDataUri(next.textTextureUrl);
      }
      if (Array.isArray(next.inpaintNodes) && next.inpaintNodes.length > 0) {
        next.inpaintNodes = await Promise.all(
          next.inpaintNodes.map(async (p: any) =>
            p?.patchSrc && !p.patchSrc.startsWith('data:')
              ? { ...p, patchSrc: await inlineUrlAsDataUri(p.patchSrc) }
              : p
          )
        );
      }
      return next as DesignNode;
    })
  );

  let resolvedTextureOverlay = options.textureOverlay;
  if (resolvedTextureOverlay?.svgDataUri && !resolvedTextureOverlay.svgDataUri.startsWith('data:')) {
    resolvedTextureOverlay = {
      ...resolvedTextureOverlay,
      svgDataUri: await inlineUrlAsDataUri(resolvedTextureOverlay.svgDataUri),
    };
  }

  // Embed base64 WOFF2/TTF @font-face rules from active stylesheets so SVG typography works offline & inside <img> tags
  const usedFamilies = new Set<string>();
  for (const n of nodes) {
    if (n.type === 'text' && n.fontFamily) {
      usedFamilies.add(n.fontFamily.split(',')[0].replace(/['"]/g, '').trim());
    }
  }
  const extraStyleCss = usedFamilies.size > 0 ? await collectEmbeddedFontCss(usedFamilies) : '';

  return cleanSvgMarkup(
    exportToSvg(nodes, background, width, height, undefined, {
      outlineText: options.outlineText,
      extraStyleCss: extraStyleCss || undefined,
      textureOverlay: resolvedTextureOverlay,
    })
  );
}

export async function exportToLayeredPSD(
  width: number,
  height: number,
  layers: any[],
  filename?: string,
  options?: {
    backgroundColor?: string;
    textureOverlay?: any;
    artboardId?: string;
    originalLayers?: any[];
    baseWidth?: number;
    baseHeight?: number;
  }
): Promise<void> {
  const { writePsd } = await import('ag-psd');
  const psdLayers: any[] = [];
  const adaptedNodes = (layers || []).map(layerToDesignNode);
  const bgHex = options?.backgroundColor || '#ffffff';

  // Include explicit Background layer at the bottom of the PSD layer stack
  if (bgHex && bgHex !== 'transparent') {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = Math.max(1, Math.round(width));
    bgCanvas.height = Math.max(1, Math.round(height));
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      const bgGrad = parseCssGradientToFill(bgHex);
      if (bgGrad) {
        const dummyBgNode: DesignNode = {
          id: 'psd-bg',
          type: 'rect',
          x: 0,
          y: 0,
          width: bgCanvas.width,
          height: bgCanvas.height,
          fill: bgGrad,
        };
        bgCtx.fillStyle = createCanvasGradient(bgCtx, bgGrad, dummyBgNode);
      } else {
        bgCtx.fillStyle = bgHex;
      }
      bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
    }
    psdLayers.push({
      name: 'Background',
      left: 0,
      top: 0,
      right: bgCanvas.width,
      bottom: bgCanvas.height,
      opacity: 1,
      canvas: bgCanvas,
    });
  }

  // Preload images concurrently to avoid sequential network delays
  const imageCache = new Map<string, HTMLImageElement>();
  const imageUrls = Array.from(
    new Set(adaptedNodes.filter((n: any) => n.type === 'image' && n.imageUrl).map((n: any) => n.imageUrl as string))
  );

  await Promise.all(
    imageUrls.map(
      (url) =>
        new Promise<void>((done) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            imageCache.set(url, img);
            done();
          };
          img.onerror = () => done();
          img.src = url;
        })
    )
  );

  const hierarchy = buildExportHierarchyContext(adaptedNodes);

  const buildPsdLayerNode = (node: DesignNode, index: number, visited = new Set<string>()): any | null => {
    if (visited.has(node.id)) {
      return null;
    }
    visited.add(node.id);

    if ((node as any).isMasking || hierarchy.referencedMaskIds.has(node.id) || node.type === 'adjustment') {
      return null;
    }

    if (node.type === 'group' || (node as any).isGroup) {
      const childIds = hierarchy.groupChildrenMap.get(node.id) || node.children || [];
      const childPsdNodes = childIds
        .map((id) => hierarchy.nodesMap.get(id))
        .filter((child): child is DesignNode => Boolean(child))
        .map((child, childIdx) => buildPsdLayerNode(child, childIdx, visited))
        .filter(Boolean);
      return {
        name: node.name || `Group ${index + 1}`,
        opened: true,
        opacity: Math.max(0, Math.min(1, node.opacity ?? 1)),
        hidden: node.visible === false,
        blendMode: node.blendMode || 'normal',
        children: childPsdNodes,
      };
    }

    const layerCanvas = document.createElement('canvas');
    layerCanvas.width = Math.max(1, Math.round(node.width || 100));
    layerCanvas.height = Math.max(1, Math.round(node.height || 100));
    const ctx = layerCanvas.getContext('2d');

    if (ctx) {
      const hasGradient = node.fill && typeof node.fill === 'object' && 'stops' in node.fill;
      const fillStyle: string | CanvasGradient = hasGradient
        ? createCanvasGradient(ctx, node.fill as GradientFill, {
            ...node,
            x: 0,
            y: 0,
            width: layerCanvas.width,
            height: layerCanvas.height,
          })
        : resolveFill(node);

      if (node.type === 'text') {
        ctx.fillStyle = typeof node.fill === 'string' ? node.fill : content.inverse;
        const fontSize = node.fontSize || 24;
        ctx.font = `${node.fontWeight || 400} ${fontSize}px ${node.fontFamily || 'sans-serif'}`;
        ctx.textBaseline = 'top';
        const lines = resolveTextLines(node as any);
        const lineHeight = fontSize * ((node as any).lineHeight || 1.2);
        lines.forEach((line, idx) => {
          ctx.fillText(line, 0, idx * lineHeight);
        });
      } else if (node.type === 'rect' || node.type === 'ellipse' || node.type === 'line' || node.type === 'path') {
        ctx.fillStyle = fillStyle;
        const clipPath = node.shapeType ? getShapeDefinition(node.shapeType) : undefined;
        const polygonPoints = clipPath
          ? parseShapePolygonPoints(clipPath, layerCanvas.width, layerCanvas.height, false)
          : [];

        const tracePolygon = () => {
          ctx.beginPath();
          polygonPoints.forEach((pt, idx) => {
            if (idx === 0) {
              ctx.moveTo(pt.x, pt.y);
            } else {
              ctx.lineTo(pt.x, pt.y);
            }
          });
          ctx.closePath();
        };

        if (node.type === 'ellipse') {
          ctx.beginPath();
          ctx.ellipse(
            layerCanvas.width / 2,
            layerCanvas.height / 2,
            layerCanvas.width / 2,
            layerCanvas.height / 2,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
        } else if (node.pathData && typeof Path2D !== 'undefined') {
          const vbStr = node.viewBox || '0 0 100 100';
          const vbParts = vbStr.split(/\s+/).map(Number);
          const vbW = vbParts[2] || 100;
          const vbH = vbParts[3] || 100;
          ctx.save();
          ctx.scale(layerCanvas.width / vbW, layerCanvas.height / vbH);
          ctx.fill(new Path2D(node.pathData));
          ctx.restore();
        } else if (polygonPoints.length >= 3) {
          tracePolygon();
          ctx.fill();
        } else {
          ctx.fillRect(0, 0, layerCanvas.width, layerCanvas.height);
        }

        if (node.stroke) {
          ctx.strokeStyle = node.stroke;
          ctx.lineWidth = node.strokeWidth || 1;
          if (node.type === 'ellipse') {
            ctx.beginPath();
            ctx.ellipse(
              layerCanvas.width / 2,
              layerCanvas.height / 2,
              layerCanvas.width / 2,
              layerCanvas.height / 2,
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
          } else if (node.pathData && typeof Path2D !== 'undefined') {
            const vbStr = node.viewBox || '0 0 100 100';
            const vbParts = vbStr.split(/\s+/).map(Number);
            const vbW = vbParts[2] || 100;
            const vbH = vbParts[3] || 100;
            ctx.save();
            ctx.scale(layerCanvas.width / vbW, layerCanvas.height / vbH);
            ctx.stroke(new Path2D(node.pathData));
            ctx.restore();
          } else if (polygonPoints.length >= 3) {
            tracePolygon();
            ctx.stroke();
          } else {
            ctx.strokeRect(0, 0, layerCanvas.width, layerCanvas.height);
          }
        }
      } else if (node.type === 'image' && node.imageUrl) {
        const img = imageCache.get(node.imageUrl);
        if (img) {
          ctx.drawImage(img, 0, 0, layerCanvas.width, layerCanvas.height);
        }
      }
    }

    return {
      name: node.name || `Layer ${index + 1}`,
      left: Math.round(node.x || 0),
      top: Math.round(node.y || 0),
      right: Math.round((node.x || 0) + (node.width || 100)),
      bottom: Math.round((node.y || 0) + (node.height || 100)),
      opacity: Math.max(0, Math.min(1, node.opacity ?? 1)),
      hidden: node.visible === false,
      blendMode: node.blendMode || 'normal',
      canvas: layerCanvas,
      text: node.type === 'text' ? { text: node.text || '' } : undefined,
    };
  };

  const topLevelNodes = adaptedNodes.filter((n) => !hierarchy.groupedChildIds.has(n.id));
  for (let i = 0; i < topLevelNodes.length; i++) {
    const psdNode = buildPsdLayerNode(topLevelNodes[i], i);
    if (psdNode) {
      psdLayers.push(psdNode);
    }
  }

  // Generate flattened composite canvas so every PSD viewer/previewer displays the exact design image
  let compositeCanvas: HTMLCanvasElement | undefined;
  try {
    const compositeBlob = await exportDesignToImage(options?.originalLayers || layers, {
      width: Math.round(width),
      height: Math.round(height),
      format: 'png',
      quality: 0.95,
      background: bgHex !== 'transparent',
      backgroundColor: bgHex,
      textureOverlay: options?.textureOverlay,
      artboardId: options?.artboardId,
      baseWidth: options?.baseWidth || Math.round(width),
      baseHeight: options?.baseHeight || Math.round(height),
    });
    if (compositeBlob && compositeBlob.size > 0) {
      const url = URL.createObjectURL(compositeBlob);
      try {
        const compImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error('Composite image load failed'));
          im.src = url;
        });
        compositeCanvas = document.createElement('canvas');
        compositeCanvas.width = Math.max(1, Math.round(width));
        compositeCanvas.height = Math.max(1, Math.round(height));
        const cCtx = compositeCanvas.getContext('2d');
        cCtx?.drawImage(compImg, 0, 0, compositeCanvas.width, compositeCanvas.height);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
  } catch {
    // Fallback: composite from the individual PSD canvases
  }

  const psd = {
    width: Math.round(width),
    height: Math.round(height),
    canvas: compositeCanvas,
    children: psdLayers,
  };

  const buffer = writePsd(psd);
  const blob = new Blob([buffer], { type: 'image/vnd.adobe.photoshop' });
  downloadBlob(blob, `${filename || 'design'}.psd`);
}

/**
 * Extends a trim-sized PNG raster with a true mirrored edge bleed border (`bleedPx` on each side)
 * so commercial Print PDFs keep the TrimBox artwork at exact 1:1 unstretched scale while smoothly
 * filling the BleedBox past the crop marks.
 */
async function extendPngBytesWithMirrorBleed(pngBytes: Uint8Array, bleedPx: number): Promise<Uint8Array> {
  if (bleedPx <= 0 || typeof document === 'undefined' || typeof Image === 'undefined') {
    return pngBytes;
  }
  try {
    const copy = new Uint8Array(pngBytes.byteLength);
    copy.set(pngBytes);
    const srcBlob = new Blob([copy.buffer], { type: 'image/png' });

    // JSDOM cannot decode binary PNG blobs into Image/ImageBitmap; skip mirror-bleed extension in headless test DOMs.
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
      return pngBytes;
    }

    let drawable: CanvasImageSource;
    let w = 0;
    let h = 0;
    let cleanup: (() => void) | undefined;

    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(srcBlob);
      drawable = bitmap;
      w = bitmap.width;
      h = bitmap.height;
      cleanup = () => bitmap.close?.();
    } else {
      const srcUrl = URL.createObjectURL(srcBlob);
      cleanup = () => URL.revokeObjectURL(srcUrl);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        const timer = setTimeout(() => reject(new Error('Timed out decoding PNG for bleed extension')), 1500);
        el.onload = () => {
          clearTimeout(timer);
          resolve(el);
        };
        el.onerror = () => {
          clearTimeout(timer);
          reject(new Error('Failed to decode PNG for bleed extension'));
        };
        el.src = srcUrl;
      });
      drawable = img;
      w = img.naturalWidth || img.width;
      h = img.naturalHeight || img.height;
    }

    try {
      const b = Math.min(bleedPx, Math.floor(Math.min(w, h) / 2));
      if (w <= 0 || h <= 0 || b <= 0) {
        return pngBytes;
      }

      const canvas = document.createElement('canvas');
      canvas.width = w + b * 2;
      canvas.height = h + b * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return pngBytes;
      }

      // 1) Center 1:1 unstretched trim artwork
      ctx.drawImage(drawable, b, b, w, h);

      // 2) Top & bottom mirrored bleed strips
      ctx.save();
      ctx.translate(b, b);
      ctx.scale(1, -1);
      ctx.drawImage(drawable, 0, 0, w, b, 0, 0, w, b);
      ctx.restore();

      ctx.save();
      ctx.translate(b, b + h);
      ctx.scale(1, -1);
      ctx.drawImage(drawable, 0, h - b, w, b, 0, -b, w, b);
      ctx.restore();

      // 3) Left & right mirrored bleed strips (sampling extended vertical height to fill corners seamlessly)
      ctx.save();
      ctx.translate(b, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(canvas, b, 0, b, h + b * 2, 0, 0, b, h + b * 2);
      ctx.restore();

      ctx.save();
      ctx.translate(b + w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(canvas, w, 0, b, h + b * 2, -b, 0, b, h + b * 2);
      ctx.restore();

      const outBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob((res) => resolve(res), 'image/png'));
      if (!outBlob || outBlob.size === 0) {
        return pngBytes;
      }
      return new Uint8Array(await outBlob.arrayBuffer());
    } finally {
      cleanup?.();
    }
  } catch (err) {
    log.warn('[exportService] Bleed mirror extension skipped; proceeding with trim raster', err);
    return pngBytes;
  }
}

export async function exportToPrintPDF(
  width: number,
  height: number,
  layers: any[],
  filename?: string,
  options?: PDFExportOptions
): Promise<PrintPDFExportResult> {
  const safeFilename = filename || 'export';
  const extOpts = (options || {}) as any;

  // Use true WYSIWYG DOM/Canvas PNG rasterization embedded into pdf-lib so EVERY
  // artboard background, WebP/SVG/PNG image, custom font, gradient, and effect is
  // guaranteed to appear identically in the exported PDF (pdf.worker cannot embed WebP/SVG
  // or render custom web fonts/gradients).
  const { PDFDocument, PDFDict, PDFName, PDFString, StandardFonts, cmyk, rgb } = await import('pdf-lib');
  const hasBleed = Boolean(extOpts.bleed);
  const hasCropMarks = Boolean(extOpts.cropMarks);
  const effectiveDpi =
    typeof extOpts.targetDPI === 'number' && Number.isFinite(extOpts.targetDPI) && extOpts.targetDPI > 72
      ? extOpts.targetDPI
      : 72;
  const pdfScale = 72 / effectiveDpi;
  const trimW = Math.round(width * pdfScale * 100) / 100;
  const trimH = Math.round(height * pdfScale * 100) / 100;
  const bleedPt = hasBleed ? (typeof extOpts.bleed === 'number' ? extOpts.bleed : 8.5) : 0;
  const cropMarginPt = hasCropMarks ? 18 : 0;
  const offsetPt = bleedPt + cropMarginPt;
  const pageW = Math.round((trimW + offsetPt * 2) * 100) / 100;
  const pageH = Math.round((trimH + offsetPt * 2) * 100) / 100;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(safeFilename);
  pdfDoc.setCreator('Kreathief Pro Engine');
  pdfDoc.setProducer('Kreathief PDF/X Engine (pdf-lib)');
  pdfDoc.setSubject(`ColorProfile:${extOpts.colorProfile || 'sRGB'};Quality:print`);
  const page = pdfDoc.addPage([pageW, pageH]);
  page.setMediaBox(0, 0, pageW, pageH);
  page.setCropBox(0, 0, pageW, pageH);
  page.setBleedBox(
    cropMarginPt,
    cropMarginPt,
    Math.round((trimW + bleedPt * 2) * 100) / 100,
    Math.round((trimH + bleedPt * 2) * 100) / 100
  );
  page.setTrimBox(offsetPt, offsetPt, trimW, trimH);
  const bgHex = extOpts.backgroundColor || '#ffffff';
  let rasterBytes: Uint8Array | null = null;

  try {
    const domBlob = await exportDesignToImage(layers, {
      width,
      height,
      format: 'png',
      quality: 0.98,
      background: bgHex !== 'transparent',
      backgroundColor: bgHex,
      textureOverlay: extOpts.textureOverlay,
      artboardId: extOpts.artboardId,
      baseWidth: extOpts.baseWidth || width,
      baseHeight: extOpts.baseHeight || height,
    });
    if (domBlob && domBlob.size > 0) {
      rasterBytes = new Uint8Array(await domBlob.arrayBuffer());
    }
  } catch {
    // Fall through to SVG Blob -> Canvas rasterization
  }

  if (!rasterBytes) {
    const svg = await exportToSVG(width, height, bgHex, layers);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = svgUrl;
      try {
        await new Promise<void>((r, rej) => {
          img.onload = () => {
            ctx.drawImage(img, 0, 0);
            r();
          };
          img.onerror = () => rej(new Error('PDF export failed: could not rasterize the design'));
        });
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
      const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
      if (pngBlob) {
        rasterBytes = new Uint8Array(await pngBlob.arrayBuffer());
      } else {
        const dataUrl = canvas.toDataURL('image/png');
        const b64 = dataUrl.split(',')[1] || '';
        const bin = atob(b64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          arr[i] = bin.charCodeAt(i);
        }
        rasterBytes = arr;
      }
    }
  }

  if (rasterBytes && bleedPt > 0) {
    const bleedPx = Math.max(1, Math.round((bleedPt * effectiveDpi) / 72));
    rasterBytes = await extendPngBytesWithMirrorBleed(rasterBytes, bleedPx);
  }

  let cmykOutcome: ServerCmykSeparationOutcome | null = null;
  let localSoftProofResult: { pngBytes: Uint8Array; maxTac: number; avgInk: AvgInkBreakdown } | null = null;

  if (rasterBytes) {
    let uploadBytes: Uint8Array = rasterBytes;
    let uploadMime: 'image/png' | 'image/jpeg' = 'image/png';

    // High-DPI (300 DPI) opaque PNGs frequently exceed Vercel's ~3.2 MB JSON body ceiling;
    // re-rasterize along a 2-step JPEG quality ladder before falling back from LittleCMS2 CMYK separation.
    if (normalizeServerCmykProfile(extOpts.colorProfile) && rasterBytes.byteLength > 3_000_000) {
      try {
        for (const uploadQuality of [0.96, 0.88]) {
          const jpgBlob = await exportDesignToImage(layers, {
            width,
            height,
            format: 'jpeg',
            quality: uploadQuality,
            background: true,
            backgroundColor: bgHex === 'transparent' ? '#ffffff' : bgHex,
            textureOverlay: extOpts.textureOverlay,
            artboardId: extOpts.artboardId,
            baseWidth: extOpts.baseWidth || width,
            baseHeight: extOpts.baseHeight || height,
          });
          if (
            jpgBlob &&
            jpgBlob.size > 0 &&
            jpgBlob.size < rasterBytes.byteLength &&
            jpgBlob.size <= MAX_SERVER_CMYK_PNG_BYTES
          ) {
            uploadBytes = new Uint8Array(await jpgBlob.arrayBuffer());
            uploadMime = 'image/jpeg';
            break;
          }
        }
      } catch (transcodeErr) {
        log.warn('High-res JPEG transcode for CMYK upload failed; proceeding with PNG size check', { transcodeErr });
      }
    }

    cmykOutcome = await convertRasterToServerCmykJpeg(uploadBytes, uploadMime, extOpts.colorProfile);
    if (cmykOutcome?.ok) {
      pdfDoc.setSubject(`ColorProfile:${cmykOutcome.profile};Quality:print;Colorspace:DeviceCMYK;Engine:LittleCMS2`);
      const infoRef = pdfDoc.context.trailerInfo.Info;
      if (infoRef) {
        const infoDict = pdfDoc.context.lookup(infoRef);
        if (infoDict instanceof PDFDict) {
          infoDict.set(PDFName.of('Trapped'), PDFName.of('False'));
          infoDict.set(PDFName.of('GTS_PDFXVersion'), PDFString.of('PDF/X-1a:2001'));
          infoDict.set(PDFName.of('GTS_PDFXConformance'), PDFString.of('PDF/X-1a:2001'));
        }
      }
      const intentMeta = getClientPdfXOutputIntentMetadata(cmykOutcome.profile);
      const intentDict = pdfDoc.context.obj({
        Type: 'OutputIntent',
        S: 'GTS_PDFX',
        OutputConditionIdentifier: PDFString.of(intentMeta.identifier),
        RegistryName: PDFString.of('http://www.color.org'),
        OutputCondition: PDFString.of(intentMeta.condition),
        Info: PDFString.of(intentMeta.info),
      });
      pdfDoc.catalog.set(PDFName.of('OutputIntents'), pdfDoc.context.obj([intentDict]));
    } else if (cmykOutcome && !cmykOutcome.ok) {
      const stdProfile = normalizeServerCmykProfile(extOpts.colorProfile);
      if (stdProfile === 'FOGRA39' || stdProfile === 'SWOP' || stdProfile === 'GRACoL') {
        localSoftProofResult = await tryLocalWasmSoftProofPng(rasterBytes, stdProfile);
        if (localSoftProofResult) {
          pdfDoc.setSubject(
            `ColorProfile:${stdProfile};Quality:print;Colorspace:DeviceRGB;Engine:LittleCMS2-SoftProof`
          );
        }
      }
    }

    const embeddedImage = cmykOutcome?.ok
      ? await pdfDoc.embedJpg(cmykOutcome.jpegBytes)
      : await pdfDoc.embedPng(localSoftProofResult ? localSoftProofResult.pngBytes : rasterBytes);
    const drawW = Math.round((trimW + bleedPt * 2) * 100) / 100;
    const drawH = Math.round((trimH + bleedPt * 2) * 100) / 100;
    const drawX = offsetPt - bleedPt;
    const drawTopY = offsetPt - bleedPt;
    page.drawImage(embeddedImage, {
      x: drawX,
      y: pageH - drawTopY - drawH,
      width: drawW,
      height: drawH,
    });
  }

  const isCmykPdf = Boolean(cmykOutcome?.ok);
  const trimSizePt = { width: trimW, height: trimH };
  const result: PrintPDFExportResult =
    isCmykPdf && cmykOutcome?.ok
      ? {
          colorSpace: 'DeviceCMYK',
          profile: cmykOutcome.profile,
          engine: 'sharp-lcms2',
          maxTac: cmykOutcome.maxTac,
          ...(cmykOutcome.avgInk ? { avgInk: cmykOutcome.avgInk } : {}),
          ...(cmykOutcome.jpegQuality !== undefined ? { jpegQuality: cmykOutcome.jpegQuality } : {}),
          dpi: effectiveDpi,
          trimSizePt,
        }
      : localSoftProofResult
        ? {
            colorSpace: 'DeviceRGB',
            profile: String(extOpts.colorProfile || 'sRGB'),
            engine: 'lcms2-wasm-softproof',
            maxTac: localSoftProofResult.maxTac,
            avgInk: localSoftProofResult.avgInk,
            dpi: effectiveDpi,
            trimSizePt,
            ...(cmykOutcome && !cmykOutcome.ok ? { fallbackReason: cmykOutcome.reason } : {}),
          }
        : {
            colorSpace: 'DeviceRGB',
            profile: String(extOpts.colorProfile || 'sRGB'),
            engine: 'client-rgb',
            dpi: effectiveDpi,
            trimSizePt,
            ...(cmykOutcome && !cmykOutcome.ok ? { fallbackReason: cmykOutcome.reason } : {}),
          };

  if (hasCropMarks) {
    const markLen = 12;
    const gap = 3;
    const left = offsetPt;
    const right = offsetPt + trimW;
    const topY = pageH - offsetPt;
    const bottomY = pageH - (offsetPt + trimH);
    const markColor = isCmykPdf ? cmyk(1, 1, 1, 1) : rgb(0, 0, 0);
    const footerTextColor = isCmykPdf ? cmyk(0, 0, 0, 0.85) : rgb(80 / 255, 80 / 255, 80 / 255);

    // Top-left
    page.drawLine({
      start: { x: left - gap - markLen, y: topY },
      end: { x: left - gap, y: topY },
      thickness: 0.5,
      color: markColor,
    });
    page.drawLine({
      start: { x: left, y: topY + gap },
      end: { x: left, y: topY + gap + markLen },
      thickness: 0.5,
      color: markColor,
    });
    // Top-right
    page.drawLine({
      start: { x: right + gap, y: topY },
      end: { x: right + gap + markLen, y: topY },
      thickness: 0.5,
      color: markColor,
    });
    page.drawLine({
      start: { x: right, y: topY + gap },
      end: { x: right, y: topY + gap + markLen },
      thickness: 0.5,
      color: markColor,
    });
    // Bottom-left
    page.drawLine({
      start: { x: left - gap - markLen, y: bottomY },
      end: { x: left - gap, y: bottomY },
      thickness: 0.5,
      color: markColor,
    });
    page.drawLine({
      start: { x: left, y: bottomY - gap },
      end: { x: left, y: bottomY - gap - markLen },
      thickness: 0.5,
      color: markColor,
    });
    // Bottom-right
    page.drawLine({
      start: { x: right + gap, y: bottomY },
      end: { x: right + gap + markLen, y: bottomY },
      thickness: 0.5,
      color: markColor,
    });
    page.drawLine({
      start: { x: right, y: bottomY - gap },
      end: { x: right, y: bottomY - gap - markLen },
      thickness: 0.5,
      color: markColor,
    });

    const footerFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    page.drawText(
      `${safeFilename} | ${trimW}x${trimH}pt${effectiveDpi > 72 ? ` @ ${effectiveDpi} DPI` : ''}${hasBleed ? ` | ${bleedPt}pt Bleed` : ''} | ${result.profile} ${isCmykPdf ? 'CMYK' : 'RGB'} | Kreathief Print`,
      {
        x: left,
        y: 5,
        size: 6,
        font: footerFont,
        color: footerTextColor,
      }
    );
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
  downloadBlob(blob, `${safeFilename}.pdf`);
  extOpts.onResult?.(result);
  return result;
}

export async function batchExportArtboardsZip(
  artboards: any[],
  options?: { format?: string; quality?: number }
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const format = (options?.format || 'png').toLowerCase();
  const quality = options?.quality || 0.95;

  await Promise.all(
    artboards.map(async (ab, i) => {
      const w = ab.width || 1080;
      const h = ab.height || 1080;
      const bgHex = ab.backgroundColor || '#ffffff';
      const filename = `${ab.name ? ab.name.replace(/[^a-zA-Z0-9_-]/g, '-') : `artboard-${i + 1}`}.${format}`;

      if (format === 'svg') {
        const svgMarkup = await exportToSVG(w, h, bgHex, ab.layers || []);
        zip.file(filename, new Blob([svgMarkup], { type: 'image/svg+xml' }), { compression: 'DEFLATE' });
        return;
      }

      let blob: Blob | null = null;
      try {
        blob = await exportDesignToImage(ab.layers || [], {
          width: w,
          height: h,
          format,
          quality,
          background: bgHex !== 'transparent',
          backgroundColor: bgHex,
          textureOverlay: ab.textureOverlay || null,
          artboardId: ab.id,
          baseWidth: w,
          baseHeight: h,
        });
      } catch {
        // Fallback to manual 2D canvas
      }
      if (!blob || blob.size === 0) {
        const nodes: DesignNode[] = (ab.layers || []).map(layerToDesignNode);
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = w;
        tempCanvas.height = h;
        blob = await exportToCanvas(tempCanvas, nodes, {
          format: format as any,
          scale: 1,
          selectionOnly: false,
          quality,
          background: true,
          backgroundColor: bgHex,
          textureOverlay: ab.textureOverlay || null,
        });
      }
      if (blob && blob.size > 0) {
        zip.file(filename, blob, { compression: 'STORE' });
      }
    })
  );

  return zip.generateAsync({
    type: 'blob',
    compression: format === 'svg' ? 'DEFLATE' : 'STORE',
  });
}
