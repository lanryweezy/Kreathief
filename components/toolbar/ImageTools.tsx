import React, { useRef } from 'react';
import { Icons } from '../../constants';
import { IconButton, Divider } from './ToolbarShared';
import { ImageLayer, NavTab } from '../../types';
import { SvgBadgeToolsDropdown } from './image/SvgBadgeToolsDropdown';
import { ImagePhotoGradeMenus } from './image/ImagePhotoGradeMenus';
import { Dropdown } from '../Dropdown';
import { useStore } from '../../store/useStore';
import { useMagicActions } from '../../hooks/useMagicActions';
import type { LayerExplodeMode } from '../../services/hybridLayerExploder';
import { AI_CREDIT_COSTS, formatCreditCost } from '../../config/creditCosts';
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
import { buildNonDestructiveEditPatch, resolveBaseImageForEdit } from '../../services/nonDestructiveEditGuard';
import {
  applyContactShadowToLayers,
  buildResetCutoutColorMatchPatch,
  computeCutoutColorMatchPatch,
  CONTACT_SHADOW_PRESETS,
  type ContactShadowPresetId,
} from '../../utils/cutoutGroundingEngine';
import {
  applyPerspectivePhotoBackdropToArtboard,
  applyStudioBackdropSwapToArtboard,
  estimateScenePerspectiveFromImageUrl,
  STUDIO_BACKDROP_PRESETS,
} from '../../utils/aiBackdropSwapEngine';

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

type AiStudioTab = 'edit' | 'explode' | 'light3d' | 'expand';

/**
 * Streamlined, zero-scroll Image Contextual Toolbar:
 *   Remove BG | AI Studio (Edit / Explode / Light & 3D / Expand) | Retype | Cutout | Crop · Flip | Grade | Mockup
 */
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
    const aiStudioBtnRef = useRef<HTMLButtonElement>(null);
    const cutoutBtnRef = useRef<HTMLButtonElement>(null);
    const shadowMenuBtnRef = useRef<HTMLButtonElement>(null);
    const mockupBtnRef = useRef<HTMLButtonElement>(null);
    const patchNodesBtnRef = useRef<HTMLButtonElement>(null);
    const nb3RefInputRef = useRef<HTMLInputElement>(null);
    const customBackdropInputRef = useRef<HTMLInputElement>(null);

    const [showAiStudio, setShowAiStudio] = React.useState(false);
    const [aiTab, setAiTab] = React.useState<AiStudioTab>('edit');
    const [isAnalyzingSceneBackdrop, setIsAnalyzingSceneBackdrop] = React.useState(false);
    const [showCutoutMenu, setShowCutoutMenu] = React.useState(false);
    const [showShadowMenu, setShowShadowMenu] = React.useState(false);
    const [activeShadowPreset, setActiveShadowPreset] = React.useState<ContactShadowPresetId>('studio-overhead');
    const [showMockupMenu, setShowMockupMenu] = React.useState(false);
    const [showPatchNodes, setShowPatchNodes] = React.useState(false);

    // Cutout & Lasso state
    const [cutoutPrompt, setCutoutPrompt] = React.useState('');
    const [isCuttingOut, setIsCuttingOut] = React.useState(false);
    const [lassoFillPrompt, setLassoFillPrompt] = React.useState('');

    // AI Studio sub-states
    const [isRerolling, setIsRerolling] = React.useState(false);
    const [isDecomposing, setIsDecomposing] = React.useState(false);
    const [explodeLayerCount, setExplodeLayerCount] = React.useState<4 | 6 | 8>(4);
    const [explodeProvider, setExplodeProvider] = React.useState<'qwen' | 'nano-banana-3' | 'nb3-svg'>('nb3-svg');

    const [nb3EditPrompt, setNb3EditPrompt] = React.useState('');
    const [nb3HexColor, setNb3HexColor] = React.useState('#D4AF37');
    const [nb3RefImage, setNb3RefImage] = React.useState<string | null>(null);
    const [isNb3Editing, setIsNb3Editing] = React.useState(false);

    const [expandPreset, setExpandPreset] = React.useState<ExpandAspectPreset>('artboard');
    const [expandAnchor, setExpandAnchor] = React.useState<ExpandAnchor>('center');
    const [expandPrompt, setExpandPrompt] = React.useState('');

    const [isHarmonizing, setIsHarmonizing] = React.useState(false);
    const [isRelighting, setIsRelighting] = React.useState(false);
    const [relightX, setRelightX] = React.useState<number>(() => layer.relight?.x ?? 0.22);
    const [relightY, setRelightY] = React.useState<number>(() => layer.relight?.y ?? 0.22);
    const [relightColor, setRelightColor] = React.useState<string>(() => layer.relight?.color ?? '#F59E0B');
    const [relightIntensity, setRelightIntensity] = React.useState<number>(() => layer.relight?.intensity ?? 65);
    const [relightTone, setRelightTone] = React.useState<'neutral' | 'warm' | 'cool' | 'dramatic'>(
      () => layer.relight?.ambientTone ?? 'warm'
    );
    const [isRotatingObject, setIsRotatingObject] = React.useState(false);
    const [rotateKeepAlpha, setRotateKeepAlpha] = React.useState(true);

    const setActiveTab = useStore((state) => state.setActiveTab);
    const addToast = useStore((state) => state.addToast);
    const refineBrushHardness = useStore((state) => state.refineBrushHardness ?? 80);
    const refineBrushOpacity = useStore((state) => state.refineBrushOpacity ?? 100);
    const setRefineBrushHardness = useStore((state) => state.setRefineBrushHardness);
    const setRefineBrushOpacity = useStore((state) => state.setRefineBrushOpacity);
    const { isProcessing, handleEraseObject, handleMagicExtract, handleGenerativeFill } = useMagicActions();

    React.useEffect(() => {
      if (!showAiStudio && !isSmartMaskMode) {
        return;
      }
      void import('../../services/inpaintService').then((m) => m.prewarmLamaWorker()).catch(() => {});
    }, [showAiStudio, isSmartMaskMode]);

    const isAnyAiBusy =
      isNb3Editing || isDecomposing || isHarmonizing || isRelighting || isRotatingObject || isRerolling || isExpanding;
    const isAnyCutoutActive = isSmartMaskMode || isLassoMode || refineBrushMode !== 'none';

    const handleNb3SmartEdit = async (instructionRaw?: string) => {
      const instruction = (instructionRaw ?? nb3EditPrompt).trim();
      if (isNb3Editing || !instruction || !layer.src) {
        return;
      }
      setShowAiStudio(false);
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
        const persisted = await persistTemporaryMediaUrl(editedUrl, { folder: 'nb3-edits' }).catch(() => editedUrl);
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

    const handleApplyContactShadow = (presetId: ContactShadowPresetId = activeShadowPreset) => {
      const state = useStore.getState();
      const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
      if (!activeBoard) {
        return;
      }
      const result = applyContactShadowToLayers(activeBoard.layers, layer.id, presetId);
      if (!result) {
        return;
      }
      state.saveToHistory?.();
      state.setArtboards(
        state.artboards.map((board) => (board.id === activeBoard.id ? { ...board, layers: result.layers } : board))
      );
      setActiveShadowPreset(presetId);
      setShowShadowMenu(false);
      const presetLabel = CONTACT_SHADOW_PRESETS.find((p) => p.id === presetId)?.shortLabel || 'Studio';
      addToast(
        result.updatedExisting
          ? `Updated floor contact shadow (${presetLabel}).`
          : `Grounded cutout with ${presetLabel} contact shadow ($0).`,
        'success'
      );
    };

    const handleInstantColorTempMatch = () => {
      const state = useStore.getState();
      const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0] || null;
      const result = computeCutoutColorMatchPatch(layer, {
        artboard: activeBoard,
        fallbackHex: state.canvasBackgroundColor || '#101013',
      });
      state.saveToHistory?.();
      handleUpdateLayer(result.patch);
      setShowAiStudio(false);
      addToast(result.summary, 'success');
    };

    const handleResetColorTempMatch = () => {
      useStore.getState().saveToHistory?.();
      handleUpdateLayer(buildResetCutoutColorMatchPatch(layer));
      addToast('Reset cutout color & temperature match.', 'info');
    };

    const handleStudioBackdropSwap = (presetId: string) => {
      const state = useStore.getState();
      const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
      if (!activeBoard) {
        return;
      }
      const res = applyStudioBackdropSwapToArtboard(activeBoard, layer.id, presetId);
      if (!res) {
        return;
      }
      state.saveToHistory?.();
      state.setArtboards(
        state.artboards.map((board) => (board.id === activeBoard.id ? { ...board, layers: res.layers } : board))
      );
      setShowAiStudio(false);
      addToast(res.summary, 'success');
    };

    const handleCustomPhotoBackdropUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) {
        return;
      }
      const state = useStore.getState();
      const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
      if (!activeBoard) {
        return;
      }
      setIsAnalyzingSceneBackdrop(true);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('Could not read selected scene photo'));
          reader.readAsDataURL(file);
        });
        if (!dataUrl) {
          throw new Error('Selected scene photo was empty');
        }
        const estimate = await estimateScenePerspectiveFromImageUrl(dataUrl);
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 32) || 'Scene Photo';
        const res = applyPerspectivePhotoBackdropToArtboard(activeBoard, layer.id, dataUrl, estimate, {
          label: cleanName,
        });
        if (!res) {
          return;
        }
        state.saveToHistory?.();
        state.setArtboards(
          state.artboards.map((board) => (board.id === activeBoard.id ? { ...board, layers: res.layers } : board))
        );
        setShowAiStudio(false);
        addToast(res.summary, 'success');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Could not ground subject on scene photo';
        addToast(msg, 'error');
      } finally {
        setIsAnalyzingSceneBackdrop(false);
      }
    };

    const handleHarmonizeWithScene = async () => {
      if (isHarmonizing || !layer.src) {
        return;
      }
      setShowAiStudio(false);
      setIsHarmonizing(true);
      addToast('Harmonizing subject lighting and shadows to scene...', 'info');
      try {
        const state = useStore.getState();
        const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0] || null;
        const baseCheck = resolveBaseImageForEdit(layer, true);
        const editLayer = baseCheck.sourceUrl ? ({ ...layer, src: baseCheck.sourceUrl } as ImageLayer) : layer;
        const { src, usedBackdropReference } = await harmonizeLayerWithScene(
          editLayer,
          activeBoard,
          state.canvasBackgroundColor || '#0E1015'
        );
        state.saveToHistory?.();
        handleUpdateLayer(buildNonDestructiveEditPatch(layer, src, 'Harmonize Scene'));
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
      setShowAiStudio(false);
      setIsRelighting(true);
      addToast('Applying AI studio relighting...', 'info');
      try {
        const baseCheck = resolveBaseImageForEdit(layer, true);
        const relitUrl = await relightImageWithNB3(baseCheck.sourceUrl || layer.src, {
          enabled: true,
          x: relightX,
          y: relightY,
          color: relightColor,
          intensity: relightIntensity,
          ambientTone: relightTone,
        });
        useStore.getState().saveToHistory?.();
        handleUpdateLayer({
          ...buildNonDestructiveEditPatch(layer, relitUrl, 'AI Studio Relight'),
          relight: undefined,
        });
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
      setShowAiStudio(false);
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

    const handleExplodeViaLayeredSvg = async () => {
      setShowAiStudio(false);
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

    const handleDecomposeLayers = async (mode: LayerExplodeMode = 'full', count: number = explodeLayerCount) => {
      if (isDecomposing || !layer.src) {
        return;
      }
      if (explodeProvider === 'nb3-svg') {
        await handleExplodeViaLayeredSvg();
        return;
      }
      setShowAiStudio(false);
      setIsDecomposing(true);
      try {
        const { explodeImageToEditableLayers } = await import('../../services/hybridLayerExploder');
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
          store.beginBatch?.();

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
            const firstInteractiveId = result.textLayers[0]?.id || result.objectLayers[0]?.id;
            useStore.setState({
              artboards: updatedArtboards,
              ...(firstInteractiveId ? { selectedLayerIds: [firstInteractiveId] } : {}),
            } as any);
          }

          store.endBatch?.();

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
          addToast?.(`Exploded image into ${parts.join(' + ') || 'editable layers'}.`, 'success');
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

    const handleRerollAsset = async () => {
      if (isRerolling) {
        return;
      }
      setShowAiStudio(false);
      setIsRerolling(true);
      try {
        const { regenerateSingleLayerAsset } = await import('../../services/aiDesignDirector');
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
          addToast?.('AI layer asset re-rolled with a fresh variation.', 'success');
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
      useStore.getState().selectLayer(layer.id);
      setActiveTab(NavTab.MOCKUP);
      setShowMockupMenu(false);
    };

    const pillBase =
      'relative flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap cursor-pointer';
    const pillIdle =
      'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06] hover:text-white';
    const pillActive = 'bg-[#FAFAFA] border-white text-[#0A0A0C] shadow-sm';

    // Focused Pro Image Eraser Bar when erasing/restoring pixels on this image
    if (refineBrushMode !== 'none') {
      const canResetOriginal = Boolean(layer.originalSrc && layer.originalSrc !== layer.src);
      return (
        <div className="flex items-center gap-1.5 flex-nowrap" data-testid="image-eraser-bar">
          <div className="flex items-center bg-black/35 border border-white/10 rounded-lg p-0.5 gap-0.5">
            <button
              type="button"
              data-testid="image-eraser-mode-erase"
              onClick={() => setRefineBrushMode('erase')}
              title="Erase Pixels (X to swap)"
              className={`h-7 px-2.5 rounded-md text-[10px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                refineBrushMode === 'erase' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icons.Eraser className="w-3.5 h-3.5" />
              <span>Erase</span>
            </button>
            <button
              type="button"
              data-testid="image-eraser-mode-restore"
              onClick={() => setRefineBrushMode('restore')}
              title="Restore Original Pixels (X to swap)"
              className={`h-7 px-2.5 rounded-md text-[10px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                refineBrushMode === 'restore' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icons.Brush className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          </div>

          <Divider />

          <div
            className="flex items-center gap-1.5 px-2 h-8 bg-black/30 rounded-lg border border-white/10"
            title="Brush Size ([ / ] keys · Hold Shift to erase straight lines)"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Size</span>
            <input
              type="range"
              data-testid="image-eraser-size"
              min="4"
              max="200"
              value={refineBrushSize}
              aria-label="Eraser size"
              onChange={(e) => setRefineBrushSize(parseInt(e.target.value, 10))}
              className="w-16 h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <span className="text-[10px] text-zinc-200 font-mono w-6 text-right tabular-nums">{refineBrushSize}</span>
          </div>

          <div
            className="flex items-center gap-1.5 px-2 h-8 bg-black/30 rounded-lg border border-white/10"
            title="Edge Hardness (0% soft airbrush feather — 100% crisp cutout edge)"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Hard</span>
            <input
              type="range"
              data-testid="image-eraser-hardness"
              min="0"
              max="100"
              value={refineBrushHardness}
              aria-label="Eraser hardness"
              onChange={(e) => setRefineBrushHardness?.(parseInt(e.target.value, 10))}
              className="w-14 h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <span className="text-[10px] text-zinc-200 font-mono w-7 text-right tabular-nums">
              {refineBrushHardness}%
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 px-2 h-8 bg-black/30 rounded-lg border border-white/10"
            title="Eraser Strength / Opacity"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Flow</span>
            <input
              type="range"
              data-testid="image-eraser-opacity"
              min="10"
              max="100"
              value={refineBrushOpacity}
              aria-label="Eraser opacity"
              onChange={(e) => setRefineBrushOpacity?.(parseInt(e.target.value, 10))}
              className="w-12 h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <span className="text-[10px] text-zinc-200 font-mono w-7 text-right tabular-nums">
              {refineBrushOpacity}%
            </span>
          </div>

          <Divider />

          <IconButton
            onClick={() => {
              if (!layer.originalSrc) {
                return;
              }
              useStore.getState().saveToHistory?.();
              handleUpdateLayer({ src: layer.originalSrc });
              window.dispatchEvent(new CustomEvent('reset-refine-eraser', { detail: { layerId: layer.id } }));
              addToast?.('Restored original image pixels', 'info');
            }}
            disabled={!canResetOriginal}
            title={canResetOriginal ? 'Reset to Original Image' : 'Image has no erased edits to reset'}
            aria-label="Reset to Original Image"
          >
            <Icons.Undo className="w-3.5 h-3.5" />
          </IconButton>

          <IconButton
            onClick={() => {
              setRefineBrushMode('none');
              const st = useStore.getState();
              st.setSpatialPinMode?.(true);
              st.setShowAIOverlay?.(true, 'assistant');
              addToast?.(
                'Click the region to edit on the canvas, then describe what to remove or replace in Agent.',
                'info'
              );
            }}
            title="AI Magic Erase & Fill — pin a region on canvas and remove/replace with Agent"
            aria-label="AI Magic Erase"
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
          </IconButton>

          <button
            type="button"
            data-testid="image-eraser-done-btn"
            onClick={doneLasso}
            title="Apply & Exit Eraser (Enter / Esc)"
            className="px-2.5 h-8 flex items-center gap-1 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
          >
            <Icons.Check className="w-3.5 h-3.5" />
            <span>Done</span>
          </button>
          <button
            type="button"
            data-testid="image-eraser-cancel-btn"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('cancel-refine-eraser', { detail: { layerId: layer.id } }));
              cancelLasso();
            }}
            className="w-8 h-8 flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white rounded-lg transition-colors cursor-pointer"
            title="Cancel & Revert Erase Session"
            aria-label="Cancel Eraser"
          >
            <Icons.X className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1.5 flex-nowrap">
        {/* Conditional SVG Inline Text/Color Badge Editor */}
        <SvgBadgeToolsDropdown
          layer={layer}
          handleUpdateLayer={handleUpdateLayer}
          pillBase={pillBase}
          pillActive={pillActive}
          pillIdle={pillIdle}
        />

        {/* 1. Primary 1-Click Hero Action: Remove BG (icon + concise BG label) */}
        <button
          type="button"
          onClick={handleRemoveBackground}
          disabled={isRemovingBg}
          title="Remove Background (AI)"
          aria-label="Remove Background"
          className={`${pillBase} ${pillIdle} px-2 disabled:opacity-50`}
        >
          {isRemovingBg ? (
            <Icons.RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-200" />
          ) : (
            <Icons.Scissors className="w-3.5 h-3.5 text-zinc-200" />
          )}
          <span className="hidden 2xl:inline">Remove BG</span>
          <span className="2xl:hidden">BG</span>
          {!isPro && <Icons.Lock className="w-2.5 h-2.5 text-amber-400 ml-0.5" />}
        </button>

        {/* 2. Unified AI Image Studio Dropdown (Edit / Explode / Light & 3D / Expand / Enhance & Remix) */}
        <div className="relative">
          <button
            ref={aiStudioBtnRef}
            type="button"
            data-testid="image-nb3-edit-btn"
            onClick={() => setShowAiStudio((v) => !v)}
            disabled={isAnyAiBusy}
            aria-expanded={showAiStudio}
            title="AI Image Studio — Edit, Explode Layers, Harmonize, Relight, 3D Turn, Expand & Upscale"
            className={`${pillBase} px-2 ${showAiStudio ? pillActive : 'bg-white/[0.08] border-white/20 text-white hover:bg-white/15'} disabled:opacity-50`}
          >
            {isAnyAiBusy ? (
              <Icons.RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Icons.Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{isAnyAiBusy ? 'Working...' : 'AI'}</span>
            <Icons.ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          <Dropdown
            anchorRef={aiStudioBtnRef}
            isOpen={showAiStudio}
            onClose={() => setShowAiStudio(false)}
            align="left"
            className="w-80 p-3 bg-[#101013] border border-white/15 rounded-xl shadow-2xl space-y-3"
          >
            {/* Studio Tab Switcher */}
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-black/40 border border-white/10">
              {(
                [
                  { id: 'edit', label: 'Edit' },
                  { id: 'explode', label: 'Explode' },
                  { id: 'light3d', label: 'Light & 3D' },
                  { id: 'expand', label: 'Expand' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAiTab(tab.id)}
                  className={`py-1 rounded-md text-[10px] font-bold transition-colors ${
                    aiTab === tab.id ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: AI Edit + Quick 1-Click AI Actions */}
            {aiTab === 'edit' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1">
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
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => void handleNb3SmartEdit(chip.prompt)}
                      className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/12 border border-white/10 text-[10px] font-medium text-zinc-200 hover:text-white transition-colors"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2">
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
                    placeholder="Describe edit or recolor..."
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

                {/* Consolidated 1-Click AI Actions (previously 9 separate top-bar buttons!) */}
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block">
                    1-Click Studio Actions
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplyContactShadow(activeShadowPreset)}
                      className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-left text-[10px] font-semibold text-white flex items-center gap-1.5"
                    >
                      <Icons.Layers className="w-3 h-3 shrink-0" />
                      <span>Contact Shadow</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleInstantColorTempMatch}
                      className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-left text-[10px] font-semibold text-white flex items-center gap-1.5"
                    >
                      <Icons.Palette className="w-3 h-3 shrink-0" />
                      <span>Match Color ($0)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="image-harmonize-btn"
                      onClick={() => void handleHarmonizeWithScene()}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.Wand className="w-3 h-3 shrink-0" />
                      <span>AI Harmonize</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiStudio(false);
                        onUpscale?.(layer.id);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.TrendingUp className="w-3 h-3 shrink-0" />
                      <span>Upscale 2x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiStudio(false);
                        onEnhance?.(layer.id);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.Sparkles className="w-3 h-3 shrink-0" />
                      <span>Auto Enhance</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiStudio(false);
                        onRetouch?.(layer.id);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.User className="w-3 h-3 shrink-0" />
                      <span>Face Retouch</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiStudio(false);
                        _onVectorize?.(layer.id);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.Zap className="w-3 h-3 shrink-0" />
                      <span>Vectorize</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRerollAsset()}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.RefreshCw className="w-3 h-3 shrink-0" />
                      <span>Re-Roll AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiStudio(false);
                        void (useStore.getState() as any).stealAndRemixFromImageLayer?.(layer.id);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.Layers className="w-3 h-3 shrink-0" />
                      <span>Brand Remix 3x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiStudio(false);
                        onRemix ? onRemix(layer.id) : setActiveTab(NavTab.ASSISTANT);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-left text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5"
                    >
                      <Icons.Sparkles className="w-3 h-3 shrink-0" />
                      <span>Remix with Agent</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Explode Layers */}
            {aiTab === 'explode' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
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
                  <span className="text-zinc-400">Mode</span>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'qwen', label: 'Photo' },
                        { id: 'nano-banana-3', label: 'Cutout' },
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
                    onClick={() => void handleDecomposeLayers('full', explodeLayerCount)}
                    className="w-full text-left p-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-white">Explode Objects + Live Text</span>
                      <span
                        data-testid="credit-cost-badge"
                        className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] font-mono text-zinc-200"
                      >
                        {formatCreditCost(AI_CREDIT_COSTS.explodeFull)}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecomposeLayers('text_only', explodeLayerCount)}
                    className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-zinc-100">Grab Editable Text Only</span>
                      <span
                        data-testid="credit-cost-badge"
                        className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] font-mono text-zinc-300"
                      >
                        {formatCreditCost(AI_CREDIT_COSTS.explodeTextOnly)}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecomposeLayers('rgba_only', explodeLayerCount)}
                    className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-zinc-100">
                        Split Visual Layers ({explodeLayerCount}L)
                      </span>
                      <span
                        data-testid="credit-cost-badge"
                        className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] font-mono text-zinc-300"
                      >
                        {formatCreditCost(AI_CREDIT_COSTS.explodeRgbaOnly)}
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: AI Relight & 3D Camera Turn */}
            {aiTab === 'light3d' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                    <span>AI Relight</span>
                    {layer.relight?.enabled && (
                      <button
                        type="button"
                        onClick={() => handleUpdateLayer({ relight: undefined })}
                        className="text-zinc-400 hover:text-white underline normal-case font-medium"
                      >
                        Clear
                      </button>
                    )}
                  </div>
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
                    className="relative w-full h-24 rounded-xl border border-white/15 bg-[#09090c] overflow-hidden cursor-crosshair select-none"
                    style={{
                      backgroundImage: `radial-gradient(circle at ${Math.round(relightX * 100)}% ${Math.round(relightY * 100)}%, ${relightColor}66 0%, transparent 70%)`,
                    }}
                  >
                    <div
                      className="absolute w-3.5 h-3.5 -ml-1.5 -mt-1.5 rounded-full border-2 border-white shadow-[0_0_14px_rgba(255,255,255,0.8)] pointer-events-none"
                      style={{
                        left: `${Math.round(relightX * 100)}%`,
                        top: `${Math.round(relightY * 100)}%`,
                        backgroundColor: relightColor,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      {RELIGHT_COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            updateLiveRelightPreview({ color: preset.color, ambientTone: preset.tone, enabled: true })
                          }
                          className={`w-4 h-4 rounded-full border ${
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
                      type="range"
                      aria-label="Relight intensity"
                      min={15}
                      max={100}
                      value={relightIntensity}
                      onChange={(e) => updateLiveRelightPreview({ intensity: Number(e.target.value), enabled: true })}
                      className="w-24 h-1 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="apply-nb3-relight-btn"
                    onClick={() => void handleApplyPhysicalRelight()}
                    disabled={isRelighting}
                    className="w-full py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold transition-colors disabled:opacity-40"
                  >
                    {isRelighting ? 'Relighting...' : 'Apply AI Relight'}
                  </button>
                </div>

                <div className="pt-2.5 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                    <span>AI 3D Turn</span>
                    <label className="flex items-center gap-1.5 text-[9px] text-zinc-400 normal-case font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rotateKeepAlpha}
                        onChange={(e) => setRotateKeepAlpha(e.target.checked)}
                        className="w-3 h-3 accent-white rounded"
                      />
                      Keep Alpha
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ROTATE_OBJECT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => void handleRotateObjectAngle(preset.id)}
                        disabled={isRotatingObject}
                        className="px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 border border-white/10 text-[10px] font-semibold text-zinc-200 hover:text-white text-left truncate disabled:opacity-40"
                        title={preset.label}
                      >
                        {preset.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Item 37: 1-Click Studio Backdrop Swap with Perspective Contact Shadow ($0) */}
                <div className="pt-2.5 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                    <span>1-Click Backdrop Swap</span>
                    <span className="text-[9px] font-mono text-emerald-300">$0 + Shadow</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STUDIO_BACKDROP_PRESETS.map((bgPreset) => (
                      <button
                        key={bgPreset.id}
                        type="button"
                        data-testid={`image-backdrop-swap-${bgPreset.id}`}
                        onClick={() => handleStudioBackdropSwap(bgPreset.id)}
                        className="px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 border border-white/10 text-[10px] font-semibold text-zinc-200 hover:text-white text-left flex items-center gap-1.5 cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: bgPreset.baseHex }}
                        />
                        <span className="truncate">{bgPreset.label}</span>
                      </button>
                    ))}
                  </div>
                  <input
                    ref={customBackdropInputRef}
                    type="file"
                    accept="image/*"
                    data-testid="image-backdrop-custom-photo-input"
                    onChange={(e) => void handleCustomPhotoBackdropUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="image-backdrop-custom-photo-btn"
                    disabled={isAnalyzingSceneBackdrop}
                    onClick={() => customBackdropInputRef.current?.click()}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[10px] font-semibold text-zinc-100 hover:text-white flex items-center justify-between gap-1.5 cursor-pointer disabled:opacity-45 transition-colors"
                    title="Upload your own room, tabletop, or street photo — Kreathief auto-detects the horizon, camera pitch, floor color, and directional shadow"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Icons.Layers className="w-3 h-3 shrink-0 text-emerald-300" />
                      <span className="truncate">
                        {isAnalyzingSceneBackdrop
                          ? 'Analyzing Scene Horizon...'
                          : 'Upload Scene Photo (Auto Perspective)'}
                      </span>
                    </span>
                    <span className="text-[9px] font-mono text-zinc-400 shrink-0">MoGe</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: AI Magic Expand (Outpaint) */}
            {aiTab === 'expand' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white">AI Magic Expand</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] font-mono text-zinc-300">
                    {formatCreditCost(AI_CREDIT_COSTS.magicExpand)}
                  </span>
                </div>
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
                      className={`px-1.5 py-1 rounded-lg text-[10px] font-semibold border transition-all truncate ${
                        expandPreset === opt.id
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                          : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(['center', 'left', 'right', 'top', 'bottom'] as const).map((anchorOpt) => (
                    <button
                      key={anchorOpt}
                      type="button"
                      disabled={expandPreset === 'artboard'}
                      onClick={() => setExpandAnchor(anchorOpt)}
                      className={`py-1 rounded-md text-[9px] font-semibold capitalize border transition-all disabled:opacity-35 ${
                        expandAnchor === anchorOpt && expandPreset !== 'artboard'
                          ? 'bg-white/20 text-white border-white/35'
                          : 'bg-white/5 hover:bg-white/10 text-zinc-400 border-white/10'
                      }`}
                    >
                      {anchorOpt}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={expandPrompt}
                  onChange={(e) => setExpandPrompt(e.target.value)}
                  placeholder="Optional: continue studio backdrop..."
                  aria-label="Outpaint scene continuation prompt"
                  className="w-full bg-[#0A0A0C] border border-white/15 focus:border-white/35 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isExpanding}
                  onClick={() => {
                    if (!isPro) {
                      handleMagicExpand();
                      return;
                    }
                    const hint = expandPrompt.trim() || undefined;
                    setShowAiStudio(false);
                    void useStore.getState().onMagicExpand(layer.id, expandPreset, hint, expandAnchor);
                  }}
                  className="w-full py-1.5 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white disabled:opacity-40 text-[#0A0A0C] text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5"
                >
                  <Icons.Maximize className="w-3.5 h-3.5" />
                  <span>{isExpanding ? 'Expanding...' : 'Expand Image'}</span>
                </button>
              </div>
            )}
          </Dropdown>
        </div>

        {/* 3. Direct 1-Click Image Pixel Eraser Icon */}
        <IconButton
          data-testid="image-eraser-btn"
          onClick={() => setRefineBrushMode('erase')}
          title="Image Eraser (E) — Soft-feathered pixel erase & restore"
          aria-label="Image Eraser"
        >
          <Icons.Eraser className="w-3.5 h-3.5" />
        </IconButton>

        {/* 4. AI Retype Icon (Font Finder & Editable Text Extractor) */}
        <AiRetypeControl layer={layer} onUpdateImageSrc={(newSrc) => handleUpdateLayer({ src: newSrc })} iconOnly />

        {/* 4. Unified Cutout & Mask Tools Icon Dropdown (Smart Mask, Lasso, Clean Up Brush, Object Cutout) */}
        <div className="relative">
          <button
            ref={cutoutBtnRef}
            type="button"
            onClick={() => setShowCutoutMenu((v) => !v)}
            aria-expanded={showCutoutMenu}
            aria-label="Cutout and Mask Tools"
            title="Cutout & Mask — Smart Mask, Lasso, Clean Up Brush & Object Cutout"
            className={`relative flex items-center justify-center w-8 h-8 rounded-lg border transition-all cursor-pointer ${
              showCutoutMenu || isAnyCutoutActive
                ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Icons.Target className="w-3.5 h-3.5" />
            {isAnyCutoutActive && !showCutoutMenu && (
              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" />
            )}
          </button>

          <Dropdown
            anchorRef={cutoutBtnRef}
            isOpen={showCutoutMenu}
            onClose={() => setShowCutoutMenu(false)}
            align="left"
          >
            <div className="w-64 p-3 bg-[#101013] border border-white/15 rounded-xl shadow-2xl space-y-2.5">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                Cutout &amp; Mask
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsSmartMaskMode(!isSmartMaskMode);
                    setShowCutoutMenu(false);
                  }}
                  className={`py-2 px-1.5 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-1 transition-colors ${
                    isSmartMaskMode
                      ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                      : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icons.Target className="w-3.5 h-3.5" />
                  <span>Smart</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsLassoMode(!isLassoMode);
                    setShowCutoutMenu(false);
                  }}
                  className={`py-2 px-1.5 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-1 transition-colors ${
                    isLassoMode
                      ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                      : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icons.Brush className="w-3.5 h-3.5" />
                  <span>Lasso</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRefineBrushMode(refineBrushMode === 'none' ? 'erase' : 'none');
                    setShowCutoutMenu(false);
                  }}
                  className={`py-2 px-1.5 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-1 transition-colors ${
                    refineBrushMode !== 'none'
                      ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                      : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icons.Eraser className="w-3.5 h-3.5" />
                  <span>Clean Up</span>
                </button>
              </div>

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
                className="pt-2 border-t border-white/10 space-y-1.5"
              >
                <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block">
                  Cut Out by Description
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={cutoutPrompt}
                    onChange={(e) => setCutoutPrompt(e.target.value)}
                    placeholder='e.g. "red sneaker"...'
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-black/40 border border-white/10 focus:border-white/35 text-[11px] text-white placeholder-zinc-500 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!cutoutPrompt.trim() || isCuttingOut}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold disabled:opacity-40"
                  >
                    {isCuttingOut ? '...' : 'Cut'}
                  </button>
                </div>
              </form>
            </div>
          </Dropdown>
        </div>

        <Divider />

        {/* 5. Essential Direct Photo Manipulation Icons: Crop + Flip H/V */}
        <div className="flex items-center gap-0.5">
          <IconButton onClick={onCrop} title="Crop Image" aria-label="Crop Image">
            <Icons.Crop className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={() => handleUpdateLayer({ flipX: !layer.flipX })}
            active={Boolean(layer.flipX)}
            title="Flip Horizontal"
            aria-label="Flip Horizontal"
          >
            <Icons.FlipHorizontal className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={() => handleUpdateLayer({ flipY: !layer.flipY })}
            active={Boolean(layer.flipY)}
            title="Flip Vertical"
            aria-label="Flip Vertical"
          >
            <Icons.FlipVertical className="w-3.5 h-3.5" />
          </IconButton>
        </div>

        {/* 6. Unified Filters, Adjust, Blur & Tint Popover (single icon!) */}
        <ImagePhotoGradeMenus
          layer={layer}
          handleUpdateLayer={handleUpdateLayer}
          externalOpen={showFilters}
          onExternalOpenChange={setShowFilters}
        />

        {/* 6b. 1-Click Auto Contact Shadow & Floor Grounding ($0) */}
        <div className="relative">
          <IconButton
            ref={shadowMenuBtnRef}
            data-testid="cutout-contact-shadow-btn"
            onClick={() => setShowShadowMenu((v) => !v)}
            active={showShadowMenu}
            title="1-Click Auto Contact Shadow & Floor Grounding ($0)"
            aria-label="Auto Contact Shadow"
          >
            <Icons.Sun className="w-3.5 h-3.5" />
          </IconButton>
          <Dropdown
            anchorRef={shadowMenuBtnRef}
            isOpen={showShadowMenu}
            onClose={() => setShowShadowMenu(false)}
            align="left"
          >
            <div className="w-60 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3 space-y-2.5 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest">
                  Floor Contact Shadow
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-zinc-200">$0</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CONTACT_SHADOW_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`contact-shadow-preset-${preset.id}`}
                    onClick={() => handleApplyContactShadow(preset.id)}
                    className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                      activeShadowPreset === preset.id
                        ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                        : 'bg-white/[0.04] hover:bg-white/10 border-white/10 text-zinc-200 hover:text-white'
                    }`}
                    title={preset.description}
                  >
                    <div className="text-[10px] font-bold leading-tight">{preset.shortLabel}</div>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => handleApplyContactShadow(activeShadowPreset)}
                className="w-full py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold transition-colors cursor-pointer"
              >
                Apply Floor Grounding
              </button>
            </div>
          </Dropdown>
        </div>

        {/* 6c. 1-Click Automatic Cutout Color & Temperature Match ($0) */}
        <IconButton
          data-testid="cutout-color-match-btn"
          onClick={handleInstantColorTempMatch}
          onContextMenu={(e: React.MouseEvent<HTMLButtonElement>) => {
            e.preventDefault();
            handleResetColorTempMatch();
          }}
          active={Boolean(layer.colorTint?.enabled)}
          title="1-Click Match Cutout Color & Temperature to Poster ($0) — Right-click to reset"
          aria-label="Match Poster Color and Temperature"
        >
          <Icons.Palette className="w-3.5 h-3.5" />
        </IconButton>

        {/* 7. Quick Mockup Icon */}
        <div className="relative">
          <IconButton
            ref={mockupBtnRef}
            onClick={() => setShowMockupMenu((v) => !v)}
            active={showMockupMenu}
            title="Apply to 3D Mockup"
            aria-label="Apply to 3D Mockup"
          >
            <Icons.Shirt className="w-3.5 h-3.5" />
          </IconButton>
          <Dropdown
            anchorRef={mockupBtnRef}
            isOpen={showMockupMenu}
            onClose={() => setShowMockupMenu(false)}
            align="left"
          >
            <div className="w-60 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3 animate-fadeIn backdrop-blur-xl">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2.5 block">
                Quick Mockups
              </span>
              <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                {[
                  { id: 'tshirt_flat', name: 'T-Shirt', icon: <Icons.Shirt className="w-3.5 h-3.5" /> },
                  { id: 'mug', name: 'Mug', icon: <Icons.Coffee className="w-3.5 h-3.5" /> },
                  { id: 'iphone_mockup', name: 'iPhone', icon: <Icons.Smartphone className="w-3.5 h-3.5" /> },
                  { id: 'macbook', name: 'MacBook', icon: <Icons.Monitor className="w-3.5 h-3.5" /> },
                  { id: 'tote_bag', name: 'Tote Bag', icon: <Icons.ShoppingBag className="w-3.5 h-3.5" /> },
                  { id: 'poster_wall', name: 'Poster', icon: <Icons.FileImage className="w-3.5 h-3.5" /> },
                ].map((mockup) => (
                  <button
                    key={mockup.id}
                    type="button"
                    onClick={handleApplyMockup}
                    className="p-2 bg-white/[0.04] hover:bg-white/10 border border-white/10 hover:border-white/25 rounded-lg transition-all flex items-center gap-2 text-left text-zinc-200 hover:text-white"
                  >
                    {mockup.icon}
                    <span className="text-[10px] font-semibold">{mockup.name}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleApplyMockup}
                className="w-full py-1.5 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-1.5"
              >
                <Icons.Grid className="w-3 h-3" />
                <span>All Mockups</span>
              </button>
            </div>
          </Dropdown>
        </div>

        {/* Conditional Active Mask / Selection Actions */}
        {layer.maskPath && (
          <>
            <Divider />
            <div className="flex bg-[#16161A] rounded-lg border border-white/25 p-0.5 shadow-lg gap-1">
              <IconButton
                onClick={() => handleEraseObject(layer, layer.maskPath!)}
                loading={isProcessing}
                title="Erase Object (AI)"
              >
                <Icons.Trash2 className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton
                onClick={() => handleMagicExtract(layer, layer.maskPath!)}
                loading={isProcessing}
                title="Magic Extract (Separate Layer)"
              >
                <Icons.Layers className="w-3.5 h-3.5" />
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
                  placeholder="AI Fill..."
                  className="w-28 bg-[#0A0A0C] border border-white/15 focus:border-white/35 rounded-md px-2 py-1 text-[10px] text-white placeholder-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isProcessing || !lassoFillPrompt.trim()}
                  className="px-2 py-1 rounded-md bg-[#FAFAFA] hover:bg-white disabled:opacity-35 text-[#0A0A0C] text-[10px] font-bold"
                >
                  Fill
                </button>
              </form>
            </div>
          </>
        )}

        {/* Conditional Inpaint Patches List */}
        {layer.inpaintNodes && layer.inpaintNodes.length > 0 && (
          <div className="relative">
            <button
              ref={patchNodesBtnRef}
              type="button"
              onClick={() => setShowPatchNodes((v) => !v)}
              className={`${pillBase} ${showPatchNodes ? pillActive : pillIdle}`}
              title="Inpaint Patches"
            >
              <Icons.Layers className="w-3.5 h-3.5" />
              <span>{layer.inpaintNodes.length}</span>
            </button>
            <Dropdown
              anchorRef={patchNodesBtnRef}
              isOpen={showPatchNodes}
              onClose={() => setShowPatchNodes(false)}
              align="left"
            >
              <div className="w-52 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3 space-y-2 backdrop-blur-xl">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Inpaint Patches
                </span>
                {layer.inpaintNodes.map((node, i) => (
                  <div
                    key={node.id}
                    className="flex items-center justify-between bg-white/5 border border-white/10 rounded-lg p-2"
                  >
                    <span className="text-[10px] text-zinc-200 font-semibold truncate flex-1">Patch {i + 1}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const newNodes = [...layer.inpaintNodes!];
                          newNodes[i] = { ...node, enabled: !node.enabled };
                          handleUpdateLayer({ inpaintNodes: newNodes });
                        }}
                        className="text-zinc-400 hover:text-white"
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
                        type="button"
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
        )}

        {/* Conditional Active Lasso Selection Controls */}
        {isLassoMode && (
          <>
            <Divider />
            <button
              type="button"
              onClick={doneLasso}
              className="px-2.5 h-8 flex items-center gap-1 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold rounded-lg"
            >
              <Icons.Check className="w-3.5 h-3.5" />
              Done
            </button>
            <button
              type="button"
              onClick={cancelLasso}
              className="w-8 h-8 flex items-center justify-center bg-white/5 hover:bg-white/10 text-zinc-300 rounded-lg"
              title="Cancel"
              aria-label="Cancel"
            >
              <Icons.X className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    );
  }
);

ImageTools.displayName = 'ImageTools';
