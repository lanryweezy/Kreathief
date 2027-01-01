/**
 * Session Originality & Anti-Repetition Tracker (AI Variety Change #7).
 *
 * Judges originality separately from visual quality by tracking recent designs
 * generated in the current session (background hexes, display fonts, archetypes,
 * visual metaphors, and rotated exemplar IDs). Feeds automatic exclusion hints
 * into subsequent runs so clicking Regenerate or drafting multiple campaigns in
 * one session never repeats the same template, color world, or typeface.
 */

export interface SessionDesignFingerprint {
  id: string;
  timestamp: number;
  backgroundHex: string;
  displayFont: string;
  archetype: string;
  visualMetaphor: string;
  exemplarIds: string[];
}

export interface OriginalityScoreBreakdown {
  score: number; // 0..1 (1 = completely novel vs session history)
  colorNovelty: number;
  fontNovelty: number;
  archetypeNovelty: number;
  metaphorNovelty: number;
  comparedCount: number;
}

export interface SessionExclusionHints {
  recentExemplarIds: string[];
  recentBackgroundHexes: string[];
  recentDisplayFonts: string[];
  recentArchetypes: string[];
}

const STORAGE_KEY = 'kreathief_session_originality_v1';
const MAX_HISTORY = 12;

let memoryHistory: SessionDesignFingerprint[] = [];

function normalizeHex(hex: string): string {
  const clean = String(hex || '')
    .trim()
    .toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(clean)) {
    return clean;
  }
  if (/^#[0-9A-F]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return '';
}

function hexToRgb(hex: string): [number, number, number] | null {
  const norm = normalizeHex(hex);
  if (!norm) {
    return null;
  }
  return [parseInt(norm.slice(1, 3), 16), parseInt(norm.slice(3, 5), 16), parseInt(norm.slice(5, 7), 16)];
}

function colorDistanceNormalized(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) {
    return 1;
  }
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  // Max Euclidean RGB distance is sqrt(255^2 * 3) ~= 441.67
  return Math.min(1, Math.sqrt(dr * dr + dg * dg + db * db) / 441.67);
}

function tokenizeMetaphor(text: string): Set<string> {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) {
    return 0;
  }
  let inter = 0;
  for (const token of a) {
    if (b.has(token)) {
      inter++;
    }
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function loadSessionOriginalityHistory(): SessionDesignFingerprint[] {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryHistory = parsed.slice(-MAX_HISTORY);
          return memoryHistory;
        }
      }
    }
  } catch {
    // ignore storage errors in headless/restricted contexts
  }
  return memoryHistory;
}

function persistHistory(items: SessionDesignFingerprint[]): void {
  memoryHistory = items.slice(-MAX_HISTORY);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(memoryHistory));
    }
  } catch {
    // ignore storage errors
  }
}

export function clearSessionOriginalityHistory(): void {
  memoryHistory = [];
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function recordSessionDesignOutcome(entry: Omit<SessionDesignFingerprint, 'timestamp'>): void {
  const history = loadSessionOriginalityHistory();
  const next: SessionDesignFingerprint = {
    ...entry,
    backgroundHex: normalizeHex(entry.backgroundHex) || entry.backgroundHex,
    displayFont: String(entry.displayFont || '').trim(),
    archetype: String(entry.archetype || '').trim(),
    visualMetaphor: String(entry.visualMetaphor || '').trim(),
    exemplarIds: Array.isArray(entry.exemplarIds) ? entry.exemplarIds.slice(0, 4) : [],
    timestamp: Date.now(),
  };
  persistHistory([...history, next]);
}

/**
 * Scores how original a candidate design is compared to recent designs in this session.
 * Returns 1.0 when session history is empty.
 */
export function computeSessionOriginalityScore(
  candidate: {
    backgroundHex: string;
    displayFont: string;
    archetype: string;
    visualMetaphor: string;
  },
  historyOverride?: SessionDesignFingerprint[]
): OriginalityScoreBreakdown {
  const history = historyOverride ?? loadSessionOriginalityHistory();
  if (history.length === 0) {
    return {
      score: 1,
      colorNovelty: 1,
      fontNovelty: 1,
      archetypeNovelty: 1,
      metaphorNovelty: 1,
      comparedCount: 0,
    };
  }

  const candFont = String(candidate.displayFont || '')
    .trim()
    .toLowerCase();
  const candArch = String(candidate.archetype || '')
    .trim()
    .toLowerCase();
  const candTokens = tokenizeMetaphor(candidate.visualMetaphor);

  let minColorDist = 1;
  let fontRepeated = false;
  let archetypeRepeated = false;
  let maxMetaphorSim = 0;

  for (const prev of history) {
    const dist = colorDistanceNormalized(candidate.backgroundHex, prev.backgroundHex);
    if (dist < minColorDist) {
      minColorDist = dist;
    }
    if (candFont && prev.displayFont.toLowerCase() === candFont) {
      fontRepeated = true;
    }
    if (candArch && prev.archetype.toLowerCase() === candArch) {
      archetypeRepeated = true;
    }
    const mSim = jaccardSimilarity(candTokens, tokenizeMetaphor(prev.visualMetaphor));
    if (mSim > maxMetaphorSim) {
      maxMetaphorSim = mSim;
    }
  }

  // Treat RGB distance >= 0.35 as full color novelty
  const colorNovelty = Math.min(1, Math.round((minColorDist / 0.35) * 1000) / 1000);
  const fontNovelty = fontRepeated ? 0.15 : 1;
  const archetypeNovelty = archetypeRepeated ? 0.2 : 1;
  const metaphorNovelty = Math.round((1 - maxMetaphorSim) * 1000) / 1000;

  const score =
    Math.round((colorNovelty * 0.3 + fontNovelty * 0.2 + archetypeNovelty * 0.2 + metaphorNovelty * 0.3) * 1000) / 1000;

  return {
    score,
    colorNovelty,
    fontNovelty,
    archetypeNovelty,
    metaphorNovelty,
    comparedCount: history.length,
  };
}

export function getSessionExclusionHints(limit: number = 6): SessionExclusionHints {
  const recent = loadSessionOriginalityHistory().slice(-limit);
  const exemplarSet = new Set<string>();
  const bgSet = new Set<string>();
  const fontSet = new Set<string>();
  const archSet = new Set<string>();

  for (const item of recent) {
    item.exemplarIds.forEach((id) => exemplarSet.add(id));
    if (item.backgroundHex) {
      bgSet.add(item.backgroundHex);
    }
    if (item.displayFont) {
      fontSet.add(item.displayFont);
    }
    if (item.archetype) {
      archSet.add(item.archetype);
    }
  }

  return {
    recentExemplarIds: Array.from(exemplarSet),
    recentBackgroundHexes: Array.from(bgSet),
    recentDisplayFonts: Array.from(fontSet),
    recentArchetypes: Array.from(archSet),
  };
}
