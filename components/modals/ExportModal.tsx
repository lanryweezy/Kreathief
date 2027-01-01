import React, { useCallback, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { analyticsService } from '../../services/analyticsService';
import { log } from '../../utils/log';
import { getErrorDetails } from '../../utils/errorMessages';
import {
  ColorProfile,
  PrintPDFExportResult,
  batchExportArtboardsZip,
  cleanSvgMarkup,
  downloadBlob,
  exportDesignToImage,
} from '../../services/exportService';
import { exportArtboardToVideo, exportSlideshowToVideo } from '../../services/videoExportService';
import { ARTBOARD_TRANSITION_OPTIONS, type ArtboardTransitionId } from '../../utils/motion/artboardTransitions';
import { validateArtboardsForVideoExport } from '../../services/renderParityValidator';
import { exportSequenceToEdl, exportSequenceToPremiereXml } from '../../utils/motion/smpteAndNleExport';
import {
  FalVideoUpscaleError,
  VIDEO_UPSCALE_OPTIONS,
  computeVideoUpscaleDimensions,
  getVideoUpscaleCreditCost,
  upscaleExportedVideo,
  type VideoUpscaleTarget,
} from '../../services/falVideoUpscaleService';
import { formatCreditCost } from '../../config/creditCosts';
import { auditArtboardCmykGamut, buildCmykSafeLayerPatches } from '../../utils/cmykSoftProof';
import { colorManagement, type StandardCmykProfileId } from '../../services/colorManagement';
import { Button } from '../Button';
import { Toggle } from '../Toggle';
import { StaticLayerRenderer } from '../StaticLayerRenderer';
import { computeProjectVersionHash, formatShortVersionHash } from '../../utils/reviewUtils';
import { canNativeShareFiles, shareOrDownloadBlob } from '../../utils/shareExport';
import { generateAppIconLaunchPackZip } from '../../utils/appIconPackGenerator';
import { EXPORT_PRESETS, type ExportFormatType, type ExportModalProps } from './export/exportPresets';

const DevModeModal = React.lazy(() => import('./DevModeModal').then((m) => ({ default: m.DevModeModal })));

export type { ExportFormatType };

export const ExportModal: React.FC<ExportModalProps> = ({ onClose, onExport, onGetPngBlob, currentSize }) => {
  const {
    addToast,
    artboards,
    activeArtboardId,
    selectedLayerIds,
    projectTitle,
    user,
    credits,
    reviewApproval,
    canvasBackgroundColor,
    canvasFilters,
  } = useStore(
    useShallow((state) => ({
      addToast: state.addToast,
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      selectedLayerIds: state.selectedLayerIds,
      projectTitle: state.projectTitle,
      user: state.user,
      credits: state.credits,
      reviewApproval: state.reviewApproval,
      canvasBackgroundColor: state.canvasBackgroundColor,
      canvasFilters: state.canvasFilters,
    }))
  );
  const [liveVersionHash, setLiveVersionHash] = useState<string>('');
  useEffect(() => {
    let active = true;
    computeProjectVersionHash({
      artboards: artboards || [],
      canvasBackgroundColor: canvasBackgroundColor || '#ffffff',
      canvasSize: currentSize,
    })
      .then((h) => {
        if (active) {
          setLiveVersionHash(h);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [artboards, canvasBackgroundColor, currentSize]);
  const [format, setFormatState] = useState<ExportFormatType>(() => {
    try {
      const saved = localStorage.getItem('kreathief_export_format');
      if (
        saved &&
        ['png', 'jpeg', 'webp', 'svg', 'pdf', 'psd', 'mp4', 'webm', 'lottie', 'html-embed'].includes(saved)
      ) {
        return saved as ExportFormatType;
      }
    } catch {}
    return 'png';
  });

  const setFormat = (f: ExportFormatType) => {
    setFormatState(f);
    try {
      localStorage.setItem('kreathief_export_format', f);
    } catch {}
  };

  // Sync preferred export format on mount and whenever open-export-modal fires (e.g. MotionPanel -> Export Animated MP4 Video)
  useEffect(() => {
    const syncFormatFromStorage = () => {
      try {
        const saved = localStorage.getItem('kreathief_export_format');
        if (
          saved &&
          ['png', 'jpeg', 'webp', 'svg', 'pdf', 'psd', 'mp4', 'webm', 'lottie', 'html-embed'].includes(saved)
        ) {
          setFormatState(saved as ExportFormatType);
        }
      } catch {}
    };
    syncFormatFromStorage();
    window.addEventListener('open-export-modal', syncFormatFromStorage);
    return () => window.removeEventListener('open-export-modal', syncFormatFromStorage);
  }, []);
  const [quality, setQuality] = useState(0.95);
  const [videoDuration, setVideoDuration] = useState(() => {
    const ab = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
    const configured = Number(ab?.motionSettings?.duration);
    if (Number.isFinite(configured) && configured >= 1 && configured <= 15) {
      return Math.round(configured);
    }
    return 5;
  }); // seconds
  useEffect(() => {
    const ab = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
    const configured = Number(ab?.motionSettings?.duration);
    if (Number.isFinite(configured) && configured >= 1 && configured <= 15) {
      setVideoDuration(Math.round(configured));
    }
  }, [activeArtboardId, artboards]);
  const [videoFps, setVideoFps] = useState<30 | 60>(30);
  const [exportSequenceMode, setExportSequenceMode] = useState<boolean>(false);
  const [sequenceTransition, setSequenceTransition] = useState<ArtboardTransitionId>('crossfade');
  const [aiVideoUpscale, setAiVideoUpscale] = useState<boolean>(false);
  const [videoUpscaleTarget, setVideoUpscaleTarget] = useState<VideoUpscaleTarget>('1080p');
  const videoUpscaleCost = getVideoUpscaleCreditCost();
  const [activePreset, setActivePreset] = useState<string>('current');
  const [isExporting, setIsExporting] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [exportStage, setExportStage] = useState<string>('');
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleClose = useCallback(
    (delayMs: number = 300) => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        onClose();
      }, delayMs);
    },
    [onClose]
  );
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);
  const [exportScale, setExportScale] = useState<number>(1);
  const [dpi, setDpi] = useState<number>(150);
  const [exportProgress, setExportProgress] = useState(0);
  const [showDevMode, setShowDevMode] = useState(false);
  const showDevModeRef = useRef(false);
  useEffect(() => {
    showDevModeRef.current = showDevMode;
  }, [showDevMode]);
  // Ensure default export filenames strictly adhere to safe character limits and fallback gracefully
  const sanitizeFilename = (name: string) =>
    name
      .replace(/[^a-zA-Z0-9_\-\s+#&]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'design';

  const currentArtboardForName = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
  const [filename, setFilename] = useState<string>(
    projectTitle && projectTitle !== 'Untitled Design'
      ? sanitizeFilename(projectTitle)
      : currentArtboardForName?.name && !/^Artboard\s*\d*$/i.test(currentArtboardForName.name)
        ? sanitizeFilename(currentArtboardForName.name)
        : currentSize.name
          ? sanitizeFilename(currentSize.name)
          : 'design'
  );

  // Keep default export filename synced to active artboard name when opening modal
  useEffect(() => {
    if (projectTitle && projectTitle !== 'Untitled Design') {
      setFilename(sanitizeFilename(projectTitle));
    } else if (currentArtboardForName?.name && !/^Artboard\s*\d*$/i.test(currentArtboardForName.name)) {
      setFilename(sanitizeFilename(currentArtboardForName.name));
    }
  }, [currentArtboardForName?.id, currentArtboardForName?.name, projectTitle]);

  const [filenameFeedback, setFilenameFeedback] = useState<string>('');

  // CMYK Print export options
  const isProUser = Boolean(user && String(user.plan || 'free').toLowerCase() !== 'free');
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [colorProfile, setColorProfile] = useState<ColorProfile>(
    () => (colorManagement.getActiveProfileName() as ColorProfile) || 'FOGRA39'
  );
  const [bleed, setBleed] = useState<number>(8.5); // 3mm international print standard default
  const [cropMarks, setCropMarks] = useState(true);
  const [autoUpscale, setAutoUpscale] = useState<boolean>(() => isProUser);
  const [iccStatus, setIccStatus] = useState(() => colorManagement.getStatus());

  useEffect(() => {
    if (!isProUser && autoUpscale) {
      setAutoUpscale(false);
    }
  }, [isProUser, autoUpscale]);

  useEffect(() => {
    const unsubscribe = colorManagement.subscribe(() => {
      setIccStatus(colorManagement.getStatus());
    });
    if (isPrintMode && format === 'pdf') {
      const stdProfile: StandardCmykProfileId | null =
        colorProfile === 'FOGRA39'
          ? 'FOGRA39'
          : colorProfile === 'SWOP'
            ? 'SWOP'
            : colorProfile === 'GRACoL'
              ? 'GRACoL'
              : null;
      if (stdProfile) {
        void colorManagement.loadStandardProfile(stdProfile);
      }
    }
    return unsubscribe;
  }, [isPrintMode, format, colorProfile]);

  const modalRef = useRef<HTMLDivElement>(null);
  const [transparentBg, setTransparentBg] = useState(false);

  // True-Buffer WYSIWYG Preview: renders directly from the deterministic export engine
  // so users inspect the exact export pixels (crops, gradients, masks, blends, textures, transparency) before downloading.
  const activeArtboard = artboards?.find((a) => a.id === activeArtboardId);
  const [bufferPreviewUrl, setBufferPreviewUrl] = useState<string | null>(null);
  const [isRenderingPreview, setIsRenderingPreview] = useState(false);

  const previewFmt: 'jpeg' | 'webp' | 'png' = format === 'jpeg' ? 'jpeg' : format === 'webp' ? 'webp' : 'png';
  const previewShowBg = !(transparentBg && format === 'png');
  const previewQuality = format === 'jpeg' || format === 'webp' ? quality : 0.92;

  useEffect(() => {
    if (!activeArtboard || !activeArtboard.layers || activeArtboard.layers.length === 0) {
      setBufferPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return null;
      });
      return;
    }
    if (typeof exportDesignToImage !== 'function' || typeof URL?.createObjectURL !== 'function') {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsRenderingPreview(true);
      try {
        const baseW = Math.max(1, activeArtboard.width || currentSize.width || 1080);
        const baseH = Math.max(1, activeArtboard.height || currentSize.height || 1080);
        const maxPreviewEdge = 420;
        const previewScale = Math.min(1, maxPreviewEdge / Math.max(baseW, baseH));
        const previewW = Math.max(1, Math.round(baseW * previewScale));
        const previewH = Math.max(1, Math.round(baseH * previewScale));

        const blob = await exportDesignToImage(activeArtboard.layers, {
          width: previewW,
          height: previewH,
          baseWidth: baseW,
          baseHeight: baseH,
          format: previewFmt,
          quality: previewQuality,
          background: previewShowBg,
          backgroundColor: activeArtboard.backgroundColor || canvasBackgroundColor || '#ffffff',
          textureOverlay: (activeArtboard as any).textureOverlay || null,
          filters: canvasFilters,
          artboardId: activeArtboard.id,
        });

        if (cancelled) {
          return;
        }
        if (blob && blob.size > 0) {
          const nextUrl = URL.createObjectURL(blob);
          setBufferPreviewUrl((prev) => {
            if (prev) {
              URL.revokeObjectURL(prev);
            }
            return nextUrl;
          });
        }
      } catch {
        // Keep StaticLayerRenderer fallback visible if buffer preview fails
      } finally {
        if (!cancelled) {
          setIsRenderingPreview(false);
        }
      }
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    activeArtboard,
    currentSize.width,
    currentSize.height,
    previewFmt,
    previewQuality,
    previewShowBg,
    canvasBackgroundColor,
    canvasFilters,
  ]);

  useEffect(() => {
    return () => {
      setBufferPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return null;
      });
    };
  }, []);
  // Cooperative cancellation for multi-artboard exports
  const cancelExportRef = useRef(false);
  const [canCancel, setCanCancel] = useState(false);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Focus trapping, initial focus, focus restoration & ESC key
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const focusTimer = requestAnimationFrame(() => {
      if (modalRef.current && modalRef.current.contains(document.activeElement)) {
        return;
      }
      modalRef.current?.focus();
    });

    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDevModeRef.current) {
          return;
        }
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(focusableSelector);
        if (!focusable || focusable.length === 0) {
          return;
        }
        const first = focusable[0] as HTMLElement;
        const last = focusable[focusable.length - 1] as HTMLElement;
        if (e.shiftKey) {
          if (document.activeElement === first || !modalRef.current.contains(document.activeElement)) {
            last.focus();
            e.preventDefault();
          }
        } else if (document.activeElement === last || !modalRef.current.contains(document.activeElement)) {
          first.focus();
          e.preventDefault();
        }
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handler);

    return () => {
      cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', handler);
      document.body.style.overflow = prevOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  const hasTrackedOpenRef = useRef(false);
  useEffect(() => {
    if (!hasTrackedOpenRef.current) {
      hasTrackedOpenRef.current = true;
      analyticsService.trackFunnelStep('export_modal_viewed', { format });
    }
  }, [format]);

  // Batch export state
  const [batchMode, setBatchMode] = useState(false);
  const [selectedArtboardIds, setSelectedArtboardIds] = useState<string[]>([]);

  const cmykAuditReport = React.useMemo(
    () => auditArtboardCmykGamut(activeArtboard, canvasBackgroundColor),
    [activeArtboard, canvasBackgroundColor, iccStatus.engine, iccStatus.profileName]
  );

  // Universal Print-Ready Preflight Check (visible across all export formats)
  const preflightSummary = React.useMemo(() => {
    if (!activeArtboard) {
      return { lowResCount: 0, trimEdgeCount: 0, gamutCount: 0, ready: true };
    }
    const w = activeArtboard.width || 1080;
    const h = activeArtboard.height || 1080;
    let lowResCount = 0;
    let trimEdgeCount = 0;
    for (const l of activeArtboard.layers) {
      if (l.type === 'image') {
        const img = l as any;
        if (img.naturalWidth && img.width && img.naturalWidth < img.width * 1.2) {
          lowResCount++;
        }
      }
      if (l.type === 'text') {
        const margin = 24;
        if (l.x < margin || l.y < margin || l.x + (l.width || 0) > w - margin || l.y + (l.height || 0) > h - margin) {
          trimEdgeCount++;
        }
      }
    }
    return {
      lowResCount,
      trimEdgeCount,
      gamutCount: cmykAuditReport.findings.length,
      ready: lowResCount === 0 && trimEdgeCount === 0,
    };
  }, [activeArtboard, cmykAuditReport]);

  // Gamut Validation for Print
  const outOfGamutCount = React.useMemo(() => {
    if (format !== 'pdf' || !isPrintMode) {
      return 0;
    }
    return cmykAuditReport.findings.length;
  }, [format, isPrintMode, cmykAuditReport]);

  // Prepress Image Resolution Validation
  const lowResImages = React.useMemo(() => {
    if (format !== 'pdf' || !isPrintMode) {
      return [];
    }
    const activeArtboard = artboards.find((a) => a.id === activeArtboardId);
    if (!activeArtboard) {
      return [];
    }

    return activeArtboard.layers.filter((l) => {
      if (l.type !== 'image') {
        return false;
      }
      const imgLayer = l as any;
      if (!imgLayer.naturalWidth) {
        return false;
      }
      // Calculate effective DPI. Base unit is 1pt = 1/72 inch.
      // Physical width in inches = rendered width / 72.
      // Effective DPI = naturalWidth / physical width = naturalWidth / (width / 72).
      const effectiveDPI = (imgLayer.naturalWidth / imgLayer.width) * 72;
      return effectiveDPI < 300;
    });
  }, [format, isPrintMode, artboards, activeArtboardId]);

  // Dynamic File Size Estimator (recalculates in real-time as quality/scale changes)
  const estimatedFileSize = React.useMemo(() => {
    const preset = EXPORT_PRESETS.find((p) => p.id === activePreset && p.id !== 'current');
    const dpiScale = dpi / 72;
    const scale = exportScale * dpiScale;
    const w = preset ? Math.round(preset.width * scale) : Math.round(currentSize.width * scale);
    const h = preset ? Math.round(preset.height * scale) : Math.round(currentSize.height * scale);
    const pixels = Math.max(100, w * h);

    const activeArtboard = artboards.find((a) => a.id === activeArtboardId);
    const layerCount = activeArtboard?.layers?.length || 10;

    const baseW = Math.max(100, preset ? preset.width : currentSize.width || 1080);
    const baseH = Math.max(100, preset ? preset.height : currentSize.height || 1080);
    const basePixels = Math.max(100, baseW * baseH) * Math.max(1, exportScale * exportScale);

    let bytes = 0;
    if (format === 'png') {
      bytes = pixels * (transparentBg ? 0.7 : 0.55);
    } else if (format === 'jpeg') {
      bytes = pixels * (0.08 + quality * 0.35);
    } else if (format === 'webp') {
      bytes = pixels * (0.06 + quality * 0.25);
    } else if (format === 'svg') {
      bytes = Math.max(1200, layerCount * 450);
    } else if (format === 'pdf') {
      // Vector PDFs include subset fonts and compressed image streams (~45 KB floor + image/print overhead)
      bytes = Math.max(
        45000,
        layerCount * 14000 + basePixels * (isPrintMode ? 0.22 : 0.06) + (isPrintMode ? 280000 : 0)
      );
    } else if (format === 'psd') {
      // Layered PSDs compress empty/solid spans with PackBits RLE at native screen scale (independent of print DPI)
      bytes = Math.max(250000, basePixels * (1.2 + Math.min(layerCount, 24) * 0.28));
    } else if (format === 'mp4' || format === 'webm') {
      // Video exports at native preset/artboard resolution (independent of print DPI)
      const videoW = Math.max(100, preset ? preset.width : currentSize.width || 1080);
      const videoH = Math.max(100, preset ? preset.height : currentSize.height || 1080);
      const videoPixels = videoW * videoH;
      const resFactor = Math.max(0.4, Math.min(2.5, videoPixels / (1080 * 1080)));
      const fpsFactor = videoFps >= 60 ? 1.45 : 1;
      const codecFactor = format === 'webm' ? 0.85 : 1;
      // Calibrated against real H.264 1080p MP4 exports (~2.4 Mbps baseline at 1080x1080 @ 30fps)
      const bitsPerSecond = 2_400_000 * resFactor * fpsFactor * codecFactor;
      const totalSeqSec =
        exportSequenceMode && artboards.length >= 2
          ? Math.max(1, videoDuration) * artboards.length
          : Math.max(1, videoDuration);
      bytes = (bitsPerSecond / 8) * totalSeqSec;
    }

    if (batchMode && selectedArtboardIds.length > 0 && !(format === 'mp4' || format === 'webm')) {
      bytes *= selectedArtboardIds.length;
    }

    if (bytes < 1024) {
      return `${Math.round(bytes)} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${Math.round(bytes / 1024)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }, [
    activePreset,
    dpi,
    exportScale,
    currentSize,
    format,
    quality,
    transparentBg,
    artboards,
    activeArtboardId,
    isPrintMode,
    batchMode,
    selectedArtboardIds,
    videoDuration,
    videoFps,
    exportSequenceMode,
  ]);

  const handleSnapAllToSafe = useCallback(() => {
    if (!activeArtboard || cmykAuditReport.findings.length === 0) {
      return;
    }

    const st = useStore.getState();
    const layerPatches = buildCmykSafeLayerPatches(cmykAuditReport, activeArtboard.layers || []);
    const bgFinding = cmykAuditReport.findings.find((f) => f.property === 'background');
    const fixableCount = layerPatches.length + (bgFinding ? 1 : 0);
    if (fixableCount === 0) {
      return;
    }

    st.saveToHistory?.();
    if (layerPatches.length > 0) {
      st.applyLayerPatches?.(layerPatches);
    }
    if (bgFinding) {
      st.updateArtboard?.(activeArtboard.id, { backgroundColor: bgFinding.safeHex });
      if (st.activeArtboardId === activeArtboard.id) {
        st.setCanvasBackgroundColor?.(bgFinding.safeHex);
      }
    }
    addToast(`Optimized ${fixableCount} element(s) for print`, 'success');
  }, [activeArtboard, cmykAuditReport, addToast]);

  // Format-aware quality reset for #20
  React.useEffect(() => {
    if (format === 'webp') {
      setQuality(0.8);
    } else if (format === 'jpeg') {
      setQuality(0.9);
    } else {
      setQuality(1);
    }
    if (format === 'pdf') {
      setDpi(300);
    } else {
      setDpi(150);
    }
  }, [format]);

  const presets = React.useMemo(
    () => [
      {
        id: 'current',
        name: `Current (${currentSize.width}x${currentSize.height})`,
        width: currentSize.width || 1080,
        height: currentSize.height || 1080,
      },
      ...EXPORT_PRESETS.slice(1),
    ],
    [currentSize.width, currentSize.height]
  );

  // Enforce browser canvas size limits (~16384px max per side) for every export path
  const MAX_CANVAS_DIM = 16384;
  const exceedsCanvasLimit = (w: number, h: number): boolean => {
    if (w > MAX_CANVAS_DIM || h > MAX_CANVAS_DIM) {
      addToast(`Canvas too large (${w}x${h}). Max is ${MAX_CANVAS_DIM}px. Reduce DPI or scale.`, 'error');
      return true;
    }
    return false;
  };

  const handleExportClick = async () => {
    setIsExporting(true);
    setExportStage('Preparing assets...');

    try {
      const preset = presets.find((p) => p.id === activePreset);
      const dpiScale = dpi / 72;
      const scale = exportScale * dpiScale;
      const size = preset
        ? { width: Math.round(preset.width * scale), height: Math.round(preset.height * scale) }
        : { width: Math.round(currentSize.width * scale), height: Math.round(currentSize.height * scale) };

      // Enforce browser canvas size limits (~16384px max)
      if (exceedsCanvasLimit(size.width, size.height)) {
        setIsExporting(false);
        setExportStage('');
        return;
      }

      setExportStage('Rendering design...');

      // Handle empty filename edge case by providing a safe fallback instead of failing
      const safeCustomFilename = filename.trim() || 'design';

      if (format === 'lottie' || format === 'html-embed') {
        const activeArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
        if (!activeArtboard) {
          throw new Error('No active artboard to export');
        }
        setExportStage(format === 'lottie' ? 'Compiling Lottie JSON...' : 'Building interactive HTML embed...');
        const { exportArtboardToLottieJson, exportArtboardToLottieEmbedHtml } =
          await import('../../services/lottieExportService');
        const blob =
          format === 'lottie'
            ? new Blob(
                [
                  JSON.stringify(
                    exportArtboardToLottieJson(activeArtboard, { fps: videoFps, durationSec: videoDuration }),
                    null,
                    2
                  ),
                ],
                {
                  type: 'application/json',
                }
              )
            : new Blob(
                [exportArtboardToLottieEmbedHtml(activeArtboard, { fps: videoFps, durationSec: videoDuration })],
                {
                  type: 'text/html;charset=utf-8',
                }
              );
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${safeCustomFilename}.${format === 'lottie' ? 'json' : 'html'}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        addToast(
          format === 'lottie' ? 'Exported Lottie JSON animation!' : 'Exported interactive HTML embed!',
          'success'
        );
        scheduleClose(300);
        return;
      } else if (format === 'mp4' || format === 'webm') {
        const activeArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
        if (!activeArtboard) {
          throw new Error('No active artboard to export');
        }
        const targetBoards = exportSequenceMode && artboards.length >= 2 ? artboards : [activeArtboard];
        const validation = validateArtboardsForVideoExport(targetBoards, videoDuration);
        if (!validation.valid) {
          const firstErr =
            validation.issues.find((i) => i.severity === 'error')?.message || 'Render parity check failed.';
          throw new Error(firstErr);
        }
        // Cap video long edge to 1920px so H.264 Level 4.0 WebCodecs & MediaRecorder never choke on 2160p/3240p canvases
        const maxVideoDim = Math.max(activeArtboard.width || 1080, activeArtboard.height || 1080);
        const safeVideoScale = Math.min(aiVideoUpscale ? 1 : exportScale, 1920 / Math.max(1, maxVideoDim), 1.5);
        const exportOpts = {
          durationSeconds: videoDuration,
          fps: videoFps,
          scale: Math.max(0.25, safeVideoScale),
          format,
          includeAudio: true,
          useFastBitmapCache: true,
          transition: sequenceTransition,
          backgroundColor: activeArtboard.backgroundColor || canvasBackgroundColor || '#ffffff',
          onProgress: (progress: number, stage: string) => {
            const pct = aiVideoUpscale ? Math.round(progress * 55) : Math.round(progress * 100);
            setExportProgress(pct);
            setExportStage(stage);
          },
        };
        const videoBlob =
          exportSequenceMode && artboards.length >= 2
            ? await exportSlideshowToVideo(artboards, videoDuration, 0.7, exportOpts)
            : await exportArtboardToVideo(activeArtboard, exportOpts);
        const resolvedVideoExt = videoBlob.type.includes('mp4')
          ? 'mp4'
          : videoBlob.type.includes('webm')
            ? 'webm'
            : format;

        if (aiVideoUpscale) {
          try {
            const upscaled = await upscaleExportedVideo({
              videoBlob,
              target: videoUpscaleTarget,
              onProgress: (p) => {
                setExportProgress(55 + Math.round((p.percent / 100) * 45));
                setExportStage(p.message);
              },
            });
            if (upscaled.blob) {
              downloadBlob(upscaled.blob, `${safeCustomFilename}_${videoUpscaleTarget}.mp4`);
            } else if (upscaled.upscaledUrl && typeof document !== 'undefined') {
              const a = document.createElement('a');
              a.href = upscaled.upscaledUrl;
              a.download = `${safeCustomFilename}_${videoUpscaleTarget}.mp4`;
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            }
            addToast(
              `Video exported & AI-upscaled to ${videoUpscaleTarget.toUpperCase()} (${formatCreditCost(upscaled.creditsUsed)})!`,
              'success'
            );
            scheduleClose(300);
            return;
          } catch (upErr: unknown) {
            if (upErr instanceof FalVideoUpscaleError && upErr.code === 'INSUFFICIENT_CREDITS') {
              addToast(upErr.message, 'error');
              return;
            }
            const upMsg = upErr instanceof Error ? upErr.message : 'AI video upscaling failed.';
            downloadBlob(videoBlob, `${safeCustomFilename}.${format}`);
            addToast(`${upMsg} Downloaded standard ${format.toUpperCase()} export instead.`, 'warning');
            scheduleClose(300);
            return;
          }
        }

        downloadBlob(videoBlob, `${safeCustomFilename}.${resolvedVideoExt}`);
        addToast(`Video animation exported as ${resolvedVideoExt.toUpperCase()}!`, 'success');
        scheduleClose(300);
        return;
      }

      let printResult: PrintPDFExportResult | null = null;

      // Handle print mode PDF export separately; also pass accurate physical DPI for standard PDF exports
      // so scaled high-res raster buffers do not write giant 60+ inch pages (QA-BUG-017).
      if (format === 'pdf' && isPrintMode) {
        const printOptions = {
          colorProfile,
          bleed,
          cropMarks,
          targetDPI: Math.round(dpi * exportScale),
          isPro: isProUser && autoUpscale,
          onResult: (res: PrintPDFExportResult) => {
            printResult = res;
          },
        };
        await onExport(format, quality, size, false, safeCustomFilename + '_print', undefined, printOptions);
      } else if (format === 'pdf') {
        await onExport(format, quality, size, false, safeCustomFilename, undefined, {
          colorProfile: 'sRGB',
          bleed: 0,
          cropMarks: false,
          targetDPI: Math.round(Math.max(96, dpi) * exportScale),
        });
      } else {
        await onExport(format, quality, size, transparentBg && format === 'png', safeCustomFilename);
      }

      // Track once removed duplicate call
      analyticsService.trackExport(format, quality, {
        printMode: isPrintMode,
        colorProfile: isPrintMode ? colorProfile : undefined,
        bleed: isPrintMode ? bleed : undefined,
        cropMarks: isPrintMode ? cropMarks : undefined,
      });
      import('../../services/unitEconomicsTelemetry')
        .then(({ unitEconomicsTelemetry }) => {
          unitEconomicsTelemetry.markProjectExported(useStore.getState().projectId || 'default');
        })
        .catch(() => {});

      setExportStage('Complete!');
      if (isPrintMode && format === 'pdf') {
        const capturedResult = printResult as PrintPDFExportResult | null;
        if (capturedResult?.colorSpace === 'DeviceCMYK') {
          const avgSuffix = capturedResult.avgInk
            ? `, avg C${capturedResult.avgInk.c}/M${capturedResult.avgInk.m}/Y${capturedResult.avgInk.y}/K${capturedResult.avgInk.k}%`
            : '';
          const inkSuffix = capturedResult.maxTac
            ? ` (max TAC ${capturedResult.maxTac}%${avgSuffix})`
            : avgSuffix
              ? ` (${avgSuffix.slice(2)})`
              : '';
          addToast(`Print-ready PDF exported with ${capturedResult.profile} CMYK separation${inkSuffix}!`, 'success');
        } else if (capturedResult?.engine === 'lcms2-wasm-softproof') {
          const tacSuffix = capturedResult.maxTac ? ` (max TAC ${capturedResult.maxTac}%)` : '';
          addToast(
            `Print PDF exported with local ${capturedResult.profile} gamut proofing${tacSuffix} (${capturedResult.fallbackReason}).`,
            'warning'
          );
        } else if (capturedResult?.fallbackReason) {
          addToast(`Print PDF exported in sRGB fallback (${capturedResult.fallbackReason}).`, 'warning');
        } else {
          addToast('Print PDF exported with sRGB profile.', 'success');
        }
      } else {
        addToast(`Exported as ${format.toUpperCase()}!`, 'success');
      }
      scheduleClose(300);
    } catch (e: any) {
      log.error('[ExportModal] Export failed', e, { format, quality, isPrintMode });
      const details = getErrorDetails(e);
      addToast(details.message, 'error', { label: 'Try Again', onClick: handleExportClick }, details.suggestion);
      setExportStage('');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportAll = async () => {
    if (!artboards || artboards.length === 0) {
      addToast('No artboards to export', 'error');
      return;
    }
    setIsExporting(true);
    setExportProgress(0);
    cancelExportRef.current = false;
    setCanCancel(true);
    let successCount = 0;
    let cmykSuccessCount = 0;
    let localProofCount = 0;
    let rgbFallbackCount = 0;
    let lastFallbackReason: string | undefined;
    const failedArtboards: string[] = [];

    try {
      for (let i = 0; i < artboards.length; i++) {
        if (cancelExportRef.current) {
          addToast(`Export cancelled after ${successCount} artboard(s)`, 'info');
          break;
        }
        const ab = artboards[i];
        const label = ab.name || `Artboard ${i + 1}`;
        const safeFilename = sanitizeFilename(label);
        const progressPercent = Math.round(((i + 1) / artboards.length) * 100);
        setExportStage(`Exporting "${label}" (${i + 1}/${artboards.length}) — ${progressPercent}%`);
        setExportProgress(progressPercent);

        // Export from stored artboard data — no need to switch active artboard

        const dpiScale = dpi / 72;
        const abWidth = Math.round((ab.width || currentSize.width) * dpiScale);
        const abHeight = Math.round((ab.height || currentSize.height) * dpiScale);
        if (abWidth > MAX_CANVAS_DIM || abHeight > MAX_CANVAS_DIM) {
          log.warn(`[ExportModal] Skipping oversized artboard "${label}" (${abWidth}x${abHeight})`);
          failedArtboards.push(`${label} (too large)`);
          continue;
        }

        try {
          if (format === 'pdf' && isPrintMode) {
            await onExport(
              'pdf',
              quality,
              { width: abWidth, height: abHeight },
              false,
              `${safeFilename}_print`,
              ab.layers,
              {
                colorProfile,
                bleed,
                cropMarks,
                targetDPI: dpi,
                isPro: isProUser && autoUpscale,
                onResult: (res) => {
                  if (res.colorSpace === 'DeviceCMYK') {
                    cmykSuccessCount++;
                  } else if (res.engine === 'lcms2-wasm-softproof') {
                    localProofCount++;
                    lastFallbackReason = res.fallbackReason;
                  } else if (res.fallbackReason) {
                    rgbFallbackCount++;
                    lastFallbackReason = res.fallbackReason;
                  }
                },
              }
            );
          } else {
            await onExport(
              format === 'mp4' || format === 'webm' || format === 'lottie' || format === 'html-embed' ? 'png' : format,
              quality,
              { width: abWidth, height: abHeight },
              transparentBg && format === 'png',
              safeFilename,
              ab.layers
            );
          }

          analyticsService.trackExport(format, quality, {
            batchExport: true,
            printMode: isPrintMode,
            colorProfile: isPrintMode ? colorProfile : undefined,
          });
          successCount++;
        } catch (err) {
          log.error(`[ExportModal] Failed to export artboard: ${label}`, err);
          failedArtboards.push(label);
        }
      }

      let message = `${successCount} artboard${successCount !== 1 ? 's' : ''} exported as ${format.toUpperCase()}!`;
      let toastType: 'success' | 'warning' = 'success';

      if (isPrintMode && format === 'pdf') {
        const reasonSuffix = lastFallbackReason ? ` (${lastFallbackReason})` : '';
        if (localProofCount > 0 || rgbFallbackCount > 0) {
          if (cmykSuccessCount === 0 && rgbFallbackCount === 0 && localProofCount > 0) {
            message = `${localProofCount} print PDF${localProofCount !== 1 ? 's' : ''} exported with local ${colorProfile} gamut proofing${reasonSuffix}.`;
          } else if (cmykSuccessCount === 0 && localProofCount === 0 && rgbFallbackCount > 0) {
            message = `${successCount} print PDF${successCount !== 1 ? 's' : ''} exported in sRGB fallback${reasonSuffix}.`;
          } else {
            const parts: string[] = [];
            if (cmykSuccessCount > 0) {
              parts.push(`${cmykSuccessCount} CMYK`);
            }
            if (localProofCount > 0) {
              parts.push(`${localProofCount} local ${colorProfile} soft-proofed`);
            }
            if (rgbFallbackCount > 0) {
              parts.push(`${rgbFallbackCount} sRGB fallback`);
            }
            message = `Exported ${parts.join(', ')} print PDF(s)${reasonSuffix}.`;
          }
          toastType = 'warning';
        } else if (cmykSuccessCount > 0) {
          message = `${cmykSuccessCount} print-ready CMYK PDF${cmykSuccessCount !== 1 ? 's' : ''} (${colorProfile}) exported!`;
        } else {
          message = `${successCount} print PDF${successCount !== 1 ? 's' : ''} exported with sRGB profile.`;
        }
      }

      setExportStage(message);
      addToast(message, toastType);

      if (failedArtboards.length > 0) {
        addToast(`${failedArtboards.length} failed: ${failedArtboards.join(', ')}`, 'warning');
      }

      scheduleClose(1000);
    } catch (e: any) {
      log.error('[ExportModal] Export All failed', e);
      const details = getErrorDetails(e);
      addToast(`Failed after ${successCount} artboard(s). ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsExporting(false);
      setExportStage('');
      setExportProgress(0);
      setCanCancel(false);
      cancelExportRef.current = false;
    }
  };

  const handleExportSelection = async () => {
    if (!selectedLayerIds || selectedLayerIds.length === 0) {
      addToast('Select one or more layers first', 'warning');
      return;
    }
    if (exceedsCanvasLimit(currentSize.width, currentSize.height)) {
      return;
    }
    setIsExporting(true);
    setExportStage(`Exporting ${selectedLayerIds.length} layer(s)...`);
    try {
      const safeCustomFilename = filename.trim() || 'design';
      const activeArtboard = artboards.find((a) => a.id === activeArtboardId);

      // Use a single-pass Set lookup to avoid O(N*M) filtering on large selections
      const idSetLayers = new Set(selectedLayerIds);
      const selectedLayers = activeArtboard?.layers.filter((l) => idSetLayers.has(l.id)) || [];

      await onExport(
        format === 'mp4' || format === 'webm' || format === 'lottie' || format === 'html-embed' ? 'png' : format,
        quality,
        { width: currentSize.width, height: currentSize.height },
        transparentBg && format === 'png',
        `${safeCustomFilename}-selection`,
        selectedLayers
      );
      addToast(`Selection exported as ${format.toUpperCase()}!`, 'success');
      scheduleClose(300);
    } catch (e: any) {
      log.error('[ExportModal] Export Selection failed', e);
      const details = getErrorDetails(e);
      addToast(`Export Selection failed: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportLayer = async () => {
    if (!selectedLayerIds || selectedLayerIds.length !== 1) {
      addToast('Select exactly one layer to export as layer', 'warning');
      return;
    }
    {
      const dpiScale = dpi / 72;
      const scale = exportScale * dpiScale;
      if (exceedsCanvasLimit(Math.round(currentSize.width * scale), Math.round(currentSize.height * scale))) {
        return;
      }
    }
    setIsExporting(true);
    const layerId = selectedLayerIds[0];
    const activeArtboard = artboards.find((a) => a.id === activeArtboardId);
    const layer = activeArtboard?.layers.find((l) => l.id === layerId);
    const layerName = layer?.name || `layer-${layerId.slice(0, 6)}`;
    setExportStage(`Exporting layer "${layerName}"...`);
    try {
      const safeLayerFilename = sanitizeFilename(layerName);
      const dpiScale = dpi / 72;
      const scale = exportScale * dpiScale;
      await onExport(
        format === 'mp4' || format === 'webm' || format === 'lottie' || format === 'html-embed' ? 'png' : format,
        quality,
        { width: Math.round(currentSize.width * scale), height: Math.round(currentSize.height * scale) },
        transparentBg && format === 'png',
        `${safeLayerFilename}`,
        layer ? [layer] : undefined
      );
      addToast(`Layer "${layerName}" exported as ${format.toUpperCase()}!`, 'success');
      scheduleClose(300);
    } catch (e: any) {
      log.error('[ExportModal] Export Layer failed', e);
      const details = getErrorDetails(e);
      addToast(`Export Layer failed: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsExporting(false);
      setExportStage('');
    }
  };

  const handleBatchExport = async () => {
    // Single-pass Set lookup for selected artboards
    const idSetArtboards = new Set(selectedArtboardIds);
    const selected = artboards.filter((ab) => idSetArtboards.has(ab.id));

    if (selected.length === 0) {
      addToast('Select at least one artboard to export', 'warning');
      return;
    }
    const oversized = selected.find(
      (ab) => (ab.width || currentSize.width) > MAX_CANVAS_DIM || (ab.height || currentSize.height) > MAX_CANVAS_DIM
    );
    if (oversized) {
      addToast(`Artboard "${oversized.name || oversized.id}" exceeds the ${MAX_CANVAS_DIM}px canvas limit.`, 'error');
      return;
    }

    setIsExporting(true);
    setExportStage(`Exporting ${selected.length} artboard(s)...`);

    try {
      const exportableFormat = ['png', 'jpeg', 'webp', 'svg'].includes(format)
        ? (format as 'png' | 'jpeg' | 'webp' | 'svg')
        : 'png';
      const zipBlob = await batchExportArtboardsZip(
        selected.map((ab) => ({
          id: ab.id,
          name: ab.name,
          width: ab.width || currentSize.width,
          height: ab.height || currentSize.height,
          layers: ab.layers,
          backgroundColor: ab.backgroundColor || '#ffffff',
        })),
        { format: exportableFormat, quality }
      );
      downloadBlob(zipBlob, `artboards-${Date.now()}.zip`);

      analyticsService.trackExport(format, quality, { batchExport: true, artboardCount: selected.length });
      addToast(`Exported ${selected.length} artboard(s) as ${exportableFormat.toUpperCase()}!`, 'success');
      scheduleClose(500);
    } catch (e: any) {
      log.error('[ExportModal] Batch export failed', e);
      const details = getErrorDetails(e);
      addToast(`Batch export failed: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsExporting(false);
      setExportStage('');
    }
  };

  const toggleArtboardSelection = (id: string) => {
    setSelectedArtboardIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedArtboardIds.length === artboards.length) {
      setSelectedArtboardIds([]);
    } else {
      setSelectedArtboardIds(artboards.map((ab) => ab.id));
    }
  };

  const handleCopyToClipboard = async () => {
    if (isCopying || isExporting) {
      return;
    }
    setIsCopying(true);
    try {
      if (onGetPngBlob) {
        // Worker-Thread / Non-Blocking Clipboard Copy: Offload blob generation
        // using ClipboardItem promise support so copying large canvases stays responsive!
        const blobPromise = new Promise<Blob>((resolve, reject) => {
          setTimeout(async () => {
            try {
              const blob = await onGetPngBlob();
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error('Failed to generate PNG blob'));
              }
            } catch (err) {
              reject(err);
            }
          }, 10); // Yield main thread so UI stays responsive
        });

        if (typeof ClipboardItem !== 'undefined') {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({
                'image/png': blobPromise,
              }),
            ]);
            addToast('Copied to clipboard!', 'success');
            analyticsService.track('export_design', { method: 'clipboard', format: 'png' });
            setIsCopying(false);
            return;
          } catch (clipErr) {
            // Fallback if Promise inside ClipboardItem is unsupported by older browser engine
            const blob = await blobPromise;
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            addToast('Copied to clipboard!', 'success');
            analyticsService.track('export_design', { method: 'clipboard', format: 'png' });
            setIsCopying(false);
            return;
          }
        }
      }
      // Fallback: export as PNG then copy
      await onExport('png', 0.95, { width: currentSize.width, height: currentSize.height });
      addToast('Image downloaded - clipboard copy requires a modern browser.', 'info');
    } catch (e) {
      log.error('[ExportModal] Clipboard copy failed', e);
      const details = getErrorDetails(e);
      addToast(`Could not copy to clipboard: ${details.message}. Try downloading instead.`, 'error');
    } finally {
      setIsCopying(false);
    }
  };

  const handleExportAppIconPack = async () => {
    setIsExporting(true);
    setExportProgress(5);
    setExportStage('Rendering active artboard for App Icon Pack...');
    try {
      let pngBlob: Blob | null = onGetPngBlob ? await onGetPngBlob() : null;
      if (!pngBlob) {
        const activeBoard = artboards?.find((a) => a.id === activeArtboardId) || artboards?.[0];
        if (!activeBoard) {
          throw new Error('No active artboard available to export.');
        }
        const bw = activeBoard.width || currentSize.width || 1024;
        const bh = activeBoard.height || currentSize.height || 1024;
        pngBlob = await exportDesignToImage(activeBoard.layers || [], {
          width: bw,
          height: bh,
          format: 'png',
          quality: 1,
          background: true,
          backgroundColor: activeBoard.backgroundColor || canvasBackgroundColor || '#0f172a',
          artboardId: activeBoard.id,
          baseWidth: bw,
          baseHeight: bh,
        });
      }
      if (!pngBlob) {
        throw new Error('Could not render active artboard PNG.');
      }
      const sourceDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to encode canvas snapshot.'));
        reader.readAsDataURL(pngBlob);
      });

      const result = await generateAppIconLaunchPackZip(
        sourceDataUrl,
        {
          appName: projectTitle && projectTitle !== 'Untitled Design' ? projectTitle : filename || 'My App',
          tagline: 'Built with Kreathief Studio',
          backgroundColor: canvasBackgroundColor || '#0f172a',
          useGradient: false,
          paddingPercent: 0,
        },
        (pct, stageLabel) => {
          setExportProgress(pct);
          setExportStage(stageLabel);
        }
      );

      downloadBlob(result.blob, result.filename);
      analyticsService.trackExport('png', 1, { appIconPack: true, fileCount: result.fileCount });
      addToast(`Exported App Icon Launch Pack (${result.fileCount} files: iOS, Android, Web & OG)!`, 'success');
    } catch (e: any) {
      log.error('[ExportModal] App Icon Pack export failed', e);
      addToast(e?.message || 'Failed to export App Icon Launch Pack.', 'error');
    } finally {
      setIsExporting(false);
      setExportStage('');
      setExportProgress(0);
    }
  };

  const handleCopySvgToClipboard = async () => {
    if (!selectedLayerIds || selectedLayerIds.length !== 1) {
      addToast('Select exactly one layer to copy as SVG', 'warning');
      return;
    }
    try {
      const activeArtboard = artboards.find((a) => a.id === activeArtboardId);
      const layer = activeArtboard?.layers.find((l) => l.id === selectedLayerIds[0]);
      if (
        !layer ||
        layer.type === 'text' ||
        layer.type === 'image' ||
        layer.type === 'group' ||
        layer.type === 'adjustment'
      ) {
        addToast('Select a shape layer to copy as SVG', 'warning');
        return;
      }
      const shape = layer as any;
      const viewBox = shape.viewBox || `0 0 ${shape.width} ${shape.height}`;
      let svgContent = '';
      if (shape.pathData) {
        svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${shape.width}" height="${shape.height}"><path d="${shape.pathData}" fill="${shape.color || '#18181b'}"/></svg>`;
      } else {
        svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${shape.width} ${shape.height}" width="${shape.width}" height="${shape.height}"><rect x="0" y="0" width="${shape.width}" height="${shape.height}" fill="${shape.color || '#18181b'}" rx="${shape.cornerRadius || 0}"/></svg>`;
      }
      await navigator.clipboard.writeText(cleanSvgMarkup(svgContent));
      addToast('Cleaned SVG copied to clipboard!', 'success');
      analyticsService.track('export_design', { method: 'clipboard', format: 'svg' });
    } catch (e) {
      log.error('[ExportModal] SVG clipboard copy failed', e);
      const details = getErrorDetails(e);
      addToast(`Could not copy SVG to clipboard: ${details.message}`, 'error');
    }
  };

  const handleExportSelectedAsSvg = async () => {
    if (!selectedLayerIds || selectedLayerIds.length !== 1) {
      addToast('Select exactly one shape layer to export as SVG', 'warning');
      return;
    }
    const activeArtboard = artboards.find((a) => a.id === activeArtboardId);
    const layer = activeArtboard?.layers.find((l) => l.id === selectedLayerIds[0]);
    if (
      !layer ||
      layer.type === 'text' ||
      layer.type === 'image' ||
      layer.type === 'group' ||
      layer.type === 'adjustment'
    ) {
      addToast('Select a shape layer to export as SVG', 'warning');
      return;
    }
    await onExport('svg', 1, { width: currentSize.width, height: currentSize.height }, false, filename, [layer]);
  };

  const modalContent = (
    <div
      ref={modalRef}
      tabIndex={-1}
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto outline-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div
        className="bg-surface-dark-3 border border-white/10 rounded-2xl shadow-2xl max-w-5xl w-full overflow-hidden flex flex-col md:flex-row relative max-h-[88vh] md:max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Sticky Header (fixes hidden title & floating close button overlap) */}
        <div className="flex md:hidden items-center justify-between px-4 py-3 border-b border-white/10 bg-surface-dark-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <Icons.Download className="w-4 h-4 text-white" />
            <h2 className="text-sm font-bold text-white tracking-tight">Export Design</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-200 flex items-center justify-center"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="hidden md:flex absolute top-6 right-6 z-20 bg-white/5"
          id="close-export-modal"
          data-testid="close-export-modal"
          aria-label="Close modal"
        >
          <div className="text-2xl leading-none" aria-hidden="true">
            &times;
          </div>
        </Button>

        {/* Info/Preview Side */}
        <div className="md:w-[28%] bg-surface-dark-2 p-10 border-r border-white/5 hidden md:flex flex-col select-none relative overflow-hidden">
          <div className="w-16 h-16 bg-white/10 border border-white/15 rounded-2xl flex items-center justify-center mb-8 relative z-10">
            <Icons.Download className="w-8 h-8 text-white" />
          </div>
          <h2 id="export-modal-title" className="text-2xl font-bold text-white mb-3 tracking-tight relative z-10">
            Export Design
          </h2>
          <p className="text-muted-light text-xs leading-relaxed mb-8 font-normal relative z-10">
            Download your creation in professional formats. Choose a preset or maintain your native canvas coordinates.
          </p>

          {activeArtboard && activeArtboard.layers?.length > 0 && (
            <div className="relative z-10 mb-6">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-micro font-bold text-zinc-400 uppercase tracking-wider">Preview</h4>
                <span
                  data-testid="export-preview-badge"
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider border ${
                    bufferPreviewUrl
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-zinc-400'
                  }`}
                >
                  {isRenderingPreview
                    ? 'Rendering...'
                    : format === 'mp4' || format === 'webm'
                      ? bufferPreviewUrl
                        ? 'Frame 1 (0.0s)'
                        : 'Frame 1 Preview'
                      : bufferPreviewUrl
                        ? 'WYSIWYG Buffer'
                        : 'Live Preview'}
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-2 checkerboard-bg relative h-[176px] w-full overflow-hidden flex items-center justify-center">
                {bufferPreviewUrl ? (
                  <img
                    src={bufferPreviewUrl}
                    alt="True export buffer preview"
                    data-testid="export-true-buffer-preview"
                    className="max-w-full max-h-full object-contain shadow-xl rounded border border-white/10"
                  />
                ) : (
                  <div
                    style={{
                      width: `${activeArtboard.width || currentSize.width || 1080}px`,
                      height: `${activeArtboard.height || currentSize.height || 1080}px`,
                      transform: `translate(-50%, -50%) scale(${Math.min(200 / (activeArtboard.width || currentSize.width || 1080), 156 / (activeArtboard.height || currentSize.height || 1080))})`,
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transformOrigin: 'center',
                      background:
                        transparentBg && format === 'png'
                          ? 'transparent'
                          : activeArtboard.backgroundColor || canvasBackgroundColor || '#ffffff',
                    }}
                    className="shadow-xl rounded border border-white/5 overflow-hidden relative shrink-0"
                  >
                    <StaticLayerRenderer
                      layers={activeArtboard.layers}
                      scale={1}
                      width={activeArtboard.width || currentSize.width || 1080}
                      height={activeArtboard.height || currentSize.height || 1080}
                    />
                  </div>
                )}
              </div>
              {(format === 'mp4' || format === 'webm') &&
                ((activeArtboard.motionSettings?.audioTrack && !activeArtboard.motionSettings.audioTrack.muted) ||
                  (activeArtboard.motionSettings?.sfxTrack && !activeArtboard.motionSettings.sfxTrack.muted) ||
                  (activeArtboard.motionSettings?.voiceoverTrack &&
                    !activeArtboard.motionSettings.voiceoverTrack.muted)) && (
                  <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.1] text-[10px] text-zinc-200 flex items-center justify-between gap-2">
                    <span className="truncate font-medium flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      Audio:{' '}
                      {[
                        activeArtboard.motionSettings?.audioTrack && !activeArtboard.motionSettings.audioTrack.muted
                          ? activeArtboard.motionSettings.audioTrack.name
                          : null,
                        activeArtboard.motionSettings?.sfxTrack && !activeArtboard.motionSettings.sfxTrack.muted
                          ? activeArtboard.motionSettings.sfxTrack.name
                          : null,
                        activeArtboard.motionSettings?.voiceoverTrack &&
                        !activeArtboard.motionSettings.voiceoverTrack.muted
                          ? activeArtboard.motionSettings.voiceoverTrack.name
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' + ')}
                    </span>
                    <span className="font-mono text-[9px] text-zinc-400 shrink-0">Muxed</span>
                  </div>
                )}
            </div>
          )}

          <div className="mt-auto p-5 bg-white/[0.04] border border-white/5 rounded-2xl relative z-10 backdrop-blur-md">
            <h4 className="text-[11px] font-bold text-zinc-200 mb-1.5">Color &amp; Buffer Optimization</h4>
            <p className="text-[11px] text-muted-light leading-relaxed">
              Exports preserve lossless alpha channels, vector paths, and layer hierarchies for seamless handoff to
              print and desktop suites.
            </p>
          </div>
        </div>

        {/* Controls Side */}
        <div data-testid="export-modal" className="flex-1 flex flex-col max-h-[85vh] overflow-hidden bg-surface-dark-3">
          <div className="flex-1 overflow-y-auto p-8 sm:p-10 custom-scrollbar">
            <div className="space-y-8">
              {reviewApproval?.status === 'approved' && (
                <div
                  data-testid="export-approval-banner"
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    liveVersionHash && reviewApproval.versionHash && liveVersionHash !== reviewApproval.versionHash
                      ? 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                      : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {liveVersionHash && reviewApproval.versionHash && liveVersionHash !== reviewApproval.versionHash ? (
                      <Icons.AlertTriangle className="w-4 h-4 shrink-0" />
                    ) : (
                      <Icons.CheckCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate font-semibold">
                      {liveVersionHash && reviewApproval.versionHash && liveVersionHash !== reviewApproval.versionHash
                        ? `Modified after sign-off by ${reviewApproval.clientName}`
                        : `Client Approved by ${reviewApproval.clientName} (${formatShortVersionHash(reviewApproval.versionHash)})`}
                    </span>
                  </div>
                  <span className="font-mono text-micro shrink-0">
                    {formatShortVersionHash(reviewApproval.versionHash)}
                  </span>
                </div>
              )}
              {/* 1-Click Delivery Presets */}
              <div>
                <label className="text-xs font-bold text-muted-light uppercase tracking-wider mb-2 block">
                  Quick Delivery Presets
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    data-testid="export-preset-whatsapp-status"
                    onClick={() => {
                      setFormat('mp4');
                      setVideoDuration(5);
                      setVideoFps(30);
                      setIsPrintMode(false);
                      setActivePreset('ig_story');
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border text-left transition-all cursor-pointer ${
                      format === 'mp4' && videoFps === 30
                        ? 'bg-white/15 border-white/40 text-white'
                        : 'bg-surface-dark-4 border-gray-700/80 text-gray-300 hover:border-gray-500'
                    }`}
                  >
                    <span className="block text-white">WhatsApp 9:16</span>
                    <span className="block text-[10px] text-gray-400 font-normal">MP4 30fps</span>
                  </button>
                  <button
                    type="button"
                    data-testid="export-preset-ig-reel"
                    onClick={() => {
                      setFormat('mp4');
                      setVideoDuration(5);
                      setVideoFps(60);
                      setIsPrintMode(false);
                      setActivePreset('ig_story');
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border text-left transition-all cursor-pointer ${
                      format === 'mp4' && videoFps === 60
                        ? 'bg-white/15 border-white/40 text-white'
                        : 'bg-surface-dark-4 border-gray-700/80 text-gray-300 hover:border-gray-500'
                    }`}
                  >
                    <span className="block text-white">IG Reel 60fps</span>
                    <span className="block text-[10px] text-gray-400 font-normal">Smooth MP4</span>
                  </button>
                  <button
                    type="button"
                    data-testid="export-preset-print-pdf"
                    onClick={() => {
                      setFormat('pdf');
                      setIsPrintMode(true);
                      setCropMarks(true);
                      setDpi(300);
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border text-left transition-all cursor-pointer ${
                      format === 'pdf' && isPrintMode
                        ? 'bg-white/15 border-white/40 text-white'
                        : 'bg-surface-dark-4 border-gray-700/80 text-gray-300 hover:border-gray-500'
                    }`}
                  >
                    <span className="block text-white">300 DPI Print</span>
                    <span className="block text-[9px] text-gray-400 font-normal">CMYK PDF</span>
                  </button>
                  <button
                    type="button"
                    data-testid="export-preset-hq-png"
                    onClick={() => {
                      setFormat('png');
                      setExportScale(2);
                      setTransparentBg(true);
                      setIsPrintMode(false);
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border text-left transition-all cursor-pointer ${
                      format === 'png' && transparentBg && exportScale === 2
                        ? 'bg-white/15 border-white/40 text-white'
                        : 'bg-surface-dark-4 border-gray-700/80 text-gray-300 hover:border-gray-500'
                    }`}
                  >
                    <span className="block text-white">2x Cutout PNG</span>
                    <span className="block text-[9px] text-gray-400 font-normal">Transparent</span>
                  </button>
                </div>
              </div>

              {/* Format Selection */}
              <div>
                <label className="text-xs font-bold text-muted-light uppercase tracking-wider mb-3 block">Format</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['png', 'jpeg', 'webp', 'svg', 'pdf', 'psd', 'mp4', 'webm', 'lottie', 'html-embed'] as const).map(
                    (f) => (
                      <button
                        key={f}
                        data-testid={`export-${f}-btn`}
                        onClick={() => setFormat(f)}
                        className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                          format === f
                            ? 'bg-[#FAFAFA] border-white text-[#0A0A0C] shadow-sm'
                            : 'bg-surface-dark-4 border-gray-700 text-gray-400 hover:border-gray-500'
                        }`}
                      >
                        {f === 'html-embed' ? 'HTML' : f.toUpperCase()}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Video Animation Controls (MP4 / WEBM) */}
              {(format === 'mp4' || format === 'webm') && (
                <div className="p-4 bg-surface-dark-2 border border-white/15 rounded-xl space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icons.Play className="w-4 h-4 text-zinc-200" />
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                        Video Animation Settings
                      </h4>
                    </div>
                    <span className="text-micro font-mono text-zinc-200 bg-white/10 px-2 py-0.5 rounded-full">
                      {format.toUpperCase()}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-400">
                        {exportSequenceMode && artboards.length >= 2 ? 'Duration per scene' : 'Duration'}
                      </span>
                      <span className="text-white font-mono">
                        {exportSequenceMode && artboards.length >= 2
                          ? `${videoDuration}s × ${artboards.length} = ${videoDuration * artboards.length}s`
                          : `${videoDuration} seconds`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="15"
                      step="1"
                      value={videoDuration}
                      onChange={(e) => setVideoDuration(parseInt(e.target.value, 10))}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                      aria-label="Video Duration"
                    />
                    <div className="flex justify-between text-micro text-gray-500 font-mono">
                      <span>1s (Short Loop)</span>
                      <span>5s (Social Reel)</span>
                      <span>15s (Story)</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-micro text-gray-400 block">Frame Rate</label>
                    <div className="grid grid-cols-2 gap-2">
                      {([30, 60] as const).map((fpsVal) => (
                        <button
                          key={fpsVal}
                          type="button"
                          onClick={() => setVideoFps(fpsVal)}
                          className={`py-1.5 rounded-lg text-xs font-bold transition-all border ${
                            videoFps === fpsVal
                              ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                              : 'bg-surface-dark-4 border-gray-700 text-gray-400 hover:border-gray-500'
                          }`}
                        >
                          {fpsVal} FPS {fpsVal === 60 ? '(Smooth)' : '(Standard)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Multi-Artboard Sequence Mode + 19 Transitions + NLE EDL/XML Handoff (TIMEFRAME- Port) */}
                  {artboards.length >= 2 && (
                    <div
                      data-testid="export-sequence-mode-card"
                      className="p-3 rounded-xl border border-white/10 bg-black/30 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">
                          All Artboards Sequence ({artboards.length} scenes)
                        </span>
                        <input
                          type="checkbox"
                          aria-label="Export all artboards as multi-scene video sequence"
                          checked={exportSequenceMode}
                          onChange={(e) => setExportSequenceMode(e.target.checked)}
                          className="accent-white cursor-pointer"
                        />
                      </div>
                      {exportSequenceMode && (
                        <div className="space-y-2">
                          <select
                            aria-label="Scene Transition"
                            value={sequenceTransition}
                            onChange={(e) => setSequenceTransition(e.target.value as ArtboardTransitionId)}
                            className="w-full rounded-lg bg-surface-dark-4 border border-white/10 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-white/30 cursor-pointer"
                          >
                            {ARTBOARD_TRANSITION_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id} className="bg-[#111113] text-white">
                                Transition: {opt.label}
                              </option>
                            ))}
                          </select>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const edl = exportSequenceToEdl(artboards, {
                                  title: filename.trim() || 'kreathief-sequence',
                                  slideDurationSec: videoDuration,
                                  fps: videoFps,
                                });
                                downloadBlob(
                                  new Blob([edl], { type: 'text/plain;charset=utf-8' }),
                                  `${filename.trim() || 'kreathief-sequence'}.edl`
                                );
                              }}
                              className="py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] font-medium text-zinc-200 cursor-pointer"
                            >
                              Export DaVinci .EDL
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const xml = exportSequenceToPremiereXml(artboards, {
                                  title: filename.trim() || 'kreathief-sequence',
                                  slideDurationSec: videoDuration,
                                  fps: videoFps,
                                });
                                downloadBlob(
                                  new Blob([xml], { type: 'application/xml;charset=utf-8' }),
                                  `${filename.trim() || 'kreathief-sequence'}.xml`
                                );
                              }}
                              className="py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] font-medium text-zinc-200 cursor-pointer"
                            >
                              Export Premiere .XML
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* AI Video Upscaler Toggle (Task 19: fal-ai/video-upscaler, 15 cr) */}
                  {(() => {
                    const activeAb = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
                    const baseW = activeAb?.width || currentSize.width || 1080;
                    const baseH = activeAb?.height || currentSize.height || 1920;
                    const targetDims = computeVideoUpscaleDimensions(baseW, baseH, videoUpscaleTarget);
                    const hasLowCredits = typeof credits === 'number' && credits < videoUpscaleCost;
                    return (
                      <div
                        data-testid="export-ai-video-upscale-card"
                        className={`p-3 rounded-xl border transition-all space-y-2.5 ${
                          aiVideoUpscale ? 'bg-white/[0.04] border-white/25' : 'bg-black/30 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Icons.Sparkles className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-white truncate">
                                  AI Upscale to 1080p / 4K
                                </span>
                                <span
                                  data-testid="export-video-upscale-cost-badge"
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-medium border ${
                                    aiVideoUpscale
                                      ? 'bg-white/[0.1] border-white/25 text-zinc-100'
                                      : 'bg-white/5 border-white/15 text-zinc-400'
                                  }`}
                                >
                                  {formatCreditCost(videoUpscaleCost)}
                                </span>
                              </div>
                              <p className="text-[10px] text-gray-400">
                                Neural video sharpening via fal-ai/video-upscaler after render
                              </p>
                            </div>
                          </div>
                          <Toggle
                            checked={aiVideoUpscale}
                            onChange={setAiVideoUpscale}
                            ariaLabel="Toggle AI Upscale to 1080p or 4K"
                          />
                        </div>

                        {aiVideoUpscale && (
                          <div className="space-y-2 pt-1 border-t border-white/10">
                            <div className="grid grid-cols-2 gap-1.5">
                              {VIDEO_UPSCALE_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  data-testid={`export-upscale-target-${opt.id}`}
                                  onClick={() => setVideoUpscaleTarget(opt.id)}
                                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                    videoUpscaleTarget === opt.id
                                      ? 'bg-white border-white text-zinc-950'
                                      : 'bg-surface-dark-4 border-white/10 text-zinc-300 hover:border-white/30'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            <div
                              data-testid="export-video-upscale-preview"
                              className="px-2.5 py-2 rounded-lg bg-black/40 border border-white/[0.1] text-[10px] space-y-1"
                            >
                              <div className="flex items-center justify-between text-zinc-200 font-medium">
                                <span>Target Output</span>
                                <span className="font-mono">
                                  {targetDims.width} x {targetDims.height} ({videoUpscaleTarget.toUpperCase()})
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-gray-400">
                                <span>Estimated Credit Cost</span>
                                <span className="font-mono text-white font-bold">
                                  {formatCreditCost(videoUpscaleCost)} (auto-refund on error)
                                </span>
                              </div>
                            </div>

                            {hasLowCredits && (
                              <div
                                data-testid="export-upscale-low-credits-warning"
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-[10px] text-amber-200"
                              >
                                Low balance: {credits} cr available ({formatCreditCost(videoUpscaleCost)} required for
                                AI Video Upscale).
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Batch Export Mode (only when 2+ artboards) */}
              {artboards && artboards.length >= 2 && (
                <div className="p-4 bg-surface-dark-2 border border-gray-700 rounded-xl">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Icons.Layers className="w-4 h-4 text-zinc-200" />
                      <h4 className="text-xs font-bold text-white">Batch Export</h4>
                    </div>
                    <Toggle
                      checked={batchMode}
                      onChange={(checked) => {
                        setBatchMode(checked);
                        if (!checked) {
                          setSelectedArtboardIds([]);
                        }
                      }}
                      ariaLabel="Toggle Batch Export Mode"
                    />
                  </div>

                  {batchMode && (
                    <div className="animate-fade-in">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-micro text-muted-light">
                          {selectedArtboardIds.length} of {artboards.length} selected
                        </p>
                        <button
                          onClick={toggleSelectAll}
                          className="text-micro text-zinc-200 hover:text-white font-bold uppercase tracking-wider"
                        >
                          {selectedArtboardIds.length === artboards.length ? 'Deselect All' : 'Select All'}
                        </button>
                      </div>
                      <div className="max-h-32 overflow-y-auto custom-scrollbar space-y-1">
                        {artboards.map((ab) => (
                          <label
                            key={ab.id}
                            className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all ${
                              selectedArtboardIds.includes(ab.id)
                                ? 'bg-white/10 border border-white/30'
                                : 'bg-surface-dark-4 border border-gray-700 hover:border-gray-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selectedArtboardIds.includes(ab.id)}
                              onChange={() => toggleArtboardSelection(ab.id)}
                              className="w-3.5 h-3.5 accent-white rounded"
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-xs text-white truncate block">
                                {ab.name || `Artboard ${ab.id.slice(0, 6)}`}
                              </span>
                              <span className="text-micro text-muted-light">
                                {ab.width} x {ab.height}
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Print-Ready Preflight Badge (images/print only) */}
              {format !== 'mp4' && format !== 'webm' && (
                <div
                  data-testid="export-preflight-badge"
                  className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                    preflightSummary.ready
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-[10px]">
                      {preflightSummary.ready ? 'Print-Ready Preflight: Passed' : 'Print-Ready Preflight: Warnings'}
                    </span>
                    <span className="text-[10px] font-mono opacity-80">
                      {preflightSummary.gamutCount === 0
                        ? 'CMYK Safe'
                        : isPrintMode && format === 'pdf'
                          ? `${preflightSummary.gamutCount} RGB -> ICC CMYK`
                          : `${preflightSummary.gamutCount} RGB Gamut`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-gray-300">
                    <span>
                      {preflightSummary.lowResCount === 0
                        ? 'Resolution: OK'
                        : `${preflightSummary.lowResCount} low-res raster image(s)`}
                    </span>
                    <span>
                      {preflightSummary.trimEdgeCount === 0
                        ? 'Trim Margins: Safe (>=24px)'
                        : `${preflightSummary.trimEdgeCount} text layer(s) near trim edge`}
                    </span>
                  </div>
                </div>
              )}

              {/* Print Mode Toggle (PDF only) */}
              {format === 'pdf' && (
                <div className="flex items-center justify-between p-4 bg-surface-dark-2 border border-gray-700 rounded-xl">
                  <div>
                    <h4 className="text-xs font-bold text-white mb-0.5 flex items-center gap-2">
                      <Icons.Printer className="w-4 h-4 text-zinc-200" />
                      Professional Print (CMYK)
                    </h4>
                    <p className="text-micro text-muted-light italic">
                      True ICC CMYK conversion with bleed &amp; crop marks
                    </p>
                  </div>
                  <Toggle
                    checked={isPrintMode}
                    onChange={(checked) => setIsPrintMode(checked)}
                    ariaLabel="Toggle Professional Print Mode (CMYK)"
                  />
                </div>
              )}

              {/* Print Mode Options */}
              {format === 'pdf' && isPrintMode && (
                <div className="space-y-4 p-4 bg-surface-dark-2 border border-white/15 rounded-xl animate-fade-in">
                  {/* Prepress Validation Report */}
                  <div className="bg-surface-dark-3 border border-white/10 rounded-lg p-3 flex flex-col gap-2">
                    <h4 className="text-micro font-bold text-gray-300 uppercase tracking-widest mb-1 flex items-center gap-2">
                      <Icons.CheckCircle className="w-3.5 h-3.5 text-zinc-200" />
                      Prepress Report
                    </h4>

                    <div className="flex items-start gap-2">
                      <Icons.Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <p className="text-micro text-gray-400">
                        {colorProfile === 'sRGB' ? (
                          <>
                            <strong className="text-white">Color Profile:</strong> sRGB digital print (no CMYK
                            separation).
                          </>
                        ) : (
                          <>
                            <strong className="text-white">ICC Engine:</strong>{' '}
                            {iccStatus.isLoading
                              ? `Loading ${colorProfile} ICC profile...`
                              : iccStatus.engine === 'lcms2-wasm'
                                ? `LittleCMS2 ICC (${iccStatus.profileName || colorProfile}) active for gamut audit & soft-proofing.`
                                : `Server LittleCMS2 (${colorProfile}) on export; local preview approximate.`}
                          </>
                        )}
                      </p>
                    </div>

                    {lowResImages.length > 0 ? (
                      <div className="flex items-start gap-2">
                        {autoUpscale ? (
                          <Icons.Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Icons.AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className={`text-micro ${autoUpscale ? 'text-emerald-300' : 'text-red-300'}`}>
                            <strong className={autoUpscale ? 'text-emerald-400' : 'text-red-400'}>
                              {autoUpscale ? 'Auto-Upscale Active:' : 'Low-Res Warning:'}
                            </strong>{' '}
                            {lowResImages.length} image{lowResImages.length > 1 ? 's' : ''}{' '}
                            {autoUpscale
                              ? 'will be silently enhanced to 300 DPI before export.'
                              : 'below 300 effective DPI — may be pixelated in print.'}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <Icons.Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <p className="text-micro text-gray-400">
                          <strong className="text-white">Image Resolution:</strong> All images pass 300 DPI check.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Gamut Guard Alert */}
                  {outOfGamutCount > 0 && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 flex flex-col gap-2">
                      <div className="flex items-start gap-2">
                        <Icons.AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <p className="text-micro text-amber-200 font-bold uppercase tracking-tight">Gamut Warning</p>
                          <p className="text-micro text-amber-500/70 leading-relaxed font-medium">
                            {outOfGamutCount} layer{outOfGamutCount > 1 ? 's' : ''} contain RGB colors that fall outside
                            the printable CMYK spectrum.
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={handleSnapAllToSafe}
                        className="w-full py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 rounded-md text-micro font-black uppercase tracking-widest transition-all"
                      >
                        Auto-Convert to CMYK Safe
                      </button>
                    </div>
                  )}

                  {/* Color Profile */}
                  <div>
                    <label
                      htmlFor="color-profile-select"
                      className="text-micro font-bold text-gray-400 uppercase tracking-wider mb-2 block"
                    >
                      Color Profile
                    </label>
                    <select
                      id="color-profile-select"
                      value={colorProfile}
                      onChange={(e) => setColorProfile(e.target.value as ColorProfile)}
                      className="w-full bg-surface-dark-4 border border-gray-600 rounded-xl px-3 py-2 text-xs text-white focus:border-white/40 outline-none"
                    >
                      <option value="FOGRA39">FOGRA39 (Offset Printing - EU)</option>
                      <option value="GRACoL">GRACoL (Offset Printing - US)</option>
                      <option value="SWOP">SWOP (Web Offset - US)</option>
                      <option value="CMYK">Generic CMYK</option>
                      <option value="sRGB">sRGB (Digital Only)</option>
                    </select>
                  </div>

                  {/* Bleed */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label
                        htmlFor="export-bleed"
                        className="text-micro font-bold text-gray-400 uppercase tracking-wider"
                      >
                        Bleed (PDF/X-1a)
                      </label>
                      <span className="text-xs text-white font-mono">
                        {(bleed * 0.3528).toFixed(1)}mm ({bleed}pt)
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 mb-2">
                      {[
                        { label: '0mm', pt: 0 },
                        { label: '3mm Std', pt: 8.5 },
                        { label: '5mm', pt: 14 },
                        { label: '1/8"', pt: 9 },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          data-testid={`export-bleed-preset-${opt.label.replace(/[^a-z0-9]/gi, '').toLowerCase()}`}
                          onClick={() => setBleed(opt.pt)}
                          className={`py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                            Math.abs(bleed - opt.pt) < 0.3
                              ? 'bg-white text-zinc-950 border-white'
                              : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <input
                      id="export-bleed"
                      type="range"
                      min="0"
                      max="36"
                      step="0.5"
                      value={bleed}
                      onChange={(e) => setBleed(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                    <div className="flex justify-between text-micro text-muted-light mt-1">
                      <span>No Bleed</span>
                      <span>12.7mm (1/2&quot;)</span>
                    </div>
                  </div>

                  {/* Crop Marks */}
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-white mb-0.5">Crop Marks</h4>
                      <p className="text-micro text-muted-light">Add trim guides for printer</p>
                    </div>
                    <Toggle
                      checked={cropMarks}
                      onChange={(checked) => setCropMarks(checked)}
                      ariaLabel="Toggle Crop Marks"
                    />
                  </div>

                  {/* Pro: Auto-Upscale low-res images */}
                  <div className="flex items-center justify-between p-3 bg-white/[0.04] border border-white/10 rounded-xl">
                    <div>
                      <h4 className="text-xs font-bold text-white mb-0.5 flex items-center gap-1.5">AI Auto-Upscale</h4>
                      <p className="text-micro text-muted-light">
                        Silently enhances low-DPI images to 300+ DPI before export
                      </p>
                    </div>
                    <Toggle
                      checked={isProUser && autoUpscale}
                      onChange={(checked) => {
                        if (checked && !isProUser) {
                          addToast('AI Auto-Upscale is a Pro feature.', 'warning');
                          return;
                        }
                        setAutoUpscale(checked);
                      }}
                      ariaLabel="Toggle AI Auto-Upscale for Print"
                    />
                  </div>
                </div>
              )}

              {/* Quality Slider (JPEG/WebP only) */}
              {['jpeg', 'webp'].includes(format) ? (
                <div className="animate-fade-in">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-muted-light uppercase tracking-wider">Quality</label>
                    <span className="text-xs font-medium text-white font-mono">{Math.round(quality * 100)}%</span>
                  </div>
                  <input
                    id="export-quality"
                    data-testid="export-quality-slider"
                    type="range"
                    min="1"
                    max="100"
                    step="1"
                    value={Math.round(quality * 100)}
                    onChange={(e) => setQuality(parseFloat(e.target.value) / 100)}
                    className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                    aria-label="Quality"
                  />
                </div>
              ) : format === 'mp4' || format === 'webm' ? (
                <div className="p-3 bg-gray-800/50 rounded-xl border border-gray-700/50 animate-fade-in">
                  <p className="text-micro text-muted-light flex items-center gap-1.5">
                    <Icons.Info className="w-3.5 h-3.5 text-blue-400" />
                    {(() => {
                      const videoPreset = EXPORT_PRESETS.find((p) => p.id === activePreset && p.id !== 'current');
                      const vw = videoPreset ? videoPreset.width : currentSize.width || 1080;
                      const vh = videoPreset ? videoPreset.height : currentSize.height || 1080;
                      return format === 'mp4'
                        ? `H.264 MP4 rendered natively at ${vw}x${vh} · ${videoFps} fps.`
                        : `WebM video rendered natively at ${vw}x${vh} · ${videoFps} fps.`;
                    })()}
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-gray-800/50 rounded-xl border border-gray-700/50 animate-fade-in">
                  <p className="text-micro text-muted-light flex items-center gap-1.5">
                    <Icons.Info className="w-3.5 h-3.5 text-blue-400" />
                    {format.toUpperCase()} exports at maximum lossless quality.
                  </p>
                </div>
              )}

              {/* Transparent Background (PNG only) */}
              {format === 'png' && (
                <div className="flex items-center justify-between p-4 bg-surface-dark-2 border border-gray-700 rounded-xl">
                  <div>
                    <h4 className="text-xs font-bold text-white mb-0.5">Transparent Background</h4>
                    <p className="text-micro text-muted-light italic">Export with alpha channel</p>
                  </div>
                  <Toggle
                    checked={transparentBg}
                    onChange={(checked) => setTransparentBg(checked)}
                    ariaLabel="Toggle Transparent Background"
                  />
                </div>
              )}

              {/* Custom Filename */}
              <div>
                <label
                  htmlFor="export-filename"
                  className="text-xs font-bold text-muted-light uppercase tracking-wider mb-3 block"
                >
                  Filename
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="export-filename"
                    type="text"
                    value={filename}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const sanitized = raw.replace(/[^a-zA-Z0-9_\-\s+#&]/g, '');
                      if (raw !== sanitized) {
                        setFilenameFeedback('Some characters were removed');
                        setTimeout(() => setFilenameFeedback(''), 2000);
                      }
                      setFilename(sanitized);
                    }}
                    className="flex-1 bg-surface-dark-0/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-white/40 outline-none focus:outline-none focus-visible:outline-none transition-colors"
                    placeholder="design-name"
                    autoFocus
                  />
                  <span className="text-muted-light text-sm font-mono">.{format}</span>
                </div>
                {filenameFeedback && (
                  <p className="text-micro text-amber-400 mt-1 font-medium animate-pulse">{filenameFeedback}</p>
                )}
              </div>

              {/* Scale Multiplier & DPI (images/print only — irrelevant for video) */}
              {format !== 'mp4' && format !== 'webm' && (
                <>
                  <div>
                    <label className="text-xs font-bold text-muted-light uppercase tracking-wider mb-3 block">
                      Export Scale
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[1, 2, 3, 4].map((scale) => (
                        <button
                          key={scale}
                          onClick={() => setExportScale(scale)}
                          className={`py-2 rounded-xl text-xs font-bold transition-all border ${exportScale === scale ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]' : 'bg-surface-dark-4 border-gray-700 text-gray-400 hover:border-gray-500 hover:text-white'}`}
                        >
                          {scale}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* DPI Selector */}
                  <div>
                    <label className="text-xs font-bold text-muted-light uppercase tracking-wider mb-3 block">
                      DPI (Print Resolution)
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[72, 150, 300, 600].map((d) => (
                        <button
                          key={d}
                          onClick={() => setDpi(d)}
                          className={`py-2 rounded-xl text-xs font-bold transition-all border ${dpi === d ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]' : 'bg-surface-dark-4 border-gray-700 text-gray-400 hover:border-gray-500 hover:text-white'}`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    <p className="text-micro text-muted-light mt-2">
                      {dpi <= 72
                        ? 'Screen quality'
                        : dpi <= 150
                          ? 'Web standard'
                          : dpi <= 300
                            ? 'Print quality'
                            : 'High-res print'}
                      {format === 'pdf' ? ' — 300 DPI recommended for print' : ''}
                    </p>
                  </div>
                </>
              )}

              {/* Presets */}
              <div>
                <label className="text-xs font-bold text-muted-light uppercase tracking-wider mb-3 block">
                  Size Presets
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto custom-scrollbar pr-2">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setActivePreset(p.id)}
                      className={`flex flex-col items-start p-3 rounded-xl border transition-all ${activePreset === p.id ? 'bg-white/10 border-white/40 ring-1 ring-white/20' : 'bg-surface-dark-2 border-gray-700 hover:border-gray-600'}`}
                    >
                      <span className={`text-xs font-bold ${activePreset === p.id ? 'text-white' : 'text-gray-300'}`}>
                        {p.name}
                      </span>
                      <span className="text-micro text-muted-light">
                        {p.width} x {p.height} px
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Extra export options */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={handleExportAll}
                  disabled={isExporting || !artboards || artboards.length <= 1}
                  className={`py-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                    format === 'pdf' && isPrintMode
                      ? 'bg-white/12 border-white/35 text-white'
                      : 'bg-surface-dark-4 border-gray-700 text-gray-300 hover:bg-surface-dark-5 hover:border-gray-500'
                  }`}
                  title={`Export all ${artboards?.length || 0} artboards as ${format.toUpperCase()}${format === 'pdf' && isPrintMode ? ' (Print-ready)' : ''}`}
                >
                  <Icons.Download className="w-3.5 h-3.5" />
                  <div className="flex flex-col items-start leading-tight">
                    <span>All Artboards ({artboards?.length || 0})</span>
                    {format === 'pdf' && isPrintMode && (
                      <span className="text-micro text-zinc-300">Print-ready CMYK</span>
                    )}
                  </div>
                </button>
                <button
                  onClick={handleExportSelection}
                  disabled={isExporting || !selectedLayerIds || selectedLayerIds.length === 0}
                  className="py-2.5 rounded-xl border border-gray-700 bg-surface-dark-4 text-xs font-bold text-gray-300 hover:bg-surface-dark-5 hover:border-gray-500 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  title={
                    selectedLayerIds?.length
                      ? `Export ${selectedLayerIds.length} selected layer(s)`
                      : 'Select layers on canvas first'
                  }
                >
                  <Icons.Scissors className="w-3.5 h-3.5" />
                  <div className="flex flex-col items-start leading-tight">
                    <span>Selection</span>
                    {selectedLayerIds?.length ? (
                      <span className="text-micro text-gray-400">({selectedLayerIds.length} layers)</span>
                    ) : null}
                  </div>
                </button>
                <button
                  onClick={handleExportLayer}
                  disabled={isExporting || !selectedLayerIds || selectedLayerIds.length !== 1}
                  className="py-2.5 rounded-xl border border-gray-700 bg-surface-dark-4 text-xs font-bold text-gray-300 hover:bg-surface-dark-5 hover:border-gray-500 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  title={selectedLayerIds?.length === 1 ? 'Export selected layer only' : 'Select exactly one layer'}
                >
                  <Icons.Layers className="w-3.5 h-3.5" />
                  <div className="flex flex-col items-start leading-tight">
                    <span>Export Layer</span>
                    {selectedLayerIds?.length === 1 && <span className="text-micro text-gray-400">(single layer)</span>}
                  </div>
                </button>
              </div>

              {/* SVG & Code Quick Actions */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={handleExportSelectedAsSvg}
                  disabled={isExporting || !selectedLayerIds || selectedLayerIds.length !== 1}
                  className="py-2.5 rounded-xl border border-gray-700 bg-surface-dark-4 text-xs font-bold text-gray-300 hover:bg-surface-dark-5 hover:border-gray-500 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Export selected shape as SVG file"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                    <polyline points="14,2 14,8 20,8" />
                  </svg>
                  <div className="flex flex-col items-start leading-tight">
                    <span>Export as SVG</span>
                    <span className="text-micro text-gray-400">(selected shape)</span>
                  </div>
                </button>
                <button
                  onClick={handleCopySvgToClipboard}
                  disabled={isExporting || !selectedLayerIds || selectedLayerIds.length !== 1}
                  className="py-2.5 rounded-xl border border-gray-700 bg-surface-dark-4 text-xs font-bold text-gray-300 hover:bg-surface-dark-5 hover:border-gray-500 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Copy selected shape as SVG to clipboard"
                >
                  <Icons.Copy className="w-3.5 h-3.5" />
                  <div className="flex flex-col items-start leading-tight">
                    <span>Copy SVG</span>
                    <span className="text-micro text-gray-400">(to clipboard)</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDevMode(true)}
                  className="py-2.5 rounded-xl border border-gray-700 bg-surface-dark-4 text-xs font-bold text-gray-300 hover:bg-surface-dark-5 hover:border-gray-500 transition-all flex items-center justify-center gap-1.5"
                  title="Inspect CSS, Tailwind, React JSX, and Design Tokens"
                >
                  <Icons.Code className="w-3.5 h-3.5" />
                  <div className="flex flex-col items-start leading-tight">
                    <span>Code Handoff</span>
                    <span className="text-micro text-gray-400">(CSS / Tailwind)</span>
                  </div>
                </button>
              </div>

              {/* 1-Click App Icon & Launch Pack (.ZIP) */}
              <button
                type="button"
                data-testid="export-app-icon-pack-btn"
                onClick={() => void handleExportAppIconPack()}
                disabled={isExporting}
                className="w-full py-2.5 px-3.5 rounded-xl border border-brand-500/35 bg-brand-500/10 hover:bg-brand-500/20 text-xs font-bold text-white transition-all flex items-center justify-between gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Export 30-file ZIP: iOS Xcode AppIcon.appiconset, Android mipmaps & adaptive icon, multi-res favicon.ico, site.webmanifest & 1200x630 OG card"
              >
                <span className="flex items-center gap-2">
                  <Icons.Download className="w-3.5 h-3.5 text-brand-300" />
                  <span>1-Click App Icon & Launch Pack (.ZIP)</span>
                </span>
                <span className="text-micro font-mono text-brand-200">iOS | Android | ICO | OG</span>
              </button>
            </div>
          </div>

          {/* Pinned Action Footer (always visible without scrolling) */}
          <div className="px-8 py-4 border-t border-white/10 bg-surface-dark-2/95 backdrop-blur-xl shrink-0">
            {/* Dynamic File Size Estimator Badge */}
            <div className="flex items-center justify-between px-3.5 py-2 bg-surface-dark-4/70 border border-gray-700/60 rounded-xl text-xs shadow-inner">
              <span className="text-gray-300 font-semibold flex items-center gap-2">
                <Icons.Layers className="w-4 h-4 text-zinc-300" />
                Est. File Size:
              </span>
              <span className="font-extrabold text-white bg-white/10 border border-white/15 px-2.5 py-0.5 rounded-lg tracking-wide font-mono">
                ~{estimatedFileSize}
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 mt-3">
              {/* Copy to Clipboard (raster image formats only) */}
              {(format === 'png' || format === 'jpeg' || format === 'webp') && (
                <button
                  data-testid="copy-png-btn"
                  onClick={handleCopyToClipboard}
                  disabled={isCopying || isExporting}
                  className="flex-1 py-3 rounded-xl font-bold border border-gray-600 bg-surface-dark-4 hover:bg-surface-dark-5 hover:border-gray-500 text-gray-300 text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  title="Copy PNG to clipboard"
                >
                  {isCopying ? (
                    <div className="animate-spin w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full" />
                  ) : (
                    <Icons.Copy className="w-4 h-4" />
                  )}
                  <span>{isCopying ? 'Copying...' : 'Copy PNG'}</span>
                </button>
              )}

              {/* Native Web Share (Mobile WhatsApp / Instagram / Files) */}
              {canNativeShareFiles() && !batchMode && (format === 'png' || format === 'jpeg' || format === 'webp') && (
                <button
                  type="button"
                  data-testid="native-share-export-btn"
                  disabled={isExporting || isCopying}
                  onClick={async () => {
                    const shareFormat = format as 'png' | 'jpeg' | 'webp';
                    const ext = shareFormat === 'jpeg' ? 'jpg' : shareFormat;
                    let blob: Blob | null = null;
                    if (shareFormat === 'png' && onGetPngBlob) {
                      blob = await onGetPngBlob();
                    } else {
                      const preset = presets.find((p) => p.id === activePreset);
                      const dpiScale = dpi / 72;
                      const scale = exportScale * dpiScale;
                      const shareW = Math.round((preset?.width || currentSize.width || 1080) * scale);
                      const shareH = Math.round((preset?.height || currentSize.height || 1080) * scale);
                      blob = await exportDesignToImage(activeArtboard?.layers || [], {
                        width: shareW,
                        height: shareH,
                        format: shareFormat,
                        quality,
                        background: !(transparentBg && shareFormat === 'png'),
                        backgroundColor: activeArtboard?.backgroundColor || canvasBackgroundColor || '#ffffff',
                        artboardId: activeArtboard?.id,
                        baseWidth: activeArtboard?.width || currentSize.width,
                        baseHeight: activeArtboard?.height || currentSize.height,
                      });
                    }
                    if (!blob) {
                      addToast('Could not prepare image for sharing.', 'error');
                      return;
                    }
                    const res = await shareOrDownloadBlob(
                      blob,
                      `${filename.trim() || 'design'}.${ext}`,
                      projectTitle || 'Kreathief Design'
                    );
                    if (res.shared) {
                      addToast('Shared successfully.', 'success');
                    }
                  }}
                  className="py-3 px-4 min-h-[44px] rounded-xl font-bold border border-white/15 bg-white/5 hover:bg-white/10 text-gray-200 text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  title="Share directly to WhatsApp, Instagram, or Files"
                >
                  <Icons.Share className="w-4 h-4" />
                  <span>Share</span>
                </button>
              )}

              {/* Download */}
              <button
                data-testid="download-btn"
                onClick={batchMode && selectedArtboardIds.length > 0 ? handleBatchExport : handleExportClick}
                disabled={isExporting || isCopying || (batchMode && selectedArtboardIds.length === 0)}
                className={`flex-[2] py-3 rounded-xl font-bold shadow-sm transform transition-all flex flex-col items-center justify-center gap-1 ${isExporting ? 'bg-gray-800 text-white' : 'bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] active:scale-[0.98]'}`}
              >
                {isExporting ? (
                  <>
                    <div className="flex items-center gap-2">
                      <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
                      <span className="text-sm font-black uppercase tracking-widest text-white">{exportStage}</span>
                    </div>
                    <div className="w-48 h-1 bg-gray-700 rounded-full mt-2 overflow-hidden">
                      {exportProgress > 0 ? (
                        <div
                          className="h-full bg-[#FAFAFA] transition-all duration-300"
                          style={{ width: `${exportProgress}%` }}
                        />
                      ) : (
                        // No per-step progress available: show an indeterminate pulse instead of a fake full bar
                        <div className="h-full w-full bg-[#FAFAFA] animate-pulse opacity-60" />
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-[#0A0A0C]">
                      {batchMode
                        ? `Download All (${selectedArtboardIds.length})`
                        : (format === 'mp4' || format === 'webm') && aiVideoUpscale
                          ? `Download ${videoUpscaleTarget.toUpperCase()} ${format.toUpperCase()} (${formatCreditCost(videoUpscaleCost)})`
                          : `Download ${format.toUpperCase()}`}
                    </span>
                    <Icons.Download className="w-4 h-4 text-[#0A0A0C]" />
                  </div>
                )}
              </button>

              {/* Cancel (multi-artboard exports only) — sibling of Download so it stays clickable */}
              {isExporting && canCancel && (
                <button
                  data-testid="cancel-export-btn"
                  onClick={() => {
                    cancelExportRef.current = true;
                    setExportStage('Cancelling…');
                  }}
                  className="px-4 py-3 rounded-xl font-bold border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm transition-all"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {showDevMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <React.Suspense fallback={null}>
            <DevModeModal onClose={() => setShowDevMode(false)} />
          </React.Suspense>,
          document.body
        )}
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
