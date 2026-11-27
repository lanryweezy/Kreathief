import React, { useRef } from 'react';
import { Icons } from '../../constants';
import { IconButton, Divider, CompactInput } from './ToolbarShared';
import { FILTER_PRESETS } from './ToolbarConstants';
import { ImageLayer } from '../../types';
import { Dropdown } from '../Dropdown';
import { useStore } from '../../store/useStore';
import { NavTab } from '../../types';
import { useMagicActions } from '../../hooks/useMagicActions';
import { regenerateSingleLayerAsset } from '../../services/aiDesignDirector';
import { aiModelsService } from '../../services/aiModelsService';
import { explodeImageToEditableLayers, type LayerExplodeMode } from '../../services/hybridLayerExploder';
import { exportLayersToPsd } from '../../services/psdService';
import { exportArtboardToVideo, getSupportedVideoMimeType } from '../../services/videoExportService';
import { prewarmLamaWorker } from '../../services/inpaintService';
import { v4 as uuidv4 } from 'uuid';

interface ImageToolsProps {
  layer: ImageLayer;
  isRemovingBg: boolean;
  isExpanding: boolean;
  isSmartMaskMode: boolean;
  setIsSmartMaskMode: (active: boolean) => void;
  isPro: boolean;
  handleRemoveBackground: () => void;
  handleMagicExpand: () => void;
  onRemix?: (id: string) => void;
  handleUpdateLayer: (changes: any) => void;
  showFilters: boolean;
  setShowFilters: (show: boolean) => void;
  onUpscale?: (id: string) => void;
  onEnhance?: (id: string) => void;
  onRetouch?: (id: string) => void;
  onCrop?: () => void;
  showResize: boolean;
  setShowResize: (show: boolean) => void;
  setIsLassoMode: (active: boolean) => void;
  isLassoMode: boolean;
  refineBrushMode: 'none' | 'erase' | 'restore';
  setRefineBrushMode: (mode: 'none' | 'erase' | 'restore') => void;
  refineBrushSize: number;
  setRefineBrushSize: (size: number) => void;
  doneLasso: () => void;
  cancelLasso: () => void;
  _onVectorize?: (id: string) => void;
}

export const ImageTools = React.memo(
  ({
    layer,
    isRemovingBg,
    isExpanding,
    isSmartMaskMode,
    setIsSmartMaskMode,
    isPro,
    handleRemoveBackground,
    handleMagicExpand,
    onRemix,
    handleUpdateLayer,
    showFilters,
    setShowFilters,
    onUpscale,
    onEnhance,
    onRetouch,
    onCrop,
    showResize,
    setShowResize,
    setIsLassoMode,
    isLassoMode,
    refineBrushMode,
    setRefineBrushMode,
    refineBrushSize,
    setRefineBrushSize,
    doneLasso,
    _onVectorize,
    cancelLasso,
  }: ImageToolsProps) => {
    const filtersButtonRef = useRef<HTMLButtonElement>(null);
    const adjustmentsButtonRef = useRef<HTMLButtonElement>(null);
    const [showAdjustments, setShowAdjustments] = React.useState(false);
    const tintButtonRef = useRef<HTMLButtonElement>(null);
    const [showTint, setShowTint] = React.useState(false);
    const resizeButtonRef = useRef<HTMLButtonElement>(null);
    const mockupButtonRef = useRef<HTMLButtonElement>(null);
    const [showMockupQuickSelect, setShowMockupQuickSelect] = React.useState(false);
    const [showMagicMenu, setShowMagicMenu] = React.useState(false);
    const [magicFillPrompt, setMagicFillPrompt] = React.useState('');
    const [isMagicFilling, setIsMagicFilling] = React.useState(false);
    const magicButtonRef = useRef<HTMLButtonElement>(null);
    const [showCutoutMenu, setShowCutoutMenu] = React.useState(false);
    const [cutoutPrompt, setCutoutPrompt] = React.useState('');
    const [isCuttingOut, setIsCuttingOut] = React.useState(false);
    const cutoutButtonRef = useRef<HTMLButtonElement>(null);
    const [showPatchNodes, setShowPatchNodes] = React.useState(false);
    const [isRerolling, setIsRerolling] = React.useState(false);
    const [isDecomposing, setIsDecomposing] = React.useState(false);
    const [showExplodeMenu, setShowExplodeMenu] = React.useState(false);
    const [explodeLayerCount, setExplodeLayerCount] = React.useState<4 | 6 | 8>(4);
    const explodeButtonRef = useRef<HTMLButtonElement>(null);
    const patchNodesButtonRef = useRef<HTMLButtonElement>(null);
    const setActiveTab = useStore((state) => state.setActiveTab);
    const addToast = useStore((state) => state.addToast);
    const { isProcessing, handleEraseObject, handleMagicExtract } = useMagicActions();

    // Idle pre-warm local LaMa ONNX worker as soon as any image layer is selected (0ms cold start)
    React.useEffect(() => {
      prewarmLamaWorker();
    }, []);

    const handleDecomposeLayers = async (
      mode: LayerExplodeMode = 'full',
      count: number = explodeLayerCount,
      autoAnimate: boolean = false,
      applyActiveBrandKit: boolean = false,
      exportPsd: boolean = false,
      exportVideo: boolean = false,
      multiplyCampaign: boolean = false
    ) => {
      if (isDecomposing || !layer.src) {
        return;
      }
      setShowExplodeMenu(false);
      setIsDecomposing(true);
      try {
        const preStore = useStore.getState();
        const activeBrandKit = applyActiveBrandKit
          ? (preStore.brandKits || []).find((b: any) => b.id === preStore.activeBrandKitId) || preStore.brandKits?.[0]
          : null;

        const result = await explodeImageToEditableLayers(layer, {
          mode,
          numLayers: count,
          trimTransparentBounds: true,
          deduplicateRasterText: true,
          autoAnimate,
          applyBrandKit: activeBrandKit,
        });

        const addedLayers = [...result.objectLayers, ...result.shapeLayers, ...result.textLayers];
        if (result.stats.usedQwen || result.stats.backgroundTextCleaned || addedLayers.length > 0) {
          const store = useStore.getState();
          if (store.beginBatch) {
            store.beginBatch();
          }

          if (result.stats.usedQwen || result.stats.backgroundTextCleaned || result.stats.animated) {
            handleUpdateLayer({
              name: result.backgroundLayer.name,
              src: result.backgroundLayer.src,
              aiProvenance: result.backgroundLayer.aiProvenance,
              ...(result.backgroundLayer.animation ? { animation: result.backgroundLayer.animation } : {}),
            });
          }

          if (addedLayers.length > 0) {
            const activeBoardId = store.activeArtboardId;
            const updatedArtboards = store.artboards.map((board: any) => {
              if (board.id !== activeBoardId) {
                return board;
              }
              const origIdx = board.layers.findIndex((l: any) => l.id === layer.id);
              if (origIdx === -1) {
                return { ...board, layers: [...board.layers, ...addedLayers] };
              }
              const nextLayers = [...board.layers];
              nextLayers.splice(origIdx + 1, 0, ...addedLayers);
              return { ...board, layers: nextLayers };
            });

            // Auto-select the first live TextLayer (or first movable RGBA object) for instant typing/dragging
            const firstInteractiveId = result.textLayers[0]?.id || result.objectLayers[0]?.id;
            useStore.setState({
              artboards: updatedArtboards,
              ...(firstInteractiveId ? { selectedLayerIds: [firstInteractiveId] } : {}),
            } as any);
          }

          if (store.endBatch) {
            store.endBatch();
          }

          const parts: string[] = [];
          if (result.stats.usedQwen) {
            parts.push(`${result.stats.rgbaCount} RGBA layers`);
          }
          if (result.stats.shapeCount > 0) {
            parts.push(`${result.stats.shapeCount} vector shapes`);
          }
          if (result.stats.textCount > 0) {
            parts.push(`${result.stats.textCount} live text layers`);
          }
          const summary = parts.length > 0 ? parts.join(' + ') : 'editable layers';
          const extras: string[] = [];
          if (result.stats.trimmedCount > 0) {
            extras.push(`${result.stats.trimmedCount} auto-trimmed`);
          }
          if (result.stats.backgroundTextCleaned) {
            extras.push('background text erased');
          }
          const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
          addToast?.(`Exploded image into ${summary}${suffix}.`, 'success');

          if (exportPsd) {
            try {
              const activeBoard = store.artboards.find((b: any) => b.id === store.activeArtboardId);
              const psdW = activeBoard?.width || Math.round(layer.width) || 1080;
              const psdH = activeBoard?.height || Math.round(layer.height) || 1080;
              const psdBlob = await exportLayersToPsd(psdW, psdH, result.allLayers);
              const dlUrl = URL.createObjectURL(psdBlob);
              const a = document.createElement('a');
              a.href = dlUrl;
              a.download = `${(layer.name || 'kreathief-layers').replace(/[^a-z0-9-_]/gi, '_')}.psd`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
              addToast?.('Exported multi-layer .PSD file.', 'success');
            } catch {
              addToast?.('Layers exploded on canvas, but .PSD download failed.', 'warning');
            }
          }

          if (exportVideo) {
            try {
              const latestStore = useStore.getState();
              const activeBoard = latestStore.artboards.find((b: any) => b.id === latestStore.activeArtboardId);
              if (activeBoard) {
                addToast?.('Rendering kinetic 4s video from exploded layers...', 'info');
                const videoBlob = await exportArtboardToVideo(activeBoard, {
                  fps: 30,
                  durationSeconds: 4,
                  scale: 1,
                });
                const ext = getSupportedVideoMimeType().includes('mp4') ? 'mp4' : 'webm';
                const dlUrl = URL.createObjectURL(videoBlob);
                const a = document.createElement('a');
                a.href = dlUrl;
                a.download = `${(layer.name || 'kreathief-kinetic').replace(/[^a-z0-9-_]/gi, '_')}.${ext}`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
                addToast?.(`Exported animated kinetic video (.${ext}).`, 'success');
              }
            } catch {
              addToast?.('Layers exploded & animated on canvas, but video recording failed.', 'warning');
            }
          }

          if (multiplyCampaign) {
            useStore.getState().multiplyActiveArtboardCampaign?.();
          }
        } else {
          addToast?.('Could not extract separate layers from this image.', 'error');
        }
      } catch {
        addToast?.('Failed to explode image into editable layers.', 'error');
      } finally {
        setIsDecomposing(false);
      }
    };

    const handleRerollAsset = async () => {
      if (isRerolling) {
        return;
      }
      setIsRerolling(true);
      try {
        const newUrl = await regenerateSingleLayerAsset(layer);
        if (newUrl) {
          handleUpdateLayer({
            src: newUrl,
            aiProvenance: {
              ...layer.aiProvenance,
              source: 'generated',
              prompt: layer.aiProvenance?.prompt || layer.name,
            },
          });
          addToast?.('AI layer asset re-rolled with a fresh variation!', 'success');
        } else {
          addToast?.('Could not generate a new variation right now.', 'error');
        }
      } catch {
        addToast?.('Failed to re-roll AI asset.', 'error');
      } finally {
        setIsRerolling(false);
      }
    };

    const handleApplyMockup = () => {
      // Select the current image layer before opening mockup panel
      useStore.getState().selectLayer(layer.id);
      setActiveTab(NavTab.MOCKUP);
      setShowMockupQuickSelect(false);
    };

    const pillBase =
      'relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap';
    const pillIdle =
      'bg-black/20 border-white/10 text-gray-300 hover:border-white/20 hover:bg-black/30 hover:text-white';
    const pillActive = 'bg-brand-600 border-brand-600 text-white shadow-lg shadow-brand-600/30';

    return (
      <div className="flex items-center gap-2 flex-nowrap">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleRemoveBackground}
            disabled={isRemovingBg}
            title="Remove Background (AI)"
            className={`${pillBase} ${pillIdle} disabled:opacity-50`}
          >
            {isRemovingBg ? (
              <Icons.RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-400" />
            ) : (
              <Icons.Scissors className="w-3.5 h-3.5 text-purple-400" />
            )}
            <span>Remove BG</span>
            {!isPro && <Icons.Lock className="w-2.5 h-2.5 text-amber-400 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => void (useStore.getState() as any).stealAndRemixFromImageLayer?.(layer.id)}
            title="Steal Like an Artist: Extract editable typography & clipping frame into 3 Brand Kit drafts"
            className={`${pillBase} ${pillIdle}`}
          >
            <Icons.Sparkles className="w-3.5 h-3.5 text-brand-400" />
            <span>Brand Remix (3x)</span>
          </button>

          <div className="relative">
            <button
              ref={cutoutButtonRef}
              type="button"
              onClick={() => setShowCutoutMenu(!showCutoutMenu)}
              aria-expanded={showCutoutMenu}
              title="Match an object by description and cut it out as a transparent layer"
              className={`${pillBase} ${showCutoutMenu ? pillActive : pillIdle}`}
            >
              <Icons.Target className={`w-3.5 h-3.5 ${showCutoutMenu ? 'text-white' : 'text-emerald-400'}`} />
              <span>Object Cutout</span>
              <Icons.ChevronDown className="w-3 h-3 opacity-60" />
            </button>
            <Dropdown
              anchorRef={cutoutButtonRef}
              isOpen={showCutoutMenu}
              onClose={() => setShowCutoutMenu(false)}
              align="left"
            >
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!cutoutPrompt.trim() || isCuttingOut) {
                    return;
                  }
                  setIsCuttingOut(true);
                  try {
                    await useStore.getState().cutoutObject(layer.id, cutoutPrompt.trim());
                    setCutoutPrompt('');
                    setShowCutoutMenu(false);
                  } finally {
                    setIsCuttingOut(false);
                  }
                }}
                className="w-64 p-3 bg-surface-dark-3 border border-white/10 rounded-xl shadow-2xl space-y-2"
              >
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">
                  Match & Cut Out Object
                </span>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  Describe the object to extract (e.g. "red sneaker", "sunglasses", "person on the left").
                </p>
                <input
                  type="text"
                  value={cutoutPrompt}
                  onChange={(e) => setCutoutPrompt(e.target.value)}
                  placeholder="Object to match & cut out..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 focus:border-emerald-500 text-xs text-white placeholder-gray-500 outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={!cutoutPrompt.trim() || isCuttingOut}
                  className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold disabled:opacity-40 transition-colors"
                >
                  {isCuttingOut ? 'Cutting out...' : 'Match & Cut Out'}
                </button>
              </form>
            </Dropdown>
          </div>

          <button
            type="button"
            onClick={handleRerollAsset}
            disabled={isRerolling}
            title={
              layer.aiProvenance?.prompt
                ? `Re-Roll AI Layer (${layer.aiProvenance.role || 'asset'}): "${layer.aiProvenance.prompt.slice(0, 60)}"`
                : 'Re-Roll AI Layer Variation'
            }
            className={`${pillBase} ${pillIdle} disabled:opacity-50`}
          >
            <Icons.RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isRerolling ? 'animate-spin' : ''}`} />
            <span>{isRerolling ? 'Re-Rolling...' : 'Re-Roll AI'}</span>
          </button>

          <div className="relative">
            <button
              ref={explodeButtonRef}
              type="button"
              onClick={() => setShowExplodeMenu(!showExplodeMenu)}
              disabled={isDecomposing}
              aria-expanded={showExplodeMenu}
              title="Hybrid Layer Exploder: Qwen-Image-Layered RGBA objects + live editable TextLayers with auto-trimmed bounds"
              className={`${pillBase} ${showExplodeMenu ? pillActive : pillIdle} disabled:opacity-50`}
            >
              {isDecomposing ? (
                <Icons.RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
              ) : (
                <Icons.Layers className="w-3.5 h-3.5 text-cyan-400" />
              )}
              <span>{isDecomposing ? 'Exploding...' : 'Explode Layers'}</span>
            </button>

            <Dropdown
              isOpen={showExplodeMenu}
              onClose={() => setShowExplodeMenu(false)}
              anchorRef={explodeButtonRef}
              className="w-72 p-2.5 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-[11px] font-semibold text-white">Image to Editable Layers</span>
                <div className="flex items-center gap-1">
                  {([4, 6, 8] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setExplodeLayerCount(cnt)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                        explodeLayerCount === cnt
                          ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                          : 'bg-white/5 text-gray-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {cnt}L
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('full', explodeLayerCount)}
                  className="w-full text-left p-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-cyan-100">Full Explode (Objects + Live Text)</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Qwen-Image-Layered ({explodeLayerCount} RGBA) + Vision OCR editable typography + tight auto-trim
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('full', explodeLayerCount, false, true)}
                  className="w-full text-left p-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-amber-100">Explode + Apply Brand Kit</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Restyle extracted fonts & vector buttons into your Brand Kit with WCAG contrast lock
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('full', explodeLayerCount, true)}
                  className="w-full text-left p-2 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-purple-100">Explode + Animate (Kinetic Poster)</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Full explode + staggered motion choreography ready for Reel/Video export
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('full', explodeLayerCount, true, false, false, true)}
                  className="w-full text-left p-2 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 border border-pink-400/30 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-pink-100">Explode + Export Video (MP4/WebM)</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Split, choreograph kinetic motion, and render a 4s video reel in 1 click
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('full', explodeLayerCount, false, false, false, false, true)}
                  className="w-full text-left p-2 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-indigo-100">
                    Explode + Multiply Campaign (6 Formats)
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Turn 1 flat image into IG Carousel, 9:16 Animated Reel, YouTube Thumb & A4 Flyer
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('full', explodeLayerCount, false, false, true)}
                  className="w-full text-left p-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-emerald-100">Explode + Download .PSD</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Split into editable canvas layers and export a multi-layer Photoshop .PSD
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('rgba_only', explodeLayerCount)}
                  className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-gray-100">
                    RGBA Objects Only (Qwen {explodeLayerCount}L)
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Split foreground, midground, and inpainted background. Run again on any layer to split deeper.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('text_only', explodeLayerCount)}
                  className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-gray-100">Grab Editable Text Only</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Extract embedded typography into live editable TextLayers with matched studio fonts
                  </div>
                </button>
              </div>
            </Dropdown>
          </div>

          <div className="relative">
            <button
              ref={magicButtonRef}
              type="button"
              onClick={() => setShowMagicMenu(!showMagicMenu)}
              aria-expanded={showMagicMenu}
              title="Image AI Tools (Upscale, Expand, Generative Fill)"
              className={`${pillBase} ${showMagicMenu ? pillActive : pillIdle}`}
            >
              <Icons.Sparkles className={`w-3.5 h-3.5 ${showMagicMenu ? 'text-white' : 'text-purple-400'}`} />
              <span>Magic AI</span>
              <Icons.ChevronDown className="w-3 h-3 opacity-60" />
            </button>
            <Dropdown
              anchorRef={magicButtonRef}
              isOpen={showMagicMenu}
              onClose={() => setShowMagicMenu(false)}
              align="left"
            >
              <div className="w-64 p-3 bg-surface-dark-3 border border-white/10 rounded-xl shadow-2xl space-y-2.5">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">
                  Image AI Actions
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      useStore.getState().onUpscale(layer.id);
                      setShowMagicMenu(false);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-brand-600/20 border border-white/10 hover:border-brand-500/40 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">Upscale 4x</span>
                    <span className="text-[9px] text-gray-400">Crisp high-res</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      useStore.getState().onMagicExpand(layer.id);
                      setShowMagicMenu(false);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-brand-600/20 border border-white/10 hover:border-brand-500/40 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">AI Expand</span>
                    <span className="text-[9px] text-gray-400">Outpaint edges</span>
                  </button>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!magicFillPrompt.trim() || isMagicFilling) {
                      return;
                    }
                    setIsMagicFilling(true);
                    try {
                      await useStore.getState().onRemix(layer.id, magicFillPrompt.trim());
                      addToast?.('Generative Fill applied', 'success');
                      setMagicFillPrompt('');
                      setShowMagicMenu(false);
                    } catch (err: any) {
                      addToast?.(err?.message || 'Generative Fill failed', 'error');
                    } finally {
                      setIsMagicFilling(false);
                    }
                  }}
                  className="pt-2 border-t border-white/10 space-y-1.5"
                >
                  <input
                    type="text"
                    value={magicFillPrompt}
                    onChange={(e) => setMagicFillPrompt(e.target.value)}
                    placeholder="Generative fill / remix prompt..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 focus:border-brand-500 text-xs text-white placeholder-gray-500 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!magicFillPrompt.trim() || isMagicFilling}
                    className="w-full py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-bold disabled:opacity-40 transition-colors"
                  >
                    {isMagicFilling ? 'Applying...' : 'Apply Generative Fill'}
                  </button>
                </form>
              </div>
            </Dropdown>
          </div>

          <button
            type="button"
            onClick={() => setIsSmartMaskMode(!isSmartMaskMode)}
            aria-pressed={isSmartMaskMode}
            title="Smart Mask (Hover & Click)"
            className={`${pillBase} ${isSmartMaskMode ? pillActive : pillIdle}`}
          >
            <Icons.Target className={`w-3.5 h-3.5 ${isSmartMaskMode ? 'text-white' : 'text-pink-400'}`} />
            <span>Smart Mask</span>
          </button>

          <button
            type="button"
            onClick={() => setIsLassoMode(!isLassoMode)}
            aria-pressed={isLassoMode}
            title="Lasso Cut Out"
            className={`${pillBase} ${isLassoMode ? pillActive : pillIdle}`}
          >
            <Icons.Brush className={`w-3.5 h-3.5 ${isLassoMode ? 'text-white' : 'text-gray-400'}`} />
            <span>Lasso</span>
          </button>

          <button
            type="button"
            onClick={() => setRefineBrushMode(refineBrushMode === 'none' ? 'erase' : 'none')}
            aria-pressed={refineBrushMode !== 'none'}
            title="Manual Cleanup Brush (Erase / Restore parts of image)"
            className={`${pillBase} ${refineBrushMode !== 'none' ? pillActive : pillIdle}`}
          >
            <Icons.Eraser className={`w-3.5 h-3.5 ${refineBrushMode !== 'none' ? 'text-white' : 'text-rose-400'}`} />
            <span>Clean Up</span>
          </button>

          <button
            type="button"
            onClick={() => _onVectorize && _onVectorize(layer.id)}
            title="Vectorize Image (AI)"
            className={`${pillBase} ${pillIdle}`}
          >
            <Icons.Zap className="w-3.5 h-3.5 text-indigo-400" />
            <span>Vectorize</span>
          </button>
        </div>

        {layer.maskPath && (
          <>
            <Divider />
            <div className="flex bg-surface-dark-4 rounded-lg border border-pink-500/50 p-0.5 shadow-lg shadow-pink-900/10 animate-slideIn gap-1">
              <IconButton
                onClick={() => handleEraseObject(layer, layer.maskPath!)}
                loading={isProcessing}
                title="Erase Object (AI)"
                className="px-3"
              >
                <div className="flex items-center gap-1.5">
                  <Icons.Trash2 className="w-4 h-4 text-pink-400" />
                  <span className="text-[10px] font-bold text-white uppercase tracking-wider">Erase</span>
                </div>
              </IconButton>
              <IconButton
                onClick={() => handleMagicExtract(layer, layer.maskPath!)}
                loading={isProcessing}
                title="Magic Extract (Separate Layer)"
                className="px-3"
              >
                <div className="flex items-center gap-1.5">
                  <Icons.Layers className="w-4 h-4 text-pink-400" />
                  <span className="text-[10px] font-bold text-white uppercase tracking-wider">Extract</span>
                </div>
              </IconButton>
            </div>
          </>
        )}

        {layer.inpaintNodes && layer.inpaintNodes.length > 0 && (
          <>
            <Divider />
            <div className="relative">
              <button
                ref={patchNodesButtonRef}
                onClick={() => setShowPatchNodes(!showPatchNodes)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showPatchNodes ? 'bg-brand-600 border-brand-600 text-white shadow-lg shadow-brand-600/30' : 'bg-black/20 border-white/10 text-brand-300 hover:border-white/20 hover:bg-black/30'}`}
              >
                <Icons.Layers className="w-3.5 h-3.5" /> Patches ({layer.inpaintNodes.length})
              </button>
              <Dropdown
                anchorRef={patchNodesButtonRef}
                isOpen={showPatchNodes}
                onClose={() => setShowPatchNodes(false)}
                align="left"
              >
                <div className="w-56 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-3 animate-fadeIn space-y-2 backdrop-blur-xl">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block text-center mb-2">
                    Inpaint Nodes
                  </span>
                  {layer.inpaintNodes.map((node, i) => (
                    <div
                      key={node.id}
                      className="flex items-center justify-between bg-surface-dark-4 border border-white/5 rounded-lg p-2 hover:border-white/10"
                    >
                      <span className="text-[10px] text-gray-300 font-bold truncate flex-1">Patch {i + 1}</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            const newNodes = [...layer.inpaintNodes!];
                            newNodes[i] = { ...node, enabled: !node.enabled };
                            handleUpdateLayer({ inpaintNodes: newNodes });
                          }}
                          className="text-gray-400 hover:text-white"
                          title="Toggle Visibility"
                          aria-pressed={node.enabled}
                        >
                          {node.enabled ? (
                            <Icons.Eye className="w-3.5 h-3.5" />
                          ) : (
                            <Icons.EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => {
                            const newNodes = layer.inpaintNodes!.filter((_, index) => index !== i);
                            handleUpdateLayer({ inpaintNodes: newNodes.length > 0 ? newNodes : undefined });
                          }}
                          className="text-red-400 hover:text-red-300"
                          title="Delete Patch"
                        >
                          <Icons.Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </Dropdown>
            </div>
          </>
        )}

        {(isLassoMode || refineBrushMode !== 'none') && (
          <>
            <Divider />
            <div className="flex bg-surface-dark-4 rounded-lg border-2 border-indigo-500/50 p-0.5 gap-0.5 shadow-lg shadow-indigo-900/20 animate-slideIn">
              <IconButton
                onClick={() => setRefineBrushMode(refineBrushMode === 'erase' ? 'none' : 'erase')}
                active={refineBrushMode === 'erase'}
                title="Erase (Subtraction)"
                className="px-2"
              >
                <div className="relative">
                  <Icons.Eraser className={`w-4 h-4 ${refineBrushMode === 'erase' ? 'text-white' : 'text-red-400'}`} />
                  <div className="absolute -bottom-1 -right-1 bg-red-500 rounded-full border border-surface-dark-3">
                    <Icons.Minus className="w-1.5 h-1.5 text-white" />
                  </div>
                </div>
              </IconButton>
              <IconButton
                onClick={() => setRefineBrushMode(refineBrushMode === 'restore' ? 'none' : 'restore')}
                active={refineBrushMode === 'restore'}
                title="Restore (Addition)"
                className="px-2"
              >
                <div className="relative">
                  <Icons.Brush
                    className={`w-4 h-4 ${refineBrushMode === 'restore' ? 'text-white' : 'text-emerald-400'}`}
                  />
                  <div className="absolute -bottom-1 -right-1 bg-emerald-500 rounded-full border border-surface-dark-3">
                    <Icons.Plus className="w-1.5 h-1.5 text-white" />
                  </div>
                </div>
              </IconButton>
            </div>

            <div className="flex items-center gap-2 px-3 h-8 bg-black/20 rounded-lg border border-white/10 animate-fadeIn">
              <span className="text-[9px] text-gray-500 uppercase font-black">Size</span>
              <input
                type="range"
                min="5"
                max="150"
                value={refineBrushSize}
                aria-label="Refine brush size"
                onChange={(e) => setRefineBrushSize(parseInt(e.target.value))}
                className="w-20 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
              <span className="text-[9px] text-indigo-400 font-mono w-6">{refineBrushSize}</span>
              {refineBrushMode !== 'none' && (
                <button
                  type="button"
                  onClick={() => setRefineBrushMode('none')}
                  className="ml-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold transition-colors"
                >
                  Done
                </button>
              )}
            </div>

            <Divider />

            <div className="flex bg-surface-dark-4 rounded-lg border border-gray-700 p-0.5 gap-0.5 animate-fadeIn">
              <IconButton
                onClick={() => handleUpdateLayer({ rotation: (layer.rotation + 90) % 360 })}
                title="Rotate 90°"
              >
                <Icons.RotateCw className="w-4 h-4 text-blue-400" />
              </IconButton>
              <IconButton
                onClick={() => handleUpdateLayer({ flipX: !layer.flipX })}
                active={layer.flipX}
                title="Flip Horizontal"
              >
                <Icons.FlipHorizontal className="w-4 h-4 text-cyan-400" />
              </IconButton>
              <IconButton
                onClick={() => handleUpdateLayer({ flipY: !layer.flipY })}
                active={layer.flipY}
                title="Flip Vertical"
              >
                <Icons.FlipVertical className="w-4 h-4 text-cyan-400" />
              </IconButton>
            </div>

            <div className="flex bg-surface-dark-4 rounded-lg border border-gray-700 p-0.5 gap-1 animate-fadeIn">
              <button
                onClick={doneLasso}
                className="px-3 h-8 flex items-center gap-1.5 bg-indigo-500 hover:bg-indigo-600 text-white text-[11px] font-bold rounded-md transition-all shadow-sm shadow-indigo-500/20 active:scale-95"
              >
                <Icons.Check className="w-3.5 h-3.5" />
                Done
              </button>
              <button
                onClick={cancelLasso}
                className="px-3 h-8 flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-[11px] font-bold rounded-md transition-all active:scale-95"
              >
                <Icons.X className="w-3.5 h-3.5 text-gray-500" />
                Cancel
              </button>
            </div>
          </>
        )}
        <IconButton
          onClick={handleMagicExpand}
          loading={isExpanding}
          active={isExpanding}
          title="Expand"
          className="relative"
        >
          <Icons.Maximize className="w-4 h-4 text-purple-400" />
          {!isPro && (
            <div className="absolute -top-1 -right-1 bg-amber-500 rounded-full p-0.5">
              <Icons.Lock className="w-2 h-2 text-white" />
            </div>
          )}
        </IconButton>
        <IconButton onClick={() => onRemix && onRemix(layer.id)} title="Remix">
          <Icons.RefreshCw className="w-4 h-4 text-emerald-400" />
        </IconButton>

        <Divider />

        {/* Apply Mockup - Contextual Button */}
        <div className="relative">
          <button
            ref={mockupButtonRef}
            onClick={() => setShowMockupQuickSelect(!showMockupQuickSelect)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border border-white/10 bg-gradient-to-r from-brand-600/20 to-accent/20 text-white hover:border-brand-600 transition-all shadow-lg shadow-purple-900/20"
            title="Apply Mockup"
          >
            <Icons.Image className="w-4 h-4 text-brand-600" />
            <span className="uppercase tracking-wider">Mockup</span>
          </button>
          <Dropdown
            anchorRef={mockupButtonRef}
            isOpen={showMockupQuickSelect}
            onClose={() => setShowMockupQuickSelect(false)}
            align="left"
          >
            <div className="w-64 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-4 animate-fadeIn backdrop-blur-xl">
              <h4 className="text-[11px] font-bold text-white uppercase tracking-widest mb-3 flex items-center gap-2">
                <Icons.Image className="w-4 h-4 text-brand-600" />
                Quick Mockups
              </h4>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {[
                  { id: 'tshirt_flat', name: 'T-Shirt', icon: <Icons.Shirt className="w-4 h-4" /> },
                  { id: 'mug', name: 'Coffee Mug', icon: <Icons.Coffee className="w-4 h-4" /> },
                  { id: 'iphone_mockup', name: 'iPhone', icon: <Icons.Smartphone className="w-4 h-4" /> },
                  { id: 'macbook', name: 'MacBook', icon: <Icons.Monitor className="w-4 h-4" /> },
                  { id: 'tote_bag', name: 'Tote Bag', icon: <Icons.ShoppingBag className="w-4 h-4" /> },
                  { id: 'poster_wall', name: 'Poster', icon: <Icons.FileImage className="w-4 h-4" /> },
                ].map((mockup) => (
                  <button
                    key={mockup.id}
                    onClick={handleApplyMockup}
                    className="p-2 bg-surface-dark-4 hover:bg-brand-600/20 border border-gray-700 hover:border-brand-600 rounded-lg transition-all text-left"
                  >
                    <span className="text-lg block mb-1">{mockup.icon}</span>
                    <span className="text-[9px] font-bold text-gray-300">{mockup.name}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={handleApplyMockup}
                className="w-full py-2 bg-brand-600 hover:bg-brand-700 text-white text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-2"
              >
                <Icons.Grid className="w-3.5 h-3.5" />
                View All 50+ Mockups
              </button>
            </div>
          </Dropdown>
        </div>

        <Divider />

        <IconButton onClick={() => onEnhance?.(layer.id)} title="Auto Enhance">
          <Icons.Sparkles className="w-4 h-4 text-yellow-400" />
        </IconButton>
        <IconButton onClick={() => onUpscale?.(layer.id)} title="Upscale 2x">
          <Icons.TrendingUp className="w-4 h-4 text-cyan-400" />
        </IconButton>
        <IconButton onClick={() => onRetouch?.(layer.id)} title="Face Retouch">
          <Icons.User className="w-4 h-4 text-pink-400" />
        </IconButton>

        <Divider />

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              ref={filtersButtonRef}
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showFilters ? 'bg-brand-600 border-brand-600 text-white shadow-lg shadow-brand-600/30' : 'bg-black/20 border-white/10 text-gray-300 hover:border-white/20 hover:bg-black/30'}`}
            >
              <Icons.Filter className="w-3.5 h-3.5" /> Presets
            </button>
            <Dropdown
              anchorRef={filtersButtonRef}
              isOpen={showFilters}
              onClose={() => setShowFilters(false)}
              align="left"
            >
              <div className="w-80 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-3 animate-fadeIn backdrop-blur-xl max-h-[60vh] overflow-y-auto custom-scrollbar">
                <div className="mb-4">
                  <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 px-1">Standard</h4>
                  <div className="grid grid-cols-3 gap-2">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        onClick={() => {
                          handleUpdateLayer({
                            filters: { ...layer.filters, ...preset.filters, artisticFilter: undefined },
                          });
                        }}
                        className={`aspect-video rounded-lg border flex items-center justify-center text-[10px] transition-all font-bold uppercase tracking-tighter ${
                          !layer.filters?.artisticFilter &&
                          Object.keys(preset.filters || {}).every(
                            (k) => (layer.filters as any)?.[k] === (preset.filters as any)[k]
                          )
                            ? 'border-brand-600 bg-brand-600/10 text-white'
                            : 'border-white/5 hover:border-brand-600 bg-black/20 text-gray-400 hover:text-white'
                        }`}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 px-1">
                    Artistic Effects
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'artistic-watercolor', name: 'Watercolor' },
                      { id: 'artistic-sketch', name: 'Pencil Sketch' },
                      { id: 'artistic-cartoon', name: 'Cartoon / Halftone' },
                      { id: 'artistic-glitch', name: 'Vintage Glitch' },
                    ].map((effect) => (
                      <button
                        key={effect.id}
                        onClick={() => {
                          handleUpdateLayer({ filters: { ...layer.filters, artisticFilter: effect.id } });
                        }}
                        className={`py-3 rounded-lg border flex items-center justify-center text-[11px] transition-all font-bold tracking-tight ${
                          layer.filters?.artisticFilter === effect.id
                            ? 'border-brand-600 bg-brand-600 text-white shadow-lg shadow-brand-600/40'
                            : 'border-white/5 hover:border-brand-600/50 bg-black/20 text-gray-300 hover:text-white hover:bg-brand-600/10'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Icons.Sparkles className="w-3.5 h-3.5" />
                          {effect.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Dropdown>
          </div>

          <div className="relative">
            <button
              ref={adjustmentsButtonRef}
              onClick={() => setShowAdjustments(!showAdjustments)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showAdjustments ? 'bg-brand-600 border-brand-600 text-white shadow-lg shadow-brand-600/30' : 'bg-black/20 border-white/10 text-gray-300 hover:border-white/20 hover:bg-black/30'}`}
            >
              <Icons.Sliders className="w-3.5 h-3.5" /> Adjust
            </button>
            <Dropdown
              anchorRef={adjustmentsButtonRef}
              isOpen={showAdjustments}
              onClose={() => setShowAdjustments(false)}
              align="left"
            >
              <div className="w-64 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-4 animate-fadeIn backdrop-blur-xl flex flex-col gap-4">
                <div className="text-[9px] text-gray-500 text-center uppercase tracking-widest font-bold mb-1">
                  Double-click sliders to reset
                </div>
                {[
                  { label: 'Exposure', prop: 'brightness', min: 0, max: 200 },
                  { label: 'Contrast', prop: 'contrast', min: 0, max: 200 },
                  { label: 'Saturation', prop: 'saturation', min: 0, max: 200 },
                  { label: 'Temperature (Tint)', prop: 'hueRotate', min: -180, max: 180 },
                  { label: 'Warmth (Sepia)', prop: 'sepia', min: 0, max: 100 },
                  { label: 'Grayscale', prop: 'grayscale', min: 0, max: 100 },
                  { label: 'Vignette', prop: 'vignette', min: 0, max: 100 },
                  { label: 'Blur', prop: 'blur', min: 0, max: 20 },
                ].map((adj) => {
                  const defaultValue =
                    adj.prop === 'brightness' || adj.prop === 'contrast' || adj.prop === 'saturation' ? 100 : 0;
                  return (
                    <div key={adj.prop} className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          {adj.label}
                        </label>
                        <span className="text-[10px] font-mono text-brand-400 font-bold bg-brand-900/30 px-1.5 rounded">
                          {(layer.filters as any)?.[adj.prop] ?? defaultValue}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={adj.min}
                        max={adj.max}
                        value={(layer.filters as any)?.[adj.prop] ?? defaultValue}
                        onDoubleClick={() => {
                          handleUpdateLayer({ filters: { ...layer.filters, [adj.prop]: defaultValue } });
                        }}
                        onChange={(e) => {
                          handleUpdateLayer({ filters: { ...layer.filters, [adj.prop]: parseInt(e.target.value) } });
                        }}
                        className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-brand-600 hover:accent-brand-500 transition-all"
                        title="Double-click to reset"
                      />
                    </div>
                  );
                })}
              </div>
            </Dropdown>
          </div>

          {/* Color Tint / Photo Filter */}
          <div className="relative">
            <button
              ref={tintButtonRef}
              onClick={() => setShowTint(!showTint)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
                layer.colorTint?.enabled && layer.colorTint.color
                  ? 'bg-gradient-to-r from-pink-500/20 to-purple-500/20 border-pink-500/40 text-pink-200 shadow-lg shadow-pink-900/20'
                  : showTint
                    ? 'bg-brand-600 border-brand-600 text-white shadow-lg shadow-brand-600/30'
                    : 'bg-black/20 border-white/10 text-gray-300 hover:border-white/20 hover:bg-black/30'
              }`}
              title="Photo Filter / Color Tint"
            >
              <Icons.Palette className="w-3.5 h-3.5 text-pink-400" />
              <span>Tint</span>
              {layer.colorTint?.enabled && layer.colorTint.color && (
                <span
                  className="w-2 h-2 rounded-full border border-white/40 ml-0.5"
                  style={{ backgroundColor: layer.colorTint.color }}
                />
              )}
            </button>
            <Dropdown anchorRef={tintButtonRef} isOpen={showTint} onClose={() => setShowTint(false)} align="left">
              <div className="w-72 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-3.5 animate-fadeIn backdrop-blur-xl flex flex-col gap-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Icons.Palette className="w-4 h-4 text-pink-400" />
                    <span className="text-[11px] font-bold text-white uppercase tracking-wider">
                      Photo Filter / Tint
                    </span>
                  </div>
                  {layer.colorTint?.enabled && (
                    <button
                      onClick={() => handleUpdateLayer({ colorTint: undefined })}
                      className="text-[10px] text-red-400 hover:text-red-300 font-bold px-2 py-0.5 rounded hover:bg-red-500/10 transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Presets */}
                <div>
                  <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1.5">
                    Palette Presets
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { name: 'Rose', color: '#EC4899', blendMode: 'color' },
                      { name: 'Violet', color: '#8B5CF6', blendMode: 'color' },
                      { name: 'Purple', color: '#A855F7', blendMode: 'overlay' },
                      { name: 'Cyan', color: '#06B6D4', blendMode: 'color' },
                      { name: 'Blue', color: '#3B82F6', blendMode: 'color' },
                      { name: 'Teal', color: '#14B8A6', blendMode: 'color' },
                      { name: 'Warm', color: '#F59E0B', blendMode: 'multiply' },
                      { name: 'Noir', color: '#1F2937', blendMode: 'color' },
                    ].map((p) => {
                      const isActive =
                        layer.colorTint?.enabled && layer.colorTint.color.toLowerCase() === p.color.toLowerCase();
                      return (
                        <button
                          key={p.name}
                          onClick={() => {
                            handleUpdateLayer({
                              colorTint: {
                                enabled: true,
                                color: p.color,
                                opacity: layer.colorTint?.opacity ?? 0.5,
                                blendMode: (layer.colorTint?.blendMode as any) || (p.blendMode as any),
                              },
                            });
                          }}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-all ${
                            isActive
                              ? 'border-pink-500 bg-pink-500/20'
                              : 'border-white/5 hover:border-white/20 bg-black/20 hover:bg-black/40'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-full border border-white/20 shadow-inner"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="text-[9px] text-gray-300 font-medium truncate w-full text-center">
                            {p.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Color Picker */}
                <div className="flex items-center justify-between gap-2 bg-black/20 p-2 rounded-lg border border-white/5">
                  <span className="text-[10px] text-gray-300 font-bold uppercase tracking-wider">Custom Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={layer.colorTint?.color || '#EC4899'}
                      onChange={(e) => {
                        handleUpdateLayer({
                          colorTint: {
                            enabled: true,
                            color: e.target.value,
                            opacity: layer.colorTint?.opacity ?? 0.5,
                            blendMode: layer.colorTint?.blendMode || 'color',
                          },
                        });
                      }}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                    <span className="text-[10px] font-mono text-gray-400 uppercase">
                      {layer.colorTint?.color || '#EC4899'}
                    </span>
                  </div>
                </div>

                {/* Blend Mode */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Blend Mode</label>
                    <span className="text-[9px] font-mono text-pink-400 capitalize">
                      {layer.colorTint?.blendMode || 'color'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['color', 'multiply', 'overlay', 'screen', 'soft-light', 'hard-light'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => {
                          handleUpdateLayer({
                            colorTint: {
                              enabled: true,
                              color: layer.colorTint?.color || '#EC4899',
                              opacity: layer.colorTint?.opacity ?? 0.5,
                              blendMode: mode,
                            },
                          });
                        }}
                        className={`px-2 py-1 text-[9px] font-bold rounded border capitalize transition-all ${
                          (layer.colorTint?.blendMode || 'color') === mode
                            ? 'bg-pink-500/20 border-pink-500/60 text-white'
                            : 'bg-black/20 border-white/5 text-gray-400 hover:text-white hover:border-white/10'
                        }`}
                      >
                        {mode.replace('-', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Opacity Slider */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">
                      Intensity / Opacity
                    </label>
                    <span className="text-[9px] font-mono text-pink-400 font-bold bg-pink-900/30 px-1.5 rounded">
                      {Math.round((layer.colorTint?.opacity ?? 0.5) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={Math.round((layer.colorTint?.opacity ?? 0.5) * 100)}
                    onChange={(e) => {
                      handleUpdateLayer({
                        colorTint: {
                          enabled: true,
                          color: layer.colorTint?.color || '#EC4899',
                          opacity: parseInt(e.target.value) / 100,
                          blendMode: layer.colorTint?.blendMode || 'color',
                        },
                      });
                    }}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-pink-500 hover:accent-pink-400 transition-all"
                  />
                </div>
              </div>
            </Dropdown>
          </div>
        </div>
        <Divider />

        <IconButton onClick={onCrop} title="Crop Image">
          <Icons.Crop className="w-4 h-4 text-emerald-400" />
        </IconButton>
        <div className="relative">
          <IconButton
            ref={resizeButtonRef}
            onClick={() => setShowResize(!showResize)}
            active={showResize}
            title="Resize Image"
          >
            <Icons.Maximize className="w-4 h-4 text-blue-400" />
          </IconButton>
          <Dropdown anchorRef={resizeButtonRef} isOpen={showResize} onClose={() => setShowResize(false)} align="left">
            <div className="w-48 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-3 animate-fadeIn space-y-3 backdrop-blur-xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block text-center">
                Dimensions
              </span>
              <div className="flex gap-2 items-center">
                <CompactInput
                  value={layer.width}
                  onChange={(e: any) => {
                    const w = parseInt(e.target.value, 10);
                    if (Number.isFinite(w)) {
                      handleUpdateLayer({ width: w });
                    }
                  }}
                  min={1}
                  width="w-full"
                  label="W"
                />
                <CompactInput
                  value={layer.height}
                  onChange={(e: any) => {
                    const h = parseInt(e.target.value, 10);
                    if (Number.isFinite(h)) {
                      handleUpdateLayer({ height: h });
                    }
                  }}
                  min={1}
                  width="w-full"
                  label="H"
                />
              </div>
              <button
                onClick={() => setShowResize(false)}
                className="w-full py-1.5 bg-brand-600 text-white text-[10px] font-bold rounded-lg"
              >
                Done
              </button>
            </div>
          </Dropdown>
        </div>
      </div>
    );
  }
);

ImageTools.displayName = 'ImageTools';
