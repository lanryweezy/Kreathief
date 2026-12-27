import { describe, it, expect } from 'vitest';
import { getHexContrastRatio } from '../../lib/utils';
import { classifyLayerRole } from '../../services/aiMotionDirector';
import {
  MOTION_CAMPAIGN_PALETTES,
  generateAutonomousMotionCampaign,
  parsePostToStoryboardBrief,
} from '../../services/motionCampaignGenerator';

describe('Autonomous Post/Brief -> Motion Film Generator', () => {
  const sample = `Most founders pay $60-$70 every month for 4 different apps.
- Flyers in one app
- Vectors in another
- 3D mockups elsewhere

Kreathief combines everything in one tab:
- Precision vector editing
- Editable AI Design Director layers
- Built-in 3D mockups
- 300 DPI CMYK PDFs with bleed & crop marks

Try it free at kreathief.com.`;

  it('extracts hook, stat highlight, pain bullets, solution bullets, and domain URL', () => {
    const brief = parsePostToStoryboardBrief(sample);
    expect(brief.hook).toContain('Most founders pay');
    expect(brief.hook).toBe('Most founders pay $60-$70 every month for 4 different apps.');
    expect(brief.statHighlight).toBe('$60-$70');
    expect(brief.painPoints.length).toBeGreaterThanOrEqual(2);
    expect(brief.solutionPoints.length).toBeGreaterThanOrEqual(2);
    expect(brief.ctaUrl).toBe('kreathief.com');
  });

  it('handles edge cases cleanly (empty, prose-only, 10+ bullets, long paragraph, punctuation, non-USD)', () => {
    const empty = parsePostToStoryboardBrief('   \n───\n  ', 'example.com');
    expect(empty.hook).toBe('One workspace. Zero detours.');
    expect(empty.ctaUrl).toBe('example.com');
    expect(empty.painPoints.length).toBeGreaterThanOrEqual(2);
    expect(empty.solutionPoints.length).toBeGreaterThanOrEqual(2);

    const manyBullets = [
      'Launch fast today.',
      ...Array.from({ length: 12 }, (_, i) => `- Bullet item number ${i + 1}`),
      'Ship at studio.ai',
    ].join('\n');
    const parsedMany = parsePostToStoryboardBrief(manyBullets);
    expect(parsedMany.painPoints.length).toBeLessThanOrEqual(4);
    expect(parsedMany.solutionPoints.length).toBeLessThanOrEqual(5);
    expect(parsedMany.ctaUrl).toBe('studio.ai');

    const longParagraph = 'Word '.repeat(60).trim();
    const parsedLong = parsePostToStoryboardBrief(longParagraph);
    expect(parsedLong.hook.length).toBeLessThanOrEqual(124);

    const intl = parsePostToStoryboardBrief('Design faster — «one canvas»… Pricing starts at £29/mo.');
    expect(intl.hook).toContain('Design faster');
    expect(intl.statHighlight).toBe('£29');

    const ngArrows = parsePostToStoryboardBrief(
      'Now live in Lagos for ₦50,000/mo.\n→ Automated invoices\n→ Instant payouts\n→ Zero spreadsheets\nTry invoiceapp.ng'
    );
    expect(ngArrows.statHighlight).toBe('₦50,000');
    expect(ngArrows.ctaUrl).toBe('invoiceapp.ng');
    expect(ngArrows.painPoints).toHaveLength(3);
    expect(ngArrows.eyebrow).toContain('LAUNCH');
    expect(ngArrows.solutionTitle).toBe('Ready today. Not someday.');
    expect(ngArrows.ctaVerb).toBe('EXPLORE');

    const eventBrief = parsePostToStoryboardBrief('Annual Design Summit doors open Friday. RSVP at summit.design');
    expect(eventBrief.eyebrow).toContain('EVENT');
    expect(eventBrief.ctaVerb).toBe('RSVP NOW');

    const perfMetric = parsePostToStoryboardBrief('Speculative decoding reached 2.85x faster speed at 98.8% match.');
    expect(perfMetric.statHighlight).toBe('2.85X');
    expect(perfMetric.eyebrow).toContain('BENCHMARK');
    expect(perfMetric.ctaVerb).toBe('SEE RESULTS');
  });

  it('generates 4 editable artboards passing WCAG contrast across bg, card surface, and s4 signature', () => {
    for (const p of MOTION_CAMPAIGN_PALETTES) {
      const campaign = generateAutonomousMotionCampaign(sample, {
        paletteId: p.id,
        aspectId: '4:5',
        sceneDurationSec: 3,
        fps: 24,
      });
      expect(campaign.artboards).toHaveLength(4);
      expect(campaign.qc.totalDurationSec).toBe(12);
      expect(campaign.qc.totalFrames).toBe(288);
      expect(campaign.qc.allCamerasValid).toBe(true);
      expect(campaign.qc.wcagPass).toBe(true);
      expect(getHexContrastRatio(p.bg, p.fg)).toBeGreaterThanOrEqual(4.5);
      expect(getHexContrastRatio(p.surface, p.fg)).toBeGreaterThanOrEqual(4.5);
      const s4Bg = campaign.artboards[3].backgroundColor || p.bgAlt;
      const s4Fg = getHexContrastRatio(s4Bg, '#F5F5F2') >= 4.5 ? '#F5F5F2' : '#111113';
      expect(getHexContrastRatio(s4Bg, s4Fg)).toBeGreaterThanOrEqual(4.5);
      expect(getHexContrastRatio(p.accent, p.accentContrast)).toBeGreaterThanOrEqual(4.5);
      expect(campaign.artboards[0].width).toBe(1080);
      expect(campaign.artboards[0].height).toBe(1350);
    }
  });

  it('classifies campaign CTA, macro stat, and brand mark layers accurately for AI choreography', () => {
    const campaign = generateAutonomousMotionCampaign(sample, { paletteId: 'obsidian-emerald', aspectId: '4:5' });
    const ctaLayer = campaign.artboards[3].layers.find((l) => l.type === 'text' && l.text.includes('TRY FREE'));
    const statLayer = campaign.artboards[1].layers.find((l) => l.type === 'text' && l.text === '$60-$70');
    const brandMark = campaign.artboards[0].layers.find((l) => l.name === 'Brand Mark');

    expect(ctaLayer).toBeTruthy();
    expect(statLayer).toBeTruthy();
    expect(brandMark).toBeTruthy();
    expect(classifyLayerRole(ctaLayer!, 1080, 1350)).toBe('cta');
    expect(classifyLayerRole(statLayer!, 1080, 1350)).toBe('macro-text');
    expect(classifyLayerRole(brandMark!, 1080, 1350)).toBe('accent');
  });
});
