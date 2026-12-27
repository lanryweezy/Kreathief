import {
  Artboard,
  ArtboardAudioTrack,
  ArtboardCaptionTrack,
  ArtboardVideoBackdrop,
  KaraokeCaptionStyle,
  Layer,
  AnimationSettings,
  ArtboardCameraPreset,
  ArtboardMotionOverlayPreset,
  ArtboardMotionSettings,
} from '../types';
import { v4 as uuidv4 } from '../utils/uuid';
import {
  VOICEOVER_VOICE_PRESETS,
  buildTimedWordsFromScript,
  extractArtboardTextHighlights,
  generateVoiceoverScript,
  generateVoiceoverTrack,
  transcribeAudioWithWhisper,
  type VoiceoverModelId,
  type VoiceoverScriptCategory,
} from './falAudioService';
import { buildReelArtboardFromFlyer } from './flyerToReelService';
import { KARAOKE_STYLE_PRESETS } from '../utils/motion/karaokeCaptions';
import {
  FalVideoError,
  generateFrontierVideo,
  type FrontierVideoModelId,
  type GeneratedFrontierVideoResult,
  type VideoAspectRatio,
  type VideoDurationOption,
  type VideoJobProgress,
} from './falVideoService';
import {
  animateBetweenArtboards,
  inferBridgeAspectRatio,
  renderArtboardKeyframeDataUrl,
} from './artboardBridgeService';
import {
  composeCinemaDirectorPrompt,
  type CinemaCameraRigId,
  type CinemaOpticalPresetId,
} from '../constants/cinemaCameraRigs';
import { createArtboardVideoBackdrop } from '../utils/motion/videoBackdropSync';

export type MotionStyle = 'cyberpunk' | 'luxury' | 'brutalism' | 'fluid';
export type MotionChoreographyPreset =
  | 'ad_hook'
  | 'luxury'
  | 'concert_hype'
  | 'fintech_clean'
  | 'streetwear'
  | 'qsr_promo'
  | 'sleek'
  | 'party'
  | 'corporate'
  | 'playful'
  | 'none';
export type SemanticLayerRole =
  | 'background'
  | 'macro-text'
  | 'hero-image'
  | 'headline'
  | 'microcopy'
  | 'cta'
  | 'accent'
  | 'unknown';

export interface MotionCurve {
  duration: number; // in milliseconds
  delay: number; // in milliseconds
  easing: (t: number) => number;
}

export interface LayerAnimationTransform {
  x?: number;
  y?: number;
  scale?: number;
  opacity?: number;
  rotation?: number;
  letterSpacing?: number;
  blur?: number;
}

export interface LayerMotionState {
  role: SemanticLayerRole;
  initial: LayerAnimationTransform;
  target: LayerAnimationTransform;
  curve: MotionCurve;
  isStaggeredChild?: boolean;
}

export interface VirtualCamera {
  type: 'static' | 'dolly-zoom' | 'pan-right' | 'shaky-cam' | 'beat-punch';
  intensity: number;
}

/**
 * Maps an AI Director VirtualCamera directive onto Kreathief's deterministic ArtboardCameraPreset.
 */
export function virtualCameraToArtboardCamera(camera: VirtualCamera): {
  camera: ArtboardCameraPreset;
  cameraIntensity: number;
} {
  switch (camera.type) {
    case 'dolly-zoom':
      return { camera: 'dolly-push', cameraIntensity: camera.intensity };
    case 'pan-right':
      return { camera: 'ken-burns', cameraIntensity: camera.intensity };
    case 'shaky-cam':
      return { camera: 'handheld', cameraIntensity: camera.intensity };
    case 'beat-punch':
      return { camera: 'beat-punch', cameraIntensity: camera.intensity };
    default:
      return { camera: 'static', cameraIntensity: 1 };
  }
}

/**
 * Returns the matched VirtualCamera + Animated FX Overlay for every 1-click choreography preset.
 */
export function getPresetArtboardMotion(preset: MotionChoreographyPreset, bpm = 124): Partial<ArtboardMotionSettings> {
  const map: Record<
    MotionChoreographyPreset,
    { cam: VirtualCamera; overlay: ArtboardMotionOverlayPreset; overlayIntensity: number }
  > = {
    ad_hook: { cam: { type: 'dolly-zoom', intensity: 1.1 }, overlay: 'none', overlayIntensity: 1 },
    luxury: { cam: { type: 'pan-right', intensity: 0.9 }, overlay: 'gold-dust', overlayIntensity: 1 },
    concert_hype: { cam: { type: 'beat-punch', intensity: 1.25 }, overlay: 'laser-sweep', overlayIntensity: 1.1 },
    fintech_clean: { cam: { type: 'pan-right', intensity: 0.6 }, overlay: 'none', overlayIntensity: 1 },
    streetwear: { cam: { type: 'shaky-cam', intensity: 1.0 }, overlay: 'light-leak', overlayIntensity: 0.9 },
    qsr_promo: { cam: { type: 'dolly-zoom', intensity: 1.2 }, overlay: 'none', overlayIntensity: 1 },
    sleek: { cam: { type: 'pan-right', intensity: 0.75 }, overlay: 'light-leak', overlayIntensity: 0.7 },
    party: { cam: { type: 'beat-punch', intensity: 1.15 }, overlay: 'confetti', overlayIntensity: 1.1 },
    corporate: { cam: { type: 'static', intensity: 1 }, overlay: 'none', overlayIntensity: 1 },
    playful: { cam: { type: 'shaky-cam', intensity: 0.8 }, overlay: 'confetti', overlayIntensity: 0.85 },
    none: { cam: { type: 'static', intensity: 1 }, overlay: 'none', overlayIntensity: 1 },
  };
  const spec = map[preset] || map.none;
  const mappedCam = virtualCameraToArtboardCamera(spec.cam);
  return {
    camera: mappedCam.camera,
    cameraIntensity: mappedCam.cameraIntensity,
    overlay: spec.overlay,
    overlayIntensity: spec.overlayIntensity,
    bpm,
  };
}

export const Easing = {
  cubicOut: (t: number) => --t * t * t + 1,
  expoOut: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  backOut: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  springOut: (t: number) => {
    if (t <= 0) {
      return 0;
    }
    if (t >= 1) {
      return 1;
    }
    return 1 - Math.exp(-6 * t) * Math.cos(12 * t);
  },
  elasticOut: (t: number) => {
    const p = 0.3;
    return Math.pow(2, -10 * t) * Math.sin(((t - p / 4) * (2 * Math.PI)) / p) + 1;
  },
  glitch: (t: number) => {
    if (t < 0.2) {
      return 0;
    }
    if (t < 0.25) {
      return 0.8;
    }
    if (t < 0.3) {
      return 0.2;
    }
    if (t < 0.4) {
      return 0.9;
    }
    if (t < 0.8) {
      return 1;
    }
    if (t < 0.85) {
      return 0.7;
    }
    return 1;
  },
  linear: (t: number) => t,
};

export function classifyLayerRole(layer: Layer, canvasWidth: number, canvasHeight: number): SemanticLayerRole {
  const name = (layer.name || '').toLowerCase();
  const provRole = (layer.aiProvenance?.role || '').toLowerCase();

  if (
    provRole === 'background' ||
    name.includes('base') ||
    name.includes('bg') ||
    name.includes('backdrop') ||
    name.includes('scrim') ||
    (layer.width >= canvasWidth * 0.95 && layer.height >= canvasHeight * 0.95 && layer.type !== 'text')
  ) {
    return 'background';
  }

  if (
    provRole === 'cta' ||
    name.includes('cta') ||
    name.includes('button') ||
    name.includes('order') ||
    name.includes('shop')
  ) {
    return 'cta';
  }

  if (provRole === 'hero-cutout' || name.includes('hero') || name.includes('focal') || name.includes('cutout')) {
    return 'hero-image';
  }

  if (layer.type === 'text') {
    const textVal = ((layer as any).text || '').trim().toLowerCase();
    if (
      /^(order|shop|buy|book|claim|get tickets|get started|rsvp|discover|try\b|start free|sign up|join\b|apply\b|download|watch|learn more|visit\b)/i.test(
        textVal
      )
    ) {
      return 'cta';
    }
    if (
      (layer.fontSize || 0) >= 88 ||
      name.includes('macro') ||
      name.includes('masthead') ||
      name.includes('stat') ||
      name.includes('metric') ||
      name.includes('kpi') ||
      /^[+$£€₦]?\d[\d,.]*(?:\s*[–-]\s*[$£€₦]?\d[\d,.]*)?(?:%|x|fps|dpi|k|m)?$/i.test(textVal)
    ) {
      return 'macro-text';
    }
    if ((layer.fontSize || 0) >= 36 || name.includes('headline') || name.includes('title')) {
      return 'headline';
    }
    return 'microcopy';
  }

  if (layer.type === 'image') {
    if (provRole === 'vector-accent' || name.includes('badge') || name.includes('sticker') || name.includes('icon')) {
      return 'accent';
    }
    return 'hero-image';
  }

  if (
    name.includes('accent') ||
    name.includes('breaker') ||
    name.includes('pill') ||
    name.includes('rule') ||
    name.includes('divider') ||
    name.includes('badge') ||
    name.includes('mark') ||
    name.includes('underline') ||
    name.includes('bar') ||
    name.includes('card')
  ) {
    return 'accent';
  }

  return 'unknown';
}

/**
 * Semantic 3-Plane Choreography Engine:
 * Assigns role-specific animations, timings, and easing curves to every layer on an artboard
 * so backgrounds, hero subjects, headlines, accents, and CTAs animate like a motion designer's timeline.
 */
export function buildRoleChoreography(
  layers: Layer[],
  canvasWidth: number,
  canvasHeight: number,
  preset: MotionChoreographyPreset
): Map<string, AnimationSettings> {
  const result = new Map<string, AnimationSettings>();
  if (preset === 'none') {
    for (const l of layers) {
      result.set(l.id, { type: 'none', duration: 0, delay: 0, easing: 'linear', iterationCount: 1 });
    }
    return result;
  }

  let headlineIdx = 0;
  let microIdx = 0;
  let accentIdx = 0;

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const role = classifyLayerRole(layer, canvasWidth, canvasHeight);
    let anim: AnimationSettings = {
      type: 'fade',
      duration: 0.6,
      delay: i * 0.1,
      easing: 'ease-out',
      iterationCount: 1,
    };

    if (preset === 'ad_hook') {
      // Viral 0-3s thumb-stop hook: instant hero snap -> staggered kinetic headlines -> pulsing CTA
      if (role === 'background') {
        anim = { type: 'zoom', direction: 'in', duration: 1.4, delay: 0, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'hero-image') {
        anim = {
          type: 'zoom',
          direction: 'in',
          duration: 0.45,
          delay: 0.08,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        };
      } else if (role === 'macro-text' || role === 'headline') {
        anim = {
          type: 'slide',
          direction: 'up',
          duration: 0.42,
          delay: Number((0.2 + headlineIdx++ * 0.08).toFixed(2)),
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        };
      } else if (role === 'cta') {
        anim = { type: 'pulse', duration: 0.9, delay: 0.55, easing: 'ease-in-out', iterationCount: 'infinite' };
      } else if (role === 'accent') {
        anim = { type: 'bounce', duration: 0.5, delay: 0.35 + accentIdx++ * 0.08, easing: 'bounce', iterationCount: 1 };
      } else {
        anim = { type: 'fade', duration: 0.45, delay: 0.36 + microIdx++ * 0.08, easing: 'ease-out', iterationCount: 1 };
      }
    } else if (preset === 'luxury') {
      if (role === 'background') {
        anim = { type: 'fade', duration: 1.2, delay: 0, easing: 'ease-in-out', iterationCount: 1 };
      } else if (role === 'hero-image') {
        anim = { type: 'float', duration: 2.4, delay: 0.2, easing: 'ease-in-out', iterationCount: 'infinite' };
      } else if (role === 'macro-text' || role === 'headline') {
        anim = {
          type: 'slide',
          direction: 'up',
          duration: 0.95,
          delay: Number((0.3 + headlineIdx++ * 0.14).toFixed(2)),
          easing: 'expo-out',
          cubicBezier: [0.22, 1, 0.36, 1],
          iterationCount: 1,
        };
      } else if (role === 'cta') {
        anim = { type: 'fade', duration: 0.8, delay: 0.75, easing: 'ease-out', iterationCount: 1 };
      } else {
        anim = {
          type: 'fade',
          duration: 0.85,
          delay: 0.45 + microIdx++ * 0.12,
          easing: 'ease-in-out',
          iterationCount: 1,
        };
      }
    } else if (preset === 'concert_hype') {
      if (role === 'background') {
        anim = { type: 'zoom', direction: 'in', duration: 0.9, delay: 0, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'hero-image') {
        anim = { type: 'zoom', direction: 'in', duration: 0.42, delay: 0.1, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'macro-text' || role === 'headline') {
        anim = { type: 'slide', direction: 'left', duration: 0.38, delay: 0.2, easing: 'bounce', iterationCount: 1 };
      } else if (role === 'cta') {
        anim = { type: 'bounce', duration: 0.55, delay: 0.5, easing: 'bounce', iterationCount: 1 };
      } else if (role === 'accent') {
        anim = {
          type: 'shake',
          duration: 0.45,
          delay: 0.32 + accentIdx++ * 0.06,
          easing: 'ease-out',
          iterationCount: 1,
        };
      } else {
        anim = {
          type: 'slide',
          direction: 'up',
          duration: 0.35,
          delay: 0.3 + microIdx++ * 0.06,
          easing: 'ease-out',
          iterationCount: 1,
        };
      }
    } else if (preset === 'fintech_clean') {
      if (role === 'background') {
        anim = { type: 'fade', duration: 0.7, delay: 0, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'hero-image') {
        anim = { type: 'slide', direction: 'up', duration: 0.75, delay: 0.12, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'macro-text' || role === 'headline') {
        anim = { type: 'slide', direction: 'up', duration: 0.6, delay: 0.24, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'cta') {
        anim = { type: 'zoom', direction: 'in', duration: 0.45, delay: 0.52, easing: 'ease-out', iterationCount: 1 };
      } else {
        anim = { type: 'fade', duration: 0.5, delay: 0.36 + microIdx++ * 0.08, easing: 'ease-out', iterationCount: 1 };
      }
    } else if (preset === 'qsr_promo') {
      if (role === 'background') {
        anim = { type: 'fade', duration: 0.6, delay: 0, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'hero-image') {
        anim = { type: 'bounce', duration: 0.65, delay: 0.1, easing: 'bounce', iterationCount: 1 };
      } else if (role === 'macro-text' || role === 'headline') {
        anim = { type: 'zoom', direction: 'in', duration: 0.45, delay: 0.22, easing: 'bounce', iterationCount: 1 };
      } else if (role === 'accent') {
        anim = { type: 'pulse', duration: 1.0, delay: 0.4, easing: 'ease-in-out', iterationCount: 'infinite' };
      } else if (role === 'cta') {
        anim = { type: 'bounce', duration: 0.55, delay: 0.55, easing: 'bounce', iterationCount: 1 };
      } else {
        anim = {
          type: 'slide',
          direction: 'up',
          duration: 0.4,
          delay: 0.32 + microIdx++ * 0.08,
          easing: 'ease-out',
          iterationCount: 1,
        };
      }
    } else if (preset === 'streetwear') {
      if (role === 'background') {
        anim = { type: 'fade', duration: 0.5, delay: 0, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'hero-image') {
        anim = { type: 'zoom', direction: 'in', duration: 0.45, delay: 0.1, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'macro-text' || role === 'headline') {
        anim = { type: 'slide', direction: 'right', duration: 0.4, delay: 0.2, easing: 'ease-out', iterationCount: 1 };
      } else {
        anim = {
          type: 'zoom',
          direction: 'in',
          duration: 0.4,
          delay: 0.32 + microIdx++ * 0.08,
          easing: 'ease-out',
          iterationCount: 1,
        };
      }
    } else if (preset === 'sleek') {
      anim = {
        type: 'slide',
        direction: role === 'hero-image' ? 'up' : 'right',
        duration: 0.75,
        delay: role === 'background' ? 0 : 0.12 + i * 0.1,
        easing: 'ease-out',
        iterationCount: 1,
      };
    } else if (preset === 'party') {
      anim = {
        type: role === 'background' ? 'fade' : 'bounce',
        duration: 0.6,
        delay: role === 'background' ? 0 : 0.1 + i * 0.1,
        easing: 'bounce',
        iterationCount: 1,
      };
    } else if (preset === 'corporate') {
      anim = {
        type: 'fade',
        duration: 0.9,
        delay: role === 'background' ? 0 : 0.12 + i * 0.12,
        easing: 'ease-in-out',
        iterationCount: 1,
      };
    } else if (preset === 'playful') {
      anim = {
        type: role === 'background' ? 'fade' : 'rotate',
        duration: 0.8,
        delay: role === 'background' ? 0 : 0.1 + i * 0.1,
        easing: 'ease-out',
        iterationCount: 1,
      };
    }

    result.set(layer.id, { ...anim, delay: Number((anim.delay || 0).toFixed(2)) });
  }

  return result;
}

export function buildLayerMotionState(layer: Layer, role: SemanticLayerRole, style: MotionStyle): LayerMotionState {
  const state: LayerMotionState = {
    role,
    initial: { opacity: 0, scale: 1, x: layer.x, y: layer.y, rotation: layer.rotation || 0, blur: 0 },
    target: {
      opacity: layer.opacity !== undefined ? layer.opacity : 1,
      scale: 1,
      x: layer.x,
      y: layer.y,
      rotation: layer.rotation || 0,
      blur: 0,
    },
    curve: { duration: 3000, delay: 0, easing: Easing.cubicOut },
  };

  if (style === 'luxury') {
    state.curve.duration = 4000;
    if (role === 'hero-image') {
      state.initial.scale = 1.1;
      state.target.scale = 1.0;
      state.initial.blur = 20; // Depth of field focus pull!
      state.target.blur = 0;
    }
    if (role === 'headline') {
      state.initial.y = layer.y + 60;
      const currentSpacing = (layer as any).letterSpacing || 0;
      state.initial.letterSpacing = currentSpacing + 30;
      state.target.letterSpacing = currentSpacing;
      state.initial.blur = 10;
    }
  } else if (style === 'cyberpunk') {
    state.curve.duration = 2000;
    if (role === 'macro-text' || role === 'headline') {
      state.curve.easing = Easing.glitch;
    }
    if (role === 'accent') {
      state.initial.scale = 0;
      state.curve.easing = Easing.elasticOut;
    }
    if (role === 'hero-image') {
      state.initial.scale = 1.3;
      state.initial.blur = 30;
      state.target.scale = 1.0;
      state.curve.easing = Easing.cubicOut;
    }
  } else if (style === 'brutalism') {
    state.curve.duration = 1500;
    state.curve.easing = Easing.elasticOut;
    if (role === 'headline') {
      state.initial.x = layer.x - 300;
    }
    if (role === 'hero-image') {
      state.initial.rotation = (layer.rotation || 0) - 25;
    }
  }

  return state;
}

/**
 * Advanced Kinetic Typography:
 * Splits a single text layer into multiple individual character layers,
 * pre-calculating staggered delays for a cascading animation effect.
 */
export function splitTextLayerForStagger(layer: Layer, staggerDelayMs: number = 50): Layer[] {
  if (layer.type !== 'text' || !layer.text) {
    return [layer];
  }

  const chars = layer.text.split('');
  const newLayers: Layer[] = [];

  // Very rough approximation of font width based on fontSize and a standard ratio (since we don't have DOM measureText here)
  const estimatedCharWidth = (layer.fontSize || 24) * 0.6 + (layer.letterSpacing || 0);

  let currentX = layer.x;

  for (let i = 0; i < chars.length; i++) {
    const charLayer: Layer = {
      ...layer,
      id: `${layer.id}_char_${i}_${uuidv4().slice(0, 4)}`,
      name: `${layer.name} (Char ${i})`,
      text: chars[i],
      x: currentX,
      // Store the requested delay in a custom property so videoExportService can read it
      motionDelayOverride: i * staggerDelayMs,
    } as any;

    newLayers.push(charLayer);
    currentX += estimatedCharWidth;
  }

  return newLayers;
}

export function interpolateLayer(layer: Layer, state: LayerMotionState, t: number): Layer {
  // Respect delay and duration when t is normalized [0..1] over total timeline
  const totalMs = Math.max(1, (state.curve.delay || 0) + (state.curve.duration || 1000));
  const currentMs = Math.max(0, t) * totalMs;
  const elapsedAfterDelay = Math.max(0, currentMs - (state.curve.delay || 0));
  const adjustedT = Math.min(1, elapsedAfterDelay / Math.max(1, state.curve.duration || 1000));

  const eased = state.curve.easing(adjustedT);
  const lerp = (start: number, end: number) => start + (end - start) * eased;
  const cloned = { ...layer };

  if (state.initial.opacity !== undefined && state.target.opacity !== undefined) {
    cloned.opacity = lerp(state.initial.opacity, state.target.opacity);
  }
  if (state.initial.x !== undefined && state.target.x !== undefined) {
    cloned.x = lerp(state.initial.x, state.target.x);
  }
  if (state.initial.y !== undefined && state.target.y !== undefined) {
    cloned.y = lerp(state.initial.y, state.target.y);
  }
  if (state.initial.rotation !== undefined && state.target.rotation !== undefined) {
    cloned.rotation = lerp(state.initial.rotation, state.target.rotation);
  }
  if (state.initial.letterSpacing !== undefined && state.target.letterSpacing !== undefined && cloned.type === 'text') {
    cloned.letterSpacing = lerp(state.initial.letterSpacing, state.target.letterSpacing);
  }
  if (state.initial.blur !== undefined && state.target.blur !== undefined) {
    // Inject custom blur property for the canvas renderer to read
    (cloned as any).currentBlur = lerp(state.initial.blur, state.target.blur);
  }

  if (state.initial.scale !== undefined && state.target.scale !== undefined) {
    const scale = lerp(state.initial.scale, state.target.scale);
    if (scale !== 1) {
      const dw = layer.width * scale - layer.width;
      const dh = layer.height * scale - layer.height;
      cloned.width = layer.width * scale;
      cloned.height = layer.height * scale;
      cloned.x = layer.x - dw / 2;
      cloned.y = layer.y - dh / 2;
    }
  }

  return cloned;
}

// =============================================================================
// Task 11 — Multimodal AI Motion Director Engines (Voiceover, Captions, Cinema)
// =============================================================================

export interface VerticalReelDefaults {
  category: VoiceoverScriptCategory;
  choreographyPreset: MotionChoreographyPreset;
  voicePresetId: string;
  captionStyle: KaraokeCaptionStyle;
  bpm: number;
}

/**
 * Automatically infers the design vertical (church, club, real_estate, product)
 * from the active artboard's name and visible text layers so prompts like
 * "Turn this flyer into a 10-second voiced Reel with captions" pick the ideal voice,
 * BPM, choreography, and karaoke style with zero manual setup.
 */
export function detectFlyerVerticalFromArtboard(
  artboard: Artboard | null | undefined,
  hintText = ''
): VoiceoverScriptCategory {
  const combined = [artboard?.name || '', ...extractArtboardTextHighlights(artboard), hintText].join(' ').toLowerCase();

  if (
    /\b(church|pastor|apostle|prophet|bishop|sunday\s*service|vigil|night\s*of\s*fire|shiloh|harvest|crusade|prayer|worship|anointing|miracle|gospel|fellowship|ministry|crossover|revival)\b/i.test(
      combined
    )
  ) {
    return 'church';
  }
  if (
    /\b(club|dj|detty|rave|party|afterparty|vip\s*table|nightlife|concert|shutdown|afrobeat|amapiano|lounge|bottle\s*service|turn\s*up|live\s*band|festival)\b/i.test(
      combined
    )
  ) {
    return 'club';
  }
  if (
    /\b(real\s*estate|duplex|villa|penthouse|apartment|bedroom|detached|inspection|mortgage|land\s*for\s*sale|plot|waterfront|luxury\s*home|estate|realtor|for\s*rent|for\s*sale)\b/i.test(
      combined
    )
  ) {
    return 'real_estate';
  }
  return 'product';
}

export function getVerticalReelDefaults(category: VoiceoverScriptCategory): VerticalReelDefaults {
  switch (category) {
    case 'church':
      return {
        category: 'church',
        choreographyPreset: 'luxury',
        voicePresetId: 'church-authority',
        captionStyle: 'hormozi-gold',
        bpm: 96,
      };
    case 'club':
      return {
        category: 'club',
        choreographyPreset: 'concert_hype',
        voicePresetId: 'club-hype',
        captionStyle: 'neon-pill',
        bpm: 126,
      };
    case 'real_estate':
      return {
        category: 'real_estate',
        choreographyPreset: 'fintech_clean',
        voicePresetId: 'luxury-executive',
        captionStyle: 'clean-subtitle',
        bpm: 104,
      };
    case 'product':
    default:
      return {
        category: 'product',
        choreographyPreset: 'ad_hook',
        voicePresetId: 'promo-commercial',
        captionStyle: 'capcut-pop',
        bpm: 118,
      };
  }
}

export interface DirectVoiceoverOptions {
  script?: string;
  category?: VoiceoverScriptCategory;
  voicePresetId?: string;
  model?: VoiceoverModelId;
  speed?: number;
  targetDurationSec?: number;
  onStatus?: (status: string) => void;
}

export interface DirectVoiceoverResult {
  voiceoverTrack: ArtboardAudioTrack;
  scriptText: string;
  voiceLabel: string;
  model: VoiceoverModelId;
  creditsUsed: number;
  detectedCategory: VoiceoverScriptCategory;
}

/**
 * Generates an AI voiceover tailored to the active artboard's real copy and vertical
 * (Church, Club, Real Estate, Product) and returns a waveform-analyzed ArtboardAudioTrack.
 */
export async function generate_voiceover(
  artboard: Artboard,
  options: DirectVoiceoverOptions = {}
): Promise<DirectVoiceoverResult> {
  const category: VoiceoverScriptCategory =
    options.category || detectFlyerVerticalFromArtboard(artboard, options.script);
  const defaults = getVerticalReelDefaults(category);
  const targetSec = Math.max(4, Math.min(30, options.targetDurationSec || 10));
  const scriptText = options.script?.trim()
    ? options.script.trim()
    : await generateVoiceoverScript({
        category,
        artboard,
        targetDurationSec: targetSec,
      });

  const matchedVoice = options.voicePresetId || defaults.voicePresetId || VOICEOVER_VOICE_PRESETS[0].id;
  const model: VoiceoverModelId = options.model || 'fal-ai/minimax/speech-02-turbo';

  const { track, result } = await generateVoiceoverTrack({
    text: scriptText,
    model,
    voicePresetId: matchedVoice,
    speed: options.speed,
    onStatus: options.onStatus,
  });

  return {
    voiceoverTrack: track,
    scriptText: result.scriptText,
    voiceLabel: result.voiceLabel,
    model: result.model,
    creditsUsed: result.creditsUsed,
    detectedCategory: category,
  };
}

export interface DirectAutoCaptionsOptions {
  audioUrl?: string;
  style?: KaraokeCaptionStyle;
  language?: string;
  wordsPerLine?: number;
  positionY?: number;
  fontSize?: number;
  onStatus?: (status: string) => void;
}

export interface DirectAutoCaptionsResult {
  captionTrack: ArtboardCaptionTrack;
  wordCount: number;
}

/**
 * Runs fal-ai/whisper (chunk_level: 'word') on the active artboard's voiceover or soundtrack
 * and returns a CapCut-style karaoke ArtboardCaptionTrack.
 */
export async function generate_auto_captions(
  artboard: Artboard,
  options: DirectAutoCaptionsOptions = {}
): Promise<DirectAutoCaptionsResult> {
  const sourceTrack = artboard.motionSettings?.voiceoverTrack || artboard.motionSettings?.audioTrack || null;
  const audioUrl = options.audioUrl?.trim() || sourceTrack?.url || '';
  if (!audioUrl) {
    throw new Error('Attach or generate a voiceover/audio track before generating auto-captions.');
  }

  const styleId: KaraokeCaptionStyle = options.style || 'capcut-pop';
  const stylePreset = KARAOKE_STYLE_PRESETS.find((p) => p.id === styleId) || KARAOKE_STYLE_PRESETS[0];

  const baseTrack = await transcribeAudioWithWhisper({
    audioUrl,
    language: options.language,
    style: stylePreset.id,
    wordsPerLine: options.wordsPerLine || 4,
    fallbackScript: sourceTrack?.scriptText,
    fallbackDurationSec: sourceTrack?.duration,
    onStatus: options.onStatus,
  });

  const captionTrack: ArtboardCaptionTrack = {
    ...baseTrack,
    style: stylePreset.id,
    highlightColor: stylePreset.highlightColor,
    textColor: stylePreset.textColor,
    uppercase: stylePreset.uppercase,
    positionY: options.positionY ?? baseTrack.positionY ?? 0.74,
    fontSize: options.fontSize ?? baseTrack.fontSize ?? 58,
  };

  return {
    captionTrack,
    wordCount: captionTrack.words.length,
  };
}

export interface DirectCinemaVideoOptions {
  prompt?: string;
  model?: FrontierVideoModelId;
  rigId?: CinemaCameraRigId;
  opticalId?: CinemaOpticalPresetId;
  cameraIntensity?: number;
  duration?: VideoDurationOption;
  generateAudio?: boolean;
  endArtboard?: Artboard | null;
  vignetteOverlay?: number;
  signal?: AbortSignal;
  onProgress?: (progress: VideoJobProgress) => void;
  renderKeyframeFn?: (artboard: Artboard) => Promise<string>;
  generateVideoFn?: typeof generateFrontierVideo;
}

export interface DirectCinemaVideoResult {
  video: GeneratedFrontierVideoResult;
  videoBackdrop: ArtboardVideoBackdrop;
  aspectRatio: VideoAspectRatio;
  durationSec: number;
}

/**
 * Renders the active artboard as a deterministic WYSIWYG keyframe (plus optional End Artboard
 * for Start/End bridging) and generates a cinema video backdrop with Kling v3 Pro / Seedance Pro / Veo 3.
 */
export async function animate_artboard_to_cinema_video(
  artboard: Artboard,
  options: DirectCinemaVideoOptions = {}
): Promise<DirectCinemaVideoResult> {
  if (options.endArtboard && options.endArtboard.id !== artboard.id) {
    const bridged = await animateBetweenArtboards({
      startArtboard: artboard,
      endArtboard: options.endArtboard,
      model: options.model || 'fal-ai/kling-video/v3/pro/image-to-video',
      prompt: options.prompt,
      rigId: options.rigId || 'dolly-push-in',
      opticalId: options.opticalId || 'none',
      cameraIntensity: options.cameraIntensity ?? 1.0,
      duration: options.duration || '5',
      generateAudio: options.generateAudio ?? false,
      preserveTypographySafeZone: true,
      signal: options.signal,
      onProgress: options.onProgress,
      renderKeyframeFn: options.renderKeyframeFn,
      generateVideoFn: options.generateVideoFn,
    });
    return {
      video: bridged.video,
      videoBackdrop: {
        ...bridged.videoBackdrop,
        vignetteOverlay: options.vignetteOverlay ?? bridged.videoBackdrop.vignetteOverlay ?? 0.16,
      },
      aspectRatio: bridged.aspectRatio,
      durationSec: bridged.video.durationSec,
    };
  }

  const aspectRatio = inferBridgeAspectRatio(artboard);
  const renderKeyframe = options.renderKeyframeFn || ((ab: Artboard) => renderArtboardKeyframeDataUrl(ab));
  const videoRunner = options.generateVideoFn || generateFrontierVideo;

  const startFrameDataUrl = await renderKeyframe(artboard);
  const composed = composeCinemaDirectorPrompt({
    basePrompt:
      options.prompt?.trim() ||
      `Cinematic studio animation bringing "${artboard.name || 'this poster'}" to life with volumetric lighting and smooth depth parallax`,
    rigId: options.rigId || 'dolly-push-in',
    opticalId: options.opticalId || 'none',
    intensity: options.cameraIntensity ?? 1.0,
    preserveTypographySafeZone: true,
  });

  const model: FrontierVideoModelId = options.model || composed.recommendedModel;
  const video = await videoRunner({
    model,
    prompt: composed.prompt,
    negativePrompt: composed.negativePrompt,
    imageUrl: startFrameDataUrl,
    aspectRatio,
    duration: options.duration || '5',
    generateAudio: options.generateAudio ?? false,
    cfgScale: composed.cfgScale,
    cameraControl: composed.cameraControl,
    signal: options.signal,
    onProgress: options.onProgress,
  });

  const videoBackdrop = createArtboardVideoBackdrop({
    videoUrl: video.videoUrl,
    posterUrl: startFrameDataUrl,
    name: `${artboard.name || 'Artboard'} Cinema Backdrop`,
    model: video.model,
    duration: video.durationSec,
    muted: !video.hasNativeAudio,
    vignetteOverlay: options.vignetteOverlay ?? 0.16,
  });

  return {
    video,
    videoBackdrop,
    aspectRatio,
    durationSec: video.durationSec,
  };
}

export interface TurnFlyerIntoVoicedReelOptions {
  category?: VoiceoverScriptCategory;
  script?: string;
  targetDurationSec?: number;
  voicePresetId?: string;
  voiceModel?: VoiceoverModelId;
  includeCaptions?: boolean;
  captionStyle?: KaraokeCaptionStyle;
  choreographyPreset?: MotionChoreographyPreset;
  bpm?: number;
  targetX?: number;
  onStatus?: (status: string) => void;
}

export interface TurnFlyerIntoVoicedReelResult {
  artboard: Artboard;
  durationSec: number;
  category: VoiceoverScriptCategory;
  voiceover: DirectVoiceoverResult;
  captionTrack: ArtboardCaptionTrack | null;
  captionSource: 'whisper' | 'script_fallback' | 'none';
}

/**
 * Atomic 1-shot orchestrator for prompts like:
 * "Turn this church flyer into a 10-second voiced Reel with captions"
 *
 * 1. Auto-detects vertical (church/club/real_estate/product) from canvas text.
 * 2. Drafts & synthesizes AI voiceover matched to vertical and targetDurationSec.
 * 3. Runs Whisper word-level auto-captions (gracefully falling back to script-weighted
 *    karaoke timings if Whisper fails so the voiced Reel is never lost).
 * 4. Reflows poster to 1080x1920 9:16 with 3-stage choreography, virtual camera, FX overlay,
 *    Reels safe-zone guide, voiceover track, and karaoke captions attached atomically.
 */
export async function turn_flyer_into_voiced_reel(
  sourceArtboard: Artboard,
  options: TurnFlyerIntoVoicedReelOptions = {}
): Promise<TurnFlyerIntoVoicedReelResult> {
  const category = options.category || detectFlyerVerticalFromArtboard(sourceArtboard, options.script);
  const defaults = getVerticalReelDefaults(category);
  const targetSec = Math.max(5, Math.min(30, Math.round(options.targetDurationSec || 10)));

  options.onStatus?.(`Synthesizing ${category.replace('_', ' ')} voiceover...`);
  const voiceover = await generate_voiceover(sourceArtboard, {
    category,
    script: options.script,
    voicePresetId: options.voicePresetId || defaults.voicePresetId,
    model: options.voiceModel || 'fal-ai/minimax/speech-02-turbo',
    targetDurationSec: targetSec,
    onStatus: options.onStatus,
  });

  const resolvedCaptionStyle = options.captionStyle || defaults.captionStyle;
  const stylePreset = KARAOKE_STYLE_PRESETS.find((p) => p.id === resolvedCaptionStyle) || KARAOKE_STYLE_PRESETS[0];

  let captionTrack: ArtboardCaptionTrack | null = null;
  let captionSource: 'whisper' | 'script_fallback' | 'none' = 'none';

  if (options.includeCaptions !== false) {
    const tempBoard: Artboard = {
      ...sourceArtboard,
      motionSettings: {
        ...(sourceArtboard.motionSettings || {}),
        voiceoverTrack: voiceover.voiceoverTrack,
      },
    };
    try {
      options.onStatus?.('Aligning word-level karaoke captions with Whisper...');
      const cap = await generate_auto_captions(tempBoard, {
        style: resolvedCaptionStyle,
        onStatus: options.onStatus,
      });
      captionTrack = cap.captionTrack;
      captionSource = 'whisper';
    } catch {
      // Never discard a generated voiceover Reel if Whisper hits a transient error:
      // fall back cleanly to deterministic script-weighted karaoke word timings.
      const fallbackWords = buildTimedWordsFromScript(
        voiceover.scriptText,
        voiceover.voiceoverTrack.duration || targetSec
      );
      if (fallbackWords.length > 0) {
        captionTrack = {
          id: `captions-fallback-${Date.now()}`,
          language: 'en',
          fullText: voiceover.scriptText,
          words: fallbackWords,
          style: stylePreset.id,
          enabled: true,
          positionY: 0.74,
          fontSize: 58,
          wordsPerLine: 4,
          highlightColor: stylePreset.highlightColor,
          textColor: stylePreset.textColor,
          uppercase: stylePreset.uppercase,
          sourceAudioUrl: voiceover.voiceoverTrack.url,
        };
        captionSource = 'script_fallback';
      }
    }
  }

  options.onStatus?.('Reflowing poster to 1080x1920 9:16 Reel with 3-stage choreography...');
  const { artboard, durationSec } = buildReelArtboardFromFlyer(sourceArtboard, {
    preset: options.choreographyPreset || defaults.choreographyPreset,
    bpm: options.bpm || defaults.bpm,
    targetX: options.targetX,
    voiceoverTrack: voiceover.voiceoverTrack,
    captionTrack,
  });

  const finalDurationSec = Math.max(durationSec, targetSec);

  return {
    artboard,
    durationSec: finalDurationSec,
    category,
    voiceover,
    captionTrack,
    captionSource,
  };
}

export { FalVideoError };
