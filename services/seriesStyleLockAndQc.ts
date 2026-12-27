/**
 * seriesStyleLockAndQc.ts
 * Reusable Style-Lock "Continue Episode / Series" Mode + Automated Pre-Delivery QC Gate
 *
 * 1. Stores reusable Series Style-Lock profiles (cast @tags, HEX mood palette,
 *    lighting preset, typography pairing, episode counter) so weekly client ads
 *    and multi-episode series maintain identical art direction.
 * 2. Wraps Kreathief's existing `auditArtboardAgainstBrandKit` with automated
 *    spelling, repeated-word, absolute-claim, and typography safety checks
 *    before client delivery.
 */

import type { Artboard, BrandKit } from '../types';
import { auditArtboardAgainstBrandKit } from './brandGuardrailsEngine';

export interface SeriesStyleLock {
  id: string;
  seriesName: string;
  castTags: string[]; // @element tags locked across episodes
  hexMoodPalette: string[]; // e.g. ["#070709", "#E8C58E", "#F4F4F5"]
  lightingPreset: string;
  typographyPairing: { display: string; body: string };
  aspectRatio: '9:16' | '16:9' | '4:5' | '1:1';
  episodeCount: number;
  updatedAt: number;
}

export interface PreDeliveryQcCheck {
  id: string;
  category: 'brand' | 'spelling' | 'claims' | 'layout';
  severity: 'blocker' | 'warning';
  message: string;
  layerId?: string;
}

export interface PreDeliveryQcResult {
  passed: boolean;
  score: number; // 0..100
  blockers: PreDeliveryQcCheck[];
  warnings: PreDeliveryQcCheck[];
  summary: string;
}

const STORAGE_KEY = 'kreathief_series_style_locks_v1';

const COMMON_TYPOS: ReadonlyArray<[RegExp, string]> = [
  [/\brecieve\b/i, 'recieve -> receive'],
  [/\bseperate\b/i, 'seperate -> separate'],
  [/\bdefinately\b/i, 'definately -> definitely'],
  [/\boccured\b/i, 'occured -> occurred'],
  [/\buntill\b/i, 'untill -> until'],
  [/\bwich\b/i, 'wich -> which'],
  [/\bteh\b/i, 'teh -> the'],
  [/\b(\w{2,})\s+\1\b/i, 'Repeated consecutive word detected'],
];

const RISKY_CLAIMS: ReadonlyArray<[RegExp, string]> = [
  [/\b100%\s+guaranteed\b/i, 'Unsubstantiated absolute claim ("100% guaranteed")'],
  [/\bguaranteed\s+(?:results?|income|cure|profit)\b/i, 'High-risk guaranteed outcome claim'],
  [/\binstant\s+million(?:aire)?\b/i, 'Misleading financial claim ("instant million")'],
  [/\b#1\s+in\s+the\s+world\b/i, 'Unverified superlative ("#1 in the world")'],
  [/\bcures?\s+(?:all|every|cancer|diabetes)\b/i, 'Restricted medical cure claim'],
];

export function loadSeriesStyleLocks(): SeriesStyleLock[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSeriesStyleLocks(locks: SeriesStyleLock[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(locks.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertSeriesStyleLock(
  input: Omit<SeriesStyleLock, 'id' | 'updatedAt'> & { id?: string }
): SeriesStyleLock[] {
  const existing = loadSeriesStyleLocks();
  const id = input.id || `series_${Date.now().toString(36)}`;
  const record: SeriesStyleLock = {
    ...input,
    id,
    updatedAt: Date.now(),
  };
  const next = [record, ...existing.filter((s) => s.id !== id)];
  saveSeriesStyleLocks(next);
  return next;
}

/**
 * Generates a continuity-locked prompt directive for "Continue Episode / Ad Set N+1".
 */
export function buildContinueEpisodePrompt(
  lock: SeriesStyleLock,
  episodeAction: string
): {
  nextEpisodeNumber: number;
  prompt: string;
} {
  const nextEpisodeNumber = Math.max(1, (lock.episodeCount || 0) + 1);
  const castLine =
    lock.castTags.length > 0
      ? `Locked cast/props: ${lock.castTags.map((t) => `@${t.replace(/^@/, '')}`).join(', ')}.`
      : '';
  const paletteLine =
    lock.hexMoodPalette.length > 0 ? `Exact color mood palette: ${lock.hexMoodPalette.join(', ')}.` : '';
  const prompt = [
    `[${lock.seriesName} — Episode ${nextEpisodeNumber}]`,
    episodeAction.trim(),
    castLine,
    paletteLine,
    `Lighting preset: ${lock.lightingPreset}.`,
    `Typography lock: ${lock.typographyPairing.display} (display) + ${lock.typographyPairing.body} (body).`,
    'Maintain strict visual continuity with prior episodes.',
  ]
    .filter(Boolean)
    .join(' ');
  return { nextEpisodeNumber, prompt };
}

/**
 * Automated Pre-Delivery QC Gate combining BrandKit guardrails with spelling,
 * risky-claim, and safe-margin verification before handing off to a client.
 */
export function runPreDeliveryQcGate(artboard: Artboard, brandKit?: BrandKit | null): PreDeliveryQcResult {
  const blockers: PreDeliveryQcCheck[] = [];
  const warnings: PreDeliveryQcCheck[] = [];

  // 1. Existing BrandKit Guardrails (forbidden words, forbidden colors, logo safe-zone collisions)
  const brandAudit = auditArtboardAgainstBrandKit(artboard, brandKit);
  for (const v of brandAudit.violations) {
    blockers.push({
      id: `brand_${v.code}_${v.layerId || 'bg'}`,
      category: 'brand',
      severity: 'blocker',
      message: v.detail,
      layerId: v.layerId,
    });
  }

  const abW = artboard.width || 1080;
  const abH = artboard.height || 1080;

  for (const layer of artboard.layers || []) {
    const anyLayer = layer as any;
    if (layer.type === 'text' && typeof anyLayer.text === 'string' && anyLayer.text.trim()) {
      const text = anyLayer.text;

      // 2. Spelling & repeated word checks
      for (const [rx, msg] of COMMON_TYPOS) {
        if (rx.test(text)) {
          warnings.push({
            id: `typo_${layer.id}_${msg.slice(0, 12)}`,
            category: 'spelling',
            severity: 'warning',
            message: `"${layer.name || 'Text'}": ${msg}`,
            layerId: layer.id,
          });
        }
      }

      // 3. Risky / unverified claim checks
      for (const [rx, msg] of RISKY_CLAIMS) {
        if (rx.test(text)) {
          blockers.push({
            id: `claim_${layer.id}_${msg.slice(0, 12)}`,
            category: 'claims',
            severity: 'blocker',
            message: `"${layer.name || 'Text'}": ${msg}`,
            layerId: layer.id,
          });
        }
      }

      // 4. Text clipped outside artboard bounds
      const x = Number(layer.x || 0);
      const y = Number(layer.y || 0);
      const w = Number(anyLayer.width || 0);
      const h = Number(anyLayer.height || 0);
      if (x < -12 || y < -12 || x + w > abW + 12 || y + h > abH + 12) {
        warnings.push({
          id: `bounds_${layer.id}`,
          category: 'layout',
          severity: 'warning',
          message: `"${layer.name || 'Text'}" extends outside artboard canvas bounds.`,
          layerId: layer.id,
        });
      }
    }
  }

  const penalty = blockers.length * 20 + warnings.length * 6;
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const passed = blockers.length === 0;
  const summary = passed
    ? warnings.length === 0
      ? `QC Passed (${score}/100) — Ready for client delivery.`
      : `QC Passed with ${warnings.length} warning${warnings.length === 1 ? '' : 's'} (${score}/100).`
    : `QC Blocked — ${blockers.length} blocker${blockers.length === 1 ? '' : 's'} must be fixed before delivery.`;

  return { passed, score, blockers, warnings, summary };
}
