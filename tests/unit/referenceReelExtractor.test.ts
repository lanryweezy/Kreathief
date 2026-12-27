import { describe, expect, it } from 'vitest';
import {
  buildStyleSheetApplyPlan,
  computeFrameDistance,
  computeSceneChangeScore,
  deriveMotionStyleFromSignals,
  detectSceneCuts,
  extractPaletteFromRgbSamples,
  pickReadableTextColor,
  rgbaToLuma,
} from '../../services/referenceReelExtractor';
import { getContrastRatio } from '../../utils/colorUtils';
import type { Artboard } from '../../types';

describe('referenceReelExtractor', () => {
  it('converts RGBA frames to BT.709 luma and computes normalized distance', () => {
    const black = new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255]);
    const white = new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255]);
    const lA = rgbaToLuma(black);
    const lB = rgbaToLuma(white);

    expect(computeFrameDistance(lA, lA)).toBe(0);
    expect(computeFrameDistance(lA, lB)).toBe(1);

    // Dark-background slide swap: 20% of pixels jump bright white -> score catches cut
    const slideA = new Uint8Array(20).fill(14);
    const slideB = new Uint8Array(20).fill(14);
    for (let i = 0; i < 4; i++) {
      slideB[i] = 240;
    }
    expect(computeSceneChangeScore(slideA, slideB)).toBeGreaterThan(0.1);
  });

  it('detects real scene cuts while respecting minGapSec', () => {
    // 20 deltas at 0.25s intervals (5.0s video), sharp spikes at ~1.5s and ~3.25s
    const diffs = [
      0.01, 0.02, 0.01, 0.02, 0.01, 0.42, 0.31, 0.02, 0.01, 0.02, 0.01, 0.02, 0.39, 0.01, 0.02, 0.01, 0.01, 0.02, 0.01,
    ];
    const cuts = detectSceneCuts(diffs, 0.25, 5.0, { minGapSec: 0.6 });
    expect(cuts[0]).toBe(0);
    expect(cuts).toHaveLength(3);
    expect(cuts[1]).toBeCloseTo(1.5, 1);
    expect(cuts[2]).toBeCloseTo(3.25, 1);
  });

  it('extracts distinct dominant palette swatches with WCAG-readable primaryText', () => {
    // 50 dark obsidian pixels, 20 bright coral pixels, 15 off-white pixels
    const samples: number[] = [];
    for (let i = 0; i < 50; i++) {
      samples.push(16, 18, 24);
    }
    for (let i = 0; i < 20; i++) {
      samples.push(240, 80, 60);
    }
    for (let i = 0; i < 15; i++) {
      samples.push(245, 245, 242);
    }

    const palette = extractPaletteFromRgbSamples(samples, 4);
    expect(palette.swatches.length).toBeGreaterThanOrEqual(3);
    expect(getContrastRatio(palette.background, palette.primaryText)).toBeGreaterThanOrEqual(12);
    expect(pickReadableTextColor('#ffffff')).toBe('#111114');
    expect(pickReadableTextColor('#0b0b0e')).toBe('#fafafa');
  });

  it('derives rapid-viral vs cinematic style profiles cleanly', () => {
    const basePalette = extractPaletteFromRgbSamples([12, 12, 16, 255, 90, 20], 3);

    const viral = deriveMotionStyleFromSignals({
      sourceName: 'viral.mp4',
      durationSec: 6.0,
      width: 1080,
      height: 1920,
      cutTimestamps: [0, 1.1, 2.2, 3.3, 4.5],
      avgCutSharpness: 0.35,
      detectedBpm: 132,
      beatTimestamps: [0.45, 0.9, 1.35],
      palette: basePalette,
      audioAnalyzed: true,
    });
    expect(viral.aspectRatio).toBe('9:16');
    expect(viral.pacingProfile).toBe('rapid-viral');
    expect(viral.recommendedTransition).toBe('flash-cut');
    expect(viral.recommendedEasing).toBe('expo-out');
    expect(viral.captionCadence.style).toBe('word-pop');
    expect(viral.bpm).toBe(132);
    expect(viral.audioAnalyzed).toBe(true);

    const cinema = deriveMotionStyleFromSignals({
      sourceName: 'cinema.mp4',
      durationSec: 12.0,
      width: 1920,
      height: 1080,
      cutTimestamps: [0, 4.2, 8.4],
      avgCutSharpness: 0.16,
      detectedBpm: null,
      beatTimestamps: [],
      palette: basePalette,
      audioAnalyzed: false,
    });
    expect(cinema.aspectRatio).toBe('16:9');
    expect(cinema.pacingProfile).toBe('cinematic');
    expect(cinema.recommendedTransition).toBe('blur-dissolve');
    expect(cinema.recommendedCamera).toBe('ken-burns');
    expect(cinema.audioAnalyzed).toBe(false);
  });

  it('builds deterministic undo-friendly apply plans respecting toggle options', () => {
    const palette = extractPaletteFromRgbSamples([20, 20, 28, 250, 200, 30], 3);
    const sheet = deriveMotionStyleFromSignals({
      sourceName: 'ref.mp4',
      durationSec: 6.0,
      width: 1080,
      height: 1350,
      cutTimestamps: [0, 2.0, 4.0],
      avgCutSharpness: 0.3,
      detectedBpm: 120,
      beatTimestamps: [0.5, 1.0, 1.5],
      palette,
      audioAnalyzed: true,
    });

    const mockBoards = [
      {
        id: 'ab-1',
        name: 'Scene 1',
        width: 1080,
        height: 1350,
        x: 0,
        y: 0,
        backgroundColor: '#ffffff',
        layers: [
          { id: 't1', type: 'text', name: 'Headline', text: 'Hello' },
          { id: 's1', type: 'shape', name: 'Card' },
        ],
      },
      {
        id: 'ab-2',
        name: 'Scene 2',
        width: 1080,
        height: 1350,
        x: 1200,
        y: 0,
        backgroundColor: '#ffffff',
        layers: [{ id: 't2', type: 'text', name: 'Body', text: 'World' }],
      },
    ] as unknown as Artboard[];

    const plan = buildStyleSheetApplyPlan(mockBoards, sheet, {
      applyDurations: true,
      applyMotion: true,
      applyPalette: false,
    });

    expect(plan.artboardPatches).toHaveLength(2);
    expect(plan.artboardPatches[0].backgroundColor).toBeUndefined();
    expect(plan.artboardPatches[0].motionSettings.duration).toBe(2);
    expect(plan.artboardPatches[0].motionSettings.bpm).toBe(120);
    expect(plan.artboardPatches[0].motionSettings.transition).toBe('slide-left');

    const t1Patch = plan.layerUpdates.find((u) => u.layerId === 't1')?.patch;
    expect(t1Patch?.animation?.easing).toBe('spring');
    expect(t1Patch?.animation?.textKinetic).toBe('mask-rise');
    expect((t1Patch as { color?: string })?.color).toBeUndefined();

    const palettePlan = buildStyleSheetApplyPlan(mockBoards, sheet, {
      applyDurations: false,
      applyMotion: false,
      applyPalette: true,
    });
    expect(palettePlan.artboardPatches[0].backgroundColor).toBe(palette.background);
    const t2Color = (palettePlan.layerUpdates.find((u) => u.layerId === 't2')?.patch as { color?: string })?.color;
    expect(t2Color).toBe(palette.primaryText);
  });
});
