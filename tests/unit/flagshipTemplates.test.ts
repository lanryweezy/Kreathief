import { describe, it, expect } from 'vitest';
import { FLAGSHIP_STUDIO_TEMPLATES } from '../../data/flagshipTemplates';
import { STARTER_TEMPLATES, createProjectFromTemplate } from '../../data/templates';

describe('Flagship Studio Templates Collection', () => {
  it('prepends all 12 flagship templates to the top of STARTER_TEMPLATES', () => {
    expect(FLAGSHIP_STUDIO_TEMPLATES).toHaveLength(12);
    for (let i = 0; i < FLAGSHIP_STUDIO_TEMPLATES.length; i++) {
      expect(STARTER_TEMPLATES[i].id).toBe(FLAGSHIP_STUDIO_TEMPLATES[i].id);
    }
  });

  it('has valid non-empty image URLs, artboards, and unique IDs across all 12 flagship templates', () => {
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
});
