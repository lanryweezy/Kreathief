import { requireAuth } from '../_auth';
import { checkAndDeductCredits, refundCredits } from '../_credits';
import { fetchWithTimeout } from '../_fetch';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';
import { getActiveAssetStorageProvider, uploadStudioAssetBuffer } from '../_assetStorage';
import { noStoreHeaders } from '../../utils/cacheHeaders';
import { log } from '../../utils/log';

const ASSET_FACTORY_CREDIT_COST = 2; // Nano Banana 3 generation + Bria RMBG 2.0 cutout
const ASSET_GET_MAX_LIMIT = 15000;

function isAssetLibraryAdmin(authUser: { id: string; email?: string; role?: string }): boolean {
  if (authUser.role === 'admin' || authUser.role === 'service_role') {
    return true;
  }
  const allowlist = (process.env.ASSET_LIBRARY_ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(authUser.email && allowlist.includes(authUser.email.toLowerCase()));
}

export interface CloudStudioAssetRow {
  id: string;
  pack_id: string;
  pack_title: string;
  pack_badge: string;
  pack_accent: string;
  category: string;
  name: string;
  prompt?: string | null;
  thumb_url: string;
  full_url: string;
  storage_provider: 'r2' | 'supabase' | 'local';
  storage_key: string;
  width: number;
  height: number;
  keywords: string[];
  source_model: string;
  is_public: boolean;
  downloads: number;
  created_at: string;
}

const PRIVATE_OR_SENSITIVE_PATTERN =
  /\b(my\s+logo|my\s+face|my\s+brand|passport|id\s+card|credit\s+card\s+number|ssn|email|@|phone|selfie|portrait\s+of\s+me)\b/i;

function getCorsHeaders(req: Request): Record<string, string> {
  const reqOrigin = req.headers.get('origin') || '';
  const defaultOrigin =
    process.env.VITE_FRONTEND_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://www.kreathief.com');
  const allowedOrigin =
    reqOrigin === 'https://www.kreathief.com' ||
    reqOrigin === 'https://kreathief.com' ||
    reqOrigin.startsWith('http://localhost:') ||
    reqOrigin === defaultOrigin
      ? reqOrigin
      : defaultOrigin;

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

function getSupabaseReadCredentials(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key) {
    return null;
  }
  return { url, key };
}

function getSupabaseWriteCredentials(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    return null;
  }
  return { url, key };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function extractKeywords(text: string, extra?: string[]): string[] {
  const stop = new Set(['the', 'and', 'with', 'for', 'from', 'into', 'this', 'that', 'isolated', 'transparent']);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));
  const merged = new Set<string>([
    ...tokens,
    ...(extra || []).map((k) => k.toLowerCase().trim()).filter(Boolean),
    '3d',
    'nb3',
  ]);
  return Array.from(merged).slice(0, 14);
}

function sanitizePostgrestFilter(raw: string): string {
  return raw
    .replace(/[,()\\*%'"]/g, ' ')
    .trim()
    .slice(0, 80);
}

async function handleGet(req: Request, corsHeaders: Record<string, string>): Promise<Response> {
  const clientIp = getTrustedClientIp(req);
  if (!(await checkRateLimitAsync(`assets-get:${clientIp}`, 60, 60_000))) {
    return new Response(JSON.stringify({ error: 'Too many asset library requests. Please wait a minute.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  const storageProvider = getActiveAssetStorageProvider();
  const supa = getSupabaseReadCredentials();
  if (!supa) {
    return new Response(JSON.stringify({ items: [], packs: [], total: 0, storageProvider }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        ...corsHeaders,
      },
    });
  }

  const url = new URL(req.url);
  const q = sanitizePostgrestFilter(url.searchParams.get('q') || '');
  const category = sanitizePostgrestFilter(url.searchParams.get('category') || '');
  const packId = sanitizePostgrestFilter(url.searchParams.get('pack') || '');
  const limit = Math.min(ASSET_GET_MAX_LIMIT, Math.max(1, Number(url.searchParams.get('limit') || '60') || 60));
  const offset = Math.max(0, Number(url.searchParams.get('offset') || '0') || 0);

  const queryTokens = q
    ? Array.from(
        new Set(
          q
            .toLowerCase()
            .split(/\s+/)
            .map((t) => t.replace(/[^a-z0-9-]/g, ''))
            .filter((t) => t.length >= 2)
        )
      ).slice(0, 5)
    : [];

  const buildBaseParams = (chunkLimit: number, chunkOffset: number): URLSearchParams => {
    const params = new URLSearchParams();
    params.set(
      'select',
      'id,pack_id,pack_title,pack_badge,pack_accent,category,name,thumb_url,full_url,storage_provider,width,height,keywords,source_model,created_at'
    );
    params.set('is_public', 'eq.true');
    params.set('order', 'created_at.desc');
    params.set('limit', String(chunkLimit));
    params.set('offset', String(chunkOffset));

    if (category && category !== 'all') {
      params.set('category', `eq.${category}`);
    }
    if (packId) {
      params.set('pack_id', `eq.${packId}`);
    }
    if (q) {
      const orClauses = new Set<string>([`name.ilike.*${q}*`, `pack_title.ilike.*${q}*`, `category.ilike.*${q}*`]);
      for (const tok of queryTokens) {
        orClauses.add(`name.ilike.*${tok}*`);
        orClauses.add(`pack_title.ilike.*${tok}*`);
        orClauses.add(`category.ilike.*${tok}*`);
        orClauses.add(`keywords.cs.{${tok}}`);
      }
      params.set('or', `(${Array.from(orClauses).join(',')})`);
    }
    return params;
  };

  try {
    // PostgREST caps a single query at 1000 rows; fetch in 1000-row pages when limit > 1000.
    // For search queries (q present), fetch a wider candidate pool so multi-token ranking finds every tagged match.
    const fetchTarget = q ? Math.min(1000, Math.max(limit * 3, 250)) : limit;
    const pageSize = 1000;
    let rows: CloudStudioAssetRow[] = [];
    let total = 0;

    for (let fetched = 0; fetched < fetchTarget; fetched += pageSize) {
      const chunkLimit = Math.min(pageSize, fetchTarget - fetched);
      const chunkOffset = offset + fetched;
      const params = buildBaseParams(chunkLimit, chunkOffset);
      const res = await fetchWithTimeout(
        `${supa.url}/rest/v1/studio_assets?${params.toString()}`,
        {
          headers: {
            apikey: supa.key,
            Authorization: `Bearer ${supa.key}`,
            Prefer: 'count=exact',
          },
        },
        10_000
      );

      if (!res.ok) {
        if (fetched === 0) {
          // Table not migrated yet (404 / 42P01) -> gracefully degrade without breaking studio UI
          log.warn('[api/assets] Supabase studio_assets query returned non-OK', { status: res.status });
          return new Response(JSON.stringify({ items: [], packs: [], total: 0, storageProvider }), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'public, s-maxage=60',
              ...corsHeaders,
            },
          });
        }
        break;
      }

      const chunk = (await res.json()) as CloudStudioAssetRow[];
      const contentRange = res.headers.get('content-range') || '';
      const totalMatch = contentRange.match(/\/(\d+)$/);
      if (totalMatch) {
        total = Number(totalMatch[1]);
      }
      rows.push(...chunk);
      if (chunk.length < chunkLimit) {
        break;
      }
    }

    if (!total) {
      total = rows.length;
    }

    // Score & rank search results so exact tag/name hits and multi-token matches always float to the top
    if (q && rows.length > 0) {
      const lowerQ = q.toLowerCase();
      const scored = rows.map((row) => {
        const lowerName = (row.name || '').toLowerCase();
        const lowerPack = (row.pack_title || '').toLowerCase();
        const lowerCat = (row.category || '').toLowerCase();
        const lowerKws = Array.isArray(row.keywords) ? row.keywords.map((k) => k.toLowerCase()) : [];
        let score = 0;
        let matchedTokens = 0;

        if (lowerName === lowerQ) {
          score += 120;
        } else if (lowerName.includes(lowerQ)) {
          score += 70;
        }
        if (lowerKws.some((k) => k === lowerQ)) {
          score += 65;
        }
        if (lowerPack.includes(lowerQ) || lowerCat.includes(lowerQ)) {
          score += 30;
        }

        for (const tok of queryTokens) {
          let hit = false;
          if (lowerName.includes(tok)) {
            score += 28;
            hit = true;
          }
          if (lowerKws.some((k) => k === tok)) {
            score += 26;
            hit = true;
          } else if (lowerKws.some((k) => k.includes(tok))) {
            score += 14;
            hit = true;
          }
          if (lowerPack.includes(tok) || lowerCat.includes(tok)) {
            score += 10;
            hit = true;
          }
          if (hit) {
            matchedTokens += 1;
          }
        }
        if (queryTokens.length > 1 && matchedTokens === queryTokens.length) {
          score += 50;
        }
        return { row, score, matchedTokens };
      });
      scored.sort((a, b) => b.score - a.score || b.matchedTokens - a.matchedTokens);
      rows = scored.slice(0, limit).map((s) => s.row);
    }

    const packMap = new Map<
      string,
      {
        id: string;
        title: string;
        badge: string;
        accentColor: string;
        category: string;
        items: Array<{
          id: string;
          name: string;
          src: string;
          thumbSrc: string;
          svgData: '';
          keywords: string[];
        }>;
      }
    >();

    for (const row of rows) {
      let pack = packMap.get(row.pack_id);
      if (!pack) {
        pack = {
          id: row.pack_id,
          title: row.pack_title,
          badge: row.pack_badge || 'NB3 3D',
          accentColor: row.pack_accent || '#7c3aed',
          category: row.category || 'nb3-3d',
          items: [],
        };
        packMap.set(row.pack_id, pack);
      }
      pack.items.push({
        id: row.id,
        name: row.name,
        src: row.full_url,
        thumbSrc: row.thumb_url || row.full_url,
        svgData: '',
        keywords: Array.isArray(row.keywords) ? row.keywords : [],
      });
    }

    return new Response(
      JSON.stringify({
        items: rows.map((row) => ({
          id: row.id,
          packId: row.pack_id,
          packTitle: row.pack_title,
          category: row.category,
          name: row.name,
          src: row.full_url,
          thumbSrc: row.thumb_url || row.full_url,
          width: row.width || 512,
          height: row.height || 512,
          keywords: Array.isArray(row.keywords) ? row.keywords : [],
          storageProvider: row.storage_provider,
        })),
        packs: Array.from(packMap.values()),
        total,
        storageProvider,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400',
          ...corsHeaders,
        },
      }
    );
  } catch (err: any) {
    if (err?.name !== 'AbortError') {
      log.error('[api/assets] GET failed', err);
    }
    return new Response(JSON.stringify({ items: [], packs: [], total: 0, storageProvider }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    });
  }
}

async function callFalSync(endpoint: string, payload: Record<string, unknown>, falKey: string): Promise<any> {
  const res = await fetchWithTimeout(
    `https://fal.run/${endpoint}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
    55_000
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`FAL ${endpoint} failed (${res.status}): ${errText.slice(0, 200)}`);
  }
  return res.json();
}

async function handleGenerateAndCache(req: Request, corsHeaders: Record<string, string>): Promise<Response> {
  let authUser: { id: string; email?: string; role?: string };
  try {
    authUser = await requireAuth(req);
  } catch (err) {
    if (err instanceof Response) {
      return err;
    }
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  const clientIp = getTrustedClientIp(req);
  if (!(await checkRateLimitAsync(`assets-factory:${authUser.id}:${clientIp}`, 6, 60_000))) {
    return new Response(JSON.stringify({ error: 'Too many asset generation requests. Please wait a minute.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  const falKey = process.env.FAL_KEY?.trim();
  const supaWrite = getSupabaseWriteCredentials();
  const storageProvider = getActiveAssetStorageProvider();
  if (!falKey || !supaWrite || storageProvider === 'none') {
    return new Response(
      JSON.stringify({
        error:
          'Cloud asset factory is not configured (requires FAL_KEY, SUPABASE_SERVICE_ROLE_KEY, and R2 or Supabase Storage).',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }

  let body: {
    prompt?: string;
    name?: string;
    category?: string;
    packId?: string;
    packTitle?: string;
    packBadge?: string;
    packAccent?: string;
    keywords?: string[];
  };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  const rawPrompt = (body.prompt || '').trim();
  if (rawPrompt.length < 3 || rawPrompt.length > 240) {
    return new Response(JSON.stringify({ error: 'Prompt must be between 3 and 240 characters.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  if (PRIVATE_OR_SENSITIVE_PATTERN.test(rawPrompt)) {
    return new Response(
      JSON.stringify({ error: 'Personal or private prompts cannot be cached in the public studio asset library.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }

  const cleanName = (body.name || rawPrompt).trim().slice(0, 72);
  const slug = slugify(cleanName) || `asset-${Date.now()}`;
  const assetId = `nb3-cloud-${slug}`;
  const packId = slugify(body.packId || 'nb3-community-3d-vault') || 'nb3-community-3d-vault';
  const packTitle = (body.packTitle || 'NB3 On-Demand 3D Vault').trim().slice(0, 64);
  const category = (body.category || 'nb3-3d').trim().slice(0, 32);
  const keywords = extractKeywords(`${cleanName} ${rawPrompt}`, body.keywords);

  let creditsDeducted = false;
  let creditsRemaining: number | null = null;

  try {
    // 1. Check existing catalog first (Generate-Once, Serve-Forever cache hit -> $0 FAL cost)
    const existingRes = await fetchWithTimeout(
      `${supaWrite.url}/rest/v1/studio_assets?id=eq.${encodeURIComponent(assetId)}&select=*&limit=1`,
      {
        headers: {
          apikey: supaWrite.key,
          Authorization: `Bearer ${supaWrite.key}`,
        },
      },
      6_000
    );
    if (existingRes.ok) {
      const existing = (await existingRes.json()) as CloudStudioAssetRow[];
      if (existing.length > 0 && existing[0].is_public) {
        return new Response(
          JSON.stringify({
            cached: true,
            asset: {
              id: existing[0].id,
              name: existing[0].name,
              src: existing[0].full_url,
              thumbSrc: existing[0].thumb_url,
              packId: existing[0].pack_id,
              storageProvider: existing[0].storage_provider,
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json', ...corsHeaders },
          }
        );
      }
    }

    // 1.5 Deduct credits BEFORE invoking paid Fal.ai generation + background removal
    const creditCheck = await checkAndDeductCredits(authUser.id, ASSET_FACTORY_CREDIT_COST);
    if (!creditCheck.allowed) {
      return new Response(
        JSON.stringify({
          error: `Insufficient AI credits (${ASSET_FACTORY_CREDIT_COST} required). Please upgrade your plan or purchase a credit pack.`,
          remaining: creditCheck.remaining ?? 0,
        }),
        {
          status: 402,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Expose-Headers': 'X-Credits-Remaining',
            'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
            ...corsHeaders,
            ...noStoreHeaders(),
          },
        }
      );
    }
    creditsDeducted = true;
    creditsRemaining = creditCheck.remaining;

    // 2. Generate genuine 3D studio object via Nano Banana 3 (verified Fal model slug)
    const styledPrompt = `Single isolated 3D luxury commercial design object: ${rawPrompt}. Centered cleanly with generous padding, studio softbox rim lighting, crisp reflections, tactile materials, solid pure #00FF00 chroma green backdrop, no text, no watermark, no floor shadow, product packshot style.`;
    const genOut = await callFalSync(
      'google/nano-banana-3',
      {
        prompt: styledPrompt,
        aspect_ratio: '1:1',
        num_images: 1,
        output_format: 'png',
      },
      falKey
    );
    const rawUrl = genOut?.images?.[0]?.url || genOut?.image?.url;
    if (!rawUrl) {
      throw new Error('Nano Banana 3 did not return an image URL');
    }

    // 3. Remove background cleanly with Bria RMBG 2.0
    const rmbgOut = await callFalSync('fal-ai/bria/background/remove', { image_url: rawUrl }, falKey);
    const cutoutUrl = rmbgOut?.image?.url || rawUrl;

    const imgRes = await fetchWithTimeout(cutoutUrl, {}, 20_000);
    if (!imgRes.ok) {
      throw new Error(`Failed to download generated cutout (${imgRes.status})`);
    }
    const contentType = imgRes.headers.get('content-type') || 'image/png';
    const ext = contentType.includes('webp') ? 'webp' : 'png';
    const imgBytes = new Uint8Array(await imgRes.arrayBuffer());

    // 4. Upload to Cloudflare R2 (if configured) or Supabase Storage (Day 1 fallback)
    const storageKey = `nb3/${packId}/${assetId}.${ext}`;
    const uploaded = await uploadStudioAssetBuffer(storageKey, imgBytes, contentType);

    // 5. Index in Supabase studio_assets (only admins publish directly to global public catalog)
    const publishPublic = isAssetLibraryAdmin(authUser);
    const rowPayload = {
      id: publishPublic ? assetId : `${assetId}-${authUser.id.slice(0, 8)}`,
      pack_id: packId,
      pack_title: packTitle,
      pack_badge: (body.packBadge || 'NB3 3D').slice(0, 16),
      pack_accent: (body.packAccent || '#7c3aed').slice(0, 16),
      category,
      name: cleanName,
      prompt: rawPrompt,
      thumb_url: uploaded.url,
      full_url: uploaded.url,
      storage_provider: uploaded.provider,
      storage_key: uploaded.key,
      width: 1024,
      height: 1024,
      keywords,
      source_model: 'google/nano-banana-3',
      is_public: publishPublic,
    };

    const insertRes = await fetchWithTimeout(
      `${supaWrite.url}/rest/v1/studio_assets`,
      {
        method: 'POST',
        headers: {
          apikey: supaWrite.key,
          Authorization: `Bearer ${supaWrite.key}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(rowPayload),
      },
      8_000
    );
    if (!insertRes.ok) {
      log.warn('[api/assets] Failed to index generated asset in studio_assets', { status: insertRes.status });
    }

    return new Response(
      JSON.stringify({
        cached: false,
        asset: {
          id: rowPayload.id,
          name: cleanName,
          src: uploaded.url,
          thumbSrc: uploaded.url,
          packId,
          storageProvider: uploaded.provider,
        },
      }),
      {
        status: 201,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Expose-Headers': 'X-Credits-Remaining',
          ...(creditsRemaining !== null ? { 'X-Credits-Remaining': String(creditsRemaining) } : {}),
          ...corsHeaders,
          ...noStoreHeaders(),
        },
      }
    );
  } catch (err) {
    if (creditsDeducted) {
      await refundCredits(authUser.id, ASSET_FACTORY_CREDIT_COST, 'assets_factory_failure');
    }
    log.error('[api/assets] Generate-Once factory failed', err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Asset generation failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }
}

export default async function handler(req: Request): Promise<Response> {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  if (req.method === 'GET') {
    return handleGet(req, corsHeaders);
  }
  if (req.method === 'POST') {
    return handleGenerateAndCache(req, corsHeaders);
  }
  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}
