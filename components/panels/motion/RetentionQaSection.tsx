import React from 'react';
import type { Artboard } from '../../../types';
import { Icons } from '../../../constants';
import { useStore } from '../../../store/useStore';
import { evaluateRetentionAndConstitution, type QaCheckItem } from '../../../services/retentionQaEngine';
import {
  analyzeArtboardAttention,
  computeAttentionBoostPatches,
  type AttentionHeatmapReport,
} from '../../../services/aiDirector/attentionHeatmapEngine';
import {
  applyThemeSwitchToArtboard,
  intelligentReframeArtboard,
  REFRAME_PRESETS,
  STUDIO_THEME_PRESETS,
  type ReframePresetId,
} from '../../../services/aiDirector/themeSwitchAndReframe';
import {
  buildSurprise2RefineMatrix,
  zoomAroundMatrixCell,
  type Surprise2RefineCell,
  type Surprise2RefineMatrix,
} from '../../../services/aiDirector/surprise2RefineMatrix';
import { auditCampaignConsistency, syncCampaignToHero } from '../../../services/aiDirector/campaignConsistencyEngine';

interface RetentionQaSectionProps {
  artboards: Artboard[];
}

function ScoreBadge({ label, score }: { label: string; score: number }) {
  const tone =
    score >= 85
      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
      : score >= 65
        ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
        : 'border-red-500/35 bg-red-500/10 text-red-200';
  return (
    <div className={`p-2.5 rounded-xl border ${tone} text-center`}>
      <div className="text-lg font-bold font-mono leading-none">{score}</div>
      <div className="text-[10px] mt-1 opacity-85">{label}</div>
    </div>
  );
}

function CheckRow({ item }: { item: QaCheckItem }) {
  const dot = item.severity === 'pass' ? 'bg-emerald-400' : item.severity === 'warn' ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="flex items-start gap-2 py-1.5 border-b border-white/[0.06] last:border-b-0">
      <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${dot}`} aria-hidden="true" />
      <div className="min-w-0">
        <div className="text-[11px] font-medium text-zinc-100">{item.label}</div>
        <div className="text-[10px] text-zinc-400 leading-snug">{item.detail}</div>
      </div>
    </div>
  );
}

function AttentionCanvasPreview({
  report,
  mode,
  backgroundColor,
}: {
  report: AttentionHeatmapReport;
  mode: 'heatmap' | 'fogmap';
  backgroundColor: string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = backgroundColor || '#090A0F';
    ctx.fillRect(0, 0, W, H);

    const cellW = W / report.gridCols;
    const cellH = H / report.gridRows;

    for (let r = 0; r < report.gridRows; r += 1) {
      for (let c = 0; c < report.gridCols; c += 1) {
        const val = report.heatmapGrid[r * report.gridCols + c] || 0;
        if (mode === 'fogmap') {
          const darkAlpha = Math.max(0.04, Math.min(0.92, 0.94 - val * 1.15));
          ctx.fillStyle = `rgba(4, 6, 12, ${darkAlpha.toFixed(2)})`;
          ctx.fillRect(c * cellW, r * cellH, cellW + 0.6, cellH + 0.6);
        } else if (val > 0.14) {
          let color = `rgba(56, 189, 248, ${(val * 0.65).toFixed(2)})`;
          if (val > 0.72) {
            color = `rgba(239, 68, 68, ${(0.55 + val * 0.35).toFixed(2)})`;
          } else if (val > 0.45) {
            color = `rgba(245, 158, 11, ${(0.4 + val * 0.45).toFixed(2)})`;
          } else if (val > 0.25) {
            color = `rgba(34, 197, 94, ${(0.3 + val * 0.45).toFixed(2)})`;
          }
          ctx.fillStyle = color;
          ctx.fillRect(c * cellW, r * cellH, cellW + 0.6, cellH + 0.6);
        }
      }
    }
  }, [report, mode, backgroundColor]);

  return (
    <canvas
      ref={canvasRef}
      width={144}
      height={180}
      aria-label={`Predictive ${mode} preview`}
      className="w-[108px] h-[135px] rounded-lg border border-white/15 shrink-0 bg-black/50"
    />
  );
}

export const RetentionQaSection: React.FC<RetentionQaSectionProps> = ({ artboards }) => {
  const [grayscalePreview, setGrayscalePreview] = React.useState(false);
  const [attentionMode, setAttentionMode] = React.useState<'heatmap' | 'fogmap'>('heatmap');
  const [tasteMatrix, setTasteMatrix] = React.useState<Surprise2RefineMatrix | null>(null);
  const [matrixAnchor, setMatrixAnchor] = React.useState<'none' | 'typography' | 'palette'>('none');

  const activeArtboard = artboards[0] || null;
  const activeArtboardId = useStore((s) => s.activeArtboardId);
  const heroArtboard = artboards.find((a) => a.id === activeArtboardId) || activeArtboard;
  const report = React.useMemo(() => evaluateRetentionAndConstitution(artboards), [artboards]);
  const campaignCohesion = React.useMemo(
    () => (artboards.length > 1 && heroArtboard ? auditCampaignConsistency(artboards, heroArtboard.id) : null),
    [artboards, heroArtboard]
  );
  const attentionReport = React.useMemo(
    () => (activeArtboard ? analyzeArtboardAttention(activeArtboard) : null),
    [activeArtboard]
  );
  const attentionPatches = React.useMemo(
    () => (activeArtboard ? computeAttentionBoostPatches(activeArtboard) : []),
    [activeArtboard]
  );

  React.useEffect(() => {
    const stage = document.querySelector('[data-testid="canvas-stage"], .canvas-container') as HTMLElement | null;
    if (!stage) {
      return;
    }
    const prev = stage.style.filter;
    stage.style.filter = grayscalePreview ? 'grayscale(100%)' : prev.replace(/grayscale\(100%\)/g, '').trim();
    return () => {
      stage.style.filter = prev;
    };
  }, [grayscalePreview]);

  const handleAutoFixContrast = () => {
    if (report.grayscaleFindings.length === 0) {
      return;
    }
    const st = useStore.getState();
    st.saveToHistory?.();
    for (const finding of report.grayscaleFindings) {
      const board = st.artboards.find((b) => b.id === finding.artboardId);
      if (!board) {
        continue;
      }
      const nextLayers = (board.layers || []).map((l) =>
        l.id === finding.layerId ? { ...l, color: finding.suggestedInk } : l
      );
      st.updateArtboard?.(board.id, { layers: nextLayers });
    }
    st.addToast?.(`Fixed contrast on ${report.grayscaleFindings.length} text layer(s).`, 'success');
  };

  const handleBoostAttention = () => {
    if (!activeArtboard || attentionPatches.length === 0) {
      return;
    }
    const st = useStore.getState();
    st.saveToHistory?.();
    const patchMap = new Map(attentionPatches.map((p) => [p.layerId, p.updates]));
    const nextLayers = (activeArtboard.layers || []).map((l) => {
      const upd = patchMap.get(l.id);
      return upd ? ({ ...l, ...upd } as typeof l) : l;
    });
    st.updateArtboard?.(activeArtboard.id, { layers: nextLayers });
    st.addToast?.(`Boosted 1.7s visual attention on ${attentionPatches.length} layer(s).`, 'success');
  };

  const handleQuickThemeSwitch = (themeId: string) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    st.saveToHistory?.();
    const res = applyThemeSwitchToArtboard(activeArtboard, themeId);
    st.updateArtboard?.(activeArtboard.id, {
      backgroundColor: res.artboard.backgroundColor,
      layers: res.artboard.layers,
    });
    st.addToast?.(`Switched theme to "${res.theme.name}" (layout geometry locked).`, 'success');
  };

  const handleQuickReframe = (preset: ReframePresetId) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    st.saveToHistory?.();
    const { artboard: reframed } = intelligentReframeArtboard(activeArtboard, preset);
    const nextX = Math.max(...st.artboards.map((a) => (a.x || 0) + (a.width || 1080)), 0) + 120;
    const created = { ...reframed, id: `${reframed.id}_${Date.now()}`, x: nextX, y: activeArtboard.y || 0 };
    useStore.setState({
      artboards: [...st.artboards, created],
      activeArtboardId: created.id,
      canvasSize: { width: created.width, height: created.height, name: created.name },
    });
    st.addToast?.(`Reframed copy created: ${REFRAME_PRESETS[preset].label}.`, 'success');
  };

  const handleOpenTasteMatrix = () => {
    if (!activeArtboard) {
      return;
    }
    if (tasteMatrix) {
      setTasteMatrix(null);
      return;
    }
    setTasteMatrix(buildSurprise2RefineMatrix(activeArtboard, { anchorMode: matrixAnchor }));
  };

  const handleApplyMatrixCell = (cell: Surprise2RefineCell) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    st.saveToHistory?.();
    st.updateArtboard?.(activeArtboard.id, {
      backgroundColor: cell.artboard.backgroundColor,
      layers: cell.artboard.layers,
    });
    st.addToast?.(`Applied "${cell.title}" (${cell.compositeScore}/100). Ctrl+Z to undo.`, 'success');
  };

  const handleZoomMatrixCell = (cell: Surprise2RefineCell) => {
    setTasteMatrix(zoomAroundMatrixCell(cell, matrixAnchor));
  };

  const handleStageAllMatrixCells = () => {
    if (!tasteMatrix || !activeArtboard) {
      return;
    }
    const st = useStore.getState();
    st.saveToHistory?.();
    let cursorX = Math.max(...st.artboards.map((a) => (a.x || 0) + (a.width || 1080)), 0) + 120;
    const staged = tasteMatrix.cells.map((cell) => {
      const item = {
        ...cell.artboard,
        id: `${cell.artboard.id}_${Date.now()}`,
        name: cell.title,
        x: cursorX,
        y: activeArtboard.y || 0,
      };
      cursorX += (item.width || 1080) + 100;
      return item;
    });
    useStore.setState({ artboards: [...st.artboards, ...staged] });
    st.addToast?.(`Staged 4 Surprise2Refine directions side-by-side on canvas.`, 'success');
  };

  const handleSyncCampaignToHero = () => {
    if (!heroArtboard || artboards.length <= 1) {
      return;
    }
    const st = useStore.getState();
    const res = syncCampaignToHero(st.artboards, heroArtboard.id);
    if (res.syncedArtboardIds.length > 0) {
      st.saveToHistory?.();
      useStore.setState({ artboards: res.artboards });
    }
    st.addToast?.(`${res.summary} (Ctrl+Z to undo)`, 'success');
  };

  return (
    <div data-testid="retention-qa-section" className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
          <Icons.Eye className="w-3.5 h-3.5 text-zinc-400" />
          Retention QA &amp; Design Constitution
        </h3>
        <p className="text-[10.5px] text-zinc-400 leading-relaxed">
          Deterministic 0-credit pre-export check for hook speed, pacing, anti-slop rules, and luminance contrast.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <ScoreBadge label="Retention" score={report.retentionScore} />
        <ScoreBadge label="Constitution" score={report.constitutionScore} />
        <ScoreBadge label="Grayscale" score={report.grayscalePassRate} />
      </div>

      {/* Multi-Artboard Campaign Cohesion & Drift Lock (shown only when > 1 artboard) */}
      {campaignCohesion && heroArtboard && (
        <div
          data-testid="campaign-cohesion-card"
          className="p-3 rounded-xl bg-surface-dark-3/70 border border-white/10 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-zinc-100">Campaign Cohesion Lock</div>
              <div className="text-[10px] text-zinc-400">
                {campaignCohesion.cohesionScore}/100 ({campaignCohesion.cohesionGrade}) across{' '}
                {campaignCohesion.auditedSiblingCount} sibling(s)
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono border ${
                campaignCohesion.cohesionScore >= 90
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
              }`}
            >
              {campaignCohesion.findings.length === 0 ? '0 Drift' : `${campaignCohesion.findings.length} Drift`}
            </span>
          </div>

          {campaignCohesion.findings.slice(0, 3).map((finding) => (
            <div
              key={finding.id}
              className="text-[10px] px-2 py-1 rounded-lg bg-black/30 border border-white/[0.07] text-zinc-300 leading-snug"
            >
              <span className="font-semibold text-zinc-100">{finding.artboardName}:</span> {finding.message}
            </div>
          ))}

          {campaignCohesion.autoFixableCount > 0 && (
            <button
              type="button"
              data-testid="sync-campaign-hero-btn"
              onClick={handleSyncCampaignToHero}
              className="w-full py-1.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-[10.5px] font-semibold cursor-pointer transition-colors"
            >
              Sync All {campaignCohesion.auditedSiblingCount} Siblings to Hero (0 Credits)
            </button>
          )}
        </div>
      )}

      {/* Predictive 1.7s Eye-Tracking Attention Heatmap & Fogmap */}
      {attentionReport && activeArtboard && (
        <div
          data-testid="attention-heatmap-card"
          className="p-3 rounded-xl bg-surface-dark-3/70 border border-white/10 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-zinc-100">1.7s Attention Prediction</div>
              <div className="text-[10px] text-zinc-400">
                Clarity {attentionReport.clarityScore}/100 ({attentionReport.clarityGrade})
              </div>
            </div>
            <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => setAttentionMode('heatmap')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
                  attentionMode === 'heatmap' ? 'bg-white text-zinc-950' : 'text-zinc-300 hover:text-white'
                }`}
              >
                Heatmap
              </button>
              <button
                type="button"
                onClick={() => setAttentionMode('fogmap')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
                  attentionMode === 'fogmap' ? 'bg-white text-zinc-950' : 'text-zinc-300 hover:text-white'
                }`}
              >
                Fogmap
              </button>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <AttentionCanvasPreview
              report={attentionReport}
              mode={attentionMode}
              backgroundColor={activeArtboard.backgroundColor || '#090A0F'}
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              {[
                { label: 'Headline AOI', pct: attentionReport.headlineAttentionPct },
                { label: 'Hero Subject', pct: attentionReport.heroAttentionPct },
                { label: 'CTA Focus', pct: attentionReport.ctaAttentionPct },
                { label: 'Brand Logo', pct: attentionReport.logoAttentionPct },
              ].map((row) => (
                <div key={row.label} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-zinc-300">{row.label}</span>
                    <span className="font-mono text-zinc-100">{row.pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400/90"
                      style={{ width: `${Math.min(100, Math.round(row.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-[10px] text-zinc-400 leading-snug pt-1">{attentionReport.recommendations[0]}</p>
            </div>
          </div>

          {attentionPatches.length > 0 && (
            <button
              type="button"
              data-testid="boost-attention-btn"
              onClick={handleBoostAttention}
              className="w-full py-1.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-[10.5px] font-semibold cursor-pointer transition-colors"
            >
              Auto-Boost CTA &amp; Headline Attention ({attentionPatches.length})
            </button>
          )}
        </div>
      )}

      {/* 1-Click Theme Switch & Intelligent Multi-Ratio Reframe */}
      {activeArtboard && (
        <div
          data-testid="theme-reframe-card"
          className="p-3 rounded-xl bg-surface-dark-3/70 border border-white/10 space-y-2.5"
        >
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-100">1-Click Theme Switch</div>
            <div className="grid grid-cols-3 gap-1.5">
              {STUDIO_THEME_PRESETS.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleQuickThemeSwitch(theme.id)}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-black/30 border border-white/10 hover:border-white/25 text-[10px] text-zinc-200 cursor-pointer transition-colors truncate"
                  title={theme.name}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                    style={{ backgroundColor: theme.accent }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{theme.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
            <div className="text-[11px] font-semibold text-zinc-100">Intelligent Reframe (0 Credits)</div>
            <div className="flex flex-wrap gap-1.5">
              {(['1:1', '4:5', '9:16', '16:9', 'a4-print'] as ReframePresetId[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleQuickReframe(preset)}
                  className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/15 text-[10px] font-mono text-zinc-200 cursor-pointer transition-colors"
                >
                  {preset === 'a4-print' ? 'A4 Print' : preset}
                </button>
              ))}
            </div>
          </div>

          {/* Progressive-disclosure 2x2 Surprise2Refine Taste Matrix */}
          <div className="space-y-2 pt-2 border-t border-white/[0.06]" data-testid="taste-matrix-section">
            <button
              type="button"
              data-testid="toggle-taste-matrix-btn"
              onClick={handleOpenTasteMatrix}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/15 text-[10.5px] font-semibold text-zinc-100 cursor-pointer transition-colors"
            >
              <span>2x2 Surprise2Refine Taste Matrix</span>
              <span className="text-[9.5px] font-mono text-zinc-400">{tasteMatrix ? 'Hide' : 'Explore 4'}</span>
            </button>

            {tasteMatrix && (
              <div className="space-y-2" data-testid="taste-matrix-grid">
                <div className="flex items-center justify-between gap-1 text-[9.5px] text-zinc-400">
                  <span>Anchor:</span>
                  <div className="flex items-center gap-1">
                    {(['none', 'typography', 'palette'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setMatrixAnchor(mode);
                          setTasteMatrix(buildSurprise2RefineMatrix(activeArtboard, { anchorMode: mode }));
                        }}
                        className={`px-1.5 py-0.5 rounded border text-[9.5px] cursor-pointer ${
                          matrixAnchor === mode
                            ? 'bg-white text-zinc-950 border-white font-semibold'
                            : 'bg-black/30 text-zinc-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {mode === 'none' ? 'Free' : mode === 'typography' ? 'Lock Type' : 'Lock Palette'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {tasteMatrix.cells.map((cell) => {
                    const isBest = cell.id === tasteMatrix.recommendedCellId;
                    return (
                      <div
                        key={cell.id}
                        data-testid={`taste-cell-${cell.id}`}
                        className={`p-2 rounded-lg border space-y-1.5 ${
                          isBest ? 'border-emerald-400/50 bg-emerald-500/10' : 'border-white/10 bg-black/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1" title={cell.title}>
                          <span
                            className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                            style={{ backgroundColor: cell.artboard.backgroundColor || '#090A0F' }}
                            aria-hidden="true"
                          />
                          <span className="text-[10px] font-semibold text-zinc-100 truncate flex-1">
                            {cell.title.replace(' + ', ' / ')}
                          </span>
                          <span className="text-[9.5px] font-mono text-emerald-300 shrink-0">
                            {cell.compositeScore}
                          </span>
                        </div>
                        <div className="text-[9px] text-zinc-400 truncate" title={cell.styleChips.join(' · ')}>
                          {cell.styleChips
                            .slice(0, 2)
                            .map((chip) => chip.replace(/^[a-z]+:/i, ''))
                            .join(' · ')}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleApplyMatrixCell(cell)}
                            className="flex-1 py-1 rounded bg-white text-zinc-950 hover:bg-zinc-200 text-[9.5px] font-semibold cursor-pointer"
                          >
                            Apply
                          </button>
                          <button
                            type="button"
                            onClick={() => handleZoomMatrixCell(cell)}
                            className="px-1.5 py-1 rounded bg-white/10 hover:bg-white/20 text-zinc-200 text-[9.5px] cursor-pointer"
                            title="Zoom 4 refinements around this cell"
                          >
                            Zoom
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="stage-all-matrix-btn"
                  onClick={handleStageAllMatrixCells}
                  className="w-full py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/15 border border-white/15 text-[10px] font-semibold text-zinc-100 cursor-pointer transition-colors"
                >
                  Stage All 4 Directions on Canvas
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Grayscale Contrast Audit Toggle + Quick Fix */}
      <div className="p-3 rounded-xl bg-surface-dark-3/70 border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-zinc-100">Grayscale Contrast Audit</div>
            <div className="text-[10px] text-zinc-400">
              {report.grayscaleFindings.length === 0
                ? `All ${report.totalTextLayersAudited} text layers pass WCAG luminance checks.`
                : `${report.grayscaleFindings.length} layer(s) fail luminance contrast.`}
            </div>
          </div>
          <button
            type="button"
            data-testid="toggle-grayscale-audit-btn"
            aria-pressed={grayscalePreview}
            onClick={() => setGrayscalePreview((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border whitespace-nowrap cursor-pointer transition-colors ${
              grayscalePreview
                ? 'bg-zinc-100 text-zinc-950 border-white'
                : 'bg-white/[0.05] text-zinc-200 border-white/15 hover:bg-white/10'
            }`}
          >
            {grayscalePreview ? 'Exit Grayscale' : 'Preview Grayscale'}
          </button>
        </div>

        {report.grayscaleFindings.length > 0 && (
          <div className="space-y-1.5">
            {report.grayscaleFindings.slice(0, 5).map((f) => (
              <div
                key={`${f.artboardId}-${f.layerId}`}
                className="flex items-center justify-between gap-2 text-[10px] px-2 py-1.5 rounded-lg bg-black/30 border border-red-500/20"
              >
                <span className="truncate text-zinc-200">
                  {f.artboardName}: {f.layerName}
                </span>
                <span className="font-mono text-red-300 shrink-0">
                  {f.contrastRatio}:1 &lt; {f.requiredRatio}:1
                </span>
              </div>
            ))}
            <button
              type="button"
              data-testid="autofix-grayscale-contrast-btn"
              onClick={handleAutoFixContrast}
              className="w-full py-1.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-[10.5px] font-semibold cursor-pointer transition-colors"
            >
              Auto-Fix {report.grayscaleFindings.length} Contrast Issue(s)
            </button>
          </div>
        )}
      </div>

      {/* Retention Coach */}
      <div className="p-3 rounded-xl bg-surface-dark-3/70 border border-white/10 space-y-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-semibold text-zinc-100">Retention Coach</span>
          <span className="text-[10px] font-mono text-zinc-400">{report.totalDurationSec}s runtime</span>
        </div>
        {report.retentionChecks.map((item) => (
          <CheckRow key={item.id} item={item} />
        ))}
      </div>

      {/* Anti-Generic Design Constitution */}
      <div className="p-3 rounded-xl bg-surface-dark-3/70 border border-white/10 space-y-1">
        <div className="text-[11px] font-semibold text-zinc-100 mb-1">Anti-Generic Design Constitution</div>
        {report.constitutionChecks.map((item) => (
          <CheckRow key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
};
