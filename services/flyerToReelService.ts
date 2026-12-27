/**
 * flyerToReelService.ts
 * 1-Click "Turn Flyer into 9:16 Reel" Engine:
 * Clones & semantically reflows the active artboard into 1080x1920 (9:16 Vertical),
 * applies 3-stage role-aware staggered choreography (Enter + Idle Loop + Exit),
 * configures virtual camera + atmospheric FX overlay + Reels safe-zone guide,
 * and optionally attaches AI Voiceover + Whisper Word-Level Karaoke Captions.
 */

import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, ArtboardAudioTrack, ArtboardCaptionTrack, Layer } from '../types';
import { smartResizeArtboard } from './smartResizeEngine';
import {
  buildRoleChoreography,
  classifyLayerRole,
  getPresetArtboardMotion,
  type MotionChoreographyPreset,
} from './aiMotionDirector';
import { getArtboardMotionDuration } from '../utils/motion/motionEngine';

export interface FlyerToReelOptions {
  preset?: MotionChoreographyPreset;
  bpm?: number;
  targetX?: number;
  voiceoverTrack?: ArtboardAudioTrack | null;
  captionTrack?: ArtboardCaptionTrack | null;
}

export interface FlyerToReelResult {
  artboard: Artboard;
  durationSec: number;
}

/**
 * Deterministically converts any poster/flyer artboard into a 1080x1920 9:16 animated Reel artboard
 * with full 3-stage choreography, virtual camera, and optional voiceover + karaoke captions.
 */
export function buildReelArtboardFromFlyer(
  sourceArtboard: Artboard,
  options: FlyerToReelOptions = {}
): FlyerToReelResult {
  const preset: MotionChoreographyPreset = options.preset || 'ad_hook';
  const bpm = options.bpm || sourceArtboard.motionSettings?.bpm || 124;
  const targetWidth = 1080;
  const targetHeight = 1920;

  // 1. Clone & semantically reflow to 1080x1920 (preserving hierarchy & safe zones)
  const isAlreadyReel = sourceArtboard.width === targetWidth && sourceArtboard.height === targetHeight;
  const resized = isAlreadyReel
    ? {
        ...sourceArtboard,
        layers: (sourceArtboard.layers || []).map((l) => ({
          ...l,
          id: uuidv4(),
          animation: l.animation ? { ...l.animation } : undefined,
        })),
      }
    : smartResizeArtboard(sourceArtboard, targetWidth, targetHeight, {
        preserveHierarchy: true,
        reflowMultiColumn: true,
      });

  // 2. Apply 3-stage staggered choreography (Enter + Idle Loop + Exit)
  const resizedLayers = resized.layers || [];
  const choreographyMap = buildRoleChoreography(resizedLayers, targetWidth, targetHeight, preset);
  const choreographedLayers: Layer[] = resizedLayers.map((layer) => {
    const role = classifyLayerRole(layer, targetWidth, targetHeight);
    const anim = choreographyMap.get(layer.id) || layer.animation;
    if (!anim) {
      return layer;
    }

    // Ensure hero subjects and CTAs always get living 3-stage choreography (Enter -> Loop -> Exit)
    const nextLoop =
      anim.loop && anim.loop.type !== 'none'
        ? anim.loop
        : role === 'hero-image'
          ? { type: 'float' as const, duration: 2.6, intensity: 0.55 }
          : role === 'cta' || role === 'accent'
            ? { type: 'pulse' as const, duration: 1.8, intensity: 0.65 }
            : anim.loop;

    const nextExit =
      anim.exit && anim.exit.type !== 'none'
        ? anim.exit
        : role !== 'background'
          ? { type: 'fade' as const, duration: 0.45, easing: 'ease-in' as const }
          : anim.exit;

    return {
      ...layer,
      animation: {
        ...anim,
        loop: nextLoop,
        exit: nextExit,
      },
    };
  });

  // 3. Apply virtual camera, atmospheric overlay, Reels safe zone, and optional audio/captions
  const presetMotion = getPresetArtboardMotion(preset, bpm);
  const voiceoverTrack = options.voiceoverTrack ?? sourceArtboard.motionSettings?.voiceoverTrack ?? null;
  const captionTrack = options.captionTrack ?? sourceArtboard.motionSettings?.captionTrack ?? null;
  const audioTrack = sourceArtboard.motionSettings?.audioTrack ?? null;

  const baseName = (sourceArtboard.name || 'Flyer').replace(/\s*\(9:16 Reel\)$/i, '').trim();
  const reelArtboard: Artboard = {
    ...resized,
    id: uuidv4(),
    name: `${baseName} (9:16 Reel)`,
    x: options.targetX ?? (sourceArtboard.x || 0) + (sourceArtboard.width || 1080) + 120,
    y: sourceArtboard.y || 0,
    width: targetWidth,
    height: targetHeight,
    backgroundColor: resized.backgroundColor || sourceArtboard.backgroundColor || '#0A0A0C',
    layers: choreographedLayers,
    motionSettings: {
      ...(sourceArtboard.motionSettings || {}),
      ...presetMotion,
      camera: presetMotion.camera && presetMotion.camera !== 'static' ? presetMotion.camera : 'ken-burns',
      cameraIntensity: presetMotion.cameraIntensity ?? 1.0,
      overlay: presetMotion.overlay && presetMotion.overlay !== 'none' ? presetMotion.overlay : 'gold-dust',
      overlayIntensity: presetMotion.overlayIntensity ?? 0.85,
      bpm,
      socialSafeZone: 'reels',
      audioTrack,
      voiceoverTrack,
      captionTrack,
    },
  };

  const layerDur = getArtboardMotionDuration(choreographedLayers, 6);
  const voiceDur = voiceoverTrack && !voiceoverTrack.muted ? Math.ceil(voiceoverTrack.duration + 0.5) : 0;
  const captionEnd =
    captionTrack && captionTrack.enabled && captionTrack.words.length > 0
      ? Math.ceil(captionTrack.words[captionTrack.words.length - 1].end + 0.5)
      : 0;

  const durationSec = Math.max(5, Math.min(30, Math.max(layerDur, voiceDur, captionEnd)));

  return {
    artboard: reelArtboard,
    durationSec,
  };
}
