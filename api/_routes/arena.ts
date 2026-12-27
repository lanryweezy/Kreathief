/**
 * Kreathief Design Arena Edge Endpoint (`/api/arena`)
 *
 * Persists blind head-to-head graphic design votes and Elo ratings across
 * Upstash Redis (when configured) with graceful isolate memory fallback.
 */

import { fetchWithTimeout } from '../_fetch';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';
import {
  ARENA_BATTLES,
  ARENA_MODEL_MAP,
  applyEloVote,
  createSeedArenaState,
  type ArenaLiveState,
  type ArenaModelId,
} from '../../data/designArenaData';

const ARENA_REDIS_KEY = 'kreathief_design_arena_v1';
let cachedArenaState: ArenaLiveState | null = null;

function getUpstashConfig(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  if (!url || !token) {
    return null;
  }
  return { url, token };
}

async function loadArenaState(): Promise<ArenaLiveState> {
  const redis = getUpstashConfig();
  if (redis) {
    try {
      const res = await fetchWithTimeout(
        `${redis.url}/get/${encodeURIComponent(ARENA_REDIS_KEY)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${redis.token}` },
        },
        1500
      );
      if (res.ok) {
        const payload = (await res.json()) as { result?: unknown };
        if (typeof payload?.result === 'string' && payload.result) {
          const parsed = JSON.parse(payload.result) as ArenaLiveState;
          if (parsed && parsed.ratings && typeof parsed.totalRounds === 'number') {
            cachedArenaState = parsed;
            return parsed;
          }
        }
      }
    } catch {
      // Fall back to isolate cache or seed state
    }
  }

  if (!cachedArenaState) {
    cachedArenaState = createSeedArenaState();
  }
  return cachedArenaState;
}

async function saveArenaState(state: ArenaLiveState): Promise<void> {
  cachedArenaState = state;
  const redis = getUpstashConfig();
  if (!redis) {
    return;
  }
  try {
    await fetchWithTimeout(
      `${redis.url}/pipeline`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redis.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([['SET', ARENA_REDIS_KEY, JSON.stringify(state)]]),
      },
      1500
    );
  } catch {
    // Non-fatal fallback
  }
}

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

export default async function handler(req: Request): Promise<Response> {
  const headers = corsHeaders();

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (req.method === 'GET') {
    const state = await loadArenaState();
    return new Response(JSON.stringify(state), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=10, stale-while-revalidate=30',
        ...headers,
      },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  }

  const ip = getTrustedClientIp(req);
  const allowed = await checkRateLimitAsync(`arena_vote:${ip}`, 30, 60_000);
  if (!allowed) {
    return new Response(JSON.stringify({ error: 'Vote rate limit exceeded. Please wait a moment.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  }

  const leftModelId = String(body?.leftModelId || '') as ArenaModelId;
  const rightModelId = String(body?.rightModelId || '') as ArenaModelId;
  const outcome = body?.outcome;
  const battleId = String(body?.battleId || '').slice(0, 64);

  if (!ARENA_MODEL_MAP[leftModelId] || !ARENA_MODEL_MAP[rightModelId]) {
    return new Response(JSON.stringify({ error: 'Unknown model ID' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  }
  if (outcome !== 'left' && outcome !== 'right' && outcome !== 'tie') {
    return new Response(JSON.stringify({ error: 'Invalid vote outcome' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  }

  const matchedBattle = ARENA_BATTLES.find((b) => b.id === battleId);
  const current = await loadArenaState();
  const { nextState, leftDelta, rightDelta } = applyEloVote(current, {
    battleId: matchedBattle?.id || battleId || 'custom-battle',
    battleTitle: matchedBattle?.title || 'Blind Poster Battle',
    leftModelId,
    rightModelId,
    outcome,
  });

  await saveArenaState(nextState);

  return new Response(
    JSON.stringify({
      state: nextState,
      leftDelta,
      rightDelta,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...headers },
    }
  );
}
