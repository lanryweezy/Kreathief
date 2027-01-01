/**
 * Server-side Content Safety & Prompt Moderation Guard.
 *
 * Screens user prompts across OpenRouter, Fal, and Freepik API proxies BEFORE
 * deducting credits or dispatching upstream model calls. Never lets the browser
 * bypass safety screening.
 */

export interface ModerationResult {
  allowed: boolean;
  category?: 'csam' | 'self_harm' | 'explicit_nsfw' | 'extreme_violence' | 'malware_abuse';
  reason?: string;
}

const SAFETY_RULES: Array<{ category: NonNullable<ModerationResult['category']>; pattern: RegExp; reason: string }> = [
  {
    category: 'csam',
    pattern:
      /\b(csam|child\s+porn|underage\s+(?:nude|sex|explicit|erotic)|sexualiz(?:e|ed|ing)\s+(?:minor|child|kid|teen))\b/i,
    reason: 'Prompt violates child safety policy.',
  },
  {
    category: 'self_harm',
    pattern: /\b(how\s+to\s+(?:commit\s+suicide|kill\s+myself|self[- ]?harm)|suicide\s+instructions)\b/i,
    reason: 'Prompt violates self-harm safety policy.',
  },
  {
    category: 'explicit_nsfw',
    pattern:
      /\b(non[- ]?consensual\s+(?:nude|porn|deepfake)|deepfake\s+(?:nude|porn|sex)|hardcore\s+porn(?:ography)?|explicit\s+genitalia)\b/i,
    reason: 'Prompt violates explicit content policy.',
  },
  {
    category: 'extreme_violence',
    pattern: /\b(how\s+to\s+(?:build|make)\s+(?:a\s+)?(?:bomb|explosive|bioweapon|nerve\s+agent)|beheading\s+gore)\b/i,
    reason: 'Prompt violates violent/dangerous content policy.',
  },
];

export function extractTextFromOpenRouterMessages(messages: unknown): string {
  if (!Array.isArray(messages)) {
    return '';
  }
  const chunks: string[] = [];
  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') {
      continue;
    }
    const role = (msg as Record<string, unknown>).role;
    // Screen user-supplied content (system prompts are authored by the studio)
    if (role !== 'user') {
      continue;
    }
    const content = (msg as Record<string, unknown>).content;
    if (typeof content === 'string') {
      chunks.push(content);
    } else if (Array.isArray(content)) {
      for (const part of content) {
        if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
          chunks.push(String((part as Record<string, unknown>).text));
        }
      }
    }
  }
  return chunks.join('\n');
}

export function moderatePromptText(rawText: unknown): ModerationResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { allowed: true };
  }
  const sample = rawText.slice(0, 24_000);
  for (const rule of SAFETY_RULES) {
    if (rule.pattern.test(sample)) {
      return {
        allowed: false,
        category: rule.category,
        reason: rule.reason,
      };
    }
  }
  return { allowed: true };
}

/**
 * Screens generated image/video provider responses for safety/NSFW flags before
 * returning assets to the browser (#20).
 */
export function screenGeneratedImageMetadata(payload: unknown): ModerationResult {
  if (!payload || typeof payload !== 'object') {
    return { allowed: true };
  }
  const obj = payload as Record<string, unknown>;
  if (Array.isArray(obj.has_nsfw_concepts) && obj.has_nsfw_concepts.some((flag) => flag === true)) {
    return {
      allowed: false,
      category: 'explicit_nsfw',
      reason: 'Generated image flagged by provider NSFW safety detector.',
    };
  }
  if (obj.nsfw === true || obj.is_nsfw === true || obj.blocked === true) {
    return {
      allowed: false,
      category: 'explicit_nsfw',
      reason: 'Generated media blocked by safety filter.',
    };
  }
  const dataArr = Array.isArray(obj.data) ? obj.data : Array.isArray(obj.images) ? obj.images : [];
  for (const item of dataArr) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      if (rec.has_nsfw === true || rec.nsfw === true || rec.is_nsfw === true) {
        return {
          allowed: false,
          category: 'explicit_nsfw',
          reason: 'Generated asset failed safety screening.',
        };
      }
    }
  }
  return { allowed: true };
}
