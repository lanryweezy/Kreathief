import type { DesignNode } from '../types/design';
import { cleanPathData, type CleanOptions } from '../geometry/simplify';

/**
 * Pure SVG-string -> editable DesignNode[] ingest.
 *
 * Why this exists (Phase 1.3 "never dead-end"): every vector-producing path we
 * have — Recraft's native SVG, an imported .svg, or a raster the user traced with
 * ImageTracer (vectorizerService.traceImage) — ultimately hands us an *SVG string*.
 * The browser-only `vectorizerService.extractPaths` throws away everything except
 * `d` + `fill`, needs DOMParser, and cannot run in a unit test. That made
 * "drop a traced logo onto the canvas as editable layers" untestable and lossy.
 *
 * This module is the missing kernel: no DOM, no canvas, deterministic. It turns an
 * SVG string into flat, genuinely-editable DesignNodes and (optionally) runs the
 * Phase 1.2 `cleanPathData` pass so traced/penTool bloat becomes sensible node
 * counts. That is the defensible differentiator: competitors hand back a flattened
 * raster or a single opaque path; we hand back editable vector layers.
 *
 * Scope / honest limitations (documented, not silently wrong):
 *   - Handles <path>, <rect>, <circle>, <ellipse> with fill/stroke/opacity.
 *   - Honors a leading `translate(x y)` on elements or their <g> ancestors.
 *   - rotate/skew/matrix transforms are NOT applied (nodes stay editable; their
 *     placement is approximate). Callers needing exact transform baking should
 *     rasterize the group first.
 *   - <linearGradient>/<radialGradient> referenced via fill="url(#id)" resolve to a
 *     GradientFill so the fill survives as data, not a broken id string.
 */

export interface SvgIngestOptions extends CleanOptions {
  /** Run the geometry cleaner on every path. Default true. */
  clean?: boolean;
  /** Prefix for generated node ids (keeps tests deterministic). Default 'svg'. */
  idPrefix?: string;
}

export interface IngestedSvg {
  nodes: DesignNode[];
  width: number;
  height: number;
  viewBox: { x: number; y: number; width: number; height: number };
}

type Attrs = Record<string, string>;

const ELEMENT_RE = /<(path|rect|circle|ellipse|image|line|polygon|polyline)\b([^>]*?)\/?>/gi;
const TEXT_EL_RE = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
const GROUP_OPEN_RE = /<g\b([^>]*?)>/gi;
const GROUP_CLOSE_RE = /<\/g>/i;
const ATTR_RE = /([\w:.-]+)\s*=\s*"([^"]*)"|([\w:.-]+)\s*=\s*'([^']*)'/g;
const SVG_ROOT_RE = /<svg\b[^>]*>/i;
const GRADIENT_STOP_RE =
  /<stop\b[^>]*?(?:stop-color|stopColor)\s*=\s*["']([^"']+)["'][^>]*?(?:offset\s*=\s*["']([^"']+)["'])?[^>]*\/?>/gi;
const GRADIENT_RE = /<(linearGradient|radialGradient)\b[^>]*\bid\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/\1>/gi;

/**
 * Model-authored SVGs (e.g. Nano Banana 3 svg-layering) park real content inside <defs> and render it
 * through <use href="#id">. Inline every <use> with the referenced markup (wrapped in a <g> carrying the
 * use's presentation attributes and x/y translate) and drop <defs>, so the linear tokenizer below sees
 * exactly what the browser paints. Filtered <use> clones (drop-shadow duplicates) are skipped so the
 * same cutout is not emitted twice.
 */
function extractBalancedElement(source: string, startIdx: number, tag: string): string | null {
  const openRe = new RegExp(`<${tag}\\b[^>]*?(/?)>`, 'gi');
  const closeRe = new RegExp(`</${tag}\\s*>`, 'gi');
  openRe.lastIndex = startIdx;
  const first = openRe.exec(source);
  if (!first || first.index !== startIdx) {
    return null;
  }
  if (first[1] === '/') {
    return first[0];
  }
  let depth = 1;
  let cursor = openRe.lastIndex;
  while (depth > 0) {
    openRe.lastIndex = cursor;
    closeRe.lastIndex = cursor;
    const nextOpen = openRe.exec(source);
    const nextClose = closeRe.exec(source);
    if (!nextClose) {
      return null;
    }
    if (nextOpen && nextOpen.index < nextClose.index) {
      if (nextOpen[1] !== '/') {
        depth++;
      }
      cursor = openRe.lastIndex;
    } else {
      depth--;
      cursor = closeRe.lastIndex;
    }
  }
  return source.slice(startIdx, cursor);
}

export function inlineSvgUseReferences(source: string): string {
  const defsMatch = /<defs\b[^>]*>([\s\S]*?)<\/defs>/i.exec(source);
  if (!defsMatch) {
    return source;
  }
  const defsBody = defsMatch[1];
  const symbols = new Map<string, string>();
  const idRe = /<(g|path|rect|circle|ellipse|text|image|symbol)\b[^>]*\bid\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = idRe.exec(defsBody)) !== null) {
    const tag = m[1].toLowerCase();
    if (/gradient|filter|clippath|mask|pattern/i.test(tag)) {
      continue;
    }
    const markup = extractBalancedElement(defsBody, m.index, tag) || m[0];
    symbols.set(m[2], markup);
  }

  // Keep gradient definitions resolvable; drop renderable content from <defs>.
  const keptDefs = (defsBody.match(/<(linearGradient|radialGradient)\b[\s\S]*?<\/\1>/gi) || []).join('');
  let out = source.replace(defsMatch[0], keptDefs ? `<defs>${keptDefs}</defs>` : '');

  out = out.replace(/<use\b([^>]*?)\/?>(?:\s*<\/use>)?/gi, (_full, rawAttrs: string) => {
    const attrs = parseAttrs(rawAttrs || '');
    if (attrs.filter) {
      return '';
    }
    const ref = (attrs.href || attrs['xlink:href'] || '').replace(/^#/, '');
    const symbol = symbols.get(ref);
    if (!symbol) {
      return '';
    }
    const tx = Number(attrs.x || 0) || 0;
    const ty = Number(attrs.y || 0) || 0;
    const inherited = ['fill', 'stroke', 'opacity', 'font-family', 'font-size', 'font-weight']
      .filter((k) => attrs[k] !== undefined)
      .map((k) => `${k}="${attrs[k]}"`)
      .join(' ');
    const transform = tx || ty ? ` transform="translate(${tx} ${ty})"` : '';
    return `<g${transform}${inherited ? ` ${inherited}` : ''}>${symbol}</g>`;
  });
  return out;
}

function parseAttrs(chunk: string): Attrs {
  const attrs: Attrs = {};
  let m: RegExpExecArray | null;
  ATTR_RE.lastIndex = 0;
  while ((m = ATTR_RE.exec(chunk)) !== null) {
    const key = (m[1] || m[3] || '').toLowerCase();
    const value = m[2] !== undefined ? m[2] : m[4];
    if (key) {
      attrs[key] = value;
    }
  }
  if (attrs.style) {
    for (const decl of attrs.style.split(';')) {
      const colonIdx = decl.indexOf(':');
      if (colonIdx > 0) {
        const prop = decl.slice(0, colonIdx).trim().toLowerCase();
        const val = decl.slice(colonIdx + 1).trim();
        if (prop && val) {
          attrs[prop] = val;
        }
      }
    }
  }
  return attrs;
}

/** Returns {x,y} offset from a leading translate(...) in a transform, else {0,0}. */
function readTranslate(transform?: string): { x: number; y: number } {
  if (!transform) {
    return { x: 0, y: 0 };
  }
  const m = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/i.exec(transform);
  if (m) {
    return { x: Number(m[1]) || 0, y: Number(m[2]) || 0 };
  }
  const single = /translate\(\s*(-?[\d.]+)\s*\)/i.exec(transform);
  if (single) {
    return { x: Number(single[1]) || 0, y: 0 };
  }
  return { x: 0, y: 0 };
}

function numAttr(attrs: Attrs, key: string, fallback = 0): number {
  const raw = attrs[key];
  if (raw === undefined) {
    return fallback;
  }
  const n = Number(
    String(raw)
      .replace(/(px|pt)$/i, '')
      .trim()
  );
  return Number.isFinite(n) ? n : fallback;
}

const norm = (v: string): string => v.trim().toLowerCase();

/** Very small named-color table for the fills/strokes we actually meet in traces. */
const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  none: 'none',
};

function normalizePaint(attrs: Attrs, key: string): string | null {
  const raw = attrs[key];
  if (raw === undefined) {
    return null;
  }
  const v = raw.trim();
  if (!v) {
    return null;
  }
  const lower = norm(v);
  if (lower === 'none') {
    return null;
  }
  if (NAMED[lower]) {
    return NAMED[lower];
  }
  return v;
}

/** Rough bbox for a path from its numeric coordinate pairs (arcs included as-is). */
function pathBBox(d: string): { x: number; y: number; width: number; height: number } {
  const nums = (d.match(/-?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || []).map(Number).filter(Number.isFinite);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = nums[i];
    const y = nums[i + 1];
    if (x < minX) {
      minX = x;
    }
    if (y < minY) {
      minY = y;
    }
    if (x > maxX) {
      maxX = x;
    }
    if (y > maxY) {
      maxY = y;
    }
  }
  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function resolveGradients(
  source: string
): Record<string, { type: 'linear' | 'radial'; stops: Array<{ color: string; offset: number }> }> {
  const map: Record<string, { type: 'linear' | 'radial'; stops: Array<{ color: string; offset: number }> }> = {};
  let m: RegExpExecArray | null;
  GRADIENT_RE.lastIndex = 0;
  while ((m = GRADIENT_RE.exec(source)) !== null) {
    const type = m[1] === 'radialGradient' ? 'radial' : 'linear';
    const id = m[2];
    const body = m[3];
    const stops: Array<{ color: string; offset: number }> = [];
    let s: RegExpExecArray | null;
    GRADIENT_STOP_RE.lastIndex = 0;
    while ((s = GRADIENT_STOP_RE.exec(body)) !== null) {
      const color = s[1];
      const offsetRaw = s[2];
      const offset =
        offsetRaw === undefined
          ? stops.length === 0
            ? 0
            : 1
          : offsetRaw.includes('%')
            ? Number(offsetRaw) / 100
            : Number(offsetRaw);
      stops.push({ color, offset: Number.isFinite(offset) ? offset : 0 });
    }
    if (stops.length > 0) {
      map[id] = { type, stops };
    }
  }
  return map;
}

/**
 * Parse an SVG string into flat, editable DesignNodes.
 * Deterministic ids keep it unit-testable in plain Node (no DOM).
 */
export function svgToDesignNodes(svg: string, options: SvgIngestOptions = {}): IngestedSvg {
  const { clean = true, idPrefix = 'svg', ...cleanOpts } = options;
  const source = inlineSvgUseReferences(svg.replace(/<!--[\s\S]*?-->/g, ''));

  // ---- canvas dimensions -------------------------------------------------
  const rootMatch = SVG_ROOT_RE.exec(source);
  const rootAttrs = rootMatch ? parseAttrs(rootMatch[0]) : {};
  let vb = { x: 0, y: 0, width: 0, height: 0 };
  if (rootAttrs.viewbox) {
    const parts = rootAttrs.viewbox.split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      vb = { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
    }
  }
  const rootW = numAttr(rootAttrs, 'width', 0);
  const rootH = numAttr(rootAttrs, 'height', 0);
  const width = vb.width || rootW || 512;
  const height = vb.height || rootH || 512;
  if (!vb.width || !vb.height) {
    vb = { x: 0, y: 0, width, height };
  }

  const gradients = resolveGradients(source);

  // ---- walk elements, tracking a cumulative translate from <g> ancestors --
  const nodes: DesignNode[] = [];
  let counter = 0;

  // Build a linear token stream of group opens/closes and elements so translate
  // inheritance works without a full XML parser.
  interface Token {
    kind: 'gopen' | 'gclose' | 'el';
    tag?: string;
    attrs?: Attrs;
    textContent?: string;
    index: number;
  }
  const tokens: Token[] = [];
  let gm: RegExpExecArray | null;
  GROUP_OPEN_RE.lastIndex = 0;
  while ((gm = GROUP_OPEN_RE.exec(source)) !== null) {
    tokens.push({ kind: 'gopen', attrs: parseAttrs(gm[0]), index: gm.index });
  }
  let cm: RegExpExecArray | null;
  const closeRe = new RegExp(GROUP_CLOSE_RE.source, 'gi');
  while ((cm = closeRe.exec(source)) !== null) {
    tokens.push({ kind: 'gclose', index: cm.index });
  }
  let em: RegExpExecArray | null;
  ELEMENT_RE.lastIndex = 0;
  while ((em = ELEMENT_RE.exec(source)) !== null) {
    tokens.push({ kind: 'el', tag: em[1].toLowerCase(), attrs: parseAttrs(em[2] || ''), index: em.index });
  }
  let tm: RegExpExecArray | null;
  TEXT_EL_RE.lastIndex = 0;
  while ((tm = TEXT_EL_RE.exec(source)) !== null) {
    const withLineBreaks = (tm[2] || '').replace(/<\/tspan>\s*<tspan\b([^>]*)>/gi, (_full, tspanAttrs) =>
      /\b(dy|y)\s*=/i.test(String(tspanAttrs || '')) ? '\n' : ' '
    );
    const plainText = withLineBreaks
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;|&#39;/g, "'")
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
    if (plainText) {
      tokens.push({ kind: 'el', tag: 'text', attrs: parseAttrs(tm[1] || ''), textContent: plainText, index: tm.index });
    }
  }
  tokens.sort((a, b) => a.index - b.index);

  const translateStack: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  const inheritStack: Attrs[] = [{}];
  const INHERITABLE = ['fill', 'stroke', 'stroke-width', 'font-family', 'font-size', 'font-weight', 'text-anchor'];
  const currentOffset = () => {
    const acc = { x: 0, y: 0 };
    for (const t of translateStack) {
      acc.x += t.x;
      acc.y += t.y;
    }
    return acc;
  };

  for (const tok of tokens) {
    if (tok.kind === 'gopen') {
      const off = readTranslate(tok.attrs?.transform);
      const top = translateStack[translateStack.length - 1];
      translateStack.push({ x: top.x + off.x, y: top.y + off.y });
      const parentInherit = inheritStack[inheritStack.length - 1];
      const nextInherit: Attrs = { ...parentInherit };
      for (const key of INHERITABLE) {
        if (tok.attrs?.[key] !== undefined) {
          nextInherit[key] = tok.attrs[key];
        }
      }
      inheritStack.push(nextInherit);
      continue;
    }
    if (tok.kind === 'gclose') {
      if (translateStack.length > 1) {
        translateStack.pop();
      }
      if (inheritStack.length > 1) {
        inheritStack.pop();
      }
      continue;
    }

    const attrs: Attrs = { ...inheritStack[inheritStack.length - 1], ...(tok.attrs || {}) };
    const offset = currentOffset();
    const opacity = attrs.opacity !== undefined ? Number(attrs.opacity) : undefined;
    const stroke = normalizePaint(attrs, 'stroke');
    const strokeWidth = attrs['stroke-width'] !== undefined ? numAttr(attrs, 'stroke-width', 1) : undefined;

    const base: DesignNode = {
      id: `${idPrefix}-${counter++}`,
      name: attrs.id || attrs.name || `${tok.tag}-${counter}`,
      type: 'path',
      x: 0,
      y: 0,
      width,
      height,
      opacity: Number.isFinite(opacity as number) ? opacity : undefined,
      stroke: stroke || undefined,
      strokeWidth,
      fill: null,
    };

    // Attach a structured gradient fill when referenced; otherwise a solid/none.
    const gradRef = attrs.fill ? /url\(\s*#([^)\s]+)\s*\)/i.exec(attrs.fill) : null;
    if (gradRef && gradients[gradRef[1]]) {
      base.fill = gradients[gradRef[1]];
    } else if (attrs.fill !== undefined && norm(attrs.fill) === 'none') {
      // Explicit fill="none": an outline-only shape. Keep it transparent instead of painting black.
      base.fill = 'none';
    } else {
      base.fill = normalizePaint(attrs, 'fill') || '#000000';
    }

    if (tok.tag === 'line') {
      const x1 = numAttr(attrs, 'x1', 0);
      const y1 = numAttr(attrs, 'y1', 0);
      const x2 = numAttr(attrs, 'x2', 0);
      const y2 = numAttr(attrs, 'y2', 0);
      if (x1 === x2 && y1 === y2) {
        continue;
      }
      const d = `M${x1} ${y1} L${x2} ${y2}`;
      const bb = pathBBox(d);
      base.type = 'path';
      base.pathData = d;
      base.fill = 'none';
      base.stroke = base.stroke || '#000000';
      base.strokeWidth = base.strokeWidth ?? 1;
      base.x = bb.x + offset.x;
      base.y = bb.y + offset.y;
      base.width = Math.max(1, bb.width);
      base.height = Math.max(1, bb.height);
      nodes.push(base);
      continue;
    }
    if (tok.tag === 'polygon' || tok.tag === 'polyline') {
      const pts = (attrs.points || '')
        .trim()
        .split(/[\s,]+/)
        .map(Number)
        .filter(Number.isFinite);
      if (pts.length < 4) {
        continue;
      }
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i + 1 < pts.length; i += 2) {
        d += ` L${pts[i]} ${pts[i + 1]}`;
      }
      if (tok.tag === 'polygon') {
        d += ' Z';
      } else {
        base.fill = 'none';
      }
      const bb = pathBBox(d);
      base.type = 'path';
      base.pathData = d;
      base.x = bb.x + offset.x;
      base.y = bb.y + offset.y;
      base.width = Math.max(1, bb.width);
      base.height = Math.max(1, bb.height);
      nodes.push(base);
      continue;
    }

    if (tok.tag === 'path') {
      const rawD = attrs.d || '';
      if (!rawD) {
        continue;
      }
      const bb = pathBBox(rawD);
      base.type = 'path';
      base.pathData = clean ? cleanPathData(rawD, cleanOpts) : rawD;
      base.x = bb.x + offset.x;
      base.y = bb.y + offset.y;
      base.width = bb.width;
      base.height = bb.height;
    } else if (tok.tag === 'rect') {
      const x = numAttr(attrs, 'x', 0);
      const y = numAttr(attrs, 'y', 0);
      const w = numAttr(attrs, 'width', 0);
      const h = numAttr(attrs, 'height', 0);
      if (w <= 0 || h <= 0) {
        continue;
      }
      base.type = 'rect';
      base.x = x + offset.x;
      base.y = y + offset.y;
      base.width = w;
      base.height = h;
      const rx = numAttr(attrs, 'rx', 0);
      if (rx > 0) {
        base.cornerRadius = rx;
      }
    } else if (tok.tag === 'circle' || tok.tag === 'ellipse') {
      let cx = 0;
      let cy = 0;
      let rx = 0;
      let ry = 0;
      if (tok.tag === 'circle') {
        cx = numAttr(attrs, 'cx', 0);
        cy = numAttr(attrs, 'cy', 0);
        rx = numAttr(attrs, 'r', 0);
        ry = rx;
      } else {
        cx = numAttr(attrs, 'cx', 0);
        cy = numAttr(attrs, 'cy', 0);
        rx = numAttr(attrs, 'rx', 0);
        ry = numAttr(attrs, 'ry', 0);
      }
      if (rx <= 0 || ry <= 0) {
        continue;
      }
      base.type = 'ellipse';
      base.x = cx - rx + offset.x;
      base.y = cy - ry + offset.y;
      base.width = rx * 2;
      base.height = ry * 2;
    } else if (tok.tag === 'text' && tok.textContent) {
      const fontSize = Math.max(8, numAttr(attrs, 'font-size', 24));
      const x = numAttr(attrs, 'x', 0);
      const y = numAttr(attrs, 'y', fontSize);
      const anchor = (attrs['text-anchor'] || '').toLowerCase();
      const textAlign = anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left';
      const lines = tok.textContent.split('\n');
      const longestLine = lines.reduce((max, l) => Math.max(max, l.length), 1);
      const estWidth = Math.max(fontSize, Math.round(longestLine * fontSize * 0.58));
      base.type = 'text';
      base.text = tok.textContent;
      base.fontSize = fontSize;
      base.fontFamily = (attrs['font-family'] || 'Inter').replace(/["']/g, '').split(',')[0].trim() || 'Inter';
      base.fontWeight = attrs['font-weight'] || '400';
      base.letterSpacing = numAttr(attrs, 'letter-spacing', 0);
      base.textAlign = textAlign;
      base.x = (anchor === 'middle' ? x - estWidth / 2 : anchor === 'end' ? x - estWidth : x) + offset.x;
      base.y = Math.max(0, y - fontSize * 0.85) + offset.y;
      base.width = estWidth;
      base.height = Math.round(fontSize * 1.25 * lines.length);
    } else if (tok.tag === 'image') {
      const href = (attrs.href || attrs['xlink:href'] || '').trim();
      if (!href) {
        continue;
      }
      const x = numAttr(attrs, 'x', 0);
      const y = numAttr(attrs, 'y', 0);
      const w = numAttr(attrs, 'width', width);
      const h = numAttr(attrs, 'height', height);
      if (w <= 0 || h <= 0) {
        continue;
      }
      base.type = 'image';
      base.imageUrl = href;
      base.fill = null;
      base.x = x + offset.x;
      base.y = y + offset.y;
      base.width = w;
      base.height = h;
    } else {
      continue;
    }

    nodes.push(base);
  }

  return { nodes, width, height, viewBox: vb };
}
