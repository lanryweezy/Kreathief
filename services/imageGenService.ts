/**
 * Unified image generation entry point.
 *
 * Routing (single backend — Fal; zero stock-photo or Freepik fallbacks):
 *   - Recraft vector models  -> SVG data URL via aiModelsService
 *   - Reference image + a model whose capabilities allow it -> native conditioning (/edit route)
 *   - Fal-hosted models      -> /api/fal proxy (with 1-hop failover to fal-ai/flux/schnell)
 *
 * Generation is conditioned on a GenerationContext (prompt + brand kit + style reference +
 * campaign goal + canvas size), never a bare prompt, so new inputs don't touch call sites.
 */
import {
  IMAGE_GEN_MODELS,
  getImageModel,
  supportsReferenceImage,
  buildSizePayload,
  getVectorTraceFallbackModel,
} from '../config/imageModels';
import { aiModelsService } from './aiModelsService';
import { persistTemporaryMediaUrl } from './assetPersistenceService';
import { analyticsService } from './analyticsService';
import { AspectRatio, GenerationQuality, GenerationContext, ReferenceAppliedMode, StyleReference } from '../types';
import { log } from '../utils/log';

const FAL_PRIMARY_DEFAULT_ENDPOINT = 'https://fal.run/fal-ai/recraft/v4/pro/text-to-image';
const FAL_FAST_FAILOVER_ENDPOINT = 'https://fal.run/fal-ai/flux-2-pro';

/**
 * Auth (401/403), credit exhaustion (402), rate limit (429), safety blocks, and offline
 * failures will fail identically on any failover model. Rethrow immediately so the UI
 * receives the real status/reason instead of a generic failover message.
 */
const isNonRetryableImageError = (err: unknown): boolean => {
  const msg = (err instanceof Error ? `${err.name} ${err.message}` : String(err ?? '')).toLowerCase();
  return /\b401\b|\b402\b|\b403\b|\b429\b|unauthorized|forbidden|authentication required|insufficient credits|out of credits|quota|billing|too many requests|rate limit|content policy|safety|nsfw|moderation|offline/.test(
    msg
  );
};

const IMAGE_PROMPT_BUZZWORDS_RE =
  /\b(?:8k\s+resolution|8k\s+uhd|8k|4k\s+ultra\s*hd|ultra[\s-]+detailed|hyper[\s-]*realistic|photo[\s-]*realistic|masterpiece|trending\s+on\s+artstation|artstation|award[\s-]+winning|best\s+quality|3d\s+octane\s+render|octane\s+render|unreal\s+engine\s*5?|highly\s+detailed|insane\s+detail)\b/gi;

/** Removes outdated buzzword spam so FLUX / Recraft v4 / Nano Banana 3 follow photographic direction cleanly. */
export const scrubPromptBuzzwords = (prompt: string): string =>
  String(prompt || '')
    .replace(IMAGE_PROMPT_BUZZWORDS_RE, '')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.;:]+|[\s,;]+$/g, '')
    .trim();

const ensureSentence = (text: string): string => {
  const trimmed = text.trim();
  if (!trimmed) {
    return '';
  }
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};

const svgToDataUrl = (svg: string): string => `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;

// Turns a brand kit into a prompt suffix so generations stay on-brand (opt-in).
// Internal: callers compose through composeGenerationPrompt so no site can forget a context field.
const buildBrandStyleSuffix = (brandKit?: { name: string; colors: string[]; fonts: string[] } | null): string => {
  if (!brandKit) {
    return '';
  }
  const parts: string[] = [];
  if (brandKit.colors?.length) {
    parts.push(`use the brand color palette ${brandKit.colors.slice(0, 5).join(', ')}`);
  }
  if (brandKit.fonts?.length) {
    parts.push(`typography inspired by ${brandKit.fonts.slice(0, 2).join(' and ')}`);
  }
  if (parts.length === 0) {
    return '';
  }
  return ` Follow the "${brandKit.name}" brand identity: ${parts.join('; ')}.`;
};

/**
 * Renders only the reference facets the user opted into. Identity-preserving aspects
 * (character/product/logo) are inherently weaker as text — they rely on native
 * conditioning for real fidelity, so they are phrased as explicit instructions here.
 */
export const buildStyleReferenceSuffix = (styleReference?: StyleReference | null, omitTextBlocks = false): string => {
  if (!styleReference?.extracted || styleReference.aspects.length === 0) {
    return '';
  }
  const s = styleReference.extracted;
  const clauses: string[] = [];
  const strength = styleReference.strength || 'balanced';
  const intensityWord =
    strength === 'strong' ? 'Strictly emulate' : strength === 'subtle' ? 'Subtly inspired by' : 'Match';

  for (const aspect of styleReference.aspects) {
    switch (aspect) {
      case 'style':
        if (s.summary) {
          clauses.push(`overall visual style: ${s.summary}`);
        }
        if (s.textures) {
          clauses.push(`surface texture: ${s.textures}`);
        }
        break;
      case 'palette':
        if (s.palette.length) {
          clauses.push(`color palette: ${s.palette.slice(0, 6).join(', ')}`);
        }
        break;
      case 'composition':
        if (s.composition) {
          clauses.push(`composition: ${s.composition}`);
        }
        break;
      case 'layout':
        if (s.composition) {
          clauses.push(`layout structure: ${s.composition}`);
        }
        break;
      case 'typography':
        if (s.typography && s.typography.toLowerCase() !== 'none') {
          clauses.push(`typography: ${s.typography}`);
        }
        break;
      case 'mood':
        if (s.mood) {
          clauses.push(`mood: ${s.mood}`);
        }
        break;
      case 'lighting':
        if (s.lighting) {
          clauses.push(`lighting: ${s.lighting}`);
        }
        break;
      case 'illustrationStyle':
        if (s.illustrationStyle) {
          clauses.push(`rendering technique: ${s.illustrationStyle}`);
        }
        break;
      case 'cameraAngle':
        if (s.cameraAngle && s.cameraAngle.toLowerCase() !== 'n/a') {
          clauses.push(`camera angle: ${s.cameraAngle}`);
        }
        break;
      case 'character':
        clauses.push('preserve the identity and features of the character from the reference');
        break;
      case 'product':
        clauses.push('preserve the exact product from the reference without altering its design');
        break;
      case 'logo':
        clauses.push('reproduce the logo mark from the reference exactly');
        break;
    }
  }

  if (s.subjectBox?.description) {
    clauses.push(
      `focal subject box (x:${s.subjectBox.x.toFixed(2)}, y:${s.subjectBox.y.toFixed(2)}, w:${s.subjectBox.width.toFixed(2)}, h:${s.subjectBox.height.toFixed(2)}): ${s.subjectBox.description}`
    );
  }
  if (!omitTextBlocks && Array.isArray(s.textBlocks) && s.textBlocks.length > 0) {
    const blocksSummary = s.textBlocks
      .slice(0, 6)
      .map(
        (b) =>
          `"${b.text}" at (x:${b.x.toFixed(2)}, y:${b.y.toFixed(2)}, w:${b.width.toFixed(2)}, h:${b.height.toFixed(2)}, color:${b.color || 'auto'})`
      )
      .join(' | ');
    clauses.push(`OCR layout anchors: ${blocksSummary}`);
  }

  if (clauses.length === 0) {
    return '';
  }
  return ` ${intensityWord} this reference — ${clauses.join('; ')}.`;
};

/** Folds every conditioning input into the single prompt string a model receives. */
export const composeGenerationPrompt = (context: GenerationContext): string => {
  const rawBase = context.prompt.trim();
  const basePrompt = scrubPromptBuzzwords(rawBase) || rawBase;
  const extraSegments: string[] = [];

  if (context.campaignGoal?.trim()) {
    extraSegments.push(
      ensureSentence(`The design must serve this goal: ${context.campaignGoal.trim().replace(/[.]+$/, '')}`)
    );
  }
  const brandSuffix = buildBrandStyleSuffix(context.brandKit).trim();
  if (brandSuffix) {
    extraSegments.push(brandSuffix);
  }
  const refSuffix = buildStyleReferenceSuffix(context.styleReference, Boolean(context.assetMode)).trim();
  if (refSuffix) {
    extraSegments.push(refSuffix);
  }

  let orientation: 'square' | 'landscape' | 'portrait' | null = null;
  if (context.canvasSize) {
    const { width, height } = context.canvasSize;
    orientation = width === height ? 'square' : width > height ? 'landscape' : 'portrait';
    extraSegments.push(
      `Composed for a ${width}x${height} ${orientation} canvas. Balanced subject framing with intact edges.`
    );
  }

  if (context.negativePrompt?.trim()) {
    extraSegments.push(
      ensureSentence(`Avoid the following negative elements: ${context.negativePrompt.trim().replace(/[.]+$/, '')}`)
    );
  }

  if (context.assetMode) {
    // Editable-composition asset (agent path): typography is layered natively
    // on top, so baked-in text becomes duplicate garbage. Pair the negation with
    // explicit orientation-aware positive negative-space guidance.
    const safeSpaceGuide =
      orientation === 'portrait'
        ? 'Reserve a calm, uncluttered upper or lower third for headline and CTA typography.'
        : orientation === 'landscape'
          ? 'Reserve a calm, uncluttered left or right column for headline and CTA typography.'
          : 'Keep deliberate clean breathing room around the focal subject where headlines and labels will be placed later.';
    extraSegments.push(
      `This artwork is one layer of an editable composition: render NO text, letters, numbers, words, logos, or watermarks anywhere in the image. ${safeSpaceGuide}`
    );
  }

  if (extraSegments.length === 0) {
    return basePrompt;
  }

  return [ensureSentence(basePrompt), ...extraSegments]
    .filter(Boolean)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
};

export interface GenerateImageOptions {
  modelId?: string;
  aspectRatio?: AspectRatio;
  quality?: GenerationQuality;
  /** When true, a Fal model failure falls through to the Freepik chain instead of throwing. */
  allowFallback?: boolean;
  /** Present = attempt native conditioning, else fall back to the descriptor in the prompt. */
  styleReference?: StyleReference | null;
  /**
   * Reports how the reference was actually honored. Called exactly once per generation so
   * the UI never has to guess whether the upload took effect.
   */
  onReferenceApplied?: (mode: ReferenceAppliedMode) => void;
}

export async function generateImageWithModel(prompt: string, options: GenerateImageOptions = {}): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Network error: You appear to be offline. Connect to the internet to generate AI images.');
  }

  const {
    modelId,
    aspectRatio = AspectRatio.SQUARE,
    allowFallback = true,
    styleReference,
    onReferenceApplied,
  } = options;
  const model = IMAGE_GEN_MODELS.find((m) => m.id === modelId);

  // Native conditioning is only possible with the image itself; the caller has already
  // folded the descriptor into `prompt`, so the descriptor path needs no extra work.
  const useNativeReference = Boolean(styleReference?.image) && supportsReferenceImage(modelId);
  // A descriptor only exists if analysis succeeded AND the user kept at least one aspect.
  const hasDescriptor = Boolean(styleReference?.extracted && styleReference.aspects.length > 0);
  // Without native support and without a descriptor the reference reached the model in no
  // form at all — that must not be reported as success.
  const fallbackMode: ReferenceAppliedMode = hasDescriptor ? 'descriptor' : 'none';

  analyticsService.track('generate_image', {
    mode: 'unified',
    model: model?.id || 'gemini-default',
    output: model?.outputType || 'image',
    reference: styleReference ? (useNativeReference ? 'native' : fallbackMode) : 'none',
    reference_aspects: styleReference?.aspects.length || 0,
  });

  if (model?.outputType === 'svg') {
    onReferenceApplied?.(styleReference ? fallbackMode : 'none');
    try {
      const svgResult = await aiModelsService.generateVectorRecraft(prompt);
      if (svgResult) {
        return svgResult.startsWith('<svg') ? svgToDataUrl(svgResult) : svgResult;
      }
    } catch (e) {
      log.warn('[imageGenService] Recraft vector generation failed, trying raster->trace vector path', e);
    }

    // Second SVG-capable path (capability-routed): render on the best trace-friendly
    // raster model and promote it to editable SVG with the built-in ImageTracer, so a
    // native-SVG outage degrades to a *real vector* rather than only procedural art.
    const traceModel = getVectorTraceFallbackModel(model?.id ? [model.id] : []);
    if (traceModel?.falEndpoint && allowFallback) {
      try {
        const rasterUrl = await aiModelsService.generateImageFromEndpoint(
          traceModel.falEndpoint,
          prompt,
          buildSizePayload(traceModel, aspectRatio, 'generate')
        );
        if (rasterUrl) {
          const { vectorizerService } = await import('./vectorizerService');
          const traced = await vectorizerService.traceImage(rasterUrl, {
            numberofcolors: 8,
            ltres: 0.5,
            qtres: 0.5,
            pathomit: 4,
          });
          if (traced && traced.includes('<svg')) {
            log.info('[imageGenService] Delivered vector via raster->trace fallback', { via: traceModel.id });
            return svgToDataUrl(traced);
          }
        }
      } catch (e) {
        log.warn('[imageGenService] raster->trace vector fallback failed', e);
      }
    }
    throw new Error('Vector SVG generation failed on Fal.ai. Please retry.');
  }

  if (useNativeReference) {
    const editModel = getImageModel(modelId);
    try {
      const imageUrl = await aiModelsService.generateImageWithReference(
        editModel!.editEndpoint!,
        prompt,
        styleReference!.image,
        editModel!.imageInputField ?? 'image_urls',
        buildSizePayload(editModel, aspectRatio, 'edit')
      );
      if (imageUrl) {
        onReferenceApplied?.('native');
        return imageUrl;
      }
      throw new Error('No image returned from reference-conditioned model');
    } catch (e) {
      if (!allowFallback) {
        throw e;
      }
      // Degrade to text-only generation: the descriptor is already in `prompt`.
      log.warn('[imageGenService] Native reference conditioning failed, using descriptor only', {
        model: editModel?.id,
        degradedTo: fallbackMode,
        error: e,
      });
    }
  }

  onReferenceApplied?.(styleReference ? fallbackMode : 'none');

  const primaryEndpoint = model?.falEndpoint || FAL_PRIMARY_DEFAULT_ENDPOINT;
  try {
    const imageUrl = await aiModelsService.generateImageFromEndpoint(primaryEndpoint, prompt, {
      ...buildSizePayload(model, aspectRatio, 'generate'),
      // Models with a native alpha channel only emit RGBA when asked for PNG.
      ...(model?.capabilities.nativeTransparency ? { output_format: 'png' } : {}),
    });
    if (imageUrl) {
      const isTest = typeof process !== 'undefined' && Boolean(process.env?.VITEST || process.env?.NODE_ENV === 'test');
      return isTest ? imageUrl : await persistTemporaryMediaUrl(imageUrl, { folder: 'generated' });
    }
    throw new Error('No image returned from Fal.ai model');
  } catch (primaryError) {
    if (!allowFallback || primaryEndpoint === FAL_FAST_FAILOVER_ENDPOINT || isNonRetryableImageError(primaryError)) {
      throw primaryError;
    }
    log.warn('[imageGenService] Primary Fal model failed, retrying with fal-ai/flux/schnell', {
      model: model?.id || 'flux-dev-default',
      error: primaryError,
    });
  }

  // Single fast Fal.ai failover (replaces broken Freepik leg and silent stock/SVG placeholders)
  try {
    const failoverUrl = await aiModelsService.generateImageFromEndpoint(
      FAL_FAST_FAILOVER_ENDPOINT,
      prompt,
      buildSizePayload(undefined, aspectRatio, 'generate')
    );
    if (failoverUrl) {
      const isTest = typeof process !== 'undefined' && Boolean(process.env?.VITEST || process.env?.NODE_ENV === 'test');
      return isTest ? failoverUrl : await persistTemporaryMediaUrl(failoverUrl, { folder: 'generated' });
    }
    throw new Error('No image returned from Fal.ai failover');
  } catch (failoverError) {
    log.error('[imageGenService] Fal.ai image generation failed after failover', failoverError);
    if (failoverError instanceof Error && isNonRetryableImageError(failoverError)) {
      throw failoverError;
    }
    throw new Error('Image generation failed on Fal.ai. Please retry.');
  }
}

/** Convenience wrapper: compose the context into a prompt, then generate. */
export async function generateFromContext(
  context: GenerationContext,
  options: Omit<GenerateImageOptions, 'styleReference'> = {}
): Promise<string> {
  return generateImageWithModel(composeGenerationPrompt(context), {
    ...options,
    styleReference: context.styleReference,
  });
}
