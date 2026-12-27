import type { DesignNode } from '../../types/design';
import { computeImageDrawRect, type ImageDrawRect } from '../../utils/imageEdgeResize';
import { getShapeDefinition, parseShapePolygonPoints } from '../../utils/layers/shapeRegistry';
import { buildFilterString } from '../../utils/layers/styleUtils';

export { computeImageDrawRect, type ImageDrawRect };

/**
 * Deterministic z-index sort that preserves array stacking order whenever
 * zIndex is omitted, undefined, or equal across sibling layers.
 */
export function stableSortNodesByZIndex<T extends object>(nodes: T[]): T[] {
  return nodes
    .map((node, index) => {
      const rawZ = (node as { zIndex?: number }).zIndex;
      return {
        node,
        index,
        z: typeof rawZ === 'number' && Number.isFinite(rawZ) ? rawZ : 0,
      };
    })
    .sort((a, b) => a.z - b.z || a.index - b.index)
    .map((entry) => entry.node);
}

/**
 * Loads an image without CORS canvas tainting by preferring fetch(mode: 'cors') -> Blob -> ObjectURL
 * before falling back to crossOrigin='anonymous' and an optional same-origin image proxy.
 */
export async function loadCorsSafeImage(url: string): Promise<HTMLImageElement | null> {
  if (!url || typeof Image === 'undefined') {
    return null;
  }

  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  const decodeTimeoutMs = isJsdom ? 150 : 6000;

  const decodeFromSrc = (src: string, useCrossOrigin: boolean): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      let settled = false;
      const done = (val: HTMLImageElement | null) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(val);
      };
      const timer = setTimeout(() => done(null), decodeTimeoutMs);
      const img = new Image();
      if (useCrossOrigin) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = src;
    });

  // Data and blob URLs never taint the canvas
  if (url.startsWith('data:') || url.startsWith('blob:')) {
    return decodeFromSrc(url, false);
  }

  // Try CORS fetch -> local ObjectURL so a previously non-CORS cached <img> never taints canvas
  if (typeof fetch === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (res.ok) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        try {
          const decoded = await decodeFromSrc(objUrl, false);
          if (decoded && decoded.naturalWidth > 0) {
            return decoded;
          }
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }
    } catch {
      // Fall through to direct crossOrigin Image load
    }
  }

  const direct = await decodeFromSrc(url, true);
  if (direct && direct.naturalWidth > 0) {
    return direct;
  }

  // Last-resort proxy for third-party non-CORS hosts in production browser environments
  if (/^https?:\/\//i.test(url) && typeof window !== 'undefined' && window.location?.origin) {
    try {
      const parsed = new URL(url);
      if (parsed.origin !== window.location.origin) {
        const proxied = `${window.location.origin}/api/image-proxy?url=${encodeURIComponent(url)}`;
        if (typeof fetch === 'function' && typeof URL.createObjectURL === 'function') {
          const proxyRes = await fetch(proxied, { mode: 'cors' });
          if (proxyRes.ok) {
            const proxyBlob = await proxyRes.blob();
            const objUrl = URL.createObjectURL(proxyBlob);
            try {
              const decoded = await decodeFromSrc(objUrl, false);
              if (decoded && decoded.naturalWidth > 0) {
                return decoded;
              }
            } finally {
              URL.revokeObjectURL(objUrl);
            }
          }
        }
        const proxyImg = await decodeFromSrc(proxied, true);
        if (proxyImg && proxyImg.naturalWidth > 0) {
          return proxyImg;
        }
      }
    } catch {
      // Ignore invalid URL or unavailable proxy
    }
  }

  return null;
}

/**
 * Fetches a remote or data image URL CORS-safely (with automatic /api/image-proxy fallback)
 * and decodes directly into a GPU-backed ImageBitmap when supported by the browser.
 */
export async function loadCorsSafeImageBitmap(url: string): Promise<ImageBitmap | null> {
  if (!url || typeof createImageBitmap !== 'function' || typeof fetch !== 'function') {
    return null;
  }

  const fetchBlob = async (target: string): Promise<Blob | null> => {
    try {
      const res = await fetch(target, { mode: 'cors', credentials: 'omit' });
      return res.ok ? await res.blob() : null;
    } catch {
      return null;
    }
  };

  let blob = await fetchBlob(url);
  if (!blob && /^https?:\/\//i.test(url) && typeof window !== 'undefined' && window.location?.origin) {
    try {
      const parsed = new URL(url);
      if (parsed.origin !== window.location.origin) {
        blob = await fetchBlob(`${window.location.origin}/api/image-proxy?url=${encodeURIComponent(url)}`);
      }
    } catch {
      // Ignore
    }
  }

  if (!blob) {
    return null;
  }

  try {
    return await createImageBitmap(blob);
  } catch {
    return null;
  }
}

const GENERIC_FONT_FAMILIES = new Set([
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

/**
 * Explicitly awaits EVERY font family + weight + style used on the artboard
 * (Google Fonts + local Kreathief brand fonts) before drawing a single text pixel.
 */
export async function preloadDesignFonts(nodes: any[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) {
    return;
  }
  const descriptors = new Set<string>();
  const uniqueFamilies = new Set<string>();
  for (const node of nodes || []) {
    if (!node || node.type !== 'text' || node.visible === false) {
      continue;
    }
    const rawFamily = String(node.fontFamily || '')
      .split(',')[0]
      .replace(/['"]/g, '')
      .trim();
    if (!rawFamily || GENERIC_FONT_FAMILIES.has(rawFamily.toLowerCase())) {
      continue;
    }
    uniqueFamilies.add(rawFamily);
    const weight = node.fontWeight || 400;
    const style = node.fontStyle || 'normal';
    descriptors.add(`${style} ${weight} 16px "${rawFamily}"`);
    descriptors.add(`normal 400 16px "${rawFamily}"`);
  }

  // Ensure Google / studio fonts not yet linked in <head> are actually fetched before canvas rasterization
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (!isJsdom && uniqueFamilies.size > 0) {
    try {
      const { loadFont } = await import('../FontLoader');
      await Promise.all(Array.from(uniqueFamilies).map((fam) => Promise.resolve(loadFont(fam)).catch(() => false)));
    } catch {
      // Fall back to document.fonts.load below
    }
  }

  if (descriptors.size > 0 && typeof document.fonts.load === 'function') {
    await Promise.all(
      Array.from(descriptors).map((desc) =>
        Promise.resolve(document.fonts.load(desc)).catch(() => {
          // Graceful fallback if font face is unavailable offline
        })
      )
    );
  }
  if (document.fonts.ready) {
    await Promise.resolve(document.fonts.ready).catch(() => {});
  }
}

const embeddedFontRuleCache = new Map<string, string>();

async function fetchFontUrlAsDataUri(url: string): Promise<string | null> {
  if (!url || url.startsWith('data:') || typeof fetch !== 'function') {
    return url || null;
  }
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) {
      return null;
    }
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Scans active document.styleSheets for @font-face rules matching `fontFamilies`
 * and base64-inlines their WOFF2/TTF sources so standalone SVGs and native SVG rasterization
 * render exact web typography offline and inside browser <img> tags.
 */
export async function collectEmbeddedFontCss(fontFamilies: Iterable<string>): Promise<string> {
  if (typeof document === 'undefined' || !document.styleSheets) {
    return '';
  }
  const wanted = new Set<string>();
  for (const f of fontFamilies) {
    const clean = f.replace(/['"]/g, '').trim().toLowerCase();
    if (clean && !GENERIC_FONT_FAMILIES.has(clean)) {
      wanted.add(clean);
    }
  }
  if (wanted.size === 0) {
    return '';
  }

  const matchedRules: Array<{ family: string; cssText: string; baseHref: string }> = [];
  const matchedFamilies = new Set<string>();

  for (let i = 0; i < document.styleSheets.length; i++) {
    const sheet = document.styleSheets[i];
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    const baseHref = sheet.href || (typeof window !== 'undefined' ? window.location.href : '');
    for (let j = 0; j < rules.length; j++) {
      const rule = rules[j];
      if (typeof CSSFontFaceRule !== 'undefined' && rule instanceof CSSFontFaceRule) {
        const fam = rule.style.getPropertyValue('font-family').replace(/['"]/g, '').trim().toLowerCase();
        if (wanted.has(fam)) {
          matchedRules.push({ family: fam, cssText: rule.cssText, baseHref });
          matchedFamilies.add(fam);
        }
      }
    }
  }

  // For Google Fonts whose <link> stylesheet was cross-origin blocked from cssRules,
  // fetch the Google Fonts CSS directly (CORS-allowed) so WOFF2 font faces still get base64-embedded.
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (!isJsdom && typeof fetch === 'function') {
    const missingGoogleFamilies = Array.from(fontFamilies).filter((raw) => {
      const clean = raw.replace(/['"]/g, '').trim();
      const lower = clean.toLowerCase();
      return (
        clean && !GENERIC_FONT_FAMILIES.has(lower) && !clean.startsWith('Kreathief') && !matchedFamilies.has(lower)
      );
    });

    await Promise.all(
      missingGoogleFamilies.map(async (family) => {
        const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@400;600;700;800&display=swap`;
        try {
          const res = await fetch(cssUrl, { mode: 'cors' });
          if (!res.ok) {
            return;
          }
          const cssText = await res.text();
          // Keep only latin/latin-ext @font-face subsets (skip cyrillic, greek, vietnamese, etc.)
          // to prevent simple 6-layer SVGs from bloating past 1.2 MB with unused font binaries.
          const subsetRe = /(?:\/\*\s*([a-z0-9-]+)\s*\*\/\s*)?(@font-face\s*\{[^}]+\})/gi;
          let m: RegExpExecArray | null;
          while ((m = subsetRe.exec(cssText))) {
            const subset = (m[1] || '').toLowerCase();
            if (subset && subset !== 'latin' && subset !== 'latin-ext') {
              continue;
            }
            matchedRules.push({ family: family.toLowerCase(), cssText: m[2], baseHref: cssUrl });
          }
        } catch {
          // Ignore offline Google Fonts fetch failure
        }
      })
    );
  }

  if (matchedRules.length === 0) {
    return '';
  }

  // Fetch and inline all matched WOFF2 rules in parallel (4-6x faster cold SVG exports)
  const inlinedResults = await Promise.all(
    matchedRules.map(async (item) => {
      const cacheKey = `${item.family}::${item.cssText}`;
      if (embeddedFontRuleCache.has(cacheKey)) {
        return embeddedFontRuleCache.get(cacheKey)!;
      }

      const urlMatches = Array.from(item.cssText.matchAll(/url\((['"]?)([^'")]+)\1\)/g));
      let rewritten = item.cssText;
      let didInline = false;

      for (const m of urlMatches) {
        const rawUrl = m[2];
        if (!rawUrl || rawUrl.startsWith('data:')) {
          didInline = true;
          continue;
        }
        let absUrl = rawUrl;
        try {
          absUrl = new URL(rawUrl, item.baseHref).href;
        } catch {
          // Keep raw URL
        }
        const dataUri = await fetchFontUrlAsDataUri(absUrl);
        if (dataUri) {
          rewritten = rewritten.replace(m[0], `url("${dataUri}")`);
          didInline = true;
        }
      }

      if (didInline) {
        embeddedFontRuleCache.set(cacheKey, rewritten);
        return rewritten;
      }
      return null;
    })
  );
  const inlined = inlinedResults.filter((r): r is string => Boolean(r));

  return inlined.join('\n      ');
}

/**
 * Traces a clipping path on a 2D canvas context matching a shape/mask node's exact geometry.
 */
export function traceNodeClipPath(ctx: CanvasRenderingContext2D, node: DesignNode): boolean {
  const x = node.x;
  const y = node.y;
  const w = Math.max(1, node.width || 100);
  const h = Math.max(1, node.height || 100);

  if (node.type === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
    return true;
  }

  if (node.type === 'path') {
    if (!node.pathData && node.shapeType) {
      const clipDef = getShapeDefinition(node.shapeType);
      const pts = clipDef ? parseShapePolygonPoints(clipDef, w, h, false) : [];
      if (pts.length >= 3) {
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          if (idx === 0) {
            ctx.moveTo(x + pt.x, y + pt.y);
          } else {
            ctx.lineTo(x + pt.x, y + pt.y);
          }
        });
        ctx.closePath();
        return true;
      }
    }
    if (node.pathData && typeof Path2D !== 'undefined') {
      const vbParts = (node.viewBox || '0 0 100 100').split(/\s+/).map(Number);
      const vbW = vbParts[2] || 100;
      const vbH = vbParts[3] || 100;
      const p2d = new Path2D(node.pathData);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w / vbW, h / vbH);
      ctx.clip(p2d);
      ctx.restore();
      return false; // already clipped via Path2D
    }
  }

  // Default: rounded rectangle
  const radius = node.cornerRadiusPerCorner || node.cornerRadius || 0;
  const tl = typeof radius === 'object' ? radius.tl || 0 : radius || 0;
  const tr = typeof radius === 'object' ? radius.tr || 0 : radius || 0;
  const br = typeof radius === 'object' ? radius.br || 0 : radius || 0;
  const bl = typeof radius === 'object' ? radius.bl || 0 : radius || 0;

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
  return true;
}

/**
 * Renders real CSS `backdrop-filter: blur(...)` by snapshotting the already-painted canvas pixels
 * behind the glassmorphism node, blurring them on a scratch buffer, and compositing inside the node's clip.
 */
export function renderBackdropBlurBehindNode(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  node: DesignNode,
  scale: number
): void {
  const blurPx = (node as any).filters?.backdropBlur ?? 0;
  if (!blurPx || blurPx <= 0 || typeof document === 'undefined') {
    return;
  }

  const snap = document.createElement('canvas');
  snap.width = sourceCanvas.width;
  snap.height = sourceCanvas.height;
  const sCtx = snap.getContext('2d');
  if (!sCtx) {
    return;
  }
  sCtx.filter = `blur(${(blurPx * scale).toFixed(2)}px)`;
  sCtx.drawImage(sourceCanvas, 0, 0);

  ctx.save();
  const needsClip = traceNodeClipPath(ctx, node);
  if (needsClip) {
    ctx.clip();
  }
  // Draw blurred backdrop back in logical (pre-scale) coordinates
  ctx.drawImage(snap, 0, 0, sourceCanvas.width / scale, sourceCanvas.height / scale);
  ctx.restore();
}

/**
 * Applies an adjustment layer's color grading / filter stack over underlying canvas pixels
 * within the adjustment layer's bounds (matching live CanvasRenderer adjustment layers).
 */
export function applyAdjustmentLayerToCanvas(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  node: DesignNode,
  scale: number,
  effectiveOpacity: number
): void {
  if (typeof document === 'undefined' || effectiveOpacity <= 0) {
    return;
  }
  const fStr = node.filters ? buildFilterString(node.filters) : 'none';
  const colorTint = (node as any).colorTint;
  const hasFilter = fStr !== 'none';
  const hasTint = Boolean(colorTint?.enabled && colorTint?.color);
  if (!hasFilter && !hasTint) {
    return;
  }

  const snap = document.createElement('canvas');
  snap.width = sourceCanvas.width;
  snap.height = sourceCanvas.height;
  const sCtx = snap.getContext('2d');
  if (!sCtx) {
    return;
  }
  sCtx.drawImage(sourceCanvas, 0, 0);

  ctx.save();
  ctx.globalAlpha = effectiveOpacity;
  ctx.beginPath();
  ctx.rect(node.x, node.y, Math.max(1, node.width), Math.max(1, node.height));
  ctx.clip();

  if (hasFilter) {
    ctx.filter = fStr;
    ctx.drawImage(snap, 0, 0, sourceCanvas.width / scale, sourceCanvas.height / scale);
    ctx.filter = 'none';
  }
  if (hasTint) {
    ctx.globalAlpha = effectiveOpacity * (colorTint.opacity ?? 0.45);
    if (colorTint.blendMode && colorTint.blendMode !== 'normal') {
      ctx.globalCompositeOperation = colorTint.blendMode as GlobalCompositeOperation;
    }
    ctx.fillStyle = colorTint.color;
    ctx.fillRect(node.x, node.y, Math.max(1, node.width), Math.max(1, node.height));
  }
  ctx.restore();
}
