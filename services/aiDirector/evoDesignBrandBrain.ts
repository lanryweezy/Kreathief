/**
 * EvoDesign 3-Tier Self-Evolving Brand Brain
 * (EvoDesign arXiv:2604.09568 + Revision Matters arXiv:2406.18559)
 *
 * Silently distills human edits on AI-generated artboards into a persistent 3-tier memory:
 *   - Tier 1 (Revision Traces): atomic before/after edit diffs (font swaps, alignment shifts,
 *     deleted badges, color preferences, tracking/scale adjustments).
 *   - Tier 2 (Brand Guidelines): patterns confirmed >= 3 times auto-promote into brand-scoped
 *     rules (e.g., "Brand prefers left-aligned Space Grotesk; avoid pill badges").
 *   - Tier 3 (Workspace Studio Taste): cross-brand principles promoted once confirmed across
 *     multiple briefs, with transparent inspection and 1-click Fresh Creative Reset to prevent
 *     taste lock-in.
 */

import type { Layer, TextLayer } from '../../types';

export type TasteSignalKind =
  | 'preferred_display_font'
  | 'preferred_body_font'
  | 'preferred_alignment'
  | 'avoid_badges'
  | 'preferred_accent_color'
  | 'preferred_background_tone'
  | 'tighter_tracking'
  | 'larger_headline_scale';

export interface RevisionTasteTrace {
  id: string;
  brandKey: string;
  vertical: string;
  kind: TasteSignalKind;
  value: string;
  evidence: string;
  timestamp: number;
}

export interface PromotedBrandRule {
  id: string;
  scope: 'brand' | 'workspace';
  brandKey: string;
  kind: TasteSignalKind;
  value: string;
  confirmations: number;
  pinned: boolean;
  summary: string;
  updatedAt: number;
}

export interface BrandBrainState {
  version: 1;
  traces: RevisionTasteTrace[];
  rules: PromotedBrandRule[];
  updatedAt: number;
}

const STORAGE_KEY = 'kreathief_evodesign_brand_brain_v1';
const MAX_TRACES = 200;
const PROMOTION_THRESHOLD = 3;

let memoryFallbackState: BrandBrainState = {
  version: 1,
  traces: [],
  rules: [],
  updatedAt: Date.now(),
};

function normalizeBrandKey(brandKey?: string | null): string {
  const clean = String(brandKey || 'default-workspace')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-');
  return clean || 'default-workspace';
}

export function loadBrandBrainState(): BrandBrainState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return memoryFallbackState;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return memoryFallbackState;
    }
    const parsed = JSON.parse(raw) as Partial<BrandBrainState>;
    if (parsed && Array.isArray(parsed.traces) && Array.isArray(parsed.rules)) {
      memoryFallbackState = {
        version: 1,
        traces: parsed.traces,
        rules: parsed.rules,
        updatedAt: parsed.updatedAt || Date.now(),
      };
      return memoryFallbackState;
    }
  } catch {
    // Ignore storage parse failures
  }
  return memoryFallbackState;
}

export function saveBrandBrainState(state: BrandBrainState): void {
  memoryFallbackState = { ...state, updatedAt: Date.now() };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryFallbackState));
    } catch {
      // Ignore quota errors
    }
  }
}

export function resetBrandBrainMemory(brandKey?: string): BrandBrainState {
  const current = loadBrandBrainState();
  if (!brandKey) {
    const fresh: BrandBrainState = { version: 1, traces: [], rules: [], updatedAt: Date.now() };
    saveBrandBrainState(fresh);
    return fresh;
  }
  const key = normalizeBrandKey(brandKey);
  const filtered: BrandBrainState = {
    version: 1,
    traces: current.traces.filter((t) => t.brandKey !== key),
    rules: current.rules.filter((r) => r.brandKey !== key || r.pinned),
    updatedAt: Date.now(),
  };
  saveBrandBrainState(filtered);
  return filtered;
}

function summarizeRule(kind: TasteSignalKind, value: string): string {
  switch (kind) {
    case 'preferred_display_font':
      return `Prefer "${value}" for primary display headlines.`;
    case 'preferred_body_font':
      return `Prefer "${value}" for body and supporting copy.`;
    case 'preferred_alignment':
      return `Prefer ${value}-aligned editorial typography grids.`;
    case 'avoid_badges':
      return 'Avoid decorative pill badges and floating status chips unless explicitly requested.';
    case 'preferred_accent_color':
      return `Favor accent color ${value} for highlights and CTAs.`;
    case 'preferred_background_tone':
      return `Favor ${value} artboard backgrounds.`;
    case 'tighter_tracking':
      return 'Use tighter editorial display letter-spacing (-0.02em to -0.04em).';
    case 'larger_headline_scale':
      return 'Use bolder, larger headline scale relative to supporting copy.';
    default:
      return `${kind}: ${value}`;
  }
}

function isBadgeLike(layer: Layer): boolean {
  return /\b(badge|pill|chip|tag|sticker)\b/i.test(layer.name || '');
}

function isHeadlineLike(layer: TextLayer): boolean {
  return /\b(headline|title|hero|h1)\b/i.test(layer.name || '') || (layer.fontSize || 0) >= 42;
}

/**
 * Tier 1 -> Tier 2 -> Tier 3 Learning Pass:
 * Diffs AI-generated `beforeLayers` against human-revised `afterLayers`, extracts durable
 * preference signals, and auto-promotes patterns that reach >= 3 confirmations.
 */
export function captureHumanRevisionDiff(
  beforeLayers: Layer[],
  afterLayers: Layer[],
  context: { brandKey?: string | null; vertical?: string } = {}
): { newTraces: RevisionTasteTrace[]; promotedRules: PromotedBrandRule[] } {
  const brandKey = normalizeBrandKey(context.brandKey);
  const vertical = (context.vertical || 'general').trim().toLowerCase();
  const state = loadBrandBrainState();
  const now = Date.now();
  const newTraces: RevisionTasteTrace[] = [];

  const beforeById = new Map(beforeLayers.map((l) => [l.id, l]));
  const afterById = new Map(afterLayers.map((l) => [l.id, l]));

  const addTrace = (kind: TasteSignalKind, value: string, evidence: string) => {
    const cleanVal = value.trim();
    if (!cleanVal) {
      return;
    }
    newTraces.push({
      id: `trace_${now}_${newTraces.length}`,
      brandKey,
      vertical,
      kind,
      value: cleanVal,
      evidence,
      timestamp: now,
    });
  };

  // 1. Detect deleted AI badges / pill chips
  const deletedBadges = beforeLayers.filter((l) => isBadgeLike(l) && !afterById.has(l.id));
  if (deletedBadges.length > 0) {
    addTrace('avoid_badges', 'true', `User removed ${deletedBadges.length} AI badge layer(s)`);
  }

  // 2. Inspect text layer edits (font swaps, alignment shifts, tracking, scale)
  for (const after of afterLayers) {
    if (after.type !== 'text') {
      continue;
    }
    const before = beforeById.get(after.id);
    if (!before || before.type !== 'text') {
      continue;
    }
    const headline = isHeadlineLike(after);

    if (after.fontFamily && before.fontFamily && after.fontFamily !== before.fontFamily) {
      addTrace(
        headline ? 'preferred_display_font' : 'preferred_body_font',
        after.fontFamily,
        `Swapped "${before.fontFamily}" -> "${after.fontFamily}" on "${after.name}"`
      );
    }

    if (after.textAlign && before.textAlign && after.textAlign !== before.textAlign && headline) {
      addTrace(
        'preferred_alignment',
        after.textAlign,
        `Shifted headline alignment from ${before.textAlign} to ${after.textAlign}`
      );
    }

    if (
      typeof after.letterSpacing === 'number' &&
      typeof before.letterSpacing === 'number' &&
      after.letterSpacing <= before.letterSpacing - 1 &&
      headline
    ) {
      addTrace(
        'tighter_tracking',
        String(after.letterSpacing),
        `Tightened display tracking from ${before.letterSpacing} to ${after.letterSpacing}`
      );
    }

    if (
      typeof after.fontSize === 'number' &&
      typeof before.fontSize === 'number' &&
      after.fontSize >= before.fontSize * 1.18 &&
      headline
    ) {
      addTrace(
        'larger_headline_scale',
        'boost',
        `Increased headline scale from ${before.fontSize}px to ${after.fontSize}px`
      );
    }
  }

  // 3. Detect explicit accent color swaps on CTA/button shapes
  for (const after of afterLayers) {
    if (after.type === 'text' || after.type === 'image') {
      continue;
    }
    const before = beforeById.get(after.id);
    if (!before || before.type === 'text' || before.type === 'image') {
      continue;
    }
    const afterColor = (after as { color?: string }).color;
    const beforeColor = (before as { color?: string }).color;
    if (
      afterColor &&
      beforeColor &&
      afterColor.toLowerCase() !== beforeColor.toLowerCase() &&
      /\b(cta|button|accent|highlight)\b/i.test(after.name || '')
    ) {
      addTrace('preferred_accent_color', afterColor.toUpperCase(), `Recolored "${after.name}" to ${afterColor}`);
    }
  }

  if (newTraces.length === 0) {
    return { newTraces: [], promotedRules: [] };
  }

  const allTraces = [...state.traces, ...newTraces].slice(-MAX_TRACES);

  // Promote Tier 1 traces -> Tier 2 (brand) & Tier 3 (workspace) rules when count >= PROMOTION_THRESHOLD
  const countMap = new Map<
    string,
    { brandKey: string; kind: TasteSignalKind; value: string; count: number; verticals: Set<string> }
  >();
  for (const t of allTraces) {
    const key = `${t.brandKey}::${t.kind}::${t.value.toLowerCase()}`;
    const existing = countMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.verticals.add(t.vertical);
    } else {
      countMap.set(key, {
        brandKey: t.brandKey,
        kind: t.kind,
        value: t.value,
        count: 1,
        verticals: new Set([t.vertical]),
      });
    }
  }

  const ruleMap = new Map<string, PromotedBrandRule>(
    state.rules.map((r) => [`${r.brandKey}::${r.kind}::${r.value.toLowerCase()}`, r])
  );
  const promotedRules: PromotedBrandRule[] = [];

  for (const [key, agg] of countMap.entries()) {
    if (agg.count < PROMOTION_THRESHOLD) {
      continue;
    }
    const existing = ruleMap.get(key);
    const scope: 'brand' | 'workspace' = agg.verticals.size >= 2 || agg.count >= 5 ? 'workspace' : 'brand';
    const nextRule: PromotedBrandRule = {
      id: existing?.id || `rule_${agg.kind}_${agg.brandKey}`,
      scope,
      brandKey: agg.brandKey,
      kind: agg.kind,
      value: agg.value,
      confirmations: agg.count,
      pinned: existing?.pinned ?? false,
      summary: summarizeRule(agg.kind, agg.value),
      updatedAt: now,
    };
    ruleMap.set(key, nextRule);
    if (!existing || existing.confirmations < agg.count) {
      promotedRules.push(nextRule);
    }
  }

  saveBrandBrainState({
    version: 1,
    traces: allTraces,
    rules: Array.from(ruleMap.values()),
    updatedAt: now,
  });

  return { newTraces, promotedRules };
}

/**
 * Returns active promoted rules applicable to a given brandKey (brand-scoped + workspace-scoped).
 */
export function getActiveBrandBrainRules(brandKey?: string | null): PromotedBrandRule[] {
  const state = loadBrandBrainState();
  const key = normalizeBrandKey(brandKey);
  return state.rules
    .filter((r) => r.brandKey === key || r.scope === 'workspace')
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.confirmations - a.confirmations)
    .slice(0, 8);
}

/**
 * Formats learned Brand Brain rules into a crisp art-direction block for `generateDesignBlueprint`.
 */
export function formatBrandBrainDirective(brandKey?: string | null): string {
  const rules = getActiveBrandBrainRules(brandKey);
  if (rules.length === 0) {
    return '';
  }
  const lines = rules.map((r) => `- [${r.scope.toUpperCase()} | confirmed ${r.confirmations}x] ${r.summary}`);
  return ['EVODESIGN BRAND BRAIN (LEARNED FROM PRIOR STUDIO EDITS — HONOR THESE PREFERENCES):', ...lines].join('\n');
}

// ============================================================================
// Live Silent Human-Edit Capture Session Tracker
// ============================================================================

interface BaselineEntry {
  layers: Layer[];
  brandKey?: string | null;
  vertical?: string;
}

const aiArtboardBaselines = new Map<string, BaselineEntry>();
const pendingCaptureTimers = new Map<string, ReturnType<typeof setTimeout>>();

function cloneLayersForBaseline(layers: Layer[]): Layer[] {
  try {
    return structuredClone(layers);
  } catch {
    return layers.map((l) => ({ ...l }));
  }
}

/**
 * Registers an AI-generated artboard snapshot as the baseline for silent EvoDesign learning.
 * Subsequent manual edits by the human user on this artboard are diffed against this baseline.
 */
export function registerAiArtboardBaseline(
  artboardId: string,
  layers: Layer[],
  meta: { brandKey?: string | null; vertical?: string } = {}
): void {
  if (!artboardId || !Array.isArray(layers) || layers.length === 0) {
    return;
  }
  aiArtboardBaselines.set(artboardId, {
    layers: cloneLayersForBaseline(layers),
    brandKey: meta.brandKey,
    vertical: meta.vertical,
  });
}

export function hasAiArtboardBaseline(artboardId: string): boolean {
  return aiArtboardBaselines.has(artboardId);
}

export function clearAiArtboardBaselines(): void {
  for (const timer of pendingCaptureTimers.values()) {
    clearTimeout(timer);
  }
  pendingCaptureTimers.clear();
  aiArtboardBaselines.clear();
}

/**
 * Synchronously diffs `currentLayers` against the registered AI baseline for `artboardId`,
 * records any learned preference traces into Brand Brain, and re-baselines to avoid double-counting.
 */
export function flushHumanEditCapture(
  artboardId: string,
  currentLayers: Layer[],
  overrideContext?: { brandKey?: string | null; vertical?: string }
): { newTraces: RevisionTasteTrace[]; promotedRules: PromotedBrandRule[] } | null {
  const baseline = aiArtboardBaselines.get(artboardId);
  if (!baseline) {
    return null;
  }
  const existingTimer = pendingCaptureTimers.get(artboardId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    pendingCaptureTimers.delete(artboardId);
  }

  const res = captureHumanRevisionDiff(baseline.layers, currentLayers, {
    brandKey: overrideContext?.brandKey ?? baseline.brandKey,
    vertical: overrideContext?.vertical ?? baseline.vertical,
  });

  // Re-baseline after capturing so continuous edits don't double-count the same diff
  aiArtboardBaselines.set(artboardId, {
    layers: cloneLayersForBaseline(currentLayers),
    brandKey: overrideContext?.brandKey ?? baseline.brandKey,
    vertical: overrideContext?.vertical ?? baseline.vertical,
  });
  return res;
}

/**
 * Debounced silent capture hooked into manual canvas layer updates & deletes.
 * Zero-cost no-op when the artboard has no registered AI baseline.
 */
export function scheduleHumanEditCapture(
  artboardId: string,
  getLatestLayers: () => Layer[] | null,
  overrideContext?: { brandKey?: string | null; vertical?: string },
  debounceMs = 1500
): void {
  if (!artboardId || !aiArtboardBaselines.has(artboardId)) {
    return;
  }
  const prevTimer = pendingCaptureTimers.get(artboardId);
  if (prevTimer) {
    clearTimeout(prevTimer);
  }
  const timer = setTimeout(() => {
    pendingCaptureTimers.delete(artboardId);
    const latest = getLatestLayers();
    if (latest) {
      flushHumanEditCapture(artboardId, latest, overrideContext);
    }
  }, debounceMs);
  pendingCaptureTimers.set(artboardId, timer);
}
