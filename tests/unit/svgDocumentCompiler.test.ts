import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileSvgToKreathiefLayers } from '../../services/svgDocumentCompiler';
import { inlineSvgUseReferences, svgToDesignNodes } from '../../utils/svgIngest';
import { getHexContrastRatio } from '../../services/designCompositionEngine';

// Real response captured from fal.run/google/nano-banana-3/svg-layering (base64 rasters trimmed).
const NB3_SVG = fs.readFileSync(path.resolve(__dirname, '../fixtures/nb3_svg_layering_sample.svg'), 'utf8');

describe('svgIngest: model-authored SVG structure', () => {
  it('inlines <use> references to <defs> content and skips filtered shadow clones', () => {
    const inlined = inlineSvgUseReferences(NB3_SVG);
    expect(inlined).not.toMatch(/<use\b/i);
    // Hero cutout is referenced twice (shadow clone + real); only the unfiltered one survives.
    const { nodes } = svgToDesignNodes(NB3_SVG, { clean: false });
    const images = nodes.filter((n) => n.type === 'image');
    expect(images).toHaveLength(2); // background plate + hero cutout
  });

  it('recovers headline text that lives in <defs> and inherits fill from <use>', () => {
    const { nodes } = svgToDesignNodes(NB3_SVG, { clean: false });
    const texts = nodes.filter((n) => n.type === 'text');
    const terra = texts.find((t) => t.text === 'TERRA');
    expect(terra).toBeDefined();
    expect(terra?.fill).toBe('#231D19');
    expect(terra?.fontSize).toBe(118);
    expect(texts.map((t) => t.text)).toEqual(
      expect.arrayContaining(['FORM', 'EXHIBITION NO. 04', 'AUTUMN ARCHIVE', 'KUNSTHALLE BASEL'])
    );
  });

  it('decodes XML entities and keeps fill="none" outlines transparent', () => {
    const { nodes } = svgToDesignNodes(NB3_SVG, { clean: false });
    expect(nodes.some((n) => n.text === 'CERAMIC OBJECTS & SPATIAL STUDIES')).toBe(true);
    const ring = nodes.find((n) => n.type === 'ellipse' && n.fill === 'none');
    expect(ring?.stroke).toBe('#A65D43');
  });

  it('converts <line> dividers into stroked paths', () => {
    const { nodes } = svgToDesignNodes(NB3_SVG, { clean: false });
    const lines = nodes.filter((n) => n.type === 'path' && /^M64 68 L836 68$/.test(String(n.pathData)));
    expect(lines).toHaveLength(1);
    expect(lines[0].stroke).toBe('#2C2520');
  });

  it('parses inline style declarations and multi-line tspans', () => {
    const svg = `<svg viewBox="0 0 400 400"><text x="10" y="40" style="fill:#ff0000;font-size:32px;font-family:'Playfair Display'"><tspan x="10">Line one</tspan><tspan x="10" dy="36">Line two</tspan></text></svg>`;
    const { nodes } = svgToDesignNodes(svg, { clean: false });
    expect(nodes[0].fill).toBe('#ff0000');
    expect(nodes[0].fontSize).toBe(32);
    expect(nodes[0].text).toBe('Line one\nLine two');
    expect(nodes[0].fontFamily).toBe('Playfair Display');
  });
});

describe('compileSvgToKreathiefLayers', () => {
  it('compiles the NB3 layered SVG into native editable Kreathief layers scaled to the artboard', () => {
    const { layers, stats } = compileSvgToKreathiefLayers(NB3_SVG, 1080, 1440);
    expect(stats.sourceViewBox).toEqual({ width: 900, height: 1200 });
    expect(stats.imageCount).toBe(2);
    expect(stats.textCount).toBeGreaterThanOrEqual(8);
    expect(stats.shapeCount).toBeGreaterThanOrEqual(5);

    const terra = layers.find((l) => l.type === 'text' && (l as any).text === 'TERRA') as any;
    expect(terra.fontSize).toBe(Math.round(118 * 1.2));
    expect(terra.fontFamily).toBe('Cormorant Garamond');

    const bg = layers.find((l) => l.type === 'image') as any;
    expect(bg.width).toBe(1080);
    expect(bg.height).toBe(1440);

    const ring = layers.find((l) => (l as any).type === 'circle' && (l as any).color === 'transparent') as any;
    expect(ring.stroke.color).toBe('#A65D43');
  });

  it('heals WCAG-failing text against the solid rect behind it, locally', () => {
    const svg = `<svg viewBox="0 0 400 400"><rect x="0" y="0" width="400" height="400" fill="#111111"/><text x="20" y="60" fill="#222222" font-size="20">Low contrast</text></svg>`;
    const { layers, stats } = compileSvgToKreathiefLayers(svg, 400, 400);
    const text = layers.find((l) => l.type === 'text') as any;
    expect(stats.wcagHealedCount).toBe(1);
    expect(getHexContrastRatio(text.color, '#111111')).toBeGreaterThanOrEqual(4.5);
  });
});
