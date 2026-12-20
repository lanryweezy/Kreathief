import {
  Layer,
  AnimationSettings,
  ArtboardCameraPreset,
  ArtboardMotionOverlayPreset,
  ArtboardMotionSettings,
} from '../types';
import { v4 as uuidv4 } from 'uuid';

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
    const textVal = ((layer as any).text || '').toLowerCase();
    if (/^(order|shop|buy|book|claim|get tickets|rsvp|discover)/i.test(textVal)) {
      return 'cta';
    }
    if ((layer.fontSize || 0) >= 88 || name.includes('macro') || name.includes('masthead')) {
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
    name.includes('badge')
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
      // Viral 0-3s thumb-stop hook: instant hero snap -> kinetic headline -> bouncing CTA
      if (role === 'background') {
        anim = { type: 'zoom', direction: 'in', duration: 1.4, delay: 0, easing: 'ease-out', iterationCount: 1 };
      } else if (role === 'hero-image') {
        anim = { type: 'zoom', direction: 'in', duration: 0.45, delay: 0.08, easing: 'bounce', iterationCount: 1 };
      } else if (role === 'macro-text' || role === 'headline') {
        anim = { type: 'slide', direction: 'up', duration: 0.4, delay: 0.22, easing: 'ease-out', iterationCount: 1 };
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
        anim = { type: 'slide', direction: 'up', duration: 0.95, delay: 0.3, easing: 'ease-out', iterationCount: 1 };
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
