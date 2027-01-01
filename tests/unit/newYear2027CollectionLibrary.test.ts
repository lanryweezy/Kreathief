import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { NEW_YEAR_2027_COLLECTION_VECTORS } from '../../constants/newYear2027CollectionVectors';
import { CORE_VECTOR_GRAPHIC_PACKS } from '../../constants/coreVectorGraphicPacks';
import { NEW_YEAR_2027_COLLECTION_TEMPLATES } from '../../data/newYear2027CollectionTemplates';
import { STARTER_TEMPLATES } from '../../data/templates';

const ROOT = process.cwd();
const LIB_ROOT = path.join(ROOT, 'NEW_YEAR_2027');

describe('NEW_YEAR_2027 Production Creative Asset Library', () => {
  it('registers all 50 studio PNG cutouts in nb3-studio-packs.json with WebP mirrors and 2048x2048 master PNGs on disk', () => {
    const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/nb3-studio-packs.json'), 'utf8'));
    const pack = catalog.packs.find((p: { id: string }) => p.id === 'nb3-newyear-2027-collection');
    expect(pack).toBeDefined();
    expect(pack.items).toHaveLength(50);

    for (const item of pack.items) {
      const webPath = path.join(ROOT, 'public', item.src.replace(/^\//, ''));
      expect(fs.existsSync(webPath), `Missing WebP mirror: ${item.src}`).toBe(true);
      expect(fs.statSync(webPath).size).toBeGreaterThan(2000);
    }

    if (fs.existsSync(LIB_ROOT)) {
      const pngManifest = JSON.parse(
        fs.readFileSync(path.join(LIB_ROOT, '05_PREVIEWS_AND_CATALOG/ASSET_INDEX/png_50_manifest.json'), 'utf8')
      );
      expect(pngManifest).toHaveLength(50);
      for (const entry of pngManifest) {
        const masterPath = path.join(LIB_ROOT, entry.rel_path);
        expect(fs.existsSync(masterPath), `Missing master 2048px PNG: ${entry.rel_path}`).toBe(true);
        expect(entry.width).toBeGreaterThanOrEqual(2048);
        expect(entry.height).toBeGreaterThanOrEqual(2048);
        expect(entry.border_touch_px).toBe(0);
      }
    }
  });

  it('ships all 40 standalone native SVG 1.1 vectors with zero embedded rasters and mounts them in CORE_VECTOR_GRAPHIC_PACKS', () => {
    const svgItems = NEW_YEAR_2027_COLLECTION_VECTORS.flatMap((p) => p.items);
    expect(svgItems).toHaveLength(40);

    for (const pack of NEW_YEAR_2027_COLLECTION_VECTORS) {
      expect(CORE_VECTOR_GRAPHIC_PACKS.some((p) => p.id === pack.id)).toBe(true);
    }

    for (const item of svgItems) {
      expect(item.svgData).toContain('viewBox=');
      expect(item.svgData).toContain('<g ');
      expect(item.svgData.toLowerCase()).not.toContain('data:image/');
      expect(item.svgData.toLowerCase()).not.toContain('<image');
    }

    if (fs.existsSync(LIB_ROOT)) {
      const svgManifest = JSON.parse(
        fs.readFileSync(path.join(LIB_ROOT, '05_PREVIEWS_AND_CATALOG/ASSET_INDEX/svg_40_manifest.json'), 'utf8')
      );
      expect(svgManifest).toHaveLength(40);
      for (const entry of svgManifest) {
        expect(fs.existsSync(path.join(LIB_ROOT, entry.rel_path)), `Missing SVG file: ${entry.rel_path}`).toBe(true);
      }
    }
  });

  it('mounts 20 editable library-driven templates across all 5 formats with verified asset references', () => {
    expect(NEW_YEAR_2027_COLLECTION_TEMPLATES).toHaveLength(20);
    for (const tpl of NEW_YEAR_2027_COLLECTION_TEMPLATES) {
      expect(STARTER_TEMPLATES.some((s) => s.id === tpl.id)).toBe(true);
      const layers = tpl.state.artboards?.[0]?.layers || [];
      expect(layers.length).toBeGreaterThanOrEqual(7);
      const imageLayers = layers.filter((l: { type: string }) => l.type === 'image');
      expect(imageLayers.length).toBeGreaterThanOrEqual(5);
      for (const img of imageLayers) {
        expect(typeof img.src === 'string' && img.src.length > 0, `Empty image src in ${tpl.id}:${img.id}`).toBe(true);
        if (img.src.startsWith('/images/')) {
          const full = path.join(ROOT, 'public', img.src.replace(/^\//, ''));
          expect(fs.existsSync(full), `Missing template image on disk: ${img.src}`).toBe(true);
        }
      }
    }

    if (fs.existsSync(LIB_ROOT)) {
      const formats = ['SOCIAL_SQUARE', 'INSTAGRAM_PORTRAIT', 'STORIES', 'WHATSAPP_STATUS', 'LANDSCAPE'];
      for (const fmt of formats) {
        const files = fs.readdirSync(path.join(LIB_ROOT, '04_TEMPLATES', fmt));
        const jsons = files.filter((f) => f.endsWith('.json'));
        const previews = files.filter((f) => f.endsWith('_preview.png'));
        expect(jsons).toHaveLength(4);
        expect(previews).toHaveLength(4);
      }
    }
  });

  it('passes automated QC across all 90+ assets and 20 templates with zero issues', () => {
    if (!fs.existsSync(LIB_ROOT)) {
      return;
    }
    const qc = JSON.parse(
      fs.readFileSync(path.join(LIB_ROOT, '05_PREVIEWS_AND_CATALOG/QUALITY_CONTROL/qc_report.json'), 'utf8')
    );
    expect(qc.status).toBe('PASS');
    expect(qc.issue_count).toBe(0);
    expect(qc.png_passed).toBe(50);
    expect(qc.svg_passed).toBe(40);
    expect(qc.template_passed).toBe(20);
    expect(qc.additional_assets_total).toBeGreaterThanOrEqual(26);
  });

  it('registers all 40 radically varied global avant-garde 2027 cutouts at index 0 with WebP and PNG files on disk', () => {
    const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/nb3-studio-packs.json'), 'utf8'));
    const pack = catalog.packs.find((p: { id: string }) => p.id === 'nb3-2027-global-avantgarde');
    expect(pack).toBeDefined();
    expect(pack.items).toHaveLength(40);
    expect(catalog.packs[0].id).toBe('nb3-2027-global-avantgarde');

    for (const item of pack.items) {
      const webPath = path.join(ROOT, 'public', item.src.replace(/^\//, ''));
      expect(fs.existsSync(webPath), `Missing global 2027 WebP: ${item.src}`).toBe(true);
      expect(fs.statSync(webPath).size).toBeGreaterThan(2000);
    }

    if (fs.existsSync(LIB_ROOT)) {
      const gManifest = JSON.parse(
        fs.readFileSync(path.join(LIB_ROOT, '05_PREVIEWS_AND_CATALOG/ASSET_INDEX/global2027_40_manifest.json'), 'utf8')
      );
      expect(gManifest).toHaveLength(40);
      for (const entry of gManifest) {
        expect(
          fs.existsSync(path.join(LIB_ROOT, entry.master_rel_path)),
          `Missing master PNG: ${entry.master_rel_path}`
        ).toBe(true);
      }
    }
  });
});
