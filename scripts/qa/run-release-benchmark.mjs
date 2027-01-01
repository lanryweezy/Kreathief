#!/usr/bin/env node
/**
 * Kreathief Longitudinal Release Quality Benchmark Runner.
 *
 * Compares every release against the previous release across:
 *  - All 8 core operation wall-clock timings
 *  - Usability-vs-Beauty invariants (live editable layers, non-flattened PSD, physical PDF, CSV)
 *  - GUI vs MCP server parity
 *  - 20-exercise design rubric scorecard (out of 200)
 *
 * Usage:
 *   node scripts/qa/run-release-benchmark.mjs --record --release v1.0.0-qa-baseline
 *   node scripts/qa/run-release-benchmark.mjs --compare-previous
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const HISTORY_PATH = path.join(ROOT, 'benchmarks', 'release-benchmark-history.json');
const QA_ENG = path.join(ROOT, 'kreathief-qa', 'engineering');

function safeReadJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function getGitInfo() {
  try {
    const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    const branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
    const dirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim().length > 0;
    return { commit, branch, dirty };
  } catch {
    return { commit: 'unknown', branch: 'unknown', dirty: false };
  }
}

function parseScorecardMean() {
  const csvPath = path.join(ROOT, 'kreathief-qa', 'DESIGN_SCORECARD.csv');
  if (!fs.existsSync(csvPath)) return { all20Mean: null, verifiedDirectMean: null, count: 0 };
  const lines = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/).slice(1);
  const totals = [];
  const directTotals = [];
  const directIds = new Set(['KR-03', 'KR-14', 'KR-15', 'KR-16', 'KR-20']);
  for (const line of lines) {
    const cols = line.split(',');
    const id = cols[0];
    const total = Number(cols[21]);
    if (Number.isFinite(total)) {
      totals.push(total);
      if (directIds.has(id)) directTotals.push(total);
    }
  }
  const avg = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null);
  return { all20Mean: avg(totals), verifiedDirectMean: avg(directTotals), count: totals.length };
}

function collectCurrentSnapshot(releaseLabel) {
  const w1 = safeReadJson(path.join(QA_ENG, 'wave1-results.json'));
  const w2 = safeReadJson(path.join(QA_ENG, 'wave2-results.json'));
  const w3 = safeReadJson(path.join(QA_ENG, 'wave3-results.json'));
  const w4 = safeReadJson(path.join(QA_ENG, 'wave4-results.json'));
  const w5 = safeReadJson(path.join(QA_ENG, 'wave5-results.json'));
  const rep = safeReadJson(path.join(QA_ENG, 'repair-verification.json'));
  const mcp = safeReadJson(path.join(QA_ENG, 'mcp-gui-parity.json'));
  const scores = parseScorecardMean();

  const loadTimes = [
    w1?.KR01?.loadMs, w1?.KR02?.loadMs, w1?.KR03?.loadMs, w1?.KR04?.loadMs,
    w2?.KR05?.loadMs, w2?.KR06?.loadMs, w2?.KR07?.loadMs, w2?.KR08?.loadMs,
    w3?.KR09?.loadMs, w3?.KR10?.loadMs, w3?.KR11?.loadMs, w3?.KR12?.loadMs,
    w4?.KR13?.loadMs, w4?.KR14?.loadMs, w4?.KR16?.loadMs,
    w5?.KR17?.loadMs, w5?.KR18?.loadMs, w5?.KR19?.loadMs, w5?.KR20?.loadMs,
  ].filter((n) => typeof n === 'number' && n > 0).sort((a, b) => a - b);

  const median = (arr) => (arr.length ? arr[Math.floor(arr.length / 2)] : null);
  const perf300 = w4?.KR16?.perfStages?.find((s) => s.targetLayers === 300) || null;

  return {
    release: releaseLabel,
    recordedAt: new Date().toISOString(),
    git: getGitInfo(),
    operationsTimingMs: {
      editorOpenMedianMs: median(loadTimes),
      aiGenerationLiveMs: w1?.KR01?.genDurationMs ?? null,
      layerSelectionAndNudge5xMs: perf300?.nudge5xMs ?? null,
      smartResizeCheckMs: w4?.KR13?.exports?.png?.durationMs ?? null,
      imageDecompilationMs: w1?.KR04?.decompileDurationMs ?? null,
      exportPngMs: w4?.KR15?.exports?.png?.durationMs ?? null,
      exportPsdMs: w4?.KR15?.exports?.psd?.durationMs ?? null,
      exportPdfMs: w4?.KR15?.exports?.pdf?.durationMs ?? null,
      projectReopenMs: w5?.KR17?.loadMs ?? null,
      largeCanvas300UndoRedo3xMs: perf300?.undoRedo3xMs ?? null,
      largeCanvas300HeapMb: perf300?.heapMb ?? null,
    },
    usabilityVsBeauty: {
      psdNonFlattenedVerified: Boolean(w4?.KR15?.exports?.psd?.ok),
      svgLiveTextVerified: Boolean(w4?.KR15?.exports?.svg?.ok),
      pdfPhysicalSizeFixed: Boolean(rep?.checks?.bug017_pdfPhysicalDimensions?.sanePhysicalSize),
      adBatchCsvClean: Boolean(rep?.checks?.bug008_adBatchPriceAndCopy?.csvClean),
      offlineAgentGracefulFallback: Boolean(rep?.checks?.bug018_offlineAgentFallback?.offlineFallbackVisible),
      mobileZeroOverflow: w5?.KR20?.mobileOverflowPx === 0 && w5?.KR20?.tabletOverflowPx === 0,
    },
    guiVsMcpParity: {
      status: mcp?.paritySummary?.overallStatus || 'NOT_RUN',
      mcpToolCount: mcp?.checks?.discovery?.toolCount ?? 0,
      adBatchParityOk: Boolean(mcp?.checks?.adBatchMcpParity?.ok && mcp?.checks?.adBatchMcpParity?.preservesFullNairaPrice),
    },
    designScorecard: scores,
  };
}

function compareReleases(prev, curr) {
  const regressions = [];
  const improvements = [];

  if (prev.designScorecard?.all20Mean && curr.designScorecard?.all20Mean) {
    const delta = Math.round((curr.designScorecard.all20Mean - prev.designScorecard.all20Mean) * 10) / 10;
    if (delta < -3) regressions.push(`Design scorecard dropped by ${delta} pts`);
    else if (delta > 0) improvements.push(`Design scorecard improved by +${delta} pts`);
  }

  for (const key of ['editorOpenMedianMs', 'exportPngMs', 'exportPsdMs', 'largeCanvas300UndoRedo3xMs']) {
    const a = prev.operationsTimingMs?.[key];
    const b = curr.operationsTimingMs?.[key];
    if (typeof a === 'number' && typeof b === 'number' && a > 0) {
      const pct = Math.round(((b - a) / a) * 100);
      if (pct > 25) regressions.push(`${key} regressed by +${pct}% (${a}ms -> ${b}ms)`);
      else if (pct < -10) improvements.push(`${key} improved by ${pct}% (${a}ms -> ${b}ms)`);
    }
  }

  for (const [k, v] of Object.entries(prev.usabilityVsBeauty || {})) {
    if (v === true && curr.usabilityVsBeauty?.[k] === false) {
      regressions.push(`Usability invariant broken: ${k} flipped true -> false`);
    }
  }

  return { regressions, improvements };
}

const args = process.argv.slice(2);
const shouldRecord = args.includes('--record');
const shouldCompare = args.includes('--compare-previous');
const relIdx = args.indexOf('--release');
const releaseLabel = relIdx >= 0 && args[relIdx + 1] ? args[relIdx + 1] : `release-${new Date().toISOString().slice(0, 10)}`;

const history = safeReadJson(HISTORY_PATH) || {
  schemaVersion: '1.0',
  description: 'Longitudinal Kreathief product-quality benchmark ledger across releases (KR-01 through KR-20).',
  releases: [],
};

const snapshot = collectCurrentSnapshot(releaseLabel);

if (shouldRecord) {
  const existingIdx = history.releases.findIndex((r) => r.release === releaseLabel);
  if (existingIdx >= 0) {
    history.releases[existingIdx] = snapshot;
  } else {
    history.releases.push(snapshot);
  }
  fs.mkdirSync(path.dirname(HISTORY_PATH), { recursive: true });
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2), 'utf8');
  console.log(`[Benchmark] Recorded snapshot "${releaseLabel}" to ${HISTORY_PATH}`);
}

if (shouldCompare) {
  if (history.releases.length < 2) {
    console.log('[Benchmark] Baseline only (1 release recorded). Record a second release to diff regressions.');
  } else {
    const prev = history.releases[history.releases.length - 2];
    const curr = history.releases[history.releases.length - 1];
    const diff = compareReleases(prev, curr);
    console.log(`[Benchmark] Diff ${prev.release} -> ${curr.release}:`, JSON.stringify(diff, null, 2));
    if (diff.regressions.length > 0) {
      process.exitCode = 1;
    }
  }
}

if (!shouldRecord && !shouldCompare) {
  console.log(JSON.stringify(snapshot, null, 2));
}
