import { log } from '../../utils/log';
import type { StoreState } from '../useStore';

import { StateCreator } from 'zustand';
import {
  AppMode,
  AspectRatio,
  GenerationQuality,
  ShapeLayer,
  ImageLayer,
  Layer,
  TextLayer,
  StyleReference,
  ReferenceAspect,
  ReferenceAppliedMode,
  ReferenceStrength,
  PromptArchetype,
} from '../../types';
import { CURATED_STYLE_PRESETS, presetToStyleReference } from '../../config/stylePresets';
import type { VectorizeOptions } from '../../services/vectorizerService';
import { safeParseJSON } from '../../utils/errorHandling';
import type { SchemaType } from '@google/generative-ai';
import { v4 as uuidv4 } from '../../utils/uuid';
import { DEFAULT_CORNER_RADIUS } from '../../constants';
import { getErrorDetails, getAIErrorMessage } from '../../utils/errorMessages';
import {
  computeOutpaintPlan,
  buildOutpaintPrompt,
  type ExpandAspectPreset,
  type ExpandAnchor,
} from '../../utils/outpaintGeometry';
import { DEFAULT_IMAGE_MODEL } from '../../config/imageModels';

let geminiServiceModulePromise: Promise<typeof import('../../services/geminiService')> | null = null;
const loadGeminiService = () => {
  if (!geminiServiceModulePromise) {
    geminiServiceModulePromise = import('../../services/geminiService');
  }
  return geminiServiceModulePromise;
};

export interface AISlice {
  prompt: string;
  negativePrompt: string;
  aspectRatio: AspectRatio;
  quality: GenerationQuality;
  isGenerating: boolean;
  lastGeneratedImageUrl: string | null;
  selectedImageModel: string;
  useBrandInPrompts: boolean;
  /** Reference image + which of its facets should steer generation. */
  styleReference: StyleReference | null;
  referenceStrength: ReferenceStrength;
  promptArchetype: PromptArchetype;
  /** Campaign intent folded into every generation prompt. */
  campaignGoal: string;

  setPrompt: (prompt: string) => void;
  setNegativePrompt: (negativePrompt: string) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  setQuality: (quality: GenerationQuality) => void;
  setSelectedImageModel: (modelId: string) => void;
  setUseBrandInPrompts: (enabled: boolean) => void;
  setReferenceStrength: (strength: ReferenceStrength) => void;
  setPromptArchetype: (archetype: PromptArchetype) => void;
  setCampaignGoal: (goal: string) => void;
  applyPresetStyleReference: (presetId: string) => void;
  /** Stores the reference immediately, then fills in vision analysis asynchronously. */
  setStyleReference: (image: string, name?: string) => Promise<void>;
  toggleReferenceAspect: (aspect: ReferenceAspect) => void;
  clearStyleReference: () => void;
  /**
   * Records how a pipeline actually consumed the reference. `referenceId` guards against a
   * late report stamping a reference the user has since replaced.
   */
  setReferenceAppliedMode: (mode: ReferenceAppliedMode, referenceId?: string) => void;

  // Refactored Core AI Actions with redundancy
  generateImage: () => Promise<void>;
  generateLayerAwareDesign: (promptOverride?: string) => Promise<void>;
  vectorizeLayer: (id: string, options: VectorizeOptions) => Promise<void>;
  decomposeImageLayer: (id: string, numLayers?: number) => Promise<void>;
  onRmBg: (id: string) => Promise<void>;
  cutoutObject: (id: string, objectPrompt: string) => Promise<void>;
  onRemix: (id: string, promptOverride?: string) => Promise<void>;
  onMagicExpand: (
    id: string,
    targetAspectRatio?: ExpandAspectPreset,
    promptHint?: string,
    anchor?: ExpandAnchor
  ) => Promise<void>;
  onEnhance: (id: string) => Promise<void>;
  onUpscale: (id: string) => Promise<void>;
  onRetouch: (id: string) => Promise<void>;
  suggestFontPairing: (textLayerId: string) => Promise<void>;
  harmonizeArtboardTypography: (customPairing?: any) => Promise<void>;
  generateAutoLayouts: () => Promise<void>;
  applyStyleFromImage: (base64Image: string) => Promise<void>;
  extractPhotoColors: (layerId: string) => Promise<void>;
  generateTextTexture: (layerId: string) => Promise<void>;
  autoRenameLayers: () => Promise<void>;
  handleToneRewrite: (id: string, instruction: string) => Promise<void>;

  handleConvertToPath: (id: string) => void;
  handleUpdateCanvasSize: (size: any) => void;
  handleApplyTemplate: (template: any) => void;
  handleDrawingComplete: (pathData: string) => void;
  handleVectorDrawingComplete: (pathData: string, stroke: any) => void;

  // Vector editing operations
  handleBooleanOperation: (operation: 'union' | 'subtract' | 'intersect' | 'exclude') => void;
  handleJoinPaths: () => Promise<void> | void;
}

export const createAISlice: StateCreator<StoreState, [], [], AISlice> = (set, get) => ({
  prompt: '',
  negativePrompt: '',
  aspectRatio: AspectRatio.SQUARE,
  quality: 'standard',
  isGenerating: false,
  lastGeneratedImageUrl: null,
  selectedImageModel: DEFAULT_IMAGE_MODEL,
  useBrandInPrompts: true,
  styleReference: null,
  referenceStrength: 'balanced',
  promptArchetype: 'cinematic',
  campaignGoal: '',

  setPrompt: (prompt) => set({ prompt }),
  setNegativePrompt: (negativePrompt) => set({ negativePrompt }),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),
  setQuality: (quality) => set({ quality }),
  setSelectedImageModel: (selectedImageModel) => set({ selectedImageModel }),
  setUseBrandInPrompts: (useBrandInPrompts) => set({ useBrandInPrompts }),
  setReferenceStrength: (referenceStrength) => {
    set({ referenceStrength });
    const current = get().styleReference;
    if (current) {
      set({ styleReference: { ...current, strength: referenceStrength } });
    }
  },
  setPromptArchetype: (promptArchetype) => set({ promptArchetype }),
  setCampaignGoal: (campaignGoal) => set({ campaignGoal }),

  applyPresetStyleReference: (presetId) => {
    const preset = CURATED_STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) {
      return;
    }
    const ref = presetToStyleReference(preset);
    ref.strength = get().referenceStrength;
    set({ styleReference: ref });
    get().addToast?.(`Applied style preset: ${preset.name}`, 'success');
  },

  clearStyleReference: () => set({ styleReference: null }),

  setReferenceAppliedMode: (appliedMode, referenceId) => {
    const current = get().styleReference;
    // Drop a late report for a reference the user has already swapped out.
    if (!current || (referenceId && current.id !== referenceId)) {
      return;
    }
    set({ styleReference: { ...current, appliedMode } });
  },

  toggleReferenceAspect: (aspect: ReferenceAspect) => {
    const current = get().styleReference;
    if (!current) {
      return;
    }
    set({
      styleReference: {
        ...current,
        aspects: current.aspects.includes(aspect)
          ? current.aspects.filter((a) => a !== aspect)
          : [...current.aspects, aspect],
      },
    });
  },

  setStyleReference: async (image, name) => {
    const reference: StyleReference = {
      id: uuidv4(),
      image,
      name,
      // Sensible default: borrow the look, not the subject or layout.
      aspects: ['style', 'palette', 'mood'],
      analysisStatus: 'analyzing',
      strength: get().referenceStrength,
    };
    set({ styleReference: reference });

    try {
      const geminiService = await loadGeminiService();
      const extracted = await geminiService.analyzeReferenceImage(image);
      // Guard against a newer reference having replaced this one mid-flight.
      if (get().styleReference?.id !== reference.id) {
        return;
      }
      set({ styleReference: { ...reference, extracted, analysisStatus: 'ready' } });
    } catch (error) {
      log.error('Reference image analysis failed', error);
      if (get().styleReference?.id !== reference.id) {
        return;
      }
      // Not fatal: a model with native conditioning still receives the raw image.
      set({
        styleReference: {
          ...reference,
          analysisStatus: 'failed',
          analysisError: getErrorDetails(error).message,
        },
      });
      get().addToast?.('Could not analyze the reference image — style hints will be limited.', 'warning');
    }
  },

  generateImage: async () => {
    const { prompt, aspectRatio, quality, addImageLayer, selectedImageModel, useBrandInPrompts, styleReference } =
      get();
    if (!prompt) {
      return;
    }

    // Check if the user intends to create an editable multi-layer design
    const lower = prompt.toLowerCase();
    const isLayerAwareIntent =
      (get() as any).mode === AppMode.MULTI_LAYER ||
      lower.includes('multi-layer') ||
      lower.includes('editable design') ||
      lower.includes('editable layers');

    if (isLayerAwareIntent) {
      return get().generateLayerAwareDesign();
    }

    set({ isGenerating: true });
    try {
      // Opt-in: steer the generation with the active brand kit's colors/fonts
      const activeBrandKit = useBrandInPrompts
        ? get().brandKits?.find((bk) => bk.id === get().activeBrandKitId)
        : undefined;

      const { generateImageWithModel, composeGenerationPrompt } = await import('../../services/imageGenService');

      const fullPrompt = composeGenerationPrompt({
        prompt,
        brandKit: activeBrandKit,
        styleReference,
        campaignGoal: get().campaignGoal,
        negativePrompt: get().negativePrompt,
        referenceStrength: get().referenceStrength,
        archetype: get().promptArchetype,
      });

      // Unified path: user-selected model via Fal, native reference conditioning when the
      // model supports it, descriptor + Freepik fallback otherwise.
      const imageUrl = await generateImageWithModel(fullPrompt, {
        modelId: selectedImageModel,
        aspectRatio,
        quality,
        styleReference,
        // Record how the reference was really used so the panel can say so plainly.
        onReferenceApplied: (mode) => get().setReferenceAppliedMode(mode, styleReference?.id),
      });

      if (imageUrl) {
        set({ lastGeneratedImageUrl: imageUrl });
        addImageLayer(imageUrl, `AI: ${prompt.slice(0, 20)}...`);
        get().addToast?.('AI image added to canvas!', 'success');
      }
    } catch (error) {
      log.error('All Generation methods failed', error, { prompt, aspectRatio, quality });
      get().addToast?.('Generation failed. Please try again.', 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  generateLayerAwareDesign: async (promptOverride?: string) => {
    const promptText = promptOverride || get().prompt;
    if (!promptText) {
      get().addToast?.('Please enter a prompt to generate an editable design.', 'info');
      return;
    }

    // Route through the unified autonomous Agent workflow (multi-artboard streaming,
    // native media + vector layers, single server-side credit billing).
    set({ isGenerating: true });
    try {
      await get().runAgenticWorkflow(promptText);
    } catch (err) {
      log.error('generateLayerAwareDesign failed', err);
      get().addToast?.('Layer-aware design generation failed. Please try again.', 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  vectorizeLayer: async (id, options) => {
    const { artboards, activeArtboardId, deleteLayer, addLayers, saveToHistory, updateLayer } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    set({ isGenerating: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      // Primary: Recraft Vectorize (image-to-SVG)
      let svgMarkup: string | undefined;
      if (aiModelsService.isConfigured() && layer.src) {
        try {
          const recraftResult = await aiModelsService.vectorizeImageRecraft(layer.src);
          if (recraftResult) {
            if (recraftResult.startsWith('http')) {
              const svgRes = await fetch(recraftResult);
              if (svgRes.ok) {
                const text = await svgRes.text();
                if (text.includes('<svg')) {
                  svgMarkup = text;
                }
              }
            } else if (recraftResult.includes('<svg') || recraftResult.trim().startsWith('M')) {
              svgMarkup = recraftResult;
            }
          }
        } catch (e) {
          log.warn('Recraft Vectorize failed, falling back to local tracer', { error: e });
        }
      }

      saveToHistory();

      if (svgMarkup && !svgMarkup.includes('<svg')) {
        // Single raw pathData string
        addLayers([
          {
            id: uuidv4(),
            type: 'path',
            name: 'AI Vector Path',
            pathData: svgMarkup,
            color: '#000000',
            x: layer.x,
            y: layer.y,
            width: layer.width,
            height: layer.height,
            rotation: layer.rotation,
            opacity: layer.opacity,
            visible: true,
            locked: false,
            cornerRadius: DEFAULT_CORNER_RADIUS,
            blendMode: 'normal',
          } as any,
        ]);
        deleteLayer(id);
      } else {
        // Parse Recraft SVG or fall back to high-detail Local ImageTracer
        const { vectorizerService } = await import('../../services/vectorizerService');
        const svgString =
          svgMarkup ||
          (await vectorizerService.traceImage(layer.src, {
            numberofcolors: Math.max(options?.numberofcolors || 16, 12),
            ltres: 0.3,
            qtres: 0.3,
            pathomit: 4,
            ...options,
          }));
        const pathElements = vectorizerService.extractPaths(svgString);

        const groupId = uuidv4();
        const newPaths: ShapeLayer[] = pathElements.map((p) => ({
          id: uuidv4(),
          type: 'path',
          name: 'Vector Path',
          pathData: p.d,
          color: p.fill,
          x: layer.x,
          y: layer.y,
          width: layer.width,
          height: layer.height,
          rotation: layer.rotation,
          opacity: layer.opacity,
          visible: true,
          locked: false,
          groupId: groupId,
          cornerRadius: DEFAULT_CORNER_RADIUS,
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
            ...(layer.filters || {}),
          },
          blendMode: 'normal',
          skewX: 0,
          skewY: 0,
          perspective: 0,
          rotateX: 0,
          rotateY: 0,
        }));
        addLayers(newPaths);
        deleteLayer(id);
      }
    } catch (e) {
      log.error('Vectorization failed', e, { layerId: id, options });
      updateLayer(id, { isProcessing: false });
      const { addToast } = get();
      const details = getErrorDetails(e);
      addToast?.(`Vectorization failed: ${details.message}`, 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  decomposeImageLayer: async (id, numLayers = 4) => {
    const { artboards, activeArtboardId, addLayers, updateLayer, deleteLayer, saveToHistory, addToast } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    set({ isGenerating: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      const layerUrls = await aiModelsService.decomposeImageIntoLayers(layer.src, numLayers);
      if (layerUrls && layerUrls.length > 0) {
        saveToHistory();
        const decomposedLayers: ImageLayer[] = layerUrls.map((url, idx) => ({
          ...layer,
          id: uuidv4(),
          name: `${layer.name || 'Image'} — Layer ${idx + 1}`,
          src: url,
          isProcessing: false,
        }));
        addLayers(decomposedLayers);
        deleteLayer(id);
        addToast?.(`Decomposed image into ${decomposedLayers.length} editable RGBA layers`, 'success');
      } else {
        updateLayer(id, { isProcessing: false });
        addToast?.('Layer decomposition returned no sub-layers', 'warning');
      }
    } catch (error) {
      log.error('Layer decomposition failed', error, { layerId: id });
      updateLayer(id, { isProcessing: false });
      addToast?.(`Layer decomposition failed: ${getErrorDetails(error).message}`, 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  onRemix: async (id, promptOverride) => {
    const prompt = promptOverride?.trim();
    if (!prompt) {
      get().addToast?.('Enter a remix style prompt in the AI panel to remix this image', 'info');
      return;
    }

    const { artboards, activeArtboardId, updateLayer, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    set({ isGenerating: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      let newSrc: string | undefined;

      // Primary: FLUX.2 [pro] Edit
      if (typeof aiModelsService?.isConfigured === 'function' && aiModelsService.isConfigured()) {
        try {
          newSrc = await aiModelsService.editImageFlux2(layer.src, prompt);
        } catch (e) {
          log.warn('FLUX.2 Pro Edit failed, falling back to Gemini', { error: e });
        }
      }

      // Fallback: Gemini
      if (!newSrc) {
        const geminiService = await import('../../services/geminiService');
        newSrc = await geminiService.editImage(layer.src, prompt);
      }

      if (newSrc) {
        saveToHistory();
        updateLayer(id, { src: newSrc, isProcessing: false });
      }
    } catch (error) {
      log.error('Remix failed', error, { layerId: id, prompt });
      updateLayer(id, { isProcessing: false });
      get().addToast?.(`Remix failed: ${getErrorDetails(error).message}`, 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  onMagicExpand: async (id, targetAspectRatio = 'auto', promptHint, anchor = 'center') => {
    const { artboards, activeArtboardId, canvasSize, updateLayer, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId) || artboards[0];
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    const plan = computeOutpaintPlan({
      layerX: layer.x || 0,
      layerY: layer.y || 0,
      layerW: layer.width || 512,
      layerH: layer.height || 512,
      artboardW: artboard?.width || canvasSize?.width || 1080,
      artboardH: artboard?.height || canvasSize?.height || 1080,
      preset: targetAspectRatio,
      anchor,
    });

    const { targetW, targetH, nextX, nextY, genW, genH, drawnW, drawnH, offsetX, offsetY } = plan;
    const maskedPrompt = buildOutpaintPrompt({
      promptHint,
      expansionDirections: plan.expansionDirections,
      hasDarkPadBorder: true,
    });

    set({ isGenerating: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      let paddedDataUrl: string | undefined;
      let maskDataUrl: string | undefined;
      let didAttemptPadding = false;

      const ensurePaddedCanvas = async () => {
        if (didAttemptPadding) {
          return { base: paddedDataUrl, mask: maskDataUrl };
        }
        didAttemptPadding = true;
        if (typeof document === 'undefined' || typeof Image === 'undefined' || !aiModelsService.isConfigured()) {
          return { base: undefined, mask: undefined };
        }
        try {
          const loaded = await new Promise<{ base: string; mask: string }>((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            const timer = setTimeout(() => {
              reject(new Error('Timed out loading image for outpainting canvas'));
            }, 10000);
            img.onload = () => {
              clearTimeout(timer);
              const baseCanvas = document.createElement('canvas');
              baseCanvas.width = genW;
              baseCanvas.height = genH;
              const bCtx = baseCanvas.getContext('2d');

              const maskCanvas = document.createElement('canvas');
              maskCanvas.width = genW;
              maskCanvas.height = genH;
              const mCtx = maskCanvas.getContext('2d');

              if (!bCtx || !mCtx) {
                reject(new Error('2d context unavailable'));
                return;
              }

              bCtx.fillStyle = '#090a0f';
              bCtx.fillRect(0, 0, genW, genH);
              bCtx.drawImage(img, offsetX, offsetY, drawnW, drawnH);

              // White = outpaint region, Black inset by 6px = preserve original pixels with soft seam
              mCtx.fillStyle = '#ffffff';
              mCtx.fillRect(0, 0, genW, genH);
              mCtx.fillStyle = '#000000';
              const inset = Math.min(6, Math.floor(Math.min(drawnW, drawnH) / 6));
              mCtx.fillRect(
                offsetX + inset,
                offsetY + inset,
                Math.max(1, drawnW - inset * 2),
                Math.max(1, drawnH - inset * 2)
              );

              resolve({
                base: baseCanvas.toDataURL('image/png'),
                mask: maskCanvas.toDataURL('image/png'),
              });
            };
            img.onerror = () => {
              clearTimeout(timer);
              reject(new Error('Failed to load image for outpainting canvas'));
            };
            img.src = layer.src;
          });
          paddedDataUrl = loaded.base;
          maskDataUrl = loaded.mask;
        } catch (prepErr) {
          log.warn('Canvas padding for outpainting skipped, using direct source', { error: prepErr });
        }
        return { base: paddedDataUrl, mask: maskDataUrl };
      };

      if (!plan.useCleanSourceForNb3) {
        await ensurePaddedCanvas();
      }

      let newSrc: string | undefined;

      // Primary: Google Nano Banana 3 seamless border expansion & aspect-ratio outpainting
      if (aiModelsService.isConfigured()) {
        try {
          const nb3Input = plan.useCleanSourceForNb3 ? layer.src : paddedDataUrl || layer.src;
          const nb3Prompt = buildOutpaintPrompt({
            promptHint,
            expansionDirections: plan.expansionDirections,
            hasDarkPadBorder: !plan.useCleanSourceForNb3 && Boolean(paddedDataUrl),
          });
          newSrc = await aiModelsService.editImageWithNB3(nb3Input, nb3Prompt, {
            ...(plan.nb3AspectRatio ? { aspectRatio: plan.nb3AspectRatio } : {}),
          });
        } catch (nb3Err) {
          log.warn('Nano Banana 3 outpainting failed, falling back to FLUX Pro Fill', { error: nb3Err });
        }
      }

      if (!newSrc && aiModelsService.isConfigured()) {
        const padded = await ensurePaddedCanvas();
        if (padded.base && padded.mask) {
          try {
            newSrc = await aiModelsService.generativeFillSDXL(padded.base, padded.mask, maskedPrompt);
          } catch (fillErr) {
            log.warn('FLUX Pro Fill outpainting failed, falling back to Gemini expand', { error: fillErr });
          }
        }
      }

      if (!newSrc) {
        const geminiService = await import('../../services/geminiService');
        newSrc = await geminiService.expandImage(layer.src);
      }

      if (newSrc) {
        try {
          const { persistTemporaryMediaUrl } = await import('../../services/assetPersistenceService');
          newSrc = await persistTemporaryMediaUrl(newSrc, { folder: 'outpainted-assets' });
        } catch {
          // Keep original URL if persistence is unavailable
        }
        saveToHistory();
        updateLayer(id, {
          src: newSrc,
          x: nextX,
          y: nextY,
          width: targetW,
          height: targetH,
          naturalWidth: targetW,
          naturalHeight: targetH,
          isProcessing: false,
        });
        const label =
          targetAspectRatio === 'artboard'
            ? 'artboard bounds'
            : targetAspectRatio && targetAspectRatio !== 'auto'
              ? targetAspectRatio
              : 'wider canvas';
        get().addToast?.(`Expanded image to ${label} with AI.`, 'success');
      } else {
        updateLayer(id, { isProcessing: false });
      }
    } catch (error) {
      log.error('Magic Expand failed', error, { layerId: id });
      updateLayer(id, { isProcessing: false });
      get().addToast?.(`Magic Expand failed: ${getErrorDetails(error).message}`, 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  onRmBg: async (id) => {
    const { artboards, activeArtboardId, updateLayer, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    if (layer.isProcessing || get().isRemovingBg) {
      log.info('Cancelling background removal / toggling off');
      set({ isGenerating: false, isRemovingBg: false });
      updateLayer(id, { isProcessing: false });
      return;
    }

    set({ isGenerating: true, isRemovingBg: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      let result: string | undefined;
      if (typeof aiModelsService?.isConfigured === 'function' && aiModelsService.isConfigured()) {
        try {
          result = await aiModelsService.removeBackgroundBria(layer.src);
        } catch (briaErr) {
          log.warn('Bria RMBG 2.0 failed, falling back to standard rembg', { error: briaErr });
        }
      }
      if (!result) {
        const { removeBackground } = await import('../../utils/imageProcessor');
        result = await removeBackground(layer.src);
      }
      saveToHistory();
      updateLayer(id, { src: result, isProcessing: false });
    } catch (e) {
      log.error('BG Removal failed', e, { layerId: id });
      get().addToast?.(`Background removal failed: ${getErrorDetails(e).message}`, 'error');
    } finally {
      set({ isGenerating: false, isRemovingBg: false });
      updateLayer(id, { isProcessing: false });
    }
  },

  cutoutObject: async (id, objectPrompt) => {
    const prompt = objectPrompt?.trim();
    if (!prompt) {
      get().addToast?.('Describe the object you want to match and cut out', 'info');
      return;
    }

    const { artboards, activeArtboardId, addLayers, updateLayer, selectLayer, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    set({ isGenerating: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      let cutoutSrc: string | undefined;

      if (typeof aiModelsService?.isConfigured === 'function' && aiModelsService.isConfigured()) {
        try {
          const { imageUrl, maskUrl } = await aiModelsService.cutoutObjectByPrompt(layer.src, prompt);
          if (imageUrl) {
            cutoutSrc = imageUrl;
          } else if (maskUrl) {
            // Composite maskUrl onto base image in-browser for clean RGBA cutout
            cutoutSrc = await new Promise<string>((resolve, reject) => {
              const baseImg = new Image();
              baseImg.crossOrigin = 'anonymous';
              baseImg.onload = () => {
                const maskImg = new Image();
                maskImg.crossOrigin = 'anonymous';
                maskImg.onload = () => {
                  const canvas = document.createElement('canvas');
                  canvas.width = baseImg.naturalWidth || layer.width || 512;
                  canvas.height = baseImg.naturalHeight || layer.height || 512;
                  const ctx = canvas.getContext('2d');
                  if (!ctx) {
                    return reject(new Error('No canvas context'));
                  }
                  ctx.drawImage(baseImg, 0, 0, canvas.width, canvas.height);
                  ctx.globalCompositeOperation = 'destination-in';
                  ctx.drawImage(maskImg, 0, 0, canvas.width, canvas.height);
                  resolve(canvas.toDataURL('image/png'));
                };
                maskImg.onerror = () => reject(new Error('Failed to load segmentation mask'));
                maskImg.src = maskUrl;
              };
              baseImg.onerror = () => reject(new Error('Failed to load base image'));
              baseImg.src = layer.src;
            });
          }
        } catch (e) {
          log.warn('Prompted object cutout failed, falling back to background removal', { error: e });
        }
      }

      // Ultimate fallback: Bria RMBG 2.0 / BiRefNet v2 / on-device RMBG
      if (!cutoutSrc) {
        try {
          cutoutSrc = await aiModelsService.removeBackgroundBria(layer.src);
        } catch {
          const { removeBackground } = await import('../../utils/imageProcessor');
          cutoutSrc = await removeBackground(layer.src);
        }
      }

      if (cutoutSrc) {
        saveToHistory();
        const newId = uuidv4();
        addLayers([
          {
            ...layer,
            id: newId,
            name: `Cutout: ${prompt.slice(0, 24)}`,
            src: cutoutSrc,
            x: layer.x + 20,
            y: layer.y + 20,
            isProcessing: false,
          } as ImageLayer,
        ]);
        selectLayer(newId);
        get().addToast?.(`Cut out "${prompt}" as a new transparent layer`, 'success');
      }
    } catch (error) {
      log.error('Object cutout failed', error, { layerId: id, prompt });
      get().addToast?.(`Object cutout failed: ${getErrorDetails(error).message}`, 'error');
    } finally {
      updateLayer(id, { isProcessing: false });
      set({ isGenerating: false });
    }
  },

  onEnhance: async (id) => {
    const { artboards, activeArtboardId, updateLayer, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    set({ isGenerating: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      let newSrc: string | undefined;
      if (typeof aiModelsService?.isConfigured === 'function' && aiModelsService.isConfigured()) {
        try {
          newSrc = await aiModelsService.editImageWithNB3(
            layer.src,
            'Professional commercial studio enhancement: optimize exposure, balanced dynamic range, crisp micro-contrast, true-to-life color fidelity, and clean denoise while keeping the exact composition, subject identity, and any printed text/labels completely unchanged.'
          );
        } catch (nb3Err) {
          log.warn('Nano Banana 3 enhance failed, falling back to Gemini enhance', { error: nb3Err });
        }
      }
      if (!newSrc) {
        const geminiService = await import('../../services/geminiService');
        newSrc = await geminiService.enhanceImage(layer.src);
      }
      if (newSrc) {
        try {
          const { persistTemporaryMediaUrl } = await import('../../services/assetPersistenceService');
          newSrc = await persistTemporaryMediaUrl(newSrc, { folder: 'enhanced-assets' });
        } catch {
          // Keep original URL if persistence is unavailable
        }
        saveToHistory();
        updateLayer(id, { src: newSrc, isProcessing: false });
        get().addToast?.('AI studio enhancement applied.', 'success');
      } else {
        updateLayer(id, { isProcessing: false });
      }
    } catch (error) {
      log.error('Enhance failed', error, { layerId: id });
      updateLayer(id, { isProcessing: false });
      get().addToast?.(`Enhance failed: ${getErrorDetails(error).message}`, 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  onUpscale: async (id) => {
    const { artboards, activeArtboardId, updateLayer, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image') {
      return;
    }

    set({ isGenerating: true });
    updateLayer(id, { isProcessing: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      let newSrc: string | undefined;

      // Primary: Google Nano Banana 3 Prepress Upsampler (with Fal ESRGAN -> Gemini -> Canvas2D fallback)
      if (typeof aiModelsService?.isConfigured === 'function' && aiModelsService.isConfigured()) {
        try {
          newSrc = await aiModelsService.upsampleWithNB3(layer.src, '4K');
        } catch (nb3Err) {
          log.warn('Nano Banana 3 upsample failed, falling back to Fal super-resolution', { error: nb3Err });
        }
        if (!newSrc) {
          try {
            newSrc = await aiModelsService.upscaleImage(layer.src);
          } catch (e) {
            log.warn('Fal upscaling failed, falling back to Gemini', { error: e });
          }
        }
      }

      // Fallback 1: Gemini
      if (!newSrc) {
        try {
          const geminiService = await import('../../services/geminiService');
          newSrc = await geminiService.upscaleImage(layer.src);
        } catch (gemErr) {
          log.warn('Gemini upscale failed, using local 2x high-quality canvas upscale', { error: gemErr });
        }
      }

      // Fallback 2: Local 2x bicubic Canvas2D upscale so Upscale never dead-ends
      if (!newSrc && typeof document !== 'undefined') {
        newSrc = await new Promise<string>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const w = Math.min(4096, (img.naturalWidth || layer.width || 512) * 2);
            const h = Math.min(4096, (img.naturalHeight || layer.height || 512) * 2);
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              return reject(new Error('No 2d context'));
            }
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.filter = 'contrast(104%) saturate(103%)';
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/png'));
          };
          img.onerror = () => reject(new Error('Failed to load image for local upscale'));
          img.src = layer.src;
        });
      }

      if (newSrc) {
        try {
          const { persistTemporaryMediaUrl } = await import('../../services/assetPersistenceService');
          newSrc = await persistTemporaryMediaUrl(newSrc, { folder: 'upscaled-assets' });
        } catch {
          // Keep original URL if persistence is unavailable
        }
        saveToHistory();
        updateLayer(id, { src: newSrc, isProcessing: false });
        get().addToast?.('Upsampled to 4K resolution.', 'success');
      } else {
        updateLayer(id, { isProcessing: false });
      }
    } catch (error) {
      log.error('Upscale failed', error, { layerId: id });
      updateLayer(id, { isProcessing: false });
      get().addToast?.(`Upscale failed: ${getErrorDetails(error).message}`, 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  onRetouch: async (id) => {
    const { artboards, activeArtboardId, updateLayer, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id) as ImageLayer;
    if (!layer || layer.type !== 'image' || !layer.src) {
      return;
    }

    set({ isGenerating: true });
    try {
      const { aiModelsService } = await import('../../services/aiModelsService');
      const retouchedUrl = await aiModelsService.editImageFlux2(
        layer.src,
        'Subtle studio portrait and surface retouching: balance lighting, soften minor blemishes, enhance clarity while preserving natural skin texture, identity, and exact composition.'
      );
      if (!retouchedUrl) {
        throw new Error('Retouch model returned no image');
      }
      let persistedRetouch = retouchedUrl;
      try {
        const { persistTemporaryMediaUrl } = await import('../../services/assetPersistenceService');
        persistedRetouch = await persistTemporaryMediaUrl(retouchedUrl, {
          folder: 'retouched-assets',
        });
      } catch {
        // Keep retouched URL if persistence is unavailable
      }
      saveToHistory();
      updateLayer(id, { src: persistedRetouch });
      get().addToast?.('AI studio retouch applied.', 'success');
    } catch (error) {
      log.error('[AISlice] onRetouch failed', error);
      get().addToast?.('Retouch failed. Please try again.', 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  handleToneRewrite: async (id, instruction) => {
    const { updateLayer, artboards, activeArtboardId } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === id);
    if (!layer || layer.type !== 'text') {
      return;
    }

    set({ isGenerating: true });
    try {
      const currentText = (layer as TextLayer).text;

      const systemPrompt = `You are a world-class Brand Voice Copywriter for a design tool. 
Your job is to rewrite the user's text based on their instruction.
If the instruction involves "African Context", "Nigerian Context", or "Localized", you must use culturally resonant terms, subtle slang (e.g. "Naija", "Wahala", "Oya"), and speak directly to that specific demographic while remaining highly professional and engaging for a premium brand.

Return ONLY the rewritten text, with no markdown formatting or quotes. Keep it concise enough to fit in a standard design layout.`;

      const fullInstruction = `System: ${systemPrompt}\n\nInstruction: ${instruction}`;
      const geminiService = await import('../../services/geminiService');
      const response = await geminiService.generateText(currentText, fullInstruction);

      updateLayer(id, { text: response.trim() });
      get().addToast?.('Magic Rewrite applied!', 'success');
    } catch (error) {
      log.error('Failed to rewrite text', error);
      // 🌸 Bloom: Replaced generic 'Failed to rewrite text' with specific AI error formatter
      get().addToast?.(getAIErrorMessage(error), 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  suggestFontPairing: async (textLayerId) => {
    const { updateLayer, artboards, activeArtboardId, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: Layer) => l.id === textLayerId);
    if (!layer || layer.type !== 'text') {
      return;
    }

    set({ isGenerating: true });
    try {
      const currentText = (layer as TextLayer).text;

      const systemPrompt = `You are an expert Typography Director. Analyze the following text and suggest a single Google Font that perfectly matches its emotional intent, industry, and hierarchy.
      
Choose ONLY ONE from this curated list of premium Google Fonts:
[Inter, Playfair Display, Space Grotesk, Syne, Anton, Oswald, Roboto Mono, Archivo Black, Cinzel, Bebas Neue, Lora, Montserrat, Outfit, Plus Jakarta Sans, Clash Display]

Return ONLY the exact font name. Nothing else.`;

      const fullInstruction = `${systemPrompt}\n\nInstruction: Suggest a font for this text`;
      const geminiService = await import('../../services/geminiService');
      const suggestedFont = await geminiService.generateText(currentText, fullInstruction);
      const cleanFont = suggestedFont.replace(/["']/g, '').trim();

      saveToHistory?.();
      updateLayer(textLayerId, { fontFamily: cleanFont });
      get().addToast?.(`Font updated to ${cleanFont}`, 'success');
    } catch (error) {
      log.error('Failed to suggest font', error);
      // 🌸 Bloom: Replaced generic 'Failed to pair font' with specific AI error formatter
      get().addToast?.(getAIErrorMessage(error), 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  harmonizeArtboardTypography: async (customPairing?: any) => {
    const { artboards, activeArtboardId, updateLayer, saveToHistory, addToast } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (!artboard || !artboard.layers) {
      return;
    }

    const textLayers = artboard.layers.filter((l: Layer) => l.type === 'text') as TextLayer[];
    if (textLayers.length === 0) {
      addToast?.('No text layers found on active artboard to harmonize.', 'info');
      return;
    }

    set({ isGenerating: true });
    try {
      const { recommendPairingForStyle } = await import('../../services/typographyPairingEngine');
      const { classifyLayerRole } = await import('../../services/smartResizeEngine');
      const { loadFont } = await import('../../services/FontLoader');

      const styleHint = (get() as any).campaignGoal || artboard.name || 'contemporary';
      const pairing = customPairing || recommendPairingForStyle(styleHint);

      saveToHistory?.();

      await Promise.allSettled([
        loadFont(pairing.heading),
        loadFont(pairing.body),
        pairing.accent ? loadFont(pairing.accent) : Promise.resolve(),
      ]);

      for (const txt of textLayers) {
        const role = classifyLayerRole(txt, artboard.layers, artboard.width, artboard.height);
        if (role === 'headline') {
          updateLayer(txt.id, {
            fontFamily: pairing.heading,
            fontWeight: txt.fontWeight && Number(txt.fontWeight) >= 600 ? txt.fontWeight : '800',
          });
        } else if (role === 'subheadline') {
          updateLayer(txt.id, {
            fontFamily: pairing.body,
            fontWeight: '500',
          });
        } else if (
          (role as string) === 'cta' ||
          (role as string) === 'eyebrow' ||
          role === 'cta_label' ||
          role === 'hero_badge'
        ) {
          updateLayer(txt.id, {
            fontFamily: pairing.accent || pairing.heading,
            fontWeight: '700',
            letterSpacing: 1,
          });
        } else {
          updateLayer(txt.id, {
            fontFamily: pairing.body,
            fontWeight: '400',
          });
        }
      }

      addToast?.(
        `Harmonized ${textLayers.length} text layers: ${pairing.heading} + ${pairing.body} (${pairing.mood})`,
        'success'
      );
    } catch (err) {
      log.error('harmonizeArtboardTypography failed', err);
      // 🌸 Bloom: Replaced generic 'Failed to harmonize typography' with specific AI error formatter
      addToast?.(getAIErrorMessage(err), 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  generateAutoLayouts: async () => {
    const { artboards, activeArtboardId, updateLayers, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (!artboard || artboard.layers.length === 0) {
      return;
    }

    set({ isGenerating: true });
    try {
      const geminiService = await import('../../services/geminiService');
      const suggestions = await geminiService.generateAutoLayoutSuggestions(
        artboard.layers,
        artboard.width,
        artboard.height
      );
      if (suggestions && suggestions.length > 0) {
        // For simplicity, we apply the first one immediately.
        // In a real UI, we would show a carousel of options.
        saveToHistory();
        updateLayers(suggestions[0]);
      }
    } catch (error) {
      log.error('Auto-layout suggestion failed', error);
    } finally {
      set({ isGenerating: false });
    }
  },

  applyStyleFromImage: async (base64Image) => {
    const { setCanvasBackgroundColor, updateLayer, artboards, activeArtboardId, saveToHistory } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (!artboard) {
      return;
    }

    set({ isGenerating: true });
    try {
      const geminiService = await import('../../services/geminiService');
      const theme = await geminiService.extractStyleFromImage(base64Image);
      if (theme) {
        saveToHistory();
        setCanvasBackgroundColor(theme.backgroundColor);

        // Map theme to layers
        artboard.layers.forEach((l: any) => {
          if (l.type === 'text') {
            updateLayer(l.id, {
              color: theme.primaryColor,
              fontFamily: (l as TextLayer).fontSize > 30 ? theme.headingFont : theme.bodyFont,
            });
          } else if (l.type !== 'image' && l.type !== 'adjustment') {
            updateLayer(l.id, { color: theme.secondaryColor });
          }
        });
      }
    } catch (error) {
      log.error('Style transfer failed', error);
    } finally {
      set({ isGenerating: false });
    }
  },

  extractPhotoColors: async (layerId: string) => {
    const { artboards, activeArtboardId, addBrandKit, setActiveBrandKit, addToast } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    const layer = artboard?.layers.find((l: any) => l.id === layerId);
    if (!layer || layer.type !== 'image') {
      return;
    }

    try {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.src = layer.src;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      // Simple fast color extraction by sampling a grid
      const cols = 5;
      const rows = 5;
      const cellW = canvas.width / cols;
      const cellH = canvas.height / rows;
      const colors = new Set<string>();

      for (let x = 0; x < cols; x++) {
        for (let y = 0; y < rows; y++) {
          const p = ctx.getImageData(x * cellW + cellW / 2, y * cellH + cellH / 2, 1, 1).data;
          // Skip highly transparent pixels
          if (p[3] < 128) {
            continue;
          }
          const hex = '#' + [p[0], p[1], p[2]].map((x) => x.toString(16).padStart(2, '0')).join('');
          colors.add(hex);
        }
      }

      // Grab up to 5 colors
      const extractedColors = Array.from(colors).slice(0, 5);
      if (extractedColors.length > 0) {
        const kitId = `extracted_${Date.now()}`;
        addBrandKit({
          id: kitId,
          name: `Palette from ${layer.name || 'Image'}`,
          colors: extractedColors,
          fonts: ['Inter'],
          logos: [],
        });
        setActiveBrandKit(kitId);
        addToast?.(`Extracted ${extractedColors.length} colors to a new Brand Kit!`, 'success');
      }
    } catch (error) {
      log.error('Extract photo colors failed', error);
      // 🌸 Bloom: Replaced generic 'Failed to extract colors' with specific AI error formatter
      addToast?.(getAIErrorMessage(error), 'error');
    }
  },

  generateTextTexture: async (layerId: string) => {
    const { updateLayer, addToast } = get();
    set({ isGenerating: true });
    try {
      // In a real app we'd prompt the user, but for now let's apply a 3D Liquid Chrome texture
      // We will ask Gemini to generate an abstract liquid chrome texture pattern
      const prompt =
        'Seamless abstract 3D liquid chrome iridescent metallic texture pattern, shiny reflections, high quality, 4k';
      const geminiService = await import('../../services/geminiService');
      const resultUrl = await geminiService.generateImage(prompt, '1:1', 'hd');
      if (resultUrl) {
        updateLayer(layerId, { textTextureUrl: resultUrl });
        addToast?.('AI Text Texture applied successfully!', 'success');
      }
    } catch (error) {
      log.error('Failed to generate text texture', error);
      // 🌸 Bloom: Replaced generic 'Failed to generate texture' with specific AI error formatter
      addToast?.(getAIErrorMessage(error), 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  autoRenameLayers: async () => {
    const { artboards, activeArtboardId, updateLayer, addToast } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (!artboard || artboard.layers.length === 0) {
      return;
    }

    set({ isGenerating: true });
    addToast?.('AI is renaming your layers intelligently...', 'info');

    try {
      const layerSummaries = artboard.layers.map((l: Layer) => {
        let content = '';
        if (l.type === 'text') {
          content = (l as TextLayer).text?.substring(0, 50) || '';
        }
        if (l.type === 'image') {
          content = l.src ? (l.src.length > 50 ? 'base64_image' : l.src) : '';
        }
        if (!['text', 'image', 'group', 'adjustment'].includes(l.type)) {
          content = l.type;
        }
        return { id: l.id, type: l.type, currentName: l.name, content };
      });

      const prompt = `You are an expert UI designer. Rename these layers to be extremely logical, concise, and semantic (like Figma). 
Layers: ${JSON.stringify(layerSummaries)}`;

      const geminiService = await import('../../services/geminiService');
      const data = await geminiService.callBackendGeminiAPI({
        modelName: 'gemini-2.5-flash',
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'ARRAY' as SchemaType,
            items: {
              type: 'OBJECT' as SchemaType,
              properties: {
                id: { type: 'STRING' as SchemaType },
                name: { type: 'STRING' as SchemaType },
              },
              required: ['id', 'name'],
            },
          },
        },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });

      // 🤖 Astra: Passed 'null' fallback string to safeParseJSON and mapped structured array to dictionary
      // to eliminate raw JSON.parse vulnerabilities and silent parsing failures.
      const parsedResponse = safeParseJSON<Array<{ id: string; name: string }> | null>(data.text || 'null', null);

      if (!parsedResponse) {
        throw new Error('Failed to parse AI layer renaming response');
      }

      let count = 0;
      parsedResponse.forEach(({ id, name }) => {
        updateLayer(id, { name });
        count++;
      });

      if (count > 0) {
        addToast?.(`Successfully renamed ${count} layers!`, 'success');
      } else {
        addToast?.('No layers were renamed.', 'info');
      }
    } catch (error) {
      log.error('Failed to auto-rename layers', error);
      // 🌸 Bloom: Replaced generic 'Failed to auto-rename layers' with specific AI error formatter
      addToast?.(getAIErrorMessage(error), 'error');
    } finally {
      set({ isGenerating: false });
    }
  },

  handleConvertToPath: (_id) => {
    // Intentional no-op retained for interface compatibility; real conversion
    // lives in VectorEditingPanel. Remove once callers are migrated.
  },
  handleUpdateCanvasSize: (size) => {
    get().saveToHistory();
    set({ canvasSize: size });
  },
  handleApplyTemplate: (template) => {
    if (typeof template === 'string') {
      void import('../../data/templates').then(({ STARTER_TEMPLATES }) => {
        const found = STARTER_TEMPLATES.find((t) => t.id === template);
        if (found) {
          get().handleApplyTemplate(found);
        } else {
          log.warn('[AI Slice] Template not found:', template);
        }
      });
      return;
    }
    const resolved = template;
    if (!resolved?.state) {
      log.warn('[AI Slice] Template not found or missing state:', template);
      return;
    }
    get().saveToHistory();
    const currentArtboards = get().artboards;
    const activeId = get().activeArtboardId;
    const templateArtboards =
      Array.isArray(resolved.state.artboards) && resolved.state.artboards.length > 0
        ? structuredClone(resolved.state.artboards)
        : null;
    const resolvedBg = resolved.state.canvasBackgroundColor || templateArtboards?.[0]?.backgroundColor || '#ffffff';
    const nextSize =
      resolved.state.canvasSize ||
      resolved.size ||
      (templateArtboards?.[0]
        ? {
            width: templateArtboards[0].width,
            height: templateArtboards[0].height,
            name: resolved.name || 'Template',
          }
        : undefined);

    if (templateArtboards && templateArtboards.length > 1) {
      const normalizedBoards = templateArtboards.map((board: any, idx: number) => ({
        ...board,
        id: board.id || `artboard-${idx + 1}`,
        name: board.name || `Slide ${idx + 1}`,
        backgroundColor: board.backgroundColor || resolvedBg,
        layers: Array.isArray(board.layers) ? board.layers : [],
      }));
      set({
        artboards: normalizedBoards,
        activeArtboardId: normalizedBoards[0].id,
        canvasBackgroundColor: normalizedBoards[0].backgroundColor || resolvedBg,
        canvasFilters: resolved.state.canvasFilters ? { ...resolved.state.canvasFilters } : get().canvasFilters,
        canvasSize: nextSize ? { ...nextSize } : get().canvasSize,
        selectedLayerIds: [],
      });
      return;
    }

    const templateLayers = structuredClone(
      Array.isArray(resolved.state.layers) && resolved.state.layers.length > 0
        ? resolved.state.layers
        : templateArtboards?.[0]?.layers || []
    );
    const updatedArtboards = currentArtboards.map((a: any) =>
      a.id === activeId
        ? {
            ...a,
            backgroundColor: resolvedBg,
            layers: templateLayers,
            ...(nextSize?.width && nextSize?.height ? { width: nextSize.width, height: nextSize.height } : {}),
          }
        : a
    );
    set({
      artboards: updatedArtboards,
      canvasBackgroundColor: resolvedBg,
      canvasFilters: resolved.state.canvasFilters ? { ...resolved.state.canvasFilters } : get().canvasFilters,
      canvasSize: nextSize ? { ...nextSize } : get().canvasSize,
      selectedLayerIds: [],
    });
  },
  handleDrawingComplete: (pathData) => {
    const { artboards, activeArtboardId, addImageLayer, setPenMode } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (artboard) {
      addImageLayer(pathData, 'Drawing', 0, 0, artboard.width, artboard.height);
    } else {
      addImageLayer(pathData, 'Drawing');
    }
    setPenMode(false);
  },
  handleVectorDrawingComplete: (pathData, stroke) => {
    const { artboards, activeArtboardId, addShapeLayer, setPenMode } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (artboard) {
      addShapeLayer('path', {
        pathData,
        stroke,
        color: 'transparent',
        x: 0,
        y: 0,
        width: artboard.width,
        height: artboard.height,
      });
    } else {
      addShapeLayer('path', { pathData, stroke, color: 'transparent' });
    }
    setPenMode(false);
  },

  handleBooleanOperation: async (operation) => {
    const { artboards, activeArtboardId, selectedLayerIds, updateLayer, deleteLayer, saveToHistory, addToast } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (!artboard || selectedLayerIds.length < 2) {
      addToast?.('Select at least two path layers.', 'warning');
      return;
    }

    // Use a Map for O(N) lookup instead of nested O(N*M) .find() calls
    const layerMap = new Map(artboard.layers.map((l: any) => [l.id, l]));
    const layers = selectedLayerIds.map((id: string) => layerMap.get(id)).filter(Boolean) as ShapeLayer[];

    if (layers.length < 2) {
      return;
    }
    const [base, ...operands] = layers;
    const { performBooleanOnLayers } = await import('../../utils/booleanOperations');
    const result = performBooleanOnLayers(layers, operation);
    if (!result) {
      addToast?.('Boolean operation failed — selected layers have no valid paths.', 'error');
      return;
    }
    saveToHistory();

    updateLayer(base!.id, {
      pathData: result.pathData,
      vectorPath: result.vectorPath,
      x: result.x,
      y: result.y,
      width: result.width,
      height: result.height,
      viewBox: result.viewBox,
    } as any);

    operands.forEach((l) => deleteLayer(l!.id));
  },

  handleJoinPaths: async () => {
    const { artboards, activeArtboardId, selectedLayerIds, updateLayer, deleteLayer, saveToHistory, addToast } = get();
    const artboard = artboards.find((a: any) => a.id === activeArtboardId);
    if (!artboard || selectedLayerIds.length < 2) {
      addToast?.('Select at least two path layers.', 'warning');
      return;
    }

    const { VectorUtils } = await import('../../utils/vectorUtils');

    // ⚡ Bolt: Use a Map for O(N) lookup instead of nested O(N*M) .find() calls
    const layerMap = new Map(artboard.layers.map((l: any) => [l.id, l]));
    const layers = selectedLayerIds.map((id: string) => layerMap.get(id)).filter(Boolean) as ShapeLayer[];

    if (layers.length < 2) {
      return;
    }
    const [base, ...rest] = layers;

    // Combine paths in GLOBAL coordinates (translate each by its layer offset),
    // marking the start of every subsequent path as a subpath move.
    let combinedPoints: any[] = [];
    for (const l of layers) {
      const vp = (l as any).vectorPath || VectorUtils.parsePath(l.pathData || '');
      if (!vp || !vp.points || vp.points.length === 0) {
        continue;
      }
      const globalPoints = vp.points.map((p: any, i: number) => ({
        ...p,
        x: p.x + l.x,
        y: p.y + l.y,
        isMove: combinedPoints.length > 0 && i === 0 ? true : p.isMove,
      }));
      combinedPoints = combinedPoints.concat(globalPoints);
    }
    if (combinedPoints.length === 0) {
      addToast?.('Join failed — selected layers have no valid paths.', 'error');
      return;
    }
    saveToHistory();

    const globalPath = { points: combinedPoints, isClosed: false };
    const bounds = VectorUtils.getBounds(globalPath);
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    const localPath = {
      ...globalPath,
      points: combinedPoints.map((p) => ({ ...p, x: p.x - bounds.x, y: p.y - bounds.y })),
    };

    updateLayer(base!.id, {
      pathData: VectorUtils.serializePath(localPath),
      vectorPath: localPath,
      x: bounds.x,
      y: bounds.y,
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
    } as any);
    rest.forEach((l: any) => deleteLayer(l.id));
  },
});
