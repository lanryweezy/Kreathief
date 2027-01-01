# Kreathief Longitudinal Product-Quality Benchmark Specification

This benchmark turns the 20 QA exercises (`KR-01` through `KR-20`) into a permanent, commit-tracked release gate.

## 1. Five Core Enforcement Pillars

1. **Usability vs. Beauty:** Every benchmark run validates not just visual screenshots, but non-flattened PSD layer trees (`ag-psd`), live SVG `<text>` nodes, physical PDF page dimensions (`pdf-lib`), Meta Ads CSV fidelity, orphan `groupId` rendering parity, and offline reload recovery.
2. **8-Operation Timing Ledger:** Tracks exact wall-clock timings across releases for:
   - Opening the editor (`editorOpenMedianMs`)
   - AI generation (`aiGenerationLiveMs`)
   - Layer selection & nudge responsiveness (`layerSelectionAndNudge5xMs`)
   - Smart resize (`smartResizeCheckMs`)
   - Image decompilation (`imageDecompilationMs`)
   - Export (`exportPngMs`, `exportPsdMs`, `exportPdfMs`)
   - Project reopening (`projectReopenMs`)
   - Large canvas scaling (`25 / 100 / 200 / 300` layers — `largeCanvas300UndoRedo3xMs`, `largeCanvas300HeapMb`)
3. **Permanent Regression Suites:**
   - Unit & Contract Suite: `tests/unit/qaBugRegressionSuite.test.ts` (`npm run qa:regression`)
   - Live Chromium GUI E2E Suite: `tests/e2e/qaPermanentRegression.spec.ts` (`npx playwright test tests/e2e/qaPermanentRegression.spec.ts`)
4. **GUI vs. MCP Agent Parity:** `scripts/qa/run-mcp-gui-parity.mjs` (`npm run qa:mcp-parity`) boots `dist-server/server.mjs` and tests live JSON-RPC 2.0 creative tools against GUI invariants.
5. **Release-Over-Release Comparison:** `scripts/qa/run-release-benchmark.mjs` appends structured snapshots to `benchmarks/release-benchmark-history.json` and flags latency regressions (`>25%`), usability invariant breaks, or scorecard drops (`>3 pts`).

## 2. Standard Release Commands

```powershell
npm run qa:regression          # Permanent Vitest bug-regression suite (NODE_ENV=test)
npm run qa:mcp-parity          # Live standalone MCP server vs GUI parity check
npm run qa:benchmark           # Record current snapshot & compare against previous release
```
