import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { seoPrerenderPlugin } from './seo/prerenderPlugin';

const createApiProxyMiddleware =
  (env: Record<string, string>, server?: any) => async (req: any, res: any, next: any) => {
    if (req.url?.startsWith('/api/openrouter') && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk: any) => (body += chunk));
      req.on('end', async () => {
        const hasRealOpenRouter =
          Boolean(env.OPENROUTER_API_KEY) && !String(env.OPENROUTER_API_KEY).includes('SENSITIVE');
        const hasRealGemini = Boolean(env.GEMINI_API_KEY) && !String(env.GEMINI_API_KEY).includes('SENSITIVE');

        if (!hasRealOpenRouter && !hasRealGemini) {
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = 401;
          res.end(JSON.stringify({ error: 'Neither OPENROUTER_API_KEY nor GEMINI_API_KEY is configured' }));
          return;
        }
        try {
          if (hasRealOpenRouter) {
            const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
                'HTTP-Referer': env.VITE_FRONTEND_URL || 'http://localhost:5173',
                'X-Title': 'Kreathief',
              },
              body: body,
            });
            const data = await response.text();
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = response.status;
            res.end(data);
            return;
          }

          // Local dev fallback: route OpenAI-compatible chat completions directly to Gemini when OPENROUTER_API_KEY is a Vercel [SENSITIVE] placeholder
          const parsed = JSON.parse(body || '{}');
          const geminiBody = {
            ...parsed,
            model: 'gemini-2.5-flash',
          };
          const response = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${env.GEMINI_API_KEY}`,
            },
            body: JSON.stringify(geminiBody),
          });
          const data = await response.text();
          if (response.status === 400 && /API_KEY_INVALID|valid API key/i.test(data)) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 401;
            res.end(
              JSON.stringify({
                error:
                  'Local dev AI key in .env.local is invalid or redacted ([SENSITIVE]). Add a valid OPENROUTER_API_KEY (or GEMINI_API_KEY) to .env.local and restart pnpm run dev, or test live on https://kreathief.com.',
              })
            );
            return;
          }
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = response.status;
          res.end(data);
        } catch (e: any) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }

    if (req.url?.startsWith('/api/fal') && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk: any) => (body += chunk));
      req.on('end', async () => {
        if (!env.FAL_KEY) {
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = 401;
          res.end(JSON.stringify({ error: 'Fal.ai API key not configured' }));
          return;
        }
        try {
          const parsed = JSON.parse(body);
          const { endpoint, body: falBody, mode, queueModel, requestId } = parsed;
          if (mode === 'queue_submit' || mode === 'queue_status' || mode === 'queue_result') {
            if (typeof queueModel !== 'string' || !queueModel) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'Invalid queueModel' }));
              return;
            }
            const queueUrl =
              mode === 'queue_submit'
                ? `https://queue.fal.run/${queueModel}`
                : mode === 'queue_status'
                  ? `https://queue.fal.run/${queueModel}/requests/${requestId}/status`
                  : `https://queue.fal.run/${queueModel}/requests/${requestId}`;
            const response = await fetch(queueUrl, {
              method: mode === 'queue_submit' ? 'POST' : 'GET',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Key ${env.FAL_KEY}`,
              },
              ...(mode === 'queue_submit' ? { body: JSON.stringify(falBody || {}) } : {}),
            });
            const data = await response.text();
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = response.status;
            res.end(data);
            return;
          }
          if (typeof endpoint !== 'string' || !endpoint) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid endpoint' }));
            return;
          }
          const targetUrl = endpoint.startsWith('http') ? endpoint : `https://fal.run/${endpoint}`;
          if (!targetUrl.startsWith('https://fal.run/') && !targetUrl.startsWith('https://queue.fal.run/')) {
            res.statusCode = 403;
            res.end(JSON.stringify({ error: 'Endpoint host not allowed' }));
            return;
          }
          const response = await fetch(targetUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Key ${env.FAL_KEY}`,
            },
            body: JSON.stringify(falBody),
          });
          const data = await response.text();
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = response.status;
          res.end(data);
        } catch (e: any) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }
    if (req.url?.startsWith('/api/') && server?.ssrLoadModule) {
      const url = new URL(req.url, 'http://localhost:5173');
      const endpoint = url.pathname.replace('/api/', '').split('?')[0];
      if (!/^[a-zA-Z0-9_-]+$/.test(endpoint)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Invalid API endpoint' }));
        return;
      }
      try {
        const directFile = path.resolve(process.cwd(), 'api', `${endpoint}.ts`);
        const routeFile = fs.existsSync(directFile) ? `/api/${endpoint}.ts` : `/api/_routes/${endpoint}.ts`;
        const mod = await server.ssrLoadModule(routeFile);
        if (mod && mod.default) {
          let bodyStr = '';
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            for await (const chunk of req) {
              bodyStr += chunk;
            }
          }

          // Mock VITE_FRONTEND_URL for edge functions if not set
          process.env.VITE_FRONTEND_URL = env.VITE_FRONTEND_URL || 'http://localhost:5173';
          // Inject env variables to process.env since they use it
          Object.assign(process.env, env);

          const webReq = new Request(url, {
            method: req.method,
            headers: req.headers as any,
            body: bodyStr ? bodyStr : undefined,
          });

          const webRes: Response = await mod.default(webReq);

          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const arrayBuffer = await webRes.arrayBuffer();
          res.end(Buffer.from(arrayBuffer));
          return;
        }
      } catch (err: any) {
        console.error(`API proxy error for ${endpoint}:`, err.message);
      }
    }

    next();
  };

const apiProxyPlugin = (env: Record<string, string>) => ({
  name: 'api-proxy-plugin',
  configureServer(server: any) {
    server.middlewares.use(createApiProxyMiddleware(env, server));
  },
  configurePreviewServer(server: any) {
    server.middlewares.use(createApiProxyMiddleware(env));
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const sentryRelease =
    process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || env.VITE_SENTRY_RELEASE || 'local';
  return {
    define: {
      'import.meta.env.VITE_SENTRY_RELEASE': JSON.stringify(sentryRelease),
    },
    plugins: [
      react(),
      apiProxyPlugin(env),
      seoPrerenderPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
          // Never precache index.html Cache-First: rapid Vercel deploys invalidate lazy chunk hashes,
          // so serving precached stale HTML causes dynamic import failures until SW cache is cleared.
          // HTML navigations instead use NetworkFirst below, while fonts/icons stay precached.
          globPatterns: [
            'offline.html',
            'manifest.webmanifest',
            'logo.svg',
            'apple-touch-icon.png',
            'pwa-192x192.png',
            'pwa-512x512.png',
            'styles/fonts.css',
            'fonts/*.woff2',
            'data/nb3-studio-packs.json',
          ],
          globIgnores: [
            '**/index.html',
            '**/qa-guide.html',
            '**/og-image.png',
            '**/*.worker-*.js',
            '**/lamaWorker-*.js',
            '**/*.ttf',
            '**/downloads_graphics/**',
            '**/images/**',
            '**/styles/*.{jpg,jpeg,png,webp,avif,svg}',
            '**/temp_fonts/**',
            '**/icc/**',
            '**/*.icc',
            '**/*.wasm',
            '**/ort*',
          ],
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'app-html-cache',
                networkTimeoutSeconds: 4,
                cacheableResponse: { statuses: [200] },
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 },
              },
            },
            {
              urlPattern: /\/(?:fonts\/.*\.woff2|styles\/fonts\.css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'studio-fonts-cache',
                expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:js|css)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'app-runtime-chunks-cache',
                cacheableResponse: { statuses: [200] },
                expiration: { maxEntries: 140, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
            {
              urlPattern: /\/data\/.*\.json$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'studio-catalog-json-cache',
                cacheableResponse: { statuses: [200] },
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
            {
              urlPattern: /\/api\/assets(?:\?.*)?$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'studio-cloud-assets-api-cache',
                cacheableResponse: { statuses: [200] },
                expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 14 },
              },
            },
            {
              urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/v1\/object\/public\/studio-assets\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'supabase-studio-cutouts-cache',
                cacheableResponse: { statuses: [0, 200] },
                expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 60 },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-offline-cache',
                cacheableResponse: { statuses: [0, 200] },
                expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
            {
              urlPattern: /\.(?:png|jpg|jpeg|webp|avif|svg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'app-images-cache',
                cacheableResponse: { statuses: [0, 200] },
                expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 60 },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
          ],
        },
        manifest: false,
        devOptions: { enabled: false },
      }),
    ],
    worker: {
      format: 'es',
    },
    build: {
      sourcemap: mode === 'production' ? 'hidden' : true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalizedId = id.replace(/\\/g, '/');
            if (normalizedId.includes('commonjsHelpers')) {
              return 'vendor-react';
            }
            if (
              normalizedId.includes('preload-helper') ||
              normalizedId.includes('/node_modules/uuid/') ||
              normalizedId.includes('/components/BrandLoader') ||
              normalizedId.includes('/components/ErrorBoundary') ||
              normalizedId.includes('/services/logger') ||
              normalizedId.includes('/utils/log') ||
              normalizedId.includes('/utils/errorMessages')
            ) {
              return 'app-shell';
            }
            if (normalizedId.includes('/node_modules/')) {
              if (normalizedId.includes('/node_modules/@sentry/')) {
                return 'vendor-sentry';
              }
              if (
                normalizedId.includes('/node_modules/react-router') ||
                normalizedId.includes('/node_modules/react-dom/') ||
                normalizedId.includes('/node_modules/react/') ||
                normalizedId.includes('/node_modules/scheduler/') ||
                normalizedId.includes('/node_modules/zustand/') ||
                normalizedId.includes('/node_modules/framer-motion/') ||
                normalizedId.includes('/node_modules/motion-dom/') ||
                normalizedId.includes('/node_modules/motion-utils/')
              ) {
                return 'vendor-react';
              }
              if (normalizedId.includes('/node_modules/lucide-react/')) {
                return 'vendor-icons';
              }
              if (normalizedId.includes('/node_modules/@google/generative-ai/')) {
                return 'vendor-ai';
              }
              if (
                normalizedId.includes('/node_modules/paper/') ||
                normalizedId.includes('/node_modules/imagetracerjs/')
              ) {
                return 'vendor-vector';
              }
              if (normalizedId.includes('/node_modules/jszip/')) {
                return 'vendor-zip';
              }
              if (normalizedId.includes('/node_modules/@supabase/')) {
                return 'vendor-supabase';
              }
              if (normalizedId.includes('/node_modules/opentype.js/')) {
                return 'vendor-font';
              }
              if (normalizedId.includes('/node_modules/pdfjs-dist/')) {
                return 'vendor-pdfjs';
              }
              if (
                normalizedId.includes('/node_modules/pdf-lib/') ||
                normalizedId.includes('/node_modules/@pdf-lib/') ||
                normalizedId.includes('/node_modules/pako/')
              ) {
                return 'vendor-pdf-lib';
              }
              return undefined;
            }
            if (normalizedId.includes('/components/icons/')) {
              return 'chunk-studio-icons';
            }
            if (
              normalizedId.includes('/components/Toast') ||
              normalizedId.includes('/components/Button') ||
              normalizedId.includes('/components/ui/OfflineSyncBanner') ||
              normalizedId.includes('/components/ui/PwaInstallBanner') ||
              normalizedId.includes('/store/useStore') ||
              normalizedId.includes('/store/slices/') ||
              normalizedId.includes('/types') ||
              normalizedId.includes('/config/') ||
              normalizedId.includes('/lib/supabase/') ||
              normalizedId.includes('/services/authService') ||
              normalizedId.includes('/services/storageService') ||
              normalizedId.includes('/services/profileService') ||
              normalizedId.includes('/services/analyticsService') ||
              normalizedId.includes('/services/aiModelRegistry') ||
              normalizedId.includes('/utils/errorHandling') ||
              normalizedId.includes('/utils/search') ||
              normalizedId.includes('/utils/creditSync')
            ) {
              return 'chunk-studio-core';
            }
            if (
              normalizedId.includes('/data/templates') ||
              normalizedId.includes('/data/flagshipTemplates') ||
              normalizedId.includes('/data/churchTemplates')
            ) {
              return 'chunk-templates-data';
            }
            if (normalizedId.includes('/constants/massiveAssetCatalog')) {
              return 'chunk-asset-catalog';
            }
            if (normalizedId.includes('/constants/nb3Holiday2027Packs')) {
              return 'chunk-holiday-assets';
            }
            if (normalizedId.includes('/constants/nb3Wave3CutoutPacks')) {
              return 'chunk-3d-wave3';
            }
            if (normalizedId.includes('/constants/nb3Wave4CutoutPacks')) {
              return 'chunk-3d-wave4';
            }
            if (normalizedId.includes('/constants/editorialVectorPeoplePacks')) {
              return 'chunk-vector-people';
            }
            if (normalizedId.includes('/constants/churchAtmospherePack')) {
              return 'chunk-church-fx';
            }
            if (normalizedId.includes('/constants/stickers2dVectorPacks')) {
              return 'chunk-2d-stickers';
            }
            if (normalizedId.includes('/constants/editorialFramesInfographicsPacks')) {
              return 'chunk-editorial-vectors';
            }
            if (normalizedId.includes('/constants/futureTechCollectionPacks')) {
              return 'chunk-future-tech-vectors';
            }
            if (normalizedId.includes('/constants/panAfricanContemporaryPacks')) {
              return 'chunk-african-contemporary';
            }
            if (normalizedId.includes('/constants/streetwearCultureExpansionPack')) {
              return 'chunk-streetwear-vectors';
            }
            if (normalizedId.includes('/constants/foodHospitalityExpansion')) {
              return 'chunk-food-hospitality-expansion';
            }
            if (
              normalizedId.includes('/constants/typography3dEngine') ||
              normalizedId.includes('/constants/typography3dLetteringPack')
            ) {
              return 'chunk-3d-typography-pack';
            }
            if (normalizedId.includes('/constants/expandedPackWave2A')) {
              return 'chunk-pack-expansions-a';
            }
            if (normalizedId.includes('/constants/expandedPackWave2B')) {
              return 'chunk-pack-expansions-b';
            }
            if (
              normalizedId.includes('/constants/premiumGraphicPacks') ||
              normalizedId.includes('/constants/expandedPackItems') ||
              normalizedId.includes('/constants/nb3Studio2026Packs') ||
              normalizedId.includes('/services/textureOverlayEngine') ||
              normalizedId.includes('/services/scalableAssetsService')
            ) {
              return 'chunk-studio-assets';
            }
            if (normalizedId.includes('/services/stickerService')) {
              return 'chunk-stickers';
            }
            if (
              normalizedId.includes('/services/geminiService') ||
              normalizedId.includes('/services/promptArchetypes') ||
              normalizedId.includes('/services/aiModelsService')
            ) {
              return 'chunk-llm-client';
            }
            if (
              normalizedId.includes('/services/graphicDesignStyles') ||
              normalizedId.includes('/services/visualAssetDirector') ||
              normalizedId.includes('/services/fallbackPhotos') ||
              normalizedId.includes('/services/textEffectPresets') ||
              normalizedId.includes('/utils/designPolish')
            ) {
              return 'chunk-design-styles';
            }
            if (
              normalizedId.includes('/services/designAgentOrchestrator') ||
              normalizedId.includes('/services/designCompositionEngine') ||
              normalizedId.includes('/services/aiDesignDirector')
            ) {
              return 'chunk-ai-orchestrator';
            }
            if (
              normalizedId.includes('/services/agenticCopilot') ||
              normalizedId.includes('/services/studioAgentRuntime') ||
              normalizedId.includes('/services/studioToolRegistry')
            ) {
              return 'chunk-ai-copilot';
            }
            if (
              normalizedId.includes('/services/omnichannelMultiplier') ||
              normalizedId.includes('/services/smartResizeEngine') ||
              normalizedId.includes('/services/canvasDesignLinter') ||
              normalizedId.includes('/services/productReferenceLock') ||
              normalizedId.includes('/services/designIntentGraph') ||
              normalizedId.includes('/services/designReverseEngine') ||
              normalizedId.includes('/services/systemOneDecisionEngine')
            ) {
              return 'chunk-layout-engine';
            }
            if (
              normalizedId.includes('/services/artDirectionEngine') ||
              normalizedId.includes('/services/copyBrandIntelligenceEngine') ||
              normalizedId.includes('/services/canvasSurgeryEngine') ||
              normalizedId.includes('/services/visionUxCoachingEngine') ||
              normalizedId.includes('/services/preFlightBriefEngine') ||
              normalizedId.includes('/services/visualAssetInspector') ||
              normalizedId.includes('/services/typographyPairingEngine') ||
              normalizedId.includes('/services/designStyleDatabase')
            ) {
              return 'chunk-ai-intelligence';
            }
            if (
              normalizedId.includes('/components/canvas/') ||
              normalizedId.includes('/hooks/canvas/') ||
              normalizedId.includes('/components/VectorEditor/')
            ) {
              return 'chunk-canvas-engine';
            }
            return undefined;
          },
        },
        onwarn(warning, warn) {
          // Suppress specific warnings for onnxruntime-web and dynamic imports
          if (warning.code === 'UNRESOLVED_IMPORT' && warning.message.includes('onnxruntime-web')) {
            return;
          }
          if (warning.code === 'DYNAMIC_IMPORT') {
            return;
          }
          warn(warning);
        },
      },
      commonjsOptions: {
        include: [/onnxruntime-web/, /node_modules/],
      },
    },
    resolve: {
      alias: {
        'onnxruntime-web/webgpu': 'onnxruntime-web',
      },
    },
    server: {
      host: true,
      port: process.env.PORT ? parseInt(process.env.PORT) : 5173,
      allowedHosts: ['.vercel.app', '.vercel.sh', '.vercel.run', 'localhost'],
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
          rewrite: (path) => path,
        },
      },
    },
    optimizeDeps: {
      exclude: ['@imgly/background-removal', 'onnxruntime-web', 'lcms-wasm'],
    },
  };
});
