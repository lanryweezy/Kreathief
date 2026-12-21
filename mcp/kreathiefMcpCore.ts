/**
 * Kreathief MCP Core Engine (Roadmap Item 9 / G9)
 *
 * Protocol-compliant Model Context Protocol (JSON-RPC 2.0, spec 2025-03-26) server
 * core shared by:
 *   1. Remote Streamable HTTP endpoint (`api/_routes/mcp.ts` -> `/api/mcp`) for ChatGPT,
 *      Claude Desktop/Web, Cursor remote MCP, and Antigravity.
 *   2. Local stdio CLI server (`mcp/kreathief-mcp-server.mjs`) for Claude Code, Cursor,
 *      Windsurf, and local offline design workflows.
 *
 * Exposes:
 *   - create_project
 *   - inspect_canvas
 *   - add_layer
 *   - update_layers
 *   - search_3d_cutouts
 *   - export
 */

export interface McpLayerBase {
  id: string;
  type: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  [key: string]: any;
}

export interface McpTextLayer extends McpLayerBase {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  fontStyle?: string;
  textDecoration?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  letterSpacing?: number;
  lineHeight?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  color: string;
}

export interface McpImageLayer extends McpLayerBase {
  type: 'image';
  src: string;
  cornerRadius?: number;
}

export interface McpShapeLayer extends McpLayerBase {
  type: 'rectangle' | 'circle' | string;
  color: string;
  cornerRadius?: number;
  stroke?: { color: string; width: number };
}

export type Layer = McpTextLayer | McpImageLayer | McpShapeLayer | McpLayerBase;
export type TextLayer = McpTextLayer;
export type ImageLayer = McpImageLayer;
export type ShapeLayer = McpShapeLayer;

export interface Artboard {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  backgroundColor?: string;
  layers: Layer[];
}

export interface McpDesignLintViolation {
  code: 'text_overlap' | 'off_canvas' | 'safe_zone' | 'low_contrast';
  severity: 'hard' | 'soft';
  layerIds: string[];
  message: string;
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = String(hex || '')
    .trim()
    .replace(/^#/, '');
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) {
    return null;
  }
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function wcagContrast(hexA: string, hexB: string): number {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) {
    return 21;
  }
  const l1 = Math.max(relativeLuminance(a), relativeLuminance(b));
  const l2 = Math.min(relativeLuminance(a), relativeLuminance(b));
  return (l1 + 0.05) / (l2 + 0.05);
}

function collectAgentDesignViolations(
  artboard: Artboard | null | undefined,
  options: { focusLayerIds?: Iterable<string> } = {}
): McpDesignLintViolation[] {
  if (!artboard || !Array.isArray(artboard.layers) || artboard.layers.length === 0) {
    return [];
  }
  const focus = options.focusLayerIds ? new Set(options.focusLayerIds) : null;
  const isFocused = (id: string) => !focus || focus.has(id);
  const artW = artboard.width || 1080;
  const artH = artboard.height || 1080;
  const bg = artboard.backgroundColor || '#0B0D14';
  const marginX = Math.round(artW * 0.04);
  const marginY = Math.round(artH * 0.04);
  const violations: McpDesignLintViolation[] = [];
  const textLayers = artboard.layers.filter(
    (l): l is TextLayer =>
      l.type === 'text' && l.visible !== false && Boolean(String((l as TextLayer).text || '').trim())
  );

  for (let i = 0; i < textLayers.length; i++) {
    for (let j = i + 1; j < textLayers.length; j++) {
      const a = textLayers[i];
      const b = textLayers[j];
      if (!isFocused(a.id) && !isFocused(b.id)) {
        continue;
      }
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
    if (!isFocused(tl.id)) {
      continue;
    }
    if (tl.x < -2 || tl.y < -2 || tl.x + tl.width > artW + 2 || tl.y + tl.height > artH + 2) {
      violations.push({
        code: 'off_canvas',
        severity: 'hard',
        layerIds: [tl.id],
        message: `Text "${tl.name}" (${tl.id}) is clipped outside ${artW}x${artH}.`,
      });
    } else if (
      tl.x < marginX ||
      tl.y < marginY ||
      tl.x + tl.width > artW - marginX ||
      tl.y + tl.height > artH - marginY
    ) {
      violations.push({
        code: 'safe_zone',
        severity: 'soft',
        layerIds: [tl.id],
        message: `Text "${tl.name}" (${tl.id}) sits near the canvas edge.`,
      });
    }
    const threshold = (tl.fontSize || 24) >= 36 ? 3.0 : 4.5;
    const ratio = wcagContrast(tl.color || '#FFFFFF', bg);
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

function countHardViolations(violations: McpDesignLintViolation[]): number {
  return violations.filter((v) => v.severity === 'hard').length;
}

function formatDesignLintFeedback(violations: McpDesignLintViolation[]): string {
  if (violations.length === 0) {
    return 'DESIGN LINT: passed (no overlaps, clipping, or contrast failures).';
  }
  return `DESIGN LINT FAILED (${violations.length} issue(s)):\n${violations.map((v, i) => `${i + 1}. [${v.severity.toUpperCase()} ${v.code}] ${v.message}`).join('\n')}`;
}

export const KREATHIEF_MCP_PROTOCOL_VERSION = '2025-03-26';
export const KREATHIEF_MCP_SERVER_INFO = {
  name: 'kreathief-mcp',
  version: '1.0.0',
  title: 'Kreathief Design Studio MCP Server',
};

export interface McpCutoutItem {
  id: string;
  name: string;
  packId: string;
  packTitle: string;
  category: string;
  thumbUrl: string;
  fullUrl: string;
  keywords: string[];
  width?: number;
  height?: number;
}

export interface McpProjectState {
  id: string;
  name: string;
  activeArtboardId: string;
  artboards: Artboard[];
  updatedAt: number;
}

export interface McpExportResult {
  format: 'svg' | 'png' | 'json';
  artboardId: string;
  width: number;
  height: number;
  mimeType: string;
  content?: string;
  base64?: string;
  outputPath?: string;
  byteLength: number;
}

export interface McpRuntimeAdapter {
  getProject: (projectId?: string) => Promise<McpProjectState>;
  saveProject: (project: McpProjectState) => Promise<void>;
  searchCutouts: (query: string, category?: string, limit?: number) => Promise<McpCutoutItem[]>;
  listPacks?: () => Promise<Array<{ id: string; title: string; category: string; count: number }>>;
  renderPngFromSvg?: (svg: string, width: number, height: number) => Promise<Uint8Array>;
  writeExportFile?: (outputPath: string, data: string | Uint8Array) => Promise<string>;
}

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

const FORMAT_PRESETS: Record<string, { width: number; height: number; name: string }> = {
  'instagram-post': { width: 1080, height: 1080, name: 'Instagram Square' },
  'whatsapp-status': { width: 1080, height: 1920, name: 'WhatsApp Status / Reel' },
  reel: { width: 1080, height: 1920, name: 'Vertical Reel 9:16' },
  'youtube-thumbnail': { width: 1280, height: 720, name: 'YouTube Thumbnail' },
  'a4-flyer': { width: 1240, height: 1754, name: 'A4 Print Flyer' },
  'church-flyer': { width: 1080, height: 1350, name: 'Portrait Flyer 4:5' },
  'twitter-banner': { width: 1500, height: 500, name: 'X / Twitter Banner' },
};

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createDefaultMcpProject(
  name = 'Untitled Kreathief Design',
  width = 1080,
  height = 1080,
  backgroundColor = '#0B0D14'
): McpProjectState {
  const artboardId = 'ab_main';
  return {
    id: makeId('proj'),
    name,
    activeArtboardId: artboardId,
    updatedAt: Date.now(),
    artboards: [
      {
        id: artboardId,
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

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextLines(text: string, maxWidth: number, fontSize: number): string[] {
  const paragraphs = String(text || '').split(/\r?\n/);
  const approxCharWidth = Math.max(4, fontSize * 0.56);
  const maxChars = Math.max(4, Math.floor(maxWidth / approxCharWidth));
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Deterministic standalone SVG renderer for an artboard (zero DOM required, works in Edge & Node).
 */
export function renderArtboardToSvg(artboard: Artboard): string {
  const width = Math.max(1, Math.round(artboard.width || 1080));
  const height = Math.max(1, Math.round(artboard.height || 1080));
  const bg = artboard.backgroundColor || '#0B0D14';
  const defs: string[] = [];
  const body: string[] = [];

  // Background fill (solid hex/rgb or simple linear-gradient)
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

  const layers = (artboard.layers || []).filter((l) => l && l.visible !== false);

  for (const layer of layers) {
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
      const tl = layer as TextLayer;
      const fontSize = Math.max(8, Number(tl.fontSize || 36));
      const fontFamily = tl.fontFamily || 'Inter, sans-serif';
      const fontWeight = String(tl.fontWeight || '700');
      const lineHeight = Number(tl.lineHeight || 1.15);
      const fill = tl.color || '#FFFFFF';
      const align = tl.textAlign || 'left';
      const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
      const tx = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
      const rawText =
        tl.textTransform === 'uppercase'
          ? String(tl.text || '').toUpperCase()
          : tl.textTransform === 'lowercase'
            ? String(tl.text || '').toLowerCase()
            : String(tl.text || '');
      const lines = wrapTextLines(rawText, w, fontSize);
      const tspans = lines
        .map((line, idx) => {
          const dy = idx === 0 ? fontSize : Math.round(fontSize * lineHeight);
          return `<tspan x="${tx}" dy="${dy}">${escapeXml(line)}</tspan>`;
        })
        .join('');
      body.push(
        `<text id="${escapeXml(layer.id)}" x="${tx}" y="${y}" fill="${escapeXml(fill)}" ` +
          `font-family="${escapeXml(fontFamily)}" font-size="${fontSize}" font-weight="${escapeXml(fontWeight)}" ` +
          `text-anchor="${anchor}"${opAttr}${transform}>${tspans}</text>`
      );
    } else if (layer.type === 'image') {
      const il = layer as ImageLayer;
      const src = il.src || '';
      if (src) {
        const radius = Number((il as any).cornerRadius || 0);
        let clipAttr = '';
        if (radius > 0) {
          const clipId = `clip_${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
          defs.push(
            `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ry="${radius}" /></clipPath>`
          );
          clipAttr = ` clip-path="url(#${clipId})"`;
        }
        body.push(
          `<image id="${escapeXml(layer.id)}" href="${escapeXml(src)}" x="${x}" y="${y}" width="${w}" height="${h}" ` +
            `preserveAspectRatio="xMidYMid meet"${clipAttr}${opAttr}${transform} />`
        );
      }
    } else {
      const sl = layer as ShapeLayer;
      const fill = sl.color || '#FFFFFF';
      const stroke = sl.stroke?.color
        ? ` stroke="${escapeXml(sl.stroke.color)}" stroke-width="${sl.stroke.width || 1}"`
        : '';
      if (sl.type === 'circle') {
        body.push(
          `<ellipse id="${escapeXml(layer.id)}" cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ` +
            `fill="${escapeXml(fill)}"${stroke}${opAttr}${transform} />`
        );
      } else {
        const rx = Number(sl.cornerRadius || 0);
        body.push(
          `<rect id="${escapeXml(layer.id)}" x="${x}" y="${y}" width="${w}" height="${h}" ` +
            `rx="${rx}" ry="${rx}" fill="${escapeXml(fill)}"${stroke}${opAttr}${transform} />`
        );
      }
    }
  }

  const defsXml = defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '';
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `${defsXml}${body.join('')}</svg>`
  );
}

/**
 * MCP Tool Definitions exposed via `tools/list`.
 */
export const KREATHIEF_MCP_TOOLS = [
  {
    name: 'create_project',
    description:
      'Create or reset a Kreathief design project with a preset format (instagram-post, whatsapp-status, reel, youtube-thumbnail, a4-flyer, church-flyer, twitter-banner) or custom pixel dimensions and background color.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Project name, e.g. "Sunday Service Flyer".' },
        preset: {
          type: 'string',
          enum: Object.keys(FORMAT_PRESETS),
          description: 'Optional canvas size preset.',
        },
        width: { type: 'number', description: 'Custom width in pixels (100-6000).' },
        height: { type: 'number', description: 'Custom height in pixels (100-6000).' },
        backgroundColor: {
          type: 'string',
          description: 'Artboard background color hex or CSS linear-gradient, e.g. "#0B0D14".',
        },
      },
    },
  },
  {
    name: 'inspect_canvas',
    description:
      'Inspect the current Kreathief artboard and all layers (IDs, names, types, coordinates, sizes, colors, typography) plus an automatic design-lint audit (overlaps, clipping, safe zones, WCAG contrast). Always call this before editing an existing design.',
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string', description: 'Optional artboard ID. Defaults to the active artboard.' },
        includeLint: { type: 'boolean', description: 'Include deterministic design-lint violations (default true).' },
      },
    },
  },
  {
    name: 'add_layer',
    description:
      'Add a new layer (text, image / 3D cutout, rectangle, or circle) to a Kreathief artboard. Returns the created layer ID and immediate design-lint feedback.',
    inputSchema: {
      type: 'object',
      required: ['type'],
      properties: {
        artboardId: { type: 'string', description: 'Target artboard ID (defaults to active artboard).' },
        type: {
          type: 'string',
          enum: ['text', 'image', 'rectangle', 'circle'],
          description: 'Layer type to create.',
        },
        name: { type: 'string', description: 'Human-readable layer name.' },
        x: { type: 'number', description: 'Left coordinate in artboard pixels.' },
        y: { type: 'number', description: 'Top coordinate in artboard pixels.' },
        width: { type: 'number', description: 'Width in artboard pixels.' },
        height: { type: 'number', description: 'Height in artboard pixels.' },
        rotation: { type: 'number', description: 'Rotation in degrees.' },
        opacity: { type: 'number', description: 'Opacity from 0 to 1.' },
        color: { type: 'string', description: 'Hex color for text or shape fill.' },
        cornerRadius: { type: 'number', description: 'Corner radius in pixels for rectangles/images.' },
        text: { type: 'string', description: 'Text content (required when type is "text").' },
        fontFamily: {
          type: 'string',
          description: 'Font family, e.g. "Montserrat", "Bebas Neue", "Playfair Display".',
        },
        fontSize: { type: 'number', description: 'Font size in pixels.' },
        fontWeight: { type: 'string', description: 'Font weight, e.g. "400", "700", "900".' },
        textAlign: { type: 'string', enum: ['left', 'center', 'right'] },
        src: { type: 'string', description: 'Image or 3D cutout URL (required when type is "image").' },
      },
    },
  },
  {
    name: 'update_layers',
    description:
      'Atomically update one or more layers (text, color, fontSize, fontFamily, fontWeight, x, y, width, height, opacity, rotation, visible, src), delete layers, or change the artboard backgroundColor. Runs automatic design-lint on every touched layer.',
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string', description: 'Target artboard ID (defaults to active artboard).' },
        patches: {
          type: 'array',
          description: 'Layer property patches.',
          items: {
            type: 'object',
            required: ['id', 'updates'],
            properties: {
              id: { type: 'string', description: 'Exact layer ID from inspect_canvas.' },
              updates: { type: 'object', description: 'Key/value properties to update on the layer.' },
            },
          },
        },
        deleteLayerIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional layer IDs to delete.',
        },
        backgroundColor: {
          type: 'string',
          description: 'Optional new artboard background color hex or CSS linear-gradient.',
        },
      },
    },
  },
  {
    name: 'search_3d_cutouts',
    description:
      'Search Kreathief studio library of 1,300+ transparent 3D cutouts (Nigerian church flyers, Club/DJ nightlife, Lagos/Abuja landmarks, food & hospitality, streetwear, future tech, sports, education). Returns ready-to-use image URLs for add_layer.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords, e.g. "gold bible", "dj turntable", "jollof rice", "sneaker", "microphone".',
        },
        category: {
          type: 'string',
          description: 'Optional category/pack filter, e.g. "church", "club", "food", "streetwear".',
        },
        limit: {
          type: 'number',
          description: 'Max results to return (1-24, default 8).',
        },
      },
    },
  },
  {
    name: 'export',
    description:
      'Export the current Kreathief artboard to standalone SVG, PNG (in local stdio mode with sharp), or Kreathief project JSON. Optionally writes directly to outputPath in local stdio mode.',
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string', description: 'Target artboard ID (defaults to active artboard).' },
        format: {
          type: 'string',
          enum: ['svg', 'png', 'json'],
          description: 'Export format (default "svg").',
        },
        outputPath: {
          type: 'string',
          description: 'Optional local file path to save the exported file (supported in local stdio MCP server).',
        },
      },
    },
  },
];

function getTargetArtboard(project: McpProjectState, artboardId?: string): Artboard {
  if (artboardId) {
    const found = project.artboards.find((a) => a.id === artboardId);
    if (found) {
      return found;
    }
  }
  return project.artboards.find((a) => a.id === project.activeArtboardId) || project.artboards[0];
}

function toolOk(payload: unknown) {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    isError: false,
  };
}

function toolError(message: string) {
  return {
    content: [{ type: 'text', text: JSON.stringify({ error: message }, null, 2) }],
    isError: true,
  };
}

/**
 * Handles a single MCP JSON-RPC 2.0 request using the provided runtime adapter.
 */
export async function handleKreathiefMcpRequest(
  req: JsonRpcRequest,
  adapter: McpRuntimeAdapter
): Promise<JsonRpcResponse | null> {
  const id = req.id !== undefined ? req.id : null;

  // JSON-RPC notifications have no id and expect no response
  if (req.method === 'notifications/initialized' || req.method === 'notifications/cancelled') {
    return null;
  }

  try {
    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: KREATHIEF_MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: KREATHIEF_MCP_SERVER_INFO,
          instructions:
            'Use inspect_canvas first on existing designs, search_3d_cutouts to find transparent 3D assets, add_layer / update_layers to compose and fix any design-lint issues, and export to render SVG/PNG/JSON.',
        },
      };
    }

    if (req.method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (req.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: KREATHIEF_MCP_TOOLS },
      };
    }

    if (req.method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: 'kreathief://canvas/current',
              name: 'Current Kreathief Canvas',
              description: 'Full JSON state of the active Kreathief project and artboards.',
              mimeType: 'application/json',
            },
            {
              uri: 'kreathief://catalog/packs',
              name: 'Kreathief 3D Cutout Packs',
              description: 'Available studio 3D cutout packs and asset counts.',
              mimeType: 'application/json',
            },
          ],
        },
      };
    }

    if (req.method === 'resources/read') {
      const uri = String(req.params?.uri || '');
      if (uri === 'kreathief://canvas/current') {
        const project = await adapter.getProject();
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(project, null, 2) }],
          },
        };
      }
      if (uri === 'kreathief://catalog/packs') {
        const packs = adapter.listPacks ? await adapter.listPacks() : [];
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'application/json', text: JSON.stringify({ packs }, null, 2) }],
          },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown resource URI: ${uri}` },
      };
    }

    if (req.method === 'tools/call') {
      const toolName = String(req.params?.name || '');
      const args = (req.params?.arguments || {}) as Record<string, any>;

      if (toolName === 'create_project') {
        const preset = args.preset ? FORMAT_PRESETS[String(args.preset)] : undefined;
        const width = Math.max(100, Math.min(6000, Number(args.width || preset?.width || 1080)));
        const height = Math.max(100, Math.min(6000, Number(args.height || preset?.height || 1080)));
        const bg =
          typeof args.backgroundColor === 'string' && args.backgroundColor.trim()
            ? args.backgroundColor.trim()
            : '#0B0D14';
        const name = String(args.name || preset?.name || 'Untitled Kreathief Design').slice(0, 120);
        const project = createDefaultMcpProject(name, width, height, bg);
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            projectId: project.id,
            name: project.name,
            activeArtboardId: project.activeArtboardId,
            width,
            height,
            backgroundColor: bg,
          }),
        };
      }

      if (toolName === 'inspect_canvas') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const includeLint = args.includeLint !== false;
        const violations = includeLint ? collectAgentDesignViolations(board) : [];
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            projectId: project.id,
            projectName: project.name,
            artboard: {
              id: board.id,
              name: board.name,
              width: board.width,
              height: board.height,
              backgroundColor: board.backgroundColor,
              layerCount: board.layers.length,
              layers: board.layers.map((l, idx) => ({
                index: idx,
                id: l.id,
                type: l.type,
                name: l.name,
                x: l.x,
                y: l.y,
                width: l.width,
                height: l.height,
                rotation: l.rotation || 0,
                opacity: l.opacity ?? 1,
                visible: l.visible !== false,
                ...(l.type === 'text'
                  ? {
                      text: (l as TextLayer).text,
                      fontFamily: (l as TextLayer).fontFamily,
                      fontSize: (l as TextLayer).fontSize,
                      fontWeight: (l as TextLayer).fontWeight,
                      color: (l as TextLayer).color,
                      textAlign: (l as TextLayer).textAlign,
                    }
                  : l.type === 'image'
                    ? { src: (l as ImageLayer).src }
                    : { color: (l as ShapeLayer).color, cornerRadius: (l as ShapeLayer).cornerRadius }),
              })),
            },
            designLint: includeLint
              ? {
                  hardCount: countHardViolations(violations),
                  totalCount: violations.length,
                  summary: formatDesignLintFeedback(violations),
                  violations,
                }
              : undefined,
          }),
        };
      }

      if (toolName === 'add_layer') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const layerType = String(args.type || '');
        if (!['text', 'image', 'rectangle', 'circle'].includes(layerType)) {
          return { jsonrpc: '2.0', id, result: toolError(`Unsupported layer type: ${layerType}`) };
        }
        if (layerType === 'image' && !args.src) {
          return { jsonrpc: '2.0', id, result: toolError('add_layer with type="image" requires a "src" URL.') };
        }

        const layerId = makeId(layerType.slice(0, 3));
        const base = {
          id: layerId,
          name: String(args.name || `${layerType.charAt(0).toUpperCase()}${layerType.slice(1)} Layer`),
          x: Number(args.x ?? Math.round(board.width * 0.1)),
          y: Number(args.y ?? Math.round(board.height * 0.12)),
          width: Math.max(10, Number(args.width ?? (layerType === 'text' ? Math.round(board.width * 0.8) : 320))),
          height: Math.max(10, Number(args.height ?? (layerType === 'text' ? 90 : 320))),
          rotation: Number(args.rotation ?? 0),
          opacity: typeof args.opacity === 'number' ? Math.max(0, Math.min(1, args.opacity)) : 1,
          locked: false,
          visible: true,
        };

        let newLayer: Layer;
        if (layerType === 'text') {
          newLayer = {
            ...base,
            type: 'text',
            text: String(args.text || 'Headline'),
            fontSize: Math.max(8, Number(args.fontSize || 56)),
            fontFamily: String(args.fontFamily || 'Montserrat'),
            fontWeight: String(args.fontWeight || '800'),
            fontStyle: 'normal',
            textDecoration: 'none',
            textAlign: (args.textAlign as TextLayer['textAlign']) || 'left',
            letterSpacing: 0,
            lineHeight: 1.15,
            textTransform: 'none',
            color: String(args.color || '#FFFFFF'),
          } as TextLayer;
        } else if (layerType === 'image') {
          newLayer = {
            ...base,
            type: 'image',
            src: String(args.src),
            cornerRadius: Number(args.cornerRadius || 0),
          } as ImageLayer;
        } else {
          newLayer = {
            ...base,
            type: layerType as 'rectangle' | 'circle',
            color: String(args.color || '#FFD700'),
            cornerRadius: Number(args.cornerRadius || 0),
          } as ShapeLayer;
        }

        board.layers = [...board.layers, newLayer];
        project.updatedAt = Date.now();
        await adapter.saveProject(project);

        const violations = collectAgentDesignViolations(board, { focusLayerIds: [layerId] });
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            addedLayerId: layerId,
            artboardId: board.id,
            layerCount: board.layers.length,
            designLint: {
              hardCount: countHardViolations(violations),
              summary: formatDesignLintFeedback(violations),
              violations,
            },
          }),
        };
      }

      if (toolName === 'update_layers') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const touchedIds = new Set<string>();
        const missingIds: string[] = [];

        if (typeof args.backgroundColor === 'string' && args.backgroundColor.trim()) {
          board.backgroundColor = args.backgroundColor.trim();
        }

        const patches: Array<{ id: string; updates: Record<string, any> }> = Array.isArray(args.patches)
          ? args.patches
          : [];
        const patchMap = new Map(patches.map((p) => [p.id, p.updates || {}]));
        const deleteSet = new Set<string>(Array.isArray(args.deleteLayerIds) ? args.deleteLayerIds.map(String) : []);

        const existingIds = new Set(board.layers.map((l) => l.id));
        for (const p of patches) {
          if (!existingIds.has(p.id)) {
            missingIds.push(p.id);
          }
        }

        board.layers = board.layers
          .filter((l) => !deleteSet.has(l.id))
          .map((layer) => {
            const updates = patchMap.get(layer.id);
            if (!updates) {
              return layer;
            }
            touchedIds.add(layer.id);
            const safeUpdates = { ...updates };
            delete safeUpdates.id;
            delete safeUpdates.type;
            return { ...layer, ...safeUpdates } as Layer;
          });

        project.updatedAt = Date.now();
        await adapter.saveProject(project);

        const violations =
          touchedIds.size > 0 || args.backgroundColor
            ? collectAgentDesignViolations(
                board,
                touchedIds.size > 0 && !args.backgroundColor ? { focusLayerIds: touchedIds } : {}
              )
            : [];

        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            artboardId: board.id,
            updatedLayerIds: Array.from(touchedIds),
            deletedCount: deleteSet.size,
            missingLayerIds: missingIds,
            backgroundColor: board.backgroundColor,
            designLint: {
              hardCount: countHardViolations(violations),
              summary: formatDesignLintFeedback(violations),
              violations,
            },
          }),
        };
      }

      if (toolName === 'search_3d_cutouts') {
        const query = String(args.query || '').trim();
        if (!query) {
          return { jsonrpc: '2.0', id, result: toolError('search_3d_cutouts requires a non-empty "query".') };
        }
        const limit = Math.max(1, Math.min(24, Number(args.limit || 8)));
        const category = typeof args.category === 'string' && args.category.trim() ? args.category.trim() : undefined;
        const items = await adapter.searchCutouts(query, category, limit);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            query,
            category: category || null,
            count: items.length,
            items,
          }),
        };
      }

      if (toolName === 'export') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const format = (args.format === 'png' || args.format === 'json' ? args.format : 'svg') as
          | 'svg'
          | 'png'
          | 'json';

        if (format === 'json') {
          const content = JSON.stringify(project, null, 2);
          const savedPath =
            args.outputPath && adapter.writeExportFile
              ? await adapter.writeExportFile(String(args.outputPath), content)
              : undefined;
          const out: McpExportResult = {
            format: 'json',
            artboardId: board.id,
            width: board.width,
            height: board.height,
            mimeType: 'application/json',
            content: savedPath ? undefined : content,
            outputPath: savedPath,
            byteLength: content.length,
          };
          return { jsonrpc: '2.0', id, result: toolOk(out) };
        }

        const svg = renderArtboardToSvg(board);

        if (format === 'png') {
          if (!adapter.renderPngFromSvg) {
            return {
              jsonrpc: '2.0',
              id,
              result: toolOk({
                format: 'svg',
                fallbackReason:
                  'PNG rasterization requires the local Kreathief stdio MCP server (with sharp). Returning deterministic SVG instead.',
                artboardId: board.id,
                width: board.width,
                height: board.height,
                mimeType: 'image/svg+xml',
                content: svg,
                byteLength: svg.length,
              }),
            };
          }
          const pngBytes = await adapter.renderPngFromSvg(svg, board.width, board.height);
          const savedPath =
            args.outputPath && adapter.writeExportFile
              ? await adapter.writeExportFile(String(args.outputPath), pngBytes)
              : undefined;
          const base64 =
            typeof Buffer !== 'undefined'
              ? Buffer.from(pngBytes).toString('base64')
              : btoa(String.fromCharCode(...pngBytes));
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    {
                      format: 'png',
                      artboardId: board.id,
                      width: board.width,
                      height: board.height,
                      outputPath: savedPath,
                      byteLength: pngBytes.byteLength,
                    },
                    null,
                    2
                  ),
                },
                {
                  type: 'image',
                  data: base64,
                  mimeType: 'image/png',
                },
              ],
              isError: false,
            },
          };
        }

        const savedPath =
          args.outputPath && adapter.writeExportFile
            ? await adapter.writeExportFile(String(args.outputPath), svg)
            : undefined;
        const out: McpExportResult = {
          format: 'svg',
          artboardId: board.id,
          width: board.width,
          height: board.height,
          mimeType: 'image/svg+xml',
          content: savedPath ? undefined : svg,
          outputPath: savedPath,
          byteLength: svg.length,
        };
        return { jsonrpc: '2.0', id, result: toolOk(out) };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Unsupported MCP method: ${req.method}` },
    };
  } catch (err: any) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err?.message || 'Internal MCP server error' },
    };
  }
}
