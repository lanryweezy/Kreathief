import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Icons } from '../../constants';
import { ShapeLayer, ImageLayer, AspectRatio } from '../../types';
import { iconScoutService } from '../../services/iconScoutService';
import * as freepikService from '../../services/freepikService';
import * as materialIconService from '../../services/materialIconService';
import * as lucideIconService from '../../services/lucideIconService';
import * as iconifyService from '../../services/iconifyService';
import { AssetCacheService } from '../../services/AssetCacheService';
import * as stickerService from '../../services/stickerService';
import { searchBrandLogos } from '../../services/logoDevService';
import { generateImageWithModel } from '../../services/imageGenService';
import { getAIErrorMessage, getErrorDetails, ErrorCode } from '../../utils/errorMessages';
import { aiModelsService } from '../../services/aiModelsService';
import { removeBackground } from '../../utils/imageProcessor';
import DOMPurify from 'dompurify';
import { SHAPE_LIBRARY } from '../../constants/shapeLibrary';
import { FRAME_LIBRARY, FramePreset, FrameSubcategory } from '../../constants/frameLibrary';
import {
  STUDIO_3D_PROPS,
  STUDIO_3D_TYPOGRAPHY_PRESETS,
  STUDIO_3D_TYPOGRAPHY_MATERIALS,
  CURATED_VECTOR_PACKS,
  ATMOSPHERIC_GRADIENTS,
  MATERIAL_PATTERN_PACK,
  build3DTypographySvg,
  get3DTypographyDimensions,
  Typography3DMaterial,
  Typography3DCategory,
  AtmosphericGradientPreset,
  MaterialPatternPreset,
} from '../../constants/studioAssetsLibrary';
import {
  CORE_VECTOR_GRAPHIC_PACKS,
  PremiumGraphicAsset,
  PremiumGraphicPack,
} from '../../constants/coreVectorGraphicPacks';
import { loadNb3Catalog, getCachedNb3Catalog } from '../../services/nb3PackCatalogLoader';
import type { Studio3DProp } from '../../constants/studioAssetsLibrary';
import { packMatchesCategory, PackCategory } from '../../constants/massiveAssetCatalog';
import {
  isAssetStarred,
  loadRecentAssets,
  loadStarredAssets,
  matchesAssetDiscoveryFilter,
  recordRecentAsset,
  toggleStarredAsset,
  type AssetDiscoveryFilter,
  type DiscoverableAsset,
} from '../../utils/assetDiscoveryPrefs';
import { AssetHoverZoomPreview, DiscoveryFilterChipsBar, RecentAssetsStrip } from './elements/AssetDiscoveryControls';
import { fetchCloudStudioPacks, searchCloudStudioAssets } from '../../services/cloudAssetsService';
import { DANFO_ASSETS } from '../../constants/danfoAssetsPack';
import {
  FLUENT_3D_CATALOG,
  searchFluent3D,
  Fluent3DCategory,
  ICONIFY_CURATED_PACKS,
  buildIconifySvgUrl,
  PROMO_BADGE_SHAPES,
  PROMO_BADGE_PALETTES,
  PromoBadgeShape,
  buildEditablePromoBadgeSvg,
} from '../../services/scalableAssetsService';
import { ElementSkeleton } from '../Skeleton';
import { PanelHeader } from './PanelHeader';
import { SearchInput } from '../SearchInput';
import { AssetThumbnail } from '../AssetThumbnail';

import { useStore } from '../../store/useStore';
import { generateLayerId } from '../../utils/layers/layerUtils';
import { log } from '../../utils/log';
import { fuzzyMatch } from '../../utils/search';
import { getRecentShapes, saveRecentShape } from './elements/elementsHelpers';
import { buildQrSvg, formatQrPayload, QrMode, QrStyle } from '../../utils/qrGenerator';
import { buildChartSvg, parseChartDataInput, ChartType } from '../../utils/chartSvgGenerator';

type ShapeCategory =
  | 'all'
  | 'basic'
  | 'frames'
  | 'blobs'
  | 'badges'
  | 'geometric'
  | 'decorative'
  | 'ui'
  | 'arrows'
  | 'stars';
type FilterCategory =
  | 'all'
  | 'christmas'
  | 'danfo'
  | 'packs'
  | 'fluent-3d'
  | 'promo-badges'
  | 'qr-codes'
  | 'charts'
  | 'frames'
  | '3d'
  | '3d-type'
  | 'illustrations'
  | 'gradients'
  | 'ai-generate'
  | 'shapes'
  | 'stickers'
  | 'icons'
  | 'logos';

type AIAssetStyle = '3d-object' | 'vector-sticker' | '3d-letter' | 'sketch';

import {
  ALL_CHRISTMAS_COLLECTION,
  FramePreviewThumb,
  PACK_CATEGORY_TABS,
  svgToDataUrl,
  type RemoteAsset,
  type ShapePreset as BaseShapePreset,
} from './elements/ElementsPanelPrimitives';

type ShapePreset = BaseShapePreset<ShapeCategory>;

export const ElementsPanel = () => {
  const addLayer = useStore((state) => state.addLayer);
  const canvasSize = useStore((state) => state.canvasSize);
  const brandKits = useStore((state) => state.brandKits);
  const activeBrandKitId = useStore((state) => state.activeBrandKitId);
  const activeBrandKit = useMemo(
    () => brandKits.find((k) => k.id === activeBrandKitId) || brandKits[0] || null,
    [brandKits, activeBrandKitId]
  );

  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');
  const [selectedCategory, setSelectedCategory] = useState<ShapeCategory>('all');
  const [selectedFrameSubcat, setSelectedFrameSubcat] = useState<FrameSubcategory | 'all'>('all');
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [fluent3DCat, setFluent3DCat] = useState<Fluent3DCategory>('all');
  const [badgeText, setBadgeText] = useState('50% OFF');
  const [badgeShape, setBadgeShape] = useState<PromoBadgeShape>('starburst');
  const [badgePaletteId, setBadgePaletteId] = useState(PROMO_BADGE_PALETTES[0].id);

  // Branded Vector QR Code Studio state
  const [qrMode, setQrMode] = useState<QrMode>('url');
  const [qrText, setQrText] = useState('https://kreathief.com');
  const [qrWhatsappNumber, setQrWhatsappNumber] = useState('+2348000000000');
  const [qrWhatsappMessage, setQrWhatsappMessage] = useState('Hi, I want to place an order');
  const [qrWifiSsid, setQrWifiSsid] = useState('StudioGuestWiFi');
  const [qrWifiPassword, setQrWifiPassword] = useState('');
  const [qrEmailAddress, setQrEmailAddress] = useState('hello@kreathief.com');
  const [qrEmailSubject, setQrEmailSubject] = useState('Design Inquiry');
  const [qrFgColor, setQrFgColor] = useState('#0B0D14');
  const [qrBgColor, setQrBgColor] = useState('#FFFFFF');
  const [qrStyle, setQrStyle] = useState<QrStyle>('rounded');
  const [qrCaption, setQrCaption] = useState('SCAN ME');

  // Vector Chart & KPI Studio state
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [chartTitle, setChartTitle] = useState('Quarterly Revenue Growth');
  const [chartDataRaw, setChartDataRaw] = useState('Q1: 42\nQ2: 68\nQ3: 84\nQ4: 112');
  const [chartTheme, setChartTheme] = useState<'dark' | 'light'>('dark');
  const [chartPalette, setChartPalette] = useState<string[]>(['#7C3AED', '#06B6D4', '#10B981', '#F59E0B', '#EC4899']);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategory, setExpandedCategory] = useState<FilterCategory | null>(null);
  const [packCategory, setPackCategory] = useState<'all' | PackCategory>('all');
  const [visiblePackItems, setVisiblePackItems] = useState(24);
  const [visiblePacksLimit, setVisiblePacksLimit] = useState(16);
  const [cloudPacks, setCloudPacks] = useState<PremiumGraphicPack[]>([]);
  const [nb3Packs, setNb3Packs] = useState<PremiumGraphicPack[]>(() => getCachedNb3Catalog()?.packs || []);
  const [nb3ChristmasAssets, setNb3ChristmasAssets] = useState<PremiumGraphicAsset[]>(
    () => getCachedNb3Catalog()?.christmasAssets || []
  );
  const [nb3StudioProps, setNb3StudioProps] = useState<Studio3DProp[]>(() => getCachedNb3Catalog()?.studioProps || []);
  const [starredAssets, setStarredAssets] = useState<DiscoverableAsset[]>(loadStarredAssets);
  const [recentAssets, setRecentAssets] = useState<DiscoverableAsset[]>(loadRecentAssets);
  const [discoveryFilter, setDiscoveryFilter] = useState<AssetDiscoveryFilter>('all');
  const [showStarredOnly, setShowStarredOnly] = useState(false);
  const [hoveredAsset, setHoveredAsset] = useState<DiscoverableAsset | null>(null);

  // 3D Typography customizer state
  const [custom3DChar, setCustom3DChar] = useState('2027');
  const [custom3DMaterial, setCustom3DMaterial] = useState<Typography3DMaterial>('liquid-chrome');
  const [type3DCategory, setType3DCategory] = useState<Typography3DCategory>('all');

  // Inline AI Isolated Asset Generator state
  const [aiAssetPrompt, setAiAssetPrompt] = useState('');
  const [aiAssetStyle, setAiAssetStyle] = useState<AIAssetStyle>('3d-object');
  const [isGeneratingAsset, setIsGeneratingAsset] = useState(false);
  const [aiAssetError, setAiAssetError] = useState<string | null>(null);
  const [generatedAssets, setGeneratedAssets] = useState<Array<{ id: string; name: string; src: string }>>([]);

  // Curated horizontal carousels data
  const [trending3D, setTrending3D] = useState<RemoteAsset[]>([]);
  const [trendingStickers, setTrendingStickers] = useState<RemoteAsset[]>([]);
  const [trendingIllustrations, setTrendingIllustrations] = useState<RemoteAsset[]>([]);
  const [trendingLogos, setTrendingLogos] = useState<RemoteAsset[]>([]);

  const [searchResults, setSearchResults] = useState<RemoteAsset[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [, setRecentNames] = useState<string[]>(getRecentShapes);

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const searchRequestIdRef = useRef<number>(0);

  // Load initial trending items and lazy-load NB3 3D catalog JSON out of initial bundle
  useEffect(() => {
    let isMounted = true;
    loadNb3Catalog()
      .then((catalog) => {
        if (!isMounted) {
          return;
        }
        if (catalog.packs.length > 0) {
          setNb3Packs(catalog.packs);
        }
        if (catalog.christmasAssets.length > 0) {
          setNb3ChristmasAssets(catalog.christmasAssets);
        }
        if (catalog.studioProps.length > 0) {
          setNb3StudioProps(catalog.studioProps);
        }
      })
      .catch(() => {});
    fetchCloudStudioPacks()
      .then((packs) => {
        if (isMounted && packs.length > 0) {
          setCloudPacks(packs);
        }
      })
      .catch(() => {});
    setTrending3D(
      FLUENT_3D_CATALOG.slice(0, 12).map((item) => ({
        id: item.id,
        name: item.name,
        thumbnailUrl: item.url,
        url: item.url,
        source: 'fluent-3d',
        assetType: '3d',
      }))
    );

    setTrendingStickers(
      stickerService
        .getCuratedStickers()
        .slice(0, 12)
        .map((st) => ({
          id: st.id,
          name: st.name,
          thumbnailUrl: st.thumbnail || st.url,
          url: st.url,
          source: st.source,
          assetType: 'gif' as const,
          width: st.width,
          height: st.height,
        }))
    );

    const curatedIllustrations: RemoteAsset[] = [];
    for (const pack of CORE_VECTOR_GRAPHIC_PACKS) {
      for (const item of pack.items) {
        if (curatedIllustrations.length >= 12) {
          break;
        }
        const assetUrl =
          item.src || (item.svgData ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svgData)}` : '');
        if (!assetUrl) {
          continue;
        }
        curatedIllustrations.push({
          id: `trending-ill-${item.id}`,
          name: item.name,
          thumbnailUrl: assetUrl,
          url: assetUrl,
          svgData: item.svgData,
          source: pack.title,
          assetType: item.src ? '3d' : 'svg',
        });
      }
      if (curatedIllustrations.length >= 12) {
        break;
      }
    }
    setTrendingIllustrations(curatedIllustrations);

    const fetchTrendingCarousels = async () => {
      try {
        const [logosRes] = await Promise.allSettled([searchBrandLogos('')]);

        if (!isMounted) {
          return;
        }

        if (logosRes.status === 'fulfilled' && logosRes.value.length > 0) {
          setTrendingLogos(
            logosRes.value.slice(0, 16).map((b) => ({
              id: `logo-${b.domain}`,
              name: `${b.name} Logo`,
              thumbnailUrl: b.logoUrl,
              url: b.logoUrl,
              source: 'logo.dev',
              assetType: 'logo',
              width: 200,
              height: 200,
            }))
          );
        }
      } catch (err) {
        log.error('[ElementsPanel] Failed loading carousels', err);
      }
    };

    fetchTrendingCarousels();
    return () => {
      isMounted = false;
      searchRequestIdRef.current += 1;
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const internalAddShape = (type: any, style: Partial<ShapeLayer>, shapeName?: string) => {
    const newLayer: ShapeLayer = {
      id: generateLayerId(type),
      type: type as any,
      name: style.name || 'New Shape',
      x: canvasSize.width / 2 - 50,
      y: canvasSize.height / 2 - 50,
      width: 100,
      height: 100,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
      blendMode: 'normal',
      color: '#7c3aed',
      cornerRadius: 0,
      ...style,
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
    };
    addLayer(newLayer);
    if (shapeName) {
      saveRecentShape(shapeName);
      setRecentNames(getRecentShapes());
    }
  };

  const internalAddImageLayer = (src: string, name = 'Graphic Asset', w = 300, h = 300) => {
    let finalW = w;
    let finalH = h;
    if (w && h && w !== h) {
      const maxDim = 300;
      const ratio = w / h;
      if (ratio > 1) {
        finalW = maxDim;
        finalH = Math.round(maxDim / ratio);
      } else {
        finalH = maxDim;
        finalW = Math.round(maxDim * ratio);
      }
    }
    const newLayer: ImageLayer = {
      id: generateLayerId('image'),
      type: 'image',
      name,
      src,
      x: canvasSize.width / 2 - finalW / 2,
      y: canvasSize.height / 2 - finalH / 2,
      width: finalW,
      height: finalH,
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
    };
    addLayer(newLayer);
    setRecentAssets((prev) =>
      recordRecentAsset(
        {
          id: `${name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .slice(0, 32)}-${src.slice(-16)}`,
          name,
          src,
          thumbSrc: src,
          keywords: [name.toLowerCase()],
          assetKind: src.startsWith('data:image/svg') ? 'vector' : '3d',
        },
        prev
      )
    );
  };

  const executeSearch = useCallback(async (query: string, filterCategory: FilterCategory) => {
    const requestId = ++searchRequestIdRef.current;

    if (!query.trim() && filterCategory === 'all') {
      setSearchResults([]);
      setHasSearched(false);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setHasSearched(true);

    const q = query.trim() || 'trending';
    const results: RemoteAsset[] = [];

    // Instant local studio pack & Fluent 3D search matches
    if (query.trim() && (filterCategory === 'all' || filterCategory === '3d' || filterCategory === 'fluent-3d')) {
      for (const item of searchFluent3D(q)) {
        results.push({
          id: item.id,
          name: item.name,
          thumbnailUrl: item.url,
          url: item.url,
          source: 'fluent-3d',
          assetType: '3d',
          width: 280,
          height: 280,
        });
      }
    }

    const seenResultIds = new Set<string>();
    if (
      query.trim() &&
      (filterCategory === 'all' ||
        filterCategory === '3d' ||
        filterCategory === 'christmas' ||
        filterCategory === 'danfo' ||
        filterCategory === 'illustrations' ||
        filterCategory === 'stickers' ||
        filterCategory === 'packs')
    ) {
      let packMatches = 0;
      const MAX_PACK_SEARCH_RESULTS = 60;
      const loadedNb3 = getCachedNb3Catalog()?.packs || (await loadNb3Catalog()).packs;
      for (const pack of [...CORE_VECTOR_GRAPHIC_PACKS, ...loadedNb3]) {
        if (packMatches >= MAX_PACK_SEARCH_RESULTS) {
          break;
        }
        const packMatchesTitle = fuzzyMatch(q, pack.title);
        for (const item of pack.items) {
          if (packMatches >= MAX_PACK_SEARCH_RESULTS) {
            break;
          }
          if (packMatchesTitle || fuzzyMatch(q, item.name) || item.keywords.some((k) => fuzzyMatch(q, k))) {
            seenResultIds.add(item.id);
            results.push({
              id: `pack-${item.id}`,
              name: item.name,
              thumbnailUrl: item.thumbSrc || item.src || '',
              url: item.src,
              source: pack.title,
              svgData: item.svgData,
              assetType: item.src ? '3d' : 'svg',
            });
            packMatches++;
          }
        }
      }
    }

    try {
      const promises: Promise<any>[] = [];

      // Always search the full Supabase / R2 studio_assets catalog on the server so every tagged
      // cloud asset is discoverable regardless of browse pagination limits.
      if (
        query.trim() &&
        (filterCategory === 'all' ||
          filterCategory === '3d' ||
          filterCategory === 'packs' ||
          filterCategory === 'illustrations' ||
          filterCategory === 'stickers' ||
          filterCategory === 'danfo' ||
          filterCategory === 'christmas')
      ) {
        promises.push(
          searchCloudStudioAssets(q, 120).then((hits) =>
            hits
              .filter((hit) => !seenResultIds.has(hit.id))
              .map((hit) => ({
                id: `cloud-${hit.id}`,
                name: hit.name,
                thumbnailUrl: hit.thumbSrc || hit.src,
                url: hit.src,
                source: hit.packTitle || 'Studio 3D',
                assetType: '3d' as const,
                width: 320,
                height: 320,
              }))
          )
        );
      }

      if (filterCategory === 'all' || filterCategory === '3d') {
        promises.push(
          iconScoutService.search(q, '3d').then((res) =>
            res.map((item) => ({
              id: `is3d-${item.uuid}`,
              name: item.name,
              thumbnailUrl: item.previewUrl,
              source: 'iconscout',
              assetType: '3d' as const,
            }))
          )
        );
      }

      if (filterCategory === 'all' || filterCategory === 'stickers') {
        promises.push(
          stickerService.searchStickers(q).then((res) =>
            res.map((st) => ({
              id: st.id,
              name: st.name,
              thumbnailUrl: st.thumbnail,
              source: st.source,
              assetType: 'gif' as const,
              width: st.width,
              height: st.height,
              url: st.url,
            }))
          ),
          iconScoutService.search(q, 'lottie').then((res) =>
            res.map((item) => ({
              id: `islot-${item.uuid}`,
              name: item.name,
              thumbnailUrl: item.previewUrl,
              source: 'iconscout',
              assetType: 'lottie' as const,
            }))
          )
        );
      }

      if (filterCategory === 'all' || filterCategory === 'illustrations') {
        promises.push(
          freepikService.searchIcons(q, 15).then((res) =>
            (res?.items || []).map((ic: any) => ({
              id: `fp-${ic.id}`,
              name: ic.name || 'Illustration',
              thumbnailUrl: ic.thumbnailUrl || ic.image,
              source: 'freepik',
              assetType: 'svg' as const,
            }))
          ),
          iconScoutService.search(q, 'illustration').then((res) =>
            res.map((item) => ({
              id: `isill-${item.uuid}`,
              name: item.name,
              thumbnailUrl: item.previewUrl,
              source: 'iconscout',
              assetType: 'svg' as const,
            }))
          )
        );
      }

      if (filterCategory === 'all' || filterCategory === 'icons') {
        promises.push(
          iconifyService.searchIcons(q, 15).then((res) =>
            res.map((ic) => ({
              id: ic.id,
              name: ic.name,
              thumbnailUrl: '',
              source: 'iconify',
              svgData: ic.svgData,
              assetType: 'icon' as const,
            }))
          ),
          materialIconService.searchIcons(q, 10).then((res) =>
            res.map((ic) => ({
              id: `mi-${ic.name}`,
              name: ic.name,
              thumbnailUrl: ic.svgUrl,
              source: 'material',
              assetType: 'icon' as const,
            }))
          ),
          lucideIconService.searchIcons(q, 10).then((res) =>
            res.map((ic) => ({
              id: `luc-${ic.name}`,
              name: ic.name,
              thumbnailUrl: '',
              source: 'lucide',
              svgData: ic.svg,
              assetType: 'icon' as const,
            }))
          )
        );
      }

      if (filterCategory === 'all' || filterCategory === 'logos') {
        promises.push(
          searchBrandLogos(q).then((brands) =>
            brands.map((b) => ({
              id: `logo-${b.domain}`,
              name: `${b.name} Logo`,
              thumbnailUrl: b.logoUrl,
              url: b.logoUrl,
              source: 'logo.dev',
              assetType: 'logo' as const,
              width: 200,
              height: 200,
            }))
          )
        );
      }

      const settled = await Promise.allSettled(promises);
      if (requestId !== searchRequestIdRef.current) {
        return;
      }

      settled.forEach((res) => {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          results.push(...res.value);
        }
      });

      // AI Fallback for empty results
      if (results.length === 0 && q !== 'trending') {
        const aiAsset = await AssetCacheService.generateMissingAsset(
          q,
          filterCategory === '3d' ? '3d' : 'illustration'
        );
        if (requestId !== searchRequestIdRef.current) {
          return;
        }
        if (aiAsset) {
          results.push(aiAsset);
        }
      }

      if (requestId !== searchRequestIdRef.current) {
        return;
      }
      setSearchResults(results);
    } catch (e) {
      if (requestId === searchRequestIdRef.current) {
        log.error('[ElementsPanel] Search error', e);
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setIsSearching(false);
      }
    }
  }, []);

  const handleQueryChange = (val: string) => {
    setSearchQuery(val);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      executeSearch(val, activeFilter);
    }, 400);
  };

  const internalAddFrame = (frame: FramePreset) => {
    const w = frame.aspectWidth || 260;
    const h = frame.aspectHeight || 260;
    internalAddShape(
      'path',
      {
        name: frame.name,
        pathData: frame.pathData,
        viewBox: frame.viewBox,
        color: 'frame-placeholder',
        width: w,
        height: h,
        x: Math.round(canvasSize.width / 2 - w / 2),
        y: Math.round(canvasSize.height / 2 - h / 2),
      },
      frame.name
    );
  };

  const internalAddGradientOverlay = (preset: AtmosphericGradientPreset) => {
    const isBottomFade = preset.id === 'grad-bottom-shadow' || preset.id === 'grad-frost-veil';
    const isTopFade = preset.id === 'grad-top-vignette';
    const w = canvasSize.width;
    const h = isBottomFade || isTopFade ? Math.round(canvasSize.height * 0.55) : canvasSize.height;
    const y = isBottomFade ? canvasSize.height - h : 0;
    internalAddShape(
      'rectangle',
      {
        name: preset.name,
        width: w,
        height: h,
        x: 0,
        y,
        color: 'transparent',
        opacity: preset.defaultOpacity,
        gradient: preset.gradient,
      },
      preset.name
    );
  };

  const internalAddMaterialPattern = (mat: MaterialPatternPreset) => {
    const src = svgToDataUrl(mat.svg);
    const w = canvasSize.width;
    const h = canvasSize.height;
    const newLayer: ImageLayer = {
      id: generateLayerId('img'),
      type: 'image',
      name: mat.name,
      src,
      x: 0,
      y: 0,
      width: w,
      height: h,
      rotation: 0,
      opacity: mat.defaultOpacity,
      blendMode: mat.blendMode,
      locked: false,
      visible: true,
      filters: {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        blur: 0,
        grayscale: 0,
        sepia: 0,
        hueRotate: 0,
        vignette: 0,
        opacity: 1,
      },
      flipX: false,
      flipY: false,
    };
    addLayer(newLayer);
  };

  const handleGenerateAIAsset = async () => {
    const raw = aiAssetPrompt.trim();
    if (isGeneratingAsset) {
      return;
    }
    if (!raw) {
      setAiAssetError('Describe the asset you want to generate first.');
      useStore.getState().addToast('Describe the asset you want to generate first.', 'info');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineMsg = 'You appear to be offline. Connect to the internet to generate AI assets.';
      setAiAssetError(offlineMsg);
      useStore.getState().addToast(offlineMsg, 'error');
      return;
    }
    setIsGeneratingAsset(true);
    setAiAssetError(null);
    try {
      const styleDirectives: Record<AIAssetStyle, string> = {
        '3d-object':
          'studio 3D render object, octane render, soft studio rim lighting, centered, isolated on pure solid white background, zero floor shadow, commercial 3D icon',
        'vector-sticker':
          'flat vector graphic sticker illustration, crisp bold edges, clean color palette, white die-cut sticker border, isolated on pure solid white background',
        '3d-letter':
          '3D sculptural metallic balloon typography character, glossy studio highlights, centered, isolated on pure solid white background, zero floor shadow',
        sketch:
          'hand-drawn editorial ink and pastel wash illustration, clean artistic strokes, isolated on pure solid white background',
      };
      const conditionedPrompt = `${raw}, ${styleDirectives[aiAssetStyle]}`;
      const generatedUrl = await generateImageWithModel(conditionedPrompt, {
        aspectRatio: AspectRatio.SQUARE,
        quality: 'hd',
      });
      if (!generatedUrl) {
        throw new Error('Image model returned an empty result.');
      }

      let isolatedSrc = generatedUrl;
      try {
        if (typeof aiModelsService?.isConfigured === 'function' && aiModelsService.isConfigured()) {
          isolatedSrc = (await aiModelsService.removeBackgroundBria(generatedUrl)) || generatedUrl;
        }
      } catch (briaErr) {
        log.warn('[ElementsPanel] Bria RMBG 2.0 failed, trying local background removal fallback', briaErr);
        try {
          isolatedSrc = (await removeBackground(generatedUrl)) || generatedUrl;
        } catch (localErr) {
          log.warn('[ElementsPanel] Local background removal fallback also failed, keeping raw asset', localErr);
        }
      }

      const assetName = `AI ${raw.slice(0, 28)}`;
      internalAddImageLayer(isolatedSrc, assetName, 320, 320);
      setGeneratedAssets((prev) => [{ id: `ai-asset-${Date.now()}`, name: assetName, src: isolatedSrc }, ...prev]);
      setAiAssetPrompt('');
    } catch (err: any) {
      log.error('[ElementsPanel] AI Asset generation failed', err);
      const friendlyMsg = getAIErrorMessage(err);
      setAiAssetError(friendlyMsg);
      const store = useStore.getState();
      store.addToast(friendlyMsg, 'error');
      if (
        getErrorDetails(err).code === ErrorCode.QUOTA_EXCEEDED &&
        typeof (store as any).setShowPricingModal === 'function'
      ) {
        (store as any).setShowPricingModal(true);
      }
    } finally {
      setIsGeneratingAsset(false);
    }
  };

  const handleFilterClick = (filter: FilterCategory) => {
    setActiveFilter(filter);
    setExpandedCategory(filter === 'all' ? null : filter);
    if (filter !== 'packs') {
      setActivePackId(null);
    }
    if (
      filter === 'christmas' ||
      filter === 'danfo' ||
      filter === 'packs' ||
      filter === 'fluent-3d' ||
      filter === 'promo-badges' ||
      filter === 'qr-codes' ||
      filter === 'charts' ||
      filter === 'frames' ||
      filter === '3d-type' ||
      filter === 'gradients' ||
      filter === 'ai-generate'
    ) {
      setHasSearched(false);
      setIsSearching(false);
      return;
    }
    executeSearch(searchQuery, filter);
  };

  const shapePresets: ShapePreset[] = useMemo(
    () =>
      SHAPE_LIBRARY.map((shape) => ({
        name: shape.name,
        type: shape.type,
        props:
          shape.type === 'path'
            ? {
                pathData: shape.pathData,
                viewBox: shape.viewBox,
                color:
                  shape.category === 'basic'
                    ? '#00c4cc'
                    : shape.category === 'frames'
                      ? 'frame-placeholder'
                      : shape.category === 'blobs'
                        ? '#a855f7'
                        : shape.category === 'badges'
                          ? '#f43f5e'
                          : shape.category === 'geometric'
                            ? '#7c3aed'
                            : shape.category === 'stars'
                              ? '#f59e0b'
                              : shape.category === 'decorative'
                                ? '#ec4899'
                                : '#10b981',
                width: shape.category === 'frames' ? 260 : 100,
                height: shape.category === 'frames' ? 260 : 100,
              }
            : shape.type === 'rectangle'
              ? { width: 100, height: 100, color: '#00c4cc' }
              : shape.type === 'circle'
                ? { width: 100, height: 100, color: '#7c3aed' }
                : { width: 100, height: 100, color: '#ff00ff' },
        category: shape.category as ShapeCategory,
        keywords: [shape.name.toLowerCase()],
      })),
    []
  );

  // Bolt Optimization: Pre-categorize shapes to avoid inline O(N) .filter().map() chains in render
  const categorizedPresets = useMemo(() => {
    const basic: ShapePreset[] = [];
    const frames: ShapePreset[] = [];
    const blobs: ShapePreset[] = [];

    for (const shape of shapePresets) {
      if (shape.category === 'basic' || shape.category === 'geometric') {
        basic.push(shape);
      } else if (shape.category === 'frames') {
        frames.push(shape);
      } else if (shape.category === 'blobs') {
        blobs.push(shape);
      }
    }

    return { basic, frames, blobs };
  }, [shapePresets]);

  const filteredFrames = useMemo(() => {
    return FRAME_LIBRARY.filter((f) => {
      const matchesSub = selectedFrameSubcat === 'all' || f.subcategory === selectedFrameSubcat;
      const matchesSearch =
        !searchQuery.trim() || fuzzyMatch(searchQuery, f.name) || f.keywords.some((k) => fuzzyMatch(searchQuery, k));
      return matchesSub && matchesSearch;
    });
  }, [selectedFrameSubcat, searchQuery]);

  const framesBySubcategory = useMemo(() => {
    return {
      retro: FRAME_LIBRARY.filter((f) => f.subcategory === 'retro'),
      letters: FRAME_LIBRARY.filter((f) => f.subcategory === 'letters'),
      numbers: FRAME_LIBRARY.filter((f) => f.subcategory === 'numbers'),
      trending: FRAME_LIBRARY.filter((f) => f.subcategory === 'trending'),
    };
  }, []);

  const filteredShapePresets = useMemo(() => {
    return shapePresets.filter((item) => {
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        item.keywords.some((k) => fuzzyMatch(searchQuery, k)) ||
        fuzzyMatch(searchQuery, item.name);
      return matchesCategory && matchesSearch;
    });
  }, [shapePresets, selectedCategory, searchQuery]);

  const mergedChristmasCollection = useMemo(
    () => [...nb3ChristmasAssets, ...ALL_CHRISTMAS_COLLECTION],
    [nb3ChristmasAssets]
  );

  const mergedStudio3DProps = useMemo(() => [...nb3StudioProps, ...STUDIO_3D_PROPS], [nb3StudioProps]);

  const allGraphicPacks = useMemo(() => {
    const basePacks = [...CORE_VECTOR_GRAPHIC_PACKS, ...nb3Packs];
    if (cloudPacks.length === 0) {
      return basePacks;
    }
    const cloudById = new Map(cloudPacks.map((p) => [p.id, p]));
    const existingIds = new Set(basePacks.map((p) => p.id));
    const uniqueCloud = cloudPacks.filter((p) => !existingIds.has(p.id));
    // Merge new cloud items into matching local packs (e.g. nb3-corporate-legal-2027 15 local + 10 cloud = 25)
    const mergedLocal = basePacks.map((localPack) => {
      const cloudMatch = cloudById.get(localPack.id);
      if (!cloudMatch) {
        return localPack;
      }
      const seenItemIds = new Set(localPack.items.map((i) => i.id));
      const extraItems = cloudMatch.items.filter((i) => !seenItemIds.has(i.id));
      if (extraItems.length === 0) {
        return localPack;
      }
      return {
        ...localPack,
        items: [...localPack.items, ...extraItems],
      };
    });
    return [...uniqueCloud, ...mergedLocal];
  }, [cloudPacks, nb3Packs]);

  const handleToggleStar = useCallback((e: React.MouseEvent, asset: DiscoverableAsset) => {
    e.stopPropagation();
    setStarredAssets((prev) => toggleStarredAsset(asset, prev));
  }, []);

  const activePack: PremiumGraphicPack | null = useMemo(
    () => (activePackId ? allGraphicPacks.find((p) => p.id === activePackId) || null : null),
    [activePackId, allGraphicPacks]
  );

  const filterPills: { id: FilterCategory; label: string; icon: any }[] = [
    { id: 'all', label: 'All', icon: Icons.Grid },
    { id: 'christmas', label: 'Christmas', icon: Icons.Sparkles },
    { id: 'danfo', label: 'Lagos Danfo', icon: Icons.Globe },
    { id: 'packs', label: 'Studio Packs', icon: Icons.Layers },
    { id: 'fluent-3d', label: '3D Vault', icon: Icons.Box },
    { id: 'promo-badges', label: 'Badges', icon: Icons.Zap },
    { id: 'qr-codes', label: 'QR Codes', icon: Icons.Grid },
    { id: 'charts', label: 'Charts', icon: Icons.Layout },
    { id: 'frames', label: 'Frames', icon: Icons.Image },
    { id: '3d-type', label: '3D Type', icon: Icons.Type },
    { id: '3d', label: '3D Search', icon: Icons.Box },
    { id: 'illustrations', label: 'Graphics', icon: Icons.Sparkles },
    { id: 'gradients', label: 'Gradients', icon: Icons.Palette },
    { id: 'ai-generate', label: 'AI Asset', icon: Icons.Magic },
    { id: 'shapes', label: 'Shapes', icon: Icons.Shapes },
    { id: 'logos', label: 'Logos', icon: Icons.Globe },
    { id: 'stickers', label: 'Stickers', icon: Icons.Sticker },
    { id: 'icons', label: 'Icons', icon: Icons.Star },
  ];

  const handleAssetClick = (asset: RemoteAsset) => {
    if (asset.assetType === 'logo') {
      internalAddImageLayer(asset.url || asset.thumbnailUrl, asset.name, 200, 200);
      return;
    }
    if (asset.svgData) {
      const b64 = btoa(unescape(encodeURIComponent(DOMPurify.sanitize(asset.svgData))));
      internalAddImageLayer(`data:image/svg+xml;base64,${b64}`, asset.name);
    } else {
      internalAddImageLayer(asset.url || asset.thumbnailUrl, asset.name, asset.width || 300, asset.height || 300);
    }
  };

  const renderBadge = (type: string) => {
    const badgeColors: Record<string, string> = {
      '3d': 'bg-white/15 text-white border border-white/20',
      lottie: 'bg-emerald-500/80 text-white',
      gif: 'bg-amber-500/80 text-white',
      svg: 'bg-blue-500/80 text-white',
      icon: 'bg-gray-700/80 text-gray-200',
      logo: 'bg-indigo-600/90 text-white font-bold',
    };
    return (
      <span
        className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[8px] font-black uppercase rounded tracking-wider backdrop-blur-md z-10 ${
          badgeColors[type] || 'bg-gray-800 text-white'
        }`}
      >
        {type.toUpperCase()}
      </span>
    );
  };

  return (
    <div className="elements-panel flex flex-col h-full bg-surface-dark-2 overflow-hidden" data-testid="elements-panel">
      <PanelHeader title="Elements" icon={<Icons.Shapes className="w-5 h-5 text-accent" />} />

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar flex flex-col gap-4">
        {/* Universal Search */}
        <SearchInput
          placeholder="Search shapes, frames, stickers, 3D, graphics..."
          value={searchQuery}
          onChange={handleQueryChange}
          onClear={() => handleQueryChange('')}
          className="py-2.5 text-sm"
        />

        {/* Category Filter Pills (Canva Style) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 min-h-[34px] custom-scrollbar no-scrollbar">
          {filterPills.map((pill) => (
            <button
              key={pill.id}
              onClick={() => handleFilterClick(pill.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer ${
                activeFilter === pill.id
                  ? 'bg-accent text-white shadow-md shadow-accent/20'
                  : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <pill.icon className="w-3.5 h-3.5" />
              {pill.label}
            </button>
          ))}
        </div>

        {/* Style / Color / Angle Discovery Chips & Starred Filter */}
        <DiscoveryFilterChipsBar
          activeFilter={discoveryFilter}
          onChangeFilter={(nextFilter) => {
            setDiscoveryFilter(nextFilter);
            if (nextFilter !== 'all' && activeFilter !== 'packs') {
              setActiveFilter('packs');
              setExpandedCategory('packs');
            }
          }}
          starredCount={starredAssets.length}
          showStarredOnly={showStarredOnly}
          onToggleStarredOnly={() => setShowStarredOnly((prev) => !prev)}
        />

        {/* Recently Used Strip */}
        <RecentAssetsStrip
          recentAssets={recentAssets}
          onSelect={(asset) => internalAddImageLayer(asset.src, asset.name, 260, 260)}
          onHover={setHoveredAsset}
        />

        {/* Starred Favorites View */}
        {showStarredOnly ? (
          <div className="flex flex-col gap-3" data-testid="elements-starred-view">
            <div className="flex items-center justify-between pb-1 border-b border-white/10">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Icons.Star className="w-3.5 h-3.5" />
                Starred Favorites
              </span>
              <button
                type="button"
                onClick={() => setShowStarredOnly(false)}
                className="text-[10px] font-bold text-gray-400 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
            {starredAssets.length === 0 ? (
              <p className="text-[11px] text-gray-400 py-6 text-center">
                No starred assets yet. Hover any 3D cutout or vector and click the star icon to pin favorites here.
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {starredAssets.map((asset) => (
                  <div
                    key={asset.id}
                    onClick={() => internalAddImageLayer(asset.src, asset.name, 260, 260)}
                    onMouseEnter={() => setHoveredAsset(asset)}
                    onMouseLeave={() => setHoveredAsset(null)}
                    className="relative group aspect-square rounded-xl bg-surface-dark-3 border border-amber-400/40 hover:border-amber-300 flex items-center justify-center p-2 transition-all hover:scale-[1.06] cursor-pointer"
                    title={asset.name}
                  >
                    <button
                      type="button"
                      onClick={(e) => handleToggleStar(e, asset)}
                      aria-label={`Remove ${asset.name} from starred`}
                      className="absolute top-1 right-1 p-0.5 rounded bg-black/60 text-amber-400 hover:text-white cursor-pointer z-10"
                    >
                      <Icons.Star className="w-3 h-3 fill-current" />
                    </button>
                    <img
                      src={asset.thumbSrc || asset.src}
                      alt={asset.name}
                      className="w-full h-full object-contain"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : hasSearched || searchQuery.trim() || expandedCategory ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-400">
                {isSearching
                  ? 'Searching...'
                  : activeFilter === 'shapes'
                    ? `All Shapes & Frames (${filteredShapePresets.length})`
                    : `Results for "${searchQuery || expandedCategory}"`}
              </span>
              {expandedCategory && (
                <button
                  onClick={() => {
                    setExpandedCategory(null);
                    setActiveFilter('all');
                    setSearchQuery('');
                    setHasSearched(false);
                  }}
                  className="text-[10px] font-bold text-accent hover:underline cursor-pointer"
                >
                  Back to All
                </button>
              )}
            </div>

            {/* Shape Sub-category Pills if Shapes is active */}
            {activeFilter === 'shapes' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                {(
                  [
                    'all',
                    'basic',
                    'frames',
                    'blobs',
                    'badges',
                    'geometric',
                    'stars',
                    'arrows',
                    'decorative',
                    'ui',
                  ] as ShapeCategory[]
                ).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize transition-all shrink-0 cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-white/20 text-white border border-white/30'
                        : 'bg-white/5 text-gray-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {activeFilter === 'christmas' ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between pb-1 border-b border-white/10">
                  <span className="text-xs font-bold text-red-400">Christmas &amp; Holiday Collection</span>
                  <span className="text-[10px] text-gray-500 font-mono">{mergedChristmasCollection.length} assets</span>
                </div>
                <p className="text-[10px] text-gray-400">
                  Studio AI 3D cutouts plus festive trees, ornaments, gifts, snowflakes, bells &amp; promo badges —
                  click any asset to add to canvas.
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {mergedChristmasCollection.map((item) => {
                    const dataUrl = item.src || svgToDataUrl(item.svgData);
                    return (
                      <button
                        key={item.id}
                        onClick={() => internalAddImageLayer(dataUrl, item.name, 260, 260)}
                        className="group aspect-square rounded-xl bg-surface-dark-3 border border-white/10 hover:border-red-400/70 flex items-center justify-center p-2 transition-all hover:scale-[1.06] cursor-pointer"
                        title={item.name}
                      >
                        <img src={dataUrl} alt={item.name} className="w-full h-full object-contain" loading="lazy" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : activeFilter === 'danfo' ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between pb-1 border-b border-white/10">
                  <span className="text-xs font-bold text-amber-400">Lagos Danfo &amp; Street Culture</span>
                  <span className="text-[10px] text-gray-500 font-mono">{DANFO_ASSETS.length} assets</span>
                </div>
                <p className="text-[10px] text-gray-400">
                  Lagos Danfo buses, Keke Napep, Okada, route boards, classic slogans, Pidgin bubbles &amp; landmarks —
                  click any asset to add to canvas.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DANFO_ASSETS.map((item) => {
                    const dataUrl = svgToDataUrl(item.svgData);
                    const hasEditableText = Boolean(item.svgData && /<text\b/i.test(item.svgData));
                    return (
                      <button
                        key={item.id}
                        onClick={() => internalAddImageLayer(dataUrl, item.name, 320, 220)}
                        className="relative group aspect-[4/3] rounded-xl bg-surface-dark-3 border border-white/10 hover:border-amber-400/70 flex items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                        title={
                          hasEditableText ? `${item.name} (Double-click on canvas to edit words & colors)` : item.name
                        }
                      >
                        {hasEditableText && (
                          <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-white/15 border border-white/20 text-[7px] font-black uppercase tracking-wider text-white pointer-events-none">
                            TXT
                          </span>
                        )}
                        <img src={dataUrl} alt={item.name} className="w-full h-full object-contain" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : activeFilter === 'packs' ? (
              activePack ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-1 border-b border-white/10">
                    <button
                      onClick={() => {
                        setActivePackId(null);
                        setVisiblePackItems(24);
                      }}
                      className="flex items-center gap-1 text-xs font-bold text-gray-300 hover:text-white cursor-pointer"
                    >
                      <Icons.ChevronRight className="w-3.5 h-3.5 rotate-180" />
                      <span>Packs /</span>
                      <span style={{ color: activePack.accentColor }}>{activePack.title}</span>
                    </button>
                    <span className="text-[10px] text-gray-500 font-mono">{activePack.items.length} assets</span>
                  </div>
                  <p className="text-[10px] text-gray-400">{activePack.subtitle}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {activePack.items
                      .filter((item) =>
                        matchesAssetDiscoveryFilter({ ...item, packTitle: activePack.title }, discoveryFilter)
                      )
                      .slice(0, visiblePackItems)
                      .map((item) => {
                        const dataUrl = item.src || (item.svgData ? svgToDataUrl(item.svgData) : '');
                        const previewUrl = item.thumbSrc || dataUrl;
                        const hasEditableText = Boolean(item.svgData && /<text\b/i.test(item.svgData));
                        const discoverable: DiscoverableAsset = {
                          id: item.id,
                          name: item.name,
                          src: dataUrl,
                          thumbSrc: previewUrl,
                          packTitle: activePack.title,
                          keywords: item.keywords || [],
                          assetKind: item.src ? '3d' : 'vector',
                        };
                        const starred = isAssetStarred(starredAssets, item.id);
                        return (
                          <div
                            key={item.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => internalAddImageLayer(dataUrl, item.name, 260, 260)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                internalAddImageLayer(dataUrl, item.name, 260, 260);
                              }
                            }}
                            onMouseEnter={() => setHoveredAsset(discoverable)}
                            onMouseLeave={() => setHoveredAsset(null)}
                            className="relative group aspect-square rounded-xl bg-surface-dark-3 border border-white/10 hover:border-accent flex items-center justify-center p-2 transition-all hover:scale-[1.06] cursor-pointer"
                            title={
                              hasEditableText
                                ? `${item.name} (Double-click on canvas to edit words & colors)`
                                : item.name
                            }
                          >
                            <button
                              type="button"
                              onClick={(e) => handleToggleStar(e, discoverable)}
                              aria-label={starred ? `Unstar ${item.name}` : `Star ${item.name}`}
                              className={`absolute top-1 left-1 p-0.5 rounded bg-black/60 transition-opacity cursor-pointer z-10 ${
                                starred
                                  ? 'opacity-100 text-amber-400'
                                  : 'opacity-0 group-hover:opacity-100 text-gray-300 hover:text-amber-300'
                              }`}
                            >
                              <Icons.Star className={`w-2.5 h-2.5 ${starred ? 'fill-current' : ''}`} />
                            </button>
                            {hasEditableText && (
                              <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-white/15 border border-white/20 text-[7px] font-black uppercase tracking-wider text-white pointer-events-none">
                                TXT
                              </span>
                            )}
                            <img
                              src={previewUrl}
                              alt={item.name}
                              className="w-full h-full object-contain"
                              loading="lazy"
                              decoding="async"
                            />
                          </div>
                        );
                      })}
                  </div>
                  {visiblePackItems < activePack.items.length && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setVisiblePackItems((prev) => Math.min(activePack.items.length, prev + 24))}
                        className="flex-1 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-bold text-gray-200 transition-colors cursor-pointer"
                      >
                        Show 24 more ({activePack.items.length - visiblePackItems} left)
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisiblePackItems(activePack.items.length)}
                        className="px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-[11px] font-semibold text-gray-400 hover:text-white transition-colors cursor-pointer"
                      >
                        Show all
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                (() => {
                  const categoryFilteredPacks =
                    packCategory === 'all'
                      ? allGraphicPacks
                      : allGraphicPacks.filter((p) => packMatchesCategory(p.id, packCategory));
                  const filteredPacks =
                    discoveryFilter === 'all'
                      ? categoryFilteredPacks
                      : categoryFilteredPacks
                          .map((pack) => ({
                            ...pack,
                            items: pack.items.filter((item) =>
                              matchesAssetDiscoveryFilter({ ...item, packTitle: pack.title }, discoveryFilter)
                            ),
                          }))
                          .filter((pack) => pack.items.length > 0);
                  const totalAssetsInView = filteredPacks.reduce((sum, p) => sum + p.items.length, 0);
                  const shownPacks = filteredPacks.slice(0, visiblePacksLimit);
                  return (
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 min-h-[28px] custom-scrollbar no-scrollbar">
                        {PACK_CATEGORY_TABS.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setPackCategory(tab.id);
                              setVisiblePacksLimit(16);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                              packCategory === tab.id
                                ? 'bg-[#FAFAFA] text-[#0A0A0C] border border-white'
                                : 'bg-white/[0.04] text-gray-400 hover:text-white border border-white/10'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-gray-400">
                        <span>
                          {filteredPacks.length} studio packs ({totalAssetsInView.toLocaleString()} assets)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {shownPacks.map((pack) => (
                          <button
                            key={pack.id}
                            onClick={() => {
                              setActivePackId(pack.id);
                              setVisiblePackItems(24);
                            }}
                            className="group flex flex-col gap-1.5 text-left cursor-pointer"
                            style={{ contentVisibility: 'auto', containIntrinsicSize: '180px' }}
                            title={`Open ${pack.title} pack`}
                          >
                            <div className="w-full rounded-2xl bg-[#1a1b24] border border-white/10 group-hover:border-accent/70 p-2.5 grid grid-cols-3 gap-1.5 transition-all group-hover:scale-[1.02] relative overflow-hidden">
                              {pack.items.slice(0, 6).map((item) => (
                                <div key={item.id} className="aspect-square flex items-center justify-center p-0.5">
                                  <img
                                    src={item.thumbSrc || item.src || (item.svgData ? svgToDataUrl(item.svgData) : '')}
                                    alt={item.name}
                                    className="w-full h-full object-contain"
                                    loading="lazy"
                                    decoding="async"
                                  />
                                </div>
                              ))}
                              {pack.badge && (
                                <span
                                  className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[7px] font-black tracking-wider bg-black/70 text-white"
                                  style={{ borderColor: pack.accentColor }}
                                >
                                  {pack.badge}
                                </span>
                              )}
                            </div>
                            <div className="px-0.5">
                              <span className="block text-[11px] font-bold text-gray-200 group-hover:text-white truncate">
                                {pack.title}
                              </span>
                              <span className="block text-[9px] text-gray-500 truncate">
                                {pack.items.length} assets
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                      {visiblePacksLimit < filteredPacks.length && (
                        <button
                          type="button"
                          onClick={() => setVisiblePacksLimit((prev) => Math.min(filteredPacks.length, prev + 16))}
                          className="w-full py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-bold text-gray-200 transition-colors cursor-pointer"
                        >
                          Load more packs ({filteredPacks.length - visiblePacksLimit} more)
                        </button>
                      )}
                    </div>
                  );
                })()
              )
            ) : activeFilter === 'fluent-3d' ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 min-h-[28px] custom-scrollbar no-scrollbar">
                  {(
                    [
                      'all',
                      'lifestyle',
                      'fashion',
                      'music',
                      'business',
                      'food',
                      'tech',
                      'awards',
                      'nature',
                    ] as Fluent3DCategory[]
                  ).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setFluent3DCat(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize transition-all shrink-0 cursor-pointer ${
                        fluent3DCat === cat
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] border border-white'
                          : 'bg-white/5 text-gray-400 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-gray-400">
                  Official MIT-licensed Microsoft Fluent 3D renders loaded on demand (zero bundle bloat).
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {searchFluent3D(searchQuery, fluent3DCat).map((asset) => (
                    <button
                      key={asset.id}
                      onClick={() => internalAddImageLayer(asset.url, asset.name, 280, 280)}
                      className="group relative aspect-square bg-surface-dark-3 border border-gray-800 hover:border-white/40 rounded-xl flex flex-col items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                      title={asset.name}
                    >
                      {renderBadge('3d')}
                      <img src={asset.url} alt={asset.name} className="w-14 h-14 object-contain" loading="lazy" />
                      <span className="text-[8px] font-medium text-gray-400 group-hover:text-white truncate max-w-full mt-1">
                        {asset.name.replace('3D ', '')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : activeFilter === 'promo-badges' ? (
              (() => {
                const activePalette =
                  PROMO_BADGE_PALETTES.find((p) => p.id === badgePaletteId) || PROMO_BADGE_PALETTES[0];
                const liveSvg = buildEditablePromoBadgeSvg(badgeText, badgeShape, activePalette);
                const liveUrl = svgToDataUrl(liveSvg);
                return (
                  <div className="flex flex-col gap-3">
                    <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-3">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                        Editable Promo Badge Studio
                      </span>
                      <div className="w-full h-28 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center p-3">
                        <img
                          src={liveUrl}
                          alt="Live Promo Badge Preview"
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <input
                        type="text"
                        maxLength={18}
                        value={badgeText}
                        onChange={(e) => setBadgeText(e.target.value)}
                        placeholder="50% OFF, NEW DROP..."
                        className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                      />
                      <div className="flex flex-wrap gap-1">
                        {['50% OFF', 'NEW DROP', 'VIP ONLY', 'LIMITED', 'SOLD OUT', 'FREE'].map((preset) => (
                          <button
                            key={preset}
                            onClick={() => setBadgeText(preset)}
                            className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[9px] font-bold text-gray-300 cursor-pointer"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {PROMO_BADGE_SHAPES.map((sh) => (
                          <button
                            key={sh.id}
                            onClick={() => setBadgeShape(sh.id)}
                            className={`py-1 px-2 rounded-lg text-[9px] font-bold transition-all cursor-pointer ${
                              badgeShape === sh.id
                                ? 'bg-amber-500 text-black'
                                : 'bg-white/5 text-gray-400 hover:text-white'
                            }`}
                          >
                            {sh.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {PROMO_BADGE_PALETTES.map((pal) => (
                          <button
                            key={pal.id}
                            onClick={() => setBadgePaletteId(pal.id)}
                            className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                              badgePaletteId === pal.id
                                ? 'border-white scale-105'
                                : 'border-white/10 opacity-80 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: pal.bg, color: pal.fg }}
                          >
                            {pal.label}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => internalAddImageLayer(liveUrl, `Badge: ${badgeText || '50% OFF'}`, 280, 200)}
                        className="w-full py-2 px-3 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-bold transition-all cursor-pointer"
                      >
                        Add Badge to Canvas
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : activeFilter === 'qr-codes' ? (
              (() => {
                const payload = formatQrPayload(qrMode, {
                  text: qrText,
                  whatsappNumber: qrWhatsappNumber,
                  whatsappMessage: qrWhatsappMessage,
                  wifiSsid: qrWifiSsid,
                  wifiPassword: qrWifiPassword,
                  emailAddress: qrEmailAddress,
                  emailSubject: qrEmailSubject,
                });
                const liveQrSvg = buildQrSvg({
                  data: payload,
                  fgColor: qrFgColor,
                  bgColor: qrBgColor,
                  style: qrStyle,
                  caption: qrCaption,
                  ecc: 'M',
                });
                const liveQrUrl = svgToDataUrl(liveQrSvg);
                const hasCaption = Boolean(qrCaption.trim());
                return (
                  <div className="flex flex-col gap-3">
                    <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                          Branded QR Code Studio
                        </span>
                        {activeBrandKit && activeBrandKit.colors?.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setQrFgColor(activeBrandKit.colors[0] || '#0B0D14');
                              setQrBgColor('#FFFFFF');
                            }}
                            className="text-[9px] font-bold px-2 py-0.5 rounded bg-white/10 text-zinc-200 hover:bg-white/20"
                          >
                            Sync Brand Color
                          </button>
                        )}
                      </div>

                      <div className="w-full h-36 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center p-2.5">
                        <img
                          src={liveQrUrl}
                          alt="Live Vector QR Preview"
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {(
                          [
                            { id: 'url', label: 'URL' },
                            { id: 'whatsapp', label: 'WhatsApp' },
                            { id: 'wifi', label: 'Wi-Fi' },
                            { id: 'email', label: 'Email' },
                            { id: 'text', label: 'Text' },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setQrMode(m.id)}
                            className={`py-1 rounded-lg text-[9px] font-bold transition-all cursor-pointer ${
                              qrMode === m.id
                                ? 'bg-emerald-500 text-black'
                                : 'bg-white/5 text-gray-400 hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      {qrMode === 'whatsapp' ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={qrWhatsappNumber}
                            onChange={(e) => setQrWhatsappNumber(e.target.value)}
                            placeholder="WhatsApp number (+23480...)"
                            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                          <input
                            type="text"
                            value={qrWhatsappMessage}
                            onChange={(e) => setQrWhatsappMessage(e.target.value)}
                            placeholder="Prefilled message (optional)"
                            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                      ) : qrMode === 'wifi' ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={qrWifiSsid}
                            onChange={(e) => setQrWifiSsid(e.target.value)}
                            placeholder="Wi-Fi Network Name (SSID)"
                            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                          <input
                            type="text"
                            value={qrWifiPassword}
                            onChange={(e) => setQrWifiPassword(e.target.value)}
                            placeholder="Password (leave blank if open)"
                            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                      ) : qrMode === 'email' ? (
                        <div className="space-y-2">
                          <input
                            type="email"
                            value={qrEmailAddress}
                            onChange={(e) => setQrEmailAddress(e.target.value)}
                            placeholder="recipient@domain.com"
                            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                          <input
                            type="text"
                            value={qrEmailSubject}
                            onChange={(e) => setQrEmailSubject(e.target.value)}
                            placeholder="Email subject"
                            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={qrText}
                          onChange={(e) => setQrText(e.target.value)}
                          placeholder={qrMode === 'url' ? 'https://yourbrand.com' : 'Enter any text payload'}
                          className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                        />
                      )}

                      <div className="grid grid-cols-3 gap-1.5">
                        {(['square', 'rounded', 'dots'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setQrStyle(st)}
                            className={`py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${
                              qrStyle === st
                                ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                                : 'bg-white/5 text-gray-400 hover:text-white'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-[10px] text-gray-300 flex-1 bg-black/30 px-2 py-1 rounded-lg border border-white/10">
                          <input
                            type="color"
                            value={qrFgColor}
                            onChange={(e) => setQrFgColor(e.target.value)}
                            className="w-4 h-4 rounded cursor-pointer bg-transparent border-0"
                          />
                          <span>Code Ink</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-[10px] text-gray-300 flex-1 bg-black/30 px-2 py-1 rounded-lg border border-white/10">
                          <input
                            type="color"
                            value={qrBgColor}
                            onChange={(e) => setQrBgColor(e.target.value)}
                            className="w-4 h-4 rounded cursor-pointer bg-transparent border-0"
                          />
                          <span>Card BG</span>
                        </label>
                      </div>

                      <input
                        type="text"
                        maxLength={20}
                        value={qrCaption}
                        onChange={(e) => setQrCaption(e.target.value)}
                        placeholder="Bottom badge caption (e.g. SCAN ME)"
                        className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-emerald-400"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          internalAddImageLayer(liveQrUrl, `QR: ${qrMode.toUpperCase()}`, 320, hasCaption ? 364 : 320)
                        }
                        className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer"
                      >
                        Add Vector QR to Canvas
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : activeFilter === 'charts' ? (
              (() => {
                const parsedPoints = parseChartDataInput(chartDataRaw);
                const liveChartSvg = buildChartSvg({
                  type: chartType,
                  title: chartTitle,
                  data: parsedPoints,
                  colors: chartPalette,
                  theme: chartTheme,
                });
                const liveChartUrl = svgToDataUrl(liveChartSvg);
                return (
                  <div className="flex flex-col gap-3">
                    <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-200">
                          Vector Chart &amp; KPI Studio
                        </span>
                        {activeBrandKit && activeBrandKit.colors?.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => setChartPalette(activeBrandKit.colors)}
                            className="text-[9px] font-bold px-2 py-0.5 rounded bg-white/10 text-zinc-200 hover:bg-white/20"
                          >
                            Sync Brand Colors
                          </button>
                        )}
                      </div>

                      <div className="w-full h-36 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center p-2">
                        <img
                          src={liveChartUrl}
                          alt="Live Vector Chart Preview"
                          className="max-w-full max-h-full object-contain rounded"
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {(
                          [
                            { id: 'bar', label: 'Bar' },
                            { id: 'horizontal-bar', label: 'H-Bar' },
                            { id: 'donut', label: 'Donut' },
                            { id: 'line', label: 'Line' },
                            { id: 'kpi-ring', label: 'KPI %' },
                          ] as const
                        ).map((ct) => (
                          <button
                            key={ct.id}
                            type="button"
                            onClick={() => setChartType(ct.id)}
                            className={`py-1 rounded-lg text-[9px] font-bold transition-all cursor-pointer ${
                              chartType === ct.id
                                ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                                : 'bg-white/5 text-gray-400 hover:text-white'
                            }`}
                          >
                            {ct.label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        value={chartTitle}
                        onChange={(e) => setChartTitle(e.target.value)}
                        placeholder="Chart headline..."
                        className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-white/40"
                      />

                      <div>
                        <span className="text-[9px] text-gray-400 uppercase font-bold block mb-1">
                          Data Rows (Label: Value per line)
                        </span>
                        <textarea
                          value={chartDataRaw}
                          onChange={(e) => setChartDataRaw(e.target.value)}
                          rows={4}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs font-mono text-gray-200 focus:outline-none focus:border-white/40 resize-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        {(['dark', 'light'] as const).map((th) => (
                          <button
                            key={th}
                            type="button"
                            onClick={() => setChartTheme(th)}
                            className={`py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${
                              chartTheme === th
                                ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                                : 'bg-white/5 text-gray-400 hover:text-white'
                            }`}
                          >
                            {th} Card
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          internalAddImageLayer(liveChartUrl, `Chart: ${chartTitle || chartType}`, 540, 360)
                        }
                        className="w-full py-2 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold transition-all cursor-pointer"
                      >
                        Add Vector Chart to Canvas
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : activeFilter === 'frames' ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                  {(['all', 'retro', 'letters', 'numbers', 'trending'] as const).map((sub) => (
                    <button
                      key={sub}
                      onClick={() => setSelectedFrameSubcat(sub)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize transition-all shrink-0 cursor-pointer ${
                        selectedFrameSubcat === sub
                          ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                          : 'bg-white/5 text-gray-400 hover:text-white'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-gray-400">
                  Click any frame to add it to the canvas, then drag &amp; drop any photo onto it to clip.
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {filteredFrames.map((frame) => (
                    <button
                      key={frame.id}
                      onClick={() => internalAddFrame(frame)}
                      className="group aspect-square bg-surface-dark-3 border border-gray-800 hover:border-sky-400 rounded-xl flex flex-col items-center justify-center p-2 transition-all hover:scale-[1.04] cursor-pointer"
                      title={`${frame.name} - Drop any photo to clip`}
                    >
                      <div className="w-12 h-12 flex items-center justify-center">
                        <FramePreviewThumb frame={frame} />
                      </div>
                      <span className="text-[9px] font-medium text-gray-400 group-hover:text-white truncate max-w-full mt-1">
                        {frame.name.replace(' Frame', '')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : activeFilter === '3d-type' ? (
              (() => {
                const liveText = (custom3DChar.trim() || 'A').slice(0, 10);
                const liveSvg = build3DTypographySvg(liveText, custom3DMaterial);
                const livePreviewUrl = svgToDataUrl(liveSvg);
                const liveDims = get3DTypographyDimensions(liveText);
                const insertW = Math.round(liveDims.width * 2.1);
                const insertH = Math.round(liveDims.height * 2.1);
                const filtered3DTypePresets = STUDIO_3D_TYPOGRAPHY_PRESETS.filter(
                  (preset) => type3DCategory === 'all' || preset.category === type3DCategory
                );
                const TYPE_3D_TABS: Array<{ id: Typography3DCategory; label: string }> = [
                  { id: 'all', label: 'All' },
                  { id: 'chrome', label: 'Chrome' },
                  { id: 'inflatable', label: 'Inflatable' },
                  { id: 'glass', label: 'Glass' },
                  { id: 'gold', label: 'Gold' },
                  { id: 'graffiti', label: 'Graffiti' },
                  { id: 'liquid-metal', label: 'Liquid Metal' },
                  { id: 'numbers', label: 'Numbers' },
                  { id: 'symbols', label: 'Symbols' },
                ];

                return (
                  <div className="flex flex-col gap-3">
                    <div className="p-3 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-200">
                          3D Typography &amp; Lettering Studio
                        </span>
                        <span className="text-[9px] text-gray-500 font-mono">
                          {STUDIO_3D_TYPOGRAPHY_MATERIALS.length} Materials
                        </span>
                      </div>
                      <div className="w-full h-24 rounded-lg bg-[#14151b] border border-white/10 flex items-center justify-center p-2 overflow-hidden">
                        <img
                          src={livePreviewUrl}
                          alt={`3D ${custom3DMaterial} ${liveText} preview`}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={10}
                          value={custom3DChar}
                          onChange={(e) => setCustom3DChar(e.target.value.toUpperCase())}
                          placeholder="2027"
                          aria-label="Custom 3D text or symbol"
                          className="w-28 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-center text-sm font-black text-white focus:outline-none focus:border-white/40"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            internalAddImageLayer(
                              livePreviewUrl,
                              `3D ${custom3DMaterial} ${liveText}`,
                              insertW,
                              insertH
                            );
                          }}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold transition-colors cursor-pointer truncate"
                        >
                          Insert 3D &ldquo;{liveText}&rdquo;
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {STUDIO_3D_TYPOGRAPHY_MATERIALS.map((mat) => (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() => setCustom3DMaterial(mat.id)}
                            className={`px-2 py-1 rounded-md text-[9px] font-bold transition-all cursor-pointer ${
                              custom3DMaterial === mat.id
                                ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                                : 'bg-white/5 text-gray-400 hover:text-white'
                            }`}
                          >
                            {mat.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1 overflow-x-auto pt-1 border-t border-white/5 custom-scrollbar no-scrollbar">
                        {['2027', 'DROP', 'VIP', 'SALE', 'LIVE', '50%', '#1', '₦', '$', '%', '&', '@', '∞', '★'].map(
                          (token) => (
                            <button
                              key={token}
                              type="button"
                              onClick={() => setCustom3DChar(token)}
                              className={`px-2 py-0.5 rounded text-[9px] font-black whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                custom3DChar === token
                                  ? 'bg-white/20 text-white'
                                  : 'bg-white/[0.04] text-gray-400 hover:text-white hover:bg-white/10'
                              }`}
                            >
                              {token}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 min-h-[28px] custom-scrollbar no-scrollbar">
                      {TYPE_3D_TABS.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setType3DCategory(tab.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                            type3DCategory === tab.id
                              ? 'bg-[#FAFAFA] text-[#0A0A0C] border border-white'
                              : 'bg-white/[0.04] text-gray-400 hover:text-white border border-white/10'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {filtered3DTypePresets.map((preset) => {
                        const dataUrl = svgToDataUrl(build3DTypographySvg(preset.char, preset.material));
                        const dims = get3DTypographyDimensions(preset.char);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              internalAddImageLayer(
                                dataUrl,
                                preset.name,
                                Math.round(dims.width * 2.1),
                                Math.round(dims.height * 2.1)
                              )
                            }
                            className="group relative aspect-square bg-surface-dark-3 border border-gray-800 hover:border-white/40 rounded-xl flex flex-col items-center justify-center p-2 transition-all hover:scale-[1.04] cursor-pointer"
                            title={preset.name}
                          >
                            {renderBadge('3d')}
                            <img src={dataUrl} alt={preset.name} className="w-full h-full object-contain" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            ) : activeFilter === 'gradients' ? (
              <div className="flex flex-col gap-2.5">
                <p className="text-[10px] text-gray-400">
                  Atmospheric gradient fades and vignettes for instant depth and headline contrast.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {ATMOSPHERIC_GRADIENTS.map((grad) => (
                    <button
                      key={grad.id}
                      onClick={() => internalAddGradientOverlay(grad)}
                      className="group flex flex-col rounded-xl bg-surface-dark-3 border border-gray-800 hover:border-accent overflow-hidden text-left transition-all hover:scale-[1.02] cursor-pointer"
                      title={grad.description}
                    >
                      <div
                        className="w-full h-20 relative"
                        style={{
                          backgroundImage: `${grad.previewCss}, repeating-conic-gradient(#1f2937 0% 25%, #111827 0% 50%)`,
                          backgroundSize: '100% 100%, 12px 12px',
                        }}
                      />
                      <div className="p-2">
                        <span className="block text-[10px] font-bold text-white truncate">{grad.name}</span>
                        <span className="block text-[9px] text-gray-400 line-clamp-1">{grad.description}</span>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="pt-2 border-t border-white/10">
                  <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-300 mb-2">
                    Material &amp; Pattern Pack
                  </h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    {MATERIAL_PATTERN_PACK.map((mat) => (
                      <button
                        key={mat.id}
                        onClick={() => internalAddMaterialPattern(mat)}
                        className="group flex flex-col rounded-xl bg-surface-dark-3 border border-gray-800 hover:border-accent overflow-hidden text-left transition-all hover:scale-[1.02] cursor-pointer"
                        title={mat.description}
                      >
                        <div
                          className="w-full h-20 relative"
                          style={{
                            backgroundImage: `url("${svgToDataUrl(mat.svg)}"), ${mat.previewCss}`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                          }}
                        />
                        <div className="p-2">
                          <span className="block text-[10px] font-bold text-white truncate">{mat.name}</span>
                          <span className="block text-[9px] text-gray-400 line-clamp-1">{mat.description}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : activeFilter === 'ai-generate' ? (
              <div className="flex flex-col gap-3">
                <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-2.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                    <Icons.Magic className="w-3.5 h-3.5" />
                    AI Isolated Asset Generator
                  </span>
                  <p className="text-[10px] text-gray-400 leading-relaxed">
                    Generate a transparent 3D object, sticker, or sketch cutout and drop it directly onto your canvas.
                  </p>
                  <textarea
                    rows={2}
                    value={aiAssetPrompt}
                    onChange={(e) => setAiAssetPrompt(e.target.value)}
                    placeholder="e.g. 3D holographic boombox, stippled palm tree..."
                    className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-white/40 resize-none"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: '3d-object', label: '3D Object' },
                        { id: 'vector-sticker', label: 'Vector Sticker' },
                        { id: '3d-letter', label: '3D Letter' },
                        { id: 'sketch', label: 'Sketch Art' },
                      ] as Array<{ id: AIAssetStyle; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        onClick={() => setAiAssetStyle(st.id)}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                          aiAssetStyle === st.id
                            ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                            : 'bg-white/5 text-gray-400 hover:text-white'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={handleGenerateAIAsset}
                    disabled={isGeneratingAsset || !aiAssetPrompt.trim()}
                    className="w-full py-2 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white disabled:opacity-50 text-[#0A0A0C] text-xs font-bold transition-all cursor-pointer"
                  >
                    {isGeneratingAsset ? 'Generating & Cutting Out...' : 'Generate Transparent Asset'}
                  </button>
                  {aiAssetError && <span className="text-[10px] text-rose-400">{aiAssetError}</span>}
                </div>

                {generatedAssets.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Generated This Session
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {generatedAssets.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => internalAddImageLayer(item.src, item.name, 300, 300)}
                          className="aspect-square rounded-xl bg-surface-dark-3 border border-gray-800 hover:border-white/40 p-1.5 flex items-center justify-center overflow-hidden cursor-pointer"
                          title={item.name}
                        >
                          <img src={item.src} alt={item.name} className="w-full h-full object-contain" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : activeFilter === 'shapes' ? (
              <div className="grid grid-cols-4 gap-2">
                {filteredShapePresets.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => internalAddShape(item.type, { ...item.props, name: item.name }, item.name)}
                    className="group aspect-square bg-surface-dark-3 border border-gray-800 hover:border-accent rounded-xl flex flex-col items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                    title={item.name}
                  >
                    <div className="w-8 h-8 flex items-center justify-center">
                      {item.type === 'path' ? (
                        <svg
                          viewBox={(item.props as any).viewBox || '0 0 100 100'}
                          width="100%"
                          height="100%"
                          className="w-full h-full"
                        >
                          <path d={(item.props as any).pathData} fill={(item.props as any).color} />
                        </svg>
                      ) : (
                        <div
                          style={{
                            width: '24px',
                            height: '24px',
                            backgroundColor: item.props.color || '#00c4cc',
                            borderRadius: item.type === 'circle' ? '50%' : '3px',
                          }}
                        />
                      )}
                    </div>
                    <span className="text-[9px] font-medium text-gray-400 group-hover:text-white truncate max-w-full mt-1">
                      {item.name}
                    </span>
                  </button>
                ))}
              </div>
            ) : isSearching ? (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, i) => (
                  <ElementSkeleton key={i} />
                ))}
              </div>
            ) : searchResults.length > 0 ? (
              <div className="grid grid-cols-3 gap-2.5">
                {searchResults.map((asset) => (
                  <div
                    key={asset.id}
                    onClick={() => handleAssetClick(asset)}
                    className="group relative aspect-square bg-surface-dark-3 border border-gray-800 hover:border-accent rounded-xl overflow-hidden cursor-pointer flex items-center justify-center p-2 transition-all hover:scale-[1.03]"
                  >
                    {renderBadge(asset.assetType)}
                    {asset.svgData ? (
                      <img
                        src={`data:image/svg+xml;utf8,${encodeURIComponent(DOMPurify.sanitize(asset.svgData))}`}
                        alt={asset.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <AssetThumbnail
                        src={asset.thumbnailUrl}
                        alt={asset.name}
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-gray-500">No assets found matching your criteria.</div>
            )}
          </div>
        ) : (
          /* DEFAULT CANVAS-STYLE HORIZONTAL CAROUSELS */
          <div className="flex flex-col gap-6">
            {/* Lane 0: Featured Studio Graphic Packs (2-Column Dark Pack Cards) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                  <Icons.Layers className="w-3.5 h-3.5 text-accent" />
                  Studio Graphic Packs
                </span>
                <button
                  onClick={() => {
                    setActivePackId(null);
                    handleFilterClick('packs');
                  }}
                  className="text-[10px] font-bold text-accent hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all {allGraphicPacks.length} <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {allGraphicPacks.slice(0, 4).map((pack) => (
                  <button
                    key={pack.id}
                    onClick={() => {
                      setActivePackId(pack.id);
                      handleFilterClick('packs');
                    }}
                    className="group flex flex-col gap-1 text-left cursor-pointer"
                    title={`Browse ${pack.title}`}
                  >
                    <div className="w-full rounded-2xl bg-[#1a1b24] border border-white/10 group-hover:border-accent/70 p-2 grid grid-cols-3 gap-1 transition-all group-hover:scale-[1.02]">
                      {pack.items.slice(0, 6).map((item) => (
                        <div key={item.id} className="aspect-square flex items-center justify-center p-0.5">
                          <img
                            src={item.thumbSrc || item.src || (item.svgData ? svgToDataUrl(item.svgData) : '')}
                            alt={item.name}
                            className="w-full h-full object-contain"
                            loading="lazy"
                          />
                        </div>
                      ))}
                    </div>
                    <span className="text-[10px] font-bold text-gray-300 group-hover:text-white truncate px-0.5">
                      {pack.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Lane 0B: Microsoft Fluent 3D Render Vault */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                  <Icons.Box className="w-3.5 h-3.5 text-zinc-300" />
                  Fluent 3D Render Vault ({FLUENT_3D_CATALOG.length}+)
                </span>
                <button
                  onClick={() => handleFilterClick('fluent-3d')}
                  className="text-[10px] font-bold text-zinc-300 hover:text-white hover:underline cursor-pointer flex items-center gap-1"
                >
                  Browse all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                {FLUENT_3D_CATALOG.slice(0, 14).map((asset) => (
                  <button
                    key={asset.id}
                    onClick={() => internalAddImageLayer(asset.url, asset.name, 280, 280)}
                    className="group relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-white/40 rounded-xl flex items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                    title={asset.name}
                  >
                    {renderBadge('3d')}
                    <img src={asset.url} alt={asset.name} className="w-14 h-14 object-contain" loading="lazy" />
                  </button>
                ))}
              </div>
            </div>

            {/* Lane 0C: Iconify Open-Source Vector Packs (200k+ SVGs) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Icons.Star className="w-3.5 h-3.5 text-emerald-400" />
                  Iconify Vector Packs (300K+)
                </span>
                <button
                  onClick={() => handleFilterClick('icons')}
                  className="text-[10px] font-bold text-emerald-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  Search 300K+ <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {ICONIFY_CURATED_PACKS.map((pack) => (
                  <div key={pack.prefix} className="p-2.5 rounded-xl bg-surface-dark-3 border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold" style={{ color: pack.accentColor }}>
                        {pack.name}
                      </span>
                      <span className="text-[8px] font-mono text-gray-500 uppercase">{pack.prefix}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {pack.sampleIcons.map((iconName) => {
                        const url = buildIconifySvgUrl(
                          pack.prefix,
                          iconName,
                          pack.isMultiColor ? undefined : '#ffffff'
                        );
                        return (
                          <button
                            key={`${pack.prefix}:${iconName}`}
                            onClick={async () => {
                              const inlineUrl = await iconifyService.fetchIconifyInlineDataUrl(
                                pack.prefix,
                                iconName,
                                pack.isMultiColor ? undefined : '#ffffff'
                              );
                              internalAddImageLayer(inlineUrl, `${pack.name} ${iconName}`, 200, 200);
                            }}
                            className="aspect-square rounded-lg bg-black/30 hover:bg-white/10 border border-white/5 hover:border-accent flex items-center justify-center p-2 transition-all hover:scale-105 cursor-pointer"
                            title={`${pack.prefix}:${iconName}`}
                          >
                            <img src={url} alt={iconName} className="w-6 h-6 object-contain" loading="lazy" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Lane 1: Shapes & Primitives */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-gray-300 flex items-center gap-1.5">
                  <Icons.Shapes className="w-3.5 h-3.5 text-accent" />
                  Shapes & Primitives
                </span>
                <button
                  onClick={() => {
                    setSelectedCategory('basic');
                    handleFilterClick('shapes');
                  }}
                  className="text-[10px] font-bold text-accent hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                {categorizedPresets.basic.slice(0, 10).map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => internalAddShape(item.type, { ...item.props, name: item.name }, item.name)}
                    className="w-16 h-16 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-accent rounded-xl flex flex-col items-center justify-center gap-1 transition-all hover:scale-[1.05] cursor-pointer"
                    title={item.name}
                  >
                    <div className="w-8 h-8 flex items-center justify-center">
                      {item.type === 'path' ? (
                        <svg
                          viewBox={(item.props as any).viewBox || '0 0 100 100'}
                          width="100%"
                          height="100%"
                          className="w-full h-full"
                        >
                          <path d={(item.props as any).pathData} fill={(item.props as any).color} />
                        </svg>
                      ) : (
                        <div
                          style={{
                            width: '24px',
                            height: '24px',
                            backgroundColor: item.props.color || '#00c4cc',
                            borderRadius: item.type === 'circle' ? '50%' : '3px',
                          }}
                        />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Lane 2: Smart Photo Frames (Retro, Letters, Numbers, Trending) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Icons.Image className="w-3.5 h-3.5 text-sky-400" />
                  Photo Frames &amp; Letters
                </span>
                <button
                  onClick={() => {
                    setSelectedFrameSubcat('all');
                    handleFilterClick('frames');
                  }}
                  className="text-[10px] font-bold text-sky-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                {[
                  ...framesBySubcategory.retro.slice(0, 3),
                  ...framesBySubcategory.letters.slice(0, 4),
                  ...framesBySubcategory.numbers.slice(0, 3),
                  ...framesBySubcategory.trending.slice(0, 2),
                ].map((frame) => (
                  <button
                    key={frame.id}
                    onClick={() => internalAddFrame(frame)}
                    className="group relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-sky-500/20 hover:border-sky-400 rounded-xl flex flex-col items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                    title={`${frame.name} - Drop any photo to clip`}
                  >
                    <div className="w-11 h-11 flex items-center justify-center">
                      <FramePreviewThumb frame={frame} />
                    </div>
                    <span className="text-[8px] font-bold text-sky-300/80 group-hover:text-sky-200 truncate max-w-full mt-1">
                      {frame.name.replace(' Frame', '')}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Lane 2B: 3D Typography & Numbers */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                  <Icons.Type className="w-3.5 h-3.5 text-zinc-300" />
                  3D Typography &amp; Numbers
                </span>
                <button
                  onClick={() => handleFilterClick('3d-type')}
                  className="text-[10px] font-bold text-zinc-300 hover:text-white hover:underline cursor-pointer flex items-center gap-1"
                >
                  Customize <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                {STUDIO_3D_TYPOGRAPHY_PRESETS.slice(0, 10).map((preset) => {
                  const dataUrl = svgToDataUrl(build3DTypographySvg(preset.char, preset.material));
                  return (
                    <button
                      key={preset.id}
                      onClick={() => internalAddImageLayer(dataUrl, preset.name, 260, 260)}
                      className="group relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-white/40 rounded-xl flex items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                      title={preset.name}
                    >
                      {renderBadge('3d')}
                      <img src={dataUrl} alt={preset.name} className="w-full h-full object-contain" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lane 2C: 3D Studio Props (Local 3D Renders & Decorative Objects) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Icons.Box className="w-3.5 h-3.5 text-amber-400" />
                  3D Studio Props
                </span>
                <button
                  onClick={() => handleFilterClick('ai-generate')}
                  className="text-[10px] font-bold text-amber-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  AI Generate <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                {mergedStudio3DProps.slice(0, 48).map((prop) => {
                  const src = prop.src || (prop.svgData ? svgToDataUrl(prop.svgData) : '');
                  const discoverable: DiscoverableAsset = {
                    id: prop.id,
                    name: prop.name,
                    src,
                    thumbSrc: src,
                    packTitle: '3D Studio Props',
                    keywords: prop.keywords || [],
                    assetKind: prop.src ? '3d' : 'vector',
                  };
                  return (
                    <button
                      key={prop.id}
                      onClick={() => internalAddImageLayer(src, prop.name, 280, 280)}
                      onMouseEnter={() => setHoveredAsset(discoverable)}
                      onMouseLeave={() => setHoveredAsset(null)}
                      className="group relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-amber-400 rounded-xl flex items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                      title={prop.name}
                    >
                      {renderBadge('3d')}
                      <img src={src} alt={prop.name} className="w-full h-full object-contain" loading="lazy" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lane 2D: Atmospheric Gradients & Vignettes */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                  <Icons.Palette className="w-3.5 h-3.5 text-zinc-300" />
                  Atmospheric Gradients
                </span>
                <button
                  onClick={() => handleFilterClick('gradients')}
                  className="text-[10px] font-bold text-zinc-300 hover:text-white hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                {ATMOSPHERIC_GRADIENTS.map((grad) => (
                  <button
                    key={grad.id}
                    onClick={() => internalAddGradientOverlay(grad)}
                    className="group relative w-20 h-20 shrink-0 rounded-xl border border-gray-800 hover:border-white/40 overflow-hidden transition-all hover:scale-[1.05] cursor-pointer"
                    title={`${grad.name} - ${grad.description}`}
                    style={{
                      backgroundImage: `${grad.previewCss}, repeating-conic-gradient(#1f2937 0% 25%, #111827 0% 50%)`,
                      backgroundSize: '100% 100%, 10px 10px',
                    }}
                  >
                    <span className="absolute inset-x-0 bottom-0 bg-black/70 px-1 py-0.5 text-[8px] font-bold text-white truncate">
                      {grad.name.split(' ').slice(0, 2).join(' ')}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Lane 2E: Curated Vector Artpacks (Bold Foliage, Organic Summer, Y2K, Sketch) */}
            {CURATED_VECTOR_PACKS.map((pack) => (
              <div key={pack.id} className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span
                    className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                    style={{ color: pack.accentColor }}
                  >
                    <Icons.Sparkles className="w-3.5 h-3.5" />
                    {pack.title}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                  {pack.items.map((item) => {
                    const dataUrl = svgToDataUrl(item.svgData);
                    return (
                      <button
                        key={item.id}
                        onClick={() => internalAddImageLayer(dataUrl, item.name, 260, 260)}
                        className="group relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-accent rounded-xl flex items-center justify-center p-2 transition-all hover:scale-[1.05] cursor-pointer"
                        title={item.name}
                      >
                        <img src={dataUrl} alt={item.name} className="w-full h-full object-contain" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Lane: Brand Logos (Logo.dev) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                  <Icons.Globe className="w-3.5 h-3.5 text-indigo-400" />
                  Brand Logos (Logo.dev)
                </span>
                <button
                  onClick={() => handleFilterClick('logos')}
                  className="text-[10px] font-bold text-indigo-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {trendingLogos.length > 0 ? (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                  {trendingLogos.map((asset) => (
                    <div
                      key={asset.id}
                      onClick={() => handleAssetClick(asset)}
                      className="group relative w-20 h-20 shrink-0 bg-surface-dark-3/80 border border-gray-800 hover:border-indigo-500 rounded-xl overflow-hidden cursor-pointer flex flex-col items-center justify-center p-2 transition-all hover:scale-[1.05]"
                      title={`${asset.name} — Click to add to canvas`}
                    >
                      {renderBadge('logo')}
                      <div className="w-10 h-10 flex items-center justify-center p-1 bg-white/5 rounded-lg group-hover:bg-white/10 transition-colors">
                        <AssetThumbnail
                          src={asset.thumbnailUrl}
                          alt={asset.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <span className="text-[8px] font-bold text-gray-400 group-hover:text-white truncate max-w-full mt-1.5">
                        {asset.name.replace(' Logo', '')}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ElementSkeleton key={i} />
                  ))}
                </div>
              )}
            </div>

            {/* Lane 3: Organic Blobs */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                  <Icons.Circle className="w-3.5 h-3.5 text-zinc-300" />
                  Organic Blobs
                </span>
                <button
                  onClick={() => {
                    setSelectedCategory('blobs');
                    handleFilterClick('shapes');
                  }}
                  className="text-[10px] font-bold text-zinc-300 hover:text-white hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                {categorizedPresets.blobs.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => internalAddShape(item.type, { ...item.props, name: item.name }, item.name)}
                    className="w-16 h-16 shrink-0 bg-surface-dark-3 border border-white/10 hover:border-white/40 rounded-xl flex flex-col items-center justify-center gap-1 transition-all hover:scale-[1.05] cursor-pointer"
                    title={item.name}
                  >
                    <div className="w-9 h-9 flex items-center justify-center">
                      <svg
                        viewBox={(item.props as any).viewBox || '0 0 100 100'}
                        width="100%"
                        height="100%"
                        className="w-full h-full text-zinc-300 fill-white/15 stroke-zinc-300 stroke-[1.5]"
                      >
                        <path d={(item.props as any).pathData} />
                      </svg>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Lane 2: 3D Assets (IconScout 3D) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-gray-300 flex items-center gap-1.5">
                  <Icons.Box className="w-3.5 h-3.5 text-zinc-300" />
                  3D Assets & Objects
                </span>
                <button
                  onClick={() => handleFilterClick('3d')}
                  className="text-[10px] font-bold text-zinc-300 hover:text-white hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {trending3D.length > 0 ? (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                  {trending3D.map((asset) => (
                    <div
                      key={asset.id}
                      onClick={() => handleAssetClick(asset)}
                      className="relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-white/40 rounded-xl overflow-hidden cursor-pointer flex items-center justify-center p-1.5 transition-all hover:scale-[1.05]"
                    >
                      {renderBadge('3d')}
                      <AssetThumbnail
                        src={asset.thumbnailUrl}
                        alt={asset.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ElementSkeleton key={i} />
                  ))}
                </div>
              )}
            </div>

            {/* Lane 3: Motion & Stickers */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-gray-300 flex items-center gap-1.5">
                  <Icons.Sticker className="w-3.5 h-3.5 text-amber-400" />
                  Stickers & Motion
                </span>
                <button
                  onClick={() => handleFilterClick('stickers')}
                  className="text-[10px] font-bold text-accent hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {trendingStickers.length > 0 ? (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                  {trendingStickers.map((asset) => (
                    <div
                      key={asset.id}
                      onClick={() => handleAssetClick(asset)}
                      className="relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-amber-500 rounded-xl overflow-hidden cursor-pointer flex items-center justify-center p-1.5 transition-all hover:scale-[1.05]"
                    >
                      {renderBadge('gif')}
                      <AssetThumbnail
                        src={asset.thumbnailUrl}
                        alt={asset.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ElementSkeleton key={i} />
                  ))}
                </div>
              )}
            </div>

            {/* Lane 4: Graphics & Illustrations */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-gray-300 flex items-center gap-1.5">
                  <Icons.Image className="w-3.5 h-3.5 text-emerald-400" />
                  Vector Graphics & Illustrations
                </span>
                <button
                  onClick={() => handleFilterClick('illustrations')}
                  className="text-[10px] font-bold text-accent hover:underline cursor-pointer flex items-center gap-1"
                >
                  See all <Icons.ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {trendingIllustrations.length > 0 ? (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
                  {trendingIllustrations.map((asset) => (
                    <div
                      key={asset.id}
                      onClick={() => handleAssetClick(asset)}
                      className="relative w-20 h-20 shrink-0 bg-surface-dark-3 border border-gray-800 hover:border-emerald-500 rounded-xl overflow-hidden cursor-pointer flex items-center justify-center p-1.5 transition-all hover:scale-[1.05]"
                    >
                      {renderBadge('svg')}
                      <AssetThumbnail
                        src={asset.thumbnailUrl}
                        alt={asset.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ElementSkeleton key={i} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <AssetHoverZoomPreview asset={hoveredAsset} />
    </div>
  );
};
