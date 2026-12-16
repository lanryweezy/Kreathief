/**
 * Pure color-tinting utilities for SVG Surface Effects (Liquid Chrome, Gold Chrome,
 * Bubble Gloss, Rhinestone, Thermal, Acid Duotone, etc.).
 * Allows users to recolor any surface effect into any custom hex colorway while
 * preserving specular highlights and metallic contrast.
 */

export function parseHexToRgb01(hex?: string | null): { r: number; g: number; b: number } | null {
  if (!hex || typeof hex !== 'string') {
    return null;
  }
  const clean = hex.trim().replace(/^#/, '');
  let full = clean;
  if (clean.length === 3) {
    full = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return null;
  }
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
}

/**
 * Generates an SVG <feColorMatrix type="matrix"> string that tints a metallic/surface
 * effect toward the chosen hex color while preserving bright specular highlights.
 */
export function buildSurfaceTintMatrix(hex: string): string {
  const rgb = parseHexToRgb01(hex);
  if (!rgb) {
    return '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0';
  }
  // Keep specular crispness by blending 75% target hue gain + 25% highlight lift
  const rGain = (0.28 + rgb.r * 0.95).toFixed(3);
  const gGain = (0.28 + rgb.g * 0.95).toFixed(3);
  const bGain = (0.28 + rgb.b * 0.95).toFixed(3);
  const rOff = (rgb.r * 0.14).toFixed(3);
  const gOff = (rgb.g * 0.14).toFixed(3);
  const bOff = (rgb.b * 0.14).toFixed(3);

  return `${rGain} 0 0 0 ${rOff}  0 ${gGain} 0 0 ${gOff}  0 0 ${bGain} 0 ${bOff}  0 0 0 1 0`;
}

/**
 * Generates a bright highlight lighting color derived from the chosen tint hex.
 */
export function buildSurfaceHighlightColor(hex: string): string {
  const rgb = parseHexToRgb01(hex);
  if (!rgb) {
    return '#f8fafc';
  }
  const lift = (v: number) => Math.round(Math.min(255, (0.55 + v * 0.45) * 255));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(lift(rgb.r))}${toHex(lift(rgb.g))}${toHex(lift(rgb.b))}`;
}

/**
 * Builds a 4-stop tonal transfer table for gradient-map presets recolored to a custom tint.
 */
export function buildCustomGradientMapTables(hex: string): { r: string; g: string; b: string } | null {
  const rgb = parseHexToRgb01(hex);
  if (!rgb) {
    return null;
  }
  const stops = (c: number) =>
    [
      (c * 0.12).toFixed(2),
      (c * 0.55).toFixed(2),
      Math.min(1, c * 0.95 + 0.08).toFixed(2),
      Math.min(1, 0.72 + c * 0.28).toFixed(2),
    ].join(' ');

  return {
    r: stops(rgb.r),
    g: stops(rgb.g),
    b: stops(rgb.b),
  };
}
