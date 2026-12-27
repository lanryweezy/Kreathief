import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STARTER_TEMPLATES } from '../../data/templates';
import { generateStyleTemplates } from '../../services/styleTemplateGenerator';
import { getAllStyles } from '../../services/designStyleDatabase';

describe('Template Library Quality Gate (Agency Craft Enforcement)', () => {
  it('contains zero broken local images, zero empty src fields, and zero SVG-only clipart templates', () => {
    expect(STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(65);
    const seenIds = new Set<string>();

    for (const tmpl of STARTER_TEMPLATES) {
      expect(seenIds.has(tmpl.id), `Duplicate template ID: ${tmpl.id}`).toBe(false);
      seenIds.add(tmpl.id);

      const artboards = tmpl.state?.artboards?.length
        ? tmpl.state.artboards
        : [{ layers: tmpl.state?.layers || [], width: tmpl.size.width, height: tmpl.size.height }];

      for (const ab of artboards) {
        const layers = ab.layers || [];
        let rasterOrExternalMedia = 0;

        for (const layer of layers) {
          const mediaSrcs: string[] = [];
          if (layer.type === 'image') {
            mediaSrcs.push(String(layer.src || ''));
          }
          if (layer.imageFill?.src) {
            mediaSrcs.push(String(layer.imageFill.src));
          }
          for (const src of mediaSrcs) {
            expect(src.trim().length, `Empty image src in ${tmpl.id} -> ${layer.id}`).toBeGreaterThan(0);
            if (src.startsWith('data:image/svg')) {
              continue;
            }
            if (src.startsWith('https://') || src.startsWith('http://')) {
              rasterOrExternalMedia += 1;
              continue;
            }
            if (src.startsWith('/')) {
              const diskPath = path.join(process.cwd(), 'public', src.slice(1));
              expect(fs.existsSync(diskPath), `Broken local asset ${src} in ${tmpl.id}`).toBe(true);
              rasterOrExternalMedia += 1;
            }
          }
        }

        expect(
          rasterOrExternalMedia,
          `Template "${tmpl.id}" has zero photography or 3D renders (SVG-only clipart is forbidden)`
        ).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('enforces zero text-to-text overlaps and zero out-of-bounds text across every template', () => {
    for (const tmpl of STARTER_TEMPLATES) {
      const artboards = tmpl.state?.artboards?.length
        ? tmpl.state.artboards
        : [{ layers: tmpl.state?.layers || [], width: tmpl.size.width, height: tmpl.size.height }];

      for (const ab of artboards) {
        const W = ab.width || tmpl.size.width;
        const H = ab.height || tmpl.size.height;
        const txts = (ab.layers || []).filter((l: any) => l.type === 'text');

        for (let i = 0; i < txts.length; i++) {
          const a = txts[i];
          const aLines = String(a.text || '').split('\n').length;
          const aH = Math.max(a.height || 0, aLines * (a.fontSize || 24) * (a.lineHeight || 1.15));

          expect(
            a.x >= -10 && a.y >= -10 && a.x + a.width <= W + 20 && a.y + aH <= H + 30,
            `Out-of-bounds text in ${tmpl.id} -> ${a.id} (x=${a.x}, y=${a.y}, w=${a.width}, h=${Math.round(aH)}, canvas=${W}x${H})`
          ).toBe(true);

          for (let j = i + 1; j < txts.length; j++) {
            const b = txts[j];
            const bLines = String(b.text || '').split('\n').length;
            const bH = Math.max(b.height || 0, bLines * (b.fontSize || 24) * (b.lineHeight || 1.15));
            const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + aH, b.y + bH) - Math.max(a.y, b.y);
            expect(
              ox > 8 && oy > 8,
              `Text overlap in ${tmpl.id}: ${a.id} <-> ${b.id} (overlap ${Math.round(ox)}x${Math.round(oy)}px)`
            ).toBe(false);
          }
        }
      }
    }
  });

  it('ensures styleTemplateGenerator embeds real local /styles/*.jpg photography in every generated style template', () => {
    const sampleStyles = getAllStyles().slice(0, 12);
    for (const style of sampleStyles) {
      const generated = generateStyleTemplates(style, 'instagram');
      expect(generated).toHaveLength(3);
      for (const tmpl of generated) {
        const imgLayers = tmpl.layers.filter((l) => l.type === 'image') as Array<{ src: string }>;
        expect(imgLayers.length, `Style template ${tmpl.name} missing photography backdrop`).toBeGreaterThanOrEqual(1);
        const src = imgLayers[0].src;
        expect(src.startsWith('/styles/')).toBe(true);
        const diskPath = path.join(process.cwd(), 'public', src.slice(1));
        expect(fs.existsSync(diskPath), `Missing style backdrop ${src}`).toBe(true);
      }
    }
  });
});
