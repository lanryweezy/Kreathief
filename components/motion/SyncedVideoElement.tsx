import React, { useEffect, useRef } from 'react';
import { useStore } from '../../store/useStore';
import { computeSyncedVideoTime } from '../../utils/motion/videoBackdropSync';

interface SyncedVideoElementProps {
  src: string;
  poster?: string;
  loop?: boolean;
  muted?: boolean;
  volume?: number;
  startOffset?: number;
  playbackRate?: number;
  fit?: 'cover' | 'contain' | 'fill';
  className?: string;
  style?: React.CSSProperties;
  testId?: string;
}

/**
 * Native <video> element frame-synced deterministically to Kreathief's Motion Timeline:
 * - Plays smoothly in lockstep with `motionIsPlaying` & `motionPlaybackRate`
 * - Scrubs frame-accurately whenever the user drags the Timeline playhead (`motionCurrentTime`)
 * - Keeps editable typography, logos, 3D cutouts, and CTA badges crisp on top
 */
export const SyncedVideoElement: React.FC<SyncedVideoElementProps> = React.memo(
  ({
    src,
    poster,
    loop = true,
    muted = true,
    volume = 0.85,
    startOffset = 0,
    playbackRate = 1,
    fit = 'cover',
    className = '',
    style,
    testId,
  }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const motionIsPlaying = useStore((s) => Boolean(s.motionIsPlaying));
    const motionCurrentTime = useStore((s) => s.motionCurrentTime || 0);
    const motionPlaybackRate = useStore((s) => s.motionPlaybackRate || 1);

    const effectiveRate = Math.max(0.25, Math.min(4, (playbackRate || 1) * (motionPlaybackRate || 1)));

    // Keep mute/volume/loop/playbackRate synced cleanly
    useEffect(() => {
      const video = videoRef.current;
      if (!video) {
        return;
      }
      video.muted = muted;
      video.loop = loop;
      video.volume = Math.max(0, Math.min(1, volume ?? 0.85));
      try {
        video.playbackRate = effectiveRate;
      } catch {
        // Ignore unsupported playbackRate in constrained environments
      }
    }, [muted, loop, volume, effectiveRate]);

    // Ensure frame-accurate seek once video metadata finishes loading
    useEffect(() => {
      const video = videoRef.current;
      if (!video) {
        return;
      }
      const handleLoadedMetadata = () => {
        const rawDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
        const targetTime = computeSyncedVideoTime(useStore.getState().motionCurrentTime || 0, {
          startOffset,
          playbackRate,
          loop,
          videoDuration: rawDuration,
        });
        try {
          video.currentTime = targetTime;
        } catch {
          // Ignore seek errors on unready streams
        }
      };
      video.addEventListener('loadedmetadata', handleLoadedMetadata);
      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      };
    }, [src, startOffset, playbackRate, loop]);

    // Pause cleanly on unmount so switching artboards never leaks audio
    useEffect(() => {
      const video = videoRef.current;
      return () => {
        try {
          video?.pause();
        } catch {
          // Ignore teardown errors
        }
      };
    }, []);

    // Sync play/pause & frame-accurate timeline scrubbing
    useEffect(() => {
      const video = videoRef.current;
      if (!video) {
        return;
      }

      const rawDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
      const targetTime = computeSyncedVideoTime(motionCurrentTime, {
        startOffset,
        playbackRate,
        loop,
        videoDuration: rawDuration,
      });
      const isPastEnd =
        !loop &&
        rawDuration !== undefined &&
        motionCurrentTime * (playbackRate || 1) >= Math.max(0, rawDuration - startOffset);

      if (motionIsPlaying && !isPastEnd) {
        if (video.readyState >= 1 && Math.abs((video.currentTime || 0) - targetTime) > 0.22) {
          try {
            video.currentTime = targetTime;
          } catch {
            // Ignore seek before metadata loaded
          }
        }
        if (video.paused) {
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              // Autoplay restriction handled gracefully
            });
          }
        }
      } else {
        if (!video.paused) {
          video.pause();
        }
        if (video.readyState >= 1 && Math.abs((video.currentTime || 0) - targetTime) > 0.025) {
          try {
            video.currentTime = targetTime;
          } catch {
            // Ignore seek before metadata loaded
          }
        }
      }
    }, [motionIsPlaying, motionCurrentTime, startOffset, playbackRate, loop, src]);

    const objectFitClass = fit === 'contain' ? 'object-contain' : fit === 'fill' ? 'object-fill' : 'object-cover';
    const isLocalSrc = src.startsWith('blob:') || src.startsWith('data:');

    return (
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        crossOrigin={isLocalSrc ? undefined : 'anonymous'}
        playsInline
        muted={muted}
        loop={loop}
        preload="auto"
        data-testid={testId}
        className={`pointer-events-none block ${objectFitClass} ${className}`}
        style={style}
      />
    );
  }
);
SyncedVideoElement.displayName = 'SyncedVideoElement';
