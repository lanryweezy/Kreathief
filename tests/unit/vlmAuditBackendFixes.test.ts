import { describe, expect, it } from 'vitest';
import type { Artboard, ImageLayer, Layer, ShapeLayer, TextLayer } from '../../types';
import { runPostGenerationDesignCritic, wcagContrastRatio } from '../../services/aiDirector/postGenerationCritic';
import { rectifyLayoutGrid } from '../../services/typographyFittingEngine';
import {
  applyPhase3CopyAndBrandIntelligence,
  distillPromptToAgencyCopy,
  extractPromptFactChecklist,
} from '../../services/copyBrandIntelligenceEngine';
import { evaluateEngineeringQualityIndex } from '../../services/designEvaluationIndices';
import { assessDesignRequest } from '../../services/clarificationEngine';

function makeText(overrides: Partial<TextLayer>): TextLayer {
  return {
    id: overrides.id || 'txt_1',
    type: 'text',
    name: overrides.name || 'Text Layer',
    text: overrides.text ?? 'Sample Text',
    x: overrides.x ?? 80,
    y: overrides.y ?? 100,
    width: overrides.width ?? 400,
    height: overrides.height ?? 48,
    fontFamily: overrides.fontFamily || 'Inter',
    fontSize: overrides.fontSize ?? 24,
    fontWeight: overrides.fontWeight || '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: overrides.color || '#F8FAFC',
    textAlign: overrides.textAlign || 'left',
    letterSpacing: overrides.letterSpacing ?? 0,
    lineHeight: overrides.lineHeight ?? 1.15,
    opacity: overrides.opacity ?? 1,
    rotation: 0,
    locked: false,
    visible: true,
    ...overrides,
  };
}

function makeRect(overrides: Partial<ShapeLayer>): ShapeLayer {
  return {
    id: overrides.id || 'rect_1',
    type: 'rectangle',
    name: overrides.name || 'Rectangle',
    x: overrides.x ?? 80,
    y: overrides.y ?? 100,
    width: overrides.width ?? 220,
    height: overrides.height ?? 56,
    color: overrides.color || '#C8FF00',
    cornerRadius: overrides.cornerRadius ?? 8,
    opacity: overrides.opacity ?? 1,
    rotation: 0,
    locked: false,
    visible: true,
    ...overrides,
  };
}

function makeImage(overrides: Partial<ImageLayer>): ImageLayer {
  return {
    id: overrides.id || 'img_1',
    type: 'image',
    name: overrides.name || 'Hero Image',
    src: overrides.src ?? '',
    x: overrides.x ?? 200,
    y: overrides.y ?? 200,
    width: overrides.width ?? 500,
    height: overrides.height ?? 500,
    flipX: false,
    flipY: false,
    naturalWidth: 500,
    naturalHeight: 500,
    opacity: 1,
    rotation: 0,
    locked: false,
    visible: true,
    ...overrides,
  };
}

describe('VLM Audit Backend & Critic Fixes', () => {
  it('re-unites orphaned CTA button and CTA label, centers cleanly, and enforces WCAG contrast', () => {
    const artboard: Artboard = {
      id: 'ab_street_heart',
      name: 'Street Heart Drop',
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      backgroundColor: '#0E0E10',
      layers: [
        makeText({
          id: 'hl',
          name: 'Headline',
          text: 'STREET HEART',
          x: 80,
          y: 120,
          width: 820,
          height: 120,
          fontSize: 92,
          color: '#FFFFFF',
        }),
        // Orphaned neon lime CTA button sitting at bottom-right while CTA text drifted to bottom-left
        makeRect({
          id: 'cta_btn',
          name: 'CTA Button',
          x: 680,
          y: 1120,
          width: 300,
          height: 64,
          color: '#C8FF00',
          cornerRadius: 10,
        }),
        makeText({
          id: 'cta_txt',
          name: 'CTA Label',
          text: 'SHOP STREETHEART.TECH',
          x: 80,
          y: 1180,
          width: 240,
          height: 22,
          fontSize: 12,
          color: '#FFFFFF',
          textAlign: 'left',
        }),
      ],
    };

    const { artboard: repaired, report } = runPostGenerationDesignCritic(artboard);
    const btn = repaired.layers.find((l) => l.id === 'cta_btn') as ShapeLayer;
    const label = repaired.layers.find((l) => l.id === 'cta_txt') as TextLayer;

    expect(btn).toBeDefined();
    expect(label).toBeDefined();
    expect(report.ctaCoupledCount || 0).toBeGreaterThan(0);
    // Label must sit centered horizontally & vertically inside the button bounds
    expect(label.x).toBeGreaterThanOrEqual(btn.x);
    expect(label.x + label.width).toBeLessThanOrEqual(btn.x + btn.width);
    expect(label.y).toBeGreaterThanOrEqual(btn.y);
    expect(label.y + label.height).toBeLessThanOrEqual(btn.y + btn.height + 2);
    expect(label.textAlign).toBe('center');
    expect(label.fontSize).toBeGreaterThanOrEqual(16);
    // Dark ink on neon lime button for high WCAG AA contrast
    expect(wcagContrastRatio(label.color, btn.color)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps CTA label inside its button during rectifyLayoutGrid instead of snapping it to the left rail', () => {
    const layers: Layer[] = [
      makeText({ id: 'h1', name: 'Headline', text: 'DROP 04', x: 80, y: 120, width: 600, height: 80, fontSize: 64 }),
      makeText({
        id: 'sub',
        name: 'Subhead',
        text: 'FRIDAY 6PM WAT',
        x: 84,
        y: 240,
        width: 420,
        height: 32,
        fontSize: 22,
      }),
      makeRect({ id: 'btn', name: 'Primary Action Pill', x: 640, y: 820, width: 280, height: 60, color: '#C8FF00' }),
      makeText({
        id: 'btn_txt',
        name: 'Action Label',
        text: 'SHOP NOW',
        x: 660,
        y: 838,
        width: 240,
        height: 24,
        fontSize: 18,
        textAlign: 'left',
      }),
    ];

    const rectified = rectifyLayoutGrid(layers, { width: 1080, height: 1080 });
    const btn = rectified.layers.find((l) => l.id === 'btn') as ShapeLayer;
    const btnTxt = rectified.layers.find((l) => l.id === 'btn_txt') as TextLayer;

    expect(btnTxt.x).toBeGreaterThanOrEqual(btn.x - 16);
    expect(btnTxt.x).toBeLessThanOrEqual(btn.x + btn.width);
  });

  it('reflows horizontal dividers that slice through wrapped headline or body text', () => {
    const artboard: Artboard = {
      id: 'ab_divider',
      name: 'Divider Test',
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      backgroundColor: '#111113',
      layers: [
        makeText({
          id: 'hl',
          name: 'Headline',
          text: '450GSM HEAVYWEIGHT DROP 04',
          x: 80,
          y: 260,
          width: 720,
          height: 150,
          fontSize: 68,
          lineHeight: 1.1,
        }),
        // Thin horizontal divider slicing directly through the middle of the headline
        makeRect({
          id: 'div_1',
          name: 'Divider Line',
          x: 80,
          y: 340,
          width: 900,
          height: 2,
          color: '#3F3F46',
          cornerRadius: 0,
        }),
      ],
    };

    const { artboard: repaired, report } = runPostGenerationDesignCritic(artboard);
    const hl = repaired.layers.find((l) => l.id === 'hl') as TextLayer;
    const div = repaired.layers.find((l) => l.id === 'div_1') as ShapeLayer | undefined;

    expect(report.dividersFixed || 0).toBeGreaterThan(0);
    if (div) {
      expect(div.y).toBeGreaterThanOrEqual(hl.y + hl.height + 12);
    }
  });

  it('deduplicates redundant repeated copy layers across the artboard', () => {
    const artboard: Artboard = {
      id: 'ab_dup',
      name: 'Duplicate Copy Test',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#0D0C0A',
      layers: [
        makeText({
          id: 'hl',
          name: 'Headline',
          text: 'MAISON NOIR — EAU DE CEDRE',
          x: 80,
          y: 120,
          width: 820,
          height: 120,
          fontSize: 64,
        }),
        makeText({
          id: 'dup_sub',
          name: 'Subhead Duplicate',
          text: 'EAU DE CEDRE',
          x: 80,
          y: 280,
          width: 400,
          height: 36,
          fontSize: 24,
        }),
        makeText({
          id: 'stat_1',
          name: 'Metric 1',
          text: '0.4% FX FEE',
          x: 80,
          y: 420,
          width: 260,
          height: 36,
          fontSize: 28,
        }),
        makeText({
          id: 'stat_2',
          name: 'Metric Duplicate',
          text: '0.4% FX Fee',
          x: 80,
          y: 500,
          width: 260,
          height: 32,
          fontSize: 20,
        }),
      ],
    };

    const { artboard: repaired, report } = runPostGenerationDesignCritic(artboard);
    expect(report.duplicatesRemoved).toBe(2);
    expect(repaired.layers.find((l) => l.id === 'dup_sub')).toBeUndefined();
    expect(repaired.layers.find((l) => l.id === 'stat_2')).toBeUndefined();
    expect(repaired.layers.find((l) => l.id === 'hl')).toBeDefined();
    expect(repaired.layers.find((l) => l.id === 'stat_1')).toBeDefined();
  });

  it('removes dead empty image placeholders, empty CTA buttons, and unstyled large filler squares while preserving real cards', () => {
    const artboard: Artboard = {
      id: 'ab_placeholders',
      name: 'Placeholder Cleanup Test',
      x: 0,
      y: 0,
      width: 1200,
      height: 628,
      backgroundColor: '#0B1220',
      layers: [
        makeImage({ id: 'dead_img', name: 'Failed Bottle', src: '' }),
        makeImage({
          id: 'live_img',
          name: 'Valid Cutout',
          src: 'https://cdn.example.com/cutout.webp',
          x: 760,
          y: 120,
          width: 320,
          height: 360,
        }),
        makeRect({
          id: 'empty_square',
          name: 'Green Graphic Box',
          x: 460,
          y: 160,
          width: 240,
          height: 240,
          color: '#10B981',
        }),
        makeRect({ id: 'orphan_cta', name: 'CTA Button', x: 80, y: 500, width: 240, height: 54, color: '#10B981' }),
        makeRect({ id: 'real_card', name: 'Stat Card', x: 80, y: 240, width: 260, height: 180, color: '#162032' }),
        makeText({
          id: 'card_text',
          name: 'Card Stat',
          text: '140+ CURRENCIES',
          x: 100,
          y: 300,
          width: 220,
          height: 36,
          fontSize: 22,
        }),
      ],
    };

    const { artboard: repaired, report } = runPostGenerationDesignCritic(artboard);
    expect(report.deadPlaceholdersRemoved || 0).toBeGreaterThanOrEqual(3);
    expect(repaired.layers.find((l) => l.id === 'dead_img')).toBeUndefined();
    expect(repaired.layers.find((l) => l.id === 'empty_square')).toBeUndefined();
    expect(repaired.layers.find((l) => l.id === 'orphan_cta')).toBeUndefined();
    expect(repaired.layers.find((l) => l.id === 'live_img')).toBeDefined();
    expect(repaired.layers.find((l) => l.id === 'real_card')).toBeDefined();
  });

  it('never misreads "0.4% FX Fee" as a 4% discount or promotes it over the real headline, and strips PRE-FLIGHT directives', () => {
    const promptWithInternalDirectives = `Design a high-trust LinkedIn ad (1200x628) for "PayFlow Africa" — instant cross-border settlement for African businesses. Highlight "0.4% FX Fee" and "140+ Currencies" with CTA "OPEN BUSINESS ACCOUNT".
PRE-FLIGHT SCRATCHPAD
Typography: Outfit / Inter
Negative space: 45%`;

    const facts = extractPromptFactChecklist(promptWithInternalDirectives);
    expect(facts.some((f) => f.value.includes('4%') && f.kind === 'discount')).toBe(false);
    expect(facts.some((f) => /outfit|inter|45%/i.test(f.value))).toBe(false);

    const distilled = distillPromptToAgencyCopy(promptWithInternalDirectives);
    expect(distilled.headline).not.toMatch(/0\.4%|FX FEE/i);

    const layers: Layer[] = [
      makeText({
        id: 'hl',
        name: 'Headline',
        text: 'INSTANT CROSS-BORDER SETTLEMENT',
        x: 64,
        y: 120,
        width: 620,
        height: 120,
        fontSize: 52,
      }),
      makeText({
        id: 'sub',
        name: 'Subhead',
        text: 'PayFlow Africa • 0.4% FX Fee • 140+ Currencies',
        x: 64,
        y: 280,
        width: 560,
        height: 40,
        fontSize: 20,
      }),
      makeText({
        id: 'cta',
        name: 'CTA Label',
        text: 'OPEN BUSINESS ACCOUNT',
        x: 64,
        y: 440,
        width: 280,
        height: 36,
        fontSize: 18,
      }),
    ];

    const phase3 = applyPhase3CopyAndBrandIntelligence({
      layers,
      canvasSize: { width: 1200, height: 628 },
      prompt: promptWithInternalDirectives,
    });

    const headline = phase3.layers.find((l) => l.id === 'hl') as TextLayer;
    expect(headline.text).toBe('INSTANT CROSS-BORDER SETTLEMENT');
    const allCopy = phase3.layers
      .filter((l): l is TextLayer => l.type === 'text')
      .map((l) => l.text)
      .join(' ');
    expect(allCopy).not.toMatch(/\bOutfit\b|\bInter\b|\b45%\b/i);
  });

  it('heavily penalizes EQI QA score for broken empty images, empty CTA buttons, divider collisions, and duplicate copy', () => {
    const brokenLayers: Layer[] = [
      makeImage({ id: 'broken_img', name: 'Missing Perfume', src: '' }),
      makeText({
        id: 'h1',
        name: 'Headline',
        text: 'MAISON NOIR',
        x: 80,
        y: 100,
        width: 600,
        height: 80,
        fontSize: 64,
      }),
      makeText({
        id: 'h2',
        name: 'Duplicate',
        text: 'MAISON NOIR',
        x: 80,
        y: 240,
        width: 600,
        height: 40,
        fontSize: 28,
      }),
      makeRect({ id: 'div', name: 'Divider', x: 80, y: 130, width: 500, height: 2, color: '#666666', cornerRadius: 0 }),
      makeRect({ id: 'empty_cta', name: 'CTA Button', x: 80, y: 900, width: 240, height: 56, color: '#C8FF00' }),
      makeRect({ id: 'empty_box', name: 'Unused Square', x: 700, y: 500, width: 220, height: 220, color: '#10B981' }),
    ];

    const report = evaluateEngineeringQualityIndex(brokenLayers, { width: 1080, height: 1080 });
    expect(report.passed).toBe(false);
    expect(report.overallScore).toBeLessThanOrEqual(68);
    expect(report.issues.some((i) => i.includes('[Asset Integrity]'))).toBe(true);
    expect(report.issues.some((i) => i.includes('CTA button'))).toBe(true);
    expect(report.issues.some((i) => i.includes('Horizontal divider'))).toBe(true);
    expect(report.issues.some((i) => i.includes('[Copy Integrity]'))).toBe(true);
    expect(report.issues.some((i) => i.includes('Large unstyled opaque rectangle'))).toBe(true);
  });

  it('auto-proceeds directly on rich 4/5 briefs without blocking on an optional audience question', () => {
    const richDropBrief =
      'Design a bold minimalist streetwear drop poster (1080x1350) for "STREET HEART" — 450GSM Heavyweight Drop 04 launching Friday 6PM WAT. Dark brutalist editorial aesthetic with electric lime accent and CTA "SHOP STREETHEART.TECH".';
    const richResult = assessDesignRequest(richDropBrief, {
      hasExistingDesign: false,
      canvasSize: { width: 1080, height: 1350 },
    });

    expect(richResult.executionMode).toBe('direct');
    expect(richResult.nextAction).toBe('generate');
    expect(richResult.questions).toHaveLength(0);

    const vagueResult = assessDesignRequest('Make a flyer for my business', {
      hasExistingDesign: false,
      canvasSize: { width: 1080, height: 1080 },
    });
    expect(vagueResult.status).toBe('needs_questions');
    expect(vagueResult.questions.length).toBeGreaterThan(0);
  });
});
