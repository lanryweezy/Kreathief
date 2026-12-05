import { noStoreHeaders } from '../utils/cacheHeaders';
import { requireAuth } from './_auth';
import { corsHeaders, getOrigin, handleOptions } from './_cors';
import { checkRateLimitAsync } from './_rateLimit';
import { validateUploadBytes, type ValidatedUploadKind } from '../utils/uploadValidation';

export const config = {
  runtime: 'edge',
};

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB hard cap
const ALLOWED_METHODS = 'POST, OPTIONS';
const ALLOWED_HEADERS = 'Content-Type, Authorization, X-File-Name, X-Upload-Kind';

async function readBodyWithByteLimit(req: Request, maxBytes: number): Promise<Uint8Array | 'TOO_LARGE'> {
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return 'TOO_LARGE';
    }
  }

  if (!req.body || typeof req.body.getReader !== 'function') {
    const buf = new Uint8Array(await req.arrayBuffer());
    return buf.byteLength > maxBytes ? 'TOO_LARGE' : buf;
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      const { value } = next;
      if (!value || value.byteLength === 0) {
        continue;
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return 'TOO_LARGE';
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

export default async function handler(req: Request): Promise<Response> {
  const origin = getOrigin(req);
  const responseCors = corsHeaders(origin, ALLOWED_METHODS, ALLOWED_HEADERS);

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, ALLOWED_METHODS, ALLOWED_HEADERS);
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  let authUser: { id: string };
  try {
    authUser = await requireAuth(req);
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const allowed = await checkRateLimitAsync(`validate_upload_${authUser.id || clientIp}`, 60, 60_000);
  if (!allowed) {
    return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  const expectedKind = (req.headers.get('x-upload-kind') as ValidatedUploadKind | null) || undefined;
  const fileName = req.headers.get('x-file-name') || '';
  const mimeType = req.headers.get('content-type') || '';

  const bytes = await readBodyWithByteLimit(req, MAX_UPLOAD_BYTES);
  if (bytes === 'TOO_LARGE') {
    return new Response(JSON.stringify({ valid: false, error: 'Upload exceeds 20 MB maximum size limit' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  const result = validateUploadBytes(bytes, {
    fileName,
    mimeType,
    expectedKind,
  });

  return new Response(JSON.stringify(result), {
    status: result.valid ? 200 : 400,
    headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
  });
}
