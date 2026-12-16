import React, { useRef } from 'react';
import { Icons } from '../../constants';
import { IconButton, Divider, CompactInput } from './ToolbarShared';
import { FILTER_PRESETS } from './ToolbarConstants';
import { BlurMode, ImageLayer } from '../../types';
import { normalizeImageFilters } from '../../utils/blurEngine';
import { parseEditableSvg, updateEditableSvg, extractSvgTextToEditableLayers } from '../../utils/editableSvgElement';
import { Dropdown } from '../Dropdown';
import { useStore } from '../../store/useStore';
import { NavTab } from '../../types';
import { useMagicActions } from '../../hooks/useMagicActions';
import { regenerateSingleLayerAsset } from '../../services/aiDesignDirector';
import { explodeImageToEditableLayers, type LayerExplodeMode } from '../../services/hybridLayerExploder';
import { prewarmLamaWorker } from '../../services/inpaintService';
import { AI_CREDIT_COSTS, formatCreditCost } from '../../config/creditCosts';
import { CollageFxControls } from './CollageFxControls';
import type { ExpandAspectPreset, ExpandAnchor } from '../../utils/outpaintGeometry';
import {
  describeLightDirection,
  harmonizeLayerWithScene,
  RELIGHT_COLOR_PRESETS,
  relightImageWithNB3,
  ROTATE_OBJECT_PRESETS,
  rotateObjectWithNB3,
  type RotateObjectAngleId,
} from '../../services/nb3StudioFxService';
import { AiRetypeControl } from './AiRetypeControl';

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
    const blurButtonRef = useRef<HTMLButtonElement>(null);
    const [showBlurMenu, setShowBlurMenu] = React.useState(false);
    const svgTextButtonRef = useRef<HTMLButtonElement>(null);
    const [showSvgTextMenu, setShowSvgTextMenu] = React.useState(false);
    const svgColorButtonRef = useRef<HTMLButtonElement>(null);
    const [showSvgColorMenu, setShowSvgColorMenu] = React.useState(false);

    const editableSvg = React.useMemo(() => parseEditableSvg(layer.src), [layer.src]);

    React.useEffect(() => {
      const onOpenSvgText = (ev: Event) => {
        const detail = (ev as CustomEvent<{ layerId?: string }>).detail;
        if (detail?.layerId === layer.id && editableSvg.isSvg && editableSvg.textSlots.length > 0) {
          setShowSvgTextMenu(true);
        }
      };
      window.addEventListener('open-svg-text-editor', onOpenSvgText);
      return () => window.removeEventListener('open-svg-text-editor', onOpenSvgText);
    }, [layer.id, editableSvg.isSvg, editableSvg.textSlots.length]);

    const handleConvertSvgTextToLayers = () => {
      const extracted = extractSvgTextToEditableLayers(layer);
      if (!extracted) {
        return;
      }
      const store = useStore.getState();
      store.saveToHistory?.();
      handleUpdateLayer({ src: extracted.cleanedArtworkSrc });
      store.addLayers(extracted.textLayers);
      if (extracted.textLayers[0]) {
        store.setSelectedLayerIds([extracted.textLayers[0].id]);
      }
      setShowSvgTextMenu(false);
      store.addToast?.(
        `Converted ${extracted.textLayers.length} word element(s) into live editable text layers.`,
        'success'
      );
    };
    const tintButtonRef = useRef<HTMLButtonElement>(null);
    const [showTint, setShowTint] = React.useState(false);
    const resizeButtonRef = useRef<HTMLButtonElement>(null);
    const mockupButtonRef = useRef<HTMLButtonElement>(null);
    const [showMockupQuickSelect, setShowMockupQuickSelect] = React.useState(false);
    const [showMagicMenu, setShowMagicMenu] = React.useState(false);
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
    const [explodeProvider, setExplodeProvider] = React.useState<'qwen' | 'nano-banana-3' | 'nb3-svg'>('nb3-svg');
    const explodeButtonRef = useRef<HTMLButtonElement>(null);
    const [showNb3EditMenu, setShowNb3EditMenu] = React.useState(false);
    const [nb3EditPrompt, setNb3EditPrompt] = React.useState('');
    const [nb3HexColor, setNb3HexColor] = React.useState('#D4AF37');
    const [nb3RefImage, setNb3RefImage] = React.useState<string | null>(null);
    const [isNb3Editing, setIsNb3Editing] = React.useState(false);
    const [lassoFillPrompt, setLassoFillPrompt] = React.useState('');
    const nb3EditButtonRef = useRef<HTMLButtonElement>(null);
    const nb3RefInputRef = useRef<HTMLInputElement>(null);
    const patchNodesButtonRef = useRef<HTMLButtonElement>(null);
    const expandButtonRef = useRef<HTMLButtonElement>(null);
    const [showExpandMenu, setShowExpandMenu] = React.useState(false);
    const [expandPreset, setExpandPreset] = React.useState<ExpandAspectPreset>('artboard');
    const [expandAnchor, setExpandAnchor] = React.useState<ExpandAnchor>('center');
    const [expandPrompt, setExpandPrompt] = React.useState('');
    // NB3 Generative Harmonize, AI Relight & AI 3D Rotate Object state
    const [isHarmonizing, setIsHarmonizing] = React.useState(false);
    const relightButtonRef = useRef<HTMLButtonElement>(null);
    const [showRelightMenu, setShowRelightMenu] = React.useState(false);
    const [isRelighting, setIsRelighting] = React.useState(false);
    const [relightX, setRelightX] = React.useState<number>(() => layer.relight?.x ?? 0.22);
    const [relightY, setRelightY] = React.useState<number>(() => layer.relight?.y ?? 0.22);
    const [relightColor, setRelightColor] = React.useState<string>(() => layer.relight?.color ?? '#F59E0B');
    const [relightIntensity, setRelightIntensity] = React.useState<number>(() => layer.relight?.intensity ?? 65);
    const [relightTone, setRelightTone] = React.useState<'neutral' | 'warm' | 'cool' | 'dramatic'>(
      () => layer.relight?.ambientTone ?? 'warm'
    );
    const rotateButtonRef = useRef<HTMLButtonElement>(null);
    const [showRotateMenu, setShowRotateMenu] = React.useState(false);
    const [isRotatingObject, setIsRotatingObject] = React.useState(false);
    const [rotateKeepAlpha, setRotateKeepAlpha] = React.useState(true);
    const setActiveTab = useStore((state) => state.setActiveTab);
    const addToast = useStore((state) => state.addToast);
    const { isProcessing, handleEraseObject, handleMagicExtract, handleGenerativeFill } = useMagicActions();

    // Idle pre-warm local LaMa ONNX worker as soon as any image layer is selected (0ms cold start)
    React.useEffect(() => {
      prewarmLamaWorker();
    }, []);

    const handleNb3SmartEdit = async (instructionRaw?: string) => {
      const instruction = (instructionRaw ?? nb3EditPrompt).trim();
      if (isNb3Editing || !instruction || !layer.src) {
        return;
      }
      setShowNb3EditMenu(false);
      setIsNb3Editing(true);
      addToast('Editing image with AI...', 'info');
      try {
        const [{ aiModelsService }, { persistTemporaryMediaUrl }] = await Promise.all([
          import('../../services/aiModelsService'),
          import('../../services/assetPersistenceService'),
        ]);
        const sources = nb3RefImage ? [layer.src, nb3RefImage] : layer.src;
        const editedUrl = await aiModelsService.editImageWithNB3(sources, instruction);
        if (!editedUrl) {
          throw new Error('AI image edit returned no image');
        }
        const persisted = await persistTemporaryMediaUrl(editedUrl, {
          folder: 'nb3-edits',
        }).catch(() => editedUrl);
        useStore.getState().saveToHistory?.();
        handleUpdateLayer({ src: persisted });
        setNb3EditPrompt('');
        addToast('Applied AI edit.', 'success');
      } catch (err: any) {
        addToast(err?.message || 'AI image edit failed.', 'error');
      } finally {
        setIsNb3Editing(false);
      }
    };

    const handleHarmonizeWithScene = async () => {
      if (isHarmonizing || !layer.src) {
        return;
      }
      setIsHarmonizing(true);
      addToast('Harmonizing subject lighting and shadows to scene...', 'info');
      try {
        const state = useStore.getState();
        const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0] || null;
        const { src, usedBackdropReference } = await harmonizeLayerWithScene(
          layer,
          activeBoard,
          state.canvasBackgroundColor || '#0E1015'
        );
        state.saveToHistory?.();
        handleUpdateLayer({ src });
        addToast(
          usedBackdropReference
            ? 'Harmonized lighting, shadows, and color grade to background scene.'
            : 'Harmonized lighting and color grade to canvas ambient palette.',
          'success'
        );
      } catch (err: any) {
        addToast(err?.message || 'Harmonize failed.', 'error');
      } finally {
        setIsHarmonizing(false);
      }
    };

    const updateLiveRelightPreview = (
      next: Partial<{
        x: number;
        y: number;
        color: string;
        intensity: number;
        ambientTone: 'neutral' | 'warm' | 'cool' | 'dramatic';
        enabled: boolean;
      }>
    ) => {
      const merged = {
        enabled: next.enabled ?? true,
        x: next.x ?? relightX,
        y: next.y ?? relightY,
        color: next.color ?? relightColor,
        intensity: next.intensity ?? relightIntensity,
        ambientTone: next.ambientTone ?? relightTone,
      };
      if (next.x !== undefined) {
        setRelightX(next.x);
      }
      if (next.y !== undefined) {
        setRelightY(next.y);
      }
      if (next.color !== undefined) {
        setRelightColor(next.color);
      }
      if (next.intensity !== undefined) {
        setRelightIntensity(next.intensity);
      }
      if (next.ambientTone !== undefined) {
        setRelightTone(next.ambientTone);
      }
      handleUpdateLayer({ relight: merged });
    };

    const handleApplyPhysicalRelight = async () => {
      if (isRelighting || !layer.src) {
        return;
      }
      setShowRelightMenu(false);
      setIsRelighting(true);
      addToast('Applying AI studio relighting...', 'info');
      try {
        const relitUrl = await relightImageWithNB3(layer.src, {
          enabled: true,
          x: relightX,
          y: relightY,
          color: relightColor,
          intensity: relightIntensity,
          ambientTone: relightTone,
        });
        useStore.getState().saveToHistory?.();
        handleUpdateLayer({ src: relitUrl, relight: undefined });
        addToast('Applied AI studio relighting.', 'success');
      } catch (err: any) {
        addToast(err?.message || 'AI Relight failed.', 'error');
      } finally {
        setIsRelighting(false);
      }
    };

    const handleRotateObjectAngle = async (angleId: RotateObjectAngleId) => {
      if (isRotatingObject || !layer.src) {
        return;
      }
      setShowRotateMenu(false);
      setIsRotatingObject(true);
      const preset = ROTATE_OBJECT_PRESETS.find((p) => p.id === angleId);
      addToast(`Turning subject to ${preset?.label || angleId}...`, 'info');
      try {
        const rotatedUrl = await rotateObjectWithNB3(layer.src, angleId, {
          preserveTransparency: rotateKeepAlpha,
        });
        useStore.getState().saveToHistory?.();
        handleUpdateLayer({ src: rotatedUrl });
        addToast(`Rotated object to ${preset?.label || angleId}.`, 'success');
      } catch (err: any) {
        addToast(err?.message || 'AI Rotate Object failed.', 'error');
      } finally {
        setIsRotatingObject(false);
      }
    };

    const handleNb3RefFile = (file: File) => {
      if (!file.type.startsWith('image/')) {
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        if (typeof e.target?.result === 'string') {
          setNb3RefImage(e.target.result);
        }
      };
      reader.readAsDataURL(file);
    };

    const handleDecomposeLayers = async (mode: LayerExplodeMode = 'full', count: number = explodeLayerCount) => {
      if (isDecomposing || !layer.src) {
        return;
      }
      if (explodeProvider === 'nb3-svg') {
        await handleExplodeViaLayeredSvg();
        return;
      }
      setShowExplodeMenu(false);
      setIsDecomposing(true);
      try {
        const result = await explodeImageToEditableLayers(layer, {
          mode,
          decomposeProvider: explodeProvider,
          numLayers: count,
          trimTransparentBounds: true,
          deduplicateRasterText: true,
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
          useStore.getState().emitPostExplodeA2UISurface?.(result, layer.name || 'Image', true);
        } else {
          addToast?.('Could not extract separate layers from this image.', 'error');
        }
      } catch {
        addToast?.('Failed to explode image into editable layers.', 'error');
      } finally {
        setIsDecomposing(false);
      }
    };

    const handleExplodeViaLayeredSvg = async () => {
      setShowExplodeMenu(false);
      setIsDecomposing(true);
      try {
        const [{ aiModelsService }, { svgToCreativeIR, projectIRToArtboard }] = await Promise.all([
          import('../../services/aiModelsService'),
          import('../../services/creativeIrService'),
        ]);
        const svg = await aiModelsService.generateLayeredSvgWithNB3(layer.src);
        const bundle = svgToCreativeIR(svg, Math.round(layer.width), Math.round(layer.height), {
          artboardId: useStore.getState().activeArtboardId,
          modelId: 'nano-banana-3-svg',
        });
        const projected = projectIRToArtboard(bundle.ir);
        if (projected.layers.length === 0) {
          addToast?.('AI layer decomposition returned no editable vector layers.', 'error');
          return;
        }
        // Compiled coordinates are local to the source image; shift them onto the artboard.
        const placed = projected.layers.map((l) => ({ ...l, x: l.x + layer.x, y: l.y + layer.y }));
        const store = useStore.getState();
        store.beginBatch?.();
        const activeBoardId = store.activeArtboardId;
        const updatedArtboards = store.artboards.map((board: any) => {
          if (board.id !== activeBoardId) {
            return board;
          }
          const origIdx = board.layers.findIndex((l: any) => l.id === layer.id);
          const nextLayers = [...board.layers];
          if (origIdx === -1) {
            nextLayers.push(...placed);
          } else {
            // Hide (not delete) the flat source so the user can compare or restore it.
            nextLayers[origIdx] = { ...nextLayers[origIdx], visible: false };
            nextLayers.splice(origIdx + 1, 0, ...placed);
          }
          return { ...board, layers: nextLayers };
        });
        const firstText = placed.find((l) => l.type === 'text');
        useStore.setState({
          artboards: updatedArtboards,
          ...(firstText ? { selectedLayerIds: [firstText.id] } : {}),
        } as any);
        store.endBatch?.();
        const { textCount, shapeCount, imageCount, groupCount, wcagHealedCount } = bundle.metadata.metrics;
        const healed = wcagHealedCount > 0 ? `, ${wcagHealedCount} contrast-fixed` : '';
        const grpLabel = groupCount > 0 ? `, ${groupCount} groups` : '';
        addToast?.(
          `Rebuilt as layered SVG: ${textCount} live text, ${shapeCount} vector shapes, ${imageCount} image plates${grpLabel}${healed}.`,
          'success'
        );
      } catch (err) {
        addToast?.(
          err instanceof Error && err.message ? `Layered SVG failed: ${err.message}` : 'Layered SVG failed.',
          'error'
        );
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
      'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06] hover:text-white';
    const pillActive = 'bg-[#FAFAFA] border-white text-[#0A0A0C] shadow-sm';

    return (
      <div className="flex items-center gap-2 flex-nowrap">
        <div className="flex items-center gap-1.5">
          {editableSvg.isSvg && editableSvg.textSlots.length > 0 && (
            <div className="relative">
              <button
                ref={svgTextButtonRef}
                type="button"
                data-testid="svg-edit-text-btn"
                onClick={() => {
                  setShowSvgTextMenu((prev) => !prev);
                  setShowSvgColorMenu(false);
                }}
                title="Edit words and text colors inside this SVG element, or convert them into independent text layers"
                className={`${pillBase} ${showSvgTextMenu ? pillActive : 'bg-white text-[#0A0A0C] border-white hover:bg-zinc-200 shadow-sm'}`}
              >
                <Icons.Type className="w-3.5 h-3.5" />
                <span>Edit Text ({editableSvg.textSlots.length})</span>
              </button>
              <Dropdown
                anchorRef={svgTextButtonRef}
                isOpen={showSvgTextMenu}
                onClose={() => setShowSvgTextMenu(false)}
                align="left"
              >
                <div className="w-80 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3.5 animate-fadeIn backdrop-blur-xl space-y-3 max-h-[65vh] overflow-y-auto custom-scrollbar">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <div>
                      <span className="text-[11px] font-bold text-white uppercase tracking-wider block">
                        Edit Element Text
                      </span>
                      <span className="text-[9px] text-zinc-400">
                        Edit words &amp; colors directly or split into live text layers
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {editableSvg.textSlots.map((slot) => (
                      <div key={slot.index} className="space-y-1">
                        <div className="flex items-center justify-between text-[9px] text-zinc-400 font-bold uppercase tracking-wider">
                          <span>
                            Word {slot.index + 1}
                            {slot.isTextPath ? ' (Curved)' : ''}
                          </span>
                          <span className="font-mono text-zinc-500">{slot.fill.toUpperCase()}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            data-testid={`svg-text-slot-input-${slot.index}`}
                            value={slot.text}
                            onChange={(e) => {
                              const nextSrc = updateEditableSvg(layer.src, {
                                textUpdates: { [slot.index]: e.target.value },
                              });
                              handleUpdateLayer({ src: nextSrc });
                            }}
                            className="flex-1 min-w-0 bg-black/40 border border-white/15 focus:border-white/40 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                          />
                          <input
                            type="color"
                            aria-label={`Color for word ${slot.index + 1}`}
                            data-testid={`svg-text-slot-color-${slot.index}`}
                            value={slot.fill}
                            onChange={(e) => {
                              const nextSrc = updateEditableSvg(layer.src, {
                                textColorUpdates: { [slot.index]: e.target.value },
                              });
                              handleUpdateLayer({ src: nextSrc });
                            }}
                            className="w-8 h-8 rounded-lg border border-white/20 bg-transparent cursor-pointer shrink-0"
                            title="Change word color"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    <button
                      type="button"
                      data-testid="convert-svg-text-to-layers-btn"
                      onClick={handleConvertSvgTextToLayers}
                      className="w-full py-2 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Icons.Layers className="w-3.5 h-3.5" />
                      <span>Convert to Live Text Layers</span>
                    </button>
                  </div>
                </div>
              </Dropdown>
            </div>
          )}

          {editableSvg.isSvg && editableSvg.paletteColors.length > 0 && (
            <div className="relative">
              <button
                ref={svgColorButtonRef}
                type="button"
                data-testid="svg-edit-colors-btn"
                onClick={() => {
                  setShowSvgColorMenu((prev) => !prev);
                  setShowSvgTextMenu(false);
                }}
                title="Recolor any vector fill or stroke inside this SVG element"
                className={`${pillBase} ${showSvgColorMenu ? pillActive : pillIdle}`}
              >
                <span className="flex items-center -space-x-1">
                  {editableSvg.paletteColors.slice(0, 3).map((hex) => (
                    <span
                      key={hex}
                      className="w-2.5 h-2.5 rounded-full border border-black/50"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <span>Edit Colors</span>
              </button>
              <Dropdown
                anchorRef={svgColorButtonRef}
                isOpen={showSvgColorMenu}
                onClose={() => setShowSvgColorMenu(false)}
                align="left"
              >
                <div className="w-64 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3.5 animate-fadeIn backdrop-blur-xl space-y-2.5">
                  <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider block">
                    Element Vector Colors
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {editableSvg.paletteColors.map((hex, idx) => (
                      <label
                        key={`${hex}-${idx}`}
                        className="flex items-center gap-2 p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer transition-colors"
                      >
                        <input
                          type="color"
                          aria-label={`Replace element color ${hex}`}
                          value={hex}
                          onChange={(e) => {
                            const nextSrc = updateEditableSvg(layer.src, {
                              colorReplacements: { [hex]: e.target.value },
                            });
                            handleUpdateLayer({ src: nextSrc });
                          }}
                          className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer shrink-0"
                        />
                        <span className="text-[10px] font-mono text-zinc-200 uppercase truncate">{hex}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </Dropdown>
            </div>
          )}

          <button
            type="button"
            onClick={handleRemoveBackground}
            disabled={isRemovingBg}
            title="Remove Background (AI)"
            className={`${pillBase} ${pillIdle} disabled:opacity-50`}
          >
            {isRemovingBg ? (
              <Icons.RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-200" />
            ) : (
              <Icons.Scissors className="w-3.5 h-3.5 text-zinc-300" />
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
            <Icons.Sparkles className="w-3.5 h-3.5 text-zinc-200" />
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
              <Icons.Target className={`w-3.5 h-3.5 ${showCutoutMenu ? 'text-[#0A0A0C]' : 'text-zinc-300'}`} />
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
                className="w-64 p-3 bg-[#101013] border border-white/10 rounded-xl shadow-2xl space-y-2"
              >
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">
                  Match & Cut Out Object
                </span>
                <p className="text-[10px] text-zinc-400 leading-relaxed">
                  Describe the object to extract (e.g. "red sneaker", "sunglasses", "person on the left").
                </p>
                <input
                  type="text"
                  value={cutoutPrompt}
                  onChange={(e) => setCutoutPrompt(e.target.value)}
                  placeholder="Object to match & cut out..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 focus:border-white/40 text-xs text-white placeholder-zinc-500 outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={!cutoutPrompt.trim() || isCuttingOut}
                  className="w-full py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold disabled:opacity-40 transition-colors"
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
            <Icons.RefreshCw className={`w-3.5 h-3.5 text-zinc-300 ${isRerolling ? 'animate-spin' : ''}`} />
            <span>{isRerolling ? 'Re-Rolling...' : 'Re-Roll AI'}</span>
          </button>

          <div className="relative">
            <button
              ref={explodeButtonRef}
              type="button"
              onClick={() => setShowExplodeMenu(!showExplodeMenu)}
              disabled={isDecomposing}
              aria-expanded={showExplodeMenu}
              title="AI Layer Exploder: split flat images into movable transparent cutouts, vectors, and live editable text layers"
              className={`${pillBase} ${showExplodeMenu ? pillActive : pillIdle} disabled:opacity-50`}
            >
              {isDecomposing ? (
                <Icons.RefreshCw className="w-3.5 h-3.5 text-zinc-200 animate-spin" />
              ) : (
                <Icons.Layers className={`w-3.5 h-3.5 ${showExplodeMenu ? 'text-[#0A0A0C]' : 'text-zinc-200'}`} />
              )}
              <span>{isDecomposing ? 'Exploding...' : 'Explode Layers'}</span>
              <span
                data-testid="credit-cost-badge"
                aria-hidden="true"
                className={`ml-1 px-1.5 py-0.5 rounded text-[9px] font-mono ${
                  showExplodeMenu ? 'bg-black/15 text-[#0A0A0C]' : 'bg-white/10 border border-white/15 text-zinc-200'
                }`}
              >
                {formatCreditCost(AI_CREDIT_COSTS.explodeFull)}
              </span>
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
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] border border-white'
                          : 'bg-white/5 text-zinc-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {cnt}L
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-1.5 text-[10px]">
                <span className="text-zinc-400">Split Mode</span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'qwen', label: 'Photo' },
                      { id: 'nano-banana-3', label: 'Studio Cutout' },
                      { id: 'nb3-svg', label: 'Vectors' },
                    ] as const
                  ).map((eng) => (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => setExplodeProvider(eng.id)}
                      className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
                        explodeProvider === eng.id
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] border border-white'
                          : 'bg-white/5 text-zinc-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {eng.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('full', explodeLayerCount)}
                  className="w-full text-left p-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-white">Explode Objects + Live Text</span>
                    <span
                      data-testid="credit-cost-badge"
                      aria-hidden="true"
                      className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] font-mono text-zinc-200"
                    >
                      {formatCreditCost(AI_CREDIT_COSTS.explodeFull)}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    Split {explodeLayerCount} RGBA objects + editable typography, then reveal tailored studio actions
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('text_only', explodeLayerCount)}
                  className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-100">Grab Editable Text Only</span>
                    <span
                      data-testid="credit-cost-badge"
                      aria-hidden="true"
                      className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] font-mono text-zinc-300"
                    >
                      {formatCreditCost(AI_CREDIT_COSTS.explodeTextOnly)}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    Extract embedded typography into live editable TextLayers with matched studio fonts
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecomposeLayers('rgba_only', explodeLayerCount)}
                  className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-100">
                      Split Visual Layers (
                      {explodeProvider === 'nano-banana-3'
                        ? 'Studio'
                        : explodeProvider === 'nb3-svg'
                          ? 'Vector'
                          : 'Photo'}{' '}
                      {explodeLayerCount}L)
                    </span>
                    <span
                      data-testid="credit-cost-badge"
                      aria-hidden="true"
                      className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] font-mono text-zinc-300"
                    >
                      {formatCreditCost(AI_CREDIT_COSTS.explodeRgbaOnly)}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    Split foreground, midground, and inpainted background. Run again on any layer to split deeper.
                  </div>
                </button>
              </div>
            </Dropdown>
          </div>

          <div className="relative">
            <button
              ref={nb3EditButtonRef}
              type="button"
              data-testid="image-nb3-edit-btn"
              onClick={() => setShowNb3EditMenu((prev) => !prev)}
              disabled={isNb3Editing}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                showNb3EditMenu
                  ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                  : 'bg-white/[0.06] hover:bg-white/12 text-zinc-100 border-white/15'
              } disabled:opacity-50`}
              title="Prompt-driven AI color, lighting, and scene editing"
            >
              <Icons.Sparkles className="w-3.5 h-3.5" />
              <span>{isNb3Editing ? 'Editing...' : 'AI Edit'}</span>
            </button>
            <Dropdown
              isOpen={showNb3EditMenu}
              onClose={() => setShowNb3EditMenu(false)}
              anchorRef={nb3EditButtonRef}
              className="w-80 p-3 bg-[#101013] border border-white/15 rounded-xl shadow-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                <span>AI Studio Edit</span>
                <span className="font-mono text-zinc-500">Multi-Ref &amp; Hex</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Studio Relight',
                    prompt:
                      'Relight with crisp editorial studio key light and soft rim highlight, preserve exact subject and labels',
                  },
                  {
                    label: 'Swap Backdrop',
                    prompt:
                      'Place subject on a minimal dark obsidian studio seamless backdrop with realistic soft contact shadow, preserve exact subject and packaging labels',
                  },
                  {
                    label: 'Warm Luxury',
                    prompt:
                      'Color grade to warm champagne gold editorial studio lighting while preserving product label fidelity',
                  },
                  {
                    label: 'Remove Clutter',
                    prompt:
                      'Remove background distractions and dust spots cleanly while keeping the hero subject untouched',
                  },
                  {
                    label: 'Edit Text in Photo',
                    presetInput:
                      'Replace the text "..." in the image with "..." in matching font, lighting, and perspective',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      if ('presetInput' in chip && chip.presetInput) {
                        setNb3EditPrompt(chip.presetInput);
                      } else if ('prompt' in chip && chip.prompt) {
                        void handleNb3SmartEdit(chip.prompt);
                      }
                    }}
                    className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/12 border border-white/10 text-[10px] font-medium text-zinc-200 hover:text-white transition-colors"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={nb3HexColor}
                    onChange={(e) => setNb3HexColor(e.target.value.toUpperCase())}
                    aria-label="Pick exact hex color for AI edit"
                    className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setNb3EditPrompt(
                        `Recolor the main subject/garment to exact hex ${nb3HexColor} while preserving realistic texture, shadows, and logos`
                      )
                    }
                    className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/12 border border-white/10 text-[10px] font-mono text-zinc-200 hover:text-white transition-colors"
                    title="Insert hex-exact recolor instruction"
                  >
                    Hex {nb3HexColor}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={nb3RefInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        handleNb3RefFile(f);
                      }
                      e.target.value = '';
                    }}
                  />
                  {nb3RefImage ? (
                    <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/10 border border-white/20">
                      <img src={nb3RefImage} alt="Style ref" className="w-4 h-4 rounded object-cover" />
                      <span className="text-[9px] text-zinc-200 font-semibold">Ref</span>
                      <button
                        type="button"
                        onClick={() => setNb3RefImage(null)}
                        aria-label="Remove reference image"
                        className="text-zinc-400 hover:text-white text-[10px] px-0.5"
                      >
                        x
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => nb3RefInputRef.current?.click()}
                      className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/12 border border-white/10 text-[10px] font-medium text-zinc-300 hover:text-white transition-colors"
                      title="Attach a 2nd image for AI lighting, material, or style transfer"
                    >
                      + Style Ref
                    </button>
                  )}
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleNb3SmartEdit();
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={nb3EditPrompt}
                  onChange={(e) => setNb3EditPrompt(e.target.value)}
                  placeholder={
                    nb3RefImage
                      ? 'Transfer lighting/material from reference image...'
                      : 'e.g. Recolor jacket to #D4AF37 or edit text...'
                  }
                  className="flex-1 min-w-0 bg-[#0A0A0C] border border-white/15 focus:border-white/35 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!nb3EditPrompt.trim() || isNb3Editing}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white disabled:opacity-35 text-[#0A0A0C] text-[10px] font-bold transition-colors shrink-0"
                >
                  Apply
                </button>
              </form>
            </Dropdown>
          </div>

          {/* 1-Click Generative Harmonize (NB3 Scene Match) */}
          <button
            type="button"
            data-testid="image-harmonize-btn"
            onClick={() => void handleHarmonizeWithScene()}
            disabled={isHarmonizing}
            className="px-2 py-1.5 rounded-lg text-[11px] font-semibold border border-white/15 bg-white/[0.06] hover:bg-white/12 text-zinc-100 transition-all flex items-center gap-1.5 disabled:opacity-50"
            title="Generative Harmonize: Match lighting, rim highlights, shadows, and color grade to the background scene"
          >
            <Icons.Wand className="w-3.5 h-3.5" />
            <span>{isHarmonizing ? 'Matching...' : 'Harmonize'}</span>
          </button>

          {/* Interactive AI Relight (Draggable 2D Light Source + Color + Intensity + NB3 Physical Relight) */}
          <div className="relative">
            <button
              ref={relightButtonRef}
              type="button"
              data-testid="image-relight-btn"
              onClick={() => {
                setShowRelightMenu((prev) => !prev);
                setShowRotateMenu(false);
                setShowNb3EditMenu(false);
              }}
              disabled={isRelighting}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                showRelightMenu || layer.relight?.enabled
                  ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                  : 'bg-white/[0.06] hover:bg-white/12 text-zinc-100 border-white/15'
              } disabled:opacity-50`}
              title="AI Relight: Drag light direction, choose color tint and intensity, and apply realistic studio relighting"
            >
              <Icons.Sun className="w-3.5 h-3.5" />
              <span>{isRelighting ? 'Relighting...' : 'Relight'}</span>
            </button>
            <Dropdown
              isOpen={showRelightMenu}
              onClose={() => setShowRelightMenu(false)}
              anchorRef={relightButtonRef}
              className="w-72 p-3 bg-[#101013] border border-white/15 rounded-xl shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                <span>AI Relight Studio</span>
                {layer.relight?.enabled && (
                  <button
                    type="button"
                    onClick={() => handleUpdateLayer({ relight: undefined })}
                    className="text-zinc-400 hover:text-white underline underline-offset-2 normal-case font-medium"
                  >
                    Clear Preview
                  </button>
                )}
              </div>

              {/* Interactive 2D Draggable Light Position Pad */}
              <div className="space-y-1">
                <div
                  data-testid="relight-pad"
                  role="slider"
                  tabIndex={0}
                  aria-label="Light source position pad"
                  aria-valuetext={describeLightDirection(relightX, relightY)}
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const updateFromEvent = (ev: PointerEvent | React.PointerEvent) => {
                      const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
                      const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
                      updateLiveRelightPreview({ x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)), enabled: true });
                    };
                    updateFromEvent(e);
                    const onMove = (ev: PointerEvent) => updateFromEvent(ev);
                    const onUp = () => {
                      window.removeEventListener('pointermove', onMove);
                      window.removeEventListener('pointerup', onUp);
                    };
                    window.addEventListener('pointermove', onMove);
                    window.addEventListener('pointerup', onUp);
                  }}
                  className="relative w-full h-28 rounded-xl border border-white/15 bg-[#09090c] overflow-hidden cursor-crosshair select-none"
                  style={{
                    backgroundImage: `radial-gradient(circle at ${Math.round(relightX * 100)}% ${Math.round(relightY * 100)}%, ${relightColor}66 0%, transparent 70%)`,
                  }}
                >
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-15">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/20" />
                    ))}
                  </div>
                  <div
                    className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_16px_rgba(255,255,255,0.8)] pointer-events-none"
                    style={{
                      left: `${Math.round(relightX * 100)}%`,
                      top: `${Math.round(relightY * 100)}%`,
                      backgroundColor: relightColor,
                    }}
                  />
                </div>
                <p className="text-[10px] text-zinc-400 truncate">{describeLightDirection(relightX, relightY)}</p>
              </div>

              {/* Color Swatches + Custom Color */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  {RELIGHT_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        updateLiveRelightPreview({ color: preset.color, ambientTone: preset.tone, enabled: true })
                      }
                      className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                        relightColor.toUpperCase() === preset.color.toUpperCase()
                          ? 'border-white scale-110'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: preset.color }}
                      title={preset.label}
                      aria-label={preset.label}
                    />
                  ))}
                </div>
                <input
                  type="color"
                  value={relightColor}
                  onChange={(e) => updateLiveRelightPreview({ color: e.target.value.toUpperCase(), enabled: true })}
                  aria-label="Custom relight color"
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </div>

              {/* Intensity Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-zinc-400 font-medium">Light Intensity</span>
                  <span className="font-mono text-zinc-200">{relightIntensity}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Relight intensity"
                  min={15}
                  max={100}
                  value={relightIntensity}
                  onChange={(e) => updateLiveRelightPreview({ intensity: Number(e.target.value), enabled: true })}
                  className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>

              <button
                type="button"
                data-testid="apply-nb3-relight-btn"
                onClick={() => void handleApplyPhysicalRelight()}
                disabled={isRelighting}
                className="w-full py-2 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold transition-colors disabled:opacity-40"
              >
                {isRelighting ? 'Relighting...' : 'Apply AI Relight'}
              </button>
            </Dropdown>
          </div>

          {/* True 3D Angle Turn (AI Rotate Object via NB3) */}
          <div className="relative">
            <button
              ref={rotateButtonRef}
              type="button"
              data-testid="image-rotate-object-btn"
              onClick={() => {
                setShowRotateMenu((prev) => !prev);
                setShowRelightMenu(false);
                setShowNb3EditMenu(false);
              }}
              disabled={isRotatingObject}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                showRotateMenu
                  ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                  : 'bg-white/[0.06] hover:bg-white/12 text-zinc-100 border-white/15'
              } disabled:opacity-50`}
              title="AI 3D Turn: Rotate product or subject to a new 3D camera angle"
            >
              <Icons.RotateCw className="w-3.5 h-3.5" />
              <span>{isRotatingObject ? 'Turning...' : '3D Turn'}</span>
            </button>
            <Dropdown
              isOpen={showRotateMenu}
              onClose={() => setShowRotateMenu(false)}
              anchorRef={rotateButtonRef}
              className="w-64 p-3 bg-[#101013] border border-white/15 rounded-xl shadow-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                <span>AI 3D Turn</span>
                <span className="font-mono text-zinc-500">True 3D</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ROTATE_OBJECT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => void handleRotateObjectAngle(preset.id)}
                    disabled={isRotatingObject}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 border border-white/10 text-[10px] font-semibold text-zinc-200 hover:text-white transition-colors text-left truncate disabled:opacity-40"
                    title={preset.label}
                  >
                    {preset.shortLabel}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between pt-1.5 border-t border-white/10 text-[10px] text-zinc-300 cursor-pointer">
                <span>Keep Transparent Cutout</span>
                <input
                  type="checkbox"
                  checked={rotateKeepAlpha}
                  onChange={(e) => setRotateKeepAlpha(e.target.checked)}
                  className="w-3.5 h-3.5 accent-white rounded cursor-pointer"
                />
              </label>
            </Dropdown>
          </div>

          <AiRetypeControl layer={layer} onUpdateImageSrc={(newSrc) => handleUpdateLayer({ src: newSrc })} />

          <div className="relative">
            <button
              ref={magicButtonRef}
              type="button"
              onClick={() => setShowMagicMenu(!showMagicMenu)}
              aria-expanded={showMagicMenu}
              title="Image AI Tools (Upscale, Expand, Edit with Agent)"
              className={`${pillBase} ${showMagicMenu ? pillActive : pillIdle}`}
            >
              <Icons.Sparkles className={`w-3.5 h-3.5 ${showMagicMenu ? 'text-[#0A0A0C]' : 'text-zinc-200'}`} />
              <span>Magic AI</span>
              <Icons.ChevronDown className="w-3 h-3 opacity-60" />
            </button>
            <Dropdown
              anchorRef={magicButtonRef}
              isOpen={showMagicMenu}
              onClose={() => setShowMagicMenu(false)}
              align="left"
            >
              <div className="w-64 p-3 bg-[#101013] border border-white/10 rounded-xl shadow-2xl space-y-2.5">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">
                  Image AI Actions
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMagicMenu(false);
                      setShowNb3EditMenu(true);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">AI Edit</span>
                    <span className="text-[9px] text-zinc-400">Prompt &amp; hex recolor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMagicMenu(false);
                      void handleHarmonizeWithScene();
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">Harmonize</span>
                    <span className="text-[9px] text-zinc-400">Match scene light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMagicMenu(false);
                      setShowRelightMenu(true);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">AI Relight</span>
                    <span className="text-[9px] text-zinc-400">2D light direction</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMagicMenu(false);
                      setShowRotateMenu(true);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">3D Turn</span>
                    <span className="text-[9px] text-zinc-400">Rotate camera angle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      useStore.getState().onUpscale(layer.id);
                      setShowMagicMenu(false);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">Upscale 4x</span>
                    <span className="text-[9px] text-zinc-400">Crisp high-res</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMagicMenu(false);
                      setShowExpandMenu(true);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 text-left transition-all"
                  >
                    <span className="text-[11px] font-bold text-white block">AI Expand</span>
                    <span className="text-[9px] text-zinc-400">Pick ratio &amp; outpaint</span>
                  </button>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab(NavTab.ASSISTANT);
                      setShowMagicMenu(false);
                    }}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Icons.Sparkles className="w-3.5 h-3.5" />
                    <span>Edit or Remix with Agent</span>
                  </button>
                </div>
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
            <Icons.Target className={`w-3.5 h-3.5 ${isSmartMaskMode ? 'text-[#0A0A0C]' : 'text-zinc-300'}`} />
            <span>Smart Mask</span>
          </button>

          <button
            type="button"
            onClick={() => setIsLassoMode(!isLassoMode)}
            aria-pressed={isLassoMode}
            title="Lasso Cut Out"
            className={`${pillBase} ${isLassoMode ? pillActive : pillIdle}`}
          >
            <Icons.Brush className={`w-3.5 h-3.5 ${isLassoMode ? 'text-[#0A0A0C]' : 'text-zinc-400'}`} />
            <span>Lasso</span>
          </button>

          <button
            type="button"
            onClick={() => setRefineBrushMode(refineBrushMode === 'none' ? 'erase' : 'none')}
            aria-pressed={refineBrushMode !== 'none'}
            title="Manual Cleanup Brush (Erase / Restore parts of image)"
            className={`${pillBase} ${refineBrushMode !== 'none' ? pillActive : pillIdle}`}
          >
            <Icons.Eraser
              className={`w-3.5 h-3.5 ${refineBrushMode !== 'none' ? 'text-[#0A0A0C]' : 'text-zinc-300'}`}
            />
            <span>Clean Up</span>
          </button>

          <button
            type="button"
            onClick={() => _onVectorize && _onVectorize(layer.id)}
            title="Vectorize Image (AI)"
            className={`${pillBase} ${pillIdle}`}
          >
            <Icons.Zap className="w-3.5 h-3.5 text-zinc-300" />
            <span>Vectorize</span>
          </button>
        </div>

        {layer.maskPath && (
          <>
            <Divider />
            <div className="flex bg-[#16161A] rounded-lg border border-white/25 p-0.5 shadow-lg animate-slideIn gap-1">
              <IconButton
                onClick={() => handleEraseObject(layer, layer.maskPath!)}
                loading={isProcessing}
                title="Erase Object (AI)"
                className="px-3"
              >
                <div className="flex items-center gap-1.5">
                  <Icons.Trash2 className="w-4 h-4 text-zinc-200" />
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
                  <Icons.Layers className="w-4 h-4 text-zinc-200" />
                  <span className="text-[10px] font-bold text-white uppercase tracking-wider">Extract</span>
                </div>
              </IconButton>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (lassoFillPrompt.trim() && layer.maskPath) {
                    void handleGenerativeFill(layer, layer.maskPath, lassoFillPrompt.trim(), nb3RefImage || undefined);
                    setLassoFillPrompt('');
                  }
                }}
                className="flex items-center gap-1 pl-1 border-l border-white/15"
              >
                <input
                  type="text"
                  value={lassoFillPrompt}
                  onChange={(e) => setLassoFillPrompt(e.target.value)}
                  placeholder="AI Fill selection..."
                  className="w-36 bg-[#0A0A0C] border border-white/15 focus:border-white/35 rounded-md px-2 py-1 text-[10px] text-white placeholder-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isProcessing || !lassoFillPrompt.trim()}
                  className="px-2 py-1 rounded-md bg-[#FAFAFA] hover:bg-white disabled:opacity-35 text-[#0A0A0C] text-[10px] font-bold uppercase tracking-wider transition-colors"
                  title="Non-destructive AI Generative Fill inside selection"
                >
                  Fill
                </button>
              </form>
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
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showPatchNodes ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]' : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'}`}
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
            <div className="flex bg-[#16161A] rounded-lg border border-white/25 p-0.5 gap-0.5 shadow-lg animate-slideIn">
              <IconButton
                onClick={() => setRefineBrushMode(refineBrushMode === 'erase' ? 'none' : 'erase')}
                active={refineBrushMode === 'erase'}
                title="Erase (Subtraction)"
                className="px-2"
              >
                <div className="relative">
                  <Icons.Eraser className={`w-4 h-4 ${refineBrushMode === 'erase' ? 'text-white' : 'text-red-400'}`} />
                  <div className="absolute -bottom-1 -right-1 bg-red-500 rounded-full border border-[#101013]">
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
                  <div className="absolute -bottom-1 -right-1 bg-emerald-500 rounded-full border border-[#101013]">
                    <Icons.Plus className="w-1.5 h-1.5 text-white" />
                  </div>
                </div>
              </IconButton>
            </div>

            <div className="flex items-center gap-2 px-3 h-8 bg-black/25 rounded-lg border border-white/10 animate-fadeIn">
              <span className="text-[9px] text-zinc-500 uppercase font-black">Size</span>
              <input
                type="range"
                min="5"
                max="150"
                value={refineBrushSize}
                aria-label="Refine brush size"
                onChange={(e) => setRefineBrushSize(parseInt(e.target.value))}
                className="w-20 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
              />
              <span className="text-[9px] text-zinc-300 font-mono w-6">{refineBrushSize}</span>
              {refineBrushMode !== 'none' && (
                <button
                  type="button"
                  onClick={() => setRefineBrushMode('none')}
                  className="ml-1 px-2 py-0.5 rounded bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold transition-colors"
                >
                  Done
                </button>
              )}
            </div>

            <Divider />

            <div className="flex bg-[#16161A] rounded-lg border border-white/10 p-0.5 gap-0.5 animate-fadeIn">
              <IconButton
                onClick={() => handleUpdateLayer({ rotation: (layer.rotation + 90) % 360 })}
                title="Rotate 90°"
              >
                <Icons.RotateCw className="w-4 h-4 text-zinc-300" />
              </IconButton>
              <IconButton
                onClick={() => handleUpdateLayer({ flipX: !layer.flipX })}
                active={layer.flipX}
                title="Flip Horizontal"
              >
                <Icons.FlipHorizontal className="w-4 h-4 text-zinc-300" />
              </IconButton>
              <IconButton
                onClick={() => handleUpdateLayer({ flipY: !layer.flipY })}
                active={layer.flipY}
                title="Flip Vertical"
              >
                <Icons.FlipVertical className="w-4 h-4 text-zinc-300" />
              </IconButton>
            </div>

            <div className="flex bg-[#16161A] rounded-lg border border-white/10 p-0.5 gap-1 animate-fadeIn">
              <button
                onClick={doneLasso}
                className="px-3 h-8 flex items-center gap-1.5 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold rounded-md transition-all active:scale-95"
              >
                <Icons.Check className="w-3.5 h-3.5" />
                Done
              </button>
              <button
                onClick={cancelLasso}
                className="px-3 h-8 flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 text-[11px] font-bold rounded-md transition-all active:scale-95"
              >
                <Icons.X className="w-3.5 h-3.5 text-zinc-400" />
                Cancel
              </button>
            </div>
          </>
        )}
        <div className="relative">
          <button
            ref={expandButtonRef}
            type="button"
            disabled={isExpanding}
            aria-expanded={showExpandMenu}
            onClick={() => {
              if (!isPro) {
                handleMagicExpand();
                return;
              }
              setShowExpandMenu((prev) => !prev);
            }}
            title="AI Magic Expand (Outpaint)"
            className={`relative p-2 rounded-lg transition-all flex items-center justify-center ${
              showExpandMenu || isExpanding ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'hover:bg-white/10 text-zinc-300'
            }`}
          >
            {isExpanding ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <Icons.Maximize className="w-4 h-4" />
            )}
            {!isPro && (
              <div className="absolute -top-1 -right-1 bg-amber-500 rounded-full p-0.5">
                <Icons.Lock className="w-2 h-2 text-white" />
              </div>
            )}
          </button>
          <Dropdown
            anchorRef={expandButtonRef}
            isOpen={showExpandMenu}
            onClose={() => setShowExpandMenu(false)}
            align="left"
          >
            <div className="w-72 p-3 bg-[#101013] border border-white/10 rounded-xl shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-white">AI Magic Expand</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-zinc-300">Outpaint</span>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] font-mono text-zinc-300">
                  {formatCreditCost(AI_CREDIT_COSTS.magicExpand)}
                </span>
              </div>

              <div className="space-y-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400 block">
                  Target Aspect Ratio
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'artboard', label: 'Fill Board' },
                      { id: '16:9', label: '16:9' },
                      { id: '9:16', label: '9:16' },
                      { id: '4:5', label: '4:5' },
                      { id: '1:1', label: '1:1' },
                      { id: '3:2', label: '3:2' },
                      { id: '21:9', label: '21:9' },
                      { id: 'auto', label: '1.35x' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExpandPreset(opt.id)}
                      className={`px-1.5 py-1.5 rounded-lg text-[10px] font-semibold border transition-all truncate ${
                        expandPreset === opt.id
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                          : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Subject Anchor</span>
                  {expandPreset === 'artboard' && (
                    <span className="text-[9px] text-zinc-500">Locked to canvas placement</span>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(['center', 'left', 'right', 'top', 'bottom'] as const).map((anchorOpt) => (
                    <button
                      key={anchorOpt}
                      type="button"
                      disabled={expandPreset === 'artboard'}
                      onClick={() => setExpandAnchor(anchorOpt)}
                      className={`py-1 rounded-md text-[9px] font-semibold capitalize border transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                        expandAnchor === anchorOpt && expandPreset !== 'artboard'
                          ? 'bg-white/20 text-white border-white/35'
                          : 'bg-white/5 hover:bg-white/10 text-zinc-400 border-white/10'
                      }`}
                    >
                      {anchorOpt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <input
                  type="text"
                  value={expandPrompt}
                  onChange={(e) => setExpandPrompt(e.target.value)}
                  placeholder="Optional: continue studio backdrop, soft shadows..."
                  aria-label="Outpaint scene continuation prompt"
                  className="w-full bg-[#0A0A0C] border border-white/15 focus:border-white/35 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={isExpanding}
                onClick={() => {
                  const hint = expandPrompt.trim() || undefined;
                  setShowExpandMenu(false);
                  void useStore.getState().onMagicExpand(layer.id, expandPreset, hint, expandAnchor);
                }}
                className="w-full py-2 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white disabled:opacity-40 text-[#0A0A0C] text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5"
              >
                <Icons.Maximize className="w-3.5 h-3.5" />
                <span>{isExpanding ? 'Expanding...' : 'Expand Image'}</span>
              </button>
            </div>
          </Dropdown>
        </div>
        <IconButton onClick={() => onRemix && onRemix(layer.id)} title="Remix">
          <Icons.RefreshCw className="w-4 h-4 text-zinc-300" />
        </IconButton>

        <Divider />

        {/* Apply Mockup - Contextual Button */}
        <div className="relative">
          <button
            ref={mockupButtonRef}
            onClick={() => setShowMockupQuickSelect(!showMockupQuickSelect)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
              showMockupQuickSelect
                ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                : 'border-white/15 bg-white/[0.06] text-white hover:border-white/30 hover:bg-white/10'
            }`}
            title="Apply Mockup"
          >
            <Icons.Image className={`w-4 h-4 ${showMockupQuickSelect ? 'text-[#0A0A0C]' : 'text-zinc-200'}`} />
            <span className="uppercase tracking-wider">Mockup</span>
          </button>
          <Dropdown
            anchorRef={mockupButtonRef}
            isOpen={showMockupQuickSelect}
            onClose={() => setShowMockupQuickSelect(false)}
            align="left"
          >
            <div className="w-64 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-4 animate-fadeIn backdrop-blur-xl">
              <h4 className="text-[11px] font-bold text-white uppercase tracking-widest mb-3 flex items-center gap-2">
                <Icons.Image className="w-4 h-4 text-zinc-200" />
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
                    className="p-2 bg-white/[0.04] hover:bg-white/10 border border-white/10 hover:border-white/25 rounded-lg transition-all text-left"
                  >
                    <span className="text-lg block mb-1 text-zinc-200">{mockup.icon}</span>
                    <span className="text-[9px] font-bold text-zinc-300">{mockup.name}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={handleApplyMockup}
                className="w-full py-2 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-2"
              >
                <Icons.Grid className="w-3.5 h-3.5" />
                View All 50+ Mockups
              </button>
            </div>
          </Dropdown>
        </div>

        <Divider />

        <IconButton onClick={() => onEnhance?.(layer.id)} title="Auto Enhance">
          <Icons.Sparkles className="w-4 h-4 text-zinc-300" />
        </IconButton>
        <IconButton onClick={() => onUpscale?.(layer.id)} title="Upscale 2x">
          <Icons.TrendingUp className="w-4 h-4 text-zinc-300" />
        </IconButton>
        <IconButton onClick={() => onRetouch?.(layer.id)} title="Face Retouch">
          <Icons.User className="w-4 h-4 text-zinc-300" />
        </IconButton>

        <Divider />

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              ref={filtersButtonRef}
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showFilters ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]' : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'}`}
            >
              <Icons.Filter className="w-3.5 h-3.5" /> Presets
            </button>
            <Dropdown
              anchorRef={filtersButtonRef}
              isOpen={showFilters}
              onClose={() => setShowFilters(false)}
              align="left"
            >
              <div className="w-80 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-3 animate-fadeIn backdrop-blur-xl max-h-[60vh] overflow-y-auto custom-scrollbar">
                <div className="mb-4">
                  <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">Standard</h4>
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
                            ? 'border-white bg-white/15 text-white'
                            : 'border-white/10 hover:border-white/25 bg-black/30 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">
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
                            ? 'border-white bg-[#FAFAFA] text-[#0A0A0C]'
                            : 'border-white/10 hover:border-white/25 bg-black/30 text-zinc-300 hover:text-white hover:bg-white/[0.06]'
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

                <div className="mt-4 pt-4 border-t border-white/10">
                  <CollageFxControls layer={layer} handleUpdateLayer={handleUpdateLayer} />
                </div>
              </div>
            </Dropdown>
          </div>

          <div className="relative">
            <button
              ref={blurButtonRef}
              type="button"
              data-testid="image-blur-btn"
              onClick={() => setShowBlurMenu(!showBlurMenu)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
                showBlurMenu
                  ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                  : (layer.filters?.blur ?? 0) > 0
                    ? 'bg-white/12 border-white/30 text-white'
                    : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'
              }`}
              title="Blur Studio (Gaussian, Motion, Spin, Zoom, Tilt-Shift)"
            >
              <Icons.Droplet className="w-3.5 h-3.5" />
              <span>Blur</span>
              {(layer.filters?.blur ?? 0) > 0 && (
                <span className="text-[9px] font-mono opacity-80">{layer.filters?.blur}px</span>
              )}
            </button>
            <Dropdown
              anchorRef={blurButtonRef}
              isOpen={showBlurMenu}
              onClose={() => setShowBlurMenu(false)}
              align="left"
            >
              {(() => {
                const nf = normalizeImageFilters(layer.filters);
                const updateBlurFilter = (patch: Partial<typeof nf>) => {
                  handleUpdateLayer({
                    filters: {
                      ...nf,
                      artisticFilter: layer.filters?.artisticFilter,
                      backdropBlur: layer.filters?.backdropBlur,
                      ...patch,
                    },
                  });
                };
                const blurModes: Array<{ id: BlurMode; label: string; desc: string }> = [
                  { id: 'gaussian', label: 'Gaussian', desc: 'Smooth uniform lens blur' },
                  { id: 'motion', label: 'Motion', desc: 'Directional speed smear' },
                  { id: 'spin', label: 'Spin', desc: 'Rotational vortex blur' },
                  { id: 'zoom', label: 'Zoom', desc: 'Radial burst from center' },
                  { id: 'tilt-shift', label: 'Tilt-Shift', desc: 'Sharp focus band + bokeh' },
                ];
                return (
                  <div className="w-72 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-3.5 animate-fadeIn backdrop-blur-xl flex flex-col gap-3">
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                      <span className="text-[11px] font-bold text-white uppercase tracking-wider">Blur Studio</span>
                      {nf.blur > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateBlurFilter({
                              blur: 0,
                              blurType: 'gaussian',
                              blurAngle: 0,
                              blurCenterX: 50,
                              blurCenterY: 50,
                            })
                          }
                          className="text-[10px] text-red-400 hover:text-red-300 font-bold px-2 py-0.5 rounded hover:bg-red-500/10 transition-colors"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    <div>
                      <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block mb-1.5">
                        Blur Type
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {blurModes.map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            data-testid={`blur-mode-${mode.id}`}
                            title={mode.desc}
                            onClick={() =>
                              updateBlurFilter({
                                blurType: mode.id,
                                blur: nf.blur > 0 ? nf.blur : 10,
                              })
                            }
                            className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
                              nf.blurType === mode.id
                                ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                                : 'bg-black/30 border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                          Strength
                        </label>
                        <span className="text-[10px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
                          {nf.blur}px
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Blur strength"
                        min={0}
                        max={50}
                        value={nf.blur}
                        onDoubleClick={() => updateBlurFilter({ blur: 0 })}
                        onChange={(e) => updateBlurFilter({ blur: parseInt(e.target.value, 10) })}
                        className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                      />
                    </div>

                    {(nf.blurType === 'motion' || nf.blurType === 'tilt-shift') && (
                      <div className="flex flex-col gap-1.5 pt-1 border-t border-white/10">
                        <div className="flex justify-between items-center">
                          <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                            Direction Angle
                          </label>
                          <span className="text-[10px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
                            {nf.blurAngle}°
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label="Blur angle"
                          min={0}
                          max={360}
                          value={nf.blurAngle}
                          onDoubleClick={() => updateBlurFilter({ blurAngle: 0 })}
                          onChange={(e) => updateBlurFilter({ blurAngle: parseInt(e.target.value, 10) })}
                          className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                        />
                        <div className="grid grid-cols-4 gap-1">
                          {[0, 45, 90, 135].map((deg) => (
                            <button
                              key={deg}
                              type="button"
                              onClick={() => updateBlurFilter({ blurAngle: deg })}
                              className={`py-1 rounded text-[9px] font-mono font-bold border transition-colors ${
                                nf.blurAngle === deg
                                  ? 'bg-white/20 border-white/40 text-white'
                                  : 'bg-black/25 border-white/10 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {deg}°
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {(nf.blurType === 'spin' || nf.blurType === 'zoom' || nf.blurType === 'tilt-shift') && (
                      <div className="flex flex-col gap-2 pt-1 border-t border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">
                            Focal Center
                          </span>
                          <button
                            type="button"
                            onClick={() => updateBlurFilter({ blurCenterX: 50, blurCenterY: 50 })}
                            className="text-[9px] text-zinc-400 hover:text-white underline"
                          >
                            Center
                          </button>
                        </div>
                        {nf.blurType !== 'tilt-shift' && (
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between text-[9px] text-zinc-400">
                              <span>Horizontal (X)</span>
                              <span className="font-mono text-zinc-200">{nf.blurCenterX}%</span>
                            </div>
                            <input
                              type="range"
                              aria-label="Blur focal center X"
                              min={0}
                              max={100}
                              value={nf.blurCenterX}
                              onChange={(e) => updateBlurFilter({ blurCenterX: parseInt(e.target.value, 10) })}
                              className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                            />
                          </div>
                        )}
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between text-[9px] text-zinc-400">
                            <span>Vertical (Y)</span>
                            <span className="font-mono text-zinc-200">{nf.blurCenterY}%</span>
                          </div>
                          <input
                            type="range"
                            aria-label="Blur focal center Y"
                            min={0}
                            max={100}
                            value={nf.blurCenterY}
                            onChange={(e) => updateBlurFilter({ blurCenterY: parseInt(e.target.value, 10) })}
                            className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </Dropdown>
          </div>

          <div className="relative">
            <button
              ref={adjustmentsButtonRef}
              onClick={() => setShowAdjustments(!showAdjustments)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showAdjustments ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]' : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'}`}
            >
              <Icons.Sliders className="w-3.5 h-3.5" /> Adjust
            </button>
            <Dropdown
              anchorRef={adjustmentsButtonRef}
              isOpen={showAdjustments}
              onClose={() => setShowAdjustments(false)}
              align="left"
            >
              <div className="w-64 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-4 animate-fadeIn backdrop-blur-xl flex flex-col gap-4 max-h-[65vh] overflow-y-auto custom-scrollbar">
                <div className="text-[9px] text-zinc-500 text-center uppercase tracking-widest font-bold mb-1">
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
                  { label: 'Blur', prop: 'blur', min: 0, max: 50 },
                ].map((adj) => {
                  const defaultValue =
                    adj.prop === 'brightness' || adj.prop === 'contrast' || adj.prop === 'saturation' ? 100 : 0;
                  const nf = normalizeImageFilters(layer.filters);
                  return (
                    <div key={adj.prop} className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                          {adj.label}
                        </label>
                        <span className="text-[10px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
                          {(nf as any)[adj.prop] ?? defaultValue}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={adj.min}
                        max={adj.max}
                        value={(nf as any)[adj.prop] ?? defaultValue}
                        onDoubleClick={() => {
                          handleUpdateLayer({
                            filters: {
                              ...nf,
                              artisticFilter: layer.filters?.artisticFilter,
                              backdropBlur: layer.filters?.backdropBlur,
                              [adj.prop]: defaultValue,
                            },
                          });
                        }}
                        onChange={(e) => {
                          handleUpdateLayer({
                            filters: {
                              ...nf,
                              artisticFilter: layer.filters?.artisticFilter,
                              backdropBlur: layer.filters?.backdropBlur,
                              [adj.prop]: parseInt(e.target.value, 10),
                            },
                          });
                        }}
                        className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white transition-all"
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
                showTint
                  ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                  : layer.colorTint?.enabled && layer.colorTint.color
                    ? 'bg-white/12 border-white/30 text-white'
                    : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'
              }`}
              title="Photo Filter / Color Tint"
            >
              <Icons.Palette className={`w-3.5 h-3.5 ${showTint ? 'text-[#0A0A0C]' : 'text-zinc-300'}`} />
              <span>Tint</span>
              {layer.colorTint?.enabled && layer.colorTint.color && (
                <span
                  className="w-2 h-2 rounded-full border border-white/40 ml-0.5"
                  style={{ backgroundColor: layer.colorTint.color }}
                />
              )}
            </button>
            <Dropdown anchorRef={tintButtonRef} isOpen={showTint} onClose={() => setShowTint(false)} align="left">
              <div className="w-72 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-3.5 animate-fadeIn backdrop-blur-xl flex flex-col gap-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Icons.Palette className="w-4 h-4 text-zinc-200" />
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
                  <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block mb-1.5">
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
                              ? 'border-white bg-white/15'
                              : 'border-white/5 hover:border-white/20 bg-black/25 hover:bg-black/40'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-full border border-white/20 shadow-inner"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="text-[9px] text-zinc-300 font-medium truncate w-full text-center">
                            {p.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Color Picker */}
                <div className="flex items-center justify-between gap-2 bg-black/25 p-2 rounded-lg border border-white/5">
                  <span className="text-[10px] text-zinc-300 font-bold uppercase tracking-wider">Custom Color</span>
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
                    <span className="text-[10px] font-mono text-zinc-400 uppercase">
                      {layer.colorTint?.color || '#EC4899'}
                    </span>
                  </div>
                </div>

                {/* Blend Mode */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">Blend Mode</label>
                    <span className="text-[9px] font-mono text-zinc-200 capitalize">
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
                            ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                            : 'bg-black/25 border-white/5 text-zinc-400 hover:text-white hover:border-white/15'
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
                    <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">
                      Intensity / Opacity
                    </label>
                    <span className="text-[9px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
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
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white transition-all"
                  />
                </div>
              </div>
            </Dropdown>
          </div>
        </div>
        <Divider />

        <IconButton onClick={onCrop} title="Crop Image">
          <Icons.Crop className="w-4 h-4 text-zinc-300" />
        </IconButton>
        <div className="relative">
          <IconButton
            ref={resizeButtonRef}
            onClick={() => setShowResize(!showResize)}
            active={showResize}
            title="Resize Image"
          >
            <Icons.Maximize className="w-4 h-4 text-zinc-300" />
          </IconButton>
          <Dropdown anchorRef={resizeButtonRef} isOpen={showResize} onClose={() => setShowResize(false)} align="left">
            <div className="w-48 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-3 animate-fadeIn space-y-3 backdrop-blur-xl">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block text-center">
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
                className="w-full py-1.5 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold rounded-lg transition-colors"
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
