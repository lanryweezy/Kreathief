/**
 * Bedazzled rhinestone surface effect.
 *
 * A single source of truth for the SVG filter primitives, shared by the live canvas
 * (LayerItems SurfaceEffectFilter) and SVG export (exportService renderEffectDefs) so both render
 * the same jewels. Works on any filled glyph or shape: the fill is tiled with faceted gems, the
 * gaps become a dark metal setting, and each stone gets a specular glint plus a soft sparkle halo.
 *
 *  - 'rhinestone':   stones take the layer's own fill color (pink text -> pink stones)
 *  - 'crystal-pave': clear diamond stones on a dark silver setting, regardless of fill
 */

export type RhinestoneVariant = 'rhinestone' | 'crystal-pave';

export function isRhinestonePreset(preset: unknown): preset is RhinestoneVariant {
  return preset === 'rhinestone' || preset === 'crystal-pave';
}

/** Default gem pitch for a text layer, proportional to the glyph size. */
export function defaultGemPitchForFontSize(fontSize: number | undefined): number {
  const size = Number.isFinite(fontSize) ? (fontSize as number) : 72;
  return Math.max(5, Math.min(28, Math.round(size * 0.09)));
}

export function clampGemPitch(scale: unknown): number {
  const n = typeof scale === 'number' && Number.isFinite(scale) ? scale : 10;
  return Math.max(4, Math.min(48, Math.round(n)));
}

/** One gem cell: faceted stone with table highlight on a transparent ground. */
export function buildGemTileSvg(cell: number, variant: RhinestoneVariant): string {
  const c = cell;
  const r = c * 0.44;
  const mid = c / 2;
  const stops =
    variant === 'crystal-pave'
      ? '<stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#dbeafe"/><stop offset="0.8" stop-color="#94a3b8"/><stop offset="1" stop-color="#475569"/>'
      : '<stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#e5e5e5"/><stop offset="0.82" stop-color="#8a8a8a"/><stop offset="1" stop-color="#3a3a3a"/>';
  const facet = (a: number) => {
    const x = mid + Math.cos(a) * r * 0.62;
    const y = mid + Math.sin(a) * r * 0.62;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  };
  const octagon = Array.from({ length: 8 }, (_, i) => facet((i * Math.PI) / 4 + Math.PI / 8)).join(' ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${c}" height="${c}" viewBox="0 0 ${c} ${c}">` +
    `<defs><radialGradient id="g" cx="0.36" cy="0.32" r="0.72">${stops}</radialGradient></defs>` +
    `<circle cx="${mid}" cy="${mid}" r="${r.toFixed(2)}" fill="url(#g)"/>` +
    `<polygon points="${octagon}" fill="#ffffff" fill-opacity="0.18" stroke="#ffffff" stroke-opacity="0.35" stroke-width="${(c * 0.03).toFixed(2)}"/>` +
    `<circle cx="${(mid - r * 0.32).toFixed(2)}" cy="${(mid - r * 0.36).toFixed(2)}" r="${(r * 0.2).toFixed(2)}" fill="#ffffff" fill-opacity="0.95"/>` +
    `</svg>`
  );
}

export function gemTileDataUri(cell: number, variant: RhinestoneVariant): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildGemTileSvg(cell, variant))}`;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/**
 * Filter primitive markup (no <filter> wrapper). Attribute names are SVG-native (kebab-case), so
 * the string is valid both inside exported SVG and when injected into a live <filter> element.
 */
export function buildRhinestoneFilterPrimitives(options: {
  variant: RhinestoneVariant;
  scale?: number;
  intensity?: number;
  prefix?: string;
}): string {
  const cell = clampGemPitch(options.scale);
  const intensity = Math.max(0.4, Math.min(1.6, options.intensity ?? 1));
  const p = options.prefix || 'rs';
  const href = escapeAttr(gemTileDataUri(cell, options.variant));

  const tile =
    `<feImage href="${href}" x="0" y="0" width="${cell}" height="${cell}" preserveAspectRatio="none" result="${p}Tile"/>` +
    `<feTile in="${p}Tile" result="${p}Field"/>` +
    `<feComposite in="${p}Field" in2="SourceAlpha" operator="in" result="${p}Gems"/>`;

  const setting =
    options.variant === 'crystal-pave'
      ? `<feFlood flood-color="#1f2329" result="${p}Metal"/><feComposite in="${p}Metal" in2="SourceAlpha" operator="in" result="${p}Setting"/>`
      : `<feComponentTransfer in="SourceGraphic" result="${p}Setting"><feFuncR type="linear" slope="0.3" intercept="0.02"/><feFuncG type="linear" slope="0.3" intercept="0.02"/><feFuncB type="linear" slope="0.3" intercept="0.03"/></feComponentTransfer>`;

  const stones =
    options.variant === 'crystal-pave'
      ? `<feColorMatrix in="${p}Gems" type="matrix" values="1.05 0 0 0 0.02  0 1.06 0 0 0.03  0 0 1.12 0 0.06  0 0 0 1 0" result="${p}Stones"/>`
      : `<feBlend in="${p}Gems" in2="SourceGraphic" mode="multiply" result="${p}Tinted"/>` +
        `<feComposite in="${p}Tinted" in2="${p}Gems" operator="in" result="${p}TintedGems"/>` +
        `<feComponentTransfer in="${p}TintedGems" result="${p}Stones"><feFuncR type="linear" slope="1.55" intercept="0.04"/><feFuncG type="linear" slope="1.55" intercept="0.04"/><feFuncB type="linear" slope="1.55" intercept="0.04"/></feComponentTransfer>`;

  const glint =
    `<feGaussianBlur in="${p}Gems" stdDeviation="${(cell * 0.06).toFixed(2)}" result="${p}Bump"/>` +
    `<feSpecularLighting in="${p}Bump" surfaceScale="${(2.5 * intensity).toFixed(2)}" specularConstant="${(1.1 * intensity).toFixed(2)}" specularExponent="28" lighting-color="#ffffff" result="${p}Spec"><feDistantLight azimuth="225" elevation="52"/></feSpecularLighting>` +
    `<feComposite in="${p}Spec" in2="${p}Gems" operator="in" result="${p}Glint"/>`;

  const assemble =
    `<feMerge result="${p}Jewels"><feMergeNode in="${p}Setting"/><feMergeNode in="${p}Stones"/><feMergeNode in="${p}Glint"/></feMerge>` +
    `<feDropShadow in="${p}Jewels" dx="0" dy="0" stdDeviation="${(cell * 0.35 * intensity).toFixed(2)}" flood-color="#ffffff" flood-opacity="${(0.28 * intensity).toFixed(2)}"/>`;

  return tile + setting + stones + glint + assemble;
}
