import React, { useEffect, useRef } from 'react';
import { useStore } from '../../store/useStore';
import type { ArtboardMotionSettings } from '../../types';
import { renderMotionOverlayToCanvas } from '../../utils/motion/motionOverlays';
import { renderKaraokeCaptionsToCanvas } from '../../utils/motion/karaokeCaptions';

interface ArtboardMotionOverlayCanvasProps {
  width: number;
  height: number;
  motionSettings?: ArtboardMotionSettings;
}

/**
 * Live 60fps transparent Canvas2D overlay for procedural motion FX (gold dust,
 * falling confetti, club laser sweep, cinematic light leak) and CapCut-style
 * Whisper karaoke word-highlight captions synchronized to the timeline playhead.
 */
export const ArtboardMotionOverlayCanvas: React.FC<ArtboardMotionOverlayCanvasProps> = React.memo(
  ({ width, height, motionSettings }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const overlay = motionSettings?.overlay;
    const overlayIntensity = motionSettings?.overlayIntensity ?? 1;
    const bpm = motionSettings?.bpm ?? 124;
    const captionTrack = motionSettings?.captionTrack || null;
    const hasOverlay = Boolean(overlay && overlay !== 'none');
    const hasCaptions = Boolean(captionTrack?.enabled && (captionTrack.words?.length ?? 0) > 0);

    const isTimelineActive = useStore((s) =>
      Boolean(s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0)
    );
    const motionTime = useStore((s) =>
      s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0 ? s.motionCurrentTime : 0
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || (!hasOverlay && !hasCaptions)) {
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (hasOverlay && overlay && overlay !== 'none') {
        renderMotionOverlayToCanvas(
          ctx,
          canvas.width,
          canvas.height,
          overlay,
          isTimelineActive ? motionTime : 0.6,
          overlayIntensity,
          bpm
        );
      }

      if (hasCaptions && captionTrack) {
        const previewTime = isTimelineActive
          ? motionTime
          : captionTrack.words[0]
            ? captionTrack.words[0].start + 0.05
            : 0.2;
        renderKaraokeCaptionsToCanvas(ctx, canvas.width, canvas.height, captionTrack, previewTime);
      }
    }, [
      hasOverlay,
      hasCaptions,
      overlay,
      overlayIntensity,
      bpm,
      captionTrack,
      isTimelineActive,
      motionTime,
      width,
      height,
    ]);

    if (!hasOverlay && !hasCaptions) {
      return null;
    }

    // Keep backing buffer crisp but lightweight on 4K artboards (max 1080px longest edge)
    const scaleDown = Math.min(1, 1080 / Math.max(1, width, height));
    const bufW = Math.max(1, Math.round(width * scaleDown));
    const bufH = Math.max(1, Math.round(height * scaleDown));

    return (
      <canvas
        ref={canvasRef}
        width={bufW}
        height={bufH}
        data-testid={hasOverlay ? `artboard-motion-overlay-${overlay}` : 'artboard-karaoke-captions-canvas'}
        className="absolute inset-0 w-full h-full pointer-events-none z-[1000]"
      />
    );
  }
);
ArtboardMotionOverlayCanvas.displayName = 'ArtboardMotionOverlayCanvas';
