/**
 * Pluggable Cloud Asset Storage Adapter (Zero External SDK Dependencies).
 *
 * Uses Web Crypto (AWS Signature V4) to upload directly to Cloudflare R2 when
 * R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET_NAME / R2_PUBLIC_URL
 * are configured, and seamlessly falls back to Supabase Storage ("studio-assets" bucket)
 * on Day 1 so assets work immediately with zero extra accounts or code rewrites.
 */

export type AssetStorageProvider = 'r2' | 'supabase' | 'none';

export interface AssetUploadResult {
  provider: 'r2' | 'supabase';
  key: string;
  url: string;
}

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

interface SupabaseStorageConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  bucketName: string;
}

function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = (process.env.R2_BUCKET_NAME || 'kreathief-assets').trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, '');

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !publicUrl) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

function getSupabaseStorageConfig(): SupabaseStorageConfig | null {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucketName = (process.env.SUPABASE_ASSETS_BUCKET || 'studio-assets').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  return { supabaseUrl, serviceRoleKey, bucketName };
}

export function getActiveAssetStorageProvider(): AssetStorageProvider {
  if (getR2Config()) {
    return 'r2';
  }
  if (getSupabaseStorageConfig()) {
    return 'supabase';
  }
  return 'none';
}

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return toHex(new Uint8Array(digest));
}

async function hmacSha256(key: Uint8Array | string, message: string): Promise<Uint8Array> {
  const keyBytes = typeof key === 'string' ? new TextEncoder().encode(key) : key;
  const keyCopy = new Uint8Array(keyBytes.byteLength);
  keyCopy.set(keyBytes);
  const cryptoKey = await crypto.subtle.importKey('raw', keyCopy.buffer, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const msgBytes = new TextEncoder().encode(message);
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, msgBytes);
  return new Uint8Array(sig);
}

function encodeR2Path(key: string): string {
  return key
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function uploadToR2(
  cfg: R2Config,
  key: string,
  bytes: Uint8Array,
  contentType: string
): Promise<AssetUploadResult> {
  const cleanKey = key.replace(/^\/+/, '');
  const encodedKey = encodeR2Path(cleanKey);
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${cfg.bucketName}/${encodedKey}`;
  const endpoint = `https://${host}${canonicalUri}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const payloadHash = await sha256Hex(bytes);

  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, await sha256Hex(canonicalRequest)].join('\n');

  const kDate = await hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const bodyCopy = new Uint8Array(bytes.byteLength);
  bodyCopy.set(bytes);

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: bodyCopy.buffer,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Cloudflare R2 upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return {
    provider: 'r2',
    key: cleanKey,
    url: `${cfg.publicUrl}/${encodedKey}`,
  };
}

async function uploadToSupabaseStorage(
  cfg: SupabaseStorageConfig,
  key: string,
  bytes: Uint8Array,
  contentType: string
): Promise<AssetUploadResult> {
  const cleanKey = key.replace(/^\/+/, '');
  const encodedKey = encodeR2Path(cleanKey);
  const endpoint = `${cfg.supabaseUrl}/storage/v1/object/${cfg.bucketName}/${encodedKey}`;

  const bodyCopy = new Uint8Array(bytes.byteLength);
  bodyCopy.set(bytes);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.serviceRoleKey}`,
      apikey: cfg.serviceRoleKey,
      'Content-Type': contentType,
      'cache-control': '31536000',
      'x-upsert': 'true',
    },
    body: bodyCopy.buffer,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase Storage upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return {
    provider: 'supabase',
    key: cleanKey,
    url: `${cfg.supabaseUrl}/storage/v1/object/public/${cfg.bucketName}/${encodedKey}`,
  };
}

/**
 * Upload an image buffer (WebP/PNG) to the active studio asset storage backend.
 * Automatically prefers Cloudflare R2 when configured and falls back to Supabase Storage.
 */
export async function uploadStudioAssetBuffer(
  key: string,
  bytes: Uint8Array,
  contentType = 'image/webp'
): Promise<AssetUploadResult> {
  const r2 = getR2Config();
  if (r2) {
    return uploadToR2(r2, key, bytes, contentType);
  }
  const supa = getSupabaseStorageConfig();
  if (supa) {
    return uploadToSupabaseStorage(supa, key, bytes, contentType);
  }
  throw new Error(
    'No cloud asset storage configured. Set R2_* env vars (Cloudflare R2) or SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (Supabase Storage).'
  );
}
