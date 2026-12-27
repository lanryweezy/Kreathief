import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getMockupById, getMockupsByCategory, MOCKUP_CATEGORIES } from '../../services/enhancedMockupsLibrary';
import {
  BRAND_KIT_10_PIECE_SLOTS,
  buildBatchSkuPackManifest,
  buildBrandKitColorwayPalette,
  buildSimReadyPackagingMockups,
  deleteCustomMockupPreset,
  evaluatePrintPreflight,
  loadCustomMockupPresets,
  LOOKBOOK_SCENE_PRESETS,
  parseMockupPresetsJson,
  sanitizeSkuSlug,
  saveCustomMockupPreset,
  serializeMockupPresetsJson,
} from '../../utils/mockupProSuite';
import {
  addPinCommentToClientProof,
  createClientProofRecord,
  loadClientProof,
  setClientProofDecision,
} from '../../utils/mockupClientProof';
import { MockupClientProofView } from '../../components/pages/MockupClientProofView';
import type { SimReady3DCatalog } from '../../services/simready3dCatalogService';

const SIMREADY_CATALOG_PATH = path.join(process.cwd(), 'public', 'data', 'nvidia-simready-3d-catalog.json');

describe('Pillar 2 — Mockup Studio #1 vs Placeit, Mockey & Dezo (Items 9-17)', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('Item 9: maps all 10 Brand Kit pieces (hoodie, tee, cap, tote, box, mug, iPhone, billboard, card, sticker) to real mockups', () => {
    expect(BRAND_KIT_10_PIECE_SLOTS.length).toBe(10);
    for (const slot of BRAND_KIT_10_PIECE_SLOTS) {
      const def = getMockupById(slot.mockupId);
      expect(def, `Missing mockup definition for ${slot.mockupId}`).toBeDefined();
      expect(def?.bg).toBeTruthy();
    }
    const labels = BRAND_KIT_10_PIECE_SLOTS.map((s) => s.label.toLowerCase()).join(' ');
    expect(labels).toContain('hoodie');
    expect(labels).toContain('tee');
    expect(labels).toContain('cap');
    expect(labels).toContain('tote');
    expect(labels).toContain('shipping box');
    expect(labels).toContain('mug');
    expect(labels).toContain('iphone');
    expect(labels).toContain('billboard');
    expect(labels).toContain('business card');
    expect(labels).toContain('sticker');
  });

  it('Item 10: provides verified UV-wrapped NVIDIA SimReady 3D Packaging blanks with perspective quad or cylindrical wrap', () => {
    expect(MOCKUP_CATEGORIES).toContain('SimReady 3D Packaging');
    const flagshipBlanks = getMockupsByCategory('SimReady 3D Packaging');
    expect(flagshipBlanks.length).toBeGreaterThanOrEqual(6);
    expect(
      flagshipBlanks.some((m) => m.defaultPlacement.useCornerPinning && Boolean(m.defaultPlacement.cornerTopLeft))
    ).toBe(true);
    expect(flagshipBlanks.some((m) => m.substrateType === 'cylindrical' && (m.cylindricalRadius || 0) > 0)).toBe(true);

    // Dynamic expansion from our 500-object SimReady catalog JSON
    const catalog = JSON.parse(fs.readFileSync(SIMREADY_CATALOG_PATH, 'utf8')) as SimReady3DCatalog;
    const dynamicBlanks = buildSimReadyPackagingMockups(catalog.objects, 12);
    expect(dynamicBlanks.length).toBe(12);
    expect(
      dynamicBlanks.every((m) => m.category === 'SimReady 3D Packaging' && m.description?.includes('CC-BY-4.0'))
    ).toBe(true);
  });

  it('Item 11: builds clean separate Shopify-ready SKU ZIP pack manifests for 10 uploaded graphic designs', () => {
    const skus = Array.from({ length: 10 }, (_, i) => ({
      id: `sku-${i + 1}`,
      name: `Drop Artwork #${i + 1} Final.png`,
      slug: sanitizeSkuSlug(`Drop Artwork #${i + 1} Final.png`, i),
      dataUrl: 'data:image/png;base64,AAAA',
      naturalWidth: 4000,
      naturalHeight: 4000,
    }));
    const manifest = buildBatchSkuPackManifest(skus, 'Heavyweight Boxy Hoodie — Flat-Lay');
    expect(manifest.length).toBe(10);
    expect(manifest[0].skuZipFilename).toBe('01-drop-artwork-1-final-heavyweight-boxy-hoodie-shopify-pack.zip');
    expect(manifest[9].skuZipFilename).toBe('10-drop-artwork-10-final-heavyweight-boxy-hoodie-shopify-pack.zip');
  });

  it('Item 13: provides print-locked AI Lookbook & On-Model editorial scene presets (Lagos, Concrete, Sunlit Cafe)', () => {
    expect(LOOKBOOK_SCENE_PRESETS.length).toBeGreaterThanOrEqual(5);
    const ids = LOOKBOOK_SCENE_PRESETS.map((p) => p.id);
    expect(ids).toContain('lagos-street-lookbook');
    expect(ids).toContain('minimalist-concrete-studio');
    expect(ids).toContain('sunlit-cafe-table');
    expect(ids).toContain('on-model-street-editorial');
  });

  it('Item 14: syncs ALL Brand Kit hex colors (beyond 4) with automatic luminance-based ink contrast pairing', () => {
    const sixBrandHexes = ['#0B0D14', '#F6F3EC', '#1E3A8A', '#D97706', '#10B981', '#EC4899'];
    const palette = buildBrandKitColorwayPalette(sixBrandHexes, 'Street Heart');
    expect(palette.length).toBe(6);
    expect(palette[0].hex).toBe('#0B0D14');
    expect(palette[0].recommendedInkHex).toBe('#FFFFFF'); // dark garment -> white ink
    expect(palette[1].hex).toBe('#F6F3EC');
    expect(palette[1].recommendedInkHex).toBe('#141416'); // light garment -> obsidian ink
  });

  it('Item 15: computes Print-Ready Preflight & 300 DPI warnings across DTF, Screen Print & Embroidery', () => {
    // 4000px artwork at 32% of 35" hoodie = 11.2" -> 357 DPI -> Print Ready
    const passReport = evaluatePrintPreflight({
      naturalWidth: 4000,
      naturalHeight: 4000,
      placementWidthPct: 32,
      substrateType: 'fabric',
      printFinish: 'dtg',
    });
    expect(passReport.status).toBe('pass');
    expect(passReport.effectiveDpi).toBeGreaterThanOrEqual(300);
    expect(passReport.requiresExportConfirmation).toBe(false);

    // 1000px artwork at 32% (11.2") -> ~89 DPI -> Low-Res Warning (<150 DPI)
    const failReport = evaluatePrintPreflight({
      naturalWidth: 1000,
      naturalHeight: 1000,
      placementWidthPct: 32,
      substrateType: 'fabric',
      printFinish: 'screen_print',
    });
    expect(failReport.status).toBe('fail');
    expect(failReport.effectiveDpi).toBeLessThan(150);
    expect(failReport.requiresExportConfirmation).toBe(true);
    expect(failReport.warnings.length).toBeGreaterThan(0);

    // Oversized embroidery warning when physical print width > 5.5"
    const embReport = evaluatePrintPreflight({
      naturalWidth: 3600,
      naturalHeight: 3600,
      placementWidthPct: 30,
      substrateType: 'fabric',
      printFinish: 'embroidery',
    });
    expect(embReport.printMethod).toBe('Embroidery');
    expect(embReport.warnings.some((w) => w.toLowerCase().includes('stitch count'))).toBe(true);
  });

  it('Item 16: generates zero-login Client Proof Link with Front/Back tabs, pinned comments, and production approval', () => {
    const { proof, sharePath } = createClientProofRecord({
      title: 'FW27 Heavyweight Hoodie Proof',
      brandName: 'Street Heart',
      specs: {
        productName: 'Heavyweight Boxy Hoodie',
        garmentColorHex: '#141416',
        fabricWash: 'heavy-cotton',
        printFinish: 'puff_print',
        dpiSummary: '357 DPI · Print Ready (DTF)',
      },
      views: [
        { id: 'front', label: 'Front View', imageUrl: 'data:image/png;base64,AAAA' },
        { id: 'back', label: 'Back View', imageUrl: 'data:image/png;base64,BBBB' },
        { id: 'sleeve', label: 'Sleeve Detail', imageUrl: 'data:image/png;base64,CCCC' },
      ],
    });

    expect(sharePath).toContain(`/mockup-proof?id=${proof.id}`);
    expect(loadClientProof(proof.id)?.views.length).toBe(3);

    // Render live Client Proof Route with zero auth
    render(
      <MemoryRouter initialEntries={[`/mockup-proof?id=${proof.id}`]}>
        <Routes>
          <Route path="/mockup-proof" element={<MockupClientProofView />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('mockup-client-proof-page')).toBeInTheDocument();
    expect(screen.getByText('FW27 Heavyweight Hoodie Proof')).toBeInTheDocument();

    // Switch to Back View, drop a pin comment, and approve without logging in
    fireEvent.click(screen.getByTestId('client-proof-view-tab-back'));
    fireEvent.change(screen.getByTestId('client-proof-reviewer-input'), { target: { value: 'Ada — Buyer' } });
    const stage = screen.getByTestId('client-proof-stage');
    stage.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 400,
        height: 400,
        right: 400,
        bottom: 400,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    fireEvent.click(stage, { clientX: 200, clientY: 160 });
    fireEvent.change(screen.getByTestId('client-proof-comment-input'), {
      target: { value: 'Raise back logo 1 inch higher.' },
    });
    fireEvent.click(screen.getByTestId('client-proof-submit-pin-btn'));

    expect(screen.getByText('Raise back logo 1 inch higher.')).toBeInTheDocument();
    expect(screen.getByTestId('client-proof-pin-1')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('client-proof-approve-btn'));
    expect(screen.getByTestId('client-proof-status-badge')).toHaveTextContent('Approved for Production');

    // Direct helper verification
    const updated = addPinCommentToClientProof(proof.id, {
      viewId: 'sleeve',
      xPct: 50,
      yPct: 50,
      author: 'Factory QA',
      text: 'Sleeve puff confirmed',
    });
    expect(updated?.comments.length).toBe(2);
    expect(setClientProofDecision(proof.id, 'changes_requested', 'QA')?.status).toBe('changes_requested');
  });

  it('Item 17: saves, reloads, exports, imports, and deletes full custom Mockup Presets (camera, lighting, wash & multi-zone)', () => {
    const savedList = saveCustomMockupPreset({
      name: 'Street Heart 450GSM Drop Rig',
      mockupId: 'streetwear_hoodie_flatlay',
      cameraTilt: { rotateX: 8, rotateY: -14, enabled: true },
      lightingPreset: 'moody',
      shadowIntensity: 1.5,
      reflectionIntensity: 0.2,
      lightingBrightness: 96,
      lightingContrast: 114,
      goboOverlay: 'window',
      fabricWash: 'acid-wash',
      substrateColor: '#141416',
      backdropMode: 'obsidian',
      customBackdropColor: '#101013',
      gradientPreset: 'violet',
      canvasAspect: '4:5',
      printFinish: 'puff_print',
      artworkTintColor: '#F3EAD8',
      allOverPattern: false,
      patternRepeatStyle: 'brick',
      artworkMaskShape: 'none',
      placement: {
        top: 40,
        left: 34,
        width: 30,
        rotate: 0,
        skewX: 0,
        skewY: 0,
        opacity: 0.94,
        blendMode: 'source-over',
      },
      secondaryPrintZone: {
        enabled: true,
        zoneId: 'right_sleeve',
        top: 60,
        left: 68,
        width: 10,
        rotate: -14,
        opacity: 0.92,
        finish: 'embroidery',
      },
    });

    expect(savedList.length).toBe(1);
    const reloaded = loadCustomMockupPresets();
    expect(reloaded[0].name).toBe('Street Heart 450GSM Drop Rig');
    expect(reloaded[0].fabricWash).toBe('acid-wash');
    expect(reloaded[0].cameraTilt.rotateY).toBe(-14);
    expect(reloaded[0].secondaryPrintZone.finish).toBe('embroidery');

    // JSON round-trip for agency preset sharing
    const exported = serializeMockupPresetsJson(reloaded);
    const parsed = parseMockupPresetsJson(exported);
    expect(parsed.length).toBe(1);
    expect(parsed[0].name).toBe('Street Heart 450GSM Drop Rig');

    const afterDelete = deleteCustomMockupPreset(reloaded[0].id);
    expect(afterDelete.length).toBe(0);
  });
});
