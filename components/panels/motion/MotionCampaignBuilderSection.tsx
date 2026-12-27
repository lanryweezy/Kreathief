import React, { useRef, useState } from 'react';
import { Icons } from '../../../constants';
import { useStore } from '../../../store/useStore';
import { computeDefaultChromePadding, computeFitRectViewport } from '../../../utils/viewportZoom';
import {
  MOTION_CAMPAIGN_ASPECTS,
  MOTION_CAMPAIGN_PALETTES,
  generateAutonomousMotionCampaign,
  type GeneratedMotionCampaign,
  type MotionCampaignAspectId,
  type MotionCampaignPaletteId,
} from '../../../services/motionCampaignGenerator';

const SAMPLE_POST = `Most founders pay $60-$70 every month for 4 separate apps just to launch one product.

- Social flyers in one tab
- Vector edits in another
- 3D mockups & print files elsewhere

Kreathief puts the whole workflow in one browser workspace:
- Precision vector editing & auto-layout
- AI Design Director with editable layers
- Built-in 3D mockups & online PSD editor
- 300 DPI CMYK print-ready PDFs with bleed & crop marks

Free to start at kreathief.com.`;

// Preserves the generated 4-scene QC strip, edited brief, and selections across tab switches / remounts
let cachedLastCampaign: GeneratedMotionCampaign | null = null;
let cachedRawPost: string = SAMPLE_POST;
let cachedPaletteId: MotionCampaignPaletteId = 'obsidian-emerald';
let cachedAspectId: MotionCampaignAspectId = '4:5';
let cachedBrandUrl: string = 'kreathief.com';

export const MotionCampaignBuilderSection: React.FC = () => {
  const [rawPost, setRawPostState] = useState(cachedRawPost);
  const [paletteId, setPaletteIdState] = useState<MotionCampaignPaletteId>(cachedPaletteId);
  const [aspectId, setAspectIdState] = useState<MotionCampaignAspectId>(cachedAspectId);
  const [brandUrl, setBrandUrlState] = useState(cachedBrandUrl);

  const setRawPost = (value: string) => {
    cachedRawPost = value;
    setRawPostState(value);
  };
  const setPaletteId = (value: MotionCampaignPaletteId) => {
    cachedPaletteId = value;
    setPaletteIdState(value);
  };
  const setAspectId = (value: MotionCampaignAspectId) => {
    cachedAspectId = value;
    setAspectIdState(value);
  };
  const setBrandUrl = (value: string) => {
    cachedBrandUrl = value;
    setBrandUrlState(value);
  };
  const [lastCampaign, setLastCampaign] = useState<GeneratedMotionCampaign | null>(() => cachedLastCampaign);
  const [isExporting, setIsExporting] = useState(false);
  const [isBuildingSheet, setIsBuildingSheet] = useState(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const exportAbortRef = useRef<AbortController | null>(null);

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const handleGenerate = () => {
    const st = useStore.getState();
    if (!rawPost.trim()) {
      st.addToast?.('Paste a post, script, or campaign brief first.', 'error');
      return;
    }
    const result = generateAutonomousMotionCampaign(rawPost, {
      paletteId,
      aspectId,
      brandUrl: brandUrl.trim() || 'kreathief.com',
      sceneDurationSec: 3,
      fps: 24,
    });
    st.saveToHistory?.();
    st.setArtboards?.(result.artboards);
    st.setActiveArtboardId?.(result.artboards[0].id);
    st.setShowMotionTimeline?.(true);
    st.setMotionDuration?.(result.artboards[0].motionSettings?.duration || 3);
    st.setMotionCurrentTime?.(0.8);
    cachedLastCampaign = result;
    setLastCampaign(result);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const stageParent = document.querySelector('[data-testid="canvas-stage"]')?.parentElement;
        if (!stageParent) {
          return;
        }
        const vw = stageParent.clientWidth || window.innerWidth;
        const vh = stageParent.clientHeight || window.innerHeight;
        const first = result.artboards[0];
        const { padX, padY } = computeDefaultChromePadding(vw, vh, true);
        const { zoom: fitZoom, pan } = computeFitRectViewport(
          { x: first.x, y: first.y, width: first.width, height: first.height },
          vw,
          vh,
          padX,
          padY,
          0.1,
          1
        );
        const cur = useStore.getState();
        cur.setZoom?.(fitZoom);
        cur.setPanOffset?.(pan);
      });
    });
    st.addToast?.(
      `Generated ${result.qc.sceneCount}-scene ${result.qc.totalDurationSec}s editable motion campaign (WCAG ${result.qc.contrastRatioPrimary}:1).`,
      'success'
    );
  };

  const handleExportMp4 = async () => {
    const st = useStore.getState();
    const boards = lastCampaign?.artboards || st.artboards;
    if (!boards || boards.length === 0 || isExporting) {
      return;
    }
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setIsExporting(true);
    setExportStatus('Preparing MP4...');
    try {
      const [{ exportSlideshowToVideo }, { downloadBlob }] = await Promise.all([
        import('../../../services/videoExportService'),
        import('../../../services/exportService'),
      ]);
      const sceneDur = boards[0]?.motionSettings?.duration || 3;
      const blob = await exportSlideshowToVideo(boards, sceneDur, 0.55, {
        format: 'mp4',
        fps: 24,
        scale: 1,
        bitrate: 3_500_000,
        backgroundColor: boards[0].backgroundColor || '#09090B',
        signal: controller.signal,
        onProgress: (_p, stage) => setExportStatus(stage),
      });
      downloadBlob(blob, `kreathief-motion-campaign-${aspectId.replace(':', 'x')}.mp4`);
      st.addToast?.('Exported 24fps H.264 MP4 campaign film.', 'success');
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
        st.addToast?.('MP4 export cancelled.', 'info');
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'MP4 campaign export failed.', 'error');
      }
    } finally {
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null;
      }
      setIsExporting(false);
      setExportStatus('');
    }
  };

  const handleExportStoryboardSheet = async () => {
    const st = useStore.getState();
    const boards = lastCampaign?.artboards || st.artboards;
    if (!boards || boards.length === 0 || isBuildingSheet) {
      return;
    }
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setIsBuildingSheet(true);
    setExportStatus(`Rendering 1 / ${boards.length}...`);
    try {
      const { downloadBlob, exportDesignToImage } = await import('../../../services/exportService');
      const cols = Math.min(4, boards.length);
      const rows = Math.ceil(boards.length / cols);
      const first = boards[0];
      const thumbW = 480;
      const thumbH = Math.max(240, Math.round((first.height / Math.max(1, first.width)) * thumbW));
      const pad = 16;
      const sheet = document.createElement('canvas');
      sheet.width = cols * thumbW + (cols + 1) * pad;
      sheet.height = rows * thumbH + (rows + 1) * pad;
      const ctx = sheet.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize storyboard sheet canvas.');
      }
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, sheet.width, sheet.height);

      for (let i = 0; i < boards.length; i++) {
        if (controller.signal.aborted) {
          throw new DOMException('Storyboard export cancelled', 'AbortError');
        }
        setExportStatus(`Scene ${i + 1} / ${boards.length}`);
        const ab = boards[i];
        const blob = await exportDesignToImage(
          ab.layers as any,
          {
            format: 'png',
            width: ab.width || 1080,
            height: ab.height || 1350,
            backgroundColor: ab.backgroundColor || '#09090B',
            scale: thumbW / Math.max(1, ab.width || 1080),
          } as any
        );
        const url = URL.createObjectURL(blob);
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error(`Failed to render scene ${i + 1}`));
            el.src = url;
          });
          const col = i % cols;
          const row = Math.floor(i / cols);
          ctx.drawImage(img, pad + col * (thumbW + pad), pad + row * (thumbH + pad), thumbW, thumbH);
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      if (controller.signal.aborted) {
        throw new DOMException('Storyboard export cancelled', 'AbortError');
      }
      const outBlob = await new Promise<Blob>((resolve, reject) => {
        sheet.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG sheet encode failed'))), 'image/png');
      });
      downloadBlob(outBlob, `kreathief-storyboard-sheet-${aspectId.replace(':', 'x')}.png`);
      st.addToast?.(`Exported ${boards.length}-scene storyboard contact sheet PNG.`, 'success');
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
        st.addToast?.('Storyboard export cancelled.', 'info');
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'Storyboard sheet export failed.', 'error');
      }
    } finally {
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null;
      }
      setIsBuildingSheet(false);
      setExportStatus('');
    }
  };

  return (
    <div
      data-testid="motion-campaign-builder-section"
      className="space-y-2.5 p-3.5 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-100">Post / Brief to Motion Film</span>
        <span className="text-[9px] font-mono text-emerald-400">0 credits</span>
      </div>
      <p className="text-[10px] text-zinc-400 leading-relaxed">
        Paste any LinkedIn post, announcement, or ad script to auto-build a 4-scene editable motion campaign with
        storyboard QC and 1-click MP4 export.
      </p>

      <textarea
        id="campaign-brief-input"
        aria-label="Post or campaign brief"
        rows={4}
        value={rawPost}
        onChange={(e) => setRawPost(e.target.value)}
        placeholder="Paste a LinkedIn post, product launch note, or bullet list..."
        className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-2 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30 resize-y"
      />

      {/* Format & Visual Direction */}
      <div className="grid grid-cols-4 gap-1">
        {(Object.keys(MOTION_CAMPAIGN_ASPECTS) as MotionCampaignAspectId[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={aspectId === id}
            onClick={() => setAspectId(id)}
            className={`py-1 px-1 rounded text-[9px] font-medium border cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
              aspectId === id
                ? 'bg-zinc-100 text-zinc-950 border-white'
                : 'bg-white/[0.03] text-zinc-300 border-white/[0.08] hover:border-white/25'
            }`}
          >
            {id}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1">
        {MOTION_CAMPAIGN_PALETTES.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={paletteId === p.id}
            onClick={() => setPaletteId(p.id)}
            className={`flex items-center gap-1.5 px-2 py-1 rounded text-[9px] font-medium border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
              paletteId === p.id
                ? 'bg-zinc-100 text-zinc-950 border-white'
                : 'bg-white/[0.03] text-zinc-300 border-white/[0.08] hover:border-white/25'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full border border-white/20 shrink-0"
              style={{ backgroundColor: p.accent }}
            />
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      <input
        type="text"
        aria-label="CTA domain or link"
        value={brandUrl}
        onChange={(e) => setBrandUrl(e.target.value)}
        placeholder="kreathief.com"
        className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-1.5 text-[10px] font-mono text-zinc-200 focus:outline-none focus:border-white/30"
      />

      <div className="space-y-1.5">
        <button
          type="button"
          data-testid="generate-motion-campaign-btn"
          onClick={handleGenerate}
          className="w-full py-2 px-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[10.5px] font-semibold transition-colors cursor-pointer"
        >
          Generate 4-Scene Film
        </button>
        {lastCampaign && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="export-motion-campaign-sheet-btn"
                disabled={isBuildingSheet || isExporting}
                onClick={handleExportStoryboardSheet}
                className="py-1.5 px-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-50 border border-white/[0.12] text-[10px] font-semibold text-zinc-200 cursor-pointer flex items-center justify-center gap-1"
                title="Download PNG contact sheet of all scenes"
              >
                <Icons.Image className="w-3 h-3" />
                <span>{isBuildingSheet ? 'Building...' : 'Storyboard PNG'}</span>
              </button>
              <button
                type="button"
                data-testid="export-motion-campaign-mp4-btn"
                disabled={isExporting || isBuildingSheet}
                onClick={handleExportMp4}
                className="py-1.5 px-2 rounded-lg bg-white/[0.1] hover:bg-white/[0.18] disabled:opacity-50 border border-white/[0.15] text-[10px] font-semibold text-white cursor-pointer flex items-center justify-center gap-1"
              >
                <Icons.Download className="w-3 h-3" />
                <span>{isExporting ? 'Exporting...' : 'Export MP4'}</span>
              </button>
            </div>
            {(isExporting || isBuildingSheet) && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-black/40 border border-white/[0.08] text-[9px] font-mono"
              >
                <span className="text-zinc-300 truncate">{exportStatus || 'Working...'}</span>
                <button
                  type="button"
                  data-testid="cancel-motion-campaign-export-btn"
                  onClick={handleCancelExport}
                  className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer shrink-0"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Built-in Storyboard QC Strip */}
      {lastCampaign && (
        <div data-testid="motion-campaign-qc-strip" className="pt-2 border-t border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between text-[9px] font-mono">
            <span className="text-zinc-300">
              {lastCampaign.qc.sceneCount} scenes · {lastCampaign.qc.totalDurationSec}s · {lastCampaign.qc.totalFrames}f
            </span>
            <span className={lastCampaign.qc.wcagPass ? 'text-emerald-400' : 'text-amber-400'}>
              WCAG {lastCampaign.qc.contrastRatioPrimary}:1
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {lastCampaign.artboards.map((ab, idx) => (
              <button
                key={ab.id}
                type="button"
                onClick={() => useStore.getState().setActiveArtboardId?.(ab.id)}
                className="p-1.5 rounded border border-white/[0.1] text-left cursor-pointer hover:border-white/35 transition-colors"
                style={{ backgroundColor: ab.backgroundColor }}
              >
                <div className="text-[8px] font-mono opacity-80" style={{ color: lastCampaign.palette.accent }}>
                  0{idx + 1} · {ab.motionSettings?.duration || 3}s
                </div>
                <div
                  className="text-[8.5px] font-semibold truncate mt-0.5"
                  style={{ color: idx === 3 ? '#F5F5F2' : lastCampaign.palette.fg }}
                >
                  {ab.name.replace(/^\d+\s*-\s*/, '')}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
