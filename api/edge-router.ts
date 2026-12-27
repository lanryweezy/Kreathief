import arenaHandler from './_routes/arena';
import assetsHandler from './_routes/assets';
import brandExtractHandler from './_routes/brand-extract';
import configHandler from './_routes/config';
import dynamicMockupsHandler from './_routes/dynamic-mockups';
import errorLogHandler from './_routes/error-log';
import feedbackHandler from './_routes/feedback';
import freepikHandler from './_routes/freepik';
import healthHandler from './_routes/health';
import iconscoutHandler from './_routes/iconscout';
import imageProxyHandler from './_routes/image-proxy';
import logoSearchHandler from './_routes/logo-search';
import lucideIconsHandler from './_routes/lucideIcons';
import materialIconsHandler from './_routes/materialIcons';
import mcpHandler from './_routes/mcp';
import pexelsHandler from './_routes/pexels';
import phosphorIconsHandler from './_routes/phosphorIcons';
import pixabayHandler from './_routes/pixabay';
import replicateHandler from './_routes/replicate';
import reviewFeedbackHandler from './_routes/review-feedback';
import shareLinkHandler from './_routes/share-link';
import tenorHandler from './_routes/tenor';
import unsplashHandler from './_routes/unsplash';
import validateUploadHandler from './_routes/validate-upload';

export const config = {
  runtime: 'edge',
};

const ROUTE_HANDLERS: Record<string, (req: Request) => Promise<Response>> = {
  arena: arenaHandler,
  assets: assetsHandler,
  'brand-extract': brandExtractHandler,
  config: configHandler,
  'dynamic-mockups': dynamicMockupsHandler,
  'error-log': errorLogHandler,
  feedback: feedbackHandler,
  freepik: freepikHandler,
  health: healthHandler,
  iconscout: iconscoutHandler,
  'image-proxy': imageProxyHandler,
  'logo-search': logoSearchHandler,
  lucideIcons: lucideIconsHandler,
  materialIcons: materialIconsHandler,
  mcp: mcpHandler,
  pexels: pexelsHandler,
  phosphorIcons: phosphorIconsHandler,
  pixabay: pixabayHandler,
  replicate: replicateHandler,
  'review-feedback': reviewFeedbackHandler,
  'share-link': shareLinkHandler,
  tenor: tenorHandler,
  unsplash: unsplashHandler,
  'validate-upload': validateUploadHandler,
};

/**
 * Single Vercel Edge entry point dispatching all Web-Request API routes so total
 * deployment functions remain well within the Vercel Hobby plan limit.
 */
export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const queryRoute = url.searchParams.get('__route');
  const pathRoute = url.pathname.replace(/^\/api\/?/, '').split('/')[0];
  const key = queryRoute || pathRoute;

  const targetHandler = key ? ROUTE_HANDLERS[key] : undefined;
  if (!targetHandler) {
    return new Response(JSON.stringify({ error: 'Unknown API endpoint' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return targetHandler(req);
}
