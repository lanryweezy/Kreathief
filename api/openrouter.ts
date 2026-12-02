import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { requireAuth } from './_auth.js';
import { checkAndDeductCredits } from './_credits.js';
import { checkRateLimitAsync } from './_rateLimit.js';

export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

let lastCleanup = Date.now();

function applyHeaders(res: any, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
}

export default async function handler(req: any, res: any) {
  const now = Date.now();

  if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
    for (const [ip, state] of rateLimitMap.entries()) {
      if (now > state.resetTime) {
        rateLimitMap.delete(ip);
      }
    }
    lastCleanup = now;
  }

  const origin = process.env.VITE_FRONTEND_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);
  if (!origin) {
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  let authUser: { id: string; email?: string; role?: string };
  try {
    authUser = await requireAuth(req);
  } catch (error) {
    if (error instanceof Response) {
      const text = await error.text();
      res.setHeader('Content-Type', error.headers.get('Content-Type') || 'application/json');
      return res.status(error.status).send(text);
    }
    return res.status(500).json({ error: 'Internal server error' });
  }

  if (req.method !== 'POST') {
    applyHeaders(res, noStoreHeaders());
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const forwardedFor = req.headers?.['x-forwarded-for'];
  const clientIp = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor) || 'unknown';
  const rateLimitKey = `openrouter:${authUser?.id || clientIp}`;

  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    applyHeaders(res, noStoreHeaders());
    return res.status(429).json({ error: 'Rate limit exceeded. Try again later.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { model, messages, max_tokens: rawMaxTokens = 4096, temperature, stream = false, reasoning } = body;
    const max_tokens = Math.min(Math.max(1, Number(rawMaxTokens) || 4096), 8192);

    if (!model || !messages) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({ error: 'Missing required fields: model, messages' });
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
      applyHeaders(res, noStoreHeaders());
      return res.status(403).json({ error: 'Model not allowed' });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      applyHeaders(res, noStoreHeaders());
      return res.status(401).json({ error: 'OpenRouter API key not configured' });
    }

    const creditCheck = await checkAndDeductCredits(authUser?.id, 1);
    if (!creditCheck.allowed) {
      applyHeaders(res, {
        'Access-Control-Expose-Headers': 'X-Credits-Remaining',
        'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
        ...noStoreHeaders(),
      });
      return res.status(402).json({
        error: 'Insufficient AI generation credits. Please upgrade your plan or purchase a credit pack.',
        remaining: creditCheck.remaining ?? 0,
      });
    }

    const isGemini3 = typeof model === 'string' && model.startsWith('google/gemini-3');
    const isGemini4 = typeof model === 'string' && model.startsWith('google/gemini-4');
    const resolvedReasoning =
      reasoning ??
      (isGemini3 ? { effort: 'minimal', exclude: true } : isGemini4 ? { effort: 'low', exclude: true } : undefined);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55_000);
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
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[OpenRouter API] Error', { status: response.status, error: errorText });
      applyHeaders(res, noStoreHeaders());
      return res.status(response.status).json({ error: `AI model error: ${response.status}` });
    }

    if (stream && response.body) {
      applyHeaders(res, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Expose-Headers': 'X-Credits-Remaining',
        ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
      });
      res.status(200);
      const reader = response.body.getReader();
      try {
        let chunk = await reader.read();
        while (!chunk.done) {
          if (chunk.value) {
            res.write(Buffer.from(chunk.value));
          }
          chunk = await reader.read();
        }
      } finally {
        res.end();
      }
      return;
    }

    const data = await response.json();
    applyHeaders(res, {
      'Access-Control-Expose-Headers': 'X-Credits-Remaining',
      ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
      ...noStoreHeaders(),
    });
    return res.status(200).json(data);
  } catch (error: unknown) {
    console.error('[OpenRouter API] Handler failed', error);
    applyHeaders(res, noStoreHeaders());
    return res.status(500).json({ error: 'Internal server error' });
  }
}
