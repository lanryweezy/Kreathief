#!/usr/bin/env node
/**
 * Bundles mcp/httpServer.ts into dist-server/server.mjs so container hosts
 * (Manufact, Fly.io, Railway, Docker) can run `pnpm start` with zero devDependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const rootDir = process.cwd();
const require = createRequire(import.meta.url);
const viteRequire = createRequire(require.resolve('vite'));
const esbuild = viteRequire('esbuild');

const outFile = path.join(rootDir, 'dist-server', 'server.mjs');
fs.mkdirSync(path.dirname(outFile), { recursive: true });

await esbuild.build({
  entryPoints: [path.join(rootDir, 'mcp', 'httpServer.ts')],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  packages: 'external',
  outfile: outFile,
  logLevel: 'info',
});

const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Built standalone MCP HTTP server: ${path.relative(rootDir, outFile)} (${sizeKb} KB)`);
