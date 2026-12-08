import { describe, it, expect, beforeEach } from 'vitest';
import type { BrandKit, Layer, TextLayer } from '../../types';
import {
  adaptHeadlineLayoutForLength,
  applyPhase3CopyAndBrandIntelligence,
  calibrateToneOfVoice,
  clearPersistentTasteMemory,
  detectCulturalVisualContext,
  detectLanguageAndScript,
  distillPromptToAgencyCopy,
  enforceFactPreservationGuardrail,
  enforceScriptSafeTypography,
  extractBrandDnaFromInput,
  extractPromptFactChecklist,
  formatBrandKitApplicationExplanation,
  formatPhase3CopyBrandDirective,
  formatTasteMemoryDirective,
  generateCopyAbAlternatives,
  loadPersistentTasteMemory,
  recordTasteSignalFromPrompt,
  resolveOptInBrandKit,
  sanitizeRawPromptHeadlines,
} from '../../services/copyBrandIntelligenceEngine';
import { executeStudioTool } from '../../services/studioToolRegistry';

function makeText(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.name || overrides.id,
    x: 80,
    y: 120,
    width: 600,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fontSize: 48,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#ffffff',
    fontFamily: 'Fraunces',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.2,
    textTransform: 'none',
    ...overrides,
  };
}

describe('Phase 3: Copywriting, Cultural Intelligence & Brand Memory', () => {
  beforeEach(() => {
    clearPersistentTasteMemory();
  });

  it('1. Copy Distillation distills conversational prompts into agency copy and scrubs pasted prompt headlines', () => {
    const prompt = 'make a poster for my weekend sneaker sale in Lagos 40% off';
    const distilled = distillPromptToAgencyCopy(prompt);

    expect(distilled.wasConversationalPrompt).toBe(true);
    expect(distilled.eyebrow).toContain('LAGOS');
    expect(distilled.headline).toBe('STEP INTO THE ARCHIVE');
    expect(distilled.headline.toLowerCase()).not.toContain('make a poster');
    expect(distilled.cta).toContain('40% OFF');

    const badLayers: Layer[] = [
      makeText({
        id: 'h1',
        name: 'Headline',
        text: 'Make a poster for my weekend sneaker sale in Lagos',
        fontSize: 84,
      }),
    ];
    const sanitized = sanitizeRawPromptHeadlines(badLayers, prompt, distilled);
    expect(sanitized.replacedRawPrompt).toBe(true);
    expect((sanitized.layers[0] as TextLayer).text).toBe('STEP INTO THE ARCHIVE');
  });

  it('2. Tone-of-Voice Calibration matches cadence to luxury, QSR/promo, and SaaS/fintech', () => {
    const luxury = calibrateToneOfVoice('Bespoke oud perfume edition for Maison Noir');
    const promo = calibrateToneOfVoice('Weekend smash burger combo flash sale 50% off');
    const saas = calibrateToneOfVoice('B2B fintech payment API launch deck for modern teams');

    expect(luxury.category).toBe('luxury');
    expect(luxury.allowExclamation).toBe(false);
    expect(luxury.cadence).toContain('poetic');

    expect(promo.category).toBe('qsr_promo');
    expect(promo.allowExclamation).toBe(true);
    expect(promo.label.toLowerCase()).toContain('urgent');

    expect(saas.category).toBe('saas_fintech');
    expect(saas.label.toLowerCase()).toContain('benefit-led');
  });

  it('3. Strict Opt-In Brand Kit Reasoning never hijacks unselected kits and explains applied tokens', () => {
    const kits: BrandKit[] = [
      {
        id: 'kit_konga',
        name: 'Konga',
        colors: ['#ED017F', '#FFFFFF'],
        fonts: ['Montserrat', 'Inter'],
      },
      {
        id: 'kit_aurelia',
        name: 'Aurelia',
        colors: ['#D4AF37', '#0D0E12'],
        fonts: ['Playfair Display', 'Plus Jakarta Sans'],
      },
    ];

    // Unselected activeBrandKitId must return null (NEVER fall back to Konga)
    expect(resolveOptInBrandKit({ brandKits: kits, activeBrandKitId: null, useBrandInPrompts: true })).toBeNull();
    // Explicitly disabled toggle must return null
    expect(
      resolveOptInBrandKit({ brandKits: kits, activeBrandKitId: 'kit_aurelia', useBrandInPrompts: false })
    ).toBeNull();
    // Opted-in Brand Kit resolves and produces transparent reasoning explanation
    const active = resolveOptInBrandKit({ brandKits: kits, activeBrandKitId: 'kit_aurelia', useBrandInPrompts: true });
    expect(active?.id).toBe('kit_aurelia');

    const explanation = formatBrandKitApplicationExplanation(active);
    expect(explanation).toContain('Aurelia');
    expect(explanation).toContain('#D4AF37');
    expect(explanation).toContain('Playfair Display');
  });

  it('4. Persistent Taste Memory remembers style, background, and font preferences across turns', () => {
    recordTasteSignalFromPrompt('I prefer dark obsidian backgrounds, minimal Swiss grid layouts, and no script fonts');
    recordTasteSignalFromPrompt('Avoid neon accents', 'Swiss Typographic Grid');

    const loaded = loadPersistentTasteMemory();
    expect(loaded.backgroundPreference).toBe('dark');
    expect(loaded.preferredLayouts).toContain('Swiss minimal grid');
    expect(loaded.dislikedStyles.some((d) => /script/i.test(d))).toBe(true);
    expect(loaded.dislikedStyles.some((d) => /neon/i.test(d))).toBe(true);
    expect(loaded.approvedDirections).toContain('Swiss Typographic Grid');

    const directive = formatTasteMemoryDirective(loaded);
    expect(directive).toContain('dark obsidian');
    expect(directive).toContain('Swiss minimal grid');
    expect(directive).toContain('Dislikes script/cursive fonts');
  });

  it('5. Cultural & Regional Visual Fluency distinguishes Lagos, Japanese minimal, European luxury, and US SaaS', () => {
    const lagos = detectCulturalVisualContext('Detty December Afrobeats rooftop night in Victoria Island Lagos');
    const japan = detectCulturalVisualContext('Kyoto ceremonial matcha minimalist packaging');
    const euro = detectCulturalVisualContext('Milan haute couture atelier campaign');
    const usSaas = detectCulturalVisualContext('YC Series A developer cloud platform launch deck');

    expect(lagos.regionId).toBe('lagos-west-africa');
    expect(japan.regionId).toBe('japanese-minimal');
    expect(euro.regionId).toBe('european-luxury');
    expect(usSaas.regionId).toBe('us-saas-launch');
    expect(lagos.antiCliches.length).toBeGreaterThan(0);
    expect(japan.visualCues.some((c) => /Ma/i.test(c))).toBe(true);
  });

  it('6. Multi-Language & Script-Safe Typography upgrades fonts for Arabic RTL, Yoruba subdots, and French/Spanish refit', () => {
    // Arabic RTL
    const arLayers: Layer[] = [
      makeText({
        id: 'ar_1',
        text: 'مجموعة العطور الفاخرة الجديدة',
        fontFamily: 'Bebas Neue',
        textAlign: 'left',
        fontSize: 64,
      }),
    ];
    const arRes = enforceScriptSafeTypography(arLayers, { width: 1080, height: 1080 }, 'Translate poster to Arabic');
    expect(arRes.profile.language).toBe('ar');
    expect(arRes.profile.direction).toBe('rtl');
    expect((arRes.layers[0] as TextLayer).fontFamily).toBe('Cairo');
    expect((arRes.layers[0] as TextLayer).textAlign).toBe('right');

    // Yoruba diacritics & subdots
    const yoLayers: Layer[] = [
      makeText({ id: 'yo_1', text: 'Ẹ káàbọ̀ sí ọjà ìgbàlódé Èkó', fontFamily: 'Bebas Neue', fontSize: 56 }),
    ];
    const yoRes = enforceScriptSafeTypography(yoLayers, { width: 1080, height: 1080 }, 'Design in Yoruba');
    expect(yoRes.profile.language).toBe('yo');
    expect((yoRes.layers[0] as TextLayer).fontFamily).toBe('Plus Jakarta Sans');

    // French translation expansion refit
    const frLayers: Layer[] = [
      makeText({
        id: 'fr_1',
        text: 'Nouvelle Collection Édition Limitée — Livraison Gratuite à Paris',
        fontFamily: 'Bebas Neue',
        width: 320,
        height: 70,
        fontSize: 48,
      }),
    ];
    const frRes = enforceScriptSafeTypography(frLayers, { width: 1080, height: 1080 }, 'Create this poster in French');
    const frOut = frRes.layers[0] as TextLayer;
    expect(frRes.profile.language).toBe('fr');
    expect(frOut.fontFamily).toBe('Fraunces');
    expect(frOut.width).toBeGreaterThan(320);
    expect(frOut.height).toBeGreaterThan(70);

    // Pidgin detection
    expect(detectLanguageAndScript('Design sharp sharp suya promo in Pidgin, no dull').language).toBe('pcm');
  });

  it('7. Auto-Extract Brand DNA infers temporary Brand Kit from uploaded logo pixels or URL', async () => {
    // Synthetic logo buffer: deep navy ground with vivid gold emblem
    const logoPixels = new Uint8ClampedArray(32 * 32 * 4);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const idx = (y * 32 + x) * 4;
        const isEmblem = x >= 10 && x < 22 && y >= 10 && y < 22;
        logoPixels[idx] = isEmblem ? 225 : 14;
        logoPixels[idx + 1] = isEmblem ? 175 : 22;
        logoPixels[idx + 2] = isEmblem ? 55 : 46;
        logoPixels[idx + 3] = 255;
      }
    }

    const fromLogo = extractBrandDnaFromInput({
      brandName: 'Solstice Watches',
      brandDescription: 'Luxury Swiss timepiece studio',
      logoPixels,
      logoWidth: 32,
      logoHeight: 32,
    });
    expect(fromLogo.temporary).toBe(true);
    expect(fromLogo.source).toBe('logo');
    expect(fromLogo.brandKit.colors).toHaveLength(4);
    expect(fromLogo.brandKit.fonts.length).toBeGreaterThanOrEqual(2);
    expect(fromLogo.tone.category).toBe('luxury');

    const fromUrl = await executeStudioTool('extract_brand_dna', {
      url: 'https://paystack.com',
      brandDescription: 'Modern African fintech payment API for online businesses',
    });
    expect(fromUrl.success).toBe(true);
    expect(fromUrl.data?.temporary).toBe(true);
    expect(fromUrl.data?.brandKit?.name).toBe('Paystack');
  });

  it('8. Fact-Preservation Guardrail verifies 100% of prompt facts and strips hallucinated phones/URLs', () => {
    const prompt =
      'Weekend sneaker pop-up at Landmark Centre on Dec 20, 40% off, tickets ₦15,000, call +234 803 555 0199 or visit kicksarchive.ng @kicksarchive';
    const checklist = extractPromptFactChecklist(prompt);
    expect(checklist.some((f) => f.kind === 'price' && f.value.includes('15,000'))).toBe(true);
    expect(checklist.some((f) => f.kind === 'discount' && /40%/i.test(f.value))).toBe(true);
    expect(checklist.some((f) => f.kind === 'date' && /Dec 20/i.test(f.value))).toBe(true);
    expect(checklist.some((f) => f.kind === 'phone')).toBe(true);
    expect(checklist.some((f) => f.kind === 'url' && f.value.includes('kicksarchive.ng'))).toBe(true);
    expect(checklist.some((f) => f.kind === 'handle' && f.value === '@kicksarchive')).toBe(true);

    const flawedLayers: Layer[] = [
      makeText({ id: 'h1', name: 'Headline', text: 'STEP INTO THE ARCHIVE', fontSize: 100 }),
      makeText({
        id: 'footer',
        name: 'Footer Details',
        text: 'Dec 20 · Call +1 555 999 0000 · www.fake-hallucinated-site.com',
        fontSize: 18,
      }),
    ];

    const guarded = enforceFactPreservationGuardrail(flawedLayers, prompt);
    const footerText = (guarded.layers.find((l) => l.id === 'footer') as TextLayer).text;

    // Hallucinated phone & fake website must be stripped
    expect(footerText).not.toContain('555 999 0000');
    expect(footerText).not.toContain('fake-hallucinated-site.com');
    expect(guarded.hallucinationsRemoved.length).toBe(2);

    // All user facts must now be present
    expect(footerText).toContain('₦15,000');
    expect(footerText).toContain('kicksarchive.ng');
    expect(footerText).toContain('+234 803 555 0199');
    expect(footerText).toContain('@kicksarchive');
    expect(guarded.verifiedCount).toBe(guarded.checklist.length);
  });

  it('9. Smart Headline Length Adaptation uses 120px+ giant poster scale for 2-4 words and structured lockups for 10-word headlines', () => {
    const shortRes = adaptHeadlineLayoutForLength(
      [makeText({ id: 'h1', name: 'Headline', text: 'VELVET OUD', fontSize: 64 })],
      { width: 1080, height: 1080 }
    );
    expect(shortRes.mode).toBe('giant-poster');
    expect(shortRes.appliedFontSize).toBeGreaterThanOrEqual(120);

    const longRes = adaptHeadlineLayoutForLength(
      [
        makeText({
          id: 'h2',
          name: 'Headline',
          text: 'Experience The Next Generation Of Autonomous Design Intelligence For Modern Creative Teams',
          fontSize: 120,
        }),
      ],
      { width: 1080, height: 1080 }
    );
    expect(longRes.mode).toBe('structured-lockup');
    expect(longRes.appliedFontSize).toBeLessThanOrEqual(58);
    expect((longRes.layers[0] as TextLayer).height).toBeGreaterThan(120);
  });

  it('10. Copy A/B Alternative Suggestions generates 3 1-click chips (Bolder, More Luxury, Shorter)', () => {
    const alts = generateCopyAbAlternatives('STEP INTO THE ARCHIVE', 'Weekend sneaker drop in Lagos 40% off');
    expect(alts).toHaveLength(3);
    expect(alts.map((a) => a.angle)).toEqual(['bolder', 'more-luxury', 'shorter']);
    expect(alts[0].label).toContain('Bolder:');
    expect(alts[1].label).toContain('More Luxury:');
    expect(alts[2].label).toContain('Shorter:');
    expect(alts.every((a) => a.prompt.length > 15)).toBe(true);
  });

  it('Unified Phase 3 pipeline combines distillation, facts, length adaptation, script safety, opt-in brand reasoning, and A/B chips', () => {
    const activeKit: BrandKit = {
      id: 'kit_noir',
      name: 'Maison Noir',
      colors: ['#D4AF37', '#0E0E10'],
      fonts: ['Playfair Display', 'Plus Jakarta Sans'],
    };
    const prompt = 'Make a poster for my Lagos perfume launch on Dec 24 at Victoria Island, ₦45,000, maisonnoir.ng';
    const layers: Layer[] = [
      makeText({
        id: 'h1',
        name: 'Headline',
        text: 'Make a poster for my Lagos perfume launch',
        fontSize: 72,
      }),
      makeText({
        id: 'sub',
        name: 'Subhead',
        text: 'Call 0809-000-1111 for info',
        fontSize: 20,
      }),
    ];

    const out = applyPhase3CopyAndBrandIntelligence({
      layers,
      canvasSize: { width: 1080, height: 1080 },
      prompt,
      activeBrandKit: activeKit,
    });

    expect((out.layers[0] as TextLayer).text).toBe('SCENT OF STILLNESS');
    expect((out.layers[1] as TextLayer).text).not.toContain('0809-000-1111');
    expect((out.layers[1] as TextLayer).text).toContain('₦45,000');
    expect((out.layers[1] as TextLayer).text).toContain('maisonnoir.ng');
    expect(out.culturalContext.regionId).toBe('lagos-west-africa');
    expect(out.brandKitExplanation).toContain('#D4AF37');
    expect(out.copyAbSuggestions).toHaveLength(3);

    const directive = formatPhase3CopyBrandDirective(prompt, { activeBrandKit: activeKit });
    expect(directive).toContain('COPY DISTILLATION');
    expect(directive).toContain('FACT-PRESERVATION CHECKLIST');
    expect(directive).toContain('Maison Noir');
  });
});
