import React, { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { Icons } from '../../constants';
import { classifyLayerRole } from '../../services/aiMotionDirector';
import { getArtboardMotionDuration, hasAnyMotion } from '../../utils/motion/motionEngine';
import { motionAudioEngine } from '../../utils/motion/motionAudioEngine';
import type { ArtboardAudioTrack, ArtboardCaptionTrack } from '../../types';
import { groupCaptionWordsIntoPhrases } from '../../utils/motion/karaokeCaptions';
import { log } from '../../utils/log';

function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const totalTenths = Math.round(safe * 10);
  const mins = Math.floor(totalTenths / 600);
  const secs = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const MotionTimelineBar: React.FC = React.memo(() => {
  const {
    showMotionTimeline,
    motionIsPlaying,
    motionCurrentTime,
    motionDuration,
    motionLoop,
    motionPlaybackRate,
    artboards,
    activeArtboardId,
    selectedLayerIds,
    setMotionIsPlaying,
    setMotionCurrentTime,
    setMotionDuration,
    setMotionLoop,
    setMotionPlaybackRate,
    setShowMotionTimeline,
    setActiveArtboardId,
    setSelectedLayerIds,
    updateLayer,
    updateArtboard,
    addToast,
  } = useStore(
    useShallow((s) => ({
      showMotionTimeline: s.showMotionTimeline,
      motionIsPlaying: s.motionIsPlaying,
      motionCurrentTime: s.motionCurrentTime,
      motionDuration: s.motionDuration,
      motionLoop: s.motionLoop,
      motionPlaybackRate: s.motionPlaybackRate,
      artboards: s.artboards,
      activeArtboardId: s.activeArtboardId,
      selectedLayerIds: s.selectedLayerIds,
      setMotionIsPlaying: s.setMotionIsPlaying,
      setMotionCurrentTime: s.setMotionCurrentTime,
      setMotionDuration: s.setMotionDuration,
      setMotionLoop: s.setMotionLoop,
      setMotionPlaybackRate: s.setMotionPlaybackRate,
      setShowMotionTimeline: s.setShowMotionTimeline,
      setActiveArtboardId: s.setActiveArtboardId,
      setSelectedLayerIds: s.setSelectedLayerIds,
      updateLayer: s.updateLayer,
      updateArtboard: s.updateArtboard,
      addToast: s.addToast,
    }))
  );

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [vuLevel, setVuLevel] = useState(0);
  const rulerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const scrubRafRef = useRef<number | null>(null);
  const pendingScrubClientXRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (scrubRafRef.current !== null) {
        cancelAnimationFrame(scrubRafRef.current);
        scrubRafRef.current = null;
      }
    };
  }, []);

  const currentArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
  const audioTrack: ArtboardAudioTrack | null = currentArtboard?.motionSettings?.audioTrack || null;
  const sfxTrack: ArtboardAudioTrack | null = currentArtboard?.motionSettings?.sfxTrack || null;
  const voiceoverTrack: ArtboardAudioTrack | null = currentArtboard?.motionSettings?.voiceoverTrack || null;
  const captionTrack: ArtboardCaptionTrack | null = currentArtboard?.motionSettings?.captionTrack || null;
  const captionPhrases = captionTrack
    ? groupCaptionWordsIntoPhrases(captionTrack.words, captionTrack.wordsPerLine || 4)
    : [];
  const hasAnyActiveAudio = Boolean(
    (audioTrack && !audioTrack.muted) || (sfxTrack && !sfxTrack.muted) || (voiceoverTrack && !voiceoverTrack.muted)
  );
  const currentTotalSec = Math.max(
    2,
    motionDuration || getArtboardMotionDuration(currentArtboard?.layers || [], 5),
    voiceoverTrack && !voiceoverTrack.muted ? Math.ceil(voiceoverTrack.duration || 0) : 0
  );

  // Synced multi-track Web Audio playback (Soundtrack + Auto-SFX + AI Voiceover) + loop wrap-around + live VU metering
  useEffect(() => {
    if (!showMotionTimeline || !motionIsPlaying || !hasAnyActiveAudio) {
      motionAudioEngine.stopPlayback();
      setVuLevel(0);
      return;
    }

    const startTime = useStore.getState().motionCurrentTime || 0;
    const ms = currentArtboard?.motionSettings;
    motionAudioEngine
      .startMultiTrackPlayback(
        [audioTrack, sfxTrack, voiceoverTrack],
        startTime,
        currentTotalSec,
        motionPlaybackRate || 1,
        {
          presetId: ms?.masteringPreset,
          gainsDb: ms?.eqGainsDb,
          limiterEnabled: ms?.limiterEnabled,
        }
      )
      .catch((err) => {
        log.warn('[MotionTimeline] Multi-track audio playback failed to start', { error: err });
      });

    return () => {
      motionAudioEngine.stopPlayback();
    };
  }, [
    showMotionTimeline,
    motionIsPlaying,
    hasAnyActiveAudio,
    audioTrack?.id,
    audioTrack?.url,
    audioTrack?.muted,
    audioTrack?.startOffset,
    sfxTrack?.id,
    sfxTrack?.url,
    sfxTrack?.muted,
    sfxTrack?.startOffset,
    voiceoverTrack?.id,
    voiceoverTrack?.url,
    voiceoverTrack?.muted,
    voiceoverTrack?.startOffset,
    motionPlaybackRate,
    currentTotalSec,
  ]);

  useEffect(() => {
    if (audioTrack) {
      motionAudioEngine.setVolume(audioTrack.volume ?? 0.85, Boolean(audioTrack.muted));
    }
  }, [audioTrack?.volume, audioTrack?.muted]);

  // Keyboard shortcuts while Motion Timeline is open — scoped so canvas layer nudging, pan, and modals are never hijacked
  useEffect(() => {
    if (!showMotionTimeline) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const st = useStore.getState();
      const isFocusedInTimeline = Boolean(target?.closest?.('[data-testid="motion-timeline-bar"]'));
      const hasSelectedCanvasLayer = Array.isArray(st.selectedLayerIds) && st.selectedLayerIds.length > 0;
      const dur = Math.max(1, st.motionDuration || currentTotalSec);
      const cur = st.motionCurrentTime || 0;

      // Space toggles playback only when focused inside timeline (never hijacks canvas Space-drag pan)
      if (e.code === 'Space' && !e.repeat && !e.shiftKey && isFocusedInTimeline) {
        e.preventDefault();
        if (!st.motionIsPlaying && cur >= dur - 0.05) {
          st.setMotionCurrentTime(0);
        }
        st.setMotionIsPlaying(!st.motionIsPlaying);
        return;
      }
      // Arrow scrubbing only when focused inside timeline OR no canvas layer is selected
      if (e.key === 'ArrowLeft' && (isFocusedInTimeline || !hasSelectedCanvasLayer)) {
        e.preventDefault();
        st.setMotionIsPlaying(false);
        const step = e.shiftKey ? 0.5 : 0.1;
        st.setMotionCurrentTime(Math.max(0, Number((cur - step).toFixed(2))));
        return;
      }
      if (e.key === 'ArrowRight' && (isFocusedInTimeline || !hasSelectedCanvasLayer)) {
        e.preventDefault();
        st.setMotionIsPlaying(false);
        const step = e.shiftKey ? 0.5 : 0.1;
        st.setMotionCurrentTime(Math.min(dur, Number((cur + step).toFixed(2))));
        return;
      }
      if (e.key === 'Home' && isFocusedInTimeline) {
        e.preventDefault();
        st.setMotionIsPlaying(false);
        st.setMotionCurrentTime(0);
        return;
      }
      if (e.key === 'End' && isFocusedInTimeline) {
        e.preventDefault();
        st.setMotionIsPlaying(false);
        st.setMotionCurrentTime(dur);
        return;
      }
      // Loop toggle only when focused inside timeline (never hijacks global L = Layers panel shortcut)
      if ((e.key === 'l' || e.key === 'L') && !e.repeat && !e.shiftKey && isFocusedInTimeline) {
        e.preventDefault();
        st.setMotionLoop(!st.motionLoop);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showMotionTimeline, currentTotalSec]);

  // 60fps playback clock driving full-artboard deterministic motion evaluation
  useEffect(() => {
    if (!showMotionTimeline || !motionIsPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setVuLevel(0);
      return;
    }

    lastFrameTsRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastFrameTsRef.current) / 1000);
      lastFrameTsRef.current = now;
      const st = useStore.getState();
      const dur = Math.max(1, st.motionDuration || 5);
      const next = (st.motionCurrentTime || 0) + dtSec * (st.motionPlaybackRate || 1);

      const abNow = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0];
      const trackNow = abNow?.motionSettings?.audioTrack;
      const sfxNow = abNow?.motionSettings?.sfxTrack;
      const voNow = abNow?.motionSettings?.voiceoverTrack;
      const activeAudioNow = Boolean(
        (trackNow && !trackNow.muted) || (sfxNow && !sfxNow.muted) || (voNow && !voNow.muted)
      );
      if (activeAudioNow) {
        setVuLevel(motionAudioEngine.getMeterLevel());
      } else {
        setVuLevel(0);
      }

      if (next >= dur) {
        if (st.motionLoop) {
          const wrapped = next % dur;
          st.setMotionCurrentTime(wrapped);
          if (activeAudioNow) {
            motionAudioEngine
              .startMultiTrackPlayback([trackNow, sfxNow, voNow], wrapped, dur, st.motionPlaybackRate || 1)
              .catch(() => {});
          }
        } else {
          st.setMotionCurrentTime(dur);
          st.setMotionIsPlaying(false);
          motionAudioEngine.stopPlayback();
          return;
        }
      } else {
        st.setMotionCurrentTime(next);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [showMotionTimeline, motionIsPlaying]);

  if (!showMotionTimeline) {
    return null;
  }

  const activeArtboard = currentArtboard;
  const layers = activeArtboard?.layers || [];
  const totalSec = currentTotalSec;
  const playheadPct = Math.max(0, Math.min(100, (motionCurrentTime / totalSec) * 100));

  const updateAudioTrack = (patch: Partial<ArtboardAudioTrack> | null) => {
    if (!activeArtboard) {
      return;
    }
    const prevSettings = activeArtboard.motionSettings || {};
    if (patch === null) {
      motionAudioEngine.stopPlayback();
      updateArtboard(activeArtboard.id, {
        motionSettings: { ...prevSettings, audioTrack: null },
      });
      return;
    }
    if (!prevSettings.audioTrack) {
      return;
    }
    updateArtboard(activeArtboard.id, {
      motionSettings: {
        ...prevSettings,
        audioTrack: { ...prevSettings.audioTrack, ...patch },
      },
    });
  };

  const updateSfxTrack = (patch: Partial<ArtboardAudioTrack> | null) => {
    if (!activeArtboard) {
      return;
    }
    const prevSettings = activeArtboard.motionSettings || {};
    if (patch === null) {
      motionAudioEngine.stopPlayback();
      updateArtboard(activeArtboard.id, {
        motionSettings: { ...prevSettings, sfxTrack: null },
      });
      return;
    }
    if (!prevSettings.sfxTrack) {
      return;
    }
    updateArtboard(activeArtboard.id, {
      motionSettings: {
        ...prevSettings,
        sfxTrack: { ...prevSettings.sfxTrack, ...patch },
      },
    });
  };

  const updateVoiceoverTrack = (patch: Partial<ArtboardAudioTrack> | null) => {
    if (!activeArtboard) {
      return;
    }
    const prevSettings = activeArtboard.motionSettings || {};
    if (patch === null) {
      motionAudioEngine.stopPlayback();
      updateArtboard(activeArtboard.id, {
        motionSettings: { ...prevSettings, voiceoverTrack: null },
      });
      return;
    }
    if (!prevSettings.voiceoverTrack) {
      return;
    }
    updateArtboard(activeArtboard.id, {
      motionSettings: {
        ...prevSettings,
        voiceoverTrack: { ...prevSettings.voiceoverTrack, ...patch },
      },
    });
  };

  const updateCaptionTrack = (patch: Partial<ArtboardCaptionTrack> | null) => {
    if (!activeArtboard) {
      return;
    }
    const prevSettings = activeArtboard.motionSettings || {};
    if (patch === null) {
      updateArtboard(activeArtboard.id, {
        motionSettings: { ...prevSettings, captionTrack: null },
      });
      return;
    }
    if (!prevSettings.captionTrack) {
      return;
    }
    updateArtboard(activeArtboard.id, {
      motionSettings: {
        ...prevSettings,
        captionTrack: { ...prevSettings.captionTrack, ...patch },
      },
    });
  };

  const handleSnapLayersToBeats = () => {
    if (!activeArtboard || !audioTrack?.transients || audioTrack.transients.length === 0) {
      return;
    }
    const offset = audioTrack.startOffset || 0;
    const beatsInRange = audioTrack.transients
      .map((t) => Number((t - offset).toFixed(2)))
      .filter((t) => t >= 0 && t < totalSec - 0.3);
    if (beatsInRange.length === 0) {
      return;
    }
    const animatedLayers = layers.filter((l) => hasAnyMotion(l.animation));
    if (animatedLayers.length === 0) {
      addToast?.('Apply a motion preset to layers first, then snap them to beats.', 'info');
      return;
    }
    const st = useStore.getState();
    st.beginBatch?.();
    animatedLayers.forEach((layer, idx) => {
      const beatSec = beatsInRange[idx % beatsInRange.length];
      if (layer.animation) {
        updateLayer(layer.id, {
          animation: {
            ...layer.animation,
            delay: beatSec,
          },
        });
      }
    });
    if ((useStore.getState().__batchDepth || 0) > 0) {
      useStore.getState().endBatch?.();
    }
    addToast?.(`Snapped ${animatedLayers.length} layers onto detected audio beats`, 'success');
  };

  const scrubFromClientX = (clientX: number) => {
    const el = rulerRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) {
      return;
    }
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setMotionCurrentTime(Number((pct * totalSec).toFixed(2)));
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    setMotionIsPlaying(false);
    setIsScrubbing(true);
    scrubFromClientX(e.clientX);
    const onMove = (ev: PointerEvent) => {
      pendingScrubClientXRef.current = ev.clientX;
      if (scrubRafRef.current !== null) {
        return;
      }
      scrubRafRef.current = requestAnimationFrame(() => {
        scrubRafRef.current = null;
        if (pendingScrubClientXRef.current !== null) {
          scrubFromClientX(pendingScrubClientXRef.current);
          pendingScrubClientXRef.current = null;
        }
      });
    };
    const onUp = () => {
      if (scrubRafRef.current !== null) {
        cancelAnimationFrame(scrubRafRef.current);
        scrubRafRef.current = null;
      }
      if (pendingScrubClientXRef.current !== null) {
        scrubFromClientX(pendingScrubClientXRef.current);
        pendingScrubClientXRef.current = null;
      }
      setIsScrubbing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startBarDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    layerId: string,
    mode: 'move' | 'resize',
    initialDelay: number,
    initialDuration: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const trackEl = rulerRef.current;
    if (!trackEl) {
      return;
    }
    const trackWidth = Math.max(1, trackEl.getBoundingClientRect().width);
    const startX = e.clientX;
    const st = useStore.getState();
    st.beginBatch?.();
    setSelectedLayerIds?.([layerId]);

    const onMove = (ev: PointerEvent) => {
      const deltaSec = ((ev.clientX - startX) / trackWidth) * totalSec;
      const layerNow = useStore
        .getState()
        .artboards.find((a) => a.id === activeArtboardId)
        ?.layers.find((l) => l.id === layerId);
      if (!layerNow?.animation) {
        return;
      }
      if (mode === 'move') {
        const nextDelay = Math.max(0, Math.min(totalSec - 0.1, Number((initialDelay + deltaSec).toFixed(2))));
        updateLayer(layerId, {
          animation: {
            ...layerNow.animation,
            delay: nextDelay,
          },
        });
      } else {
        const nextDuration = Math.max(
          0.1,
          Math.min(totalSec - initialDelay, Number((initialDuration + deltaSec).toFixed(2)))
        );
        updateLayer(layerId, {
          animation: {
            ...layerNow.animation,
            duration: nextDuration,
          },
        });
      }
    };

    const onUp = () => {
      if ((useStore.getState().__batchDepth || 0) > 0) {
        useStore.getState().endBatch?.();
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const tickMarks: number[] = [];
  const step = totalSec <= 5 ? 0.5 : totalSec <= 10 ? 1 : 2;
  for (let t = 0; t <= totalSec + 0.001; t += step) {
    tickMarks.push(Number(t.toFixed(1)));
  }

  return (
    <div
      data-testid="motion-timeline-bar"
      className="hidden md:flex flex-col shrink-0 bg-[#0d0e13]/95 border-t border-white/10 backdrop-blur-xl z-40 select-none"
    >
      {/* Top Transport Header */}
      <div className="h-10 px-3 flex items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Restart timeline"
            title="Restart from 0.0s"
            onClick={() => {
              setMotionCurrentTime(0);
              setMotionIsPlaying(true);
            }}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Icons.RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            data-testid="timeline-play-toggle"
            aria-label={motionIsPlaying ? 'Pause motion preview' : 'Play motion preview'}
            onClick={() => {
              if (!motionIsPlaying && motionCurrentTime >= totalSec - 0.05) {
                setMotionCurrentTime(0);
              }
              setMotionIsPlaying(!motionIsPlaying);
            }}
            className="px-3 h-7 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {motionIsPlaying ? (
              <span className="flex items-center gap-[2px] w-2.5 h-3 justify-center" aria-hidden="true">
                <span className="w-[2.5px] h-2.5 rounded-[1px] bg-zinc-950" />
                <span className="w-[2.5px] h-2.5 rounded-[1px] bg-zinc-950" />
              </span>
            ) : (
              <Icons.Play className="w-3 h-3 fill-current" />
            )}
            <span>{motionIsPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <span
            data-testid="timeline-timecode"
            className="ml-2 font-mono text-[11px] text-white bg-black/50 border border-white/10 px-2.5 py-0.5 rounded-md inline-flex items-center gap-1.5"
          >
            <span>
              {formatTimecode(motionCurrentTime)} <span className="text-zinc-400">/ {formatTimecode(totalSec)}</span>
            </span>
          </span>

          {artboards.length > 1 &&
            (() => {
              const activeSceneIdx = Math.max(
                0,
                artboards.findIndex((ab) => ab.id === activeArtboardId)
              );
              const fullFilmSec = Number(
                artboards
                  .reduce((acc, ab) => {
                    const d = Number(ab?.motionSettings?.duration);
                    return acc + (Number.isFinite(d) && d >= 0.5 ? d : totalSec);
                  }, 0)
                  .toFixed(1)
              );
              const switchToScene = (targetIdx: number) => {
                const wrapped = (targetIdx + artboards.length) % artboards.length;
                const target = artboards[wrapped];
                if (!target) {
                  return;
                }
                setActiveArtboardId(target.id);
                setMotionCurrentTime(0);
                const sceneDur = Number(target.motionSettings?.duration);
                if (Number.isFinite(sceneDur) && sceneDur >= 0.5) {
                  setMotionDuration(Number(sceneDur.toFixed(1)));
                }
              };
              return (
                <div
                  data-testid="timeline-scene-film-pill"
                  className="inline-flex items-center bg-black/50 border border-white/10 rounded-md overflow-hidden font-mono text-[10px] text-zinc-200"
                  title="Switch active scene — MP4 export combines all scenes into the full film"
                >
                  <button
                    type="button"
                    data-testid="timeline-prev-scene-btn"
                    aria-label="Previous scene"
                    onClick={() => switchToScene(activeSceneIdx - 1)}
                    className="px-1.5 py-0.5 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    &lt;
                  </button>
                  <button
                    type="button"
                    data-testid="timeline-next-scene-label-btn"
                    onClick={() => switchToScene(activeSceneIdx + 1)}
                    className="px-2 py-0.5 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Scene {activeSceneIdx + 1}/{artboards.length}{' '}
                    <span className="text-zinc-400">&middot; Film {fullFilmSec.toFixed(1)}s</span>
                  </button>
                  <button
                    type="button"
                    data-testid="timeline-next-scene-btn"
                    aria-label="Next scene"
                    onClick={() => switchToScene(activeSceneIdx + 1)}
                    className="px-1.5 py-0.5 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    &gt;
                  </button>
                </div>
              );
            })()}

          {hasAnyActiveAudio && (
            <div
              className="hidden lg:flex items-end gap-0.5 h-5 px-1.5 py-0.5 rounded bg-black/50 border border-white/10"
              title="Live Audio Level Meter"
            >
              {[0.2, 0.4, 0.6, 0.8, 1.0].map((thresh, idx) => {
                const lit = vuLevel >= thresh * 0.85;
                const barCls =
                  idx >= 4
                    ? lit
                      ? 'bg-rose-400'
                      : 'bg-white/10'
                    : idx >= 3
                      ? lit
                        ? 'bg-amber-400'
                        : 'bg-white/10'
                      : lit
                        ? 'bg-emerald-400'
                        : 'bg-white/10';
                return (
                  <div
                    key={thresh}
                    className={`w-1 rounded-sm transition-colors ${barCls}`}
                    style={{ height: `${35 + idx * 14}%` }}
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMotionLoop(!motionLoop)}
            className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
              motionLoop
                ? 'bg-white/15 border-white/30 text-white'
                : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
            }`}
            title="Toggle timeline loop"
          >
            Loop
          </button>

          <div className="flex items-center bg-white/5 border border-white/10 rounded-md overflow-hidden">
            {[0.5, 1, 2].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setMotionPlaybackRate(rate)}
                className={`px-2 py-1 text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                  motionPlaybackRate === rate ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 text-[10px] text-zinc-300">
            <span>Len:</span>
            <select
              aria-label="Timeline Duration"
              value={Number(totalSec.toFixed(1))}
              onChange={(e) => setMotionDuration(Number(e.target.value))}
              className="bg-surface-dark-3 border border-white/10 text-white text-[10px] font-mono rounded px-1.5 py-0.5 outline-none"
            >
              {Array.from(new Set([3, 5, 8, 10, 15, Number(totalSec.toFixed(1))]))
                .sort((a, b) => a - b)
                .map((d) => (
                  <option key={d} value={d}>
                    {Number.isInteger(d) ? `${d}s` : `${d.toFixed(1)}s`}
                  </option>
                ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsCollapsed((v) => !v)}
            className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[10px] text-gray-300 font-bold cursor-pointer"
          >
            {isCollapsed ? 'Expand' : 'Compact'}
          </button>

          <button
            type="button"
            aria-label="Close motion timeline"
            onClick={() => setShowMotionTimeline(false)}
            className="w-6 h-6 rounded-md hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <Icons.X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Time Ruler & Multi-Track Scrubber */}
      {!isCollapsed && (
        <div className="flex flex-col max-h-[268px] overflow-hidden">
          {/* Ruler row */}
          <div className="flex items-center border-b border-white/5 bg-black/30 h-6 shrink-0">
            <div className="w-44 shrink-0 px-3 text-[9px] font-bold uppercase tracking-wider text-gray-500 border-r border-white/5">
              Layers ({layers.length})
            </div>
            <div
              ref={rulerRef}
              onPointerDown={handleRulerPointerDown}
              className="flex-1 relative h-full cursor-ew-resize"
            >
              {tickMarks.map((mark) => {
                const pct = (mark / totalSec) * 100;
                return (
                  <div
                    key={mark}
                    className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                    style={{ left: `${pct}%` }}
                  >
                    <span className="text-[8px] font-mono text-gray-500 -translate-x-1/2 mt-0.5">{mark}s</span>
                    <div className="w-px h-1.5 bg-white/15" />
                  </div>
                );
              })}
              {/* Playhead Needle */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-blue-500 pointer-events-none z-20"
                style={{ left: `${playheadPct}%` }}
              >
                <div className="w-2.5 h-2.5 -ml-[4px] -mt-0.5 rounded-full bg-blue-500 shadow" />
                {isScrubbing && (
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-zinc-950 border border-white/20 text-[9px] font-mono text-white whitespace-nowrap shadow-lg">
                    {formatTimecode(motionCurrentTime)}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Dedicated Audio Waveform & Beat-Transient Track (Phase 3 — Adapted from TIMEFRAME) */}
          {audioTrack && (
            <div
              data-testid="motion-audio-track-row"
              className="flex items-center h-11 border-b border-white/[0.06] bg-white/[0.02] shrink-0"
            >
              <div className="w-44 shrink-0 px-2.5 flex flex-col justify-center gap-0.5 border-r border-white/[0.08] h-full">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] font-medium text-zinc-200 truncate" title={audioTrack.name}>
                    {audioTrack.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateAudioTrack({ muted: !audioTrack.muted })}
                      className={`px-1 py-0.5 rounded text-[8px] font-medium cursor-pointer ${
                        audioTrack.muted ? 'bg-red-500/20 text-red-300' : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                      }`}
                      title={audioTrack.muted ? 'Unmute audio' : 'Mute audio'}
                    >
                      {audioTrack.muted ? 'Mute' : 'On'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateAudioTrack(null)}
                      className="w-4 h-4 rounded hover:bg-white/15 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                      title="Remove audio track"
                    >
                      <Icons.X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <input
                    type="range"
                    aria-label="Audio track volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioTrack.volume ?? 0.85}
                    onChange={(e) => updateAudioTrack({ volume: parseFloat(e.target.value), muted: false })}
                    className="w-16 h-1 accent-white cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={handleSnapLayersToBeats}
                    className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.1] text-[8px] font-medium text-zinc-200 cursor-pointer shrink-0"
                    title="Auto-align animated layer entrances to detected audio beats"
                  >
                    Snap {audioTrack.detectedBpm || 120} BPM
                  </button>
                </div>
              </div>

              <div
                className="flex-1 relative h-full px-0.5 py-1.5 cursor-ew-resize overflow-hidden"
                onPointerDown={handleRulerPointerDown}
              >
                {/* Waveform Amplitude Bars */}
                <div className="w-full h-full flex items-center gap-px pointer-events-none">
                  {(audioTrack.peaks && audioTrack.peaks.length > 0 ? audioTrack.peaks : [0.3, 0.6, 0.4, 0.8]).map(
                    (peak, idx, arr) => {
                      const barPct = (idx / Math.max(1, arr.length)) * 100;
                      const isPlayed = barPct <= playheadPct;
                      return (
                        <div
                          key={idx}
                          className={`flex-1 rounded-[1px] ${
                            audioTrack.muted ? 'bg-zinc-600/30' : isPlayed ? 'bg-zinc-100' : 'bg-zinc-500/35'
                          }`}
                          style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                        />
                      );
                    }
                  )}
                </div>

                {/* Detected Beat Transient Markers */}
                {(audioTrack.transients || [])
                  .map((t) => t - (audioTrack.startOffset || 0))
                  .filter((t) => t >= 0 && t <= totalSec)
                  .map((beatSec, i) => (
                    <div
                      key={`beat-${i}`}
                      className="absolute top-0 bottom-0 w-px bg-white/30 pointer-events-none"
                      style={{ left: `${(beatSec / totalSec) * 100}%` }}
                      title={`Beat at ${beatSec.toFixed(2)}s`}
                    />
                  ))}

                {/* Playhead line across waveform */}
                <div
                  className="absolute top-0 bottom-0 w-px bg-blue-500 pointer-events-none z-10"
                  style={{ left: `${playheadPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Dedicated Video-to-SFX Waveform Track (Task 17: MMAudio v2) */}
          {sfxTrack && (
            <div
              data-testid="motion-sfx-track-row"
              className="flex items-center h-11 border-b border-white/[0.06] bg-white/[0.02] shrink-0"
            >
              <div className="w-44 shrink-0 px-2.5 flex flex-col justify-center gap-0.5 border-r border-white/[0.08] h-full">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] font-medium text-zinc-200 truncate" title={sfxTrack.name}>
                    {sfxTrack.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateSfxTrack({ muted: !sfxTrack.muted })}
                      className={`px-1 py-0.5 rounded text-[8px] font-medium cursor-pointer ${
                        sfxTrack.muted ? 'bg-red-500/20 text-red-300' : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                      }`}
                      title={sfxTrack.muted ? 'Unmute SFX' : 'Mute SFX'}
                    >
                      {sfxTrack.muted ? 'Mute' : 'SFX'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSfxTrack(null)}
                      className="w-4 h-4 rounded hover:bg-white/15 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                      title="Remove SFX track"
                    >
                      <Icons.X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <input
                    type="range"
                    aria-label="SFX track volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={sfxTrack.volume ?? 0.9}
                    onChange={(e) => updateSfxTrack({ volume: parseFloat(e.target.value), muted: false })}
                    className="w-16 h-1 accent-white cursor-pointer"
                  />
                  <span className="text-[8px] font-mono text-zinc-400 shrink-0">{sfxTrack.duration.toFixed(1)}s</span>
                </div>
              </div>

              <div
                className="flex-1 relative h-full px-0.5 py-1.5 cursor-ew-resize overflow-hidden"
                onPointerDown={handleRulerPointerDown}
              >
                <div className="w-full h-full flex items-center gap-px pointer-events-none">
                  {(sfxTrack.peaks && sfxTrack.peaks.length > 0 ? sfxTrack.peaks : [0.15, 0.85, 0.25, 0.9, 0.3]).map(
                    (peak, idx, arr) => {
                      const barPct = (idx / Math.max(1, arr.length)) * 100;
                      const isPlayed = barPct <= playheadPct;
                      return (
                        <div
                          key={idx}
                          className={`flex-1 rounded-[1px] ${
                            sfxTrack.muted ? 'bg-zinc-600/30' : isPlayed ? 'bg-zinc-300' : 'bg-zinc-500/35'
                          }`}
                          style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                        />
                      );
                    }
                  )}
                </div>
                <div
                  className="absolute top-0 bottom-0 w-px bg-blue-500 pointer-events-none z-10"
                  style={{ left: `${playheadPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Dedicated AI Voiceover Waveform Track (Task 3: MiniMax / ElevenLabs / Kokoro) */}
          {voiceoverTrack && (
            <div
              data-testid="motion-voiceover-track-row"
              className="flex items-center h-11 border-b border-white/[0.06] bg-white/[0.02] shrink-0"
            >
              <div className="w-44 shrink-0 px-2.5 flex flex-col justify-center gap-0.5 border-r border-white/[0.08] h-full">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] font-medium text-zinc-200 truncate" title={voiceoverTrack.name}>
                    {voiceoverTrack.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateVoiceoverTrack({ muted: !voiceoverTrack.muted })}
                      className={`px-1 py-0.5 rounded text-[8px] font-medium cursor-pointer ${
                        voiceoverTrack.muted
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                      }`}
                      title={voiceoverTrack.muted ? 'Unmute voiceover' : 'Mute voiceover'}
                    >
                      {voiceoverTrack.muted ? 'Mute' : 'VO'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateVoiceoverTrack(null)}
                      className="w-4 h-4 rounded hover:bg-white/15 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                      title="Remove voiceover track"
                    >
                      <Icons.X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <input
                    type="range"
                    aria-label="Voiceover track volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={voiceoverTrack.volume ?? 1.0}
                    onChange={(e) => updateVoiceoverTrack({ volume: parseFloat(e.target.value), muted: false })}
                    className="w-16 h-1 accent-white cursor-pointer"
                  />
                  <span className="text-[8px] font-mono text-zinc-400 shrink-0">
                    {voiceoverTrack.duration.toFixed(1)}s
                  </span>
                </div>
              </div>

              <div
                className="flex-1 relative h-full px-0.5 py-1.5 cursor-ew-resize overflow-hidden"
                onPointerDown={handleRulerPointerDown}
              >
                <div className="w-full h-full flex items-center gap-px pointer-events-none">
                  {(voiceoverTrack.peaks && voiceoverTrack.peaks.length > 0
                    ? voiceoverTrack.peaks
                    : [0.25, 0.7, 0.55, 0.9, 0.4]
                  ).map((peak, idx, arr) => {
                    const barPct = (idx / Math.max(1, arr.length)) * 100;
                    const isPlayed = barPct <= playheadPct;
                    return (
                      <div
                        key={idx}
                        className={`flex-1 rounded-[1px] ${
                          voiceoverTrack.muted ? 'bg-zinc-600/30' : isPlayed ? 'bg-emerald-400/90' : 'bg-emerald-500/30'
                        }`}
                        style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                      />
                    );
                  })}
                </div>
                <div
                  className="absolute top-0 bottom-0 w-px bg-blue-500 pointer-events-none z-10"
                  style={{ left: `${playheadPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Dedicated Whisper Word-Level Karaoke Captions Track (Task 4) */}
          {captionTrack && captionPhrases.length > 0 && (
            <div
              data-testid="motion-caption-track-row"
              className="flex items-center h-9 border-b border-white/[0.06] bg-white/[0.02] shrink-0"
            >
              <div className="w-44 shrink-0 px-2.5 flex items-center justify-between gap-1 border-r border-white/[0.08] h-full">
                <span className="text-[9px] font-medium text-zinc-200 truncate">
                  Captions ({captionTrack.words.length}w)
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCaptionTrack({ enabled: !captionTrack.enabled })}
                    className={`px-1 py-0.5 rounded text-[8px] font-medium cursor-pointer ${
                      captionTrack.enabled ? 'bg-white/12 text-white hover:bg-white/20' : 'bg-white/5 text-zinc-500'
                    }`}
                    title={captionTrack.enabled ? 'Hide captions' : 'Show captions'}
                  >
                    {captionTrack.enabled ? 'CC On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCaptionTrack(null)}
                    className="w-4 h-4 rounded hover:bg-white/15 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                    title="Remove caption track"
                  >
                    <Icons.X className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>

              <div
                className="flex-1 relative h-full cursor-ew-resize overflow-hidden"
                onPointerDown={handleRulerPointerDown}
              >
                {captionPhrases.map((phrase, idx) => {
                  const leftPct = Math.max(0, Math.min(98, (phrase.start / totalSec) * 100));
                  const widthPct = Math.max(2, Math.min(100 - leftPct, ((phrase.end - phrase.start) / totalSec) * 100));
                  const label = phrase.words.map((w) => w.text).join(' ');
                  const isActive = motionCurrentTime >= phrase.start && motionCurrentTime <= phrase.end + 0.15;
                  return (
                    <div
                      key={idx}
                      className={`absolute top-1.5 bottom-1.5 rounded px-1.5 flex items-center overflow-hidden border text-[8px] font-medium pointer-events-none ${
                        !captionTrack.enabled
                          ? 'bg-zinc-800/40 border-zinc-700/40 text-zinc-500'
                          : isActive
                            ? 'bg-white/[0.18] border-white/40 text-white'
                            : 'bg-white/[0.06] border-white/[0.12] text-zinc-300'
                      }`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`${phrase.start.toFixed(1)}s - ${phrase.end.toFixed(1)}s: ${label}`}
                    >
                      <span className="truncate">{label}</span>
                    </div>
                  );
                })}
                <div
                  className="absolute top-0 bottom-0 w-px bg-blue-500 pointer-events-none z-10"
                  style={{ left: `${playheadPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Tracks list */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-white/[0.04]">
            {layers.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-gray-500">
                Add layers to the canvas and apply a Motion preset to edit their timeline tracks.
              </div>
            ) : (
              layers.map((layer) => {
                const isSelected = selectedLayerIds.includes(layer.id);
                const anim = layer.animation;
                const activeMotion = hasAnyMotion(anim);
                const role = classifyLayerRole(layer, activeArtboard?.width || 1080, activeArtboard?.height || 1080);
                const delay = anim?.delay || 0;
                const dur = anim?.type && anim.type !== 'none' ? anim.duration || 0.8 : 0;
                const enterLeftPct = Math.min(96, (delay / totalSec) * 100);
                const enterWidthPct = dur > 0 ? Math.max(3, Math.min(100 - enterLeftPct, (dur / totalSec) * 100)) : 0;

                const hasLoop = Boolean(anim?.loop && anim.loop.type !== 'none');
                const loopStartSec = dur > 0 ? delay + dur : delay;
                const hasExit = Boolean(anim?.exit && anim.exit.type !== 'none');
                const exitDur = hasExit ? Math.max(0.1, anim?.exit?.duration || 0.5) : 0;
                const exitStartSec = hasExit
                  ? (anim?.exit?.startTime ?? Math.max(loopStartSec, totalSec - exitDur))
                  : totalSec;
                const loopEndSec = hasExit ? Math.max(loopStartSec, exitStartSec) : totalSec;
                const loopLeftPct = Math.min(100, (loopStartSec / totalSec) * 100);
                const loopWidthPct = hasLoop ? Math.max(0, ((loopEndSec - loopStartSec) / totalSec) * 100) : 0;

                const exitLeftPct = Math.min(96, (exitStartSec / totalSec) * 100);
                const exitWidthPct = hasExit ? Math.max(3, Math.min(100 - exitLeftPct, (exitDur / totalSec) * 100)) : 0;

                const barColor =
                  role === 'hero-image'
                    ? 'bg-zinc-100 border-white/80 text-zinc-950'
                    : role === 'cta'
                      ? 'bg-zinc-200 border-white/60 text-zinc-950'
                      : role === 'headline' || role === 'macro-text'
                        ? 'bg-zinc-300 border-white/50 text-zinc-950'
                        : 'bg-zinc-400/85 border-white/30 text-zinc-950';

                return (
                  <div
                    key={layer.id}
                    onClick={() => setSelectedLayerIds?.([layer.id])}
                    className={`flex items-center h-7 transition-colors cursor-pointer ${
                      isSelected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="w-44 shrink-0 px-3 flex items-center justify-between gap-1.5 border-r border-white/5 h-full">
                      <span
                        className={`text-[10px] truncate font-semibold ${isSelected ? 'text-white' : 'text-gray-300'}`}
                      >
                        {layer.name || layer.type}
                      </span>
                      <span className="text-[8px] font-mono uppercase text-gray-500 shrink-0">
                        {activeMotion ? anim?.type : 'static'}
                      </span>
                    </div>

                    <div
                      className="flex-1 relative h-full"
                      onPointerDown={(e) => {
                        if (e.target === e.currentTarget) {
                          handleRulerPointerDown(e);
                        }
                      }}
                    >
                      {/* Loop idle bar */}
                      {loopWidthPct > 0 && (
                        <div
                          className="absolute top-1.5 bottom-1.5 rounded-sm bg-white/[0.06] border border-dashed border-white/25 pointer-events-none flex items-center px-1.5 overflow-hidden"
                          style={{ left: `${loopLeftPct}%`, width: `${loopWidthPct}%` }}
                        >
                          <span className="text-[8px] font-mono text-zinc-300 truncate">loop: {anim?.loop?.type}</span>
                        </div>
                      )}

                      {/* Draggable Enter bar */}
                      {enterWidthPct > 0 && (
                        <div
                          onPointerDown={(e) => startBarDrag(e, layer.id, 'move', delay, dur)}
                          className={`absolute top-1 bottom-1 rounded border flex items-center justify-between pl-1.5 pr-0.5 cursor-grab active:cursor-grabbing ${barColor}`}
                          style={{ left: `${enterLeftPct}%`, width: `${enterWidthPct}%` }}
                          title={`Drag to shift delay (${delay}s) | Drag right edge to resize duration (${dur}s)`}
                        >
                          <span className="text-[8px] font-black uppercase truncate pointer-events-none">
                            {anim?.type}
                          </span>
                          <div
                            onPointerDown={(e) => startBarDrag(e, layer.id, 'resize', delay, dur)}
                            className="w-1.5 h-full cursor-ew-resize rounded-r bg-black/25 hover:bg-black/50 shrink-0"
                            title="Drag to resize duration"
                          />
                        </div>
                      )}

                      {/* Exit bar */}
                      {exitWidthPct > 0 && (
                        <div
                          className="absolute top-1 bottom-1 rounded bg-red-500/65 border border-red-400/50 flex items-center px-1 pointer-events-none overflow-hidden"
                          style={{ left: `${exitLeftPct}%`, width: `${exitWidthPct}%` }}
                        >
                          <span className="text-[8px] font-semibold uppercase text-white truncate">
                            out: {anim?.exit?.type}
                          </span>
                        </div>
                      )}

                      {/* Playhead vertical line across track */}
                      <div
                        className="absolute top-0 bottom-0 w-px bg-blue-500/80 pointer-events-none z-10"
                        style={{ left: `${playheadPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
});
MotionTimelineBar.displayName = 'MotionTimelineBar';
