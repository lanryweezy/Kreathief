import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { NEW_YEAR_2027_TEMPLATES } from '../../data/newYear2027Templates';
import { STARTER_TEMPLATES } from '../../data/templates';
import { NEW_YEAR_2027_VECTOR_PACKS } from '../../constants/newYear2027VectorPack';
import { CORE_VECTOR_GRAPHIC_PACKS } from '../../constants/coreVectorGraphicPacks';
import { TEXTURE_DEFINITIONS } from '../../services/textureOverlayEngine';
import { TEMPLATE_COLOR_THEMES } from '../../data/templateColorThemes';
import { FRAME_LIBRARY } from '../../constants/frameLibrary';
import { MOTION_RECIPES, buildMotionRecipeLayers } from '../../services/motionRecipes';
import type { Layer } from '../../types';

describe('Happy New Year 2027 Creative Universe (50 Cutouts + 40 SVGs + Extra Assets + 20 Templates)', () => {
  it('verifies all 50 NB3 New Year 2027 cutouts are registered in nb3-studio-packs.json and exist on disk', () => {
    const catPath = path.resolve(process.cwd(), 'public/data/nb3-studio-packs.json');
    const catalog = JSON.parse(fs.readFileSync(catPath, 'utf-8'));
    const nyPack = catalog.packs.find((p: any) => p.id === 'nb3-newyear-2027-universe');
    expect(nyPack).toBeDefined();
    expect(nyPack.items).toHaveLength(50);

    const publicDir = path.resolve(process.cwd(), 'public');
    for (const item of nyPack.items) {
      const diskPath = path.join(publicDir, String(item.src).replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing NY 2027 cutout WebP on disk: ${item.src}`).toBe(true);
    }

    const type27Pack = catalog.packs.find((p: any) => p.id === 'nb3-2027-typography-styles');
    expect(type27Pack).toBeDefined();
    expect(type27Pack.items).toHaveLength(50);
    for (const item of type27Pack.items) {
      const diskPath = path.join(publicDir, String(item.src).replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing pure 2027 type cutout on disk: ${item.src}`).toBe(true);
    }
  });

  it('verifies all 40 scalable SVG 2027 vectors across 4 sub-packs are mounted in CORE_VECTOR_GRAPHIC_PACKS', () => {
    expect(NEW_YEAR_2027_VECTOR_PACKS).toHaveLength(4);
    const totalSvgs = NEW_YEAR_2027_VECTOR_PACKS.reduce((sum, p) => sum + p.items.length, 0);
    expect(totalSvgs).toBe(40);

    const coreIds = new Set(CORE_VECTOR_GRAPHIC_PACKS.map((p) => p.id));
    const seenAssetIds = new Set<string>();
    for (const pack of NEW_YEAR_2027_VECTOR_PACKS) {
      expect(coreIds.has(pack.id)).toBe(true);
      for (const item of pack.items) {
        expect(seenAssetIds.has(item.id), `Duplicate SVG ID: ${item.id}`).toBe(false);
        seenAssetIds.add(item.id);
        expect(item.svgData.trim().startsWith('<svg')).toBe(true);
        expect(item.svgData.trim().endsWith('</svg>')).toBe(true);
      }
    }
  });

  it('verifies additional 2027 studio assets: 4 procedural textures, 3 palettes, 2 frames & 2 motion recipes', () => {
    for (const texId of [
      'champagneGoldDust',
      'midnightConfettiBokeh',
      'artDecoGoldLines',
      'cobaltYellowHalftone2027',
    ]) {
      expect(TEXTURE_DEFINITIONS[texId], `Missing texture ${texId}`).toBeDefined();
      expect(TEXTURE_DEFINITIONS[texId].generateSvgUri()).toContain('data:image/svg+xml');
    }

    for (const themeId of ['ny27-artdeco-obsidian-gold', 'ny27-crossover-royal', 'ny27-pop-yellow-cobalt']) {
      expect(
        TEMPLATE_COLOR_THEMES.some((t) => t.id === themeId),
        `Missing color theme ${themeId}`
      ).toBe(true);
    }

    for (const frameId of ['frame-2027-artdeco-arch', 'frame-2027-starburst-badge']) {
      expect(
        FRAME_LIBRARY.some((f) => f.id === frameId),
        `Missing frame ${frameId}`
      ).toBe(true);
    }

    for (const recipeId of ['ny2027-midnight-countdown-drop', 'ny2027-pop-kinetic-reveal'] as const) {
      expect(MOTION_RECIPES.some((r) => r.id === recipeId)).toBe(true);
      const layers = buildMotionRecipeLayers(recipeId, 1080, 1080);
      expect(layers.length).toBeGreaterThanOrEqual(3);
      expect(layers.some((l) => l.type === 'text')).toBe(true);
    }
  });

  it('verifies all 20 native editable Happy New Year 2027 templates have live text, real on-disk assets & unique IDs', () => {
    expect(NEW_YEAR_2027_TEMPLATES).toHaveLength(20);
    const ids = new Set(NEW_YEAR_2027_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(20);

    const mountedIds = new Set(STARTER_TEMPLATES.map((t) => t.id));
    const publicDir = path.resolve(process.cwd(), 'public');
    let verifiedImages = 0;

    for (const tmpl of NEW_YEAR_2027_TEMPLATES) {
      expect(mountedIds.has(tmpl.id)).toBe(true);
      expect(tmpl.category).toBe('New Year 2027');

      const layers: Layer[] = tmpl.state.artboards?.[0]?.layers || tmpl.state.layers || [];
      const textCount = layers.filter((l) => l.type === 'text').length;
      expect(textCount, `Template ${tmpl.id} must have editable text layers`).toBeGreaterThanOrEqual(2);

      for (const l of layers) {
        if (l.type === 'image' && typeof (l as any).src === 'string') {
          const src: string = (l as any).src;
          expect(src.length, `Empty image src in ${tmpl.id}/${l.id}`).toBeGreaterThan(10);
          if (src.startsWith('/images/')) {
            const diskPath = path.join(publicDir, src.replace(/^\//, ''));
            expect(fs.existsSync(diskPath), `Missing image asset for ${tmpl.id}: ${src}`).toBe(true);
            verifiedImages += 1;
          }
        }
      }
    }

    expect(verifiedImages).toBeGreaterThanOrEqual(45);
  });
});
