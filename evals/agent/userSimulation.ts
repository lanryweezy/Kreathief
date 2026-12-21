/**
 * Multi-Turn User Simulation (Enterprise Eval Technique #11)
 *
 * Simulates realistic multi-turn designer personas (Impatient Church Media Lead,
 * Picky Lagos Club Promoter) exercising Plan Mode -> Best-of-N -> Partial Change
 * Rejection -> Final Polish, verifying state integrity across all turns.
 */

import type { Artboard, TextLayer } from '../../types';
import { computeAgentChangeSet, revertAgentChangeInArtboards } from '../../utils/agentChangeSet';
import { shouldProposeAgentPlan } from '../../services/aiDirector/agentPlanMode';
import { runBestOfNExploration } from '../../services/aiDirector/bestOfNDirector';
import { runCriticPanelSubagent } from '../../services/aiDirector/specialistSubagents';
import { normalizeStudioRules } from '../../services/aiDirector/studioRulesEngine';

export interface MultiTurnSimulationResult {
  persona: string;
  turnsExecuted: number;
  passed: boolean;
  finalCriticScore: number;
  notes: string[];
}

function createPersonaBoard(headline: string, sub: string): Artboard {
  const mk = (id: string, name: string, text: string, y: number, fontSize: number): TextLayer => ({
    id,
    type: 'text',
    name,
    x: 100,
    y,
    width: 860,
    height: Math.round(fontSize * 1.4),
    text,
    fontSize,
    fontFamily: 'Montserrat',
    fontWeight: fontSize > 48 ? '800' : '600',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.15,
    textTransform: 'none',
    color: '#FFFFFF',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
  });

  return {
    id: 'ab_sim_1',
    name: 'Sim Board',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#0B0D14',
    layers: [
      mk('t_head', 'Headline', headline, 140, 64),
      mk('t_sub', 'Subtitle', sub, 300, 30),
      mk('t_ftr', 'Footer', 'Victoria Island, Lagos', 1120, 24),
    ],
  };
}

/**
 * Runs 2 multi-turn designer persona simulations end-to-end.
 */
export async function runMultiTurnUserSimulations(): Promise<MultiTurnSimulationResult[]> {
  const results: MultiTurnSimulationResult[] = [];

  // Persona 1: Impatient Nigerian Church Media Lead (4 turns)
  {
    const notes: string[] = [];
    const rules = normalizeStudioRules({ brandVoice: 'nigerian-church', forbiddenWords: ['alcohol', 'club'] });
    const startBoard = createPersonaBoard('SUNDAY SERVICE', 'Sunday 8AM • Dominion Hall');

    // Turn 1: Big redesign -> Plan Mode must trigger before editing
    const planTriggered = shouldProposeAgentPlan('Redesign this church flyer for a royal gold convention', startBoard);
    if (!planTriggered) {
      notes.push('Turn 1 failed: Plan Mode did not trigger on big redesign.');
    }

    // Turn 2: User approves -> Best-of-N explores 3 directions & applies winner
    const bon = await runBestOfNExploration('Make it better', startBoard, { studioRules: rules });
    let currentBoard = bon.winner.artboard;

    // Turn 3: User rejects ONLY the background change -> headline/layout edits must stay intact
    const diff = computeAgentChangeSet([startBoard], [currentBoard]);
    const bgChange = diff.find((c) => c.kind === 'background');
    if (bgChange) {
      currentBoard = revertAgentChangeInArtboards([currentBoard], bgChange)[0];
      if (currentBoard.backgroundColor !== startBoard.backgroundColor) {
        notes.push('Turn 3 failed: Background change did not revert cleanly.');
      }
    }

    // Turn 4: Independent Critic Panel verifies final multi-turn board
    const critic = runCriticPanelSubagent(currentBoard, {
      studioRules: rules,
      generatorModel: 'anthropic/claude-sonnet-5.5',
    });
    if (critic.overallScore < 75) {
      notes.push(`Turn 4 failed: Final score too low (${critic.overallScore}).`);
    }

    results.push({
      persona: 'Impatient Nigerian Church Media Lead',
      turnsExecuted: 4,
      passed: notes.length === 0,
      finalCriticScore: critic.overallScore,
      notes,
    });
  }

  // Persona 2: Picky Lagos Club Promoter (3 turns)
  {
    const notes: string[] = [];
    const rules = normalizeStudioRules({ brandVoice: 'lagos-club', allowPidgin: true });
    const startBoard = createPersonaBoard('DETTY DECEMBER', 'Friday 10PM • VIP Tables');

    // Turn 1: Ask for 3 options -> Best-of-N produces 3 distinct candidates
    const bon = await runBestOfNExploration('Give me 3 options', startBoard, { studioRules: rules });
    if (bon.candidates.length !== 3) {
      notes.push('Turn 1 failed: Expected 3 candidates.');
    }

    // Turn 2: Promoter switches to runner-up #2
    const chosen = bon.candidates[1].artboard;

    // Turn 3: Critic Panel grades the runner-up choice
    const critic = runCriticPanelSubagent(chosen, { studioRules: rules, generatorModel: 'google/gemini-2.5-pro' });
    if (critic.judgeModel.startsWith('google/')) {
      notes.push('Turn 3 failed: Gemini judged its own family.');
    }
    if (critic.overallScore < 75) {
      notes.push(`Turn 3 failed: Runner-up score too low (${critic.overallScore}).`);
    }

    results.push({
      persona: 'Picky Lagos Club Promoter',
      turnsExecuted: 3,
      passed: notes.length === 0,
      finalCriticScore: critic.overallScore,
      notes,
    });
  }

  return results;
}
