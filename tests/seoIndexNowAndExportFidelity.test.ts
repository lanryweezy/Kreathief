import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildPrerenderRoutes, renderSitemap } from '../seo/prerenderPlugin';
import { exportToSvg, hasHtml2CanvasUnsupportedFx, layerToDesignNode } from '../services/exportService';

describe('SEO Prerender, Sitemap & IndexNow Automation', () => {
  it('includes /tools/safe-zone-checker and key micro-tools in prerender routes and sitemap.xml', () => {
    const routes = buildPrerenderRoutes('2026-12-13');
    const paths = new Set(routes.map((r) => r.path));
    expect(paths.has('/tools/safe-zone-checker')).toBe(true);
    expect(paths.has('/tools/cmyk-print-pdf')).toBe(true);
    expect(paths.has('/tools')).toBe(true);

    const xml = renderSitemap(routes);
    expect(xml).toContain('https://www.kreathief.com/tools/safe-zone-checker');
    expect(xml).toContain('https://www.kreathief.com/tools/cmyk-print-pdf');
  });

  it('ships matching IndexNow verification key file in public/', () => {
    const keyFile = path.resolve(process.cwd(), 'public', 'kreathief-indexnow-2026.txt');
    expect(fs.existsSync(keyFile)).toBe(true);
    expect(fs.readFileSync(keyFile, 'utf8').trim()).toBe('kreathief-indexnow-2026');
  });
});

describe('Export Fidelity — Rhinestone, Chrome & Text-Gradient FX Preservation', () => {
  it('detects html2canvas-incompatible FX (rhinestone, chrome, active text gradient) and ignores plain or disabled layers', () => {
    expect(
      hasHtml2CanvasUnsupportedFx([
        { id: 't1', type: 'text', text: 'HELLO', color: '#ffffff', visible: true },
        {
          id: 't2',
          type: 'text',
          text: 'DISABLED GRAD',
          color: '#ffffff',
          gradient: { enabled: false, startColor: '#ff0000', endColor: '#0000ff', angle: 90 },
          visible: true,
        },
      ])
    ).toBe(false);

    expect(
      hasHtml2CanvasUnsupportedFx([
        {
          id: 'r1',
          type: 'text',
          text: 'BEDAZZLED',
          color: '#ffffff',
          surfaceEffect: { enabled: true, preset: 'rhinestone', intensity: 1 },
          visible: true,
        },
      ])
    ).toBe(true);

    expect(
      hasHtml2CanvasUnsupportedFx([
        {
          id: 'c1',
          type: 'text',
          text: 'GOLD CHROME',
          color: '#eab308',
          surfaceEffect: { enabled: true, preset: 'gold-chrome', intensity: 1.2 },
          visible: true,
        },
      ])
    ).toBe(true);

    expect(
      hasHtml2CanvasUnsupportedFx([
        {
          id: 'g1',
          type: 'text',
          text: 'GRADIENT TITLE',
          color: '#ffffff',
          gradient: { enabled: true, startColor: '#ec4899', endColor: '#38bdf8', angle: 45 },
          visible: true,
        },
      ])
    ).toBe(true);
  });

  it('preserves active text gradients, rhinestone filters, and chrome filters in SVG export while ignoring disabled gradients', () => {
    const disabledNode = layerToDesignNode({
      id: 'txt-plain',
      type: 'text',
      text: 'PLAIN',
      color: '#ffffff',
      gradient: { enabled: false, startColor: '#ff0000', endColor: '#00ff00', angle: 90 },
      x: 10,
      y: 10,
      width: 200,
      height: 60,
    });
    expect(disabledNode.fill).toBe('#ffffff');

    const fxSvg = exportToSvg(
      [
        layerToDesignNode({
          id: 'txt-rhine',
          type: 'text',
          text: 'GLAM 2027',
          color: '#ffffff',
          fontSize: 72,
          x: 40,
          y: 40,
          width: 400,
          height: 100,
          surfaceEffect: { enabled: true, preset: 'rhinestone', intensity: 1 },
        }),
        layerToDesignNode({
          id: 'txt-grad',
          type: 'text',
          text: 'AURORA',
          color: '#ffffff',
          fontSize: 64,
          x: 40,
          y: 180,
          width: 400,
          height: 90,
          gradient: { enabled: true, startColor: '#f43f5e', endColor: '#38bdf8', angle: 90 },
        }),
      ],
      '#09090b',
      600,
      400
    );

    expect(fxSvg).toContain('<filter id="filter-txt-rhine"');
    expect(fxSvg).toContain('filter="url(#filter-txt-rhine)"');
    expect(fxSvg).toContain('<linearGradient id="grad-txt-grad"');
    expect(fxSvg).toContain('fill="url(#grad-txt-grad)"');
  });
});
