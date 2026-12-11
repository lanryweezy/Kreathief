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
import { v4 as uuidv4 } from 'uuid';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { MockupLibrary } from './MockupLibrary';
import { MockupControls } from './MockupControls';
import type { PrintFinish } from '../../workers/mockup.worker';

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
  const canvasBackgroundColor = useStore((state) => state.canvasBackgroundColor);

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
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeTab, setActiveTab] = useState<'placement' | 'effects' | 'presets'>('placement');
  const [activeMockupId, setActiveMockupId] = useState<string>('boxy_tee_front');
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
  const workerQueueRef = useRef<Promise<any>>(Promise.resolve());

  useEffect(() => {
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
      imageCacheRef.current.clear();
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

  const [vecteezyResults, setVecteezyResults] = useState<
    { id: string; preview_url: string; thumbnail_url?: string; title?: string }[]
  >([]);
  const [isSearchingVecteezy] = useState(false);

  const [suggestedMockups, setSuggestedMockups] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const storeActiveTab = useStore((state) => state.activeTab);
  const globalIntent = useStore((state) => state.agentIntent);
  useEffect(() => {
    if (storeActiveTab === 'MOCKUP' && globalIntent && globalIntent !== searchQuery) {
      setSearchQuery(globalIntent);
    }
  }, [storeActiveTab, globalIntent]);
  const APP_STORE_PRESETS = {
    'Streetwear Drop': ['boxy_tee_front', 'onyx_streetwear_tee', 'heavyweight_hoodie', 'vintage_dad_cap_charcoal'],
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

  const handleUploadMockup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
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
      const designUrl = await captureDesign();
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

  const generateBatchMockups = async () => {
    if (selectedMockupIds.length === 0) {
      return;
    }

    setIsBatchGenerating(true);
    let generatedCount = 0;
    setBatchProgress({ current: 0, total: selectedMockupIds.length, name: '' });
    addToast(`Generating ${selectedMockupIds.length} mockups...`, 'info');

    try {
      const designUrl = await captureDesign();
      if (!designUrl) {
        throw new Error('Failed to capture design');
      }

      for (let i = 0; i < selectedMockupIds.length; i++) {
        const mockupId = selectedMockupIds[i];
        const mockup = getMockupById(mockupId);
        if (!mockup) {
          continue;
        }

        setBatchProgress({ current: i + 1, total: selectedMockupIds.length, name: mockup.name });

        const hdBgUrl = toHighResMockupUrl(mockup.bg, 2000);
        const blobUrl = await generateComposite(hdBgUrl, mockup.defaultPlacement, mockup.substrateType);
        if (!blobUrl) {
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

      addToast(`Generated ${generatedCount} mockup${generatedCount === 1 ? '' : 's'}!`, 'success');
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
  const [substrateColor, setSubstrateColor] = useState<string>('');
  const [printFinish, setPrintFinish] = useState<PrintFinish>('auto');
  const [displacementIntensity, setDisplacementIntensity] = useState<number>(10);
  const [useCylindricalWrap, setUseCylindricalWrap] = useState<boolean>(false);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [isDownloadingHD, setIsDownloadingHD] = useState(false);
  const [aiScenePrompt, setAiScenePrompt] = useState('');
  const [isGeneratingAIScene, setIsGeneratingAIScene] = useState(false);
  const [aiSceneResult, setAiSceneResult] = useState<string | null>(null);

  const liveIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const mockups = useMemo(() => {
    if (searchQuery.trim()) {
      return searchMockups(searchQuery);
    }
    return getMockupsByCategory(activeCategory);
  }, [activeCategory, searchQuery]);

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
        defaultPlacement: placement,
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
    return mockups.find((m) => m.id === activeMockupId) || mockups[0];
  }, [activeMockupId, mockups, customMockup, vecteezyResults]);

  useEffect(() => {
    if (currentMockup) {
      setAiSceneResult(null);
      if (currentMockup.id !== 'custom') {
        setDetectedSurfaceInfo(null);
      }
      setPlacement(currentMockup.defaultPlacement);
      setCornerPoints(null);
      setCurve(0);
      setPerspectivePreset('flat');
      const def = currentMockup as { displacementIntensity?: number; substrateType?: string };
      setDisplacementIntensity(def.displacementIntensity ?? (def.substrateType === 'fabric' ? 12 : 4));
      setUseCylindricalWrap(def.substrateType === 'cylindrical');
    }
  }, [currentMockup]);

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

  useEffect(() => {
    const timer = setTimeout(() => {
      captureDesign();
    }, 500);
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

  const generateComposite = async (
    bgOverride?: string,
    placementOverride?: MockupPlacement,
    substrateTypeOverride?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device'
  ): Promise<string | null> => {
    if (!previewImage) {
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
      const [bgImg, designImg] = await Promise.all([loadCachedImage(targetBgSrc), loadCachedImage(previewImage)]);

      const [bgBitmap, designBitmap] = await Promise.all([createImageBitmap(bgImg), createImageBitmap(designImg)]);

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

          worker.postMessage(
            {
              bgBitmap,
              designBitmap,
              placement: {
                ...targetPlacement,
                useCornerPinning: placementOverride ? false : useCornerPinning,
                curve: placementOverride ? 0 : curve,
              },
              cornerPoints: !placementOverride && useCornerPinning ? cornerPoints : undefined,
              shadowIntensity,
              reflectionIntensity,
              lightingBrightness,
              lightingContrast,
              substrateColor,
              displacementIntensity: placementOverride
                ? targetSubstrate === 'fabric'
                  ? 12
                  : 4
                : displacementIntensity,
              useCylindricalWrap: placementOverride ? targetSubstrate === 'cylindrical' : useCylindricalWrap,
              substrateType: targetSubstrate,
              printFinish,
            },
            [bgBitmap, designBitmap]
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
      if (!previewImage) {
        return;
      }
      if (active && isMountedRef.current) {
        setIsGenerating(true);
      }
      const url = await generateComposite();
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
    const timer = setTimeout(update, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    placement,
    previewImage,
    currentMockup,
    shadowIntensity,
    reflectionIntensity,
    lightingBrightness,
    lightingContrast,
    substrateColor,
    printFinish,
    displacementIntensity,
    useCylindricalWrap,
    useCornerPinning,
    cornerPoints,
    curve,
  ]);

  const handleDownload = async () => {
    if (!previewImage || isDownloadingHD) {
      return;
    }
    setIsDownloadingHD(true);
    try {
      const hdUrl = toHighResMockupUrl(currentMockup.bg, 2400);
      const exportUrl = aiSceneResult || (await generateComposite(hdUrl)) || generatedPreview;
      if (exportUrl) {
        const link = document.createElement('a');
        link.href = exportUrl;
        link.download = `${(currentMockup?.name || 'mockup').toLowerCase().replace(/\s/g, '-')}-hd-mockup.jpg`;
        link.click();
        if (exportUrl !== generatedPreview && exportUrl !== aiSceneResult && exportUrl.startsWith('blob:')) {
          setTimeout(() => URL.revokeObjectURL(exportUrl), 5000);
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
      const designUrl = await captureDesign();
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
    const activeSrc = aiSceneResult || generatedPreview;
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
    if (!previewImage || !currentMockup) {
      return;
    }
    setIsGeneratingPack(true);
    try {
      const { generateScenePack } = await import('../../services/mockupScenePack');
      const activeComposite = aiSceneResult || generatedPreview;
      const result = await generateScenePack(previewImage, activeMockupId, activeComposite, placement);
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

  const libraryProps = {
    variant,
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    filteredMockups,
    activeMockupId,
    setActiveMockupId,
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
    vecteezyResults,
    isSearchingVecteezy,
    APP_STORE_PRESETS,
    generatePreset,
    placement,
    setPlacement,
    isDetecting,
    handleAutoDetect,
    mockups,
    previewImage,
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
    handleProRender,
    isProGenerating,
    handleAddToCanvas,
    handleSocialPack,
    isGeneratingPack,
  };

  if (variant === 'full') {
    return (
      <div className="flex h-full w-full bg-surface-dark-2 text-white overflow-hidden relative">
        <MockupLibrary {...libraryProps} onClose={onClose} />

        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-surface-dark-1 relative">
          {generatedPreview && (
            <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
              {detectedSurfaceInfo && (
                <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-[10px] font-bold text-cyan-200 flex items-center gap-1.5">
                  <Icons.Magic className="w-3 h-3 text-cyan-300" />
                  <span>
                    {detectedSurfaceInfo.surfaceName} · {detectedSurfaceInfo.substrateType} ·{' '}
                    {detectedSurfaceInfo.lightingDirection} light
                  </span>
                </div>
              )}
              {aiSceneResult && (
                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-200 flex items-center gap-1.5">
                  <span>Logo-Safe AI Scene Active</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleCopyToClipboard}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1.5 bg-surface-dark-3 text-gray-300 border border-gray-700 hover:border-white/25 hover:text-white"
                title="Copy HD Mockup to Clipboard"
              >
                <Icons.Copy className="w-3.5 h-3.5" />
                Copy HD
              </button>
              <button
                onClick={() => setShowComparison(!showComparison)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-2 ${
                  showComparison
                    ? 'bg-brand-600 text-white shadow-lg shadow-purple-900/30'
                    : 'bg-surface-dark-3 text-gray-400 border border-gray-700 hover:border-white/20'
                }`}
              >
                <Icons.Compare className="w-3.5 h-3.5" />
                Before/After
              </button>
            </div>
          )}

          <div
            ref={previewContainerRef}
            className="w-full h-full flex items-center justify-center relative max-w-4xl max-h-[80vh]"
          >
            {isGenerating && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-xl">
                <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
              </div>
            )}
            {generatedPreview ? (
              showComparison ? (
                <div className="relative w-full h-full flex items-center justify-center">
                  <div className="relative w-full h-full flex items-center justify-center">
                    <img
                      src={currentMockup.bg}
                      className="max-w-full max-h-full object-contain shadow-2xl rounded-xl border border-white/5"
                      alt="Blank product"
                    />
                  </div>

                  <div
                    className="absolute inset-0 overflow-hidden rounded-xl"
                    style={{ clipPath: `inset(0 ${100 - comparisonPosition}% 0 0)` }}
                  >
                    <img
                      src={generatedPreview}
                      className="max-w-full max-h-full object-contain shadow-2xl border border-white/5"
                      alt="Mockup preview"
                    />
                  </div>

                  <div
                    className="absolute inset-y-0 w-1 bg-brand-600 cursor-ew-resize shadow-[0_0_20px_rgba(125,42,232,0.5)]"
                    style={{ left: `${comparisonPosition}%` }}
                    onPointerDown={(e) => {
                      const container = e.currentTarget.parentElement;
                      if (!container) {
                        return;
                      }
                      const rect = container.getBoundingClientRect();
                      e.currentTarget.setPointerCapture(e.pointerId);

                      const handleMove = (moveEvent: PointerEvent) => {
                        const x = moveEvent.clientX - rect.left;
                        const newPos = Math.max(0, Math.min(100, (x / rect.width) * 100));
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
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-brand-600 rounded-full flex items-center justify-center shadow-lg">
                      <Icons.ChevronLeft className="w-4 h-4 text-white" />
                      <Icons.ChevronRight className="w-4 h-4 text-white" />
                    </div>
                  </div>

                  <div className="absolute top-4 left-4 bg-black/70 px-3 py-1.5 rounded-lg backdrop-blur-sm">
                    <span className="text-[10px] font-bold text-white uppercase tracking-wider">Before</span>
                  </div>
                  <div className="absolute top-4 right-4 bg-black/70 px-3 py-1.5 rounded-lg backdrop-blur-sm">
                    <span className="text-[10px] font-bold text-white uppercase tracking-wider">After</span>
                  </div>
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Interactive Mockup Preview Stage — drag or use arrow keys to nudge placement"
                  className="relative group select-none cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-xl"
                  onKeyDown={(e) => {
                    if (useCornerPinning) {
                      return;
                    }
                    const step = e.shiftKey ? 5 : 1;
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      setPlacement((p) => ({ ...p, left: Math.max(-20, p.left - step) }));
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      setPlacement((p) => ({ ...p, left: Math.min(95, p.left + step) }));
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setPlacement((p) => ({ ...p, top: Math.max(-20, p.top - step) }));
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setPlacement((p) => ({ ...p, top: Math.min(95, p.top + step) }));
                    } else if (e.key === '+' || e.key === '=') {
                      e.preventDefault();
                      setPlacement((p) => ({ ...p, width: Math.min(95, p.width + 2) }));
                    } else if (e.key === '-' || e.key === '_') {
                      e.preventDefault();
                      setPlacement((p) => ({ ...p, width: Math.max(8, p.width - 2) }));
                    }
                  }}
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
                    const target = e.currentTarget;
                    target.setPointerCapture(e.pointerId);

                    const onMove = (ev: PointerEvent) => {
                      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
                      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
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
                    className="max-w-full max-h-full object-contain shadow-2xl rounded-xl border border-white/5"
                    alt="Mockup preview"
                  />
                  {/* Magnetic Center Snap Guides */}
                  {snapGuides.x && (
                    <div className="absolute inset-y-0 left-1/2 w-px bg-cyan-400/80 pointer-events-none" />
                  )}
                  {snapGuides.y && (
                    <div className="absolute inset-x-0 top-[32%] h-px bg-cyan-400/80 pointer-events-none" />
                  )}
                  {!useCornerPinning && (
                    <div
                      className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <span className="px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded-md text-[10px] font-medium text-gray-200">
                        Drag to move · Double-click to center
                      </span>
                      <div className="flex items-center gap-1 bg-black/75 backdrop-blur-sm rounded-md p-0.5 border border-white/10 pointer-events-auto">
                        <button
                          type="button"
                          aria-label="Scale down artwork"
                          onClick={() => setPlacement((prev) => ({ ...prev, width: Math.max(10, prev.width - 4) }))}
                          className="px-2 py-0.5 text-xs font-bold text-gray-200 hover:text-white hover:bg-white/10 rounded"
                        >
                          -
                        </button>
                        <span className="text-[10px] font-mono text-gray-300 px-1">{Math.round(placement.width)}%</span>
                        <button
                          type="button"
                          aria-label="Scale up artwork"
                          onClick={() => setPlacement((prev) => ({ ...prev, width: Math.min(140, prev.width + 4) }))}
                          className="px-2 py-0.5 text-xs font-bold text-gray-200 hover:text-white hover:bg-white/10 rounded"
                        >
                          +
                        </button>
                      </div>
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
            )}
          </div>
        </div>

        <MockupControls {...controlsProps} />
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
      </div>

      {showModal && previewImage && <MockupModal designImage={previewImage} onClose={() => setShowModal(false)} />}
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
