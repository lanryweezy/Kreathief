import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { FLAGSHIP_STUDIO_TEMPLATES } from '../../data/flagshipTemplates';
import { STARTER_TEMPLATES, createProjectFromTemplate } from '../../data/templates';

describe('Flagship Studio Templates Collection', () => {
  it('includes all 5 flagship templates in STARTER_TEMPLATES', () => {
    expect(FLAGSHIP_STUDIO_TEMPLATES).toHaveLength(5);
    const starterIds = new Set(STARTER_TEMPLATES.map((t) => t.id));
    for (const tmpl of FLAGSHIP_STUDIO_TEMPLATES) {
      expect(starterIds.has(tmpl.id)).toBe(true);
    }
  });

  it('has valid non-empty image URLs, artboards, and unique IDs across all 5 flagship templates', () => {
    const seenIds = new Set<string>();

    for (const tmpl of FLAGSHIP_STUDIO_TEMPLATES) {
      expect(seenIds.has(tmpl.id)).toBe(false);
      seenIds.add(tmpl.id);
      expect(tmpl.state.artboards && tmpl.state.artboards.length).toBeGreaterThanOrEqual(1);

      for (const ab of tmpl.state.artboards || []) {
        expect(ab.layers.length).toBeGreaterThanOrEqual(3);
        for (const layer of ab.layers) {
          if (layer.type === 'image') {
            expect(typeof layer.src).toBe('string');
            expect(layer.src.length, `Empty image src in ${tmpl.id} -> ${layer.id}`).toBeGreaterThan(20);
            expect(
              layer.src.startsWith('data:image/svg+xml') ||
                layer.src.startsWith('https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/'),
              `Unexpected image src in ${tmpl.id} -> ${layer.id}: ${layer.src}`
            ).toBe(true);
          }
        }
      }

      const proj = createProjectFromTemplate(tmpl);
      expect(proj.id).toBeTruthy();
      expect(proj.name).toBe(tmpl.name);
      expect(proj.state.artboards?.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('includes a 3-slide multi-artboard E-Commerce Flash Sale Carousel', () => {
    const carousel = FLAGSHIP_STUDIO_TEMPLATES.find((t) => t.id === 'flagship_ecommerce_carousel_3slide');
    expect(carousel).toBeDefined();
    expect(carousel?.state.artboards).toHaveLength(3);
  });

  it('embeds real local editorial photography inside Smart Photo Clipping Frames and verifies every image exists on disk', () => {
    let frameCount = 0;
    for (const tmpl of FLAGSHIP_STUDIO_TEMPLATES) {
      for (const ab of tmpl.state.artboards || []) {
        for (const layer of ab.layers) {
          if (layer.isFrame && layer.imageFill?.src) {
            frameCount += 1;
            const localPath = path.join(process.cwd(), 'public', layer.imageFill.src.replace(/^\//, ''));
            expect(fs.existsSync(localPath), `Missing local photo ${localPath} in ${tmpl.id}`).toBe(true);
          }
        }
      }
    }
    expect(frameCount).toBeGreaterThanOrEqual(2);
  });
});
