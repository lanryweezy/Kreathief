import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { useDialogA11y } from './ModalWrapper';
import { computeDefaultChromePadding, computeFitRectViewport } from '../../utils/viewportZoom';
import {
  exportLaunchDropKitZip,
  generateLaunchDropKit,
  LAUNCH_DROP_MASCOT_PRESETS,
  LAUNCH_FABRIC_WASHES,
  LAUNCH_MOCKUP_BLANKS,
  type GeneratedLaunchDropKit,
  type LaunchDropPiece,
  type LaunchFabricWashId,
  type LaunchMockupBlankId,
} from '../../services/launchDropEngine';
import {
  AD_BATCH_PRODUCT_PRESETS,
  AD_BATCH_STYLES,
  exportAdBatchZip,
  generateStaticAdBatch,
  type AdBatchStyleId,
  type AdPlacementFilter,
  type GeneratedAdBatch,
  type StaticAdVariant,
} from '../../services/adBatchEngine';
import type { Artboard, ImageLayer, ShapeLayer, TextLayer } from '../../types';

export type LaunchDropStudioMode = 'launch-drop' | 'ad-batch';

interface LaunchDropModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialBrief?: string;
  initialMode?: LaunchDropStudioMode;
}

const AD_BATCH_STARTERS: ReadonlyArray<{
  label: string;
  brandName: string;
  productName: string;
  headline: string;
  offerPrice: string;
  compareAtPrice: string;
  ctaText: string;
  productUrl: string;
  benefitsText: string;
  customerQuote: string;
  customerName: string;
  proofStat: string;
  proofStatLabel: string;
  styleId: AdBatchStyleId;
  productImageUrl: string;
}> = [
  {
    label: '450GSM Streetwear',
    brandName: 'Street Heart',
    productName: '450GSM Acid-Wash Boxy Hoodie',
    headline: 'Heavyweight 450GSM cotton engineered to hold its boxy silhouette.',
    offerPrice: '$88',
    compareAtPrice: '$130',
    ctaText: 'Shop Drop 04',
    productUrl: 'streetheart.tech/drop04',
    benefitsText:
      '450GSM combed French terry with structured double hood\nEnzyme acid wash that never warps or pills\nWorldwide 48h dispatch + 30-day fit guarantee',
    customerQuote: 'Worn it 30+ times and the collar still sits like day one. Best heavyweight blank I own.',
    customerName: 'Tunde O. · Verified Buyer',
    proofStat: '4.9/5',
    proofStatLabel: 'Rated across 1,400+ verified drop orders',
    styleId: 'streetwear-drop',
    productImageUrl: AD_BATCH_PRODUCT_PRESETS[0].src,
  },
  {
    label: 'SaaS / AI Tool',
    brandName: 'Kreathief',
    productName: 'Editable AI Design & Ad Studio',
    headline: 'Ship 12 editable Meta ads in 10 seconds with zero AI slop.',
    offerPrice: '$15/mo',
    compareAtPrice: '$49/mo',
    ctaText: 'Start Free',
    productUrl: 'kreathief.com',
    benefitsText:
      'Every headline, price tag, and cutout stays 100% editable\n300 studio 3D mascots + 450GSM mockups built in\nFree 4K PNG, SVG, PSD, and 300 DPI CMYK PDF exports',
    customerQuote: 'Cut our weekly Meta creative turnaround from 2 days to 15 minutes without losing brand control.',
    customerName: 'Amaka K. · Creative Lead',
    proofStat: '10x',
    proofStatLabel: 'Faster ad creative output across Meta & TikTok',
    styleId: 'obsidian-dtc',
    productImageUrl: AD_BATCH_PRODUCT_PRESETS[4].src,
  },
  {
    label: 'DTC Skincare',
    brandName: 'Solis Lab',
    productName: 'Vitamin C Barrier Glow Serum',
    headline: 'Glass-skin radiance in 14 days without irritation or grease.',
    offerPrice: '$34',
    compareAtPrice: '$54',
    ctaText: 'Claim 37% Off',
    productUrl: 'solislab.co',
    benefitsText:
      '15% stabilized Vitamin C + Triple Ceramide complex\nZero fragrance, dermatologist tested for melanin-rich skin\n60-day empty-bottle glow guarantee',
    customerQuote: 'My hyperpigmentation visibly faded in two weeks and it layers cleanly under SPF.',
    customerName: 'Zainab M. · Verified Buyer',
    proofStat: '94%',
    proofStatLabel: 'Saw brighter, smoother tone within 14 days',
    styleId: 'luxury-sand',
    productImageUrl: AD_BATCH_PRODUCT_PRESETS[6].src,
  },
];

const STARTER_BRIEFS: ReadonlyArray<{
  label: string;
  brief: string;
  brandName: string;
  blank: LaunchMockupBlankId;
  wash: LaunchFabricWashId;
  mascotSrc: string;
}> = [
  {
    label: 'SaaS Launch',
    brief: `https://kreathief.com
Design, animate, and launch from one editable browser studio.
Every poster, 450GSM mockup, and Motion.md launch film stays 100% editable as real layers.
- 1,100+ studio 3D cutouts and 300 blind-box mascots built in
- Free 4K PNG, SVG, CMYK Print PDF, and PSD exports on Starter
- 10x faster campaign shipping with zero tab switching`,
    brandName: 'Kreathief',
    blank: 'hoodie',
    wash: 'raw-450gsm',
    mascotSrc: LAUNCH_DROP_MASCOT_PRESETS[0].src,
  },
  {
    label: '450GSM Merch Drop',
    brief: `https://streetheart.tech
Heavyweight 450GSM boxy capsule drop built to outlast trends.
Engineered in combed cotton with enzyme acid wash and multi-zone chest and back puff prints.
- 450GSM French terry silhouette with reinforced double hood
- 4 washed limited colorways with zero restocks
- Express global shipping from launch night`,
    brandName: 'Street Heart',
    blank: 'hoodie',
    wash: 'acid-wash',
    mascotSrc: LAUNCH_DROP_MASCOT_PRESETS[2].src,
  },
  {
    label: 'AI Agent Launch',
    brief: `https://payflow.africa
Instant B2B treasury and payout rails built for African founders.
Automate multi-currency settlements, virtual cards, and clean invoice reconciliation in 10x less time.
- Real-time NGN, USD, GBP, and EUR conversion
- Automated supplier payout approvals and audit logs
- Start free with zero monthly maintenance fees`,
    brandName: 'Payflow',
    blank: 'crewneck',
    wash: 'heather-fleece',
    mascotSrc: LAUNCH_DROP_MASCOT_PRESETS[1].src,
  },
];

/**
 * Pure scaled visual preview rendering an Artboard's actual Shape, Image, and Text layers
 * inside the Launch Drop review grid with zero canvas-export latency.
 */
const ArtboardMiniPreview: React.FC<{ artboard: Artboard; maxHeightPx?: number }> = React.memo(
  ({ artboard, maxHeightPx = 168 }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [boxW, setBoxW] = useState(280);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) {
        return;
      }
      const update = () => {
        if (el.clientWidth > 0) {
          setBoxW(el.clientWidth);
        }
      };
      update();
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
      }
      return undefined;
    }, []);

    const scale = Math.min(boxW / Math.max(1, artboard.width), maxHeightPx / Math.max(1, artboard.height));
    const displayW = Math.max(24, Math.round(artboard.width * scale));
    const displayH = Math.max(24, Math.round(artboard.height * scale));

    return (
      <div
        ref={containerRef}
        className="w-full flex items-center justify-center rounded-lg bg-[#050507] border border-white/[0.06] overflow-hidden"
        style={{ height: maxHeightPx + 16 }}
      >
        <div
          className="relative overflow-hidden shadow-lg shrink-0"
          style={{ width: displayW, height: displayH, backgroundColor: artboard.backgroundColor || '#09090B' }}
        >
          <div
            style={{
              width: artboard.width,
              height: artboard.height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              position: 'relative',
              pointerEvents: 'none',
            }}
          >
            {artboard.layers.map((layer) => {
              if (!layer.visible) {
                return null;
              }
              if (layer.type === 'rectangle' || layer.type === 'circle') {
                const s = layer as ShapeLayer;
                return (
                  <div
                    key={s.id}
                    style={{
                      position: 'absolute',
                      left: s.x,
                      top: s.y,
                      width: s.width,
                      height: s.height,
                      backgroundColor: s.color || 'transparent',
                      opacity: s.opacity ?? 1,
                      borderRadius: layer.type === 'circle' ? '9999px' : `${s.cornerRadius || 0}px`,
                      border: s.stroke ? `${s.stroke.width}px solid ${s.stroke.color}` : undefined,
                      boxSizing: 'border-box',
                    }}
                  />
                );
              }
              if (layer.type === 'image') {
                const img = layer as ImageLayer;
                return (
                  <img
                    key={img.id}
                    src={img.src}
                    alt={img.name}
                    style={{
                      position: 'absolute',
                      left: img.x,
                      top: img.y,
                      width: img.width,
                      height: img.height,
                      objectFit: 'contain',
                      opacity: img.opacity ?? 1,
                      borderRadius: `${img.cornerRadius || 0}px`,
                    }}
                  />
                );
              }
              if (layer.type === 'text') {
                const t = layer as TextLayer;
                return (
                  <div
                    key={t.id}
                    style={{
                      position: 'absolute',
                      left: t.x,
                      top: t.y,
                      width: t.width,
                      height: t.height,
                      color: t.color,
                      fontFamily: t.fontFamily,
                      fontSize: `${t.fontSize}px`,
                      fontWeight: t.fontWeight,
                      letterSpacing: `${t.letterSpacing || 0}px`,
                      lineHeight: t.lineHeight || 1.15,
                      textAlign: t.textAlign || 'left',
                      textTransform: t.textTransform || 'none',
                      opacity: t.opacity ?? 1,
                      overflow: 'hidden',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {t.text}
                  </div>
                );
              }
              return null;
            })}
          </div>
        </div>
      </div>
    );
  }
);
ArtboardMiniPreview.displayName = 'ArtboardMiniPreview';

export const LaunchDropModal: React.FC<LaunchDropModalProps> = ({
  isOpen,
  onClose,
  initialBrief,
  initialMode = 'launch-drop',
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const mp4AbortRef = useRef<AbortController | null>(null);
  const adPhotoInputRef = useRef<HTMLInputElement>(null);
  useDialogA11y(isOpen, onClose, dialogRef);

  const [mode, setMode] = useState<LaunchDropStudioMode>(initialMode);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  const { brandKits, activeBrandKitId } = useStore(
    useShallow((s) => ({
      brandKits: s.brandKits || [],
      activeBrandKitId: s.activeBrandKitId,
    }))
  );

  // Mode 1: 6-Piece Launch Drop state
  const [rawInput, setRawInput] = useState(initialBrief || STARTER_BRIEFS[0].brief);
  const [brandNameOverride, setBrandNameOverride] = useState('');
  const [ctaOverride, setCtaOverride] = useState('');
  const [selectedKitId, setSelectedKitId] = useState(activeBrandKitId || brandKits[0]?.id || '');
  const [lockBrandKit, setLockBrandKit] = useState(true);
  const [mockupBlank, setMockupBlank] = useState<LaunchMockupBlankId>('hoodie');
  const [fabricWash, setFabricWash] = useState<LaunchFabricWashId>('acid-wash');
  const [selectedVisual, setSelectedVisual] = useState<string>(LAUNCH_DROP_MASCOT_PRESETS[0].src);

  // Mode 2: 12-Angle Static Ad Batch Studio state
  const [adBrandName, setAdBrandName] = useState(AD_BATCH_STARTERS[0].brandName);
  const [adProductName, setAdProductName] = useState(AD_BATCH_STARTERS[0].productName);
  const [adHeadline, setAdHeadline] = useState(AD_BATCH_STARTERS[0].headline);
  const [adOfferPrice, setAdOfferPrice] = useState(AD_BATCH_STARTERS[0].offerPrice);
  const [adComparePrice, setAdComparePrice] = useState(AD_BATCH_STARTERS[0].compareAtPrice);
  const [adCtaText, setAdCtaText] = useState(AD_BATCH_STARTERS[0].ctaText);
  const [adProductUrl, setAdProductUrl] = useState(AD_BATCH_STARTERS[0].productUrl);
  const [adBenefitsText, setAdBenefitsText] = useState(AD_BATCH_STARTERS[0].benefitsText);
  const [adCustomerQuote, setAdCustomerQuote] = useState(AD_BATCH_STARTERS[0].customerQuote);
  const [adCustomerName, setAdCustomerName] = useState(AD_BATCH_STARTERS[0].customerName);
  const [adProofStat, setAdProofStat] = useState(AD_BATCH_STARTERS[0].proofStat);
  const [adProofStatLabel, setAdProofStatLabel] = useState(AD_BATCH_STARTERS[0].proofStatLabel);
  const [adStyleId, setAdStyleId] = useState<AdBatchStyleId>(AD_BATCH_STARTERS[0].styleId);
  const [adProductImage, setAdProductImage] = useState<string>(AD_BATCH_STARTERS[0].productImageUrl);
  const [adLockBrandKit, setAdLockBrandKit] = useState(false);
  const [adPlacementFilter, setAdPlacementFilter] = useState<AdPlacementFilter>('all');
  const [copiedAdId, setCopiedAdId] = useState<string | null>(null);

  const [isZipping, setIsZipping] = useState(false);
  const [zipStatus, setZipStatus] = useState('');
  const [exportingPieceId, setExportingPieceId] = useState<string | null>(null);
  const [mp4Status, setMp4Status] = useState('');

  const selectedBrandKit = useMemo(
    () => brandKits.find((k) => k.id === selectedKitId) || brandKits.find((k) => k.id === activeBrandKitId) || null,
    [brandKits, selectedKitId, activeBrandKitId]
  );

  const canvasImageSrc = useMemo(() => {
    if (!isOpen) {
      return null;
    }
    const st = useStore.getState();
    const board = st.artboards?.find((b) => b.id === st.activeArtboardId) || st.artboards?.[0];
    const found = board?.layers.find((l): l is ImageLayer => l.type === 'image' && Boolean((l as ImageLayer).src));
    return found?.src || null;
  }, [isOpen]);

  const [kit, setKit] = useState<GeneratedLaunchDropKit>(() =>
    generateLaunchDropKit({
      rawInput: initialBrief || STARTER_BRIEFS[0].brief,
      brandKit: selectedBrandKit,
      lockBrandKit: true,
      heroImageUrl: LAUNCH_DROP_MASCOT_PRESETS[0].src,
      mockupBlank: 'hoodie',
      fabricWash: 'acid-wash',
    })
  );

  const rebuildKit = (
    overrides?: Partial<{
      rawInput: string;
      brandNameOverride: string;
      ctaOverride: string;
      lockBrandKit: boolean;
      mockupBlank: LaunchMockupBlankId;
      fabricWash: LaunchFabricWashId;
      selectedVisual: string;
      kitId: string;
    }>
  ) => {
    const nextKitId = overrides?.kitId ?? selectedKitId;
    const nextBrandKit =
      brandKits.find((k) => k.id === nextKitId) || brandKits.find((k) => k.id === activeBrandKitId) || null;
    const next = generateLaunchDropKit({
      rawInput: overrides?.rawInput ?? rawInput,
      brandName: (overrides?.brandNameOverride ?? brandNameOverride).trim() || undefined,
      ctaText: (overrides?.ctaOverride ?? ctaOverride).trim() || undefined,
      brandKit: nextBrandKit,
      lockBrandKit: overrides?.lockBrandKit ?? lockBrandKit,
      heroImageUrl: overrides?.selectedVisual ?? selectedVisual,
      mockupBlank: overrides?.mockupBlank ?? mockupBlank,
      fabricWash: overrides?.fabricWash ?? fabricWash,
    });
    setKit(next);
    return next;
  };

  const adBatch: GeneratedAdBatch = useMemo(() => {
    const starter0 = AD_BATCH_STARTERS[0];
    const customProductActive =
      adBrandName.trim().toLowerCase() !== starter0.brandName.toLowerCase() ||
      adProductName.trim().toLowerCase() !== starter0.productName.toLowerCase();
    const cleanField = (val: string, starterVal: string) =>
      customProductActive && val.trim() === starterVal.trim() ? undefined : val;
    const resolvedBenefits = cleanField(adBenefitsText, starter0.benefitsText);

    return generateStaticAdBatch({
      brandName: adBrandName,
      productName: adProductName,
      headline: adHeadline,
      offerPrice: adOfferPrice,
      compareAtPrice: cleanField(adComparePrice, starter0.compareAtPrice),
      ctaText: cleanField(adCtaText, starter0.ctaText),
      productUrl: cleanField(adProductUrl, starter0.productUrl),
      productImageUrl: adProductImage,
      benefits: resolvedBenefits
        ? resolvedBenefits
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
        : undefined,
      customerQuote: cleanField(adCustomerQuote, starter0.customerQuote),
      customerName: cleanField(adCustomerName, starter0.customerName),
      proofStat: adProofStat,
      proofStatLabel: adProofStatLabel,
      styleId: adStyleId,
      brandKit: selectedBrandKit,
      lockBrandKit: adLockBrandKit,
    });
  }, [
    adBrandName,
    adProductName,
    adHeadline,
    adOfferPrice,
    adComparePrice,
    adCtaText,
    adProductUrl,
    adProductImage,
    adBenefitsText,
    adCustomerQuote,
    adCustomerName,
    adProofStat,
    adProofStatLabel,
    adStyleId,
    selectedBrandKit,
    adLockBrandKit,
  ]);

  const visibleAds = useMemo(
    () => (adPlacementFilter === 'all' ? adBatch.ads : adBatch.ads.filter((a) => a.aspectLabel === adPlacementFilter)),
    [adBatch.ads, adPlacementFilter]
  );

  const handleOpenAdInEditor = (ad: StaticAdVariant) => {
    const st = useStore.getState();
    st.saveToHistory?.();
    st.setArtboards?.([ad.artboard]);
    st.setActiveArtboardId?.(ad.artboard.id);
    st.setShowMotionTimeline?.(false);
    fitViewportToBoard(ad.artboard);
    st.addToast?.(`Opened "${ad.title}" (${ad.aspectLabel}) in Studio.`, 'success', {
      label: 'Undo (Ctrl+Z)',
      onClick: () => useStore.getState().undo(),
    });
    onClose();
  };

  const handleOpenAllAdsInWorkspace = () => {
    const st = useStore.getState();
    let cursorX = 0;
    const boards: Artboard[] = adBatch.ads.map((ad) => {
      const positioned: Artboard = {
        ...ad.artboard,
        name: `${String(ad.index).padStart(2, '0')} ${ad.title}`,
        x: cursorX,
        y: 0,
      };
      cursorX += ad.width + 140;
      return positioned;
    });
    st.saveToHistory?.();
    st.setArtboards?.(boards);
    st.setActiveArtboardId?.(boards[0].id);
    st.setShowMotionTimeline?.(false);
    fitViewportToBoard(boards[0]);
    st.addToast?.('Loaded all 12 editable Static Ad angles into your workspace.', 'success', {
      label: 'Undo (Ctrl+Z)',
      onClick: () => useStore.getState().undo(),
    });
    onClose();
  };

  const handleDownloadAdBatchZip = async () => {
    if (isZipping) {
      return;
    }
    setIsZipping(true);
    setZipStatus('Rendering 12 Static Ads...');
    const st = useStore.getState();
    try {
      const [{ downloadBlob }, zipBlob] = await Promise.all([
        import('../../services/exportService'),
        exportAdBatchZip(adBatch, (_pct, stage) => setZipStatus(stage)),
      ]);
      const slug =
        adBatch.brief.brandName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'kreathief';
      downloadBlob(zipBlob, `${slug}-12-static-ads.zip`);
      st.addToast?.(`Downloaded 12 Static Ads + Meta CSV (${slug}-12-static-ads.zip).`, 'success');
    } catch (err) {
      st.addToast?.(err instanceof Error ? err.message : 'Failed to export Static Ad Batch ZIP.', 'error');
    } finally {
      setIsZipping(false);
      setZipStatus('');
    }
  };

  const handleUploadAdProductPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAdProductImage(reader.result);
        useStore.getState().addToast?.(`Loaded "${file.name}" across all 12 static ad angles.`, 'success');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopyAdCopy = async (ad: StaticAdVariant) => {
    try {
      await navigator.clipboard.writeText(
        `Headline: ${ad.adHeadline}\nPrimary Text: ${ad.primaryText}\nCTA: ${ad.ctaLabel}`
      );
      setCopiedAdId(ad.id);
      setTimeout(() => setCopiedAdId((prev) => (prev === ad.id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!isOpen) {
    return null;
  }

  const fitViewportToBoard = (first: Artboard) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const stageParent = document.querySelector('[data-testid="canvas-stage"]')?.parentElement;
        if (!stageParent) {
          return;
        }
        const vw = stageParent.clientWidth || window.innerWidth;
        const vh = stageParent.clientHeight || window.innerHeight;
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
  };

  const handleOpenPieceInEditor = (piece: LaunchDropPiece) => {
    const st = useStore.getState();
    st.saveToHistory?.();
    st.setArtboards?.(piece.artboards);
    st.setActiveArtboardId?.(piece.artboards[0].id);
    if (piece.kind === 'video') {
      st.setShowMotionTimeline?.(true);
      st.setMotionDuration?.(piece.artboards[0].motionSettings?.duration || 2.4);
      st.setMotionCurrentTime?.(0.5);
    } else {
      st.setShowMotionTimeline?.(false);
    }
    fitViewportToBoard(piece.artboards[0]);
    st.addToast?.(
      `Opened ${piece.title} (${piece.artboards.length} editable artboard${piece.artboards.length > 1 ? 's' : ''}) in Studio.`,
      'success',
      {
        label: 'Undo (Ctrl+Z)',
        onClick: () => useStore.getState().undo(),
      }
    );
    onClose();
  };

  const handleOpenAllInWorkspace = () => {
    const st = useStore.getState();
    let cursorX = 0;
    const boards: Artboard[] = kit.pieces.map((piece) => {
      const hero = piece.artboards[0];
      const positioned: Artboard = {
        ...hero,
        name: piece.title,
        x: cursorX,
        y: 0,
      };
      cursorX += hero.width + 140;
      return positioned;
    });
    st.saveToHistory?.();
    st.setArtboards?.(boards);
    st.setActiveArtboardId?.(boards[0].id);
    st.setShowMotionTimeline?.(false);
    fitViewportToBoard(boards[0]);
    st.addToast?.(`Loaded all 6 Launch Drop pieces into your editable workspace.`, 'success', {
      label: 'Undo (Ctrl+Z)',
      onClick: () => useStore.getState().undo(),
    });
    onClose();
  };

  const handleDownloadZip = async () => {
    if (isZipping) {
      return;
    }
    setIsZipping(true);
    setZipStatus('Preparing Launch Kit...');
    const st = useStore.getState();
    try {
      const [{ downloadBlob }, zipBlob] = await Promise.all([
        import('../../services/exportService'),
        exportLaunchDropKitZip(kit, (_pct, stage) => setZipStatus(stage)),
      ]);
      const slug =
        kit.brief.brandName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'kreathief';
      downloadBlob(zipBlob, `${slug}-launch-drop-kit.zip`);
      st.addToast?.(`Downloaded 6-piece Launch Drop ZIP (${slug}-launch-drop-kit.zip).`, 'success');
    } catch (err) {
      st.addToast?.(err instanceof Error ? err.message : 'Failed to build Launch Drop ZIP.', 'error');
    } finally {
      setIsZipping(false);
      setZipStatus('');
    }
  };

  const handleExportPieceMp4 = async (piece: LaunchDropPiece) => {
    if (piece.kind !== 'video' || exportingPieceId) {
      return;
    }
    const controller = new AbortController();
    mp4AbortRef.current = controller;
    setExportingPieceId(piece.id);
    setMp4Status('Encoding MP4...');
    const st = useStore.getState();
    try {
      const [{ exportSlideshowToVideo }, { downloadBlob }] = await Promise.all([
        import('../../services/videoExportService'),
        import('../../services/exportService'),
      ]);
      const sceneDur = piece.artboards[0]?.motionSettings?.duration || 2.4;
      const blob = await exportSlideshowToVideo(piece.artboards, sceneDur, 0.45, {
        format: 'mp4',
        fps: 24,
        scale: 1,
        bitrate: 3_500_000,
        backgroundColor: piece.artboards[0]?.backgroundColor || kit.palette.bg,
        signal: controller.signal,
        onProgress: (_p, stage) => setMp4Status(stage),
      });
      const slug =
        kit.brief.brandName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'kreathief';
      downloadBlob(blob, `${slug}-${piece.filenameBase}.mp4`);
      st.addToast?.(`Exported ${piece.title} H.264 MP4.`, 'success');
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
        st.addToast?.('MP4 export cancelled.', 'info');
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'MP4 export failed.', 'error');
      }
    } finally {
      if (mp4AbortRef.current === controller) {
        mp4AbortRef.current = null;
      }
      setExportingPieceId(null);
      setMp4Status('');
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'ad-batch' ? 'Static Ad Batch Studio' : '1-Click Launch Drop Studio'}
        data-testid="launch-drop-modal"
        className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-[#0C0C0F] border border-white/12 shadow-2xl flex flex-col overflow-hidden outline-none"
      >
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.08] bg-[#0F0F13]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-950 flex items-center justify-center shrink-0">
              <Icons.Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-100 truncate">
                  {mode === 'ad-batch' ? 'Static Ad Batch Studio' : '1-Click Launch Drop'}
                </h2>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9.5px] font-mono text-emerald-300">
                  {mode === 'ad-batch' ? '12 AD ANGLES · 0 CREDITS' : '6-PIECE KIT · 0 CREDITS'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                {mode === 'ad-batch'
                  ? 'Turn 1 product photo + offer into 12 high-ROAS Meta/IG static ad angles (4:5, 1:1, 9:16) with 1-click styles & CSV export.'
                  : 'Paste one URL or brief to generate a coordinated Launch Film, Reel, Feed Post, X Header, Product Hunt Card, and 450GSM Mockup.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Campaign Studio Mode"
              className="inline-flex items-center rounded-xl bg-black/50 border border-white/10 p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'launch-drop'}
                data-testid="launch-studio-tab-drop"
                onClick={() => setMode('launch-drop')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  mode === 'launch-drop' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                6-Piece Launch Drop
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'ad-batch'}
                data-testid="launch-studio-tab-ad-batch"
                onClick={() => setMode('ad-batch')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  mode === 'ad-batch' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                12-Angle Static Ad Batch
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Studio Modal"
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Icons.X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {mode === 'ad-batch' ? (
          <>
            {/* Mode 2: 12-Angle Static Ad Batch Body */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
              {/* Left Column: Product, Offer & 1-Click Style Switcher */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/[0.08] p-4 space-y-3 overflow-y-auto bg-[#0A0A0D]">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block">
                    Ad Batch Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {AD_BATCH_STARTERS.map((st) => (
                      <button
                        key={st.label}
                        type="button"
                        onClick={() => {
                          setAdBrandName(st.brandName);
                          setAdProductName(st.productName);
                          setAdHeadline(st.headline);
                          setAdOfferPrice(st.offerPrice);
                          setAdComparePrice(st.compareAtPrice);
                          setAdCtaText(st.ctaText);
                          setAdProductUrl(st.productUrl);
                          setAdBenefitsText(st.benefitsText);
                          setAdCustomerQuote(st.customerQuote);
                          setAdCustomerName(st.customerName);
                          setAdProofStat(st.proofStat);
                          setAdProofStatLabel(st.proofStatLabel);
                          setAdStyleId(st.styleId);
                          setAdProductImage(st.productImageUrl);
                        }}
                        className="px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-[10.5px] text-zinc-200 transition-colors cursor-pointer"
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 1-Click Multi-Style Switcher */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                      1-Click Ad Style Switcher
                    </span>
                    <label className="inline-flex items-center gap-1 text-[10px] text-zinc-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adLockBrandKit}
                        onChange={(e) => setAdLockBrandKit(e.target.checked)}
                        className="rounded border-white/20 bg-black/40"
                      />
                      <span>Brand Kit Accent</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {AD_BATCH_STYLES.map((style) => {
                      const active = adStyleId === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          data-testid={`ad-batch-style-${style.id}`}
                          onClick={() => setAdStyleId(style.id)}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-zinc-100 bg-white/[0.09] text-white'
                              : 'border-white/10 bg-black/40 text-zinc-300 hover:border-white/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-[11px] font-semibold block truncate">{style.label}</span>
                            <span className="text-[9.5px] text-zinc-400 block truncate">{style.tagline}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: style.bg }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: style.accent }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Product Photo Picker + Upload */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                      Product Image / Cutout
                    </span>
                    <button
                      type="button"
                      onClick={() => adPhotoInputRef.current?.click()}
                      className="text-[10px] font-semibold text-zinc-200 hover:text-white underline underline-offset-2 cursor-pointer"
                    >
                      Upload Photo
                    </button>
                    <input
                      ref={adPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadAdProductPhoto}
                      className="hidden"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {canvasImageSrc && (
                      <button
                        type="button"
                        onClick={() => setAdProductImage(canvasImageSrc)}
                        className={`shrink-0 px-2 py-1.5 rounded-lg border text-[10px] font-medium cursor-pointer transition-colors ${
                          adProductImage === canvasImageSrc
                            ? 'border-zinc-100 bg-white/10 text-white'
                            : 'border-white/10 bg-black/40 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        Canvas Img
                      </button>
                    )}
                    {AD_BATCH_PRODUCT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        title={p.label}
                        onClick={() => setAdProductImage(p.src)}
                        className={`shrink-0 w-10 h-10 rounded-lg border p-1 bg-black/50 transition-colors cursor-pointer ${
                          adProductImage === p.src
                            ? 'border-zinc-100 ring-1 ring-white/40'
                            : 'border-white/10 hover:border-white/30'
                        }`}
                      >
                        <img src={p.src} alt={p.label} className="w-full h-full object-contain" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Brand & Product Inputs */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">Brand</label>
                    <input
                      type="text"
                      data-testid="ad-batch-brand-input"
                      value={adBrandName}
                      onChange={(e) => setAdBrandName(e.target.value)}
                      className="w-full rounded-lg bg-black/50 border border-white/10 focus:border-white/30 px-2.5 py-1.5 text-[11px] text-zinc-100 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">Product Name</label>
                    <input
                      type="text"
                      data-testid="ad-batch-product-input"
                      value={adProductName}
                      onChange={(e) => setAdProductName(e.target.value)}
                      className="w-full rounded-lg bg-black/50 border border-white/10 focus:border-white/30 px-2.5 py-1.5 text-[11px] text-zinc-100 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">
                    Primary Ad Hook / Headline
                  </label>
                  <textarea
                    rows={2}
                    data-testid="ad-batch-headline-input"
                    value={adHeadline}
                    onChange={(e) => setAdHeadline(e.target.value)}
                    className="w-full rounded-lg bg-black/50 border border-white/10 focus:border-white/30 p-2 text-[11px] text-zinc-100 outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">Offer Price</label>
                    <input
                      type="text"
                      data-testid="ad-batch-price-input"
                      value={adOfferPrice}
                      onChange={(e) => setAdOfferPrice(e.target.value)}
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-2 py-1.5 text-[11px] text-zinc-100 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">Compare At</label>
                    <input
                      type="text"
                      value={adComparePrice}
                      onChange={(e) => setAdComparePrice(e.target.value)}
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-2 py-1.5 text-[11px] text-zinc-100 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">CTA Button</label>
                    <input
                      type="text"
                      value={adCtaText}
                      onChange={(e) => setAdCtaText(e.target.value)}
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-2 py-1.5 text-[11px] text-zinc-100 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">
                    3 Key Benefits (1 per line)
                  </label>
                  <textarea
                    rows={3}
                    value={adBenefitsText}
                    onChange={(e) => setAdBenefitsText(e.target.value)}
                    className="w-full rounded-lg bg-black/50 border border-white/10 p-2 text-[10.5px] leading-relaxed text-zinc-100 outline-none resize-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">
                    Verified Customer Quote (Social Proof Angle)
                  </label>
                  <textarea
                    rows={2}
                    value={adCustomerQuote}
                    onChange={(e) => setAdCustomerQuote(e.target.value)}
                    className="w-full rounded-lg bg-black/50 border border-white/10 p-2 text-[10.5px] leading-relaxed text-zinc-100 outline-none resize-none"
                  />
                </div>
              </div>

              {/* Right Column: 12-Angle Visual Review Grid */}
              <div className="lg:col-span-8 p-4 overflow-y-auto bg-[#0C0C0F]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <span className="text-xs font-semibold text-zinc-100 block">
                      12 High-ROAS Editable Ad Angles ({adBatch.palette.label})
                    </span>
                    <span className="text-[10.5px] text-zinc-400">
                      WCAG {adBatch.minContrastRatio}:1 verified · Click any angle to edit layers, or export all 12 +
                      Meta Ads CSV.
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {(['all', '4:5', '1:1', '9:16'] as AdPlacementFilter[]).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        data-testid={`ad-batch-filter-${ratio}`}
                        onClick={() => setAdPlacementFilter(ratio)}
                        className={`px-2 py-1 rounded-md text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                          adPlacementFilter === ratio
                            ? 'bg-zinc-100 text-zinc-950'
                            : 'bg-white/[0.05] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {ratio === 'all' ? 'All 12' : ratio}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  data-testid="ad-batch-review-grid"
                  className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3"
                >
                  {visibleAds.map((ad) => (
                    <div
                      key={ad.id}
                      data-testid={`ad-batch-card-${ad.id}`}
                      className="rounded-xl bg-[#121216] border border-white/[0.08] hover:border-white/25 p-2.5 flex flex-col gap-2 transition-colors"
                    >
                      <ArtboardMiniPreview artboard={ad.artboard} maxHeightPx={160} />

                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[11px] font-semibold text-zinc-100 truncate">
                            {String(ad.index).padStart(2, '0')}. {ad.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-mono text-zinc-300 shrink-0">
                            {ad.aspectLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span className="truncate">{ad.framework}</span>
                          <span className="font-mono shrink-0">{ad.hookCategory}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5 mt-auto">
                        <button
                          type="button"
                          data-testid={`ad-batch-open-${ad.id}`}
                          onClick={() => handleOpenAdInEditor(ad)}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-[10.5px] font-medium text-zinc-100 transition-colors cursor-pointer"
                        >
                          Edit Layers
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyAdCopy(ad)}
                          className="py-1.5 px-2 rounded-lg bg-black/40 hover:bg-white/[0.1] border border-white/10 text-[10px] font-mono text-zinc-300 transition-colors cursor-pointer"
                          title="Copy Meta Primary Text & Headline"
                        >
                          {copiedAdId === ad.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Mode 2 Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 border-t border-white/[0.08] bg-[#0F0F13]">
              <span className="text-[11px] text-zinc-400">
                ZIP includes all 12 crisp PNGs (4:5, 1:1, 9:16), Meta Ads / Postiz / Mixpost ready `meta-ads-copy.csv`,
                and `ad-batch-manifest.json`.
              </span>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  data-testid="ad-batch-open-all-btn"
                  onClick={handleOpenAllAdsInWorkspace}
                  className="px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-xs font-medium text-zinc-100 transition-colors cursor-pointer"
                >
                  Open All 12 in Workspace
                </button>
                <button
                  type="button"
                  data-testid="ad-batch-zip-btn"
                  disabled={isZipping}
                  onClick={() => void handleDownloadAdBatchZip()}
                  className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isZipping ? zipStatus || 'Packing 12 Ads...' : 'Download 12 Ads + CSV (.ZIP)'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Main 2-Column Body */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
              {/* Left Column: Brief & Brand DNA */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/[0.08] p-4 space-y-3.5 overflow-y-auto bg-[#0A0A0D]">
                {/* Starter Pills */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block">
                    Quick Starters
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTER_BRIEFS.map((st) => (
                      <button
                        key={st.label}
                        type="button"
                        onClick={() => {
                          setRawInput(st.brief);
                          setBrandNameOverride(st.brandName);
                          setMockupBlank(st.blank);
                          setFabricWash(st.wash);
                          setSelectedVisual(st.mascotSrc);
                          rebuildKit({
                            rawInput: st.brief,
                            brandNameOverride: st.brandName,
                            mockupBlank: st.blank,
                            fabricWash: st.wash,
                            selectedVisual: st.mascotSrc,
                          });
                        }}
                        className="px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-[10.5px] text-zinc-200 transition-colors cursor-pointer"
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* URL or Product Brief */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="launch-drop-brief"
                    className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block"
                  >
                    Product URL or Launch Brief
                  </label>
                  <textarea
                    id="launch-drop-brief"
                    data-testid="launch-drop-brief-input"
                    rows={5}
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    placeholder="Paste https://yourproduct.com and 2-3 bullet points..."
                    className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/35 p-2.5 text-[11.5px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 outline-none resize-none"
                  />
                </div>

                {/* Brand Name & CTA Overrides */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">Brand Name</label>
                    <input
                      type="text"
                      data-testid="launch-drop-brand-input"
                      value={brandNameOverride}
                      onChange={(e) => setBrandNameOverride(e.target.value)}
                      placeholder={kit.brief.brandName}
                      className="w-full rounded-lg bg-black/50 border border-white/10 focus:border-white/30 px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">CTA Button</label>
                    <input
                      type="text"
                      value={ctaOverride}
                      onChange={(e) => setCtaOverride(e.target.value)}
                      placeholder={kit.brief.ctaText}
                      className="w-full rounded-lg bg-black/50 border border-white/10 focus:border-white/30 px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 outline-none"
                    />
                  </div>
                </div>

                {/* Brand Kit Lock */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-medium text-zinc-200">Brand Kit DNA Lock</span>
                    <label className="inline-flex items-center gap-1.5 text-[10.5px] text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lockBrandKit}
                        onChange={(e) => {
                          setLockBrandKit(e.target.checked);
                          rebuildKit({ lockBrandKit: e.target.checked });
                        }}
                        className="rounded border-white/20 bg-black/40"
                      />
                      <span>Active</span>
                    </label>
                  </div>
                  {brandKits.length > 0 && (
                    <select
                      aria-label="Brand Kit"
                      value={selectedBrandKit?.id || ''}
                      disabled={!lockBrandKit}
                      onChange={(e) => {
                        setSelectedKitId(e.target.value);
                        rebuildKit({ kitId: e.target.value });
                      }}
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-2 py-1.5 text-[11px] text-zinc-200 outline-none disabled:opacity-40"
                    >
                      {brandKits.map((bk) => (
                        <option key={bk.id} value={bk.id} className="bg-zinc-900">
                          {bk.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="flex items-center gap-1.5">
                    {[kit.palette.bg, kit.palette.surface, kit.palette.fg, kit.palette.accent].map((hex, i) => (
                      <span
                        key={`${hex}-${i}`}
                        title={hex}
                        className="w-4 h-4 rounded border border-white/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <span className="text-[10px] font-mono text-zinc-400 ml-1 truncate">
                      {kit.palette.displayFont} · WCAG {kit.minContrastRatio}:1
                    </span>
                  </div>
                </div>

                {/* Hero Visual / NB3 3D Mascot Picker */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block">
                    Hero Visual / 3D Mascot
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {canvasImageSrc && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVisual(canvasImageSrc);
                          rebuildKit({ selectedVisual: canvasImageSrc });
                        }}
                        className={`shrink-0 px-2 py-1.5 rounded-lg border text-[10px] font-medium cursor-pointer transition-colors ${
                          selectedVisual === canvasImageSrc
                            ? 'border-zinc-100 bg-white/10 text-white'
                            : 'border-white/10 bg-black/40 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        Canvas Img
                      </button>
                    )}
                    {LAUNCH_DROP_MASCOT_PRESETS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        title={m.label}
                        onClick={() => {
                          setSelectedVisual(m.src);
                          rebuildKit({ selectedVisual: m.src });
                        }}
                        className={`shrink-0 w-11 h-11 rounded-lg border p-1 bg-black/50 transition-colors cursor-pointer ${
                          selectedVisual === m.src
                            ? 'border-zinc-100 ring-1 ring-white/40'
                            : 'border-white/10 hover:border-white/30'
                        }`}
                      >
                        <img src={m.src} alt={m.label} className="w-full h-full object-contain" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* 450GSM Mockup Blank & Wash */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">Merch Blank</label>
                    <select
                      aria-label="Merch Blank"
                      value={mockupBlank}
                      onChange={(e) => {
                        const next = e.target.value as LaunchMockupBlankId;
                        setMockupBlank(next);
                        rebuildKit({ mockupBlank: next });
                      }}
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-2 py-1.5 text-[10.5px] text-zinc-200 outline-none"
                    >
                      {LAUNCH_MOCKUP_BLANKS.map((b) => (
                        <option key={b.id} value={b.id} className="bg-zinc-900">
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9.5px] font-mono uppercase text-zinc-400 block">Fabric Wash</label>
                    <select
                      aria-label="Fabric Wash"
                      value={fabricWash}
                      onChange={(e) => {
                        const next = e.target.value as LaunchFabricWashId;
                        setFabricWash(next);
                        rebuildKit({ fabricWash: next });
                      }}
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-2 py-1.5 text-[10.5px] text-zinc-200 outline-none"
                    >
                      {LAUNCH_FABRIC_WASHES.map((w) => (
                        <option key={w.id} value={w.id} className="bg-zinc-900">
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="launch-drop-generate-btn"
                  onClick={() => {
                    rebuildKit();
                    useStore.getState().addToast?.('Updated all 6 Launch Drop pieces from your brief.', 'success');
                  }}
                  className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Generate 6-Piece Launch Drop
                </button>
              </div>

              {/* Right Column: Coordinated 6-Piece Visual Review Grid */}
              <div className="lg:col-span-8 p-4 overflow-y-auto bg-[#0C0C0F]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <span className="text-xs font-semibold text-zinc-100 block">
                      Coordinated Launch Review Grid ({kit.pieces.length} Pieces)
                    </span>
                    <span className="text-[10.5px] text-zinc-400">
                      Every piece shares {kit.brief.brandName} copy, {kit.palette.displayFont} type, and WCAG{' '}
                      {kit.minContrastRatio}:1 contrast.
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 hidden sm:inline">{kit.brief.productUrl}</span>
                </div>

                <div
                  data-testid="launch-drop-review-grid"
                  className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3"
                >
                  {kit.pieces.map((piece) => {
                    const isThisMp4 = exportingPieceId === piece.id;
                    return (
                      <div
                        key={piece.id}
                        data-testid={`launch-drop-card-${piece.id}`}
                        className="rounded-xl bg-[#121216] border border-white/[0.08] hover:border-white/20 p-2.5 flex flex-col gap-2 transition-colors"
                      >
                        <ArtboardMiniPreview artboard={piece.artboards[0]} maxHeightPx={152} />

                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11.5px] font-semibold text-zinc-100 truncate">{piece.title}</span>
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-mono text-zinc-300 shrink-0">
                              {piece.aspectLabel}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
                            <span className="truncate">{piece.channel}</span>
                            <span className="font-mono shrink-0">
                              {piece.kind === 'video'
                                ? `${piece.artboards.length} scenes · ${piece.totalDurationSec}s`
                                : `${piece.width}x${piece.height}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-0.5 mt-auto">
                          <button
                            type="button"
                            data-testid={`launch-drop-open-${piece.id}`}
                            onClick={() => handleOpenPieceInEditor(piece)}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-[10.5px] font-medium text-zinc-100 transition-colors cursor-pointer"
                          >
                            Open in Editor
                          </button>

                          {piece.kind === 'video' &&
                            (isThisMp4 ? (
                              <button
                                type="button"
                                onClick={() => mp4AbortRef.current?.abort()}
                                className="py-1.5 px-2 rounded-lg bg-rose-500/20 border border-rose-500/40 text-[10px] font-medium text-rose-200 cursor-pointer"
                              >
                                Stop
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={Boolean(exportingPieceId)}
                                onClick={() => void handleExportPieceMp4(piece)}
                                className="py-1.5 px-2.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[10.5px] font-semibold transition-colors disabled:opacity-45 cursor-pointer"
                              >
                                MP4
                              </button>
                            ))}
                        </div>

                        {isThisMp4 && mp4Status && (
                          <div className="text-[9.5px] font-mono text-emerald-300 truncate">{mp4Status}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 border-t border-white/[0.08] bg-[#0F0F13]">
              <span className="text-[11px] text-zinc-400">
                ZIP includes high-res PNGs for all 6 pieces, both portable Motion.md film scripts, and
                launch-manifest.json.
              </span>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  data-testid="launch-drop-open-all-btn"
                  onClick={handleOpenAllInWorkspace}
                  className="px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-xs font-medium text-zinc-100 transition-colors cursor-pointer"
                >
                  Open All 6 in Workspace
                </button>
                <button
                  type="button"
                  data-testid="launch-drop-zip-btn"
                  disabled={isZipping}
                  onClick={() => void handleDownloadZip()}
                  className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isZipping ? zipStatus || 'Packing ZIP...' : 'Download Launch Kit (.ZIP)'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
