#!/usr/bin/env node
/**
 * Kreathief Local Stdio MCP Server (Roadmap Item 9 / G9)
 *
 * Run directly with Node 18+ (no build step required) from Claude Code, Cursor,
 * Windsurf, or Antigravity:
 *
 *   node mcp/kreathief-mcp-server.mjs --project ./my-flyer.kreathief.json
 *
 * Environment variables:
 *   KREATHIEF_PROJECT_FILE   Path to local Kreathief project JSON (default: ./kreathief-canvas.json)
 *   KREATHIEF_API_URL        Base URL for live 3D cutouts API (default: https://www.kreathief.com)
 *   KREATHIEF_OFFLINE        Set to "1" to skip remote asset API queries and use local catalog only
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const PROTOCOL_VERSION = '2025-03-26';
const SERVER_INFO = {
  name: 'kreathief-mcp',
  version: '1.0.0',
  title: 'Kreathief Design Studio MCP Server (Local Stdio)',
};

const FORMAT_PRESETS = {
  'instagram-post': { width: 1080, height: 1080, name: 'Instagram Square' },
  'whatsapp-status': { width: 1080, height: 1920, name: 'WhatsApp Status / Reel' },
  reel: { width: 1080, height: 1920, name: 'Vertical Reel 9:16' },
  'youtube-thumbnail': { width: 1280, height: 720, name: 'YouTube Thumbnail' },
  'a4-flyer': { width: 1240, height: 1754, name: 'A4 Print Flyer' },
  'church-flyer': { width: 1080, height: 1350, name: 'Portrait Flyer 4:5' },
  'twitter-banner': { width: 1500, height: 500, name: 'X / Twitter Banner' },
};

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
    artboards: [
      {
        id: 'ab_main',
        name: 'Page 1',
        x: 0,
        y: 0,
        width,
        height,
        backgroundColor,
        layers: [],
      },
    ],
  };
}

async function loadProject() {
  try {
    const raw = await fs.readFile(CLI.projectFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.artboards) && parsed.artboards.length > 0) {
      return parsed;
    }
  } catch {
    // First run: create fresh canvas project
  }
  const fresh = createDefaultProject();
  await saveProject(fresh);
  return fresh;
}

async function saveProject(project) {
  await fs.mkdir(path.dirname(CLI.projectFile), { recursive: true });
  await fs.writeFile(CLI.projectFile, JSON.stringify(project, null, 2), 'utf8');
}

// --- Lightweight WCAG & Overlap Design Lint (mirrors agentDesignLint.ts) ---
function parseHexColor(hex) {
  const clean = String(hex || '').trim().replace('#', '');
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) return null;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function relLuminance(rgb) {
  const c = [rgb.r, rgb.g, rgb.b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrastRatio(hexA, hexB) {
  const a = parseHexColor(hexA);
  const b = parseHexColor(hexB);
  if (!a || !b) return 21;
  const l1 = Math.max(relLuminance(a), relLuminance(b));
  const l2 = Math.min(relLuminance(a), relLuminance(b));
  return (l1 + 0.05) / (l2 + 0.05);
}

function lintBoard(board, focusIds = null) {
  const focus = focusIds ? new Set(focusIds) : null;
  const isFocused = (id) => !focus || focus.has(id);
  const violations = [];
  const artW = board.width || 1080;
  const artH = board.height || 1080;
  const bg = board.backgroundColor || '#0B0D14';
  const textLayers = (board.layers || []).filter((l) => l && l.type === 'text' && l.visible !== false);

  for (let i = 0; i < textLayers.length; i++) {
    for (let j = i + 1; j < textLayers.length; j++) {
      const a = textLayers[i];
      const b = textLayers[j];
      if (!isFocused(a.id) && !isFocused(b.id)) continue;
      const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
      const iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
      const smaller = Math.min(Math.max(1, a.width * a.height), Math.max(1, b.width * b.height));
      if ((ix * iy) / smaller >= 0.12) {
        violations.push({
          code: 'text_overlap',
          severity: 'hard',
          layerIds: [a.id, b.id],
          message: `Text "${a.name}" (${a.id}) overlaps "${b.name}" (${b.id}).`,
        });
      }
    }
  }

  for (const tl of textLayers) {
    if (!isFocused(tl.id)) continue;
    if (tl.x < -2 || tl.y < -2 || tl.x + tl.width > artW + 2 || tl.y + tl.height > artH + 2) {
      violations.push({
        code: 'off_canvas',
        severity: 'hard',
        layerIds: [tl.id],
        message: `Text "${tl.name}" (${tl.id}) is clipped outside ${artW}x${artH}.`,
      });
    }
    const threshold = (tl.fontSize || 24) >= 36 ? 3.0 : 4.5;
    const ratio = contrastRatio(tl.color || '#FFFFFF', bg);
    if (ratio < threshold) {
      violations.push({
        code: 'low_contrast',
        severity: 'hard',
        layerIds: [tl.id],
        message: `Text "${tl.name}" (${tl.id}) contrast ${ratio.toFixed(2)}:1 against ${bg} (needs ${threshold}:1).`,
      });
    }
  }

  return violations;
}

// --- Local + Live 3D Cutout Catalog Search ---
let cachedLocalPacks = null;
async function loadLocalPacks() {
  if (cachedLocalPacks) return cachedLocalPacks;
  try {
    const jsonPath = path.join(REPO_ROOT, 'public', 'data', 'nb3-studio-packs.json');
    const raw = await fs.readFile(jsonPath, 'utf8');
    const parsed = JSON.parse(raw);
    cachedLocalPacks = Array.isArray(parsed?.packs) ? parsed.packs : [];
  } catch {
    cachedLocalPacks = [];
  }
  return cachedLocalPacks;
}

async function searchCutouts(query, category, limit = 8) {
  const tokens = String(query || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const catLower = category ? String(category).toLowerCase() : '';
  const results = [];
  const seen = new Set();

  // 1. Live Kreathief cloud catalog (1,300+ cutouts) when online
  if (!CLI.offline) {
    try {
      const params = new URLSearchParams({ q: query, limit: String(limit) });
      if (category) params.set('category', category);
      const res = await fetch(`${CLI.apiUrl}/api/assets?${params.toString()}`, {
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const data = await res.json();
        for (const item of data?.items || []) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          results.push({
            id: item.id,
            name: item.name,
            packId: item.pack_id || '',
            packTitle: item.pack_title || '',
            category: item.category || '',
            thumbUrl: item.thumb_url || item.full_url || '',
            fullUrl: item.full_url || item.thumb_url || '',
            keywords: Array.isArray(item.keywords) ? item.keywords : [],
          });
        }
      }
    } catch {
      // Offline fallback to local catalog below
    }
  }

  // 2. Local offline catalog (`public/data/nb3-studio-packs.json`)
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
        scored.push({
          score,
          item: {
            id: item.id,
            name: item.name,
            packId: pack.id,
            packTitle: pack.title,
            category: pack.badge || pack.id,
            thumbUrl: fullUrl,
            fullUrl,
            keywords: kwList,
          },
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  for (const entry of scored) {
    if (results.length >= limit) break;
    results.push(entry.item);
  }
  return results.slice(0, limit);
}

// --- Deterministic SVG + Sharp PNG Exporter ---
function escapeXml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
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
    defs.push(
      `<linearGradient id="ab-bg-grad" gradientTransform="rotate(${angle - 90} 0.5 0.5)">` +
        `<stop offset="0%" stop-color="${escapeXml(c1)}" />` +
        `<stop offset="100%" stop-color="${escapeXml(c2)}" />` +
        `</linearGradient>`
    );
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
      const tspans = lines
        .map((line, i) => `<tspan x="${tx}" dy="${i === 0 ? fontSize : Math.round(fontSize * (layer.lineHeight || 1.15))}">${escapeXml(line)}</tspan>`)
        .join('');
      body.push(
        `<text id="${escapeXml(layer.id)}" x="${tx}" y="${y}" fill="${escapeXml(layer.color || '#FFFFFF')}" ` +
          `font-family="${escapeXml(layer.fontFamily || 'Inter, sans-serif')}" font-size="${fontSize}" ` +
          `font-weight="${escapeXml(String(layer.fontWeight || '700'))}" text-anchor="${anchor}"${opAttr}${transform}>${tspans}</text>`
      );
    } else if (layer.type === 'image' && layer.src) {
      body.push(
        `<image id="${escapeXml(layer.id)}" href="${escapeXml(layer.src)}" x="${x}" y="${y}" width="${w}" height="${h}" ` +
          `preserveAspectRatio="xMidYMid meet"${opAttr}${transform} />`
      );
    } else if (layer.type === 'circle') {
      body.push(
        `<ellipse id="${escapeXml(layer.id)}" cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ` +
          `fill="${escapeXml(layer.color || '#FFFFFF')}"${opAttr}${transform} />`
      );
    } else {
      const rx = Number(layer.cornerRadius || 0);
      body.push(
        `<rect id="${escapeXml(layer.id)}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}" ` +
          `fill="${escapeXml(layer.color || '#FFFFFF')}"${opAttr}${transform} />`
      );
    }
  }

  const defsXml = defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${defsXml}${body.join('')}</svg>`;
}

const TOOLS = [
  {
    name: 'create_project',
    description: 'Create or reset the local Kreathief design project with a preset or custom dimensions and background color.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        preset: { type: 'string', enum: Object.keys(FORMAT_PRESETS) },
        width: { type: 'number' },
        height: { type: 'number' },
        backgroundColor: { type: 'string' },
      },
    },
  },
  {
    name: 'inspect_canvas',
    description: 'Inspect the active Kreathief artboard, all layers, and deterministic design-lint violations.',
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
        includeLint: { type: 'boolean' },
      },
    },
  },
  {
    name: 'add_layer',
    description: 'Add a text, image (3D cutout), rectangle, or circle layer to the active Kreathief artboard.',
    inputSchema: {
      type: 'object',
      required: ['type'],
      properties: {
        artboardId: { type: 'string' },
        type: { type: 'string', enum: ['text', 'image', 'rectangle', 'circle'] },
        name: { type: 'string' },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
        rotation: { type: 'number' },
        opacity: { type: 'number' },
        color: { type: 'string' },
        cornerRadius: { type: 'number' },
        text: { type: 'string' },
        fontFamily: { type: 'string' },
        fontSize: { type: 'number' },
        fontWeight: { type: 'string' },
        textAlign: { type: 'string', enum: ['left', 'center', 'right'] },
        src: { type: 'string' },
      },
    },
  },
  {
    name: 'update_layers',
    description: 'Atomically update layers, delete layers, or change the artboard backgroundColor with automatic design lint.',
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
        patches: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'updates'],
            properties: { id: { type: 'string' }, updates: { type: 'object' } },
          },
        },
        deleteLayerIds: { type: 'array', items: { type: 'string' } },
        backgroundColor: { type: 'string' },
      },
    },
  },
  {
    name: 'search_3d_cutouts',
    description: 'Search Kreathief 1,300+ studio 3D transparent cutouts (live API + offline local catalog).',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string' },
        category: { type: 'string' },
        limit: { type: 'number' },
      },
    },
  },
  {
    name: 'export',
    description: 'Export the Kreathief artboard to SVG, PNG (via sharp), or project JSON, optionally saving to outputPath.',
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
        format: { type: 'string', enum: ['svg', 'png', 'json'] },
        outputPath: { type: 'string' },
      },
    },
  },
];

function toolOk(payload) {
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], isError: false };
}

function toolErr(message) {
  return { content: [{ type: 'text', text: JSON.stringify({ error: message }, null, 2) }], isError: true };
}

async function handleRequest(req) {
  const id = req.id !== undefined ? req.id : null;
  if (req.method === 'notifications/initialized' || req.method === 'notifications/cancelled') {
    return null;
  }

  try {
    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: `Active Kreathief project file: ${CLI.projectFile}. Call inspect_canvas, search_3d_cutouts, add_layer, update_layers, and export.`,
        },
      };
    }

    if (req.method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (req.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    if (req.method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            { uri: 'kreathief://canvas/current', name: 'Current Kreathief Canvas', mimeType: 'application/json' },
            { uri: 'kreathief://catalog/packs', name: 'Kreathief 3D Cutout Packs', mimeType: 'application/json' },
          ],
        },
      };
    }

    if (req.method === 'resources/read') {
      const uri = String(req.params?.uri || '');
      if (uri === 'kreathief://canvas/current') {
        const proj = await loadProject();
        return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(proj, null, 2) }] } };
      }
      if (uri === 'kreathief://catalog/packs') {
        const packs = (await loadLocalPacks()).map((p) => ({ id: p.id, title: p.title, count: (p.items || []).length }));
        return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify({ packs }, null, 2) }] } };
      }
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource: ${uri}` } };
    }

    if (req.method === 'tools/call') {
      const name = String(req.params?.name || '');
      const args = req.params?.arguments || {};

      if (name === 'create_project') {
        const preset = args.preset ? FORMAT_PRESETS[args.preset] : undefined;
        const w = Math.max(100, Math.min(6000, Number(args.width || preset?.width || 1080)));
        const h = Math.max(100, Math.min(6000, Number(args.height || preset?.height || 1080)));
        const bg = args.backgroundColor || '#0B0D14';
        const proj = createDefaultProject(args.name || preset?.name || 'Untitled Kreathief Design', w, h, bg);
        await saveProject(proj);
        return { jsonrpc: '2.0', id, result: toolOk({ projectFile: CLI.projectFile, projectId: proj.id, width: w, height: h, backgroundColor: bg }) };
      }

      const proj = await loadProject();
      const board = proj.artboards.find((a) => a.id === (args.artboardId || proj.activeArtboardId)) || proj.artboards[0];

      if (name === 'inspect_canvas') {
        const violations = args.includeLint === false ? [] : lintBoard(board);
        return { jsonrpc: '2.0', id, result: toolOk({ projectFile: CLI.projectFile, projectId: proj.id, artboard: board, designLint: { hardCount: violations.filter((v) => v.severity === 'hard').length, violations } }) };
      }

      if (name === 'add_layer') {
        if (!['text', 'image', 'rectangle', 'circle'].includes(args.type)) {
          return { jsonrpc: '2.0', id, result: toolErr(`Unsupported layer type: ${args.type}`) };
        }
        if (args.type === 'image' && !args.src) {
          return { jsonrpc: '2.0', id, result: toolErr('type="image" requires "src".') };
        }
        const layerId = makeId(args.type.slice(0, 3));
        const layer = {
          id: layerId,
          type: args.type,
          name: args.name || `${args.type} Layer`,
          x: Number(args.x ?? Math.round(board.width * 0.1)),
          y: Number(args.y ?? Math.round(board.height * 0.12)),
          width: Math.max(10, Number(args.width ?? (args.type === 'text' ? Math.round(board.width * 0.8) : 320))),
          height: Math.max(10, Number(args.height ?? (args.type === 'text' ? 90 : 320))),
          rotation: Number(args.rotation ?? 0),
          opacity: typeof args.opacity === 'number' ? args.opacity : 1,
          locked: false,
          visible: true,
          ...(args.type === 'text'
            ? {
                text: String(args.text || 'Headline'),
                fontFamily: String(args.fontFamily || 'Montserrat'),
                fontSize: Number(args.fontSize || 56),
                fontWeight: String(args.fontWeight || '800'),
                textAlign: args.textAlign || 'left',
                lineHeight: 1.15,
                color: String(args.color || '#FFFFFF'),
              }
            : args.type === 'image'
              ? { src: String(args.src), cornerRadius: Number(args.cornerRadius || 0) }
              : { color: String(args.color || '#FFD700'), cornerRadius: Number(args.cornerRadius || 0) }),
        };
        board.layers.push(layer);
        proj.updatedAt = Date.now();
        await saveProject(proj);
        const violations = lintBoard(board, [layerId]);
        return { jsonrpc: '2.0', id, result: toolOk({ addedLayerId: layerId, layerCount: board.layers.length, designLint: { hardCount: violations.length, violations } }) };
      }

      if (name === 'update_layers') {
        if (typeof args.backgroundColor === 'string' && args.backgroundColor.trim()) {
          board.backgroundColor = args.backgroundColor.trim();
        }
        const patches = Array.isArray(args.patches) ? args.patches : [];
        const patchMap = new Map(patches.map((p) => [p.id, p.updates || {}]));
        const delSet = new Set(Array.isArray(args.deleteLayerIds) ? args.deleteLayerIds : []);
        const touched = [];
        board.layers = board.layers
          .filter((l) => !delSet.has(l.id))
          .map((l) => {
            const u = patchMap.get(l.id);
            if (!u) return l;
            touched.push(l.id);
            const safe = { ...u };
            delete safe.id;
            delete safe.type;
            return { ...l, ...safe };
          });
        proj.updatedAt = Date.now();
        await saveProject(proj);
        const violations = lintBoard(board, args.backgroundColor ? null : touched);
        return { jsonrpc: '2.0', id, result: toolOk({ updatedLayerIds: touched, deletedCount: delSet.size, backgroundColor: board.backgroundColor, designLint: { hardCount: violations.length, violations } }) };
      }

      if (name === 'search_3d_cutouts') {
        if (!args.query) return { jsonrpc: '2.0', id, result: toolErr('search_3d_cutouts requires "query".') };
        const items = await searchCutouts(args.query, args.category, Math.max(1, Math.min(24, Number(args.limit || 8))));
        return { jsonrpc: '2.0', id, result: toolOk({ query: args.query, count: items.length, items }) };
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
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                { type: 'text', text: JSON.stringify({ format: 'png', width: board.width, height: board.height, outputPath: savedPath, byteLength: pngBuf.byteLength }, null, 2) },
                { type: 'image', data: pngBuf.toString('base64'), mimeType: 'image/png' },
              ],
              isError: false,
            },
          };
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

function sendResponse(res) {
  if (!res) return;
  process.stdout.write(`${JSON.stringify(res)}\n`);
}

// Start newline-delimited JSON-RPC stdio transport
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed);
    const res = await handleRequest(req);
    sendResponse(res);
  } catch {
    sendResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
});
