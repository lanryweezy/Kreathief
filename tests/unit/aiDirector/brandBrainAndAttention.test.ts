import { beforeEach, describe, expect, it } from 'vitest';
import {
  captureHumanRevisionDiff,
  clearAiArtboardBaselines,
  flushHumanEditCapture,
  formatBrandBrainDirective,
  getActiveBrandBrainRules,
  hasAiArtboardBaseline,
  registerAiArtboardBaseline,
  resetBrandBrainMemory,
} from '../../../services/aiDirector/evoDesignBrandBrain';
import { filterSlashCommands } from '../../../utils/promptEnhancer';
import {
  analyzeArtboardAttention,
  computeAttentionBoostPatches,
} from '../../../services/aiDirector/attentionHeatmapEngine';
import type { Layer, TextLayer } from '../../../types';

function makeText(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.id,
    x: 80,
    y: 120,
    width: 640,
    height: 90,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 56,
    fontFamily: 'Montserrat',
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'center',
    color: '#FFFFFF',
    letterSpacing: 0,
    lineHeight: 1.1,
    textTransform: 'none',
    ...overrides,
  };
}

describe('Sprint 6: EvoDesign 3-Tier Self-Evolving Brand Brain', () => {
  beforeEach(() => {
    resetBrandBrainMemory();
  });

  it('captures human edit diffs and promotes patterns after 3 confirmations into Brand & Workspace rules', () => {
    const aiBefore: Layer[] = [
      {
        id: 'badge_1',
        type: 'rectangle',
        name: 'Promo Pill Badge',
        x: 80,
        y: 60,
        width: 180,
        height: 36,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        color: '#A855F7',
        cornerRadius: 18,
      },
      makeText({
        id: 'hl_1',
        name: 'Headline',
        text: 'AUTUMN COLLECTION',
        fontFamily: 'Montserrat',
        textAlign: 'center',
        fontSize: 52,
        letterSpacing: 0,
      }),
    ];

    const humanAfter: Layer[] = [
      // Deleted badge_1, swapped font -> Cormorant Garamond, shifted align -> left, tightened tracking
      makeText({
        id: 'hl_1',
        name: 'Headline',
        text: 'AUTUMN COLLECTION',
        fontFamily: 'Cormorant Garamond',
        textAlign: 'left',
        fontSize: 66,
        letterSpacing: -2,
      }),
    ];

    // Runs 1 and 2 accumulate Tier-1 traces without premature promotion
    const r1 = captureHumanRevisionDiff(aiBefore, humanAfter, { brandKey: 'maison-oud', vertical: 'luxury' });
    expect(r1.newTraces.length).toBeGreaterThanOrEqual(4);
    expect(r1.promotedRules.length).toBe(0);

    captureHumanRevisionDiff(aiBefore, humanAfter, { brandKey: 'maison-oud', vertical: 'luxury' });
    expect(getActiveBrandBrainRules('maison-oud').length).toBe(0);

    // Run 3 crosses promotion threshold -> Tier 2/3 rules activate
    const r3 = captureHumanRevisionDiff(aiBefore, humanAfter, { brandKey: 'maison-oud', vertical: 'fashion' });
    expect(r3.promotedRules.length).toBeGreaterThanOrEqual(4);

    const active = getActiveBrandBrainRules('maison-oud');
    expect(active.some((r) => r.kind === 'preferred_display_font' && r.value === 'Cormorant Garamond')).toBe(true);
    expect(active.some((r) => r.kind === 'preferred_alignment' && r.value === 'left')).toBe(true);
    expect(active.some((r) => r.kind === 'avoid_badges')).toBe(true);
    // Cross-vertical confirmation promotes to workspace scope
    expect(active.some((r) => r.scope === 'workspace')).toBe(true);

    const directive = formatBrandBrainDirective('maison-oud');
    expect(directive).toContain('EVODESIGN BRAND BRAIN');
    expect(directive).toContain('Cormorant Garamond');

    // Fresh Creative Reset clears memory cleanly
    resetBrandBrainMemory('maison-oud');
    expect(getActiveBrandBrainRules('maison-oud').length).toBe(0);
  });

  it('tracks live AI artboard baselines, re-baselines after flush without double-counting, and exposes frontier slash commands', () => {
    clearAiArtboardBaselines();
    const baseHeadline = makeText({
      id: 'hl_live',
      name: 'Headline',
      text: 'STUDIO DROP',
      fontFamily: 'Inter',
      textAlign: 'center',
      fontSize: 54,
    });

    registerAiArtboardBaseline('ab_live_1', [baseHeadline], { brandKey: 'street-heart', vertical: 'tech' });
    expect(hasAiArtboardBaseline('ab_live_1')).toBe(true);

    const editedHeadline: TextLayer = { ...baseHeadline, fontFamily: 'Syne', textAlign: 'left' };
    const firstFlush = flushHumanEditCapture('ab_live_1', [editedHeadline]);
    expect(firstFlush?.newTraces.length).toBeGreaterThanOrEqual(2);

    // Second flush with identical layers must produce 0 new traces (no double-counting)
    const repeatFlush = flushHumanEditCapture('ab_live_1', [editedHeadline]);
    expect(repeatFlush?.newTraces.length).toBe(0);

    // Verify all 5 new frontier slash commands resolve via autocomplete
    expect(filterSlashCommands('/matrix').some((c) => c.command === '/matrix')).toBe(true);
    expect(filterSlashCommands('/menu').some((c) => c.command === '/menu')).toBe(true);
    expect(filterSlashCommands('/pricing').some((c) => c.command === '/pricing')).toBe(true);
    expect(filterSlashCommands('/kpi').some((c) => c.command === '/kpi')).toBe(true);
    expect(filterSlashCommands('/attention').some((c) => c.command === '/attention')).toBe(true);
    clearAiArtboardBaselines();
  });
});

describe('Wave 4 Moat: Predictive Eye-Tracking Attention Heatmap & AOI Engine', () => {
  it('computes normalized 2D heatmap grid, per-layer AOI %, and clarity score', () => {
    const cleanBoard = {
      width: 1080,
      height: 1350,
      backgroundColor: '#090A0F',
      layers: [
        makeText({
          id: 'hl',
          name: 'Hero Headline',
          text: 'THE FUTURE IS EDITABLE',
          x: 80,
          y: 160,
          width: 820,
          height: 160,
          fontSize: 78,
          fontWeight: '900',
          color: '#FFFFFF',
        }),
        {
          id: 'cta_btn',
          type: 'rectangle',
          name: 'CTA Button',
          x: 80,
          y: 960,
          width: 320,
          height: 76,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          color: '#F59E0B',
          cornerRadius: 12,
        } as Layer,
        makeText({
          id: 'cta_lbl',
          name: 'CTA Label',
          text: 'START FREE',
          x: 110,
          y: 982,
          width: 260,
          height: 32,
          fontSize: 24,
          fontWeight: '800',
          color: '#090A0F',
        }),
      ],
    };

    const report = analyzeArtboardAttention(cleanBoard);
    expect(report.heatmapGrid.length).toBe(report.gridCols * report.gridRows);
    expect(Math.max(...report.heatmapGrid)).toBeCloseTo(1, 2);
    expect(Math.min(...report.heatmapGrid)).toBeGreaterThanOrEqual(0);
    expect(report.clarityScore).toBeGreaterThanOrEqual(70);
    expect(report.clarityGrade).toBe('Crystal Clear');
    expect(report.headlineAttentionPct).toBeGreaterThan(25);
    expect(report.ctaAttentionPct).toBeGreaterThan(15);
  });

  it('flags low-attention CTAs and returns deterministic 1-click boost patches', () => {
    const weakCtaBoard = {
      width: 1080,
      height: 1350,
      backgroundColor: '#0B0D14',
      layers: [
        makeText({
          id: 'hl',
          name: 'Hero Headline',
          text: 'MEGA LAUNCH EVENT',
          x: 80,
          y: 120,
          width: 900,
          height: 200,
          fontSize: 96,
          fontWeight: '900',
          color: '#FFFFFF',
        }),
        makeText({
          id: 'body_1',
          name: 'Body Copy 1',
          text: 'Long paragraph text block 1',
          x: 80,
          y: 380,
          width: 860,
          height: 120,
          fontSize: 34,
          color: '#E2E8F0',
        }),
        makeText({
          id: 'body_2',
          name: 'Body Copy 2',
          text: 'Long paragraph text block 2',
          x: 80,
          y: 540,
          width: 860,
          height: 120,
          fontSize: 34,
          color: '#E2E8F0',
        }),
        makeText({
          id: 'body_3',
          name: 'Body Copy 3',
          text: 'Long paragraph text block 3',
          x: 80,
          y: 700,
          width: 860,
          height: 120,
          fontSize: 34,
          color: '#E2E8F0',
        }),
        {
          id: 'cta_weak',
          type: 'rectangle',
          name: 'CTA Button',
          x: 80,
          y: 1180,
          width: 130,
          height: 36,
          rotation: 0,
          opacity: 0.45,
          locked: false,
          visible: true,
          color: '#1E293B',
          cornerRadius: 8,
        } as Layer,
      ],
    };

    const report = analyzeArtboardAttention(weakCtaBoard);
    expect(report.ctaAttentionPct).toBeLessThan(10);
    const patches = computeAttentionBoostPatches(weakCtaBoard);
    expect(patches.some((p) => p.layerId === 'cta_weak')).toBe(true);
  });
});
