# Slim Bundle Journal

## 2026-11-23 — Static `manualChunks` Hoisted Shared Interop Helper Into Lazy `vendor-pdf` Chunk

**Finding:** Placing lazy-only libraries (`jspdf`, `ag-psd`) inside a static `build.rollupOptions.output.manualChunks` object entry (`'vendor-pdf'`) caused Rollup to hoist a shared interop helper (`_`) into `vendor-pdf`. As a result, the entry chunk (`index.js`) emitted `import { _ as Z } from "./vendor-pdf-*.js"`, forcing `dist/index.html` to `<link rel="modulepreload">` 599.93 kB (195.27 kB gzipped) of PDF/PSD libraries on every landing page visit even though all callers used dynamic `import()`.
**Why it matters:** Every first-time visitor on `/` (especially on constrained 4G connections) paid ~195 kB gzipped of dead download + parse cost before interactivity.
**Action:** Never put lazy-only libraries into static `manualChunks` entries in `vite.config.ts`. Let Rollup split dynamically imported heavy libraries naturally into their lazy route/action chunks, and always inspect `dist/index.html` `<link rel="modulepreload">` tags after every build to verify critical-path isolation.
