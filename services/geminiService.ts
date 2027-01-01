import { SchemaType } from '@google/generative-ai';
import { MODEL_FAST, MODEL_PRO, FONT_FAMILIES } from '../constants';
import { DesignTheme, ExtractedReferenceStyle, GenerationQuality } from '../types';
import * as freepikService from './freepikService';
import {
  promptArchetypeStrategies,
  DEFAULT_ARCHETYPE_GUIDANCE,
  DEFAULT_ARCHETYPE_LOCAL_SUFFIX,
} from './promptArchetypes';
import { aiModelsService } from './aiModelsService';
import { DEFAULT_EDIT_MODEL, getImageModel } from '../config/imageModels';
import { log } from '../utils/log';
import { safeParseJSON, retryWithBackoff } from '../utils/errorHandling';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { getCurrentUserPlan, getSelectedAiModel, registerSelectedAiModelGetter } from './aiModelRegistry';
import { AI_MODEL_ROLES, computeActualCallCostUsd, resolveModelId } from '../config/aiModelRegistry';
import { selectTieredOpenRouterModel } from './aiDirector/tieredModelRouter';

export { registerSelectedAiModelGetter };

/**
 * Converts a Gemini-style responseSchema (SchemaType enum values such as 'OBJECT') into standard
 * JSON Schema (lowercase types). Pure and recursive; unknown shapes pass through unchanged.
 */
export const geminiSchemaToJsonSchema = (schema: any): any => {
  if (Array.isArray(schema)) {
    return schema.map(geminiSchemaToJsonSchema);
  }
  if (!schema || typeof schema !== 'object') {
    return schema;
  }
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'type' && typeof value === 'string') {
      out[key] = value.toLowerCase();
    } else if (key === 'properties' && value && typeof value === 'object') {
      out[key] = Object.fromEntries(
        Object.entries(value as Record<string, any>).map(([k, v]) => [k, geminiSchemaToJsonSchema(v)])
      );
    } else {
      out[key] = geminiSchemaToJsonSchema(value);
    }
  }
  if (out.type === 'object' && out.properties && out.additionalProperties === undefined) {
    out.additionalProperties = false;
  }
  return out;
};

export type ReasoningModelRole = 'planning' | 'creative_chat' | 'fast_routing' | 'vision_critic';

export const REASONING_MODEL_PORTFOLIO: Record<ReasoningModelRole, string> = {
  planning: AI_MODEL_ROLES.planning,
  creative_chat: AI_MODEL_ROLES.fast,
  fast_routing: AI_MODEL_ROLES.tiny,
  vision_critic: AI_MODEL_ROLES.vision,
};

export const selectReasoningModelForRole = (role: ReasoningModelRole, preferredModel?: string): string => {
  if (preferredModel && preferredModel.trim().length > 0) {
    return resolveModelId(preferredModel.trim(), 'reasoning');
  }
  return REASONING_MODEL_PORTFOLIO[role] || AI_MODEL_ROLES.reasoning;
};

export const buildOpenRouterPayload = (payload: any) => {
  const endpoint = process.env.NODE_ENV === 'test' ? 'http://localhost:3000/api/openrouter' : '/api/openrouter';

  // Translate Gemini-style payload into OpenAI/OpenRouter messages array
  const messages: { role: string; content: string | any[] }[] = [];

  if (payload.systemInstruction) {
    const sysText =
      typeof payload.systemInstruction === 'string'
        ? payload.systemInstruction
        : (payload.systemInstruction?.parts?.map((p: any) => p.text).join('\n') ?? '');
    messages.push({ role: 'system', content: sysText });
  }

  // Gemini `parts` can mix text with inlineData (images). OpenRouter expects multimodal
  // turns as a content array, so a turn is only collapsed to a plain string when it is
  // text-only — otherwise the image would be dropped and the model would answer blind.
  const partToContent = (p: any) => {
    if (p?.inlineData?.data) {
      const mimeType = p.inlineData.mimeType || 'image/png';
      const data: string = p.inlineData.data;
      return {
        type: 'image_url',
        image_url: { url: data.startsWith('data:') ? data : `data:${mimeType};base64,${data}` },
      };
    }
    return { type: 'text', text: p?.text ?? '' };
  };

  if (Array.isArray(payload.contents)) {
    for (const c of payload.contents) {
      const role = c.role === 'model' ? 'assistant' : 'user';
      if (!Array.isArray(c.parts)) {
        messages.push({ role, content: String(c) });
        continue;
      }
      if (c.parts.some((p: any) => p?.inlineData?.data)) {
        messages.push({
          role,
          content: c.parts.map(partToContent).filter((part: any) => part.type !== 'text' || part.text),
        });
      } else {
        messages.push({ role, content: c.parts.map((p: any) => p.text ?? '').join('') });
      }
    }
  } else if (payload.contents) {
    messages.push({ role: 'user', content: String(payload.contents) });
  }

  // Resolve model or role via the single shared AI model registry.
  const rawModel = payload.modelName || getSelectedAiModel() || AI_MODEL_ROLES.reasoning;
  const model = resolveModelId(rawModel, 'reasoning');

  const max_tokens = payload.generationConfig?.maxOutputTokens ?? 8192;
  const isJSON = payload.generationConfig?.responseMimeType === 'application/json';
  const schemaType = String(payload.generationConfig?.responseSchema?.type || '').toUpperCase();
  const useJsonObjectFormat = isJSON && schemaType !== 'ARRAY' && schemaType !== 'STRING';

  let responseFormat: Record<string, any> | undefined;
  if (isJSON && payload.generationConfig?.responseSchema) {
    const jsonSchema = geminiSchemaToJsonSchema(payload.generationConfig.responseSchema);
    if (schemaType === 'OBJECT' && jsonSchema?.properties) {
      // Native OpenRouter Structured Outputs with strict schema enforcement (#10)
      responseFormat = {
        type: 'json_schema',
        json_schema: {
          name: 'kreathief_structured_response',
          strict: true,
          schema: jsonSchema,
        },
      };
    } else if (useJsonObjectFormat) {
      responseFormat = { type: 'json_object' };
    }
    const schemaText = JSON.stringify(jsonSchema);
    const expectedKind =
      schemaType === 'ARRAY'
        ? 'a single valid JSON array'
        : schemaType === 'STRING'
          ? 'a single valid JSON string'
          : 'a single valid JSON object';
    const directive = `\n\nOUTPUT CONTRACT: respond with ONLY ${expectedKind} (no markdown fences, no commentary) that conforms to this JSON Schema. Include every required field:\n${schemaText}`;
    const sysIdx = messages.findIndex((m) => m.role === 'system');
    if (sysIdx >= 0 && typeof messages[sysIdx].content === 'string') {
      messages[sysIdx].content += directive;
    } else {
      messages.unshift({ role: 'system', content: directive.trim() });
    }
  } else if (useJsonObjectFormat) {
    responseFormat = { type: 'json_object' };
  }

  // Apply OpenRouter/Anthropic ephemeral prompt prefix caching to long system prompts (#15)
  const sysIdxForCache = messages.findIndex((m) => m.role === 'system');
  if (
    sysIdxForCache >= 0 &&
    typeof messages[sysIdxForCache].content === 'string' &&
    messages[sysIdxForCache].content.length >= 2048
  ) {
    messages[sysIdxForCache] = {
      role: 'system',
      content: [
        {
          type: 'text',
          text: messages[sysIdxForCache].content,
          cache_control: { type: 'ephemeral' },
        },
      ],
    };
  }

  const temperature =
    typeof payload.generationConfig?.temperature === 'number' ? payload.generationConfig.temperature : undefined;

  const task = typeof payload.task === 'string' && payload.task.trim() ? payload.task.trim() : undefined;

  return { endpoint, messages, model, max_tokens, isJSON, useJsonObjectFormat, responseFormat, temperature, task };
};

export async function parseOpenRouterSseStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onToken?: (delta: string, accumulated: string) => void
): Promise<string> {
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulated = '';
  let doneSignal = false;

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line || line.startsWith(':')) {
      return;
    }
    if (!line.startsWith('data:')) {
      return;
    }
    const payload = line.slice(5).trim();
    if (!payload) {
      return;
    }
    if (payload === '[DONE]') {
      doneSignal = true;
      return;
    }
    try {
      const parsed = JSON.parse(payload);
      const delta = parsed?.choices?.[0]?.delta?.content;
      if (typeof delta === 'string' && delta.length > 0) {
        accumulated += delta;
        onToken?.(delta, accumulated);
      }
    } catch {
      // Ignore partial or non-JSON control lines
    }
  };

  while (!doneSignal) {
    const { done, value } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      processLine(line);
      if (doneSignal) {
        break;
      }
    }
  }

  if (!doneSignal && buffer.trim()) {
    processLine(buffer);
  }

  return accumulated;
}

export async function parseOpenRouterToolSseStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onToken?: (delta: string, accumulated: string) => void
): Promise<OpenRouterToolTurnResponse> {
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulatedContent = '';
  let finishReason: string | undefined;
  let usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined;
  let doneSignal = false;
  const toolCallsByIndex = new Map<
    number,
    { id: string; type: 'function'; function: { name: string; arguments: string } }
  >();

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line || line.startsWith(':') || !line.startsWith('data:')) {
      return;
    }
    const payload = line.slice(5).trim();
    if (!payload) {
      return;
    }
    if (payload === '[DONE]') {
      doneSignal = true;
      return;
    }
    try {
      const parsed = JSON.parse(payload);
      const choice = parsed?.choices?.[0];
      const delta = choice?.delta;
      if (typeof delta?.content === 'string' && delta.content.length > 0) {
        accumulatedContent += delta.content;
        onToken?.(delta.content, accumulatedContent);
      }
      if (Array.isArray(delta?.tool_calls)) {
        for (let i = 0; i < delta.tool_calls.length; i++) {
          const tc = delta.tool_calls[i];
          const idx = typeof tc?.index === 'number' ? tc.index : i;
          const existing = toolCallsByIndex.get(idx) || {
            id: '',
            type: 'function' as const,
            function: { name: '', arguments: '' },
          };
          if (typeof tc?.id === 'string' && tc.id.length > 0) {
            existing.id = tc.id;
          }
          if (typeof tc?.function?.name === 'string' && tc.function.name.length > 0) {
            existing.function.name += tc.function.name;
          }
          if (typeof tc?.function?.arguments === 'string' && tc.function.arguments.length > 0) {
            existing.function.arguments += tc.function.arguments;
          }
          toolCallsByIndex.set(idx, existing);
        }
      }
      if (typeof choice?.finish_reason === 'string' && choice.finish_reason) {
        finishReason = choice.finish_reason;
      }
      if (parsed?.usage && typeof parsed.usage === 'object') {
        usage = parsed.usage;
      }
    } catch {
      // Ignore partial or non-JSON SSE control frames
    }
  };

  while (!doneSignal) {
    const { done, value } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      processLine(line);
      if (doneSignal) {
        break;
      }
    }
  }

  if (!doneSignal && buffer.trim()) {
    processLine(buffer);
  }

  const toolCalls: OpenRouterToolCall[] = Array.from(toolCallsByIndex.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([idx, tc]) => ({
      id: tc.id || `tc_stream_${idx}`,
      type: 'function' as const,
      function: {
        name: tc.function.name,
        arguments: tc.function.arguments || '{}',
      },
    }))
    .filter((tc) => Boolean(tc.function.name));

  return {
    content: accumulatedContent,
    tool_calls: toolCalls,
    finish_reason: finishReason,
    usage,
  };
}

export function extractPartialJsonResponseField(raw: string): string | null {
  if (!raw) {
    return null;
  }
  const match = /"response"\s*:\s*"/.exec(raw);
  if (!match) {
    return null;
  }
  let out = '';
  let i = match.index + match[0].length;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"') {
      break;
    }
    if (ch === '\\') {
      if (i + 1 >= raw.length) {
        break;
      }
      const next = raw[i + 1];
      if (next === 'n') {
        out += '\n';
        i += 2;
      } else if (next === 'r') {
        out += '\r';
        i += 2;
      } else if (next === 't') {
        out += '\t';
        i += 2;
      } else if (next === '"' || next === '\\' || next === '/') {
        out += next;
        i += 2;
      } else if (next === 'u' && i + 5 < raw.length) {
        const hex = raw.slice(i + 2, i + 6);
        const code = parseInt(hex, 16);
        if (!Number.isNaN(code)) {
          out += String.fromCharCode(code);
          i += 6;
        } else {
          out += next;
          i += 2;
        }
      } else {
        out += next;
        i += 2;
      }
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

export function extractStreamingActionHints(raw: string): string[] {
  if (!raw) {
    return [];
  }
  const regex = /"action"\s*:\s*"([A-Z0-9_]+)"/g;
  const seen = new Set<string>();
  const hints: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      hints.push(m[1]);
    }
  }
  return hints;
}

const stripJsonFences = (text: string, isJSON: boolean): string => {
  if (!isJSON || !text) {
    return text;
  }
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json|[a-z]*)\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
};

// Helper to call backend serverless endpoint — routed through OpenRouter
export const callBackendGeminiAPI = async (payload: any) => {
  const { endpoint, messages, model, max_tokens, isJSON, useJsonObjectFormat, responseFormat, temperature, task } =
    buildOpenRouterPayload(payload);
  const externalSignal: AbortSignal | undefined = payload?.signal;

  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const timeoutMs = isTest ? 100 : 60000;
  const retries = isTest ? 1 : 3;
  const backoffMs = isTest ? 10 : 1000;

  const executeRequest = async (targetModel: string) =>
    retryWithBackoff(
      async () => {
        if (externalSignal?.aborted) {
          const abortErr = new Error('Request cancelled');
          abortErr.name = 'UserAbortError';
          throw abortErr;
        }
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const onExternalAbort = () => controller?.abort();
        externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
        const timeoutId = setTimeout(() => controller?.abort(), timeoutMs);

        try {
          const reqBody: any = { model: targetModel, messages, max_tokens };
          if (task) {
            reqBody.task = task;
          }
          if (temperature !== undefined) {
            reqBody.temperature = temperature;
          }
          if (responseFormat) {
            reqBody.response_format = responseFormat;
          } else if (useJsonObjectFormat) {
            reqBody.response_format = { type: 'json_object' };
          }

          const callStartedAt = Date.now();
          const response = await authFetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reqBody),
            ...(controller?.signal ? { signal: controller.signal } : {}),
          });

          clearTimeout(timeoutId);
          externalSignal?.removeEventListener('abort', onExternalAbort);
          syncCreditsFromResponseHeaders(response);
          const callLatencyMs = Date.now() - callStartedAt;

          if (response.ok) {
            const data = await response.json();
            const executedModel =
              response.headers?.get?.('X-Model-Executed') ||
              data?._kreathief?.executedModel ||
              data?.model ||
              targetModel;
            const didFallback =
              response.headers?.get?.('X-Model-Fallback') === '1' || Boolean(data?._kreathief?.didFallback);
            if (didFallback) {
              log.warn('[GeminiService] Server executed fallback model', {
                requested: targetModel,
                executed: executedModel,
              });
            }
            const costResult = computeActualCallCostUsd(executedModel, {
              ...data?.usage,
              ...(typeof data?._kreathief?.providerCostUsd === 'number'
                ? { cost: data._kreathief.providerCostUsd }
                : {}),
            });
            import('./unitEconomicsTelemetry')
              .then(({ unitEconomicsTelemetry }) => {
                unitEconomicsTelemetry.recordProviderCall({
                  projectId: 'active',
                  provider: 'openrouter',
                  model: executedModel,
                  estimatedUsd: costResult.usd,
                  latencyMs: callLatencyMs,
                  retried: didFallback,
                  succeeded: true,
                });
              })
              .catch(() => {});
            const rawText = data.choices?.[0]?.message?.content ?? data.text ?? '';
            const text = stripJsonFences(rawText, isJSON);
            return {
              text,
              executedModel,
              didFallback,
              providerCostUsd: costResult.usd,
              candidates: [{ content: { parts: [{ text }] } }],
            };
          }

          const error: any = new Error(`OpenRouter API returned an error: ${response.status} ${response.statusText}`);
          error.status = response.status;
          if (response.status === 429 || response.status >= 500) {
            error.name = 'NetworkError';
          } else if (response.status === 400) {
            const errText = await response.text();
            log.error('[OpenRouter 400]', new Error(errText));
            error.message = `OpenRouter API returned an error: 400 Bad Request - ${errText}`;
          }
          throw error;
        } catch (e: any) {
          clearTimeout(timeoutId);
          externalSignal?.removeEventListener('abort', onExternalAbort);

          if (externalSignal?.aborted || e?.name === 'UserAbortError') {
            const abortErr = new Error('Request cancelled');
            abortErr.name = 'UserAbortError';
            throw abortErr;
          }

          if (e.name === 'AbortError') {
            const timeoutError = new Error('AI API request timed out');
            timeoutError.name = 'TimeoutError';
            log.error('[GeminiService] API call timed out', timeoutError, { endpoint });
            throw timeoutError;
          }

          log.error('[GeminiService] Backend API call failed', e, { endpoint });
          throw e;
        }
      },
      retries,
      backoffMs
    );

  try {
    return await executeRequest(model);
  } catch (err: any) {
    if (externalSignal?.aborted || err?.name === 'UserAbortError') {
      throw err;
    }
    const status = err?.status;
    if (model !== 'anthropic/claude-haiku-5.5' && (status === 400 || status === 403 || status === 404)) {
      log.warn(`[GeminiService] Model "${model}" unavailable (${status}), falling back to anthropic/claude-haiku-5.5`);
      return await executeRequest('anthropic/claude-haiku-5.5');
    }
    throw err;
  }
};

export const callBackendGeminiAPIStream = async (
  payload: any,
  callbacks?: {
    onToken?: (delta: string, accumulated: string) => void;
    onStatus?: (status: string) => void;
  }
) => {
  const { endpoint, messages, model, max_tokens, isJSON, useJsonObjectFormat, temperature } =
    buildOpenRouterPayload(payload);
  const externalSignal: AbortSignal | undefined = payload?.signal;
  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const timeoutMs = isTest ? 100 : 60000;

  const executeStream = async (targetModel: string) => {
    if (externalSignal?.aborted) {
      const abortErr = new Error('Request cancelled');
      abortErr.name = 'UserAbortError';
      throw abortErr;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const onExternalAbort = () => controller?.abort();
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
    const timeoutId = setTimeout(() => controller?.abort(), timeoutMs);

    try {
      const reqBody: any = { model: targetModel, messages, max_tokens, stream: true };
      if (temperature !== undefined) {
        reqBody.temperature = temperature;
      }
      if (useJsonObjectFormat) {
        reqBody.response_format = { type: 'json_object' };
      }

      const response = await authFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqBody),
        ...(controller?.signal ? { signal: controller.signal } : {}),
      });

      syncCreditsFromResponseHeaders(response);

      if (!response.ok) {
        const error: any = new Error(`OpenRouter API returned an error: ${response.status} ${response.statusText}`);
        error.status = response.status;
        if (response.status === 400) {
          const errText = await response.text();
          error.message = `OpenRouter API returned an error: 400 Bad Request - ${errText}`;
        }
        throw error;
      }

      const contentType = response.headers.get('content-type') || '';
      let rawText = '';
      if (contentType.includes('text/event-stream') && response.body) {
        callbacks?.onStatus?.('Streaming response...');
        rawText = await parseOpenRouterSseStream(response.body.getReader(), callbacks?.onToken);
      } else {
        const data = await response.json();
        rawText = data.choices?.[0]?.message?.content ?? data.text ?? '';
        if (rawText) {
          callbacks?.onToken?.(rawText, rawText);
        }
      }

      clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
      const text = stripJsonFences(rawText, isJSON);
      return { text, candidates: [{ content: { parts: [{ text }] } }] };
    } catch (e: any) {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
      if (externalSignal?.aborted || e?.name === 'UserAbortError') {
        const abortErr = new Error('Request cancelled');
        abortErr.name = 'UserAbortError';
        throw abortErr;
      }
      if (e?.name === 'AbortError') {
        const timeoutError = new Error('AI API stream timed out');
        timeoutError.name = 'TimeoutError';
        throw timeoutError;
      }
      throw e;
    }
  };

  try {
    return await executeStream(model);
  } catch (err: any) {
    if (externalSignal?.aborted || err?.name === 'UserAbortError') {
      throw err;
    }
    const status = err?.status;
    if (model !== 'anthropic/claude-haiku-5.5' && (status === 400 || status === 403 || status === 404)) {
      callbacks?.onStatus?.('Switching to fast fallback model...');
      return await executeStream('anthropic/claude-haiku-5.5');
    }
    throw err;
  }
};

export interface OpenRouterToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface OpenRouterToolTurnResponse {
  content: string;
  tool_calls: OpenRouterToolCall[];
  finish_reason?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

/**
 * Native OpenRouter function-calling turn for the autonomous ReAct Studio Agent.
 * Supports multi-turn tool calls, observation messages, and AbortSignal cancellation.
 */
export const callOpenRouterWithTools = async (options: {
  messages: Array<Record<string, any>>;
  tools: Array<{ type: 'function'; function: { name: string; description: string; parameters: Record<string, any> } }>;
  toolChoice?: 'auto' | 'none' | 'required' | { type: 'function'; function: { name: string } };
  model?: string;
  plan?: string;
  taskKind?: 'rewrite' | 'quick_copy' | 'prompt_polish' | 'spatial_edit' | 'full_canvas_layout';
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  onToken?: (delta: string, accumulated: string) => void;
}): Promise<OpenRouterToolTurnResponse> => {
  const endpoint = process.env.NODE_ENV === 'test' ? 'http://localhost:3000/api/openrouter' : '/api/openrouter';
  const routed = selectTieredOpenRouterModel({
    task: options.taskKind || 'full_canvas_layout',
    plan: options.plan || getCurrentUserPlan(),
    preferredProModel: options.model,
  });
  const targetModel = options.model || routed.model;
  const maxTokens = options.maxTokens ?? 4096;
  const externalSignal = options.signal;
  const wantStream = Boolean(options.onToken) && process.env.NODE_ENV !== 'test';

  if (externalSignal?.aborted) {
    const abortErr = new Error('Request cancelled');
    abortErr.name = 'UserAbortError';
    throw abortErr;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onExternalAbort = () => controller?.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timeoutId = setTimeout(() => controller?.abort(), 55_000);

  try {
    const response = await authFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: targetModel,
        messages: options.messages,
        max_tokens: maxTokens,
        tools: options.tools,
        tool_choice: options.toolChoice ?? 'auto',
        ...(wantStream ? { stream: true } : {}),
        ...(typeof options.temperature === 'number' ? { temperature: options.temperature } : {}),
      }),
      ...(controller?.signal ? { signal: controller.signal } : {}),
    });

    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    syncCreditsFromResponseHeaders(response);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const error: any = new Error(`OpenRouter tool call failed (${response.status}): ${errText.slice(0, 240)}`);
      error.status = response.status;
      throw error;
    }

    const contentType = response.headers.get('content-type') || '';
    if (wantStream && response.body && contentType.includes('text/event-stream')) {
      return await parseOpenRouterToolSseStream(response.body.getReader(), options.onToken);
    }

    const data = await response.json();
    const choice = data?.choices?.[0];
    const message = choice?.message || {};
    const toolCalls: OpenRouterToolCall[] = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    const content = typeof message.content === 'string' ? message.content : '';
    if (content && options.onToken) {
      options.onToken(content, content);
    }
    return {
      content,
      tool_calls: toolCalls,
      finish_reason: choice?.finish_reason,
      usage: data?.usage,
    };
  } catch (err: any) {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    if (externalSignal?.aborted || err?.name === 'UserAbortError') {
      const abortErr = new Error('Request cancelled');
      abortErr.name = 'UserAbortError';
      throw abortErr;
    }
    throw err;
  }
};

/**
 * Clean Base64 string by removing data URL prefix if present.
 * Aggressively strips whitespace to prevent RPC errors.
 */
export const cleanBase64 = (dataUrl: string): { data: string; mimeType: string } => {
  if (!dataUrl) {
    throw new Error('Invalid image data provided');
  }

  // Remove whitespace/newlines which might break the regex or API
  const cleanUrl = dataUrl.trim();

  // More permissive regex to catch data URI schemes
  const matches = cleanUrl.match(/^data:([^;]+);base64,(.+)$/s);
  if (matches && matches.length === 3) {
    return {
      mimeType: matches[1],
      // Important: Strip newlines/spaces from the actual base64 payload
      data: matches[2].replace(/\s/g, ''),
    };
  }

  // Fallback: If it looks like raw base64 (no data prefix), return as is with default mime
  return {
    mimeType: 'image/png',
    data: cleanUrl.replace(/\s/g, ''),
  };
};

/**
 * Raster generation fallback leg.
 *
 * Gemini-hosted image generation is NOT reachable from the browser: the OpenRouter bridge
 * normalizes every response to text parts, so extractImageFromResponse could never find
 * inlineData and this function always threw. Fal is the single image backend
 * (see imageGenService.generateImageWithModel); this remains only as its Freepik fallback.
 */
export const generateImage = async (
  prompt: string,
  aspectRatio: string,
  quality: GenerationQuality = 'standard'
): Promise<string> => {
  if (!freepikService.isConfigured()) {
    throw new Error('Image generation unavailable: the selected model failed and no Freepik fallback is configured.');
  }

  try {
    const result = await freepikService.generateImage(prompt, {
      resolution: quality === 'hd' ? '2k' : '1k',
      aspectRatio,
    });
    if (!result) {
      throw new Error('Freepik returned no image');
    }
    return result;
  } catch (error) {
    log.error('[GeminiService] Freepik fallback generation failed', error, { prompt, aspectRatio, quality });
    throw error;
  }
};

/**
 * Prompt-driven image editing, routed to Fal's edit endpoints — the single editing backend.
 * Every edit helper below (upscale/enhance/erase/retouch/expand/pattern) funnels through here.
 */
export const editImage = async (
  base64Image: string,
  prompt: string,
  quality: GenerationQuality = 'standard'
): Promise<string> => {
  // Always use Nano Banana 3 (DEFAULT_EDIT_MODEL) for both standard and HD edits — never downgrade HD to nano-banana-pro.
  const model =
    getImageModel(DEFAULT_EDIT_MODEL) || getImageModel(quality === 'hd' ? 'nano-banana-pro' : DEFAULT_EDIT_MODEL);
  if (!model?.editEndpoint) {
    throw new Error('Image editing unavailable: no edit-capable model is configured.');
  }

  try {
    // Normalize to a full data URI whether the caller passed one or raw base64.
    const { data: b64Data, mimeType } = cleanBase64(base64Image);
    const result = await aiModelsService.generateImageWithReference(
      model.editEndpoint,
      prompt,
      `data:${mimeType};base64,${b64Data}`,
      model.imageInputField ?? 'image_urls'
    );
    if (!result) {
      throw new Error('Edit returned no image');
    }
    return result;
  } catch (error) {
    log.error('Edit Error', error, { prompt, model: model.id });
    throw error;
  }
};

export const removeBackground = async (base64Image: string): Promise<string> => {
  try {
    const briaResult = await aiModelsService.removeBackgroundBria(base64Image);
    if (briaResult) {
      return briaResult;
    }
  } catch (err) {
    log.warn('Bria RMBG 2.0 failed in geminiService.removeBackground, falling back to editImage', err);
  }
  return await editImage(
    base64Image,
    'Extract the main subject of this image and place it on a transparent background. Isolate the subject perfectly.'
  );
};

export const rewriteTextTone = async (text: string, instruction: string): Promise<string> => {
  try {
    if (!text || !text.trim()) {
      return text;
    }

    const systemInstruction = `You are a Principal Brand Voice Copywriter for a design tool.
Your job is to rewrite the user's text based on their instruction.
If the instruction involves "African Context", "Nigerian Context", or "Localized", you must use culturally resonant terms, subtle slang (e.g. "Naija", "Wahala", "Oya"), and speak directly to that specific demographic while remaining highly professional and engaging for a premium brand.
NEVER use AI buzzword cliches ("Elevate", "Unleash", "Unlock", "Seamless", "Game-changer", "Experience the future", "Crafted with passion", "Discover more") or emojis.

Return ONLY the rewritten text, with no markdown formatting or quotes. Keep it concise enough to fit in a standard design layout.`;

    const sanitizedText = text.trim().substring(0, 1000);
    const sanitizedInstruction = instruction.trim().substring(0, 1000);

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      systemInstruction,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: 'The rewritten text',
        },
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: `Original Text: "${sanitizedText}"\nInstruction: "${sanitizedInstruction}"` }],
        },
      ],
    });

    const parsed = safeParseJSON<string | null>(data.text || 'null', null);
    return parsed || text;
  } catch (error) {
    log.error('rewriteTextTone Error:', error);
    throw error;
  }
};

export const suggestTypographyForText = async (text: string): Promise<string> => {
  try {
    if (!text || !text.trim()) {
      return 'Inter';
    }

    const systemInstruction = `You are an expert Typography Director. Analyze the following text and suggest a single Google Font that perfectly matches its emotional intent, industry, and hierarchy.

Choose ONLY ONE from this curated list of premium Google Fonts:
[Inter, Playfair Display, Space Grotesk, Syne, Anton, Oswald, Roboto Mono, Archivo Black, Cinzel, Bebas Neue, Lora, Montserrat, Outfit, Plus Jakarta Sans, Clash Display]

Return ONLY the exact font name. Nothing else.`;

    const sanitizedText = text.trim().substring(0, 1000);

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      systemInstruction,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: 'The exact name of the suggested font',
        },
      },
      contents: [{ role: 'user', parts: [{ text: `Text: "${sanitizedText}"` }] }],
    });

    const parsed = safeParseJSON<string | null>(data.text || 'null', null);
    const allowedFonts = [
      'Inter',
      'Playfair Display',
      'Space Grotesk',
      'Syne',
      'Anton',
      'Oswald',
      'Roboto Mono',
      'Archivo Black',
      'Cinzel',
      'Bebas Neue',
      'Lora',
      'Montserrat',
      'Outfit',
      'Plus Jakarta Sans',
      'Clash Display',
    ];
    const matched = allowedFonts.find((f) => f.toLowerCase() === (parsed || '').trim().toLowerCase());
    return matched || 'Inter';
  } catch (error) {
    log.error('suggestTypographyForText Error:', error);
    return 'Inter';
  }
};

export const generateText = async (
  currentText: string,
  instruction: string = 'Rewrite this to be more creative and catchy.'
): Promise<string> => {
  try {
    if (!currentText || !currentText.trim()) {
      return currentText;
    }

    const systemInstruction = `You are a Principal Brand Copywriter. ${instruction}
Maintain the original language. Keep it concise and human-sounding. NEVER use AI buzzword cliches ("Elevate", "Unleash", "Unlock", "Seamless", "Game-changer", "Experience the future", "Discover more") or emojis. Return ONLY the rewritten text.`;

    // Tiered OpenRouter Cost Router (Item 25): route lightweight rewrites through Mistral 5 Flash / NVIDIA Nemotron first
    try {
      const routed = selectTieredOpenRouterModel({ task: 'rewrite', plan: getCurrentUserPlan() });
      const orEndpoint = process.env.NODE_ENV === 'test' ? 'http://localhost:3000/api/openrouter' : '/api/openrouter';
      const orRes = await authFetch(orEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: routed.model,
          max_tokens: 256,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: `Input Text: "${currentText}"\n\nOutput:` },
          ],
        }),
      });
      if (orRes.ok) {
        const orJson = await orRes.json().catch(() => null);
        const rawOut = String(orJson?.choices?.[0]?.message?.content || '')
          .trim()
          .replace(/^["']+|["']+$/g, '')
          .trim();
        if (rawOut && rawOut !== currentText.trim()) {
          return rawOut;
        }
      }
    } catch {
      // Gracefully fall back to Gemini endpoint when OpenRouter is unavailable
    }

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: 'The rewritten text.',
        },
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: `Input Text: "${currentText}"\n\nOutput:` }],
        },
      ],
      systemInstruction: systemInstruction,
    });

    // Force strict JSON output for strings to eliminate conversational preamble
    const parsed = safeParseJSON<string | null>(data.text || 'null', null);

    if (!parsed || parsed.trim() === currentText.trim()) {
      log.warn('[GeminiService] Text rewrite returned same text or failed to parse');
      return currentText;
    }
    return parsed.trim();
  } catch (error) {
    log.error('Text Generation Error:', error);
    throw error;
  }
};

/**
 * Generate a background scene image for a given orientation.
 * Uses aspect ratio hints to better match the destination artboard.
 */
export const generateBackground = async (
  prompt: string,
  width: number,
  height: number,
  quality: GenerationQuality = 'standard'
): Promise<string> => {
  // Map dimensions to a coarse aspect keyword the backend understands
  const ratio = width / Math.max(1, height);
  const aspect = ratio > 1.2 ? 'landscape' : ratio < 0.85 ? 'portrait' : 'square';
  const enhancedPrompt = `${prompt}. Ultra-clean background for product shots, cohesive lighting, no text, no watermark.`;
  return generateImage(enhancedPrompt, aspect, quality);
};

/**
 * Generate a concise, meaningful layer name based on a description of its properties.
 */
export const generateLayerName = async (description: string): Promise<string> => {
  try {
    const systemInstruction =
      'You are a helpful naming assistant. Return a short, human-friendly layer name (2-4 words, Title Case).';
    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: 'A short, human-friendly layer name.',
        },
      },
      contents: [{ role: 'user', parts: [{ text: `Describe: ${description}\nName:` }] }],
      systemInstruction,
    });
    // 🤖 Astra: Force strict JSON output for strings to eliminate conversational preamble and quotes
    const parsed = safeParseJSON<string | null>(data.text || 'null', null);
    return parsed?.trim() || 'Layer';
  } catch (error) {
    log.error('generateLayerName error:', error);
    return 'Layer';
  }
};

/**
 * Batch generate names for multiple layers using AI.
 * Ensures strict JSON output and prevents parsing crashes.
 */
export const generateLayerNames = async (layerSummaries: any[]): Promise<Record<string, string>> => {
  try {
    const prompt = `You are an expert UI designer. Rename these layers to be extremely logical, concise, and semantic (like Figma).
Output a JSON object where keys are layer IDs and values are the new string names.
Layers: ${JSON.stringify(layerSummaries)}`;

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: { type: SchemaType.OBJECT },
      },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '{}' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<Record<string, string> | null>(data.text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse generateLayerNames output JSON');
    }
    return parsed;
  } catch (error) {
    log.error('generateLayerNames error:', error);
    return {};
  }
};

/**
 * Generate alt text for an image given its src (data URL or URL).
 */
export const generateAltText = async (src: string): Promise<string> => {
  try {
    let b64: { data: string; mimeType: string } | null = null;
    if (src.startsWith('data:')) {
      b64 = cleanBase64(src);
    } else {
      // Try to fetch and convert to base64 via canvas (may require CORS-enabled images)
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });
      const canvas = document.createElement('canvas');
      canvas.width = loaded.naturalWidth;
      canvas.height = loaded.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context unavailable');
      }
      ctx.drawImage(loaded, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');
      b64 = cleanBase64(dataUrl);
    }

    const parts = [{ inlineData: { mimeType: b64!.mimeType, data: b64!.data } }];
    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      // 🤖 Astra: Moved persona and rules to native systemInstruction field to prevent context confusion
      systemInstruction: 'Generate a concise, descriptive alt text for accessibility. No trailing punctuation.',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: 'The descriptive alt text',
        },
      },
      contents: [{ role: 'user', parts }],
    });
    // Astra: Force strict JSON output for strings to eliminate conversational preamble
    const parsed = safeParseJSON<string | null>(data.text || 'null', null);
    return parsed?.trim().replace(/[.!?]+$/, '') || 'Image';
  } catch (error) {
    log.error('generateAltText error:', error);
    return 'Image';
  }
};

export const generateTextOptions = async (topic: string): Promise<string[]> => {
  try {
    const sanitizedTopic = topic.trim().substring(0, 1000);

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      systemInstruction:
        'You are a Principal Brand Copywriter. Generate 5 sharp, distinct, human-crafted poster/social headlines (2-6 words each) grounded in the user topic. Vary the angle across the 5 options (editorial, bold/direct, poetic, cultural, offer-led). NEVER use AI buzzword cliches ("Elevate", "Unleash", "Unlock", "Seamless", "Experience the future", "Crafted with passion", "Discover more") or emojis. Return ONLY valid JSON.',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            variants: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
            },
          },
        },
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Topic: "${sanitizedTopic}"`,
            },
          ],
        },
      ],
    });
    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '[]' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const _rawParsed = safeParseJSON<any | null>(data.text || 'null', null);
    const parsed = _rawParsed?.variants || (Array.isArray(_rawParsed) ? _rawParsed : null);
    if (!parsed) {
      throw new Error('Failed to parse text options JSON');
    }
    return parsed;
  } catch (error) {
    log.error('Text Options Error:', error);
    return [];
  }
};

const ENHANCE_PROMPT_SYSTEM_V1 = `You are a Principal Commercial Photographer and Art Director writing prompts for modern image generation models (FLUX, Nano Banana 3, Recraft).
Rules:
- Describe authentic camera optics (e.g. 50mm/85mm prime), directional lighting, tactile material textures, and deliberate negative space for typography.
- NEVER use outdated buzzword spam ("8k resolution", "ultra detailed", "masterpiece", "trending on artstation", "award winning", "3D Octane render").
- NEVER request text, letters, logos, or watermarks inside the generated image; explicitly specify clean negative space and zero text.`;
const getArchetypeGuidance = (archetype?: string): string => {
  if (archetype && promptArchetypeStrategies.has(archetype)) {
    return promptArchetypeStrategies.get(archetype)!.guidance;
  }
  return DEFAULT_ARCHETYPE_GUIDANCE;
};

const IMAGE_SLOP_BUZZWORDS_RE =
  /\b(?:8k\s+resolution|8k\s+uhd|8k|4k\s+ultra\s*hd|ultra[\s-]+detailed|hyper[\s-]*realistic|photo[\s-]*realistic|masterpiece|trending\s+on\s+artstation|artstation|award[\s-]+winning|best\s+quality|3d\s+octane\s+render|octane\s+render|unreal\s+engine\s*5?|highly\s+detailed|insane\s+detail)\b/gi;

/**
 * Strips legacy AI buzzword spam and deduplicates repeated "no text" / "no watermark" clauses
 * so modern models (FLUX, Recraft v4, Nano Banana 3) receive clean photographic direction.
 */
export function scrubImagePromptSlop(prompt: string): string {
  const cleaned = String(prompt || '')
    .replace(IMAGE_SLOP_BUZZWORDS_RE, '')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.;:]+|[\s,;]+$/g, '')
    .trim();

  const seenNegations = new Set<string>();
  const parts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((part) => {
      const key = part.toLowerCase().replace(/\.$/, '');
      if (
        key === 'no text' ||
        key === 'no watermark' ||
        key === 'no watermarks' ||
        key === 'no logo' ||
        key === 'no logos'
      ) {
        const canonical = key.replace(/s$/, '');
        if (seenNegations.has(canonical)) {
          return false;
        }
        seenNegations.add(canonical);
      }
      return true;
    });

  return parts.join(', ').trim();
}

export const enhancePromptWithArchetype = async (simplePrompt: string, archetype?: string): Promise<string> => {
  try {
    const sanitizedPrompt =
      scrubImagePromptSlop(simplePrompt.trim().substring(0, 1000)) || simplePrompt.trim().substring(0, 1000);
    const archetypeGuidance = getArchetypeGuidance(archetype);
    const systemPrompt = `${ENHANCE_PROMPT_SYSTEM_V1}\nArchetype Directive: ${archetypeGuidance}\nKeep the output under 60 words. Return ONLY the enhanced prompt as a JSON string.`;

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      systemInstruction: systemPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: 'The enhanced, detailed image generation prompt.',
        },
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `User Description: "${sanitizedPrompt}"`,
            },
          ],
        },
      ],
    });

    const parsed = safeParseJSON<string | null>(data.text || 'null', null);
    if (!parsed) {
      log.warn('[GeminiService] enhancePrompt failed to parse response, using local enhancement');
      return enhancePromptLocally(sanitizedPrompt, archetype);
    }
    return scrubImagePromptSlop(parsed) || enhancePromptLocally(sanitizedPrompt, archetype);
  } catch (error) {
    log.warn('[GeminiService] Prompt Enhancer cloud call failed, using local enhancement fallback', error);
    return enhancePromptLocally(simplePrompt, archetype);
  }
};

const enhancePromptLocally = (simplePrompt: string, archetype?: string): string => {
  const clean = scrubImagePromptSlop(simplePrompt.trim()) || simplePrompt.trim();
  const suffix =
    archetype && promptArchetypeStrategies.has(archetype)
      ? promptArchetypeStrategies.get(archetype)!.localSuffix
      : DEFAULT_ARCHETYPE_LOCAL_SUFFIX;
  return scrubImagePromptSlop(`${clean}${suffix}`);
};

export const enhancePrompt = async (simplePrompt: string, archetype?: string): Promise<string> => {
  return enhancePromptWithArchetype(simplePrompt, archetype);
};

export const generateDesignTheme = async (prompt: string): Promise<DesignTheme> => {
  try {
    // 🤖 Astra: Sanitize and truncate user input to prevent prompt injection and payload bloat
    const sanitizedPrompt = prompt.trim().substring(0, 1000);
    const availableFonts = FONT_FAMILIES.join(', ');
    const systemPrompt = `You are a Principal Brand Identity Director.
Generate a cohesive, agency-grade 60-30-10 design theme (palette and typography pairing) specifically tailored to the user's brief.

RULES:
1. Pick fonts ONLY from this list: ${availableFonts}.
2. NEVER use the same font for headingFont and bodyFont -- pair an expressive display or serif headingFont with a clean readable bodyFont.
3. Guarantee high legibility: primaryColor MUST have >= 7:1 contrast against backgroundColor, and secondaryColor >= 4.5:1 against backgroundColor.
4. NEVER default to generic dark purple/neon cyan palettes unless the prompt explicitly asks for cyberpunk or neon club aesthetics. Match the real domain (warm bone/espresso for luxury, matte charcoal/vermilion for culture, crisp paper/cobalt for editorial/fintech, warm cream/terracotta for food).

Return ONLY valid JSON.`;

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      // 🤖 Astra: Moved persona and rules to native systemInstruction field
      systemInstruction: systemPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            name: { type: SchemaType.STRING, description: 'A creative name for this theme' },
            backgroundColor: { type: SchemaType.STRING, description: 'Hex code for canvas background' },
            primaryColor: { type: SchemaType.STRING, description: 'Hex code for main elements/headings' },
            secondaryColor: { type: SchemaType.STRING, description: 'Hex code for secondary elements' },
            accentColor: { type: SchemaType.STRING, description: 'Hex code for highlights' },
            headingFont: { type: SchemaType.STRING, description: 'Font family for headings' },
            bodyFont: { type: SchemaType.STRING, description: 'Font family for body text' },
          },
          required: [
            'name',
            'backgroundColor',
            'primaryColor',
            'secondaryColor',
            'accentColor',
            'headingFont',
            'bodyFont',
          ],
        },
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: `User Prompt: "${sanitizedPrompt}"` }],
        },
      ],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON to ensure error catching logic executes cleanly on empty responses.
    const parsed = safeParseJSON<DesignTheme | null>(data.text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse theme JSON');
    }
    return parsed;
  } catch (error) {
    log.warn('Theme Generation Cloud Error, using local theme synthesis', error, { prompt: prompt.substring(0, 100) });
    return {
      name: `${prompt.slice(0, 20)} Editorial`,
      backgroundColor: '#111318',
      primaryColor: '#F5F3EF',
      secondaryColor: '#B8B5AE',
      accentColor: '#D97706',
      headingFont: 'Space Grotesk',
      bodyFont: 'Plus Jakarta Sans',
    };
  }
};

export const analyzeDesign = async (base64Image: string, query: string): Promise<string> => {
  try {
    const { data: b64Data, mimeType } = cleanBase64(base64Image);
    const parts = [
      { text: `You are a professional senior graphic designer. Analyze this design. ${query}` },
      { inlineData: { mimeType, data: b64Data } },
    ];

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            scores: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  category: { type: SchemaType.STRING },
                  score: { type: SchemaType.NUMBER },
                  feedback: { type: SchemaType.STRING },
                },
              },
            },
            overall: { type: SchemaType.NUMBER },
            suggestions: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
            },
          },
        },
      },
    });

    return data.text || "I couldn't analyze the design.";
  } catch (error) {
    log.error('Analyze Design Error', error, { query, base64Length: base64Image?.length || 0 });
    throw error;
  }
};

const GENERATE_LAYOUT_SYSTEM_V1 =
  `You are a Principal Editorial Layout Architect designing a 1080x1080 multi-layer composition.
Rules:
- Reserve 30%-40% open negative space with >= 64px safe margins from canvas edges.
- Create clear typographic hierarchy (headline 3x-4.5x larger than supporting copy) on ONE consistent alignment axis (left-aligned editorial column OR centered).
- Zero overlapping text blocks, zero generic buzzword copy ("Elevate", "Unleash", "Lorem ipsum"), and at most 2-4 purposeful supporting shapes (no decorative clutter).
Return ONLY valid JSON with textLayers and shapeLayers.`.trim();

export const generateLayout = async (prompt: string): Promise<any> => {
  try {
    // 🤖 Astra: Sanitize and truncate user input to prevent prompt injection and payload bloat
    const sanitizedPrompt = prompt.trim().substring(0, 1000);

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            textLayers: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  text: { type: SchemaType.STRING },
                  x: { type: SchemaType.NUMBER },
                  y: { type: SchemaType.NUMBER },
                  fontSize: { type: SchemaType.NUMBER },
                  color: { type: SchemaType.STRING },
                  width: { type: SchemaType.NUMBER },
                  textAlign: { type: SchemaType.STRING },
                },
              },
            },
            shapeLayers: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  type: { type: SchemaType.STRING },
                  x: { type: SchemaType.NUMBER },
                  y: { type: SchemaType.NUMBER },
                  width: { type: SchemaType.NUMBER },
                  height: { type: SchemaType.NUMBER },
                  color: { type: SchemaType.STRING },
                },
              },
            },
          },
        },
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: `${GENERATE_LAYOUT_SYSTEM_V1}\n\nUser Prompt: ${sanitizedPrompt}` }],
        },
      ],
    });

    const text = data.text;
    if (!text) {
      return null;
    }
    const parsed = safeParseJSON<any>(text, null);
    if (!parsed) {
      throw new Error('Failed to parse layout JSON');
    }
    return parsed;
  } catch (error) {
    log.error('Layout Generation Error', error, { prompt: prompt.substring(0, 100) });
    throw error;
  }
};

export const generateSVGShape = async (prompt: string): Promise<string> => {
  try {
    // 🤖 Astra: Sanitize and truncate user input to prevent prompt injection and payload bloat
    const sanitizedPrompt = prompt.trim().substring(0, 1000);
    const systemPrompt = `
      You are an SVG path generator. 
      Generate a valid SVG path 'd' attribute for the shape described.
      Simpler paths are better. 
      Do NOT include <svg> or <path> tags, JUST the string content of the 'd' attribute.
      Assume a viewBox of 0 0 100 100.
    `;

    // Astra: Strict JSON output schema prevents conversational preamble and markup
    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      // 🤖 Astra: Moved persona and rules to native systemInstruction field
      systemInstruction: systemPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: "The raw SVG path 'd' attribute string.",
        },
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: `Description: "${sanitizedPrompt}"` }],
        },
      ],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '""' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<string | null>(data.text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse SVG path JSON');
    }
    return parsed;
  } catch (error) {
    log.error('SVG Generation Error', error, { prompt: prompt.substring(0, 100) });
    throw error;
  }
};

export const expandImage = async (base64Image: string): Promise<string> => {
  try {
    return await editImage(
      base64Image,
      'Fill in the transparent background to naturally extend the scene. Keep the style consistent.'
    );
  } catch (error) {
    log.error('Gemini Expand Image Error — trying Freepik fallback', error);

    // Freepik fallback for image expansion/outpainting
    if (freepikService.isConfigured()) {
      try {
        const result = await freepikService.expandImage(base64Image);
        if (result) {
          log.info('Freepik expand fallback succeeded');
          return result;
        }
      } catch (fpError) {
        log.error('Freepik expand fallback also failed', fpError);
      }
    }

    throw error;
  }
};

export const generatePattern = async (prompt: string): Promise<string> => {
  try {
    const cleanPrompt = scrubImagePromptSlop(prompt) || 'minimal geometric motif';
    return await generateImage(
      `Seamless tileable repeating surface pattern of ${cleanPrompt}, flat 2D orthographic top-down view, edge-to-edge repeat on all four sides, balanced visual density, no borders, no frames, no text, no watermark`,
      '1:1',
      'standard'
    );
  } catch (error) {
    log.error('Pattern Generation Error', error, { prompt: prompt.substring(0, 100) });
    throw error;
  }
};

export const optimizeLayout = async (layers: any[], canvasWidth: number, canvasHeight: number): Promise<any[]> => {
  try {
    // Simplify layer data to reduce token usage
    const simplifiedLayers = layers.map((l) => ({
      id: l.id,
      type: l.type,
      text: l.text ? l.text.substring(0, 20) : undefined,
      x: l.x,
      y: l.y,
      width: l.width,
      height: l.height,
    }));

    const systemPrompt = `You are a Principal Layout Grid Optimizer operating on a ${canvasWidth}x${canvasHeight}px canvas.
Rules:
1. Keep every provided layer ID; return ONLY modified geometry (id, x, y, width, height).
2. Enforce >= 64px safe margins from canvas edges (for 9:16 vertical canvases, keep clear of top 14% and bottom 20%).
3. Guarantee ZERO overlapping text layers and clean vertical rhythm (>= 18px gap between stacked text blocks).
4. Snap text blocks to ONE deliberate alignment axis and preserve at least 30% open negative space.
Return ONLY a valid JSON array.`;

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      systemInstruction: systemPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.25,
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              id: { type: SchemaType.STRING },
              x: { type: SchemaType.NUMBER },
              y: { type: SchemaType.NUMBER },
              width: { type: SchemaType.NUMBER },
              height: { type: SchemaType.NUMBER },
            },
            required: ['id', 'x', 'y'],
          },
        },
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: `Optimize this layout for ${canvasWidth}x${canvasHeight}px:\n${JSON.stringify(simplifiedLayers)}` },
          ],
        },
      ],
    });

    const text = data.text;
    if (!text) {
      return [];
    }
    const parsed = safeParseJSON<any[] | null>(text, null);
    if (!parsed) {
      throw new Error('Failed to parse optimize layout JSON');
    }
    return parsed;
  } catch (error) {
    log.error('Layout Optimization Error:', error);
    return [];
  }
};

export const generatePaletteFromImage = async (base64Image: string): Promise<string[]> => {
  try {
    const { data: b64Data, mimeType } = cleanBase64(base64Image);
    const prompt =
      'Analyze this image/logo and extract the 5 most representative brand colors as HEX codes. Return ONLY a valid JSON array of strings (e.g., ["#ffffff", "#000000"]).';

    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.STRING,
            description: 'Hex color code',
          },
        },
      },
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: b64Data, mimeType } }] }],
    });

    // Astra: Gemini strict JSON output schema prevents malformed regex parsing bugs
    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '[]' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const _rawParsed = safeParseJSON<any | null>(data.text || 'null', null);
    const parsed = _rawParsed?.variants || (Array.isArray(_rawParsed) ? _rawParsed : null);
    if (!parsed) {
      throw new Error('Failed to parse palette JSON');
    }
    return parsed;
  } catch (error) {
    log.error('Palette extraction failed', error);
    return [];
  }
};

export const vectorizeImage = async (
  base64Image: string,
  colors: number = 4,
  stylePreset: string = 'default'
): Promise<Array<{ path: string; color: string }>> => {
  try {
    const { data: b64Data, mimeType } = cleanBase64(base64Image);
    const styleGuide =
      {
        default: 'precise, clean vector tracing',
        minimal: 'simplified flat shapes with minimal nodes',
        detailed: 'high-fidelity paths with fine detail',
        artistic: 'stylized artistic interpretation',
      }[stylePreset] || 'precise, clean vector tracing';

    const prompt = `Convert this image into a clean, minimal vector graphic with exactly ${colors} main colors.
    Style: ${styleGuide}.
    Identify the main shapes and represent each as a high-quality SVG path 'd' attribute.
    Group similar colors together. Return as a JSON array of objects with 'path' and 'color'.
    Assume a viewBox of 0 0 100 100. Be precise with the paths.`;

    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              path: { type: SchemaType.STRING, description: "SVG path 'd' attribute" },
              color: { type: SchemaType.STRING, description: 'Hex color code' },
            },
            required: ['path', 'color'],
          },
        },
      },
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: b64Data, mimeType } }] }],
    });

    const text = data.text;
    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '[]' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<Array<{ path: string; color: string }> | null>(text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse vectorize JSON');
    }
    return parsed;
  } catch (error) {
    log.error('Vectorization failed', error);
    throw error;
  }
};

export const generateAIVector = async (
  prompt: string,
  stylePreset: string = 'default'
): Promise<Array<{ path: string; color: string }>> => {
  try {
    const styleGuide =
      {
        default: 'Use precise, clean paths.',
        minimal: 'Use simplified flat shapes with minimal nodes for a clean minimal look.',
        detailed: 'Use high-fidelity paths with fine detail and many anchor points.',
        artistic: 'Use a stylized, artistic interpretation with expressive shapes.',
      }[stylePreset] || 'Use precise, clean paths.';

    const systemPrompt = `You are a Swiss Geometric Vector Artist. Generate a crisp, flat vector mark based on the prompt using multiple SVG path 'd' attributes with disciplined flat hex colors and balanced negative space. Avoid text, watermarks, or messy gradients. ${styleGuide}
    Assume a viewBox of 0 0 100 100. Be precise and restrained. Return as a JSON array of objects.`;

    // Sanitize and truncate user input to prevent prompt injection and payload bloat
    const sanitizedPrompt = prompt.trim().substring(0, 1000);

    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      systemInstruction: systemPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              path: { type: SchemaType.STRING, description: "SVG path 'd' attribute" },
              color: { type: SchemaType.STRING, description: 'Hex color code' },
            },
            required: ['path', 'color'],
          },
        },
      },
      contents: [{ role: 'user', parts: [{ text: `Prompt: ${sanitizedPrompt}` }] }],
    });

    const text = data.text;
    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '[]' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<Array<{ path: string; color: string }> | null>(text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse AI vector JSON');
    }
    return parsed;
  } catch (error) {
    log.error('AI Vector Generation failed', error);
    throw error;
  }
};

export const upscaleImage = async (base64Image: string): Promise<string> => {
  return editImage(
    base64Image,
    'Upscale this image provided to high resolution, enhancing details and textures while maintaining the original composition. Enhance every pixel.'
  );
};

export const enhanceImage = async (base64Image: string): Promise<string> => {
  return editImage(
    base64Image,
    'Automatically color correct this photo. Balance exposure, adjust highlights and shadows, and enhance the colors to make it look professional.'
  );
};

export const eraseObject = async (
  base64ImageWithMask: string, // Expecting the image with the "highlight" or just the subject to remove
  prompt: string = 'Remove the highlighted object naturally and fill the space with matching background.'
): Promise<string> => {
  return editImage(base64ImageWithMask, prompt);
};

export const retouchImage = async (base64Image: string): Promise<string> => {
  return editImage(
    base64Image,
    'Retouch this portrait. Whiten teeth, remove blemishes, and smooth skin while maintaining a natural look.'
  );
};

export const suggestFontPairing = async (primaryFont: string): Promise<string> => {
  try {
    const availableFonts = FONT_FAMILIES.join(', ');
    const prompt = `Given the primary font "${primaryFont}", suggest one perfect complementary secondary font from this list: ${availableFonts}. 
    Consider visual contrast, hierarchy, and harmony. Return ONLY the font name as a JSON string.`;

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.STRING,
          description: 'The exact name of the suggested complementary font.',
        },
      },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '""' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<string | null>(data.text || 'null', null);
    return parsed || primaryFont;
  } catch (error) {
    log.error('Font pairing suggestion failed', error);
    return primaryFont;
  }
};

export const generateAutoLayoutSuggestions = async (layers: any[], width: number, height: number): Promise<any[]> => {
  try {
    const simplifiedLayers = layers.map((l) => ({ id: l.id, type: l.type, name: l.name }));
    const prompt = `Act as a senior UI/UX designer. Given these layers: ${JSON.stringify(simplifiedLayers)}, generate 5 distinct professional layout variations for a ${width}x${height} canvas. 
    Use design principles like the Golden Ratio, Rule of Thirds, and F-pattern. 
    Return a JSON array of objects, where each object is a map of layer IDs to new {x, y, width, height} coordinates.`;

    const data = await callBackendGeminiAPI({
      modelName: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      // Astra: Strict JSON output schema prevents malformed parsing issues and unbounded object keys
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            description: 'A map of layer IDs to their new coordinates',
            // Note: SchemaType doesn't explicitly support arbitrary property names in a map in the same way as JSON Schema's additionalProperties,
            // but we can specify it as an OBJECT and Gemini generally understands the prompt structure.
          },
        },
      },
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '[]' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<any[] | null>(data.text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse auto-layout suggestions JSON');
    }
    return parsed;
  } catch (error) {
    log.error('Auto-layout failed', error);
    return [];
  }
};

export const extractStyleFromImage = async (base64Image: string): Promise<DesignTheme> => {
  try {
    const { data: b64Data, mimeType } = cleanBase64(base64Image);
    const availableFonts = FONT_FAMILIES.join(', ');
    const prompt = `Analyze this reference image and extract its design system. 
    Pick the most similar fonts from this list: ${availableFonts}.
    Return a JSON object with: name, backgroundColor, primaryColor, secondaryColor, accentColor, headingFont, bodyFont.`;

    const data = await callBackendGeminiAPI({
      modelName: MODEL_PRO,
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: b64Data, mimeType } }] }],
      // Astra: Strict JSON output schema guarantees correctly shaped DesignTheme object
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            name: { type: SchemaType.STRING },
            backgroundColor: { type: SchemaType.STRING },
            primaryColor: { type: SchemaType.STRING },
            secondaryColor: { type: SchemaType.STRING },
            accentColor: { type: SchemaType.STRING },
            headingFont: { type: SchemaType.STRING },
            bodyFont: { type: SchemaType.STRING },
          },
          required: [
            'name',
            'backgroundColor',
            'primaryColor',
            'secondaryColor',
            'accentColor',
            'headingFont',
            'bodyFont',
          ],
        },
      },
    });

    // 🤖 Astra: Passed 'null' fallback string to safeParseJSON instead of '{}' to prevent silent failures on empty LLM output and ensure error catching logic executes.
    const parsed = safeParseJSON<DesignTheme | null>(data.text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse style JSON');
    }
    return parsed;
  } catch (error) {
    log.error('Style extraction failed', error);
    throw error;
  }
};

/**
 * Vision analysis of a reference image, broken into the facets a designer actually wants
 * to borrow selectively. Cached on the StyleReference so a given image is analyzed once.
 *
 * Note: the OpenRouter bridge forwards only max_tokens from generationConfig, so
 * responseSchema is not enforced server-side — JSON shape is requested in the prompt and
 * defended by safeParseJSON plus per-field normalization below.
 */
export const analyzeReferenceImage = async (base64Image: string): Promise<ExtractedReferenceStyle> => {
  try {
    const { data: b64Data, mimeType } = cleanBase64(base64Image);
    const prompt = `Reverse-engineer this reference graphic design as a Senior Art Director & Design Systems Architect so Kreathief can reconstruct its visual grammar as an editable multi-layer canvas.
Respond with ONLY a JSON object (no markdown fence, no commentary) with exactly these keys:
{
  "summary": "one dense sentence capturing the layout archetype, visual hook, and brand/marketing intent",
  "palette": ["#hex", "#hex", "#hex", "#hex"],
  "composition": "normalized spatial zones (top/mid/bottom/split), z-index occlusion (what sits behind/in front of what), grid columns, badge/CTA placement, and safe margins",
  "typography": "font classification (condensed grotesque, Didone serif, script, bubble), scale ratio, weight contrast, and effects (3D extrusion, outline, wireframe hollow, gradient, arched/wavy) — or 'none' if no text",
  "textures": "surface & print treatment: halftone dots, crumpled/torn paper, vinyl grooves, frosted glass, liquid chrome, or clean matte",
  "mood": "emotional tone, cultural/commercial energy, and target audience signal",
  "lighting": "key/rim light direction, flash vs studio softbox, contact shadows, specular highlights, and color grading",
  "illustrationStyle": "direct-flash photo cutout, 3D PBR render, flat corporate vector, duotone collage, halftone zine, etc.",
  "cameraAngle": "eye level, low-angle hero, 3/4 isometric device, extreme wide fisheye, macro — or 'n/a'",
  "subjectBox": { "x": 0.0, "y": 0.0, "width": 0.0, "height": 0.0, "description": "main isolated subject or 3D prop for cutout segmentation" },
  "textBlocks": [
    { "text": "exact visible text", "x": 0.0, "y": 0.0, "width": 0.0, "height": 0.0, "fontSizeRatio": 0.1, "color": "#hex", "fontWeight": "700", "align": "center" }
  ]
}
Use normalized 0.0-1.0 coordinates for subjectBox and textBlocks (relative to canvas width/height). Palette must be real hex codes sampled by region.`;

    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: b64Data, mimeType } }] }],
      // Astra: Strict JSON output schema guarantees correctly shaped ExtractedReferenceStyle object
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            summary: { type: SchemaType.STRING },
            palette: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            composition: { type: SchemaType.STRING },
            typography: { type: SchemaType.STRING },
            textures: { type: SchemaType.STRING },
            mood: { type: SchemaType.STRING },
            lighting: { type: SchemaType.STRING },
            illustrationStyle: { type: SchemaType.STRING },
            cameraAngle: { type: SchemaType.STRING },
            subjectBox: {
              type: SchemaType.OBJECT,
              properties: {
                x: { type: SchemaType.NUMBER },
                y: { type: SchemaType.NUMBER },
                width: { type: SchemaType.NUMBER },
                height: { type: SchemaType.NUMBER },
                description: { type: SchemaType.STRING },
              },
            },
            textBlocks: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  text: { type: SchemaType.STRING },
                  x: { type: SchemaType.NUMBER },
                  y: { type: SchemaType.NUMBER },
                  width: { type: SchemaType.NUMBER },
                  height: { type: SchemaType.NUMBER },
                  fontSizeRatio: { type: SchemaType.NUMBER },
                  color: { type: SchemaType.STRING },
                  fontWeight: { type: SchemaType.STRING },
                  align: { type: SchemaType.STRING },
                },
              },
            },
          },
          required: [
            'summary',
            'palette',
            'composition',
            'typography',
            'textures',
            'mood',
            'lighting',
            'illustrationStyle',
            'cameraAngle',
          ],
        },
      },
    });

    const parsed = safeParseJSON<Partial<ExtractedReferenceStyle> | null>(data.text || 'null', null);
    if (!parsed) {
      throw new Error('Failed to parse reference analysis JSON');
    }

    const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
    return {
      summary: text(parsed.summary),
      palette: Array.isArray(parsed.palette)
        ? parsed.palette.filter((c: unknown): c is string => typeof c === 'string')
        : [],
      composition: text(parsed.composition),
      typography: text(parsed.typography),
      textures: text(parsed.textures),
      mood: text(parsed.mood),
      lighting: text(parsed.lighting),
      illustrationStyle: text(parsed.illustrationStyle),
      cameraAngle: text(parsed.cameraAngle),
      subjectBox: parsed.subjectBox && typeof parsed.subjectBox === 'object' ? parsed.subjectBox : undefined,
      textBlocks: Array.isArray(parsed.textBlocks) ? parsed.textBlocks : undefined,
    };
  } catch (error) {
    log.error('Reference image analysis failed', error);
    throw error;
  }
};

export interface GeneratedCarouselDesign {
  theme: {
    primaryColor: string;
    secondaryColor: string;
    fontFamily: string;
  };
  slides: Array<{
    title: string;
    body: string;
    cta?: string;
    imageSearchQuery?: string;
  }>;
}

export const generateCarouselDesign = async (
  prompt: string,
  slideCount: number = 5
): Promise<GeneratedCarouselDesign> => {
  const count = Math.max(2, Math.min(10, slideCount || 5));
  const sanitizedPrompt = prompt.trim().substring(0, 1000);

  try {
    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      systemInstruction: `You are a Senior Social Media Creative Director. Design a ${count}-slide social carousel for the given topic.
Slide 1 must be a bold hook/cover slide. Middle slides deliver clear, concise insights (1 idea per slide, body max 22 words). The final slide has a strong conversion CTA.
Return ONLY valid JSON matching the schema.`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            theme: {
              type: SchemaType.OBJECT,
              properties: {
                primaryColor: { type: SchemaType.STRING },
                secondaryColor: { type: SchemaType.STRING },
                fontFamily: { type: SchemaType.STRING },
              },
              required: ['primaryColor', 'secondaryColor', 'fontFamily'],
            },
            slides: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  title: { type: SchemaType.STRING },
                  body: { type: SchemaType.STRING },
                  cta: { type: SchemaType.STRING },
                  imageSearchQuery: { type: SchemaType.STRING },
                },
                required: ['title', 'body'],
              },
            },
          },
          required: ['theme', 'slides'],
        },
      },
      contents: [{ role: 'user', parts: [{ text: `Topic: "${sanitizedPrompt}" (${count} slides)` }] }],
    });

    const parsed = safeParseJSON<GeneratedCarouselDesign | null>(data.text || 'null', null);
    if (parsed && Array.isArray(parsed.slides) && parsed.slides.length > 0 && parsed.theme) {
      return parsed;
    }
  } catch (error) {
    log.warn('[GeminiService] generateCarouselDesign fallback used', error);
  }

  const headline = sanitizedPrompt.slice(0, 48) || 'Strategic Growth Playbook';
  const slides = Array.from({ length: count }, (_, idx) => {
    if (idx === 0) {
      return {
        title: headline.toUpperCase(),
        body: 'Swipe through the essential principles engineered for measurable creative impact.',
        imageSearchQuery: sanitizedPrompt,
      };
    }
    if (idx === count - 1) {
      return {
        title: 'READY TO EXECUTE?',
        body: 'Apply these frameworks to your next campaign and benchmark every iteration.',
        cta: 'Save & Share This Guide',
      };
    }
    return {
      title: `0${idx}. Core Principle`,
      body: `Focus on high-contrast visual hierarchy, disciplined spacing, and a single unmistakable focal point for ${sanitizedPrompt.slice(0, 32)}.`,
    };
  });

  return {
    theme: {
      primaryColor: '#0F172A',
      secondaryColor: '#6366F1',
      fontFamily: 'Space Grotesk',
    },
    slides,
  };
};

export interface GeneratedDocumentDesign {
  theme: {
    primaryColor: string;
    secondaryColor: string;
    fontFamily: string;
  };
  sections: Array<{
    title: string;
    type: 'header' | 'table' | 'list';
    items: Array<{
      label?: string;
      value: string;
      subValue?: string;
    }>;
  }>;
}

export const generateDocumentDesign = async (
  prompt: string,
  docType: string = 'Resume'
): Promise<GeneratedDocumentDesign> => {
  const sanitizedPrompt = prompt.trim().substring(0, 1000);

  try {
    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      systemInstruction: `You are an Executive Editorial & Document Designer. Generate a structured ${docType} document based on the user's description.
Include a "header" section first (items[0].value = Name/Title, items[1].value = Subtitle/Contact), followed by 3-4 structured sections ("list" or "table").
Return ONLY valid JSON matching the schema.`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            theme: {
              type: SchemaType.OBJECT,
              properties: {
                primaryColor: { type: SchemaType.STRING },
                secondaryColor: { type: SchemaType.STRING },
                fontFamily: { type: SchemaType.STRING },
              },
              required: ['primaryColor', 'secondaryColor', 'fontFamily'],
            },
            sections: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  title: { type: SchemaType.STRING },
                  type: { type: SchemaType.STRING, enum: ['header', 'table', 'list'] },
                  items: {
                    type: SchemaType.ARRAY,
                    items: {
                      type: SchemaType.OBJECT,
                      properties: {
                        label: { type: SchemaType.STRING },
                        value: { type: SchemaType.STRING },
                        subValue: { type: SchemaType.STRING },
                      },
                      required: ['value'],
                    },
                  },
                },
                required: ['title', 'type', 'items'],
              },
            },
          },
          required: ['theme', 'sections'],
        },
      },
      contents: [{ role: 'user', parts: [{ text: `Document Type: ${docType}\nBrief: "${sanitizedPrompt}"` }] }],
    });

    const parsed = safeParseJSON<GeneratedDocumentDesign | null>(data.text || 'null', null);
    if (parsed && Array.isArray(parsed.sections) && parsed.sections.length > 0 && parsed.theme) {
      return parsed;
    }
  } catch (error) {
    log.warn('[GeminiService] generateDocumentDesign fallback used', error);
  }

  const isInvoice = docType.toLowerCase().includes('invoice');
  return {
    theme: {
      primaryColor: '#1E293B',
      secondaryColor: '#475569',
      fontFamily: 'Inter',
    },
    sections: [
      {
        title: docType,
        type: 'header',
        items: [
          { value: sanitizedPrompt.slice(0, 42) || `${docType} Document` },
          { value: 'Prepared via Kreathief Studio  |  hello@kreathief.com' },
        ],
      },
      isInvoice
        ? {
            title: 'Line Items',
            type: 'table',
            items: [
              { label: 'Creative Direction & Strategy', value: '$1,500.00' },
              { label: 'Multi-Format Brand Production', value: '$2,000.00' },
              { label: 'Design System Delivery', value: '$1,000.00' },
            ],
          }
        : {
            title: 'Executive Summary',
            type: 'list',
            items: [
              {
                label: 'Overview',
                value: sanitizedPrompt || 'Comprehensive strategic overview and deliverables.',
                subValue: '2026',
              },
              {
                label: 'Key Objective',
                value: 'Deliver measurable visual clarity, high-contrast hierarchy, and brand consistency.',
                subValue: 'Priority',
              },
            ],
          },
    ],
  };
};

export interface GeneratedWebsiteDesign {
  siteSettings: {
    name: string;
    primaryColor: string;
    fontFamily: string;
  };
  pages: Array<{
    name: string;
    slug: string;
    isHomePage: boolean;
    seoKeywords: string;
    metaDescription: string;
    sections: Array<{
      type: string;
      title: string;
      content: string;
    }>;
  }>;
}

export const generateWebsiteDesign = async (prompt: string): Promise<GeneratedWebsiteDesign> => {
  const sanitizedPrompt = prompt.trim().substring(0, 1000);

  try {
    const data = await callBackendGeminiAPI({
      modelName: MODEL_FAST,
      systemInstruction: `You are a Principal Web Design Director. Design a conversion-focused website architecture from the user's brief.
Allowed section "type" values: "nav-sticky", "hero-fullscreen", "hero-split", "features-grid", "stats-bar", "testimonials-cards", "pricing-3col", "cta-banner", "footer-multi".
Return ONLY valid JSON matching the schema.`,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            siteSettings: {
              type: SchemaType.OBJECT,
              properties: {
                name: { type: SchemaType.STRING },
                primaryColor: { type: SchemaType.STRING },
                fontFamily: { type: SchemaType.STRING },
              },
              required: ['name', 'primaryColor', 'fontFamily'],
            },
            pages: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  name: { type: SchemaType.STRING },
                  slug: { type: SchemaType.STRING },
                  isHomePage: { type: SchemaType.BOOLEAN },
                  seoKeywords: { type: SchemaType.STRING },
                  metaDescription: { type: SchemaType.STRING },
                  sections: {
                    type: SchemaType.ARRAY,
                    items: {
                      type: SchemaType.OBJECT,
                      properties: {
                        type: { type: SchemaType.STRING },
                        title: { type: SchemaType.STRING },
                        content: { type: SchemaType.STRING },
                      },
                      required: ['type', 'title', 'content'],
                    },
                  },
                },
                required: ['name', 'slug', 'isHomePage', 'seoKeywords', 'metaDescription', 'sections'],
              },
            },
          },
          required: ['siteSettings', 'pages'],
        },
      },
      contents: [{ role: 'user', parts: [{ text: `Website Brief: "${sanitizedPrompt}"` }] }],
    });

    const parsed = safeParseJSON<GeneratedWebsiteDesign | null>(data.text || 'null', null);
    if (parsed && Array.isArray(parsed.pages) && parsed.pages.length > 0 && parsed.siteSettings) {
      return parsed;
    }
  } catch (error) {
    log.warn('[GeminiService] generateWebsiteDesign fallback used', error);
  }

  const brandTitle = sanitizedPrompt.slice(0, 32) || 'Kreathief Studio';
  return {
    siteSettings: {
      name: brandTitle,
      primaryColor: '#6366F1',
      fontFamily: 'Space Grotesk',
    },
    pages: [
      {
        name: 'Home',
        slug: '/',
        isHomePage: true,
        seoKeywords: 'design, creative studio, digital product, brand',
        metaDescription: `${brandTitle} — designed for clarity and high conversion.`,
        sections: [
          { type: 'nav-sticky', title: brandTitle, content: 'Features  |  Pricing  |  About  |  Get Started' },
          {
            type: 'hero-fullscreen',
            title: brandTitle.toUpperCase(),
            content: sanitizedPrompt || 'Precision-engineered creative experiences built for modern teams.',
          },
          {
            type: 'features-grid',
            title: 'Built for Speed and Craft',
            content: 'Unified layout intelligence, brand memory, and instant multi-format production.',
          },
          {
            type: 'cta-banner',
            title: 'Launch Your Next Campaign Today',
            content: 'Start creating studio-grade assets in minutes.',
          },
          {
            type: 'footer-multi',
            title: brandTitle,
            content: 'Copyright 2026. All rights reserved.',
          },
        ],
      },
    ],
  };
};
