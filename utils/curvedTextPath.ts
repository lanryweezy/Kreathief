import type { TextLayer } from '../types';

export type CurvedTextMode = 'arc' | 'circle' | 'wave';

export interface CurvedTextGeometry {
  mode: CurvedTextMode;
  pathD: string;
  viewBox: string;
  startOffset: string;
}

/**
 * Determines whether a TextLayer should render via SVG <textPath> curved typography.
 * Activates automatically whenever `curve !== 0` OR warpStyle/transformType selects arc/circle/wave.
 */
export function resolveCurvedTextMode(
  layer: Pick<TextLayer, 'warpStyle' | 'curve' | 'transformType'>
): CurvedTextMode | null {
  const warp = layer.warpStyle;
  if (warp === 'arc' || warp === 'circle' || warp === 'wave') {
    return warp;
  }
  const transform = layer.transformType;
  if (transform === 'arch' || transform === 'arc') {
    return 'arc';
  }
  if (transform === 'circle') {
    return 'circle';
  }
  if (transform === 'wave') {
    return 'wave';
  }
  if (typeof layer.curve === 'number' && Math.abs(layer.curve) >= 1) {
    return 'arc';
  }
  return null;
}

/**
 * Generates clean, mathematically centered SVG path geometry for Arch (up/down),
 * Circular Seal / Badge, and Wave text-on-path rendering without clipping letters.
 */
export function buildCurvedTextGeometry(params: {
  width: number;
  fontSize: number;
  mode: CurvedTextMode;
  curve: number;
}): CurvedTextGeometry {
  const w = Math.max(80, params.width || 300);
  const fs = Math.max(10, params.fontSize || 40);
  const clampedCurve = Math.max(-100, Math.min(100, Number.isFinite(params.curve) ? params.curve : 45));
  const effectiveCurve = Math.abs(clampedCurve) < 1 ? 45 : clampedCurve;

  if (params.mode === 'circle') {
    // True circular badge / chest seal path centered inside the bounding box
    const minRadius = Math.max(fs * 1.15, w * 0.22);
    const maxRadius = Math.max(minRadius + 20, w * 0.65);
    const intensity = Math.min(1, Math.abs(effectiveCurve) / 100);
    const r = Math.round(maxRadius - intensity * (maxRadius - minRadius));
    const cx = w / 2;
    const padY = fs * 1.4;
    const vbH = Math.round(r * 2 + padY * 2);
    const cy = vbH / 2;

    // Non-degenerate 210-degree concentric arc (avoids 0.1px near-closed arc collapse in SVG engines).
    // Positive curve sweeps clockwise over 12 o'clock; negative sweeps counter-clockwise right-side-up under 6 o'clock.
    const dx = r * 0.9659258; // cos(15 deg)
    const dy = r * 0.258819; // sin(15 deg)
    const pathD =
      effectiveCurve >= 0
        ? `M ${(cx - dx).toFixed(1)} ${(cy + dy).toFixed(1)} A ${r} ${r} 0 1 1 ${(cx + dx).toFixed(1)} ${(cy + dy).toFixed(1)}`
        : `M ${(cx - dx).toFixed(1)} ${(cy - dy).toFixed(1)} A ${r} ${r} 0 1 0 ${(cx + dx).toFixed(1)} ${(cy - dy).toFixed(1)}`;

    return {
      mode: 'circle',
      pathD,
      viewBox: `0 0 ${Math.round(w)} ${vbH}`,
      startOffset: '50%',
    };
  }

  if (params.mode === 'wave') {
    const amp = (effectiveCurve / 100) * Math.max(48, fs * 1.4);
    const baseY = Math.round(Math.max(fs * 1.5, Math.abs(amp) + fs * 1.1));
    const vbH = Math.round(baseY * 2);
    const pathD = `M 8 ${baseY} Q ${(w * 0.25).toFixed(1)} ${(baseY - amp).toFixed(1)} ${(w * 0.5).toFixed(1)} ${baseY} T ${(w - 8).toFixed(1)} ${baseY}`;
    return {
      mode: 'wave',
      pathD,
      viewBox: `0 0 ${Math.round(w)} ${vbH}`,
      startOffset: '50%',
    };
  }

  // Default: Arch Up (positive curve) / Smile Arch Down (negative curve)
  const sag = (effectiveCurve / 100) * Math.max(70, w * 0.42);
  const baseY = Math.round(Math.max(fs * 1.4, Math.abs(sag) * 0.75 + fs * 1.15));
  const vbH = Math.round(baseY + Math.max(fs * 1.2, Math.abs(sag) * 0.75 + fs));
  const pathD = `M 8 ${baseY} Q ${(w / 2).toFixed(1)} ${(baseY - sag * 1.4).toFixed(1)} ${(w - 8).toFixed(1)} ${baseY}`;

  return {
    mode: 'arc',
    pathD,
    viewBox: `0 0 ${Math.round(w)} ${vbH}`,
    startOffset: '50%',
  };
}
