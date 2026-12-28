#!/usr/bin/env node
/**
 * Serializes constants/nb3Studio2026Packs.ts (50 Studio 3D packs, 1,000+ WebP cutouts)
 * into public/data/nb3-studio-packs.json so the browser lazy-loads pack metadata
 * over HTTP instead of bundling 300KB+ of static asset arrays into the initial JS chunk.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const rootDir = process.cwd();
const require = createRequire(import.meta.url);
const viteRequire = createRequire(require.resolve('vite'));
const esbuild = viteRequire('esbuild');

const entryFile = path.join(rootDir, 'constants', 'nb3Studio2026Packs.ts');
const tmpOutFile = path.join(rootDir, 'node_modules', '.cache', 'nb3-catalog-extract.mjs');
const outJsonFile = path.join(rootDir, 'public', 'data', 'nb3-studio-packs.json');

fs.mkdirSync(path.dirname(tmpOutFile), { recursive: true });
fs.mkdirSync(path.dirname(outJsonFile), { recursive: true });

await esbuild.build({
  entryPoints: [entryFile],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: tmpOutFile,
  logLevel: 'silent',
});

const mod = await import(`${pathToFileURL(tmpOutFile).href}?t=${Date.now()}`);
const payload = {
  version: 3,
  packs: mod.NB3_2026_TREND_PACKS || [],
  christmasAssets: mod.NB3_CHRISTMAS_3D_ASSETS || [],
  studioProps: mod.NB3_STUDIO_3D_PROPS || [],
};

fs.writeFileSync(outJsonFile, JSON.stringify(payload), 'utf8');
try {
  fs.unlinkSync(tmpOutFile);
} catch {
  // Ignore cleanup errors
}

const sizeKb = (fs.statSync(outJsonFile).size / 1024).toFixed(1);
console.log(
  `Generated ${path.relative(rootDir, outJsonFile)} (${sizeKb} KB): ${payload.packs.length} packs, ${payload.christmasAssets.length} christmas assets, ${payload.studioProps.length} studio props`
);
