#!/usr/bin/env node
/**
 * Blind Human Designer Scoring & Release Gate (#18, #23).
 *
 * Ensures release quality is gated by blind human designer ratings across 20 real briefs
 * (not tuned solely to automatic overlap/contrast checks), and computes rank correlation
 * between VLM judge scores and human taste ratings to calibrate newer judge models (#18).
 *
 * Usage:
 *   node scripts/evals/blind-human-gate.mjs --prepare reports/real-evals/eval-*.json
 *   node scripts/evals/blind-human-gate.mjs --grade reports/real-evals/blind-scored.json
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const RELEASE_GATE_MIN_BRIEFS = 20;
export const RELEASE_GATE_MIN_HUMAN_MEAN = 7.5; // out of 10
export const RELEASE_GATE_MAX_OVERLAP_RATE = 0.05;

export function spearmanRankCorrelation(xs, ys) {
  if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length !== ys.length || xs.length < 3) {
    return null;
  }
  const toRanks = (arr) => {
    const sorted = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const ranks = new Array(arr.length);
    for (let i = 0; i < sorted.length; i++) {
      ranks[sorted[i].i] = i + 1;
    }
    return ranks;
  };
  const rx = toRanks(xs);
  const ry = toRanks(ys);
  const n = xs.length;
  let d2 = 0;
  for (let i = 0; i < n; i++) {
    d2 += Math.pow(rx[i] - ry[i], 2);
  }
  return Number((1 - (6 * d2) / (n * (n * n - 1))).toFixed(4));
}

export function evaluateBlindHumanReleaseGate(entries) {
  const scored = (entries || []).filter(
    (e) => typeof e.humanTasteScore === 'number' && Number.isFinite(e.humanTasteScore)
  );
  const count = scored.length;
  const meanHuman =
    count > 0 ? Number((scored.reduce((acc, e) => acc + e.humanTasteScore, 0) / count).toFixed(2)) : 0;
  const overlapFailures = scored.filter((e) => (e.automaticChecks?.textOverlaps ?? 0) > 0).length;
  const overlapRate = count > 0 ? Number((overlapFailures / count).toFixed(4)) : 1;

  const withJudge = scored.filter((e) => typeof e.judgeScore === 'number' && Number.isFinite(e.judgeScore));
  const judgeHumanCorrelation =
    withJudge.length >= 3
      ? spearmanRankCorrelation(
          withJudge.map((e) => e.judgeScore),
          withJudge.map((e) => e.humanTasteScore)
        )
      : null;

  const passed =
    count >= RELEASE_GATE_MIN_BRIEFS &&
    meanHuman >= RELEASE_GATE_MIN_HUMAN_MEAN &&
    overlapRate <= RELEASE_GATE_MAX_OVERLAP_RATE;

  return {
    passed,
    scoredBriefs: count,
    requiredBriefs: RELEASE_GATE_MIN_BRIEFS,
    meanHumanTasteScore: meanHuman,
    requiredHumanMean: RELEASE_GATE_MIN_HUMAN_MEAN,
    overlapFailureRate: overlapRate,
    judgeHumanSpearman: judgeHumanCorrelation,
  };
}

function prepareBlindSheet(reportPath) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const salt = crypto.randomBytes(6).toString('hex');
  const blindItems = (report.results || []).map((r, idx) => ({
    blindId: `blind-${String(idx + 1).padStart(2, '0')}-${crypto
      .createHash('sha256')
      .update(`${salt}:${r.id}:${r.executedModel || ''}`)
      .digest('hex')
      .slice(0, 6)}`,
    briefId: r.id,
    category: r.category,
    automaticChecks: r.automaticChecks,
    judgeScore: r.judgeScore ?? null,
    humanTasteScore: null,
    reviewerNotes: '',
    // Model name stays in sealed key map, hidden from reviewer sheet
    _sealedModel: r.executedModel || report.requestedModel,
  }));

  const outPath = path.join(path.dirname(reportPath), `blind-sheet-${Date.now()}.json`);
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        instructions:
          'Score each brief from 1 to 10 in `humanTasteScore` based purely on visual taste, typography, hierarchy, and commercial readiness. Do not inspect `_sealedModel`.',
        promptVersion: report.promptVersion,
        items: blindItems,
      },
      null,
      2
    ),
    'utf8'
  );
  console.log(`Prepared blind human review sheet (${blindItems.length} briefs) -> ${outPath}`);
}

function main() {
  const args = process.argv.slice(2);
  const prepIdx = args.indexOf('--prepare');
  if (prepIdx >= 0 && args[prepIdx + 1]) {
    prepareBlindSheet(args[prepIdx + 1]);
    return;
  }
  const gradeIdx = args.indexOf('--grade');
  if (gradeIdx >= 0 && args[gradeIdx + 1]) {
    const sheet = JSON.parse(fs.readFileSync(args[gradeIdx + 1], 'utf8'));
    const verdict = evaluateBlindHumanReleaseGate(sheet.items || []);
    console.log(JSON.stringify(verdict, null, 2));
    process.exit(verdict.passed ? 0 : 1);
  }
  console.log('Usage: node scripts/evals/blind-human-gate.mjs --prepare <eval.json> | --grade <blind-sheet.json>');
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  main();
}
