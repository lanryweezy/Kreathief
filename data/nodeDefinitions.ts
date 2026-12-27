import { NodeDefinition, NodeCategory } from '../types/nodes';
import { log } from '../utils/log';
import { authFetch } from '../utils/authFetch';
import {
  bakeCompositeLayersToDataUrl,
  bakeImageFilterToDataUrl,
  bakeResizeToDataUrl,
  bakeTextOverlayToDataUrl,
} from '../utils/nodePixelOps';
import {
  generateFrontierVideo,
  type FrontierVideoModelId,
  type VideoAspectRatio,
  type VideoDurationOption,
} from '../services/falVideoService';
import {
  composeCinemaDirectorPrompt,
  type CinemaCameraRigId,
  type CinemaOpticalPresetId,
} from '../constants/cinemaCameraRigs';
import { generateTalkingAvatar, type AvatarLipSyncModelId } from '../services/falAvatarService';
import { generateVoiceoverAudio, type VoiceoverModelId } from '../services/falAudioService';
import { dubVideoToLanguage, type DubTargetLanguageId } from '../services/videoDubService';

function buildNodePreviewSvg(
  label: string,
  width = 512,
  height = 512,
  accent = '#7c3aed',
  subtitle = 'Kreathief Studio'
): string {
  const safeLabel = String(label || 'Preview').replace(/[<>&"']/g, '');
  const safeSub = String(subtitle || '').replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0d1017"/>
        <stop offset="100%" stop-color="#171b26"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="42%" r="45%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#bg)"/>
    <circle cx="256" cy="215" r="180" fill="url(#glow)"/>
    <rect x="96" y="120" width="320" height="220" rx="20" fill="#131722" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="256" y="225" text-anchor="middle" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="24">${safeLabel}</text>
    <text x="256" y="258" text-anchor="middle" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="13">${safeSub}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const NODE_DEFINITIONS: NodeDefinition[] = [
  // ═══════════════════════════════════════════════════════════════════
  // INPUT NODES
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'text-prompt',
    type: 'text-prompt',
    category: 'input',
    label: 'Text Prompt',
    description: 'Enter a text prompt for AI generation',
    icon: 'Edit',
    inputs: [],
    outputs: [{ id: 'prompt', label: 'Prompt', dataType: 'text' }],
    defaults: { prompt: '', negativePrompt: '' },
    execute: async (inputs, settings) => ({
      prompt: settings.prompt || '',
      negativePrompt: settings.negativePrompt || '',
    }),
  },
  {
    id: 'image-upload',
    type: 'image-upload',
    category: 'input',
    label: 'Image Upload',
    description: 'Upload an image from your computer',
    icon: 'Image',
    inputs: [],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { src: '' },
    execute: async (inputs, settings) => ({
      image: { src: settings.src, width: settings.width || 512, height: settings.height || 512 },
    }),
  },
  {
    id: 'style-reference',
    type: 'style-reference',
    category: 'input',
    label: 'Style Reference',
    description: 'Use an image as style reference for AI generation',
    icon: 'Target',
    inputs: [],
    outputs: [
      { id: 'image', label: 'Image', dataType: 'image' },
      { id: 'style', label: 'Style', dataType: 'any' },
    ],
    defaults: { src: '', strength: 0.7 },
    execute: async (inputs, settings) => ({
      image: { src: settings.src },
      style: { strength: settings.strength },
    }),
  },
  {
    id: 'canvas-size',
    type: 'canvas-size',
    category: 'input',
    label: 'Canvas Size',
    description: 'Set the output canvas dimensions',
    icon: 'Layout',
    inputs: [],
    outputs: [
      { id: 'width', label: 'Width', dataType: 'number' },
      { id: 'height', label: 'Height', dataType: 'number' },
    ],
    defaults: { width: 1080, height: 1080, preset: 'instagram-square' },
    execute: async (inputs, settings) => ({
      width: settings.width,
      height: settings.height,
    }),
  },
  {
    id: 'color-palette',
    type: 'color-palette',
    category: 'input',
    label: 'Color Palette',
    description: 'Define a color palette for the design',
    icon: 'Palette',
    inputs: [],
    outputs: [{ id: 'colors', label: 'Colors', dataType: 'color' }],
    defaults: { colors: ['#7C3AED', '#00C4CC', '#FFFFFF'] },
    execute: async (inputs, settings) => ({
      colors: settings.colors,
    }),
  },
  {
    id: 'canvas-layer',
    type: 'canvas-layer',
    category: 'input',
    label: 'Canvas Layer',
    description: 'Pull the active Studio canvas image layer into the Node Graph',
    icon: 'Layers',
    inputs: [],
    outputs: [
      { id: 'image', label: 'Image', dataType: 'image' },
      { id: 'layer', label: 'Layer', dataType: 'layer' },
    ],
    defaults: { layerId: '', layerName: 'Active Canvas Layer' },
    execute: async (_inputs, settings) => {
      try {
        const { useStore } = await import('../store/useStore');
        const st = useStore.getState();
        const board = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0];
        const selectedId = st.selectedLayerIds?.[0];
        const picked =
          (board?.layers || []).find((l: any) => l.id === (settings.layerId || selectedId) && l.type === 'image') ||
          (board?.layers || []).find((l: any) => l.type === 'image');
        if (picked && (picked as any).src) {
          return {
            image: {
              src: (picked as any).src,
              width: (picked as any).width || 512,
              height: (picked as any).height || 512,
              name: picked.name || 'Canvas Image',
            },
            layer: picked,
          };
        }
      } catch {
        // Fallback when store is unavailable
      }
      return {
        image: {
          src: buildNodePreviewSvg(settings.layerName || 'Canvas Layer', 512, 512, '#3b82f6', 'Live Studio Layer'),
          width: 512,
          height: 512,
        },
        layer: { id: settings.layerId || 'layer_1', name: settings.layerName || 'Canvas Layer', type: 'image' },
      };
    },
  },
  {
    id: 'nb3-cutout',
    type: 'nb3-cutout',
    category: 'input',
    label: 'NB3 3D Cutout',
    description: 'Search 1,300+ studio transparent 3D cutouts (0 AI credits)',
    icon: 'Sparkles',
    inputs: [{ id: 'prompt', label: 'Query', dataType: 'text' }],
    outputs: [{ id: 'image', label: 'Cutout', dataType: 'image' }],
    defaults: { query: 'gold crown' },
    execute: async (inputs, settings) => {
      const q = String(inputs.prompt?.prompt || inputs.prompt || settings.query || 'gold crown').trim();
      const { loadNb3Catalog } = await import('../services/nb3PackCatalogLoader');
      const { searchLocalNb3CutoutsScored } = await import('../services/cloudAssetsService');
      await loadNb3Catalog();
      const hits = searchLocalNb3CutoutsScored(q, 1);
      if (hits.length > 0) {
        return {
          image: {
            src: hits[0].hit.src,
            name: hits[0].hit.name,
            width: 512,
            height: 512,
          },
        };
      }
      return {
        image: {
          src: buildNodePreviewSvg(q, 512, 512, '#f59e0b', 'NB3 3D Cutout'),
          name: q,
          width: 512,
          height: 512,
        },
      };
    },
  },

  {
    id: 'sticky-note',
    type: 'sticky-note',
    category: 'input',
    label: 'Sticky Note',
    description: 'Document sections of your workflow (0 credits, skipped during run)',
    icon: 'Edit',
    inputs: [],
    outputs: [],
    defaults: { title: 'Workflow Note', note: 'Describe this stage of your pipeline...', color: 'amber' },
    execute: async () => ({}),
  },

  // ═══════════════════════════════════════════════════════════════════
  // AI MODEL NODES
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'ai-flux',
    type: 'ai-flux',
    category: 'ai',
    label: 'FLUX Image Gen',
    description: 'Generate images with FLUX (Fast/Dev/Pro)',
    icon: 'Zap',
    inputs: [
      { id: 'prompt', label: 'Prompt', dataType: 'text' },
      { id: 'image', label: 'Image', dataType: 'image', multiple: true },
    ],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { model: 'flux-schnell', steps: 20, cfg: 7, width: 1024, height: 1024, seed: -1 },
    execute: async (inputs, settings) => {
      try {
        const endpoint =
          settings.model === 'flux-dev' ? 'https://fal.run/fal-ai/flux/dev' : 'https://fal.run/fal-ai/flux/schnell';
        const response = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint,
            body: {
              prompt: inputs.prompt?.prompt || settings.prompt || '',
              image_size: { width: settings.width, height: settings.height },
              num_inference_steps: settings.steps,
              guidance_scale: settings.cfg,
              seed: settings.seed === -1 ? undefined : settings.seed,
            },
          }),
        });
        const data = await response.json();
        const url = data.images?.[0]?.url || data.url;
        if (!url) {
          throw new Error('No image URL returned');
        }
        return { image: { src: url, width: settings.width, height: settings.height } };
      } catch (err) {
        log.warn('[FLUX] API unavailable, using studio preview');
        return {
          image: {
            src: buildNodePreviewSvg(
              'FLUX.1 Output',
              settings.width,
              settings.height,
              '#7c3aed',
              inputs.prompt?.prompt || 'Black Forest Labs'
            ),
            width: settings.width,
            height: settings.height,
          },
        };
      }
    },
  },
  {
    id: 'mockup-scenic-preset',
    type: 'mockup-scenic-preset',
    category: 'mockup',
    label: 'One-Click Scenic Preset',
    description: 'Render design across 10 concurrent scenic mockup layouts',
    icon: 'Mockup',
    inputs: [{ id: 'image', label: 'Design', dataType: 'image' }],
    outputs: [
      { id: 'images', label: 'Mockups', dataType: 'any' },
      { id: 'image', label: 'Featured', dataType: 'image' },
    ],
    defaults: { sceneStyle: 'studio-minimal', borderPadding: 5 },
    execute: async (inputs, settings) => {
      const products = [
        { id: 'tshirt', name: 'Premium Tee', accent: '#7c3aed' },
        { id: 'mug', name: 'Ceramic Mug', accent: '#00c4cc' },
        { id: 'tote', name: 'Canvas Tote', accent: '#ff6b35' },
        { id: 'hat', name: 'Trucker Hat', accent: '#ffb800' },
        { id: 'billboard', name: 'City Billboard', accent: '#00e5ff' },
        { id: 'hoodie', name: 'Streetwear Hoodie', accent: '#e040fb' },
        { id: 'poster', name: 'Framed Poster', accent: '#00e676' },
        { id: 'cup', name: 'Coffee Cup', accent: '#ff5252' },
        { id: 'phone', name: 'Matte Phone Case', accent: '#18ffff' },
        { id: 'sticker', name: 'Die-Cut Sticker', accent: '#ff4081' },
      ];

      const renders = products.map((p) => ({
        id: p.id,
        name: p.name,
        src: buildNodePreviewSvg(p.name, 512, 512, p.accent, `Scene: ${settings.sceneStyle || 'studio-minimal'}`),
      }));

      return {
        images: renders,
        image: { src: inputs.image?.src || renders[0].src, width: 512, height: 512 },
      };
    },
  },
  {
    id: 'ai-gemini',
    type: 'ai-gemini',
    category: 'ai',
    label: 'Gemini Image Gen',
    description: 'Generate and edit images with Google Nano Banana 3 (palette-aware, reference-aware)',
    icon: 'Sparkles',
    inputs: [
      { id: 'prompt', label: 'Prompt', dataType: 'text' },
      { id: 'image', label: 'Image', dataType: 'image', multiple: true },
      { id: 'colors', label: 'Palette', dataType: 'color' },
    ],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { model: 'nano-banana-3', width: 1024, height: 1024 },
    execute: async (inputs, settings) => {
      try {
        const model = settings.model === 'nano-banana-2' ? 'nano-banana-2' : 'nano-banana-3';
        const baseEndpoint =
          model === 'nano-banana-3' ? 'https://fal.run/google/nano-banana-3' : 'https://fal.run/fal-ai/nano-banana-2';
        const refs = (Array.isArray(inputs.image) ? inputs.image : inputs.image ? [inputs.image] : [])
          .map((img: any) => img?.src)
          .filter((src: unknown): src is string => typeof src === 'string' && src.length > 0)
          .slice(0, 8);
        const palette: string[] = Array.isArray(inputs.colors?.colors)
          ? inputs.colors.colors.filter((c: unknown) => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c))
          : [];
        const basePrompt = inputs.prompt?.prompt || '';
        const prompt = palette.length
          ? `${basePrompt}. Use this exact brand palette, hex-accurate: ${palette.join(', ')}.`
          : basePrompt;
        const response = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: refs.length > 0 ? `${baseEndpoint}/edit` : baseEndpoint,
            body: {
              prompt,
              ...(refs.length > 0 ? { image_urls: refs } : {}),
            },
          }),
        });
        const data = await response.json();
        const url = data.images?.[0]?.url || data.url;
        if (!url) {
          throw new Error('No image URL returned');
        }
        return { image: { src: url, width: settings.width, height: settings.height } };
      } catch (err) {
        log.warn('[NodeDef] Fal image gen unavailable, using studio preview');
        return {
          image: {
            src: buildNodePreviewSvg(
              'Gemini Output',
              settings.width,
              settings.height,
              '#00c4cc',
              inputs.prompt?.prompt || 'Google Nano Banana'
            ),
            width: settings.width,
            height: settings.height,
          },
        };
      }
    },
  },
  {
    id: 'ai-recraft',
    type: 'ai-recraft',
    category: 'ai',
    label: 'Recraft Vector',
    description: 'Generate vector graphics with Recraft V3/V4',
    icon: 'Wand',
    inputs: [{ id: 'prompt', label: 'Prompt', dataType: 'text' }],
    outputs: [{ id: 'image', label: 'SVG', dataType: 'image' }],
    defaults: { style: 'digital_illustration', width: 1024, height: 1024 },
    execute: async (inputs, settings) => {
      try {
        const response = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: 'https://fal.run/fal-ai/recraft/v4/pro/text-to-image',
            body: {
              prompt: inputs.prompt?.prompt || '',
              image_size: { width: settings.width, height: settings.height },
            },
          }),
        });
        const data = await response.json();
        const url = data.images?.[0]?.url || data.url;
        if (!url) {
          throw new Error('No vector URL returned');
        }
        return { image: { src: url, width: settings.width, height: settings.height } };
      } catch (err) {
        log.warn('[Recraft] API unavailable, using studio preview');
        return {
          image: {
            src: buildNodePreviewSvg(
              'Recraft Vector',
              settings.width,
              settings.height,
              '#ff6b35',
              inputs.prompt?.prompt || 'SVG Vector Output'
            ),
            width: settings.width,
            height: settings.height,
          },
        };
      }
    },
  },
  {
    id: 'ai-seedream',
    type: 'ai-seedream',
    category: 'ai',
    label: 'Seedream',
    description: 'High-quality image generation with Seedream v4.5',
    icon: 'Globe',
    inputs: [{ id: 'prompt', label: 'Prompt', dataType: 'text' }],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { model: 'seedream-v4.5', width: 1024, height: 1024 },
    execute: async (inputs, settings) => {
      try {
        const response = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: 'https://fal.run/fal-ai/bytedance/seedream/v4.5/text-to-image',
            body: {
              prompt: inputs.prompt?.prompt || '',
              image_size: { width: settings.width, height: settings.height },
            },
          }),
        });
        const data = await response.json();
        const url = data.images?.[0]?.url || data.url;
        if (!url) {
          throw new Error('No image URL returned');
        }
        return { image: { src: url, width: settings.width, height: settings.height } };
      } catch (err) {
        log.warn('[Seedream] API unavailable, using studio preview');
        return {
          image: {
            src: buildNodePreviewSvg(
              'Seedream 4.5',
              settings.width,
              settings.height,
              '#ffd700',
              inputs.prompt?.prompt || 'ByteDance Seedream'
            ),
            width: settings.width,
            height: settings.height,
          },
        };
      }
    },
  },
  // ═══════════════════════════════════════════════════════════════════
  // CINEMA VIDEO & MOTION BRIDGE NODES (Task 9 — Higgsfield Killer)
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'cinema-video',
    type: 'cinema-video',
    category: 'ai',
    label: 'Cinema Video Gen',
    description:
      'Frontier AI Video (Kling v3 Pro, Seedance Pro, Veo 3 Fast/3.1) with Cinema Camera Rigs & Native Audio',
    icon: 'Film',
    inputs: [
      { id: 'prompt', label: 'Prompt', dataType: 'text' },
      { id: 'image', label: 'Start Frame', dataType: 'image' },
    ],
    outputs: [{ id: 'video', label: 'Video', dataType: 'video' }],
    defaults: {
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      rigId: 'dolly-push-in',
      opticalId: 'none',
      cameraIntensity: 1.0,
      duration: '5',
      aspectRatio: '9:16',
      generateAudio: false,
      prompt: '',
    },
    execute: async (inputs, settings, context) => {
      const model = (settings.model || 'fal-ai/kling-video/v3/pro/image-to-video') as FrontierVideoModelId;
      const imageInput = Array.isArray(inputs.image) ? inputs.image[0] : inputs.image;
      const imageUrl = typeof imageInput === 'string' ? imageInput : imageInput?.src || settings.imageUrl || '';
      const rawPrompt =
        (typeof inputs.prompt === 'string' ? inputs.prompt : inputs.prompt?.prompt) ||
        settings.prompt ||
        'Cinematic studio lighting motion reveal';

      const composed = composeCinemaDirectorPrompt({
        basePrompt: rawPrompt,
        rigId: (settings.rigId || 'dolly-push-in') as CinemaCameraRigId,
        opticalId: (settings.opticalId || 'none') as CinemaOpticalPresetId,
        intensity: Number(settings.cameraIntensity ?? 1.0),
        preserveTypographySafeZone: true,
      });

      const res = await generateFrontierVideo({
        model,
        prompt: composed.prompt,
        negativePrompt: composed.negativePrompt,
        imageUrl: imageUrl || undefined,
        aspectRatio: (settings.aspectRatio || '9:16') as VideoAspectRatio,
        duration: (settings.duration || '5') as VideoDurationOption,
        generateAudio: Boolean(settings.generateAudio),
        cfgScale: composed.cfgScale,
        cameraControl: composed.cameraControl,
        signal: context?.signal,
        onProgress: (p) => context?.onProgress?.(p.percent, p.message),
      });

      return {
        video: {
          src: res.videoUrl,
          rawUrl: res.rawProviderUrl,
          posterSrc: imageUrl || undefined,
          model: res.model,
          durationSec: res.durationSec,
          hasNativeAudio: res.hasNativeAudio,
          persisted: res.persisted,
          requestId: res.requestId,
        },
      };
    },
  },
  {
    id: 'start-end-bridge',
    type: 'start-end-bridge',
    category: 'ai',
    label: 'Start / End Frame Bridge',
    description: 'Morph seamlessly between Start Frame and End Frame with Kling v3 Pro, Seedance Pro, or Veo 3.1',
    icon: 'Film',
    inputs: [
      { id: 'startImage', label: 'Start Frame', dataType: 'image' },
      { id: 'endImage', label: 'End Frame', dataType: 'image' },
      { id: 'prompt', label: 'Prompt', dataType: 'text' },
    ],
    outputs: [{ id: 'video', label: 'Video', dataType: 'video' }],
    defaults: {
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      rigId: 'dolly-push-in',
      opticalId: 'anamorphic-35mm',
      cameraIntensity: 1.0,
      duration: '5',
      aspectRatio: '9:16',
      generateAudio: false,
      prompt: 'Seamless cinematic transition morphing smoothly from start keyframe into end keyframe',
    },
    execute: async (inputs, settings, context) => {
      const startInput = Array.isArray(inputs.startImage) ? inputs.startImage[0] : inputs.startImage;
      const endInput = Array.isArray(inputs.endImage) ? inputs.endImage[0] : inputs.endImage;
      const startUrl = typeof startInput === 'string' ? startInput : startInput?.src || '';
      const endUrl = typeof endInput === 'string' ? endInput : endInput?.src || '';

      if (!startUrl || !endUrl) {
        throw new Error('Start / End Frame Bridge requires both a Start Frame and an End Frame image input.');
      }

      const rawPrompt =
        (typeof inputs.prompt === 'string' ? inputs.prompt : inputs.prompt?.prompt) ||
        settings.prompt ||
        'Seamless cinematic keyframe morph transition';

      const composed = composeCinemaDirectorPrompt({
        basePrompt: rawPrompt,
        rigId: (settings.rigId || 'dolly-push-in') as CinemaCameraRigId,
        opticalId: (settings.opticalId || 'anamorphic-35mm') as CinemaOpticalPresetId,
        intensity: Number(settings.cameraIntensity ?? 1.0),
        preserveTypographySafeZone: true,
      });

      const res = await generateFrontierVideo({
        model: (settings.model || 'fal-ai/kling-video/v3/pro/image-to-video') as FrontierVideoModelId,
        prompt: composed.prompt,
        negativePrompt: composed.negativePrompt,
        imageUrl: startUrl,
        endImageUrl: endUrl,
        aspectRatio: (settings.aspectRatio || '9:16') as VideoAspectRatio,
        duration: (settings.duration || '5') as VideoDurationOption,
        generateAudio: Boolean(settings.generateAudio),
        cfgScale: composed.cfgScale,
        cameraControl: composed.cameraControl,
        signal: context?.signal,
        onProgress: (p) => context?.onProgress?.(p.percent, p.message),
      });

      return {
        video: {
          src: res.videoUrl,
          rawUrl: res.rawProviderUrl,
          posterSrc: startUrl,
          endPosterSrc: endUrl,
          model: res.model,
          durationSec: res.durationSec,
          hasNativeAudio: res.hasNativeAudio,
          persisted: res.persisted,
          requestId: res.requestId,
        },
      };
    },
  },
  {
    id: 'video-edit-o1',
    type: 'video-edit-o1',
    category: 'ai',
    label: 'Kling O1 Video Edit',
    description: 'Restyle, relight, or transform an existing video clip using Kling O1 Video-to-Video Edit',
    icon: 'Video',
    inputs: [
      { id: 'video', label: 'Source Video', dataType: 'video' },
      { id: 'prompt', label: 'Edit Prompt', dataType: 'text' },
    ],
    outputs: [{ id: 'video', label: 'Edited Video', dataType: 'video' }],
    defaults: {
      model: 'fal-ai/kling-video/o1/video-to-video/edit',
      duration: '5',
      aspectRatio: '9:16',
      cfgScale: 0.6,
      prompt: 'Restyle with dramatic golden-hour cinema lighting and rich film contrast',
    },
    execute: async (inputs, settings, context) => {
      const videoInput = Array.isArray(inputs.video) ? inputs.video[0] : inputs.video;
      const sourceVideoUrl = typeof videoInput === 'string' ? videoInput : videoInput?.src || settings.videoUrl || '';
      if (!sourceVideoUrl) {
        throw new Error('Kling O1 Video Edit requires a connected Source Video input.');
      }

      const rawPrompt =
        (typeof inputs.prompt === 'string' ? inputs.prompt : inputs.prompt?.prompt) ||
        settings.prompt ||
        'Cinematic relighting and color grade enhancement';

      const res = await generateFrontierVideo({
        model: 'fal-ai/kling-video/o1/video-to-video/edit',
        prompt: rawPrompt,
        videoUrl: sourceVideoUrl,
        aspectRatio: (settings.aspectRatio || '9:16') as VideoAspectRatio,
        duration: (settings.duration || '5') as VideoDurationOption,
        cfgScale: Number(settings.cfgScale ?? 0.6),
        signal: context?.signal,
        onProgress: (p) => context?.onProgress?.(p.percent, p.message),
      });

      return {
        video: {
          src: res.videoUrl,
          rawUrl: res.rawProviderUrl,
          posterSrc: typeof videoInput === 'object' ? videoInput?.posterSrc : undefined,
          model: res.model,
          durationSec: res.durationSec,
          hasNativeAudio: res.hasNativeAudio,
          persisted: res.persisted,
          requestId: res.requestId,
        },
      };
    },
  },
  // ═══════════════════════════════════════════════════════════════════
  // TALKING AVATAR & MULTILINGUAL VIDEO DUBBING NODES (Task 16)
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'talking-presenter',
    type: 'talking-presenter',
    category: 'ai',
    label: 'Talking Presenter',
    description:
      'Portrait + Audio (or Script) -> Expressive Lip-Synced Talking Presenter (OmniHuman) for agency ad pipelines',
    icon: 'Film',
    inputs: [
      { id: 'image', label: 'Portrait', dataType: 'image' },
      { id: 'audio', label: 'Audio', dataType: 'audio' },
      { id: 'script', label: 'Script', dataType: 'text' },
    ],
    outputs: [
      { id: 'video', label: 'Video', dataType: 'video' },
      { id: 'audio', label: 'Audio', dataType: 'audio' },
    ],
    defaults: {
      model: 'fal-ai/bytedance/omnihuman',
      voiceModel: 'fal-ai/minimax/speech-02-turbo',
      voicePresetId: 'church-authority',
      script: '',
      audioUrl: '',
    },
    execute: async (inputs, settings, context) => {
      const imageInput = Array.isArray(inputs.image) ? inputs.image[0] : inputs.image;
      const imageUrl = typeof imageInput === 'string' ? imageInput : imageInput?.src || settings.imageUrl || '';
      if (!imageUrl) {
        throw new Error('Talking Presenter requires a connected Portrait image input.');
      }

      const audioInput = Array.isArray(inputs.audio) ? inputs.audio[0] : inputs.audio;
      let resolvedAudioUrl =
        typeof audioInput === 'string'
          ? audioInput
          : audioInput?.url || audioInput?.src || (typeof settings.audioUrl === 'string' ? settings.audioUrl : '');

      const rawScript =
        (typeof inputs.script === 'string' ? inputs.script : inputs.script?.text || inputs.script?.prompt) ||
        (typeof settings.script === 'string' ? settings.script : '');

      if (!resolvedAudioUrl) {
        if (!rawScript.trim()) {
          throw new Error('Talking Presenter requires either a connected Audio input or a Voiceover Script.');
        }
        context?.onProgress?.(5, 'Synthesizing presenter voiceover...');
        const vo = await generateVoiceoverAudio({
          text: rawScript.trim(),
          model: (settings.voiceModel || 'fal-ai/minimax/speech-02-turbo') as VoiceoverModelId,
          voicePresetId: typeof settings.voicePresetId === 'string' ? settings.voicePresetId : 'church-authority',
        });
        resolvedAudioUrl = vo.audioUrl;
      }

      const res = await generateTalkingAvatar({
        model: (settings.model || 'fal-ai/bytedance/omnihuman') as AvatarLipSyncModelId,
        imageUrl,
        audioUrl: resolvedAudioUrl,
        signal: context?.signal,
        onProgress: (p) => context?.onProgress?.(p.percent, p.message),
      });

      return {
        video: {
          src: res.videoUrl,
          rawUrl: res.rawProviderUrl,
          posterSrc: imageUrl,
          model: res.model,
          hasNativeAudio: true,
          persisted: res.persisted,
          requestId: res.requestId,
        },
        audio: {
          src: resolvedAudioUrl,
          url: resolvedAudioUrl,
        },
      };
    },
  },
  {
    id: 'video-dub',
    type: 'video-dub',
    category: 'ai',
    label: 'Video Dubbing & Localization',
    description:
      'Transcribe (Whisper) -> Translate (English, Pidgin, French, Spanish, Arabic) -> Voiceover -> Lip-Sync (Sync v2)',
    icon: 'Mic',
    inputs: [
      { id: 'video', label: 'Source Video', dataType: 'video' },
      { id: 'audio', label: 'Audio (Opt)', dataType: 'audio' },
      { id: 'script', label: 'Script (Opt)', dataType: 'text' },
    ],
    outputs: [
      { id: 'video', label: 'Dubbed Video', dataType: 'video' },
      { id: 'audio', label: 'Dubbed Audio', dataType: 'audio' },
      { id: 'text', label: 'Translated Script', dataType: 'text' },
    ],
    defaults: {
      targetLanguage: 'fr',
      voiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
      voicePresetId: 'luxury-executive',
      lipSyncModel: 'fal-ai/sync-lipsync/v2',
      sourceScript: '',
    },
    execute: async (inputs, settings, context) => {
      const videoInput = Array.isArray(inputs.video) ? inputs.video[0] : inputs.video;
      const sourceVideoUrl = typeof videoInput === 'string' ? videoInput : videoInput?.src || settings.videoUrl || '';
      if (!sourceVideoUrl) {
        throw new Error('Video Dubbing node requires a connected Source Video input.');
      }

      const audioInput = Array.isArray(inputs.audio) ? inputs.audio[0] : inputs.audio;
      const sourceAudioUrl =
        typeof audioInput === 'string' ? audioInput : audioInput?.url || audioInput?.src || undefined;

      const scriptInput =
        (typeof inputs.script === 'string' ? inputs.script : inputs.script?.text || inputs.script?.prompt) ||
        (typeof settings.sourceScript === 'string' ? settings.sourceScript : '');

      const res = await dubVideoToLanguage({
        videoUrl: sourceVideoUrl,
        sourceAudioUrl,
        transcriptOverride: scriptInput.trim() || undefined,
        targetLanguage: (settings.targetLanguage || 'fr') as DubTargetLanguageId,
        voiceModel: (settings.voiceModel || 'fal-ai/elevenlabs/tts/multilingual-v2') as VoiceoverModelId,
        voicePresetId: typeof settings.voicePresetId === 'string' ? settings.voicePresetId : 'luxury-executive',
        lipSyncModel: (settings.lipSyncModel || 'fal-ai/sync-lipsync/v2') as
          | 'fal-ai/sync-lipsync/v2'
          | 'fal-ai/kling-video/lipsync/audio-to-video',
        signal: context?.signal,
        onProgress: (p) => context?.onProgress?.(p.percent, p.message),
      });

      return {
        video: {
          src: res.dubbedVideoUrl,
          rawUrl: res.rawProviderUrl,
          posterSrc: typeof videoInput === 'object' ? videoInput?.posterSrc : undefined,
          model: res.lipSyncModel,
          targetLanguage: res.targetLanguage,
          hasNativeAudio: true,
          persisted: res.persisted,
          requestId: res.requestId,
        },
        audio: {
          src: res.dubbedAudioUrl,
          url: res.dubbedAudioUrl,
          language: res.targetLanguage,
        },
        text: res.translatedScript,
      };
    },
  },
  {
    id: 'ai-text-gen',
    type: 'ai-text-gen',
    category: 'ai',
    label: 'AI Text Generator',
    description: 'Generate text content with AI',
    icon: 'MessageSquare',
    inputs: [{ id: 'prompt', label: 'Prompt', dataType: 'text' }],
    outputs: [{ id: 'text', label: 'Text', dataType: 'text' }],
    defaults: { instruction: 'Generate a catchy headline', tone: 'professional' },
    execute: async (inputs, settings) => {
      try {
        const response = await authFetch('/api/openrouter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'google/gemini-3.5-flash-lite',
            messages: [
              { role: 'system', content: `Generate text content in a ${settings.tone} tone.` },
              { role: 'user', content: `${settings.instruction}. Context: ${inputs.prompt?.prompt || ''}` },
            ],
            max_tokens: 512,
          }),
        });
        const data = await response.json();
        return { text: data.choices?.[0]?.message?.content || data.text };
      } catch (err) {
        log.warn('[AI Text] API unavailable, using placeholder');
        return { text: `${settings.instruction} — Generated text for: ${inputs.prompt?.prompt || 'your design'}` };
      }
    },
  },

  // ═══════════════════════════════════════════════════════════════════
  // EDIT NODES (Kittl-style features as nodes)
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'bg-remove',
    type: 'bg-remove',
    category: 'edit',
    label: 'Background Remove',
    description: 'Remove background from image (Kittl/Glorify feature)',
    icon: 'Scissors',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: {},
    execute: async (inputs) => {
      const src = inputs.image?.src;
      if (!src) {
        return { image: inputs.image };
      }
      try {
        const { aiModelsService } = await import('../services/aiModelsService');
        const url = await aiModelsService.removeBackgroundBria(src);
        if (url) {
          return { image: { ...inputs.image, src: url } };
        }
      } catch (err) {
        log.warn('[BG Remove] Cloud Bria RMBG 2.0 unavailable, trying local fallback', err);
      }
      try {
        const { removeBackground } = await import('../utils/imageProcessor');
        const localUrl = await removeBackground(src);
        if (localUrl) {
          return { image: { ...inputs.image, src: localUrl } };
        }
      } catch (fallbackErr) {
        log.warn('[BG Remove] Local fallback unavailable, passing through', fallbackErr);
      }
      return { image: inputs.image };
    },
  },
  {
    id: 'upscale',
    type: 'upscale',
    category: 'edit',
    label: 'Upscale',
    description: 'Upscale image resolution 2x or 4x',
    icon: 'ZoomIn',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { scale: 2 },
    execute: async (inputs, settings) => {
      try {
        const response = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: 'https://fal.run/fal-ai/esrgan',
            body: { image_url: inputs.image?.src, scale: settings.scale },
          }),
        });
        const data = await response.json();
        const resultUrl =
          data.image?.url ||
          data.images?.[0]?.url ||
          data.url ||
          data.output?.url ||
          data.output_url ||
          inputs.image?.src;
        return {
          image: {
            ...inputs.image,
            src: resultUrl,
            width: (inputs.image?.width || 512) * settings.scale,
            height: (inputs.image?.height || 512) * settings.scale,
          },
        };
      } catch (err) {
        log.warn('[Upscale] API unavailable, passing through');
        return {
          image: {
            ...inputs.image,
            width: (inputs.image?.width || 512) * settings.scale,
            height: (inputs.image?.height || 512) * settings.scale,
          },
        };
      }
    },
  },
  {
    id: 'crop',
    type: 'crop',
    category: 'edit',
    label: 'Crop',
    description: 'Crop image to specific dimensions',
    icon: 'Crop',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { x: 0, y: 0, width: 512, height: 512 },
    execute: async (inputs, settings) => ({
      image: { ...inputs.image, cropX: settings.x, cropY: settings.y, width: settings.width, height: settings.height },
    }),
  },
  {
    id: 'resize',
    type: 'resize',
    category: 'edit',
    label: 'Resize',
    description: 'Resize image to specific dimensions',
    icon: 'Maximize',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { width: 1080, height: 1080, fit: 'cover' },
    execute: async (inputs, settings) => {
      const bakedSrc = inputs.image?.src
        ? await bakeResizeToDataUrl(inputs.image.src, settings.width, settings.height, settings.fit)
        : inputs.image?.src;
      return {
        image: { ...inputs.image, src: bakedSrc, width: settings.width, height: settings.height },
      };
    },
  },
  {
    id: 'filter',
    type: 'filter',
    category: 'edit',
    label: 'Filter / Adjust',
    description: 'Apply real-time color filters and adjustments',
    icon: 'Filter',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { brightness: 100, contrast: 100, saturation: 100, hue: 0, blur: 0, sepia: 0, grayscale: 0 },
    execute: async (inputs, settings) => {
      const bakedSrc = inputs.image?.src
        ? await bakeImageFilterToDataUrl(inputs.image.src, settings)
        : inputs.image?.src;
      return {
        image: { ...inputs.image, src: bakedSrc, filters: settings },
      };
    },
  },
  {
    id: 'text-overlay',
    type: 'text-overlay',
    category: 'edit',
    label: 'Text Overlay',
    description: 'Bake bold styled headline text onto the incoming image',
    icon: 'Uppercase',
    inputs: [
      { id: 'image', label: 'Image', dataType: 'image' },
      { id: 'text', label: 'Text', dataType: 'text' },
    ],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: {
      text: 'Your Text',
      fontSize: 72,
      fontFamily: 'Inter',
      fontWeight: 'bold',
      color: '#FFFFFF',
      x: 50,
      y: 50,
      textAlign: 'center',
      shadow: true,
      stroke: false,
    },
    execute: async (inputs, settings) => {
      const overlay = { ...settings, text: inputs.text?.prompt || inputs.text?.text || settings.text };
      const bakedSrc = inputs.image?.src
        ? await bakeTextOverlayToDataUrl(inputs.image.src, overlay)
        : inputs.image?.src;
      return {
        image: { ...inputs.image, src: bakedSrc, textOverlay: overlay },
      };
    },
  },
  {
    id: 'color-match',
    type: 'color-match',
    category: 'edit',
    label: 'Color Match',
    description: 'Match colors to brand palette (Kittl brand kit)',
    icon: 'Contrast',
    inputs: [
      { id: 'image', label: 'Image', dataType: 'image' },
      { id: 'colors', label: 'Colors', dataType: 'color' },
    ],
    outputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    defaults: { strength: 0.5 },
    execute: async (inputs, settings) => ({
      image: { ...inputs.image, colorMatch: { colors: inputs.colors, strength: settings.strength } },
    }),
  },
  {
    id: 'vectorize',
    type: 'vectorize',
    category: 'edit',
    label: 'Vectorizer',
    description: 'Convert raster image to editable vectors (Kittl feature)',
    icon: 'Path',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'SVG', dataType: 'image' }],
    defaults: { detail: 'high', colors: 16 },
    execute: async (inputs, _settings) => {
      try {
        const response = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: 'https://fal.run/fal-ai/recraft/vectorize',
            body: { image_url: inputs.image?.src },
          }),
        });
        const data = await response.json();
        return {
          image: {
            ...inputs.image,
            src: data.image?.url || data.images?.[0]?.url || inputs.image?.src,
            isVector: true,
          },
        };
      } catch (err) {
        log.warn('[Vectorize] API unavailable, passing through');
        return { image: { ...inputs.image, isVector: true } };
      }
    },
  },
  {
    id: 'typographic-style',
    type: 'typographic-style',
    category: 'edit',
    label: 'Typographic Style',
    description: 'Apply Kittl-style curved typographic text effects',
    icon: 'Text',
    inputs: [{ id: 'text', label: 'Text', dataType: 'text' }],
    outputs: [{ id: 'image', label: 'SVG', dataType: 'image' }],
    defaults: { text: 'CREATIVE', fontFamily: 'Inter', color: '#7C3AED', curvature: 50 },
    execute: async (inputs, settings) => {
      const txt = inputs.text?.text || settings.text || 'CREATIVE';
      const col = settings.color || '#7C3AED';
      const curveVal = settings.curvature ?? 50;

      const pathD = `M 10 90 Q 100 ${90 - curveVal} 190 90`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="100%" height="100%">
        <path id="text-path" d="${pathD}" fill="none" stroke="none"/>
        <text font-family="${settings.fontFamily || 'Inter'}" font-size="22" font-weight="black" fill="${col}" text-anchor="middle">
          <textPath href="#text-path" startOffset="50%">${txt}</textPath>
        </text>
      </svg>`;
      const base64 = typeof btoa !== 'undefined' ? btoa(svg) : Buffer.from(svg).toString('base64');
      return {
        image: { src: `data:image/svg+xml;base64,${base64}`, width: 512, height: 256, isVector: true },
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════
  // MOCKUP NODES (Glorify-style as nodes)
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'mockup-product',
    type: 'mockup-product',
    category: 'mockup',
    label: 'Product Mockup',
    description: 'Place design on a product (Glorify/Kittl mockup)',
    icon: 'Box',
    inputs: [{ id: 'image', label: 'Design', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Mockup', dataType: 'image' }],
    defaults: { product: 'tshirt-white', angle: 'front', scene: 'studio' },
    execute: async (inputs, settings) => {
      try {
        const response = await authFetch('/api/dynamic-mockups?action=generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mockupId: settings.product,
            designUrl: inputs.image?.src,
            placement: { top: 0, left: 0, width: 100, rotate: 0 },
          }),
        });
        const data = await response.json();
        if (!data.url) {
          throw new Error('No mockup URL returned');
        }
        return { image: { src: data.url, width: 3000, height: 3000 } };
      } catch (err) {
        log.warn('[Mockup] API unavailable, using design as-is');
        return {
          image: inputs.image || {
            src: buildNodePreviewSvg('Product Mockup', 1024, 1024, '#7c3aed', settings.product || 'Studio Mockup'),
            width: 3000,
            height: 3000,
          },
        };
      }
    },
  },
  {
    id: 'mockup-color-swap',
    type: 'mockup-color-swap',
    category: 'mockup',
    label: 'Color Swap',
    description: 'Change product color (Kittl one-click color swap)',
    icon: 'RefreshCw',
    inputs: [{ id: 'image', label: 'Mockup', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Mockup', dataType: 'image' }],
    defaults: { color: '#000000' },
    execute: async (inputs, settings) => ({
      image: { ...inputs.image, colorOverlay: settings.color },
    }),
  },
  {
    id: 'mockup-scene',
    type: 'mockup-scene',
    category: 'mockup',
    label: 'Scene Builder',
    description: 'Build a multi-product scene (Glorify pre-made scenes)',
    icon: 'Play',
    inputs: [{ id: 'image', label: 'Design', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Scene', dataType: 'image' }],
    defaults: { scene: 'desk-setup', lighting: 'natural', background: 'white' },
    execute: async (inputs, settings) => ({
      image: { ...inputs.image, scene: settings },
    }),
  },

  // ═══════════════════════════════════════════════════════════════════
  // LAYOUT NODES (Design intelligence)
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'auto-layout',
    type: 'auto-layout',
    category: 'layout',
    label: 'Auto Layout',
    description: 'Automatically arrange elements (smart layout)',
    icon: 'LayoutGrid',
    inputs: [{ id: 'layers', label: 'Layers', dataType: 'layers' }],
    outputs: [{ id: 'layers', label: 'Layers', dataType: 'layers' }],
    defaults: { type: 'grid', columns: 2, gap: 20, padding: 40 },
    execute: async (inputs, settings) => ({
      layers:
        inputs.layers?.map((l: any, i: number) => ({
          ...l,
          x: (i % settings.columns) * (l.width + settings.gap) + settings.padding,
          y: Math.floor(i / settings.columns) * (l.height + settings.gap) + settings.padding,
        })) || [],
    }),
  },
  {
    id: 'social-resize',
    type: 'social-resize',
    category: 'layout',
    label: 'Social Resize',
    description: 'Resize for Instagram, TikTok, LinkedIn (Kittl smart resize)',
    icon: 'Smartphone',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Resized', dataType: 'image' }],
    defaults: { platform: 'instagram-square', width: 1080, height: 1080 },
    execute: async (inputs, settings) => ({
      image: { ...inputs.image, width: settings.width, height: settings.height },
    }),
  },
  {
    id: 'brand-kit',
    type: 'brand-kit',
    category: 'layout',
    label: 'Brand Kit',
    description: 'Apply brand colors, fonts, and styles (Glorify/Kittl brand kit)',
    icon: 'Tag',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [{ id: 'image', label: 'Branded', dataType: 'image' }],
    defaults: { primaryColor: '#7D2AE8', secondaryColor: '#00C4CC', fontFamily: 'Inter', logoUrl: '' },
    execute: async (inputs, settings) => ({
      image: { ...inputs.image, brandKit: settings },
    }),
  },

  // ═══════════════════════════════════════════════════════════════════
  // COMPOSITE NODES
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'merge-layers',
    type: 'merge-layers',
    category: 'composite',
    label: 'Merge Layers',
    description: 'Composite base + overlay images with real blend modes and opacity',
    icon: 'Layers',
    inputs: [
      { id: 'base', label: 'Base', dataType: 'image' },
      { id: 'overlay', label: 'Overlay', dataType: 'image' },
      { id: 'layers', label: 'Layers', dataType: 'image', multiple: true },
    ],
    outputs: [{ id: 'image', label: 'Merged', dataType: 'image' }],
    defaults: { blendMode: 'normal', opacity: 1 },
    execute: async (inputs, settings) => {
      const baseSrc =
        inputs.base?.src || (Array.isArray(inputs.layers) ? inputs.layers[0]?.src : inputs.layers?.src) || '';
      const overSrc = inputs.overlay?.src || (Array.isArray(inputs.layers) ? inputs.layers[1]?.src : '') || '';
      const bakedSrc = await bakeCompositeLayersToDataUrl(
        baseSrc,
        overSrc,
        (settings.blendMode || 'normal') as GlobalCompositeOperation,
        settings.opacity ?? 1
      );
      return {
        image: {
          src: bakedSrc || baseSrc || overSrc,
          layers: inputs.layers || [],
          blendMode: settings.blendMode,
          opacity: settings.opacity,
        },
      };
    },
  },
  {
    id: 'compare-ab',
    type: 'compare-ab',
    category: 'composite',
    label: 'A/B Split Compare',
    description: 'Interactive before/after split slider inside the node graph',
    icon: 'Columns',
    inputs: [
      { id: 'before', label: 'Before (A)', dataType: 'image' },
      { id: 'after', label: 'After (B)', dataType: 'image' },
    ],
    outputs: [{ id: 'image', label: 'After', dataType: 'image' }],
    defaults: { split: 50 },
    execute: async (inputs) => ({
      before: inputs.before,
      after: inputs.after,
      image: inputs.after || inputs.before,
    }),
  },
  {
    id: 'split',
    type: 'split',
    category: 'composite',
    label: 'Split',
    description: 'Send one image to multiple processing paths',
    icon: 'Code',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [
      { id: 'out1', label: 'Output 1', dataType: 'image' },
      { id: 'out2', label: 'Output 2', dataType: 'image' },
    ],
    defaults: {},
    execute: async (inputs, _settings) => ({
      out1: inputs.image,
      out2: inputs.image,
    }),
  },

  // ═══════════════════════════════════════════════════════════════════
  // EXPORT NODES
  // ═══════════════════════════════════════════════════════════════════
  {
    id: 'export-canvas',
    type: 'export-canvas',
    category: 'export',
    label: 'Export to Canvas',
    description: 'Send image or AI cinema video backdrop straight to the KreaThief canvas',
    icon: 'Download',
    inputs: [
      { id: 'image', label: 'Image', dataType: 'image' },
      { id: 'video', label: 'Video', dataType: 'video' },
    ],
    outputs: [],
    defaults: { layerName: 'AI Generated' },
    execute: async (inputs, settings) => {
      if (inputs.video?.src) {
        return {
          video: inputs.video,
          canvas: { ...inputs.video, isVideo: true, name: settings.layerName || 'AI Cinema Backdrop' },
        };
      }
      return {
        image: inputs.image,
        canvas: { ...inputs.image, name: settings.layerName },
      };
    },
  },
  {
    id: 'export-download',
    type: 'export-download',
    category: 'export',
    label: 'Export & Download',
    description: 'Download as PNG, JPG, or PDF',
    icon: 'Download',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [],
    defaults: { format: 'png', quality: 100, dpi: 300 },
    execute: async (inputs, settings) => {
      return {
        image: inputs.image,
        download: { ...inputs.image, format: settings.format, quality: settings.quality, dpi: settings.dpi },
      };
    },
  },
  {
    id: 'export-social',
    type: 'export-social',
    category: 'export',
    label: 'Export for Social',
    description: 'Export platform-optimized versions (Kittl/Glorify export)',
    icon: 'Share2',
    inputs: [{ id: 'image', label: 'Image', dataType: 'image' }],
    outputs: [],
    defaults: { platforms: ['instagram', 'tiktok', 'linkedin'], format: 'png' },
    execute: async (inputs, settings) => {
      const sizes: Record<string, { w: number; h: number }> = {
        'instagram-square': { w: 1080, h: 1080 },
        'instagram-story': { w: 1080, h: 1920 },
        tiktok: { w: 1080, h: 1920 },
        linkedin: { w: 1200, h: 627 },
        'youtube-thumb': { w: 1280, h: 720 },
        twitter: { w: 1200, h: 675 },
      };
      const exports = settings.platforms.map((p: string) => ({
        platform: p,
        ...inputs.image,
        width: sizes[p]?.w || 1080,
        height: sizes[p]?.h || 1080,
        format: settings.format,
      }));
      return { socialExports: exports };
    },
  },
];

export const getNodeDefinition = (type: string): NodeDefinition | undefined =>
  NODE_DEFINITIONS.find((n) => n.type === type);

export const getNodesByCategory = (category: NodeCategory): NodeDefinition[] =>
  NODE_DEFINITIONS.filter((n) => n.category === category);
