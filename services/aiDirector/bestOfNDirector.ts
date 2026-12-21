/**
 * Best-of-N with Independent Judge (Roadmap Phase 2, Item 5 / G7)
 *
 * For "make it better", "give me options", or "restyle" requests:
 *   1. Produces 3 distinct candidate artboard variants in parallel (off-canvas).
 *   2. Optionally renders lightweight preview thumbnails in browser.
 *   3. Scores all 3 using the Independent Cross-Model Critic Panel (EQI + 4-axis DRS + Studio Rules).
 *   4. Picks the highest-scoring winner and returns the 2 runner-ups as 1-click swipeable alternatives.
 */

import type { Artboard, Layer, ShapeLayer, TextLayer } from '../../types';
import { renderLayersToDataUrl } from '../../utils/designSnapshot';
import {
  runCriticPanelSubagent,
  runLayoutArchitectSubagent,
  selectIndependentJudgeModel,
  type CriticPanelResult,
} from './specialistSubagents';
import type { StudioRules } from './studioRulesEngine';

export interface BestOfNCandidate {
  id: string;
  label: string;
  direction: string;
  isWinner: boolean;
  score: number;
  scores: CriticPanelResult['scores'];
  judgeModel: string;
  rationale: string;
  previewDataUrl?: string;
  artboard: Artboard;
}

export interface BestOfNResult {
  winner: BestOfNCandidate;
  candidates: BestOfNCandidate[];
  judgeModel: string;
  summary: string;
}

interface CandidateDirectionSpec {
  id: string;
  label: string;
  direction: string;
  backgroundColor: string;
  headlineColor: string;
  bodyColor: string;
  accentColor: string;
  headlineFont: string;
  bodyFont: string;
  headlineWeight: string;
  textAlign: 'left' | 'center';
}

const BEST_OF_N_RE =
  /\b(make (it|this) (better|pop|cleaner|pro|professional|premium)|give me (3 )?options|show (me )?(3 )?(options|variations|variants|directions)|best of (3|n)|explore (styles|directions|options)|restyle (this|it) with options)\b/i;

export function shouldRunBestOfN(prompt: string, board: Artboard | null | undefined): boolean {
  if (!board || !Array.isArray(board.layers) || board.layers.length === 0) {
    return false;
  }
  return BEST_OF_N_RE.test((prompt || '').trim());
}

function pickAllowedColor(preferred: string, fallback: string, forbiddenSet: Set<string>): string {
  if (!forbiddenSet.has(preferred.toUpperCase())) {
    return preferred;
  }
  return !forbiddenSet.has(fallback.toUpperCase()) ? fallback : '#FFFFFF';
}

function buildDirections(rules?: StudioRules | null): CandidateDirectionSpec[] {
  const forbidden = new Set((rules?.enabled ? rules.forbiddenColors : []).map((c) => c.toUpperCase()));
  const prefFont1 = rules?.enabled && rules.preferredFonts[0] ? rules.preferredFonts[0] : null;
  const prefFont2 = rules?.enabled && rules.preferredFonts[1] ? rules.preferredFonts[1] : prefFont1;

  return [
    {
      id: 'cand_gold_editorial',
      label: 'Royal Gold Impact',
      direction: 'High-contrast dark royal palette with warm gold headline and structured safe-zone rhythm.',
      backgroundColor: pickAllowedColor('#0B1024', '#0E0E14', forbidden),
      headlineColor: pickAllowedColor('#F5C542', '#FFFFFF', forbidden),
      bodyColor: pickAllowedColor('#F1F5F9', '#FFFFFF', forbidden),
      accentColor: pickAllowedColor('#D97706', '#F59E0B', forbidden),
      headlineFont: prefFont1 || 'Montserrat',
      bodyFont: prefFont2 || 'Inter',
      headlineWeight: '900',
      textAlign: 'left',
    },
    {
      id: 'cand_swiss_light',
      label: 'Clean Editorial Light',
      direction: 'Airy off-white canvas with deep charcoal typography, crisp alignment, and balanced whitespace.',
      backgroundColor: pickAllowedColor('#F8FAFC', '#FFFFFF', forbidden),
      headlineColor: pickAllowedColor('#0F172A', '#111111', forbidden),
      bodyColor: pickAllowedColor('#334155', '#1E293B', forbidden),
      accentColor: pickAllowedColor('#4F46E5', '#2563EB', forbidden),
      headlineFont: prefFont1 || 'Space Grotesk',
      bodyFont: prefFont2 || 'Inter',
      headlineWeight: '800',
      textAlign: 'left',
    },
    {
      id: 'cand_kinetic_night',
      label: 'Vibrant Night Glow',
      direction: 'Deep midnight violet canvas with centered display typography and high-energy accent contrast.',
      backgroundColor: pickAllowedColor('#120826', '#090910', forbidden),
      headlineColor: pickAllowedColor('#FFFFFF', '#F8FAFC', forbidden),
      bodyColor: pickAllowedColor('#E2E8F0', '#FFFFFF', forbidden),
      accentColor: pickAllowedColor('#F43F5E', '#38BDF8', forbidden),
      headlineFont: prefFont1 || 'Bebas Neue',
      bodyFont: prefFont2 || 'Montserrat',
      headlineWeight: '800',
      textAlign: 'center',
    },
  ];
}

function applyDirectionCandidate(
  sourceBoard: Artboard,
  spec: CandidateDirectionSpec,
  rules?: StudioRules | null
): Artboard {
  const cloned: Artboard = structuredClone(sourceBoard);
  cloned.backgroundColor = spec.backgroundColor;

  // 1. Run Layout Architect constraint solver on the cloned board for clean non-overlapping geometry
  const layout = runLayoutArchitectSubagent(cloned, { studioRules: rules });
  const patchMap = new Map(layout.patches.map((p) => [p.id, p.updates]));

  const textIdsBySize = cloned.layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
    .sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24))
    .map((l) => l.id);
  const heroTextId = textIdsBySize[0];

  cloned.layers = cloned.layers.map((layer): Layer => {
    const layoutPatch = patchMap.get(layer.id) || {};
    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const isHero = tl.id === heroTextId;
      return {
        ...tl,
        ...(layoutPatch as Partial<TextLayer>),
        color: isHero ? spec.headlineColor : spec.bodyColor,
        fontFamily: isHero ? spec.headlineFont : spec.bodyFont,
        fontWeight: isHero ? spec.headlineWeight : tl.fontWeight || '600',
        textAlign: spec.textAlign,
      } as TextLayer;
    }
    if (layer.type === 'rectangle' || layer.type === 'circle') {
      const sl = layer as ShapeLayer;
      const isFullBg = sl.width >= (cloned.width || 1080) * 0.9 && sl.height >= (cloned.height || 1080) * 0.9;
      return {
        ...sl,
        color: isFullBg ? spec.backgroundColor : spec.accentColor,
      };
    }
    return layer;
  });

  return cloned;
}

async function renderCandidatePreview(board: Artboard): Promise<string | undefined> {
  const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  if (isTestEnv || typeof document === 'undefined') {
    return undefined;
  }
  try {
    const url = await Promise.race([
      renderLayersToDataUrl(board.layers || [], board.width || 1080, board.height || 1080, {
        maxSide: 320,
        background: board.backgroundColor || '#0B0D14',
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 900)),
    ]);
    return typeof url === 'string' && url.startsWith('data:image/') ? url : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Generates 3 parallel candidate artboards, scores each with the independent Critic Panel,
 * selects the winner, and returns all 3 ranked candidates for swipeable switching.
 */
export async function runBestOfNExploration(
  _prompt: string,
  sourceBoard: Artboard,
  options: { studioRules?: StudioRules | null; generatorModel?: string | null } = {}
): Promise<BestOfNResult> {
  const judgeModel = selectIndependentJudgeModel(options.generatorModel);
  const specs = buildDirections(options.studioRules);

  const evaluated = await Promise.all(
    specs.map(async (spec) => {
      const candidateBoard = applyDirectionCandidate(sourceBoard, spec, options.studioRules);
      const [critic, previewDataUrl] = await Promise.all([
        Promise.resolve(
          runCriticPanelSubagent(candidateBoard, {
            studioRules: options.studioRules,
            generatorModel: options.generatorModel,
          })
        ),
        renderCandidatePreview(candidateBoard),
      ]);

      return {
        id: spec.id,
        label: spec.label,
        direction: spec.direction,
        isWinner: false,
        score: critic.overallScore,
        scores: critic.scores,
        judgeModel: critic.judgeModel,
        rationale:
          critic.issues.length === 0
            ? `${spec.direction} Passed all hierarchy, contrast, and rules checks.`
            : `${spec.direction} Notes: ${critic.issues[0]}`,
        previewDataUrl,
        artboard: candidateBoard,
      } as BestOfNCandidate;
    })
  );

  evaluated.sort((a, b) => b.score - a.score);
  if (evaluated[0]) {
    evaluated[0].isWinner = true;
  }

  const winner = evaluated[0];
  const summary = `Explored 3 design directions in parallel and judged them with ${judgeModel}. Applied "${winner.label}" (${winner.score}/100) — tap any runner-up below to switch instantly.`;

  return {
    winner,
    candidates: evaluated,
    judgeModel,
    summary,
  };
}
