import React, { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { Icons } from '../../constants';
import { classifyLayerRole } from '../../services/aiMotionDirector';
import { getArtboardMotionDuration, hasAnyMotion } from '../../utils/motion/motionEngine';

function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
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
    setSelectedLayerIds,
    updateLayer,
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
      setSelectedLayerIds: s.setSelectedLayerIds,
      updateLayer: s.updateLayer,
    }))
  );

  const [isCollapsed, setIsCollapsed] = useState(false);
  const rulerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);

  // 60fps playback clock driving full-artboard deterministic motion evaluation
  useEffect(() => {
    if (!showMotionTimeline || !motionIsPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameTsRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastFrameTsRef.current) / 1000);
      lastFrameTsRef.current = now;
      const st = useStore.getState();
      const dur = Math.max(1, st.motionDuration || 5);
      const next = (st.motionCurrentTime || 0) + dtSec * (st.motionPlaybackRate || 1);

      if (next >= dur) {
        if (st.motionLoop) {
          st.setMotionCurrentTime(next % dur);
        } else {
          st.setMotionCurrentTime(dur);
          st.setMotionIsPlaying(false);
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

  const activeArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
  const layers = activeArtboard?.layers || [];
  const totalSec = Math.max(2, motionDuration || getArtboardMotionDuration(layers, 5));
  const playheadPct = Math.max(0, Math.min(100, (motionCurrentTime / totalSec) * 100));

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
    scrubFromClientX(e.clientX);
    const onMove = (ev: PointerEvent) => scrubFromClientX(ev.clientX);
    const onUp = () => {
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
            className="px-3 h-7 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Icons.Play className="w-3 h-3 fill-current" />
            <span>{motionIsPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <span className="ml-2 font-mono text-[11px] text-white bg-black/50 border border-white/10 px-2.5 py-0.5 rounded-md">
            {formatTimecode(motionCurrentTime)} <span className="text-gray-500">/ {formatTimecode(totalSec)}</span>
          </span>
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

          <div className="flex items-center gap-1 text-[10px] text-gray-400">
            <span>Len:</span>
            <select
              aria-label="Timeline Duration"
              value={totalSec}
              onChange={(e) => setMotionDuration(Number(e.target.value))}
              className="bg-surface-dark-3 border border-white/10 text-white text-[10px] font-mono rounded px-1.5 py-0.5 outline-none"
            >
              {[3, 5, 8, 10, 15].map((d) => (
                <option key={d} value={d}>
                  {d}s
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem('kreathief_export_format', 'mp4');
              } catch {}
              window.dispatchEvent(new CustomEvent('open-export-modal'));
            }}
            className="px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-[10px] font-bold uppercase tracking-wider cursor-pointer"
          >
            Export MP4
          </button>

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
        <div className="flex flex-col max-h-44 overflow-hidden">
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
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400 pointer-events-none z-20"
                style={{ left: `${playheadPct}%` }}
              >
                <div className="w-2.5 h-2.5 -ml-[4px] -mt-0.5 rounded-full bg-amber-400 shadow" />
              </div>
            </div>
          </div>

          {/* Tracks list */}
          <div className="overflow-y-auto custom-scrollbar divide-y divide-white/[0.04]">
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
                    ? 'bg-sky-400/90 border-sky-200/60 text-slate-950'
                    : role === 'cta'
                      ? 'bg-emerald-400/90 border-emerald-200/60 text-slate-950'
                      : role === 'headline' || role === 'macro-text'
                        ? 'bg-amber-400/90 border-amber-200/60 text-slate-950'
                        : 'bg-zinc-300/85 border-white/40 text-slate-950';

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
                          className="absolute top-1.5 bottom-1.5 rounded-sm bg-violet-500/25 border border-dashed border-violet-400/50 pointer-events-none flex items-center px-1.5 overflow-hidden"
                          style={{ left: `${loopLeftPct}%`, width: `${loopWidthPct}%` }}
                        >
                          <span className="text-[8px] font-mono text-violet-200 truncate">
                            loop: {anim?.loop?.type}
                          </span>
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
                          className="absolute top-1 bottom-1 rounded bg-rose-500/75 border border-rose-300/60 flex items-center px-1 pointer-events-none overflow-hidden"
                          style={{ left: `${exitLeftPct}%`, width: `${exitWidthPct}%` }}
                        >
                          <span className="text-[8px] font-black uppercase text-white truncate">
                            out: {anim?.exit?.type}
                          </span>
                        </div>
                      )}

                      {/* Playhead vertical line across track */}
                      <div
                        className="absolute top-0 bottom-0 w-px bg-amber-400/80 pointer-events-none z-10"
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
