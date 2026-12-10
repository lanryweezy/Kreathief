import type { DesignNode } from '../types/design';
import type {
  ClipPathDefinition,
  ClipPathShape,
  Matrix2D,
  SvgGroupRecord,
  TransformMetadata,
} from '../types/creativeIr';
import { cleanPathData, type CleanOptions } from '../geometry/simplify';

/**
 * Pure SVG-string -> editable DesignNode[] + group/transform/clipPath ingest (Compiler Foundation 2.0).
 *
 * No DOM, no canvas, fully deterministic.
 *  - Preserves complete 2D affine Matrix2D (localMatrix + worldMatrix) across nested groups and elements
 *    (translate, scale incl. negative flips, rotate incl. arbitrary pivot, skewX, skewY, matrix).
 *  - Resolves CSS cascade in W3C order:
 *      inherited < presentation attributes < author <style> (specificity/order) < inline style < !important.
 *  - Parses explicit SVG Z/z path closure without inferring closure from coordinates.
 *  - Preserves nested <g> hierarchy with transform, opacity, mix-blend-mode, and clipPath references.
 *  - Extracts <clipPath> definitions (userSpaceOnUse & objectBoundingBox) into an explicit registry
 *    rather than emitting them as visible layers.
 *  - Guards against malformed SVGs, <use> cycles, unsafe external URIs, and resource exhaustion.
 */

export interface SvgIngestOptions extends CleanOptions {
  /** Run the geometry cleaner on every path. Default true. */
  clean?: boolean;
  /** Prefix for generated node ids (keeps tests deterministic). Default 'svg'. */
  idPrefix?: string;
  /** Maximum SVG byte length before rejecting/truncating. Default 5 MB. */
  maxBytes?: number;
  /** Maximum number of renderable elements parsed. Default 2500. */
  maxElements?: number;
  /** Maximum <use> expansion depth. Default 4. */
  maxUseDepth?: number;
}

export interface IngestedSvg {
  nodes: DesignNode[];
  groups: SvgGroupRecord[];
  clipPaths: Record<string, ClipPathDefinition>;
  warnings: string[];
  width: number;
  height: number;
  viewBox: { x: number; y: number; width: number; height: number };
}

type Attrs = Record<string, string>;

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_ELEMENTS = 2500;
const DEFAULT_MAX_USE_DEPTH = 4;

const ELEMENT_RE = /<(path|rect|circle|ellipse|image|line|polygon|polyline)\b([^>]*?)\/?>/gi;
const TEXT_EL_RE = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
const GROUP_OPEN_RE = /<g\b([^>]*?)>/gi;
const GROUP_CLOSE_RE = /<\/g>/i;
const ATTR_RE = /([\w:.-]+)\s*=\s*"([^"]*)"|([\w:.-]+)\s*=\s*'([^']*)'/g;
const SVG_ROOT_RE = /<svg\b[^>]*>/i;
const GRADIENT_STOP_RE =
  /<stop\b[^>]*?(?:stop-color|stopColor)\s*=\s*["']([^"']+)["'][^>]*?(?:offset\s*=\s*["']([^"']+)["'])?[^>]*\/?>/gi;
const GRADIENT_RE = /<(linearGradient|radialGradient)\b[^>]*\bid\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/\1>/gi;
const STYLE_BLOCK_RE = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
const CLIP_PATH_RE = /<clipPath\b([^>]*)>([\s\S]*?)<\/clipPath>/gi;

// ---------------------------------------------------------------------------
// 2D Affine Matrix Math (authoritative transform representation)
// ---------------------------------------------------------------------------

export const IDENTITY_MATRIX: Matrix2D = [1, 0, 0, 1, 0, 0];

/** Standard SVG column-vector matrix multiplication: result = m1 * m2. */
export function multiplyMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  const [a1, b1, c1, d1, e1, f1] = m1;
  const [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

export function transformPoint(m: Matrix2D, x: number, y: number): { x: number; y: number } {
  return {
    x: m[0] * x + m[2] * y + m[4],
    y: m[1] * x + m[3] * y + m[5],
  };
}

export function transformBBox(
  m: Matrix2D,
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number; width: number; height: number } {
  const corners = [
    transformPoint(m, x, y),
    transformPoint(m, x + width, y),
    transformPoint(m, x + width, y + height),
    transformPoint(m, x, y + height),
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of corners) {
    if (p.x < minX) {
      minX = p.x;
    }
    if (p.y < minY) {
      minY = p.y;
    }
    if (p.x > maxX) {
      maxX = p.x;
    }
    if (p.y > maxY) {
      maxY = p.y;
    }
  }
  return { x: minX, y: minY, width: Math.max(0, maxX - minX), height: Math.max(0, maxY - minY) };
}

export function placeBoxInWorld(
  wm: Matrix2D,
  transform: TransformMetadata,
  lx: number,
  ly: number,
  lw: number,
  lh: number
): { x: number; y: number; width: number; height: number } {
  const rot = Math.abs(transform.rotationDeg || 0);
  if (rot < 1e-4) {
    return transformBBox(wm, lx, ly, lw, lh);
  }
  const center = transformPoint(wm, lx + lw / 2, ly + lh / 2);
  const w = lw * Math.abs(transform.scaleX ?? 1);
  const h = lh * Math.abs(transform.scaleY ?? 1);
  return {
    x: center.x - w / 2,
    y: center.y - h / 2,
    width: Math.max(0, w),
    height: Math.max(0, h),
  };
}

/**
 * Parse a chained SVG transform attribute (`translate(...) rotate(...) scale(...) skewX(...) matrix(...)`)
 * into a single composed Matrix2D following SVG left-to-right multiplication order.
 */
export function parseTransformToMatrix(transform?: string): Matrix2D {
  if (!transform || !transform.trim()) {
    return [...IDENTITY_MATRIX];
  }
  let acc: Matrix2D = [...IDENTITY_MATRIX];
  const fnRe = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = fnRe.exec(transform)) !== null) {
    const fn = m[1].toLowerCase();
    const args = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || []).map(Number).filter(Number.isFinite);
    let step: Matrix2D | null = null;
    if (fn === 'matrix' && args.length >= 6) {
      step = [args[0], args[1], args[2], args[3], args[4], args[5]];
    } else if (fn === 'translate' && args.length >= 1) {
      step = [1, 0, 0, 1, args[0], args[1] ?? 0];
    } else if (fn === 'scale' && args.length >= 1) {
      const sx = args[0];
      const sy = args.length >= 2 ? args[1] : sx;
      step = [sx, 0, 0, sy, 0, 0];
    } else if (fn === 'rotate' && args.length >= 1) {
      const rad = (args[0] * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rot: Matrix2D = [cos, sin, -sin, cos, 0, 0];
      if (args.length >= 3) {
        const cx = args[1];
        const cy = args[2];
        step = multiplyMatrix(multiplyMatrix([1, 0, 0, 1, cx, cy], rot), [1, 0, 0, 1, -cx, -cy]);
      } else {
        step = rot;
      }
    } else if (fn === 'skewx' && args.length >= 1) {
      step = [1, 0, Math.tan((args[0] * Math.PI) / 180), 1, 0, 0];
    } else if (fn === 'skewy' && args.length >= 1) {
      step = [1, Math.tan((args[0] * Math.PI) / 180), 0, 1, 0, 0];
    }
    if (step) {
      acc = multiplyMatrix(acc, step);
    }
  }
  return acc;
}

/**
 * Convenience QR decomposition of a Matrix2D into rotation, scale (preserving negative flips),
 * and skew. `worldMatrix` remains authoritative for lossless rendering/export.
 */
export function decomposeMatrix2D(m: Matrix2D): Omit<TransformMetadata, 'localMatrix' | 'worldMatrix'> {
  const [a, b, c, d] = m;
  const det = a * d - b * c;
  let scaleX = Math.hypot(a, b);
  let scaleY = Math.hypot(c, d);
  let rotationDeg = 0;
  let skewXDeg = 0;
  let skewYDeg = 0;

  if (scaleX > 1e-9) {
    if (det < 0 && a < 0) {
      scaleX = -scaleX;
    } else if (det < 0) {
      scaleY = -scaleY;
    }
    const ax = a / scaleX;
    const ay = b / scaleX;
    rotationDeg = (Math.atan2(ay, ax) * 180) / Math.PI;
    const dot = ax * c + ay * d;
    const cross = ax * d - ay * c;
    scaleY = cross;
    if (Math.abs(scaleY) > 1e-9) {
      skewXDeg = (Math.atan2(dot, scaleY) * 180) / Math.PI;
    }
  } else if (scaleY > 1e-9) {
    rotationDeg = (Math.atan2(-c, d) * 180) / Math.PI;
    skewYDeg = 0;
  }

  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    rotationDeg: round(rotationDeg),
    scaleX: round(scaleX),
    scaleY: round(scaleY),
    ...(Math.abs(skewXDeg) > 0.001 ? { skewXDeg: round(skewXDeg) } : {}),
    ...(Math.abs(skewYDeg) > 0.001 ? { skewYDeg: round(skewYDeg) } : {}),
  };
}

export function buildTransformMetadata(localMatrix: Matrix2D, parentWorldMatrix: Matrix2D): TransformMetadata {
  const worldMatrix = multiplyMatrix(parentWorldMatrix, localMatrix);
  return {
    localMatrix,
    worldMatrix,
    ...decomposeMatrix2D(worldMatrix),
  };
}

// ---------------------------------------------------------------------------
// Explicit SVG Path Closure Parsing (Z / z command token only)
// ---------------------------------------------------------------------------

/**
 * Returns true ONLY if the SVG path data contains an explicit closepath command (`Z` or `z`).
 * Never infers closure merely because the final coordinate matches the initial moveto point.
 */
export function hasExplicitClosePath(d: string): boolean {
  if (!d) {
    return false;
  }
  const commands = d.match(/[MmLlHhVvCcSsQqTtAaZz]/g);
  if (!commands) {
    return false;
  }
  return commands.some((cmd) => cmd === 'Z' || cmd === 'z');
}

// ---------------------------------------------------------------------------
// CSS <style> Parser & W3C Cascade Engine
// ---------------------------------------------------------------------------

interface CssDecl {
  prop: string;
  value: string;
  important: boolean;
}

interface CssRule {
  selector: string;
  specificity: [number, number, number]; // [idCount, classCount, tagCount]
  order: number;
  declarations: CssDecl[];
}

function parseStyleDeclarations(raw: string): CssDecl[] {
  const decls: CssDecl[] = [];
  for (const part of raw.split(';')) {
    const colonIdx = part.indexOf(':');
    if (colonIdx <= 0) {
      continue;
    }
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    let val = part.slice(colonIdx + 1).trim();
    if (!prop || !val) {
      continue;
    }
    const important = /!important\s*$/i.test(val);
    if (important) {
      val = val.replace(/!important\s*$/i, '').trim();
    }
    if (val) {
      decls.push({ prop, value: val, important });
    }
  }
  return decls;
}

function parseSimpleSelector(selector: string): {
  tag?: string;
  id?: string;
  classes: string[];
  specificity: [number, number, number];
} | null {
  const s = selector.trim();
  if (!s || /[\s>+~[\]:]/.test(s)) {
    return null;
  }
  let id: string | undefined;
  let tag: string | undefined;
  const classes: string[] = [];

  let rest = s;
  const tagMatch = /^([a-zA-Z][\w-]*|\*)/.exec(rest);
  if (tagMatch) {
    if (tagMatch[1] !== '*') {
      tag = tagMatch[1].toLowerCase();
    }
    rest = rest.slice(tagMatch[0].length);
  }
  const tokenRe = /([.#])([\w-]+)/g;
  let tm: RegExpExecArray | null;
  let consumed = 0;
  while ((tm = tokenRe.exec(rest)) !== null) {
    consumed += tm[0].length;
    if (tm[1] === '#') {
      id = tm[2];
    } else {
      classes.push(tm[2]);
    }
  }
  if (consumed !== rest.length) {
    return null;
  }
  return {
    tag,
    id,
    classes,
    specificity: [id ? 1 : 0, classes.length, tag ? 1 : 0],
  };
}

function selectorMatches(selector: string, tag: string, attrs: Attrs): boolean {
  const parsed = parseSimpleSelector(selector);
  if (!parsed) {
    return false;
  }
  if (parsed.tag && parsed.tag !== tag.toLowerCase()) {
    return false;
  }
  if (parsed.id && attrs.id !== parsed.id) {
    return false;
  }
  if (parsed.classes.length > 0) {
    const elClasses = new Set((attrs.class || '').trim().split(/\s+/).filter(Boolean));
    for (const c of parsed.classes) {
      if (!elClasses.has(c)) {
        return false;
      }
    }
  }
  return true;
}

function parseStylesheetRules(source: string): CssRule[] {
  const rules: CssRule[] = [];
  let order = 0;
  let m: RegExpExecArray | null;
  STYLE_BLOCK_RE.lastIndex = 0;
  while ((m = STYLE_BLOCK_RE.exec(source)) !== null) {
    const css = (m[1] || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@[a-z-]+[^{;]*;/gi, '')
      .replace(/@[a-z-]+[^{]*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gi, '');
    const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
    let rm: RegExpExecArray | null;
    while ((rm = ruleRe.exec(css)) !== null) {
      const selectors = rm[1].split(',');
      const declarations = parseStyleDeclarations(rm[2]);
      if (declarations.length === 0) {
        continue;
      }
      for (const sel of selectors) {
        const parsed = parseSimpleSelector(sel);
        if (!parsed) {
          continue;
        }
        rules.push({
          selector: sel.trim(),
          specificity: parsed.specificity,
          order: order++,
          declarations,
        });
      }
    }
  }
  return rules;
}

function compareRulePriority(a: CssRule, b: CssRule): number {
  for (let i = 0; i < 3; i++) {
    if (a.specificity[i] !== b.specificity[i]) {
      return a.specificity[i] - b.specificity[i];
    }
  }
  return a.order - b.order;
}

/**
 * Resolves effective styling/attributes for an element in exact W3C SVG/CSS cascade order:
 *  1. Inherited from ancestor <g>
 *  2. Presentation attributes on the element
 *  3. Author <style> rules (normal, sorted by specificity & order) — overrides presentation attrs!
 *  4. Inline `style="..."` (normal)
 *  5. Author <style> rules (`!important`, sorted by specificity & order)
 *  6. Inline `style="..."` (`!important`)
 */
function resolveCascadedAttrs(tag: string, rawAttrs: Attrs, inherited: Attrs, cssRules: CssRule[]): Attrs {
  const resolved: Attrs = { ...inherited };

  // 2. Presentation attributes (lower priority than author CSS rules)
  for (const [k, v] of Object.entries(rawAttrs)) {
    if (k !== 'style') {
      resolved[k] = v;
    }
  }

  // Gather matching author rules sorted ascending by (specificity, order)
  const matchingRules = cssRules.filter((r) => selectorMatches(r.selector, tag, rawAttrs)).sort(compareRulePriority);

  // 3. Author <style> normal declarations
  for (const rule of matchingRules) {
    for (const d of rule.declarations) {
      if (!d.important) {
        resolved[d.prop] = d.value;
      }
    }
  }

  // 4. Inline style normal declarations
  const inlineDecls = rawAttrs.style ? parseStyleDeclarations(rawAttrs.style) : [];
  for (const d of inlineDecls) {
    if (!d.important) {
      resolved[d.prop] = d.value;
    }
  }

  // 5. Author <style> !important declarations
  for (const rule of matchingRules) {
    for (const d of rule.declarations) {
      if (d.important) {
        resolved[d.prop] = d.value;
      }
    }
  }

  // 6. Inline style !important declarations
  for (const d of inlineDecls) {
    if (d.important) {
      resolved[d.prop] = d.value;
    }
  }

  return resolved;
}

// ---------------------------------------------------------------------------
// Attribute Parsing, Security & <clipPath> / <use> Extraction
// ---------------------------------------------------------------------------

function parseRawAttrs(chunk: string): Attrs {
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
  return attrs;
}

function isSafeImageHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) {
    return false;
  }
  if (/^(javascript|vbscript|file):/i.test(trimmed)) {
    return false;
  }
  if (trimmed.startsWith('data:')) {
    return /^data:image\/(png|jpeg|jpg|webp|gif|avif|svg\+xml);/i.test(trimmed);
  }
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/');
}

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

function extractClipPaths(source: string): Record<string, ClipPathDefinition> {
  const registry: Record<string, ClipPathDefinition> = {};
  let m: RegExpExecArray | null;
  CLIP_PATH_RE.lastIndex = 0;
  while ((m = CLIP_PATH_RE.exec(source)) !== null) {
    const clipAttrs = parseRawAttrs(m[1] || '');
    const id = clipAttrs.id;
    if (!id) {
      continue;
    }
    const units = clipAttrs.clippathunits === 'objectBoundingBox' ? 'objectBoundingBox' : 'userSpaceOnUse';
    const body = m[2] || '';
    const shapes: ClipPathShape[] = [];
    const shapeRe = /<(rect|circle|ellipse|path|polygon)\b([^>]*?)\/?>/gi;
    let sm: RegExpExecArray | null;
    while ((sm = shapeRe.exec(body)) !== null) {
      const kind = sm[1].toLowerCase() as ClipPathShape['kind'];
      const sa = parseRawAttrs(sm[2] || '');
      if (kind === 'rect') {
        shapes.push({
          kind: 'rect',
          x: numAttr(sa, 'x', 0),
          y: numAttr(sa, 'y', 0),
          width: numAttr(sa, 'width', 0),
          height: numAttr(sa, 'height', 0),
          ...(sa.rx !== undefined ? { rx: numAttr(sa, 'rx', 0) } : {}),
        });
      } else if (kind === 'circle') {
        shapes.push({
          kind: 'circle',
          cx: numAttr(sa, 'cx', 0),
          cy: numAttr(sa, 'cy', 0),
          r: numAttr(sa, 'r', 0),
        });
      } else if (kind === 'ellipse') {
        shapes.push({
          kind: 'ellipse',
          cx: numAttr(sa, 'cx', 0),
          cy: numAttr(sa, 'cy', 0),
          rx: numAttr(sa, 'rx', 0),
          ry: numAttr(sa, 'ry', 0),
        });
      } else if (kind === 'path' && sa.d) {
        shapes.push({ kind: 'path', pathData: sa.d });
      } else if (kind === 'polygon' && sa.points) {
        shapes.push({ kind: 'polygon', points: sa.points });
      }
    }
    registry[id] = { id, units, shapes };
  }
  return registry;
}

/**
 * Inlines internal `<use href="#id">` references safely with cycle & depth limits,
 * strips `<defs>` non-gradient renderables and `<clipPath>` bodies from the render stream,
 * and rejects external or scriptable `<use>` URLs.
 */
export function inlineSvgUseReferences(
  source: string,
  options: { maxDepth?: number; warnings?: string[] } = {}
): string {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_USE_DEPTH;
  const warnings = options.warnings || [];
  const symbols = new Map<string, string>();

  // Collect id-bearing symbols inside <defs> (excluding gradients, filters, clipPaths, masks)
  const defsBlocks: string[] = [];
  const defsRe = /<defs\b[^>]*>([\s\S]*?)<\/defs>/gi;
  let dm: RegExpExecArray | null;
  while ((dm = defsRe.exec(source)) !== null) {
    defsBlocks.push(dm[0]);
    const defsBody = dm[1]
      .replace(/<clipPath\b[\s\S]*?<\/clipPath>/gi, '')
      .replace(/<mask\b[\s\S]*?<\/mask>/gi, '')
      .replace(/<filter\b[\s\S]*?<\/filter>/gi, '');
    const idRe = /<(g|path|rect|circle|ellipse|text|image|symbol)\b[^>]*\bid\s*=\s*["']([^"']+)["'][^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = idRe.exec(defsBody)) !== null) {
      const tag = m[1].toLowerCase();
      const markup = extractBalancedElement(defsBody, m.index, tag) || m[0];
      symbols.set(m[2], markup);
    }
  }

  let out = source;
  // Keep gradient definitions resolvable; drop non-gradient <defs> content and standalone <clipPath>/<mask>/<filter>
  for (const block of defsBlocks) {
    const keptDefs = (block.match(/<(linearGradient|radialGradient)\b[\s\S]*?<\/\1>/gi) || []).join('');
    out = out.replace(block, keptDefs ? `<defs>${keptDefs}</defs>` : '');
  }
  out = out
    .replace(/<clipPath\b[\s\S]*?<\/clipPath>/gi, '')
    .replace(/<mask\b[\s\S]*?<\/mask>/gi, '')
    .replace(/<filter\b[\s\S]*?<\/filter>/gi, '');

  const expandPass = (input: string, depth: number, activeStack: Set<string>): string => {
    if (depth >= maxDepth) {
      if (/<use\b/i.test(input)) {
        warnings.push(`Exceeded max <use> expansion depth (${maxDepth}); remaining <use> elements skipped.`);
      }
      return input.replace(/<use\b[^>]*?\/?>(?:\s*<\/use>)?/gi, '');
    }
    return input.replace(/<use\b([^>]*?)\/?>(?:\s*<\/use>)?/gi, (_full, rawAttrs: string) => {
      const attrs = parseRawAttrs(rawAttrs || '');
      if (attrs.filter) {
        return '';
      }
      const rawHref = (attrs.href || attrs['xlink:href'] || '').trim();
      if (!rawHref.startsWith('#')) {
        if (rawHref) {
          warnings.push(`Blocked external or unsupported <use href="${rawHref.slice(0, 80)}"> reference.`);
        }
        return '';
      }
      const ref = rawHref.slice(1);
      if (activeStack.has(ref)) {
        warnings.push(`Detected recursive <use href="#${ref}"> cycle; broken cleanly.`);
        return '';
      }
      const symbol = symbols.get(ref);
      if (!symbol) {
        return '';
      }
      const tx = Number(attrs.x || 0) || 0;
      const ty = Number(attrs.y || 0) || 0;
      const baseTransform = attrs.transform || '';
      const combinedTransform =
        tx || ty ? `${baseTransform ? `${baseTransform} ` : ''}translate(${tx} ${ty})` : baseTransform;
      const inherited = ['fill', 'stroke', 'opacity', 'font-family', 'font-size', 'font-weight', 'clip-path', 'style']
        .filter((k) => attrs[k] !== undefined)
        .map((k) => `${k}="${attrs[k]}"`)
        .join(' ');
      const transformAttr = combinedTransform ? ` transform="${combinedTransform}"` : '';
      const nextStack = new Set(activeStack);
      nextStack.add(ref);
      const expandedInner = expandPass(symbol, depth + 1, nextStack);
      return `<g${transformAttr}${inherited ? ` ${inherited}` : ''}>${expandedInner}</g>`;
    });
  };

  return expandPass(out, 0, new Set());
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

const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  blue: '#0000ff',
  green: '#008000',
  yellow: '#ffff00',
  transparent: 'none',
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
  if (lower === 'none' || lower === 'transparent') {
    return null;
  }
  if (NAMED[lower]) {
    return NAMED[lower];
  }
  return v;
}

function parseUrlRef(raw?: string): string | undefined {
  if (!raw) {
    return undefined;
  }
  const m = /url\(\s*#([^)\s]+)\s*\)/i.exec(raw);
  return m ? m[1] : undefined;
}

function parseFontStack(raw?: string): string[] {
  if (!raw || !raw.trim()) {
    return ['Inter'];
  }
  const list = raw
    .split(',')
    .map((f) =>
      f
        .trim()
        .replace(/^["']|["']$/g, '')
        .trim()
    )
    .filter(Boolean);
  return list.length > 0 ? list : ['Inter'];
}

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

const INHERITABLE_PROPS = [
  'fill',
  'stroke',
  'stroke-width',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
  'letter-spacing',
  'visibility',
];

/**
 * Parse an SVG string into editable DesignNodes, nested SvgGroupRecords, explicit ClipPathDefinitions,
 * and authoritative Matrix2D transforms. Deterministic, zero-DOM, and resource-bounded.
 */
export function svgToDesignNodes(svg: string, options: SvgIngestOptions = {}): IngestedSvg {
  const {
    clean = true,
    idPrefix = 'svg',
    maxBytes = DEFAULT_MAX_BYTES,
    maxElements = DEFAULT_MAX_ELEMENTS,
    maxUseDepth = DEFAULT_MAX_USE_DEPTH,
    ...cleanOpts
  } = options;

  const warnings: string[] = [];

  if (typeof svg !== 'string' || !svg.trim()) {
    warnings.push('Empty SVG input.');
    return {
      nodes: [],
      groups: [],
      clipPaths: {},
      warnings,
      width: 512,
      height: 512,
      viewBox: { x: 0, y: 0, width: 512, height: 512 },
    };
  }

  if (svg.length > maxBytes) {
    warnings.push(`SVG input exceeded maxBytes limit (${svg.length} > ${maxBytes}); rejected for safety.`);
    return {
      nodes: [],
      groups: [],
      clipPaths: {},
      warnings,
      width: 512,
      height: 512,
      viewBox: { x: 0, y: 0, width: 512, height: 512 },
    };
  }

  // Strip comments and <script>/<foreignObject> blocks for security
  let cleaned = svg.replace(/<!--[\s\S]*?-->/g, '');
  if (/<script\b/i.test(cleaned)) {
    warnings.push('Stripped <script> tags from SVG input.');
    cleaned = cleaned.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  }
  if (/<foreignObject\b/i.test(cleaned)) {
    warnings.push('Stripped unsupported <foreignObject> block from SVG input.');
    cleaned = cleaned.replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '');
  }

  // Extract CSS rules and <clipPath> definitions before stripping <defs>
  const cssRules = parseStylesheetRules(cleaned);
  const clipPaths = extractClipPaths(cleaned);
  const source = inlineSvgUseReferences(cleaned, { maxDepth: maxUseDepth, warnings });

  // ---- canvas dimensions -------------------------------------------------
  const rootMatch = SVG_ROOT_RE.exec(source);
  const rootAttrs = rootMatch ? parseRawAttrs(rootMatch[0]) : {};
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

  const nodes: DesignNode[] = [];
  const groups: SvgGroupRecord[] = [];
  let counter = 0;
  let groupCounter = 0;

  interface Token {
    kind: 'gopen' | 'gclose' | 'el';
    tag?: string;
    rawAttrs?: Attrs;
    textContent?: string;
    index: number;
  }
  const tokens: Token[] = [];

  let gm: RegExpExecArray | null;
  GROUP_OPEN_RE.lastIndex = 0;
  while ((gm = GROUP_OPEN_RE.exec(source)) !== null) {
    tokens.push({ kind: 'gopen', tag: 'g', rawAttrs: parseRawAttrs(gm[1] || ''), index: gm.index });
  }
  let cm: RegExpExecArray | null;
  const closeRe = new RegExp(GROUP_CLOSE_RE.source, 'gi');
  while ((cm = closeRe.exec(source)) !== null) {
    tokens.push({ kind: 'gclose', index: cm.index });
  }
  let em: RegExpExecArray | null;
  ELEMENT_RE.lastIndex = 0;
  while ((em = ELEMENT_RE.exec(source)) !== null) {
    tokens.push({ kind: 'el', tag: em[1].toLowerCase(), rawAttrs: parseRawAttrs(em[2] || ''), index: em.index });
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
      tokens.push({
        kind: 'el',
        tag: 'text',
        rawAttrs: parseRawAttrs(tm[1] || ''),
        textContent: plainText,
        index: tm.index,
      });
    }
  }
  tokens.sort((a, b) => a.index - b.index);

  interface GroupFrame {
    record: SvgGroupRecord | null;
    worldMatrix: Matrix2D;
    inherited: Attrs;
    opacity: number;
    blendMode?: string;
    clipPathRef?: string;
  }

  const stack: GroupFrame[] = [
    {
      record: null,
      worldMatrix: [...IDENTITY_MATRIX],
      inherited: {},
      opacity: 1,
    },
  ];

  let truncated = false;

  for (const tok of tokens) {
    if (tok.kind === 'gopen') {
      const parent = stack[stack.length - 1];
      const raw = tok.rawAttrs || {};
      const resolved = resolveCascadedAttrs('g', raw, parent.inherited, cssRules);
      const localMatrix = parseTransformToMatrix(resolved.transform);
      const transform = buildTransformMetadata(localMatrix, parent.worldMatrix);
      const localOpacity =
        resolved.opacity !== undefined && Number.isFinite(Number(resolved.opacity))
          ? Math.max(0, Math.min(1, Number(resolved.opacity)))
          : 1;
      const blendMode = resolved['mix-blend-mode'] || undefined;
      const clipPathRef = parseUrlRef(resolved['clip-path']);

      const nextInherited: Attrs = { ...parent.inherited };
      for (const prop of INHERITABLE_PROPS) {
        if (resolved[prop] !== undefined) {
          nextInherited[prop] = resolved[prop];
        }
      }

      const grpId = `${idPrefix}-g-${groupCounter++}`;
      const record: SvgGroupRecord = {
        id: grpId,
        svgId: raw.id || undefined,
        parentGroupId: parent.record ? parent.record.id : null,
        transform,
        opacity: localOpacity,
        ...(blendMode ? { blendMode } : {}),
        ...(clipPathRef ? { clipPathRef } : {}),
        childNodeIds: [],
        childGroupIds: [],
      };
      if (parent.record) {
        parent.record.childGroupIds.push(grpId);
      }
      groups.push(record);

      stack.push({
        record,
        worldMatrix: transform.worldMatrix,
        inherited: nextInherited,
        opacity: parent.opacity * localOpacity,
        blendMode: blendMode || parent.blendMode,
        clipPathRef: clipPathRef || parent.clipPathRef,
      });
      continue;
    }

    if (tok.kind === 'gclose') {
      if (stack.length > 1) {
        stack.pop();
      }
      continue;
    }

    if (nodes.length >= maxElements) {
      if (!truncated) {
        truncated = true;
        warnings.push(`SVG exceeded maxElements (${maxElements}); remaining elements truncated.`);
      }
      continue;
    }

    const parent = stack[stack.length - 1];
    const raw = tok.rawAttrs || {};
    const tag = tok.tag || 'path';
    const attrs = resolveCascadedAttrs(tag, raw, parent.inherited, cssRules);

    if (attrs.display === 'none' || attrs.visibility === 'hidden') {
      continue;
    }

    const localMatrix = parseTransformToMatrix(attrs.transform);
    const transform = buildTransformMetadata(localMatrix, parent.worldMatrix);
    const wm = transform.worldMatrix;

    const rawOpacity = attrs.opacity !== undefined ? Number(attrs.opacity) : undefined;
    const localOpacity =
      rawOpacity !== undefined && Number.isFinite(rawOpacity) ? Math.max(0, Math.min(1, rawOpacity)) : 1;
    const effectiveOpacity = parent.opacity * localOpacity;
    const blendMode = attrs['mix-blend-mode'] || parent.blendMode;
    const clipPathRef = parseUrlRef(attrs['clip-path']) || parent.clipPathRef;

    const stroke = normalizePaint(attrs, 'stroke');
    const strokeWidth = attrs['stroke-width'] !== undefined ? numAttr(attrs, 'stroke-width', 1) : undefined;

    const nodeId = `${idPrefix}-${counter++}`;
    const base: DesignNode = {
      id: nodeId,
      name: raw.id || raw.name || `${tag}-${counter}`,
      type: 'path',
      x: 0,
      y: 0,
      width,
      height,
      rotation: transform.rotationDeg || 0,
      opacity:
        effectiveOpacity < 1
          ? Math.round(effectiveOpacity * 1000) / 1000
          : rawOpacity !== undefined
            ? localOpacity
            : undefined,
      blendMode: blendMode || undefined,
      stroke: stroke || undefined,
      strokeWidth,
      fill: null,
      parentId: parent.record ? parent.record.id : null,
      transformMeta: transform,
      ...(clipPathRef ? { clipPathRef } : {}),
    };

    const gradRef = attrs.fill ? /url\(\s*#([^)\s]+)\s*\)/i.exec(attrs.fill) : null;
    if (gradRef && gradients[gradRef[1]]) {
      base.fill = gradients[gradRef[1]];
    } else if (attrs.fill !== undefined && (norm(attrs.fill) === 'none' || norm(attrs.fill) === 'transparent')) {
      base.fill = 'none';
    } else {
      base.fill = normalizePaint(attrs, 'fill') || '#000000';
    }

    if (tag === 'line') {
      const x1 = numAttr(attrs, 'x1', 0);
      const y1 = numAttr(attrs, 'y1', 0);
      const x2 = numAttr(attrs, 'x2', 0);
      const y2 = numAttr(attrs, 'y2', 0);
      if (x1 === x2 && y1 === y2) {
        continue;
      }
      const d = `M${x1} ${y1} L${x2} ${y2}`;
      const localBb = pathBBox(d);
      const worldBb = transformBBox(wm, localBb.x, localBb.y, Math.max(1, localBb.width), Math.max(1, localBb.height));
      base.type = 'path';
      base.pathData = d;
      base.isClosedPath = false;
      base.fill = 'none';
      base.stroke = base.stroke || '#000000';
      base.strokeWidth = base.strokeWidth ?? 1;
      base.x = worldBb.x;
      base.y = worldBb.y;
      base.width = Math.max(1, worldBb.width);
      base.height = Math.max(1, worldBb.height);
    } else if (tag === 'polygon' || tag === 'polyline') {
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
      if (tag === 'polygon') {
        d += ' Z';
      } else {
        base.fill = 'none';
      }
      const localBb = pathBBox(d);
      const worldBb = transformBBox(wm, localBb.x, localBb.y, Math.max(1, localBb.width), Math.max(1, localBb.height));
      base.type = 'path';
      base.pathData = d;
      base.isClosedPath = tag === 'polygon';
      base.x = worldBb.x;
      base.y = worldBb.y;
      base.width = Math.max(1, worldBb.width);
      base.height = Math.max(1, worldBb.height);
    } else if (tag === 'path') {
      const rawD = attrs.d || '';
      if (!rawD) {
        continue;
      }
      const localBb = pathBBox(rawD);
      const worldBb = transformBBox(wm, localBb.x, localBb.y, localBb.width, localBb.height);
      base.type = 'path';
      base.pathData = clean ? cleanPathData(rawD, cleanOpts) : rawD;
      base.isClosedPath = hasExplicitClosePath(rawD);
      base.x = worldBb.x;
      base.y = worldBb.y;
      base.width = worldBb.width;
      base.height = worldBb.height;
    } else if (tag === 'rect') {
      const x = numAttr(attrs, 'x', 0);
      const y = numAttr(attrs, 'y', 0);
      const w = numAttr(attrs, 'width', 0);
      const h = numAttr(attrs, 'height', 0);
      if (w <= 0 || h <= 0) {
        continue;
      }
      const worldBb = placeBoxInWorld(wm, transform, x, y, w, h);
      base.type = 'rect';
      base.x = worldBb.x;
      base.y = worldBb.y;
      base.width = worldBb.width;
      base.height = worldBb.height;
      const rx = numAttr(attrs, 'rx', 0);
      if (rx > 0) {
        base.cornerRadius = rx;
      }
    } else if (tag === 'circle' || tag === 'ellipse') {
      const cx = numAttr(attrs, 'cx', 0);
      const cy = numAttr(attrs, 'cy', 0);
      const rx = tag === 'circle' ? numAttr(attrs, 'r', 0) : numAttr(attrs, 'rx', 0);
      const ry = tag === 'circle' ? rx : numAttr(attrs, 'ry', 0);
      if (rx <= 0 || ry <= 0) {
        continue;
      }
      const worldBb = placeBoxInWorld(wm, transform, cx - rx, cy - ry, rx * 2, ry * 2);
      base.type = 'ellipse';
      base.x = worldBb.x;
      base.y = worldBb.y;
      base.width = worldBb.width;
      base.height = worldBb.height;
    } else if (tag === 'text' && tok.textContent) {
      const fontSize = Math.max(8, numAttr(attrs, 'font-size', 24));
      const x = numAttr(attrs, 'x', 0);
      const y = numAttr(attrs, 'y', fontSize);
      const anchor = (attrs['text-anchor'] || '').toLowerCase();
      const textAlign = anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left';
      const lines = tok.textContent.split('\n');
      const longestLine = lines.reduce((max, l) => Math.max(max, l.length), 1);
      const estWidth = Math.max(fontSize, Math.round(longestLine * fontSize * 0.58));
      const estHeight = Math.round(fontSize * 1.25 * lines.length);
      const localX = anchor === 'middle' ? x - estWidth / 2 : anchor === 'end' ? x - estWidth : x;
      const localY = Math.max(0, y - fontSize * 0.85);
      const worldBb = transformBBox(wm, localX, localY, estWidth, estHeight);
      const fontStack = parseFontStack(attrs['font-family']);

      base.type = 'text';
      base.text = tok.textContent;
      base.fontSize = Math.max(8, Math.round(fontSize * Math.abs(transform.scaleY ?? 1)));
      base.fontFamily = fontStack[0];
      base.fontFallbackStack = fontStack;
      base.fontWeight = attrs['font-weight'] || '400';
      base.fontStyle = attrs['font-style'] === 'italic' ? 'italic' : 'normal';
      base.letterSpacing = numAttr(attrs, 'letter-spacing', 0);
      base.textAlign = textAlign;
      base.x = worldBb.x;
      base.y = worldBb.y;
      base.width = Math.max(fontSize, worldBb.width);
      base.height = Math.max(fontSize, worldBb.height);
    } else if (tag === 'image') {
      const href = (attrs.href || attrs['xlink:href'] || '').trim();
      if (!isSafeImageHref(href)) {
        if (href) {
          warnings.push(`Blocked unsafe or unsupported <image href="${href.slice(0, 80)}">.`);
        }
        continue;
      }
      const x = numAttr(attrs, 'x', 0);
      const y = numAttr(attrs, 'y', 0);
      const w = numAttr(attrs, 'width', width);
      const h = numAttr(attrs, 'height', height);
      if (w <= 0 || h <= 0) {
        continue;
      }
      const worldBb = placeBoxInWorld(wm, transform, x, y, w, h);
      base.type = 'image';
      base.imageUrl = href;
      base.fill = null;
      base.x = worldBb.x;
      base.y = worldBb.y;
      base.width = worldBb.width;
      base.height = worldBb.height;
    } else {
      continue;
    }

    if (parent.record) {
      parent.record.childNodeIds.push(nodeId);
    }
    nodes.push(base);
  }

  return { nodes, groups, clipPaths, warnings, width, height, viewBox: vb };
}
