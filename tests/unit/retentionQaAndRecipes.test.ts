import { describe, it, expect } from 'vitest';
import { evaluateRetentionAndConstitution } from '../../services/retentionQaEngine';
import { MOTION_RECIPES, buildMotionRecipeLayers } from '../../services/motionRecipes';
import { ARTBOARD_TRANSITION_OPTIONS } from '../../utils/motion/artboardTransitions';
import type { Artboard } from '../../types';

describe('Retention QA, Design Constitution & Grayscale Contrast Audit', () => {
  it('flags slow hooks, AI slop phrases, mojibake, and low grayscale luminance contrast', () => {
    const badBoard: Artboard = {
      id: 'qa_bad',
      name: 'Weak Scene',
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      backgroundColor: '#111113',
      motionSettings: { duration: 4, camera: 'static', transition: 'none' },
      layers: [
        {
          id: 't1',
          type: 'text',
          name: 'Headline',
          text: 'Elevate your seamless experience â€” today',
          x: 64,
          y: 200,
          width: 900,
          height: 120,
          fontSize: 48,
          fontFamily: 'Inter',
          color: '#222225',
          visible: true,
          animation: { type: 'fade', duration: 0.5, delay: 1.5, easing: 'linear', iterationCount: 1 },
        } as any,
      ],
    };

    const report = evaluateRetentionAndConstitution([badBoard]);
    expect(report.retentionScore).toBeLessThan(80);
    expect(report.constitutionScore).toBeLessThan(50);
    expect(report.grayscaleFindings).toHaveLength(1);
    expect(report.grayscaleFindings[0].suggestedInk).toBe('#F5F5F2');
    expect(report.constitutionChecks.find((c) => c.id === 'no-ai-slop')?.passed).toBe(false);
    expect(report.constitutionChecks.find((c) => c.id === 'clean-encoding')?.passed).toBe(false);
    expect(report.retentionChecks.find((c) => c.id === 'hook-speed')?.passed).toBe(false);
  });

  it('scores crisp, staggered, high-contrast multi-scene films highly', () => {
    const goodBoards: Artboard[] = [0, 1, 2, 3].map((idx) => ({
      id: `qa_ok_${idx}`,
      name: `Scene 0${idx + 1}`,
      x: idx * 1200,
      y: 0,
      width: 1080,
      height: 1350,
      backgroundColor: '#09090B',
      motionSettings: {
        duration: 3,
        camera: idx === 0 ? 'dolly-push' : idx === 1 ? 'ken-burns' : idx === 2 ? 'beat-punch' : 'static',
        transition: idx === 0 ? 'crossfade' : idx === 1 ? 'slide-left' : 'zoom-in',
        audioTrack: idx === 0 ? { id: 'a1', name: 'beat.mp3', url: '', duration: 12, peaks: [] } : undefined,
      } as any,
      layers: [
        {
          id: `h_${idx}`,
          type: 'text',
          name: 'Headline',
          text: 'One canvas. Zero tabs.',
          x: 80,
          y: 260,
          width: 900,
          height: 120,
          fontSize: 72,
          fontFamily: 'Space Grotesk',
          color: '#F5F5F2',
          visible: true,
          animation: { type: 'slide', duration: 0.45, delay: idx * 0.08, easing: 'expo-out', iterationCount: 1 },
        } as any,
        {
          id: `m_${idx}`,
          type: 'text',
          name: 'Kicker',
          text: 'KREATHIEF STUDIO',
          x: 80,
          y: 180,
          width: 500,
          height: 28,
          fontSize: 18,
          fontFamily: 'JetBrains Mono',
          color: '#A1A1AA',
          visible: true,
          animation: { type: 'fade', duration: 0.3, delay: 0.25 + idx * 0.05, easing: 'ease-out', iterationCount: 1 },
        } as any,
      ],
    }));

    const report = evaluateRetentionAndConstitution(goodBoards);
    expect(report.retentionScore).toBeGreaterThanOrEqual(95);
    expect(report.constitutionScore).toBe(100);
    expect(report.grayscalePassRate).toBe(100);
    expect(report.grayscaleFindings).toHaveLength(0);
  });
});

describe('Named Motion Recipes & 19 Multi-Artboard Transitions', () => {
  it('ships all 4 named recipes producing editable vector/text layers with animations', () => {
    expect(MOTION_RECIPES.map((r) => r.name)).toEqual([
      'One Container Morph',
      'Curved Cursor + Click',
      'Exact Ring Gauge',
      'Vox Collage + Arrow',
    ]);

    for (const recipe of MOTION_RECIPES) {
      const layers = buildMotionRecipeLayers(recipe.id, 1080, 1350);
      expect(layers.length).toBeGreaterThanOrEqual(4);
      expect(layers.every((l) => l.locked === false)).toBe(true);
      expect(layers.some((l) => l.type === 'text')).toBe(true);
      expect(layers.some((l) => l.type !== 'text')).toBe(true);
      expect(layers.some((l) => Boolean(l.animation))).toBe(true);
    }

    const ringLayers = buildMotionRecipeLayers('exact-ring-gauge', 1080, 1350);
    expect(ringLayers.some((l) => Boolean(l.animation?.trimPath))).toBe(true);
  });

  it('exposes all 19 multi-artboard transitions', () => {
    expect(ARTBOARD_TRANSITION_OPTIONS).toHaveLength(19);
  });
});
