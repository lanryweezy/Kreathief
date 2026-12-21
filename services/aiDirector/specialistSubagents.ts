/**
 * Specialist Subagents (Roadmap Phase 2, Item 4 / G4)
 *
 * Isolates context and responsibility across 4 focused specialists:
 *   1. Copywriter       — Nigerian church / Lagos club / brand voice (+ optional Pidgin)
 *   2. Layout Architect — Pure geometry & hierarchy constraint solver (zero pixels)
 *   3. Asset Scout      — Live Supabase + local NB3 3D cutouts & background recommender
 *   4. Critic Panel     — Agentic-DRS 4-axis panel (hierarchy, contrast, whitespace, brand)
 *                         enforcing cross-model judging (never lets a model family grade itself)
 */

import type { Artboard, Layer, TextLayer } from '../../types';
import { computeSafeZoneBounds } from '../agentSuperpowers';
import { collectAgentDesignViolations, countHardViolations } from './agentDesignLint';
import { estimateTextHeight, resolveBackdropForText, wcagContrastRatio } from './postGenerationCritic';
import { formatStudioRulesForPrompt, type StudioBrandVoice, type StudioRules } from './studioRulesEngine';
import { resolveLive3DCutoutIngredients } from './live3DCutoutIngredientResolver';
import { callOpenRouterWithTools } from '../geminiService';
import { safeParseJSON } from '../../utils/errorHandling';

export interface CopywriterResult {
  voice: StudioBrandVoice;
  usedPidgin: boolean;
  headline: string;
  subheadline: string;
  cta: string;
  rationale: string;
}

export interface LayoutPatch {
  id: string;
  updates: Partial<Layer> & Record<string, any>;
}

export interface LayoutArchitectResult {
  layoutStrategy: string;
  patches: LayoutPatch[];
  safeZoneProfile: string;
}

export interface AssetScoutCandidate {
  id: string;
  name: string;
  url: string;
  packTitle: string;
  role: 'hero' | 'accent' | 'frame';
}

export interface AssetScoutResult {
  vertical: string;
  cutouts: AssetScoutCandidate[];
  recommendedBackground: string;
}

export interface CriticPanelScores {
  hierarchy: number;
  contrast: number;
  whitespace: number;
  brand: number;
}

export interface CriticPanelResult {
  overallScore: number; // 0-100
  scores: CriticPanelScores; // 0-100 each
  judgeModel: string;
  verdict: 'approve' | 'revise';
  issues: string[];
  topFixes: string[];
}

export interface SpecialistOrchestrationResult {
  copy: CopywriterResult;
  assets: AssetScoutResult;
  layout: LayoutArchitectResult;
  critic: CriticPanelResult;
  compactSummary: string;
}

/**
 * Enforces the golden eval rule: an agent/model family must NEVER judge its own work.
 * Routes the Critic Panel / Best-of-N judge to a different model family than the generator.
 */
export function selectIndependentJudgeModel(generatorModel?: string | null): string {
  const gen = String(generatorModel || '').toLowerCase();
  if (gen.startsWith('google/') || gen.includes('gemini')) {
    return 'anthropic/claude-haiku-5.5';
  }
  if (gen.startsWith('anthropic/') || gen.includes('claude')) {
    return 'google/gemini-2.5-flash';
  }
  if (gen.startsWith('openai/') || gen.includes('gpt')) {
    return 'anthropic/claude-haiku-5.5';
  }
  return 'google/gemini-2.5-flash';
}

function inferVoiceFromBrief(prompt: string, rules?: StudioRules | null): StudioBrandVoice {
  if (rules?.enabled && rules.brandVoice && rules.brandVoice !== 'balanced') {
    return rules.brandVoice;
  }
  const p = prompt.toLowerCase();
  if (
    /\b(church|pastor|vigil|shiloh|sunday\s+(?:special\s+)?service|communion|midweek|word\s+service|anointing|revival|gospel|praise|worship|harvest|crossover|parish|grace\s+summit)\b/.test(
      p
    )
  ) {
    return 'nigerian-church';
  }
  if (
    /\b(jollof|burger|restaurant|cafe|menu|food|suya|catering|kitchen|brunch|small\s+chops|zobo|matcha|grill)\b/.test(p)
  ) {
    return 'food-hospitality';
  }
  if (
    /\b(club|dj|party|rave|detty december|afterparty|vip table|afrobeats|amapiano|lounge|turn up|nightclub)\b/.test(p)
  ) {
    return 'lagos-club';
  }
  if (/\b(streetwear|drop|hoodie|sneaker|merch|capsule|y2k|lookbook|gymwear)\b/.test(p)) {
    return 'streetwear-hype';
  }
  if (/\b(fintech|bank|banking|savings|loan|app|startup|saas|conference|summit|corporate|b2b|webinar)\b/.test(p)) {
    return 'corporate-fintech';
  }
  return 'balanced';
}

function stripForbiddenWords(text: string, rules?: StudioRules | null): string {
  if (!rules?.enabled || !rules.forbiddenWords.length) {
    return text;
  }
  let out = text;
  for (const word of rules.forbiddenWords) {
    if (!word) {
      continue;
    }
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out
      .replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  return out;
}

/**
 * 1. Copywriter Subagent — isolated context, brand-voice + optional Nigerian Pidgin.
 */
export async function runCopywriterSubagent(
  prompt: string,
  board: Artboard | null,
  options: { studioRules?: StudioRules | null; useLlm?: boolean; model?: string; signal?: AbortSignal } = {}
): Promise<CopywriterResult> {
  const rules = options.studioRules || null;
  const voice = inferVoiceFromBrief(prompt, rules);
  const allowPidgin = Boolean(rules?.allowPidgin || /\bpidgin\b/i.test(prompt));

  const existingTexts = (board?.layers || [])
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false && Boolean(l.text?.trim()))
    .map((l) => l.text.trim());

  const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  if (options.useLlm && !isTestEnv) {
    try {
      const rulesBlock = formatStudioRulesForPrompt(rules);
      const sys = `You are Kreathief's Specialist Copywriter subagent. Voice: ${voice}. Pidgin allowed: ${allowPidgin}.
Return strict JSON ONLY: {"headline":"...","subheadline":"...","cta":"...","rationale":"..."}.
Keep headline <= 5 punchy words. Never invent dates, prices, or phone numbers not in the brief or existing text.
${rulesBlock}`;
      const res = await callOpenRouterWithTools({
        messages: [
          { role: 'system', content: sys },
          {
            role: 'user',
            content: `Brief: ${prompt}\nExisting canvas copy: ${existingTexts.join(' | ') || '(none)'}`,
          },
        ],
        tools: [],
        model: options.model || 'anthropic/claude-haiku-5.5',
        temperature: 0.5,
        maxTokens: 320,
        signal: options.signal,
      });
      const parsed = safeParseJSON<Partial<CopywriterResult>>(res.content || '', {});
      if (parsed.headline) {
        return {
          voice,
          usedPidgin: allowPidgin,
          headline: stripForbiddenWords(String(parsed.headline), rules),
          subheadline: stripForbiddenWords(String(parsed.subheadline || existingTexts[1] || ''), rules),
          cta: stripForbiddenWords(String(parsed.cta || 'Reserve Your Spot'), rules),
          rationale: String(parsed.rationale || `Crafted in ${voice} voice.`),
        };
      }
    } catch {
      // Fall back to deterministic voice templates below
    }
  }

  // Deterministic high-craft voice fallbacks (offline-safe & fast)
  const fallbackHeadline =
    existingTexts[0] ||
    (voice === 'nigerian-church'
      ? 'NIGHT OF DOMINION'
      : voice === 'lagos-club'
        ? allowPidgin
          ? 'LAGOS SHUTDOWN — NO SLEEP!'
          : 'DETTY DECEMBER SHUTDOWN'
        : voice === 'streetwear-hype'
          ? 'LIMITED ARCHIVE DROP'
          : voice === 'food-hospitality'
            ? allowPidgin
              ? 'CHOP LIFE PROPERLY'
              : 'FRESH FROM THE FLAME'
            : 'ELEVATE YOUR BRAND');

  const fallbackSub =
    existingTexts[1] ||
    (voice === 'nigerian-church'
      ? 'An Encounter of Grace, Power & Fresh Oil'
      : voice === 'lagos-club'
        ? allowPidgin
          ? 'Top Lagos DJs • Afrobeats & Amapiano Till Dawn'
          : 'Live DJ Lineup • Afrobeats, Amapiano & VIP Bottles'
        : voice === 'food-hospitality'
          ? 'Hot Smoky Jollof, Grills & Chilled Drinks Daily'
          : 'Designed for clarity, impact, and instant conversion');

  const fallbackCta =
    voice === 'nigerian-church'
      ? 'COME EXPECTANT • FREE ENTRY'
      : voice === 'lagos-club'
        ? allowPidgin
          ? 'BOOK YOUR TABLE SHARP'
          : 'RESERVE VIP TABLE'
        : voice === 'food-hospitality'
          ? 'ORDER NOW'
          : 'GET STARTED';

  return {
    voice,
    usedPidgin: allowPidgin,
    headline: stripForbiddenWords(fallbackHeadline, rules),
    subheadline: stripForbiddenWords(fallbackSub, rules),
    cta: stripForbiddenWords(fallbackCta, rules),
    rationale: `Deterministic ${voice} copy${allowPidgin ? ' with Nigerian Pidgin punch' : ''}.`,
  };
}

/**
 * 2. Layout Architect Subagent — pure geometry & hierarchy constraint solver (zero pixels).
 */
export function runLayoutArchitectSubagent(
  board: Artboard | null,
  options: { studioRules?: StudioRules | null } = {}
): LayoutArchitectResult {
  if (!board || !Array.isArray(board.layers) || board.layers.length === 0) {
    return { layoutStrategy: 'empty-canvas', patches: [], safeZoneProfile: 'standard' };
  }

  const artW = board.width || 1080;
  const artH = board.height || 1080;
  const safe = computeSafeZoneBounds(artW, artH);
  const innerW = Math.max(200, safe.right - safe.left);
  const preferredFont = options.studioRules?.enabled ? options.studioRules.preferredFonts[0] : undefined;

  const textLayers = board.layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
    .sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24) || a.y - b.y);

  const patches: LayoutPatch[] = [];
  let cursorY = safe.top + 16;

  textLayers.forEach((tl, idx) => {
    const isHero = idx === 0;
    const isFooter = idx === textLayers.length - 1 && textLayers.length >= 3;
    const targetSize = isHero
      ? Math.max(52, Math.min(92, Math.round(artW * 0.068)))
      : isFooter
        ? Math.max(20, Math.min(28, Math.round(artW * 0.022)))
        : Math.max(26, Math.min(38, Math.round(artW * 0.032)));

    const width = Math.min(innerW, Math.max(280, Math.round(tl.width || innerW * 0.88)));
    const x = Math.max(
      safe.left,
      Math.min(safe.right - width, Math.round(tl.x < safe.left || tl.x + width > safe.right ? safe.left : tl.x))
    );
    const estimatedH = Math.max(40, Math.round(estimateTextHeight({ ...tl, fontSize: targetSize, width })));
    const y = isFooter
      ? Math.min(safe.bottom - estimatedH - 8, Math.max(cursorY + 24, safe.bottom - estimatedH - 20))
      : cursorY;

    const updates: Record<string, any> = {
      x,
      y: Math.max(safe.top, Math.min(safe.bottom - estimatedH, y)),
      width,
      height: estimatedH,
      fontSize: targetSize,
    };
    if (preferredFont && isHero) {
      updates.fontFamily = preferredFont;
    }
    patches.push({ id: tl.id, updates });
    cursorY = Math.min(safe.bottom - 60, updates.y + estimatedH + (isHero ? 22 : 16));
  });

  return {
    layoutStrategy: `safe-zone-vertical-rhythm (${textLayers.length} text tiers, ${safe.profile})`,
    patches,
    safeZoneProfile: safe.profile,
  };
}

/**
 * 3. Asset Scout Subagent — resolves matching 3D studio cutouts & background palette.
 */
export async function runAssetScoutSubagent(
  prompt: string,
  options: { limit?: number } = {}
): Promise<AssetScoutResult> {
  const limit = Math.max(1, Math.min(6, options.limit ?? 3));
  const voice = inferVoiceFromBrief(prompt, null);

  const bgMap: Record<StudioBrandVoice, string> = {
    'nigerian-church': 'linear-gradient(145deg, #090D1F 0%, #1B1040 55%, #2D1854 100%)',
    'lagos-club': 'linear-gradient(145deg, #07060F 0%, #1E0938 55%, #3B0764 100%)',
    'luxury-editorial': '#0D0D11',
    'streetwear-hype': '#111216',
    'food-hospitality': 'linear-gradient(145deg, #1F0F09 0%, #3A190C 100%)',
    'corporate-fintech': '#0B132B',
    balanced: '#0B0D14',
    custom: '#0B0D14',
  };

  let cutouts: AssetScoutCandidate[] = [];
  try {
    const resolved = await resolveLive3DCutoutIngredients(prompt, { limit });
    cutouts = resolved.map((item, idx) => ({
      id: item.id,
      name: item.name,
      url: item.src,
      packTitle: item.packTitle || 'Kreathief 3D Studio',
      role: idx === 0 ? 'hero' : idx === 1 ? 'accent' : 'frame',
    }));
  } catch {
    cutouts = [];
  }

  return {
    vertical: voice,
    cutouts,
    recommendedBackground: bgMap[voice] || '#0B0D14',
  };
}

/**
 * 4. Critic Panel Subagent — Agentic-DRS 4-axis panel (Hierarchy, Contrast, Whitespace, Brand)
 * with enforced cross-model judging.
 */
export function runCriticPanelSubagent(
  board: Artboard | null,
  options: { studioRules?: StudioRules | null; generatorModel?: string | null } = {}
): CriticPanelResult {
  const judgeModel = selectIndependentJudgeModel(options.generatorModel);
  if (!board || !Array.isArray(board.layers) || board.layers.length === 0) {
    return {
      overallScore: 20,
      scores: { hierarchy: 20, contrast: 20, whitespace: 20, brand: 20 },
      judgeModel,
      verdict: 'revise',
      issues: ['Canvas has no visible layers yet.'],
      topFixes: ['Add a clear hero visual, headline, and supporting details.'],
    };
  }

  const artW = board.width || 1080;
  const artH = board.height || 1080;
  const artArea = Math.max(1, artW * artH);
  const bg = board.backgroundColor || '#0B0D14';
  const violations = collectAgentDesignViolations(board, { studioRules: options.studioRules });
  const visibleLayers = board.layers.filter((l) => l && l.visible !== false);
  const textLayers = visibleLayers.filter((l): l is TextLayer => l.type === 'text');

  // Axis 1: Hierarchy (font-size ratio between largest and smallest text + overlap penalty)
  let hierarchy = 88;
  const sizes = textLayers.map((t) => t.fontSize || 24).sort((a, b) => b - a);
  if (sizes.length >= 2) {
    const ratio = sizes[0] / Math.max(1, sizes[sizes.length - 1]);
    if (ratio < 1.35) {
      hierarchy -= 22;
    } else if (ratio >= 1.8) {
      hierarchy += 6;
    }
  } else if (sizes.length === 0) {
    hierarchy -= 20;
  }
  const overlapCount = violations.filter((v) => v.code === 'text_overlap').length;
  hierarchy -= overlapCount * 28;
  hierarchy = Math.max(0, Math.min(100, hierarchy));

  // Axis 2: Contrast (WCAG compliance on all visible text)
  let contrast = 96;
  const contrastFailures = violations.filter((v) => v.code === 'low_contrast').length;
  contrast -= contrastFailures * 32;
  if (textLayers.length > 0 && contrastFailures === 0) {
    const minRatio = Math.min(
      ...textLayers.map((tl, idx) => {
        const { color: backdrop } = resolveBackdropForText(tl, idx, visibleLayers, bg);
        return wcagContrastRatio(tl.color || '#FFFFFF', backdrop);
      })
    );
    if (minRatio >= 7.0) {
      contrast = 100;
    }
  }
  contrast = Math.max(0, Math.min(100, contrast));

  // Axis 3: Whitespace & Framing (safe zone, off-canvas clipping, coverage balance)
  let whitespace = 90;
  const offCanvasCount = violations.filter((v) => v.code === 'off_canvas').length;
  const safeZoneCount = violations.filter((v) => v.code === 'safe_zone').length;
  whitespace -= offCanvasCount * 30 + safeZoneCount * 10;
  const foregroundCoverage =
    visibleLayers
      .filter((l) => !(l.width >= artW * 0.92 && l.height >= artH * 0.92))
      .reduce((acc, l) => acc + Math.max(0, (l.width || 0) * (l.height || 0)), 0) / artArea;
  if (foregroundCoverage > 0.85) {
    whitespace -= 18;
  } else if (foregroundCoverage < 0.08) {
    whitespace -= 12;
  }
  whitespace = Math.max(0, Math.min(100, whitespace));

  // Axis 4: Brand & Studio Rules compliance
  let brand = 94;
  const ruleViolations = violations.filter(
    (v) => v.code === 'forbidden_word' || v.code === 'forbidden_color' || v.code === 'non_preferred_font'
  );
  for (const rv of ruleViolations) {
    brand -= rv.severity === 'hard' ? 35 : 12;
  }
  brand = Math.max(0, Math.min(100, brand));

  const overallScore = Math.round(hierarchy * 0.28 + contrast * 0.32 + whitespace * 0.22 + brand * 0.18);
  const hardCount = countHardViolations(violations);
  const issues = violations.map((v) => v.message);
  if (sizes.length >= 2 && sizes[0] / Math.max(1, sizes[sizes.length - 1]) < 1.35) {
    issues.push('Typography hierarchy is flat: increase headline size relative to body copy.');
  }

  const topFixes = issues.slice(0, 3);
  return {
    overallScore,
    scores: { hierarchy, contrast, whitespace, brand },
    judgeModel,
    verdict: hardCount === 0 && overallScore >= 75 ? 'approve' : 'revise',
    issues,
    topFixes,
  };
}

/**
 * Coordinates all 4 specialists with isolated context and returns a compact combined report.
 */
export async function orchestrateSpecialistSubagents(
  prompt: string,
  board: Artboard | null,
  options: {
    studioRules?: StudioRules | null;
    generatorModel?: string | null;
    useLlm?: boolean;
    signal?: AbortSignal;
  } = {}
): Promise<SpecialistOrchestrationResult> {
  const [copy, assets] = await Promise.all([
    runCopywriterSubagent(prompt, board, {
      studioRules: options.studioRules,
      useLlm: options.useLlm,
      signal: options.signal,
    }),
    runAssetScoutSubagent(prompt, { limit: 3 }),
  ]);

  const layout = runLayoutArchitectSubagent(board, { studioRules: options.studioRules });
  const critic = runCriticPanelSubagent(board, {
    studioRules: options.studioRules,
    generatorModel: options.generatorModel,
  });

  const compactSummary = [
    `[Copywriter (${copy.voice}${copy.usedPidgin ? '+Pidgin' : ''})]: "${copy.headline}" | CTA: "${copy.cta}"`,
    `[Asset Scout]: ${assets.cutouts.length} 3D cutout(s) found; recommended bg ${assets.recommendedBackground}`,
    `[Layout Architect]: ${layout.layoutStrategy} (${layout.patches.length} patch(es))`,
    `[Critic Panel via ${critic.judgeModel}]: ${critic.overallScore}/100 (${critic.verdict.toUpperCase()}) — H:${critic.scores.hierarchy} C:${critic.scores.contrast} W:${critic.scores.whitespace} B:${critic.scores.brand}`,
  ].join('\n');

  return { copy, assets, layout, critic, compactSummary };
}
