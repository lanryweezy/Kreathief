import { log } from '../utils/log';
import { noStoreHeaders } from '../utils/cacheHeaders';
import { requireAuth } from './_auth';
import { checkAndDeductCredits } from './_credits';
import { checkRateLimitAsync } from './_rateLimit';

export const maxDuration = 60;

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

let lastCleanup = Date.now();

async function handler(req: Request): Promise<Response> {
  const now = Date.now();

  // Periodic cleanup of expired rate limit entries to prevent memory leaks
  if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
    for (const [ip, state] of rateLimitMap.entries()) {
      if (now > state.resetTime) {
        rateLimitMap.delete(ip);
      }
    }
    lastCleanup = now;
  }

  // Properly secure CORS: Require VITE_FRONTEND_URL in production, fallback to VERCEL_URL. Never echo origin header blindly.
  const origin = process.env.VITE_FRONTEND_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);
  if (!origin) {
    return new Response(JSON.stringify({ error: 'Server misconfigured' }), { status: 500 });
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  let authUser: { id: string; email?: string; role?: string };
  try {
    authUser = await requireAuth(req);
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
    });
  }

  const clientIp = req.headers.get('x-forwarded-for') || 'unknown';
  const rateLimitKey = `openrouter:${authUser?.id || clientIp}`;

  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return new Response(JSON.stringify({ error: 'Rate limit exceeded. Try again later.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
    });
  }

  const creditCheck = await checkAndDeductCredits(authUser?.id, 1);
  if (!creditCheck.allowed) {
    return new Response(
      JSON.stringify({
        error: 'Insufficient AI generation credits. Please upgrade your plan or purchase a credit pack.',
        remaining: creditCheck.remaining ?? 0,
      }),
      {
        status: 402,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': origin,
          'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
          ...noStoreHeaders(),
        },
      }
    );
  }

  try {
    const body = await req.json();
    const { model, messages, max_tokens: rawMaxTokens = 4096, temperature, stream = false, reasoning } = body;
    const max_tokens = Math.min(Math.max(1, Number(rawMaxTokens) || 4096), 8192);

    if (!model || !messages) {
      return new Response(JSON.stringify({ error: 'Missing required fields: model, messages' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
      });
    }

    const ALLOWED_MODELS = [
      'google/gemini-4-neon',
      'google/gemini-4-hydrogen',
      'google/gemini-4-carbon',
      'google/gemini-4-argon',
      'google/gemini-3.8-flash',
      'google/gemini-3.7-flash',
      'google/gemini-3.6-flash',
      'google/gemini-3.5-flash',
      'google/gemini-3.5-flash-lite',
      'google/gemini-3.1-pro-preview',
      'google/gemini-3-flash-preview',
      'google/gemini-2.5-flash',
      'google/gemini-2.5-pro',
      'google/gemini-2.5-pro-preview',
      'openai/gpt-4o',
      'openai/gpt-4o-mini',
      'openai/o3',
      'openai/gpt-6-sol',
      'openai/gpt-6.2-astra',
      'anthropic/claude-sonnet-4',
      'anthropic/claude-opus-4',
      'anthropic/claude-sonnet-5.5',
      'anthropic/claude-opus-5.5',
      'anthropic/claude-haiku-5.5',
      'deepseek/deepseek-v4.1-flash',
      'qwen/qwen-4-max',
      'meta-llama/llama-4-scout',
    ];

    if (!ALLOWED_MODELS.includes(model)) {
      return new Response(JSON.stringify({ error: 'Model not allowed' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
      });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'OpenRouter API key not configured' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
      });
    }

    const isGemini3 = typeof model === 'string' && model.startsWith('google/gemini-3');
    const isGemini4 = typeof model === 'string' && model.startsWith('google/gemini-4');
    const resolvedReasoning =
      reasoning ??
      (isGemini3 ? { effort: 'minimal', exclude: true } : isGemini4 ? { effort: 'low', exclude: true } : undefined);

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': origin,
        'X-Title': 'Kreathief',
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens,
        ...(stream ? { stream: true } : {}),
        ...(typeof temperature === 'number' && temperature >= 0 && temperature <= 2 && { temperature }),
        ...(body.response_format && { response_format: body.response_format }),
        ...(resolvedReasoning && { reasoning: resolvedReasoning }),
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      log.error('[OpenRouter API] Error', { status: response.status, error: errorText });
      return new Response(JSON.stringify({ error: `AI model error: ${response.status}` }), {
        status: response.status,
        headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
      });
    }

    if (stream && response.body) {
      return new Response(response.body, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Expose-Headers': 'X-Credits-Remaining',
          ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
        },
      });
    }

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Expose-Headers': 'X-Credits-Remaining',
        ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
        ...noStoreHeaders(),
      },
    });
  } catch (error: unknown) {
    log.error('[OpenRouter API] Handler failed', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
    });
  }
}

export async function POST(req: Request): Promise<Response> {
  return handler(req);
}

export async function OPTIONS(req: Request): Promise<Response> {
  return handler(req);
}
