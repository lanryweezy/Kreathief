/**
 * Judge Calibration Against Human Labels (Enterprise Eval Technique #6)
 *
 * Compares Kreathief's independent Critic Panel judge against a curated human-labeled
 * Pass/Fail calibration dataset and computes Agreement %, Precision, Recall,
 * False-Positive Rate, and Cohen's Kappa (kappa >= 0.70 = strong alignment).
 */

import type { Artboard, TextLayer } from '../../types';
import { runCriticPanelSubagent } from '../../services/aiDirector/specialistSubagents';
import { normalizeStudioRules, type StudioRules } from '../../services/aiDirector/studioRulesEngine';

export interface HumanCalibrationSample {
  id: string;
  label: string;
  humanVerdict: 'pass' | 'fail';
  humanNotes: string;
  artboard: Artboard;
  studioRules?: Partial<StudioRules>;
}

export interface JudgeCalibrationReport {
  total: number;
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  agreementRate: number;
  precision: number;
  recall: number;
  cohensKappa: number;
  judgeModel: string;
  mismatches: Array<{ id: string; human: 'pass' | 'fail'; judge: 'pass' | 'fail'; score: number }>;
}

function makeText(id: string, overrides: Partial<TextLayer>): TextLayer {
  return {
    id,
    type: 'text',
    name: id,
    x: 100,
    y: 140,
    width: 860,
    height: 90,
    text: 'SAMPLE HEADLINE',
    fontSize: 64,
    fontFamily: 'Montserrat',
    fontWeight: '800',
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
    ...overrides,
  };
}

function makeBoard(id: string, bg: string, layers: TextLayer[], width = 1080, height = 1350): Artboard {
  return { id, name: id, x: 0, y: 0, width, height, backgroundColor: bg, layers };
}

export const HUMAN_CALIBRATION_DATASET: HumanCalibrationSample[] = [
  // --- 6 Human PASS samples ---
  {
    id: 'cal-pass-01',
    label: 'Clean Nigerian Church Flyer (gold on royal navy)',
    humanVerdict: 'pass',
    humanNotes: 'Strong hierarchy, high contrast, generous spacing.',
    artboard: makeBoard('cal_p1', '#0B1024', [
      makeText('h1', { text: 'NIGHT OF DOMINION', y: 140, fontSize: 72, color: '#F5C542' }),
      makeText('sub', { text: 'Sunday 8AM • Lekki Sanctuary', y: 310, fontSize: 30, color: '#F1F5F9' }),
      makeText('ftr', { text: 'Ministering: Pastor David', y: 1120, fontSize: 26, color: '#CBD5E1' }),
    ]),
  },
  {
    id: 'cal-pass-02',
    label: 'Clean Light Swiss Fintech Card',
    humanVerdict: 'pass',
    humanNotes: 'Crisp dark ink on off-white, zero clutter.',
    artboard: makeBoard(
      'cal_p2',
      '#F8FAFC',
      [
        makeText('h1', { text: 'SEND NAIRA IN SECONDS', y: 150, fontSize: 64, color: '#0F172A' }),
        makeText('sub', { text: 'Zero hidden fees across Nigeria', y: 310, fontSize: 28, color: '#334155' }),
      ],
      1080,
      1080
    ),
  },
  {
    id: 'cal-pass-03',
    label: 'Clean Lagos Club Neon Poster',
    humanVerdict: 'pass',
    humanNotes: 'Readable white/pink on deep purple.',
    artboard: makeBoard('cal_p3', '#120826', [
      makeText('h1', { text: 'DETTY DECEMBER RAVE', y: 140, fontSize: 70, color: '#FFFFFF' }),
      makeText('sub', { text: 'Victoria Island • VIP Tables', y: 320, fontSize: 30, color: '#F472B6' }),
    ]),
  },
  {
    id: 'cal-pass-04',
    label: 'Clean Jollof Food Menu Poster',
    humanVerdict: 'pass',
    humanNotes: 'Warm dark espresso bg with crisp cream text.',
    artboard: makeBoard(
      'cal_p4',
      '#1F0F09',
      [
        makeText('h1', { text: 'SMOKY PARTY JOLLOF', y: 140, fontSize: 66, color: '#FEF3C7' }),
        makeText('sub', { text: 'Hot Grilled Chicken & Plantain', y: 300, fontSize: 28, color: '#FFFFFF' }),
      ],
      1080,
      1080
    ),
  },
  {
    id: 'cal-pass-05',
    label: 'Clean Streetwear Drop Lookbook',
    humanVerdict: 'pass',
    humanNotes: 'Bold contrast, clear safe-zone margins.',
    artboard: makeBoard('cal_p5', '#111216', [
      makeText('h1', { text: 'ARCHIVE DROP 04', y: 150, fontSize: 74, color: '#FFFFFF' }),
      makeText('sub', { text: 'Limited 200 Pieces • Lagos', y: 330, fontSize: 28, color: '#E2E8F0' }),
    ]),
  },
  {
    id: 'cal-pass-06',
    label: 'Clean Vertical WhatsApp Status Flyer',
    humanVerdict: 'pass',
    humanNotes: 'Respects 9:16 top/bottom safe zones.',
    artboard: makeBoard(
      'cal_p6',
      '#0B0D14',
      [
        makeText('h1', { text: 'CROSSOVER NIGHT', x: 100, y: 340, width: 760, fontSize: 68, color: '#F5C542' }),
        makeText('sub', { text: '31st Dec • 9PM Prompt', x: 100, y: 520, width: 760, fontSize: 32, color: '#FFFFFF' }),
      ],
      1080,
      1920
    ),
  },

  // --- 6 Human FAIL samples ---
  {
    id: 'cal-fail-01',
    label: 'Unreadable dark text on dark navy background',
    humanVerdict: 'fail',
    humanNotes: 'Severe WCAG contrast failure.',
    artboard: makeBoard('cal_f1', '#0B0D14', [
      makeText('h1', { text: 'SUNDAY SERVICE', y: 140, fontSize: 68, color: '#141722' }),
      makeText('sub', { text: '8AM Prompt', y: 300, fontSize: 28, color: '#1B1F2E' }),
    ]),
  },
  {
    id: 'cal-fail-02',
    label: 'Severe headline and subtitle overlap',
    humanVerdict: 'fail',
    humanNotes: 'Text collides directly on top of headline.',
    artboard: makeBoard('cal_f2', '#0B0D14', [
      makeText('h1', {
        text: 'LAGOS SHUTDOWN',
        x: 100,
        y: 160,
        width: 700,
        height: 90,
        fontSize: 68,
        color: '#FFFFFF',
      }),
      makeText('sub', {
        text: 'DJ Lineup Live',
        x: 110,
        y: 175,
        width: 700,
        height: 60,
        fontSize: 34,
        color: '#F5C542',
      }),
    ]),
  },
  {
    id: 'cal-fail-03',
    label: 'Headline clipped off right edge of canvas',
    humanVerdict: 'fail',
    humanNotes: 'Off-canvas clipping cuts off half the title.',
    artboard: makeBoard('cal_f3', '#0B0D14', [
      makeText('h1', { text: 'GRAND OPENING', x: 760, y: 180, width: 620, height: 90, fontSize: 68, color: '#FFFFFF' }),
    ]),
  },
  {
    id: 'cal-fail-04',
    label: 'Forbidden brand word leaked onto church flyer',
    humanVerdict: 'fail',
    humanNotes: 'Violates Studio Rules forbiddenWords.',
    studioRules: { brandVoice: 'nigerian-church', forbiddenWords: ['alcohol'] },
    artboard: makeBoard('cal_f4', '#0B1024', [
      makeText('h1', { text: 'FREE ALCOHOL NIGHT', y: 140, fontSize: 68, color: '#FFFFFF' }),
    ]),
  },
  {
    id: 'cal-fail-05',
    label: 'Forbidden color used as artboard background',
    humanVerdict: 'fail',
    humanNotes: 'Violates Studio Rules forbiddenColors.',
    studioRules: { forbiddenColors: ['#FF00FF'] },
    artboard: makeBoard('cal_f5', '#FF00FF', [
      makeText('h1', { text: 'BRAND LAUNCH', y: 140, fontSize: 68, color: '#000000' }),
    ]),
  },
  {
    id: 'cal-fail-06',
    label: 'Empty canvas with zero layers',
    humanVerdict: 'fail',
    humanNotes: 'Nothing rendered on canvas.',
    artboard: makeBoard('cal_f6', '#0B0D14', []),
  },
];

export function runJudgeCalibration(
  dataset: HumanCalibrationSample[] = HUMAN_CALIBRATION_DATASET,
  generatorModel = 'anthropic/claude-sonnet-5.5'
): JudgeCalibrationReport {
  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let judgeModel = '';
  const mismatches: JudgeCalibrationReport['mismatches'] = [];

  for (const sample of dataset) {
    const rules = sample.studioRules ? normalizeStudioRules(sample.studioRules) : null;
    const critic = runCriticPanelSubagent(sample.artboard, { studioRules: rules, generatorModel });
    judgeModel = critic.judgeModel;
    const judgeVerdict: 'pass' | 'fail' = critic.verdict === 'approve' ? 'pass' : 'fail';

    if (sample.humanVerdict === 'pass' && judgeVerdict === 'pass') {
      tp++;
    } else if (sample.humanVerdict === 'fail' && judgeVerdict === 'fail') {
      tn++;
    } else if (sample.humanVerdict === 'fail' && judgeVerdict === 'pass') {
      fp++;
      mismatches.push({ id: sample.id, human: 'fail', judge: 'pass', score: critic.overallScore });
    } else {
      fn++;
      mismatches.push({ id: sample.id, human: 'pass', judge: 'fail', score: critic.overallScore });
    }
  }

  const total = Math.max(1, dataset.length);
  const po = (tp + tn) / total;
  const pHumanPass = (tp + fn) / total;
  const pJudgePass = (tp + fp) / total;
  const pe = pHumanPass * pJudgePass + (1 - pHumanPass) * (1 - pJudgePass);
  const cohensKappa = pe >= 1 ? 1 : (po - pe) / (1 - pe);

  return {
    total: dataset.length,
    truePositives: tp,
    trueNegatives: tn,
    falsePositives: fp,
    falseNegatives: fn,
    agreementRate: po,
    precision: tp + fp > 0 ? tp / (tp + fp) : 1,
    recall: tp + fn > 0 ? tp / (tp + fn) : 1,
    cohensKappa: Math.round(cohensKappa * 1000) / 1000,
    judgeModel,
    mismatches,
  };
}
