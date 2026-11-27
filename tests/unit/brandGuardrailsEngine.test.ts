import { describe, it, expect } from 'vitest';
import {
  auditArtboardAgainstBrandKit,
  enforceBrandKitGuardrails,
  formatBrandKitPromptDigest,
  computeLogoSafeZoneRect,
} from '../../services/brandGuardrailsEngine';
import { multiplyHeroToOmnichannelCampaign } from '../../services/omnichannelMultiplier';
import type { Artboard, BrandKit } from '../../types';

const LUXURY_BRAND_KIT: BrandKit = {
  id: 'bk_zaria_oud',
  name: 'Zaria Oud',
  colors: ['#0B0B0D', '#F5F2EB', '#D4AF37'],
  fonts: ['Playfair Display', 'DM Sans'],
  brandVoice: 'Minimalist Nigerian-British luxury editorial. Never shouty or discount-driven.',
  forbiddenWords: ['cheap', 'discount', 'clearance'],
  forbiddenColors: ['#064e3b', '#00ff00'],
  productCutouts: [
    { id: 'cut_1', name: 'Oud Bottle 100ml', src: 'https://cdn.kreathief.com/oud.png', category: 'fragrance' },
  ],
  logoSafeZone: {
    corner: 'top-left',
    paddingPx: 32,
    maxWidthRatio: 0.2,
  },
};

const VIOLATING_ARTBOARD: Artboard = {
  id: 'ab_test_1',
  name: 'Hero Poster',
  x: 0,
  y: 0,
  width: 1080,
  height: 1350,
  backgroundColor: '#064e3b',
  layers: [
    {
      id: 'txt_headline',
      type: 'text',
      name: 'Headline',
      text: 'CHEAP DISCOUNT SALE',
      fontSize: 72,
      fontFamily: 'Inter',
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      lineHeight: 1.1,
      letterSpacing: 0,
      textTransform: 'uppercase',
      color: '#00ff00',
      // Deliberately collides with top-left Logo Safe Zone (32, 32, 216x97)
      x: 40,
      y: 40,
      width: 600,
      height: 100,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 2,
    },
  ],
};

describe('True Design-System Brand Guardrails Engine', () => {
  it('audits forbidden words, forbidden colors, and locked logo safe-zone collisions accurately', () => {
    const audit = auditArtboardAgainstBrandKit(VIOLATING_ARTBOARD, LUXURY_BRAND_KIT);
    expect(audit.passed).toBe(false);
    expect(audit.violations.some((v) => v.code === 'forbidden_word')).toBe(true);
    expect(audit.violations.some((v) => v.code === 'forbidden_color')).toBe(true);
    expect(audit.violations.some((v) => v.code === 'logo_safe_zone_collision')).toBe(true);
    expect(audit.score).toBeLessThan(50);
  });

  it('auto-repairs forbidden colors and shifts colliding layers clear of the locked Logo Safe Zone', () => {
    const safeRect = computeLogoSafeZoneRect(1080, 1350, LUXURY_BRAND_KIT.logoSafeZone!);
    const { artboard, violations } = enforceBrandKitGuardrails(VIOLATING_ARTBOARD, LUXURY_BRAND_KIT);

    expect(artboard.backgroundColor).toBe('#0B0B0D');
    const headline = artboard.layers[0] as any;
    expect(headline.color).toBe('#D4AF37');
    expect(headline.y).toBeGreaterThanOrEqual(safeRect.y + safeRect.height);
    expect(violations.filter((v) => v.autoRepaired).length).toBeGreaterThanOrEqual(3);
  });

  it('enforces Brand Kit guardrails across all 6 multiplied Omnichannel Campaign formats', () => {
    const campaign = multiplyHeroToOmnichannelCampaign(VIOLATING_ARTBOARD, LUXURY_BRAND_KIT);
    expect(campaign.artboards.length).toBe(6);

    for (const board of campaign.artboards) {
      expect(board.backgroundColor).toBe('#0B0B0D');
      const anyForbiddenColor = board.layers.some((l: any) => l.color === '#00ff00');
      expect(anyForbiddenColor).toBe(false);
    }
  });

  it('formats a complete Design-System Brand Kit prompt digest for AI Copilot & Orchestrator', () => {
    const digest = formatBrandKitPromptDigest(LUXURY_BRAND_KIT);
    expect(digest).toContain('Zaria Oud');
    expect(digest).toContain('FORBIDDEN WORDS');
    expect(digest).toContain('FORBIDDEN COLORS');
    expect(digest).toContain('LOCKED LOGO SAFE ZONE: top-left');
    expect(digest).toContain('Oud Bottle 100ml');
  });
});
