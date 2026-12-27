/**
 * Kreathief Remote Streamable HTTP MCP Endpoint (`/api/mcp`)
 *
 * Allows ChatGPT, Claude Desktop/Web, Cursor remote MCP, and Antigravity to connect
 * directly to Kreathief over HTTPS using standard MCP JSON-RPC 2.0.
 */

import { requireAuth } from '../_auth';
import { fetchWithTimeout } from '../_fetch';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';
import {
  KREATHIEF_MCP_PROMPTS,
  KREATHIEF_MCP_PROTOCOL_VERSION,
  KREATHIEF_MCP_SERVER_INFO,
  KREATHIEF_MCP_TOOLS,
  createDefaultMcpProject,
  handleKreathiefMcpRequest,
  type JsonRpcRequest,
  type McpCutoutItem,
  type McpProjectState,
  type McpRuntimeAdapter,
} from '../../mcp/kreathiefMcpCore';

const MAX_SESSIONS = 200;
const MCP_SESSION_TTL_SECONDS = 60 * 60 * 2; // 2 hours
const sessionProjects = new Map<string, McpProjectState>();

function getUpstashSessionConfig(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  if (!url || !token) {
    return null;
  }
  return { url, token };
}

async function readSessionProjectFromRedis(sessionId: string): Promise<McpProjectState | null> {
  const redis = getUpstashSessionConfig();
  if (!redis) {
    return null;
  }
  try {
    const res = await fetchWithTimeout(
      `${redis.url}/get/${encodeURIComponent(`mcp_sess:${sessionId}`)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${redis.token}` },
      },
      1500
    );
    if (!res.ok) {
      return null;
    }
    const payload = (await res.json()) as { result?: unknown };
    if (typeof payload?.result === 'string' && payload.result) {
      const parsed = JSON.parse(payload.result) as McpProjectState;
      if (parsed && Array.isArray(parsed.artboards)) {
        return parsed;
      }
    }
  } catch {
    // Non-fatal fallback to local isolate cache
  }
  return null;
}

async function writeSessionProjectToRedis(sessionId: string, project: McpProjectState): Promise<void> {
  const redis = getUpstashSessionConfig();
  if (!redis) {
    return;
  }
  try {
    const serialized = JSON.stringify(project);
    if (serialized.length > 500_000) {
      return;
    }
    await fetchWithTimeout(
      `${redis.url}/pipeline`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redis.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([['SET', `mcp_sess:${sessionId}`, serialized, 'EX', String(MCP_SESSION_TTL_SECONDS)]]),
      },
      1500
    );
  } catch {
    // Non-fatal fallback
  }
}

async function deleteSessionProjectFromRedis(sessionId: string): Promise<void> {
  const redis = getUpstashSessionConfig();
  if (!redis) {
    return;
  }
  try {
    await fetchWithTimeout(
      `${redis.url}/del/${encodeURIComponent(`mcp_sess:${sessionId}`)}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${redis.token}` },
      },
      1500
    );
  } catch {
    // Non-fatal
  }
}

function getCorsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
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

function sanitizePostgrest(raw: string): string {
  return raw
    .replace(/[,()\\*%'"]/g, ' ')
    .trim()
    .slice(0, 64);
}

async function searchSupabaseCutouts(query: string, category?: string, limit = 8): Promise<McpCutoutItem[]> {
  const supa = getSupabaseReadCredentials();
  if (!supa) {
    return [];
  }
  const cleanQ = sanitizePostgrest(query);
  const params = new URLSearchParams();
  params.set('is_public', 'eq.true');
  params.set('select', 'id,name,pack_id,pack_title,category,thumb_url,full_url,keywords,width,height');
  params.set('limit', String(Math.max(1, Math.min(24, limit))));
  params.set('order', 'downloads.desc,created_at.desc');

  if (cleanQ) {
    params.set('or', `(name.ilike.*${cleanQ}*,pack_title.ilike.*${cleanQ}*,category.ilike.*${cleanQ}*)`);
  }
  if (category) {
    const cleanCat = sanitizePostgrest(category);
    if (cleanCat) {
      params.set('category', `ilike.*${cleanCat}*`);
    }
  }

  try {
    const res = await fetchWithTimeout(
      `${supa.url}/rest/v1/studio_assets?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          apikey: supa.key,
          Authorization: `Bearer ${supa.key}`,
          Accept: 'application/json',
        },
      },
      7_000
    );
    if (!res.ok) {
      return [];
    }
    const rows = (await res.json()) as any[];
    if (!Array.isArray(rows)) {
      return [];
    }
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name || ''),
      packId: String(r.pack_id || ''),
      packTitle: String(r.pack_title || ''),
      category: String(r.category || ''),
      thumbUrl: String(r.thumb_url || r.full_url || ''),
      fullUrl: String(r.full_url || r.thumb_url || ''),
      keywords: Array.isArray(r.keywords) ? r.keywords.map(String) : [],
      width: Number(r.width || 512),
      height: Number(r.height || 512),
    }));
  } catch {
    return [];
  }
}

async function listSupabasePacks(): Promise<Array<{ id: string; title: string; category: string; count: number }>> {
  const supa = getSupabaseReadCredentials();
  if (!supa) {
    return [];
  }
  try {
    const res = await fetchWithTimeout(
      `${supa.url}/rest/v1/studio_assets?is_public=eq.true&select=pack_id,pack_title,category&limit=2000`,
      {
        method: 'GET',
        headers: {
          apikey: supa.key,
          Authorization: `Bearer ${supa.key}`,
          Accept: 'application/json',
        },
      },
      7_000
    );
    if (!res.ok) {
      return [];
    }
    const rows = (await res.json()) as any[];
    const map = new Map<string, { id: string; title: string; category: string; count: number }>();
    for (const r of rows || []) {
      const id = String(r.pack_id || 'misc');
      const existing = map.get(id);
      if (existing) {
        existing.count++;
      } else {
        map.set(id, {
          id,
          title: String(r.pack_title || id),
          category: String(r.category || '3d'),
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  } catch {
    return [];
  }
}

async function getOrCreateSessionProject(sessionId: string): Promise<McpProjectState> {
  let project = sessionProjects.get(sessionId);
  if (!project) {
    const remote = await readSessionProjectFromRedis(sessionId);
    if (remote) {
      project = remote;
    } else {
      project = createDefaultMcpProject();
    }
    if (sessionProjects.size >= MAX_SESSIONS) {
      const oldestKey = sessionProjects.keys().next().value;
      if (oldestKey) {
        sessionProjects.delete(oldestKey);
      }
    }
    sessionProjects.set(sessionId, project);
  }
  return project;
}

export default async function handler(req: Request): Promise<Response> {
  const headers = getCorsHeaders();

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (req.method === 'GET') {
    return new Response(
      JSON.stringify(
        {
          server: KREATHIEF_MCP_SERVER_INFO,
          protocolVersion: KREATHIEF_MCP_PROTOCOL_VERSION,
          transport: 'streamable-http',
          endpoint: '/api/mcp',
          capabilities: {
            toolCount: KREATHIEF_MCP_TOOLS.length,
            promptCount: KREATHIEF_MCP_PROMPTS.length,
            resourceCount: 4,
            cloudAuthSupported: true,
          },
          activeSessions: sessionProjects.size,
          tools: KREATHIEF_MCP_TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            annotations: t.annotations,
          })),
          prompts: KREATHIEF_MCP_PROMPTS.map((p) => ({ name: p.name, description: p.description })),
        },
        null,
        2
      ),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'MCP-Protocol-Version': KREATHIEF_MCP_PROTOCOL_VERSION,
          ...headers,
        },
      }
    );
  }

  const sessionId =
    (req.headers.get('mcp-session-id') || '').trim() ||
    `ksess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  if (req.method === 'DELETE') {
    sessionProjects.delete(sessionId);
    await deleteSessionProjectFromRedis(sessionId);
    return new Response(null, { status: 204, headers: { 'Mcp-Session-Id': sessionId, ...headers } });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  }

  const ip = getTrustedClientIp(req);
  const allowed = await checkRateLimitAsync(`mcp:${ip}`, 90, 60_000);
  if (!allowed) {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: 'Rate limit exceeded. Please retry shortly.' },
      }),
      {
        status: 429,
        headers: { 'Content-Type': 'application/json', ...headers },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Invalid JSON body' },
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...headers },
      }
    );
  }

  // Optional authenticated Supabase Cloud persistence when Authorization Bearer JWT is provided
  const authHeader = req.headers.get('authorization');
  const authUser = authHeader ? await requireAuth(req).catch(() => null) : null;
  const supa = getSupabaseReadCredentials();

  const adapter: McpRuntimeAdapter = {
    getProject: async () => getOrCreateSessionProject(sessionId),
    saveProject: async (proj) => {
      sessionProjects.set(sessionId, proj);
      await writeSessionProjectToRedis(sessionId, proj);
    },
    searchCutouts: searchSupabaseCutouts,
    listPacks: listSupabasePacks,
    ...(authUser && supa
      ? {
          broadcastToLiveCanvas: async (roomCode, proj) => {
            const cleanRoom = String(roomCode || '').trim();
            if (!/^[a-zA-Z0-9_-]{8,64}$/.test(cleanRoom)) {
              throw new Error('Invalid roomCode (expected 8-64 alphanumeric characters)');
            }
            const channel = `kreathief:mcp:${cleanRoom}`;
            const res = await fetchWithTimeout(
              `${supa.url}/realtime/v1/api/broadcast`,
              {
                method: 'POST',
                headers: {
                  apikey: supa.key,
                  Authorization: `Bearer ${supa.key}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  messages: [
                    {
                      topic: `realtime:${channel}`,
                      event: 'canvas_sync',
                      payload: { project: proj, sentAt: Date.now(), senderId: authUser.id },
                    },
                  ],
                }),
              },
              6_000
            );
            return { delivered: res.ok, channel };
          },
          saveProjectToCloud: async (proj) => {
            const cloudId = proj.id || `proj_${Date.now().toString(36)}`;
            const firstBoard = Array.isArray(proj.artboards) ? proj.artboards[0] : undefined;
            const bgColor = firstBoard?.backgroundColor || '#ffffff';
            const canvasSize = firstBoard
              ? {
                  width: firstBoard.width || 1080,
                  height: firstBoard.height || 1080,
                  name: firstBoard.name || 'Canvas',
                }
              : { width: 1080, height: 1080, name: 'Square' };
            const res = await fetchWithTimeout(
              `${supa.url}/rest/v1/projects`,
              {
                method: 'POST',
                headers: {
                  apikey: supa.key,
                  Authorization: authHeader!,
                  'Content-Type': 'application/json',
                  Prefer: 'resolution=merge-duplicates,return=minimal',
                },
                body: JSON.stringify({
                  id: cloudId,
                  user_id: authUser.id,
                  name: proj.name,
                  state: {
                    artboards: proj.artboards || [],
                    activeArtboardId: proj.activeArtboardId || firstBoard?.id || 'default',
                    canvasBackgroundColor: bgColor,
                    canvasSize,
                  },
                  canvas_size: canvasSize,
                  background_color: bgColor,
                  updated_at: new Date().toISOString(),
                }),
              },
              8_000
            );
            if (!res.ok) {
              throw new Error(`Cloud save failed (${res.status})`);
            }
            return {
              cloudProjectId: cloudId,
              url: `https://www.kreathief.com/editor?id=${encodeURIComponent(cloudId)}`,
            };
          },
          loadProjectFromCloud: async (cloudProjectId) => {
            const res = await fetchWithTimeout(
              `${supa.url}/rest/v1/projects?id=eq.${encodeURIComponent(cloudProjectId)}&user_id=eq.${encodeURIComponent(authUser.id)}&select=id,name,state&limit=1`,
              {
                method: 'GET',
                headers: {
                  apikey: supa.key,
                  Authorization: authHeader!,
                  Accept: 'application/json',
                },
              },
              8_000
            );
            if (!res.ok) {
              return null;
            }
            const rows = (await res.json()) as any[];
            const row = Array.isArray(rows) ? rows[0] : null;
            if (!row?.state || !Array.isArray(row.state.artboards)) {
              return null;
            }
            return { ...row.state, id: row.id, name: row.name || row.state.name || 'Untitled Design' };
          },
        }
      : {}),
  };

  if (Array.isArray(body)) {
    const responses = (
      await Promise.all(body.map((item) => handleKreathiefMcpRequest(item as JsonRpcRequest, adapter)))
    ).filter(Boolean);
    return new Response(JSON.stringify(responses), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Mcp-Session-Id': sessionId,
        'MCP-Protocol-Version': KREATHIEF_MCP_PROTOCOL_VERSION,
        ...headers,
      },
    });
  }

  const response = await handleKreathiefMcpRequest(body as JsonRpcRequest, adapter);
  if (!response) {
    return new Response(null, {
      status: 202,
      headers: {
        'Mcp-Session-Id': sessionId,
        'MCP-Protocol-Version': KREATHIEF_MCP_PROTOCOL_VERSION,
        ...headers,
      },
    });
  }

  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Mcp-Session-Id': sessionId,
      'MCP-Protocol-Version': KREATHIEF_MCP_PROTOCOL_VERSION,
      ...headers,
    },
  });
}
