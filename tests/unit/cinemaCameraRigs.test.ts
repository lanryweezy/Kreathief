import { describe, it, expect } from 'vitest';
import {
  CINEMA_CAMERA_AND_OPTICAL_PRESETS,
  CINEMA_CAMERA_RIGS,
  CINEMA_CAMERA_RIG_SELECT_OPTIONS,
  CINEMA_OPTICAL_PRESETS,
  CINEMA_OPTICAL_SELECT_OPTIONS,
  composeCinemaDirectorPrompt,
  getCinemaPresetById,
} from '../../constants/cinemaCameraRigs';
import { buildFrontierVideoPayload } from '../../services/falVideoService';

describe('constants/cinemaCameraRigs.ts — Task 6 Higgsfield-Style Cinema Camera Rigs & Optical Presets', () => {
  it('exposes all 8 required camera rig and optical lens presets', () => {
    const ids = CINEMA_CAMERA_AND_OPTICAL_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      'crash-zoom',
      'dolly-push-in',
      'orbit-360',
      'fpv-flythrough',
      'crane-reveal',
      'handheld-docu',
      'anamorphic-35mm',
      'shallow-f14',
    ]);
    expect(CINEMA_CAMERA_RIGS).toHaveLength(6);
    expect(CINEMA_OPTICAL_PRESETS).toHaveLength(2);
    expect(CINEMA_CAMERA_RIG_SELECT_OPTIONS).toHaveLength(6);
    expect(CINEMA_OPTICAL_SELECT_OPTIONS).toHaveLength(3); // Clean + 2 optical looks
  });

  it('deterministically composes camera rig + optical lens + intensity scaling + typography safe-zone framing', () => {
    const composed = composeCinemaDirectorPrompt({
      basePrompt: 'Golden cathedral light rays illuminating stage',
      rigId: 'crash-zoom',
      opticalId: 'anamorphic-35mm',
      intensity: 1.5,
      preserveTypographySafeZone: true,
    });

    expect(composed.prompt).toContain('Golden cathedral light rays');
    expect(composed.prompt).toContain('crash zoom');
    expect(composed.prompt).toContain('35mm Kodak Vision3');
    expect(composed.prompt).toContain('typography margins');
    expect(composed.negativePrompt).toContain('static camera');
    expect(composed.negativePrompt).toContain('harsh digital sharpening');
    // Crash zoom base zoom=8 * 1.5 = 12 -> strictly clamped to 10
    expect(composed.cameraControl?.type).toBe('simple');
    expect(composed.cameraControl?.config).toEqual({ zoom: 10 });
    expect(composed.cfgScale).toBeGreaterThan(0);
    expect(composed.recommendedModel).toBe('fal-ai/kling-video/v3/pro/image-to-video');
  });

  it('scales negative & multi-axis camera controls cleanly for 360 Orbit and Crane Reveal and plugs into falVideoService', () => {
    const orbitLow = composeCinemaDirectorPrompt({
      basePrompt: 'Luxury sneaker floating over chrome pedestal',
      rigId: 'orbit-360',
      opticalId: 'shallow-f14',
      intensity: 0.5,
    });
    expect(orbitLow.cameraControl?.config).toEqual({ horizontal: 3, pan: -2 });
    expect(orbitLow.prompt).toContain('f/1.4');

    const payload = buildFrontierVideoPayload({
      model: orbitLow.recommendedModel,
      prompt: orbitLow.prompt,
      negativePrompt: orbitLow.negativePrompt,
      imageUrl: 'https://cdn.kreathief.com/sneaker.png',
      cameraControl: orbitLow.cameraControl,
      cfgScale: orbitLow.cfgScale,
    });

    expect(payload.camera_control).toEqual({ type: 'simple', config: { horizontal: 3, pan: -2 } });
    expect(payload.cfg_scale).toBe(0.65);

    const crane = getCinemaPresetById('crane-reveal');
    expect(crane?.cameraControl?.config).toEqual({ vertical: 6, tilt: -4, zoom: -2 });
    expect(getCinemaPresetById('none')).toBeUndefined();
  });
});
