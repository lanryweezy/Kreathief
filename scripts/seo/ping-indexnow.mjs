import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SITEMAP_PATH = path.join(ROOT_DIR, 'dist', 'sitemap.xml');

const INDEXNOW_HOST = 'www.kreathief.com';
const INDEXNOW_KEY = 'kreathief-indexnow-2026';
const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

function parseArgs(argv) {
  let dryRun = false;
  let limit = Infinity;
  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--limit=')) {
      const val = parseInt(arg.slice('--limit='.length), 10);
      if (Number.isFinite(val) && val > 0) {
        limit = val;
      }
    }
  }
  return { dryRun, limit };
}

function extractUrlsFromSitemap(xml) {
  const urls = [];
  for (const match of xml.matchAll(/<loc>(https?:\/\/[^<]+)<\/loc>/g)) {
    urls.push(match[1].trim());
  }
  return Array.from(new Set(urls));
}

async function main() {
  const { dryRun, limit } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(SITEMAP_PATH)) {
    throw new Error('dist/sitemap.xml not found. Run `pnpm run build` first.');
  }

  const xml = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const allUrls = extractUrlsFromSitemap(xml);
  const urlList = Number.isFinite(limit) ? allUrls.slice(0, limit) : allUrls;

  if (urlList.length === 0) {
    throw new Error('No URLs found in dist/sitemap.xml.');
  }

  const payload = {
    host: INDEXNOW_HOST,
    key: INDEXNOW_KEY,
    keyLocation: INDEXNOW_KEY_LOCATION,
    urlList,
  };

  if (dryRun) {
    console.log(
      `[indexnow] Dry run ready: ${urlList.length} URLs parsed from dist/sitemap.xml (keyLocation: ${INDEXNOW_KEY_LOCATION}).`
    );
    console.log('[indexnow] Sample URLs:', urlList.slice(0, 5));
    return;
  }

  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  const body = await res.text().catch(() => '');
  if (!res.ok) {
    throw new Error(`IndexNow API returned HTTP ${res.status}: ${body}`);
  }

  console.log(`[indexnow] Submitted ${urlList.length} URLs to IndexNow (HTTP ${res.status}).`);
}

main().catch((err) => {
  console.error('[indexnow] Failed:', err.message);
  process.exit(1);
});
