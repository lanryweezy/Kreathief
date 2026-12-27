import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Artboard, ImageLayer, Layer } from '../../types';
import {
  SMART_3D_PRESENTER_FRAMES,
  buildScaledApertureSvgPath,
  buildSlottedVideoLayerForFrame,
  createSmart3DPhotoFrameLayer,
  getHollowSmartPhotoFrames,
  getSlottedPhotoLayerId,
  getSmartFrameApertureSpec,
  isHollowSmartPhotoFrame,
  placeTalkingPresenterOnArtboard,
  slotPhotoIntoHollowFrameLayers,
  slotVideoIntoHollowFrameLayers,
} from '../../utils/smartPhotoFrameSlots';
import { TalkingPresenterSection } from '../../components/panels/motion/TalkingPresenterSection';
import { useStore } from '../../store/useStore';
import * as falAudioService from '../../services/falAudioService';
import * as falAvatarService from '../../services/falAvatarService';

function makeImageLayer(overrides: Partial<ImageLayer>): ImageLayer {
  return {
    id: overrides.id || 'img-1',
    type: 'image',
    name: overrides.name || 'Sample Image',
    src: overrides.src || 'https://cdn.example.com/sample.png',
    x: overrides.x ?? 100,
    y: overrides.y ?? 100,
    width: overrides.width ?? 400,
    height: overrides.height ?? 400,
    rotation: overrides.rotation ?? 0,
    opacity: overrides.opacity ?? 1,
    locked: false,
    visible: overrides.visible ?? true,
    flipX: false,
    flipY: false,
    cornerRadius: overrides.cornerRadius ?? 0,
    ...overrides,
  };
}

describe('Task 14: Smart 3D Photo Frame Video Auto-Clipping', () => {
  it('detects all 4 built-in 3D presenter frame presets as hollow smart photo frames', () => {
    expect(SMART_3D_PRESENTER_FRAMES.length).toBe(4);
    for (const preset of SMART_3D_PRESENTER_FRAMES) {
      const layer = createSmart3DPhotoFrameLayer({
        presetId: preset.id,
        artboardWidth: 1080,
        artboardHeight: 1920,
        placement: 'bottom-right',
      });
      expect(isHollowSmartPhotoFrame(layer)).toBe(true);
      // Positioned cleanly above TikTok/Reels bottom safe bar
      expect(layer.y + layer.height).toBeLessThanOrEqual(1920 - 350);
    }
  });

  it('auto-clips a Talking Presenter video directly behind a hollow 3D Gold Circular Frame with circular radius', () => {
    const bg = makeImageLayer({ id: 'bg-1', name: 'Church Background', src: 'https://cdn.example.com/bg.jpg' });
    const goldRing = createSmart3DPhotoFrameLayer({
      presetId: 'gold-minister-ring',
      artboardWidth: 1080,
      artboardHeight: 1920,
    });
    const layers: Layer[] = [bg, goldRing];

    // Pre-slot a static photo first to verify replacement works cleanly
    const withPhoto = slotPhotoIntoHollowFrameLayers(
      layers,
      goldRing.id,
      'https://cdn.example.com/pastor.jpg',
      'Pastor'
    );
    expect(withPhoto).not.toBeNull();
    expect(withPhoto!.nextLayers.length).toBe(3);

    const slotted = slotVideoIntoHollowFrameLayers(withPhoto!.nextLayers, goldRing.id, {
      videoUrl: 'https://cdn.example.com/pastor-talking.mp4',
      posterUrl: 'https://cdn.example.com/pastor.jpg',
      name: 'Pastor Enoch',
      durationSec: 9,
      muted: true,
    });

    expect(slotted).not.toBeNull();
    // Replaced old static photo slot instead of duplicating
    expect(slotted!.nextLayers.length).toBe(3);

    const presenterIdx = slotted!.nextLayers.findIndex((l) => l.id === getSlottedPhotoLayerId(goldRing.id));
    const frameIdx = slotted!.nextLayers.findIndex((l) => l.id === goldRing.id);
    // Talking video MUST sit immediately behind the 3D Gold rim
    expect(presenterIdx).toBe(frameIdx - 1);
    expect(slotted!.presenterLayer.videoSrc).toBe('https://cdn.example.com/pastor-talking.mp4');
    expect(slotted!.presenterLayer.cornerRadius).toBe(Math.round(slotted!.presenterLayer.width / 2));
    expect(slotted!.presenterLayer.maskPath).toBeUndefined();
  });

  it('generates a pixel-scaled SVG lasso clip path for Cathedral Arch hollow 3D frames', () => {
    const archFrame = createSmart3DPhotoFrameLayer({
      presetId: 'gold-cathedral-arch',
      artboardWidth: 1080,
      artboardHeight: 1350,
    });
    const spec = getSmartFrameApertureSpec(archFrame);
    expect(spec.shape).toBe('arch');

    const videoLayer = buildSlottedVideoLayerForFrame(archFrame, {
      videoUrl: 'https://cdn.example.com/realtor-arch.mp4',
      posterUrl: 'https://cdn.example.com/realtor.jpg',
      name: 'Lekki Realtor',
      durationSec: 10,
    });

    expect(videoLayer.maskType).toBe('lasso');
    expect(videoLayer.maskPath).toBeTruthy();
    expect(videoLayer.maskPath).toContain('A ');
    expect(videoLayer.cornerRadius).toBe(0);

    const directPath = buildScaledApertureSvgPath(spec, videoLayer.width, videoLayer.height);
    expect(videoLayer.maskPath).toBe(directPath);
  });

  it('placeTalkingPresenterOnArtboard auto-clips when a hollow 3D frame exists and falls back to PiP when disabled', () => {
    const neonFrame = createSmart3DPhotoFrameLayer({
      presetId: 'neon-dj-ring',
      artboardWidth: 1080,
      artboardHeight: 1920,
    });

    const frames = getHollowSmartPhotoFrames([neonFrame]);
    expect(frames.length).toBe(1);

    const autoClipped = placeTalkingPresenterOnArtboard([neonFrame], {
      artboardWidth: 1080,
      artboardHeight: 1920,
      videoUrl: 'https://cdn.example.com/dj-hype.mp4',
      posterUrl: 'https://cdn.example.com/dj.png',
      name: 'DJ Spin',
      autoClipToFrame: true,
    });
    expect(autoClipped.clippedToFrame?.id).toBe(neonFrame.id);
    expect(autoClipped.nextLayers[0].id).toBe(autoClipped.presenterLayer.id);
    expect(autoClipped.nextLayers[1].id).toBe(neonFrame.id);

    const standalone = placeTalkingPresenterOnArtboard([neonFrame], {
      artboardWidth: 1080,
      artboardHeight: 1920,
      videoUrl: 'https://cdn.example.com/dj-hype.mp4',
      posterUrl: 'https://cdn.example.com/dj.png',
      name: 'DJ Spin',
      autoClipToFrame: false,
      fallbackShape: 'rounded',
      fallbackPlacement: 'bottom-left',
    });
    expect(standalone.clippedToFrame).toBeNull();
    expect(standalone.nextLayers[standalone.nextLayers.length - 1].id).toBe(standalone.presenterLayer.id);
    expect(standalone.presenterLayer.cornerRadius).toBe(32);
  });
});

describe('Task 14: TalkingPresenterSection UI Integration', () => {
  const baseArtboard: Artboard = {
    id: 'ab-presenter-test',
    name: 'Night of Fire Reel',
    x: 0,
    y: 0,
    width: 1080,
    height: 1920,
    backgroundColor: '#09090B',
    layers: [
      makeImageLayer({
        id: 'portrait-pastor',
        name: 'Pastor Portrait',
        src: 'https://cdn.example.com/pastor-photo.jpg',
        x: 200,
        y: 250,
        width: 360,
        height: 440,
      }),
    ],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    useStore.setState({
      artboards: [JSON.parse(JSON.stringify(baseArtboard))],
      activeArtboardId: baseArtboard.id,
      selectedLayerIds: [],
    });
  });

  it('adds a hollow 3D Gold Ring frame, drafts script, generates OmniHuman talking presenter, and auto-clips behind 3D frame', async () => {
    vi.spyOn(falAudioService, 'generateVoiceoverTrack').mockResolvedValue({
      track: {
        id: 'vo-1',
        name: 'Pastor Voiceover',
        url: 'https://cdn.example.com/vo-pastor.mp3',
        duration: 7.5,
        volume: 1,
        muted: false,
        waveformPeaks: [0.2, 0.7, 0.5],
        scriptText: 'Join us this Sunday for Night of Fire in Lagos.',
      },
      model: 'fal-ai/minimax/speech-02-turbo',
      voiceLabel: 'Warm Pastor',
    });

    vi.spyOn(falAvatarService, 'generateTalkingAvatar').mockResolvedValue({
      videoUrl: 'https://cdn.example.com/omnihuman-pastor.mp4',
      rawProviderUrl: 'https://fal.media/omnihuman-pastor.mp4',
      persisted: true,
      requestId: 'req-omni-14',
      model: 'fal-ai/bytedance/omnihuman',
      creditsUsed: 65,
      posterUrl: 'https://cdn.example.com/pastor-photo.jpg',
      audioUrl: 'https://cdn.example.com/vo-pastor.mp3',
    });

    const Harness: React.FC = () => {
      const artboard = useStore((s) => s.artboards.find((a) => a.id === s.activeArtboardId));
      return <TalkingPresenterSection activeArtboard={artboard} timelineLayers={artboard?.layers || []} />;
    };

    render(<Harness />);

    // 1. No hollow 3D frame initially -> click 1-click "+ Gold Ring"
    const addGoldRingBtn = screen.getByTestId('add-3d-frame-gold-minister-ring');
    fireEvent.click(addGoldRingBtn);

    // Frame detected badge should appear immediately
    await waitFor(() => {
      expect(screen.getByTestId('detected-3d-frame-badge').textContent).toContain('1 Frame Found');
    });

    // 2. Pick existing Pastor portrait from canvas
    fireEvent.click(screen.getByTestId('pick-canvas-portrait-portrait-pastor'));

    // 3. Enter voiceover script
    fireEvent.change(screen.getByTestId('presenter-script-input'), {
      target: { value: 'Join us this Sunday for Night of Fire in Lagos.' },
    });

    // 4. Generate & Auto-Clip into 3D Frame
    const genBtn = screen.getByTestId('generate-talking-presenter-btn');
    expect(genBtn.textContent).toContain('Clip in 3D Frame');
    fireEvent.click(genBtn);

    await waitFor(() => {
      const ab = useStore.getState().artboards[0];
      const videoLayer = ab.layers.find((l) => l.type === 'image' && l.videoSrc);
      expect(videoLayer).toBeTruthy();
      expect((videoLayer as ImageLayer).videoSrc).toBe('https://cdn.example.com/omnihuman-pastor.mp4');

      // Clipped video MUST be placed immediately behind the Gold Minister Ring 3D frame
      const frameIdx = ab.layers.findIndex((l) => isHollowSmartPhotoFrame(l));
      const videoIdx = ab.layers.findIndex((l) => l.id === videoLayer!.id);
      expect(videoIdx).toBe(frameIdx - 1);

      // Voiceover track attached to Timeline for synced playback & MP4 muxing
      expect(ab.motionSettings?.voiceoverTrack?.url).toBe('https://cdn.example.com/vo-pastor.mp3');
    });
  });

  it('switches presenter personas cleanly between Pastor, DJ, Founder, and Realtor', () => {
    const ab = useStore.getState().artboards[0];
    render(<TalkingPresenterSection activeArtboard={ab} timelineLayers={ab.layers} />);

    fireEvent.click(screen.getByTestId('presenter-persona-dj'));
    expect(screen.getByTestId('presenter-auto-script-btn').textContent).toContain('Auto-Write for DJ');

    fireEvent.click(screen.getByTestId('presenter-persona-realtor'));
    expect(screen.getByTestId('presenter-auto-script-btn').textContent).toContain('Auto-Write for Realtor');

    fireEvent.click(screen.getByTestId('presenter-persona-founder'));
    expect(screen.getByTestId('presenter-auto-script-btn').textContent).toContain('Auto-Write for Founder');
  });
});
