import { describe, it, expect } from 'vitest';
import {
  applyColorGradeDeltaToPixels,
  computeColorGradeDelta,
  computeColorHistogram,
  computeColorStatistics,
} from '../../utils/colorMatchEngine';
import { applyLutToPixels, evaluateLut3D, parseCubeLut } from '../../utils/lutEngine';
import { ARTBOARD_TRANSITION_OPTIONS } from '../../utils/motion/artboardTransitions';
import { validateArtboardsForVideoExport } from '../../services/renderParityValidator';
import { suggestDialogueSafeCuts } from '../../utils/motion/autoPacingEngine';
import {
  exportSequenceToEdl,
  exportSequenceToPremiereXml,
  formatSmpteTimecode,
} from '../../utils/motion/smpteAndNleExport';
import type { Artboard } from '../../types';

describe('TIMEFRAME- Ported Engines', () => {
  it('1. computes RGB/Luma histograms and applies Lift/Gamma/Gain color matching', () => {
    const warmRef = new Uint8ClampedArray([220, 160, 100, 255, 240, 180, 110, 255, 50, 30, 20, 255, 20, 10, 5, 255]);
    const coolTgt = new Uint8ClampedArray([100, 140, 210, 255, 120, 150, 220, 255, 20, 30, 55, 255, 10, 15, 25, 255]);
    const hist = computeColorHistogram(warmRef);
    expect(hist.red[220]).toBe(1);
    const stats = computeColorStatistics(warmRef);
    expect(stats.pixelCount).toBe(4);
    const delta = computeColorGradeDelta(warmRef, coolTgt);
    expect(delta.offset.r).toBeGreaterThan(0);
    expect(delta.offset.b).toBeLessThan(0);
    const matched = applyColorGradeDeltaToPixels(coolTgt, delta, 0.8);
    expect(matched[0]).toBeGreaterThan(coolTgt[0]);
    expect(matched[2]).toBeLessThan(coolTgt[2]);
  });

  it('2. parses multi-line CRLF .CUBE 3D LUTs (fixing TIMEFRAME- escaped regex bug) and evaluates trilinearly', () => {
    const cube = [
      'TITLE "Identity Warm"',
      'LUT_3D_SIZE 2',
      '0.0   0.0   0.0',
      '1.0   0.0   0.0',
      '0.0   1.0   0.0',
      '1.0   1.0   0.0',
      '0.0   0.0   1.0',
      '1.0   0.0   1.0',
      '0.0   1.0   1.0',
      '1.0   1.0   1.0',
    ].join('\r\n');
    const parsed = parseCubeLut(cube);
    expect(parsed).not.toBeNull();
    expect(parsed!.title).toBe('Identity Warm');
    expect(parsed!.size).toBe(2);
    const mid = evaluateLut3D(parsed!, 0.5, 0.25, 0.75);
    expect(mid[0]).toBeCloseTo(0.5, 4);
    expect(mid[1]).toBeCloseTo(0.25, 4);
    expect(mid[2]).toBeCloseTo(0.75, 4);
    const outPx = applyLutToPixels(new Uint8ClampedArray([128, 64, 192, 255]), parsed!, 1);
    expect(outPx[0]).toBe(128);
  });

  it('3. exposes all 19 multi-artboard transitions', () => {
    expect(ARTBOARD_TRANSITION_OPTIONS).toHaveLength(19);
    expect(ARTBOARD_TRANSITION_OPTIONS.some((t) => t.id === 'iris-circle')).toBe(true);
    expect(ARTBOARD_TRANSITION_OPTIONS.some((t) => t.id === 'split-curtain')).toBe(true);
  });

  it('4. validates ALL layers without early-returning on blob: URLs', () => {
    const boards: Artboard[] = [
      {
        id: 'ab_1',
        name: 'Scene 1',
        x: 0,
        y: 0,
        width: 1080,
        height: 1920,
        layers: [
          {
            id: 'img_blob',
            name: 'Blob Img',
            type: 'image',
            src: 'blob:http://localhost/1',
            x: 0,
            y: 0,
            width: 500,
            height: 500,
            visible: true,
          } as any,
          {
            id: 'nan_layer',
            name: 'Broken Layer',
            type: 'rectangle',
            x: Number.NaN,
            y: 0,
            width: 100,
            height: 100,
            visible: true,
          } as any,
        ],
      },
    ];
    const res = validateArtboardsForVideoExport(boards, 5);
    expect(res.valid).toBe(false);
    expect(res.errorCount).toBe(1);
    expect(res.issues[0].layerId).toBe('nan_layer');
  });

  it('5. nudges cuts +150ms past spoken Whisper caption phrases', () => {
    const cuts = suggestDialogueSafeCuts({
      clips: [{ startTime: 0, duration: 8, name: 'Opening' }],
      bpm: 120,
      musicStartSec: 0,
      musicEndSec: 8,
      captionWords: [{ word: 'hello', start: 5.8, end: 6.4 }],
    });
    const speechCut = cuts.find((c) => c.type === 'cut');
    expect(speechCut).toBeDefined();
    expect(speechCut!.nudgedForSpeech).toBe(true);
    expect(speechCut!.time).toBeCloseTo(6.55, 2);
  });

  it('6. formats SMPTE timecodes and exports valid DaVinci .EDL and Premiere .XML', () => {
    expect(formatSmpteTimecode(65.5, 30)).toBe('00:01:05:15');
    const boards: Artboard[] = [
      { id: 'a1', name: 'Hook', x: 0, y: 0, width: 1080, height: 1920, layers: [], motionSettings: { duration: 4 } },
      { id: 'a2', name: 'CTA', x: 0, y: 0, width: 1080, height: 1920, layers: [], motionSettings: { duration: 3 } },
    ];
    const edl = exportSequenceToEdl(boards, { title: 'Test Reel', fps: 30 });
    expect(edl).toContain('TITLE: TEST REEL');
    expect(edl).toContain('00:00:04:00 00:00:07:00');
    const xml = exportSequenceToPremiereXml(boards, { title: 'Test <Reel>', fps: 30 });
    expect(xml).toContain('<name>Test &lt;Reel&gt;</name>');
    expect(xml).toContain('<duration>210</duration>');
  });
});
