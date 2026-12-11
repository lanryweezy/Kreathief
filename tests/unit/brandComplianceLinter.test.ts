import { describe, it, expect } from 'vitest';
import { lintArtboardDesign, applyAllLintAutoFixes } from '../../services/canvasDesignLinter';
import type { Artboard, BrandKit } from '../../types';

const sampleBrandKit: BrandKit = {
  id: 'kit-obsidian-gold',
  name: 'Aurelia Atelier',
  colors: ['#D4AF37', '#0A0A0C', '#FAFAFA'],
  fonts: ['Playfair Display', 'Inter'],
  forbiddenWords: ['cheap', 'discount'],
  forbiddenColors: ['#FF00FF'],
};

function createTestArtboard(): Artboard {
  return {
    id: 'ab-1',
    name: 'Hero Poster',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    backgroundColor: '#0A0A0C',
    layers: [
      {
        id: 'bg-accent',
        type: 'rectangle',
        name: 'Promo Badge',
        x: 80,
        y: 80,
        width: 240,
        height: 64,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        color: '#FF00FF',
      } as any,
      {
        id: 'headline-1',
        type: 'text',
        name: 'Headline',
        x: 80,
        y: 200,
        width: 900,
        height: 120,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        text: 'CHEAP SUMMER COLLECTION',
        fontFamily: 'Comic Sans MS',
        fontSize: 72,
        fontWeight: 'bold',
        color: '#FAFAFA',
      } as any,
      {
        id: 'body-1',
        type: 'text',
        name: 'Long Description',
        x: 80,
        y: 400,
        width: 900,
        height: 200,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        text: Array.from({ length: 52 }, (_, i) => `word${i + 1}`).join(' '),
        fontFamily: 'Inter',
        fontSize: 22,
        fontWeight: 'normal',
        color: '#FAFAFA',
      } as any,
    ],
  };
}

describe('Brand Kit Compliance & Readability Linter', () => {
  it('returns brandComplianceScore = null and zero brand issues when no Brand Kit is opted in', () => {
    const report = lintArtboardDesign(createTestArtboard(), '#0A0A0C', null);
    expect(report.brandComplianceScore).toBeNull();
    expect(report.metrics.brandIssues).toBe(0);
    // Readability density rule still catches 52-word block
    expect(report.issues.some((i) => i.rule === 'RULE_COPY_DENSITY')).toBe(true);
    expect(report.readabilityScore).toBeLessThan(100);
  });

  it('detects off-brand fonts, forbidden colors, and forbidden copy when a Brand Kit is active and auto-fixes font/color', () => {
    const artboard = createTestArtboard();
    const report = lintArtboardDesign(artboard, '#0A0A0C', sampleBrandKit);

    expect(report.brandComplianceScore).not.toBeNull();
    expect(report.brandComplianceScore!).toBeLessThan(80);
    expect(report.metrics.brandIssues).toBeGreaterThanOrEqual(3);

    expect(report.issues.some((i) => i.rule === 'RULE_BRAND_FONT_DRIFT' && i.layerId === 'headline-1')).toBe(true);
    expect(report.issues.some((i) => i.rule === 'RULE_BRAND_COLOR_DRIFT' && i.layerId === 'bg-accent')).toBe(true);
    expect(report.issues.some((i) => i.rule === 'RULE_BRAND_FORBIDDEN_COPY' && i.layerId === 'headline-1')).toBe(true);

    // Apply all deterministic auto-fixes and re-lint
    const fixed = applyAllLintAutoFixes(artboard, report.issues);
    const fixedHeadline = fixed.layers.find((l) => l.id === 'headline-1') as any;
    const fixedBadge = fixed.layers.find((l) => l.id === 'bg-accent') as any;

    expect(fixedHeadline.fontFamily).toBe('Playfair Display');
    expect(sampleBrandKit.colors).toContain(fixedBadge.color);

    const postReport = lintArtboardDesign(fixed, '#0A0A0C', sampleBrandKit);
    expect(postReport.issues.some((i) => i.rule === 'RULE_BRAND_FONT_DRIFT')).toBe(false);
    expect(postReport.issues.some((i) => i.rule === 'RULE_BRAND_COLOR_DRIFT')).toBe(false);
    expect(postReport.brandComplianceScore!).toBeGreaterThan(report.brandComplianceScore!);
  });

  it('allows neutral white/black text for readability even when not listed in brandKit.colors', () => {
    const cleanKit: BrandKit = {
      id: 'kit-coral',
      name: 'Coral Studio',
      colors: ['#FF5A36'],
      fonts: ['Inter'],
    };
    const artboard: Artboard = {
      id: 'ab-neutral',
      name: 'Clean Board',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#0A0A0C',
      layers: [
        {
          id: 'txt-ok',
          type: 'text',
          name: 'Title',
          x: 80,
          y: 120,
          width: 800,
          height: 80,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          text: 'CLEAN BRAND LAUNCH',
          fontFamily: 'Inter',
          fontSize: 56,
          fontWeight: 'bold',
          color: '#FFFFFF',
        } as any,
      ],
    };

    const report = lintArtboardDesign(artboard, '#0A0A0C', cleanKit);
    expect(report.brandComplianceScore).toBe(100);
    expect(report.metrics.brandIssues).toBe(0);
  });
});
