import { describe, it, expect } from 'vitest';
import {
  encodeSvgDataUrl,
  parseEditableSvg,
  updateEditableSvg,
  extractSvgTextToEditableLayers,
} from '../../utils/editableSvgElement';
import {
  parseHexToRgb01,
  buildSurfaceTintMatrix,
  buildSurfaceHighlightColor,
  buildCustomGradientMapTables,
} from '../../utils/surfaceTint';
import { exportToSvg } from '../../services/exportService';

describe('Editable SVG elements & text effect color controls', () => {
  const sampleBadgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200">
    <rect x="10" y="10" width="280" height="180" rx="20" fill="#111111" stroke="#f59e0b" stroke-width="6" />
    <text x="150" y="95" text-anchor="middle" font-family="Space Grotesk" font-size="32" font-weight="900" fill="#f59e0b">LIMITED DROP</text>
    <text x="150" y="145" text-anchor="middle" font-family="Inter" font-size="18" font-weight="700" fill="#ffffff">LAGOS 2026</text>
  </svg>`;

  it('parses text slots and vector palette colors from an SVG element data URI', () => {
    const dataUri = encodeSvgDataUrl(sampleBadgeSvg);
    const info = parseEditableSvg(dataUri);

    expect(info.isSvg).toBe(true);
    expect(info.viewBox).toEqual({ x: 0, y: 0, width: 300, height: 200 });
    expect(info.textSlots).toHaveLength(2);
    expect(info.textSlots[0].text).toBe('LIMITED DROP');
    expect(info.textSlots[0].fill).toBe('#f59e0b');
    expect(info.textSlots[1].text).toBe('LAGOS 2026');
    expect(info.textSlots[1].fill).toBe('#ffffff');
    expect(info.paletteColors).toContain('#111111');
    expect(info.paletteColors).toContain('#f59e0b');
    expect(info.paletteColors).toContain('#ffffff');
  });

  it('updates SVG words, escapes XML safely, and recolors text and vector fills live', () => {
    const dataUri = encodeSvgDataUrl(sampleBadgeSvg);
    const nextUri = updateEditableSvg(dataUri, {
      textUpdates: { 0: 'VIP & GOLD', 1: 'ABUJA NIGHT' },
      textColorUpdates: { 1: '#10b981' },
      colorReplacements: { '#f59e0b': '#ef4444' },
    });

    const parsed = parseEditableSvg(nextUri);
    expect(parsed.textSlots[0].text).toBe('VIP & GOLD');
    expect(parsed.textSlots[0].fill).toBe('#ef4444');
    expect(parsed.textSlots[1].text).toBe('ABUJA NIGHT');
    expect(parsed.textSlots[1].fill).toBe('#10b981');
    expect(parsed.svgMarkup).toContain('VIP &amp; GOLD');
    expect(parsed.paletteColors).toContain('#ef4444');
    expect(parsed.paletteColors).not.toContain('#f59e0b');
  });

  it('converts SVG code words into live positioned TextLayers and strips text from artwork', () => {
    const dataUri = encodeSvgDataUrl(sampleBadgeSvg);
    const result = extractSvgTextToEditableLayers({
      id: 'badge-1',
      type: 'image',
      name: 'Promo Badge',
      src: dataUri,
      x: 100,
      y: 200,
      width: 300,
      height: 200,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    } as any);

    expect(result).not.toBeNull();
    expect(result!.textLayers).toHaveLength(2);
    expect(result!.textLayers[0].text).toBe('LIMITED DROP');
    expect(result!.textLayers[0].color).toBe('#f59e0b');
    expect(result!.textLayers[0].textAlign).toBe('center');
    expect(result!.textLayers[1].text).toBe('LAGOS 2026');

    const cleanedInfo = parseEditableSvg(result!.cleanedArtworkSrc);
    expect(cleanedInfo.isSvg).toBe(true);
    expect(cleanedInfo.textSlots).toHaveLength(0);
    expect(cleanedInfo.svgMarkup).toContain('<rect');
  });

  it('builds valid custom tint matrices and exports custom-tinted surface effects in SVG', () => {
    expect(parseHexToRgb01('#10B981')).toEqual({
      r: 16 / 255,
      g: 185 / 255,
      b: 129 / 255,
    });
    const matrix = buildSurfaceTintMatrix('#10B981');
    expect(matrix.trim().split(/\s+/)).toHaveLength(20);
    expect(buildSurfaceHighlightColor('#10B981')).toMatch(/^#[0-9a-f]{6}$/);
    const tables = buildCustomGradientMapTables('#10B981');
    expect(tables?.g.split(' ')).toHaveLength(4);

    const svg = exportToSvg(
      [
        {
          id: 'txt-chrome',
          type: 'text',
          text: 'KREATHIEF',
          x: 40,
          y: 40,
          width: 400,
          height: 100,
          fontSize: 72,
          fontFamily: 'Inter',
          color: '#10B981',
          surfaceEffect: {
            enabled: true,
            preset: 'liquid-chrome',
            intensity: 1.15,
            tintColor: '#10B981',
          },
        },
      ],
      true,
      500,
      200,
      '#000000'
    );

    expect(svg).toContain('filter="url(#filter-txt-chrome)"');
    expect(svg).toContain(matrix);
  });
});
