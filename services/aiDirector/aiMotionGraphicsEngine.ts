/**
 * AI Motion Graphics Engine
 *
 * Equips Kreathief's AI agent to direct full motion graphics:
 *   1. Per-layer 3-stage animation (Enter + Idle Loop + Exit + Kinetic Typography + Physics Easing)
 *   2. Scene Virtual Camera (ken-burns, dolly-push, beat-punch, handheld) + Animated FX Overlays
 *      (gold-dust, confetti, laser-sweep, light-leak)
 *   3. Musical BPM beat-grid quantization (Afrobeats 112 BPM, Amapiano/Club 126 BPM, Worship 92 BPM)
 *   4. Multi-scene Motion Storyboard generator (Hook -> Reveal -> CTA) for 9:16 Reels/WhatsApp Status,
 *      1:1 Square, and 16:9 YouTube intros.
 */

import type {
  AnimationSettings,
  Artboard,
  ArtboardCameraPreset,
  ArtboardMotionOverlayPreset,
  ArtboardMotionSettings,
  KineticTextAnimation,
  Layer,
  LayerExitAnimation,
  LayerLoopAnimation,
  TextLayer,
} from '../../types';
import { computeSafeZoneBounds } from '../agentSuperpowers';

export type MotionGraphicStyle =
  | 'church-glory'
  | 'lagos-club'
  | 'luxury-editorial'
  | 'kinetic-promo'
  | 'streetwear-hype'
  | 'fintech-clean';

export interface LayerMotionPatchSpec {
  layerId: string;
  type?: AnimationSettings['type'];
  direction?: AnimationSettings['direction'];
  duration?: number;
  delay?: number;
  easing?: AnimationSettings['easing'];
  loopType?: LayerLoopAnimation['type'];
  loopSpeed?: number;
  loopIntensity?: number;
  exitType?: LayerExitAnimation['type'];
  exitDuration?: number;
  exitDelay?: number;
  kineticText?: KineticTextAnimation;
}

export interface StoryboardSceneInput {
  title: string;
  subtitle?: string;
  cta?: string;
  durationSec?: number;
  kineticText?: KineticTextAnimation;
}

export interface MotionStoryboardOptions {
  title: string;
  style?: MotionGraphicStyle;
  format?: '9:16' | '1:1' | '16:9' | '4:5';
  bpm?: number;
  scenes?: StoryboardSceneInput[];
}

interface StylePaletteSpec {
  bg: string;
  headlineColor: string;
  subColor: string;
  accentColor: string;
  headingFont: string;
  bodyFont: string;
  camera: ArtboardCameraPreset;
  cameraIntensity: number;
  overlay: ArtboardMotionOverlayPreset;
  overlayIntensity: number;
  defaultBpm: number;
  defaultKinetic: KineticTextAnimation;
  defaultEasing: AnimationSettings['easing'];
}

const MOTION_STYLE_MAP: Record<MotionGraphicStyle, StylePaletteSpec> = {
  'church-glory': {
    bg: 'linear-gradient(145deg, #090D1F 0%, #1B1040 55%, #2D1854 100%)',
    headlineColor: '#F5C542',
    subColor: '#F8FAFC',
    accentColor: '#D97706',
    headingFont: 'Montserrat',
    bodyFont: 'Inter',
    camera: 'dolly-push',
    cameraIntensity: 0.9,
    overlay: 'gold-dust',
    overlayIntensity: 1.0,
    defaultBpm: 96,
    defaultKinetic: 'mask-rise',
    defaultEasing: 'expo-out',
  },
  'lagos-club': {
    bg: 'linear-gradient(145deg, #070510 0%, #1E083A 55%, #3B0764 100%)',
    headlineColor: '#FFFFFF',
    subColor: '#F472B6',
    accentColor: '#38BDF8',
    headingFont: 'Syne',
    bodyFont: 'Space Grotesk',
    camera: 'beat-punch',
    cameraIntensity: 1.25,
    overlay: 'laser-sweep',
    overlayIntensity: 1.15,
    defaultBpm: 124,
    defaultKinetic: 'glitch-decode',
    defaultEasing: 'spring',
  },
  'luxury-editorial': {
    bg: '#0B0B10',
    headlineColor: '#F5D076',
    subColor: '#E2E8F0',
    accentColor: '#C59B43',
    headingFont: 'Playfair Display',
    bodyFont: 'Inter',
    camera: 'ken-burns',
    cameraIntensity: 0.75,
    overlay: 'gold-dust',
    overlayIntensity: 0.7,
    defaultBpm: 92,
    defaultKinetic: 'mask-rise',
    defaultEasing: 'expo-out',
  },
  'kinetic-promo': {
    bg: '#0E101A',
    headlineColor: '#FFFFFF',
    subColor: '#38BDF8',
    accentColor: '#F43F5E',
    headingFont: 'Bebas Neue',
    bodyFont: 'Montserrat',
    camera: 'dolly-push',
    cameraIntensity: 1.1,
    overlay: 'confetti',
    overlayIntensity: 0.95,
    defaultBpm: 120,
    defaultKinetic: 'word-pop',
    defaultEasing: 'back-out',
  },
  'streetwear-hype': {
    bg: '#101116',
    headlineColor: '#FFFFFF',
    subColor: '#A3E635',
    accentColor: '#F97316',
    headingFont: 'Syne',
    bodyFont: 'Space Grotesk',
    camera: 'handheld',
    cameraIntensity: 1.0,
    overlay: 'light-leak',
    overlayIntensity: 0.9,
    defaultBpm: 116,
    defaultKinetic: 'char-wave',
    defaultEasing: 'spring',
  },
  'fintech-clean': {
    bg: '#0B132B',
    headlineColor: '#FFFFFF',
    subColor: '#93C5FD',
    accentColor: '#3B82F6',
    headingFont: 'Space Grotesk',
    bodyFont: 'Inter',
    camera: 'ken-burns',
    cameraIntensity: 0.55,
    overlay: 'none',
    overlayIntensity: 0.5,
    defaultBpm: 108,
    defaultKinetic: 'typewriter',
    defaultEasing: 'expo-out',
  },
};

function makeMotionId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function inferMotionStyleFromPrompt(prompt: string): MotionGraphicStyle {
  const p = (prompt || '').toLowerCase();
  if (/\b(church|pastor|vigil|shiloh|sunday|gospel|worship|harvest|revival|anointing)\b/.test(p)) {
    return 'church-glory';
  }
  if (/\b(club|dj|party|rave|detty|afrobeats|amapiano|nightlife|vip|lounge)\b/.test(p)) {
    return 'lagos-club';
  }
  if (/\b(luxury|gold|perfume|watch|jewelry|editorial|fashion|gala)\b/.test(p)) {
    return 'luxury-editorial';
  }
  if (/\b(streetwear|hoodie|sneaker|drop|skate|merch|y2k)\b/.test(p)) {
    return 'streetwear-hype';
  }
  if (/\b(fintech|saas|app|startup|tech|corporate|bank|product)\b/.test(p)) {
    return 'fintech-clean';
  }
  return 'kinetic-promo';
}

/**
 * Merges a fine-grained 3-stage animation patch onto a layer cleanly.
 */
export function buildMergedLayerAnimation(
  existing: AnimationSettings | undefined,
  patch: Omit<LayerMotionPatchSpec, 'layerId'>
): AnimationSettings {
  const base: AnimationSettings = existing || {
    type: 'fade',
    duration: 0.65,
    delay: 0,
    easing: 'expo-out',
    iterationCount: 1,
  };
  const nextLoop: LayerLoopAnimation | undefined =
    patch.loopType !== undefined
      ? {
          type: patch.loopType,
          duration: patch.loopSpeed
            ? Math.max(0.4, Math.min(6, Number((2 / patch.loopSpeed).toFixed(2))))
            : base.loop?.duration || 2.0,
          intensity:
            patch.loopIntensity !== undefined
              ? Math.max(0.1, Math.min(3, Number(patch.loopIntensity)))
              : (base.loop?.intensity ?? 1),
        }
      : base.loop;

  const nextExit: LayerExitAnimation | undefined =
    patch.exitType !== undefined
      ? {
          type: patch.exitType,
          duration:
            patch.exitDuration !== undefined
              ? Math.max(0.1, Math.min(5, Number(patch.exitDuration)))
              : base.exit?.duration || 0.4,
          startTime:
            patch.exitDelay !== undefined ? Math.max(0, Math.min(30, Number(patch.exitDelay))) : base.exit?.startTime,
        }
      : base.exit;

  return {
    ...base,
    iterationCount: base.iterationCount ?? 1,
    ...(patch.type !== undefined ? { type: patch.type } : {}),
    ...(patch.direction !== undefined ? { direction: patch.direction } : {}),
    ...(patch.duration !== undefined ? { duration: Math.max(0.1, Math.min(8, Number(patch.duration))) } : {}),
    ...(patch.delay !== undefined ? { delay: Math.max(0, Math.min(30, Number(patch.delay))) } : {}),
    ...(patch.easing !== undefined ? { easing: patch.easing } : {}),
    ...(patch.kineticText !== undefined ? { textKinetic: patch.kineticText } : {}),
    ...(nextLoop ? { loop: nextLoop } : {}),
    ...(nextExit ? { exit: nextExit } : {}),
  };
}

/**
 * Quantizes every animated layer's delay & duration onto a musical BPM beat grid.
 */
export function quantizeLayersToBpm(
  layers: Layer[],
  bpm: number,
  subdivision: 'beat' | 'half-beat' = 'half-beat'
): { layers: Layer[]; beatSec: number; quantizedCount: number } {
  const safeBpm = Math.max(60, Math.min(200, Math.round(bpm || 120)));
  const beatSec = 60 / safeBpm;
  const stepSec = subdivision === 'half-beat' ? beatSec / 2 : beatSec;
  let quantizedCount = 0;

  const visibleOrder = layers.map((l, idx) => ({ l, idx })).filter(({ l }) => l.visible !== false);

  const orderIndexMap = new Map(visibleOrder.map((entry, rank) => [entry.l.id, rank]));

  const nextLayers = layers.map((layer) => {
    if (layer.visible === false) {
      return layer;
    }
    const rank = orderIndexMap.get(layer.id) ?? 0;
    const prevAnim: AnimationSettings = layer.animation || {
      type: layer.type === 'text' ? 'slide' : 'zoom',
      direction: 'up',
      duration: Number((beatSec * 1.0).toFixed(3)),
      delay: Number((rank * stepSec).toFixed(3)),
      easing: 'spring',
      iterationCount: 1,
    };

    const rawDelay = typeof prevAnim.delay === 'number' && prevAnim.delay > 0 ? prevAnim.delay : rank * stepSec;
    const snappedDelay = Number((Math.round(rawDelay / stepSec) * stepSec).toFixed(3));
    const snappedDuration = Number(
      Math.max(stepSec, Math.round((prevAnim.duration || beatSec) / stepSec) * stepSec).toFixed(3)
    );

    quantizedCount++;
    return {
      ...layer,
      animation: {
        ...prevAnim,
        type: prevAnim.type === 'none' ? (layer.type === 'text' ? 'slide' : 'zoom') : prevAnim.type,
        delay: snappedDelay,
        duration: snappedDuration,
      },
    };
  });

  return { layers: nextLayers, beatSec: Number(beatSec.toFixed(3)), quantizedCount };
}

/**
 * Builds a complete multi-scene Motion Graphics Storyboard (2-4 coordinated artboards)
 * with kinetic typography, 3-stage Enter/Loop/Exit choreography, Virtual Camera, and FX Overlays.
 */
export function buildMotionGraphicsStoryboard(
  options: MotionStoryboardOptions,
  startX = 0
): { artboards: Artboard[]; style: MotionGraphicStyle; bpm: number; totalDurationSec: number } {
  const style = options.style || inferMotionStyleFromPrompt(options.title);
  const spec = MOTION_STYLE_MAP[style] || MOTION_STYLE_MAP['kinetic-promo'];
  const bpm = Math.max(60, Math.min(200, Math.round(options.bpm || spec.defaultBpm)));
  const beatSec = 60 / bpm;

  const dims =
    options.format === '1:1'
      ? { width: 1080, height: 1080 }
      : options.format === '16:9'
        ? { width: 1920, height: 1080 }
        : options.format === '4:5'
          ? { width: 1080, height: 1350 }
          : { width: 1080, height: 1920 };

  const safe = computeSafeZoneBounds(dims.width, dims.height);
  const safeW = Math.max(240, safe.right - safe.left);
  const safeH = Math.max(300, safe.bottom - safe.top);

  const defaultScenes: StoryboardSceneInput[] = [
    {
      title: options.title.toUpperCase(),
      subtitle: 'Get ready for an unforgettable experience',
      durationSec: 3.5,
      kineticText: spec.defaultKinetic,
    },
    {
      title: 'WHAT TO EXPECT',
      subtitle: 'Live highlights, bold energy & key details',
      durationSec: 3.5,
      kineticText: 'word-pop',
    },
    {
      title: 'JOIN US LIVE',
      subtitle: 'Save the date and share with a friend',
      cta: 'RESERVE YOUR SPOT',
      durationSec: 3.5,
      kineticText: 'mask-rise',
    },
  ];

  const scenes = (options.scenes && options.scenes.length > 0 ? options.scenes : defaultScenes).slice(0, 5);
  let cursorX = startX;
  let totalDurationSec = 0;

  const artboards: Artboard[] = scenes.map((scene, sceneIdx) => {
    const durationSec = Math.max(2, Math.min(12, Number(scene.durationSec || 3.5)));
    totalDurationSec += durationSec;
    const exitStart = Number(Math.max(durationSec - 0.55, beatSec * 3).toFixed(2));
    const headFontSize = Math.round(Math.min(88, Math.max(48, dims.width * 0.068)));
    const subFontSize = Math.round(Math.min(36, Math.max(24, dims.width * 0.028)));
    const headY = Math.round(safe.top + safeH * 0.24);
    const subY = Math.round(headY + headFontSize * 2.1);

    const layers: Layer[] = [
      // Accent kinetic pill / badge
      {
        id: makeMotionId('shp_accent'),
        type: 'rectangle',
        name: `Scene ${sceneIdx + 1} Accent Bar`,
        x: safe.left,
        y: Math.max(safe.top + 12, headY - 34),
        width: Math.round(safeW * 0.26),
        height: 10,
        cornerRadius: 6,
        color: spec.accentColor,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        animation: {
          type: 'slide',
          direction: 'left',
          duration: Number((beatSec * 0.9).toFixed(2)),
          delay: 0,
          easing: spec.defaultEasing,
          iterationCount: 1,
          loop: { type: 'pulse', duration: 2.0, intensity: 0.4 },
          exit: { type: 'fade', duration: 0.35, startTime: exitStart },
        },
      } as any,
      // Kinetic Headline
      {
        id: makeMotionId('txt_head'),
        type: 'text',
        name: `Scene ${sceneIdx + 1} Headline`,
        x: safe.left,
        y: headY,
        width: safeW,
        height: Math.round(headFontSize * 1.9),
        text: scene.title,
        fontSize: headFontSize,
        fontFamily: spec.headingFont,
        fontWeight: '900',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.1,
        textTransform: 'none',
        color: spec.headlineColor,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        animation: {
          type: 'slide',
          direction: 'up',
          duration: Number((beatSec * 1.2).toFixed(2)),
          delay: Number((beatSec * 0.25).toFixed(2)),
          easing: spec.defaultEasing,
          iterationCount: 1,
          textKinetic: scene.kineticText || spec.defaultKinetic,
          loop: sceneIdx === 0 ? { type: 'float', duration: 2.2, intensity: 0.35 } : undefined,
          exit: { type: 'slide', direction: 'up', duration: 0.4, startTime: exitStart },
        },
      } as TextLayer,
    ];

    if (scene.subtitle) {
      layers.push({
        id: makeMotionId('txt_sub'),
        type: 'text',
        name: `Scene ${sceneIdx + 1} Subtitle`,
        x: safe.left,
        y: Math.min(safe.bottom - 140, subY),
        width: safeW,
        height: Math.round(subFontSize * 2.2),
        text: scene.subtitle,
        fontSize: subFontSize,
        fontFamily: spec.bodyFont,
        fontWeight: '600',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.25,
        textTransform: 'none',
        color: spec.subColor,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        animation: {
          type: 'fade',
          direction: 'up',
          duration: Number((beatSec * 1.0).toFixed(2)),
          delay: Number((beatSec * 0.9).toFixed(2)),
          easing: 'expo-out',
          iterationCount: 1,
          exit: { type: 'fade', duration: 0.35, startTime: exitStart },
        },
      } as TextLayer);
    }

    if (scene.cta) {
      const ctaY = Math.round(safe.bottom - 96);
      layers.push({
        id: makeMotionId('txt_cta'),
        type: 'text',
        name: `Scene ${sceneIdx + 1} CTA`,
        x: safe.left,
        y: ctaY,
        width: safeW,
        height: 60,
        text: scene.cta,
        fontSize: Math.max(24, Math.round(dims.width * 0.026)),
        fontFamily: spec.headingFont,
        fontWeight: '800',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'left',
        letterSpacing: 1,
        lineHeight: 1.2,
        textTransform: 'uppercase',
        color: spec.headlineColor,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        animation: {
          type: 'zoom',
          duration: Number((beatSec * 0.9).toFixed(2)),
          delay: Number((beatSec * 1.5).toFixed(2)),
          easing: 'back-out',
          iterationCount: 1,
          loop: { type: 'pulse', duration: 1.6, intensity: 0.65 },
          exit: { type: 'fade', duration: 0.35, startTime: exitStart },
        },
      } as TextLayer);
    }

    const motionSettings: ArtboardMotionSettings = {
      camera: spec.camera,
      cameraIntensity: spec.cameraIntensity,
      overlay: spec.overlay,
      overlayIntensity: spec.overlayIntensity,
      bpm,
      socialSafeZone: options.format === '9:16' ? 'reels' : 'none',
    };

    const boardId = makeMotionId(`ab_scene_${sceneIdx + 1}`);
    const board: Artboard = {
      id: boardId,
      name: `Scene ${sceneIdx + 1}: ${scene.title.slice(0, 24)}`,
      x: cursorX,
      y: 0,
      width: dims.width,
      height: dims.height,
      backgroundColor: spec.bg,
      layers,
      motionSettings,
      storyNode: {
        id: boardId,
        connections: [],
        duration: durationSec,
        transition: 'fade',
      },
    };
    cursorX += dims.width + 120;
    return board;
  });

  return { artboards, style, bpm, totalDurationSec };
}
