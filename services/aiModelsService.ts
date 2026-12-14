/**
 * aiModelsService.ts
 * Unified service for high-end AI models (Flux, SDXL, Recraft)
 * Using Fal.ai as the primary provider (proxied via /api/fal for security)
 */
import { retryWithBackoff } from '../utils/errorHandling';
import { log } from '../utils/log';
import { getImageModel } from '../config/imageModels';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';

interface FalResponse {
  images?: { url: string }[];
  image?: { url: string };
  vector_svg?: string;
}

/** Fields whose values are image payloads — logged by shape only, never by content. */
const IMAGE_FIELDS = new Set(['image_url', 'image_urls', 'mask_url']);

/**
 * Describes an outbound Fal request for the dev console. Endpoint schemas vary per model and
 * a wrong *field name* is the usual cause of a 422, so field names and value shapes are what
 * matter — base64 image data is deliberately reduced to a placeholder and long prompts are
 * truncated. Contains no credentials: the API key lives server-side in /api/fal.
 */
const describeFalPayload = (endpoint: string, body: Record<string, any>) => {
  const shape: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (IMAGE_FIELDS.has(key)) {
      shape[key] = Array.isArray(value) ? `<${value.length} image(s)>` : '<image>';
    } else if (typeof value === 'string' && value.length > 160) {
      shape[key] = `${value.slice(0, 160)}… (${value.length} chars)`;
    } else {
      shape[key] = value;
    }
  }
  return { endpoint, fields: Object.keys(body).sort(), shape };
};

const callFalAPI = async (endpoint: string, body: any, errorMessage: string) => {
  // Astra AI Quality fix: Wrapping external AI calls with a timeout and backoff
  // to ensure transient backend failures (429, 5xx) or hanging connections
  // don't silently lock up the application state.
  log.debug('[Fal] Outbound request', describeFalPayload(endpoint, body));

  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const timeoutMs = isTest ? 200 : 30000;
  const retries = 3;
  const backoffMs = isTest ? 10 : 1000;

  return retryWithBackoff(
    async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint, body }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        syncCreditsFromResponseHeaders(response);

        if (response.ok) {
          return await response.json();
        }

        // A 4xx from Fal carries the schema complaint (e.g. "image_urls: field required")
        // in its body. Without it, a wrong field name is indistinguishable from an outage.
        let detail = '';
        if (response.status >= 400 && response.status < 500) {
          detail = await response.text().catch(() => '');
          log.warn('[Fal] Request rejected', {
            ...describeFalPayload(endpoint, body),
            status: response.status,
            detail: detail.slice(0, 500),
          });
        }

        const error = new Error(
          `${errorMessage}: ${response.status} ${response.statusText}${detail ? ` — ${detail.slice(0, 300)}` : ''}`
        );
        // Retry on 429 Too Many Requests and 5xx Server Errors
        if (response.status === 429 || response.status >= 500) {
          error.name = 'NetworkError';
        }
        throw error;
      } catch (e: any) {
        clearTimeout(timeoutId);

        if (e.name === 'AbortError') {
          const timeoutError = new Error(`${errorMessage}: Request timed out`);
          timeoutError.name = 'TimeoutError';
          throw timeoutError;
        }

        throw e;
      }
    },
    retries,
    backoffMs
  );
};

export const aiModelsService = {
  // Since we proxy via backend, we assume it's configured on the server
  isConfigured() {
    return true;
  },

  /**
   * Generic text-to-image against any allowlisted Fal endpoint (see config/imageModels.ts)
   *
   * `size` is a pre-resolved body fragment (see buildSizePayload) because the field name is
   * per-endpoint data, not something this transport should know about.
   */
  async generateImageFromEndpoint(
    endpoint: string,
    prompt: string,
    size: Record<string, string> = { image_size: 'square' }
  ) {
    const data: FalResponse = await callFalAPI(endpoint, { prompt, ...size }, 'Image generation failed');
    return data.images?.[0]?.url || data.image?.url;
  },

  /**
   * Reference-conditioned generation / prompt-driven edit against an allowlisted /edit route.
   * `imageField` differs per provider (see ImageGenModel.imageInputField), so it is passed
   * in as data rather than branched on here. Same for `size` (see buildSizePayload) — an
   * omitted `size` means "send nothing", which is what edit routes that inherit the input
   * image's dimensions require.
   */
  async generateImageWithReference(
    endpoint: string,
    prompt: string,
    referenceImage: string,
    imageField: 'image_url' | 'image_urls' = 'image_urls',
    size?: Record<string, string>
  ) {
    const body: Record<string, any> = { prompt, ...(size ?? {}) };
    body[imageField] = imageField === 'image_urls' ? [referenceImage] : referenceImage;

    const data: FalResponse = await callFalAPI(endpoint, body, 'Reference-conditioned generation failed');
    return data.images?.[0]?.url || data.image?.url;
  },

  /**
   * FLUX.1 [dev] - Top-tier Text-to-Image
   */
  async generateFluxImage(prompt: string, aspectRatio: string = '1:1') {
    const data: FalResponse = await callFalAPI(
      'https://fal.run/fal-ai/flux/dev',
      {
        prompt,
        image_size: aspectRatio === '1:1' ? 'square' : aspectRatio === '16:9' ? 'landscape_16_9' : 'portrait_4_3',
      },
      'Flux Generation failed'
    );
    return data.images?.[0]?.url || data.image?.url;
  },

  /**
   * FLUX.1 [pro] Fill - High-precision masked Inpainting / Generative Fill
   * Falls back to fast-sdxl/inpainting if needed.
   */
  async generativeFillSDXL(baseImage: string, maskImage: string, prompt: string) {
    try {
      const data: FalResponse = await callFalAPI(
        'https://fal.run/fal-ai/flux-pro/v1/fill',
        {
          image_url: baseImage,
          mask_url: maskImage,
          prompt,
        },
        'FLUX.1 Pro Fill failed'
      );
      const url = data.images?.[0]?.url || data.image?.url;
      if (url) {
        return url;
      }
    } catch {
      // Fallback to fast-sdxl/inpainting
    }
    const data: FalResponse = await callFalAPI(
      'https://fal.run/fal-ai/fast-sdxl/inpainting',
      {
        image_url: baseImage,
        mask_url: maskImage,
        prompt,
      },
      'Inpainting failed'
    );
    return data.images?.[0]?.url || data.image?.url;
  },

  /**
   * Google Nano Banana 3 Multi-Reference Prompted Edit (`https://fal.run/google/nano-banana-3/edit`):
   * Supports single or multi-image conditioning (`image_urls: [target, ...references]`),
   * hex-exact recoloring, lighting/material transfer, in-image text replacement, and optional
   * aspect ratio / 2K-4K resolution hints, with automatic multi-tier fallback.
   */
  async editImageWithNB3(
    imageUrls: string | string[],
    prompt: string,
    options?: { aspectRatio?: string; resolution?: '1K' | '2K' | '4K' }
  ): Promise<string> {
    const normalizedUrls = (Array.isArray(imageUrls) ? imageUrls : [imageUrls]).filter(
      (u): u is string => typeof u === 'string' && u.trim().length > 0
    );
    if (normalizedUrls.length === 0) {
      throw new Error('At least one source image URL is required for Nano Banana 3 edit');
    }
    const primaryUrl = normalizedUrls[0];
    const nb3Body: Record<string, any> = {
      image_urls: normalizedUrls,
      prompt,
      ...(options?.aspectRatio ? { aspect_ratio: options.aspectRatio } : {}),
      ...(options?.resolution ? { resolution: options.resolution } : {}),
    };

    const attempts: Array<{ endpoint: string; body: Record<string, any>; label: string }> = [
      {
        endpoint: 'https://fal.run/google/nano-banana-3/edit',
        body: nb3Body,
        label: 'Nano Banana 3 Edit',
      },
      {
        endpoint: 'https://fal.run/fal-ai/flux-2-pro/edit',
        body: { image_urls: normalizedUrls, prompt },
        label: 'FLUX.2 Pro Edit',
      },
      {
        endpoint: 'https://fal.run/fal-ai/nano-banana-2/edit',
        body: { image_urls: normalizedUrls, prompt },
        label: 'Nano Banana 2 Edit',
      },
      {
        endpoint: 'https://fal.run/fal-ai/qwen-image-edit',
        body: { image_url: primaryUrl, prompt },
        label: 'Qwen Image Edit',
      },
    ];
    let lastError: unknown;
    for (const attempt of attempts) {
      try {
        const data: FalResponse = await callFalAPI(attempt.endpoint, attempt.body, `${attempt.label} failed`);
        const url = data.images?.[0]?.url || data.image?.url;
        if (url) {
          return url;
        }
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error('All image edit models failed');
  },

  /**
   * Prompt-driven image editing (delegates to editImageWithNB3).
   */
  async editImageFlux2(imageUrl: string, prompt: string) {
    return aiModelsService.editImageWithNB3(imageUrl, prompt);
  },

  /**
   * Text-Prompted Object Match & Cutout:
   * 1) fal-ai/sam-3/image (open-vocabulary text segmentation)
   * 2) fal-ai/evf-sam (text-prompted SAM cutout)
   * Returns { imageUrl?: string; maskUrl?: string }.
   */
  async cutoutObjectByPrompt(imageUrl: string, objectPrompt: string): Promise<{ imageUrl?: string; maskUrl?: string }> {
    const attempts: Array<{ endpoint: string; body: Record<string, any>; label: string }> = [
      {
        endpoint: 'https://fal.run/fal-ai/sam-3/image',
        body: { image_url: imageUrl, prompt: objectPrompt, apply_mask: true },
        label: 'SAM 3 Object Cutout',
      },
      {
        endpoint: 'https://fal.run/fal-ai/evf-sam',
        body: { image_url: imageUrl, prompt: objectPrompt },
        label: 'EVF-SAM Object Cutout',
      },
    ];
    let lastError: unknown;
    for (const attempt of attempts) {
      try {
        const data: any = await callFalAPI(attempt.endpoint, attempt.body, `${attempt.label} failed`);
        const cutoutUrl = data?.image?.url || data?.images?.[0]?.url || data?.output?.url;
        const maskUrl = data?.mask?.url || data?.masks?.[0]?.url;
        if (cutoutUrl || maskUrl) {
          return { imageUrl: cutoutUrl, maskUrl };
        }
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error('Object cutout failed');
  },

  /**
   * Recraft Vectorize - Raster image to clean scalable SVG
   */
  async vectorizeImageRecraft(imageUrl: string): Promise<string | undefined> {
    const data: any = await callFalAPI(
      'https://fal.run/fal-ai/recraft/vectorize',
      {
        image_url: imageUrl,
      },
      'Recraft Vectorize failed'
    );
    return data.vector_svg || data.image?.url || data.images?.[0]?.url || data.url;
  },

  /**
   * Normalize browser-local URLs (blob: or relative /images/...) into base64 data URIs
   * so Fal.ai Bria RMBG 2.0 never fails with 422 on user uploads or relative assets.
   */
  async normalizeImageForCloud(imageUrl: string): Promise<string> {
    if (!imageUrl || /^https?:\/\//i.test(imageUrl) || /^data:image\//i.test(imageUrl)) {
      return imageUrl;
    }
    if (typeof fetch !== 'function') {
      return imageUrl;
    }
    try {
      const res = await fetch(imageUrl);
      if (!res.ok) {
        return imageUrl;
      }
      const blob = await res.blob();
      // Downscale oversized uploads cleanly so request stays well within /api/fal payload limits
      if (typeof createImageBitmap === 'function' && typeof document !== 'undefined') {
        try {
          const bitmap = await createImageBitmap(blob);
          const maxDim = 2048;
          const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
          if (scale < 1 || blob.size > 2_500_000) {
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
              bitmap.close?.();
              return canvas.toDataURL('image/png');
            }
          }
          bitmap.close?.();
        } catch {
          // Fall through to FileReader conversion
        }
      }
      if (typeof FileReader !== 'undefined') {
        return await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : imageUrl);
          reader.onerror = () => resolve(imageUrl);
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      return imageUrl;
    }
    return imageUrl;
  },

  /**
   * Multi-tier Background Removal (Default: Bria RMBG 2.0):
   * 1) fal-ai/bria/background/remove (Bria RMBG 2.0)
   * 2) fal-ai/birefnet/v2 (BiRefNet v2 fallback)
   */
  async removeBackgroundBria(imageUrl: string): Promise<string | undefined> {
    const preparedUrl = await this.normalizeImageForCloud(imageUrl);
    const attempts = [
      { endpoint: 'https://fal.run/fal-ai/bria/background/remove', label: 'Bria RMBG 2.0' },
      { endpoint: 'https://fal.run/fal-ai/birefnet/v2', label: 'BiRefNet v2' },
    ];
    let lastError: unknown;
    for (const attempt of attempts) {
      try {
        const data: any = await callFalAPI(attempt.endpoint, { image_url: preparedUrl }, `${attempt.label} failed`);
        const url = data.image?.url || data.images?.[0]?.url || data.url;
        if (url) {
          return url;
        }
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error('Cloud background removal failed');
  },

  /**
   * Recraft V4 Pro + Recraft Vectorize — verified allowlisted SVG vector generation pipeline
   */
  async generateVectorRecraft(prompt: string) {
    const rasterData: FalResponse = await callFalAPI(
      'https://fal.run/fal-ai/recraft/v4/pro/text-to-image',
      {
        prompt: `${prompt}, clean flat minimalist vector graphic, sharp geometric edges, solid flat colors`,
        image_size: 'square_hd',
      },
      'Recraft Vector base render failed'
    );
    const rasterUrl = rasterData.images?.[0]?.url || rasterData.image?.url;
    if (!rasterUrl) {
      throw new Error('Recraft Vector base render returned no image');
    }
    const vecData: FalResponse = await callFalAPI(
      'https://fal.run/fal-ai/recraft/vectorize',
      { image_url: rasterUrl },
      'Recraft Vectorize failed'
    );
    return vecData.vector_svg || vecData.image?.url || vecData.images?.[0]?.url || rasterUrl;
  },

  /**
   * Multi-tier AI Upscaler:
   * 1) fal-ai/clarity-upscaler
   * 2) fal-ai/aura-sr
   * 3) fal-ai/esrgan
   */
  async upscaleImage(imageUrl: string) {
    const attempts: Array<{ endpoint: string; body: Record<string, any>; label: string }> = [
      {
        endpoint: 'https://fal.run/fal-ai/clarity-upscaler',
        body: { image_url: imageUrl, scale_factor: 2 },
        label: 'Clarity Upscaler',
      },
      { endpoint: 'https://fal.run/fal-ai/aura-sr', body: { image_url: imageUrl }, label: 'AuraSR' },
      { endpoint: 'https://fal.run/fal-ai/esrgan', body: { image_url: imageUrl }, label: 'ESRGAN' },
    ];
    let lastError: unknown;
    for (const attempt of attempts) {
      try {
        const data: any = await callFalAPI(attempt.endpoint, attempt.body, `${attempt.label} failed`);
        const url = data.image?.url || data.images?.[0]?.url || data.url || data.output?.url || data.output_url;
        if (url) {
          return url;
        }
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error('All cloud upscalers failed');
  },

  /**
   * Async Fal Queue video generation (Kling, Luma, MiniMax, Wan).
   * Submits a job via /api/fal (mode='queue_submit'), polls until COMPLETED, and returns the video URL.
   */
  async generateVideoFromQueue(
    queueModel: string,
    body: { prompt: string; aspect_ratio?: string; duration?: string; negative_prompt?: string; image_url?: string },
    onStatus?: (status: string) => void
  ): Promise<string> {
    const submitRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'queue_submit', queueModel, body }),
    });

    if (!submitRes.ok) {
      const detail = await submitRes.text().catch(() => '');
      throw new Error(`Video job submission failed (${submitRes.status}): ${detail.slice(0, 200)}`);
    }

    const submitData: any = await submitRes.json();
    // If the model returned a synchronous video URL directly, return it immediately.
    if (submitData?.video?.url) {
      return submitData.video.url;
    }

    const requestId: string | undefined = submitData?.request_id;
    const jobOwnerToken: string | undefined =
      typeof submitData?.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;
    if (!requestId) {
      throw new Error('Fal queue did not return a request_id');
    }

    onStatus?.('Queued on GPU cluster...');

    const maxPolls = 45; // 45 * 3s = 135s max
    for (let i = 0; i < maxPolls; i++) {
      await new Promise((r) => setTimeout(r, 3000));

      const statusRes = await authFetch('/api/fal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'queue_status', queueModel, requestId, jobOwnerToken }),
      });

      if (!statusRes.ok) {
        continue;
      }

      const statusData: any = await statusRes.json().catch(() => ({}));
      const status = statusData?.status || 'IN_PROGRESS';

      if (status === 'IN_QUEUE') {
        onStatus?.('Waiting in queue...');
      } else if (status === 'IN_PROGRESS') {
        onStatus?.('Synthesizing video frames...');
      } else if (status === 'COMPLETED') {
        onStatus?.('Finalizing video stream...');
        const resultRes = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'queue_result', queueModel, requestId, jobOwnerToken }),
        });

        if (!resultRes.ok) {
          throw new Error(`Failed to retrieve completed video (${resultRes.status})`);
        }
        const resultData: any = await resultRes.json();
        const videoUrl =
          resultData?.video?.url || resultData?.output?.url || resultData?.videos?.[0]?.url || resultData?.url;
        if (!videoUrl) {
          throw new Error('Completed job did not include a video URL');
        }
        return videoUrl;
      } else if (status === 'FAILED' || status === 'CANCELED') {
        throw new Error(`Video generation ${status.toLowerCase()}`);
      }
    }

    throw new Error('Video generation timed out while waiting for queue completion');
  },

  /**
   * Generic async Fal queue runner for jobs that exceed the 58s synchronous proxy limit.
   * Submits via /api/fal (mode='queue_submit'), polls status, and returns the raw result payload.
   */
  async runFalQueueJob(
    queueModel: string,
    body: Record<string, unknown>,
    options: { onStatus?: (status: string) => void; maxWaitMs?: number; pollMs?: number } = {}
  ): Promise<any> {
    const { onStatus, maxWaitMs = 240_000, pollMs = 3000 } = options;
    const submitRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'queue_submit', queueModel, body }),
    });
    if (!submitRes.ok) {
      const detail = await submitRes.text().catch(() => '');
      throw new Error(`Job submission failed (${submitRes.status}): ${detail.slice(0, 200)}`);
    }
    const submitData: any = await submitRes.json();
    const requestId: string | undefined = submitData?.request_id;
    const jobOwnerToken: string | undefined =
      typeof submitData?.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;
    if (!requestId) {
      // Some endpoints answer synchronously; treat the submit payload as the result.
      return submitData;
    }

    onStatus?.('Queued...');
    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, pollMs));
      const statusRes = await authFetch('/api/fal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'queue_status', queueModel, requestId, jobOwnerToken }),
      });
      if (!statusRes.ok) {
        continue;
      }
      const statusData: any = await statusRes.json().catch(() => ({}));
      const status = String(statusData?.status || 'IN_PROGRESS').toUpperCase();
      if (status === 'IN_QUEUE') {
        onStatus?.('Waiting in queue...');
      } else if (status === 'IN_PROGRESS') {
        onStatus?.('Processing...');
      } else if (status === 'COMPLETED') {
        const resultRes = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'queue_result', queueModel, requestId, jobOwnerToken }),
        });
        if (!resultRes.ok) {
          throw new Error(`Failed to retrieve completed job (${resultRes.status})`);
        }
        return resultRes.json();
      } else if (status === 'FAILED' || status === 'CANCELED' || status === 'CANCELLED' || status === 'ERROR') {
        throw new Error(`Job ${status.toLowerCase()}`);
      }
    }
    throw new Error('Timed out waiting for the job to finish');
  },

  /**
   * Qwen-Image-Layered (`https://fal.run/fal-ai/qwen-image-layered`):
   * Decomposes a flat raster image into `numLayers` (3-8) standalone RGBA transparent layers
   * with occluded backgrounds automatically inpainted.
   */
  async decomposeImageIntoLayers(imageUrl: string, numLayers: number = 4): Promise<string[]> {
    const clampedLayers = Math.max(2, Math.min(8, Math.round(numLayers)));
    const data: any = await callFalAPI(
      'https://fal.run/fal-ai/qwen-image-layered',
      {
        image_url: imageUrl,
        num_layers: clampedLayers,
      },
      'Qwen-Image-Layered decomposition failed'
    );

    const rawList: any[] = Array.isArray(data?.images)
      ? data.images
      : Array.isArray(data?.layers)
        ? data.layers
        : data?.image?.url
          ? [data.image]
          : [];

    return rawList
      .map((item) => (typeof item === 'string' ? item : item?.url || item?.image?.url || ''))
      .filter((u): u is string => typeof u === 'string' && u.length > 0);
  },

  /**
   * Google Nano Banana 3 Layer Decomposition (`https://fal.run/google/nano-banana-3/layer-decomposition`):
   * Splits a flat image into 3-6 aligned RGBA full-canvas PNG layers with occluded background inpainting.
   */
  async decomposeImageIntoLayersWithNB3(imageUrl: string, numLayers: number = 4): Promise<string[]> {
    const clampedLayers = Math.max(3, Math.min(6, Math.round(numLayers)));
    // Measured at 98-131s per image, so it must go through the async queue (sync proxy caps at 58s).
    const data: any = await aiModelsService.runFalQueueJob('google/nano-banana-3/layer-decomposition', {
      image_url: imageUrl,
      num_layers: clampedLayers,
    });

    const rawList: any[] = Array.isArray(data?.layers)
      ? data.layers
      : Array.isArray(data?.images)
        ? data.images
        : data?.image?.url
          ? [data.image]
          : [];

    return rawList
      .map((item) => (typeof item === 'string' ? item : item?.url || item?.image?.url || ''))
      .filter((u): u is string => typeof u === 'string' && u.length > 0);
  },

  /**
   * Google Nano Banana 3 SVG Layering (`https://fal.run/google/nano-banana-3/svg-layering`):
   * Converts an input image into a layered W3C SVG with live editable `<text>` and `<g>` elements.
   */
  async generateLayeredSvgWithNB3(imageUrl: string, prompt?: string): Promise<string> {
    const payload: Record<string, unknown> = {
      image_url: imageUrl,
      // Fal's svg-layering endpoint rejects requests without a prompt (HTTP 422 "Field required").
      prompt:
        prompt && prompt.trim()
          ? prompt.trim()
          : 'Convert this design into clean editable SVG layers: keep every piece of typography as live <text> elements with exact hex fills, and separate background, hero subject and graphic elements into named <g> groups.',
    };
    // Measured at 52-55s per image: too close to the 58s sync proxy limit, so use the async queue.
    const data: any = await aiModelsService.runFalQueueJob('google/nano-banana-3/svg-layering', payload);

    if (typeof data?.svg === 'string' && data.svg.includes('<svg')) {
      return data.svg;
    }
    if (typeof data?.svg_content === 'string' && data.svg_content.includes('<svg')) {
      return data.svg_content;
    }

    const svgUrl =
      data?.svg?.url ||
      data?.file?.url ||
      data?.image?.url ||
      (Array.isArray(data?.images) ? data.images[0]?.url : '') ||
      '';
    if (typeof svgUrl === 'string' && svgUrl.startsWith('http')) {
      const res = await fetch(svgUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch NB3 layered SVG (${res.status})`);
      }
      const text = await res.text();
      if (text.includes('<svg')) {
        return text;
      }
    }
    throw new Error('Nano Banana 3 did not return valid SVG markup');
  },

  /**
   * Google Nano Banana 3 High-Fidelity Prepress Upsampler (`https://fal.run/google/nano-banana-3/upsample`):
   * Upscales artwork to 4K or 8K for 300 DPI commercial print production.
   */
  async upsampleWithNB3(imageUrl: string, resolution: '4K' | '8K' = '4K'): Promise<string> {
    const data: any = await callFalAPI(
      'https://fal.run/google/nano-banana-3/upsample',
      {
        image_url: imageUrl,
        resolution,
      },
      'Nano Banana 3 upsample failed'
    );
    const outUrl = data?.image?.url || data?.images?.[0]?.url || data?.url;
    if (!outUrl || typeof outUrl !== 'string') {
      throw new Error('Nano Banana 3 upsample did not return an image URL');
    }
    return outUrl;
  },
};
