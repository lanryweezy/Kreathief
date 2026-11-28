import { noStoreHeaders } from '../utils/cacheHeaders';
import { requireAuth } from './_auth';
import { checkRateLimitAsync } from './_rateLimit';
import { validateUploadBytes, type ValidatedUploadKind } from '../utils/uploadValidation';

export const config = {
  runtime: 'edge',
};

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin') || '*';
  const corsHeaders = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-File-Name, X-Upload-Kind',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  const authUser = await requireAuth(req).catch(() => null);
  const clientIp = req.headers.get('x-forwarded-for') || 'unknown';
  const allowed = await checkRateLimitAsync(`validate_upload_${authUser?.id || clientIp}`, 60, 60_000);
  if (!allowed) {
    return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  const expectedKind = (req.headers.get('x-upload-kind') as ValidatedUploadKind | null) || undefined;
  const fileName = req.headers.get('x-file-name') || '';
  const mimeType = req.headers.get('content-type') || '';

  const buf = await req.arrayBuffer();
  const result = validateUploadBytes(new Uint8Array(buf), {
    fileName,
    mimeType,
    expectedKind,
  });

  return new Response(JSON.stringify(result), {
    status: result.valid ? 200 : 400,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
  });
}
