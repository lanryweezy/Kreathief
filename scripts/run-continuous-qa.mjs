/**
 * Kreathief Continuous Automated QA Runner
 *
 * Modes:
 *   --mode=fast       TypeScript + API TS + Core Unit Tests
 *   --mode=full       Full Gate: TS + Vitest + Build + Bundle Budget + Core Playwright E2E Suite
 *   --mode=e2e        Core Playwright E2E Suite only (with zero-console-error checks)
 *   --mode=loop       Continuous local watchdog loop (re-runs every --interval=<minutes>, default 15)
 *   --canary=<url>    Run live production canary against target URL (e.g. https://kreathief.com)
 *
 * Outputs:
 *   verification/qa-latest-report.json
 *   verification/qa-latest-report.md
 *   verification/qa-history.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'verification');
const REPORT_JSON = path.join(OUT_DIR, 'qa-latest-report.json');
const REPORT_MD = path.join(OUT_DIR, 'qa-latest-report.md');
const HISTORY_JSONL = path.join(OUT_DIR, 'qa-history.jsonl');

function parseArgs(argv) {
  const opts = { mode: 'full', intervalMin: 15, canaryUrl: null };
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) {
      opts.mode = arg.slice('--mode='.length).trim();
    } else if (arg.startsWith('--interval=')) {
      opts.intervalMin = Math.max(2, Number(arg.slice('--interval='.length)) || 15);
    } else if (arg.startsWith('--canary=')) {
      opts.canaryUrl = arg.slice('--canary='.length).trim();
    }
  }
  return opts;
}

const CORE_E2E_SPECS = [
  'tests/e2e/smoke.spec.ts',
  'tests/e2e/wysiwyg-export-parity.spec.ts',
  'tests/e2e/carousel-studio-qa.spec.ts',
  'tests/e2e/multimodal-studio-qa.spec.ts',
  'tests/e2e/verify-node-route.spec.ts',
  'tests/e2e/boolean_export.spec.ts',
  'tests/e2e/test_text_effects_presets.spec.ts',
  'tests/e2e/test_style_templates_panel.spec.ts',
  'tests/e2e/autonomous-motion-campaign.spec.ts',
];

function buildSteps(opts) {
  if (opts.canaryUrl) {
    return [
      {
        name: `Production Canary (${opts.canaryUrl})`,
        cmd: `npx playwright test tests/e2e/production_canary.spec.ts --project=chromium --reporter=line`,
        env: { CANARY_URL: opts.canaryUrl },
      },
    ];
  }

  const tsSteps = [
    { name: 'TypeScript App Check', cmd: 'npx tsc --noEmit' },
    { name: 'TypeScript API Check', cmd: 'npx tsc -p tsconfig.api.json --noEmit' },
  ];

  const workers = Math.max(1, Number(process.env.QA_E2E_WORKERS) || 2);
  const e2eStep = {
    name: 'Core Playwright E2E Suite',
    cmd: `npx playwright test ${CORE_E2E_SPECS.join(' ')} --project=chromium --workers=${workers} --reporter=line`,
    env: { VITE_QA_BYPASS: 'true' },
  };

  if (opts.mode === 'fast') {
    return [
      ...tsSteps,
      {
        name: 'Core Unit & AI Eval Tests',
        cmd: 'npx vitest run tests/unit/carouselStudio.test.tsx tests/unit/falAvatarService.test.ts tests/unit/talkingPresenterAndFrames.test.tsx tests/unit/videoDubAndAvatarNodes.test.ts tests/unit/falMusicSfxAndTimeline.test.tsx tests/unit/fal3dMeshAndViewer.test.tsx tests/unit/falVideoUpscaler.test.tsx tests/unit/mcp/kreathiefMcpServer.test.ts',
      },
    ];
  }

  if (opts.mode === 'e2e') {
    return [e2eStep];
  }

  return [
    ...tsSteps,
    { name: 'Full Vitest Unit Suite', cmd: 'pnpm run test:run' },
    { name: 'Production Build + MCP Server', cmd: 'pnpm run build' },
    { name: 'Bundle Size Budget Gate', cmd: 'pnpm run check:bundle' },
    e2eStep,
  ];
}

function runStep(step) {
  const startedAt = Date.now();
  process.stdout.write(`\n[QA] Running: ${step.name} ...\n`);
  const result = spawnSync(step.cmd, {
    cwd: ROOT,
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, ...(step.env || {}) },
  });
  const durationMs = Date.now() - startedAt;
  const passed = result.status === 0;
  process.stdout.write(`[QA] ${passed ? 'PASS' : 'FAIL'} ${step.name} (${(durationMs / 1000).toFixed(1)}s)\n`);
  return {
    name: step.name,
    command: step.cmd,
    passed,
    exitCode: result.status ?? 1,
    durationMs,
  };
}

function writeReport(runResult) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(REPORT_JSON, JSON.stringify(runResult, null, 2), 'utf8');
  fs.appendFileSync(HISTORY_JSONL, JSON.stringify(runResult) + '\n', 'utf8');

  const lines = [
    '# Kreathief Continuous QA Report',
    '',
    `- **Timestamp:** ${runResult.timestamp}`,
    `- **Mode:** \`${runResult.mode}\``,
    `- **Overall Status:** ${runResult.allPassed ? 'PASS' : 'FAIL'}`,
    `- **Total Duration:** ${(runResult.totalDurationMs / 1000).toFixed(1)}s`,
    '',
    '| Gate | Status | Duration | Exit Code |',
    '| :--- | :--- | ---: | ---: |',
    ...runResult.steps.map(
      (s) => `| ${s.name} | ${s.passed ? 'PASS' : 'FAIL'} | ${(s.durationMs / 1000).toFixed(1)}s | ${s.exitCode} |`
    ),
    '',
  ];
  fs.writeFileSync(REPORT_MD, lines.join('\n'), 'utf8');
}

function executeOnce(opts) {
  const t0 = Date.now();
  const steps = buildSteps(opts);
  const results = [];
  for (const step of steps) {
    results.push(runStep(step));
  }
  const runResult = {
    timestamp: new Date().toISOString(),
    mode: opts.canaryUrl ? `canary:${opts.canaryUrl}` : opts.mode,
    allPassed: results.every((r) => r.passed),
    totalDurationMs: Date.now() - t0,
    steps: results,
  };
  writeReport(runResult);
  process.stdout.write(
    `\n[QA] Summary: ${runResult.allPassed ? 'ALL GATES PASSED' : 'FAILURES DETECTED'} | Report: verification/qa-latest-report.md\n`
  );
  return runResult;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.mode !== 'loop') {
    const res = executeOnce(opts);
    process.exit(res.allPassed ? 0 : 1);
  }

  process.stdout.write(`[QA] Starting continuous watchdog loop (every ${opts.intervalMin} min). Press Ctrl+C to stop.\n`);
  const loopOpts = { ...opts, mode: 'full' };
  let iteration = 1;
  while (true) {
    process.stdout.write(`\n[QA] === Watchdog Cycle #${iteration} ===\n`);
    executeOnce(loopOpts);
    iteration++;
    await new Promise((resolve) => setTimeout(resolve, opts.intervalMin * 60 * 1000));
  }
}

main();
