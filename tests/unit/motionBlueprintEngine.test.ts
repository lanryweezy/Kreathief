import { describe, expect, it } from 'vitest';
import {
  buildMotionBlueprintFromStyleSheet,
  CURATED_MOTION_BLUEPRINTS,
  parseMotionMd,
  rebuildArtboardsFromMotionBlueprint,
  selectMotionBlueprintForPrompt,
  serializeMotionBlueprintToMd,
  type MotionBlueprintAspect,
} from '../../services/motionBlueprintEngine';
import {
  deriveMotionStyleFromSignals,
  extractPaletteFromRgbSamples,
  parseVisionBreakdownResponse,
} from '../../services/referenceReelExtractor';
import type { BrandKit, ImageLayer, TextLayer } from '../../types';

describe('motionBlueprintEngine & Launch Video Remix', () => {
  it('round-trips all 11 curated Motion.md blueprints cleanly without losing shots or timing', () => {
    expect(CURATED_MOTION_BLUEPRINTS.length).toBe(11);

    for (const bp of CURATED_MOTION_BLUEPRINTS) {
      const md = serializeMotionBlueprintToMd(bp);
      expect(md).toContain('---');
      expect(md).toContain(`name: "${bp.name}"`);
      expect(md).toContain('## Shot 01:');

      const reparsed = parseMotionMd(md);
      expect(reparsed.name).toBe(bp.name);
      expect(reparsed.aspectRatio).toBe(bp.aspectRatio);
      expect(reparsed.bpm).toBe(bp.bpm);
      expect(reparsed.shots).toHaveLength(bp.shots.length);
      reparsed.shots.forEach((shot, i) => {
        expect(shot.layout).toBe(bp.shots[i].layout);
        expect(shot.durationSec).toBeCloseTo(bp.shots[i].durationSec, 2);
        expect(shot.camera).toBe(bp.shots[i].camera);
        expect(shot.transition).toBe(bp.shots[i].transition);
      });
    }
  });

  it('tolerantly parses external OpenMotion-style Markdown without strict frontmatter', () => {
    const externalMd = `# Street Heart Drop Teaser

### Scene 1: Heavyweight Hook (1.6s)
**Headline:** 450GSM Acid Wash Is Live
**Subcopy:** Built in Lagos, shipped worldwide.

### Scene 2: Proof Metric (2.0s)
- layout: stat-callout
- stat: 450GSM
- headline: Zero shrinkage after 50 washes

### Scene 3: Shop Now (2.2s)
- layout: cta-endcard
- headline: Grab your hoodie today
- cta: SHOP DROP
`;
    const parsed = parseMotionMd(externalMd);
    expect(parsed.name).toBe('Street Heart Drop Teaser');
    expect(parsed.shots).toHaveLength(3);
    expect(parsed.shots[0].durationSec).toBe(1.6);
    expect(parsed.shots[0].headline).toBe('450GSM Acid Wash Is Live');
    expect(parsed.shots[1].layout).toBe('stat-callout');
    expect(parsed.shots[1].statValue).toBe('450GSM');
    expect(parsed.shots[2].layout).toBe('cta-endcard');
    expect(parsed.shots[2].ctaLabel).toBe('SHOP DROP');
  });

  it('rebuilds editable multi-artboard films locked to Brand Kit with WCAG >= 4.5:1 across all aspects', () => {
    const mockKit: BrandKit = {
      id: 'kit_street_heart',
      name: 'Street Heart',
      colors: ['#0C0C10', '#1E1E26', '#10B981', '#FAF9F5'],
      fonts: ['Syne', 'Plus Jakarta Sans'],
      primaryLogo: 'https://cdn.example.com/street-heart-logo.png',
      domain: 'streetheart.tech',
    };

    const aspects: MotionBlueprintAspect[] = ['16:9', '9:16', '4:5', '1:1'];
    const blueprint = CURATED_MOTION_BLUEPRINTS[0]; // Keynote Product Reveal (5 shots)

    for (const aspect of aspects) {
      const rebuilt = rebuildArtboardsFromMotionBlueprint(blueprint, {
        brandName: 'Street Heart',
        tagline: 'Heavyweight blanks built for founders.',
        productUrl: 'streetheart.tech',
        ctaText: 'SHOP NOW',
        heroImageUrl: 'https://cdn.example.com/hoodie-450gsm.webp',
        brandKit: mockKit,
        useBrandKitColors: true,
        useBrandKitFonts: true,
        includeLogo: true,
        aspectOverride: aspect,
      });

      expect(rebuilt.sceneCount).toBe(5);
      expect(rebuilt.brandKitApplied).toBe(true);
      expect(rebuilt.minContrastRatio).toBeGreaterThanOrEqual(4.5);
      expect(rebuilt.totalDurationSec).toBeGreaterThan(10);

      // Verify zero leaked template placeholders across all text layers
      const allTextLayers = rebuilt.artboards.flatMap((ab) =>
        ab.layers.filter((l): l is TextLayer => l.type === 'text')
      );
      expect(allTextLayers.length).toBeGreaterThan(15);
      for (const tl of allTextLayers) {
        expect(tl.text).not.toMatch(/\{\{.*\}\}/);
      }

      // Verify Brand Kit font applied to headline layers
      expect(allTextLayers.some((tl) => tl.fontFamily === 'Syne')).toBe(true);

      // Verify hero product image injected into split-showcase shot AND logo injected into cta-endcard
      const allImages = rebuilt.artboards.flatMap((ab) => ab.layers.filter((l): l is ImageLayer => l.type === 'image'));
      expect(allImages.some((img) => img.src === 'https://cdn.example.com/hoodie-450gsm.webp')).toBe(true);
      expect(allImages.some((img) => img.src === 'https://cdn.example.com/street-heart-logo.png')).toBe(true);
    }
  });

  it('converts an extracted ReferenceMotionStyleSheet into a shot-by-shot blueprint and merges VLM JSON safely', () => {
    const palette = extractPaletteFromRgbSamples([14, 14, 20, 240, 95, 25, 245, 245, 242], 3);
    const sheet = deriveMotionStyleFromSignals({
      sourceName: 'linear-launch.mp4',
      durationSec: 8.5,
      width: 1920,
      height: 1080,
      cutTimestamps: [0, 1.8, 3.9, 6.1],
      avgCutSharpness: 0.34,
      detectedBpm: 134,
      beatTimestamps: [0.45, 0.9, 1.35],
      palette,
      audioAnalyzed: true,
    });

    const baseBlueprint = buildMotionBlueprintFromStyleSheet(sheet, {
      brandName: 'Kreathief',
      tagline: 'Editable AI design in one tab.',
    });
    expect(baseBlueprint.aspectRatio).toBe('16:9');
    expect(baseBlueprint.bpm).toBe(134);
    expect(baseBlueprint.shots).toHaveLength(4);
    expect(baseBlueprint.shots[0].layout).toBe('hero-title');
    expect(baseBlueprint.shots[3].layout).toBe('cta-endcard');

    // Simulate OpenRouter VLM JSON response (including code fence + an invalid enum that must fallback cleanly)
    const vlmJson =
      '```json\n' +
      JSON.stringify({
        name: 'Kreathief Linear Remix',
        shots: [
          {
            title: 'Opening Contrast',
            layout: 'hero-title',
            eyebrow: 'INTRODUCING KREATHIEF',
            headline: 'Stop fighting flat AI images.',
            subcopy: 'Every layer stays editable.',
            camera: 'beat-punch',
            transition: 'flash-cut',
          },
          {
            title: 'Live Layers',
            layout: 'split-showcase',
            eyebrow: 'REAL CANVAS',
            headline: 'Edit text, fonts, and cutouts.',
            subcopy: 'Zero Photoshop round-trips.',
            camera: 'NOT_A_VALID_CAMERA',
            transition: 'slide-left',
          },
          {
            title: 'Speed Stat',
            layout: 'stat-callout',
            eyebrow: 'WORKFLOW',
            statValue: '73%',
            headline: 'Less time spent per campaign.',
            camera: 'dolly-push',
            transition: 'zoom-in',
          },
          {
            title: 'Start Free',
            layout: 'cta-endcard',
            eyebrow: 'FREE FOREVER STARTER',
            headline: 'Try Kreathief today.',
            ctaLabel: 'OPEN STUDIO',
            camera: 'static',
            transition: 'blur-dissolve',
          },
        ],
      }) +
      '\n```';

    const merged = parseVisionBreakdownResponse(vlmJson, baseBlueprint);
    expect(merged).not.toBeNull();
    expect(merged!.name).toBe('Kreathief Linear Remix');
    expect(merged!.shots[0].headline).toBe('Stop fighting flat AI images.');
    // Invalid camera enum safely fell back to baseBlueprint's valid camera
    expect(merged!.shots[1].camera).toBe(baseBlueprint.shots[1].camera);
    expect(merged!.shots[2].statValue).toBe('73%');
    expect(merged!.shots[3].ctaLabel).toBe('OPEN STUDIO');
  });

  it('cycles multiple app screenshots inside app-frame shots and attaches 0-credit procedural SFX', () => {
    const appTour = CURATED_MOTION_BLUEPRINTS.find((bp) => bp.id === 'app-screenshot-launch');
    expect(appTour).toBeDefined();

    const shots = ['/showcase/shots/dashboard.png', '/showcase/shots/launch-drop.png', '/showcase/shots/ad-batch.png'];

    const rebuilt = rebuildArtboardsFromMotionBlueprint(appTour!, {
      brandName: 'Kreathief',
      tagline: 'Design, animate, and launch from one editable studio.',
      productUrl: 'kreathief.com',
      ctaText: 'START FREE',
      screenshotUrls: shots,
      autoAttachSfx: true,
      sfxKitId: 'saas-crisp',
    });

    expect(rebuilt.sceneCount).toBe(6);
    expect(rebuilt.sfxKitAttached).toBe('saas-crisp');
    expect(rebuilt.minContrastRatio).toBeGreaterThanOrEqual(4.5);

    // Every scene has an auto-synthesized procedural SFX track attached
    for (const board of rebuilt.artboards) {
      expect(board.motionSettings?.sfxTrack).toBeDefined();
      expect(board.motionSettings?.sfxTrack?.kind).toBe('sfx');
    }

    // All 3 distinct app screenshots are placed across the 3 app-frame scenes
    const placedSrcs = rebuilt.artboards.flatMap((ab) =>
      ab.layers.filter((l): l is ImageLayer => l.type === 'image').map((img) => img.src)
    );
    expect(placedSrcs).toEqual(shots);

    // Prompt blueprint selector chooses app-screenshot-launch for plural screenshots & showcasing prompts
    const tourSelection = selectMotionBlueprintForPrompt(
      'Create a 16:9 motion design launch video showcasing our app screenshots for Kreathief'
    );
    expect(tourSelection.blueprint.id).toBe('app-screenshot-launch');
    expect(tourSelection.sfxKitId).toBe('saas-crisp');
    expect(tourSelection.brandName).toBe('Kreathief');

    const reelSelection = selectMotionBlueprintForPrompt('Make a 9:16 TikTok launch reel for Street Heart hoodie drop');
    expect(reelSelection.aspectOverride).toBe('9:16');
    expect(reelSelection.blueprint.id).toBe('streetwear-450gsm-drop');
    expect(reelSelection.sfxKitId).toBe('streetwear-bass');
  });
});
