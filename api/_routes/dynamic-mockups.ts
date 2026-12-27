import { log } from '../../utils/log';
import { cacheHeaders, noStoreHeaders } from '../../utils/cacheHeaders';
import { isPrivateOrBlockedHostname } from '../../utils/ssrfGuard';
import { requireAuth } from '../_auth';
import { corsHeaders, getOrigin, handleOptions } from '../_cors';
import { checkAndDeductCredits, refundCredits } from '../_credits';
import { fetchWithTimeout } from '../_fetch';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;

function isSafeMockupImageUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith('data:image/')) {
    return trimmed.length <= 10 * 1024 * 1024;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return false;
    }
    return !isPrivateOrBlockedHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export default async function handler(req: Request) {
  const origin = getOrigin(req);
  const responseCors = corsHeaders(origin, 'GET, POST, OPTIONS', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'GET, POST, OPTIONS', 'Content-Type, Authorization');
  }

  let userId: string | undefined;
  try {
    const auth = await requireAuth(req);
    userId = auth.id;
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const clientIp = getTrustedClientIp(req);
  if (
    !(await checkRateLimitAsync(`dynamic-mockups:${userId || clientIp}`, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))
  ) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
        ...noStoreHeaders(),
      },
    });
  }

  const apiKey = process.env.DYNAMIC_MOCKUPS_API_KEY;

  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'Dynamic Mockups API key not configured on server' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
        ...noStoreHeaders(),
      },
    });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action');

    const BASE_URL = 'https://app.dynamicmockups.com/dashboard-api';

    if (action === 'generate' && req.method === 'POST') {
      let payload;
      try {
        payload = await req.json();
      } catch (err) {
        return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            ...responseCors,
            ...noStoreHeaders(),
          },
        });
      }

      // Validate body — map client parameters (mockupId, designUrl) and allow safe fields
      const safePayload: any = {};
      if (payload && typeof payload === 'object') {
        const allowedFields = [
          'image_url',
          'template_id',
          'mockupId',
          'designUrl',
          'placement',
          'width',
          'height',
          'format',
          'quality',
          'effects',
        ];
        for (const key of Object.keys(payload)) {
          if (allowedFields.includes(key)) {
            safePayload[key] = payload[key];
          }
        }
        // Validate EVERY image URL field supplied before normalizing (blocks partial SSRF bypass via designUrl)
        if (safePayload.designUrl !== undefined && !isSafeMockupImageUrl(safePayload.designUrl)) {
          return new Response(JSON.stringify({ error: 'Invalid or blocked designUrl' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
          });
        }
        if (safePayload.image_url !== undefined && !isSafeMockupImageUrl(safePayload.image_url)) {
          return new Response(JSON.stringify({ error: 'Invalid or blocked image_url' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
          });
        }
        // Normalize payload fields for upstream Dynamic Mockups API and strip client aliases
        if (safePayload.mockupId && !safePayload.template_id) {
          safePayload.template_id = safePayload.mockupId;
        }
        if (safePayload.designUrl && !safePayload.image_url) {
          safePayload.image_url = safePayload.designUrl;
        }
        delete safePayload.mockupId;
        delete safePayload.designUrl;
        if (safePayload.width) {
          safePayload.width = Math.min(4096, Math.max(64, Number(safePayload.width) || 1200));
        }
        if (safePayload.height) {
          safePayload.height = Math.min(4096, Math.max(64, Number(safePayload.height) || 1200));
        }
      }

      const creditCheck = await checkAndDeductCredits(userId, 1);
      if (!creditCheck.allowed) {
        return new Response(JSON.stringify({ error: 'Insufficient AI credits', remaining: creditCheck.remaining }), {
          status: 402,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Expose-Headers': 'X-Credits-Remaining',
            'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
            ...responseCors,
            ...noStoreHeaders(),
          },
        });
      }

      let response: Response;
      try {
        response = await fetchWithTimeout(
          `${BASE_URL}/generate`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(safePayload),
          },
          20_000
        );
      } catch (err) {
        await refundCredits(userId, 1, 'dynamic_mockups_exception');
        throw err;
      }

      if (!response.ok) {
        await refundCredits(userId, 1, `dynamic_mockups_http_${response.status}`);
        throw new Error('Dynamic Mockups Generate failed');
      }

      const data = await response.json();

      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Expose-Headers': 'X-Credits-Remaining',
          ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
          ...responseCors,
          ...noStoreHeaders(),
        },
      });
    } else if (action === 'list' && req.method === 'GET') {
      const response = await fetchWithTimeout(
        `${BASE_URL}/templates`,
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
        },
        15_000
      );

      if (!response.ok) {
        throw new Error('Dynamic Mockups List failed');
      }

      const data = await response.json();

      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ...responseCors,
          ...cacheHeaders(),
        },
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown action or method' }), {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
      },
    });
  } catch (error: any) {
    log.error('API Route Error', error, { url: req.url });
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
      },
    });
  }
}
