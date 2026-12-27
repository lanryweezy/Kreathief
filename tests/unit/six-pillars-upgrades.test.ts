import { describe, it, expect, vi } from 'vitest';
import type { Artboard, Layer, ShapeLayer, TextLayer } from '../../types';
import {
  computeTrimPathDashStyle,
  evaluateKeyframeTracks,
  getParentLayerChain,
  solveCubicBezier,
  upsertKeyframeOnTracks,
} from '../../utils/motion/keyframeGraph';
import { evaluateLayerMotionWithParent, hasAnyMotion } from '../../utils/motion/motionEngine';
import { exportArtboardToLottieEmbedHtml, exportArtboardToLottieJson } from '../../services/lottieExportService';
import { connectAudioMasteringChain, EQ_BAND_SPECS, getMasteringPreset } from '../../utils/motion/audioMastering';
import { detectSilenceSegments } from '../../utils/motion/silenceTrimmer';
import {
  buildAnimatedChartLayers,
  buildProceduralDuplicatorLayers,
  parseMotionDataset,
} from '../../utils/motion/proceduralMotion';

describe('Six Strategic Pillar Upgrades', () => {
  it('1a. solves cubic-Bezier timing curves including overshoot and exact endpoints', () => {
    expect(solveCubicBezier(0, [0.34, 1.56, 0.64, 1])).toBe(0);
    expect(solveCubicBezier(1, [0.34, 1.56, 0.64, 1])).toBe(1);
    expect(solveCubicBezier(0.5, [0, 0, 1, 1])).toBeCloseTo(0.5, 4);
    expect(solveCubicBezier(0.5, [0.34, 1.56, 0.64, 1])).toBeGreaterThan(0.8);
  });

  it('1b. evaluates per-property keyframe tracks and upserts cleanly without mutating inputs', () => {
    let tracks = upsertKeyframeOnTracks(undefined, 'x', { time: 0, value: -100, cubicBezier: [0, 0, 1, 1] });
    tracks = upsertKeyframeOnTracks(tracks, 'x', { time: 1, value: 100 });
    tracks = upsertKeyframeOnTracks(tracks, 'opacity', { time: 0, value: 0 });
    tracks = upsertKeyframeOnTracks(tracks, 'opacity', { time: 1, value: 1 });
    const mid = evaluateKeyframeTracks(tracks, 0.5);
    expect(mid.dx).toBeCloseTo(0, 3);
    expect(mid.opacity).toBeCloseTo(0.5, 3);
    expect(
      hasAnyMotion({ type: 'none', duration: 0, delay: 0, easing: 'linear', iterationCount: 1, keyframes: tracks })
    ).toBe(true);
  });

  it('1c. resolves cycle-safe null/layer parenting chains and composes animated transforms', () => {
    const parent: ShapeLayer = {
      id: 'parent',
      name: 'Null Rig',
      type: 'rectangle',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      color: '#111111',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      animation: {
        type: 'none',
        duration: 1,
        delay: 0,
        easing: 'linear',
        iterationCount: 1,
        parentLayerId: 'child', // intentional cycle to verify cycle safety
        keyframes: [
          {
            property: 'x',
            keyframes: [
              { time: 0, value: 0 },
              { time: 1, value: 200 },
            ],
          },
        ],
      },
    } as ShapeLayer;
    const child: ShapeLayer = {
      ...parent,
      id: 'child',
      name: 'Child',
      animation: {
        type: 'none',
        duration: 1,
        delay: 0,
        easing: 'linear',
        iterationCount: 1,
        parentLayerId: 'parent',
        keyframes: [
          {
            property: 'y',
            keyframes: [
              { time: 0, value: 0 },
              { time: 1, value: 80 },
            ],
          },
        ],
      },
    } as ShapeLayer;
    const chain = getParentLayerChain(child, [parent, child]);
    expect(chain.map((l) => l.id)).toEqual(['parent']);
    const composed = evaluateLayerMotionWithParent(child, [parent, child], 0.5, 2);
    expect(composed.dx).toBeCloseTo(100, 1);
    expect(composed.dy).toBeCloseTo(40, 1);
  });

  it('1d. computes SVG trim path stroke-dasharray / stroke-dashoffset', () => {
    const full = computeTrimPathDashStyle(0, 100, 0, 200);
    expect(full.isHidden).toBe(false);
    expect(full.strokeDasharray).toBe('200.00 200.00');
    const hidden = computeTrimPathDashStyle(40, 40, 0, 200);
    expect(hidden.isHidden).toBe(true);
  });

  it('3. exports spec-compliant Lottie JSON (5.12.1) with parenting/trim paths and interactive HTML embed', () => {
    const rect: ShapeLayer = {
      id: 'l_rect',
      name: 'Hero Bar',
      type: 'rectangle',
      x: 100,
      y: 200,
      width: 300,
      height: 80,
      color: '#3b82f6',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      animation: {
        type: 'slide',
        direction: 'up',
        duration: 0.6,
        delay: 0.1,
        easing: 'expo-out',
        iterationCount: 1,
        cubicBezier: [0.16, 1, 0.3, 1],
        trimPath: { enabled: true, start: 0, end: 85, offset: 0 },
      },
    } as ShapeLayer;
    const title: TextLayer = {
      id: 'l_title',
      name: 'Title',
      type: 'text',
      text: 'Hello Lottie',
      x: 100,
      y: 120,
      width: 500,
      height: 60,
      fontSize: 48,
      fontFamily: 'Inter',
      fontWeight: '700',
      color: '#ffffff',
      textAlign: 'left',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      animation: {
        type: 'fade',
        duration: 0.5,
        delay: 0,
        easing: 'ease-out',
        iterationCount: 1,
        parentLayerId: 'l_rect',
      },
    } as TextLayer;
    const board: Artboard = {
      id: 'ab_lottie',
      name: 'Lottie Scene',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#09090b',
      layers: [rect, title] as Layer[],
    };

    const json = exportArtboardToLottieJson(board, { fps: 30, durationSec: 3 }) as any;
    expect(json.v).toBe('5.12.1');
    expect(json.fr).toBe(30);
    expect(json.op).toBe(90);
    expect(json.layers.length).toBe(3); // 2 layers + bg solid
    const lottieTitle = json.layers.find((l: any) => l.nm === 'Title');
    expect(lottieTitle.parent).toBe(1);
    const lottieRect = json.layers.find((l: any) => l.nm === 'Hero Bar');
    expect(lottieRect.shapes[0].it.some((it: any) => it.ty === 'tm')).toBe(true);

    const html = exportArtboardToLottieEmbedHtml(board, { fps: 30, durationSec: 3 });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('lottie-data');
    expect(html).toContain('Hello Lottie');
  });

  it('4a. connects 5-band parametric EQ and brickwall limiter chain', () => {
    const mockNode = () => {
      const n: any = {
        type: '',
        frequency: { value: 0 },
        Q: { value: 0 },
        gain: { value: 0 },
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 0 },
        attack: { value: 0 },
        release: { value: 0 },
        connect: vi.fn((next: any) => next),
        disconnect: vi.fn(),
      };
      return n;
    };
    const mockCtx: any = {
      createBiquadFilter: vi.fn(() => mockNode()),
      createDynamicsCompressor: vi.fn(() => mockNode()),
    };
    const source: any = mockNode();
    const preset = getMasteringPreset('broadcast-voice');
    const handle = connectAudioMasteringChain(mockCtx, source, { presetId: preset.id });
    expect(handle.bands).toHaveLength(EQ_BAND_SPECS.length);
    expect(handle.bands[3].gain.value).toBe(preset.gainsDb[3]);
    expect(handle.limiter).not.toBeNull();
    expect(handle.limiter!.threshold.value).toBe(-1.5);
    handle.setGains([1, 2, 3, 4, 5]);
    expect(handle.bands[4].gain.value).toBe(5);
    handle.dispose();
    expect(handle.bands[0].disconnect).toHaveBeenCalledTimes(1);
  });

  it('4b. trims 0.2s+ silence gaps from voiceover RMS envelope', () => {
    const sr = 1000;
    const samples = new Float32Array(1200);
    // Speech 0..0.3s, silence 0.3..0.8s (0.5s), speech 0.8..1.2s
    for (let i = 0; i < 300; i++) {
      samples[i] = 0.4;
    }
    for (let i = 800; i < 1200; i++) {
      samples[i] = 0.4;
    }
    const report = detectSilenceSegments(samples, sr, { minSilenceSec: 0.2, paddingSec: 0.05 });
    expect(report.silentRanges).toHaveLength(1);
    expect(report.savedSeconds).toBeCloseTo(0.4, 1);
    expect(report.keepRanges).toHaveLength(2);
    expect(report.trimmedDuration).toBeLessThan(report.originalDuration);
  });

  it('5. parses CSV/JSON datasets into animated chart layers and generates radial/grid duplicator clones', () => {
    const csvRows = parseMotionDataset('label,value\nJan,20\nFeb,50\nMar,80');
    expect(csvRows).toHaveLength(3);
    const jsonRows = parseMotionDataset('[{"label":"A","value":10},{"label":"B","value":40}]');
    expect(jsonRows).toHaveLength(2);

    const chartLayers = buildAnimatedChartLayers(csvRows, {
      artboardWidth: 1080,
      artboardHeight: 1080,
      title: 'Sales',
      orientation: 'vertical',
    });
    expect(chartLayers.length).toBe(1 + 3 * 3); // title + 3*(bar+val+lbl)

    const src: ShapeLayer = {
      id: 'dot',
      name: 'Dot',
      type: 'circle',
      x: 500,
      y: 500,
      width: 40,
      height: 40,
      color: '#ffffff',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
    } as ShapeLayer;
    const clones = buildProceduralDuplicatorLayers(src, {
      mode: 'radial',
      count: 5,
      radius: 150,
      staggerDelaySec: 0.1,
    });
    expect(clones).toHaveLength(5);
    expect(clones[0].animation?.delay).toBeCloseTo(0.1, 3);
    expect(clones[4].animation?.delay).toBeCloseTo(0.5, 3);
  });
});
