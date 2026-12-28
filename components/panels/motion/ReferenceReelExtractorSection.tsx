import React, { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../../store/useStore';
import { computeDefaultChromePadding, computeFitRectViewport } from '../../../utils/viewportZoom';
import {
  analyzeReferenceVideoToMotionBlueprint,
  buildStyleSheetApplyPlan,
  extractMotionStyleSheetFromVideo,
  type ReferenceMotionStyleSheet,
} from '../../../services/referenceReelExtractor';
import {
  buildMotionBlueprintFromStyleSheet,
  CURATED_MOTION_BLUEPRINTS,
  MOTION_BLUEPRINT_DIMENSIONS,
  parseMotionMd,
  rebuildArtboardsFromMotionBlueprint,
  serializeMotionBlueprintToMd,
  type MotionBlueprint,
  type MotionBlueprintAspect,
  type MotionBlueprintCategory,
  type MotionRebuildResult,
} from '../../../services/motionBlueprintEngine';
import { ARTBOARD_TRANSITION_OPTIONS } from '../../../utils/motion/artboardTransitions';
import { PROCEDURAL_SFX_KITS, type ProceduralSfxKitId } from '../../../utils/motion/proceduralSfxSynth';
import type { ImageLayer } from '../../../types';
import { log } from '../../../utils/log';

type RemixTab = 'video' | 'blueprints' | 'motionmd';
type CategoryFilter = 'All' | Exclude<MotionBlueprintCategory, 'Extracted Reference'>;

const CATEGORY_FILTERS: CategoryFilter[] = [
  'All',
  'SaaS Launch',
  'Streetwear & Merch',
  'Agency Showcase',
  'Event & Music',
];

const ASPECT_OPTIONS: Array<{ value: 'auto' | MotionBlueprintAspect; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: '16:9', label: '16:9' },
  { value: '9:16', label: '9:16' },
  { value: '4:5', label: '4:5' },
  { value: '1:1', label: '1:1' },
];

export const ReferenceReelExtractorSection: React.FC = React.memo(() => {
  const { brandKits, activeBrandKitId } = useStore(
    useShallow((s) => ({
      brandKits: s.brandKits || [],
      activeBrandKitId: s.activeBrandKitId,
    }))
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mdImportInputRef = useRef<HTMLInputElement>(null);
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [activeTab, setActiveTab] = useState<RemixTab>('blueprints');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(CURATED_MOTION_BLUEPRINTS[0].id);

  const [isExtracting, setIsExtracting] = useState(false);
  const [isRebuilding, setIsRebuilding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [styleSheet, setStyleSheet] = useState<ReferenceMotionStyleSheet | null>(null);
  const [activeBlueprint, setActiveBlueprint] = useState<MotionBlueprint>(CURATED_MOTION_BLUEPRINTS[0]);
  const [motionMdText, setMotionMdText] = useState<string>(() =>
    serializeMotionBlueprintToMd(CURATED_MOTION_BLUEPRINTS[0])
  );
  const [lastRebuild, setLastRebuild] = useState<MotionRebuildResult | null>(null);

  // Brand Kit + Copy inputs shared cleanly across all 3 tabs
  const [selectedKitId, setSelectedKitId] = useState<string>(activeBrandKitId || brandKits[0]?.id || '');
  const [lockBrandKit, setLockBrandKit] = useState(true);
  const [useCanvasVisual, setUseCanvasVisual] = useState(true);
  const [useVisionBreakdown, setUseVisionBreakdown] = useState(true);
  const [aspectOverride, setAspectOverride] = useState<'auto' | MotionBlueprintAspect>('auto');
  const [brandName, setBrandName] = useState('Kreathief');
  const [brandTagline, setBrandTagline] = useState('Design, animate, and launch from one editable studio.');
  const [brandUrl, setBrandUrl] = useState('kreathief.com');
  const [ctaText, setCtaText] = useState('START FREE');
  const [autoAttachSfx, setAutoAttachSfx] = useState(true);
  const [sfxKitId, setSfxKitId] = useState<ProceduralSfxKitId>('saas-crisp');
  const [uploadedScreenshots, setUploadedScreenshots] = useState<string[]>([]);

  // Legacy patch-existing toggles
  const [applyDurations, setApplyDurations] = useState(true);
  const [applyMotion, setApplyMotion] = useState(true);
  const [applyPalette, setApplyPalette] = useState(true);

  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [isExportingMp4, setIsExportingMp4] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  const selectedBrandKit = useMemo(
    () => brandKits.find((k) => k.id === selectedKitId) || brandKits.find((k) => k.id === activeBrandKitId) || null,
    [brandKits, selectedKitId, activeBrandKitId]
  );

  const filteredBlueprints = useMemo(() => {
    if (categoryFilter === 'All') {
      return CURATED_MOTION_BLUEPRINTS;
    }
    return CURATED_MOTION_BLUEPRINTS.filter((bp) => bp.category === categoryFilter);
  }, [categoryFilter]);

  const getScreenshotsFromActiveCanvas = (): string[] => {
    const collected: string[] = [...uploadedScreenshots];
    if (useCanvasVisual) {
      const state = useStore.getState();
      const boards = state.artboards || [];
      for (const board of boards) {
        for (const l of board.layers) {
          if (l.type === 'image' && (l as ImageLayer).src) {
            const src = (l as ImageLayer).src;
            if (!collected.includes(src)) {
              collected.push(src);
            }
          }
        }
      }
      if (selectedBrandKit?.productCutouts?.[0]?.src && !collected.includes(selectedBrandKit.productCutouts[0].src)) {
        collected.push(selectedBrandKit.productCutouts[0].src);
      }
    }
    return collected;
  };

  const handleUploadScreenshots = (files: FileList | null) => {
    if (!files || files.length === 0) {
      return;
    }
    const nextUrls: string[] = [];
    for (let i = 0; i < Math.min(files.length, 6); i++) {
      const f = files[i];
      if (f && f.type.startsWith('image/')) {
        nextUrls.push(URL.createObjectURL(f));
      }
    }
    if (nextUrls.length > 0) {
      setUploadedScreenshots((prev) => [...prev, ...nextUrls].slice(0, 8));
      useStore
        .getState()
        .addToast?.(
          `Added ${nextUrls.length} app screenshot${nextUrls.length === 1 ? '' : 's'} for launch film shots.`,
          'success'
        );
    }
    if (screenshotInputRef.current) {
      screenshotInputRef.current.value = '';
    }
  };

  const buildCurrentBrandContext = () => {
    const shots = getScreenshotsFromActiveCanvas();
    return {
      brandName: brandName.trim() || selectedBrandKit?.name || 'Kreathief',
      tagline: brandTagline.trim() || 'Design and launch faster in one workspace.',
      productUrl: brandUrl.trim() || selectedBrandKit?.domain || 'kreathief.com',
      ctaText: ctaText.trim() || 'START FREE',
      heroImageUrl: shots[0],
      screenshotUrls: shots,
      autoAttachSfx,
      sfxKitId: autoAttachSfx ? sfxKitId : undefined,
      brandKit: selectedBrandKit,
      useBrandKitColors: lockBrandKit,
      useBrandKitFonts: lockBrandKit,
      includeLogo: lockBrandKit,
      aspectOverride: aspectOverride === 'auto' ? undefined : aspectOverride,
    };
  };

  const commitRebuiltFilm = (blueprint: MotionBlueprint, sourceLabel: string) => {
    const state = useStore.getState();
    const ctx = buildCurrentBrandContext();
    const result = rebuildArtboardsFromMotionBlueprint(blueprint, ctx);

    state.saveToHistory?.();
    state.setArtboards?.(result.artboards);
    state.setActiveArtboardId?.(result.artboards[0].id);
    state.setShowMotionTimeline?.(true);
    state.setMotionDuration?.(result.artboards[0].motionSettings?.duration || 2.4);
    state.setMotionCurrentTime?.(0.6);

    setActiveBlueprint(result.blueprint);
    setMotionMdText(serializeMotionBlueprintToMd(result.blueprint));
    setLastRebuild(result);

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

    state.addToast?.(
      `Built ${result.sceneCount}-scene ${result.totalDurationSec}s editable film from ${sourceLabel} (WCAG ${result.minContrastRatio}:1).`,
      'success',
      {
        label: 'Undo (Ctrl+Z)',
        onClick: () => useStore.getState().undo(),
      }
    );
  };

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
      const bp = buildMotionBlueprintFromStyleSheet(sheet, buildCurrentBrandContext());
      setActiveBlueprint(bp);
      setMotionMdText(serializeMotionBlueprintToMd(bp));
      useStore
        .getState()
        .addToast?.(`Extracted ${sheet.cutTimestamps.length} shots, ${sheet.bpm} BPM from "${file.name}"`, 'success');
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

  const handleRebuildFromVideo = async () => {
    if (!styleSheet || isRebuilding) {
      return;
    }
    setIsRebuilding(true);
    setError(null);
    try {
      const ctx = buildCurrentBrandContext();
      const { blueprint, usedVision, note } = await analyzeReferenceVideoToMotionBlueprint(styleSheet, ctx, {
        useVision: useVisionBreakdown,
      });
      commitRebuiltFilm(blueprint, usedVision ? `AI shot breakdown (${styleSheet.sourceName})` : styleSheet.sourceName);
      if (note) {
        useStore.getState().addToast?.(note, 'info');
      }
    } catch (err) {
      log.warn('[ReferenceReelExtractorSection] Rebuild failed', err);
      const msg = err instanceof Error ? err.message : 'Failed to rebuild launch film from reference video.';
      setError(msg);
      useStore.getState().addToast?.(msg, 'error');
    } finally {
      setIsRebuilding(false);
    }
  };

  const handleApplyToExisting = () => {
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

  const handleSelectBlueprint = (bp: MotionBlueprint) => {
    setSelectedBlueprintId(bp.id);
    setActiveBlueprint(bp);
    setMotionMdText(serializeMotionBlueprintToMd(bp));
  };

  const handleBuildSelectedBlueprint = (bp?: MotionBlueprint) => {
    const target =
      bp || CURATED_MOTION_BLUEPRINTS.find((b) => b.id === selectedBlueprintId) || CURATED_MOTION_BLUEPRINTS[0];
    setSelectedBlueprintId(target.id);
    commitRebuiltFilm(target, target.name);
  };

  const handleBuildFromMotionMd = () => {
    if (!motionMdText.trim()) {
      useStore.getState().addToast?.('Paste or edit a Motion.md blueprint first.', 'warning');
      return;
    }
    const parsed = parseMotionMd(motionMdText);
    commitRebuiltFilm(parsed, 'Motion.md');
  };

  const handleCopyJson = async () => {
    if (!styleSheet) {
      return;
    }
    try {
      const { storyboardDataUrl: _omit, keyframes: _omitKf, ...cleanSheet } = styleSheet;
      await navigator.clipboard.writeText(JSON.stringify(cleanSheet, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch (err) {
      log.warn('[ReferenceReelExtractorSection] Clipboard copy failed', err);
      useStore.getState().addToast?.('Could not copy style sheet JSON.', 'error');
    }
  };

  const handleCopyMotionMd = async () => {
    try {
      await navigator.clipboard.writeText(motionMdText);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch (err) {
      log.warn('[ReferenceReelExtractorSection] Clipboard copy failed', err);
      useStore.getState().addToast?.('Could not copy Motion.md to clipboard.', 'error');
    }
  };

  const handleDownloadMotionMd = () => {
    const blob = new Blob([motionMdText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (activeBlueprint.name || 'kreathief-film')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `${slug || 'kreathief'}.motion.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportMotionMdFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      setMotionMdText(text);
      const parsed = parseMotionMd(text);
      setActiveBlueprint(parsed);
      setActiveTab('motionmd');
      useStore.getState().addToast?.(`Loaded ${parsed.shots.length} shots from "${file.name}"`, 'success');
    } catch (err) {
      log.warn('[ReferenceReelExtractorSection] Could not read Motion.md file', err);
      useStore.getState().addToast?.('Could not read Motion.md file.', 'error');
    } finally {
      if (mdImportInputRef.current) {
        mdImportInputRef.current.value = '';
      }
    }
  };

  const handleExportMp4 = async () => {
    const st = useStore.getState();
    const boards = lastRebuild?.artboards || st.artboards;
    if (!boards || boards.length === 0 || isExportingMp4) {
      return;
    }
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setIsExportingMp4(true);
    setExportStatus('Encoding MP4...');
    try {
      const [{ exportSlideshowToVideo }, { downloadBlob }] = await Promise.all([
        import('../../../services/videoExportService'),
        import('../../../services/exportService'),
      ]);
      const sceneDur = boards[0]?.motionSettings?.duration || 2.4;
      const blob = await exportSlideshowToVideo(boards, sceneDur, 0.45, {
        format: 'mp4',
        fps: 24,
        scale: 1,
        bitrate: 3_500_000,
        backgroundColor: boards[0].backgroundColor || '#09090B',
        signal: controller.signal,
        onProgress: (_p, label) => setExportStatus(label),
      });
      const aspectSlug = (lastRebuild?.blueprint.aspectRatio || '16x9').replace(':', 'x');
      downloadBlob(blob, `kreathief-launch-remix-${aspectSlug}.mp4`);
      st.addToast?.('Exported H.264 MP4 launch film.', 'success');
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
        st.addToast?.('MP4 export cancelled.', 'info');
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'MP4 export failed.', 'error');
      }
    } finally {
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null;
      }
      setIsExportingMp4(false);
      setExportStatus('');
    }
  };

  const handleBrandKitChange = (kitId: string) => {
    setSelectedKitId(kitId);
    const kit = brandKits.find((k) => k.id === kitId);
    if (kit) {
      setBrandName(kit.name);
      if (kit.domain) {
        setBrandUrl(kit.domain);
      }
    }
  };

  const transitionLabel = styleSheet
    ? ARTBOARD_TRANSITION_OPTIONS.find((t) => t.id === styleSheet.recommendedTransition)?.label ||
      styleSheet.recommendedTransition
    : '';

  return (
    <div data-testid="reference-reel-extractor" className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-xs font-semibold text-zinc-100">Launch Video Remix</h3>
          <p className="text-[10.5px] text-zinc-400">
            Break down any video or Motion.md blueprint shot by shot and rebuild it with your Brand Kit.
          </p>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[9px] font-mono text-zinc-300 shrink-0">
          Motion.md
        </span>
      </div>

      {/* 3-Mode Segmented Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/40 border border-white/[0.08]">
        {(
          [
            { id: 'video', label: 'Ref Video', testId: 'remix-tab-video' },
            { id: 'blueprints', label: 'Blueprints', testId: 'remix-tab-blueprints' },
            { id: 'motionmd', label: 'Motion.md', testId: 'remix-tab-motionmd' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={tab.testId}
            onClick={() => setActiveTab(tab.id)}
            className={`py-1 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer ${
              activeTab === tab.id ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Compact Shared Brand & Product Strip */}
      <div className="rounded-xl bg-surface-dark-3/70 border border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">Brand &amp; Copy</span>
          <div className="flex items-center gap-2.5 text-[10px] text-zinc-300">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={lockBrandKit}
                onChange={(e) => setLockBrandKit(e.target.checked)}
                className="rounded border-white/20 bg-black/40"
              />
              <span>Brand Kit</span>
            </label>
            <label
              className="inline-flex items-center gap-1 cursor-pointer"
              title="Place active canvas image inside showcase shots"
            >
              <input
                type="checkbox"
                checked={useCanvasVisual}
                onChange={(e) => setUseCanvasVisual(e.target.checked)}
                className="rounded border-white/20 bg-black/40"
              />
              <span>Canvas Shot</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="text"
            data-testid="remix-brand-name"
            aria-label="Brand or product name"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Brand name"
            className="w-full rounded-lg bg-black/40 border border-white/10 focus:border-white/30 px-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 outline-none"
          />
          <input
            type="text"
            aria-label="Brand URL"
            value={brandUrl}
            onChange={(e) => setBrandUrl(e.target.value)}
            placeholder="yourdomain.com"
            className="w-full rounded-lg bg-black/40 border border-white/10 focus:border-white/30 px-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 outline-none"
          />
        </div>

        <input
          type="text"
          data-testid="remix-brand-tagline"
          aria-label="Product headline or offer"
          value={brandTagline}
          onChange={(e) => setBrandTagline(e.target.value)}
          placeholder="One-line launch hook or offer"
          className="w-full rounded-lg bg-black/40 border border-white/10 focus:border-white/30 px-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 outline-none"
        />

        <div className="grid grid-cols-2 gap-1.5">
          {brandKits.length > 0 ? (
            <select
              aria-label="Select Brand Kit"
              value={selectedBrandKit?.id || ''}
              onChange={(e) => handleBrandKitChange(e.target.value)}
              disabled={!lockBrandKit}
              className="w-full rounded-lg bg-black/40 border border-white/10 px-2 py-1 text-[10.5px] text-zinc-200 outline-none disabled:opacity-45"
            >
              {brandKits.map((kit) => (
                <option key={kit.id} value={kit.id} className="bg-zinc-900">
                  Kit: {kit.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              aria-label="CTA button text"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              placeholder="CTA label"
              className="w-full rounded-lg bg-black/40 border border-white/10 px-2 py-1 text-[10.5px] text-zinc-100 outline-none"
            />
          )}

          <select
            aria-label="Target aspect ratio"
            value={aspectOverride}
            onChange={(e) => setAspectOverride(e.target.value as 'auto' | MotionBlueprintAspect)}
            className="w-full rounded-lg bg-black/40 border border-white/10 px-2 py-1 text-[10.5px] text-zinc-200 outline-none"
          >
            {ASPECT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-zinc-900">
                Ratio: {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Multi-Screenshot Sequence & Procedural SFX Row */}
        <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="remix-add-screenshots-btn"
            onClick={() => screenshotInputRef.current?.click()}
            className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            {uploadedScreenshots.length > 0 ? `App Shots (${uploadedScreenshots.length}) +` : '+ Add App Screenshots'}
          </button>
          <div className="flex items-center gap-1.5">
            <label className="inline-flex items-center gap-1 text-[10px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAttachSfx}
                onChange={(e) => setAutoAttachSfx(e.target.checked)}
                className="rounded border-white/20 bg-black/40"
              />
              <span>SFX</span>
            </label>
            {autoAttachSfx && (
              <select
                aria-label="Procedural SFX kit"
                value={sfxKitId}
                onChange={(e) => setSfxKitId(e.target.value as ProceduralSfxKitId)}
                className="rounded-md bg-black/40 border border-white/10 px-1.5 py-0.5 text-[10px] text-zinc-200 outline-none"
              >
                {PROCEDURAL_SFX_KITS.map((k) => (
                  <option key={k.id} value={k.id} className="bg-zinc-900">
                    {k.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Hidden inputs */}
      <input
        ref={screenshotInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => handleUploadScreenshots(e.target.files)}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        data-testid="reference-reel-file-input"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <input
        ref={mdImportInputRef}
        type="file"
        accept=".md,.markdown,text/markdown,text/plain"
        className="hidden"
        onChange={(e) => void handleImportMotionMdFile(e.target.files?.[0])}
      />

      {/* TAB 1: REFERENCE VIDEO */}
      {activeTab === 'video' && (
        <div className="space-y-2.5">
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
              className="rounded-xl border border-dashed border-white/15 hover:border-white/35 bg-surface-dark-3 hover:bg-white/[0.04] px-3 py-4 text-center transition-colors cursor-pointer"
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
                  <span className="text-[10px] text-zinc-400 block">
                    Extracts shots, BPM, palette, and Motion.md locally (0 credits)
                  </span>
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
                  <div className="text-[11px] font-semibold font-mono text-white">
                    {styleSheet.cutTimestamps.length}
                  </div>
                  <div className="text-[9px] text-zinc-400">Shots</div>
                </div>
                <div className="rounded-lg bg-black/30 border border-white/[0.06] py-1.5 px-1">
                  <div className="text-[11px] font-semibold font-mono text-white">{styleSheet.avgShotDurationSec}s</div>
                  <div className="text-[9px] text-zinc-400">Avg Shot</div>
                </div>
              </div>

              {/* Extracted Shot Keyframe Strip */}
              {styleSheet.keyframes && styleSheet.keyframes.length > 0 && (
                <div className="grid grid-cols-3 gap-1">
                  {styleSheet.keyframes.map((kf) => (
                    <div
                      key={kf.shotIndex}
                      className="relative rounded-md overflow-hidden border border-white/10 bg-black/50"
                    >
                      <img src={kf.dataUrl} alt={`Shot ${kf.shotIndex}`} className="w-full h-11 object-cover block" />
                      <span className="absolute bottom-0.5 left-1 px-1 rounded bg-black/75 text-[8.5px] font-mono text-zinc-200">
                        0{kf.shotIndex} · {kf.durationSec}s
                      </span>
                    </div>
                  ))}
                </div>
              )}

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
                      className="w-4 h-4 rounded border border-white/20 shrink-0"
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
                <span className="text-[10px] font-mono text-zinc-300 truncate">
                  {transitionLabel} · {styleSheet.recommendedEasing}
                </span>
              </div>

              {/* Primary OpenMotion-style Full Rebuild CTA */}
              <div className="pt-1 border-t border-white/[0.07] space-y-2">
                <label className="flex items-center justify-between gap-2 text-[10px] text-zinc-300 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={useVisionBreakdown}
                      onChange={(e) => setUseVisionBreakdown(e.target.checked)}
                      className="rounded border-white/20 bg-black/40"
                    />
                    <span>AI Shot-by-Shot Copy Rewrite</span>
                  </span>
                  <span className="font-mono text-[9px] text-emerald-400">{useVisionBreakdown ? '1 cr' : '0 cr'}</span>
                </label>

                <button
                  type="button"
                  data-testid="remix-rebuild-btn"
                  disabled={isRebuilding}
                  onClick={() => void handleRebuildFromVideo()}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isRebuilding
                    ? 'Analyzing Shots & Rebuilding...'
                    : `Rebuild ${Math.min(6, Math.max(2, styleSheet.sceneDurations.length))} Branded Scenes`}
                </button>
              </div>

              {/* Secondary Patch-Existing Controls */}
              <div className="pt-1.5 border-t border-white/[0.07] space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-400">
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

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="reference-reel-apply-btn"
                    onClick={handleApplyToExisting}
                    disabled={!applyDurations && !applyMotion && !applyPalette}
                    className="flex-1 px-2 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-zinc-100 text-[10.5px] font-medium transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    Patch Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('motionmd')}
                    className="px-2 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 text-[10px] font-mono transition-colors cursor-pointer"
                  >
                    .md
                  </button>
                  <button
                    type="button"
                    data-testid="reference-reel-copy-json-btn"
                    onClick={() => void handleCopyJson()}
                    className="px-2 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 text-[10px] font-medium transition-colors cursor-pointer"
                  >
                    {copiedJson ? 'Copied' : 'JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-300 text-[10px] font-medium transition-colors cursor-pointer"
                  >
                    New
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CURATED LAUNCH FILM BLUEPRINTS */}
      {activeTab === 'blueprints' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1">
            {CATEGORY_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-medium border transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                    : 'bg-white/[0.04] text-zinc-400 border-white/10 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
            {filteredBlueprints.map((bp) => {
              const totalSec = bp.shots.reduce((acc, s) => acc + s.durationSec, 0).toFixed(1);
              const isSelected = bp.id === selectedBlueprintId;
              return (
                <div
                  key={bp.id}
                  onClick={() => handleSelectBlueprint(bp)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectBlueprint(bp);
                    }
                  }}
                  data-testid={`motion-blueprint-${bp.id}`}
                  className={`rounded-xl p-2.5 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white/[0.08] border-white/30'
                      : 'bg-surface-dark-3 border-white/[0.07] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-100 truncate">{bp.name}</span>
                    <span className="text-[9px] font-mono text-zinc-300 shrink-0">
                      {bp.aspectRatio} · {bp.shots.length} shots · {totalSec}s
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5 line-clamp-2">{bp.tagline}</p>
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <div className="flex items-center gap-1">
                      {[bp.palette.background, bp.palette.surface, bp.palette.primaryText, bp.palette.accent].map(
                        (hex, idx) => (
                          <span
                            key={`${bp.id}-${idx}`}
                            className="w-3 h-3 rounded-sm border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        )
                      )}
                      <span className="text-[9px] font-mono text-zinc-400 ml-1">{bp.bpm} BPM</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBuildSelectedBlueprint(bp);
                      }}
                      className="px-2 py-0.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-[10px] font-semibold transition-colors cursor-pointer"
                    >
                      Rebuild
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleBuildSelectedBlueprint()}
            className="w-full px-3 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            Build Selected Film (0 credits)
          </button>
        </div>
      )}

      {/* TAB 3: PORTABLE MOTION.MD EDITOR / IMPORT / EXPORT */}
      {activeTab === 'motionmd' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span>Portable shot-by-shot Motion.md spec</span>
            <button
              type="button"
              onClick={() => mdImportInputRef.current?.click()}
              className="text-zinc-200 hover:text-white underline underline-offset-2 cursor-pointer"
            >
              Import .md
            </button>
          </div>

          <textarea
            data-testid="remix-motionmd-textarea"
            aria-label="Motion.md blueprint source"
            rows={10}
            value={motionMdText}
            onChange={(e) => setMotionMdText(e.target.value)}
            spellCheck={false}
            className="w-full rounded-xl bg-black/50 border border-white/10 focus:border-white/30 p-2.5 text-[10px] leading-relaxed font-mono text-zinc-200 outline-none resize-y"
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="remix-build-from-md-btn"
              onClick={handleBuildFromMotionMd}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              Build from Motion.md
            </button>
            <button
              type="button"
              onClick={() => void handleCopyMotionMd()}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 text-[10px] font-medium transition-colors cursor-pointer"
            >
              {copiedMd ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownloadMotionMd}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 text-[10px] font-medium transition-colors cursor-pointer"
            >
              Save .md
            </button>
          </div>
        </div>
      )}

      {/* POST-BUILD QC & 1-CLICK MP4 EXPORT STRIP */}
      {lastRebuild && (
        <div
          data-testid="remix-last-rebuild-strip"
          className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/25 p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="font-semibold text-emerald-300 truncate">
              {lastRebuild.sceneCount} scenes · {lastRebuild.totalDurationSec}s ·{' '}
              {MOTION_BLUEPRINT_DIMENSIONS[lastRebuild.blueprint.aspectRatio].label}
            </span>
            <span className="font-mono text-zinc-300 shrink-0">WCAG {lastRebuild.minContrastRatio}:1</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="remix-export-mp4-btn"
              disabled={isExportingMp4}
              onClick={() => void handleExportMp4()}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[10.5px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isExportingMp4 ? exportStatus || 'Exporting MP4...' : 'Export H.264 MP4'}
            </button>
            {isExportingMp4 ? (
              <button
                type="button"
                onClick={() => exportAbortRef.current?.abort()}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[10px] font-medium cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('motionmd')}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-zinc-200 text-[10px] font-mono cursor-pointer"
              >
                View Motion.md
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

ReferenceReelExtractorSection.displayName = 'ReferenceReelExtractorSection';
