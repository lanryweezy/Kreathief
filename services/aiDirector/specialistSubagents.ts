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
import { AI_MODEL_ROLES } from '../../config/aiModelRegistry';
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
    return AI_MODEL_ROLES.reasoning;
  }
  if (gen.startsWith('anthropic/') || gen.includes('claude')) {
    return AI_MODEL_ROLES.vision;
  }
  if (gen.startsWith('openai/') || gen.includes('gpt')) {
    return AI_MODEL_ROLES.vision;
  }
  return AI_MODEL_ROLES.vision;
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

const COPYWRITER_SLOP_RE =
  /\b(?:elevate\s+your|unleash\s+(?:the\s+power\s+of|your)|unlock\s+(?:your\s+potential|the\s+power)|experience\s+the\s+future|crafted\s+with\s+passion|seamless\s+experience|revolutionize\s+your|next-level\s+solution|discover\s+more)\b/gi;

function scrubCopywriterSlop(text: string): string {
  return String(text || '')
    .replace(COPYWRITER_SLOP_RE, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s.,;:—-]+|[\s,;—-]+$/g, '')
    .trim();
}

function stripForbiddenWords(text: string, rules?: StudioRules | null): string {
  let out = scrubCopywriterSlop(text);
  if (!rules?.enabled || !rules.forbiddenWords.length) {
    return out;
  }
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
Keep headline <= 5 punchy words. NEVER use AI buzzword cliches ("Elevate", "Unleash", "Unlock", "Seamless", "Experience the future", "Crafted with passion", "Discover more"). Never invent dates, prices, or phone numbers not in the brief or existing text.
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
        const cleanHeadline = stripForbiddenWords(String(parsed.headline), rules);
        const cleanSub = stripForbiddenWords(String(parsed.subheadline || existingTexts[1] || ''), rules);
        const cleanCta = stripForbiddenWords(String(parsed.cta || 'Reserve Your Spot'), rules);
        if (cleanHeadline) {
          return {
            voice,
            usedPidgin: allowPidgin,
            headline: cleanHeadline,
            subheadline: cleanSub,
            cta:
              cleanCta ||
              (voice === 'streetwear-hype'
                ? 'SHOP THE DROP'
                : voice === 'corporate-fintech'
                  ? 'LEARN MORE'
                  : 'GET STARTED'),
            rationale: String(parsed.rationale || `Crafted in ${voice} voice.`),
          };
        }
      }
    } catch {
      // Fall back to deterministic voice templates below
    }
  }

  // Deterministic high-craft voice fallbacks (offline-safe, zero AI buzzword cliches)
  const fallbackHeadline =
    existingTexts[0] ||
    (voice === 'nigerian-church'
      ? 'NIGHT OF DOMINION'
      : voice === 'lagos-club'
        ? allowPidgin
          ? 'LAGOS SHUTDOWN -- NO SLEEP'
          : 'DETTY DECEMBER LIVE'
        : voice === 'streetwear-hype'
          ? 'ARCHIVE CAPSULE 04'
          : voice === 'luxury-editorial'
            ? 'TIMELESS FORM'
            : voice === 'corporate-fintech'
              ? 'BUILT TO SCALE'
              : voice === 'food-hospitality'
                ? allowPidgin
                  ? 'CHOP LIFE PROPERLY'
                  : 'FRESH FROM THE FLAME'
                : 'BUILT FOR CRAFT');

  const fallbackSub =
    existingTexts[1] ||
    (voice === 'nigerian-church'
      ? 'An Encounter of Grace, Power & Fresh Oil'
      : voice === 'lagos-club'
        ? allowPidgin
          ? 'Top Lagos DJs • Afrobeats & Amapiano Till Dawn'
          : 'Live DJ Lineup • Afrobeats, Amapiano & VIP Bottles'
        : voice === 'luxury-editorial'
          ? 'Sculpted in restraint, shaped for presence'
          : voice === 'corporate-fintech'
            ? 'Clarity, precision, and speed for modern teams'
            : voice === 'food-hospitality'
              ? 'Hot Smoky Jollof, Grills & Chilled Drinks Daily'
              : 'Sharp visual hierarchy and print-ready precision in minutes');

  const fallbackCta =
    voice === 'nigerian-church'
      ? 'COME EXPECTANT • FREE ENTRY'
      : voice === 'lagos-club'
        ? allowPidgin
          ? 'BOOK YOUR TABLE SHARP'
          : 'RESERVE VIP TABLE'
        : voice === 'streetwear-hype'
          ? 'SHOP THE DROP'
          : voice === 'luxury-editorial'
            ? 'EXPLORE COLLECTION'
            : voice === 'corporate-fintech'
              ? 'LEARN MORE'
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
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false && !l.locked)
    .sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24) || a.y - b.y);

  const availH = Math.max(180, safe.bottom - safe.top - 24);
  const rawSpecs = textLayers.map((tl, idx) => {
    const isHero = idx === 0;
    const isFooter = idx === textLayers.length - 1 && textLayers.length >= 3;
    const targetSize = isHero
      ? Math.max(52, Math.min(92, Math.round(artW * 0.068)))
      : isFooter
        ? Math.max(20, Math.min(28, Math.round(artW * 0.022)))
        : Math.max(26, Math.min(38, Math.round(artW * 0.032)));
    const width = Math.min(innerW, Math.max(280, Math.round(tl.width || innerW * 0.88)));
    const estimatedH = Math.max(40, Math.round(estimateTextHeight({ ...tl, fontSize: targetSize, width })));
    const gapAfter = isFooter ? 0 : isHero ? 22 : 16;
    return { tl, isHero, isFooter, targetSize, width, estimatedH, gapAfter };
  });

  const totalNeeded = rawSpecs.reduce((sum, s) => sum + s.estimatedH + s.gapAfter, 0);
  const densityScale = totalNeeded > availH ? Math.max(0.84, availH / totalNeeded) : 1;

  const patches: LayoutPatch[] = [];
  let cursorY = safe.top + 16;

  rawSpecs.forEach((spec) => {
    const scaledSize = spec.isHero
      ? Math.max(44, Math.round(spec.targetSize * Math.min(1, densityScale + 0.06)))
      : Math.max(16, Math.round(spec.targetSize * densityScale));
    const x = Math.max(
      safe.left,
      Math.min(
        safe.right - spec.width,
        Math.round(spec.tl.x < safe.left || spec.tl.x + spec.width > safe.right ? safe.left : spec.tl.x)
      )
    );
    const estimatedH = Math.max(
      28,
      Math.round(estimateTextHeight({ ...spec.tl, fontSize: scaledSize, width: spec.width }))
    );
    const y = spec.isFooter
      ? Math.min(safe.bottom - estimatedH - 8, Math.max(cursorY + 12, safe.bottom - estimatedH - 20))
      : cursorY;

    const updates: Record<string, any> = {
      x,
      y: Math.max(safe.top, Math.min(safe.bottom - estimatedH, y)),
      width: spec.width,
      height: estimatedH,
      fontSize: scaledSize,
    };
    if (preferredFont && spec.isHero) {
      updates.fontFamily = preferredFont;
    }
    patches.push({ id: spec.tl.id, updates });
    cursorY = Math.min(safe.bottom - 28, updates.y + estimatedH + Math.round(spec.gapAfter * densityScale));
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
    'nigerian-church': '#0B132B',
    'lagos-club': '#101113',
    'luxury-editorial': '#F4EFE6',
    'streetwear-hype': '#111216',
    'food-hospitality': '#1B1410',
    'corporate-fintech': '#F7F5F0',
    balanced: '#101113',
    custom: '#101113',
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
  const fontSoupCount = violations.filter((v) => v.code === 'font_soup').length;
  const weakHierarchyCount = violations.filter((v) => v.code === 'weak_hierarchy').length;
  hierarchy -= overlapCount * 28 + fontSoupCount * 14 + weakHierarchyCount * 16;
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

  // Axis 4: Brand, Copy Anti-Slop & Studio Rules compliance
  let brand = 94;
  const ruleViolations = violations.filter(
    (v) =>
      v.code === 'forbidden_word' ||
      v.code === 'forbidden_color' ||
      v.code === 'non_preferred_font' ||
      v.code === 'cliche_copy'
  );
  for (const rv of ruleViolations) {
    brand -= rv.severity === 'hard' ? 35 : 14;
  }
  brand = Math.max(0, Math.min(100, brand));

  const overallScore = Math.round(hierarchy * 0.28 + contrast * 0.32 + whitespace * 0.22 + brand * 0.18);
  const hardCount = countHardViolations(violations);
  // Prioritize hard layout/contrast violations ahead of soft style warnings
  const prioritizedViolations = [...violations].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'hard' ? -1 : 1
  );
  const issues = prioritizedViolations.map((v) => v.message);
  if (sizes.length >= 2 && sizes[0] / Math.max(1, sizes[sizes.length - 1]) < 1.35) {
    issues.push('Typography hierarchy is flat: increase headline size relative to body copy.');
  }

  const topFixes = Array.from(new Set(issues)).slice(0, 3);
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
