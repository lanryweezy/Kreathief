import { describe, it, expect } from 'vitest';
import {
  explodeImageToEditableLayers,
  matchBestStudioFont,
  computeTextCoverageRatio,
  buildTextErasureMaskDataUrl,
} from '../../services/hybridLayerExploder';
import { useStore } from '../../store/useStore';
import { getEndpointCreditCost } from '../../api/_credits';
import { isTemporaryMediaUrl, persistTemporaryMediaUrl } from '../../services/assetPersistenceService';
import { smartTextEraseInpaint } from '../../services/inpaintService';
import { syncCreditsFromResponseHeaders } from '../../utils/creditSync';
import type { ImageLayer } from '../../types';

const SAMPLE_IMAGE_LAYER: ImageLayer = {
  id: 'img_hero_1',
  type: 'image',
  name: 'Sneaker Campaign Poster',
  src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  x: 40,
  y: 60,
  width: 1000,
  height: 1200,
  rotation: 0,
  opacity: 1,
  visible: true,
  locked: false,
  flipX: false,
  flipY: false,
  blendMode: 'normal',
  zIndex: 1,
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
};

describe('Hybrid Picture-to-Editable-Layers Engine (Qwen-Image-Layered + Vision OCR)', () => {
  it('maps detected font names to Kreathief studio Google Fonts', () => {
    expect(matchBestStudioFont('Didot Bold')).toBe('Playfair Display');
    expect(matchBestStudioFont('Helvetica Neue')).toBe('DM Sans');
    expect(matchBestStudioFont('Impact Condensed')).toBe('Bebas Neue');
    expect(matchBestStudioFont('Futura PT')).toBe('Montserrat');
    expect(matchBestStudioFont('')).toBe('Inter');
  });

  it('computes text coverage ratio accurately to detect baked raster text layers', () => {
    const rasterTextLayer = { x: 100, y: 120, width: 600, height: 100 };
    const liveTextBox = { x: 105, y: 125, width: 590, height: 90 };
    const productBottleBox = { x: 350, y: 450, width: 300, height: 550 };

    expect(computeTextCoverageRatio(rasterTextLayer, [liveTextBox])).toBeGreaterThanOrEqual(0.9);
    expect(computeTextCoverageRatio(productBottleBox, [liveTextBox])).toBe(0);
  });

  it('runs Qwen-Image-Layered + Vision OCR in parallel, auto-trims RGBA objects, and deduplicates raster text layers', async () => {
    const mockQwenUrls = [
      'https://fal.media/layer_0_bg.png',
      'https://fal.media/layer_1_sneaker.png',
      'https://fal.media/layer_2_baked_headline.png',
      'https://fal.media/layer_3_empty_ghost.png',
    ];

    const result = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'full',
      numLayers: 4,
      decomposeFn: async () => mockQwenUrls,
      decompileVisionFn: async () => ({
        elements: [
          {
            type: 'text',
            name: 'Hero Headline',
            text: 'VELOCITY 01',
            fontSize: 96,
            fontFamily: 'Impact',
            fontWeight: '900',
            textAlign: 'center',
            color: '#FFFFFF',
            boundsNormalized: { x: 0.1, y: 0.08, w: 0.8, h: 0.12 },
            zIndex: 5,
          },
        ],
      }),
      trimRgbaFn: async (src, parent) => {
        if (src.includes('sneaker')) {
          return {
            src: 'data:image/png;base64,TRIMMED_SNEAKER',
            x: parent.x + 250,
            y: parent.y + 420,
            width: 500,
            height: 460,
            trimmed: true,
            nonTransparentRatio: 0.34,
          };
        }
        if (src.includes('baked_headline')) {
          // Overlaps the Vision OCR Headline box -> should be deduplicated
          return {
            src: 'data:image/png;base64,TRIMMED_TEXT',
            x: parent.x + 100,
            y: parent.y + 96,
            width: 800,
            height: 144,
            trimmed: true,
            nonTransparentRatio: 0.12,
          };
        }
        // Empty ghost layer -> should be discarded
        return {
          src,
          x: parent.x,
          y: parent.y,
          width: parent.width,
          height: parent.height,
          trimmed: false,
          nonTransparentRatio: 0,
        };
      },
    });

    expect(result.stats.usedQwen).toBe(true);
    expect(result.stats.usedVisionOCR).toBe(true);
    expect(result.stats.deduplicatedRasterTextCount).toBe(1);
    expect(result.stats.trimmedCount).toBe(2);

    // Background uses Qwen layer 0 (inpainted background)
    expect(result.backgroundLayer.src).toBe('https://fal.media/layer_0_bg.png');

    // Only the trimmed sneaker survives as a movable RGBA object (baked headline deduplicated, ghost discarded)
    expect(result.objectLayers.length).toBe(1);
    expect(result.objectLayers[0].x).toBe(SAMPLE_IMAGE_LAYER.x + 250);
    expect(result.objectLayers[0].width).toBe(500);
    expect(result.objectLayers[0].src).toBe('data:image/png;base64,TRIMMED_SNEAKER');

    // Live editable TextLayer created with matched Google Font
    expect(result.textLayers.length).toBe(1);
    expect(result.textLayers[0].text).toBe('VELOCITY 01');
    expect(result.textLayers[0].fontFamily).toBe('Bebas Neue');
    expect(result.textLayers[0].x).toBe(SAMPLE_IMAGE_LAYER.x + 100);
  });

  it('supports rgba_only mode (skips Vision OCR) and text_only mode (skips Qwen)', async () => {
    let visionCalled = false;
    const rgbaOnly = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'rgba_only',
      numLayers: 6,
      decomposeFn: async (_url, count) => {
        expect(count).toBe(6);
        return ['https://fal.media/bg.png', 'https://fal.media/obj1.png', 'https://fal.media/obj2.png'];
      },
      decompileVisionFn: async () => {
        visionCalled = true;
        return { elements: [] };
      },
    });

    expect(visionCalled).toBe(false);
    expect(rgbaOnly.stats.usedQwen).toBe(true);
    expect(rgbaOnly.objectLayers.length).toBe(2);
    expect(rgbaOnly.textLayers.length).toBe(0);

    let qwenCalled = false;
    const textOnly = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'text_only',
      decomposeFn: async () => {
        qwenCalled = true;
        return [];
      },
      decompileVisionFn: async () => ({
        elements: [
          {
            type: 'text',
            name: 'Price Tag',
            text: '$240 USD',
            fontSize: 48,
            fontFamily: 'Futura',
            color: '#D4AF37',
            boundsNormalized: { x: 0.7, y: 0.8, w: 0.25, h: 0.08 },
            zIndex: 2,
          },
        ],
      }),
    });

    expect(qwenCalled).toBe(false);
    expect(textOnly.stats.usedQwen).toBe(false);
    expect(textOnly.stats.usedVisionOCR).toBe(true);
    expect(textOnly.textLayers.length).toBe(1);
    expect(textOnly.textLayers[0].text).toBe('$240 USD');
    expect(textOnly.textLayers[0].fontFamily).toBe('Montserrat');
  });

  it('gracefully falls back offline when both Qwen and Vision APIs fail', async () => {
    const res = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'full',
      decomposeFn: async () => {
        throw new Error('HTTP 401 Unauthorized');
      },
      decompileVisionFn: async () => {
        throw new Error('HTTP 401 Unauthorized');
      },
    });

    expect(res.stats.usedQwen).toBe(false);
    expect(res.stats.usedVisionOCR).toBe(false);
    expect(res.stats.usedOfflineFallback).toBe(true);
    expect(res.textLayers.length).toBeGreaterThanOrEqual(1);
    expect(res.allLayers.length).toBeGreaterThanOrEqual(2);
  });

  it('extracts live editable vector ShapeLayers (buttons/pills) and erases baked text from background when needed', async () => {
    const mask = buildTextErasureMaskDataUrl({ x: 40, y: 60, width: 1000, height: 1200 }, [
      { x: 140, y: 156, width: 800, height: 144 },
    ]);
    expect(mask).not.toBeNull();
    expect(mask!.startsWith('data:image/')).toBe(true);

    let inpaintCalled = false;
    const res = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'full',
      numLayers: 4,
      decomposeFn: async () => ['https://fal.media/bg_with_text.png', 'https://fal.media/cta_raster.png'],
      decompileVisionFn: async () => ({
        elements: [
          {
            type: 'button',
            name: 'Shop Now Pill',
            shapeType: 'pill',
            fill: '#D4AF37',
            boundsNormalized: { x: 0.25, y: 0.8, w: 0.5, h: 0.08 },
            zIndex: 2,
          },
          {
            type: 'text',
            name: 'CTA Copy',
            text: 'SHOP NOW',
            fontSize: 36,
            fontFamily: 'Montserrat',
            color: '#0B0B0D',
            boundsNormalized: { x: 0.3, y: 0.82, w: 0.4, h: 0.04 },
            zIndex: 3,
          },
        ],
      }),
      trimRgbaFn: async (src, parent) => ({
        src,
        // Overlaps the vector button pill -> should be deduplicated
        x: parent.x + 250,
        y: parent.y + 960,
        width: 500,
        height: 96,
        trimmed: true,
        nonTransparentRatio: 0.15,
      }),
      inpaintFn: async () => {
        inpaintCalled = true;
        return 'https://fal.media/clean_bg.png';
      },
    });

    // Vector pill button extracted and raster pill deduplicated -> no need to inpaint background
    expect(res.shapeLayers.length).toBe(1);
    expect(res.shapeLayers[0].type).toBe('rectangle');
    expect(res.shapeLayers[0].color).toBe('#D4AF37');
    expect(res.stats.deduplicatedRasterTextCount).toBe(1);
    expect(inpaintCalled).toBe(false);

    // In text_only mode, background text IS erased via inpaintFn
    const textOnlyClean = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'text_only',
      decompileVisionFn: async () => ({
        elements: [
          {
            type: 'text',
            name: 'Headline',
            text: 'SUMMER DROP',
            fontSize: 72,
            fontFamily: 'Syne',
            color: '#FFFFFF',
            boundsNormalized: { x: 0.1, y: 0.1, w: 0.8, h: 0.12 },
            zIndex: 2,
          },
        ],
      }),
      inpaintFn: async (_img, maskUrl) => {
        expect(maskUrl).toContain('data:image/');
        return 'https://fal.media/erased_text_bg.png';
      },
    });

    expect(textOnlyClean.stats.backgroundTextCleaned).toBe(true);
    expect(textOnlyClean.backgroundLayer.src).toBe('https://fal.media/erased_text_bg.png');
  });

  it('routes natural-language "Explode this image into 6 editable layers" in Unified AI Chat directly to Hybrid Layer Exploder', async () => {
    useStore.setState({
      artboards: [
        {
          id: 'ab_explode_chat',
          name: 'Poster',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#0B0B0D',
          layers: [SAMPLE_IMAGE_LAYER],
        },
      ],
      activeArtboardId: 'ab_explode_chat',
      selectedLayerIds: [SAMPLE_IMAGE_LAYER.id],
      agentStatus: 'idle',
    } as any);

    const decision = await useStore.getState().submitUnifiedPrompt('Explode this image into 6 editable layers');

    expect(decision).not.toBeNull();
    expect(decision!.intent.reasoningBrief).toContain('Hybrid Layer Exploder');
    expect(decision!.intent.reasoningBrief).toContain('6L');
    const board = useStore.getState().artboards[0];
    expect(board.layers.length).toBeGreaterThan(1);
    expect(board.layers.some((l) => l.type === 'text')).toBe(true);
  });

  it('calibrates extracted headline font-fit, centers CTA copy inside vector pill, and applies kinetic choreography when autoAnimate is true', async () => {
    const res = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'full',
      numLayers: 4,
      autoAnimate: true,
      decomposeFn: async () => ['https://fal.media/bg.png', 'https://fal.media/shoe.png'],
      decompileVisionFn: async () => ({
        elements: [
          {
            type: 'text',
            name: 'Oversized Headline',
            text: 'ULTRA LIMITED EDITION',
            fontSize: 180,
            fontFamily: 'Syne',
            color: '#FFFFFF',
            boundsNormalized: { x: 0.1, y: 0.1, w: 0.5, h: 0.1 },
            zIndex: 4,
          },
          {
            type: 'button',
            name: 'CTA Pill',
            shapeType: 'pill',
            fill: '#D4AF37',
            boundsNormalized: { x: 0.25, y: 0.8, w: 0.5, h: 0.08 },
            zIndex: 2,
          },
          {
            type: 'text',
            name: 'CTA Label',
            text: 'SHOP NOW',
            fontSize: 32,
            fontFamily: 'Montserrat',
            color: '#0B0B0D',
            textAlign: 'left',
            boundsNormalized: { x: 0.3, y: 0.82, w: 0.3, h: 0.04 },
            zIndex: 3,
          },
        ],
      }),
      trimRgbaFn: async (src, parent) => ({
        src,
        x: parent.x + 200,
        y: parent.y + 300,
        width: 400,
        height: 400,
        trimmed: true,
        nonTransparentRatio: 0.3,
      }),
      inpaintFn: async () => 'https://fal.media/clean_bg.png',
    });

    // Oversized headline fontSize calibrated down to fit inside 500px width without overflow
    const headline = res.textLayers.find((t) => t.name === 'Oversized Headline')!;
    expect(headline.fontSize).toBeLessThan(180);
    expect(headline.textTransform).toBe('uppercase');

    // CTA Label snapped centered inside its matching vector CTA Pill
    const cta = res.textLayers.find((t) => t.name === 'CTA Label')!;
    const pill = res.shapeLayers[0];
    expect(cta.textAlign).toBe('center');
    expect(cta.x).toBe(pill.x + 8);
    expect(cta.width).toBe(pill.width - 16);

    // Kinetic choreography applied across all layers with staggered delays
    expect(res.stats.animated).toBe(true);
    expect(res.backgroundLayer.animation?.type).toBe('fade');
    expect(res.backgroundLayer.animation?.delay).toBe(0);
    expect(res.objectLayers[0].animation?.type).toBe('zoom');
    expect(res.objectLayers[0].animation?.delay).toBeGreaterThan(0);
    expect(res.shapeLayers[0].animation?.type).toBe('slide');
    expect(res.textLayers[0].animation?.type).toBe('slide');
  });

  it('restyles extracted vector buttons & live text with active Brand Kit while enforcing WCAG contrast', async () => {
    const res = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'full',
      numLayers: 4,
      applyBrandKit: {
        name: 'Zaria Oud',
        colors: ['#0B0B0D', '#F5F2EB', '#111827'],
        fonts: { heading: 'Playfair Display', body: 'DM Sans' },
      },
      decomposeFn: async () => ['https://fal.media/bg.png', 'https://fal.media/bottle.png'],
      decompileVisionFn: async () => ({
        elements: [
          {
            type: 'text',
            name: 'Hero Title',
            text: 'ZARIA OUD',
            fontSize: 80,
            fontFamily: 'Inter',
            color: '#FFFFFF',
            boundsNormalized: { x: 0.1, y: 0.1, w: 0.8, h: 0.12 },
            zIndex: 4,
          },
          {
            type: 'button',
            name: 'CTA Button',
            shapeType: 'pill',
            fill: '#F5F2EB',
            boundsNormalized: { x: 0.25, y: 0.8, w: 0.5, h: 0.08 },
            zIndex: 2,
          },
          {
            type: 'text',
            name: 'CTA Copy',
            text: 'DISCOVER',
            fontSize: 22,
            fontFamily: 'Inter',
            // Dark text that would fail contrast once the button is restyled to #111827
            color: '#18181B',
            boundsNormalized: { x: 0.3, y: 0.82, w: 0.4, h: 0.04 },
            zIndex: 3,
          },
        ],
      }),
      trimRgbaFn: async (src, parent) => ({
        src,
        x: parent.x + 300,
        y: parent.y + 300,
        width: 320,
        height: 450,
        trimmed: true,
        nonTransparentRatio: 0.25,
      }),
      inpaintFn: async () => 'https://fal.media/clean_bg.png',
    });

    expect(res.stats.brandRestyled).toBe(true);
    const title = res.textLayers.find((t) => t.name === 'Hero Title')!;
    const cta = res.textLayers.find((t) => t.name === 'CTA Copy')!;
    expect(title.fontFamily).toBe('Playfair Display');
    expect(cta.fontFamily).toBe('DM Sans');
    // Button restyled to dark brand accent (#111827) -> CTA text automatically flipped to high-contrast light ink
    expect(res.shapeLayers[0].color).toBe('#111827');
    expect(cta.color).not.toBe('#18181B');
  });

  it('localizes all extracted TextLayers to targetLanguage and persists temporary fal.media URLs', async () => {
    const res = await explodeImageToEditableLayers(SAMPLE_IMAGE_LAYER, {
      mode: 'full',
      numLayers: 4,
      targetLanguage: 'Spanish',
      decomposeFn: async () => ['https://v3b.fal.media/files/bg.png', 'https://v3b.fal.media/files/shoe.png'],
      decompileVisionFn: async () => ({
        elements: [
          {
            type: 'text',
            name: 'Headline',
            text: 'NEW ARRIVAL',
            fontSize: 80,
            fontFamily: 'Syne',
            color: '#FFFFFF',
            boundsNormalized: { x: 0.1, y: 0.1, w: 0.8, h: 0.12 },
            zIndex: 3,
          },
        ],
      }),
      trimRgbaFn: async (src, parent) => ({
        src,
        x: parent.x + 200,
        y: parent.y + 300,
        width: 400,
        height: 400,
        trimmed: true,
        nonTransparentRatio: 0.3,
      }),
      inpaintFn: async () => 'https://v3b.fal.media/files/clean_bg.png',
      translateFn: async (texts, lang) => {
        expect(lang).toBe('Spanish');
        return texts.map(() => 'NUEVO LANZAMIENTO');
      },
      persistFn: async (url) => url.replace('https://v3b.fal.media/files/', 'https://cdn.kreathief.com/assets/'),
    });

    expect(res.stats.localizedLanguage).toBe('Spanish');
    expect(res.textLayers[0].text).toBe('NUEVO LANZAMIENTO');
    expect(res.stats.persistedAssetCount).toBe(2);
    expect(res.backgroundLayer.src).toBe('https://cdn.kreathief.com/assets/clean_bg.png');
    expect(res.objectLayers[0].src).toBe('https://cdn.kreathief.com/assets/shoe.png');
  });

  it('detects temporary AI media URLs and uploads them via persistTemporaryMediaUrl', async () => {
    expect(isTemporaryMediaUrl('https://v3b.fal.media/files/abc/layer.png')).toBe(true);
    expect(isTemporaryMediaUrl('https://replicate.delivery/pbxt/xyz.png')).toBe(true);
    expect(isTemporaryMediaUrl('https://cdn.kreathief.com/permanent.png')).toBe(false);

    const fakeBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const persisted = await persistTemporaryMediaUrl('https://v3b.fal.media/files/abc/layer.png', {
      folder: 'exploded',
      fetchFn: (async () => ({
        ok: true,
        blob: async () => fakeBlob,
      })) as any,
      uploadToStorageFn: async () => 'https://supabase.co/storage/v1/object/public/assets/permanent.png',
    });

    expect(persisted).toBe('https://supabase.co/storage/v1/object/public/assets/permanent.png');
  });

  it('computes tiered credit costs accurately for heavy vs utility AI endpoints', () => {
    expect(getEndpointCreditCost('https://fal.run/fal-ai/qwen-image-layered')).toBe(3);
    expect(getEndpointCreditCost('https://fal.run/fal-ai/flux-pro/v1/fill')).toBe(3);
    expect(getEndpointCreditCost('https://fal.run/fal-ai/kling-video/v2')).toBe(5);
    expect(getEndpointCreditCost('https://fal.run/fal-ai/birefnet/v2')).toBe(1);
  });

  it('routes small text erasure masks to zero-COGS local LaMa first and falls back to cloud for large masks', async () => {
    let cloudCalledForSmall = false;
    const smallResult = await smartTextEraseInpaint(
      'data:image/png;base64,IMG',
      'data:image/png;base64,MASK',
      'clean',
      0.08,
      async () => 'data:image/png;base64,LOCAL_LAMA_CLEAN',
      async () => {
        cloudCalledForSmall = true;
        return 'https://fal.media/cloud.png';
      }
    );
    expect(smallResult).toBe('data:image/png;base64,LOCAL_LAMA_CLEAN');
    expect(cloudCalledForSmall).toBe(false);

    let localCalledForLarge = false;
    const largeResult = await smartTextEraseInpaint(
      'data:image/png;base64,IMG',
      'data:image/png;base64,MASK',
      'clean',
      0.35,
      async () => {
        localCalledForLarge = true;
        return 'data:image/png;base64,LOCAL_LAMA_CLEAN';
      },
      async () => 'https://fal.media/cloud_large.png'
    );
    expect(localCalledForLarge).toBe(false);
    expect(largeResult).toBe('https://fal.media/cloud_large.png');
  });

  it('syncs X-Credits-Remaining header from Edge API responses into store in real time', async () => {
    useStore.setState({ credits: 50 } as any);
    const fakeResponse = {
      headers: new Headers({ 'X-Credits-Remaining': '47' }),
    };
    const remaining = syncCreditsFromResponseHeaders(fakeResponse);
    expect(remaining).toBe(47);
    await new Promise((r) => setTimeout(r, 20));
    expect((useStore.getState() as any).credits).toBe(47);
  });

  it('resolves review comments directly with AI via resolveCommentWithAI', async () => {
    useStore.setState({
      artboards: [
        {
          id: 'ab_comment_ai',
          name: 'Review Board',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#FFFFFF',
          layers: [SAMPLE_IMAGE_LAYER],
        },
      ],
      activeArtboardId: 'ab_comment_ai',
      agentStatus: 'idle',
    } as any);

    const decision = await useStore
      .getState()
      .resolveCommentWithAI('cmt_review_1', 'Change the background palette to deep obsidian black', {
        x: 540,
        y: 200,
      });

    expect(decision).not.toBeNull();
    expect(decision!.route).toBe('copilot_mutation');
  });
});
