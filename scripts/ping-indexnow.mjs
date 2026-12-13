#!/usr/bin/env node
/**
 * Post-deploy IndexNow submission script for Kreathief.
 *
 * Submits all canonical URLs from dist/indexnow-urls.json, dist/sitemap.xml,
 * or live https://www.kreathief.com/sitemap.xml to https://api.indexnow.org/indexnow
 * so Bing, Yandex, Seznam, Naver, and AI search crawlers index new pages immediately.
 *
 * Usage:
 *   node scripts/ping-indexnow.mjs
 *   node scripts/ping-indexnow.mjs --dry-run
 *   node scripts/ping-indexnow.mjs --urls=/tools/safe-zone-checker,/tools/cmyk-print-pdf
 */

import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = (process.env.SITE_ORIGIN || 'https://www.kreathief.com').replace(/\/+$/, '');
const HOST = new URL(SITE_ORIGIN).host;
const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || 'kreathief-indexnow-2026').trim();
const KEY_LOCATION = `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`;
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

function extractLocUrlsFromSitemap(xml) {
  const urls = [];
  const regex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    if (match[1]) {
      urls.push(match[1].trim());
    }
  }
  return urls;
}

async function resolveUrlList(args) {
  const urlsArg = args.find((a) => a.startsWith('--urls='));
  if (urlsArg) {
    return urlsArg
      .slice('--urls='.length)
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean)
      .map((u) => (u.startsWith('http') ? u : `${SITE_ORIGIN}${u.startsWith('/') ? '' : '/'}${u}`));
  }

  const distManifest = path.resolve(process.cwd(), 'dist', 'indexnow-urls.json');
  if (fs.existsSync(distManifest)) {
    const parsed = JSON.parse(fs.readFileSync(distManifest, 'utf8'));
    if (Array.isArray(parsed.urlList) && parsed.urlList.length > 0) {
      return parsed.urlList;
    }
  }

  const distSitemap = path.resolve(process.cwd(), 'dist', 'sitemap.xml');
  if (fs.existsSync(distSitemap)) {
    const urls = extractLocUrlsFromSitemap(fs.readFileSync(distSitemap, 'utf8'));
    if (urls.length > 0) {
      return urls;
    }
  }

  const liveSitemapUrl = `${SITE_ORIGIN}/sitemap.xml`;
  const res = await fetch(liveSitemapUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch live sitemap from ${liveSitemapUrl} (HTTP ${res.status})`);
  }
  const xml = await res.text();
  return extractLocUrlsFromSitemap(xml);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');

  const urls = Array.from(new Set(await resolveUrlList(args)));
  if (urls.length === 0) {
    console.error('[indexnow] No URLs resolved to submit.');
    process.exit(1);
  }

  const payload = {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList: urls.slice(0, 10_000),
  };

  console.log(`[indexnow] Prepared ${payload.urlList.length} URL(s) for host ${HOST} (keyLocation: ${KEY_LOCATION})`);
  if (dryRun) {
    console.log('[indexnow] Dry run enabled — sample URLs:', payload.urlList.slice(0, 8));
    return;
  }

  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  if (res.status === 200 || res.status === 202) {
    console.log(`[indexnow] Accepted (HTTP ${res.status}): ${payload.urlList.length} URLs submitted to Bing/Yandex/AI crawlers.`);
    return;
  }

  const body = await res.text().catch(() => '');
  throw new Error(`[indexnow] Submission failed (HTTP ${res.status}): ${body.slice(0, 240)}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
