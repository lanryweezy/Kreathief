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
import { getHexContrastRatio } from '../../lib/utils';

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

function buildDirections(rules?: StudioRules | null, prompt = ''): CandidateDirectionSpec[] {
  const forbidden = new Set((rules?.enabled ? rules.forbiddenColors : []).map((c) => c.toUpperCase()));
  const prefFont1 = rules?.enabled && rules.preferredFonts[0] ? rules.preferredFonts[0] : null;
  const prefFont2 = rules?.enabled && rules.preferredFonts[1] ? rules.preferredFonts[1] : prefFont1;
  const lower = prompt.toLowerCase();

  const isLuxuryOrFashion = /\b(luxury|perfume|oud|fashion|editorial|vogue|jewelry|skincare|boutique|watch)\b/.test(
    lower
  );
  const isFood = /\b(food|restaurant|jollof|burger|grill|suya|coffee|bakery|cafe|menu|catering|kitchen)\b/.test(lower);
  const isClubOrEvent = /\b(club|dj|concert|festival|rave|detty|nightlife|party|afrobeats|amapiano|live)\b/.test(lower);
  const isChurch = /\b(church|gospel|sunday\s+service|vigil|shiloh|pastor|revival|worship|praise|fellowship)\b/.test(
    lower
  );

  if (isLuxuryOrFashion) {
    return [
      {
        id: 'cand_travertine_editorial',
        label: 'Warm Travertine Editorial',
        direction: 'Asymmetric warm stone gallery ground with espresso serif masthead and muted bronze accents.',
        backgroundColor: pickAllowedColor('#F4EFE6', '#FAF7F2', forbidden),
        headlineColor: pickAllowedColor('#1A1512', '#111111', forbidden),
        bodyColor: pickAllowedColor('#43382E', '#292524', forbidden),
        accentColor: pickAllowedColor('#8C5A2B', '#A16207', forbidden),
        headlineFont: prefFont1 || 'Cormorant Garamond',
        bodyFont: prefFont2 || 'Plus Jakarta Sans',
        headlineWeight: '700',
        textAlign: 'left',
      },
      {
        id: 'cand_obsidian_monograph',
        label: 'Obsidian Gallery Noir',
        direction:
          'Matte obsidian studio ground with ivory editorial serif typography and restrained champagne highlights.',
        backgroundColor: pickAllowedColor('#111113', '#09090B', forbidden),
        headlineColor: pickAllowedColor('#F5F0E6', '#FFFFFF', forbidden),
        bodyColor: pickAllowedColor('#C8C2B8', '#E4E4E7', forbidden),
        accentColor: pickAllowedColor('#C6A36E', '#D4AF37', forbidden),
        headlineFont: prefFont1 || 'Playfair Display',
        bodyFont: prefFont2 || 'DM Sans',
        headlineWeight: '700',
        textAlign: 'center',
      },
      {
        id: 'cand_swiss_alabaster',
        label: 'Swiss Alabaster Minimal',
        direction: 'Crisp off-white monograph grid with neo-grotesk display hierarchy and high-contrast ink.',
        backgroundColor: pickAllowedColor('#F8F7F4', '#FFFFFF', forbidden),
        headlineColor: pickAllowedColor('#141414', '#0F172A', forbidden),
        bodyColor: pickAllowedColor('#44403C', '#334155', forbidden),
        accentColor: pickAllowedColor('#991B1B', '#B84A27', forbidden),
        headlineFont: prefFont1 || 'Space Grotesk',
        bodyFont: prefFont2 || 'DM Sans',
        headlineWeight: '800',
        textAlign: 'left',
      },
    ];
  }

  if (isFood) {
    return [
      {
        id: 'cand_terracotta_kitchen',
        label: 'Terracotta & Warm Cream',
        direction: 'Appetizing warm cream menu ground with roasted espresso display type and burnt terracotta CTA.',
        backgroundColor: pickAllowedColor('#FBF5EC', '#FFFBEB', forbidden),
        headlineColor: pickAllowedColor('#231710', '#1C1917', forbidden),
        bodyColor: pickAllowedColor('#574133', '#44403C', forbidden),
        accentColor: pickAllowedColor('#C2410C', '#B45309', forbidden),
        headlineFont: prefFont1 || 'Fraunces',
        bodyFont: prefFont2 || 'DM Sans',
        headlineWeight: '800',
        textAlign: 'left',
      },
      {
        id: 'cand_charcoal_ember',
        label: 'Smoky Charcoal Grill',
        direction: 'Rich cast-iron charcoal backdrop with warm amber display headline and crisp white pricing copy.',
        backgroundColor: pickAllowedColor('#161311', '#111111', forbidden),
        headlineColor: pickAllowedColor('#F59E0B', '#FDE68A', forbidden),
        bodyColor: pickAllowedColor('#F5F0EB', '#FFFFFF', forbidden),
        accentColor: pickAllowedColor('#EA580C', '#D97706', forbidden),
        headlineFont: prefFont1 || 'Bebas Neue',
        bodyFont: prefFont2 || 'Plus Jakarta Sans',
        headlineWeight: '800',
        textAlign: 'center',
      },
      {
        id: 'cand_botanical_bistro',
        label: 'Fresh Bistro Olive',
        direction: 'Deep olive-forest editorial palette with warm linen type and crisp menu readability.',
        backgroundColor: pickAllowedColor('#1B2A22', '#14241C', forbidden),
        headlineColor: pickAllowedColor('#F7F3E9', '#FFFFFF', forbidden),
        bodyColor: pickAllowedColor('#D8E2DC', '#E2E8F0', forbidden),
        accentColor: pickAllowedColor('#E07A5F', '#F59E0B', forbidden),
        headlineFont: prefFont1 || 'Playfair Display',
        bodyFont: prefFont2 || 'DM Sans',
        headlineWeight: '700',
        textAlign: 'left',
      },
    ];
  }

  if (isClubOrEvent) {
    return [
      {
        id: 'cand_vermilion_poster',
        label: 'Charcoal & Vermilion Poster',
        direction:
          'Matte charcoal concert poster with monumental vermilion condensed masthead and sharp off-white details.',
        backgroundColor: pickAllowedColor('#101113', '#0B0B0D', forbidden),
        headlineColor: pickAllowedColor('#FF3B1F', '#F97316', forbidden),
        bodyColor: pickAllowedColor('#F5F3EF', '#FFFFFF', forbidden),
        accentColor: pickAllowedColor('#FF3B1F', '#EF4444', forbidden),
        headlineFont: prefFont1 || 'Bebas Neue',
        bodyFont: prefFont2 || 'Space Grotesk',
        headlineWeight: '900',
        textAlign: 'center',
      },
      {
        id: 'cand_acid_kinetic',
        label: 'Kinetic Acid Brutalist',
        direction: 'Deep carbon ground with high-voltage acid-lime display type and tight left-aligned rave grid.',
        backgroundColor: pickAllowedColor('#0B0C0E', '#09090B', forbidden),
        headlineColor: pickAllowedColor('#D9FF3F', '#FACC15', forbidden),
        bodyColor: pickAllowedColor('#F4F4F5', '#FFFFFF', forbidden),
        accentColor: pickAllowedColor('#D9FF3F', '#22C55E', forbidden),
        headlineFont: prefFont1 || 'Syne',
        bodyFont: prefFont2 || 'Plus Jakarta Sans',
        headlineWeight: '800',
        textAlign: 'left',
      },
      {
        id: 'cand_zine_paper',
        label: 'Editorial Zine Print',
        direction: 'High-contrast raw newsprint ground with bold black display ink and cobalt ticket highlights.',
        backgroundColor: pickAllowedColor('#EFECE6', '#F8FAFC', forbidden),
        headlineColor: pickAllowedColor('#111111', '#0F172A', forbidden),
        bodyColor: pickAllowedColor('#27272A', '#334155', forbidden),
        accentColor: pickAllowedColor('#1D4ED8', '#DC2626', forbidden),
        headlineFont: prefFont1 || 'Bebas Neue',
        bodyFont: prefFont2 || 'Space Grotesk',
        headlineWeight: '900',
        textAlign: 'left',
      },
    ];
  }

  if (isChurch) {
    return [
      {
        id: 'cand_royal_cathedral',
        label: 'Royal Sapphire & Gold',
        direction: 'Reverent deep sapphire ground with luminous gold headline and crystal-clear service footer.',
        backgroundColor: pickAllowedColor('#0B132B', '#0F172A', forbidden),
        headlineColor: pickAllowedColor('#F5C542', '#FDE047', forbidden),
        bodyColor: pickAllowedColor('#F1F5F9', '#FFFFFF', forbidden),
        accentColor: pickAllowedColor('#D97706', '#F59E0B', forbidden),
        headlineFont: prefFont1 || 'Cinzel',
        bodyFont: prefFont2 || 'Plus Jakarta Sans',
        headlineWeight: '800',
        textAlign: 'center',
      },
      {
        id: 'cand_ivory_sanctuary',
        label: 'Ivory Sanctuary Editorial',
        direction: 'Warm alabaster sanctuary palette with deep navy authority serif and restrained gold rules.',
        backgroundColor: pickAllowedColor('#F8F5EE', '#FFFFFF', forbidden),
        headlineColor: pickAllowedColor('#10203F', '#0F172A', forbidden),
        bodyColor: pickAllowedColor('#334155', '#1E293B', forbidden),
        accentColor: pickAllowedColor('#B45309', '#92400E', forbidden),
        headlineFont: prefFont1 || 'Playfair Display',
        bodyFont: prefFont2 || 'Montserrat',
        headlineWeight: '800',
        textAlign: 'left',
      },
      {
        id: 'cand_emerald_glory',
        label: 'Deep Emerald & Champagne',
        direction: 'Rich forest-emerald worship ground with crisp champagne display typography and balanced margins.',
        backgroundColor: pickAllowedColor('#0B241C', '#062016', forbidden),
        headlineColor: pickAllowedColor('#F7E7B4', '#FFFFFF', forbidden),
        bodyColor: pickAllowedColor('#ECFDF5', '#F1F5F9', forbidden),
        accentColor: pickAllowedColor('#EAB308', '#D97706', forbidden),
        headlineFont: prefFont1 || 'Montserrat',
        bodyFont: prefFont2 || 'Plus Jakarta Sans',
        headlineWeight: '900',
        textAlign: 'left',
      },
    ];
  }

  return [
    {
      id: 'cand_swiss_paper',
      label: 'Swiss Editorial Paper',
      direction:
        'Airy warm off-white canvas with deep charcoal display type, crisp left alignment, and generous breathing room.',
      backgroundColor: pickAllowedColor('#F7F5F0', '#FFFFFF', forbidden),
      headlineColor: pickAllowedColor('#121316', '#0F172A', forbidden),
      bodyColor: pickAllowedColor('#3F3F46', '#334155', forbidden),
      accentColor: pickAllowedColor('#D94E2A', '#2563EB', forbidden),
      headlineFont: prefFont1 || 'Space Grotesk',
      bodyFont: prefFont2 || 'Plus Jakarta Sans',
      headlineWeight: '800',
      textAlign: 'left',
    },
    {
      id: 'cand_graphite_gold',
      label: 'Executive Graphite & Gold',
      direction: 'High-contrast matte graphite palette with warm gold display headline and structured grid rhythm.',
      backgroundColor: pickAllowedColor('#111318', '#0E1015', forbidden),
      headlineColor: pickAllowedColor('#F4C95D', '#FFFFFF', forbidden),
      bodyColor: pickAllowedColor('#E4E4E7', '#F8FAFC', forbidden),
      accentColor: pickAllowedColor('#D97706', '#F59E0B', forbidden),
      headlineFont: prefFont1 || 'Syne',
      bodyFont: prefFont2 || 'DM Sans',
      headlineWeight: '800',
      textAlign: 'left',
    },
    {
      id: 'cand_bold_cobalt',
      label: 'Poster Cobalt Impact',
      direction:
        'Confident deep slate-navy poster with centered condensed display typography and crisp vermilion action accent.',
      backgroundColor: pickAllowedColor('#0F172A', '#0B1024', forbidden),
      headlineColor: pickAllowedColor('#FFFFFF', '#F8FAFC', forbidden),
      bodyColor: pickAllowedColor('#CBD5E1', '#E2E8F0', forbidden),
      accentColor: pickAllowedColor('#F97316', '#38BDF8', forbidden),
      headlineFont: prefFont1 || 'Bebas Neue',
      bodyFont: prefFont2 || 'Plus Jakarta Sans',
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

  const nonFullShapes = cloned.layers.filter((l): l is ShapeLayer => {
    if (l.type !== 'rectangle' && l.type !== 'circle') {
      return false;
    }
    if (l.visible === false || l.locked) {
      return false;
    }
    const isFullBg = l.width >= (cloned.width || 1080) * 0.9 && l.height >= (cloned.height || 1080) * 0.9;
    return !isFullBg;
  });

  const isInsideShape = (tl: TextLayer, shape: ShapeLayer): boolean => {
    const cx = (tl.x || 0) + (tl.width || 0) / 2;
    const cy = (tl.y || 0) + (tl.height || 0) / 2;
    return (
      cx >= (shape.x || 0) &&
      cx <= (shape.x || 0) + (shape.width || 0) &&
      cy >= (shape.y || 0) &&
      cy <= (shape.y || 0) + (shape.height || 0)
    );
  };

  const accentInk =
    getHexContrastRatio('#FFFFFF', spec.accentColor) >= getHexContrastRatio('#090A0F', spec.accentColor)
      ? '#FFFFFF'
      : '#090A0F';

  cloned.layers = cloned.layers.map((layer): Layer => {
    if (layer.locked) {
      return layer;
    }
    const layoutPatch = patchMap.get(layer.id) || {};
    if (layer.type === 'text') {
      const originalTl = layer as TextLayer;
      const isHero = originalTl.id === heroTextId;
      const originallyInsideButton = !isHero && nonFullShapes.some((s) => isInsideShape(originalTl, s));
      const tl = originallyInsideButton ? originalTl : { ...originalTl, ...(layoutPatch as Partial<TextLayer>) };
      const sitsOnAccentShape = originallyInsideButton || (!isHero && nonFullShapes.some((s) => isInsideShape(tl, s)));
      return {
        ...tl,
        color: sitsOnAccentShape ? accentInk : isHero ? spec.headlineColor : spec.bodyColor,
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
  prompt: string,
  sourceBoard: Artboard,
  options: { studioRules?: StudioRules | null; generatorModel?: string | null } = {}
): Promise<BestOfNResult> {
  const judgeModel = selectIndependentJudgeModel(options.generatorModel);
  const boardCopy = (sourceBoard.layers || [])
    .filter((l): l is TextLayer => l.type === 'text' && Boolean(l.text))
    .map((l) => l.text)
    .join(' ');
  const specs = buildDirections(options.studioRules, `${prompt || ''} ${sourceBoard.name || ''} ${boardCopy}`);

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
