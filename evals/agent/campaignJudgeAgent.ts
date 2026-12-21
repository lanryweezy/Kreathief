/**
 * Agent-as-a-Judge for Multi-Artboard Campaigns (Enterprise Eval Technique #12)
 *
 * A separate read-only judge agent that inspects an entire multi-artboard campaign
 * (e.g., Weekly Church Pack or 4-format resize) holistically: checks cross-artboard
 * palette consistency, typography consistency, zero hard lint violations across every
 * format, and returns a single campaign shippability grade.
 */

import type { Artboard, TextLayer } from '../../types';
import { collectAgentDesignViolations, countHardViolations } from '../../services/aiDirector/agentDesignLint';
import { runCriticPanelSubagent, selectIndependentJudgeModel } from '../../services/aiDirector/specialistSubagents';
import type { StudioRules } from '../../services/aiDirector/studioRulesEngine';

export interface CampaignJudgeReport {
  artboardCount: number;
  overallScore: number;
  verdict: 'approve' | 'revise';
  judgeModel: string;
  paletteConsistencyScore: number;
  typographyConsistencyScore: number;
  totalHardLintViolations: number;
  inconsistencies: string[];
  perArtboardScores: Array<{ artboardId: string; name: string; score: number; hardViolations: number }>;
}

export function evaluateCampaignPackConsistency(
  artboards: Artboard[],
  options: { studioRules?: StudioRules | null; generatorModel?: string | null } = {}
): CampaignJudgeReport {
  const judgeModel = selectIndependentJudgeModel(options.generatorModel);
  if (!artboards || artboards.length === 0) {
    return {
      artboardCount: 0,
      overallScore: 0,
      verdict: 'revise',
      judgeModel,
      paletteConsistencyScore: 0,
      typographyConsistencyScore: 0,
      totalHardLintViolations: 0,
      inconsistencies: ['Campaign pack contains zero artboards.'],
      perArtboardScores: [],
    };
  }

  const inconsistencies: string[] = [];
  const bgSet = new Set<string>();
  const primaryFontSet = new Set<string>();
  let totalHard = 0;

  const perArtboardScores = artboards.map((ab) => {
    bgSet.add(String(ab.backgroundColor || '#0B0D14').toUpperCase());
    const textLayers = (ab.layers || [])
      .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
      .sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24));
    if (textLayers[0]?.fontFamily) {
      primaryFontSet.add(textLayers[0].fontFamily.split(',')[0].trim().toLowerCase());
    }

    const lint = collectAgentDesignViolations(ab, { studioRules: options.studioRules });
    const hardViolations = countHardViolations(lint);
    totalHard += hardViolations;
    const critic = runCriticPanelSubagent(ab, {
      studioRules: options.studioRules,
      generatorModel: options.generatorModel,
    });
    return { artboardId: ab.id, name: ab.name || ab.id, score: critic.overallScore, hardViolations };
  });

  // Palette consistency: all artboards in one campaign should share <= 2 background tones
  let paletteConsistencyScore = 100;
  if (bgSet.size > 2) {
    paletteConsistencyScore = Math.max(40, 100 - (bgSet.size - 2) * 20);
    inconsistencies.push(`Campaign uses ${bgSet.size} different artboard backgrounds (keep <= 2 for brand unity).`);
  }

  // Typography consistency: headline font family should stay consistent across formats
  let typographyConsistencyScore = 100;
  if (primaryFontSet.size > 2) {
    typographyConsistencyScore = Math.max(40, 100 - (primaryFontSet.size - 2) * 25);
    inconsistencies.push(`Headline fonts drift across artboards (${Array.from(primaryFontSet).join(', ')}).`);
  }

  if (totalHard > 0) {
    inconsistencies.push(`${totalHard} HARD design-lint violation(s) remain across campaign artboards.`);
  }

  const avgArtboardScore =
    perArtboardScores.reduce((acc, r) => acc + r.score, 0) / Math.max(1, perArtboardScores.length);
  const overallScore = Math.round(
    avgArtboardScore * 0.65 + paletteConsistencyScore * 0.2 + typographyConsistencyScore * 0.15
  );

  return {
    artboardCount: artboards.length,
    overallScore,
    verdict: totalHard === 0 && overallScore >= 78 ? 'approve' : 'revise',
    judgeModel,
    paletteConsistencyScore,
    typographyConsistencyScore,
    totalHardLintViolations: totalHard,
    inconsistencies,
    perArtboardScores,
  };
}
