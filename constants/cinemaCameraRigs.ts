/**
 * cinemaCameraRigs.ts
 * Higgsfield-style Cinema Camera Rig & Optical Lens Presets
 *
 * Deterministic prompt directives + 6-axis `camera_control` parameters + `cfg_scale`
 * + negative prompts shared across Motion Studio (`MotionPanel.tsx`) and Node Graph (`/node`).
 */

import type { CinemaCameraControl, FrontierVideoModelId } from '../services/falVideoService';

export type CinemaPresetKind = 'camera_rig' | 'optical_lens';

export type CinemaCameraRigId =
  | 'crash-zoom'
  | 'dolly-push-in'
  | 'orbit-360'
  | 'fpv-flythrough'
  | 'crane-reveal'
  | 'handheld-docu';

export type CinemaOpticalPresetId = 'none' | 'anamorphic-35mm' | 'shallow-f14';

export type CinemaPresetId = CinemaCameraRigId | Exclude<CinemaOpticalPresetId, 'none'>;

export interface CinemaCameraRigPreset {
  id: CinemaPresetId;
  kind: CinemaPresetKind;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
  promptDirective: string;
  negativePromptBoost: string;
  cameraControl?: {
    type: 'simple';
    config: {
      horizontal?: number;
      vertical?: number;
      pan?: number;
      tilt?: number;
      roll?: number;
      zoom?: number;
    };
  };
  defaultCfgScale: number;
  recommendedModel: FrontierVideoModelId;
  accentColor: string;
}

export const CINEMA_CAMERA_RIGS: readonly CinemaCameraRigPreset[] = [
  {
    id: 'crash-zoom',
    kind: 'camera_rig',
    label: 'Crash Zoom',
    shortLabel: 'Crash Zoom',
    badge: 'IMPACT',
    description: 'High-velocity telephoto punch-in locking directly onto the hero subject.',
    promptDirective:
      'explosive cinema crash zoom rapidly punching in toward the hero subject with crisp motion blur at frame edges and locked focus',
    negativePromptBoost: 'static camera, frozen frame, jittery stutter',
    cameraControl: {
      type: 'simple',
      config: { zoom: 8 },
    },
    defaultCfgScale: 0.6,
    recommendedModel: 'fal-ai/kling-video/v3/pro/image-to-video',
    accentColor: '#F59E0B',
  },
  {
    id: 'dolly-push-in',
    kind: 'camera_rig',
    label: 'Dolly Push-In',
    shortLabel: 'Dolly Push',
    badge: 'STUDIO',
    description: 'Weighted cinema dolly gliding smoothly forward with subtle parallax depth.',
    promptDirective:
      'smooth weighted cinema dolly push-in gliding steadily forward along a track with rich foreground-background parallax depth',
    negativePromptBoost: 'shaky camera, handheld wobble, abrupt jump cut',
    cameraControl: {
      type: 'simple',
      config: { zoom: 4, tilt: 1 },
    },
    defaultCfgScale: 0.55,
    recommendedModel: 'fal-ai/kling-video/v3/pro/image-to-video',
    accentColor: '#38BDF8',
  },
  {
    id: 'orbit-360',
    kind: 'camera_rig',
    label: '360 Orbit',
    shortLabel: '360 Orbit',
    badge: 'PRODUCT',
    description: 'Continuous commercial turntable camera arc sweeping around the centerpiece.',
    promptDirective:
      'fluid 360-degree commercial studio camera orbit circling smoothly around the centered hero subject with sculpted rim light reflections',
    negativePromptBoost: 'warped geometry, subject morphing, static lockoff',
    cameraControl: {
      type: 'simple',
      config: { horizontal: 6, pan: -5 },
    },
    defaultCfgScale: 0.65,
    recommendedModel: 'fal-ai/kling-video/v3/pro/image-to-video',
    accentColor: '#A855F7',
  },
  {
    id: 'fpv-flythrough',
    kind: 'camera_rig',
    label: 'FPV Flythrough',
    shortLabel: 'FPV Drone',
    badge: 'KINETIC',
    description: 'High-speed banking FPV drone sweep diving dynamically through the scene.',
    promptDirective:
      'high-speed cinema FPV drone flythrough banking dynamically forward through atmospheric light beams with exhilarating depth velocity',
    negativePromptBoost: 'slow static shot, flat 2d slide, frozen background',
    cameraControl: {
      type: 'simple',
      config: { zoom: 7, roll: 4, pan: 3 },
    },
    defaultCfgScale: 0.5,
    recommendedModel: 'fal-ai/bytedance/seedance/v1/pro/image-to-video',
    accentColor: '#F43F5E',
  },
  {
    id: 'crane-reveal',
    kind: 'camera_rig',
    label: 'Crane Reveal',
    shortLabel: 'Crane Jib',
    badge: 'EPIC',
    description: 'Sweeping upward jib/crane ascent tilting down to unveil the full stage.',
    promptDirective:
      'majestic cinema crane jib reveal ascending smoothly while tilting slightly downward to unveil the grand atmosphere and volumetric lighting',
    negativePromptBoost: 'cramped framing, downward crash, abrupt zoom',
    cameraControl: {
      type: 'simple',
      config: { vertical: 6, tilt: -4, zoom: -2 },
    },
    defaultCfgScale: 0.55,
    recommendedModel: 'fal-ai/veo3.1/image-to-video',
    accentColor: '#10B981',
  },
  {
    id: 'handheld-docu',
    kind: 'camera_rig',
    label: 'Handheld Docu',
    shortLabel: 'Handheld',
    badge: 'RAW',
    description: 'Organic shoulder-rig cinema verite micro-sway for authentic live energy.',
    promptDirective:
      'authentic handheld documentary shoulder-rig camera motion with subtle organic breathing micro-sway and natural live-event energy',
    negativePromptBoost: 'robotic linear pan, artificial CGI stiffness',
    cameraControl: {
      type: 'simple',
      config: { horizontal: 2, vertical: 1, roll: 1 },
    },
    defaultCfgScale: 0.5,
    recommendedModel: 'fal-ai/veo3/fast',
    accentColor: '#FB923C',
  },
] as const;

export const CINEMA_OPTICAL_PRESETS: readonly CinemaCameraRigPreset[] = [
  {
    id: 'anamorphic-35mm',
    kind: 'optical_lens',
    label: 'Anamorphic 35mm Halation',
    shortLabel: '35mm Anamorphic',
    badge: 'FILM',
    description: 'Widescreen anamorphic oval bokeh, warm red-gold halation glow, subtle horizontal lens streak.',
    promptDirective:
      'shot on 35mm Kodak Vision3 film with anamorphic cinema lens, warm highlight halation, delicate horizontal flare, oval background bokeh, fine organic grain',
    negativePromptBoost: 'harsh digital sharpening, cheap smartphone look, flat plastic lighting',
    defaultCfgScale: 0.6,
    recommendedModel: 'fal-ai/veo3.1/image-to-video',
    accentColor: '#EC4899',
  },
  {
    id: 'shallow-f14',
    kind: 'optical_lens',
    label: 'Shallow f/1.4',
    shortLabel: 'Shallow f/1.4',
    badge: 'BOKEH',
    description: '85mm T1.4 cinema prime with razor-sharp subject separation and creamy blurred backdrop.',
    promptDirective:
      'captured on 85mm cinema prime lens wide open at f/1.4, razor-sharp subject focus, creamy shallow depth-of-field bokeh, dramatic studio rim light',
    negativePromptBoost: 'deep busy background focus, flat uniform lighting, low contrast',
    defaultCfgScale: 0.6,
    recommendedModel: 'fal-ai/kling-video/v3/pro/image-to-video',
    accentColor: '#6366F1',
  },
] as const;

export const CINEMA_CAMERA_AND_OPTICAL_PRESETS: readonly CinemaCameraRigPreset[] = [
  ...CINEMA_CAMERA_RIGS,
  ...CINEMA_OPTICAL_PRESETS,
] as const;

export const CINEMA_CAMERA_RIG_SELECT_OPTIONS: ReadonlyArray<{
  value: CinemaCameraRigId;
  label: string;
  badge: string;
}> = CINEMA_CAMERA_RIGS.map((r) => ({
  value: r.id as CinemaCameraRigId,
  label: r.label,
  badge: r.badge,
}));

export const CINEMA_OPTICAL_SELECT_OPTIONS: ReadonlyArray<{
  value: CinemaOpticalPresetId;
  label: string;
  badge: string;
}> = [
  { value: 'none', label: 'Standard Clean Lens', badge: 'CLEAN' },
  ...CINEMA_OPTICAL_PRESETS.map((o) => ({
    value: o.id as CinemaOpticalPresetId,
    label: o.label,
    badge: o.badge,
  })),
];

export function getCinemaPresetById(id?: string): CinemaCameraRigPreset | undefined {
  if (!id || id === 'none') {
    return undefined;
  }
  return CINEMA_CAMERA_AND_OPTICAL_PRESETS.find((p) => p.id === id);
}

export interface ComposeCinemaPromptOptions {
  basePrompt: string;
  rigId?: CinemaCameraRigId | string;
  opticalId?: CinemaOpticalPresetId | string;
  intensity?: number; // 0.5..1.5 (default 1.0)
  preserveTypographySafeZone?: boolean;
}

export interface ComposedCinemaDirectorConfig {
  prompt: string;
  negativePrompt: string;
  cameraControl?: CinemaCameraControl;
  cfgScale: number;
  recommendedModel: FrontierVideoModelId;
}

/**
 * Deterministically combines a user's scene prompt with a Cinema Camera Rig + optional
 * Optical Lens preset + intensity scalar into model-ready prompt, negativePrompt,
 * clamped 6-axis `cameraControl`, and `cfgScale`.
 */
export function composeCinemaDirectorPrompt(opts: ComposeCinemaPromptOptions): ComposedCinemaDirectorConfig {
  const rig = getCinemaPresetById(opts.rigId);
  const optical = opts.opticalId && opts.opticalId !== 'none' ? getCinemaPresetById(opts.opticalId) : undefined;
  const safeIntensity = Number.isFinite(opts.intensity) ? Math.max(0.5, Math.min(1.5, Number(opts.intensity))) : 1.0;

  const promptParts: string[] = [];
  const trimmedBase = (opts.basePrompt || '').trim();
  if (trimmedBase) {
    promptParts.push(trimmedBase);
  }
  if (rig) {
    promptParts.push(rig.promptDirective);
  }
  if (optical && optical.id !== rig?.id) {
    promptParts.push(optical.promptDirective);
  }
  if (opts.preserveTypographySafeZone) {
    promptParts.push('clean balanced framing preserving clear upper and lower typography margins');
  }

  const negParts = [
    'blurry text artifacts, distorted faces, watermark, low resolution, frame flicker',
    rig?.negativePromptBoost,
    optical && optical.id !== rig?.id ? optical.negativePromptBoost : undefined,
  ].filter((p): p is string => Boolean(p && p.trim()));

  let cameraControl: CinemaCameraControl | undefined;
  if (rig?.cameraControl?.config) {
    const scaledCfg: NonNullable<CinemaCameraControl['config']> = {};
    for (const [axis, rawVal] of Object.entries(rig.cameraControl.config)) {
      if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
        const scaled = Math.round(rawVal * safeIntensity);
        scaledCfg[axis as keyof NonNullable<CinemaCameraControl['config']>] = Math.max(-10, Math.min(10, scaled));
      }
    }
    cameraControl = {
      type: rig.cameraControl.type,
      config: scaledCfg,
      promptDirective: rig.promptDirective,
    };
  } else if (rig || optical) {
    cameraControl = {
      promptDirective: [rig?.promptDirective, optical?.promptDirective].filter(Boolean).join(', '),
    };
  }

  const cfgScale = Number((rig?.defaultCfgScale ?? optical?.defaultCfgScale ?? 0.55).toFixed(2));
  const recommendedModel: FrontierVideoModelId =
    rig?.recommendedModel || optical?.recommendedModel || 'fal-ai/kling-video/v3/pro/image-to-video';

  return {
    prompt: promptParts.join('. ').slice(0, 2000),
    negativePrompt: negParts.join(', ').slice(0, 800),
    cameraControl,
    cfgScale,
    recommendedModel,
  };
}
