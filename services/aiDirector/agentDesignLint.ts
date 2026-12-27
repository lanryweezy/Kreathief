/**
 * Agent Design-Lint Hook (Roadmap Phase 1, Item 3)
 *
 * The design equivalent of an IDE agent's PostToolUse lint/typecheck hook:
 * after every canvas-mutating tool call, deterministically detect text collisions,
 * safe-zone/off-canvas clipping, and WCAG contrast failures on the layers the agent
 * touched, and feed the raw structured violations straight back into the ReAct loop
 * so the agent repairs its own mistakes before finishing the turn.
 */

import type { Artboard, Layer, TextLayer } from '../../types';
import { computeSafeZoneBounds } from '../agentSuperpowers';
import { estimateTextHeight, resolveBackdropForText, wcagContrastRatio } from './postGenerationCritic';
import { lintArtboardAgainstStudioRules, type StudioRules } from './studioRulesEngine';

export type DesignLintCode =
  | 'text_overlap'
  | 'safe_zone'
  | 'off_canvas'
  | 'low_contrast'
  | 'forbidden_word'
  | 'forbidden_color'
  | 'non_preferred_font'
  | 'cliche_copy'
  | 'font_soup'
  | 'weak_hierarchy';

const AI_CLICHE_PHRASE_RE =
  /\b(elevate\s+your|unleash\s+(?:the\s+power|your)|unlock\s+your\s+potential|experience\s+the\s+future|crafted\s+with\s+passion|seamless\s+(?:experience|integration)|revolutionize\s+your|next-level\s+solution|game[- ]changer|transform\s+your\s+business|step\s+into\s+the\s+future|redefining\s+excellence|discover\s+more)\b/i;
const PLACEHOLDER_COPY_RE = /\b(lorem\s+ipsum|dolor\s+sit\s+amet|insert\s+headline\s+here|your\s+title\s+here)\b/i;

export interface DesignLintViolation {
  code: DesignLintCode;
  severity: 'hard' | 'soft';
  layerIds: string[];
  message: string;
}

export interface DesignLintOptions {
  /** Only report violations involving at least one of these layer IDs (agent-touched layers). */
  focusLayerIds?: Iterable<string>;
  minBodyContrast?: number;
  minHeadingContrast?: number;
  /** Optional Studio Rules (AGENTS.md) enforced deterministically on every edit. */
  studioRules?: StudioRules | null;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function layerBox(layer: Layer): Box {
  const w = Math.max(1, layer.width || 1);
  const h =
    layer.type === 'text' ? Math.max(1, estimateTextHeight(layer as TextLayer)) : Math.max(1, layer.height || 1);
  return { x: layer.x || 0, y: layer.y || 0, w, h };
}

function overlapArea(a: Box, b: Box): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ix * iy;
}

function shortName(layer: Layer): string {
  const label =
    layer.name || (layer.type === 'text' ? String((layer as TextLayer).text || '').slice(0, 24) : layer.type);
  return `"${label}" (${layer.id})`;
}

/**
 * Collects deterministic design violations on an artboard, optionally scoped to the layers
 * the agent touched this turn so the agent never fights pre-existing user design choices.
 */
export function collectAgentDesignViolations(
  artboard: Artboard | null | undefined,
  options: DesignLintOptions = {}
): DesignLintViolation[] {
  if (!artboard || !Array.isArray(artboard.layers) || artboard.layers.length === 0) {
    return [];
  }
  const focus = options.focusLayerIds ? new Set(options.focusLayerIds) : null;
  const isFocused = (id: string) => !focus || focus.has(id);
  const minBody = options.minBodyContrast ?? 4.5;
  const minHeading = options.minHeadingContrast ?? 3.0;

  const artW = artboard.width || 1080;
  const artH = artboard.height || 1080;
  const safe = computeSafeZoneBounds(artW, artH);
  const bg = artboard.backgroundColor || '#0B0D14';
  const layers = artboard.layers;
  const violations: DesignLintViolation[] = [];

  const visibleText = layers
    .map((layer, index) => ({ layer, index }))
    .filter(
      ({ layer }) => layer.type === 'text' && layer.visible !== false && String((layer as TextLayer).text || '').trim()
    );

  // 1. Text-on-text collisions (>= 12% of the smaller box overlapping)
  for (let i = 0; i < visibleText.length; i++) {
    for (let j = i + 1; j < visibleText.length; j++) {
      const a = visibleText[i].layer;
      const b = visibleText[j].layer;
      if (!isFocused(a.id) && !isFocused(b.id)) {
        continue;
      }
      if (a.groupId && a.groupId === b.groupId) {
        continue;
      }
      const boxA = layerBox(a);
      const boxB = layerBox(b);
      const inter = overlapArea(boxA, boxB);
      const smaller = Math.min(boxA.w * boxA.h, boxB.w * boxB.h);
      if (smaller > 0 && inter / smaller >= 0.12) {
        violations.push({
          code: 'text_overlap',
          severity: 'hard',
          layerIds: [a.id, b.id],
          message: `Text ${shortName(a)} overlaps text ${shortName(b)} by ${Math.round((inter / smaller) * 100)}%. Move one below the other or reduce font size.`,
        });
      }
    }
  }

  // 2. Off-canvas clipping and channel safe-zone intrusion for focused foreground text
  for (const { layer } of visibleText) {
    if (!isFocused(layer.id)) {
      continue;
    }
    const box = layerBox(layer);
    const offCanvas = box.x < -2 || box.y < -2 || box.x + box.w > artW + 2 || box.y + box.h > artH + 2;
    if (offCanvas) {
      violations.push({
        code: 'off_canvas',
        severity: 'hard',
        layerIds: [layer.id],
        message: `Text ${shortName(layer)} is clipped off the ${artW}x${artH} artboard (box x=${Math.round(box.x)}, y=${Math.round(box.y)}, w=${Math.round(box.w)}, h=${Math.round(box.h)}).`,
      });
      continue;
    }
    const intrudes =
      box.x < safe.left - 1 ||
      box.y < safe.top - 1 ||
      box.x + box.w > safe.right + 1 ||
      box.y + box.h > safe.bottom + 1;
    if (intrudes) {
      violations.push({
        code: 'safe_zone',
        severity: safe.profile === 'vertical-reel-9-16' ? 'hard' : 'soft',
        layerIds: [layer.id],
        message: `Text ${shortName(layer)} sits outside the ${safe.profile} safe zone (keep inside x ${safe.left}-${safe.right}, y ${safe.top}-${safe.bottom}).`,
      });
    }
  }

  // 3. WCAG contrast on focused text against its real backdrop
  for (const { layer, index } of visibleText) {
    if (!isFocused(layer.id)) {
      continue;
    }
    const tl = layer as TextLayer;
    const isHeading = (tl.fontSize || 24) >= 36;
    const threshold = isHeading ? minHeading : minBody;
    const { color: backdrop, sitsOverImage } = resolveBackdropForText(tl, index, layers, bg);
    if (sitsOverImage && tl.textShadow) {
      continue;
    }
    const ratio = wcagContrastRatio(tl.color || '#FFFFFF', backdrop);
    if (ratio < threshold) {
      violations.push({
        code: 'low_contrast',
        severity: 'hard',
        layerIds: [tl.id],
        message: `Text ${shortName(tl)} color ${tl.color} on backdrop ${backdrop} has contrast ${ratio.toFixed(2)}:1 (needs ${threshold}:1). Pick a lighter/darker ink or add a scrim.`,
      });
    }
  }

  // 4. Studio Rules (AGENTS.md) enforcement: forbidden words, forbidden colors, preferred fonts
  if (options.studioRules) {
    violations.push(...lintArtboardAgainstStudioRules(artboard, options.studioRules, options.focusLayerIds));
  }

  // 5. Anti-Slop Copy, Font-Soup & Hierarchy checks
  for (const { layer } of visibleText) {
    if (!isFocused(layer.id)) {
      continue;
    }
    const textValue = String((layer as TextLayer).text || '');
    const placeholderMatch = textValue.match(PLACEHOLDER_COPY_RE);
    if (placeholderMatch) {
      violations.push({
        code: 'cliche_copy',
        severity: 'hard',
        layerIds: [layer.id],
        message: `Text ${shortName(layer)} contains placeholder copy ("${placeholderMatch[0]}"). Replace with real brief-specific copy.`,
      });
      continue;
    }
    const clicheMatch = textValue.match(AI_CLICHE_PHRASE_RE);
    if (clicheMatch) {
      violations.push({
        code: 'cliche_copy',
        severity: 'soft',
        layerIds: [layer.id],
        message: `Text ${shortName(layer)} uses generic AI buzzword copy ("${clicheMatch[0]}"). Rewrite with sharp, specific language.`,
      });
    }
  }

  const distinctFonts = new Set(
    visibleText
      .map(({ layer }) =>
        String((layer as TextLayer).fontFamily || '')
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  );
  if (distinctFonts.size > 3 && visibleText.some(({ layer }) => isFocused(layer.id))) {
    violations.push({
      code: 'font_soup',
      severity: 'soft',
      layerIds: visibleText.filter(({ layer }) => isFocused(layer.id)).map(({ layer }) => layer.id),
      message: `Artboard mixes ${distinctFonts.size} distinct font families. Consolidate to at most 2-3 cohesive fonts.`,
    });
  }

  const hierarchyText = focus ? visibleText.filter(({ layer }) => isFocused(layer.id)) : visibleText;
  if (hierarchyText.length >= 2) {
    const sizes = hierarchyText
      .map(({ layer }) => Number((layer as TextLayer).fontSize) || 0)
      .filter((s) => s > 0)
      .sort((a, b) => b - a);
    if (sizes.length >= 2 && sizes[0] >= 28 && sizes[0] / Math.max(1, sizes[sizes.length - 1]) < 1.6) {
      violations.push({
        code: 'weak_hierarchy',
        severity: 'soft',
        layerIds: [hierarchyText[0].layer.id],
        message: `Weak typography scale contrast (largest ${sizes[0]}px vs smallest ${sizes[sizes.length - 1]}px). Make the headline at least 2.2x larger than supporting copy.`,
      });
    }
  }

  return violations;
}

export function countHardViolations(violations: DesignLintViolation[]): number {
  return violations.filter((v) => v.severity === 'hard').length;
}

/** Formats raw violations as a compact observation block for the ReAct loop. */
export function formatDesignLintFeedback(violations: DesignLintViolation[], maxItems = 8): string {
  if (violations.length === 0) {
    return 'DESIGN LINT: passed (no overlaps, clipping, or contrast failures on edited layers).';
  }
  const lines = violations
    .slice(0, maxItems)
    .map((v, i) => `${i + 1}. [${v.severity.toUpperCase()} ${v.code}] ${v.message}`);
  const extra = violations.length > maxItems ? `\n(+${violations.length - maxItems} more)` : '';
  return `DESIGN LINT FAILED on your edits (${violations.length} issue(s)). Fix every HARD issue with your tools before finishing:\n${lines.join('\n')}${extra}`;
}
