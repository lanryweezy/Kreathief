import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { requireAuth } from './_auth.js';
import { corsHeaders, getOrigin } from './_cors.js';
import { checkAndDeductCredits, getOpenRouterCreditCost, refundCredits } from './_credits.js';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit.js';

export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 60;
const ALLOWED_REASONING_EFFORTS = new Set(['minimal', 'low', 'medium']);

function sanitizeReasoning(raw: unknown): { effort?: string; exclude?: boolean } | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const out: { effort?: string; exclude?: boolean } = {};
  if (typeof obj.effort === 'string' && ALLOWED_REASONING_EFFORTS.has(obj.effort)) {
    out.effort = obj.effort;
  }
  if (typeof obj.exclude === 'boolean') {
    out.exclude = obj.exclude;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeTools(raw: unknown): any[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const clean: any[] = [];
  for (const item of raw.slice(0, 40)) {
    if (
      item &&
      typeof item === 'object' &&
      item.type === 'function' &&
      item.function &&
      typeof item.function.name === 'string' &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(item.function.name)
    ) {
      clean.push({
        type: 'function',
        function: {
          name: item.function.name,
          description: typeof item.function.description === 'string' ? item.function.description.slice(0, 1000) : '',
          parameters:
            item.function.parameters && typeof item.function.parameters === 'object'
              ? item.function.parameters
              : { type: 'object', properties: {} },
        },
      });
    }
  }
  return clean.length > 0 ? clean : undefined;
}

function sanitizeToolChoice(raw: unknown): unknown {
  if (raw === 'auto' || raw === 'none' || raw === 'required') {
    return raw;
  }
  if (
    raw &&
    typeof raw === 'object' &&
    (raw as any).type === 'function' &&
    typeof (raw as any).function?.name === 'string' &&
    /^[a-zA-Z0-9_-]{1,64}$/.test((raw as any).function.name)
  ) {
    return { type: 'function', function: { name: (raw as any).function.name } };
  }
  return undefined;
}

function applyHeaders(res: any, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
}

export default async function handler(req: any, res: any) {
  const origin = getOrigin(req);
  applyHeaders(res, corsHeaders(origin, 'POST, OPTIONS', 'Content-Type, Authorization, X-Kreathief-Guest'));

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

  const clientIp = getTrustedClientIp(req);
  const rateLimitKey = `openrouter:${authUser?.id || clientIp}`;

  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    applyHeaders(res, noStoreHeaders());
    return res.status(429).json({ error: 'Rate limit exceeded. Try again later.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const {
      model,
      messages,
      max_tokens: rawMaxTokens = 4096,
      temperature,
      stream = false,
      reasoning,
      tools,
      tool_choice,
    } = body;
    const max_tokens = Math.min(Math.max(1, Number(rawMaxTokens) || 4096), 8192);

    if (!model || !Array.isArray(messages) || messages.length === 0 || messages.length > 80) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({ error: 'Missing or invalid required fields: model, messages' });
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
      'google/gemini-2.5-flash-lite',
      'google/gemini-2.5-pro',
      'google/gemini-2.5-pro-preview',
      'openai/gpt-4o',
      'openai/gpt-4o-mini',
      'openai/o3',
      'openai/gpt-6-sol',
      'openai/gpt-6.2-astra',
      'openai/gpt-6.3-astra',
      'anthropic/claude-sonnet-4',
      'anthropic/claude-opus-4',
      'anthropic/claude-sonnet-5.5',
      'anthropic/claude-sonnet-5.6',
      'anthropic/claude-opus-5.5',
      'anthropic/claude-opus-5.6',
      'anthropic/claude-haiku-5.5',
      'deepseek/deepseek-v4.1-flash',
      'qwen/qwen-4-max',
      'meta-llama/llama-4-scout',
      'nvidia/llama-3.3-nemotron-super-49b-v1.5',
      'nvidia/nemotron-4-mini',
      'mistralai/mistral-5-flash',
      'mistralai/mistral-5-nano',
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

    const creditCost = getOpenRouterCreditCost(model);
    const creditCheck = await checkAndDeductCredits(authUser?.id, creditCost);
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
    const isFrontierReasoning = typeof model === 'string' && /claude-(?:opus|sonnet|haiku)-5\.|gpt-6\./i.test(model);
    const resolvedReasoning =
      sanitizeReasoning(reasoning) ??
      (isGemini3
        ? { effort: 'minimal', exclude: true }
        : isGemini4 || isFrontierReasoning
          ? { effort: 'low', exclude: true }
          : undefined);
    const safeTools = sanitizeTools(tools);
    const safeToolChoice = safeTools ? sanitizeToolChoice(tool_choice) : undefined;

    const VERIFIED_MODEL_FALLBACKS: Record<string, string> = {
      'anthropic/claude-sonnet-5.6': 'anthropic/claude-sonnet-5.5',
      'anthropic/claude-opus-5.6': 'anthropic/claude-opus-5.5',
      'anthropic/claude-sonnet-5.5': 'anthropic/claude-sonnet-4',
      'anthropic/claude-opus-5.5': 'anthropic/claude-opus-4',
      'anthropic/claude-haiku-5.5': 'google/gemini-2.5-flash',
      'google/gemini-4-neon': 'google/gemini-2.5-pro',
      'google/gemini-4-hydrogen': 'google/gemini-2.5-pro',
      'google/gemini-4-carbon': 'google/gemini-2.5-flash',
      'google/gemini-4-argon': 'google/gemini-2.5-flash',
      'google/gemini-3.8-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.7-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.6-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.5-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.5-flash-lite': 'google/gemini-2.5-flash-lite',
      'openai/gpt-6-sol': 'openai/gpt-4o',
      'openai/gpt-6.2-astra': 'openai/gpt-4o',
      'openai/gpt-6.3-astra': 'openai/gpt-6.2-astra',
      'deepseek/deepseek-v4.1-flash': 'google/gemini-2.5-flash',
      'qwen/qwen-4-max': 'anthropic/claude-sonnet-4',
      'nvidia/llama-3.3-nemotron-super-49b-v1.5': 'google/gemini-2.5-flash-lite',
      'nvidia/nemotron-4-mini': 'google/gemini-2.5-flash-lite',
      'mistralai/mistral-5-flash': 'google/gemini-2.5-flash-lite',
      'mistralai/mistral-5-nano': 'google/gemini-2.5-flash-lite',
    };

    const supportsTemperature = (targetModel: string) =>
      !/claude-(?:opus|sonnet|haiku)-5\.|gpt-6\.|\/o3\b/i.test(targetModel);

    const callUpstream = (targetModel: string) =>
      fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': origin,
          'X-Title': 'Kreathief',
        },
        body: JSON.stringify({
          model: targetModel,
          messages,
          max_tokens,
          ...(stream ? { stream: true } : {}),
          ...(supportsTemperature(targetModel) &&
            typeof temperature === 'number' &&
            temperature >= 0 &&
            temperature <= 2 && { temperature }),
          ...(body.response_format &&
            typeof body.response_format === 'object' && { response_format: body.response_format }),
          ...(resolvedReasoning && { reasoning: resolvedReasoning }),
          ...(safeTools && { tools: safeTools }),
          ...(safeToolChoice !== undefined && { tool_choice: safeToolChoice }),
        }),
        signal: controller.signal,
      });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55_000);
    let response: Response;
    try {
      response = await callUpstream(model);
      // Automatic 1-hop failover when an upstream OpenRouter model slug is unavailable (400/404)
      const fallbackModel = VERIFIED_MODEL_FALLBACKS[model];
      if (
        !response.ok &&
        (response.status === 400 || response.status === 404) &&
        fallbackModel &&
        fallbackModel !== model
      ) {
        console.warn('[OpenRouter API] Retrying with verified fallback model', {
          requested: model,
          fallback: fallbackModel,
          status: response.status,
        });
        response = await callUpstream(fallbackModel);
      }
    } catch (fetchErr) {
      clearTimeout(timeout);
      await refundCredits(authUser?.id, creditCost, 'openrouter_fetch_exception');
      throw fetchErr;
    }

    if (!response.ok) {
      clearTimeout(timeout);
      await refundCredits(authUser?.id, creditCost, `openrouter_http_${response.status}`);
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
      let emittedBytes = 0;
      try {
        let chunk = await reader.read();
        while (!chunk.done) {
          if (chunk.value && chunk.value.length > 0) {
            emittedBytes += chunk.value.length;
            res.write(Buffer.from(chunk.value));
          }
          chunk = await reader.read();
        }
      } catch (streamErr) {
        if (emittedBytes === 0) {
          await refundCredits(authUser?.id, creditCost, 'openrouter_stream_abort');
        }
        console.error('[OpenRouter API] Stream read failed', streamErr);
      } finally {
        clearTimeout(timeout);
        res.end();
      }
      return;
    }

    clearTimeout(timeout);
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
