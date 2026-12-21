#!/usr/bin/env node
/**
 * Kreathief Local Stdio MCP Server v2.0 (Roadmap Item 9 / G9)
 *
 * Run directly with Node 18+ (zero build step) from Claude Code, Cursor, Windsurf, or Antigravity:
 *
 *   node mcp/kreathief-mcp-server.mjs --project ./my-flyer.kreathief.json
 *
 * Supports BOTH newline-delimited JSON-RPC (MCP 2025-03-26) AND Content-Length framing.
 * Exposes all 13 Kreathief design tools, 4 MCP prompts, 4 MCP resources, offline 3D cutout
 * search, Studio Rules enforcement, 4-axis critique, auto-fix layout, multi-format campaign
 * pack generation, and real PNG export via sharp.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const PROTOCOL_VERSION = '2025-03-26';
const SERVER_INFO = {
  name: 'kreathief-mcp',
  version: '3.5.0',
  title: 'Kreathief Design Studio MCP Server (Local Stdio)',
};

const FORMAT_PRESETS = {
  'instagram-post': { width: 1080, height: 1080, name: 'Instagram Square 1:1' },
  'whatsapp-status': { width: 1080, height: 1920, name: 'WhatsApp Status / Reel 9:16' },
  reel: { width: 1080, height: 1920, name: 'Vertical Reel 9:16' },
  'youtube-thumbnail': { width: 1280, height: 720, name: 'YouTube Thumbnail 16:9' },
  'a4-flyer': { width: 1240, height: 1754, name: 'A4 Print Flyer' },
  'church-flyer': { width: 1080, height: 1350, name: 'Portrait Flyer 4:5' },
  'twitter-banner': { width: 1500, height: 500, name: 'X / Twitter Banner' },
};

function makeText(id, name, text, x, y, w, h, fontSize, color, fontFamily = 'Montserrat', fontWeight = '800', textAlign = 'left') {
  return { id, type: 'text', name, x, y, width: w, height: h, text, fontSize, fontFamily, fontWeight, fontStyle: 'normal', textDecoration: 'none', textAlign, letterSpacing: 0, lineHeight: 1.15, textTransform: 'none', color, rotation: 0, opacity: 1, locked: false, visible: true };
}

const STARTER_TEMPLATES = [
  {
    id: 'nigerian-church-sunday',
    name: 'Nigerian Church Sunday Service',
    vertical: 'church',
    preset: 'church-flyer',
    description: 'Royal navy & 24K gold 4:5 church flyer with clear Minister, Date/Time, and Venue hierarchy.',
    backgroundColor: '#0B1024',
    layers: [
      makeText('tpl_kicker', 'Church Name', 'DOMINION SANCTUARY LAGOS', 90, 90, 900, 44, 24, '#F5C542', 'Montserrat', '700', 'center'),
      makeText('tpl_headline', 'Headline', 'SUNDAY GLORY SERVICE', 90, 170, 900, 170, 74, '#FFFFFF', 'Montserrat', '900', 'center'),
      makeText('tpl_subhead', 'Theme', 'An Encounter of Grace, Power & Fresh Oil', 110, 380, 860, 64, 30, '#E2E8F0', 'Inter', '600', 'center'),
      makeText('tpl_minister', 'Minister', 'Ministering: Pastor David Adeyemi', 110, 980, 860, 56, 30, '#F5C542', 'Montserrat', '700', 'center'),
      makeText('tpl_footer', 'Date & Venue', 'Sunday 8:00 AM • Lekki Phase 1 Auditorium, Lagos', 90, 1140, 900, 54, 24, '#CBD5E1', 'Inter', '600', 'center'),
    ],
  },
  {
    id: 'night-of-fire-vigil',
    name: 'Night of Fire Vigil',
    vertical: 'church',
    preset: 'church-flyer',
    description: 'High-impact midnight violet & gold vigil poster for Friday 10PM services.',
    backgroundColor: '#140929',
    layers: [
      makeText('tpl_kicker', 'Event Badge', 'MONTHLY PROPHETIC VIGIL', 90, 95, 900, 42, 24, '#FBBF24', 'Montserrat', '700', 'center'),
      makeText('tpl_headline', 'Headline', 'NIGHT OF FIRE', 90, 180, 900, 130, 86, '#FFFFFF', 'Bebas Neue', '800', 'center'),
      makeText('tpl_subhead', 'Scripture', 'Luke 3:16 • Come Expectant for Fresh Fire', 110, 340, 860, 58, 28, '#E2E8F0', 'Inter', '600', 'center'),
      makeText('tpl_footer', 'Schedule & Venue', 'Friday 10:00 PM Till Dawn • Main Auditorium, Ikeja', 90, 1130, 900, 54, 24, '#FDE68A', 'Inter', '700', 'center'),
    ],
  },
  {
    id: 'lagos-club-detty-december',
    name: 'Lagos Club & Detty December',
    vertical: 'club',
    preset: 'church-flyer',
    description: 'Electric dark nightlife poster with DJ lineup and VIP table reservation footer.',
    backgroundColor: '#0A0618',
    layers: [
      makeText('tpl_kicker', 'City Tag', 'VICTORIA ISLAND • LAGOS', 90, 95, 900, 42, 22, '#F472B6', 'Space Grotesk', '700', 'center'),
      makeText('tpl_headline', 'Headline', 'DETTY DECEMBER SHUTDOWN', 90, 175, 900, 175, 76, '#FFFFFF', 'Syne', '800', 'center'),
      makeText('tpl_subhead', 'Lineup', 'Live DJ Lineup • Afrobeats, Amapiano & Bottle Service', 110, 390, 860, 64, 28, '#E2E8F0', 'Inter', '600', 'center'),
      makeText('tpl_footer', 'VIP CTA', 'Friday 10PM • VIP Tables & RSVP: DM @LagosNights', 90, 1140, 900, 54, 24, '#38BDF8', 'Space Grotesk', '700', 'center'),
    ],
  },
  {
    id: 'jollof-food-promo',
    name: 'Smoky Jollof & Grill Promo',
    vertical: 'food',
    preset: 'instagram-post',
    description: 'Warm espresso & amber restaurant square flyer for Nigerian meals and QSR combos.',
    backgroundColor: '#1F0F09',
    layers: [
      makeText('tpl_kicker', 'Tag', 'HOT OFF THE FLAME', 80, 85, 920, 42, 24, '#F59E0B', 'Montserrat', '700', 'left'),
      makeText('tpl_headline', 'Headline', 'SMOKY PARTY JOLLOF COMBO', 80, 155, 920, 170, 70, '#FEF3C7', 'Montserrat', '900', 'left'),
      makeText('tpl_subhead', 'Details', 'Grilled Chicken, Sweet Plantain & Chilled Zobo', 80, 360, 920, 60, 30, '#FFFFFF', 'Inter', '600', 'left'),
      makeText('tpl_footer', 'Order CTA', 'Order Now • Fast Delivery Across Lagos', 80, 900, 920, 54, 26, '#FBBF24', 'Montserrat', '800', 'left'),
    ],
  },
  {
    id: 'fintech-launch',
    name: 'Clean Fintech / SaaS Card',
    vertical: 'fintech',
    preset: 'instagram-post',
    description: 'High-trust light Swiss editorial card for fintech, SaaS, and corporate announcements.',
    backgroundColor: '#F8FAFC',
    layers: [
      makeText('tpl_kicker', 'Category', 'INSTANT TRANSFERS', 84, 96, 912, 40, 22, '#4F46E5', 'Space Grotesk', '700', 'left'),
      makeText('tpl_headline', 'Headline', 'SEND NAIRA IN SECONDS', 84, 165, 912, 160, 68, '#0F172A', 'Space Grotesk', '800', 'left'),
      makeText('tpl_subhead', 'Value Prop', 'Zero hidden fees. Bank-grade security built for modern teams.', 84, 360, 860, 74, 28, '#334155', 'Inter', '500', 'left'),
      makeText('tpl_footer', 'CTA', 'Download the App Today', 84, 900, 912, 52, 26, '#0F172A', 'Space Grotesk', '700', 'left'),
    ],
  },
];

function parseCliArgs(argv) {
  let projectFile = process.env.KREATHIEF_PROJECT_FILE || path.resolve(process.cwd(), 'kreathief-canvas.json');
  for (let i = 0; i < argv.length; i++) {
    if ((argv[i] === '--project' || argv[i] === '-p') && argv[i + 1]) {
      projectFile = path.resolve(process.cwd(), argv[i + 1]);
      i++;
    }
  }
  return {
    projectFile,
    apiUrl: (process.env.KREATHIEF_API_URL || 'https://www.kreathief.com').replace(/\/+$/, ''),
    offline: process.env.KREATHIEF_OFFLINE === '1',
  };
}

const CLI = parseCliArgs(process.argv.slice(2));

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultProject(name = 'Untitled Kreathief Design', width = 1080, height = 1080, backgroundColor = '#0B0D14') {
  return {
    id: makeId('proj'),
    name,
    activeArtboardId: 'ab_main',
    updatedAt: Date.now(),
    artboards: [{ id: 'ab_main', name: 'Page 1', x: 0, y: 0, width, height, backgroundColor, layers: [] }],
  };
}

async function loadProject() {
  try {
    const raw = await fs.readFile(CLI.projectFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.artboards) && parsed.artboards.length > 0) return parsed;
  } catch {
    // First run
  }
  const fresh = createDefaultProject();
  await saveProject(fresh);
  return fresh;
}

async function saveProject(project) {
  await fs.mkdir(path.dirname(CLI.projectFile), { recursive: true });
  await fs.writeFile(CLI.projectFile, JSON.stringify(project, null, 2), 'utf8');
}

function computeSafeZone(w, h) {
  return h / Math.max(1, w) >= 1.65
    ? { left: Math.round(w * 0.07), top: Math.round(h * 0.12), right: Math.round(w * 0.84), bottom: Math.round(h * 0.78), profile: 'vertical-reel-9-16' }
    : { left: Math.round(w * 0.05), top: Math.round(h * 0.05), right: Math.round(w * 0.95), bottom: Math.round(h * 0.95), profile: 'standard' };
}

function parseHexColor(hex) {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) return null;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16) };
}

function relLuminance(rgb) {
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const a = parseHexColor(hexA);
  const b = parseHexColor(hexB);
  if (!a || !b) return 21;
  return (Math.max(relLuminance(a), relLuminance(b)) + 0.05) / (Math.min(relLuminance(a), relLuminance(b)) + 0.05);
}

function extractBgHex(bg) {
  const m = String(bg || '#0B0D14').match(/#[0-9a-f]{3,6}/i);
  return m ? m[0] : '#0B0D14';
}

function lintBoard(board, focusIds = null, studioRules = null) {
  const focus = focusIds ? new Set(focusIds) : null;
  const isFocused = (id) => !focus || focus.has(id);
  const violations = [];
  const artW = board.width || 1080;
  const artH = board.height || 1080;
  const safe = computeSafeZone(artW, artH);
  const bgHex = extractBgHex(board.backgroundColor);
  const rules = studioRules?.enabled ? studioRules : null;
  const forbiddenHex = new Set((rules?.forbiddenColors || []).map((c) => c.toUpperCase()));
  const textLayers = (board.layers || []).filter((l) => l && l.type === 'text' && l.visible !== false);

  if (forbiddenHex.has(bgHex.toUpperCase())) {
    violations.push({ code: 'forbidden_color', severity: 'hard', layerIds: [], message: `Background ${bgHex} is forbidden by Studio Rules.` });
  }

  for (let i = 0; i < textLayers.length; i++) {
    for (let j = i + 1; j < textLayers.length; j++) {
      const a = textLayers[i];
      const b = textLayers[j];
      if (!isFocused(a.id) && !isFocused(b.id)) continue;
      const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
      const iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
      const smaller = Math.min(Math.max(1, a.width * a.height), Math.max(1, b.width * b.height));
      if ((ix * iy) / smaller >= 0.12) {
        violations.push({ code: 'text_overlap', severity: 'hard', layerIds: [a.id, b.id], message: `Text "${a.name}" overlaps "${b.name}".` });
      }
    }
  }

  for (const tl of textLayers) {
    if (!isFocused(tl.id)) continue;
    if (tl.x < -2 || tl.y < -2 || tl.x + tl.width > artW + 2 || tl.y + tl.height > artH + 2) {
      violations.push({ code: 'off_canvas', severity: 'hard', layerIds: [tl.id], message: `Text "${tl.name}" is clipped outside ${artW}x${artH}.` });
    } else if (tl.x < safe.left || tl.y < safe.top || tl.x + tl.width > safe.right || tl.y + tl.height > safe.bottom) {
      violations.push({ code: 'safe_zone', severity: safe.profile === 'vertical-reel-9-16' ? 'hard' : 'soft', layerIds: [tl.id], message: `Text "${tl.name}" sits outside ${safe.profile} safe zone.` });
    }
    const threshold = (tl.fontSize || 24) >= 36 ? 3.0 : 4.5;
    const ratio = contrastRatio(tl.color || '#FFFFFF', bgHex);
    if (ratio < threshold) {
      violations.push({ code: 'low_contrast', severity: 'hard', layerIds: [tl.id], message: `Text "${tl.name}" contrast ${ratio.toFixed(2)}:1 (needs ${threshold}:1).` });
    }
    if (rules) {
      const lower = String(tl.text || '').toLowerCase();
      for (const w of rules.forbiddenWords || []) {
        if (w && lower.includes(w.toLowerCase())) {
          violations.push({ code: 'forbidden_word', severity: 'hard', layerIds: [tl.id], message: `Text "${tl.name}" contains forbidden word "${w}".` });
        }
      }
    }
  }
  return violations;
}

function scoreBoard(board, studioRules = null) {
  const violations = lintBoard(board, null, studioRules);
  const hardCount = violations.filter((v) => v.severity === 'hard').length;
  const hierarchy = Math.max(0, Math.min(100, 90 - violations.filter((v) => v.code === 'text_overlap').length * 28));
  const contrast = Math.max(0, Math.min(100, 96 - violations.filter((v) => v.code === 'low_contrast').length * 32));
  const whitespace = Math.max(0, Math.min(100, 92 - violations.filter((v) => v.code === 'off_canvas').length * 30 - violations.filter((v) => v.code === 'safe_zone').length * 12));
  const brand = Math.max(0, Math.min(100, 95 - violations.filter((v) => v.code === 'forbidden_word' || v.code === 'forbidden_color').length * 35));
  const overallScore = Math.round(hierarchy * 0.28 + contrast * 0.32 + whitespace * 0.22 + brand * 0.18);
  return { overallScore, scores: { hierarchy, contrast, whitespace, brand }, verdict: hardCount === 0 && overallScore >= 75 ? 'approve' : 'revise', hardViolations: hardCount, violations };
}

function autoFixBoard(board, studioRules = null) {
  const actions = [];
  const safe = computeSafeZone(board.width || 1080, board.height || 1080);
  const safeW = Math.max(180, safe.right - safe.left);
  const bgHex = extractBgHex(board.backgroundColor);
  const bgRgb = parseHexColor(bgHex);
  const safeInk = !bgRgb || relLuminance(bgRgb) < 0.45 ? '#FFFFFF' : '#0F172A';
  const texts = (board.layers || []).filter((l) => l && l.type === 'text' && l.visible !== false).sort((a, b) => a.y - b.y);
  let prevBottom = safe.top - 12;

  for (const tl of texts) {
    if (tl.width > safeW) { tl.width = safeW; actions.push(`Clamped "${tl.name}" width`); }
    tl.x = Math.max(safe.left, Math.min(safe.right - tl.width, tl.x));
    const minY = Math.max(safe.top, prevBottom + 16);
    if (tl.y < minY) { tl.y = Math.min(safe.bottom - tl.height, minY); actions.push(`Resolved overlap on "${tl.name}"`); }
    if (tl.y + tl.height > safe.bottom) { tl.y = Math.max(safe.top, safe.bottom - tl.height); }
    prevBottom = tl.y + tl.height;
    const threshold = (tl.fontSize || 24) >= 36 ? 3.0 : 4.5;
    if (contrastRatio(tl.color || '#FFFFFF', bgHex) < threshold) {
      tl.color = safeInk;
      actions.push(`Upgraded "${tl.name}" contrast to ${safeInk}`);
    }
    if (studioRules?.enabled && studioRules.preferredFonts?.[0]) {
      tl.fontFamily = studioRules.preferredFonts[0];
    }
  }
  return { fixedCount: actions.length, actions };
}

function scaleBoard(source, width, height, name, offsetX) {
  const sx = width / Math.max(1, source.width || 1080);
  const sy = height / Math.max(1, source.height || 1080);
  const fontScale = Math.min(sx, sy);
  const safe = computeSafeZone(width, height);
  const safeW = Math.max(180, safe.right - safe.left);
  const layers = (source.layers || []).map((l, i) => {
    const c = structuredClone(l);
    c.id = `${l.id || 'l'}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    c.x = Math.round((l.x || 0) * sx);
    c.y = Math.round((l.y || 0) * sy);
    c.width = Math.max(12, Math.round((l.width || 100) * sx));
    c.height = Math.max(12, Math.round((l.height || 40) * sy));
    if (c.type === 'text') {
      if (typeof c.fontSize === 'number') c.fontSize = Math.max(14, Math.round(c.fontSize * fontScale));
      c.width = Math.min(c.width, safeW);
      c.x = Math.max(safe.left, Math.min(safe.right - c.width, c.x));
      c.y = Math.max(safe.top, Math.min(safe.bottom - c.height, c.y));
    }
    return c;
  });
  return { id: makeId('ab'), name, x: offsetX, y: source.y || 0, width, height, backgroundColor: source.backgroundColor, layers };
}

let cachedLocalPacks = null;
async function loadLocalPacks() {
  if (cachedLocalPacks) return cachedLocalPacks;
  try {
    const raw = await fs.readFile(path.join(REPO_ROOT, 'public', 'data', 'nb3-studio-packs.json'), 'utf8');
    const parsed = JSON.parse(raw);
    cachedLocalPacks = Array.isArray(parsed?.packs) ? parsed.packs : [];
  } catch {
    cachedLocalPacks = [];
  }
  return cachedLocalPacks;
}

async function searchCutouts(query, category, limit = 8) {
  const tokens = String(query || '').toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
  const catLower = category ? String(category).toLowerCase() : '';
  const results = [];
  const seen = new Set();

  if (!CLI.offline) {
    try {
      const params = new URLSearchParams({ q: query, limit: String(limit) });
      if (category) params.set('category', category);
      const res = await fetch(`${CLI.apiUrl}/api/assets?${params.toString()}`, { signal: AbortSignal.timeout(4500) });
      if (res.ok) {
        const data = await res.json();
        for (const item of data?.items || []) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          results.push({ id: item.id, name: item.name, packId: item.pack_id || '', packTitle: item.pack_title || '', category: item.category || '', thumbUrl: item.thumb_url || item.full_url || '', fullUrl: item.full_url || item.thumb_url || '', keywords: Array.isArray(item.keywords) ? item.keywords : [] });
        }
      }
    } catch {
      // Offline fallback
    }
  }

  const packs = await loadLocalPacks();
  const scored = [];
  for (const pack of packs) {
    const packHay = `${pack.id || ''} ${pack.title || ''} ${pack.badge || ''}`.toLowerCase();
    if (catLower && !packHay.includes(catLower)) continue;
    for (const item of pack.items || []) {
      if (seen.has(item.id)) continue;
      const nameLower = String(item.name || '').toLowerCase();
      const kwList = Array.isArray(item.keywords) ? item.keywords.map((k) => String(k).toLowerCase()) : [];
      let score = 0;
      for (const tok of tokens) {
        if (nameLower.includes(tok)) score += 10;
        if (kwList.some((k) => k.includes(tok))) score += 6;
        if (packHay.includes(tok)) score += 3;
      }
      if (score > 0 || tokens.length === 0) {
        const src = String(item.src || '');
        const fullUrl = src.startsWith('http') ? src : `${CLI.apiUrl}${src.startsWith('/') ? '' : '/'}${src}`;
        scored.push({ score, item: { id: item.id, name: item.name, packId: pack.id, packTitle: pack.title, category: pack.badge || pack.id, thumbUrl: fullUrl, fullUrl, keywords: kwList } });
      }
    }
  }
  scored.sort((a, b) => b.score - a.score);
  for (const e of scored) {
    if (results.length >= limit) break;
    results.push(e.item);
  }
  return results.slice(0, limit);
}

function escapeXml(raw) {
  return String(raw || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function renderBoardToSvg(board) {
  const width = Math.max(1, Math.round(board.width || 1080));
  const height = Math.max(1, Math.round(board.height || 1080));
  const bg = board.backgroundColor || '#0B0D14';
  const defs = [];
  const body = [];

  const gradMatch = bg.match(/linear-gradient\(\s*([-\d.]+)deg\s*,\s*([^,]+)\s*,\s*([^)]+)\)/i);
  if (gradMatch) {
    const angle = Number(gradMatch[1]) || 135;
    const c1 = gradMatch[2].trim().split(/\s+/)[0];
    const c2 = gradMatch[3].trim().split(/\s+/)[0];
    defs.push(`<linearGradient id="ab-bg-grad" gradientTransform="rotate(${angle - 90} 0.5 0.5)"><stop offset="0%" stop-color="${escapeXml(c1)}" /><stop offset="100%" stop-color="${escapeXml(c2)}" /></linearGradient>`);
    body.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="url(#ab-bg-grad)" />`);
  } else {
    body.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(bg)}" />`);
  }

  for (const layer of (board.layers || []).filter((l) => l && l.visible !== false)) {
    const x = Number(layer.x || 0);
    const y = Number(layer.y || 0);
    const w = Math.max(1, Number(layer.width || 100));
    const h = Math.max(1, Number(layer.height || 100));
    const opacity = typeof layer.opacity === 'number' ? Math.max(0, Math.min(1, layer.opacity)) : 1;
    const rot = Number(layer.rotation || 0);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const transform = rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : '';
    const opAttr = opacity < 1 ? ` opacity="${opacity.toFixed(3)}"` : '';

    if (layer.type === 'text') {
      const fontSize = Math.max(8, Number(layer.fontSize || 36));
      const align = layer.textAlign || 'left';
      const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
      const tx = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
      const lines = String(layer.text || '').split(/\r?\n/);
      const tspans = lines.map((line, i) => `<tspan x="${tx}" dy="${i === 0 ? fontSize : Math.round(fontSize * (layer.lineHeight || 1.15))}">${escapeXml(line)}</tspan>`).join('');
      body.push(`<text id="${escapeXml(layer.id)}" x="${tx}" y="${y}" fill="${escapeXml(layer.color || '#FFFFFF')}" font-family="${escapeXml(layer.fontFamily || 'Inter, sans-serif')}" font-size="${fontSize}" font-weight="${escapeXml(String(layer.fontWeight || '700'))}" text-anchor="${anchor}"${opAttr}${transform}>${tspans}</text>`);
    } else if (layer.type === 'image' && layer.src) {
      body.push(`<image id="${escapeXml(layer.id)}" href="${escapeXml(layer.src)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"${opAttr}${transform} />`);
    } else if (layer.type === 'circle') {
      body.push(`<ellipse id="${escapeXml(layer.id)}" cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" fill="${escapeXml(layer.color || '#FFFFFF')}"${opAttr}${transform} />`);
    } else {
      const rx = Number(layer.cornerRadius || 0);
      body.push(`<rect id="${escapeXml(layer.id)}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}" fill="${escapeXml(layer.color || '#FFFFFF')}"${opAttr}${transform} />`);
    }
  }
  const defsXml = defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${defsXml}${body.join('')}</svg>`;
}

const PROMPTS = [
  { name: 'design_nigerian_church_flyer', description: 'Build a high-contrast Nigerian church flyer with studio 3D cutouts.', arguments: [{ name: 'theme', required: true }, { name: 'date', required: true }, { name: 'minister', required: false }, { name: 'venue', required: false }] },
  { name: 'design_lagos_club_poster', description: 'Build a Lagos nightlife / Detty December club poster.', arguments: [{ name: 'event_name', required: true }, { name: 'venue', required: true }, { name: 'allow_pidgin', required: false }] },
  { name: 'create_weekly_church_pack', description: 'Generate a Weekly Church Pack across 4:5, 1:1, and 9:16 WhatsApp Status.', arguments: [{ name: 'church_name', required: true }, { name: 'sunday_theme', required: true }, { name: 'vigil_theme', required: false }] },
  { name: 'audit_and_polish_design', description: 'Inspect, critique, auto-fix layout/contrast, and export.', arguments: [{ name: 'brand_voice', required: false }] },
];

const TOOLS = [
  { name: 'create_project', description: 'Create/reset project from templateId, preset, or custom dimensions.', annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false }, inputSchema: { type: 'object', properties: { name: { type: 'string' }, templateId: { type: 'string' }, preset: { type: 'string', enum: Object.keys(FORMAT_PRESETS) }, width: { type: 'number' }, height: { type: 'number' }, backgroundColor: { type: 'string' } } } },
  { name: 'list_templates', description: 'List built-in starter templates (church, club, food, fintech).', annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { vertical: { type: 'string' } } } },
  { name: 'inspect_canvas', description: 'Inspect active artboard, all artboards, layers, Studio Rules, and design lint.', annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' }, includeLint: { type: 'boolean' } } } },
  { name: 'add_layer', description: 'Add a text, image (3D cutout), rectangle, or circle layer.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', required: ['type'], properties: { artboardId: { type: 'string' }, type: { type: 'string', enum: ['text', 'image', 'rectangle', 'circle'] }, name: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, height: { type: 'number' }, color: { type: 'string' }, text: { type: 'string' }, fontFamily: { type: 'string' }, fontSize: { type: 'number' }, fontWeight: { type: 'string' }, textAlign: { type: 'string' }, src: { type: 'string' } } } },
  { name: 'update_layers', description: 'Patch layers, delete layers, or update artboard backgroundColor.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' }, patches: { type: 'array' }, deleteLayerIds: { type: 'array', items: { type: 'string' } }, backgroundColor: { type: 'string' } } } },
  { name: 'manage_artboards', description: 'Add, duplicate, switch, resize, or delete artboards.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', required: ['action'], properties: { action: { type: 'string', enum: ['add', 'duplicate', 'switch', 'resize', 'delete'] }, artboardId: { type: 'string' }, name: { type: 'string' }, preset: { type: 'string' }, width: { type: 'number' }, height: { type: 'number' }, backgroundColor: { type: 'string' } } } },
  { name: 'search_3d_cutouts', description: 'Search 1,300+ transparent studio 3D cutouts (live API + offline catalog).', annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', required: ['query'], properties: { query: { type: 'string' }, category: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'apply_brand_skin', description: 'Auto-skin active or all artboards with brand colors & fonts.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' }, applyToAllArtboards: { type: 'boolean' }, backgroundColor: { type: 'string' }, headlineColor: { type: 'string' }, bodyColor: { type: 'string' }, accentColor: { type: 'string' }, headingFont: { type: 'string' }, bodyFont: { type: 'string' } } } },
  { name: 'generate_campaign_pack', description: 'Generate multi-format campaign / Weekly Church Pack across presets & events.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', properties: { sourceArtboardId: { type: 'string' }, presets: { type: 'array', items: { type: 'string' } }, events: { type: 'array' } } } },
  { name: 'set_studio_rules', description: 'Set Studio Rules (AGENTS.md) enforced by design lint.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { enabled: { type: 'boolean' }, brandVoice: { type: 'string' }, allowPidgin: { type: 'boolean' }, forbiddenWords: { type: 'array', items: { type: 'string' } }, forbiddenColors: { type: 'array', items: { type: 'string' } }, preferredFonts: { type: 'array', items: { type: 'string' } }, customMarkdown: { type: 'string' } } } },
  { name: 'critique_design', description: 'Run 4-axis Critic Panel (Hierarchy, Contrast, Whitespace, Brand) -> 0-100 score.', annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' } } } },
  { name: 'auto_fix_layout', description: 'Deterministically fix HARD contrast, overlap, and safe-zone issues in one call.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' } } } },
  { name: 'import_project', description: 'Load an existing Kreathief project JSON into the local MCP session.', annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true }, inputSchema: { type: 'object', required: ['project'], properties: { project: { type: 'object' } } } },
  { name: 'reorder_layers', description: 'Change layer z-order (front, back, forward, backward) or pass explicit layerOrder.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' }, layerId: { type: 'string' }, direction: { type: 'string', enum: ['front', 'back', 'forward', 'backward'] }, layerOrder: { type: 'array', items: { type: 'string' } } } } },
  { name: 'align_layers', description: 'Align or vertically stack layers (center-x, center-y, left, right, top, bottom, stack-vertical).', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', required: ['alignment'], properties: { artboardId: { type: 'string' }, layerIds: { type: 'array', items: { type: 'string' } }, alignment: { type: 'string' }, gap: { type: 'number' } } } },
  { name: 'open_in_studio', description: 'Return Kreathief Studio handoff URL and importable project JSON.', annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' } } } },
  { name: 'duplicate_layer', description: 'Duplicate a layer with optional offsetX, offsetY, targetArtboardId, and overrides.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', required: ['layerId'], properties: { artboardId: { type: 'string' }, layerId: { type: 'string' }, targetArtboardId: { type: 'string' }, offsetX: { type: 'number' }, offsetY: { type: 'number' }, overrides: { type: 'object' } } } },
  { name: 'undo', description: 'Undo the last mutating MCP operation.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', properties: {} } },
  { name: 'redo', description: 'Redo the last undone MCP operation.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', properties: {} } },
  { name: 'batch_operations', description: 'Execute up to 15 MCP tool calls sequentially in one round-trip.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', required: ['operations'], properties: { operations: { type: 'array' }, continueOnError: { type: 'boolean' } } } },
  { name: 'extract_design_tokens', description: 'Extract colors, fonts, typography scale, and CSS custom properties for React/Tailwind codebases.', annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' } } } },
  { name: 'save_to_cloud', description: 'Save a timestamped project snapshot backup locally in stdio mode.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }, inputSchema: { type: 'object', properties: {} } },
  { name: 'export', description: 'Export active artboard to SVG, PNG (via sharp), or JSON, optionally to outputPath.', annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }, inputSchema: { type: 'object', properties: { artboardId: { type: 'string' }, format: { type: 'string', enum: ['svg', 'png', 'json'] }, outputPath: { type: 'string' } } } },
];

function toolOk(payload) { return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], isError: false }; }
function toolErr(message) { return { content: [{ type: 'text', text: JSON.stringify({ error: message }, null, 2) }], isError: true }; }

async function handleRequest(req) {
  const id = req.id !== undefined ? req.id : null;
  if (req.method === 'notifications/initialized' || req.method === 'notifications/cancelled') return null;

  try {
    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: `Active Kreathief project: ${CLI.projectFile}. Use list_templates or create_project, search_3d_cutouts, add_layer, critique_design, auto_fix_layout, generate_campaign_pack, and export.`,
        },
      };
    }
    if (req.method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (req.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    if (req.method === 'prompts/list') return { jsonrpc: '2.0', id, result: { prompts: PROMPTS } };
    if (req.method === 'prompts/get') {
      const pName = String(req.params?.name || '');
      const a = req.params?.arguments || {};
      const map = {
        design_nigerian_church_flyer: `Use create_project(templateId="nigerian-church-sunday"), set headline "${a.theme || 'SUNDAY GLORY SERVICE'}", date "${a.date || 'Sunday 8:00 AM'}", minister "${a.minister || 'Pastor David'}", venue "${a.venue || 'Main Auditorium'}", add a 3D cutout from search_3d_cutouts, then call critique_design + auto_fix_layout and export.`,
        design_lagos_club_poster: `Use create_project(templateId="lagos-club-detty-december") for "${a.event_name || 'DETTY DECEMBER'}" at "${a.venue || 'Victoria Island'}", search 3D cutouts for "dj neon", then critique_design and export.`,
        create_weekly_church_pack: `Start from create_project(templateId="nigerian-church-sunday", name="${a.church_name || 'Weekly Church Pack'}"), then call generate_campaign_pack across church-flyer, instagram-post, and whatsapp-status.`,
        audit_and_polish_design: `Call inspect_canvas, critique_design, auto_fix_layout if needed, and export.`,
      };
      if (!map[pName]) return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown prompt: ${pName}` } };
      return { jsonrpc: '2.0', id, result: { description: pName, messages: [{ role: 'user', content: { type: 'text', text: map[pName] } }] } };
    }
    if (req.method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            { uri: 'kreathief://canvas/current', name: 'Current Kreathief Canvas', mimeType: 'application/json' },
            { uri: 'kreathief://rules/current', name: 'Active Studio Rules', mimeType: 'application/json' },
            { uri: 'kreathief://templates', name: 'Starter Templates', mimeType: 'application/json' },
            { uri: 'kreathief://catalog/packs', name: 'Kreathief 3D Cutout Packs', mimeType: 'application/json' },
          ],
        },
      };
    }
    if (req.method === 'resources/read') {
      const uri = String(req.params?.uri || '');
      if (uri === 'kreathief://canvas/current') return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(await loadProject(), null, 2) }] } };
      if (uri === 'kreathief://rules/current') return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify((await loadProject()).studioRules || { enabled: false }, null, 2) }] } };
      if (uri === 'kreathief://templates') return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(STARTER_TEMPLATES.map(({ id: tid, name, vertical, preset, description }) => ({ id: tid, name, vertical, preset, description })), null, 2) }] } };
      if (uri === 'kreathief://catalog/packs') return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify({ packs: (await loadLocalPacks()).map((p) => ({ id: p.id, title: p.title, count: (p.items || []).length })) }, null, 2) }] } };
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource: ${uri}` } };
    }

    if (req.method === 'tools/call') {
      const name = String(req.params?.name || '');
      const args = req.params?.arguments || {};

      if (name === 'list_templates') {
        const v = args.vertical ? String(args.vertical).toLowerCase() : null;
        const list = STARTER_TEMPLATES.filter((t) => !v || t.vertical === v).map(({ id: tid, name: tname, vertical, preset, description }) => ({ id: tid, name: tname, vertical, preset, description }));
        return { jsonrpc: '2.0', id, result: toolOk({ count: list.length, templates: list }) };
      }

      if (name === 'create_project') {
        const tpl = args.templateId ? STARTER_TEMPLATES.find((t) => t.id === args.templateId) : undefined;
        const preset = FORMAT_PRESETS[args.preset || tpl?.preset];
        const w = Math.max(100, Math.min(6000, Number(args.width || preset?.width || 1080)));
        const h = Math.max(100, Math.min(6000, Number(args.height || preset?.height || 1080)));
        const bg = args.backgroundColor || tpl?.backgroundColor || '#0B0D14';
        const proj = createDefaultProject(args.name || tpl?.name || preset?.name || 'Untitled Kreathief Design', w, h, bg);
        if (tpl) proj.artboards[0].layers = structuredClone(tpl.layers);
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ projectFile: CLI.projectFile, projectId: proj.id, templateId: tpl?.id || null, width: w, height: h, layerCount: proj.artboards[0].layers.length }) };
      }

      const proj = await loadProject();
      const board = proj.artboards.find((a) => a.id === (args.artboardId || proj.activeArtboardId)) || proj.artboards[0];

      if (name === 'set_studio_rules') {
        proj.studioRules = { ...(proj.studioRules || { enabled: true, brandVoice: 'balanced', allowPidgin: false, forbiddenWords: [], forbiddenColors: [], preferredFonts: [], customMarkdown: '' }), ...args };
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ studioRules: proj.studioRules }) };
      }

      if (name === 'inspect_canvas') {
        const violations = args.includeLint === false ? [] : lintBoard(board, null, proj.studioRules);
        return { jsonrpc: '2.0', id, result: toolOk({ projectFile: CLI.projectFile, artboards: proj.artboards.map((a) => ({ id: a.id, name: a.name, width: a.width, height: a.height, layerCount: a.layers.length })), artboard: board, studioRules: proj.studioRules || null, designLint: { hardCount: violations.filter((v) => v.severity === 'hard').length, violations } }) };
      }

      if (name === 'add_layer') {
        if (!['text', 'image', 'rectangle', 'circle'].includes(args.type)) return { jsonrpc: '2.0', id, result: toolErr(`Unsupported type: ${args.type}`) };
        if (args.type === 'image' && !args.src) return { jsonrpc: '2.0', id, result: toolErr('type="image" requires "src".') };
        const layerId = makeId(args.type.slice(0, 3));
        const layer = {
          id: layerId, type: args.type, name: args.name || `${args.type} Layer`,
          x: Number(args.x ?? Math.round(board.width * 0.1)), y: Number(args.y ?? Math.round(board.height * 0.12)),
          width: Math.max(10, Number(args.width ?? (args.type === 'text' ? Math.round(board.width * 0.8) : 320))),
          height: Math.max(10, Number(args.height ?? (args.type === 'text' ? 90 : 320))),
          rotation: Number(args.rotation ?? 0), opacity: typeof args.opacity === 'number' ? args.opacity : 1, locked: false, visible: true,
          ...(args.type === 'text' ? { text: String(args.text || 'Headline'), fontFamily: String(args.fontFamily || proj.studioRules?.preferredFonts?.[0] || 'Montserrat'), fontSize: Number(args.fontSize || 56), fontWeight: String(args.fontWeight || '800'), textAlign: args.textAlign || 'left', lineHeight: 1.15, color: String(args.color || '#FFFFFF') } : args.type === 'image' ? { src: String(args.src), cornerRadius: Number(args.cornerRadius || 0) } : { color: String(args.color || '#FFD700'), cornerRadius: Number(args.cornerRadius || 0) }),
        };
        board.layers.push(layer);
        await saveProject(proj);
        const violations = lintBoard(board, [layerId], proj.studioRules);
        return { jsonrpc: '2.0', id, result: toolOk({ addedLayerId: layerId, layerCount: board.layers.length, designLint: { hardCount: violations.filter((v) => v.severity === 'hard').length, violations } }) };
      }

      if (name === 'update_layers') {
        if (typeof args.backgroundColor === 'string' && args.backgroundColor.trim()) board.backgroundColor = args.backgroundColor.trim();
        const patchMap = new Map((Array.isArray(args.patches) ? args.patches : []).map((p) => [p.id, p.updates || {}]));
        const delSet = new Set(Array.isArray(args.deleteLayerIds) ? args.deleteLayerIds : []);
        const touched = [];
        board.layers = board.layers.filter((l) => !delSet.has(l.id)).map((l) => {
          const u = patchMap.get(l.id);
          if (!u) return l;
          touched.push(l.id);
          const safe = { ...u }; delete safe.id; delete safe.type;
          return { ...l, ...safe };
        });
        await saveProject(proj);
        const violations = lintBoard(board, args.backgroundColor ? null : touched, proj.studioRules);
        return { jsonrpc: '2.0', id, result: toolOk({ updatedLayerIds: touched, deletedCount: delSet.size, designLint: { hardCount: violations.filter((v) => v.severity === 'hard').length, violations } }) };
      }

      if (name === 'manage_artboards') {
        const action = String(args.action || '');
        if (action === 'add') {
          const preset = FORMAT_PRESETS[args.preset];
          const maxRight = Math.max(0, ...proj.artboards.map((a) => (a.x || 0) + (a.width || 1080)));
          const created = { id: makeId('ab'), name: args.name || preset?.name || `Page ${proj.artboards.length + 1}`, x: maxRight + 100, y: 0, width: Number(args.width || preset?.width || 1080), height: Number(args.height || preset?.height || 1080), backgroundColor: args.backgroundColor || '#0B0D14', layers: [] };
          proj.artboards.push(created); proj.activeArtboardId = created.id;
          await saveProject(proj);
          return { jsonrpc: '2.0', id, result: toolOk({ action, artboardId: created.id, totalArtboards: proj.artboards.length }) };
        }
        if (action === 'duplicate') {
          const maxRight = Math.max(0, ...proj.artboards.map((a) => (a.x || 0) + (a.width || 1080)));
          const dup = scaleBoard(board, board.width, board.height, args.name || `${board.name} Copy`, maxRight + 100);
          proj.artboards.push(dup); proj.activeArtboardId = dup.id;
          await saveProject(proj);
          return { jsonrpc: '2.0', id, result: toolOk({ action, artboardId: dup.id, totalArtboards: proj.artboards.length }) };
        }
        if (action === 'switch') {
          const found = proj.artboards.find((a) => a.id === args.artboardId);
          if (!found) return { jsonrpc: '2.0', id, result: toolErr(`Artboard not found: ${args.artboardId}`) };
          proj.activeArtboardId = found.id; await saveProject(proj);
          return { jsonrpc: '2.0', id, result: toolOk({ action, activeArtboardId: found.id }) };
        }
        if (action === 'resize') {
          const preset = FORMAT_PRESETS[args.preset];
          const w = Number(args.width || preset?.width || board.width);
          const h = Number(args.height || preset?.height || board.height);
          const resized = scaleBoard(board, w, h, args.name || board.name, board.x);
          resized.id = board.id;
          proj.artboards = proj.artboards.map((a) => (a.id === board.id ? resized : a));
          await saveProject(proj);
          return { jsonrpc: '2.0', id, result: toolOk({ action, artboardId: board.id, width: w, height: h }) };
        }
        if (action === 'delete') {
          if (proj.artboards.length <= 1) return { jsonrpc: '2.0', id, result: toolErr('Cannot delete the only artboard.') };
          proj.artboards = proj.artboards.filter((a) => a.id !== board.id);
          if (proj.activeArtboardId === board.id) proj.activeArtboardId = proj.artboards[0].id;
          await saveProject(proj);
          return { jsonrpc: '2.0', id, result: toolOk({ action, deletedArtboardId: board.id }) };
        }
        return { jsonrpc: '2.0', id, result: toolErr(`Unknown action: ${action}`) };
      }

      if (name === 'apply_brand_skin') {
        const targets = args.applyToAllArtboards ? proj.artboards : [board];
        for (const ab of targets) {
          if (args.backgroundColor) ab.backgroundColor = args.backgroundColor;
          const heroId = ab.layers.filter((l) => l.type === 'text').sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24))[0]?.id;
          ab.layers = ab.layers.map((l) => {
            if (l.type === 'text') {
              const isHero = l.id === heroId;
              return { ...l, ...(isHero && args.headlineColor ? { color: args.headlineColor } : {}), ...(!isHero && args.bodyColor ? { color: args.bodyColor } : {}), ...(isHero && args.headingFont ? { fontFamily: args.headingFont } : {}), ...(!isHero && args.bodyFont ? { fontFamily: args.bodyFont } : {}) };
            }
            if ((l.type === 'rectangle' || l.type === 'circle') && args.accentColor) return { ...l, color: args.accentColor };
            return l;
          });
        }
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ skinnedCount: targets.length, critique: scoreBoard(board, proj.studioRules) }) };
      }

      if (name === 'generate_campaign_pack') {
        const presetKeys = Array.isArray(args.presets) && args.presets.length > 0 ? args.presets.filter((k) => Boolean(FORMAT_PRESETS[k])) : ['church-flyer', 'instagram-post', 'whatsapp-status'];
        const events = Array.isArray(args.events) && args.events.length > 0 ? args.events : [{ title: board.name || 'Campaign' }];
        let cursorX = Math.max(0, ...proj.artboards.map((a) => (a.x || 0) + (a.width || 1080))) + 100;
        const created = [];
        for (const ev of events) {
          for (const pk of presetKeys) {
            const spec = FORMAT_PRESETS[pk];
            const scaled = scaleBoard(board, spec.width, spec.height, `${ev.title} (${spec.name})`, cursorX);
            if (Array.isArray(args.events) && args.events.length > 0) {
              const texts = scaled.layers.filter((l) => l.type === 'text').sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24));
              if (texts[0]) texts[0].text = ev.title;
              if (texts[1] && (ev.subtitle || ev.date)) texts[1].text = ev.subtitle || ev.date;
            }
            proj.artboards.push(scaled);
            created.push({ artboardId: scaled.id, name: scaled.name, width: spec.width, height: spec.height, score: scoreBoard(scaled, proj.studioRules).overallScore });
            cursorX += spec.width + 100;
          }
        }
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ generatedCount: created.length, artboards: created }) };
      }

      if (name === 'critique_design') return { jsonrpc: '2.0', id, result: toolOk({ artboardId: board.id, ...scoreBoard(board, proj.studioRules) }) };

      if (name === 'auto_fix_layout') {
        const fixed = autoFixBoard(board, proj.studioRules);
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ artboardId: board.id, ...fixed, postFixCritique: scoreBoard(board, proj.studioRules) }) };
      }

      if (name === 'search_3d_cutouts') {
        if (!args.query) return { jsonrpc: '2.0', id, result: toolErr('search_3d_cutouts requires "query".') };
        const items = await searchCutouts(args.query, args.category, Math.max(1, Math.min(24, Number(args.limit || 8))));
        return { jsonrpc: '2.0', id, result: toolOk({ query: args.query, count: items.length, items }) };
      }

      if (name === 'import_project') {
        const incoming = args.project;
        if (!incoming || !Array.isArray(incoming.artboards) || incoming.artboards.length === 0) {
          return { jsonrpc: '2.0', id, result: toolErr('import_project requires project.artboards.') };
        }
        const normalized = { id: incoming.id || makeId('proj'), name: incoming.name || 'Imported Project', activeArtboardId: incoming.activeArtboardId || incoming.artboards[0].id, artboards: structuredClone(incoming.artboards), studioRules: incoming.studioRules, updatedAt: Date.now() };
        await saveProject(normalized);
        return { jsonrpc: '2.0', id, result: toolOk({ projectFile: CLI.projectFile, artboardCount: normalized.artboards.length }) };
      }

      if (name === 'reorder_layers') {
        if (Array.isArray(args.layerOrder) && args.layerOrder.length > 0) {
          const byId = new Map(board.layers.map((l) => [l.id, l]));
          const ordered = [];
          const seen = new Set();
          for (const lid of args.layerOrder.map(String)) { const f = byId.get(lid); if (f && !seen.has(lid)) { ordered.push(f); seen.add(lid); } }
          for (const l of board.layers) { if (!seen.has(l.id)) ordered.push(l); }
          board.layers = ordered;
        } else if (args.layerId && args.direction) {
          const idx = board.layers.findIndex((l) => l.id === String(args.layerId));
          if (idx < 0) return { jsonrpc: '2.0', id, result: toolErr(`Layer not found: ${args.layerId}`) };
          const [item] = board.layers.splice(idx, 1);
          if (args.direction === 'front') board.layers.push(item);
          else if (args.direction === 'back') board.layers.unshift(item);
          else if (args.direction === 'forward') board.layers.splice(Math.min(board.layers.length, idx + 1), 0, item);
          else if (args.direction === 'backward') board.layers.splice(Math.max(0, idx - 1), 0, item);
        }
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ layerOrder: board.layers.map((l) => l.id) }) };
      }

      if (name === 'align_layers') {
        const safe = computeSafeZone(board.width || 1080, board.height || 1080);
        const ids = Array.isArray(args.layerIds) && args.layerIds.length > 0 ? new Set(args.layerIds.map(String)) : null;
        const targets = board.layers.filter((l) => l.visible !== false && (!ids || ids.has(l.id)));
        const gap = Math.max(0, Number(args.gap ?? 24));
        if (args.alignment === 'stack-vertical') {
          const sorted = [...targets].sort((a, b) => a.y - b.y);
          let cy = Math.max(safe.top, sorted[0]?.y ?? safe.top);
          for (const l of sorted) { l.y = Math.min(safe.bottom - l.height, cy); cy = l.y + l.height + gap; }
        } else {
          for (const l of targets) {
            if (args.alignment === 'center-x') l.x = Math.round(((board.width || 1080) - l.width) / 2);
            else if (args.alignment === 'center-y') l.y = Math.round(((board.height || 1080) - l.height) / 2);
            else if (args.alignment === 'left') l.x = safe.left;
            else if (args.alignment === 'right') l.x = Math.max(safe.left, safe.right - l.width);
            else if (args.alignment === 'top') l.y = safe.top;
            else if (args.alignment === 'bottom') l.y = Math.max(safe.top, safe.bottom - l.height);
          }
        }
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ alignment: args.alignment, alignedCount: targets.length, critique: scoreBoard(board, proj.studioRules) }) };
      }

      if (name === 'open_in_studio') {
        return { jsonrpc: '2.0', id, result: toolOk({ studioUrl: 'https://www.kreathief.com/editor', projectFile: CLI.projectFile, artboardCount: proj.artboards.length, projectJson: proj }) };
      }

      if (name === 'batch_operations') {
        const ops = Array.isArray(args.operations) ? args.operations.slice(0, 15) : [];
        if (ops.length === 0) return { jsonrpc: '2.0', id, result: toolErr('batch_operations requires non-empty "operations".') };
        const results = [];
        for (let i = 0; i < ops.length; i++) {
          const op = ops[i];
          if (!op?.name || op.name === 'batch_operations') { results.push({ index: i, name: op?.name || '', isError: true }); if (!args.continueOnError) break; continue; }
          const sub = await handleRequest({ jsonrpc: '2.0', id: `${id}_${i}`, method: 'tools/call', params: { name: op.name, arguments: op.arguments || {} } });
          const isErr = Boolean(sub?.error || sub?.result?.isError);
          let parsed = sub?.error || sub?.result;
          try { if (typeof sub?.result?.content?.[0]?.text === 'string') parsed = JSON.parse(sub.result.content[0].text); } catch { /* ignore */ }
          results.push({ index: i, name: op.name, isError: isErr, result: parsed });
          if (isErr && !args.continueOnError) break;
        }
        return { jsonrpc: '2.0', id, result: toolOk({ executedCount: results.length, succeededCount: results.filter((r) => !r.isError).length, failedCount: results.filter((r) => r.isError).length, results }) };
      }

      if (name === 'undo') {
        const past = [...(proj.historyPast || [])];
        if (past.length === 0) return { jsonrpc: '2.0', id, result: toolErr('Nothing to undo.') };
        const prev = past.pop();
        proj.historyFuture = [...(proj.historyFuture || []), { activeArtboardId: proj.activeArtboardId, artboards: structuredClone(proj.artboards), label: prev.label, timestamp: Date.now() }].slice(-25);
        proj.activeArtboardId = prev.activeArtboardId;
        proj.artboards = structuredClone(prev.artboards);
        proj.historyPast = past;
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ undoneOperation: prev.label, remainingUndoSteps: past.length, availableRedoSteps: proj.historyFuture.length }) };
      }

      if (name === 'redo') {
        const future = [...(proj.historyFuture || [])];
        if (future.length === 0) return { jsonrpc: '2.0', id, result: toolErr('Nothing to redo.') };
        const next = future.pop();
        proj.historyPast = [...(proj.historyPast || []), { activeArtboardId: proj.activeArtboardId, artboards: structuredClone(proj.artboards), label: next.label, timestamp: Date.now() }].slice(-25);
        proj.activeArtboardId = next.activeArtboardId;
        proj.artboards = structuredClone(next.artboards);
        proj.historyFuture = future;
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ redoneOperation: next.label, remainingUndoSteps: proj.historyPast.length, availableRedoSteps: future.length }) };
      }

      if (name === 'duplicate_layer') {
        const src = board.layers.find((l) => l.id === String(args.layerId));
        if (!src) return { jsonrpc: '2.0', id, result: toolErr(`Layer not found: ${args.layerId}`) };
        proj.historyPast = [...(proj.historyPast || []), { activeArtboardId: proj.activeArtboardId, artboards: structuredClone(proj.artboards), label: 'duplicate_layer', timestamp: Date.now() }].slice(-25);
        proj.historyFuture = [];
        const target = args.targetArtboardId ? proj.artboards.find((a) => a.id === args.targetArtboardId) || board : board;
        const ov = args.overrides && typeof args.overrides === 'object' ? { ...args.overrides } : {};
        delete ov.id; delete ov.type;
        const cloned = { ...structuredClone(src), ...ov, id: makeId(src.type.slice(0, 3)), name: ov.name || `${src.name || src.type} Copy`, x: Number(ov.x ?? (src.x || 0) + Number(args.offsetX ?? 24)), y: Number(ov.y ?? (src.y || 0) + Number(args.offsetY ?? 24)) };
        target.layers.push(cloned);
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ duplicatedLayerId: cloned.id, layerCount: target.layers.length }) };
      }

      if (name === 'extract_design_tokens') {
        const bgHex = extractBgHex(board.backgroundColor);
        const colorSet = new Set([bgHex.toUpperCase()]);
        const fontSet = new Set();
        const sizes = new Set();
        for (const l of board.layers || []) {
          if (l.visible === false) continue;
          if (l.color && /^#[0-9a-f]{3,6}$/i.test(String(l.color))) colorSet.add(String(l.color).toUpperCase());
          if (l.type === 'text') {
            if (l.fontFamily) fontSet.add(String(l.fontFamily).split(',')[0].replace(/['"]/g, '').trim());
            if (l.fontSize) sizes.add(Math.round(l.fontSize));
          }
        }
        const colors = Array.from(colorSet);
        const fonts = Array.from(fontSet);
        const cssVariables = [':root {', `  --kt-bg: ${bgHex};`, ...colors.slice(1).map((c, i) => `  --kt-color-${i + 1}: ${c};`), ...(fonts[0] ? [`  --kt-font-heading: "${fonts[0]}", sans-serif;`] : []), '}'].join('\n');
        return { jsonrpc: '2.0', id, result: toolOk({ projectName: proj.name, colors, fonts, typographyScalePx: Array.from(sizes).sort((a, b) => b - a), cssVariables }) };
      }

      if (name === 'save_to_cloud') {
        const snapDir = path.join(path.dirname(CLI.projectFile), '.kreathief-snapshots');
        await fs.mkdir(snapDir, { recursive: true });
        const snapPath = path.join(snapDir, `${proj.id}_${Date.now()}.kreathief.json`);
        await fs.writeFile(snapPath, JSON.stringify(proj, null, 2), 'utf8');
        return { jsonrpc: '2.0', id, result: toolOk({ snapshotPath: snapPath, projectId: proj.id }) };
      }

      if (name === 'export') {
        const format = args.format === 'png' || args.format === 'json' ? args.format : 'svg';
        if (format === 'json') {
          const content = JSON.stringify(proj, null, 2);
          if (args.outputPath) {
            const abs = path.resolve(process.cwd(), args.outputPath);
            await fs.mkdir(path.dirname(abs), { recursive: true });
            await fs.writeFile(abs, content, 'utf8');
            return { jsonrpc: '2.0', id, result: toolOk({ format: 'json', outputPath: abs, byteLength: content.length }) };
          }
          return { jsonrpc: '2.0', id, result: toolOk({ format: 'json', content, byteLength: content.length }) };
        }
        const svg = renderBoardToSvg(board);
        if (format === 'png') {
          const { default: sharp } = await import('sharp');
          const pngBuf = await sharp(Buffer.from(svg, 'utf8')).png().toBuffer();
          let savedPath;
          if (args.outputPath) {
            savedPath = path.resolve(process.cwd(), args.outputPath);
            await fs.mkdir(path.dirname(savedPath), { recursive: true });
            await fs.writeFile(savedPath, pngBuf);
          }
          return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ format: 'png', width: board.width, height: board.height, outputPath: savedPath, byteLength: pngBuf.byteLength }, null, 2) }, { type: 'image', data: pngBuf.toString('base64'), mimeType: 'image/png' }], isError: false } };
        }
        if (args.outputPath) {
          const abs = path.resolve(process.cwd(), args.outputPath);
          await fs.mkdir(path.dirname(abs), { recursive: true });
          await fs.writeFile(abs, svg, 'utf8');
          return { jsonrpc: '2.0', id, result: toolOk({ format: 'svg', outputPath: abs, byteLength: svg.length }) };
        }
        return { jsonrpc: '2.0', id, result: toolOk({ format: 'svg', width: board.width, height: board.height, content: svg, byteLength: svg.length }) };
      }

      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } };
    }

    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported method: ${req.method}` } };
  } catch (err) {
    return { jsonrpc: '2.0', id, error: { code: -32603, message: err?.message || 'Internal MCP error' } };
  }
}

// --- Dual Framing Stdio Transport (NDJSON + Content-Length LSP Framing) ---
let useContentLengthFraming = false;
let buffer = Buffer.alloc(0);

function writeMessage(msg) {
  if (!msg) return;
  const json = JSON.stringify(msg);
  if (useContentLengthFraming) {
    const bytes = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${bytes}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

async function processPayload(rawJson) {
  try {
    const req = JSON.parse(rawJson);
    const res = await handleRequest(req);
    writeMessage(res);
  } catch {
    writeMessage({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
}

process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length > 0) {
    const asStr = buffer.toString('utf8');
    if (/^Content-Length:/i.test(asStr)) {
      useContentLengthFraming = true;
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;
      const headerText = buffer.slice(0, headerEnd).toString('utf8');
      const lenMatch = headerText.match(/Content-Length:\s*(\d+)/i);
      if (!lenMatch) {
        buffer = buffer.slice(headerEnd + 4);
        continue;
      }
      const contentLen = parseInt(lenMatch[1], 10);
      const totalLen = headerEnd + 4 + contentLen;
      if (buffer.length < totalLen) break;
      const bodyStr = buffer.slice(headerEnd + 4, totalLen).toString('utf8');
      buffer = buffer.slice(totalLen);
      void processPayload(bodyStr);
    } else {
      const nlIdx = buffer.indexOf('\n');
      if (nlIdx === -1) break;
      const line = buffer.slice(0, nlIdx).toString('utf8').trim();
      buffer = buffer.slice(nlIdx + 1);
      if (line) void processPayload(line);
    }
  }
});
