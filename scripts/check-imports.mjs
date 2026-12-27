/**
 * Fast zero-dependency static import hygiene gate.
 * Catches accidental duplicate static + dynamic imports of the same specifier
 * within the same source file (e.g. redundant `await import('./foo')` when `./foo`
 * is already statically imported at the top of the file).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['services', 'components', 'hooks', 'utils', 'lib', 'store'];
const STATIC_IMPORT_RE = /^\s*import\s+(?!type\b)(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gm;
const DYNAMIC_IMPORT_RE = /\bimport\(\s*['"]([^'"]+)['"]\s*\)(?!\s*\.(?!then\b))/g;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) {
    return out;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') {
        continue;
      }
      walk(full, out);
    } else if (/\.(?:ts|tsx)$/.test(entry.name) && !/\.test\.(?:ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const duplicates = [];
let scanned = 0;

for (const relDir of SCAN_DIRS) {
  for (const file of walk(path.join(ROOT, relDir))) {
    scanned++;
    const content = fs.readFileSync(file, 'utf8');
    const staticSpecs = new Set();
    let m;
    STATIC_IMPORT_RE.lastIndex = 0;
    while ((m = STATIC_IMPORT_RE.exec(content)) !== null) {
      staticSpecs.add(m[1]);
    }
    if (staticSpecs.size === 0) {
      continue;
    }
    DYNAMIC_IMPORT_RE.lastIndex = 0;
    while ((m = DYNAMIC_IMPORT_RE.exec(content)) !== null) {
      const spec = m[1];
      if (staticSpecs.has(spec)) {
        duplicates.push(`${path.relative(ROOT, file).replace(/\\/g, '/')} -> ${spec}`);
      }
    }
  }
}

if (duplicates.length > 0) {
  console.error(`Import hygiene check failed (${duplicates.length} duplicate static+dynamic import(s)):`);
  for (const d of duplicates) {
    console.error(`  - ${d}`);
  }
  process.exit(1);
}

console.log(`Import hygiene check passed (${scanned} source files scanned; 0 duplicate static+dynamic imports).`);
