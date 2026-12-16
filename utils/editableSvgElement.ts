import type { ImageLayer, TextLayer } from '../types';
import { generateLayerId } from './layers/layerUtils';

export interface EditableSvgTextSlot {
  index: number;
  text: string;
  fill: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  textAnchor: 'start' | 'middle' | 'end';
  x: number;
  y: number;
  isTextPath: boolean;
}

export interface EditableSvgInfo {
  isSvg: boolean;
  svgMarkup: string;
  viewBox: { x: number; y: number; width: number; height: number };
  textSlots: EditableSvgTextSlot[];
  paletteColors: string[];
}

export interface UpdateEditableSvgOptions {
  textUpdates?: Record<number, string>;
  textColorUpdates?: Record<number, string>;
  colorReplacements?: Record<string, string>;
}

const SVG_DATA_URI_PREFIX = 'data:image/svg+xml';

export function isSvgDataUrl(src?: string | null): boolean {
  return typeof src === 'string' && src.trim().toLowerCase().startsWith(SVG_DATA_URI_PREFIX);
}

export function decodeSvgDataUrl(src: string): string | null {
  if (!isSvgDataUrl(src)) {
    return null;
  }
  const commaIdx = src.indexOf(',');
  if (commaIdx === -1) {
    return null;
  }
  const meta = src.slice(0, commaIdx).toLowerCase();
  const body = src.slice(commaIdx + 1);
  try {
    if (meta.includes(';base64')) {
      if (typeof atob === 'function') {
        const bin = atob(body.trim());
        try {
          return decodeURIComponent(escape(bin));
        } catch {
          return bin;
        }
      }
      return Buffer.from(body.trim(), 'base64').toString('utf8');
    }
    return decodeURIComponent(body);
  } catch {
    return null;
  }
}

export function encodeSvgDataUrl(svgMarkup: string): string {
  try {
    if (typeof btoa === 'function') {
      return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgMarkup)))}`;
    }
    return `data:image/svg+xml;base64,${Buffer.from(svgMarkup, 'utf8').toString('base64')}`;
  } catch {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  }
}

export function normalizeHexColor(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === 'none' || trimmed === 'transparent' || trimmed.startsWith('url(')) {
    return null;
  }
  if (/^#[0-9a-f]{6}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^#[0-9a-f]{8}$/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, parseInt(n, 10)))
        .toString(16)
        .padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  const named: Record<string, string> = {
    white: '#ffffff',
    black: '#000000',
    red: '#ff0000',
    green: '#008000',
    blue: '#0000ff',
    yellow: '#ffff00',
    gold: '#ffd700',
    orange: '#ffa500',
    cyan: '#00ffff',
    magenta: '#ff00ff',
    pink: '#ffc0cb',
    purple: '#800080',
    gray: '#808080',
    grey: '#808080',
  };
  return named[trimmed] || null;
}

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function unescapeXmlText(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseViewBox(svgMarkup: string): { x: number; y: number; width: number; height: number } {
  const vbMatch = svgMarkup.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vbMatch) {
    const parts = vbMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
      return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
    }
  }
  const wMatch = svgMarkup.match(/<svg[^>]*\bwidth\s*=\s*["'](\d+(?:\.\d+)?)/i);
  const hMatch = svgMarkup.match(/<svg[^>]*\bheight\s*=\s*["'](\d+(?:\.\d+)?)/i);
  return {
    x: 0,
    y: 0,
    width: wMatch ? Math.max(1, parseFloat(wMatch[1])) : 300,
    height: hMatch ? Math.max(1, parseFloat(hMatch[1])) : 300,
  };
}

function extractAttr(attrs: string, name: string): string | null {
  const regex = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = attrs.match(regex);
  return m ? (m[1] ?? m[2] ?? null) : null;
}

function extractStyleProp(attrs: string, prop: string): string | null {
  const style = extractAttr(attrs, 'style');
  if (!style) {
    return null;
  }
  const regex = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  const m = style.match(regex);
  return m ? m[1].trim() : null;
}

function setAttrInTag(openTag: string, attrName: string, value: string): string {
  const regex = new RegExp(`(\\b${attrName}\\s*=\\s*)(?:"[^"]*"|'[^']*')`, 'i');
  if (regex.test(openTag)) {
    return openTag.replace(regex, `$1"${value}"`);
  }
  return openTag.replace(/(\s*\/?>)$/, ` ${attrName}="${value}"$1`);
}

function extractPaletteColors(svgMarkup: string): string[] {
  const counts = new Map<string, number>();
  const record = (raw?: string | null) => {
    const hex = normalizeHexColor(raw);
    if (!hex) {
      return;
    }
    counts.set(hex, (counts.get(hex) || 0) + 1);
  };

  // Match fill="...", stroke="...", stop-color="..."
  const attrRegex = /\b(?:fill|stroke|stop-color)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(svgMarkup)) !== null) {
    record(m[1] || m[2]);
  }

  // Match inline style properties fill:...; stroke:...; stop-color:...
  const styleRegex = /\b(?:fill|stroke|stop-color)\s*:\s*([^;"']+)/gi;
  while ((m = styleRegex.exec(svgMarkup)) !== null) {
    record(m[1]);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([hex]) => hex);
}

/**
 * Parses any SVG data URI (or raw <svg> markup) and extracts editable text slots and palette colors.
 * Works identically in browser and Node/Vitest environments.
 */
export function parseEditableSvg(srcOrMarkup?: string | null): EditableSvgInfo {
  const empty: EditableSvgInfo = {
    isSvg: false,
    svgMarkup: '',
    viewBox: { x: 0, y: 0, width: 300, height: 300 },
    textSlots: [],
    paletteColors: [],
  };

  if (!srcOrMarkup || typeof srcOrMarkup !== 'string') {
    return empty;
  }

  let svgMarkup: string | null = null;
  if (isSvgDataUrl(srcOrMarkup)) {
    svgMarkup = decodeSvgDataUrl(srcOrMarkup);
  } else if (srcOrMarkup.trim().startsWith('<svg')) {
    svgMarkup = srcOrMarkup;
  }

  if (!svgMarkup || !/<svg\b/i.test(svgMarkup)) {
    return empty;
  }

  const viewBox = parseViewBox(svgMarkup);
  const textSlots: EditableSvgTextSlot[] = [];

  const textTagRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null;
  let slotIdx = 0;

  while ((match = textTagRegex.exec(svgMarkup)) !== null) {
    const parentAttrs = match[1] || '';
    const inner = match[2] || '';
    const parentFill =
      normalizeHexColor(extractAttr(parentAttrs, 'fill') || extractStyleProp(parentAttrs, 'fill')) || '#ffffff';
    const parentFontSize = parseFloat(
      extractAttr(parentAttrs, 'font-size') || extractStyleProp(parentAttrs, 'font-size') || '24'
    );
    const parentFontFamily = (
      extractAttr(parentAttrs, 'font-family') ||
      extractStyleProp(parentAttrs, 'font-family') ||
      'Inter'
    )
      .split(',')[0]
      .replace(/['"]/g, '')
      .trim();
    const parentFontWeight =
      extractAttr(parentAttrs, 'font-weight') || extractStyleProp(parentAttrs, 'font-weight') || '700';
    const rawAnchor = (
      extractAttr(parentAttrs, 'text-anchor') ||
      extractStyleProp(parentAttrs, 'text-anchor') ||
      'start'
    ).toLowerCase();
    const parentAnchor: 'start' | 'middle' | 'end' =
      rawAnchor === 'middle' ? 'middle' : rawAnchor === 'end' ? 'end' : 'start';
    const parentX = parseFloat(extractAttr(parentAttrs, 'x') || String(viewBox.width / 2));
    const parentY = parseFloat(extractAttr(parentAttrs, 'y') || String(viewBox.height / 2));

    // Check if inner contains <textPath> or <tspan>
    const childTagRegex = /<(textPath|tspan)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    const childMatches = Array.from(inner.matchAll(childTagRegex));

    if (childMatches.length > 0) {
      for (const cm of childMatches) {
        const tagName = cm[1].toLowerCase();
        const childAttrs = cm[2] || '';
        const rawText = unescapeXmlText((cm[3] || '').replace(/<[^>]+>/g, '')).trim();
        if (!rawText) {
          continue;
        }
        const childFill =
          normalizeHexColor(extractAttr(childAttrs, 'fill') || extractStyleProp(childAttrs, 'fill')) || parentFill;
        const childSize = parseFloat(
          extractAttr(childAttrs, 'font-size') ||
            extractStyleProp(childAttrs, 'font-size') ||
            String(Number.isFinite(parentFontSize) ? parentFontSize : 24)
        );
        const childX = parseFloat(extractAttr(childAttrs, 'x') || String(Number.isFinite(parentX) ? parentX : 0));
        const childY = parseFloat(extractAttr(childAttrs, 'y') || String(Number.isFinite(parentY) ? parentY : 0));

        textSlots.push({
          index: slotIdx++,
          text: rawText,
          fill: childFill,
          fontSize: Number.isFinite(childSize) && childSize > 0 ? childSize : 24,
          fontFamily: parentFontFamily || 'Inter',
          fontWeight: parentFontWeight || '700',
          textAnchor: parentAnchor,
          x: Number.isFinite(childX) ? childX : viewBox.width / 2,
          y: Number.isFinite(childY) ? childY : viewBox.height / 2,
          isTextPath: tagName === 'textpath',
        });
      }
    } else {
      const rawText = unescapeXmlText(inner.replace(/<[^>]+>/g, '')).trim();
      if (!rawText) {
        continue;
      }
      textSlots.push({
        index: slotIdx++,
        text: rawText,
        fill: parentFill,
        fontSize: Number.isFinite(parentFontSize) && parentFontSize > 0 ? parentFontSize : 24,
        fontFamily: parentFontFamily || 'Inter',
        fontWeight: parentFontWeight || '700',
        textAnchor: parentAnchor,
        x: Number.isFinite(parentX) ? parentX : viewBox.width / 2,
        y: Number.isFinite(parentY) ? parentY : viewBox.height / 2,
        isTextPath: false,
      });
    }
  }

  return {
    isSvg: true,
    svgMarkup,
    viewBox,
    textSlots,
    paletteColors: extractPaletteColors(svgMarkup),
  };
}

/**
 * Applies text slot edits, per-slot text color edits, and palette color replacements
 * to an SVG data URI, returning the updated crisp data URI.
 */
export function updateEditableSvg(src: string, options: UpdateEditableSvgOptions): string {
  const parsed = parseEditableSvg(src);
  if (!parsed.isSvg || !parsed.svgMarkup) {
    return src;
  }

  let updated = parsed.svgMarkup;
  const textUpdates = options.textUpdates || {};
  const textColorUpdates = options.textColorUpdates || {};
  const colorReplacements = options.colorReplacements || {};

  // 1. Apply global palette color replacements first so explicit textColorUpdates can override them cleanly
  const normalizedMap = new Map<string, string>();
  for (const [fromRaw, toRaw] of Object.entries(colorReplacements)) {
    const fromHex = normalizeHexColor(fromRaw);
    const toHex = normalizeHexColor(toRaw);
    if (fromHex && toHex && fromHex !== toHex) {
      normalizedMap.set(fromHex, toHex);
    }
  }

  if (normalizedMap.size > 0) {
    // Replace attribute colors: fill="...", stroke="...", stop-color="..."
    updated = updated.replace(/(\b(?:fill|stroke|stop-color)\s*=\s*)(["'])([^"']+)\2/gi, (full, prefix, quote, val) => {
      const norm = normalizeHexColor(val);
      if (norm && normalizedMap.has(norm)) {
        return `${prefix}${quote}${normalizedMap.get(norm)}${quote}`;
      }
      return full;
    });
    // Replace inline CSS style colors: fill:...; stroke:...; stop-color:...
    updated = updated.replace(/(\b(?:fill|stroke|stop-color)\s*:\s*)([^;"']+)/gi, (full, prefix, val) => {
      const norm = normalizeHexColor(val);
      if (norm && normalizedMap.has(norm)) {
        return `${prefix}${normalizedMap.get(norm)}`;
      }
      return full;
    });
  }

  // 2. Apply text content & per-slot text color updates
  const hasTextChanges = Object.keys(textUpdates).length > 0 || Object.keys(textColorUpdates).length > 0;
  if (hasTextChanges) {
    let slotIdx = 0;
    updated = updated.replace(/<text\b([^>]*)>([\s\S]*?)<\/text>/gi, (fullMatch, parentAttrs, inner) => {
      const childTagRegex = /<(textPath|tspan)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
      const hasChildren = childTagRegex.test(inner);
      if (hasChildren) {
        const nextInner = inner.replace(
          /<(textPath|tspan)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
          (cMatch: string, tagName: string, childAttrs: string, cInner: string) => {
            const rawText = unescapeXmlText(cInner.replace(/<[^>]+>/g, '')).trim();
            if (!rawText) {
              return cMatch;
            }
            const idx = slotIdx++;
            let openTag = `<${tagName}${childAttrs}>`;
            const nextColor = textColorUpdates[idx];
            if (nextColor) {
              openTag = setAttrInTag(openTag, 'fill', nextColor);
            }
            const nextText = textUpdates[idx] !== undefined ? escapeXmlText(textUpdates[idx]) : cInner;
            return `${openTag}${nextText}</${tagName}>`;
          }
        );
        return `<text${parentAttrs}>${nextInner}</text>`;
      }

      const rawText = unescapeXmlText(inner.replace(/<[^>]+>/g, '')).trim();
      if (!rawText) {
        return fullMatch;
      }
      const idx = slotIdx++;
      let openTag = `<text${parentAttrs}>`;
      const nextColor = textColorUpdates[idx];
      if (nextColor) {
        openTag = setAttrInTag(openTag, 'fill', nextColor);
      }
      const nextText = textUpdates[idx] !== undefined ? escapeXmlText(textUpdates[idx]) : inner;
      return `${openTag}${nextText}</text>`;
    });
  }

  return encodeSvgDataUrl(updated);
}

/**
 * Strips all <text> nodes from an SVG element and converts them into live,
 * independently editable TextLayer objects aligned over the cleaned vector artwork.
 */
export function extractSvgTextToEditableLayers(layer: ImageLayer): {
  cleanedArtworkSrc: string;
  textLayers: TextLayer[];
} | null {
  const parsed = parseEditableSvg(layer.src);
  if (!parsed.isSvg || parsed.textSlots.length === 0) {
    return null;
  }

  const cleanedSvg = parsed.svgMarkup.replace(/<text\b[^>]*>[\s\S]*?<\/text>/gi, '');
  const cleanedArtworkSrc = encodeSvgDataUrl(cleanedSvg);

  const scaleX = (layer.width || parsed.viewBox.width) / Math.max(1, parsed.viewBox.width);
  const scaleY = (layer.height || parsed.viewBox.height) / Math.max(1, parsed.viewBox.height);
  const uniformScale = (scaleX + scaleY) / 2;

  const textLayers: TextLayer[] = parsed.textSlots.map((slot, i) => {
    const scaledFontSize = Math.max(10, Math.round(slot.fontSize * uniformScale));
    const estWidth = Math.max(
      80,
      Math.min(layer.width * 1.15, Math.round(slot.text.length * scaledFontSize * 0.65 + 24))
    );
    const estHeight = Math.max(24, Math.round(scaledFontSize * 1.35));

    const localX = (slot.x - parsed.viewBox.x) * scaleX;
    const localY = (slot.y - parsed.viewBox.y) * scaleY;

    let x = layer.x + localX;
    let textAlign: 'left' | 'center' | 'right' = 'left';
    if (slot.textAnchor === 'middle' || slot.isTextPath) {
      x = layer.x + localX - estWidth / 2;
      textAlign = 'center';
    } else if (slot.textAnchor === 'end') {
      x = layer.x + localX - estWidth;
      textAlign = 'right';
    }

    // SVG text y is baseline; convert to top-left box coordinate
    const y = layer.y + localY - scaledFontSize * 0.88;

    return {
      id: generateLayerId('text'),
      type: 'text',
      name: `${layer.name || 'Element'} Text ${i + 1}`,
      text: slot.text,
      x: Math.round(x),
      y: Math.round(y),
      width: estWidth,
      height: estHeight,
      rotation: layer.rotation || 0,
      opacity: layer.opacity ?? 1,
      locked: false,
      visible: true,
      fontSize: scaledFontSize,
      fontFamily: slot.fontFamily || 'Inter',
      fontWeight: slot.fontWeight || '700',
      fontStyle: 'normal',
      color: slot.fill || '#ffffff',
      textAlign,
      textDecoration: 'none' as const,
      textTransform: 'none' as const,
      letterSpacing: 0,
      lineHeight: 1.2,
      blendMode: 'normal',
      ...(slot.isTextPath ? { warpStyle: 'arc' as const, curve: 35 } : {}),
    };
  });

  return { cleanedArtworkSrc, textLayers };
}
