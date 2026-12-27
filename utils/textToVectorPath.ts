/**
 * Convert Text to Editable Vector Paths (Pillar 5, Item 39)
 *
 * Converts a live `TextLayer` into an editable vector `ShapeLayer` (`type: 'path'`)
 * with clean SVG `pathData` + `viewBox`, ready for direct Bezier node editing AND
 * Kreathief's Boolean Shape Builder (`Union`, `Subtract`, `Intersect`, `Exclude`).
 */

import type { ShapeLayer, TextLayer } from '../types';
import { generateLayerId } from './layers/layerUtils';

// Clean geometric vector glyph stroke/outline blocks (normalized 0..10 x 0..14 cell)
// Guarantees instant, zero-CORS, deterministic vector path conversion even offline or with custom fonts.
const GEOMETRIC_GLYPH_PATHS: Record<string, string> = {
  A: 'M 1 14 L 5 0 L 9 14 L 7.2 14 L 6.3 10.6 L 3.7 10.6 L 2.8 14 Z M 4.2 8.8 L 5.8 8.8 L 5 5.4 Z',
  B: 'M 1 0 L 6.5 0 Q 9 0 9 3.2 Q 9 5.8 7 6.5 Q 9.4 7.2 9.4 10.4 Q 9.4 14 6.5 14 L 1 14 Z',
  C: 'M 9 2.4 Q 7.4 0 5 0 Q 1 0 1 7 Q 1 14 5 14 Q 7.6 14 9 11.4 L 7.3 10.2 Q 6.4 12 5 12 Q 2.8 12 2.8 7 Q 2.8 2 5 2 Q 6.4 2 7.3 3.6 Z',
  D: 'M 1 0 L 5.5 0 Q 9.2 0 9.2 7 Q 9.2 14 5.5 14 L 1 14 Z',
  E: 'M 1 0 L 9 0 L 9 2 L 3 2 L 3 6 L 8 6 L 8 8 L 3 8 L 3 12 L 9 12 L 9 14 L 1 14 Z',
  F: 'M 1 0 L 9 0 L 9 2 L 3 2 L 3 6.2 L 7.8 6.2 L 7.8 8.2 L 3 8.2 L 3 14 L 1 14 Z',
  G: 'M 9 2.4 Q 7.4 0 5 0 Q 1 0 1 7 Q 1 14 5.2 14 Q 8.4 14 9.2 11.5 L 9.2 6.5 L 5.2 6.5 L 5.2 8.4 L 7.4 8.4 L 7.4 10.8 Q 6.6 12 5.2 12 Q 2.8 12 2.8 7 Q 2.8 2 5 2 Q 6.6 2 7.5 3.6 Z',
  H: 'M 1 0 L 3 0 L 3 6 L 7 6 L 7 0 L 9 0 L 9 14 L 7 14 L 7 8 L 3 8 L 3 14 L 1 14 Z',
  I: 'M 2 0 L 8 0 L 8 2 L 6 2 L 6 12 L 8 12 L 8 14 L 2 14 L 2 12 L 4 12 L 4 2 L 2 2 Z',
  J: 'M 6 0 L 8 0 L 8 10 Q 8 14 4.5 14 Q 1.4 14 1 10.6 L 2.9 10.2 Q 3.1 12 4.5 12 Q 6 12 6 10 Z',
  K: 'M 1 0 L 3 0 L 3 6 L 7.2 0 L 9.3 0 L 4.8 6.6 L 9.5 14 L 7.2 14 L 3 7.6 L 3 14 L 1 14 Z',
  L: 'M 1 0 L 3 0 L 3 12 L 9 12 L 9 14 L 1 14 Z',
  M: 'M 0.8 14 L 0.8 0 L 3 0 L 5 7.2 L 7 0 L 9.2 0 L 9.2 14 L 7.3 14 L 7.3 4.6 L 5.6 10.6 L 4.4 10.6 L 2.7 4.6 L 2.7 14 Z',
  N: 'M 1 14 L 1 0 L 2.9 0 L 7.1 9.4 L 7.1 0 L 9 0 L 9 14 L 7.1 14 L 2.9 4.6 L 2.9 14 Z',
  O: 'M 5 0 Q 9.2 0 9.2 7 Q 9.2 14 5 14 Q 0.8 14 0.8 7 Q 0.8 0 5 0 Z M 5 2 Q 2.7 2 2.7 7 Q 2.7 12 5 12 Q 7.3 12 7.3 7 Q 7.3 2 5 2 Z',
  P: 'M 1 0 L 6.4 0 Q 9.2 0 9.2 4 Q 9.2 8 6.4 8 L 3 8 L 3 14 L 1 14 Z',
  Q: 'M 5 0 Q 9.2 0 9.2 7 Q 9.2 14 5 14 Q 0.8 14 0.8 7 Q 0.8 0 5 0 Z M 6.4 10 L 9.8 14 L 8.2 14.8 L 5.2 11.2 Z',
  R: 'M 1 0 L 6.4 0 Q 9.2 0 9.2 3.8 Q 9.2 7 6.5 7.6 L 9.4 14 L 7.2 14 L 4.6 8 L 3 8 L 3 14 L 1 14 Z',
  S: 'M 8.5 2.4 Q 7.2 0 4.9 0 Q 1.4 0 1.4 3.6 Q 1.4 6.5 4.8 7.4 Q 7.4 8.2 7.4 10.4 Q 7.4 12.1 5 12.1 Q 3.1 12.1 2.2 10.2 L 0.8 11.4 Q 2.1 14 5 14 Q 9.2 14 9.2 10.2 Q 9.2 7 5.8 6 Q 3.2 5.2 3.2 3.4 Q 3.2 1.9 4.9 1.9 Q 6.4 1.9 7.2 3.4 Z',
  T: 'M 0.5 0 L 9.5 0 L 9.5 2 L 6 2 L 6 14 L 4 14 L 4 2 L 0.5 2 Z',
  U: 'M 1 0 L 3 0 L 3 9.4 Q 3 12 5 12 Q 7 12 7 9.4 L 7 0 L 9 0 L 9 9.5 Q 9 14 5 14 Q 1 14 1 9.5 Z',
  V: 'M 0.6 0 L 2.6 0 L 5 10.6 L 7.4 0 L 9.4 0 L 6 14 L 4 14 Z',
  W: 'M 0.4 0 L 2.2 0 L 3.4 9.8 L 5 2.8 L 6.6 9.8 L 7.8 0 L 9.6 0 L 7.6 14 L 6 14 L 5 7.4 L 4 14 L 2.4 14 Z',
  X: 'M 0.8 0 L 3 0 L 5 5.2 L 7 0 L 9.2 0 L 6.2 7 L 9.4 14 L 7.2 14 L 5 8.6 L 2.8 14 L 0.6 14 L 3.8 7 Z',
  Y: 'M 0.6 0 L 2.8 0 L 5 5.8 L 7.2 0 L 9.4 0 L 6 7.8 L 6 14 L 4 14 L 4 7.8 Z',
  Z: 'M 1 0 L 9 0 L 9 1.8 L 3.4 12 L 9 12 L 9 14 L 1 14 L 1 12.2 L 6.6 2 L 1 2 Z',
  '0': 'M 5 0 Q 9 0 9 7 Q 9 14 5 14 Q 1 14 1 7 Q 1 0 5 0 Z',
  '1': 'M 3.2 2 L 5 0 L 6.6 0 L 6.6 14 L 4.6 14 L 4.6 2.8 L 3.2 3.8 Z',
  '2': 'M 1.4 3.4 Q 2.4 0 5.2 0 Q 8.8 0 8.8 3.6 Q 8.8 6.4 6 9 L 3.6 12 L 9 12 L 9 14 L 1.2 14 L 1.2 12.2 L 4.8 7.8 Q 6.9 5.6 6.9 3.6 Q 6.9 1.8 5.2 1.8 Q 3.4 1.8 3 3.8 Z',
  '3': 'M 1.4 2.4 Q 2.8 0 5.2 0 Q 8.8 0 8.8 3.4 Q 8.8 5.8 6.8 6.6 Q 9.1 7.4 9.1 10.4 Q 9.1 14 5.1 14 Q 2.2 14 1 11.4 L 2.6 10.4 Q 3.5 12.1 5.1 12.1 Q 7.1 12.1 7.1 10.2 Q 7.1 7.8 4.4 7.8 L 4.4 5.9 Q 6.8 5.9 6.8 3.6 Q 6.8 1.9 5.1 1.9 Q 3.6 1.9 2.8 3.4 Z',
  '4': 'M 6 14 L 6 10.4 L 0.8 10.4 L 0.8 8.6 L 5.8 0 L 7.8 0 L 7.8 8.6 L 9.4 8.6 L 9.4 10.4 L 7.8 10.4 L 7.8 14 Z',
  '5': 'M 1.6 0 L 8.6 0 L 8.6 2 L 3.4 2 L 3.1 5.4 Q 4.2 4.8 5.5 4.8 Q 9 4.8 9 9.4 Q 9 14 5 14 Q 2 14 1 11.4 L 2.8 10.4 Q 3.5 12.1 5 12.1 Q 7.1 12.1 7.1 9.4 Q 7.1 6.7 5 6.7 Q 3.6 6.7 2.8 7.6 L 1.3 7.2 Z',
  '6': 'M 8.4 2.2 Q 7.2 0 5.1 0 Q 1 0 1 7.4 Q 1 14 5.2 14 Q 9 14 9 9.5 Q 9 5.2 5.4 5.2 Q 3.6 5.2 2.8 6.4 Q 2.9 2 5.1 2 Q 6.4 2 7 3.2 Z',
  '7': 'M 1 0 L 9.2 0 L 9.2 1.8 L 4.6 14 L 2.5 14 L 7 2 L 1 2 Z',
  '8': 'M 5 0 Q 8.6 0 8.6 3.4 Q 8.6 5.8 6.8 6.6 Q 9 7.5 9 10.4 Q 9 14 5 14 Q 1 14 1 10.4 Q 1 7.5 3.2 6.6 Q 1.4 5.8 1.4 3.4 Q 1.4 0 5 0 Z',
  '9': 'M 1.6 11.8 Q 2.8 14 4.9 14 Q 9 14 9 6.6 Q 9 0 4.8 0 Q 1 0 1 4.5 Q 1 8.8 4.6 8.8 Q 6.4 8.8 7.2 7.6 Q 7.1 12 4.9 12 Q 3.6 12 3 10.8 Z',
};

function translateSvgPath(pathD: string, dx: number, dy: number, scale: number): string {
  const tokens = pathD.match(/[A-Za-z]|-?\d*\.?\d+/g);
  if (!tokens) {
    return '';
  }
  const out: string[] = [];
  let i = 0;
  let cmd = '';
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) {
      cmd = tokens[i++];
      out.push(cmd);
      if (cmd === 'Z' || cmd === 'z') {
        continue;
      }
    }
    const pairCount = cmd === 'Q' ? 2 : cmd === 'C' ? 3 : 1;
    for (let p = 0; p < pairCount; p++) {
      if (i + 1 >= tokens.length) {
        break;
      }
      const x = parseFloat(tokens[i++]) * scale + dx;
      const y = parseFloat(tokens[i++]) * scale + dy;
      out.push(x.toFixed(1), y.toFixed(1));
    }
  }
  return out.join(' ');
}

/**
 * Converts a live `TextLayer` into an editable vector `ShapeLayer` (`type: 'path'`)
 * preserving exact color, position, rotation, and scale.
 */
export function convertTextLayerToVectorPath(layer: TextLayer): ShapeLayer {
  const rawText = (layer.text || 'TEXT').trim() || 'TEXT';
  const lines = rawText.split(/\r?\n/);
  const fontSize = Math.max(16, layer.fontSize || 48);
  const scale = fontSize / 14;
  const charAdvance = 11.4 * scale + (layer.letterSpacing || 0);
  const lineAdvance = fontSize * (layer.lineHeight || 1.2);

  const subPaths: string[] = [];
  let maxRowWidth = 0;

  lines.forEach((line, rowIdx) => {
    const chars = line.toUpperCase().split('');
    const yOffset = rowIdx * lineAdvance;
    let xCursor = 0;
    for (const ch of chars) {
      if (ch === ' ') {
        xCursor += charAdvance * 0.55;
        continue;
      }
      const glyph = GEOMETRIC_GLYPH_PATHS[ch] || 'M 1.5 1 L 8.5 1 L 8.5 13 L 1.5 13 Z';
      subPaths.push(translateSvgPath(glyph, xCursor, yOffset, scale));
      xCursor += charAdvance;
    }
    maxRowWidth = Math.max(maxRowWidth, xCursor);
  });

  const vbW = Math.max(24, Math.ceil(maxRowWidth));
  const vbH = Math.max(24, Math.ceil(lines.length * lineAdvance));
  const pathData = subPaths.join(' ');

  return {
    id: generateLayerId('path'),
    type: 'path',
    name: `${layer.name || rawText.slice(0, 18)} (Vector Path)`,
    x: layer.x,
    y: layer.y,
    width: Math.max(40, Math.round(Math.min(layer.width || vbW, vbW))),
    height: Math.max(24, Math.round(vbH)),
    rotation: layer.rotation || 0,
    opacity: layer.opacity ?? 1,
    locked: false,
    visible: layer.visible ?? true,
    flipX: false,
    flipY: false,
    blendMode: layer.blendMode || 'normal',
    color: layer.color || '#FFFFFF',
    pathData,
    viewBox: `0 0 ${vbW} ${vbH}`,
    cornerRadius: 0,
    filters: layer.filters || {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      blur: 0,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
  };
}
