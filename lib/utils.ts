// Mason: shared utilities extracted from duplicate implementations
// in canvasEngine.ts and exportService.ts. Single source of truth
// for color conversion and fill resolution.
import { surface } from './tokens';

/**
 * Convert a hex color to rgba string with alpha.
 * Used by canvas engine (shadow/glow) and export service (SVG filters).
 */
export function hexToRgba(hex: string, alpha: number): string {
  // Bolt: Optimized from RegExp to Number('0x' + str) + bitwise ops. Avoids slow regex execution during frequent canvas renders.
  const cleanHex = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex; // 35 is '#'
  if (cleanHex.length === 6) {
    const val = Number('0x' + cleanHex);
    if (!Number.isNaN(val)) {
      return `rgba(${(val >> 16) & 255}, ${(val >> 8) & 255}, ${val & 255}, ${alpha})`;
    }
  } else if (cleanHex.length === 3) {
    const val = Number('0x' + cleanHex);
    if (!Number.isNaN(val)) {
      return `rgba(${((val >> 8) & 15) * 17}, ${((val >> 4) & 15) * 17}, ${(val & 15) * 17}, ${alpha})`;
    }
  }
  return hex;
}

/**
 * Resolve a DesignNode's fill to a solid color string.
 * If fill is a string, returns it directly.
 * If fill is a GradientFill or null, returns the provided default.
 * Used in 14 places across the codebase — was previously copy-pasted.
 */
export function resolveFillColor(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fill: string | { type: string; stops: any[] } | null | undefined,
  fallback: string = surface[3]
): string {
  return typeof fill === 'string' ? fill : fallback;
}

/**
 * Compute WCAG relative luminance (0..1) for a 3-digit or 6-digit hex color.
 */
export function getHexRelativeLuminance(hex: string): number {
  const raw = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  const full = raw.length === 3 ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}` : raw;
  if (full.length !== 6) {
    return 0.5;
  }
  const channels = [0, 2, 4].map((offset) => {
    const v = parseInt(full.slice(offset, offset + 2), 16) / 255;
    if (!Number.isFinite(v)) {
      return 0.5;
    }
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Compute WCAG 2.1 contrast ratio between two hex colors, rounded to 2 decimals.
 */
export function getHexContrastRatio(hexA: string, hexB: string): number {
  const l1 = getHexRelativeLuminance(hexA);
  const l2 = getHexRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
