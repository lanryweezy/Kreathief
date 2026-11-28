import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const assetsDir = resolve(root, 'dist/assets');

const MAX_MAIN_CHUNK_KB = 450;
const MAX_ASYNC_CHUNK_KB = 500;
const EXCLUDED_CHUNKS = [/^ort\./, /\.worker-/, /^pdf\.worker-/];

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

if (failures.length > 0) {
  console.error('Bundle size budget check failed:');
  for (const msg of failures) {
    console.error(`- ${msg}`);
  }
  process.exit(1);
}

console.log(`Bundle size budget check passed (${files.length} JS assets scanned; main <= ${MAX_MAIN_CHUNK_KB} KB).`);
