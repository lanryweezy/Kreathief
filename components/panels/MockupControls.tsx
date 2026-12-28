import React from 'react';
import { Icons } from '../../constants';
import { MockupPlacement, getMockupById } from '../../services/enhancedMockupsLibrary';
import { CornerPoints, getDefaultCornerPoints } from '../../services/perspectiveTransform';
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
  ARTWORK_INK_TINT_SWATCHES,
  CURATED_STARTER_MOCKUP_LOOKS,
  FABRIC_WASH_OPTIONS,
  formatEstimatedPrintInches,
  getContextualMockupControls,
  MOCKUP_ASPECT_OPTIONS,
  MOCKUP_BACKDROP_OPTIONS,
  MOCKUP_LIGHTING_PRESETS,
  MULTI_ZONE_COMBO_PRESETS,
  nextStudioGradientPreset,
  SECONDARY_FINISH_OPTIONS,
  SECONDARY_PRINT_ZONE_PRESETS,
  STUDIO_GOBO_OPTIONS,
  STUDIO_GRADIENT_PRESETS,
  type MockupExportFormat,
  type MockupLightingPreset,
  type MockupLightingPresetId,
  type MultiZoneComboPreset,
  type SavedMockupLook,
  type SessionArtworkItem,
} from '../../utils/mockupArtworkHelper';
import { LOOKBOOK_SCENE_PRESETS, type PrintPreflightReport } from '../../utils/mockupProSuite';
import type { MockupProWorkflowModalKind } from './mockup/MockupProWorkflowsModal';

const PRINT_FINISH_OPTIONS: Array<{ id: PrintFinish; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto', desc: 'Match surface' },
  { id: 'dtg', label: 'DTG Cotton', desc: 'Matte weave' },
  { id: 'screen_print', label: 'Screen Print', desc: 'Vibrant ink' },
  { id: 'puff_print', label: '3D Puff Ink', desc: 'Raised streetwear' },
  { id: 'vintage_cracked', label: 'Vintage Wash', desc: 'Cracked ink' },
  { id: 'embroidery', label: 'Embroidery', desc: '3D stitch' },
  { id: 'gold_foil', label: 'Gold Foil', desc: 'Metallic' },
  { id: 'silver_foil', label: 'Silver Foil', desc: 'Chrome' },
  { id: 'deboss', label: 'Deboss', desc: 'Pressed' },
  { id: 'glossy', label: 'Glossy', desc: 'Ceramic/Glass' },
];

const POD_COLOR_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Original', hex: '' },
  { name: 'Optic White', hex: '#f4f1ea' },
  { name: 'Vintage Bone', hex: '#d8cbb8' },
  { name: 'Heather Ash', hex: '#9ca3af' },
  { name: 'Pepper Wash', hex: '#2b2d30' },
  { name: 'Jet Obsidian', hex: '#141416' },
  { name: 'Midnight Navy', hex: '#1e293b' },
  { name: 'Washed Sage', hex: '#1f4037' },
  { name: 'Dusty Clay', hex: '#a44a3f' },
  { name: 'Slate Cobalt', hex: '#2563eb' },
];

const PLACEMENT_ZONES: Array<{ label: string; top: number; left: number; width: number }> = [
  { label: 'Center Hero', top: 26, left: 28, width: 44 },
  { label: 'Left Chest', top: 24, left: 54, width: 16 },
  { label: 'Oversized', top: 20, left: 20, width: 60 },
  { label: 'Pocket', top: 34, left: 53, width: 14 },
  { label: 'Full Bleed', top: 8, left: 8, width: 84 },
];

export interface MockupControlsProps {
  variant: 'default' | 'full';
  activeTab: 'placement' | 'effects' | 'presets';
  setActiveTab: (tab: 'placement' | 'effects' | 'presets') => void;
  placement: MockupPlacement;
  updatePlacement: (key: keyof MockupPlacement, val: any) => void;
  setPlacement: React.Dispatch<React.SetStateAction<MockupPlacement>>;
  shadowIntensity: number;
  setShadowIntensity: (v: number) => void;
  reflectionIntensity: number;
  setReflectionIntensity: (v: number) => void;
  lightingBrightness: number;
  setLightingBrightness: (v: number) => void;
  lightingContrast: number;
  setLightingContrast: (v: number) => void;
  substrateColor?: string;
  setSubstrateColor?: (v: string) => void;
  printFinish?: PrintFinish;
  setPrintFinish?: (v: PrintFinish) => void;
  displacementIntensity?: number;
  setDisplacementIntensity?: (v: number) => void;
  useCylindricalWrap?: boolean;
  setUseCylindricalWrap?: (v: boolean) => void;
  useCornerPinning: boolean;
  setUseCornerPinning: (v: boolean) => void;
  setCornerPoints: (cp: CornerPoints | null) => void;
  curve: number;
  setCurve: (v: number) => void;
  perspectivePreset: 'flat' | 'angled' | 'curved';
  setPerspectivePreset: (p: 'flat' | 'angled' | 'curved') => void;
  previewContainerSize: { width: number; height: number };
  activeMockupId: string;
  handleDownload: () => void;
  handleDownloadTransparentPng?: () => void;
  isDownloadingHD?: boolean;
  exportFormat?: MockupExportFormat;
  setExportFormat?: (fmt: MockupExportFormat) => void;
  exportResolution?: 1200 | 2400;
  setExportResolution?: (res: 1200 | 2400) => void;
  handleAutoDetect?: () => void;
  isDetecting?: boolean;
  handleProRender: () => void;
  isProGenerating: boolean;
  handleAddToCanvas: () => void;
  handleSocialPack?: () => void;
  isGeneratingPack?: boolean;
  aiScenePrompt?: string;
  setAiScenePrompt?: (v: string) => void;
  isGeneratingAIScene?: boolean;
  onGenerateAIScene?: (promptOverride?: string) => void;
  hasAISceneOverride?: boolean;
  onResetAIScene?: () => void;
  customArtworkName?: string;
  hasCustomArtwork?: boolean;
  hasArtworkToDisplay?: boolean;
  knockOutWhiteBg?: boolean;
  setKnockOutWhiteBg?: (v: boolean) => void;
  invertArtworkInk?: boolean;
  setInvertArtworkInk?: (v: boolean) => void;
  artworkTintColor?: string;
  setArtworkTintColor?: (v: string) => void;
  lowInkContrast?: boolean;
  onFixInkContrast?: () => void;
  onUploadArtwork?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadSampleArtwork?: () => void;
  hasBrandLogo?: boolean;
  onLoadBrandLogo?: () => void;
  onClearCustomArtwork?: () => void;
  sessionArtworks?: SessionArtworkItem[];
  activeSessionArtworkUrl?: string | null;
  onSelectSessionArtwork?: (item: SessionArtworkItem) => void;
  onAssignSessionArtworkToSecondary?: (item: SessionArtworkItem) => void;
  onApplyMultiZoneCombo?: (combo: MultiZoneComboPreset) => void;
  activeLightingPreset?: MockupLightingPresetId | null;
  onApplyLightingPreset?: (preset: MockupLightingPreset) => void;
  onShuffleStudioLook?: () => void;
  brandColors?: string[];
  onApplyBrandStyle?: () => void;
  supportsRecolor?: boolean;
  substrateType?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device';
  backdropMode?: BackdropMode;
  setBackdropMode?: (mode: BackdropMode) => void;
  customBackdropColor?: string;
  setCustomBackdropColor?: (hex: string) => void;
  gradientPreset?: StudioGradientId;
  setGradientPreset?: (preset: StudioGradientId) => void;
  canvasAspect?: MockupCanvasAspect;
  setCanvasAspect?: (aspect: MockupCanvasAspect) => void;
  goboOverlay?: StudioGoboOverlay;
  setGoboOverlay?: (gobo: StudioGoboOverlay) => void;
  fabricWash?: FabricWashTexture;
  setFabricWash?: (wash: FabricWashTexture) => void;
  proofWatermarkEnabled?: boolean;
  setProofWatermarkEnabled?: (v: boolean) => void;
  proofWatermarkText?: string;
  setProofWatermarkText?: (v: string) => void;
  defaultProofWatermarkText?: string;
  allOverPattern?: boolean;
  setAllOverPattern?: (v: boolean) => void;
  patternRepeatStyle?: PatternRepeatStyle;
  setPatternRepeatStyle?: (style: PatternRepeatStyle) => void;
  artworkMaskShape?: ArtworkMaskShape;
  setArtworkMaskShape?: (shape: ArtworkMaskShape) => void;
  onGenerateColorwayDrop?: () => void;
  isGeneratingColorwayDrop?: boolean;
  onGenerateProductDropGrid?: () => void;
  isGeneratingProductGrid?: boolean;
  onExportStorefrontZip?: () => void;
  isExportingStorefrontZip?: boolean;
  onExportColorwayZip?: () => void;
  isExportingColorwayZip?: boolean;
  onExportTechPack?: () => void;
  isExportingTechPack?: boolean;
  secondaryPrintZone?: SecondaryPrintZoneConfig;
  setSecondaryPrintZone?: React.Dispatch<React.SetStateAction<SecondaryPrintZoneConfig>>;
  hasSecondaryArtwork?: boolean;
  onUploadSecondaryArtwork?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearSecondaryArtwork?: () => void;
  onExportTurntableVideo?: () => void;
  isExportingTurntable?: boolean;
  turntableAspect?: '9:16' | '1:1' | '4:5';
  setTurntableAspect?: (aspect: '9:16' | '1:1' | '4:5') => void;
  printPreflightReport?: PrintPreflightReport;
  customPresetsCount?: number;
  onOpenProModal?: (kind: MockupProWorkflowModalKind) => void;
  artboardsList?: Array<{ id: string; name: string }>;
  activeArtboardId?: string | null;
  onSelectArtboard?: (id: string) => void;
  savedLooks?: SavedMockupLook[];
  onSaveCurrentLook?: () => void;
  onApplySavedLook?: (look: SavedMockupLook) => void;
  onDeleteSavedLook?: (id: string) => void;
  hasCustomStyle?: boolean;
  onResetStudioLook?: () => void;
}

export const MockupControls: React.FC<MockupControlsProps> = ({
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
  isDownloadingHD = false,
  exportFormat = 'jpg',
  setExportFormat,
  exportResolution = 2400,
  setExportResolution,
  handleAutoDetect,
  isDetecting = false,
  handleProRender,
  isProGenerating,
  handleAddToCanvas,
  substrateColor = '',
  setSubstrateColor,
  printFinish = 'auto',
  setPrintFinish,
  displacementIntensity = 10,
  setDisplacementIntensity,
  useCylindricalWrap = false,
  setUseCylindricalWrap,
  handleSocialPack,
  isGeneratingPack,
  aiScenePrompt = '',
  setAiScenePrompt,
  isGeneratingAIScene = false,
  onGenerateAIScene,
  hasAISceneOverride = false,
  onResetAIScene,
  customArtworkName = '',
  hasCustomArtwork = false,
  hasArtworkToDisplay = false,
  knockOutWhiteBg = false,
  setKnockOutWhiteBg,
  invertArtworkInk = false,
  setInvertArtworkInk,
  artworkTintColor = '',
  setArtworkTintColor,
  lowInkContrast = false,
  onFixInkContrast,
  onUploadArtwork,
  onLoadSampleArtwork,
  hasBrandLogo = false,
  onLoadBrandLogo,
  onClearCustomArtwork,
  sessionArtworks = [],
  activeSessionArtworkUrl = null,
  onSelectSessionArtwork,
  onAssignSessionArtworkToSecondary,
  onApplyMultiZoneCombo,
  activeLightingPreset = null,
  onApplyLightingPreset,
  onShuffleStudioLook,
  brandColors = [],
  onApplyBrandStyle,
  supportsRecolor = true,
  substrateType = 'fabric',
  backdropMode = 'original',
  setBackdropMode,
  customBackdropColor = '#E9D8C8',
  setCustomBackdropColor,
  gradientPreset = 'sunset',
  setGradientPreset,
  canvasAspect = '1:1',
  setCanvasAspect,
  goboOverlay = 'none',
  setGoboOverlay,
  fabricWash = 'clean',
  setFabricWash,
  proofWatermarkEnabled = false,
  setProofWatermarkEnabled,
  proofWatermarkText = '',
  setProofWatermarkText,
  defaultProofWatermarkText = 'KREATHIEF · PROOF',
  allOverPattern = false,
  setAllOverPattern,
  patternRepeatStyle = 'brick',
  setPatternRepeatStyle,
  artworkMaskShape = 'none',
  setArtworkMaskShape,
  onGenerateColorwayDrop,
  isGeneratingColorwayDrop = false,
  onGenerateProductDropGrid,
  isGeneratingProductGrid = false,
  onExportStorefrontZip,
  isExportingStorefrontZip = false,
  onExportColorwayZip,
  isExportingColorwayZip = false,
  onExportTechPack,
  isExportingTechPack = false,
  secondaryPrintZone,
  setSecondaryPrintZone,
  hasSecondaryArtwork = false,
  onUploadSecondaryArtwork,
  onClearSecondaryArtwork,
  onExportTurntableVideo,
  isExportingTurntable = false,
  turntableAspect = '9:16',
  setTurntableAspect,
  printPreflightReport,
  customPresetsCount = 0,
  onOpenProModal,
  artboardsList = [],
  activeArtboardId = null,
  onSelectArtboard,
  savedLooks = [],
  onSaveCurrentLook,
  onApplySavedLook,
  onDeleteSavedLook,
  hasCustomStyle = false,
  onResetStudioLook,
}) => {
  const [fullControlsTab, setFullControlsTab] = React.useState<'quick' | 'adjust' | 'scene'>('quick');
  const [showAllFinishes, setShowAllFinishes] = React.useState(false);
  const [showExportMenu, setShowExportMenu] = React.useState(false);
  const artworkFileInputRef = React.useRef<HTMLInputElement>(null);
  const secondaryArtInputRef = React.useRef<HTMLInputElement>(null);
  const exportMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!showExportMenu) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowExportMenu(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [showExportMenu]);

  if (variant === 'full') {
    const contextual = getContextualMockupControls(substrateType);
    const orderedFinishes = contextual.finishOrder
      .map((id) => PRINT_FINISH_OPTIONS.find((opt) => opt.id === id))
      .filter((opt): opt is (typeof PRINT_FINISH_OPTIONS)[number] => Boolean(opt));
    const hasMoreFinishes = orderedFinishes.length > contextual.initialFinishCount;
    const visibleFinishes = showAllFinishes ? orderedFinishes : orderedFinishes.slice(0, contextual.initialFinishCount);

    return (
      <div
        data-testid="mockup-controls-full"
        className="w-full lg:w-[300px] h-full flex flex-col border-l border-white/[0.08] bg-surface-dark-2 shrink-0 overflow-hidden"
      >
        {/* Clean 3-tab segmented switcher */}
        <div className="p-2 border-b border-white/[0.06]">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/40 border border-white/[0.07]" role="tablist">
            {(
              [
                { id: 'quick', label: 'Quick' },
                { id: 'adjust', label: 'Adjust' },
                { id: 'scene', label: 'AI Scene' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`mockup-ctrl-tab-${tab.id}`}
                aria-selected={fullControlsTab === tab.id}
                onClick={() => setFullControlsTab(tab.id)}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  fullControlsTab === tab.id ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable body per tab */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3.5 pt-2.5 pb-8 space-y-2.5">
          {fullControlsTab === 'quick' && (
            <>
              {/* 0. Direct Artwork Source (Canvas Artboards vs Upload Logo / Sample + No White BG + Invert) */}
              {onUploadArtwork && (
                <div className="space-y-1.5" data-testid="mockup-artwork-source">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-200">Artwork</span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      {artboardsList.length > 1 && onSelectArtboard && (
                        <select
                          aria-label="Select source artboard"
                          data-testid="mockup-artboard-select"
                          value={hasCustomArtwork ? '' : activeArtboardId || artboardsList[0]?.id || ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              onSelectArtboard(e.target.value);
                            }
                          }}
                          className="bg-white/[0.06] border border-white/10 rounded-md px-1.5 py-0.5 text-[10px] text-zinc-200 max-w-[125px] truncate focus:outline-none focus:border-white/30"
                        >
                          {hasCustomArtwork && <option value="">Custom Logo</option>}
                          {artboardsList.map((ab) => (
                            <option key={ab.id} value={ab.id} className="bg-[#121318] text-white">
                              {ab.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {hasCustomArtwork && onClearCustomArtwork && (
                        <button
                          type="button"
                          onClick={onClearCustomArtwork}
                          className="text-[10px] text-zinc-400 hover:text-white underline shrink-0"
                        >
                          Canvas
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    ref={artworkFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => {
                      onUploadArtwork(e);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="mockup-upload-artwork-btn"
                      onClick={() => artworkFileInputRef.current?.click()}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10.5px] font-medium text-zinc-100 flex items-center justify-center gap-1.5 transition-colors truncate"
                    >
                      <Icons.Upload className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {hasCustomArtwork ? customArtworkName || 'Replace Logo' : 'Upload Logo'}
                      </span>
                    </button>
                    {!hasCustomArtwork && hasBrandLogo && onLoadBrandLogo && (
                      <button
                        type="button"
                        data-testid="mockup-load-brand-logo-btn"
                        onClick={onLoadBrandLogo}
                        className="py-1.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[10px] font-semibold text-emerald-200 whitespace-nowrap transition-colors"
                        title="Load primary logo from active Brand Kit"
                      >
                        Brand
                      </button>
                    )}
                    {!hasCustomArtwork && onLoadSampleArtwork && (
                      <button
                        type="button"
                        data-testid="mockup-load-sample-btn"
                        onClick={onLoadSampleArtwork}
                        className="py-1.5 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-[10.5px] font-medium text-amber-200 whitespace-nowrap transition-colors"
                      >
                        Sample
                      </button>
                    )}
                    {hasArtworkToDisplay && setKnockOutWhiteBg && (
                      <button
                        type="button"
                        data-testid="mockup-knockout-white-btn"
                        aria-pressed={knockOutWhiteBg}
                        onClick={() => setKnockOutWhiteBg(!knockOutWhiteBg)}
                        className={`py-1.5 px-2 rounded-lg border text-[10px] font-semibold whitespace-nowrap transition-colors ${
                          knockOutWhiteBg
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                            : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-white'
                        }`}
                        title="Knock out white background on JPEG logos (0 credits)"
                      >
                        {knockOutWhiteBg ? 'BG Off' : 'No White BG'}
                      </button>
                    )}
                    {hasArtworkToDisplay && setInvertArtworkInk && (
                      <button
                        type="button"
                        data-testid="mockup-invert-ink-btn"
                        aria-pressed={invertArtworkInk}
                        onClick={() => {
                          setArtworkTintColor?.('');
                          setInvertArtworkInk(!invertArtworkInk);
                        }}
                        className={`py-1.5 px-2 rounded-lg border text-[10px] font-semibold whitespace-nowrap transition-colors ${
                          invertArtworkInk
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-white'
                        }`}
                        title="Flip dark ink to white ink for dark garments (0 credits)"
                      >
                        Invert
                      </button>
                    )}
                  </div>
                  {hasArtworkToDisplay && setArtworkTintColor && (
                    <div className="flex items-center gap-1.5 pt-0.5" data-testid="mockup-ink-tint-row">
                      <span className="text-[9.5px] font-medium text-zinc-400 uppercase tracking-wider shrink-0">
                        Ink
                      </span>
                      {ARTWORK_INK_TINT_SWATCHES.map((sw) => (
                        <button
                          key={sw.name}
                          type="button"
                          data-testid={`mockup-ink-tint-${sw.name.toLowerCase().replace(/\s+/g, '-')}`}
                          onClick={() => {
                            setInvertArtworkInk?.(false);
                            setArtworkTintColor(sw.hex);
                          }}
                          title={`Print Ink: ${sw.name}`}
                          aria-label={`Print ink color: ${sw.name}`}
                          className={`w-4.5 h-4.5 rounded-full border-2 transition-transform hover:scale-110 shrink-0 ${
                            artworkTintColor.toUpperCase() === sw.hex.toUpperCase()
                              ? 'border-white scale-110'
                              : 'border-white/25'
                          }`}
                          style={{
                            width: 18,
                            height: 18,
                            background:
                              sw.hex ||
                              'conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)',
                          }}
                        />
                      ))}
                      <label
                        className="w-[18px] h-[18px] rounded-full border border-dashed border-white/35 flex items-center justify-center cursor-pointer hover:border-white text-[9px] text-zinc-300 shrink-0"
                        title="Custom ink color"
                      >
                        +
                        <input
                          type="color"
                          aria-label="Custom ink color"
                          value={artworkTintColor || '#FFFFFF'}
                          onChange={(e) => {
                            setInvertArtworkInk?.(false);
                            setArtworkTintColor(e.target.value);
                          }}
                          className="sr-only"
                        />
                      </label>
                      {lowInkContrast && onFixInkContrast && (
                        <button
                          type="button"
                          data-testid="mockup-ink-autofix-btn"
                          onClick={onFixInkContrast}
                          className="ml-auto px-1.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-[9px] font-semibold text-amber-200 whitespace-nowrap transition-colors"
                          title="Low contrast detected — snap to high-contrast ink"
                        >
                          Auto-Fix
                        </button>
                      )}
                    </div>
                  )}
                  {sessionArtworks.length >= 2 && onSelectSessionArtwork && (
                    <div
                      data-testid="mockup-recent-logos-strip"
                      className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar"
                    >
                      <span className="text-[9px] font-medium text-zinc-500 uppercase tracking-wider shrink-0">
                        Logos
                      </span>
                      {sessionArtworks.map((item) => {
                        const isActive = activeSessionArtworkUrl === item.dataUrl;
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center gap-1 p-0.5 pr-1.5 rounded-lg border shrink-0 transition-colors ${
                              isActive
                                ? 'bg-white/15 border-white/50 text-white'
                                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:border-white/25'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectSessionArtwork(item)}
                              title={`Switch main logo to ${item.name}`}
                              className="flex items-center gap-1"
                            >
                              <img
                                src={item.dataUrl}
                                alt={item.name}
                                className="w-5 h-5 rounded object-contain bg-black/40 p-0.5 shrink-0"
                              />
                              <span className="text-[9.5px] max-w-[54px] truncate">{item.name}</span>
                            </button>
                            {contextual.showSecondaryZone && onAssignSessionArtworkToSecondary && (
                              <button
                                type="button"
                                onClick={() => onAssignSessionArtworkToSecondary(item)}
                                title={`Assign ${item.name} to 2nd print hit`}
                                className="text-[8.5px] font-mono text-emerald-300 hover:text-emerald-200 pl-0.5"
                              >
                                2nd
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 1. Product Color (Studio + Active Brand Kit Colors) */}
              {setSubstrateColor && supportsRecolor && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-200">Product Color</span>
                    {substrateColor && (
                      <button
                        type="button"
                        onClick={() => setSubstrateColor('')}
                        className="text-[10px] text-zinc-400 hover:text-white underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {brandColors.length > 0 && (
                    <div className="flex items-center justify-between gap-1.5" data-testid="mockup-brand-swatches">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9.5px] font-medium text-zinc-400 uppercase tracking-wider mr-0.5">
                          Brand
                        </span>
                        {brandColors.map((hex, i) => (
                          <button
                            key={`${hex}-${i}`}
                            type="button"
                            onClick={() => setSubstrateColor(hex)}
                            title={`Brand Color ${hex}`}
                            aria-label={`Brand product color ${hex}`}
                            className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                              substrateColor.toUpperCase() === hex.toUpperCase()
                                ? 'border-white scale-110'
                                : 'border-white/25'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {onApplyBrandStyle && (
                        <button
                          type="button"
                          data-testid="mockup-apply-brand-btn"
                          onClick={onApplyBrandStyle}
                          className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[9.5px] font-semibold text-zinc-100 whitespace-nowrap transition-colors"
                          title="Auto-style product, ink, and studio backdrop from Brand Kit (0 credits)"
                        >
                          Apply Brand
                        </button>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {POD_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.name}
                        type="button"
                        onClick={() => setSubstrateColor(swatch.hex)}
                        title={swatch.name}
                        aria-label={`Product color: ${swatch.name}`}
                        className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                          substrateColor === swatch.hex ? 'border-white scale-110' : 'border-white/20'
                        }`}
                        style={{
                          background:
                            swatch.hex ||
                            'conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)',
                        }}
                      />
                    ))}
                    <label
                      className="w-6 h-6 rounded-full border border-dashed border-white/35 flex items-center justify-center cursor-pointer hover:border-white text-[10px] text-zinc-300"
                      title="Custom color"
                    >
                      +
                      <input
                        type="color"
                        aria-label="Custom product color"
                        value={substrateColor || '#1f4037'}
                        onChange={(e) => setSubstrateColor(e.target.value)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  {setFabricWash && contextual.showFabricWash && (
                    <div className="flex items-center gap-1.5 pt-1" data-testid="mockup-fabric-wash-picker">
                      <span className="text-[9.5px] font-medium text-zinc-400 uppercase tracking-wider shrink-0">
                        Wash
                      </span>
                      <div className="grid grid-cols-4 gap-1 flex-1">
                        {FABRIC_WASH_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`mockup-wash-${opt.id}`}
                            onClick={() => setFabricWash(opt.id)}
                            title={
                              opt.id === 'heavy-cotton'
                                ? '450GSM Rue Porter Heavyweight Cotton Grain'
                                : opt.id === 'acid-wash'
                                  ? 'Comfort Colors Mineral Acid / Pigment Wash'
                                  : opt.id === 'heather'
                                    ? 'Marled Tri-Blend Heather Fleece'
                                    : 'Clean Smooth Studio Blank'
                            }
                            className={`py-0.5 px-1 rounded-md border text-[9.5px] font-medium transition-colors ${
                              fabricWash === opt.id
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. 1-Click Placement Zones + Smart Auto-Fit */}
              <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-zinc-200">Placement</span>
                  <div className="flex items-center gap-1.5">
                    {handleAutoDetect && (
                      <button
                        type="button"
                        onClick={handleAutoDetect}
                        disabled={isDetecting}
                        className="text-[10px] font-medium text-emerald-300 hover:text-emerald-200 flex items-center gap-1 disabled:opacity-50"
                      >
                        <Icons.Magic className="w-3 h-3" />
                        {isDetecting ? 'Detecting...' : 'Auto-Fit'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const current = getMockupById(activeMockupId);
                        if (current) {
                          setPlacement(current.defaultPlacement);
                        }
                        setSecondaryPrintZone?.((prev) => ({ ...prev, enabled: false }));
                      }}
                      className="text-[10px] text-zinc-400 hover:text-white"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5" data-testid="mockup-placement-presets">
                  {contextual.placementPresets.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      data-testid={`mockup-zone-${z.id}`}
                      onClick={() => {
                        setAllOverPattern?.(false);
                        const def = getMockupById(activeMockupId)?.defaultPlacement;
                        if (def && z.id !== 'full_bleed') {
                          const baseCenterX = def.left + def.width / 2;
                          const baseCenterY = def.top + def.width / 2;
                          if (z.id === 'fit_screen') {
                            setPlacement({ ...def });
                            return;
                          }
                          if (z.id === 'fill_screen') {
                            const w = Math.min(92, Math.round(def.width * 1.14));
                            setPlacement((prev) => ({
                              ...prev,
                              width: w,
                              left: Math.round(baseCenterX - w / 2),
                              top: Math.round(baseCenterY - w / 2),
                              rotate: def.rotate,
                            }));
                            return;
                          }
                          if (z.id === 'center_app' || z.id === 'inset_screen') {
                            const scale = z.id === 'inset_screen' ? 0.82 : 0.62;
                            const w = Math.max(14, Math.round(def.width * scale));
                            setPlacement((prev) => ({
                              ...prev,
                              width: w,
                              left: Math.round(baseCenterX - w / 2),
                              top: Math.round(baseCenterY - w / 2),
                              rotate: def.rotate,
                            }));
                            return;
                          }
                          if (z.id === 'center_hero' || z.id === 'center_label') {
                            const w = Math.min(62, Math.max(24, Math.round(def.width * 1.05)));
                            setPlacement((prev) => ({
                              ...prev,
                              width: w,
                              left: Math.round(baseCenterX - w / 2),
                              top: Math.round(baseCenterY - w / 2),
                              rotate: 0,
                            }));
                            return;
                          }
                          if (z.id === 'left_chest') {
                            const w = Math.max(12, Math.round(def.width * 0.45));
                            setPlacement((prev) => ({
                              ...prev,
                              width: w,
                              left: Math.round(baseCenterX + def.width * 0.14),
                              top: Math.round(def.top + def.width * 0.04),
                              rotate: 0,
                            }));
                            return;
                          }
                          if (z.id === 'oversized' || z.id === 'wrap_wide') {
                            const w = Math.min(72, Math.round(def.width * 1.38));
                            setPlacement((prev) => ({
                              ...prev,
                              width: w,
                              left: Math.round(baseCenterX - w / 2),
                              top: Math.round(baseCenterY - w / 2),
                              rotate: 0,
                            }));
                            return;
                          }
                          if (z.id === 'pocket' || z.id === 'minimal_badge') {
                            const w = Math.max(11, Math.round(def.width * 0.38));
                            setPlacement((prev) => ({
                              ...prev,
                              width: w,
                              left:
                                z.id === 'minimal_badge'
                                  ? Math.round(baseCenterX - w / 2)
                                  : Math.round(baseCenterX + def.width * 0.16),
                              top: Math.round(def.top + def.width * 0.22),
                              rotate: 0,
                            }));
                            return;
                          }
                        }
                        setPlacement((prev) => ({ ...prev, top: 8, left: 8, width: 84, rotate: 0 }));
                      }}
                      className="px-2.5 py-1 bg-white/[0.05] hover:bg-white/15 border border-white/10 hover:border-white/25 rounded-lg text-[10.5px] font-medium text-zinc-200 hover:text-white transition-colors"
                    >
                      {z.label}
                    </button>
                  ))}
                  {setAllOverPattern && contextual.showAllOverPattern && (
                    <button
                      type="button"
                      data-testid="mockup-aop-toggle-btn"
                      aria-pressed={allOverPattern}
                      onClick={() => setAllOverPattern(!allOverPattern)}
                      className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold transition-colors ${
                        allOverPattern
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-400/30 text-amber-200'
                      }`}
                      title="Tile artwork across the entire garment/product with zero background spill (0 credits)"
                    >
                      All-Over
                    </button>
                  )}
                  {setSecondaryPrintZone && secondaryPrintZone && contextual.showSecondaryZone && !allOverPattern && (
                    <button
                      type="button"
                      data-testid="mockup-2nd-zone-toggle-btn"
                      aria-pressed={secondaryPrintZone.enabled}
                      onClick={() =>
                        setSecondaryPrintZone((prev) => ({
                          ...prev,
                          enabled: !prev.enabled,
                        }))
                      }
                      className={`px-2 py-1 rounded-lg border text-[10.5px] font-semibold transition-colors ${
                        secondaryPrintZone.enabled
                          ? 'bg-emerald-400 text-zinc-950 border-emerald-400'
                          : 'bg-white/[0.05] hover:bg-white/15 border-white/10 text-zinc-200'
                      }`}
                      title="Add a simultaneous 2nd print hit (Neck Tag, Sleeve, or Hem Patch — 0 credits)"
                    >
                      {secondaryPrintZone.enabled ? '2nd Print ON' : '+ 2nd Print'}
                    </button>
                  )}
                </div>
                {secondaryPrintZone?.enabled &&
                  setSecondaryPrintZone &&
                  contextual.showSecondaryZone &&
                  !allOverPattern && (
                    <div
                      data-testid="mockup-2nd-zone-bar"
                      className="p-2 rounded-lg bg-white/[0.04] border border-emerald-400/25 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9.5px] font-semibold text-emerald-300 uppercase tracking-wider">
                          2nd Print Hit
                        </span>
                        <div className="flex items-center gap-1.5">
                          {onUploadSecondaryArtwork && (
                            <>
                              <input
                                ref={secondaryArtInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                onChange={(e) => {
                                  onUploadSecondaryArtwork(e);
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                              <button
                                type="button"
                                onClick={() => secondaryArtInputRef.current?.click()}
                                className="text-[9.5px] text-zinc-200 hover:text-white underline"
                              >
                                {hasSecondaryArtwork ? 'Replace Art' : 'Swap Art'}
                              </button>
                              {hasSecondaryArtwork && onClearSecondaryArtwork && (
                                <button
                                  type="button"
                                  onClick={onClearSecondaryArtwork}
                                  className="text-[9.5px] text-zinc-400 hover:text-white"
                                >
                                  Same Logo
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      {onApplyMultiZoneCombo && (
                        <div className="grid grid-cols-3 gap-1" data-testid="mockup-2nd-zone-combos">
                          {MULTI_ZONE_COMBO_PRESETS.map((combo) => (
                            <button
                              key={combo.id}
                              type="button"
                              data-testid={`mockup-multizone-combo-${combo.id}`}
                              onClick={() => onApplyMultiZoneCombo(combo)}
                              title={`1-Click Combo: ${combo.label} (${combo.subtitle})`}
                              className="py-1 px-1 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-400/25 text-center transition-colors"
                            >
                              <div className="text-[9px] font-semibold text-emerald-200 leading-tight truncate">
                                {combo.label}
                              </div>
                              <div className="text-[8px] text-zinc-400 leading-tight truncate">{combo.subtitle}</div>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-4 gap-1">
                        {SECONDARY_PRINT_ZONE_PRESETS.map((zp) => (
                          <button
                            key={zp.id}
                            type="button"
                            data-testid={`mockup-2nd-zone-${zp.id}`}
                            onClick={() =>
                              setSecondaryPrintZone((prev) => ({
                                ...prev,
                                zoneId: zp.id,
                                top: zp.top,
                                left: zp.left,
                                width: zp.width,
                                rotate: zp.rotate,
                              }))
                            }
                            className={`py-0.5 rounded-md border text-[9.5px] font-medium transition-colors ${
                              secondaryPrintZone.zoneId === zp.id
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                            }`}
                          >
                            {zp.label}
                          </button>
                        ))}
                      </div>
                      <div className="space-y-1" data-testid="mockup-2nd-finish-picker">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-medium text-zinc-400 uppercase tracking-wider">
                            2nd Hit Finish
                          </span>
                          <span className="text-[8.5px] text-emerald-300 font-mono">Independent</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {SECONDARY_FINISH_OPTIONS.map((opt) => {
                            const activeSecFinish = secondaryPrintZone.finish || 'auto';
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                data-testid={`mockup-2nd-finish-${opt.id}`}
                                onClick={() =>
                                  setSecondaryPrintZone((prev) => ({
                                    ...prev,
                                    finish: opt.id,
                                  }))
                                }
                                className={`py-0.5 px-1 rounded-md border text-[9px] font-medium transition-colors truncate ${
                                  activeSecFinish === opt.id
                                    ? 'bg-emerald-400 text-zinc-950 border-emerald-400 font-semibold'
                                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[9.5px] text-zinc-400 shrink-0">Size</span>
                        <input
                          aria-label="2nd print size"
                          type="range"
                          min="5"
                          max="24"
                          value={secondaryPrintZone.width}
                          onChange={(e) =>
                            setSecondaryPrintZone((prev) => ({ ...prev, width: Number(e.target.value) }))
                          }
                          className="flex-1 h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-emerald-400"
                        />
                        <span className="text-[9.5px] font-mono text-zinc-300 w-7 text-right">
                          {Math.round(secondaryPrintZone.width)}%
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] text-zinc-400">X</span>
                          <input
                            aria-label="2nd print X position"
                            data-testid="mockup-2nd-zone-x"
                            type="range"
                            min="8"
                            max="88"
                            value={Math.round(secondaryPrintZone.left)}
                            onChange={(e) =>
                              setSecondaryPrintZone((prev) => ({ ...prev, left: Number(e.target.value) }))
                            }
                            className="flex-1 h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-emerald-400"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] text-zinc-400">Y</span>
                          <input
                            aria-label="2nd print Y position"
                            data-testid="mockup-2nd-zone-y"
                            type="range"
                            min="8"
                            max="88"
                            value={Math.round(secondaryPrintZone.top)}
                            onChange={(e) =>
                              setSecondaryPrintZone((prev) => ({ ...prev, top: Number(e.target.value) }))
                            }
                            className="flex-1 h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-emerald-400"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                {allOverPattern && setPatternRepeatStyle && (
                  <div className="grid grid-cols-3 gap-1 pt-1" data-testid="mockup-aop-style-picker">
                    {(
                      [
                        { id: 'brick', label: 'Brick' },
                        { id: 'grid', label: 'Grid' },
                        { id: 'diagonal', label: 'Diagonal' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        data-testid={`mockup-aop-style-${st.id}`}
                        onClick={() => setPatternRepeatStyle(st.id)}
                        className={`py-1 rounded-md border text-[10px] font-medium transition-colors ${
                          patternRepeatStyle === st.id
                            ? 'bg-white text-zinc-950 border-white font-semibold'
                            : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Material & Print Finish */}
              {setPrintFinish && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-200">
                      {contextual.mode === 'device' ? 'Screen Finish' : 'Material Finish'}
                    </span>
                    {hasMoreFinishes && (
                      <button
                        type="button"
                        onClick={() => setShowAllFinishes((v) => !v)}
                        className="text-[10px] text-zinc-400 hover:text-white"
                      >
                        {showAllFinishes ? 'Less' : `+${orderedFinishes.length - contextual.initialFinishCount} more`}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {visibleFinishes.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPrintFinish(opt.id)}
                        className={`px-2 py-1 rounded-lg border text-left transition-colors ${
                          printFinish === opt.id
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-white/[0.04] border-white/10 text-zinc-200 hover:border-white/25'
                        }`}
                      >
                        <div className="text-[10.5px] font-semibold leading-tight">{opt.label}</div>
                        <div
                          className={`text-[9px] leading-tight mt-0.5 ${
                            printFinish === opt.id ? 'text-zinc-700' : 'text-zinc-400'
                          }`}
                        >
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Studio Backdrop + 1-Click Social/Hero Frame Aspect (1:1 | 4:5 | 9:16 | 16:9) */}
              {setBackdropMode && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]" data-testid="mockup-backdrop-presets">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-zinc-200">Studio Backdrop</span>
                      {!supportsRecolor && brandColors.length > 0 && onApplyBrandStyle && (
                        <button
                          type="button"
                          data-testid="mockup-apply-brand-device-btn"
                          onClick={onApplyBrandStyle}
                          className="px-1.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[9px] font-semibold text-zinc-100 whitespace-nowrap transition-colors"
                          title="Auto-style backdrop and ink from Brand Kit (0 credits)"
                        >
                          Brand
                        </button>
                      )}
                    </div>
                    {setCanvasAspect && (
                      <div
                        className="flex items-center gap-0.5 bg-black/40 p-0.5 rounded-md border border-white/10"
                        data-testid="mockup-aspect-picker"
                      >
                        {MOCKUP_ASPECT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`mockup-aspect-${opt.id.replace(':', '-')}`}
                            onClick={() => setCanvasAspect(opt.id)}
                            title={`Studio Frame: ${opt.hint}`}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold transition-colors ${
                              canvasAspect === opt.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="grid grid-cols-5 gap-1 flex-1">
                      {MOCKUP_BACKDROP_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`mockup-backdrop-${opt.id}`}
                          onClick={() => setBackdropMode(opt.id)}
                          className={`py-1 px-1 rounded-lg border text-[9.5px] font-medium flex items-center justify-center gap-1 transition-colors ${
                            backdropMode === opt.id
                              ? 'bg-white text-zinc-950 border-white font-semibold'
                              : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
                          }`}
                          title={`Backdrop: ${opt.id}`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                            style={{ background: opt.swatch }}
                            aria-hidden="true"
                          />
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                    {(() => {
                      const activeGrad =
                        STUDIO_GRADIENT_PRESETS.find((g) => g.id === gradientPreset) || STUDIO_GRADIENT_PRESETS[0];
                      return (
                        <button
                          type="button"
                          data-testid="mockup-backdrop-gradient"
                          onClick={() => {
                            if (backdropMode === 'gradient' && setGradientPreset) {
                              setGradientPreset(nextStudioGradientPreset(gradientPreset));
                            } else {
                              setBackdropMode('gradient');
                            }
                          }}
                          className={`w-6 h-6 rounded-lg border transition-transform hover:scale-105 shrink-0 ${
                            backdropMode === 'gradient'
                              ? 'border-white ring-1 ring-white scale-105'
                              : 'border-white/25 hover:border-white'
                          }`}
                          style={{ background: activeGrad.css }}
                          title={`Studio Gradient: ${activeGrad.label} (click again to cycle Sunset / Ocean / Sage / Noir Violet)`}
                          aria-label={`Studio gradient backdrop (${activeGrad.label})`}
                        />
                      );
                    })()}
                    {setCustomBackdropColor && (
                      <label
                        data-testid="mockup-backdrop-custom"
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                          backdropMode === 'custom'
                            ? 'border-white ring-1 ring-white'
                            : 'border-dashed border-white/30 hover:border-white'
                        }`}
                        style={{ backgroundColor: backdropMode === 'custom' ? customBackdropColor : 'transparent' }}
                        title="Custom studio backdrop hex color"
                      >
                        {backdropMode !== 'custom' && <span className="text-[10px] text-zinc-300">+</span>}
                        <input
                          type="color"
                          aria-label="Custom studio backdrop color"
                          value={customBackdropColor}
                          onChange={(e) => {
                            setCustomBackdropColor(e.target.value);
                            setBackdropMode('custom');
                          }}
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* 5. Studio Lighting Mood Presets + 1-Click Save Look */}
              {onApplyLightingPreset && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]" data-testid="mockup-lighting-presets">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-200">Studio Lighting</span>
                    <div className="flex items-center gap-2">
                      {onShuffleStudioLook && (
                        <button
                          type="button"
                          data-testid="mockup-inspire-btn"
                          onClick={onShuffleStudioLook}
                          className="text-[10px] font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-0.5 transition-colors"
                          title="Apply next curated studio look recipe (0 credits)"
                        >
                          <Icons.Magic className="w-2.5 h-2.5" />
                          <span>Inspire</span>
                        </button>
                      )}
                      {hasCustomStyle && onResetStudioLook && (
                        <button
                          type="button"
                          data-testid="mockup-reset-look-btn"
                          onClick={onResetStudioLook}
                          className="text-[10px] text-zinc-400 hover:text-white transition-colors"
                          title="Reset color, finish, backdrop, pattern, and lighting"
                        >
                          Reset
                        </button>
                      )}
                      {onSaveCurrentLook && (
                        <button
                          type="button"
                          data-testid="mockup-save-look-btn"
                          onClick={onSaveCurrentLook}
                          className="text-[10px] font-medium text-emerald-300 hover:text-emerald-200 transition-colors"
                          title="Save current color, finish, backdrop, pattern, and lighting as a 1-click preset"
                        >
                          + Save Look
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {MOCKUP_LIGHTING_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`mockup-light-${preset.id}`}
                        onClick={() => onApplyLightingPreset(preset)}
                        className={`py-1 px-1.5 rounded-lg border text-[10px] font-medium transition-colors ${
                          activeLightingPreset === preset.id
                            ? 'bg-white text-zinc-950 border-white font-semibold'
                            : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  {setGoboOverlay && (
                    <div className="flex items-center gap-1 pt-0.5" data-testid="mockup-gobo-picker">
                      <span className="text-[9.5px] font-medium text-zinc-400 uppercase tracking-wider shrink-0 mr-0.5">
                        Shadow
                      </span>
                      <div className="grid grid-cols-5 gap-1 flex-1">
                        {STUDIO_GOBO_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`mockup-gobo-${opt.id}`}
                            onClick={() => setGoboOverlay(opt.id)}
                            className={`py-0.5 px-1 rounded-md border text-[9.5px] font-medium transition-colors ${
                              goboOverlay === opt.id
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                            }`}
                            title={`Studio Shadow Overlay: ${opt.label}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {onApplySavedLook && (
                    <div className="flex flex-wrap gap-1 pt-1" data-testid="mockup-saved-looks-row">
                      {savedLooks.length > 0
                        ? savedLooks.map((look) => (
                            <div
                              key={look.id}
                              className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full bg-white/[0.06] border border-white/15 text-[9.5px] text-zinc-200"
                            >
                              <button
                                type="button"
                                onClick={() => onApplySavedLook(look)}
                                className="hover:text-white font-medium"
                              >
                                {look.name}
                              </button>
                              {onDeleteSavedLook && (
                                <button
                                  type="button"
                                  aria-label={`Delete ${look.name}`}
                                  onClick={() => onDeleteSavedLook(look.id)}
                                  className="text-zinc-500 hover:text-white px-0.5"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          ))
                        : CURATED_STARTER_MOCKUP_LOOKS.map((look) => (
                            <button
                              key={look.id}
                              type="button"
                              data-testid={`mockup-starter-look-${look.id}`}
                              onClick={() => onApplySavedLook(look)}
                              className="px-2 py-0.5 rounded-full bg-white/[0.04] hover:bg-white/12 border border-white/10 hover:border-white/25 text-[9.5px] font-medium text-zinc-300 hover:text-white transition-colors"
                              title={`Apply 1-click ${look.name} look`}
                            >
                              {look.name}
                            </button>
                          ))}
                    </div>
                  )}
                </div>
              )}

              {/* 5. Quick Size / Pattern Scale Slider */}
              <div className="space-y-1 pt-2 border-t border-white/[0.06]" data-testid="mockup-quick-size-row">
                <div className="flex justify-between text-[10.5px]">
                  <span className="font-semibold text-zinc-200">
                    {allOverPattern ? 'Pattern Scale' : 'Artwork Size'}
                  </span>
                  <span className="font-mono text-zinc-400">
                    {Math.round(placement.width)}%
                    {!allOverPattern && contextual.mode === 'fabric'
                      ? ` · ${formatEstimatedPrintInches(placement.width)}`
                      : ''}
                  </span>
                </div>
                <input
                  aria-label="Scale"
                  type="range"
                  min="10"
                  max="120"
                  value={placement.width}
                  onChange={(e) => updatePlacement('width', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
              </div>
            </>
          )}

          {fullControlsTab === 'adjust' && (
            <div className="space-y-4">
              {/* Position & Scale/Rotate */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center text-[10.5px]">
                  <span className="font-semibold text-zinc-200">Position (X / Y)</span>
                  <span className="font-mono text-zinc-400">
                    {Math.round(placement.left)}%, {Math.round(placement.top)}%
                  </span>
                </div>
                <input
                  aria-label="Position X"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.left}
                  onChange={(e) => updatePlacement('left', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
                <input
                  aria-label="Position Y"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.top}
                  onChange={(e) => updatePlacement('top', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
              </div>

              <div className="space-y-2.5 pt-3 border-t border-white/[0.06]">
                <div className="flex justify-between items-center text-[10.5px]">
                  <span className="font-semibold text-zinc-200">Scale, Rotate &amp; Opacity</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="mockup-flip-x-btn"
                      aria-pressed={Boolean(placement.flipX)}
                      onClick={() => updatePlacement('flipX', !placement.flipX)}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold border transition-colors ${
                        placement.flipX
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-white'
                      }`}
                      title="Flip artwork horizontally"
                    >
                      Flip H
                    </button>
                    {placement.rotate !== 0 && (
                      <button
                        type="button"
                        onClick={() => updatePlacement('rotate', 0)}
                        className="text-[9.5px] text-zinc-400 hover:text-white underline"
                      >
                        0&deg;
                      </button>
                    )}
                    <span className="font-mono text-zinc-400">
                      {Math.round(placement.width)}% · {Math.round(placement.rotate)}&deg;
                    </span>
                  </div>
                </div>
                <input
                  aria-label="Scale"
                  type="range"
                  min="10"
                  max="150"
                  value={placement.width}
                  onChange={(e) => updatePlacement('width', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
                <input
                  aria-label="Rotate"
                  type="range"
                  min="-180"
                  max="180"
                  value={placement.rotate}
                  onChange={(e) => updatePlacement('rotate', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
                <div className="space-y-1 pt-0.5">
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span>Print Opacity</span>
                    <span className="text-zinc-200 font-mono">{Math.round((placement.opacity ?? 0.94) * 100)}%</span>
                  </div>
                  <input
                    aria-label="Print Opacity"
                    data-testid="mockup-opacity-slider"
                    type="range"
                    min="20"
                    max="100"
                    step="1"
                    value={Math.round((placement.opacity ?? 0.94) * 100)}
                    onChange={(e) => updatePlacement('opacity', Number(e.target.value) / 100)}
                    className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                  />
                </div>
              </div>

              {/* Surface Physics: Fabric Fold + Cylindrical Wrap */}
              {(setDisplacementIntensity || setUseCylindricalWrap) && (
                <div className="space-y-2.5 pt-3 border-t border-white/[0.06]">
                  <span className="text-[11px] font-semibold text-zinc-200 block">Surface Physics</span>
                  {setDisplacementIntensity && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>Fabric Fold Warp</span>
                        <span className="text-zinc-200 font-mono">{displacementIntensity}</span>
                      </div>
                      <input
                        aria-label="Fabric Fold Warp"
                        type="range"
                        min="0"
                        max="24"
                        step="1"
                        value={displacementIntensity}
                        onChange={(e) => setDisplacementIntensity(Number(e.target.value))}
                        className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                      />
                    </div>
                  )}
                  {setFabricWash && supportsRecolor && contextual.showFabricWash && (
                    <div className="space-y-1.5 pt-1" data-testid="mockup-fabric-wash-adjust">
                      <span className="text-[10px] text-zinc-400 block">Garment Wash &amp; Cotton Grain</span>
                      <div className="grid grid-cols-4 gap-1">
                        {FABRIC_WASH_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setFabricWash(opt.id)}
                            className={`py-1 rounded-lg border text-[9.5px] font-medium transition-colors ${
                              fabricWash === opt.id
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {setUseCylindricalWrap && (
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10.5px] text-zinc-300">Cylindrical 3D Wrap</span>
                      <button
                        type="button"
                        onClick={() => setUseCylindricalWrap(!useCylindricalWrap)}
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                          useCylindricalWrap ? 'bg-white text-zinc-950' : 'bg-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {useCylindricalWrap ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Artwork Shape Mask (Square | Rounded | Circle | Vintage Soft Fade) */}
              {setArtworkMaskShape && (
                <div className="space-y-1.5 pt-3 border-t border-white/[0.06]" data-testid="mockup-mask-shape-picker">
                  <span className="text-[11px] font-semibold text-zinc-200 block">Artwork Edge Mask</span>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'none', label: 'Square' },
                        { id: 'rounded', label: 'Round' },
                        { id: 'circle', label: 'Circle' },
                        { id: 'soft-fade', label: 'Fade' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`mockup-mask-${opt.id}`}
                        onClick={() => setArtworkMaskShape(opt.id)}
                        className={`py-1 rounded-lg border text-[10px] font-medium transition-colors ${
                          artworkMaskShape === opt.id
                            ? 'bg-white text-zinc-950 border-white font-semibold'
                            : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4-Point Corner Pinning */}
              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold text-zinc-200">4-Point Perspective</span>
                  <button
                    type="button"
                    onClick={() => {
                      setUseCornerPinning(!useCornerPinning);
                      if (!useCornerPinning) {
                        const defaultCorners = getDefaultCornerPoints(
                          previewContainerSize.width,
                          previewContainerSize.height,
                          placement
                        );
                        setCornerPoints(defaultCorners);
                      }
                    }}
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                      useCornerPinning ? 'bg-white text-zinc-950' : 'bg-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {useCornerPinning ? 'ON' : 'OFF'}
                  </button>
                </div>

                {useCornerPinning ? (
                  <div className="space-y-2.5">
                    <div className="flex gap-1">
                      {(['flat', 'angled', 'curved'] as const).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setPerspectivePreset(preset);
                            if (preset === 'flat') {
                              setCurve(0);
                              updatePlacement('skewX', 0);
                              updatePlacement('skewY', 0);
                            } else if (preset === 'angled') {
                              updatePlacement('skewX', 10);
                              updatePlacement('skewY', 5);
                            } else if (preset === 'curved') {
                              setCurve(15);
                            }
                          }}
                          className={`flex-1 py-1 rounded-md text-[10px] font-medium capitalize ${
                            perspectivePreset === preset
                              ? 'bg-white/15 text-white border border-white/25'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>Curve</span>
                        <span className="font-mono text-zinc-200">{curve}&deg;</span>
                      </div>
                      <input
                        aria-label="Curve Intensity"
                        type="range"
                        min="-30"
                        max="30"
                        value={curve}
                        onChange={(e) => setCurve(Number(e.target.value))}
                        className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="space-y-1">
                      <span className="text-[9.5px] text-zinc-400">Skew X</span>
                      <input
                        aria-label="Perspective Skew X"
                        type="range"
                        min="-45"
                        max="45"
                        value={placement.skewX || 0}
                        onChange={(e) => updatePlacement('skewX', Number(e.target.value))}
                        className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9.5px] text-zinc-400">Skew Y</span>
                      <input
                        aria-label="Perspective Skew Y"
                        type="range"
                        min="-45"
                        max="45"
                        value={placement.skewY || 0}
                        onChange={(e) => updatePlacement('skewY', Number(e.target.value))}
                        className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Lighting & Blend Mode */}
              <div className="space-y-2.5 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-zinc-200">Lighting &amp; Blend</span>
                  {(shadowIntensity !== 1 ||
                    reflectionIntensity !== 0 ||
                    lightingBrightness !== 100 ||
                    lightingContrast !== 100) && (
                    <button
                      type="button"
                      data-testid="mockup-reset-lighting-btn"
                      onClick={() => {
                        setShadowIntensity(1);
                        setReflectionIntensity(0);
                        setLightingBrightness(100);
                        setLightingContrast(100);
                      }}
                      className="text-[10px] text-zinc-400 hover:text-white underline"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span
                      className="cursor-pointer hover:text-zinc-200"
                      title="Double-click to reset to 1x"
                      onDoubleClick={() => setShadowIntensity(1)}
                    >
                      Shadow Depth
                    </span>
                    <span className="text-zinc-200 font-mono">{shadowIntensity}x</span>
                  </div>
                  <input
                    aria-label="Shadow Intensity"
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={shadowIntensity}
                    onChange={(e) => setShadowIntensity(Number(e.target.value))}
                    className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span
                      className="cursor-pointer hover:text-zinc-200"
                      title="Double-click to reset to 0%"
                      onDoubleClick={() => setReflectionIntensity(0)}
                    >
                      Surface Gloss
                    </span>
                    <span className="text-zinc-200 font-mono">{Math.round(reflectionIntensity * 100)}%</span>
                  </div>
                  <input
                    aria-label="Reflection Gloss"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={reflectionIntensity}
                    onChange={(e) => setReflectionIntensity(Number(e.target.value))}
                    className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9.5px] text-zinc-400">
                      <span
                        className="cursor-pointer hover:text-zinc-200"
                        title="Double-click to reset to 100%"
                        onDoubleClick={() => setLightingBrightness(100)}
                      >
                        Bright
                      </span>
                      <span className="font-mono">{lightingBrightness}%</span>
                    </div>
                    <input
                      aria-label="Brightness"
                      type="range"
                      min="50"
                      max="150"
                      step="1"
                      value={lightingBrightness}
                      onChange={(e) => setLightingBrightness(Number(e.target.value))}
                      className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9.5px] text-zinc-400">
                      <span
                        className="cursor-pointer hover:text-zinc-200"
                        title="Double-click to reset to 100%"
                        onDoubleClick={() => setLightingContrast(100)}
                      >
                        Contrast
                      </span>
                      <span className="font-mono">{lightingContrast}%</span>
                    </div>
                    <input
                      aria-label="Contrast"
                      type="range"
                      min="50"
                      max="150"
                      step="1"
                      value={lightingContrast}
                      onChange={(e) => setLightingContrast(Number(e.target.value))}
                      className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                    />
                  </div>
                </div>
                <select
                  aria-label="Blend Mode"
                  value={placement.blendMode}
                  onChange={(e) => updatePlacement('blendMode', e.target.value)}
                  className="w-full bg-surface-dark-3 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-white/30"
                >
                  <option value="multiply">Multiply (Realistic Ink)</option>
                  <option value="source-over">Normal (Opaque Print)</option>
                  <option value="screen">Screen (Light Ink)</option>
                  <option value="overlay">Overlay</option>
                  <option value="soft-light">Soft Light</option>
                </select>
              </div>

              {/* Client Approval / Etsy Proof Watermark ($0 credits) */}
              {setProofWatermarkEnabled && (
                <div
                  data-testid="mockup-proof-watermark-card"
                  className="p-2.5 bg-white/[0.03] border border-white/10 rounded-xl space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10.5px] font-semibold text-zinc-200 block">Client Proof Watermark</span>
                      <span className="text-[9px] text-zinc-400">Diagonal studio stamp for client approvals</span>
                    </div>
                    <button
                      type="button"
                      data-testid="mockup-proof-watermark-toggle"
                      aria-pressed={proofWatermarkEnabled}
                      onClick={() => setProofWatermarkEnabled(!proofWatermarkEnabled)}
                      className={`px-2.5 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                        proofWatermarkEnabled ? 'bg-white text-zinc-950' : 'bg-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {proofWatermarkEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  {proofWatermarkEnabled && setProofWatermarkText && (
                    <input
                      type="text"
                      data-testid="mockup-proof-watermark-input"
                      aria-label="Proof watermark text"
                      value={proofWatermarkText}
                      onChange={(e) => setProofWatermarkText(e.target.value)}
                      placeholder={defaultProofWatermarkText}
                      maxLength={36}
                      className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-[10.5px] text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {fullControlsTab === 'scene' && (
            <div className="space-y-4">
              {onGenerateAIScene && setAiScenePrompt && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-100 flex items-center gap-1.5">
                      <Icons.Magic className="w-3.5 h-3.5" /> Logo-Safe AI Scene
                    </span>
                    {hasAISceneOverride && onResetAIScene && (
                      <button
                        type="button"
                        onClick={onResetAIScene}
                        className="text-[10px] text-zinc-400 hover:text-white underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-relaxed">
                    Place your product in a new editorial setting while keeping your artwork pixel-locked.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LOOKBOOK_SCENE_PRESETS.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        data-testid={`lookbook-scene-chip-${chip.id}`}
                        onClick={() => {
                          setAiScenePrompt(chip.prompt);
                          onGenerateAIScene(chip.prompt);
                        }}
                        disabled={isGeneratingAIScene}
                        className="px-2 py-1.5 bg-white/[0.04] hover:bg-white/10 border border-white/10 hover:border-white/25 rounded-lg text-[10px] font-medium text-zinc-200 hover:text-white transition-colors disabled:opacity-40 text-left flex items-center justify-between gap-1"
                      >
                        <span className="truncate">{chip.label}</span>
                        <span className="text-[8px] font-mono uppercase text-zinc-500 shrink-0">{chip.badge}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={aiScenePrompt}
                      onChange={(e) => setAiScenePrompt(e.target.value)}
                      placeholder="Describe setting..."
                      aria-label="AI Scene Prompt"
                      className="flex-1 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onGenerateAIScene()}
                      disabled={isGeneratingAIScene || !aiScenePrompt.trim()}
                      className="px-3 py-1.5 bg-white hover:bg-zinc-200 text-zinc-950 rounded-lg text-[10.5px] font-semibold disabled:opacity-40"
                    >
                      {isGeneratingAIScene ? '...' : 'Go'}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-zinc-200">Studio Master &amp; Video</span>
                  <span className="text-[9.5px] font-mono text-emerald-300">0 credits</span>
                </div>
                <button
                  type="button"
                  onClick={handleProRender}
                  disabled={isProGenerating}
                  className="w-full py-2 rounded-xl text-[11px] font-semibold bg-white/[0.08] hover:bg-white/15 border border-white/15 text-white transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Icons.Zap className="w-3.5 h-3.5" />
                  {isProGenerating ? 'Rendering 2400px...' : 'Render 2400px Studio Master'}
                </button>
                {onExportTechPack && (
                  <button
                    type="button"
                    data-testid="mockup-scene-tech-pack-btn"
                    disabled={isExportingTechPack || !hasArtworkToDisplay}
                    onClick={onExportTechPack}
                    className="w-full py-2 rounded-xl text-[11px] font-semibold bg-white/[0.06] hover:bg-white/15 border border-white/15 text-zinc-100 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Icons.FileText className="w-3.5 h-3.5" />
                    {isExportingTechPack ? 'Building Tech Pack...' : 'Export Manufacturer Tech Pack'}
                  </button>
                )}
                {onExportTurntableVideo && (
                  <div className="space-y-1.5">
                    {setTurntableAspect && (
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-zinc-400">360° Video Format</span>
                        <div className="flex items-center gap-1 bg-black/50 p-0.5 rounded-md border border-white/10">
                          {(['9:16', '1:1', '4:5'] as const).map((asp) => (
                            <button
                              key={asp}
                              type="button"
                              data-testid={`turntable-aspect-${asp.replace(':', '-')}`}
                              onClick={() => setTurntableAspect(asp)}
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold transition-colors ${
                                turntableAspect === asp ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {asp === '9:16' ? 'Reels 9:16' : asp}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      data-testid="mockup-turntable-video-btn"
                      onClick={onExportTurntableVideo}
                      disabled={isExportingTurntable}
                      className="w-full py-2 rounded-xl text-[11px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      <Icons.Film className="w-3.5 h-3.5" />
                      {isExportingTurntable
                        ? 'Rendering 5s 360° Video...'
                        : `Export 5s 360° Turntable (${turntableAspect})`}
                    </button>
                  </div>
                )}

                {onOpenProModal && (
                  <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">
                      Agency &amp; Brand Pro Tools
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="open-brand-kit-10-btn"
                        onClick={() => onOpenProModal('brand-kit-10')}
                        className="px-2 py-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[10px] font-semibold text-white text-left"
                      >
                        10-Piece Brand Kit
                      </button>
                      <button
                        type="button"
                        data-testid="open-batch-sku-btn"
                        onClick={() => onOpenProModal('batch-sku')}
                        className="px-2 py-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[10px] font-semibold text-white text-left"
                      >
                        Batch Multi-SKU ZIP
                      </button>
                      <button
                        type="button"
                        data-testid="open-client-proof-btn"
                        onClick={() => onOpenProModal('client-proof')}
                        className="px-2 py-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[10px] font-semibold text-white text-left"
                      >
                        Client Proof Link
                      </button>
                      <button
                        type="button"
                        data-testid="open-custom-presets-btn"
                        onClick={() => onOpenProModal('custom-presets')}
                        className="px-2 py-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[10px] font-semibold text-white text-left"
                      >
                        Custom Presets ({customPresetsCount})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Always-reachable calm primary actions pinned at bottom */}
        <div ref={exportMenuRef} className="p-3 border-t border-white/[0.08] bg-surface-dark-2 relative shrink-0">
          {showExportMenu && (
            <div
              data-testid="mockup-export-popover"
              className="absolute bottom-full left-3 right-3 mb-2 p-1.5 rounded-xl bg-[#111218] border border-white/20 shadow-[0_14px_42px_rgba(0,0,0,0.85)] space-y-1 z-30"
            >
              {setExportFormat && (
                <div
                  data-testid="mockup-export-format-row"
                  className="flex items-center justify-between gap-1.5 px-2 py-1 border-b border-white/[0.08] mb-0.5"
                >
                  <div className="flex items-center gap-0.5 bg-black/50 p-0.5 rounded-md border border-white/10">
                    {(['jpg', 'png', 'webp'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        data-testid={`mockup-export-fmt-${fmt}`}
                        onClick={() => setExportFormat(fmt)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase transition-colors ${
                          exportFormat === fmt ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                  {setExportResolution && (
                    <div className="flex items-center gap-0.5 bg-black/50 p-0.5 rounded-md border border-white/10">
                      {([2400, 1200] as const).map((res) => (
                        <button
                          key={res}
                          type="button"
                          data-testid={`mockup-export-res-${res}`}
                          onClick={() => setExportResolution(res)}
                          title={res === 2400 ? '2400px Ultra HD Master' : '1200px Fast Web / Shopify'}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold transition-colors ${
                            exportResolution === res ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {res === 2400 ? '2K' : '1K'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu(false);
                  handleDownload();
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between"
              >
                <span>
                  Download {exportResolution === 2400 ? 'HD' : 'Web'} Image ({exportResolution}px)
                </span>
                <span className="text-[9.5px] font-mono text-zinc-400 uppercase">
                  {backdropMode === 'transparent' && exportFormat === 'jpg' ? 'PNG' : exportFormat}
                </span>
              </button>
              {handleDownloadTransparentPng && backdropMode !== 'transparent' && (
                <button
                  type="button"
                  data-testid="mockup-download-transparent-png-btn"
                  disabled={isDownloadingHD}
                  onClick={() => {
                    setShowExportMenu(false);
                    handleDownloadTransparentPng();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between disabled:opacity-40"
                >
                  <span>Transparent PNG Cutout (2400px)</span>
                  <span className="text-[9.5px] font-mono text-emerald-300">PNG</span>
                </button>
              )}
              {onExportStorefrontZip && (
                <button
                  type="button"
                  data-testid="mockup-storefront-zip-btn"
                  disabled={isExportingStorefrontZip || !hasArtworkToDisplay}
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportStorefrontZip();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-400/25 text-left transition-colors disabled:opacity-40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-100">
                      {isExportingStorefrontZip
                        ? 'Building Shopify ZIP Pack...'
                        : supportsRecolor
                          ? 'Shopify Multi-Variant ZIP Pack'
                          : 'Storefront Multi-Aspect ZIP'}
                    </span>
                    <span className="text-[9.5px] font-mono font-bold text-emerald-300 shrink-0">
                      {supportsRecolor ? '8x ZIP' : '4x ZIP'}
                    </span>
                  </div>
                  <div className="text-[9px] text-zinc-400 mt-0.5">
                    {supportsRecolor
                      ? '1:1 Main + 4:5 IG + 9:16 Story + PNG + 4 Colorways'
                      : '1:1 Main + 4:5 IG + 9:16 Story + Transparent PNG'}
                  </div>
                </button>
              )}
              {onExportColorwayZip && supportsRecolor && (
                <button
                  type="button"
                  data-testid="mockup-colorway-zip-btn"
                  disabled={isExportingColorwayZip || !hasArtworkToDisplay}
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportColorwayZip();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between disabled:opacity-40"
                >
                  <span>{isExportingColorwayZip ? 'Building 4-SKU ZIP...' : '4-Colorway Shopify Variant ZIP'}</span>
                  <span className="text-[9.5px] font-mono text-emerald-300">4x ZIP</span>
                </button>
              )}
              {onGenerateProductDropGrid && (
                <button
                  type="button"
                  data-testid="mockup-4product-drop-btn"
                  disabled={isGeneratingProductGrid || !hasArtworkToDisplay}
                  onClick={() => {
                    setShowExportMenu(false);
                    onGenerateProductDropGrid();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between disabled:opacity-40"
                >
                  <span>{isGeneratingProductGrid ? 'Rendering 4 Products...' : '4-Product Brand Drop Sheet'}</span>
                  <span className="text-[9.5px] font-mono text-emerald-300">0c</span>
                </button>
              )}
              {onGenerateColorwayDrop && supportsRecolor && (
                <button
                  type="button"
                  data-testid="mockup-4colorway-drop-btn"
                  disabled={isGeneratingColorwayDrop || !hasArtworkToDisplay}
                  onClick={() => {
                    setShowExportMenu(false);
                    onGenerateColorwayDrop();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between disabled:opacity-40"
                >
                  <span>{isGeneratingColorwayDrop ? 'Rendering 4 Colors...' : '4-Colorway Drop Sheet'}</span>
                  <span className="text-[9.5px] font-mono text-emerald-300">0c</span>
                </button>
              )}
              {handleSocialPack && (
                <button
                  type="button"
                  disabled={isGeneratingPack}
                  onClick={() => {
                    setShowExportMenu(false);
                    handleSocialPack();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between disabled:opacity-40"
                >
                  <span>{isGeneratingPack ? 'Building 3 Slides...' : '3-Slide Social Lookbook'}</span>
                  <span className="text-[9.5px] font-mono text-zinc-400">3x</span>
                </button>
              )}
              {onExportTechPack && (
                <button
                  type="button"
                  data-testid="mockup-tech-pack-btn"
                  disabled={isExportingTechPack || !hasArtworkToDisplay}
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportTechPack();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between disabled:opacity-40"
                >
                  <span>{isExportingTechPack ? 'Building Tech Pack...' : 'Manufacturer Tech Pack Spec'}</span>
                  <span className="text-[9.5px] font-mono text-emerald-300">SPEC</span>
                </button>
              )}
              {onOpenProModal && (
                <>
                  <button
                    type="button"
                    data-testid="mockup-export-brand-kit-10-btn"
                    onClick={() => {
                      setShowExportMenu(false);
                      onOpenProModal('brand-kit-10');
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-left text-[11px] font-semibold text-white flex items-center justify-between"
                  >
                    <span>1-Click 10-Piece Brand Kit</span>
                    <span className="text-[9.5px] font-mono text-emerald-300">10x ZIP</span>
                  </button>
                  <button
                    type="button"
                    data-testid="mockup-export-batch-sku-btn"
                    onClick={() => {
                      setShowExportMenu(false);
                      onOpenProModal('batch-sku');
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between"
                  >
                    <span>Batch Multi-SKU Shopify Exporter</span>
                    <span className="text-[9.5px] font-mono text-zinc-400">Multi-ZIP</span>
                  </button>
                  <button
                    type="button"
                    data-testid="mockup-export-client-proof-btn"
                    onClick={() => {
                      setShowExportMenu(false);
                      onOpenProModal('client-proof');
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between"
                  >
                    <span>Interactive Client Proof Link</span>
                    <span className="text-[9.5px] font-mono text-amber-300">SHARE</span>
                  </button>
                  <button
                    type="button"
                    data-testid="mockup-export-custom-presets-btn"
                    onClick={() => {
                      setShowExportMenu(false);
                      onOpenProModal('custom-presets');
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-zinc-100 flex items-center justify-between"
                  >
                    <span>Save / Load Custom Studio Presets</span>
                    <span className="text-[9.5px] font-mono text-zinc-400">{customPresetsCount}</span>
                  </button>
                </>
              )}
              {onExportTurntableVideo && (
                <button
                  type="button"
                  disabled={isExportingTurntable}
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportTurntableVideo();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-[11px] font-medium text-emerald-200 flex items-center justify-between disabled:opacity-40"
                >
                  <span>{isExportingTurntable ? 'Rendering 5s Video...' : '5s 3D Turntable Video'}</span>
                  <span className="text-[9.5px] font-mono text-emerald-300">MP4</span>
                </button>
              )}
            </div>
          )}

          {/* Item 15: Live Print-Ready Preflight & 300 DPI Warning Pill */}
          {printPreflightReport && hasArtworkToDisplay && printPreflightReport.effectiveDpi > 0 && (
            <div
              data-testid="mockup-dpi-preflight-badge"
              className={`mb-2 px-2.5 py-1.5 rounded-lg border text-[10px] flex items-center justify-between gap-2 ${
                printPreflightReport.status === 'pass'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : printPreflightReport.status === 'caution'
                    ? 'bg-amber-500/12 border-amber-500/35 text-amber-200'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              }`}
              title={printPreflightReport.warnings.join(' ') || printPreflightReport.headline}
            >
              <span className="font-semibold truncate">{printPreflightReport.headline}</span>
              <span className="font-mono text-[9.5px] shrink-0">
                {printPreflightReport.physicalWidthInches}&quot; · min {printPreflightReport.recommendedMinPx}px
              </span>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="mockup-add-canvas-btn"
              onClick={handleAddToCanvas}
              className="flex-1 py-2 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-white transition-colors flex items-center justify-center gap-1.5"
            >
              <Icons.Plus className="w-3.5 h-3.5" />
              Add to Canvas
            </button>
            <div className="flex flex-1 rounded-xl overflow-hidden bg-white text-zinc-950">
              <button
                type="button"
                data-testid="mockup-download-hd-btn"
                onClick={handleDownload}
                disabled={isDownloadingHD}
                title={`Download ${exportResolution}px ${exportFormat.toUpperCase()} mockup (Ctrl+S)`}
                className="flex-1 py-2 px-2 hover:bg-zinc-200 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
              >
                <Icons.Download className="w-3.5 h-3.5 shrink-0" />
                {isDownloadingHD
                  ? 'Saving...'
                  : exportFormat !== 'jpg'
                    ? `Save ${exportFormat.toUpperCase()}`
                    : 'Download'}
              </button>
              <button
                type="button"
                data-testid="mockup-export-menu-btn"
                aria-label="More export formats"
                aria-expanded={showExportMenu}
                onClick={() => setShowExportMenu((v) => !v)}
                className="px-2 py-2 border-l border-zinc-300 hover:bg-zinc-200 transition-colors flex items-center justify-center"
                title="4-Product Drop, 4-Colorway Drop, 3-Slide Pack, 5s Video"
              >
                <Icons.ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showExportMenu ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-dark-2">
      <div className="flex border-b border-gray-800 bg-surface-dark-2" role="tablist">
        {(['placement', 'effects', 'presets'] as const).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-[-2px] ${
              activeTab === tab
                ? 'text-white border-b-2 border-white bg-white/[0.04]'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="p-4 space-y-4">
        {activeTab === 'placement' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* 1-Click Smart Placement Zones */}
            <div className="space-y-2">
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                Smart Placement Zones
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PLACEMENT_ZONES.map((z) => (
                  <button
                    key={z.label}
                    onClick={() =>
                      setPlacement((prev) => ({ ...prev, top: z.top, left: z.left, width: z.width, rotate: 0 }))
                    }
                    className="px-2 py-1 bg-surface-dark-3 hover:bg-white/10 border border-white/10 hover:border-white/30 rounded text-[10px] font-bold text-gray-300 hover:text-white transition-colors"
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-gray-400 font-bold uppercase tracking-wider">Position (X / Y)</span>
                <span className="text-gray-500 font-mono">
                  {Math.round(placement.left)}%, {Math.round(placement.top)}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Position X"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.left}
                  onChange={(e) => updatePlacement('left', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                />
                <input
                  aria-label="Position Y"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.top}
                  onChange={(e) => updatePlacement('top', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>
            </div>

            <div className="space-y-3">
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Scale / Rotate</span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Scale"
                  type="range"
                  min="10"
                  max="150"
                  value={placement.width}
                  onChange={(e) => updatePlacement('width', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                />
                <input
                  aria-label="Rotate"
                  type="range"
                  min="-180"
                  max="180"
                  value={placement.rotate}
                  onChange={(e) => updatePlacement('rotate', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>
            </div>

            <div className="p-3 bg-white/[0.04] border border-white/10 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[9px] font-bold text-zinc-200 uppercase tracking-wider">4-Point Perspective</span>
                <button
                  onClick={() => {
                    setUseCornerPinning(!useCornerPinning);
                    if (!useCornerPinning) {
                      const defaultCorners = getDefaultCornerPoints(
                        previewContainerSize.width - 32,
                        previewContainerSize.height - 32,
                        placement
                      );
                      setCornerPoints(defaultCorners);
                    }
                  }}
                  className={`px-3 py-1 rounded text-[9px] font-bold border transition-all ${
                    useCornerPinning
                      ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                      : 'bg-white/5 border-white/15 text-gray-300'
                  }`}
                >
                  {useCornerPinning ? 'ON' : 'OFF'}
                </button>
              </div>
              {useCornerPinning && (
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[8px] text-gray-500 uppercase">Cylindrical Curve</span>
                    <span className="text-[8px] text-white">{curve}&deg;</span>
                  </div>
                  <input
                    aria-label="Curve Intensity"
                    type="range"
                    min="-30"
                    max="30"
                    value={curve}
                    onChange={(e) => setCurve(Number(e.target.value))}
                    className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'effects' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Print & Material Finish */}
            {setPrintFinish && (
              <div className="space-y-2">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                  Print & Material Finish
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRINT_FINISH_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setPrintFinish(opt.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                        printFinish === opt.id
                          ? 'bg-brand-600/20 border-brand-500 text-white'
                          : 'bg-black/40 border-white/10 text-gray-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[10px] font-bold leading-tight">{opt.label}</div>
                      <div className="text-[9px] text-gray-400 leading-tight mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Surface Physics */}
            {(setDisplacementIntensity || setUseCylindricalWrap) && (
              <div className="space-y-3 pt-3 border-t border-gray-800">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                  Surface Physics
                </span>
                {setDisplacementIntensity && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[10px] text-gray-400 font-bold">
                      <span>Fabric Fold Warp</span>
                      <span className="text-white font-mono">{displacementIntensity}</span>
                    </div>
                    <input
                      aria-label="Fabric Fold Warp"
                      type="range"
                      min="0"
                      max="24"
                      step="1"
                      value={displacementIntensity}
                      onChange={(e) => setDisplacementIntensity(Number(e.target.value))}
                      className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                  </div>
                )}
                {setUseCylindricalWrap && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">
                      Cylindrical 3D Wrap
                    </span>
                    <button
                      onClick={() => setUseCylindricalWrap(!useCylindricalWrap)}
                      className={`px-3 py-1 rounded text-[10px] font-black transition-colors ${
                        useCylindricalWrap ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'bg-white/5 text-gray-400 hover:text-white'
                      }`}
                    >
                      {useCylindricalWrap ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Product Color Swatches */}
            {setSubstrateColor && (
              <div className="space-y-2 pt-3 border-t border-gray-800">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Product Color</span>
                  {substrateColor && (
                    <button
                      onClick={() => setSubstrateColor('')}
                      className="text-[10px] text-zinc-300 hover:text-white hover:underline font-bold"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {POD_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.name}
                      onClick={() => setSubstrateColor(swatch.hex)}
                      title={swatch.name}
                      aria-label={`Product color: ${swatch.name}`}
                      className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                        substrateColor === swatch.hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{
                        background:
                          swatch.hex ||
                          'conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)',
                      }}
                    />
                  ))}
                  <label
                    className="w-5 h-5 rounded-full border border-dashed border-white/40 flex items-center justify-center cursor-pointer hover:border-white text-[10px] text-gray-300"
                    title="Custom color"
                  >
                    +
                    <input
                      type="color"
                      aria-label="Custom product color"
                      value={substrateColor || '#1f4037'}
                      onChange={(e) => setSubstrateColor(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="space-y-3 pt-3 border-t border-gray-800">
              <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Blend Mode</label>
              <div className="grid grid-cols-1 gap-2">
                {['source-over', 'multiply', 'screen', 'overlay', 'soft-light'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => updatePlacement('blendMode', mode)}
                    className={`px-3 py-2 text-[10px] font-bold rounded-lg border transition-all text-left flex justify-between items-center ${
                      placement.blendMode === mode
                        ? 'bg-white/15 border-white/40 text-white'
                        : 'bg-black border-gray-800 text-gray-500 hover:border-gray-600'
                    }`}
                  >
                    <span className="capitalize">{mode.replace('-', ' ')}</span>
                    {placement.blendMode === mode && <Icons.Check className="w-3 h-3 text-white" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-gray-400 font-bold uppercase tracking-wider">Design Opacity</span>
                <span className="text-white font-mono">{Math.round((placement.opacity || 0.9) * 100)}%</span>
              </div>
              <input
                aria-label="Design Opacity"
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={placement.opacity || 0.9}
                onChange={(e) => updatePlacement('opacity', Number(e.target.value))}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>
          </div>
        )}

        {activeTab === 'presets' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="p-3 bg-blue-900/10 border border-blue-500/20 rounded-lg space-y-3">
              <h4 className="text-[10px] font-black text-blue-300 uppercase tracking-widest">Smart Alignment</h4>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => {
                    const current = getMockupById(activeMockupId);
                    if (current) {
                      setPlacement(current.defaultPlacement);
                    }
                  }}
                  className="w-full py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all"
                >
                  <Icons.Magic className="w-3 h-3" />
                  Reset to Mockup Default
                </button>
                <button
                  onClick={() => {
                    const current = getMockupById(activeMockupId);
                    if (current) {
                      const isApparel = current.category === 'Apparel';
                      updatePlacement('blendMode', isApparel ? 'multiply' : 'source-over');
                      updatePlacement('opacity', isApparel ? 0.85 : 1);
                    }
                  }}
                  className="w-full py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all"
                >
                  <Icons.Zap className="w-3 h-3" />
                  Apply Smart Realistic Blend
                </button>
              </div>
            </div>

            <div className="p-3 bg-gray-800/20 border border-gray-700 rounded-lg space-y-3">
              <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Transform Reset</h4>
              <button
                onClick={() => setPlacement({ ...placement, skewX: 0, skewY: 0, rotate: 0 })}
                className="w-full py-2 bg-gray-700/50 hover:bg-gray-700 text-gray-300 border border-gray-600 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all"
              >
                <Icons.RefreshCw className="w-3 h-3" />
                Clear Rotation & Skew
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="p-3 bg-surface-dark-2 border-t border-gray-800 flex flex-col gap-2">
        {onGenerateAIScene && setAiScenePrompt && (
          <div className="pb-2 mb-1 border-b border-gray-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-200">
                AI Scene (Logo-Safe)
              </span>
              {hasAISceneOverride && onResetAIScene && (
                <button onClick={onResetAIScene} className="text-[10px] text-gray-400 hover:text-white underline">
                  Reset
                </button>
              )}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={aiScenePrompt}
                onChange={(e) => setAiScenePrompt(e.target.value)}
                placeholder="e.g. Lagos golden hour studio..."
                aria-label="AI Scene Prompt"
                className="flex-1 bg-surface-dark-3 border border-white/10 rounded px-2 py-1 text-[11px] text-white placeholder:text-gray-500 focus:border-white/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onGenerateAIScene()}
                disabled={isGeneratingAIScene || !aiScenePrompt.trim()}
                className="px-2.5 py-1 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] rounded text-[10px] font-black uppercase disabled:opacity-40"
              >
                {isGeneratingAIScene ? '...' : 'Go'}
              </button>
            </div>
          </div>
        )}
        <button
          onClick={handleDownload}
          className="w-full bg-gray-700 hover:bg-gray-600 text-white py-2 rounded text-xs font-bold transition-colors flex items-center justify-center gap-2"
        >
          <Icons.Download className="w-4 h-4" />
          Download HD (2400px)
        </button>
        <button
          onClick={handleProRender}
          disabled={isProGenerating}
          className={`w-full py-2 rounded text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            isProGenerating
              ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
              : 'bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] shadow-sm'
          }`}
        >
          {isProGenerating ? (
            <>
              <div className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full"></div>
              Rendering...
            </>
          ) : (
            <>
              <Icons.Zap className="w-4 h-4 text-[#0A0A0C]" />
              Pro Render (Dynamic)
            </>
          )}
        </button>
      </div>
    </div>
  );
};
