import React, { useRef, useState } from 'react';
import { useStore } from '../../../store/useStore';
import {
  buildStyleSheetApplyPlan,
  extractMotionStyleSheetFromVideo,
  type ReferenceMotionStyleSheet,
} from '../../../services/referenceReelExtractor';
import { ARTBOARD_TRANSITION_OPTIONS } from '../../../utils/motion/artboardTransitions';
import { log } from '../../../utils/log';

export const ReferenceReelExtractorSection: React.FC = React.memo(() => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [styleSheet, setStyleSheet] = useState<ReferenceMotionStyleSheet | null>(null);
  const [applyDurations, setApplyDurations] = useState(true);
  const [applyMotion, setApplyMotion] = useState(true);
  const [applyPalette, setApplyPalette] = useState(true);
  const [copied, setCopied] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setError(null);
    setIsExtracting(true);
    setProgress(0);
    setStage('Loading video');

    try {
      const sheet = await extractMotionStyleSheetFromVideo(file, (pct, msg) => {
        setProgress(pct);
        setStage(msg);
      });
      setStyleSheet(sheet);
      useStore
        .getState()
        .addToast?.(`Extracted ${sheet.cutTimestamps.length} scenes, ${sheet.bpm} BPM from "${file.name}"`, 'success');
    } catch (err) {
      log.warn('[ReferenceReelExtractorSection] Extraction failed', err);
      const message =
        err instanceof Error ? err.message : 'Could not read video file. Try a standard H.264 MP4 or WebM clip.';
      setError(message);
      useStore.getState().addToast?.(message, 'error');
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      void handleFile(dropped);
    }
  };

  const handleApply = () => {
    if (!styleSheet) {
      return;
    }
    const state = useStore.getState();
    const boards = state.artboards || [];
    if (boards.length === 0) {
      state.addToast?.('Add at least one artboard before applying a style sheet.', 'warning');
      return;
    }

    const plan = buildStyleSheetApplyPlan(boards, styleSheet, {
      applyDurations,
      applyMotion,
      applyPalette,
    });

    state.saveToHistory?.();

    for (const bp of plan.artboardPatches) {
      state.updateArtboard(bp.id, {
        ...(bp.backgroundColor ? { backgroundColor: bp.backgroundColor } : {}),
        motionSettings: bp.motionSettings,
      });
    }

    for (const lu of plan.layerUpdates) {
      if (lu.artboardId === state.activeArtboardId) {
        state.updateLayer(lu.layerId, lu.patch);
      } else {
        const target = boards.find((b) => b.id === lu.artboardId);
        if (target) {
          state.updateArtboard(lu.artboardId, {
            layers: target.layers.map((l) => (l.id === lu.layerId ? ({ ...l, ...lu.patch } as typeof l) : l)),
          });
        }
      }
    }

    state.setShowMotionTimeline?.(true);
    const firstDur = plan.artboardPatches[0]?.motionSettings.duration;
    if (firstDur) {
      state.setMotionDuration?.(firstDur);
    }
    state.addToast?.(
      `Applied ${styleSheet.pacingProfile.replace('-', ' ')} style sheet to ${boards.length} scene${
        boards.length === 1 ? '' : 's'
      }`,
      'success',
      {
        label: 'Undo (Ctrl+Z)',
        onClick: () => useStore.getState().undo(),
      }
    );
  };

  const handleCopyJson = async () => {
    if (!styleSheet) {
      return;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(styleSheet, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      log.warn('[ReferenceReelExtractorSection] Clipboard copy failed', err);
      useStore.getState().addToast?.('Could not copy style sheet JSON.', 'error');
    }
  };

  const transitionLabel = styleSheet
    ? ARTBOARD_TRANSITION_OPTIONS.find((t) => t.id === styleSheet.recommendedTransition)?.label ||
      styleSheet.recommendedTransition
    : '';

  return (
    <div data-testid="reference-reel-extractor" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-xs font-semibold text-zinc-100">Reference Reel Style Extractor</h3>
          <p className="text-[10.5px] text-zinc-400">
            Drop an MP4 to extract cuts, BPM, palette, caption cadence, and easing.
          </p>
        </div>
        <span className="text-[9.5px] font-mono text-emerald-400 shrink-0">0 credits</span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        data-testid="reference-reel-file-input"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {!styleSheet && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => !isExtracting && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isExtracting) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          data-testid="reference-reel-dropzone"
          className="rounded-xl border border-dashed border-white/15 hover:border-white/35 bg-surface-dark-3 hover:bg-white/[0.04] px-3 py-3.5 text-center transition-colors cursor-pointer"
        >
          {isExtracting ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-300">
                <span className="truncate">{stage}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-150"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-0.5">
              <span className="text-[11px] font-medium text-zinc-100 block">Drop Reference MP4 / WebM</span>
              <span className="text-[10px] text-zinc-400 block">Runs locally in your browser</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <p
          data-testid="reference-reel-error"
          className="text-[10px] text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5"
        >
          {error}
        </p>
      )}

      {styleSheet && (
        <div
          data-testid="reference-reel-result"
          className="rounded-xl bg-surface-dark-3 border border-white/10 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-zinc-100 truncate" title={styleSheet.sourceName}>
              {styleSheet.sourceName}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-[9px] font-mono uppercase text-zinc-200 shrink-0">
              {styleSheet.pacingProfile.replace('-', ' ')}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-black/30 border border-white/[0.06] py-1.5 px-1">
              <div className="text-[11px] font-semibold font-mono text-white">{styleSheet.bpm}</div>
              <div className="text-[9px] text-zinc-400">{styleSheet.audioAnalyzed ? 'Audio BPM' : 'Cut BPM'}</div>
            </div>
            <div className="rounded-lg bg-black/30 border border-white/[0.06] py-1.5 px-1">
              <div className="text-[11px] font-semibold font-mono text-white">{styleSheet.cutTimestamps.length}</div>
              <div className="text-[9px] text-zinc-400">Scenes</div>
            </div>
            <div className="rounded-lg bg-black/30 border border-white/[0.06] py-1.5 px-1">
              <div className="text-[11px] font-semibold font-mono text-white">{styleSheet.avgShotDurationSec}s</div>
              <div className="text-[9px] text-zinc-400">Avg Shot</div>
            </div>
          </div>

          {/* Cut cadence strip */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[9px] font-mono text-zinc-400">
              <span>Cut rhythm ({styleSheet.durationSec.toFixed(1)}s)</span>
              <span>{styleSheet.captionCadence.label}</span>
            </div>
            <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
              {styleSheet.cutTimestamps.map((t, idx) => {
                const leftPct = Math.max(0, Math.min(99, (t / Math.max(0.1, styleSheet.durationSec)) * 100));
                return (
                  <span
                    key={`${t}-${idx}`}
                    title={`Cut at ${t.toFixed(2)}s`}
                    className="absolute top-0 bottom-0 w-0.5 bg-white"
                    style={{ left: `${leftPct}%` }}
                  />
                );
              })}
            </div>
          </div>

          {/* Palette swatches */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {styleSheet.palette.swatches.map((sw) => (
                <span
                  key={sw.hex}
                  title={`${sw.hex} (${Math.round(sw.share * 100)}%)`}
                  className="w-5 h-5 rounded-md border border-white/20 shrink-0"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
            <span className="text-[10px] font-mono text-zinc-300 truncate">
              {transitionLabel} · {styleSheet.recommendedEasing}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[10px] text-zinc-300">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={applyDurations}
                onChange={(e) => setApplyDurations(e.target.checked)}
                className="rounded border-white/20 bg-black/40"
              />
              <span>Pacing</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={applyMotion}
                onChange={(e) => setApplyMotion(e.target.checked)}
                className="rounded border-white/20 bg-black/40"
              />
              <span>Curve</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={applyPalette}
                onChange={(e) => setApplyPalette(e.target.checked)}
                className="rounded border-white/20 bg-black/40"
              />
              <span>Palette</span>
            </label>
          </div>

          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              data-testid="reference-reel-apply-btn"
              onClick={handleApply}
              disabled={!applyDurations && !applyMotion && !applyPalette}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold transition-colors disabled:opacity-40 cursor-pointer"
            >
              Apply to Scenes
            </button>
            <button
              type="button"
              data-testid="reference-reel-copy-json-btn"
              onClick={() => void handleCopyJson()}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 text-[10px] font-medium transition-colors cursor-pointer"
            >
              {copied ? 'Copied' : 'JSON'}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-300 text-[10px] font-medium transition-colors cursor-pointer"
            >
              New
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

ReferenceReelExtractorSection.displayName = 'ReferenceReelExtractorSection';
