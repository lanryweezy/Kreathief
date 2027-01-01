import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ALBUM_ART_TEMPLATES_2027 } from '../../data/albumArtTemplates2027';
import { STARTER_TEMPLATES } from '../../data/templates';
import {
  computeContrastRatio,
  runAutomaticAlbumCoverCheck,
  scaleLayersProportionallyForSquare,
} from '../../utils/albumCoverCheck';
import type { Layer } from '../../types';

describe('Album Art & Music Cover Studio (20 Templates + Automatic Cover Check)', () => {
  it('registers exactly 20 distinct 1080x1080 Album Art & Music templates in STARTER_TEMPLATES', () => {
    expect(ALBUM_ART_TEMPLATES_2027).toHaveLength(20);

    const ids = new Set(ALBUM_ART_TEMPLATES_2027.map((t) => t.id));
    expect(ids.size).toBe(20);

    const mountedIds = new Set(STARTER_TEMPLATES.map((t) => t.id));
    for (const tmpl of ALBUM_ART_TEMPLATES_2027) {
      expect(mountedIds.has(tmpl.id)).toBe(true);
      expect(tmpl.category).toBe('Album Art & Music');
      expect(tmpl.size.width).toBe(1080);
      expect(tmpl.size.height).toBe(1080);
    }
  });

  it('verifies every local WebP image referenced by all 20 album art templates exists on disk', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    let checkedImages = 0;

    for (const tmpl of ALBUM_ART_TEMPLATES_2027) {
      const layers: Layer[] = tmpl.state.artboards?.[0]?.layers || tmpl.state.layers || [];
      for (const layer of layers) {
        if (layer.type === 'image' && typeof (layer as any).src === 'string') {
          const src: string = (layer as any).src;
          if (src.startsWith('/images/')) {
            const diskPath = path.join(publicDir, src.replace(/^\//, ''));
            expect(fs.existsSync(diskPath), `Missing image asset for ${tmpl.id}: ${src}`).toBe(true);
            checkedImages += 1;
          }
        }
      }
    }

    expect(checkedImages).toBeGreaterThanOrEqual(35);
  });

  it('ensures all 20 album art templates pass the 4 automatic cover checks out of the box', () => {
    for (const tmpl of ALBUM_ART_TEMPLATES_2027) {
      const ab = tmpl.state.artboards?.[0];
      const layers: Layer[] = ab?.layers || tmpl.state.layers || [];
      const bg = ab?.backgroundColor || tmpl.state.canvasBackgroundColor || '#0A0A0C';
      const report = runAutomaticAlbumCoverCheck(layers, tmpl.size.width, tmpl.size.height, bg);

      expect(report.isRuleBased).toBe(true);
      expect(report.passCount, `Template ${tmpl.id} failed check(s): ${JSON.stringify(report.checks)}`).toBe(4);
      expect(report.hotspots.length).toBeGreaterThan(0);
    }
  });

  it('flags non-square ratio, low title contrast, tiny 64px headline, and missing focal anchor', () => {
    const weakLayers: Layer[] = [
      {
        id: 't1',
        type: 'text',
        name: 'Weak Title',
        text: 'WHISPER',
        x: 100,
        y: 100,
        width: 240,
        height: 40,
        fontSize: 28,
        fontFamily: 'Inter',
        fontWeight: '400',
        textAlign: 'left',
        color: '#222222',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as unknown as Layer,
    ];

    const report = runAutomaticAlbumCoverCheck(weakLayers, 1080, 1920, '#111111');
    expect(report.isSquare).toBe(false);
    expect(report.passCount).toBe(0);
    expect(report.checks.find((c) => c.id === 'aspect-ratio')?.status).toBe('warn');
    expect(report.checks.find((c) => c.id === 'title-contrast')?.status).toBe('warn');
    expect(report.checks.find((c) => c.id === 'thumbnail-scale')?.status).toBe('warn');
    expect(report.checks.find((c) => c.id === 'focal-anchor')?.status).toBe('warn');
    expect(computeContrastRatio('#FFFFFF', '#09090B')).toBeGreaterThan(18);
  });

  it('scales 1080x1080 album cover layers proportionally to 3000x3000 DSP spec', () => {
    const sample = ALBUM_ART_TEMPLATES_2027[0];
    const origLayers: Layer[] = sample.state.artboards?.[0]?.layers || [];
    const scaled = scaleLayersProportionallyForSquare(origLayers, 1080, 1080, 3000);

    expect(scaled).toHaveLength(origLayers.length);
    const origTitle = origLayers.find((l) => l.id === 'alb1_title') as any;
    const scaledTitle = scaled.find((l) => l.id === 'alb1_title') as any;
    const factor = 3000 / 1080;

    expect(scaledTitle.fontSize).toBe(Math.round(origTitle.fontSize * factor));
    expect(scaledTitle.x).toBe(Math.round(origTitle.x * factor));

    const dspReport = runAutomaticAlbumCoverCheck(scaled, 3000, 3000, '#09080A');
    expect(dspReport.isStreamingDspResolution).toBe(true);
    expect(dspReport.passCount).toBe(4);
  });
});
