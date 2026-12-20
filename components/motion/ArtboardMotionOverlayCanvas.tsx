import React, { useEffect, useRef } from 'react';
import { useStore } from '../../store/useStore';
import type { ArtboardMotionSettings } from '../../types';
import { renderMotionOverlayToCanvas } from '../../utils/motion/motionOverlays';

interface ArtboardMotionOverlayCanvasProps {
  width: number;
  height: number;
  motionSettings?: ArtboardMotionSettings;
}

/**
 * Live 60fps transparent Canvas2D overlay for procedural motion FX (gold dust,
 * falling confetti, club laser sweep, cinematic light leak) synchronized to the timeline playhead.
 */
export const ArtboardMotionOverlayCanvas: React.FC<ArtboardMotionOverlayCanvasProps> = React.memo(
  ({ width, height, motionSettings }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const overlay = motionSettings?.overlay;
    const overlayIntensity = motionSettings?.overlayIntensity ?? 1;
    const bpm = motionSettings?.bpm ?? 124;

    const isTimelineActive = useStore((s) =>
      Boolean(s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0)
    );
    const motionTime = useStore((s) =>
      s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0 ? s.motionCurrentTime : 0
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || !overlay || overlay === 'none') {
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      renderMotionOverlayToCanvas(
        ctx,
        canvas.width,
        canvas.height,
        overlay,
        isTimelineActive ? motionTime : 0.6,
        overlayIntensity,
        bpm
      );
    }, [overlay, overlayIntensity, bpm, isTimelineActive, motionTime, width, height]);

    if (!overlay || overlay === 'none') {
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
        data-testid={`artboard-motion-overlay-${overlay}`}
        className="absolute inset-0 w-full h-full pointer-events-none z-[1000]"
      />
    );
  }
);
ArtboardMotionOverlayCanvas.displayName = 'ArtboardMotionOverlayCanvas';
