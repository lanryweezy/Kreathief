import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const distDir = resolve(root, 'dist');
const assetsDir = resolve(distDir, 'assets');
const indexHtmlPath = resolve(distDir, 'index.html');

const MAX_MAIN_CHUNK_KB = 450;
const MAX_ASYNC_CHUNK_KB = 500;
const MAX_EAGER_JS_KB = 650;
const MAX_EAGER_TOTAL_KB = 950;
const EXCLUDED_CHUNKS = [/^ort\./, /\.worker-/, /^pdf\.worker/, /^vendor-pdfjs-/];

const files = readdirSync(assetsDir).filter((name) => name.endsWith('.js'));
const failures = [];

for (const file of files) {
  if (EXCLUDED_CHUNKS.some((re) => re.test(file))) {
    continue;
  }
  const sizeKb = statSync(resolve(assetsDir, file)).size / 1024;
  const isMainEntry = /^index-[A-Za-z0-9_-]+\.js$/.test(file);
  const budgetKb = isMainEntry ? MAX_MAIN_CHUNK_KB : MAX_ASYNC_CHUNK_KB;

  if (sizeKb > budgetKb) {
    failures.push(`${file} (${sizeKb.toFixed(2)} KB) exceeds ${budgetKb} KB budget`);
  }
}

let eagerJsKb = 0;
let eagerCssKb = 0;
let eagerAssetCount = 0;

if (existsSync(indexHtmlPath)) {
  const indexHtml = readFileSync(indexHtmlPath, 'utf8');
  const assetRefs = new Set();

  for (const m of indexHtml.matchAll(/<(?:script[^>]+src|link[^>]+href)="\/(assets\/[^"]+)"/g)) {
    const tag = m[0];
    const relPath = m[1];
    if (tag.includes('<script') || tag.includes('rel="modulepreload"') || tag.includes('rel="stylesheet"')) {
      assetRefs.add(relPath);
    }
  }

  for (const relPath of assetRefs) {
    const absPath = resolve(distDir, relPath);
    if (!existsSync(absPath)) {
      continue;
    }
    const sizeKb = statSync(absPath).size / 1024;
    eagerAssetCount += 1;
    if (relPath.endsWith('.js')) {
      eagerJsKb += sizeKb;
    } else if (relPath.endsWith('.css')) {
      eagerCssKb += sizeKb;
    }
  }

  const eagerTotalKb = eagerJsKb + eagerCssKb;
  if (eagerJsKb > MAX_EAGER_JS_KB) {
    failures.push(
      `Eager startup JS payload (${eagerJsKb.toFixed(2)} KB across preloaded scripts) exceeds ${MAX_EAGER_JS_KB} KB budget`
    );
  }
  if (eagerTotalKb > MAX_EAGER_TOTAL_KB) {
    failures.push(
      `Eager startup total payload (${eagerTotalKb.toFixed(2)} KB JS+CSS) exceeds ${MAX_EAGER_TOTAL_KB} KB budget`
    );
  }
}

// 4G Fast-Load Diet Gate: Heavy PDF, CMYK, Sentry, and 3D WebGL chunks must NEVER be statically
// imported on initial startup or initial Editor open.
const FORBIDDEN_EAGER_PATTERNS = [
  { label: 'Sentry SDK', pattern: /vendor-sentry-[A-Za-z0-9_-]+\.js/ },
  { label: 'pdf-lib', pattern: /vendor-pdf-lib-[A-Za-z0-9_-]+\.js/ },
  { label: 'pdfjs-dist', pattern: /vendor-pdfjs-[A-Za-z0-9_-]+\.js/ },
  { label: 'lcms CMYK WASM', pattern: /lcms-[A-Za-z0-9_-]+\.js/ },
  { label: 'GlbMeshViewer 3D', pattern: /GlbMeshViewer-[A-Za-z0-9_-]+\.js/ },
];

for (const entryPrefix of ['index-', 'StudioShell-', 'Editor-']) {
  const entryFile = files.find((f) => f.startsWith(entryPrefix) && f.endsWith('.js'));
  if (!entryFile) {
    continue;
  }
  const source = readFileSync(resolve(assetsDir, entryFile), 'utf8');
  const staticImports = [...source.matchAll(/(?:from|import)\s*["'](\.\/[^"']+\.js)["']/g)].map((m) => m[1]);
  for (const { label, pattern } of FORBIDDEN_EAGER_PATTERNS) {
    const leaked = staticImports.find((dep) => pattern.test(dep));
    if (leaked) {
      failures.push(`Fast-Load Diet Violation: ${entryFile} statically imports ${label} (${leaked})`);
    }
  }
}

if (failures.length > 0) {
  console.error('Bundle size budget check failed:');
  for (const msg of failures) {
    console.error(`- ${msg}`);
  }
  process.exit(1);
}

console.log(
  `Bundle size budget check passed (${files.length} JS assets scanned; main <= ${MAX_MAIN_CHUNK_KB} KB; eager startup JS ${eagerJsKb.toFixed(2)} KB <= ${MAX_EAGER_JS_KB} KB, CSS ${eagerCssKb.toFixed(2)} KB across ${eagerAssetCount} assets).`
);
