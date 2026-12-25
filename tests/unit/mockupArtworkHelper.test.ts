import { describe, expect, it } from 'vitest';
import {
  buildBrandHeroStyle,
  buildColorwayZipFilenames,
  buildSampleStudioEmblemDataUrl,
  buildShopifyMultiVariantPackManifest,
  buildSmartLookName,
  buildTechPackSpecRows,
  clamp3dStudioTilt,
  clampSecondaryZonePosition,
  computeFramedCanvasSize,
  CURATED_STARTER_MOCKUP_LOOKS,
  deleteMockupLook,
  estimateRgbaMeanLuminance,
  FLAGSHIP_PRODUCT_DROP_IDS,
  formatEstimatedPrintInches,
  getContextualMockupControls,
  getFramedProductBoundsPct,
  getNextStudioRecipe,
  hasLowInkContrast,
  invertInkRgbaBuffer,
  knockOutWhiteRgbaBuffer,
  loadMockupSessionState,
  loadRecentMockupIds,
  loadSavedMockupLooks,
  MOCKUP_LIGHTING_PRESETS,
  MULTI_ZONE_COMBO_PRESETS,
  nextStudioGradientPreset,
  recordRecentMockupId,
  resolveMockupDownloadFormat,
  saveMockupLook,
  saveMockupSessionState,
  SECONDARY_FINISH_OPTIONS,
  SECONDARY_PRINT_ZONE_PRESETS,
  selectColorwayDropPalette,
  STUDIO_3D_ANGLE_PRESETS,
  tintArtworkRgbaBuffer,
  upsertSessionArtwork,
} from '../../utils/mockupArtworkHelper';

describe('Mockup Artwork Helper (White-BG Knockout, Lighting Presets, Sample Emblem)', () => {
  it('knocks out near-white JPEG background pixels while preserving dark & chromatic logo pixels', () => {
    // 4 RGBA pixels: pure white bg, off-white halo, gold accent (#F59E0B), dark ink (#141416)
    const input = new Uint8ClampedArray([
      255,
      255,
      255,
      255, // pure white -> alpha 0
      220,
      220,
      220,
      255, // soft edge halo -> feathered alpha
      245,
      158,
      11,
      255, // chromatic gold -> preserved at 255
      20,
      20,
      22,
      255, // dark ink -> preserved at 255
    ]);

    const out = knockOutWhiteRgbaBuffer(input, 232, 28);
    expect(out[3]).toBe(0);
    expect(out[7]).toBeGreaterThan(0);
    expect(out[7]).toBeLessThan(255);
    expect(out[11]).toBe(255);
    expect(out[15]).toBe(255);
  });

  it('provides 4 calibrated Studio Lighting Presets and a valid transparent SVG sample emblem', () => {
    expect(MOCKUP_LIGHTING_PRESETS.map((p) => p.id)).toEqual(['softbox', 'daylight', 'moody', 'glossy-rim']);
    for (const preset of MOCKUP_LIGHTING_PRESETS) {
      expect(preset.lightingBrightness).toBeGreaterThanOrEqual(80);
      expect(preset.lightingContrast).toBeGreaterThanOrEqual(90);
    }

    const sampleUrl = buildSampleStudioEmblemDataUrl();
    expect(sampleUrl.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(sampleUrl)).toContain('KREATHIEF');
  });

  it('inverts opaque ink pixels cleanly while preserving alpha=0 transparent pixels', () => {
    const input = new Uint8ClampedArray([
      15,
      15,
      15,
      255, // dark ink -> becomes light 240,240,240
      0,
      0,
      0,
      0, // transparent pixel -> untouched
    ]);
    const out = invertInkRgbaBuffer(input);
    expect(out[0]).toBe(240);
    expect(out[1]).toBe(240);
    expect(out[2]).toBe(240);
    expect(out[3]).toBe(255);
    expect(out[4]).toBe(0);
    expect(out[7]).toBe(0);
  });

  it('recolors opaque artwork pixels to any target ink hex while preserving transparency', () => {
    const input = new Uint8ClampedArray([
      20,
      40,
      180,
      255, // blue logo pixel
      0,
      0,
      0,
      0, // transparent bg pixel
    ]);
    const white = tintArtworkRgbaBuffer(input, '#FFFFFF');
    expect(white[0]).toBeGreaterThan(220);
    expect(white[1]).toBeGreaterThan(220);
    expect(white[2]).toBeGreaterThan(220);
    expect(white[3]).toBe(255);
    expect(white[7]).toBe(0);

    const gold = tintArtworkRgbaBuffer(input, '#D4AF37');
    expect(gold[0]).toBeGreaterThan(gold[2]);
    expect(gold[3]).toBe(255);
    expect(gold[7]).toBe(0);
  });

  it('builds a harmonious 1-click Brand Hero mockup style with contrasting ink and backdrop', () => {
    const darkBrand = buildBrandHeroStyle(['#111827', '#F59E0B'], true);
    expect(darkBrand).toEqual({
      substrateColor: '#111827',
      artworkTintColor: '#F59E0B',
      backdropMode: 'warm-sand',
    });

    const lightBrand = buildBrandHeroStyle(['#F8FAFC'], true);
    expect(lightBrand).toEqual({
      substrateColor: '#F8FAFC',
      artworkTintColor: '#141416',
      backdropMode: 'obsidian',
    });

    const nonRecolorable = buildBrandHeroStyle(['#2563EB'], false);
    expect(nonRecolorable?.substrateColor).toBe('');
    expect(buildBrandHeroStyle([], true)).toBeNull();
  });

  it('computes seamless framed studio dimensions for 1:1, 4:5, 9:16, and 16:9 exports', () => {
    expect(computeFramedCanvasSize(1000, 1000, '1:1')).toEqual({ width: 1000, height: 1000 });
    expect(computeFramedCanvasSize(1000, 1000, '4:5')).toEqual({ width: 1000, height: 1250 });
    expect(computeFramedCanvasSize(1000, 1000, '9:16')).toEqual({ width: 1000, height: 1778 });
    expect(computeFramedCanvasSize(1000, 1000, '16:9')).toEqual({ width: 1778, height: 1000 });

    expect(getFramedProductBoundsPct('1:1')).toEqual({ left: 0, top: 0, width: 100, height: 100 });
    expect(getFramedProductBoundsPct('4:5')).toEqual({ left: 0, top: 10, width: 100, height: 80 });
    expect(getFramedProductBoundsPct('9:16')).toEqual({ left: 0, top: 21.875, width: 100, height: 56.25 });
    expect(getFramedProductBoundsPct('16:9')).toEqual({ left: 21.875, top: 0, width: 56.25, height: 100 });
  });

  it('auto-names saved Studio Looks concisely from active backdrop, finish, AOP, and aspect', () => {
    expect(buildSmartLookName({ backdropMode: 'warm-sand', printFinish: 'gold_foil', canvasAspect: '1:1' })).toBe(
      'Sand · Gold Foil'
    );
    expect(
      buildSmartLookName({
        backdropMode: 'obsidian',
        printFinish: 'puff_print',
        allOverPattern: true,
        patternRepeatStyle: 'diagonal',
      })
    ).toBe('Dark · Diagonal AOP');
    expect(buildSmartLookName({ backdropMode: 'studio-mist', printFinish: 'auto', canvasAspect: '16:9' })).toBe(
      'Mist · 16:9'
    );
    expect(buildSmartLookName({ backdropMode: 'gradient', printFinish: 'auto', goboOverlay: 'palm' })).toBe(
      'Sunset · Palm'
    );
    expect(buildSmartLookName({ backdropMode: 'warm-sand', printFinish: 'auto', fabricWash: 'acid-wash' })).toBe(
      'Sand · Acid'
    );
    expect(buildSmartLookName({ backdropMode: 'original', printFinish: 'auto', fallbackIndex: 2 })).toBe('Look 3');

    // Auto-save studio session state round-trip
    saveMockupSessionState({
      activeMockupId: 'streetwear_quarterzip_flatlay',
      backdropMode: 'gradient',
      goboOverlay: 'blinds',
      canvasAspect: '4:5',
      exportFormat: 'webp',
      exportResolution: 1200,
    });
    expect(loadMockupSessionState()).toMatchObject({
      activeMockupId: 'streetwear_quarterzip_flatlay',
      backdropMode: 'gradient',
      goboOverlay: 'blinds',
      canvasAspect: '4:5',
      exportFormat: 'webp',
      exportResolution: 1200,
    });

    // Multi-zone presets & Factory Tech Pack spec rows
    expect(SECONDARY_PRINT_ZONE_PRESETS.map((z) => z.id)).toEqual([
      'neck_tag',
      'left_sleeve',
      'right_sleeve',
      'hem_patch',
    ]);
    const specRows = buildTechPackSpecRows({
      productName: 'Heavyweight Boxy Hoodie',
      garmentColorHex: '#141416',
      fabricWash: 'acid-wash',
      printFinish: 'puff_print',
      inkColorHex: '#D4AF37',
      primaryPlacement: { top: 44, left: 34, width: 32, rotate: 0, opacity: 0.94 },
      secondaryZoneLabel: 'R Sleeve',
      secondaryWidthPct: 10,
      secondaryFinish: 'embroidery',
    });
    expect(specRows.find((r) => r.label === 'FABRIC / WASH')?.value).toContain('Acid');
    expect(specRows.find((r) => r.label === 'PRINT METHOD')?.value).toContain('Puff');
    expect(specRows.find((r) => r.label === 'SECONDARY ZONE')?.value).toContain('R Sleeve');
    expect(specRows.find((r) => r.label === 'SECONDARY ZONE')?.value).toContain('Embroidery');

    // Multi-zone 1-click Pro Combos & independent 2nd finish options
    expect(MULTI_ZONE_COMBO_PRESETS.map((c) => c.id)).toEqual(['chest_sleeve', 'neck_center', 'chest_hem']);
    expect(SECONDARY_FINISH_OPTIONS.map((f) => f.id)).toContain('embroidery');
    expect(SECONDARY_FINISH_OPTIONS.map((f) => f.id)).toContain('puff_print');

    // Unified 1-click Multi-Variant Shopify ZIP Pack manifest (8 files for apparel, 4 for non-recolorable)
    const shopifyApparelPack = buildShopifyMultiVariantPackManifest(
      'Heavyweight Boxy Hoodie — Studio',
      'jpg',
      [
        { name: 'Jet Obsidian', hex: '#141416' },
        { name: 'Optic White', hex: '#F4F1EA' },
        { name: 'Washed Sage', hex: '#1F4037' },
        { name: 'Vintage Bone', hex: '#D8CBB8' },
      ],
      true
    );
    expect(shopifyApparelPack).toHaveLength(8);
    expect(shopifyApparelPack.map((e) => e.filename)).toEqual([
      '01-heavyweight-boxy-hoodie-shopify-main-1x1.jpg',
      '02-heavyweight-boxy-hoodie-instagram-feed-4x5.jpg',
      '03-heavyweight-boxy-hoodie-story-9x16.jpg',
      '04-heavyweight-boxy-hoodie-cutout-transparent.png',
      '05-heavyweight-boxy-hoodie-jet-obsidian.jpg',
      '06-heavyweight-boxy-hoodie-optic-white.jpg',
      '07-heavyweight-boxy-hoodie-washed-sage.jpg',
      '08-heavyweight-boxy-hoodie-vintage-bone.jpg',
    ]);
    expect(shopifyApparelPack[3].backdropModeOverride).toBe('transparent');
    expect(shopifyApparelPack[4].substrateColorOverride).toBe('#141416');

    const shopifyDevicePack = buildShopifyMultiVariantPackManifest('MacBook Pro', 'webp', [], false);
    expect(shopifyDevicePack).toHaveLength(4);
    expect(shopifyDevicePack[0].filename).toBe('01-macbook-pro-shopify-main-1x1.webp');
    expect(shopifyDevicePack[3].filename).toBe('04-macbook-pro-cutout-transparent.png');

    // Cycling Shots.so gradient studio presets
    expect(nextStudioGradientPreset('sunset')).toBe('ocean');
    expect(nextStudioGradientPreset('ocean')).toBe('sage');
    expect(nextStudioGradientPreset('sage')).toBe('violet');
    expect(nextStudioGradientPreset('violet')).toBe('sunset');

    // Direct 2nd-zone clamping + Shopify 4-colorway SKU ZIP naming
    expect(clampSecondaryZonePosition(-5, 110, 40)).toEqual({ left: 4, top: 92, width: 24 });
    expect(clampSecondaryZonePosition(68.44, 52.18, 12.26)).toEqual({ left: 68.4, top: 52.2, width: 12.3 });
    expect(
      buildColorwayZipFilenames(
        'Heavyweight Boxy Hoodie — Studio',
        [
          { name: 'Off-White', hex: '#F4F1EA' },
          { name: 'Charcoal', hex: '#2B2D30' },
        ],
        'webp'
      )
    ).toEqual(['01-heavyweight-boxy-hoodie-off-white.webp', '02-heavyweight-boxy-hoodie-charcoal.webp']);

    // Contextual Quick Controls adapt cleanly to Device vs Packaging vs Fabric
    const deviceControls = getContextualMockupControls('device');
    expect(deviceControls.placementPresets.map((p) => p.label)).toEqual([
      'Fit Screen',
      'Fill Screen',
      'Center App',
      'Inset',
    ]);
    expect(deviceControls.showSecondaryZone).toBe(false);
    expect(deviceControls.showAllOverPattern).toBe(false);
    expect(deviceControls.finishOrder).toEqual(['auto', 'glossy', 'screen_print', 'deboss']);

    const pkgControls = getContextualMockupControls('cylindrical');
    expect(pkgControls.placementPresets.map((p) => p.label)).toContain('Center Label');
    expect(pkgControls.showSecondaryZone).toBe(false);
    expect(pkgControls.showAllOverPattern).toBe(true);

    const printControls = getContextualMockupControls('paper');
    expect(printControls.placementPresets.map((p) => p.label)).toContain('Fit Frame');
    expect(printControls.placementPresets.map((p) => p.label)).toContain('Large Print');

    const fabricControls = getContextualMockupControls('fabric');
    expect(fabricControls.placementPresets.map((p) => p.label)).toContain('Left Chest');
    expect(fabricControls.showSecondaryZone).toBe(true);

    // 1-click product-aware Studio Look shuffler & multi-logo session switcher
    const firstFab = getNextStudioRecipe(0, 'fabric');
    const secondFab = getNextStudioRecipe(firstFab.nextIndex, 'fabric');
    expect(firstFab.recipe.name).not.toBe(secondFab.recipe.name);
    const firstDev = getNextStudioRecipe(0, 'device');
    expect(firstDev.recipe.canvasAspect).toBe('16:9');
    expect(firstDev.recipe.backdropMode).toBe('gradient');

    let logos = upsertSessionArtwork([], { name: 'Emblem', dataUrl: 'data:image/png;base64,AAA' });
    logos = upsertSessionArtwork(logos, { name: 'Wordmark', dataUrl: 'data:image/png;base64,BBB' });
    logos = upsertSessionArtwork(logos, { name: 'Emblem', dataUrl: 'data:image/png;base64,AAA' });
    expect(logos).toHaveLength(2);
    expect(logos[0].name).toBe('Emblem');

    // Interactive 3D Studio tilt clamping & angle presets
    expect(STUDIO_3D_ANGLE_PRESETS.map((p) => p.id)).toEqual(['hero-left', 'front', 'hero-right', 'flat-tilt']);
    expect(clamp3dStudioTilt(45, -60)).toEqual({ rotateX: 28, rotateY: -28 });
    expect(clamp3dStudioTilt(6.24, -18.12)).toEqual({ rotateX: 6.2, rotateY: -18.1 });

    // Export format resolution (WebP / PNG / JPG with transparent PNG auto-fallback)
    expect(resolveMockupDownloadFormat('webp', 'original', false)).toBe('webp');
    expect(resolveMockupDownloadFormat('jpg', 'transparent', false)).toBe('png');
    expect(resolveMockupDownloadFormat('webp', 'transparent', false)).toBe('webp');

    // Physical apparel print width estimation in inches
    expect(formatEstimatedPrintInches(32)).toBe('~11.2"');
    expect(formatEstimatedPrintInches(12)).toBe('~4.2"');
  });

  it('builds a deduplicated 4-colorway drop palette prioritizing active Brand Kit hex colors', () => {
    const withBrand = selectColorwayDropPalette(['#10B981', '#D4AF37', '#F4F1EA']);
    expect(withBrand).toHaveLength(4);
    expect(withBrand[0].hex).toBe('#10B981');
    expect(withBrand[1].hex).toBe('#D4AF37');
    expect(new Set(withBrand.map((c) => c.hex)).size).toBe(4);

    const defaultOnly = selectColorwayDropPalette([]);
    expect(defaultOnly).toHaveLength(4);
    expect(defaultOnly.map((c) => c.name)).toEqual(['Off-White', 'Charcoal', 'Forest', 'Sand']);
  });

  it('detects low-contrast ink on matching garment tones and respects dyed substrateColor', () => {
    // Pure white logo pixels (luma ~ 1.0)
    const whiteLogo = new Uint8ClampedArray([250, 250, 250, 255, 0, 0, 0, 0]);
    const whiteLum = estimateRgbaMeanLuminance(whiteLogo);
    expect(whiteLum).toBeGreaterThan(0.9);
    expect(hasLowInkContrast(whiteLum, 'light')).toBe(true);
    expect(hasLowInkContrast(whiteLum, 'dark')).toBe(false);
    // If light shirt is dyed Jet Black (#141416), white logo is high-contrast!
    expect(hasLowInkContrast(whiteLum, 'light', '#141416')).toBe(false);

    // Pure black logo pixels (luma ~ 0.05)
    const blackLogo = new Uint8ClampedArray([12, 12, 14, 255]);
    const blackLum = estimateRgbaMeanLuminance(blackLogo);
    expect(blackLum).toBeGreaterThan(0);
    expect(hasLowInkContrast(blackLum, 'dark')).toBe(true);
    expect(hasLowInkContrast(blackLum, 'light')).toBe(false);
  });

  it('saves, loads, deduplicates by name, and deletes reusable Studio Looks', () => {
    window.localStorage.clear();
    const afterSave = saveMockupLook({
      name: 'Drop Look 1',
      substrateColor: '#1F4037',
      backdropMode: 'warm-sand',
      printFinish: 'puff_print',
      lightingPreset: 'moody',
      shadowIntensity: 1.7,
      reflectionIntensity: 0.25,
      lightingBrightness: 92,
      lightingContrast: 118,
      allOverPattern: true,
      patternRepeatStyle: 'diagonal',
    });
    expect(afterSave).toHaveLength(1);
    expect(loadSavedMockupLooks()[0].backdropMode).toBe('warm-sand');
    expect(loadSavedMockupLooks()[0].allOverPattern).toBe(true);
    expect(loadSavedMockupLooks()[0].patternRepeatStyle).toBe('diagonal');

    const afterDelete = deleteMockupLook(afterSave[0].id);
    expect(afterDelete).toHaveLength(0);
    expect(FLAGSHIP_PRODUCT_DROP_IDS).toHaveLength(4);

    // Recent mockups deduplication & MRU ordering
    recordRecentMockupId('streetwear_hoodie_flatlay');
    recordRecentMockupId('streetwear_quarterzip_flatlay');
    const recent = recordRecentMockupId('streetwear_hoodie_flatlay');
    expect(recent).toEqual(['streetwear_hoodie_flatlay', 'streetwear_quarterzip_flatlay']);
    expect(loadRecentMockupIds()).toEqual(['streetwear_hoodie_flatlay', 'streetwear_quarterzip_flatlay']);

    expect(CURATED_STARTER_MOCKUP_LOOKS.map((l) => l.name)).toEqual(['Editorial', 'Luxury Foil', 'Couture AOP']);
    expect(CURATED_STARTER_MOCKUP_LOOKS[2].allOverPattern).toBe(true);
    expect(CURATED_STARTER_MOCKUP_LOOKS[2].patternRepeatStyle).toBe('diagonal');
  });
});
