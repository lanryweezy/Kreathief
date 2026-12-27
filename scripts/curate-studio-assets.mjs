#!/usr/bin/env node
/**
 * Kreathief Studio Assets Safe Curation Utility
 *
 * Reversible, non-destructive curation for public.studio_assets.
 * Weak assets are hidden with `is_public = false` (enforced by Supabase RLS),
 * keeping all existing storage URLs alive so saved user projects never break.
 *
 * Commands:
 *   audit    Fetch existing public.studio_assets & generate an interactive HTML contact sheet
 *   hide     Set is_public = false for selected IDs (dry-run unless --apply is passed)
 *   restore  Set is_public = true  for selected IDs (dry-run unless --apply is passed)
 *
 * Examples:
 *   node scripts/curate-studio-assets.mjs audit --pack=vec27 --public-only
 *   node scripts/curate-studio-assets.mjs audit --limit=200 --download-thumbs
 *   node scripts/curate-studio-assets.mjs hide --file=verification/asset-curation/flagged-ids.json
 *   node scripts/curate-studio-assets.mjs hide --file=verification/asset-curation/flagged-ids.json --apply
 *   node scripts/curate-studio-assets.mjs restore --ids=vec27-ppl-creative-woman --apply
 *
 * Environment variables (read from process.env, .env.local, or .env):
 *   SUPABASE_URL (or VITE_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY (required for hide/restore and reading hidden rows)
 */

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_OUT_DIR = path.resolve(process.cwd(), 'verification', 'asset-curation');

function loadEnvFiles() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) {
      continue;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }
      const eq = line.indexOf('=');
      if (eq <= 0) {
        continue;
      }
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      // Strip accidental literal escaped newlines sometimes written by CLI env pulls
      val = val.replace(/(?:\\r|\\n)+$/g, '').trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

function parseArgs(argv) {
  const command = argv[0] && !argv[0].startsWith('-') ? argv[0] : 'help';
  const flags = {};
  for (const arg of argv.slice(command === 'help' ? 0 : 1)) {
    if (!arg.startsWith('--')) {
      continue;
    }
    const eq = arg.indexOf('=');
    if (eq === -1) {
      flags[arg.slice(2)] = true;
    } else {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
    }
  }
  return { command, flags };
}

function printHelp() {
  process.stdout.write(
    [
      'Kreathief Studio Assets Safe Curation Utility',
      '',
      'Usage:',
      '  node scripts/curate-studio-assets.mjs audit [options]',
      '  node scripts/curate-studio-assets.mjs hide --ids=a,b | --file=flagged.json [--apply]',
      '  node scripts/curate-studio-assets.mjs restore --ids=a,b | --file=flagged.json [--apply]',
      '',
      'Audit options:',
      '  --pack=<prefix>       Filter by pack_id substring (e.g. vec27, nb3-)',
      '  --category=<name>     Filter by exact category (e.g. people-2d)',
      '  --public-only         Include only is_public = true rows',
      '  --hidden-only         Include only is_public = false rows',
      '  --limit=<n>           Maximum rows to fetch (default: 1500)',
      '  --out=<dir>           Output folder (default: verification/asset-curation)',
      '  --download-thumbs     Cache thumbnails locally for offline review',
      '',
      'Mutation options (hide / restore):',
      '  --ids=<a,b,c>         Comma-separated studio_assets IDs',
      '  --file=<path.json>    JSON array of IDs OR object with { "ids": [...] }',
      '  --apply               Execute PATCH against Supabase (dry-run without this flag)',
      '',
      'Env vars: SUPABASE_URL (or VITE_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY',
      '',
    ].join('\n')
  );
}

function getSupabaseConfig({ requireServiceRole }) {
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = String(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

  if (!url) {
    throw new Error('Missing SUPABASE_URL (or VITE_SUPABASE_URL) in environment or .env.local.');
  }
  if (requireServiceRole && !serviceKey) {
    throw new Error(
      'Missing SUPABASE_SERVICE_ROLE_KEY. Required to safely update is_public or read hidden rows.'
    );
  }
  const key = serviceKey || anonKey;
  if (!key) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY (or VITE_SUPABASE_ANON_KEY for public-only audit).');
  }
  return { url, key, isServiceRole: Boolean(serviceKey) };
}

function inferFormat(row) {
  const key = String(row.storage_key || row.full_url || '').toLowerCase();
  if (key.endsWith('.svg')) {
    return 'svg';
  }
  if (key.endsWith('.webp')) {
    return 'webp';
  }
  if (key.endsWith('.png')) {
    return 'png';
  }
  return 'other';
}

async function fetchAssets({ url, key, flags }) {
  const limit = Math.max(1, Number(flags.limit) || 1500);
  const pageSize = Math.min(1000, limit);
  const rows = [];

  for (let offset = 0; offset < limit; offset += pageSize) {
    const params = new URLSearchParams();
    params.set(
      'select',
      'id,pack_id,pack_title,pack_badge,category,name,thumb_url,full_url,storage_provider,storage_key,width,height,is_public,downloads,created_at'
    );
    params.set('order', 'pack_id.asc,id.asc');
    if (flags['public-only']) {
      params.set('is_public', 'eq.true');
    } else if (flags['hidden-only']) {
      params.set('is_public', 'eq.false');
    }
    if (typeof flags.category === 'string' && flags.category.trim()) {
      params.set('category', `eq.${flags.category.trim()}`);
    }
    if (typeof flags.pack === 'string' && flags.pack.trim()) {
      params.set('pack_id', `ilike.*${flags.pack.trim()}*`);
    }

    const end = Math.min(offset + pageSize - 1, limit - 1);
    const res = await fetch(`${url}/rest/v1/studio_assets?${params.toString()}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Range: `${offset}-${end}`,
      },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Supabase fetch failed (${res.status}): ${body.slice(0, 300)}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }
    rows.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
  }
  return rows;
}

async function downloadThumbsLocally(rows, outDir) {
  const cacheDir = path.join(outDir, 'thumbs');
  fs.mkdirSync(cacheDir, { recursive: true });
  let downloaded = 0;
  let failed = 0;
  const concurrency = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < rows.length) {
      const idx = cursor++;
      const row = rows[idx];
      const ext = String(row.thumb_url || '').toLowerCase().includes('.svg') ? '.svg' : '.webp';
      const safeName = String(row.id).replace(/[^a-zA-Z0-9_-]/g, '_') + ext;
      const dest = path.join(cacheDir, safeName);
      if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
        row._localThumb = `thumbs/${safeName}`;
        downloaded++;
        continue;
      }
      try {
        const res = await fetch(row.thumb_url);
        if (!res.ok) {
          failed++;
          continue;
        }
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(dest, buf);
        row._localThumb = `thumbs/${safeName}`;
        downloaded++;
      } catch {
        failed++;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  process.stdout.write(`[audit] Cached thumbnails: ${downloaded} ready, ${failed} failed.\n`);
}

function escapeJsonForScript(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function buildContactSheetHtml(assets, meta) {
  const payload = escapeJsonForScript(
    assets.map((r) => ({
      id: r.id,
      pack_id: r.pack_id,
      pack_title: r.pack_title,
      category: r.category,
      name: r.name,
      thumb: r._localThumb || r.thumb_url,
      full: r.full_url,
      format: inferFormat(r),
      is_public: Boolean(r.is_public),
      downloads: Number(r.downloads || 0),
    }))
  );
  const metaJson = escapeJsonForScript(meta);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Kreathief Studio Assets Curation Sheet</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, system-ui, -apple-system, sans-serif; background: #0c0d11; color: #e4e4e7; }
  header { position: sticky; top: 0; z-index: 20; background: rgba(14,15,20,0.96); backdrop-filter: blur(12px); border-bottom: 1px solid rgba(255,255,255,0.08); padding: 14px 20px; }
  .top { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
  h1 { margin: 0; font-size: 16px; font-weight: 600; color: #fff; }
  .stats { font-size: 12px; color: #a1a1aa; font-family: ui-monospace, monospace; }
  .controls { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; align-items: center; }
  input, select, button { background: #161820; color: #e4e4e7; border: 1px solid rgba(255,255,255,0.12); border-radius: 8px; padding: 7px 10px; font-size: 12px; }
  input[type="search"] { min-width: 220px; }
  button { cursor: pointer; font-weight: 500; }
  button:hover { background: #222531; border-color: rgba(255,255,255,0.24); }
  button.primary { background: #ffffff; color: #09090b; border-color: #ffffff; font-weight: 600; }
  button.danger { background: rgba(244,63,94,0.16); color: #fda4af; border-color: rgba(244,63,94,0.35); }
  main { padding: 18px 20px 60px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; }
  .card { background: #13151c; border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; overflow: hidden; cursor: pointer; transition: border-color 120ms, transform 120ms; }
  .card:hover { border-color: rgba(255,255,255,0.25); }
  .card.flagged { border-color: #fb7185; box-shadow: 0 0 0 1px #fb7185 inset; background: #1c1216; }
  .card.hidden-row { opacity: 0.55; }
  .thumb-wrap { position: relative; aspect-ratio: 1; display: flex; align-items: center; justify-content: center; padding: 10px;
    background-image: linear-gradient(45deg, #1b1e28 25%, transparent 25%), linear-gradient(-45deg, #1b1e28 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1e28 75%), linear-gradient(-45deg, transparent 75%, #1b1e28 75%);
    background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0; background-color: #14161e; }
  .thumb-wrap img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .badge { position: absolute; top: 6px; left: 6px; font-size: 9px; font-family: ui-monospace, monospace; font-weight: 700; padding: 2px 5px; border-radius: 4px; text-transform: uppercase; background: rgba(0,0,0,0.72); color: #e4e4e7; border: 1px solid rgba(255,255,255,0.12); }
  .badge.svg { color: #6ee7b7; border-color: rgba(52,211,153,0.4); }
  .badge.hidden { left: auto; right: 6px; color: #fcd34d; border-color: rgba(251,191,36,0.4); }
  .flag-pill { position: absolute; bottom: 6px; right: 6px; font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: #fb7185; color: #09090b; display: none; }
  .card.flagged .flag-pill { display: inline-block; }
  .meta { padding: 8px 9px; font-size: 11px; border-top: 1px solid rgba(255,255,255,0.06); }
  .name { font-weight: 600; color: #f4f4f5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sub { font-size: 9.5px; font-family: ui-monospace, monospace; color: #71717a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
  .empty { text-align: center; padding: 64px 20px; color: #71717a; font-size: 13px; }
  .cmd-bar { margin-top: 10px; font-family: ui-monospace, monospace; font-size: 11px; color: #a1a1aa; background: #0a0b0f; border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 8px 10px; overflow-x: auto; white-space: nowrap; display: none; }
</style>
</head>
<body>
<header>
  <div class="top">
    <h1>Kreathief Studio Assets Curation Sheet</h1>
    <div class="stats" id="stats">Loading...</div>
  </div>
  <div class="controls">
    <input type="search" id="search" placeholder="Search id, name, pack, category..." />
    <select id="packFilter"><option value="">All packs</option></select>
    <select id="fmtFilter">
      <option value="">All formats</option>
      <option value="svg">SVG only</option>
      <option value="webp">WebP only</option>
      <option value="png">PNG only</option>
      <option value="hidden">Hidden (is_public=false)</option>
      <option value="flagged">Flagged only</option>
    </select>
    <button type="button" id="clearFlags">Clear Flags</button>
    <button type="button" id="copyCmd" class="danger">Copy Hide Command</button>
    <button type="button" id="exportJson" class="primary">Export Flagged JSON</button>
  </div>
  <div class="cmd-bar" id="cmdBar"></div>
</header>
<main>
  <div class="grid" id="grid"></div>
  <div class="empty" id="empty" style="display:none;">No assets match your filters.</div>
</main>
<script>
const ASSETS = ${payload};
const META = ${metaJson};
const STORAGE_KEY = 'kreathief_curation_flagged_v1';
const flagged = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));

const packSelect = document.getElementById('packFilter');
const packs = Array.from(new Set(ASSETS.map(a => a.pack_id))).sort();
for (const p of packs) {
  const opt = document.createElement('option');
  opt.value = p;
  opt.textContent = p;
  packSelect.appendChild(opt);
}

const searchEl = document.getElementById('search');
const fmtEl = document.getElementById('fmtFilter');
const gridEl = document.getElementById('grid');
const emptyEl = document.getElementById('empty');
const statsEl = document.getElementById('stats');
const cmdBar = document.getElementById('cmdBar');

function saveFlags() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(flagged)));
}

function getFiltered() {
  const q = searchEl.value.trim().toLowerCase();
  const pack = packSelect.value;
  const fmt = fmtEl.value;
  return ASSETS.filter(a => {
    if (pack && a.pack_id !== pack) return false;
    if (fmt === 'svg' && a.format !== 'svg') return false;
    if (fmt === 'webp' && a.format !== 'webp') return false;
    if (fmt === 'png' && a.format !== 'png') return false;
    if (fmt === 'hidden' && a.is_public) return false;
    if (fmt === 'flagged' && !flagged.has(a.id)) return false;
    if (q) {
      const hay = (a.id + ' ' + a.name + ' ' + a.pack_id + ' ' + a.category).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function render() {
  const list = getFiltered();
  const svgs = ASSETS.filter(a => a.format === 'svg').length;
  const hidden = ASSETS.filter(a => !a.is_public).length;
  statsEl.textContent = list.length + ' shown / ' + ASSETS.length + ' total | ' + svgs + ' SVG | ' + hidden + ' hidden | ' + flagged.size + ' flagged | ' + META.generatedAt;
  gridEl.innerHTML = '';
  emptyEl.style.display = list.length ? 'none' : 'block';

  const frag = document.createDocumentFragment();
  for (const a of list) {
    const card = document.createElement('div');
    card.className = 'card' + (flagged.has(a.id) ? ' flagged' : '') + (a.is_public ? '' : ' hidden-row');
    card.title = 'Click to flag/unflag ' + a.id + ' (Ctrl/Cmd+Click to open full asset)';

    const wrap = document.createElement('div');
    wrap.className = 'thumb-wrap';
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.src = a.thumb;
    img.alt = a.name;
    wrap.appendChild(img);

    const badge = document.createElement('span');
    badge.className = 'badge' + (a.format === 'svg' ? ' svg' : '');
    badge.textContent = a.format;
    wrap.appendChild(badge);

    if (!a.is_public) {
      const hb = document.createElement('span');
      hb.className = 'badge hidden';
      hb.textContent = 'hidden';
      wrap.appendChild(hb);
    }

    const fp = document.createElement('span');
    fp.className = 'flag-pill';
    fp.textContent = 'HIDE';
    wrap.appendChild(fp);

    const meta = document.createElement('div');
    meta.className = 'meta';
    const nm = document.createElement('div');
    nm.className = 'name';
    nm.textContent = a.name;
    const sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = a.id;
    meta.appendChild(nm);
    meta.appendChild(sub);

    card.appendChild(wrap);
    card.appendChild(meta);
    card.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey) {
        window.open(a.full, '_blank', 'noopener,noreferrer');
        return;
      }
      if (flagged.has(a.id)) flagged.delete(a.id); else flagged.add(a.id);
      saveFlags();
      render();
    });
    frag.appendChild(card);
  }
  gridEl.appendChild(frag);
}

searchEl.addEventListener('input', render);
packSelect.addEventListener('change', render);
fmtEl.addEventListener('change', render);

document.getElementById('clearFlags').addEventListener('click', () => {
  flagged.clear();
  saveFlags();
  cmdBar.style.display = 'none';
  render();
});

document.getElementById('copyCmd').addEventListener('click', async () => {
  const ids = Array.from(flagged);
  if (!ids.length) { alert('Flag at least one weak asset first.'); return; }
  const cmd = ids.length <= 10
    ? 'node scripts/curate-studio-assets.mjs hide --ids=' + ids.join(',') + ' --apply'
    : 'node scripts/curate-studio-assets.mjs hide --file=flagged-ids.json --apply';
  cmdBar.textContent = cmd;
  cmdBar.style.display = 'block';
  try { await navigator.clipboard.writeText(cmd); } catch {}
});

document.getElementById('exportJson').addEventListener('click', () => {
  const ids = Array.from(flagged);
  const blob = new Blob([JSON.stringify({ ids, exportedAt: new Date().toISOString(), count: ids.length }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'flagged-ids.json';
  a.click();
});

render();
</script>
</body>
</html>
`;
}

function loadTargetIds(flags) {
  const ids = [];
  if (typeof flags.ids === 'string' && flags.ids.trim()) {
    for (const part of flags.ids.split(',')) {
      const cleaned = part.trim();
      if (cleaned) {
        ids.push(cleaned);
      }
    }
  }
  if (typeof flags.file === 'string' && flags.file.trim()) {
    const filePath = path.resolve(process.cwd(), flags.file.trim());
    if (!fs.existsSync(filePath)) {
      throw new Error(`IDs file not found: ${filePath}`);
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.ids) ? parsed.ids : [];
    for (const item of list) {
      if (typeof item === 'string' && item.trim()) {
        ids.push(item.trim());
      }
    }
  }
  return Array.from(new Set(ids));
}

async function runAudit(flags) {
  const cfg = getSupabaseConfig({ requireServiceRole: false });
  const outDir = typeof flags.out === 'string' && flags.out.trim() ? path.resolve(process.cwd(), flags.out) : DEFAULT_OUT_DIR;
  fs.mkdirSync(outDir, { recursive: true });

  process.stdout.write(`[audit] Querying ${cfg.url}/rest/v1/studio_assets ...\n`);
  if (!cfg.isServiceRole) {
    process.stdout.write('[audit] Using anon key (public rows only). Set SUPABASE_SERVICE_ROLE_KEY to also view hidden rows.\n');
  }
  const rows = await fetchAssets({ url: cfg.url, key: cfg.key, flags });
  if (flags['download-thumbs'] && rows.length > 0) {
    await downloadThumbsLocally(rows, outDir);
  }

  const formatCounts = {};
  const packCounts = {};
  let publicCount = 0;
  let hiddenCount = 0;
  for (const r of rows) {
    const fmt = inferFormat(r);
    formatCounts[fmt] = (formatCounts[fmt] || 0) + 1;
    packCounts[r.pack_id] = (packCounts[r.pack_id] || 0) + 1;
    if (r.is_public) {
      publicCount++;
    } else {
      hiddenCount++;
    }
  }

  const meta = {
    generatedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') + 'Z',
    total: rows.length,
    publicCount,
    hiddenCount,
    formatCounts,
    packCounts,
  };

  const invPath = path.join(outDir, 'assets-inventory.json');
  const htmlPath = path.join(outDir, 'contact-sheet.html');
  fs.writeFileSync(invPath, JSON.stringify({ meta, assets: rows }, null, 2), 'utf8');
  fs.writeFileSync(htmlPath, buildContactSheetHtml(rows, meta), 'utf8');

  process.stdout.write(
    [
      `[audit] Done: ${rows.length} assets (${publicCount} public, ${hiddenCount} hidden).`,
      `[audit] Formats: ${JSON.stringify(formatCounts)}`,
      `[audit] Inventory: ${invPath}`,
      `[audit] Contact sheet: ${htmlPath}`,
      '',
    ].join('\n')
  );
}

async function runSetVisibility(targetPublic, flags) {
  const ids = loadTargetIds(flags);
  if (ids.length === 0) {
    throw new Error(`No asset IDs provided. Pass --ids=a,b or --file=flagged-ids.json.`);
  }
  const apply = Boolean(flags.apply);
  const action = targetPublic ? 'restore (is_public=true)' : 'hide (is_public=false)';

  process.stdout.write(`[${targetPublic ? 'restore' : 'hide'}] ${ids.length} unique asset ID(s) targeted to ${action}.\n`);
  process.stdout.write(`[preview] Sample: ${ids.slice(0, 10).join(', ')}${ids.length > 10 ? ', ...' : ''}\n`);

  if (!apply) {
    process.stdout.write('[dry-run] No database changes made. Re-run with --apply to execute.\n');
    return;
  }

  const cfg = getSupabaseConfig({ requireServiceRole: true });
  const batchSize = 50;
  let updated = 0;

  for (let i = 0; i < ids.length; i += batchSize) {
    const chunk = ids.slice(i, i + batchSize);
    const filter = `id=in.(${chunk.map((id) => encodeURIComponent(id)).join(',')})`;
    const res = await fetch(`${cfg.url}/rest/v1/studio_assets?${filter}`, {
      method: 'PATCH',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ is_public: targetPublic }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Supabase PATCH failed (${res.status}): ${body.slice(0, 300)}`);
    }
    const rows = await res.json();
    updated += Array.isArray(rows) ? rows.length : chunk.length;
    process.stdout.write(`[apply] Batch ${Math.floor(i / batchSize) + 1}: ${updated}/${ids.length} updated.\n`);
  }

  process.stdout.write(`[done] ${updated} row(s) set to is_public=${targetPublic}. Storage files were NOT deleted.\n`);
}

async function main() {
  loadEnvFiles();
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (command === 'help' || flags.help || flags.h) {
    printHelp();
    return;
  }
  if (command === 'audit') {
    await runAudit(flags);
    return;
  }
  if (command === 'hide') {
    await runSetVisibility(false, flags);
    return;
  }
  if (command === 'restore') {
    await runSetVisibility(true, flags);
    return;
  }
  throw new Error(`Unknown command "${command}". Run with --help for usage.`);
}

main().catch((err) => {
  process.stderr.write(`[error] ${err.message}\n`);
  process.exit(1);
});
