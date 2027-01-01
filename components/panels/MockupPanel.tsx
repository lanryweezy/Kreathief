const MOCKUP_INTENT_KEYWORDS = [
  'hoodie',
  'crewneck',
  'quarterzip',
  't-shirt',
  'tee',
  'shirt',
  'jacket',
  'beanie',
  'cap',
  'hat',
  'tote',
  'bag',
  'bottle',
  'can',
  'pouch',
  'box',
  'packaging',
  'mug',
  'cup',
  'tumbler',
  'poster',
  'billboard',
  'magazine',
  'vinyl',
  'iphone',
  'macbook',
  'ipad',
  'laptop',
  'phone',
  'card',
  'hangtag',
] as const;

export function resolveMockupSearchFromIntent(
  intent: string | null | undefined,
  hasMatches: (query: string) => boolean
): string {
  const trimmed = (intent || '').trim();
  if (!trimmed) {
    return '';
  }
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (trimmed.length <= 35 && wordCount <= 4 && hasMatches(trimmed)) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  for (const kw of MOCKUP_INTENT_KEYWORDS) {
    const pattern = new RegExp(`\\b${kw.replace(/-/g, '[-\\s]?')}s?\\b`, 'i');
    if (pattern.test(lower) && hasMatches(kw)) {
      return kw;
    }
  }
  return '';
}

import { generateNativeMockup } from '../../utils/nativeMockupExport';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Icons } from '../../constants';

import { MockupModal } from '../modals/MockupModal';
import { CornerHandles } from '../mockup/CornerHandles';
import { getErrorDetails } from '../../utils/errorMessages';
import {
  getMockupsByCategory,
  searchMockups,
  getMockupById,
  MockupPlacement,
} from '../../services/enhancedMockupsLibrary';
import { log } from '../../utils/log';
import { dynamicMockupsService } from '../../services/dynamicMockupsService';
import { CornerPoints } from '../../services/perspectiveTransform';

import { useStore } from '../../store/useStore';
import { v4 as uuidv4 } from '../../utils/uuid';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { MockupLibrary } from './MockupLibrary';
import { MockupControls } from './MockupControls';
import { ImageTo3dMeshSection } from './mockup/ImageTo3dMeshSection';
import { MockupProWorkflowsModal, type MockupProWorkflowModalKind } from './mockup/MockupProWorkflowsModal';
import { loadSimReady3DCatalog } from '../../services/simready3dCatalogService';
import {
  BRAND_KIT_10_PIECE_SLOTS,
  buildBatchSkuPackManifest,
  buildBrandKitColorwayPalette,
  buildSimReadyPackagingMockups,
  compose10PieceBrandKitBoard,
  deleteCustomMockupPreset,
  evaluatePrintPreflight,
  loadCustomMockupPresets,
  saveCustomMockupPreset,
  type BatchSkuItem,
  type CustomMockupPreset,
  type RenderedBrandKitPiece,
} from '../../utils/mockupProSuite';
import { compressProofImageForShare, createClientProofRecord } from '../../utils/mockupClientProof';
import type {
  ArtworkMaskShape,
  BackdropMode,
  FabricWashTexture,
  MockupCanvasAspect,
  PatternRepeatStyle,
  PrintFinish,
  SecondaryPrintZoneConfig,
  StudioGoboOverlay,
  StudioGradientId,
} from '../../workers/mockup.worker';
import {
  buildBrandHeroStyle,
  buildColorwayZipFilenames,
  buildSampleStudioEmblemDataUrl,
  buildShopifyMultiVariantPackManifest,
  buildSmartLookName,
  clampSecondaryZonePosition,
  composeColorwayContactSheet,
  composeManufacturerTechPack,
  composeProductLookbookGrid,
  deleteMockupLook,
  estimateArtworkLuminanceFromUrl,
  FLAGSHIP_PRODUCT_DROP_IDS,
  formatEstimatedPrintInches,
  getContextualMockupControls,
  getFramedProductBoundsPct,
  getNextStudioRecipe,
  hasLowInkContrast,
  loadMockupSessionState,
  loadRecentMockupIds,
  loadSavedMockupLooks,
  MOCKUP_LIGHTING_PRESETS,
  processArtworkFromUrl,
  recordRecentMockupId,
  resolveMockupDownloadFormat,
  saveMockupLook,
  saveMockupSessionState,
  SECONDARY_PRINT_ZONE_PRESETS,
  selectColorwayDropPalette,
  upsertSessionArtwork,
  type MockupExportFormat,
  type MockupLightingPreset,
  type MockupLightingPresetId,
  type MultiZoneComboPreset,
  type SavedMockupLook,
  type SessionArtworkItem,
} from '../../utils/mockupArtworkHelper';

const toHighResMockupUrl = (url: string, targetWidth = 2000): string => {
  if (!url || !url.includes('images.unsplash.com')) {
    return url;
  }
  return url.replace(/([?&])w=\d+/i, `$1w=${targetWidth}`).replace(/([?&])q=\d+/i, '$1q=95');
};

interface MockupPanelProps {
  onExportForMockup: () => Promise<string>;
  variant?: 'default' | 'full';
  onClose?: () => void;
}

export const MockupPanel: React.FC<MockupPanelProps> = ({ onExportForMockup, variant = 'default', onClose }) => {
  const addLayer = useStore((state) => state.addLayer);
  const canvasSize = useStore((state) => state.canvasSize);
  const addToast = useStore((state) => state.addToast);
  const artboards = useStore((state) => state.artboards);
  const activeArtboardId = useStore((state) => state.activeArtboardId);
  const setActiveArtboardId = useStore((state) => state.setActiveArtboardId);
  const canvasBackgroundColor = useStore((state) => state.canvasBackgroundColor);
  const brandKits = useStore((state) => state.brandKits);
  const activeBrandKitId = useStore((state) => state.activeBrandKitId);

  const activeBrandKit = useMemo(
    () => brandKits.find((k) => k.id === activeBrandKitId) || brandKits[0],
    [brandKits, activeBrandKitId]
  );

  const activeBrandColors = useMemo(() => {
    return (activeBrandKit?.colors || []).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 12);
  }, [activeBrandKit]);

  const activeBrandLogoUrl = useMemo(() => {
    return activeBrandKit?.primaryLogo || activeBrandKit?.logos?.[0] || activeBrandKit?.secondaryLogo || '';
  }, [activeBrandKit]);

  const onAddToCanvas = (src: string, customName?: string, aspect = 1) => {
    const maxDim = 540;
    const w = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
    const h = aspect >= 1 ? Math.round(maxDim / Math.max(0.2, aspect)) : maxDim;
    addLayer({
      id: uuidv4(),
      type: 'image',
      name: customName || `${currentMockup?.name || 'Studio'} Mockup`,
      src,
      x: Math.round(canvasSize.width / 2 - w / 2),
      y: Math.round(canvasSize.height / 2 - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
      blendMode: 'normal',
      filters: {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        grayscale: 0,
        blur: 0,
        sepia: 0,
        hueRotate: 0,
        vignette: 0,
        opacity: 1,
      },
      skewX: 0,
      skewY: 0,
    });
  };
  const initialSessionRef = useRef(loadMockupSessionState());
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeTab, setActiveTab] = useState<'placement' | 'effects' | 'presets'>('placement');
  const [activeMockupId, setActiveMockupId] = useState<string>(
    () => initialSessionRef.current.activeMockupId || 'streetwear_hoodie_flatlay'
  );
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [generatedPreview, setGeneratedPreview] = useState<string | null>(null);
  const previewBlobUrlRef = useRef<string | null>(null);
  const previousBlobUrlRef = useRef<string | null>(null);

  const updatePreviewImage = useCallback((url: string | null) => {
    if (
      previewBlobUrlRef.current &&
      previewBlobUrlRef.current !== url &&
      previewBlobUrlRef.current.startsWith('blob:')
    ) {
      URL.revokeObjectURL(previewBlobUrlRef.current);
    }
    previewBlobUrlRef.current = url;
    setPreviewImage(url);
  }, []);

  const updateGeneratedPreview = useCallback((url: string | null) => {
    if (
      previousBlobUrlRef.current &&
      previousBlobUrlRef.current !== url &&
      previousBlobUrlRef.current.startsWith('blob:')
    ) {
      URL.revokeObjectURL(previousBlobUrlRef.current);
    }
    previousBlobUrlRef.current = url;
    setGeneratedPreview(url);
  }, []);
  const [isGenerating, setIsGenerating] = useState(false);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const workerRef = useRef<Worker | null>(null);
  const workerQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    const cache = imageCacheRef.current;
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      if (previousBlobUrlRef.current && previousBlobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(previousBlobUrlRef.current);
        previousBlobUrlRef.current = null;
      }
      if (previewBlobUrlRef.current && previewBlobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(previewBlobUrlRef.current);
        previewBlobUrlRef.current = null;
      }
      cache.clear();
    };
  }, []);
  const [isLive, setIsLive] = useState(false);
  const [isProGenerating, setIsProGenerating] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [useCornerPinning, setUseCornerPinning] = useState(false);
  const [cornerPoints, setCornerPoints] = useState<CornerPoints | null>(null);
  const [curve, setCurve] = useState(0);
  const [perspectivePreset, setPerspectivePreset] = useState<'flat' | 'angled' | 'curved'>('flat');
  const [previewContainerSize, setPreviewContainerSize] = useState({ width: 800, height: 600 });
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const [customMockup, setCustomMockup] = useState<string | null>(null);
  const [customArtworkRaw, setCustomArtworkRaw] = useState<string | null>(null);
  const [customArtworkName, setCustomArtworkName] = useState<string>('');
  const [sessionArtworks, setSessionArtworks] = useState<SessionArtworkItem[]>([]);
  const recipeIndexRef = useRef(0);
  const [knockOutWhiteBg, setKnockOutWhiteBg] = useState(false);
  const [invertArtworkInk, setInvertArtworkInk] = useState(false);
  const [artworkTintColor, setArtworkTintColor] = useState<string>(
    () => initialSessionRef.current.artworkTintColor || ''
  );
  const [processedCustomArtwork, setProcessedCustomArtwork] = useState<string | null>(null);
  const [activeLightingPreset, setActiveLightingPreset] = useState<MockupLightingPresetId | null>(() =>
    initialSessionRef.current.lightingPreset !== undefined ? initialSessionRef.current.lightingPreset : 'softbox'
  );
  const [isDraggingArtwork, setIsDraggingArtwork] = useState(false);
  const [isGeneratingColorwayDrop, setIsGeneratingColorwayDrop] = useState(false);
  const [isGeneratingProductGrid, setIsGeneratingProductGrid] = useState(false);
  const [isExportingStorefrontZip, setIsExportingStorefrontZip] = useState(false);
  const [isExportingColorwayZip, setIsExportingColorwayZip] = useState(false);
  const [isExportingTechPack, setIsExportingTechPack] = useState(false);
  const [isExportingTurntable, setIsExportingTurntable] = useState(false);
  const [turntableAspect, setTurntableAspect] = useState<'9:16' | '1:1' | '4:5'>('9:16');
  const [activeProModal, setActiveProModal] = useState<MockupProWorkflowModalKind>(null);
  const [simReadyPackagingMockups, setSimReadyPackagingMockups] = useState<
    ReturnType<typeof buildSimReadyPackagingMockups>
  >([]);
  const [artworkNaturalDims, setArtworkNaturalDims] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [isGenerating10Kit, setIsGenerating10Kit] = useState(false);
  const [brandKit10Progress, setBrandKit10Progress] = useState({ current: 0, total: 10, label: '' });
  const [brandKit10Pieces, setBrandKit10Pieces] = useState<RenderedBrandKitPiece[]>([]);
  const [batchSkus, setBatchSkus] = useState<BatchSkuItem[]>([]);
  const [isExportingBatchSku, setIsExportingBatchSku] = useState(false);
  const [batchSkuProgress, setBatchSkuProgress] = useState({ current: 0, total: 0, label: '' });
  const [isCreatingClientProof, setIsCreatingClientProof] = useState(false);
  const [generatedProofUrl, setGeneratedProofUrl] = useState('');
  const [customPresets, setCustomPresets] = useState<CustomMockupPreset[]>(() => loadCustomMockupPresets());
  const [cameraTilt, setCameraTilt] = useState<{ rotateX: number; rotateY: number; enabled: boolean }>({
    rotateX: 0,
    rotateY: 0,
    enabled: false,
  });
  const [secondaryPrintZone, setSecondaryPrintZone] = useState<SecondaryPrintZoneConfig>({
    enabled: false,
    zoneId: 'right_sleeve',
    top: 64,
    left: 70,
    width: 10,
    rotate: -14,
    opacity: 0.92,
    finish: 'auto',
  });
  const [secondaryArtworkSrc, setSecondaryArtworkSrc] = useState<string | null>(null);
  const [isResizingDirect, setIsResizingDirect] = useState(false);
  const [isRotatingDirect, setIsRotatingDirect] = useState(false);
  const [isDraggingPlacement, setIsDraggingPlacement] = useState(false);
  const [isNudgingKeyboard, setIsNudgingKeyboard] = useState(false);
  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isDraggingSecondary, setIsDraggingSecondary] = useState(false);
  const [isResizingSecondary, setIsResizingSecondary] = useState(false);

  const flashKeyboardNudgeHud = useCallback(() => {
    setIsNudgingKeyboard(true);
    if (nudgeTimerRef.current) {
      clearTimeout(nudgeTimerRef.current);
    }
    nudgeTimerRef.current = setTimeout(() => {
      setIsNudgingKeyboard(false);
    }, 900);
  }, []);

  useEffect(() => {
    return () => {
      if (nudgeTimerRef.current) {
        clearTimeout(nudgeTimerRef.current);
      }
    };
  }, []);
  const [artworkMeanLuminance, setArtworkMeanLuminance] = useState<number | null>(null);
  const [mobileStudioPane, setMobileStudioPane] = useState<'preview' | 'products' | 'style'>('preview');
  const [isMacroZoom, setIsMacroZoom] = useState(false);
  const [isPeekingOriginal, setIsPeekingOriginal] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const shortcutsPopoverRef = useRef<HTMLDivElement>(null);
  const stageLogoUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!showShortcutsHelp) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowShortcutsHelp(false);
      }
    };
    const onOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        shortcutsPopoverRef.current &&
        !shortcutsPopoverRef.current.contains(target) &&
        !target?.closest('[data-testid="mockup-shortcuts-btn"]')
      ) {
        setShowShortcutsHelp(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onOutside);
    };
  }, [showShortcutsHelp]);
  const [savedLooks, setSavedLooks] = useState<SavedMockupLook[]>(() => loadSavedMockupLooks());
  const [recentMockupIds, setRecentMockupIds] = useState<string[]>(() => loadRecentMockupIds());
  const placementHistoryRef = useRef<MockupPlacement[]>([]);
  const placementRedoRef = useRef<MockupPlacement[]>([]);
  const placementByMockupRef = useRef<Record<string, MockupPlacement>>({});
  const isHydratingMockupRef = useRef(false);
  const [canUndoPlacement, setCanUndoPlacement] = useState(false);

  const pushPlacementUndo = useCallback((snapshot: MockupPlacement) => {
    placementHistoryRef.current = [...placementHistoryRef.current.slice(-19), { ...snapshot }];
    placementRedoRef.current = [];
    setCanUndoPlacement(true);
  }, []);

  const handleUndoPlacement = useCallback(() => {
    const hist = placementHistoryRef.current;
    if (hist.length === 0) {
      return;
    }
    const prev = hist[hist.length - 1];
    placementHistoryRef.current = hist.slice(0, -1);
    setCanUndoPlacement(placementHistoryRef.current.length > 0);
    setPlacement((cur) => {
      placementRedoRef.current = [...placementRedoRef.current.slice(-19), { ...cur }];
      return prev;
    });
  }, []);

  const handleRedoPlacement = useCallback(() => {
    const redo = placementRedoRef.current;
    if (redo.length === 0) {
      return;
    }
    const next = redo[redo.length - 1];
    placementRedoRef.current = redo.slice(0, -1);
    setPlacement((cur) => {
      placementHistoryRef.current = [...placementHistoryRef.current.slice(-19), { ...cur }];
      setCanUndoPlacement(true);
      return next;
    });
  }, []);

  // Revoke the custom mockup blob URL when it's replaced or on unmount
  useEffect(() => {
    return () => {
      if (customMockup && customMockup.startsWith('blob:')) {
        URL.revokeObjectURL(customMockup);
      }
    };
  }, [customMockup]);

  const [showComparison, setShowComparison] = useState(false);
  const [comparisonPosition, setComparisonPosition] = useState(50);
  const [show3dMeshStudio, setShow3dMeshStudio] = useState(false);

  // Global Escape quick-exit for 3D Studio, Compare wipe, Macro 2x, and Corner Pinning
  useEffect(() => {
    if (!show3dMeshStudio && !showComparison && !isMacroZoom && !useCornerPinning) {
      return;
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') {
        return;
      }
      if (show3dMeshStudio) {
        setShow3dMeshStudio(false);
      } else if (showComparison) {
        setShowComparison(false);
      } else if (isMacroZoom) {
        setIsMacroZoom(false);
      } else if (useCornerPinning) {
        setUseCornerPinning(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [show3dMeshStudio, showComparison, isMacroZoom, useCornerPinning]);

  const [batchMode, setBatchMode] = useState(false);
  const [selectedMockupIds, setSelectedMockupIds] = useState<string[]>([]);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, name: '' });

  const [favoriteMockups, setFavoriteMockups] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('kreathief_mockup_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const [vecteezyResults] = useState<{ id: string; preview_url: string; thumbnail_url?: string; title?: string }[]>([]);
  const [isSearchingVecteezy] = useState(false);

  const [suggestedMockups, setSuggestedMockups] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const storeActiveTab = useStore((state) => state.activeTab);
  const globalIntent = useStore((state) => state.agentIntent);
  const lastSyncedIntentRef = useRef<string>('');
  useEffect(() => {
    if (storeActiveTab !== 'MOCKUP' || !globalIntent || globalIntent === lastSyncedIntentRef.current) {
      return;
    }
    lastSyncedIntentRef.current = globalIntent;
    const resolved = resolveMockupSearchFromIntent(globalIntent, (q) => searchMockups(q).length > 0);
    if (resolved && resolved !== searchQuery) {
      setSearchQuery(resolved);
    }
  }, [storeActiveTab, globalIntent]);
  const APP_STORE_PRESETS = {
    'Streetwear Drop': [
      'streetwear_hoodie_flatlay',
      'streetwear_quarterzip_flatlay',
      'streetwear_crewneck_flatlay',
      'boxy_tee_front',
    ],
    'Brand Unboxing': ['box', 'shipping_box', 'eco_paper_bag', 'streetwear_hangtag_macro'],
    'Studio Tech': ['iphone', 'ipad', 'macbook'],
    'Editorial Print': ['poster_frame', 'business_card', 'magazine', 'vinyl_record_12inch'],
  };

  const [isDetecting, setIsDetecting] = useState(false);
  const [detectedSurfaceInfo, setDetectedSurfaceInfo] = useState<{
    surfaceName: string;
    substrateType: string;
    lightingDirection: string;
  } | null>(null);

  const handleAutoDetect = async (srcOverride?: string) => {
    setIsDetecting(true);
    try {
      const bgImageSrc = srcOverride || customMockup || currentMockup?.bg;
      if (!bgImageSrc) {
        return;
      }

      const { detectSmartSurfaceFromPhoto } = await import('../../services/mockupSceneDirector');
      const detected = await detectSmartSurfaceFromPhoto(bgImageSrc);

      const newPlacement: MockupPlacement = {
        top: detected.placement.top,
        left: detected.placement.left,
        width: detected.placement.width,
        rotate: detected.placement.rotate,
        skewX: detected.placement.skewX,
        skewY: detected.placement.skewY,
        opacity: 0.92,
        blendMode: detected.substrateType === 'device' ? 'source-over' : 'multiply',
      };

      setPlacement(newPlacement);
      setPrintFinish(detected.recommendedFinish);
      setUseCylindricalWrap(detected.substrateType === 'cylindrical');
      setDisplacementIntensity(detected.substrateType === 'fabric' ? 14 : 4);
      setDetectedSurfaceInfo({
        surfaceName: detected.surfaceName,
        substrateType: detected.substrateType,
        lightingDirection: detected.lightingDirection,
      });

      if (detected.lightingDirection === 'backlit') {
        setLightingBrightness(96);
        setLightingContrast(108);
      } else if (detected.lightingDirection === 'top-left' || detected.lightingDirection === 'top-right') {
        setLightingBrightness(102);
        setLightingContrast(104);
      }

      if (detected.normalizedCorners && previewContainerSize.width > 0) {
        const W = previewContainerSize.width;
        const H = previewContainerSize.height;
        setCornerPoints({
          topLeft: { x: detected.normalizedCorners.topLeft.x * W, y: detected.normalizedCorners.topLeft.y * H },
          topRight: { x: detected.normalizedCorners.topRight.x * W, y: detected.normalizedCorners.topRight.y * H },
          bottomLeft: {
            x: detected.normalizedCorners.bottomLeft.x * W,
            y: detected.normalizedCorners.bottomLeft.y * H,
          },
          bottomRight: {
            x: detected.normalizedCorners.bottomRight.x * W,
            y: detected.normalizedCorners.bottomRight.y * H,
          },
        });
      }

      addToast(
        `Detected ${detected.surfaceName} (${detected.substrateType}, ${detected.lightingDirection} light)`,
        'success'
      );
    } catch (error) {
      log.error('[MockupPanel] Auto-detect failed', error);
      const details = getErrorDetails(error);
      addToast(`Auto-detect failed: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsDetecting(false);
    }
  };

  const loadCustomMockupFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        const uploadedSrc = ev.target.result as string;
        setCustomMockup(uploadedSrc);
        setActiveMockupId('custom');
        addToast('Custom photo uploaded — running 1-click Smart-Surface Detection...', 'info');
        void handleAutoDetect(uploadedSrc);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadMockup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadCustomMockupFile(file);
    }
  };

  const handleGenerateAIScene = async (promptOverride?: string) => {
    const promptToUse = (promptOverride || aiScenePrompt).trim();
    if (!promptToUse || !generatedPreview || isGeneratingAIScene) {
      return;
    }
    setIsGeneratingAIScene(true);
    try {
      const { generateLogoSafeAIScene } = await import('../../services/mockupSceneDirector');
      const resultUrl = await generateLogoSafeAIScene(
        generatedPreview,
        { top: placement.top, left: placement.left, width: placement.width },
        promptToUse
      );
      if (isMountedRef.current && resultUrl) {
        setAiSceneResult(resultUrl);
        addToast('AI Scene generated with pixel-locked logo protection.', 'success');
      }
    } catch (err) {
      log.error('[MockupPanel] AI Scene Director failed', err);
      const details = getErrorDetails(err);
      addToast(`AI Scene Director: ${details.message}`, 'error');
    } finally {
      if (isMountedRef.current) {
        setIsGeneratingAIScene(false);
      }
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('kreathief_mockup_favorites', JSON.stringify(favoriteMockups));
    } catch (e) {
      log.error('[MockupPanel] Failed to save favorites to localStorage', e);
    }
  }, [favoriteMockups]);

  const toggleFavorite = (mockupId: string) => {
    setFavoriteMockups((prev) =>
      prev.includes(mockupId) ? prev.filter((id) => id !== mockupId) : [...prev, mockupId]
    );
  };

  const suggestMockups = async () => {
    setIsAnalyzing(true);
    try {
      const designUrl = effectiveArtworkImage || (await captureDesign());
      if (!designUrl) {
        return;
      }

      const img = new Image();
      img.src = designUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Image failed to load'));
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const designAspect = canvas.width / Math.max(1, canvas.height);
      const cornerAlpha = ctx.getImageData(0, 0, 1, 1).data[3];
      const isTransparentGraphic = cornerAlpha < 240;

      // Score mockups by design transparency (die-cut graphic -> Streetwear/Apparel/Packaging; full-bleed -> Print/Digital/Outdoor)
      // and aspect ratio compatibility while ensuring category diversity
      const scored = mockups.map((m) => {
        let score = 0;
        if (isTransparentGraphic) {
          if (m.category === 'Streetwear' || m.category === 'Apparel') {
            score += 40;
          } else if (m.category === 'Packaging' || m.category === 'Sustainable Packaging') {
            score += 30;
          }
        } else {
          if (m.category === 'Print' || m.category === 'Outdoor') {
            score += 35;
          } else if (m.category === 'Digital' || m.category === '3D Clay Devices') {
            score += 30;
          } else if (m.category === 'Streetwear') {
            score += 25;
          }
        }
        if (designAspect > 1.35 && (m.id.includes('macbook') || m.id.includes('card') || m.id.includes('box'))) {
          score += 20;
        } else if (
          designAspect < 0.85 &&
          (m.id.includes('iphone') || m.id.includes('poster') || m.id.includes('can'))
        ) {
          score += 20;
        } else if (
          designAspect >= 0.85 &&
          designAspect <= 1.35 &&
          (m.substrateType === 'fabric' || m.id.includes('vinyl'))
        ) {
          score += 20;
        }
        return { id: m.id, category: m.category, score };
      });

      scored.sort((a, b) => b.score - a.score);
      const suggestions = scored.slice(0, 6).map((s) => s.id);

      setSuggestedMockups(suggestions);
      addToast(`Curated ${suggestions.length} studio mockups tailored to your artwork.`, 'success');
    } catch (error) {
      log.error('[MockupPanel] Suggestion failed', error);
      const details = getErrorDetails(error);
      addToast(`Could not analyze design: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleBatchMode = () => {
    setBatchMode(!batchMode);
    setSelectedMockupIds([]);
  };

  const toggleMockupSelection = (mockupId: string) => {
    setSelectedMockupIds((prev) =>
      prev.includes(mockupId) ? prev.filter((id) => id !== mockupId) : [...prev, mockupId]
    );
  };

  const generateBatchMockups = async (mode: 'canvas' | 'download' = 'canvas') => {
    if (selectedMockupIds.length === 0) {
      return;
    }

    setIsBatchGenerating(true);
    let generatedCount = 0;
    setBatchProgress({ current: 0, total: selectedMockupIds.length, name: '' });
    addToast(`${mode === 'download' ? 'Downloading' : 'Generating'} ${selectedMockupIds.length} mockups...`, 'info');

    try {
      const designUrl = effectiveArtworkImage || (await captureDesign());
      if (!designUrl) {
        throw new Error('Failed to capture design');
      }

      const useBatchZip = mode === 'download' && selectedMockupIds.length >= 2;
      const batchZip = useBatchZip ? new (await import('jszip')).default() : null;

      for (let i = 0; i < selectedMockupIds.length; i++) {
        const mockupId = selectedMockupIds[i];
        const mockup = getMockupById(mockupId);
        if (!mockup) {
          continue;
        }

        setBatchProgress({ current: i + 1, total: selectedMockupIds.length, name: mockup.name });

        const hdBgUrl = toHighResMockupUrl(
          mockup.bg,
          useBatchZip ? Math.min(exportResolution, 1800) : exportResolution
        );
        const batchFmt = resolveMockupDownloadFormat(exportFormat, backdropMode, false);
        const blobUrl = await generateComposite(
          hdBgUrl,
          mockup.defaultPlacement,
          mockup.substrateType,
          undefined,
          undefined,
          useBatchZip ? Math.min(exportResolution, 1800) : exportResolution,
          undefined,
          mode === 'download' ? batchFmt : 'jpg'
        );
        if (!blobUrl) {
          continue;
        }

        if (mode === 'download') {
          const ext = batchFmt;
          const cleanName = mockup.name
            .split('—')[0]
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
          if (batchZip) {
            const blob = await fetch(blobUrl).then((r) => r.blob());
            batchZip.file(`${String(i + 1).padStart(2, '0')}-${cleanName || 'mockup'}-hd.${ext}`, blob);
            if (blobUrl.startsWith('blob:')) {
              URL.revokeObjectURL(blobUrl);
            }
          } else {
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = `${cleanName || 'mockup'}-hd.${ext}`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
          }
          generatedCount++;
          continue;
        }

        // Convert worker blob URL to data URL for persistent canvas layer storage
        const blob = await fetch(blobUrl).then((r) => r.blob());
        URL.revokeObjectURL(blobUrl);
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 1000 });
          img.onerror = () => resolve({ w: 1000, h: 1000 });
          img.src = dataUrl;
        });
        const aspect = dims.w / Math.max(1, dims.h);
        const maxDim = 500;
        const layerW = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
        const layerH = aspect >= 1 ? Math.round(maxDim / Math.max(0.2, aspect)) : maxDim;
        addLayer({
          id: uuidv4(),
          type: 'image',
          name: `${mockup.name} Mockup`,
          src: dataUrl,
          x: 50 + generatedCount * (layerW + 24),
          y: 50,
          width: layerW,
          height: layerH,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          flipX: false,
          flipY: false,
          blendMode: 'normal',
          filters: {
            brightness: 100,
            contrast: 100,
            saturation: 100,
            blur: 0,
            opacity: 1,
            grayscale: 0,
            sepia: 0,
            hueRotate: 0,
            vignette: 0,
          },
        });
        generatedCount++;
      }

      if (batchZip && generatedCount > 0) {
        const zipBlob = await batchZip.generateAsync({ type: 'blob' });
        const dlUrl = URL.createObjectURL(zipBlob);
        const link = document.createElement('a');
        link.href = dlUrl;
        link.download = `kreathief-batch-${generatedCount}-mockups.zip`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
      }

      addToast(
        mode === 'download' && batchZip
          ? `Downloaded ${generatedCount}-mockup HD ZIP pack (0 credits)!`
          : `${mode === 'download' ? 'Downloaded' : 'Added'} ${generatedCount} HD mockup${generatedCount === 1 ? '' : 's'}!`,
        'success'
      );
      setBatchMode(false);
      setSelectedMockupIds([]);
    } catch (error) {
      log.error('[MockupPanel] Batch generation failed', error);
      const details = getErrorDetails(error);
      addToast(`Batch generation failed: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  const generatePreset = async (presetName: string) => {
    const mockupIds = APP_STORE_PRESETS[presetName as keyof typeof APP_STORE_PRESETS];
    if (!mockupIds) {
      return;
    }

    setSelectedMockupIds(mockupIds);
    addToast(`Selected ${mockupIds.length} mockups for ${presetName}`, 'success');
    setBatchMode(true);
  };

  const [placement, setPlacement] = useState<MockupPlacement>({
    top: 30,
    left: 30,
    width: 40,
    rotate: 0,
    skewX: 0,
    skewY: 0,
    opacity: 0.9,
    blendMode: 'multiply',
    useCornerPinning: false,
    curve: 0,
  });

  const [shadowIntensity, setShadowIntensity] = useState(1);
  const [reflectionIntensity, setReflectionIntensity] = useState(0);
  const [lightingContrast, setLightingContrast] = useState(100);
  const [lightingBrightness, setLightingBrightness] = useState(100);
  const [substrateColor, setSubstrateColor] = useState<string>(() => initialSessionRef.current.substrateColor || '');
  const [backdropMode, setBackdropMode] = useState<BackdropMode>(
    () => initialSessionRef.current.backdropMode || 'original'
  );
  const [customBackdropColor, setCustomBackdropColor] = useState<string>(
    () => initialSessionRef.current.customBackdropColor || '#E9D8C8'
  );
  const [gradientPreset, setGradientPreset] = useState<StudioGradientId>(
    () => initialSessionRef.current.gradientPreset || 'sunset'
  );
  const [canvasAspect, setCanvasAspect] = useState<MockupCanvasAspect>(
    () => initialSessionRef.current.canvasAspect || '1:1'
  );
  const [goboOverlay, setGoboOverlay] = useState<StudioGoboOverlay>(
    () => initialSessionRef.current.goboOverlay || 'none'
  );
  const [fabricWash, setFabricWash] = useState<FabricWashTexture>(
    () => initialSessionRef.current.fabricWash || 'clean'
  );
  const [proofWatermarkEnabled, setProofWatermarkEnabled] = useState(false);
  const [proofWatermarkText, setProofWatermarkText] = useState('');
  const [allOverPattern, setAllOverPattern] = useState(false);
  const [patternRepeatStyle, setPatternRepeatStyle] = useState<PatternRepeatStyle>('brick');
  const [artworkMaskShape, setArtworkMaskShape] = useState<ArtworkMaskShape>('none');
  const [printFinish, setPrintFinish] = useState<PrintFinish>(
    () => (initialSessionRef.current.printFinish as PrintFinish) || 'auto'
  );
  const [displacementIntensity, setDisplacementIntensity] = useState<number>(10);
  const [useCylindricalWrap, setUseCylindricalWrap] = useState<boolean>(false);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [isDownloadingHD, setIsDownloadingHD] = useState(false);
  const [exportFormat, setExportFormat] = useState<MockupExportFormat>(
    () => initialSessionRef.current.exportFormat || 'jpg'
  );
  const [exportResolution, setExportResolution] = useState<1200 | 2400>(
    () => initialSessionRef.current.exportResolution || 2400
  );
  const [aiScenePrompt, setAiScenePrompt] = useState('');
  const [isGeneratingAIScene, setIsGeneratingAIScene] = useState(false);
  const [aiSceneResult, setAiSceneResult] = useState<string | null>(null);

  // Auto-save active studio session state so browser refreshes never lose studio configuration
  useEffect(() => {
    saveMockupSessionState({
      activeMockupId: activeMockupId === 'custom' ? 'streetwear_hoodie_flatlay' : activeMockupId,
      backdropMode,
      customBackdropColor,
      gradientPreset,
      canvasAspect,
      goboOverlay,
      fabricWash,
      printFinish,
      substrateColor,
      artworkTintColor,
      lightingPreset: activeLightingPreset,
      exportFormat,
      exportResolution,
    });
  }, [
    activeMockupId,
    backdropMode,
    customBackdropColor,
    gradientPreset,
    canvasAspect,
    goboOverlay,
    fabricWash,
    printFinish,
    substrateColor,
    artworkTintColor,
    activeLightingPreset,
    exportFormat,
    exportResolution,
  ]);

  const liveIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Load extra UV-wrapped packaging blanks from NVIDIA SimReady catalog lazily
  useEffect(() => {
    let mounted = true;
    loadSimReady3DCatalog()
      .then((catalog) => {
        if (mounted && catalog?.objects?.length) {
          setSimReadyPackagingMockups(buildSimReadyPackagingMockups(catalog.objects, 12));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const mockups = useMemo(() => {
    const mergeSimReady = (base: ReturnType<typeof getMockupsByCategory>) => {
      if (simReadyPackagingMockups.length === 0) {
        return base;
      }
      const seen = new Set(base.map((m) => m.id));
      const extras = simReadyPackagingMockups.filter((m) => !seen.has(m.id));
      return [...base, ...extras];
    };
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const extraMatches = simReadyPackagingMockups.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.tags || []).some((t) => t.toLowerCase().includes(q)) ||
          m.category.toLowerCase().includes(q)
      );
      const base = searchMockups(searchQuery);
      const seen = new Set(base.map((m) => m.id));
      return [...base, ...extraMatches.filter((m) => !seen.has(m.id))];
    }
    if (activeCategory === 'Recent') {
      const all = mergeSimReady(getMockupsByCategory('All'));
      const byId = new Map(all.map((m) => [m.id, m]));
      return recentMockupIds.map((id) => byId.get(id)).filter((m): m is NonNullable<typeof m> => Boolean(m));
    }
    if (activeCategory === 'All' || activeCategory === 'SimReady 3D Packaging') {
      return mergeSimReady(getMockupsByCategory(activeCategory));
    }
    return getMockupsByCategory(activeCategory);
  }, [activeCategory, searchQuery, recentMockupIds, simReadyPackagingMockups]);

  const filteredMockups = useMemo(() => {
    // Bolt Optimization: Replace O(N*M) double-array traversal (.filter().includes())
    // with an O(N) single-pass loop utilizing O(1) Set lookups.
    let result = mockups;

    if (showFavoritesOnly) {
      const favoriteSet = new Set(favoriteMockups);
      result = result.filter((m) => favoriteSet.has(m.id));
    }

    if (suggestedMockups.length > 0 && !showFavoritesOnly) {
      const suggestedSet = new Set(suggestedMockups);
      const suggested = [];
      const others = [];

      for (let i = 0; i < result.length; i++) {
        const m = result[i];
        if (suggestedSet.has(m.id)) {
          suggested.push(m);
        } else {
          others.push(m);
        }
      }
      result = [...suggested, ...others];
    }

    return result;
  }, [mockups, favoriteMockups, suggestedMockups, showFavoritesOnly]);

  const currentMockup = useMemo(() => {
    if (activeMockupId === 'custom' && customMockup) {
      return {
        id: 'custom',
        name: 'Custom Upload',
        category: 'Custom',
        bg: customMockup,
        defaultPlacement: {
          top: 30,
          left: 30,
          width: 40,
          rotate: 0,
          skewX: 0,
          skewY: 0,
          opacity: 0.9,
          blendMode: 'multiply' as const,
        },
        tags: ['custom', 'upload'],
      };
    }
    const vecteezyMatch = vecteezyResults.find((v) => v.id === activeMockupId);
    if (vecteezyMatch) {
      return {
        id: vecteezyMatch.id,
        name: vecteezyMatch.title,
        category: 'Vecteezy',
        bg: vecteezyMatch.preview_url,
        defaultPlacement: {
          top: 30,
          left: 30,
          width: 40,
          rotate: 0,
          skewX: 0,
          skewY: 0,
          opacity: 0.9,
          blendMode: 'multiply' as const,
        },
        tags: ['vecteezy'],
      };
    }
    return getMockupById(activeMockupId) || mockups.find((m) => m.id === activeMockupId) || mockups[0];
  }, [activeMockupId, mockups, customMockup, vecteezyResults]);

  useEffect(() => {
    if (currentMockup) {
      setAiSceneResult(null);
      if (currentMockup.id !== 'custom') {
        setDetectedSurfaceInfo(null);
      }
      isHydratingMockupRef.current = true;
      const remembered = placementByMockupRef.current[currentMockup.id];
      const nextPlace: MockupPlacement = remembered
        ? { ...remembered }
        : (currentMockup.defaultPlacement as MockupPlacement);
      setPlacement(nextPlace);
      if (
        nextPlace.useCornerPinning &&
        nextPlace.cornerTopLeft &&
        nextPlace.cornerTopRight &&
        nextPlace.cornerBottomLeft &&
        nextPlace.cornerBottomRight
      ) {
        setUseCornerPinning(true);
        setCornerPoints({
          topLeft: nextPlace.cornerTopLeft,
          topRight: nextPlace.cornerTopRight,
          bottomLeft: nextPlace.cornerBottomLeft,
          bottomRight: nextPlace.cornerBottomRight,
        });
        setPerspectivePreset('angled');
      } else {
        setUseCornerPinning(false);
        setCornerPoints(null);
        setPerspectivePreset(nextPlace.curve ? 'curved' : 'flat');
      }
      setCurve(nextPlace.curve || 0);
      const def = currentMockup as {
        displacementIntensity?: number;
        substrateType?: string;
        supportsRecolor?: boolean;
      };
      setDisplacementIntensity(def.displacementIntensity ?? (def.substrateType === 'fabric' ? 12 : 4));
      setUseCylindricalWrap(def.substrateType === 'cylindrical');
      // Smart substrate transition: never carry apparel dye, fabric wash, or unsupported textile finishes onto devices/glass
      if (def.supportsRecolor === false || def.substrateType === 'device' || def.substrateType === 'glass') {
        setSubstrateColor('');
      }
      const nextControls = getContextualMockupControls(def.substrateType);
      if (!nextControls.showFabricWash) {
        setFabricWash('clean');
      }
      if (!nextControls.showAllOverPattern) {
        setAllOverPattern(false);
      }
      setPrintFinish((cur) => (nextControls.finishOrder.includes(cur) ? cur : 'auto'));
    }
  }, [currentMockup]);

  // Persist user's per-product placement adjustments in-session so switching products never loses alignment
  useEffect(() => {
    if (!currentMockup?.id) {
      return;
    }
    if (isHydratingMockupRef.current) {
      isHydratingMockupRef.current = false;
      return;
    }
    placementByMockupRef.current[currentMockup.id] = { ...placement };
  }, [placement, currentMockup?.id]);

  const handleCornerChange = useCallback(
    (corner: keyof CornerPoints, point: { x: number; y: number }) => {
      if (cornerPoints) {
        setCornerPoints({
          ...cornerPoints,
          [corner]: point,
        });
      }
    },
    [cornerPoints]
  );

  useEffect(() => {
    const updateContainerSize = () => {
      if (previewContainerRef.current) {
        const rect = previewContainerRef.current.getBoundingClientRect();
        setPreviewContainerSize({
          width: rect.width,
          height: rect.height,
        });
      }
    };

    updateContainerSize();
    window.addEventListener('resize', updateContainerSize);
    return () => window.removeEventListener('resize', updateContainerSize);
  }, []);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopLive();
    };
  }, []);

  const captureDesign = async () => {
    try {
      const url = await onExportForMockup();
      if (url) {
        if (isMountedRef.current) {
          updatePreviewImage(url);
        } else if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      }
      return url;
    } catch (e) {
      log.error('[MockupPanel] Failed to capture design for mockup', e);
      return null;
    }
  };

  const hasCapturedInitialRef = useRef(false);
  useEffect(() => {
    const delay = hasCapturedInitialRef.current ? 350 : 0;
    hasCapturedInitialRef.current = true;
    const timer = setTimeout(() => {
      captureDesign();
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [artboards, canvasBackgroundColor]);

  const stopLive = () => {
    if (liveIntervalRef.current) {
      clearInterval(liveIntervalRef.current);
      liveIntervalRef.current = null;
    }
  };

  useEffect(() => {
    if (isLive) {
      captureDesign();
      liveIntervalRef.current = setInterval(captureDesign, 2000);
    } else {
      stopLive();
    }
    return () => stopLive();
  }, [isLive]);

  const hasDesignLayers = useMemo(
    () => artboards.some((a) => (a.layers || []).some((l) => l.visible !== false)),
    [artboards]
  );

  // Process instant $0 white-background knockout, ink inversion, and/or monochrome ink recolor
  useEffect(() => {
    let cancelled = false;
    const baseSrc = customArtworkRaw || (hasDesignLayers ? previewImage : null);
    const hasTint = Boolean(artworkTintColor && /^#[0-9a-fA-F]{6}$/.test(artworkTintColor));
    if (!baseSrc || (!knockOutWhiteBg && !invertArtworkInk && !hasTint)) {
      setProcessedCustomArtwork(null);
      return;
    }
    void processArtworkFromUrl(baseSrc, {
      knockOutWhite: knockOutWhiteBg,
      invertInk: invertArtworkInk,
      tintColor: artworkTintColor,
    })
      .then((cleanedUrl) => {
        if (!cancelled) {
          setProcessedCustomArtwork(cleanedUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProcessedCustomArtwork(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [customArtworkRaw, previewImage, hasDesignLayers, knockOutWhiteBg, invertArtworkInk, artworkTintColor]);

  const effectiveArtworkImage =
    ((knockOutWhiteBg || invertArtworkInk || Boolean(artworkTintColor)) && processedCustomArtwork) ||
    customArtworkRaw ||
    (hasDesignLayers ? previewImage : null);
  const hasArtworkToDisplay = Boolean(effectiveArtworkImage);

  // Measure active artwork luminance ($0, < 5ms) to flag low-contrast ink-on-garment collisions
  useEffect(() => {
    let cancelled = false;
    if (!effectiveArtworkImage) {
      setArtworkMeanLuminance(null);
      return;
    }
    void estimateArtworkLuminanceFromUrl(effectiveArtworkImage)
      .then((lum) => {
        if (!cancelled) {
          setArtworkMeanLuminance(lum);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setArtworkMeanLuminance(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveArtworkImage]);

  const currentSurfaceTone = (currentMockup as { surfaceTone?: 'light' | 'dark' } | undefined)?.surfaceTone;
  const framedProductBounds = useMemo(() => getFramedProductBoundsPct(canvasAspect), [canvasAspect]);
  const lowInkContrast = useMemo(
    () => hasLowInkContrast(artworkMeanLuminance, currentSurfaceTone, substrateColor),
    [artworkMeanLuminance, currentSurfaceTone, substrateColor]
  );

  const generateComposite = async (
    bgOverride?: string,
    placementOverride?: MockupPlacement,
    substrateTypeOverride?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device',
    substrateColorOverride?: string,
    backdropModeOverride?: BackdropMode,
    previewMaxDim?: number,
    canvasAspectOverride?: MockupCanvasAspect,
    exportFormatOverride?: MockupExportFormat,
    artworkSrcOverride?: string
  ): Promise<string | null> => {
    const activeDesignSrc = artworkSrcOverride || effectiveArtworkImage || previewImage;
    if (!activeDesignSrc) {
      return null;
    }

    try {
      const targetPlacement = placementOverride || placement;
      const def = currentMockup as {
        substrateType?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device';
        displacementIntensity?: number;
      };
      const targetSubstrate = substrateTypeOverride || def.substrateType;

      const loadCachedImage = (src: string): Promise<HTMLImageElement> => {
        const cached = imageCacheRef.current.get(src);
        if (cached && cached.complete && cached.naturalWidth > 0) {
          return Promise.resolve(cached);
        }
        return new Promise<HTMLImageElement>((res, rej) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            if (imageCacheRef.current.size >= 12) {
              const oldestKey = imageCacheRef.current.keys().next().value;
              if (oldestKey) {
                imageCacheRef.current.delete(oldestKey);
              }
            }
            imageCacheRef.current.set(src, img);
            res(img);
          };
          img.onerror = rej;
          img.src = src;
        });
      };

      const targetBgSrc = bgOverride || currentMockup.bg;
      const [bgImg, designImg, secImg] = await Promise.all([
        loadCachedImage(targetBgSrc),
        loadCachedImage(activeDesignSrc),
        secondaryPrintZone.enabled && secondaryArtworkSrc
          ? loadCachedImage(secondaryArtworkSrc)
          : Promise.resolve(null),
      ]);

      const [bgBitmap, designBitmap, secondaryBitmap] = await Promise.all([
        createImageBitmap(bgImg),
        createImageBitmap(designImg),
        secImg ? createImageBitmap(secImg) : Promise.resolve(undefined),
      ]);

      // Serialize worker jobs so rapid dragging or concurrent HD/batch renders never overwrite onmessage
      const runJob = () =>
        new Promise<string | null>((resolve, reject) => {
          if (!workerRef.current) {
            workerRef.current = new Worker(new URL('../../workers/mockup.worker.ts', import.meta.url), {
              type: 'module',
            });
          }
          const worker = workerRef.current;

          const cleanup = () => {
            worker.onmessage = null;
            worker.onerror = null;
          };

          worker.onmessage = (e) => {
            cleanup();
            if (e.data.type === 'SUCCESS') {
              const url = URL.createObjectURL(e.data.payload);
              resolve(url);
            } else {
              reject(new Error(e.data.error));
            }
          };

          worker.onerror = (err) => {
            cleanup();
            worker.terminate();
            workerRef.current = null;
            reject(err);
          };

          const transferables: Transferable[] = [bgBitmap, designBitmap];
          if (secondaryBitmap) {
            transferables.push(secondaryBitmap);
          }
          const isDifferentProduct = Boolean(placementOverride && placementOverride !== placement);
          worker.postMessage(
            {
              bgBitmap,
              designBitmap,
              secondaryBitmap,
              placement: {
                ...targetPlacement,
                useCornerPinning: isDifferentProduct ? false : useCornerPinning,
                curve: isDifferentProduct ? 0 : curve,
              },
              secondaryPlacement: isDifferentProduct || targetSubstrate !== 'fabric' ? undefined : secondaryPrintZone,
              cornerPoints: !isDifferentProduct && useCornerPinning ? cornerPoints : undefined,
              shadowIntensity,
              reflectionIntensity,
              lightingBrightness,
              lightingContrast,
              substrateColor: substrateColorOverride !== undefined ? substrateColorOverride : substrateColor,
              backdropMode: backdropModeOverride ?? backdropMode,
              customBackdropColor,
              gradientPreset,
              canvasAspect: canvasAspectOverride ?? canvasAspect,
              goboOverlay,
              fabricWash,
              watermarkText: proofWatermarkEnabled
                ? proofWatermarkText.trim() || `${activeBrandKit?.name || 'KREATHIEF'} · PROOF`
                : '',
              allOverPattern,
              patternRepeatStyle,
              artworkMaskShape,
              displacementIntensity: placementOverride
                ? targetSubstrate === 'fabric'
                  ? 12
                  : 4
                : displacementIntensity,
              useCylindricalWrap: placementOverride ? targetSubstrate === 'cylindrical' : useCylindricalWrap,
              substrateType: targetSubstrate,
              surfaceTone: currentSurfaceTone,
              printFinish,
              previewMaxDim,
              exportFormat: exportFormatOverride ?? 'jpg',
            },
            transferables
          );
        });

      const jobPromise = workerQueueRef.current.then(runJob, runJob);
      workerQueueRef.current = jobPromise.catch(() => null);
      return await jobPromise;
    } catch (err) {
      log.error('Mockup Worker setup failed', err);
      return null;
    }
  };

  useEffect(() => {
    let active = true;
    const update = async () => {
      if (!effectiveArtworkImage && !previewImage) {
        return;
      }
      if (active && isMountedRef.current) {
        setIsGenerating(true);
      }
      const url = await generateComposite(undefined, undefined, undefined, undefined, undefined, 880);
      if (active && isMountedRef.current && url) {
        updateGeneratedPreview(url);
      } else if (url) {
        // Effect re-ran or unmounted while compositing — discard the orphaned blob URL
        URL.revokeObjectURL(url);
      }
      if (active && isMountedRef.current) {
        setIsGenerating(false);
      }
    };
    const timer = setTimeout(update, 45);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    placement,
    previewImage,
    effectiveArtworkImage,
    currentMockup,
    shadowIntensity,
    reflectionIntensity,
    lightingBrightness,
    lightingContrast,
    substrateColor,
    backdropMode,
    customBackdropColor,
    gradientPreset,
    canvasAspect,
    goboOverlay,
    fabricWash,
    proofWatermarkEnabled,
    proofWatermarkText,
    secondaryPrintZone,
    secondaryArtworkSrc,
    allOverPattern,
    patternRepeatStyle,
    artworkMaskShape,
    printFinish,
    displacementIntensity,
    useCylindricalWrap,
    useCornerPinning,
    cornerPoints,
    curve,
  ]);

  const handleDownload = async () => {
    const activeSrc = effectiveArtworkImage || previewImage;
    if (!activeSrc || isDownloadingHD) {
      return;
    }
    if (printPreflightReport.requiresExportConfirmation && printPreflightReport.warnings[0]) {
      addToast(`Print Preflight Warning: ${printPreflightReport.warnings[0]}`, 'info');
    }
    setIsDownloadingHD(true);
    try {
      const targetFormat = resolveMockupDownloadFormat(exportFormat, backdropMode, Boolean(aiSceneResult));
      const hdUrl = toHighResMockupUrl(currentMockup.bg, exportResolution);
      const exportUrl =
        aiSceneResult ||
        (await generateComposite(
          hdUrl,
          undefined,
          undefined,
          undefined,
          undefined,
          exportResolution === 1200 ? 1200 : undefined,
          undefined,
          targetFormat
        )) ||
        generatedPreview;
      if (exportUrl) {
        const link = document.createElement('a');
        link.href = exportUrl;
        link.download = `${(currentMockup?.name || 'mockup')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')}-${exportResolution}px-mockup.${targetFormat}`;
        link.click();
        addToast(`Downloaded ${exportResolution}px ${targetFormat.toUpperCase()} mockup!`, 'success');
        if (exportUrl !== generatedPreview && exportUrl !== aiSceneResult && exportUrl.startsWith('blob:')) {
          setTimeout(() => URL.revokeObjectURL(exportUrl), 5000);
        }
      }
    } finally {
      setIsDownloadingHD(false);
    }
  };

  const handleDownloadTransparentPng = async () => {
    const activeSrc = effectiveArtworkImage || previewImage;
    if (!activeSrc || isDownloadingHD) {
      return;
    }
    setIsDownloadingHD(true);
    try {
      const hdUrl = toHighResMockupUrl(currentMockup.bg, 2400);
      const pngUrl = await generateComposite(hdUrl, undefined, undefined, undefined, 'transparent');
      if (pngUrl) {
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${(currentMockup?.name || 'mockup').toLowerCase().replace(/\s/g, '-')}-cutout.png`;
        link.click();
        addToast('Exported 2400px transparent PNG cutout!', 'success');
        if (pngUrl.startsWith('blob:')) {
          setTimeout(() => URL.revokeObjectURL(pngUrl), 5000);
        }
      }
    } finally {
      setIsDownloadingHD(false);
    }
  };

  const handleCopyToClipboard = async () => {
    const activeSrc = aiSceneResult || generatedPreview;
    if (!activeSrc) {
      return;
    }
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load mockup for clipboard'));
        img.src = activeSrc;
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 1200;
      c.height = img.naturalHeight || 1200;
      const ctx = c.getContext('2d');
      if (!ctx) {
        throw new Error('No 2D context');
      }
      ctx.drawImage(img, 0, 0);
      const pngBlob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
      if (pngBlob && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        addToast('Copied HD mockup to clipboard!', 'success');
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch (err) {
      log.error('[MockupPanel] Copy to clipboard failed', err);
      addToast('Could not copy to clipboard — use Download HD instead.', 'error');
    }
  };

  const handleProRender = async () => {
    setIsProGenerating(true);
    try {
      const designUrl = effectiveArtworkImage || (await captureDesign());
      if (!designUrl) {
        throw new Error('Failed to capture design');
      }

      const activeMockupConfig = getMockupById(activeMockupId);
      // Render 2400px Ultra-HD Studio Master via our Tier 1 physical compositor (mockup.worker.ts)
      // so perspective warp, cylindrical curvature, luminance displacement, and puff/foil shading are preserved.
      const hdBgUrl = toHighResMockupUrl(currentMockup.bg, 2400);
      let result: string | null = await generateComposite(hdBgUrl);

      if (!result && activeMockupConfig && activeMockupConfig.perspectiveCorners) {
        log.info('[MockupPanel] Falling back to local native mockup render');
        result = await generateNativeMockup(
          activeMockupConfig.previewUrl || activeMockupConfig.bg,
          designUrl,
          activeMockupConfig.perspectiveCorners,
          1600,
          1200,
          'multiply'
        );
      }

      if (result) {
        updateGeneratedPreview(result);
        addToast('2400px Ultra-HD Studio Master rendered!', 'success');
      } else {
        const cloudResult = await dynamicMockupsService.generateMockup({
          mockupId: activeMockupId,
          designUrl: designUrl,
          placement: { top: placement.top, left: placement.left, width: placement.width, rotate: placement.rotate },
        });
        if (cloudResult) {
          updateGeneratedPreview(cloudResult);
          addToast('Studio Master mockup rendered!', 'success');
        }
      }
    } catch (e) {
      log.error('[MockupPanel] Pro mockup render failed', e);
      const details = getErrorDetails(e);
      addToast(`Render failed: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      if (isMountedRef.current) {
        setIsProGenerating(false);
      }
    }
  };

  const handleAddToCanvas = async () => {
    const activeSrc =
      aiSceneResult ||
      (await generateComposite(
        toHighResMockupUrl(currentMockup.bg, 1600),
        undefined,
        undefined,
        undefined,
        undefined,
        1600
      )) ||
      generatedPreview;
    if (!activeSrc) {
      return;
    }
    try {
      let persistentDataUrl = activeSrc;
      if (activeSrc.startsWith('blob:')) {
        const blob = await fetch(activeSrc).then((r) => r.blob());
        persistentDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (activeSrc !== generatedPreview && activeSrc !== aiSceneResult) {
          URL.revokeObjectURL(activeSrc);
        }
      }
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 1000 });
        img.onerror = () => resolve({ w: 1000, h: 1000 });
        img.src = persistentDataUrl;
      });
      onAddToCanvas(persistentDataUrl, `${currentMockup?.name || 'Studio'} Mockup`, dims.w / Math.max(1, dims.h));
      addToast(`Added ${currentMockup?.name || 'Mockup'} to canvas.`, 'success');
    } catch (err) {
      log.error('[MockupPanel] Failed to add mockup to canvas', err);
      onAddToCanvas(activeSrc);
    }
  };

  const [isGeneratingPack, setIsGeneratingPack] = useState(false);

  const handleSocialPack = async () => {
    const activeArtwork = effectiveArtworkImage || previewImage;
    if (!activeArtwork || !currentMockup) {
      return;
    }
    setIsGeneratingPack(true);
    try {
      const { generateScenePack } = await import('../../services/mockupScenePack');
      const activeComposite = aiSceneResult || generatedPreview;
      const result = await generateScenePack(activeArtwork, activeMockupId, activeComposite, placement);
      if (result && result.slides.length > 0) {
        for (let idx = 0; idx < result.slides.length; idx++) {
          const slide = result.slides[idx];
          let persistentSrc = slide.blobUrl;
          if (slide.blobUrl.startsWith('blob:')) {
            try {
              const resp = await fetch(slide.blobUrl);
              const blob = await resp.blob();
              persistentSrc = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(String(reader.result || slide.blobUrl));
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
              URL.revokeObjectURL(slide.blobUrl);
            } catch {
              // Keep original URL if conversion fails
            }
          }
          const aspect = (slide.width || 1000) / Math.max(1, slide.height || 1000);
          const maxDim = 500;
          const w = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
          const h = aspect >= 1 ? Math.round(maxDim / Math.max(0.2, aspect)) : maxDim;
          addLayer({
            id: uuidv4(),
            type: 'image',
            name: slide.label,
            src: persistentSrc,
            x: 50 + idx * (w + 24),
            y: 50,
            width: w,
            height: h,
            rotation: 0,
            opacity: 1,
            visible: true,
            locked: false,
            flipX: false,
            flipY: false,
            blendMode: 'normal',
            filters: {
              brightness: 100,
              contrast: 100,
              saturation: 100,
              blur: 0,
              opacity: 1,
              grayscale: 0,
              sepia: 0,
              hueRotate: 0,
              vignette: 0,
            },
          });
        }
        addToast(`3-Slide Lookbook Pack added for ${result.mockupName}.`, 'success');
      }
    } catch (e) {
      addToast('Lookbook Pack generation failed.', 'error');
    } finally {
      setIsGeneratingPack(false);
    }
  };

  const updatePlacement = (key: keyof MockupPlacement, val: any) => {
    setPlacement((p) => ({ ...p, [key]: val }));
  };

  const loadArtworkFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        addToast('Please drop an image file (PNG, SVG, JPG, or WebP).', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (typeof ev.target?.result === 'string') {
          const dataUrl = ev.target.result;
          setCustomArtworkRaw(dataUrl);
          setCustomArtworkName(file.name);
          setSessionArtworks((prev) => upsertSessionArtwork(prev, { name: file.name, dataUrl }));
          setKnockOutWhiteBg(file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name));
          setInvertArtworkInk(false);
          setArtworkTintColor('');
          addToast(`Loaded "${file.name}" onto live mockups.`, 'success');
        }
      };
      reader.readAsDataURL(file);
    },
    [addToast]
  );

  const handleUploadArtwork = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        loadArtworkFile(file);
      }
    },
    [loadArtworkFile]
  );

  // Instant Ctrl+V clipboard image paste right inside Mockup Studio
  useEffect(() => {
    const onPaste = (ev: ClipboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
        return;
      }
      const items = ev.clipboardData?.items;
      if (!items) {
        return;
      }
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            ev.preventDefault();
            loadArtworkFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadArtworkFile]);

  const handleLoadSampleArtwork = useCallback(() => {
    const sampleUrl = buildSampleStudioEmblemDataUrl();
    setCustomArtworkRaw(sampleUrl);
    setCustomArtworkName('Kreathief Sample Emblem');
    setSessionArtworks((prev) => upsertSessionArtwork(prev, { name: 'Sample Emblem', dataUrl: sampleUrl }));
    setKnockOutWhiteBg(false);
    setInvertArtworkInk(false);
    setArtworkTintColor('');
    addToast('Loaded sample emblem — try switching Material Finish or Product Color.', 'success');
  }, [addToast]);

  const handleLoadBrandLogo = useCallback(() => {
    if (!activeBrandLogoUrl) {
      return;
    }
    const label = `${activeBrandKit?.name || 'Brand'} Logo`;
    setCustomArtworkRaw(activeBrandLogoUrl);
    setCustomArtworkName(label);
    setSessionArtworks((prev) => upsertSessionArtwork(prev, { name: label, dataUrl: activeBrandLogoUrl }));
    setKnockOutWhiteBg(false);
    setInvertArtworkInk(false);
    setArtworkTintColor('');
    addToast(`Loaded ${activeBrandKit?.name || 'Brand Kit'} logo onto live mockups.`, 'success');
  }, [activeBrandLogoUrl, activeBrandKit?.name, addToast]);

  const handleSelectSessionArtwork = useCallback((item: SessionArtworkItem) => {
    setCustomArtworkRaw(item.dataUrl);
    setCustomArtworkName(item.name);
    setInvertArtworkInk(false);
    setArtworkTintColor('');
  }, []);

  const handleAssignSessionArtworkToSecondary = useCallback(
    (item: SessionArtworkItem) => {
      setSecondaryArtworkSrc(item.dataUrl);
      setSecondaryPrintZone((prev) => ({ ...prev, enabled: true }));
      addToast(`Assigned "${item.name}" to 2nd print zone.`, 'success');
    },
    [addToast]
  );

  const handleApplyMultiZoneCombo = useCallback(
    (combo: MultiZoneComboPreset) => {
      const def = getMockupById(activeMockupId)?.defaultPlacement;
      const secPreset =
        SECONDARY_PRINT_ZONE_PRESETS.find((z) => z.id === combo.secondaryZoneId) || SECONDARY_PRINT_ZONE_PRESETS[2];
      setAllOverPattern(false);
      if (def) {
        const baseCenterX = def.left + def.width / 2;
        const baseCenterY = def.top + def.width / 2;
        if (combo.primaryZone === 'left_chest') {
          const w = Math.max(12, Math.round(def.width * 0.45));
          setPlacement((prev) => ({
            ...prev,
            width: w,
            left: Math.round(baseCenterX + def.width * 0.14),
            top: Math.round(def.top + def.width * 0.04),
            rotate: 0,
          }));
        } else {
          const w = Math.min(62, Math.max(24, Math.round(def.width * 1.05)));
          setPlacement((prev) => ({
            ...prev,
            width: w,
            left: Math.round(baseCenterX - w / 2),
            top: Math.round(baseCenterY - w / 2),
            rotate: 0,
          }));
        }
      }
      setPrintFinish(combo.primaryFinish);
      setSecondaryPrintZone((prev) => ({
        ...prev,
        enabled: true,
        zoneId: secPreset.id,
        top: secPreset.top,
        left: secPreset.left,
        width: secPreset.width,
        rotate: secPreset.rotate,
        finish: combo.secondaryFinish,
      }));
      addToast(`Applied Multi-Zone Combo: ${combo.label} (${combo.subtitle}).`, 'success');
    },
    [activeMockupId, addToast]
  );

  const handleClearCustomArtwork = useCallback(() => {
    setCustomArtworkRaw(null);
    setCustomArtworkName('');
    setKnockOutWhiteBg(false);
    setInvertArtworkInk(false);
    setArtworkTintColor('');
    setProcessedCustomArtwork(null);
  }, []);

  const handleApplyLightingPreset = useCallback((preset: MockupLightingPreset) => {
    setActiveLightingPreset(preset.id);
    setShadowIntensity(preset.shadowIntensity);
    setReflectionIntensity(preset.reflectionIntensity);
    setLightingBrightness(preset.lightingBrightness);
    setLightingContrast(preset.lightingContrast);
  }, []);

  const handleSaveCurrentLook = useCallback(() => {
    const label = buildSmartLookName({
      backdropMode,
      printFinish,
      allOverPattern,
      patternRepeatStyle,
      canvasAspect,
      goboOverlay,
      fabricWash,
      lightingPreset: activeLightingPreset,
      fallbackIndex: savedLooks.length,
    });
    const updated = saveMockupLook({
      name: label,
      substrateColor,
      backdropMode,
      customBackdropColor,
      gradientPreset,
      canvasAspect,
      goboOverlay,
      fabricWash,
      artworkTintColor,
      printFinish,
      lightingPreset: activeLightingPreset,
      shadowIntensity,
      reflectionIntensity,
      lightingBrightness,
      lightingContrast,
      allOverPattern,
      patternRepeatStyle,
      artworkMaskShape,
    });
    setSavedLooks(updated);
    addToast(`Saved "${label}" — apply across any product in 1 click.`, 'success');
  }, [
    savedLooks.length,
    substrateColor,
    backdropMode,
    customBackdropColor,
    gradientPreset,
    canvasAspect,
    goboOverlay,
    fabricWash,
    artworkTintColor,
    allOverPattern,
    patternRepeatStyle,
    artworkMaskShape,
    printFinish,
    activeLightingPreset,
    shadowIntensity,
    reflectionIntensity,
    lightingBrightness,
    lightingContrast,
    addToast,
  ]);

  const handleApplySavedLook = useCallback(
    (look: SavedMockupLook) => {
      setSubstrateColor(look.substrateColor);
      setBackdropMode(look.backdropMode);
      if (look.customBackdropColor) {
        setCustomBackdropColor(look.customBackdropColor);
      }
      if (look.gradientPreset) {
        setGradientPreset(look.gradientPreset);
      }
      setCanvasAspect(look.canvasAspect || '1:1');
      setGoboOverlay(look.goboOverlay || 'none');
      setFabricWash(look.fabricWash || 'clean');
      setArtworkTintColor(look.artworkTintColor || '');
      setPrintFinish(look.printFinish as PrintFinish);
      setActiveLightingPreset(look.lightingPreset);
      setShadowIntensity(look.shadowIntensity);
      setReflectionIntensity(look.reflectionIntensity);
      setLightingBrightness(look.lightingBrightness);
      setLightingContrast(look.lightingContrast);
      setAllOverPattern(Boolean(look.allOverPattern));
      setPatternRepeatStyle(look.patternRepeatStyle || 'brick');
      setArtworkMaskShape(look.artworkMaskShape || 'none');
      addToast(`Applied "${look.name}".`, 'success');
    },
    [addToast]
  );

  const handleDeleteSavedLook = useCallback((id: string) => {
    setSavedLooks(deleteMockupLook(id));
  }, []);

  const hasCustomStyle = Boolean(
    substrateColor ||
    backdropMode !== 'original' ||
    canvasAspect !== '1:1' ||
    goboOverlay !== 'none' ||
    fabricWash !== 'clean' ||
    artworkTintColor ||
    printFinish !== 'auto' ||
    allOverPattern ||
    artworkMaskShape !== 'none' ||
    (activeLightingPreset && activeLightingPreset !== 'softbox')
  );

  const handleResetStudioLook = useCallback(() => {
    setSubstrateColor('');
    setBackdropMode('original');
    setCanvasAspect('1:1');
    setGoboOverlay('none');
    setFabricWash('clean');
    setArtworkTintColor('');
    setPrintFinish('auto');
    setAllOverPattern(false);
    setPatternRepeatStyle('brick');
    setArtworkMaskShape('none');
    setActiveLightingPreset('softbox');
    setShadowIntensity(1);
    setReflectionIntensity(0);
    setLightingBrightness(100);
    setLightingContrast(100);
    addToast('Reset studio style to clean defaults.', 'info');
  }, [addToast]);

  const currentSubstrateType = (
    currentMockup as { substrateType?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device' } | undefined
  )?.substrateType;

  const handleShuffleStudioLook = useCallback(() => {
    const { recipe, nextIndex } = getNextStudioRecipe(recipeIndexRef.current, currentSubstrateType);
    recipeIndexRef.current = nextIndex;
    setBackdropMode(recipe.backdropMode);
    if (recipe.gradientPreset) {
      setGradientPreset(recipe.gradientPreset);
    }
    setPrintFinish(recipe.printFinish);
    setGoboOverlay(recipe.goboOverlay);
    setFabricWash(currentSubstrateType === 'fabric' ? recipe.fabricWash : 'clean');
    if (recipe.canvasAspect) {
      setCanvasAspect(recipe.canvasAspect);
    }
    const preset = MOCKUP_LIGHTING_PRESETS.find((p) => p.id === recipe.lightingPreset);
    if (preset) {
      setActiveLightingPreset(preset.id);
      setShadowIntensity(preset.shadowIntensity);
      setReflectionIntensity(preset.reflectionIntensity);
      setLightingBrightness(preset.lightingBrightness);
      setLightingContrast(preset.lightingContrast);
    }
    addToast(`Applied studio look: ${recipe.name}`, 'success');
  }, [currentSubstrateType, addToast]);

  const currentSupportsRecolor = useMemo(() => {
    const def = currentMockup as { supportsRecolor?: boolean; substrateType?: string } | undefined;
    if (!def) {
      return false;
    }
    if (def.supportsRecolor === false || def.substrateType === 'device' || def.substrateType === 'glass') {
      return false;
    }
    return def.supportsRecolor === true || def.substrateType === 'fabric' || def.substrateType === 'paper';
  }, [currentMockup]);

  const handleSetArtworkTintColor = useCallback((hex: string) => {
    setArtworkTintColor(hex);
    if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum > 0.45) {
        setPlacement((p) => (p.blendMode === 'multiply' ? { ...p, blendMode: 'source-over' } : p));
      }
    }
  }, []);

  const handleFixInkContrast = useCallback(() => {
    const isDarkGarment =
      substrateColor && /^#[0-9a-fA-F]{6}$/.test(substrateColor)
        ? 0.2126 * parseInt(substrateColor.slice(1, 3), 16) +
            0.7152 * parseInt(substrateColor.slice(3, 5), 16) +
            0.0722 * parseInt(substrateColor.slice(5, 7), 16) <
          128
        : currentSurfaceTone === 'dark';
    setInvertArtworkInk(false);
    handleSetArtworkTintColor(isDarkGarment ? '#FFFFFF' : '#141416');
    addToast(
      `Switched print ink to ${isDarkGarment ? 'Optic White' : 'Obsidian Black'} for crisp contrast.`,
      'success'
    );
  }, [substrateColor, currentSurfaceTone, handleSetArtworkTintColor, addToast]);

  const handleApplyBrandStyle = useCallback(() => {
    const style = buildBrandHeroStyle(activeBrandColors, currentSupportsRecolor);
    if (!style) {
      return;
    }
    if (!hasArtworkToDisplay && activeBrandLogoUrl) {
      setCustomArtworkRaw(activeBrandLogoUrl);
      setCustomArtworkName(`${activeBrandKit?.name || 'Brand'} Logo`);
    }
    setSubstrateColor(style.substrateColor);
    setInvertArtworkInk(false);
    handleSetArtworkTintColor(style.artworkTintColor);
    if (!currentSupportsRecolor && activeBrandColors[0]) {
      setCustomBackdropColor(activeBrandColors[0]);
      setBackdropMode('custom');
      addToast(`Applied ${activeBrandKit?.name || 'Brand Kit'} color backdrop & ink.`, 'success');
    } else {
      setBackdropMode(style.backdropMode);
      addToast('Applied active Brand Kit palette to product, ink, and backdrop.', 'success');
    }
  }, [
    activeBrandColors,
    activeBrandLogoUrl,
    activeBrandKit?.name,
    hasArtworkToDisplay,
    currentSupportsRecolor,
    handleSetArtworkTintColor,
    addToast,
  ]);

  const handleGenerateColorwayDrop = async () => {
    if (!currentMockup || isGeneratingColorwayDrop) {
      return;
    }
    setIsGeneratingColorwayDrop(true);
    try {
      const brandPalette = buildBrandKitColorwayPalette(activeBrandColors, activeBrandKit?.name || 'Brand');
      const palette = brandPalette.length > 0 ? brandPalette : selectColorwayDropPalette(activeBrandColors);
      const renderedItems: Array<{ name: string; hex: string; src: string }> = [];
      for (const swatch of palette) {
        const blobUrl = await generateComposite(
          currentMockup.bg,
          placement,
          undefined,
          swatch.hex,
          undefined,
          1000,
          '1:1'
        );
        if (blobUrl) {
          renderedItems.push({ name: swatch.name, hex: swatch.hex, src: blobUrl });
        }
      }
      if (renderedItems.length === 0) {
        throw new Error('Could not render colorway drop variants');
      }
      const sheetDataUrl = await composeColorwayContactSheet(renderedItems, currentMockup.name || 'Studio Drop');
      renderedItems.forEach((it) => {
        if (it.src.startsWith('blob:')) {
          URL.revokeObjectURL(it.src);
        }
      });
      onAddToCanvas(sheetDataUrl, `${currentMockup.name || 'Studio'} — ${renderedItems.length}-Colorway Brand Drop`, 1);
      const dlLink = document.createElement('a');
      dlLink.href = sheetDataUrl;
      dlLink.download = `${(currentMockup.name || 'studio').toLowerCase().replace(/\s+/g, '-')}-brand-colorways.jpg`;
      dlLink.click();
      addToast(
        `Downloaded & added ${renderedItems.length}-Colorway Brand Sync Sheet to canvas (0 credits).`,
        'success'
      );
    } catch (err) {
      log.error('[MockupPanel] Colorway Drop failed', err);
      addToast('Could not build Brand Colorway Drop — add artwork or Sample Logo first.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsGeneratingColorwayDrop(false);
      }
    }
  };

  const handleGenerateProductDropGrid = async () => {
    if (isGeneratingProductGrid) {
      return;
    }
    setIsGeneratingProductGrid(true);
    try {
      const renderedItems: Array<{ title: string; subtitle: string; src: string }> = [];
      for (const id of FLAGSHIP_PRODUCT_DROP_IDS) {
        const def = getMockupById(id);
        if (!def) {
          continue;
        }
        const blobUrl = await generateComposite(
          def.bg,
          def.defaultPlacement,
          def.substrateType,
          undefined,
          undefined,
          1000,
          '1:1'
        );
        if (blobUrl) {
          renderedItems.push({
            title: def.name.split('—')[0].trim(),
            subtitle: def.studioBadge || def.category,
            src: blobUrl,
          });
        }
      }
      if (renderedItems.length === 0) {
        throw new Error('Could not render product drop grid');
      }
      const gridDataUrl = await composeProductLookbookGrid(renderedItems, '4-PRODUCT STUDIO DROP');
      renderedItems.forEach((it) => {
        if (it.src.startsWith('blob:')) {
          URL.revokeObjectURL(it.src);
        }
      });
      onAddToCanvas(gridDataUrl, '4-Product Studio Drop Lookbook', 1);
      const dlLink = document.createElement('a');
      dlLink.href = gridDataUrl;
      dlLink.download = 'kreathief-4-product-brand-drop.jpg';
      dlLink.click();
      addToast('Downloaded & added 4-Product Brand Drop Lookbook to canvas (0 credits).', 'success');
    } catch (err) {
      log.error('[MockupPanel] 4-Product Drop Grid failed', err);
      addToast('Add artwork or Sample Logo first to build a 4-Product Lookbook.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsGeneratingProductGrid(false);
      }
    }
  };

  const handleExportStorefrontZip = async () => {
    const activeSrc = effectiveArtworkImage || previewImage;
    if (!activeSrc || !currentMockup || isExportingStorefrontZip) {
      return;
    }
    setIsExportingStorefrontZip(true);
    try {
      const palette = selectColorwayDropPalette(activeBrandColors);
      const primaryFmt = resolveMockupDownloadFormat(exportFormat, backdropMode, false);
      const manifest = buildShopifyMultiVariantPackManifest(
        currentMockup.name || 'mockup',
        primaryFmt,
        palette,
        currentSupportsRecolor
      );
      addToast(
        currentSupportsRecolor
          ? `Building Shopify Multi-Variant ZIP (${manifest.length} files: 1:1, 4:5, 9:16, PNG + 4 Colorways)...`
          : `Building Storefront ZIP (${manifest.length} files: 1:1, 4:5, 9:16, PNG)...`,
        'info'
      );
      const [{ default: JSZip }] = await Promise.all([import('jszip')]);
      const zip = new JSZip();
      const targetDim = Math.min(exportResolution, 1600);
      const hdBg = toHighResMockupUrl(currentMockup.bg, targetDim);
      const slug = (currentMockup.name || 'mockup')
        .split('—')[0]
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      for (const entry of manifest) {
        const blobUrl = await generateComposite(
          hdBg,
          placement,
          undefined,
          entry.substrateColorOverride,
          entry.backdropModeOverride,
          targetDim,
          entry.aspect,
          entry.format
        );
        if (blobUrl) {
          const blob = await fetch(blobUrl).then((r) => r.blob());
          zip.file(entry.filename, blob);
          if (blobUrl.startsWith('blob:')) {
            URL.revokeObjectURL(blobUrl);
          }
        }
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const dlUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = dlUrl;
      link.download = `${slug || 'mockup'}-shopify-multi-variant-pack.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
      addToast(
        currentSupportsRecolor
          ? `Downloaded ${manifest.length}-File Shopify Multi-Variant ZIP Pack (0 credits)!`
          : `Downloaded ${manifest.length}-File Storefront ZIP Pack (0 credits)!`,
        'success'
      );
    } catch (err) {
      log.error('[MockupPanel] Shopify Multi-Variant ZIP export failed', err);
      addToast('Could not build Shopify ZIP — add artwork or Sample Logo first.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsExportingStorefrontZip(false);
      }
    }
  };

  const handleExportColorwayZip = async () => {
    const activeSrc = effectiveArtworkImage || previewImage;
    if (!activeSrc || !currentMockup || isExportingColorwayZip) {
      return;
    }
    setIsExportingColorwayZip(true);
    try {
      addToast('Rendering 4 individual Shopify colorway SKUs into ZIP...', 'info');
      const [{ default: JSZip }] = await Promise.all([import('jszip')]);
      const zip = new JSZip();
      const brandPalette = buildBrandKitColorwayPalette(activeBrandColors, activeBrandKit?.name || 'Brand');
      const palette = brandPalette.length > 0 ? brandPalette : selectColorwayDropPalette(activeBrandColors);
      const ext = resolveMockupDownloadFormat(exportFormat, backdropMode, false);
      const targetDim = Math.min(exportResolution, 1600);
      const filenames = buildColorwayZipFilenames(currentMockup.name || 'mockup', palette, ext);
      const hdBg = toHighResMockupUrl(currentMockup.bg, targetDim);

      for (let i = 0; i < palette.length; i++) {
        const swatch = palette[i];
        const blobUrl = await generateComposite(
          hdBg,
          placement,
          undefined,
          swatch.hex,
          undefined,
          targetDim,
          canvasAspect,
          ext
        );
        if (blobUrl) {
          const blob = await fetch(blobUrl).then((r) => r.blob());
          zip.file(filenames[i], blob);
          if (blobUrl.startsWith('blob:')) {
            URL.revokeObjectURL(blobUrl);
          }
        }
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const dlUrl = URL.createObjectURL(zipBlob);
      const slug = (currentMockup.name || 'mockup')
        .split('—')[0]
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const link = document.createElement('a');
      link.href = dlUrl;
      link.download = `${slug || 'mockup'}-shopify-colorways.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
      addToast('Downloaded 4-Colorway Shopify Variant ZIP (0 credits)!', 'success');
    } catch (err) {
      log.error('[MockupPanel] 4-Colorway Variant ZIP failed', err);
      addToast('Could not build Colorway ZIP — add artwork or Sample Logo first.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsExportingColorwayZip(false);
      }
    }
  };

  const handleExportTechPack = async () => {
    const activeSrc = effectiveArtworkImage || previewImage;
    if (!activeSrc || !currentMockup || isExportingTechPack) {
      return;
    }
    setIsExportingTechPack(true);
    try {
      addToast('Generating Manufacturer Tech Pack spec sheet...', 'info');
      const hdBg = toHighResMockupUrl(currentMockup.bg, 1800);
      const renderedUrl = await generateComposite(hdBg, placement, undefined, undefined, undefined, 1600, '1:1');
      if (!renderedUrl) {
        throw new Error('Could not render mockup for Tech Pack');
      }
      const secPreset = SECONDARY_PRINT_ZONE_PRESETS.find((z) => z.id === secondaryPrintZone.zoneId);
      const techPackUrl = await composeManufacturerTechPack(renderedUrl, {
        productName: currentMockup.name || 'Studio Blank',
        garmentColorHex: substrateColor,
        fabricWash,
        printFinish,
        inkColorHex: artworkTintColor,
        primaryPlacement: placement,
        secondaryZoneLabel: secondaryPrintZone.enabled ? secPreset?.label || secondaryPrintZone.zoneId : undefined,
        secondaryWidthPct: secondaryPrintZone.width,
        secondaryFinish: secondaryPrintZone.enabled ? secondaryPrintZone.finish : undefined,
        allOverPattern,
        patternRepeatStyle,
      });
      if (renderedUrl.startsWith('blob:')) {
        URL.revokeObjectURL(renderedUrl);
      }
      const slug = (currentMockup.name || 'mockup')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const dl = document.createElement('a');
      dl.href = techPackUrl;
      dl.download = `${slug}-manufacturer-tech-pack.png`;
      dl.click();
      onAddToCanvas(techPackUrl, `${currentMockup.name || 'Studio'} — Tech Pack`, 2000 / 1320);
      addToast('Downloaded & added Manufacturer Tech Pack to canvas (0 credits)!', 'success');
    } catch (err) {
      log.error('[MockupPanel] Manufacturer Tech Pack failed', err);
      addToast('Add artwork or Sample Logo first to export a Tech Pack.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsExportingTechPack(false);
      }
    }
  };

  const handleUploadSecondaryArtwork = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !file.type.startsWith('image/')) {
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (typeof ev.target?.result === 'string') {
          setSecondaryArtworkSrc(ev.target.result);
          addToast(`Loaded "${file.name}" onto 2nd print zone.`, 'success');
        }
      };
      reader.readAsDataURL(file);
    },
    [addToast]
  );

  // Measure active artwork natural dimensions for Item 15: Print-Ready Preflight & 300 DPI Warning
  useEffect(() => {
    const src = customArtworkRaw || effectiveArtworkImage || previewImage;
    if (!src) {
      setArtworkNaturalDims({ width: 0, height: 0 });
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        setArtworkNaturalDims({ width: img.naturalWidth || 0, height: img.naturalHeight || 0 });
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setArtworkNaturalDims({ width: 0, height: 0 });
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [customArtworkRaw, effectiveArtworkImage, previewImage]);

  const printPreflightReport = useMemo(
    () =>
      evaluatePrintPreflight({
        naturalWidth: artworkNaturalDims.width,
        naturalHeight: artworkNaturalDims.height,
        placementWidthPct: placement.width,
        substrateType: currentSubstrateType,
        printFinish,
        secondaryZoneEnabled: secondaryPrintZone.enabled,
        secondaryZoneWidthPct: secondaryPrintZone.width,
      }),
    [
      artworkNaturalDims.width,
      artworkNaturalDims.height,
      placement.width,
      currentSubstrateType,
      printFinish,
      secondaryPrintZone.enabled,
      secondaryPrintZone.width,
    ]
  );

  // Item 9: 1-Click "Upload Logo -> Full 10-Piece Brand Kit"
  const handleUploadLogoFor10Kit = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (typeof ev.target?.result === 'string') {
          setCustomArtworkRaw(ev.target.result);
          setCustomArtworkName(file.name);
          addToast(`Loaded "${file.name}" for 10-Piece Brand Kit.`, 'success');
        }
      };
      reader.readAsDataURL(file);
    },
    [addToast]
  );

  const handleRun10PieceBrandKit = async () => {
    if (isGenerating10Kit) {
      return;
    }
    let artSrc = effectiveArtworkImage || previewImage || activeBrandLogoUrl;
    if (!artSrc) {
      artSrc = buildSampleStudioEmblemDataUrl();
      setCustomArtworkRaw(artSrc);
      setCustomArtworkName('Kreathief Sample Emblem');
    }
    setIsGenerating10Kit(true);
    setBrandKit10Progress({ current: 0, total: BRAND_KIT_10_PIECE_SLOTS.length, label: 'Starting...' });
    const results: RenderedBrandKitPiece[] = [];
    const primaryBrandHex = activeBrandColors[0] || substrateColor || '';

    try {
      for (let i = 0; i < BRAND_KIT_10_PIECE_SLOTS.length; i++) {
        const slot = BRAND_KIT_10_PIECE_SLOTS[i];
        setBrandKit10Progress({ current: i + 1, total: BRAND_KIT_10_PIECE_SLOTS.length, label: slot.label });
        const def = getMockupById(slot.mockupId);
        if (!def) {
          continue;
        }
        const blobUrl = await generateComposite(
          def.bg,
          def.defaultPlacement,
          def.substrateType,
          slot.supportsBrandRecolor && primaryBrandHex ? primaryBrandHex : '',
          undefined,
          1000,
          '1:1',
          'jpg',
          artSrc
        );
        if (blobUrl) {
          results.push({ slot, src: blobUrl, mockupName: def.name });
        }
      }
      setBrandKit10Pieces(results);
      addToast(`Generated ${results.length}-Piece Brand Kit (0 credits)!`, 'success');
    } catch (err) {
      log.error('[MockupPanel] 10-Piece Brand Kit failed', err);
      addToast('Could not finish 10-Piece Brand Kit.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsGenerating10Kit(false);
      }
    }
  };

  const handleAdd10PieceBoardToCanvas = async () => {
    if (brandKit10Pieces.length === 0) {
      return;
    }
    const boardUrl = await compose10PieceBrandKitBoard(
      brandKit10Pieces,
      activeBrandKit?.name || 'BRAND IDENTITY KIT',
      activeBrandColors
    );
    onAddToCanvas(boardUrl, `${activeBrandKit?.name || 'Brand'} — 10-Piece Brand Kit`, 2400 / 1260);
    addToast('Added 10-Piece Brand Kit Showcase Board to canvas.', 'success');
  };

  const handleDownload10PieceBrandKitZip = async () => {
    if (brandKit10Pieces.length === 0) {
      return;
    }
    const [{ default: JSZip }] = await Promise.all([import('jszip')]);
    const zip = new JSZip();
    for (const piece of brandKit10Pieces) {
      const blob = await fetch(piece.src).then((r) => r.blob());
      zip.file(`${piece.slot.filenameSlug}.jpg`, blob);
    }
    const boardDataUrl = await compose10PieceBrandKitBoard(
      brandKit10Pieces,
      activeBrandKit?.name || 'BRAND IDENTITY KIT',
      activeBrandColors
    );
    const boardBlob = await fetch(boardDataUrl).then((r) => r.blob());
    zip.file('00-brand-kit-10-piece-showcase-board.png', boardBlob);
    const out = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(out);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeBrandKit?.name || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-10-piece-brand-kit.zip`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    addToast('Downloaded 10-Piece Brand Kit ZIP + Showcase Board!', 'success');
  };

  // Item 11: Batch Multi-SKU Mockup Exporter (N designs -> N separate Shopify-ready ZIP packs)
  const handleExportBatchMultiSkuZip = async () => {
    if (!currentMockup || batchSkus.length === 0 || isExportingBatchSku) {
      return;
    }
    setIsExportingBatchSku(true);
    try {
      const [{ default: JSZip }] = await Promise.all([import('jszip')]);
      const masterZip = new JSZip();
      const manifests = buildBatchSkuPackManifest(batchSkus, currentMockup.name || 'mockup');
      const targetDim = Math.min(exportResolution, 1400);
      const hdBg = toHighResMockupUrl(currentMockup.bg, targetDim);
      const primaryFmt = resolveMockupDownloadFormat(exportFormat, backdropMode, false);

      const aspects: Array<{
        aspect: MockupCanvasAspect;
        suffix: string;
        fmt: MockupExportFormat;
        bgMode?: BackdropMode;
      }> = [
        { aspect: '1:1', suffix: '01-shopify-main-1x1', fmt: primaryFmt },
        { aspect: '4:5', suffix: '02-ig-feed-4x5', fmt: primaryFmt },
        { aspect: '9:16', suffix: '03-story-9x16', fmt: primaryFmt },
        { aspect: '1:1', suffix: '04-transparent-cutout', fmt: 'png', bgMode: 'transparent' },
      ];

      for (let i = 0; i < batchSkus.length; i++) {
        const sku = batchSkus[i];
        const desc = manifests[i];
        setBatchSkuProgress({ current: i + 1, total: batchSkus.length, label: sku.name });
        const skuZip = new JSZip();
        for (const item of aspects) {
          const blobUrl = await generateComposite(
            hdBg,
            placement,
            undefined,
            undefined,
            item.bgMode,
            targetDim,
            item.aspect,
            item.fmt,
            sku.dataUrl
          );
          if (blobUrl) {
            const blob = await fetch(blobUrl).then((r) => r.blob());
            skuZip.file(`${desc.skuSlug}-${item.suffix}.${item.fmt}`, blob);
            if (blobUrl.startsWith('blob:')) {
              URL.revokeObjectURL(blobUrl);
            }
          }
        }
        const skuZipBlob = await skuZip.generateAsync({ type: 'blob' });
        masterZip.file(desc.skuZipFilename, skuZipBlob);
      }

      const masterBlob = await masterZip.generateAsync({ type: 'blob' });
      const dlUrl = URL.createObjectURL(masterBlob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `kreathief-${batchSkus.length}-sku-shopify-packs.zip`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
      addToast(`Exported ${batchSkus.length} separate Shopify-ready SKU ZIP packs (0 credits)!`, 'success');
    } catch (err) {
      log.error('[MockupPanel] Batch Multi-SKU export failed', err);
      addToast('Could not finish Batch Multi-SKU export.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsExportingBatchSku(false);
      }
    }
  };

  // Item 16: Interactive Client Proof Link (No Account Required)
  const handleCreateClientProof = async (title: string) => {
    if (!currentMockup || isCreatingClientProof) {
      return;
    }
    setIsCreatingClientProof(true);
    try {
      const frontRaw = aiSceneResult || generatedPreview || currentMockup.bg;
      const frontCompressed = await compressProofImageForShare(frontRaw, 760);
      const views: Array<{ id: string; label: string; imageUrl: string }> = [
        { id: 'front', label: 'Front View', imageUrl: frontCompressed },
      ];

      // Add Back angle automatically for fabric apparel mockups
      if (currentSubstrateType === 'fabric') {
        const backDef = getMockupById('boxy_tee_back');
        if (backDef && (effectiveArtworkImage || previewImage)) {
          const backBlobUrl = await generateComposite(
            backDef.bg,
            backDef.defaultPlacement,
            'fabric',
            substrateColor,
            undefined,
            760,
            '1:1'
          );
          if (backBlobUrl) {
            views.push({
              id: 'back',
              label: 'Back View',
              imageUrl: await compressProofImageForShare(backBlobUrl, 760),
            });
            if (backBlobUrl.startsWith('blob:')) {
              URL.revokeObjectURL(backBlobUrl);
            }
          }
        }
      }

      // Add Sleeve / Secondary detail view if enabled
      if (secondaryPrintZone.enabled) {
        views.push({
          id: 'sleeve',
          label: `Detail (${secondaryPrintZone.zoneId.replace(/_/g, ' ')})`,
          imageUrl: frontCompressed,
        });
      }

      const { shareUrl } = createClientProofRecord({
        title: title.trim() || `${currentMockup.name} — Client Proof`,
        brandName: activeBrandKit?.name || 'Kreathief Studio',
        specs: {
          productName: currentMockup.name || 'Studio Mockup',
          garmentColorHex: substrateColor || undefined,
          fabricWash,
          printFinish,
          dpiSummary: printPreflightReport.headline,
          secondaryZone: secondaryPrintZone.enabled ? secondaryPrintZone.zoneId : undefined,
        },
        views,
      });
      setGeneratedProofUrl(shareUrl);
      try {
        await navigator.clipboard?.writeText(shareUrl);
      } catch {
        // Ignore clipboard denial
      }
      addToast('Client Proof Link generated & copied (no client login needed).', 'success');
    } catch (err) {
      log.error('[MockupPanel] Client Proof creation failed', err);
      addToast('Could not generate Client Proof Link.', 'error');
    } finally {
      if (isMountedRef.current) {
        setIsCreatingClientProof(false);
      }
    }
  };

  // Item 17: Save & Apply Full Custom Mockup Presets
  const handleSaveCustomPreset = useCallback(
    (name: string) => {
      const updated = saveCustomMockupPreset({
        name,
        mockupId: activeMockupId,
        cameraTilt,
        lightingPreset: activeLightingPreset,
        shadowIntensity,
        reflectionIntensity,
        lightingBrightness,
        lightingContrast,
        goboOverlay,
        fabricWash,
        substrateColor,
        backdropMode,
        customBackdropColor,
        gradientPreset,
        canvasAspect,
        printFinish,
        artworkTintColor,
        allOverPattern,
        patternRepeatStyle,
        artworkMaskShape,
        placement,
        secondaryPrintZone,
      });
      setCustomPresets(updated);
      addToast(`Saved reusable studio preset "${name}".`, 'success');
    },
    [
      activeMockupId,
      cameraTilt,
      activeLightingPreset,
      shadowIntensity,
      reflectionIntensity,
      lightingBrightness,
      lightingContrast,
      goboOverlay,
      fabricWash,
      substrateColor,
      backdropMode,
      customBackdropColor,
      gradientPreset,
      canvasAspect,
      printFinish,
      artworkTintColor,
      allOverPattern,
      patternRepeatStyle,
      artworkMaskShape,
      placement,
      secondaryPrintZone,
      addToast,
    ]
  );

  const handleApplyCustomPreset = useCallback(
    (preset: CustomMockupPreset) => {
      setCameraTilt(preset.cameraTilt);
      setActiveLightingPreset(preset.lightingPreset);
      setShadowIntensity(preset.shadowIntensity);
      setReflectionIntensity(preset.reflectionIntensity);
      setLightingBrightness(preset.lightingBrightness);
      setLightingContrast(preset.lightingContrast);
      setGoboOverlay(preset.goboOverlay);
      setFabricWash(preset.fabricWash);
      setSubstrateColor(preset.substrateColor);
      setBackdropMode(preset.backdropMode);
      setCustomBackdropColor(preset.customBackdropColor);
      setGradientPreset(preset.gradientPreset);
      setCanvasAspect(preset.canvasAspect);
      setPrintFinish(preset.printFinish);
      setArtworkTintColor(preset.artworkTintColor);
      setAllOverPattern(preset.allOverPattern);
      setPatternRepeatStyle(preset.patternRepeatStyle);
      setArtworkMaskShape(preset.artworkMaskShape);
      setPlacement({ ...preset.placement });
      setSecondaryPrintZone({ ...preset.secondaryPrintZone });
      addToast(`Applied studio preset "${preset.name}" (camera, lighting, wash & zones).`, 'success');
    },
    [addToast]
  );

  const handleDeleteCustomPreset = useCallback((id: string) => {
    setCustomPresets(deleteCustomMockupPreset(id));
  }, []);

  const handleImportCustomPresets = useCallback(
    (imported: CustomMockupPreset[]) => {
      let current = loadCustomMockupPresets();
      for (const item of imported) {
        current = saveCustomMockupPreset({
          name: item.name,
          mockupId: item.mockupId || activeMockupId,
          cameraTilt: item.cameraTilt || { rotateX: 0, rotateY: 0, enabled: false },
          lightingPreset: item.lightingPreset ?? 'softbox',
          shadowIntensity: item.shadowIntensity ?? 1,
          reflectionIntensity: item.reflectionIntensity ?? 0.15,
          lightingBrightness: item.lightingBrightness ?? 100,
          lightingContrast: item.lightingContrast ?? 100,
          goboOverlay: item.goboOverlay || 'none',
          fabricWash: item.fabricWash || 'clean',
          substrateColor: item.substrateColor || '',
          backdropMode: item.backdropMode || 'original',
          customBackdropColor: item.customBackdropColor || '#111218',
          gradientPreset: item.gradientPreset || 'sunset',
          canvasAspect: item.canvasAspect || '1:1',
          printFinish: item.printFinish || 'auto',
          artworkTintColor: item.artworkTintColor || '',
          allOverPattern: Boolean(item.allOverPattern),
          patternRepeatStyle: item.patternRepeatStyle || 'brick',
          artworkMaskShape: item.artworkMaskShape || 'none',
          placement: item.placement,
          secondaryPrintZone: item.secondaryPrintZone || secondaryPrintZone,
        });
      }
      setCustomPresets(current);
      addToast(`Imported ${imported.length} custom mockup preset(s).`, 'success');
    },
    [activeMockupId, secondaryPrintZone, addToast]
  );

  const handleExportTurntableVideo = async (aspectOverride?: '9:16' | '1:1' | '4:5') => {
    const src = aiSceneResult || generatedPreview || currentMockup?.bg;
    if (!src || isExportingTurntable) {
      return;
    }
    const targetAspect = aspectOverride || turntableAspect;
    setIsExportingTurntable(true);
    try {
      addToast(`Rendering 5s 360° Turntable video (${targetAspect})...`, 'info');
      const [{ export3DMockupTurntableVideo }, { downloadBlob }] = await Promise.all([
        import('../../services/videoExportService'),
        import('../../services/exportService'),
      ]);
      const blob = await export3DMockupTurntableVideo(src, {
        aspect: targetAspect,
        durationSeconds: 5,
        fps: 30,
        productLabel: currentMockup?.name?.split('—')[0]?.trim(),
      });
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      downloadBlob(blob, `${currentMockup?.id || 'product'}_360_turntable_${targetAspect.replace(':', 'x')}.${ext}`);
      addToast(`Exported 5s 360° Turntable (${targetAspect} · ${ext.toUpperCase()}).`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '3D Turntable export failed';
      addToast(msg, 'error');
    } finally {
      if (isMountedRef.current) {
        setIsExportingTurntable(false);
      }
    }
  };

  const stepActiveMockup = useCallback(
    (delta: -1 | 1) => {
      if (filteredMockups.length < 2) {
        return;
      }
      const curIdx = filteredMockups.findIndex((m) => m.id === activeMockupId);
      const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + filteredMockups.length) % filteredMockups.length;
      const nextId = filteredMockups[nextIdx]?.id;
      if (nextId) {
        setActiveMockupId(nextId);
        setRecentMockupIds(recordRecentMockupId(nextId));
      }
    },
    [filteredMockups, activeMockupId]
  );

  const libraryProps = {
    variant,
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    filteredMockups,
    activeMockupId,
    setActiveMockupId: (id: string) => {
      setActiveMockupId(id);
      setRecentMockupIds(recordRecentMockupId(id));
      setMobileStudioPane('preview');
    },
    recentCount: recentMockupIds.length,
    batchMode,
    toggleBatchMode,
    selectedMockupIds,
    toggleMockupSelection,
    isBatchGenerating,
    batchProgress,
    generateBatchMockups,
    showFavoritesOnly,
    setShowFavoritesOnly,
    favoriteMockups,
    toggleFavorite,
    suggestedMockups,
    isAnalyzing,
    suggestMockups,
    customMockup,
    handleUploadMockup,
    onDropCustomMockupFile: loadCustomMockupFile,
    onClearCustomMockup: () => {
      setCustomMockup(null);
      if (activeMockupId === 'custom') {
        setActiveMockupId('streetwear_hoodie_flatlay');
      }
    },
    onClearBatchSelection: () => setSelectedMockupIds([]),
    vecteezyResults,
    isSearchingVecteezy,
    APP_STORE_PRESETS,
    generatePreset,
    placement,
    setPlacement,
    isDetecting,
    handleAutoDetect,
    mockups,
    previewImage: effectiveArtworkImage,
    isLightInkActive:
      Boolean(
        artworkTintColor &&
        /^#[0-9a-fA-F]{6}$/.test(artworkTintColor) &&
        0.2126 * parseInt(artworkTintColor.slice(1, 3), 16) +
          0.7152 * parseInt(artworkTintColor.slice(3, 5), 16) +
          0.0722 * parseInt(artworkTintColor.slice(5, 7), 16) >
          165
      ) || invertArtworkInk,
  };

  const controlsProps = {
    variant,
    activeTab,
    setActiveTab,
    placement,
    updatePlacement,
    setPlacement,
    shadowIntensity,
    setShadowIntensity,
    reflectionIntensity,
    setReflectionIntensity,
    lightingBrightness,
    setLightingBrightness,
    lightingContrast,
    setLightingContrast,
    substrateColor,
    setSubstrateColor,
    printFinish,
    setPrintFinish,
    displacementIntensity,
    setDisplacementIntensity,
    useCylindricalWrap,
    setUseCylindricalWrap,
    aiScenePrompt,
    setAiScenePrompt,
    isGeneratingAIScene,
    onGenerateAIScene: handleGenerateAIScene,
    hasAISceneOverride: Boolean(aiSceneResult),
    onResetAIScene: () => setAiSceneResult(null),
    useCornerPinning,
    setUseCornerPinning,
    setCornerPoints,
    curve,
    setCurve,
    perspectivePreset,
    setPerspectivePreset,
    previewContainerSize,
    activeMockupId,
    handleDownload,
    handleDownloadTransparentPng,
    isDownloadingHD,
    exportFormat,
    setExportFormat,
    exportResolution,
    setExportResolution,
    handleAutoDetect,
    isDetecting,
    handleProRender,
    isProGenerating,
    handleAddToCanvas,
    handleSocialPack,
    isGeneratingPack,
    customArtworkName,
    hasCustomArtwork: Boolean(customArtworkRaw),
    hasArtworkToDisplay,
    knockOutWhiteBg,
    setKnockOutWhiteBg,
    invertArtworkInk,
    setInvertArtworkInk,
    artworkTintColor,
    setArtworkTintColor: handleSetArtworkTintColor,
    lowInkContrast,
    onFixInkContrast: handleFixInkContrast,
    onUploadArtwork: handleUploadArtwork,
    onLoadSampleArtwork: handleLoadSampleArtwork,
    hasBrandLogo: Boolean(activeBrandLogoUrl),
    onLoadBrandLogo: handleLoadBrandLogo,
    onClearCustomArtwork: handleClearCustomArtwork,
    sessionArtworks,
    activeSessionArtworkUrl: customArtworkRaw,
    onSelectSessionArtwork: handleSelectSessionArtwork,
    onAssignSessionArtworkToSecondary: handleAssignSessionArtworkToSecondary,
    onApplyMultiZoneCombo: handleApplyMultiZoneCombo,
    activeLightingPreset,
    onApplyLightingPreset: handleApplyLightingPreset,
    onShuffleStudioLook: handleShuffleStudioLook,
    brandColors: activeBrandColors,
    onApplyBrandStyle: handleApplyBrandStyle,
    supportsRecolor: currentSupportsRecolor,
    substrateType: currentSubstrateType,
    backdropMode,
    setBackdropMode,
    customBackdropColor,
    setCustomBackdropColor,
    gradientPreset,
    setGradientPreset,
    canvasAspect,
    setCanvasAspect,
    goboOverlay,
    setGoboOverlay,
    fabricWash,
    setFabricWash,
    proofWatermarkEnabled,
    setProofWatermarkEnabled,
    proofWatermarkText,
    setProofWatermarkText,
    defaultProofWatermarkText: `${activeBrandKit?.name || 'KREATHIEF'} · PROOF`,
    allOverPattern,
    setAllOverPattern,
    patternRepeatStyle,
    setPatternRepeatStyle,
    artworkMaskShape,
    setArtworkMaskShape,
    onGenerateColorwayDrop: handleGenerateColorwayDrop,
    isGeneratingColorwayDrop,
    onGenerateProductDropGrid: handleGenerateProductDropGrid,
    isGeneratingProductGrid,
    onExportStorefrontZip: handleExportStorefrontZip,
    isExportingStorefrontZip,
    onExportColorwayZip: handleExportColorwayZip,
    isExportingColorwayZip,
    onExportTechPack: handleExportTechPack,
    isExportingTechPack,
    secondaryPrintZone,
    setSecondaryPrintZone,
    hasSecondaryArtwork: Boolean(secondaryArtworkSrc),
    onUploadSecondaryArtwork: handleUploadSecondaryArtwork,
    onClearSecondaryArtwork: () => setSecondaryArtworkSrc(null),
    onExportTurntableVideo: () => void handleExportTurntableVideo(),
    isExportingTurntable,
    turntableAspect,
    setTurntableAspect,
    printPreflightReport,
    customPresetsCount: customPresets.length,
    onOpenProModal: (kind: MockupProWorkflowModalKind) => setActiveProModal(kind),
    artboardsList: artboards.map((a, idx) => ({ id: a.id, name: a.name || `Artboard ${idx + 1}` })),
    activeArtboardId,
    onSelectArtboard: (id: string) => {
      setCustomArtworkRaw(null);
      setCustomArtworkName('');
      setActiveArtboardId?.(id);
    },
    savedLooks,
    onSaveCurrentLook: handleSaveCurrentLook,
    onApplySavedLook: handleApplySavedLook,
    onDeleteSavedLook: handleDeleteSavedLook,
    hasCustomStyle,
    onResetStudioLook: handleResetStudioLook,
  };

  if (variant === 'full') {
    return (
      <div className="mockup-studio-root flex flex-col lg:flex-row h-full w-full bg-surface-dark-2 text-white overflow-hidden relative">
        {/* Responsive Mobile/Tablet Mode Bar (< 1024px only; zero desktop footprint) */}
        <div
          data-testid="mockup-mobile-switcher"
          className="flex lg:hidden items-center justify-between gap-2 px-3 py-2 border-b border-white/[0.08] bg-surface-dark-2 shrink-0"
        >
          <div className="grid grid-cols-3 gap-1 flex-1 p-0.5 rounded-xl bg-black/40 border border-white/10">
            {(
              [
                { id: 'products', label: 'Products' },
                { id: 'preview', label: 'Preview' },
                { id: 'style', label: 'Style' },
              ] as const
            ).map((pane) => (
              <button
                key={pane.id}
                type="button"
                data-testid={`mockup-mobile-tab-${pane.id}`}
                onClick={() => setMobileStudioPane(pane.id)}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  mobileStudioPane === pane.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {pane.label}
              </button>
            ))}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Mockup Studio"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300 hover:text-white shrink-0"
            >
              <Icons.X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className={`${mobileStudioPane === 'products' ? 'flex' : 'hidden'} lg:flex flex-1 lg:flex-none min-h-0`}>
          <MockupLibrary {...libraryProps} onClose={onClose} />
        </div>

        <div
          className={`${
            mobileStudioPane === 'preview' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col items-center justify-center p-4 lg:p-6 pb-16 bg-surface-dark-1 relative overflow-hidden min-h-0`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDraggingArtwork) {
              setIsDraggingArtwork(true);
            }
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) {
              setIsDraggingArtwork(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingArtwork(false);
            const file = e.dataTransfer?.files?.[0];
            if (file) {
              loadArtworkFile(file);
            }
          }}
        >
          {isDraggingArtwork && (
            <div className="absolute inset-4 z-30 rounded-2xl border-2 border-dashed border-white/60 bg-black/75 backdrop-blur-md flex flex-col items-center justify-center gap-2 pointer-events-none">
              <Icons.Upload className="w-8 h-8 text-white" />
              <span className="text-xs font-semibold text-white">Drop PNG, SVG, or JPG logo to preview on product</span>
            </div>
          )}
          {(detectedSurfaceInfo || aiSceneResult) && (
            <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
              {detectedSurfaceInfo && (
                <div className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-[10px] font-semibold text-cyan-200 flex items-center gap-1.5 backdrop-blur-md">
                  <Icons.Magic className="w-3 h-3 text-cyan-300" />
                  <span>
                    {detectedSurfaceInfo.surfaceName} · {detectedSurfaceInfo.substrateType}
                  </span>
                </div>
              )}
              {aiSceneResult && (
                <div className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-semibold text-emerald-200 backdrop-blur-md">
                  <span>AI Scene Active</span>
                </div>
              )}
            </div>
          )}

          <div
            ref={previewContainerRef}
            className="w-full h-full flex items-center justify-center relative max-w-3xl max-h-[calc(100vh-210px)]"
          >
            {show3dMeshStudio ? (
              <div className="w-full max-w-xl max-h-full overflow-y-auto custom-scrollbar p-1">
                <ImageTo3dMeshSection
                  currentMockupPreview={aiSceneResult || generatedPreview || previewImage}
                  productName={currentMockup?.name || 'Studio Mockup'}
                  onAdd3dSnapshotToCanvas={(pngDataUrl, customName) => onAddToCanvas(pngDataUrl, customName, 1)}
                  onBackTo2d={() => setShow3dMeshStudio(false)}
                />
              </div>
            ) : isGenerating ? (
              <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/75 border border-white/15 backdrop-blur-md text-[10px] font-medium text-zinc-200 pointer-events-none">
                <div className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
                <span>Updating preview...</span>
              </div>
            ) : null}
            {!show3dMeshStudio &&
              (generatedPreview || currentMockup?.bg ? (
                showComparison ? (
                  <div
                    data-testid="mockup-compare-stage"
                    className="relative inline-flex items-center justify-center max-w-full max-h-[calc(100vh-190px)] rounded-xl overflow-hidden shadow-2xl border border-white/10 select-none"
                  >
                    {/* Base layer (LEFT side): Original Blank Product */}
                    <img
                      src={currentMockup.bg}
                      draggable={false}
                      className="block max-w-full max-h-[calc(100vh-190px)] object-contain"
                      alt="Blank product"
                    />

                    {/* Clipped overlay (RIGHT side): Styled Mockup Preview */}
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 0 0 ${comparisonPosition}%)` }}
                    >
                      <img
                        src={aiSceneResult || generatedPreview || currentMockup.bg}
                        draggable={false}
                        className="w-full h-full object-contain"
                        alt="Mockup preview"
                      />
                    </div>

                    {/* Interactive wipe divider aligned tightly to the image edges */}
                    <div
                      role="slider"
                      aria-label="Before and after comparison divider"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(comparisonPosition)}
                      tabIndex={0}
                      className="absolute inset-y-0 w-0.5 bg-white/95 cursor-ew-resize shadow-[0_0_16px_rgba(0,0,0,0.85)]"
                      style={{ left: `${comparisonPosition}%` }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowLeft') {
                          e.preventDefault();
                          setComparisonPosition((p) => Math.max(0, p - 4));
                        } else if (e.key === 'ArrowRight') {
                          e.preventDefault();
                          setComparisonPosition((p) => Math.min(100, p + 4));
                        }
                      }}
                      onPointerDown={(e) => {
                        const container = e.currentTarget.parentElement;
                        if (!container) {
                          return;
                        }
                        const rect = container.getBoundingClientRect();
                        e.currentTarget.setPointerCapture(e.pointerId);

                        const handleMove = (moveEvent: PointerEvent) => {
                          const x = moveEvent.clientX - rect.left;
                          const newPos = Math.max(0, Math.min(100, (x / Math.max(1, rect.width)) * 100));
                          setComparisonPosition(newPos);
                        };
                        const handleUp = () => {
                          document.removeEventListener('pointermove', handleMove);
                          document.removeEventListener('pointerup', handleUp);
                        };
                        document.addEventListener('pointermove', handleMove);
                        document.addEventListener('pointerup', handleUp);
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 bg-white text-zinc-950 rounded-full flex items-center justify-center shadow-[0_4px_18px_rgba(0,0,0,0.55)] border border-black/15">
                        <Icons.ChevronLeft className="w-3.5 h-3.5 -mr-0.5" />
                        <Icons.ChevronRight className="w-3.5 h-3.5 -ml-0.5" />
                      </div>
                    </div>

                    <div className="absolute top-3 left-3 bg-black/75 border border-white/15 px-2.5 py-1 rounded-full backdrop-blur-md pointer-events-none">
                      <span className="text-[9.5px] font-semibold text-zinc-200 uppercase tracking-wider">Blank</span>
                    </div>
                    <div className="absolute top-3 right-3 bg-black/75 border border-white/15 px-2.5 py-1 rounded-full backdrop-blur-md pointer-events-none">
                      <span className="text-[9.5px] font-semibold text-white uppercase tracking-wider">Mockup</span>
                    </div>
                  </div>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Interactive Mockup Preview Stage — drag or use arrow keys to nudge placement"
                    className="relative group select-none cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-xl transition-transform duration-300 ease-out"
                    style={
                      isMacroZoom
                        ? {
                            transform: 'scale(2.1)',
                            transformOrigin: `${Math.min(85, Math.max(15, placement.left + placement.width / 2))}% ${Math.min(85, Math.max(15, placement.top + placement.width / 2))}%`,
                          }
                        : undefined
                    }
                    onKeyDown={(e) => {
                      if (useCornerPinning) {
                        return;
                      }
                      const step = e.shiftKey ? 5 : 1;
                      if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        flashKeyboardNudgeHud();
                        setPlacement((p) => ({ ...p, left: Math.max(-20, p.left - step) }));
                      } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        flashKeyboardNudgeHud();
                        setPlacement((p) => ({ ...p, left: Math.min(95, p.left + step) }));
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        flashKeyboardNudgeHud();
                        setPlacement((p) => ({ ...p, top: Math.max(-20, p.top - step) }));
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        flashKeyboardNudgeHud();
                        setPlacement((p) => ({ ...p, top: Math.min(95, p.top + step) }));
                      } else if (e.key === '+' || e.key === '=') {
                        e.preventDefault();
                        flashKeyboardNudgeHud();
                        setPlacement((p) => ({ ...p, width: Math.min(95, p.width + 2) }));
                      } else if (e.key === '-' || e.key === '_') {
                        e.preventDefault();
                        flashKeyboardNudgeHud();
                        setPlacement((p) => ({ ...p, width: Math.max(8, p.width - 2) }));
                      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                        e.preventDefault();
                        void handleDownload();
                      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.shiftKey) {
                        e.preventDefault();
                        handleRedoPlacement();
                      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                        e.preventDefault();
                        handleRedoPlacement();
                      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                        e.preventDefault();
                        handleUndoPlacement();
                      } else if (e.key.toLowerCase() === 'c') {
                        e.preventDefault();
                        pushPlacementUndo(placement);
                        setPlacement((p) => ({ ...p, left: 50 - p.width / 2 }));
                      } else if (e.key.toLowerCase() === 'b') {
                        e.preventDefault();
                        setShowComparison((v) => !v);
                      } else if (e.key.toLowerCase() === 'm') {
                        e.preventDefault();
                        setIsMacroZoom((v) => !v);
                      } else if (e.key.toLowerCase() === 'i') {
                        e.preventDefault();
                        handleShuffleStudioLook();
                      } else if (e.key.toLowerCase() === 'f') {
                        e.preventDefault();
                        if (currentMockup?.id && currentMockup.id !== 'custom') {
                          const alreadyFav = favoriteMockups.includes(currentMockup.id);
                          toggleFavorite(currentMockup.id);
                          addToast(
                            alreadyFav
                              ? `Removed "${currentMockup.name}" from favorites.`
                              : `Saved "${currentMockup.name}" to favorites.`,
                            'info'
                          );
                        }
                      } else if (e.key === ' ') {
                        e.preventDefault();
                        setIsPeekingOriginal(true);
                      } else if (e.key === '[') {
                        e.preventDefault();
                        stepActiveMockup(-1);
                      } else if (e.key === ']') {
                        e.preventDefault();
                        stepActiveMockup(1);
                      } else if (e.key === '0') {
                        e.preventDefault();
                        const def = getMockupById(activeMockupId);
                        if (def) {
                          pushPlacementUndo(placement);
                          delete placementByMockupRef.current[activeMockupId];
                          setPlacement(def.defaultPlacement);
                        }
                      }
                    }}
                    onKeyUp={(e) => {
                      if (e.key === ' ') {
                        setIsPeekingOriginal(false);
                      }
                    }}
                    onBlur={() => setIsPeekingOriginal(false)}
                    onDoubleClick={() => {
                      if (useCornerPinning) {
                        return;
                      }
                      setPlacement((prev) => ({ ...prev, left: 50 - prev.width / 2 }));
                    }}
                    onWheel={(e) => {
                      if (useCornerPinning || !hasArtworkToDisplay) {
                        return;
                      }
                      e.preventDefault();
                      const step = e.deltaY < 0 ? 2 : -2;
                      setPlacement((p) => {
                        const nextW = Math.max(8, Math.min(130, p.width + step));
                        const cx = p.left + p.width / 2;
                        const cy = p.top + p.width / 2;
                        return {
                          ...p,
                          width: nextW,
                          left: Math.max(-20, Math.min(95, cx - nextW / 2)),
                          top: Math.max(-20, Math.min(95, cy - nextW / 2)),
                        };
                      });
                    }}
                    onPointerDown={(e) => {
                      if (useCornerPinning) {
                        return;
                      }
                      const rect = e.currentTarget.getBoundingClientRect();
                      if (!rect.width || !rect.height) {
                        return;
                      }
                      const startX = e.clientX;
                      const startY = e.clientY;
                      const startLeft = placement.left;
                      const startTop = placement.top;
                      const w = placement.width;
                      pushPlacementUndo(placement);
                      setIsDraggingPlacement(true);
                      const target = e.currentTarget;
                      target.setPointerCapture(e.pointerId);

                      const onMove = (ev: PointerEvent) => {
                        const innerW = Math.max(1, (rect.width * framedProductBounds.width) / 100);
                        const innerH = Math.max(1, (rect.height * framedProductBounds.height) / 100);
                        const dxPct = ((ev.clientX - startX) / innerW) * 100;
                        const dyPct = ((ev.clientY - startY) / innerH) * 100;
                        let nextLeft = Math.max(-20, Math.min(95, startLeft + dxPct));
                        let nextTop = Math.max(-20, Math.min(95, startTop + dyPct));

                        // Magnetic center snap (within 2% of horizontal/vertical center)
                        const centerX = nextLeft + w / 2;
                        const snapX = Math.abs(centerX - 50) < 2;
                        if (snapX) {
                          nextLeft = 50 - w / 2;
                        }
                        const snapY = Math.abs(nextTop - 32) < 2;
                        if (snapY) {
                          nextTop = 32;
                        }

                        setSnapGuides({ x: snapX, y: snapY });
                        setPlacement((prev) => ({ ...prev, left: nextLeft, top: nextTop }));
                      };
                      const onUp = () => {
                        setIsDraggingPlacement(false);
                        setSnapGuides({ x: false, y: false });
                        document.removeEventListener('pointermove', onMove);
                        document.removeEventListener('pointerup', onUp);
                      };
                      document.addEventListener('pointermove', onMove);
                      document.addEventListener('pointerup', onUp);
                    }}
                  >
                    <img
                      src={
                        isPeekingOriginal
                          ? currentMockup.bg
                          : aiSceneResult || (hasArtworkToDisplay ? generatedPreview : null) || currentMockup.bg
                      }
                      draggable={false}
                      className="max-w-full max-h-[calc(100vh-190px)] object-contain shadow-2xl rounded-xl border border-white/10"
                      style={
                        backdropMode === 'transparent' && !aiSceneResult
                          ? {
                              background: 'repeating-conic-gradient(#27272a 0% 25%, #18181b 0% 50%) 50% / 16px 16px',
                            }
                          : undefined
                      }
                      alt="Mockup preview"
                    />
                    {/* Instant CSS overlay fallback only during initial first-paint before worker returns */}
                    {hasArtworkToDisplay && !generatedPreview && !aiSceneResult && effectiveArtworkImage && (
                      <img
                        src={effectiveArtworkImage}
                        alt=""
                        aria-hidden="true"
                        className="absolute pointer-events-none object-contain"
                        style={{
                          top: `${placement.top}%`,
                          left: `${placement.left}%`,
                          width: `${placement.width}%`,
                          transform: `rotate(${placement.rotate || 0}deg)`,
                          opacity: placement.opacity ?? 0.9,
                          mixBlendMode: placement.blendMode === 'multiply' ? 'multiply' : 'normal',
                        }}
                      />
                    )}
                    {isPeekingOriginal && (
                      <div
                        data-testid="mockup-peek-original-badge"
                        className="absolute top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/80 border border-white/20 text-[10px] font-semibold text-white uppercase tracking-wider pointer-events-none"
                      >
                        Original Blank
                      </div>
                    )}
                    {/* Calm first-run logo onboarding pill (visible ONLY when canvas & upload are both empty) */}
                    {!hasArtworkToDisplay && !aiSceneResult && !isDraggingArtwork && (
                      <div
                        data-testid="mockup-empty-artwork-prompt"
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-2 px-3 py-2 rounded-full bg-[#0C0C10]/95 border border-white/20 shadow-[0_12px_36px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                      >
                        <input
                          ref={stageLogoUploadRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={(e) => {
                            handleUploadArtwork(e);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                        <span className="text-[10.5px] text-zinc-300 whitespace-nowrap hidden sm:inline">
                          Drop or paste logo
                        </span>
                        <button
                          type="button"
                          data-testid="mockup-stage-upload-btn"
                          onClick={() => stageLogoUploadRef.current?.click()}
                          className="px-2.5 py-1 rounded-full bg-white text-zinc-950 hover:bg-zinc-200 text-[10.5px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors"
                        >
                          <Icons.Upload className="w-3 h-3" />
                          <span>Upload Logo</span>
                        </button>
                        {activeBrandLogoUrl && (
                          <button
                            type="button"
                            data-testid="mockup-stage-brand-logo-btn"
                            onClick={handleLoadBrandLogo}
                            className="px-2.5 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[10.5px] font-semibold whitespace-nowrap transition-colors"
                          >
                            Brand Logo
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="mockup-stage-sample-btn"
                          onClick={handleLoadSampleArtwork}
                          className="px-2.5 py-1 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 text-[10.5px] font-semibold whitespace-nowrap transition-colors"
                        >
                          Try Sample
                        </button>
                      </div>
                    )}
                    {/* Magnetic Center Snap Guides */}
                    {snapGuides.x && (
                      <div className="absolute inset-y-0 left-1/2 w-px bg-cyan-400/80 pointer-events-none" />
                    )}
                    {snapGuides.y && (
                      <div className="absolute inset-x-0 top-[32%] h-px bg-cyan-400/80 pointer-events-none" />
                    )}
                    {/* Calibrated Garment Safe-Print-Area Guide (aligned across 1:1, 4:5, 9:16, and 16:9 frames) */}
                    {(isDraggingPlacement || isResizingDirect) &&
                      currentMockup?.defaultPlacement &&
                      !useCornerPinning &&
                      !allOverPattern && (
                        <div
                          data-testid="mockup-safe-print-zone"
                          className="absolute border border-emerald-400/45 rounded-md bg-emerald-400/[0.04] pointer-events-none"
                          style={{
                            top: `${framedProductBounds.top + (Math.max(4, currentMockup.defaultPlacement.top - currentMockup.defaultPlacement.width * 0.14) * framedProductBounds.height) / 100}%`,
                            left: `${framedProductBounds.left + (Math.max(6, currentMockup.defaultPlacement.left - currentMockup.defaultPlacement.width * 0.14) * framedProductBounds.width) / 100}%`,
                            width: `${(Math.min(88, currentMockup.defaultPlacement.width * 1.28) * framedProductBounds.width) / 100}%`,
                            height: `${(Math.min(88, currentMockup.defaultPlacement.width * 1.28) * framedProductBounds.height) / 100}%`,
                          }}
                        >
                          <span className="absolute -top-4 left-1 text-[8.5px] font-mono uppercase tracking-wider text-emerald-300/85 bg-black/60 px-1 rounded">
                            Print Zone
                          </span>
                        </div>
                      )}
                    {/* Direct On-Stage Artwork Resize & Rotate Bounding Box (aligned across 1:1, 4:5, 9:16, 16:9) */}
                    {hasArtworkToDisplay && !useCornerPinning && !aiSceneResult && !allOverPattern && (
                      <div
                        data-testid="mockup-direct-frame"
                        className={`absolute aspect-square border border-dashed border-white/75 rounded-sm pointer-events-none transition-opacity duration-150 ${
                          isResizingDirect || isRotatingDirect ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                        style={{
                          top: `${framedProductBounds.top + (placement.top * framedProductBounds.height) / 100}%`,
                          left: `${framedProductBounds.left + (placement.left * framedProductBounds.width) / 100}%`,
                          width: `${(placement.width * framedProductBounds.width) / 100}%`,
                          transform: `rotate(${placement.rotate || 0}deg)`,
                        }}
                      >
                        {/* Top Rotation Stem + Handle */}
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
                          <button
                            type="button"
                            data-testid="mockup-rotate-handle"
                            aria-label="Rotate artwork"
                            title="Drag to rotate (snaps to 0 deg, hold Shift for 15 deg steps)"
                            className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#090A0F] shadow-md pointer-events-auto cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
                            onPointerDown={(ev) => {
                              ev.stopPropagation();
                              const frameEl = ev.currentTarget.closest(
                                '[data-testid="mockup-direct-frame"]'
                              ) as HTMLElement | null;
                              const rect = frameEl?.getBoundingClientRect();
                              if (!rect) {
                                return;
                              }
                              pushPlacementUndo(placement);
                              setIsRotatingDirect(true);
                              const centerX = rect.left + rect.width / 2;
                              const centerY = rect.top + rect.height / 2;
                              const startAngle = Math.atan2(ev.clientY - centerY, ev.clientX - centerX);
                              const startRot = placement.rotate || 0;
                              ev.currentTarget.setPointerCapture(ev.pointerId);

                              const onRotMove = (mv: PointerEvent) => {
                                const curAngle = Math.atan2(mv.clientY - centerY, mv.clientX - centerX);
                                let deg = startRot + ((curAngle - startAngle) * 180) / Math.PI;
                                if (mv.shiftKey) {
                                  deg = Math.round(deg / 15) * 15;
                                } else if (Math.abs(deg) <= 3.5) {
                                  deg = 0;
                                } else {
                                  deg = Math.round(deg);
                                }
                                deg = Math.max(-180, Math.min(180, deg));
                                setPlacement((p) => ({ ...p, rotate: deg }));
                              };
                              const onRotUp = () => {
                                setIsRotatingDirect(false);
                                document.removeEventListener('pointermove', onRotMove);
                                document.removeEventListener('pointerup', onRotUp);
                              };
                              document.addEventListener('pointermove', onRotMove);
                              document.addEventListener('pointerup', onRotUp);
                            }}
                          />
                          <div className="w-px h-2.5 bg-white/75" />
                        </div>
                        {isRotatingDirect && (
                          <div className="absolute -top-12 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#0C0C10]/90 border border-white/20 text-[10px] font-mono text-white whitespace-nowrap">
                            {Math.round(placement.rotate || 0)}&deg;
                          </div>
                        )}
                        {(
                          [
                            { id: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize', sx: -1 },
                            { id: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize', sx: 1 },
                            { id: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize', sx: -1 },
                            { id: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize', sx: 1 },
                          ] as const
                        ).map((handle) => (
                          <button
                            key={handle.id}
                            type="button"
                            data-testid={`mockup-resize-handle-${handle.id}`}
                            aria-label={`Resize artwork (${handle.id})`}
                            className={`absolute ${handle.cls} w-3 h-3 rounded-full bg-white border-2 border-[#090A0F] shadow-md pointer-events-auto hover:scale-125 transition-transform`}
                            onPointerDown={(ev) => {
                              ev.stopPropagation();
                              const stageEl = ev.currentTarget.closest('[role="region"]') as HTMLElement | null;
                              const rect = stageEl?.getBoundingClientRect();
                              if (!rect || !rect.width) {
                                return;
                              }
                              pushPlacementUndo(placement);
                              setIsResizingDirect(true);
                              const startX = ev.clientX;
                              const startW = placement.width;
                              const startCenterX = placement.left + placement.width / 2;
                              const startCenterY = placement.top + placement.width / 2;
                              ev.currentTarget.setPointerCapture(ev.pointerId);

                              const onResizeMove = (mv: PointerEvent) => {
                                const innerW = Math.max(1, (rect.width * framedProductBounds.width) / 100);
                                const dxPct = ((mv.clientX - startX) / innerW) * 100 * handle.sx;
                                const nextW = Math.max(8, Math.min(130, startW + dxPct * 1.6));
                                const nextLeft = Math.max(-20, Math.min(95, startCenterX - nextW / 2));
                                const nextTop = Math.max(-20, Math.min(95, startCenterY - nextW / 2));
                                setPlacement((p) => ({ ...p, width: nextW, left: nextLeft, top: nextTop }));
                              };
                              const onResizeUp = () => {
                                setIsResizingDirect(false);
                                document.removeEventListener('pointermove', onResizeMove);
                                document.removeEventListener('pointerup', onResizeUp);
                              };
                              document.addEventListener('pointermove', onResizeMove);
                              document.addEventListener('pointerup', onResizeUp);
                            }}
                          />
                        ))}
                      </div>
                    )}
                    {/* Direct On-Stage Drag & Resize Handle for 2nd Print Hit (Sleeve / Neck / Hem) */}
                    {hasArtworkToDisplay &&
                      secondaryPrintZone.enabled &&
                      currentSubstrateType === 'fabric' &&
                      !useCornerPinning &&
                      !aiSceneResult &&
                      !allOverPattern && (
                        <div
                          data-testid="mockup-2nd-direct-frame"
                          title="Drag to move 2nd print hit directly on product"
                          className={`absolute aspect-square border border-dashed rounded-sm pointer-events-auto cursor-grab active:cursor-grabbing transition-all duration-150 ${
                            isDraggingSecondary || isResizingSecondary
                              ? 'border-emerald-300 bg-emerald-400/15 opacity-100'
                              : 'border-emerald-400/80 bg-emerald-400/[0.04] opacity-0 group-hover:opacity-100 hover:border-emerald-300'
                          }`}
                          style={{
                            top: `${framedProductBounds.top + (secondaryPrintZone.top * framedProductBounds.height) / 100}%`,
                            left: `${framedProductBounds.left + (secondaryPrintZone.left * framedProductBounds.width) / 100}%`,
                            width: `${(secondaryPrintZone.width * framedProductBounds.width) / 100}%`,
                            transform: `rotate(${secondaryPrintZone.rotate || 0}deg)`,
                          }}
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            const stageEl = ev.currentTarget.closest('[role="region"]') as HTMLElement | null;
                            const rect = stageEl?.getBoundingClientRect();
                            if (!rect || !rect.width || !rect.height) {
                              return;
                            }
                            setIsDraggingSecondary(true);
                            const startX = ev.clientX;
                            const startY = ev.clientY;
                            const startL = secondaryPrintZone.left;
                            const startT = secondaryPrintZone.top;
                            const startW = secondaryPrintZone.width;
                            ev.currentTarget.setPointerCapture(ev.pointerId);

                            const onSecMove = (mv: PointerEvent) => {
                              const innerW = Math.max(1, (rect.width * framedProductBounds.width) / 100);
                              const innerH = Math.max(1, (rect.height * framedProductBounds.height) / 100);
                              const dxPct = ((mv.clientX - startX) / innerW) * 100;
                              const dyPct = ((mv.clientY - startY) / innerH) * 100;
                              const clamped = clampSecondaryZonePosition(startL + dxPct, startT + dyPct, startW);
                              setSecondaryPrintZone((prev) => ({
                                ...prev,
                                left: clamped.left,
                                top: clamped.top,
                              }));
                            };
                            const onSecUp = () => {
                              setIsDraggingSecondary(false);
                              document.removeEventListener('pointermove', onSecMove);
                              document.removeEventListener('pointerup', onSecUp);
                            };
                            document.addEventListener('pointermove', onSecMove);
                            document.addEventListener('pointerup', onSecUp);
                          }}
                        >
                          <span className="absolute -top-4 left-0 text-[8px] font-mono uppercase tracking-wider text-emerald-200 bg-black/75 border border-emerald-400/35 px-1 rounded whitespace-nowrap pointer-events-none">
                            2nd
                          </span>
                          <button
                            type="button"
                            data-testid="mockup-2nd-resize-handle"
                            aria-label="Resize 2nd print hit"
                            className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#090A0F] shadow-md pointer-events-auto cursor-nwse-resize hover:scale-125 transition-transform"
                            onPointerDown={(ev) => {
                              ev.stopPropagation();
                              const stageEl = ev.currentTarget.closest('[role="region"]') as HTMLElement | null;
                              const rect = stageEl?.getBoundingClientRect();
                              if (!rect || !rect.width) {
                                return;
                              }
                              setIsResizingSecondary(true);
                              const startX = ev.clientX;
                              const startW = secondaryPrintZone.width;
                              const startL = secondaryPrintZone.left;
                              const startT = secondaryPrintZone.top;
                              ev.currentTarget.setPointerCapture(ev.pointerId);

                              const onSecResize = (mv: PointerEvent) => {
                                const innerW = Math.max(1, (rect.width * framedProductBounds.width) / 100);
                                const dxPct = ((mv.clientX - startX) / innerW) * 100;
                                const clamped = clampSecondaryZonePosition(startL, startT, startW + dxPct * 1.4);
                                setSecondaryPrintZone((prev) => ({
                                  ...prev,
                                  width: clamped.width,
                                }));
                              };
                              const onSecResizeUp = () => {
                                setIsResizingSecondary(false);
                                document.removeEventListener('pointermove', onSecResize);
                                document.removeEventListener('pointerup', onSecResizeUp);
                              };
                              document.addEventListener('pointermove', onSecResize);
                              document.addEventListener('pointerup', onSecResizeUp);
                            }}
                          />
                        </div>
                      )}
                    {useCornerPinning && cornerPoints && (
                      <CornerHandles
                        cornerPoints={cornerPoints}
                        onCornerChange={handleCornerChange}
                        containerWidth={previewContainerSize.width}
                        containerHeight={previewContainerSize.height}
                        isVisible={useCornerPinning}
                      />
                    )}
                  </div>
                )
              ) : (
                <span className="text-gray-600 font-bold uppercase tracking-widest animate-pulse">
                  Generating Live Preview...
                </span>
              ))}
          </div>

          {/* Live Centered / Coordinate HUD Pill during direct drag, resize, or keyboard nudge */}
          {(isDraggingPlacement ||
            isResizingDirect ||
            isNudgingKeyboard ||
            isDraggingSecondary ||
            isResizingSecondary) &&
            !show3dMeshStudio && (
              <div
                data-testid="mockup-coord-hud"
                className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1 rounded-full bg-[#0C0C10]/95 border border-white/20 backdrop-blur-md text-[10px] font-mono text-white pointer-events-none shadow-lg"
              >
                {isDraggingSecondary || isResizingSecondary ? (
                  <span className="text-emerald-300">
                    2nd Print · X {Math.round(secondaryPrintZone.left)}% · Y {Math.round(secondaryPrintZone.top)}% · W{' '}
                    {Math.round(secondaryPrintZone.width)}% ({formatEstimatedPrintInches(secondaryPrintZone.width)})
                  </span>
                ) : (
                  <span>
                    X {Math.round(placement.left)}% · Y {Math.round(placement.top)}% · W {Math.round(placement.width)}%
                    {currentSubstrateType === 'fabric' ? ` (${formatEstimatedPrintInches(placement.width)})` : ''}
                  </span>
                )}
                {snapGuides.x && !isDraggingSecondary && !isResizingSecondary && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                    CENTERED
                  </span>
                )}
              </div>
            )}

          {/* Always-visible centered Stage Dock pinned cleanly below product */}
          {!useCornerPinning && (
            <div
              data-testid="mockup-stage-dock"
              className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2.5 py-1.5 bg-[#0C0C10]/95 backdrop-blur-xl rounded-full border border-white/15 shadow-[0_8px_32px_rgba(0,0,0,0.75)] max-w-[96%] overflow-x-auto no-scrollbar"
            >
              <div className="flex items-center gap-0.5 shrink-0">
                {filteredMockups.length > 1 && (
                  <button
                    type="button"
                    data-testid="mockup-prev-product-btn"
                    onClick={() => stepActiveMockup(-1)}
                    aria-label="Previous mockup product"
                    title="Previous product ([)"
                    className="w-5 h-5 flex items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <Icons.ChevronLeft className="w-3 h-3" />
                  </button>
                )}
                <span className="text-[10px] font-medium text-zinc-200 px-1 max-w-[105px] xl:max-w-[135px] truncate hidden md:inline">
                  {currentMockup?.name || 'Studio Mockup'}
                </span>
                {filteredMockups.length > 1 && (
                  <button
                    type="button"
                    data-testid="mockup-next-product-btn"
                    onClick={() => stepActiveMockup(1)}
                    aria-label="Next mockup product"
                    title="Next product (])"
                    className="w-5 h-5 flex items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <Icons.ChevronRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              {!show3dMeshStudio && hasArtworkToDisplay && lowInkContrast && (
                <>
                  <span className="w-px h-3.5 bg-white/15 hidden md:inline-block" aria-hidden="true" />
                  <button
                    type="button"
                    data-testid="mockup-fix-contrast-btn"
                    onClick={handleFixInkContrast}
                    className="text-[10px] font-semibold text-amber-200 hover:text-white px-2 py-0.5 rounded-full bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/40 whitespace-nowrap transition-colors"
                    title="Artwork ink blends into garment color — click to apply crisp high-contrast ink"
                  >
                    Fix Ink Contrast
                  </button>
                </>
              )}
              {!show3dMeshStudio && (
                <>
                  <span className="w-px h-3.5 bg-white/15 hidden md:inline-block" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => {
                      pushPlacementUndo(placement);
                      setPlacement((prev) => ({ ...prev, left: 50 - prev.width / 2 }));
                    }}
                    className="px-2 py-0.5 rounded-full text-[10px] font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors"
                    title="Center artwork horizontally (C)"
                  >
                    Center
                  </button>
                  {canUndoPlacement && (
                    <button
                      type="button"
                      data-testid="mockup-undo-placement-btn"
                      onClick={handleUndoPlacement}
                      className="px-2 py-0.5 rounded-full text-[10px] font-medium text-amber-300 hover:text-amber-200 hover:bg-white/10 transition-colors"
                      title="Undo placement change (Ctrl+Z)"
                    >
                      Undo
                    </button>
                  )}
                  {Math.round(placement.rotate || 0) !== Math.round(currentMockup?.defaultPlacement?.rotate || 0) && (
                    <button
                      type="button"
                      data-testid="mockup-straighten-btn"
                      onClick={() => {
                        pushPlacementUndo(placement);
                        setPlacement((prev) => ({
                          ...prev,
                          rotate: currentMockup?.defaultPlacement?.rotate || 0,
                        }));
                      }}
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono text-zinc-200 hover:text-white bg-white/[0.08] hover:bg-white/15 transition-colors"
                      title="Reset artwork rotation without losing position or size"
                    >
                      {Math.round(placement.rotate || 0)}&deg; &rarr;{' '}
                      {Math.round(currentMockup?.defaultPlacement?.rotate || 0)}&deg;
                    </button>
                  )}
                  <div className="flex items-center gap-0.5 bg-white/[0.06] rounded-full px-1 py-0.5">
                    <button
                      type="button"
                      aria-label="Scale down artwork"
                      onClick={() => setPlacement((prev) => ({ ...prev, width: Math.max(10, prev.width - 4) }))}
                      className="w-5 h-5 flex items-center justify-center text-xs font-bold text-zinc-200 hover:text-white hover:bg-white/10 rounded-full"
                    >
                      -
                    </button>
                    <span className="text-[10px] font-mono text-zinc-200 px-1">{Math.round(placement.width)}%</span>
                    <button
                      type="button"
                      aria-label="Scale up artwork"
                      onClick={() => setPlacement((prev) => ({ ...prev, width: Math.min(140, prev.width + 4) }))}
                      className="w-5 h-5 flex items-center justify-center text-xs font-bold text-zinc-200 hover:text-white hover:bg-white/10 rounded-full"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="mockup-macro-zoom-btn"
                    aria-pressed={isMacroZoom}
                    onClick={() => setIsMacroZoom((v) => !v)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold transition-colors ${
                      isMacroZoom ? 'bg-white text-zinc-950' : 'text-zinc-300 hover:text-white hover:bg-white/10'
                    }`}
                    title="Inspect print finish at 2x macro zoom (M)"
                  >
                    {isMacroZoom ? '2x' : '1x'}
                  </button>
                </>
              )}
              {generatedPreview && (
                <>
                  <span className="w-px h-3.5 bg-white/15" aria-hidden="true" />
                  {!show3dMeshStudio && (
                    <button
                      type="button"
                      data-testid="mockup-dock-compare-btn"
                      aria-pressed={showComparison}
                      onClick={() => setShowComparison((v) => !v)}
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                        showComparison
                          ? 'bg-white text-zinc-950 font-semibold'
                          : 'text-zinc-300 hover:text-white hover:bg-white/10'
                      }`}
                      title="Compare before and after blank product (B)"
                    >
                      <Icons.Compare className="w-3 h-3" />
                      <span className="hidden xl:inline">Compare</span>
                    </button>
                  )}
                  {!show3dMeshStudio && (
                    <button
                      type="button"
                      data-testid="mockup-dock-copy-btn"
                      onClick={handleCopyToClipboard}
                      className="px-1.5 py-0.5 rounded-full text-[10px] font-medium text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                      title="Copy HD PNG directly to clipboard"
                    >
                      <Icons.Copy className="w-3 h-3" />
                      <span className="hidden xl:inline">Copy</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="mockup-full-3d-mesh-toggle"
                    aria-pressed={show3dMeshStudio}
                    onClick={() => setShow3dMeshStudio((v) => !v)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                      show3dMeshStudio
                        ? 'bg-emerald-400 text-zinc-950'
                        : 'text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/15'
                    }`}
                    title="Switch between 2D Stage and Interactive 3D Mesh (.GLB)"
                  >
                    <Icons.Layers className="w-3 h-3" />
                    <span>{show3dMeshStudio ? '2D' : '3D'}</span>
                  </button>
                </>
              )}
              {!show3dMeshStudio && (
                <button
                  type="button"
                  onClick={() => {
                    const def = getMockupById(activeMockupId);
                    if (def) {
                      pushPlacementUndo(placement);
                      delete placementByMockupRef.current[activeMockupId];
                      setPlacement(def.defaultPlacement);
                    }
                    setSecondaryPrintZone((prev) => ({ ...prev, enabled: false }));
                    setIsMacroZoom(false);
                  }}
                  className="px-2 py-0.5 rounded-full text-[10px] font-medium text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                  title="Reset artwork placement (0)"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                data-testid="mockup-shortcuts-btn"
                aria-expanded={showShortcutsHelp}
                onClick={() => setShowShortcutsHelp((v) => !v)}
                className={`w-4 h-4 rounded-full border text-[9.5px] font-mono flex items-center justify-center shrink-0 hidden sm:flex transition-colors ${
                  showShortcutsHelp
                    ? 'bg-white text-zinc-950 border-white font-bold'
                    : 'border-white/20 text-zinc-400 hover:text-white hover:border-white/40'
                }`}
                title="View keyboard & gesture shortcuts"
                aria-label="Mockup studio keyboard shortcuts"
              >
                ?
              </button>
            </div>
          )}
          {showShortcutsHelp && !useCornerPinning && (
            <div
              ref={shortcutsPopoverRef}
              data-testid="mockup-shortcuts-popover"
              className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 w-[340px] max-w-[92vw] p-3 rounded-xl bg-[#0F1016] border border-white/20 shadow-[0_14px_40px_rgba(0,0,0,0.85)] text-[10.5px] text-zinc-200 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Mockup Studio Shortcuts</span>
                <button
                  type="button"
                  onClick={() => setShowShortcutsHelp(false)}
                  aria-label="Close shortcuts"
                  className="text-zinc-400 hover:text-white text-xs px-1"
                >
                  ×
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Move / Scale</span>
                  <span className="font-mono text-zinc-100">Drag / Wheel</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Prev / Next</span>
                  <span className="font-mono text-zinc-100">[ / ]</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Peek Blank</span>
                  <span className="font-mono text-zinc-100">Hold Space</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Compare</span>
                  <span className="font-mono text-zinc-100">B</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Center / Reset</span>
                  <span className="font-mono text-zinc-100">C / 0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">2x Macro</span>
                  <span className="font-mono text-zinc-100">M</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Inspire Look</span>
                  <span className="font-mono text-zinc-100">I</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Favorite</span>
                  <span className="font-mono text-zinc-100">F</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Paste Logo</span>
                  <span className="font-mono text-zinc-100">Ctrl+V</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Undo / Redo</span>
                  <span className="font-mono text-zinc-100">Ctrl+Z / Y</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Exit 3D/Cmp</span>
                  <span className="font-mono text-zinc-100">Esc</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Download</span>
                  <span className="font-mono text-zinc-100">Ctrl+S</span>
                </div>
              </div>
            </div>
          )}
          {/* Streamlined Phone-First Bottom Action Dock (< 1024px only; zero desktop footprint) */}
          <div
            data-testid="mockup-mobile-action-dock"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0A0A0E]/95 backdrop-blur-2xl border-t border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
          >
            <button
              type="button"
              onClick={() => setMobileStudioPane('products')}
              className="flex-1 py-2 px-2 rounded-xl bg-white/[0.06] border border-white/10 text-[11px] font-bold text-zinc-200 active:scale-95 transition-all"
            >
              Blanks
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileStudioPane('style');
                handleShuffleStudioLook();
              }}
              className="flex-1 py-2 px-2 rounded-xl bg-white/[0.06] border border-white/10 text-[11px] font-bold text-zinc-200 active:scale-95 transition-all"
            >
              Shuffle
            </button>
            <button
              type="button"
              disabled={isExportingStorefrontZip}
              onClick={() => void handleExportStorefrontZip()}
              className="flex-1 py-2 px-2 rounded-xl bg-white/[0.08] border border-white/15 text-[11px] font-bold text-white active:scale-95 transition-all disabled:opacity-50"
            >
              {isExportingStorefrontZip ? 'ZIP...' : 'ZIP Pack'}
            </button>
            <button
              type="button"
              onClick={() => void handleAddToCanvas()}
              className="flex-[1.3] py-2 px-3 rounded-xl bg-white text-black text-[11px] font-black uppercase tracking-wide active:scale-95 transition-all"
            >
              Use Mockup
            </button>
          </div>
        </div>

        <div className={`${mobileStudioPane === 'style' ? 'flex' : 'hidden'} lg:flex flex-1 lg:flex-none min-h-0`}>
          <MockupControls {...controlsProps} />
        </div>
        <MockupProWorkflowsModal
          activeModal={activeProModal}
          onClose={() => setActiveProModal(null)}
          brandName={activeBrandKit?.name || 'Brand'}
          brandColors={activeBrandColors}
          hasArtwork={hasArtworkToDisplay}
          isGenerating10Kit={isGenerating10Kit}
          brandKit10Progress={brandKit10Progress}
          brandKit10Pieces={brandKit10Pieces}
          onUploadLogoFor10Kit={handleUploadLogoFor10Kit}
          onRun10PieceBrandKit={() => void handleRun10PieceBrandKit()}
          onDownload10PieceBrandKitZip={() => void handleDownload10PieceBrandKitZip()}
          onAdd10PieceBoardToCanvas={() => void handleAdd10PieceBoardToCanvas()}
          activeProductName={currentMockup?.name || 'Studio Mockup'}
          placementWidthPct={placement.width}
          substrateType={currentSubstrateType}
          printFinish={printFinish}
          batchSkus={batchSkus}
          setBatchSkus={setBatchSkus}
          isExportingBatchSku={isExportingBatchSku}
          batchSkuProgress={batchSkuProgress}
          onExportBatchMultiSkuZip={() => void handleExportBatchMultiSkuZip()}
          isCreatingClientProof={isCreatingClientProof}
          generatedProofUrl={generatedProofUrl}
          onCreateClientProof={(title) => void handleCreateClientProof(title)}
          customPresets={customPresets}
          onSaveCustomPreset={handleSaveCustomPreset}
          onApplyCustomPreset={handleApplyCustomPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          onImportCustomPresets={handleImportCustomPresets}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-surface-dark-2">
      <MockupLibrary {...libraryProps} />

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-6">
        <div className="bg-surface-dark-3 rounded-xl border border-gray-800 overflow-hidden">
          <div className="p-3 border-b border-gray-800 flex justify-between items-center bg-surface-dark-2">
            <span className="text-xs font-bold text-gray-300">Preview</span>
            <button
              onClick={() => setIsLive(!isLive)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-bold border transition-all ${
                isLive
                  ? 'bg-red-900/20 border-red-500/50 text-red-400 animate-pulse'
                  : 'bg-gray-800 border-gray-700 text-gray-400'
              }`}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-red-500' : 'bg-gray-500'}`} />
              {isLive ? 'LIVE SYNC' : 'SYNC OFF'}
            </button>
          </div>

          <div
            ref={previewContainerRef}
            className="aspect-video relative bg-surface-dark-2 flex items-center justify-center p-4 overflow-hidden"
          >
            {isGenerating && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                <div className="animate-spin w-6 h-6 border-2 border-brand-600 border-t-transparent rounded-full" />
              </div>
            )}
            {generatedPreview ? (
              <div
                className="relative w-full h-full flex items-center justify-center group select-none cursor-grab active:cursor-grabbing"
                onDoubleClick={() => {
                  if (useCornerPinning) {
                    return;
                  }
                  setPlacement((prev) => ({ ...prev, left: 50 - prev.width / 2 }));
                }}
                onPointerDown={(e) => {
                  if (useCornerPinning) {
                    return;
                  }
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (!rect.width || !rect.height) {
                    return;
                  }
                  const startX = e.clientX;
                  const startY = e.clientY;
                  const startLeft = placement.left;
                  const startTop = placement.top;
                  const w = placement.width;
                  e.currentTarget.setPointerCapture(e.pointerId);

                  const onMove = (ev: PointerEvent) => {
                    const dxPct = ((ev.clientX - startX) / rect.width) * 100;
                    const dyPct = ((ev.clientY - startY) / rect.height) * 100;
                    let nextLeft = Math.max(-20, Math.min(95, startLeft + dxPct));
                    let nextTop = Math.max(-20, Math.min(95, startTop + dyPct));
                    const snapX = Math.abs(nextLeft + w / 2 - 50) < 2.5;
                    if (snapX) {
                      nextLeft = 50 - w / 2;
                    }
                    const snapY = Math.abs(nextTop - 32) < 2.5;
                    if (snapY) {
                      nextTop = 32;
                    }
                    setSnapGuides({ x: snapX, y: snapY });
                    setPlacement((prev) => ({ ...prev, left: nextLeft, top: nextTop }));
                  };
                  const onUp = () => {
                    setSnapGuides({ x: false, y: false });
                    document.removeEventListener('pointermove', onMove);
                    document.removeEventListener('pointerup', onUp);
                  };
                  document.addEventListener('pointermove', onMove);
                  document.addEventListener('pointerup', onUp);
                }}
              >
                <img
                  src={aiSceneResult || generatedPreview}
                  draggable={false}
                  className="max-w-full max-h-full object-contain shadow-2xl rounded"
                  alt="Mockup preview"
                />
                {snapGuides.x && (
                  <div className="absolute inset-y-0 left-1/2 w-px bg-cyan-400/80 pointer-events-none" />
                )}
                {snapGuides.y && (
                  <div className="absolute inset-x-0 top-[32%] h-px bg-cyan-400/80 pointer-events-none" />
                )}
                {useCornerPinning && cornerPoints && (
                  <CornerHandles
                    cornerPoints={cornerPoints}
                    onCornerChange={handleCornerChange}
                    containerWidth={previewContainerSize.width - 32}
                    containerHeight={previewContainerSize.height - 32}
                    isVisible={useCornerPinning}
                  />
                )}
              </div>
            ) : (
              <span className="text-gray-600 text-xs">Generating preview...</span>
            )}
          </div>

          <MockupControls {...controlsProps} />
        </div>

        <button
          onClick={handleAddToCanvas}
          className="w-full py-2 bg-gray-800 text-gray-300 hover:text-white border border-gray-700 rounded text-xs font-bold transition-colors"
        >
          Add Mockup to Canvas
        </button>
        <button
          onClick={handleSocialPack}
          disabled={isGeneratingPack || !previewImage}
          className="w-full py-2 bg-gradient-to-r from-brand-600/20 to-accent/20 text-brand-400 hover:text-white border border-brand-600/30 hover:border-brand-600 rounded text-xs font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-40"
        >
          {isGeneratingPack ? (
            <div className="animate-spin w-3 h-3 border-2 border-brand-600 border-t-transparent rounded-full" />
          ) : (
            <Icons.Layers className="w-3.5 h-3.5" />
          )}
          {isGeneratingPack ? 'Generating Pack...' : 'Social Pack (3 slides)'}
        </button>
        <button
          type="button"
          disabled={isGenerating || !(aiSceneResult || generatedPreview)}
          onClick={async () => {
            const src = aiSceneResult || generatedPreview;
            if (!src) {
              return;
            }
            try {
              addToast('Rendering 5s 3D Turntable video...', 'info');
              const [{ export3DMockupTurntableVideo }, { downloadBlob }] = await Promise.all([
                import('../../services/videoExportService'),
                import('../../services/exportService'),
              ]);
              const blob = await export3DMockupTurntableVideo(src, { durationSeconds: 5, fps: 30 });
              const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
              downloadBlob(blob, `${currentMockup?.id || 'product'}_3d_turntable.${ext}`);
              addToast(`Exported 5s 3D Turntable (${ext.toUpperCase()})!`, 'success');
            } catch (err: any) {
              addToast(err?.message || '3D Turntable export failed', 'error');
            }
          }}
          className="w-full py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 hover:text-white border border-emerald-500/30 rounded text-xs font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-40"
        >
          <Icons.Film className="w-3.5 h-3.5" />
          Export 5s 3D Turntable MP4
        </button>

        {/* Image-to-3D Mesh (.glb) via Trellis / Hunyuan 3D (Task 18) */}
        <ImageTo3dMeshSection
          currentMockupPreview={aiSceneResult || generatedPreview || previewImage}
          onAdd3dSnapshotToCanvas={(pngDataUrl, customName) => onAddToCanvas(pngDataUrl, customName, 1)}
        />
      </div>

      {showModal && previewImage && <MockupModal designImage={previewImage} onClose={() => setShowModal(false)} />}
      <MockupProWorkflowsModal
        activeModal={activeProModal}
        onClose={() => setActiveProModal(null)}
        brandName={activeBrandKit?.name || 'Brand'}
        brandColors={activeBrandColors}
        hasArtwork={hasArtworkToDisplay}
        isGenerating10Kit={isGenerating10Kit}
        brandKit10Progress={brandKit10Progress}
        brandKit10Pieces={brandKit10Pieces}
        onUploadLogoFor10Kit={handleUploadLogoFor10Kit}
        onRun10PieceBrandKit={() => void handleRun10PieceBrandKit()}
        onDownload10PieceBrandKitZip={() => void handleDownload10PieceBrandKitZip()}
        onAdd10PieceBoardToCanvas={() => void handleAdd10PieceBoardToCanvas()}
        activeProductName={currentMockup?.name || 'Studio Mockup'}
        placementWidthPct={placement.width}
        substrateType={currentSubstrateType}
        printFinish={printFinish}
        batchSkus={batchSkus}
        setBatchSkus={setBatchSkus}
        isExportingBatchSku={isExportingBatchSku}
        batchSkuProgress={batchSkuProgress}
        onExportBatchMultiSkuZip={() => void handleExportBatchMultiSkuZip()}
        isCreatingClientProof={isCreatingClientProof}
        generatedProofUrl={generatedProofUrl}
        onCreateClientProof={(title) => void handleCreateClientProof(title)}
        customPresets={customPresets}
        onSaveCustomPreset={handleSaveCustomPreset}
        onApplyCustomPreset={handleApplyCustomPreset}
        onDeleteCustomPreset={handleDeleteCustomPreset}
        onImportCustomPresets={handleImportCustomPresets}
      />
    </div>
  );
};
export default function MockupPanelWrapped(props: React.ComponentProps<typeof MockupPanel>) {
  return (
    <PanelErrorBoundary panelName="Mockup">
      <MockupPanel {...props} />
    </PanelErrorBoundary>
  );
}
