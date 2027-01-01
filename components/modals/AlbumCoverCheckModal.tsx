import React, { useMemo, useState } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { TemplatePreview } from '../TemplatePreview';
import { runAutomaticAlbumCoverCheck, scaleLayersProportionallyForSquare } from '../../utils/albumCoverCheck';

interface AlbumCoverCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenExport: () => void;
}

export const AlbumCoverCheckModal: React.FC<AlbumCoverCheckModalProps> = ({ isOpen, onClose, onOpenExport }) => {
  const [showFocalMap, setShowFocalMap] = useState(true);
  const artboards = useStore((s) => s.artboards);
  const activeArtboardId = useStore((s) => s.activeArtboardId);
  const canvasSize = useStore((s) => s.canvasSize);
  const canvasBackgroundColor = useStore((s) => s.canvasBackgroundColor);
  const canvasFilters = useStore((s) => s.canvasFilters);
  const projectTitle = useStore((s) => s.projectTitle);

  const activeArtboard = useMemo(() => {
    if (!Array.isArray(artboards) || artboards.length === 0) {
      return null;
    }
    return artboards.find((a) => a.id === activeArtboardId) || artboards[0];
  }, [artboards, activeArtboardId]);

  const coverWidth = activeArtboard?.width || canvasSize?.width || 1080;
  const coverHeight = activeArtboard?.height || canvasSize?.height || 1080;
  const coverBg = activeArtboard?.backgroundColor || canvasBackgroundColor || '#0A0A0C';
  const coverLayers = useMemo(() => activeArtboard?.layers || [], [activeArtboard]);

  const previewTemplate = useMemo(
    () => ({
      id: 'live-cover-preview',
      name: projectTitle || 'Album Cover',
      size: { width: coverWidth, height: coverHeight, name: 'Active Artboard' },
      state: {
        activeArtboardId: activeArtboard?.id || 'ab-live',
        canvasBackgroundColor: coverBg,
        canvasFilters,
        artboards: [
          {
            id: activeArtboard?.id || 'ab-live',
            name: activeArtboard?.name || 'Cover',
            x: 0,
            y: 0,
            width: coverWidth,
            height: coverHeight,
            backgroundColor: coverBg,
            textureOverlay: activeArtboard?.textureOverlay,
            layers: coverLayers,
          },
        ],
      },
    }),
    [activeArtboard, canvasFilters, coverBg, coverHeight, coverLayers, coverWidth, projectTitle]
  );

  const report = useMemo(
    () => runAutomaticAlbumCoverCheck(coverLayers, coverWidth, coverHeight, coverBg),
    [coverLayers, coverWidth, coverHeight, coverBg]
  );

  if (!isOpen) {
    return null;
  }

  const handleScaleToDsp3000 = () => {
    const state = useStore.getState();
    const targetAb = state.artboards?.find((a) => a.id === state.activeArtboardId) || state.artboards?.[0];
    if (!targetAb) {
      return;
    }
    state.saveToHistory?.();
    const scaledLayers = scaleLayersProportionallyForSquare(
      targetAb.layers || [],
      targetAb.width || coverWidth,
      targetAb.height || coverHeight,
      3000
    );
    state.updateArtboard?.(targetAb.id, {
      width: 3000,
      height: 3000,
      layers: scaledLayers,
    });
    useStore.setState({
      canvasSize: { width: 3000, height: 3000, name: 'Album Cover (3000x3000)' },
      hasUnsavedChanges: true,
    });
    state.addToast?.('Scaled cover proportionally to 3000x3000 (Spotify / Apple Music spec)', 'success', {
      label: 'Undo (Ctrl+Z)',
      onClick: () => useStore.getState().undo(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
      data-testid="album-cover-check-modal"
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111218] border border-white/10 shadow-2xl text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
              <Icons.Disc className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-white">Streaming Cover & Thumbnail Check</h2>
              <p className="text-xs text-zinc-400">
                Inspect live legibility at 64px playlist size, 128px library grid, and 240px vinyl preview.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close Cover Check"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
          {/* Left: Live Multi-Scale Previews */}
          <div className="lg:col-span-6 space-y-5">
            {/* 240px Inspection Stage + Optional Automatic Focal-Weight Overlay */}
            <div className="rounded-xl bg-[#0A0A0E] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">240px Cover Stage</span>
                <button
                  type="button"
                  onClick={() => setShowFocalMap((prev) => !prev)}
                  data-testid="toggle-focal-weight-map"
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1.5 ${
                    showFocalMap
                      ? 'bg-amber-400/20 border-amber-400/40 text-amber-200'
                      : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icons.Eye className="w-3.5 h-3.5" />
                  <span>{showFocalMap ? 'Focal-Weight Map: On' : 'Focal-Weight Map: Off'}</span>
                </button>
              </div>

              <div className="flex justify-center py-2">
                <div className="relative w-[240px] h-[240px] rounded-lg overflow-hidden border border-white/15 bg-black shadow-2xl">
                  <TemplatePreview template={previewTemplate} containerWidth={240} containerHeight={240} />
                  {showFocalMap && report.hotspots.length > 0 && (
                    <svg
                      viewBox="0 0 240 240"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-label="Automatic focal-weight overlay"
                    >
                      <defs>
                        {report.hotspots.map((hs, idx) => (
                          <radialGradient key={hs.id} id={`cover-hs-${idx}`} cx="50%" cy="50%" r="50%">
                            <stop
                              offset="0%"
                              stopColor={
                                hs.kind === 'subject' ? '#EF4444' : hs.kind === 'headline' ? '#F59E0B' : '#38BDF8'
                              }
                              stopOpacity={0.55 * hs.weight}
                            />
                            <stop
                              offset="55%"
                              stopColor={hs.kind === 'subject' ? '#F59E0B' : '#38BDF8'}
                              stopOpacity={0.22 * hs.weight}
                            />
                            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                          </radialGradient>
                        ))}
                      </defs>
                      {report.hotspots.map((hs, idx) => {
                        const cx = hs.cx * 240;
                        const cy = hs.cy * 240;
                        const r = hs.radius * 240;
                        return (
                          <g key={hs.id}>
                            <circle cx={cx} cy={cy} r={r} fill={`url(#cover-hs-${idx})`} />
                            <circle cx={cx} cy={cy} r={3} fill="#FFFFFF" stroke="#0A0A0C" strokeWidth="1.2" />
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-zinc-400 leading-relaxed">{report.methodologyNote}</p>
            </div>

            {/* Streaming Row & Library Grid Real-Size Previews */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 64px Spotify Row */}
              <div className="rounded-xl bg-[#0A0A0E] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Spotify Row (64px)
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">1:1 Mini</span>
                </div>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-white/[0.04] border border-white/[0.06]">
                  <div className="w-16 h-16 rounded overflow-hidden shrink-0 border border-white/10 bg-black">
                    <TemplatePreview template={previewTemplate} containerWidth={64} containerHeight={64} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">{projectTitle || 'Untitled Release'}</p>
                    <p className="text-[11px] text-zinc-400 truncate">Single • 2027</p>
                    <span className="inline-block mt-1 px-1.5 py-0.2 rounded bg-white/10 text-[9px] font-bold text-zinc-300">
                      EXPLICIT
                    </span>
                  </div>
                </div>
              </div>

              {/* 128px Apple Music Tile */}
              <div className="rounded-xl bg-[#0A0A0E] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Apple Music Grid (128px)
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">Library</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="w-32 h-32 rounded-lg overflow-hidden border border-white/10 bg-black shadow-lg">
                    <TemplatePreview template={previewTemplate} containerWidth={128} containerHeight={128} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Automatic Rule-Based Checks */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Automatic Cover Checks</h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Rule-based geometry, contrast, and streaming-size checks.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-white/10 border border-white/15 text-white">
                  {report.passCount} / {report.totalChecks} Passed
                </span>
              </div>

              <div className="space-y-2.5">
                {report.checks.map((check) => {
                  const isPass = check.status === 'pass';
                  return (
                    <div
                      key={check.id}
                      className={`rounded-xl p-3.5 border ${
                        isPass
                          ? 'bg-emerald-500/[0.06] border-emerald-500/25'
                          : 'bg-amber-500/[0.07] border-amber-500/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {isPass ? (
                            <Icons.CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Icons.AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                          <span className="text-xs font-bold text-white truncate">{check.label}</span>
                        </div>
                        <span className="text-[10px] font-mono text-zinc-300 bg-black/30 px-2 py-0.5 rounded shrink-0">
                          {check.metric}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-200 mt-1.5 leading-relaxed">{check.summary}</p>
                      <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">{check.guidance}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
              {!report.isStreamingDspResolution ? (
                <button
                  type="button"
                  onClick={handleScaleToDsp3000}
                  data-testid="scale-cover-3000-btn"
                  className="px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold transition-colors flex items-center gap-2"
                >
                  <Icons.Maximize className="w-3.5 h-3.5" />
                  <span>Scale to 3000x3000 (DSP Spec)</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <Icons.CheckCircle2 className="w-4 h-4" />
                  <span>Ready at 3000x3000 DSP Spec</span>
                </span>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-300 transition-colors"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenExport();
                  }}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold text-white transition-colors flex items-center gap-1.5"
                >
                  <Icons.Download className="w-3.5 h-3.5" />
                  <span>Export Cover</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AlbumCoverCheckModal;
