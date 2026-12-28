/**
 * Kreathief MCP Core Engine v2.0 (Roadmap Item 9 / G9)
 *
 * Protocol-compliant Model Context Protocol (JSON-RPC 2.0, spec 2025-03-26) server
 * core with zero frontend/DOM dependencies, shared by:
 *   1. Remote Streamable HTTP endpoint (`api/_routes/mcp.ts` -> `/api/mcp`) for ChatGPT,
 *      Claude Desktop/Web, Cursor remote MCP, and Antigravity.
 *   2. Local stdio CLI server (`mcp/kreathief-mcp-server.mjs`) for Claude Code, Cursor,
 *      Windsurf, and local offline design workflows.
 *
 * Capabilities:
 *   - 13 Tools with MCP 2025-03-26 readOnly/destructive/idempotent annotations:
 *       create_project, list_templates, inspect_canvas, add_layer, update_layers,
 *       manage_artboards, search_3d_cutouts, apply_brand_skin, generate_campaign_pack,
 *       set_studio_rules, critique_design, auto_fix_layout, export
 *   - 4 Reusable MCP Prompts (`prompts/list`, `prompts/get`)
 *   - 4 MCP Resources (`kreathief://canvas/current`, `kreathief://rules/current`,
 *       `kreathief://templates`, `kreathief://catalog/packs`)
 */

import { generateStaticAdBatch, AD_BATCH_STYLES, type AdBatchStyleId } from '../services/adBatchEngine';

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

export interface McpStudioRules {
  enabled: boolean;
  brandVoice: string;
  allowPidgin: boolean;
  forbiddenWords: string[];
  forbiddenColors: string[];
  preferredFonts: string[];
  customMarkdown: string;
}

export interface McpDesignLintViolation {
  code:
    | 'text_overlap'
    | 'off_canvas'
    | 'safe_zone'
    | 'low_contrast'
    | 'forbidden_word'
    | 'forbidden_color'
    | 'non_preferred_font';
  severity: 'hard' | 'soft';
  layerIds: string[];
  message: string;
}

export const KREATHIEF_MCP_PROTOCOL_VERSION = '2025-03-26';
export const KREATHIEF_MCP_SERVER_INFO = {
  name: 'kreathief-mcp',
  version: '4.0.0',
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
  studioRules?: McpStudioRules;
  historyPast?: Array<{ activeArtboardId: string; artboards: Artboard[]; label: string; timestamp: number }>;
  historyFuture?: Array<{ activeArtboardId: string; artboards: Artboard[]; label: string; timestamp: number }>;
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
  saveProjectToCloud?: (project: McpProjectState) => Promise<{ cloudProjectId: string; url: string }>;
  loadProjectFromCloud?: (cloudProjectId: string) => Promise<McpProjectState | null>;
  broadcastToLiveCanvas?: (
    roomCode: string,
    project: McpProjectState
  ) => Promise<{ delivered: boolean; channel: string }>;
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

export const FORMAT_PRESETS: Record<string, { width: number; height: number; name: string }> = {
  'instagram-post': { width: 1080, height: 1080, name: 'Instagram Square 1:1' },
  'whatsapp-status': { width: 1080, height: 1920, name: 'WhatsApp Status / Reel 9:16' },
  reel: { width: 1080, height: 1920, name: 'Vertical Reel 9:16' },
  'youtube-thumbnail': { width: 1280, height: 720, name: 'YouTube Thumbnail 16:9' },
  'a4-flyer': { width: 1240, height: 1754, name: 'A4 Print Flyer' },
  'church-flyer': { width: 1080, height: 1350, name: 'Portrait Flyer 4:5' },
  'twitter-banner': { width: 1500, height: 500, name: 'X / Twitter Banner' },
};

export interface McpStarterTemplate {
  id: string;
  name: string;
  vertical: string;
  preset: keyof typeof FORMAT_PRESETS;
  description: string;
  backgroundColor: string;
  layers: Layer[];
}

function makeText(
  id: string,
  name: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fontSize: number,
  color: string,
  fontFamily = 'Montserrat',
  fontWeight = '800',
  textAlign: 'left' | 'center' | 'right' = 'left'
): TextLayer {
  return {
    id,
    type: 'text',
    name,
    x,
    y,
    width: w,
    height: h,
    text,
    fontSize,
    fontFamily,
    fontWeight,
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign,
    letterSpacing: 0,
    lineHeight: 1.15,
    textTransform: 'none',
    color,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
  };
}

export const MCP_STARTER_TEMPLATES: McpStarterTemplate[] = [
  {
    id: 'nigerian-church-sunday',
    name: 'Nigerian Church Sunday Service',
    vertical: 'church',
    preset: 'church-flyer',
    description: 'Royal navy & 24K gold 4:5 church flyer with clear Minister, Date/Time, and Venue hierarchy.',
    backgroundColor: '#0B1024',
    layers: [
      makeText(
        'tpl_kicker',
        'Church Name',
        'DOMINION SANCTUARY LAGOS',
        90,
        90,
        900,
        44,
        24,
        '#F5C542',
        'Montserrat',
        '700',
        'center'
      ),
      makeText(
        'tpl_headline',
        'Headline',
        'SUNDAY GLORY SERVICE',
        90,
        170,
        900,
        170,
        74,
        '#FFFFFF',
        'Montserrat',
        '900',
        'center'
      ),
      makeText(
        'tpl_subhead',
        'Theme',
        'An Encounter of Grace, Power & Fresh Oil',
        110,
        380,
        860,
        64,
        30,
        '#E2E8F0',
        'Inter',
        '600',
        'center'
      ),
      makeText(
        'tpl_minister',
        'Minister',
        'Ministering: Pastor David Adeyemi',
        110,
        980,
        860,
        56,
        30,
        '#F5C542',
        'Montserrat',
        '700',
        'center'
      ),
      makeText(
        'tpl_footer',
        'Date & Venue',
        'Sunday 8:00 AM • Lekki Phase 1 Auditorium, Lagos',
        90,
        1140,
        900,
        54,
        24,
        '#CBD5E1',
        'Inter',
        '600',
        'center'
      ),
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
      makeText(
        'tpl_kicker',
        'Event Badge',
        'MONTHLY PROPHETIC VIGIL',
        90,
        95,
        900,
        42,
        24,
        '#FBBF24',
        'Montserrat',
        '700',
        'center'
      ),
      makeText(
        'tpl_headline',
        'Headline',
        'NIGHT OF FIRE',
        90,
        180,
        900,
        130,
        86,
        '#FFFFFF',
        'Bebas Neue',
        '800',
        'center'
      ),
      makeText(
        'tpl_subhead',
        'Scripture',
        'Luke 3:16 • Come Expectant for Fresh Fire',
        110,
        340,
        860,
        58,
        28,
        '#E2E8F0',
        'Inter',
        '600',
        'center'
      ),
      makeText(
        'tpl_footer',
        'Schedule & Venue',
        'Friday 10:00 PM Till Dawn • Main Auditorium, Ikeja',
        90,
        1130,
        900,
        54,
        24,
        '#FDE68A',
        'Inter',
        '700',
        'center'
      ),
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
      makeText(
        'tpl_kicker',
        'City Tag',
        'VICTORIA ISLAND • LAGOS',
        90,
        95,
        900,
        42,
        22,
        '#F472B6',
        'Space Grotesk',
        '700',
        'center'
      ),
      makeText(
        'tpl_headline',
        'Headline',
        'DETTY DECEMBER SHUTDOWN',
        90,
        175,
        900,
        175,
        76,
        '#FFFFFF',
        'Syne',
        '800',
        'center'
      ),
      makeText(
        'tpl_subhead',
        'Lineup',
        'Live DJ Lineup • Afrobeats, Amapiano & Bottle Service',
        110,
        390,
        860,
        64,
        28,
        '#E2E8F0',
        'Inter',
        '600',
        'center'
      ),
      makeText(
        'tpl_footer',
        'VIP CTA',
        'Friday 10PM • VIP Tables & RSVP: DM @LagosNights',
        90,
        1140,
        900,
        54,
        24,
        '#38BDF8',
        'Space Grotesk',
        '700',
        'center'
      ),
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
      makeText(
        'tpl_headline',
        'Headline',
        'SMOKY PARTY JOLLOF COMBO',
        80,
        155,
        920,
        170,
        70,
        '#FEF3C7',
        'Montserrat',
        '900',
        'left'
      ),
      makeText(
        'tpl_subhead',
        'Details',
        'Grilled Chicken, Sweet Plantain & Chilled Zobo',
        80,
        360,
        920,
        60,
        30,
        '#FFFFFF',
        'Inter',
        '600',
        'left'
      ),
      makeText(
        'tpl_footer',
        'Order CTA',
        'Order Now • Fast Delivery Across Lagos',
        80,
        900,
        920,
        54,
        26,
        '#FBBF24',
        'Montserrat',
        '800',
        'left'
      ),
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
      makeText(
        'tpl_kicker',
        'Category',
        'INSTANT TRANSFERS',
        84,
        96,
        912,
        40,
        22,
        '#4F46E5',
        'Space Grotesk',
        '700',
        'left'
      ),
      makeText(
        'tpl_headline',
        'Headline',
        'SEND NAIRA IN SECONDS',
        84,
        165,
        912,
        160,
        68,
        '#0F172A',
        'Space Grotesk',
        '800',
        'left'
      ),
      makeText(
        'tpl_subhead',
        'Value Prop',
        'Zero hidden fees. Bank-grade security built for modern teams.',
        84,
        360,
        860,
        74,
        28,
        '#334155',
        'Inter',
        '500',
        'left'
      ),
      makeText(
        'tpl_footer',
        'CTA',
        'Download the App Today',
        84,
        900,
        912,
        52,
        26,
        '#0F172A',
        'Space Grotesk',
        '700',
        'left'
      ),
    ],
  },
];

// --- Pure Geometry, Safe-Zone, WCAG & Studio Rules Lint ---

function computeSafeZone(
  w: number,
  h: number
): { left: number; top: number; right: number; bottom: number; profile: string } {
  const aspect = h / Math.max(1, w);
  if (aspect >= 1.65) {
    return {
      left: Math.round(w * 0.07),
      top: Math.round(h * 0.12),
      right: Math.round(w * 0.84),
      bottom: Math.round(h * 0.78),
      profile: 'vertical-reel-9-16',
    };
  }
  return {
    left: Math.round(w * 0.05),
    top: Math.round(h * 0.05),
    right: Math.round(w * 0.95),
    bottom: Math.round(h * 0.95),
    profile: 'standard',
  };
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

function extractPrimaryBgHex(bg?: string): string {
  const raw = String(bg || '#0B0D14');
  const match = raw.match(/#[0-9a-f]{3,6}/i);
  return match ? match[0] : '#0B0D14';
}

export function collectMcpDesignViolations(
  artboard: Artboard | null | undefined,
  options: { focusLayerIds?: Iterable<string>; studioRules?: McpStudioRules | null } = {}
): McpDesignLintViolation[] {
  if (!artboard || !Array.isArray(artboard.layers) || artboard.layers.length === 0) {
    return [];
  }
  const focus = options.focusLayerIds ? new Set(options.focusLayerIds) : null;
  const isFocused = (id: string) => !focus || focus.has(id);
  const artW = artboard.width || 1080;
  const artH = artboard.height || 1080;
  const safe = computeSafeZone(artW, artH);
  const bgHex = extractPrimaryBgHex(artboard.backgroundColor);
  const rules = options.studioRules?.enabled ? options.studioRules : null;
  const forbiddenHexSet = new Set((rules?.forbiddenColors || []).map((c) => c.toUpperCase()));
  const preferredFontSet = new Set((rules?.preferredFonts || []).map((f) => f.toLowerCase()));

  const violations: McpDesignLintViolation[] = [];
  const visibleLayers = artboard.layers.filter((l) => l && l.visible !== false);
  const textLayers = visibleLayers.filter(
    (l): l is TextLayer => l.type === 'text' && Boolean(String((l as TextLayer).text || '').trim())
  );

  if (forbiddenHexSet.has(bgHex.toUpperCase())) {
    violations.push({
      code: 'forbidden_color',
      severity: 'hard',
      layerIds: [],
      message: `Artboard background ${bgHex} is forbidden by Studio Rules.`,
    });
  }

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
    } else if (tl.x < safe.left || tl.y < safe.top || tl.x + tl.width > safe.right || tl.y + tl.height > safe.bottom) {
      violations.push({
        code: 'safe_zone',
        severity: safe.profile === 'vertical-reel-9-16' ? 'hard' : 'soft',
        layerIds: [tl.id],
        message: `Text "${tl.name}" (${tl.id}) sits outside ${safe.profile} safe zone.`,
      });
    }

    const threshold = (tl.fontSize || 24) >= 36 ? 3.0 : 4.5;
    const ratio = wcagContrast(tl.color || '#FFFFFF', bgHex);
    if (ratio < threshold) {
      violations.push({
        code: 'low_contrast',
        severity: 'hard',
        layerIds: [tl.id],
        message: `Text "${tl.name}" (${tl.id}) contrast ${ratio.toFixed(2)}:1 against ${bgHex} (needs ${threshold}:1).`,
      });
    }

    if (rules) {
      if (tl.color && forbiddenHexSet.has(tl.color.toUpperCase())) {
        violations.push({
          code: 'forbidden_color',
          severity: 'hard',
          layerIds: [tl.id],
          message: `Text "${tl.name}" (${tl.id}) uses forbidden color ${tl.color}.`,
        });
      }
      const lowerText = String(tl.text || '').toLowerCase();
      for (const word of rules.forbiddenWords) {
        if (word && lowerText.includes(word.toLowerCase())) {
          violations.push({
            code: 'forbidden_word',
            severity: 'hard',
            layerIds: [tl.id],
            message: `Text "${tl.name}" (${tl.id}) contains forbidden word "${word}".`,
          });
        }
      }
      if (preferredFontSet.size > 0 && tl.fontFamily) {
        const primary = tl.fontFamily.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
        if (primary && !preferredFontSet.has(primary)) {
          violations.push({
            code: 'non_preferred_font',
            severity: 'soft',
            layerIds: [tl.id],
            message: `Text "${tl.name}" (${tl.id}) uses "${tl.fontFamily}" instead of preferred fonts (${rules.preferredFonts.join(', ')}).`,
          });
        }
      }
    }
  }

  return violations;
}

function countHardViolations(violations: McpDesignLintViolation[]): number {
  return violations.filter((v) => v.severity === 'hard').length;
}

function formatDesignLintFeedback(violations: McpDesignLintViolation[]): string {
  if (violations.length === 0) {
    return 'DESIGN LINT: passed (no overlaps, clipping, contrast, or Studio Rules violations).';
  }
  return `DESIGN LINT FAILED (${violations.length} issue(s)):\n${violations.map((v, i) => `${i + 1}. [${v.severity.toUpperCase()} ${v.code}] ${v.message}`).join('\n')}`;
}

export function scoreMcpArtboard(artboard: Artboard, studioRules?: McpStudioRules | null) {
  const violations = collectMcpDesignViolations(artboard, { studioRules });
  const visibleLayers = (artboard.layers || []).filter((l) => l && l.visible !== false);
  const textLayers = visibleLayers.filter((l): l is TextLayer => l.type === 'text');

  let hierarchy = 90 - violations.filter((v) => v.code === 'text_overlap').length * 28;
  const sizes = textLayers.map((t) => t.fontSize || 24).sort((a, b) => b - a);
  if (sizes.length >= 2 && sizes[0] / Math.max(1, sizes[sizes.length - 1]) < 1.35) {
    hierarchy -= 20;
  }
  if (sizes.length === 0) {
    hierarchy -= 25;
  }
  hierarchy = Math.max(0, Math.min(100, hierarchy));

  const contrast = Math.max(0, Math.min(100, 96 - violations.filter((v) => v.code === 'low_contrast').length * 32));
  const whitespace = Math.max(
    0,
    Math.min(
      100,
      92 -
        violations.filter((v) => v.code === 'off_canvas').length * 30 -
        violations.filter((v) => v.code === 'safe_zone').length * 12
    )
  );
  const brand = Math.max(
    0,
    Math.min(
      100,
      95 -
        violations.filter((v) => v.code === 'forbidden_word' || v.code === 'forbidden_color').length * 35 -
        violations.filter((v) => v.code === 'non_preferred_font').length * 10
    )
  );

  const overallScore = Math.round(hierarchy * 0.28 + contrast * 0.32 + whitespace * 0.22 + brand * 0.18);
  const hardCount = countHardViolations(violations);

  return {
    overallScore,
    scores: { hierarchy, contrast, whitespace, brand },
    verdict: hardCount === 0 && overallScore >= 75 ? ('approve' as const) : ('revise' as const),
    hardViolations: hardCount,
    violations,
  };
}

function autoFixBoardLayout(
  artboard: Artboard,
  studioRules?: McpStudioRules | null
): { fixedCount: number; actions: string[] } {
  const actions: string[] = [];
  const artW = artboard.width || 1080;
  const artH = artboard.height || 1080;
  const safe = computeSafeZone(artW, artH);
  const safeW = Math.max(180, safe.right - safe.left);
  const bgHex = extractPrimaryBgHex(artboard.backgroundColor);
  const bgRgb = parseHexRgb(bgHex);
  const isDarkBg = !bgRgb || relativeLuminance(bgRgb) < 0.45;
  const safeInk = isDarkBg ? '#FFFFFF' : '#0F172A';
  const preferredFont = studioRules?.enabled && studioRules.preferredFonts[0] ? studioRules.preferredFonts[0] : null;

  const textLayers = artboard.layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
    .sort((a, b) => a.y - b.y);

  let prevBottom = safe.top - 12;

  for (const tl of textLayers) {
    // 1. Clamp width and x/y into safe zone
    if (tl.width > safeW) {
      tl.width = safeW;
      actions.push(`Clamped "${tl.name}" width to ${safeW}px`);
    }
    const clampedX = Math.max(safe.left, Math.min(safe.right - tl.width, tl.x));
    if (clampedX !== tl.x) {
      tl.x = clampedX;
      actions.push(`Moved "${tl.name}" inside horizontal safe zone`);
    }
    const minY = Math.max(safe.top, prevBottom + 16);
    if (tl.y < minY) {
      tl.y = Math.min(safe.bottom - tl.height, minY);
      actions.push(`Resolved overlap on "${tl.name}" (y=${tl.y})`);
    }
    if (tl.y + tl.height > safe.bottom) {
      tl.y = Math.max(safe.top, safe.bottom - tl.height);
      actions.push(`Pulled "${tl.name}" inside bottom safe zone`);
    }
    prevBottom = tl.y + tl.height;

    // 2. Fix WCAG contrast failure
    const threshold = (tl.fontSize || 24) >= 36 ? 3.0 : 4.5;
    if (wcagContrast(tl.color || '#FFFFFF', bgHex) < threshold) {
      tl.color = safeInk;
      actions.push(`Upgraded "${tl.name}" ink to ${safeInk} for WCAG contrast`);
    }

    // 3. Apply preferred font if rules set
    if (
      preferredFont &&
      tl.fontFamily &&
      !studioRules!.preferredFonts.some((f) => f.toLowerCase() === tl.fontFamily.toLowerCase())
    ) {
      tl.fontFamily = preferredFont;
      actions.push(`Aligned "${tl.name}" font to ${preferredFont}`);
    }
  }

  return { fixedCount: actions.length, actions };
}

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

function scaleArtboardToSize(source: Artboard, width: number, height: number, name: string, offsetX: number): Artboard {
  const sx = width / Math.max(1, source.width || 1080);
  const sy = height / Math.max(1, source.height || 1080);
  const fontScale = Math.min(sx, sy);
  const safe = computeSafeZone(width, height);
  const safeW = Math.max(180, safe.right - safe.left);

  const layers: Layer[] = (source.layers || []).map((l, i) => {
    const copy: any = structuredClone(l);
    copy.id = `${l.id || 'l'}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    copy.x = Math.round((l.x || 0) * sx);
    copy.y = Math.round((l.y || 0) * sy);
    copy.width = Math.max(12, Math.round((l.width || 100) * sx));
    copy.height = Math.max(12, Math.round((l.height || 40) * sy));
    if (copy.type === 'text') {
      if (typeof copy.fontSize === 'number') {
        copy.fontSize = Math.max(14, Math.round(copy.fontSize * fontScale));
      }
      copy.width = Math.min(copy.width, safeW);
      copy.x = Math.max(safe.left, Math.min(safe.right - copy.width, copy.x));
      copy.y = Math.max(safe.top, Math.min(safe.bottom - copy.height, copy.y));
    }
    return copy as Layer;
  });

  return {
    id: makeId('ab'),
    name,
    x: offsetX,
    y: source.y || 0,
    width,
    height,
    backgroundColor: source.backgroundColor,
    layers,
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

export function renderArtboardToSvg(artboard: Artboard): string {
  const width = Math.max(1, Math.round(artboard.width || 1080));
  const height = Math.max(1, Math.round(artboard.height || 1080));
  const bg = artboard.backgroundColor || '#0B0D14';
  const defs: string[] = [];
  const body: string[] = [];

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

  for (const layer of (artboard.layers || []).filter((l) => l && l.visible !== false)) {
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
        .map(
          (line, idx) =>
            `<tspan x="${tx}" dy="${idx === 0 ? fontSize : Math.round(fontSize * lineHeight)}">${escapeXml(line)}</tspan>`
        )
        .join('');
      const lsAttr = tl.letterSpacing ? ` letter-spacing="${Number(tl.letterSpacing)}"` : '';
      const styleAttr = tl.fontStyle && tl.fontStyle !== 'normal' ? ` font-style="${escapeXml(tl.fontStyle)}"` : '';
      const decoAttr =
        tl.textDecoration && tl.textDecoration !== 'none' ? ` text-decoration="${escapeXml(tl.textDecoration)}"` : '';
      let filterAttr = '';
      if (tl.shadow || tl.textShadow) {
        const fid = `sh_${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
        const sh =
          typeof tl.shadow === 'object' && tl.shadow
            ? tl.shadow
            : { offsetX: 0, offsetY: 4, blur: 10, color: '#000000' };
        defs.push(
          `<filter id="${fid}" x="-20%" y="-20%" width="140%" height="140%">` +
            `<feDropShadow dx="${Number(sh.offsetX || 0)}" dy="${Number(sh.offsetY || 4)}" stdDeviation="${Math.max(0.5, Number(sh.blur || 8) / 2)}" flood-color="${escapeXml(String(sh.color || '#000000'))}" flood-opacity="0.65" />` +
            `</filter>`
        );
        filterAttr = ` filter="url(#${fid})"`;
      }
      body.push(
        `<text id="${escapeXml(layer.id)}" x="${tx}" y="${y}" fill="${escapeXml(fill)}" ` +
          `font-family="${escapeXml(fontFamily)}" font-size="${fontSize}" font-weight="${escapeXml(fontWeight)}" ` +
          `text-anchor="${anchor}"${lsAttr}${styleAttr}${decoAttr}${filterAttr}${opAttr}${transform}>${tspans}</text>`
      );
    } else if (layer.type === 'image') {
      const il = layer as ImageLayer;
      if (il.src) {
        const radius = Number(il.cornerRadius || 0);
        let clipAttr = '';
        if (radius > 0) {
          const clipId = `clip_${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
          defs.push(
            `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ry="${radius}" /></clipPath>`
          );
          clipAttr = ` clip-path="url(#${clipId})"`;
        }
        body.push(
          `<image id="${escapeXml(layer.id)}" href="${escapeXml(il.src)}" x="${x}" y="${y}" width="${w}" height="${h}" ` +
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
          `<ellipse id="${escapeXml(layer.id)}" cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" fill="${escapeXml(fill)}"${stroke}${opAttr}${transform} />`
        );
      } else {
        const rx = Number(sl.cornerRadius || 0);
        body.push(
          `<rect id="${escapeXml(layer.id)}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}" fill="${escapeXml(fill)}"${stroke}${opAttr}${transform} />`
        );
      }
    }
  }

  const defsXml = defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${defsXml}${body.join('')}</svg>`;
}

export const KREATHIEF_MCP_PROMPTS = [
  {
    name: 'design_nigerian_church_flyer',
    description:
      'Guided workflow to build a high-contrast Nigerian church flyer with studio 3D cutouts and verified contrast.',
    arguments: [
      { name: 'theme', description: 'Service or event title (e.g., Night of Dominion)', required: true },
      { name: 'date', description: 'Date & time (e.g., Sunday 8:00 AM)', required: true },
      { name: 'minister', description: 'Host or guest minister name', required: false },
      { name: 'venue', description: 'Church address or auditorium', required: false },
    ],
  },
  {
    name: 'design_lagos_club_poster',
    description:
      'Guided workflow to design a Lagos nightlife / Detty December club poster with DJ cutouts and VIP table CTA.',
    arguments: [
      { name: 'event_name', description: 'Party or event title', required: true },
      { name: 'venue', description: 'Club or lounge location', required: true },
      { name: 'allow_pidgin', description: 'Set to "true" to use Nigerian Pidgin hype', required: false },
    ],
  },
  {
    name: 'create_weekly_church_pack',
    description:
      'Generate a full Weekly Church Pack (Sunday Service, Midweek, Vigil) across 4:5, 1:1, and 9:16 WhatsApp Status.',
    arguments: [
      { name: 'church_name', description: 'Church name', required: true },
      { name: 'sunday_theme', description: 'Sunday Service title', required: true },
      { name: 'vigil_theme', description: 'Friday Vigil title', required: false },
    ],
  },
  {
    name: 'audit_and_polish_design',
    description: 'Inspect the active canvas, run the 4-axis Critic Panel, auto-fix layout/contrast issues, and export.',
    arguments: [{ name: 'brand_voice', description: 'Optional brand voice to enforce', required: false }],
  },
  {
    name: 'headline-multiplier',
    description:
      'Create up to 10 editable versions of a static ad changing ONLY the headline layer while keeping product, layout, and brand locked ($0 image regen).',
    arguments: [
      { name: 'count', description: 'Number of headline variations (default 10)', required: false },
      { name: 'offer', description: 'Product or campaign angle to write variations around', required: false },
    ],
  },
  {
    name: 'ad-resizer',
    description:
      'Adapt an editable static ad across 1:1 Feed, 4:5 Portrait, and 9:16 Story placements without clipping copy.',
    arguments: [
      { name: 'placements', description: 'Comma-separated placements (default 1:1, 4:5, 9:16)', required: false },
    ],
  },
  {
    name: 'ad-localizer',
    description:
      'Localize editable text layers on a static ad into new languages while preserving layout, brand colors, and offer hierarchy.',
    arguments: [
      {
        name: 'languages',
        description: 'Target languages (e.g., Spanish, French, German, Nigerian Pidgin)',
        required: true,
      },
    ],
  },
  {
    name: 'url-to-ad',
    description:
      'Turn any store or product URL into a brand-locked 4-format editable Meta/IG ad pack plus product mockup.',
    arguments: [{ name: 'url', description: 'Product or brand website URL', required: true }],
  },
  {
    name: 'research-to-ads',
    description:
      'Research a product and competitors, then generate 5 editable static Meta ads with distinct positioning angles.',
    arguments: [{ name: 'product', description: 'Product name and target audience', required: true }],
  },
  {
    name: 'customer-voice-ads',
    description: 'Turn real customer reviews or social comments into high-converting square social proof ads.',
    arguments: [{ name: 'reviews', description: 'Pasted customer quotes or review snippets', required: true }],
  },
  {
    name: 'streetwear-drop',
    description:
      'Generate a coordinated streetwear drop: Swiss poster, curved vector seal copy, and 450GSM heavyweight hoodie mockup blueprint.',
    arguments: [
      { name: 'brand', description: 'Streetwear brand name', required: true },
      { name: 'drop_name', description: 'Capsule or drop edition (e.g., DROP 004)', required: false },
    ],
  },
  {
    name: 'carousel-director',
    description:
      'Generate a 5-10 slide monochrome editorial carousel with locked margins, consistent typography, and automatic slide numbers.',
    arguments: [
      { name: 'topic', description: 'Carousel topic or thesis', required: true },
      { name: 'slides', description: 'Slide count (5-10, default 6)', required: false },
    ],
  },
  {
    name: 'cmyk-preflight',
    description:
      'Audit typography contrast, layer overlaps, logo DPI, and 3mm print safe-zones before exporting print-ready CMYK PDF/X.',
    arguments: [{ name: 'format', description: 'Print format (e.g., A4 flyer, A5, business card)', required: false }],
  },
  {
    name: 'buffer-publish',
    description:
      'Design an editable carousel or launch poster in Kreathief MCP, pass automated QA, and prepare exports for Buffer MCP scheduling.',
    arguments: [
      { name: 'topic', description: 'Campaign or post topic', required: true },
      {
        name: 'channels',
        description: 'Target social channels (e.g., X, Instagram, LinkedIn, Pinterest)',
        required: false,
      },
    ],
  },
  {
    name: 'static-ad-batch',
    description:
      'Turn 1 product image, headline, and offer price into 12 editable high-ROAS Meta/IG static ad angles (4:5, 1:1, 9:16) with Meta Ads CSV.',
    arguments: [
      { name: 'brandName', description: 'Brand name', required: true },
      { name: 'productName', description: 'Product or offer name', required: true },
      { name: 'headline', description: 'Main direct-response ad hook', required: true },
      { name: 'offerPrice', description: 'Offer price (e.g., $78 or NGN 45,000)', required: true },
      {
        name: 'styleId',
        description: 'Visual preset: obsidian-dtc, swiss-chalk, streetwear-drop, luxury-sand, cobalt-saas',
        required: false,
      },
    ],
  },
  {
    name: 'launch-drop',
    description:
      'Generate a coordinated 6-piece editable Launch Drop (16:9 Film, 9:16 Reel, 4:5 Feed, X Header, Product Hunt Card, 450GSM Mockup) from one URL or brief.',
    arguments: [
      { name: 'brandName', description: 'Product or startup name', required: true },
      { name: 'brief', description: 'Product URL and 2-3 key value points', required: true },
    ],
  },
];

export const KREATHIEF_MCP_TOOLS = [
  {
    name: 'create_project',
    description:
      'Create or reset a Kreathief design project from a starter templateId, a format preset (instagram-post, whatsapp-status, reel, youtube-thumbnail, a4-flyer, church-flyer, twitter-banner), or custom pixel dimensions.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        templateId: { type: 'string', description: 'Optional starter template ID from list_templates.' },
        preset: { type: 'string', enum: Object.keys(FORMAT_PRESETS) },
        width: { type: 'number' },
        height: { type: 'number' },
        backgroundColor: { type: 'string' },
      },
    },
  },
  {
    name: 'list_templates',
    description:
      'List built-in Kreathief starter templates (Nigerian Church, Night of Fire Vigil, Lagos Club, Jollof Food, Fintech) that can be instantiated via create_project(templateId).',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', description: 'Optional filter: church, club, food, fintech.' },
      },
    },
  },
  {
    name: 'inspect_canvas',
    description:
      'Inspect the active Kreathief artboard, all artboard tabs, all layers, active Studio Rules, and automatic design-lint violations. Always call this before editing an existing design.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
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
    description:
      'Add a text, image (3D cutout URL), rectangle, or circle layer to a Kreathief artboard with immediate design-lint feedback.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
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
    description:
      'Atomically update layers, delete layers, or change the artboard backgroundColor with automatic design-lint & Studio Rules enforcement.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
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
    name: 'manage_artboards',
    description:
      'Add, duplicate, switch, resize (with proportional scaling & safe-zone clamping), or delete artboards in the current project.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['add', 'duplicate', 'switch', 'resize', 'delete'] },
        artboardId: { type: 'string' },
        name: { type: 'string' },
        preset: { type: 'string', enum: Object.keys(FORMAT_PRESETS) },
        width: { type: 'number' },
        height: { type: 'number' },
        backgroundColor: { type: 'string' },
      },
    },
  },
  {
    name: 'search_3d_cutouts',
    description:
      'Search Kreathief library of 1,300+ studio transparent 3D cutouts (Church, Club/DJ, Lagos/Abuja landmarks, Food, Streetwear, Future Tech, Sports).',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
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
    name: 'apply_brand_skin',
    description:
      'Auto-skin the active artboard (or all artboards) with brand palette colors and heading/body fonts, then run contrast verification.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
        applyToAllArtboards: { type: 'boolean' },
        backgroundColor: { type: 'string' },
        headlineColor: { type: 'string' },
        bodyColor: { type: 'string' },
        accentColor: { type: 'string' },
        headingFont: { type: 'string' },
        bodyFont: { type: 'string' },
      },
    },
  },
  {
    name: 'generate_campaign_pack',
    description:
      'Generate a multi-format campaign pack or Weekly Church Pack by cloning & scaling the active artboard across multiple presets (e.g. church-flyer, instagram-post, whatsapp-status) with optional per-event copy.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        sourceArtboardId: { type: 'string' },
        presets: {
          type: 'array',
          items: { type: 'string', enum: Object.keys(FORMAT_PRESETS) },
          description: 'Target sizes (default: ["church-flyer", "instagram-post", "whatsapp-status"]).',
        },
        events: {
          type: 'array',
          description:
            'Optional list of scheduled events ({ title, subtitle, date, venue }) to generate across every preset.',
          items: {
            type: 'object',
            required: ['title'],
            properties: {
              title: { type: 'string' },
              subtitle: { type: 'string' },
              date: { type: 'string' },
              venue: { type: 'string' },
            },
          },
        },
      },
    },
  },
  {
    name: 'set_studio_rules',
    description:
      'Configure per-session Studio Rules (AGENTS.md): brand voice, Pidgin toggle, forbidden words, forbidden colors, preferred fonts, and custom markdown rules enforced by design lint.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        brandVoice: { type: 'string' },
        allowPidgin: { type: 'boolean' },
        forbiddenWords: { type: 'array', items: { type: 'string' } },
        forbiddenColors: { type: 'array', items: { type: 'string' } },
        preferredFonts: { type: 'array', items: { type: 'string' } },
        customMarkdown: { type: 'string' },
      },
    },
  },
  {
    name: 'critique_design',
    description:
      'Run Kreathief 4-axis Critic Panel (Hierarchy, Contrast, Whitespace, Brand/Studio Rules) and return a 0-100 shippability score, verdict, and prioritized fixes.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
      },
    },
  },
  {
    name: 'auto_fix_layout',
    description:
      'Deterministically repair HARD contrast failures, resolve text overlaps, align preferred fonts, and clamp clipped layers into safe zones in one call.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
      },
    },
  },
  {
    name: 'import_project',
    description:
      'Load an existing Kreathief project JSON (with artboards and layers) into the active MCP session for editing, critique, or export.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['project'],
      properties: {
        project: { type: 'object', description: 'Kreathief project JSON object containing artboards array.' },
      },
    },
  },
  {
    name: 'reorder_layers',
    description:
      'Change z-order stacking of a layer (front, back, forward, backward) or pass an explicit ordered list of layerIds.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
        layerId: { type: 'string', description: 'Layer to move when using direction.' },
        direction: { type: 'string', enum: ['front', 'back', 'forward', 'backward'] },
        layerOrder: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional explicit bottom-to-top layer ID order.',
        },
      },
    },
  },
  {
    name: 'align_layers',
    description:
      'Align or vertically stack layers on an artboard cleanly (center-x, center-y, left, right, top, bottom, stack-vertical).',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['alignment'],
      properties: {
        artboardId: { type: 'string' },
        layerIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Target layer IDs (defaults to all visible layers).',
        },
        alignment: {
          type: 'string',
          enum: ['center-x', 'center-y', 'left', 'right', 'top', 'bottom', 'stack-vertical'],
        },
        gap: { type: 'number', description: 'Vertical gap in pixels for stack-vertical (default 24).' },
      },
    },
  },
  {
    name: 'open_in_studio',
    description:
      'Generate a Kreathief Studio handoff package (live editor URL + importable project JSON summary) so the user can open and continue editing this MCP design in Kreathief Studio.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
      },
    },
  },
  {
    name: 'duplicate_layer',
    description:
      'Duplicate an existing layer (on the same artboard or onto another artboard) with optional offsetX, offsetY, and property overrides.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['layerId'],
      properties: {
        artboardId: { type: 'string' },
        layerId: { type: 'string', description: 'Exact layer ID to duplicate.' },
        targetArtboardId: { type: 'string', description: 'Optional destination artboard ID.' },
        offsetX: { type: 'number', description: 'Horizontal offset in pixels (default 24).' },
        offsetY: { type: 'number', description: 'Vertical offset in pixels (default 24).' },
        overrides: { type: 'object', description: 'Optional properties to override on the cloned layer.' },
      },
    },
  },
  {
    name: 'undo',
    description: 'Undo the last mutating MCP operation on the project, restoring the previous artboard snapshot.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'redo',
    description: 'Redo a previously undone MCP operation on the project.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'batch_operations',
    description:
      'Execute up to 15 Kreathief MCP tool calls sequentially in a single round-trip (cuts remote latency 5-10x). Stops early if any step errors unless continueOnError is true.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['operations'],
      properties: {
        operations: {
          type: 'array',
          maxItems: 15,
          items: {
            type: 'object',
            required: ['name'],
            properties: {
              name: { type: 'string', description: 'MCP tool name to invoke.' },
              arguments: { type: 'object', description: 'Tool arguments object.' },
            },
          },
        },
        continueOnError: {
          type: 'boolean',
          description: 'Continue remaining operations if one fails (default false).',
        },
      },
    },
  },
  {
    name: 'extract_design_tokens',
    description:
      'Extract a structured design token system (colors, font families, typography scale, CSS custom properties, and Tailwind theme snippet) from the active Kreathief project for direct use in React/Next.js/CSS codebases.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        artboardId: { type: 'string' },
      },
    },
  },
  {
    name: 'save_to_cloud',
    description:
      'Persist the current MCP project to Kreathief Cloud (requires Authorization: Bearer <supabase-jwt> on /api/mcp, or saves a timestamped snapshot in local stdio mode).',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'load_from_cloud',
    description:
      'Load a saved Kreathief Cloud project by cloudProjectId into the active MCP session (requires Authorization: Bearer <supabase-jwt> on /api/mcp).',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['cloudProjectId'],
      properties: {
        cloudProjectId: { type: 'string', description: 'Kreathief Cloud project ID.' },
      },
    },
  },
  {
    name: 'sync_to_live_canvas',
    description:
      'Push the current MCP project live into an open Kreathief Studio browser tab subscribed to roomCode (get the room code from the MCP button inside Kreathief Studio).',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['roomCode'],
      properties: {
        roomCode: {
          type: 'string',
          description: '6-12 character live room code shown in Kreathief Studio -> MCP -> Live Canvas Sync.',
        },
      },
    },
  },
  {
    name: 'media_designer_generate_poster',
    description:
      'Headless Bot #4 (Media Designer): Generate an editable poster directly from a brief with 3 creative directions (swiss-editorial, bold-streetwear, luxury-minimal) and optional strict Brand Kit DNA lock.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['brief'],
      properties: {
        brief: { type: 'string', description: 'Campaign or poster brief.' },
        direction: {
          type: 'string',
          enum: ['swiss-editorial', 'bold-streetwear', 'luxury-minimal'],
          description: 'Layout aesthetic archetype (default swiss-editorial).',
        },
        brandName: { type: 'string' },
        brandColors: { type: 'array', items: { type: 'string' } },
        headingFont: { type: 'string' },
        bodyFont: { type: 'string' },
        width: { type: 'number' },
        height: { type: 'number' },
      },
    },
  },
  {
    name: 'media_designer_generate_carousel',
    description:
      'Headless Bot #4 (Media Designer): Generate a cohesive 5-10 slide LinkedIn/Instagram carousel deck with locked 72px safe margins, matching typography, and automatic slide numbering.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['topic'],
      properties: {
        topic: { type: 'string', description: 'Carousel topic or hook title.' },
        slideCount: { type: 'number', minimum: 5, maximum: 10 },
        format: { type: 'string', enum: ['linkedin-4-5', 'instagram-4-5', 'square-1-1'] },
        authorHandle: { type: 'string' },
        brandColors: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'media_designer_brand_kit_mockups',
    description:
      'Headless Bot #4 (Media Designer): Produce the 10-Piece Brand Kit mockup blueprint (Hoodie, Tee, Cap, Tote, Shipping Box, Mug, iPhone, Billboard, Card, Sticker) with print DPI preflight metadata.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['brandName'],
      properties: {
        brandName: { type: 'string' },
        logoUrl: { type: 'string' },
        logoWidthPx: { type: 'number' },
        logoHeightPx: { type: 'number' },
        brandColors: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'generate_headline_variants',
    description:
      'Deterministically clone the active or target artboard across 2-12 headline strings, mutating ONLY the primary headline text layer while keeping product photos, shapes, brand colors, and margins 100% locked ($0 image regen).',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['headlines'],
      properties: {
        headlines: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of 2 to 12 distinct headline strings to test.',
        },
        artboardId: { type: 'string', description: 'Optional source artboard ID (defaults to active artboard).' },
        headlineLayerId: {
          type: 'string',
          description: 'Optional exact text layer ID to vary (defaults to the largest headline text layer).',
        },
      },
    },
  },
  {
    name: 'generate_static_ad_batch',
    description:
      'Bot #5 (Creative Designer): Turn 1 product image, headline, and offer price into 12 editable high-ROAS Meta/IG static ad angles across 4:5 Feed, 1:1 Square, and 9:16 Stories with WCAG contrast verification and Meta Ads Manager / Postiz / Mixpost CSV copy.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['brandName', 'productName', 'headline', 'offerPrice'],
      properties: {
        brandName: { type: 'string', description: 'Brand name shown on the ads.' },
        productName: { type: 'string', description: 'Product or offer title.' },
        headline: { type: 'string', description: 'Primary direct-response hook.' },
        offerPrice: { type: 'string', description: 'Offer price (e.g. "$78", "$15/mo", "NGN 45,000").' },
        compareAtPrice: { type: 'string', description: 'Optional regular/anchor price (e.g. "$118").' },
        ctaText: { type: 'string', description: 'Optional CTA label (default "Shop the Drop").' },
        productUrl: { type: 'string', description: 'Destination domain or landing URL.' },
        productImageUrl: { type: 'string', description: 'Optional HTTPS product photo or 3D cutout URL.' },
        benefits: {
          type: 'array',
          items: { type: 'string' },
          description: 'Up to 3 concise benefit bullets used across comparison, feature stack, and bento angles.',
        },
        customerQuote: {
          type: 'string',
          description: 'Optional customer review quote for the 5-star social proof ad.',
        },
        proofStat: { type: 'string', description: 'Optional headline stat (e.g. "4.9/5", "10x", "94%").' },
        styleId: {
          type: 'string',
          enum: AD_BATCH_STYLES.map((s) => s.id),
          description: '1-click visual style preset (default: obsidian-dtc).',
        },
      },
    },
  },
  {
    name: 'export',
    description:
      'Export the active or target Kreathief artboard to standalone SVG, PNG (local stdio with sharp), or Kreathief project JSON.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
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

const MUTATING_HISTORY_TOOLS = new Set([
  'add_layer',
  'update_layers',
  'duplicate_layer',
  'manage_artboards',
  'apply_brand_skin',
  'generate_campaign_pack',
  'generate_headline_variants',
  'generate_static_ad_batch',
  'auto_fix_layout',
  'reorder_layers',
  'align_layers',
]);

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
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], isError: false };
}

function toolError(message: string) {
  return { content: [{ type: 'text', text: JSON.stringify({ error: message }, null, 2) }], isError: true };
}

export async function handleKreathiefMcpRequest(
  req: JsonRpcRequest,
  adapter: McpRuntimeAdapter
): Promise<JsonRpcResponse | null> {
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
          protocolVersion: KREATHIEF_MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
            prompts: { listChanged: false },
          },
          serverInfo: KREATHIEF_MCP_SERVER_INFO,
          instructions:
            'Use list_templates or create_project to start, inspect_canvas before editing, search_3d_cutouts for transparent 3D assets, critique_design + auto_fix_layout to guarantee >= 80/100 shippability, generate_campaign_pack for multi-format output, and export to render SVG/PNG/JSON.',
        },
      };
    }

    if (req.method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }
    if (req.method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: KREATHIEF_MCP_TOOLS } };
    }
    if (req.method === 'prompts/list') {
      return { jsonrpc: '2.0', id, result: { prompts: KREATHIEF_MCP_PROMPTS } };
    }

    if (req.method === 'prompts/get') {
      const pName = String(req.params?.name || '');
      const pArgs = (req.params?.arguments || {}) as Record<string, string>;
      if (pName === 'design_nigerian_church_flyer') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Build a verified Nigerian church flyer in Kreathief.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Create a Nigerian church flyer using create_project(templateId="nigerian-church-sunday"). Update the headline to "${pArgs.theme || 'SUNDAY GLORY SERVICE'}", date/time to "${pArgs.date || 'Sunday 8:00 AM'}", minister to "${pArgs.minister || 'Pastor David'}", venue to "${pArgs.venue || 'Main Auditorium, Lagos'}". Call search_3d_cutouts(query="gold cross bible", category="church") and add one hero 3D cutout, then call critique_design + auto_fix_layout before export(format="svg").`,
                },
              },
            ],
          },
        };
      }
      if (pName === 'design_lagos_club_poster') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Build a Lagos club / Detty December poster.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Create a Lagos nightlife poster using create_project(templateId="lagos-club-detty-december") for "${pArgs.event_name || 'DETTY DECEMBER SHUTDOWN'}" at "${pArgs.venue || 'Victoria Island, Lagos'}". Pidgin allowed: ${pArgs.allow_pidgin || 'false'}. Search 3D cutouts for "dj turntable neon" and place a hero cutout, then run critique_design and export.`,
                },
              },
            ],
          },
        };
      }
      if (pName === 'create_weekly_church_pack') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Generate a full Weekly Church Pack across 3 sizes.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Start from create_project(templateId="nigerian-church-sunday", name="${pArgs.church_name || 'Weekly Church Pack'}"), then call generate_campaign_pack with presets ["church-flyer","instagram-post","whatsapp-status"] and events for "${pArgs.sunday_theme || 'SUNDAY GLORY SERVICE'}" and "${pArgs.vigil_theme || 'NIGHT OF FIRE VIGIL'}". Verify with critique_design.`,
                },
              },
            ],
          },
        };
      }
      if (pName === 'audit_and_polish_design') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Audit, fix, and export the active design.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Call inspect_canvas, then critique_design. If any HARD issues exist or score < 85, call auto_fix_layout and update_layers to polish, then re-verify with critique_design and export.`,
                },
              },
            ],
          },
        };
      }
      const skillPromptMap: Record<string, { description: string; text: string }> = {
        'static-ad-batch': {
          description: 'Generate 12 editable high-ROAS static Meta/IG ad angles from 1 product brief.',
          text: `Call generate_static_ad_batch(brandName="${pArgs.brandName || 'Street Heart'}", productName="${pArgs.productName || '450GSM Acid-Wash Hoodie'}", headline="${pArgs.headline || 'Heavyweight 450GSM cotton engineered to hold its silhouette.'}", offerPrice="${pArgs.offerPrice || '$88'}", styleId="${pArgs.styleId || 'obsidian-dtc'}"). Return the 12 ad angles summary, Meta CSV headlines, and call open_in_studio so all 12 editable artboards open live in Kreathief.`,
        },
        'launch-drop': {
          description: 'Generate a coordinated 6-piece launch drop from one URL or brief.',
          text: `Build a coordinated launch drop for "${pArgs.brandName || 'Kreathief'}" (${pArgs.brief || 'Editable browser design studio with 200 3D mascots and 450GSM mockups'}). Call media_designer_generate_poster, generate_campaign_pack, and media_designer_brand_kit_mockups, audit with critique_design, and return open_in_studio.`,
        },
        'headline-multiplier': {
          description: 'Generate multiple headline-only static ad variants with locked layout.',
          text: `Inspect the active canvas with inspect_canvas. Write ${pArgs.count || '10'} distinct, high-converting headline angles${pArgs.offer ? ` for "${pArgs.offer}"` : ''}, then call generate_headline_variants(headlines=[...]) so ONLY the headline layer changes while product, background, and brand stay untouched. Run critique_design and return open_in_studio.`,
        },
        'ad-resizer': {
          description: 'Resize a static ad cleanly across social placements.',
          text: `Inspect the active canvas with inspect_canvas, then call generate_campaign_pack to adapt the ad cleanly across ${pArgs.placements || 'instagram-post (1:1), church-flyer (4:5), and whatsapp-status (9:16)'}. Verify zero overlaps with critique_design + auto_fix_layout and return open_in_studio.`,
        },
        'ad-localizer': {
          description: 'Localize editable text layers across languages while keeping design locked.',
          text: `Call inspect_canvas to read all text layers. Translate only the text layers into ${pArgs.languages || 'Spanish and French'} while keeping brand terms, layout geometry, and visual hierarchy identical across cloned artboards via manage_artboards + update_layers. Run critique_design and return open_in_studio.`,
        },
        'url-to-ad': {
          description: 'Turn a product/website URL into an editable ad pack.',
          text: `Use product context from "${pArgs.url || 'the provided product URL'}" to call media_designer_generate_poster and generate_campaign_pack across 1:1, 4:5, and 9:16 with strict brand palette matching. Run critique_design + auto_fix_layout and return open_in_studio.`,
        },
        'research-to-ads': {
          description: 'Generate 5 distinct static Meta ad angles from product research.',
          text: `Identify 5 distinct positioning angles (pain point, social proof, comparison, offer urgency, founder story) for "${pArgs.product || 'the product'}". Build an editable base static ad via media_designer_generate_poster, clone into 5 variants with generate_headline_variants, run critique_design, and return open_in_studio.`,
        },
        'customer-voice-ads': {
          description: 'Turn customer reviews into high-converting square social proof ads.',
          text: `Pick the sharpest customer hook from "${pArgs.reviews || 'the attached customer feedback'}" and build a crisp 1:1 social proof ad using media_designer_generate_poster with high-contrast quote typography. Run critique_design + auto_fix_layout and return open_in_studio.`,
        },
        'streetwear-drop': {
          description: 'Build a complete streetwear capsule poster + 450GSM mockup blueprint.',
          text: `Build a Swiss-brutalist launch poster via media_designer_generate_poster for "${pArgs.brand || 'STREET HEART'}" (${pArgs.drop_name || 'DROP 004'}) and produce the 10-piece mockup blueprint via media_designer_brand_kit_mockups (checking 300 DPI print preflight). Run critique_design and return open_in_studio.`,
        },
        'carousel-director': {
          description: 'Generate a cohesive multi-slide editorial carousel.',
          text: `Call media_designer_generate_carousel(topic="${pArgs.topic || 'Why Editable Layered Design Beats Flat AI PNGs'}", slideCount=${Number(pArgs.slides) || 6}, format="linkedin-4-5"). Polish copy per slide via update_layers, verify contrast with critique_design, and return open_in_studio.`,
        },
        'cmyk-preflight': {
          description: 'Run strict print preflight checks before CMYK PDF/X export.',
          text: `Call inspect_canvas and critique_design on the ${pArgs.format || 'active print'} layout. Verify safe-zone margins for 3mm bleed, resolve any hard overlap or contrast errors with auto_fix_layout, and return open_in_studio ready for CMYK PDF/X export.`,
        },
        'buffer-publish': {
          description: 'Design in Kreathief MCP, QA automatically, and prepare assets for Buffer MCP scheduling.',
          text: `Use media_designer_generate_carousel(topic="${pArgs.topic || 'Product Launch Breakdown'}", slideCount=6) to build editable slides, run critique_design + auto_fix_layout, export SVG/PNG outputs, and prepare caption + slide payloads ready for Buffer MCP scheduling across ${pArgs.channels || 'X, Instagram, LinkedIn, and Pinterest'}.`,
        },
      };
      const matchedSkill = skillPromptMap[pName];
      if (matchedSkill) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: matchedSkill.description,
            messages: [{ role: 'user', content: { type: 'text', text: matchedSkill.text } }],
          },
        };
      }
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown prompt: ${pName}` } };
    }

    if (req.method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            { uri: 'kreathief://canvas/current', name: 'Current Kreathief Canvas', mimeType: 'application/json' },
            { uri: 'kreathief://rules/current', name: 'Active Studio Rules (AGENTS.md)', mimeType: 'application/json' },
            { uri: 'kreathief://templates', name: 'Starter Templates Catalog', mimeType: 'application/json' },
            { uri: 'kreathief://catalog/packs', name: 'Kreathief 3D Cutout Packs', mimeType: 'application/json' },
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
          result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(project, null, 2) }] },
        };
      }
      if (uri === 'kreathief://rules/current') {
        const project = await adapter.getProject();
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(project.studioRules || { enabled: false }, null, 2),
              },
            ],
          },
        };
      }
      if (uri === 'kreathief://templates') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(
                  MCP_STARTER_TEMPLATES.map(({ id: tid, name, vertical, preset, description }) => ({
                    id: tid,
                    name,
                    vertical,
                    preset,
                    description,
                  })),
                  null,
                  2
                ),
              },
            ],
          },
        };
      }
      if (uri === 'kreathief://catalog/packs') {
        const packs = adapter.listPacks ? await adapter.listPacks() : [];
        return {
          jsonrpc: '2.0',
          id,
          result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify({ packs }, null, 2) }] },
        };
      }
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${uri}` } };
    }

    if (req.method === 'tools/call') {
      const toolName = String(req.params?.name || '');
      const args = (req.params?.arguments || {}) as Record<string, any>;

      // Automatically capture an undo snapshot before any mutating tool executes
      const originalAdapter = adapter;
      if (MUTATING_HISTORY_TOOLS.has(toolName)) {
        const preProject = await originalAdapter.getProject(args.projectId).catch(() => null);
        if (preProject) {
          const snapshot = {
            activeArtboardId: preProject.activeArtboardId,
            artboards: structuredClone(preProject.artboards),
            label: toolName,
            timestamp: Date.now(),
          };
          adapter = {
            ...originalAdapter,
            saveProject: async (nextProj) => {
              const past = [...(nextProj.historyPast || preProject.historyPast || []), snapshot].slice(-25);
              nextProj.historyPast = past;
              nextProj.historyFuture = [];
              await originalAdapter.saveProject(nextProj);
            },
          };
        }
      }
      const saveProj = (p: McpProjectState) => adapter.saveProject(p);

      if (toolName === 'batch_operations') {
        const ops = Array.isArray(args.operations) ? args.operations.slice(0, 15) : [];
        if (ops.length === 0) {
          return { jsonrpc: '2.0', id, result: toolError('batch_operations requires a non-empty "operations" array.') };
        }
        const continueOnError = Boolean(args.continueOnError);
        const results: Array<{ index: number; name: string; isError: boolean; result: unknown }> = [];
        for (let i = 0; i < ops.length; i++) {
          const op = ops[i];
          const opName = String(op?.name || '');
          if (!opName || opName === 'batch_operations') {
            results.push({
              index: i,
              name: opName,
              isError: true,
              result: { error: 'Invalid or nested batch_operations call.' },
            });
            if (!continueOnError) {
              break;
            }
            continue;
          }
          const subRes = await handleKreathiefMcpRequest(
            {
              jsonrpc: '2.0',
              id: `${id}_${i}`,
              method: 'tools/call',
              params: { name: opName, arguments: op.arguments || {} },
            },
            adapter
          );
          const isErr = Boolean(subRes?.error || (subRes?.result as any)?.isError);
          let parsed: unknown = subRes?.error || subRes?.result;
          try {
            const txt = (subRes?.result as any)?.content?.[0]?.text;
            if (typeof txt === 'string') {
              parsed = JSON.parse(txt);
            }
          } catch {
            // keep raw
          }
          results.push({ index: i, name: opName, isError: isErr, result: parsed });
          if (isErr && !continueOnError) {
            break;
          }
        }
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            executedCount: results.length,
            succeededCount: results.filter((r) => !r.isError).length,
            failedCount: results.filter((r) => r.isError).length,
            results,
          }),
        };
      }

      if (toolName === 'undo') {
        const project = await adapter.getProject(args.projectId);
        const past = [...(project.historyPast || [])];
        if (past.length === 0) {
          return { jsonrpc: '2.0', id, result: toolError('Nothing to undo.') };
        }
        const prev = past.pop()!;
        const future = [
          ...(project.historyFuture || []),
          {
            activeArtboardId: project.activeArtboardId,
            artboards: structuredClone(project.artboards),
            label: prev.label,
            timestamp: Date.now(),
          },
        ].slice(-25);
        project.activeArtboardId = prev.activeArtboardId;
        project.artboards = structuredClone(prev.artboards);
        project.historyPast = past;
        project.historyFuture = future;
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            undoneOperation: prev.label,
            remainingUndoSteps: past.length,
            availableRedoSteps: future.length,
            activeArtboardId: project.activeArtboardId,
          }),
        };
      }

      if (toolName === 'redo') {
        const project = await adapter.getProject(args.projectId);
        const future = [...(project.historyFuture || [])];
        if (future.length === 0) {
          return { jsonrpc: '2.0', id, result: toolError('Nothing to redo.') };
        }
        const next = future.pop()!;
        const past = [
          ...(project.historyPast || []),
          {
            activeArtboardId: project.activeArtboardId,
            artboards: structuredClone(project.artboards),
            label: next.label,
            timestamp: Date.now(),
          },
        ].slice(-25);
        project.activeArtboardId = next.activeArtboardId;
        project.artboards = structuredClone(next.artboards);
        project.historyPast = past;
        project.historyFuture = future;
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            redoneOperation: next.label,
            remainingUndoSteps: past.length,
            availableRedoSteps: future.length,
            activeArtboardId: project.activeArtboardId,
          }),
        };
      }

      if (toolName === 'duplicate_layer') {
        const project = await adapter.getProject(args.projectId);
        const sourceBoard = getTargetArtboard(project, args.artboardId);
        const targetBoard = args.targetArtboardId ? getTargetArtboard(project, args.targetArtboardId) : sourceBoard;
        const sourceLayer = sourceBoard.layers.find((l) => l.id === String(args.layerId));
        if (!sourceLayer) {
          return { jsonrpc: '2.0', id, result: toolError(`Layer not found: ${args.layerId}`) };
        }
        const offsetX = Number(args.offsetX ?? 24);
        const offsetY = Number(args.offsetY ?? 24);
        const safeOverrides = args.overrides && typeof args.overrides === 'object' ? { ...args.overrides } : {};
        delete safeOverrides.id;
        delete safeOverrides.type;
        const cloned: Layer = {
          ...structuredClone(sourceLayer),
          ...safeOverrides,
          id: makeId(sourceLayer.type.slice(0, 3)),
          name: String(safeOverrides.name || `${sourceLayer.name || sourceLayer.type} Copy`),
          x: Number(safeOverrides.x ?? (sourceLayer.x || 0) + offsetX),
          y: Number(safeOverrides.y ?? (sourceLayer.y || 0) + offsetY),
        };
        targetBoard.layers = [...targetBoard.layers, cloned];
        project.updatedAt = Date.now();
        await saveProj(project);
        const violations = collectMcpDesignViolations(targetBoard, {
          focusLayerIds: [cloned.id],
          studioRules: project.studioRules,
        });
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            duplicatedLayerId: cloned.id,
            artboardId: targetBoard.id,
            layerCount: targetBoard.layers.length,
            designLint: {
              hardCount: countHardViolations(violations),
              summary: formatDesignLintFeedback(violations),
              violations,
            },
          }),
        };
      }

      if (toolName === 'list_templates') {
        const vertical = args.vertical ? String(args.vertical).toLowerCase() : null;
        const filtered = MCP_STARTER_TEMPLATES.filter((t) => !vertical || t.vertical === vertical).map((t) => ({
          id: t.id,
          name: t.name,
          vertical: t.vertical,
          preset: t.preset,
          dimensions: FORMAT_PRESETS[t.preset],
          description: t.description,
        }));
        return { jsonrpc: '2.0', id, result: toolOk({ count: filtered.length, templates: filtered }) };
      }

      if (toolName === 'create_project') {
        const tpl = args.templateId ? MCP_STARTER_TEMPLATES.find((t) => t.id === String(args.templateId)) : undefined;
        const presetKey = args.preset || tpl?.preset;
        const preset = presetKey ? FORMAT_PRESETS[String(presetKey)] : undefined;
        const width = Math.max(100, Math.min(6000, Number(args.width || preset?.width || 1080)));
        const height = Math.max(100, Math.min(6000, Number(args.height || preset?.height || 1080)));
        const bg =
          typeof args.backgroundColor === 'string' && args.backgroundColor.trim()
            ? args.backgroundColor.trim()
            : tpl?.backgroundColor || '#0B0D14';
        const name = String(args.name || tpl?.name || preset?.name || 'Untitled Kreathief Design').slice(0, 120);
        const existing = await adapter.getProject().catch(() => null);
        const project = createDefaultMcpProject(name, width, height, bg);
        if (existing?.studioRules) {
          project.studioRules = existing.studioRules;
        }
        if (tpl) {
          project.artboards[0].layers = structuredClone(tpl.layers);
        }
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            projectId: project.id,
            name: project.name,
            templateId: tpl?.id || null,
            activeArtboardId: project.activeArtboardId,
            width,
            height,
            backgroundColor: bg,
            layerCount: project.artboards[0].layers.length,
          }),
        };
      }

      if (toolName === 'set_studio_rules') {
        const project = await adapter.getProject(args.projectId);
        const prev = project.studioRules || {
          enabled: true,
          brandVoice: 'balanced',
          allowPidgin: false,
          forbiddenWords: [],
          forbiddenColors: [],
          preferredFonts: [],
          customMarkdown: '',
        };
        project.studioRules = {
          enabled: args.enabled !== undefined ? Boolean(args.enabled) : prev.enabled,
          brandVoice: typeof args.brandVoice === 'string' ? args.brandVoice : prev.brandVoice,
          allowPidgin: args.allowPidgin !== undefined ? Boolean(args.allowPidgin) : prev.allowPidgin,
          forbiddenWords: Array.isArray(args.forbiddenWords) ? args.forbiddenWords.map(String) : prev.forbiddenWords,
          forbiddenColors: Array.isArray(args.forbiddenColors)
            ? args.forbiddenColors.map((c: any) => String(c).toUpperCase())
            : prev.forbiddenColors,
          preferredFonts: Array.isArray(args.preferredFonts) ? args.preferredFonts.map(String) : prev.preferredFonts,
          customMarkdown: typeof args.customMarkdown === 'string' ? args.customMarkdown : prev.customMarkdown,
        };
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return { jsonrpc: '2.0', id, result: toolOk({ studioRules: project.studioRules }) };
      }

      if (toolName === 'inspect_canvas') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const includeLint = args.includeLint !== false;
        const violations = includeLint ? collectMcpDesignViolations(board, { studioRules: project.studioRules }) : [];
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            projectId: project.id,
            projectName: project.name,
            artboards: project.artboards.map((a) => ({
              id: a.id,
              name: a.name,
              width: a.width,
              height: a.height,
              layerCount: a.layers.length,
              active: a.id === project.activeArtboardId,
            })),
            studioRules: project.studioRules || null,
            artboard: {
              id: board.id,
              name: board.name,
              width: board.width,
              height: board.height,
              backgroundColor: board.backgroundColor,
              layerCount: board.layers.length,
              layers: board.layers,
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
            fontFamily: String(args.fontFamily || project.studioRules?.preferredFonts?.[0] || 'Montserrat'),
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
            type: layerType,
            color: String(args.color || '#FFD700'),
            cornerRadius: Number(args.cornerRadius || 0),
          } as ShapeLayer;
        }

        board.layers = [...board.layers, newLayer];
        project.updatedAt = Date.now();
        await adapter.saveProject(project);

        const violations = collectMcpDesignViolations(board, {
          focusLayerIds: [layerId],
          studioRules: project.studioRules,
        });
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
            ? collectMcpDesignViolations(board, {
                ...(touchedIds.size > 0 && !args.backgroundColor ? { focusLayerIds: touchedIds } : {}),
                studioRules: project.studioRules,
              })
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

      if (toolName === 'manage_artboards') {
        const project = await adapter.getProject(args.projectId);
        const action = String(args.action || '');
        const current = getTargetArtboard(project, args.artboardId);

        if (action === 'add') {
          const preset = args.preset ? FORMAT_PRESETS[String(args.preset)] : undefined;
          const w = Math.max(100, Math.min(6000, Number(args.width || preset?.width || 1080)));
          const h = Math.max(100, Math.min(6000, Number(args.height || preset?.height || 1080)));
          const maxRight = Math.max(0, ...project.artboards.map((a) => (a.x || 0) + (a.width || 1080)));
          const created: Artboard = {
            id: makeId('ab'),
            name: String(args.name || preset?.name || `Page ${project.artboards.length + 1}`),
            x: maxRight + 100,
            y: 0,
            width: w,
            height: h,
            backgroundColor: args.backgroundColor || '#0B0D14',
            layers: [],
          };
          project.artboards.push(created);
          project.activeArtboardId = created.id;
          project.updatedAt = Date.now();
          await adapter.saveProject(project);
          return {
            jsonrpc: '2.0',
            id,
            result: toolOk({ action, artboardId: created.id, totalArtboards: project.artboards.length }),
          };
        }

        if (action === 'duplicate') {
          const maxRight = Math.max(0, ...project.artboards.map((a) => (a.x || 0) + (a.width || 1080)));
          const dup = scaleArtboardToSize(
            current,
            current.width,
            current.height,
            String(args.name || `${current.name} Copy`),
            maxRight + 100
          );
          project.artboards.push(dup);
          project.activeArtboardId = dup.id;
          project.updatedAt = Date.now();
          await adapter.saveProject(project);
          return {
            jsonrpc: '2.0',
            id,
            result: toolOk({ action, artboardId: dup.id, totalArtboards: project.artboards.length }),
          };
        }

        if (action === 'switch') {
          const target = project.artboards.find((a) => a.id === args.artboardId);
          if (!target) {
            return { jsonrpc: '2.0', id, result: toolError(`Artboard not found: ${args.artboardId}`) };
          }
          project.activeArtboardId = target.id;
          await adapter.saveProject(project);
          return { jsonrpc: '2.0', id, result: toolOk({ action, activeArtboardId: target.id }) };
        }

        if (action === 'resize') {
          const preset = args.preset ? FORMAT_PRESETS[String(args.preset)] : undefined;
          const w = Math.max(100, Math.min(6000, Number(args.width || preset?.width || current.width)));
          const h = Math.max(100, Math.min(6000, Number(args.height || preset?.height || current.height)));
          const resized = scaleArtboardToSize(current, w, h, args.name || current.name, current.x);
          resized.id = current.id;
          project.artboards = project.artboards.map((a) => (a.id === current.id ? resized : a));
          project.updatedAt = Date.now();
          await adapter.saveProject(project);
          return { jsonrpc: '2.0', id, result: toolOk({ action, artboardId: current.id, width: w, height: h }) };
        }

        if (action === 'delete') {
          if (project.artboards.length <= 1) {
            return { jsonrpc: '2.0', id, result: toolError('Cannot delete the only remaining artboard.') };
          }
          project.artboards = project.artboards.filter((a) => a.id !== current.id);
          if (project.activeArtboardId === current.id) {
            project.activeArtboardId = project.artboards[0].id;
          }
          project.updatedAt = Date.now();
          await adapter.saveProject(project);
          return {
            jsonrpc: '2.0',
            id,
            result: toolOk({ action, deletedArtboardId: current.id, activeArtboardId: project.activeArtboardId }),
          };
        }

        return { jsonrpc: '2.0', id, result: toolError(`Unsupported manage_artboards action: ${action}`) };
      }

      if (toolName === 'apply_brand_skin') {
        const project = await adapter.getProject(args.projectId);
        const targets = args.applyToAllArtboards ? project.artboards : [getTargetArtboard(project, args.artboardId)];
        for (const board of targets) {
          if (args.backgroundColor) {
            board.backgroundColor = String(args.backgroundColor);
          }
          const textIds = board.layers
            .filter((l): l is TextLayer => l.type === 'text')
            .sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24))
            .map((l) => l.id);
          const heroId = textIds[0];
          board.layers = board.layers.map((l) => {
            if (l.type === 'text') {
              const tl = { ...(l as TextLayer) };
              const isHero = tl.id === heroId;
              if (isHero && args.headlineColor) {
                tl.color = String(args.headlineColor);
              }
              if (!isHero && args.bodyColor) {
                tl.color = String(args.bodyColor);
              }
              if (isHero && args.headingFont) {
                tl.fontFamily = String(args.headingFont);
              }
              if (!isHero && args.bodyFont) {
                tl.fontFamily = String(args.bodyFont);
              }
              return tl;
            }
            if ((l.type === 'rectangle' || l.type === 'circle') && args.accentColor) {
              return { ...l, color: String(args.accentColor) };
            }
            return l;
          });
        }
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        const board = getTargetArtboard(project, args.artboardId);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            skinnedCount: targets.length,
            critique: scoreMcpArtboard(board, project.studioRules),
          }),
        };
      }

      if (toolName === 'generate_campaign_pack') {
        const project = await adapter.getProject(args.projectId);
        const source = getTargetArtboard(project, args.sourceArtboardId);
        const presetKeys: string[] =
          Array.isArray(args.presets) && args.presets.length > 0
            ? args.presets.filter((k: string) => Boolean(FORMAT_PRESETS[k]))
            : ['church-flyer', 'instagram-post', 'whatsapp-status'];
        const events: Array<{ title: string; subtitle?: string; date?: string; venue?: string }> =
          Array.isArray(args.events) && args.events.length > 0 ? args.events : [{ title: source.name || 'Campaign' }];

        let cursorX = Math.max(0, ...project.artboards.map((a) => (a.x || 0) + (a.width || 1080))) + 100;
        const createdReports: Array<{
          artboardId: string;
          name: string;
          width: number;
          height: number;
          score: number;
        }> = [];

        for (const ev of events) {
          for (const pk of presetKeys) {
            const spec = FORMAT_PRESETS[pk];
            const label = `${ev.title} (${spec.name})`;
            const scaled = scaleArtboardToSize(source, spec.width, spec.height, label, cursorX);
            if (Array.isArray(args.events) && args.events.length > 0) {
              const texts = scaled.layers
                .filter((l): l is TextLayer => l.type === 'text')
                .sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24));
              if (texts[0]) {
                texts[0].text = ev.title;
              }
              if (texts[1] && (ev.subtitle || ev.date)) {
                texts[1].text = ev.subtitle || ev.date || texts[1].text;
              }
              if (texts[texts.length - 1] && (ev.venue || ev.date)) {
                texts[texts.length - 1].text =
                  [ev.date, ev.venue].filter(Boolean).join(' • ') || texts[texts.length - 1].text;
              }
            }
            project.artboards.push(scaled);
            const grade = scoreMcpArtboard(scaled, project.studioRules);
            createdReports.push({
              artboardId: scaled.id,
              name: scaled.name,
              width: spec.width,
              height: spec.height,
              score: grade.overallScore,
            });
            cursorX += spec.width + 100;
          }
        }

        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        const avgScore =
          createdReports.length > 0
            ? Math.round(createdReports.reduce((a, b) => a + b.score, 0) / createdReports.length)
            : 0;
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            generatedCount: createdReports.length,
            averageScore: avgScore,
            artboards: createdReports,
          }),
        };
      }

      if (toolName === 'critique_design') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({ artboardId: board.id, ...scoreMcpArtboard(board, project.studioRules) }),
        };
      }

      if (toolName === 'auto_fix_layout') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const fixed = autoFixBoardLayout(board, project.studioRules);
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            artboardId: board.id,
            ...fixed,
            postFixCritique: scoreMcpArtboard(board, project.studioRules),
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
          result: toolOk({ query, category: category || null, count: items.length, items }),
        };
      }

      if (toolName === 'import_project') {
        const incoming = args.project;
        if (
          !incoming ||
          typeof incoming !== 'object' ||
          !Array.isArray(incoming.artboards) ||
          incoming.artboards.length === 0
        ) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError('import_project requires a "project" object with a non-empty "artboards" array.'),
          };
        }
        const normalized: McpProjectState = {
          id: String(incoming.id || makeId('proj')),
          name: String(incoming.name || 'Imported Kreathief Project').slice(0, 120),
          activeArtboardId: String(incoming.activeArtboardId || incoming.artboards[0].id),
          artboards: structuredClone(incoming.artboards),
          studioRules: incoming.studioRules,
          updatedAt: Date.now(),
        };
        await adapter.saveProject(normalized);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            projectId: normalized.id,
            name: normalized.name,
            artboardCount: normalized.artboards.length,
            activeArtboardId: normalized.activeArtboardId,
          }),
        };
      }

      if (toolName === 'reorder_layers') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        if (Array.isArray(args.layerOrder) && args.layerOrder.length > 0) {
          const byId = new Map(board.layers.map((l) => [l.id, l]));
          const ordered: Layer[] = [];
          const seen = new Set<string>();
          for (const lid of args.layerOrder.map(String)) {
            const found = byId.get(lid);
            if (found && !seen.has(lid)) {
              ordered.push(found);
              seen.add(lid);
            }
          }
          for (const l of board.layers) {
            if (!seen.has(l.id)) {
              ordered.push(l);
            }
          }
          board.layers = ordered;
        } else if (args.layerId && args.direction) {
          const idx = board.layers.findIndex((l) => l.id === String(args.layerId));
          if (idx < 0) {
            return { jsonrpc: '2.0', id, result: toolError(`Layer not found: ${args.layerId}`) };
          }
          const layers = [...board.layers];
          const [item] = layers.splice(idx, 1);
          if (args.direction === 'front') {
            layers.push(item);
          } else if (args.direction === 'back') {
            layers.unshift(item);
          } else if (args.direction === 'forward') {
            layers.splice(Math.min(layers.length, idx + 1), 0, item);
          } else if (args.direction === 'backward') {
            layers.splice(Math.max(0, idx - 1), 0, item);
          }
          board.layers = layers;
        } else {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError('reorder_layers requires either (layerId + direction) or layerOrder.'),
          };
        }
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({ artboardId: board.id, layerOrder: board.layers.map((l) => l.id) }),
        };
      }

      if (toolName === 'align_layers') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const safe = computeSafeZone(board.width || 1080, board.height || 1080);
        const targetIds =
          Array.isArray(args.layerIds) && args.layerIds.length > 0 ? new Set(args.layerIds.map(String)) : null;
        const targets = board.layers.filter((l) => l.visible !== false && (!targetIds || targetIds.has(l.id)));
        const alignment = String(args.alignment || '');
        const gap = Math.max(0, Number(args.gap ?? 24));

        if (alignment === 'stack-vertical') {
          const sorted = [...targets].sort((a, b) => a.y - b.y);
          let cursorY = Math.max(safe.top, sorted[0]?.y ?? safe.top);
          for (const l of sorted) {
            l.y = Math.min(safe.bottom - l.height, cursorY);
            cursorY = l.y + l.height + gap;
          }
        } else {
          for (const l of targets) {
            if (alignment === 'center-x') {
              l.x = Math.round(((board.width || 1080) - l.width) / 2);
            } else if (alignment === 'center-y') {
              l.y = Math.round(((board.height || 1080) - l.height) / 2);
            } else if (alignment === 'left') {
              l.x = safe.left;
            } else if (alignment === 'right') {
              l.x = Math.max(safe.left, safe.right - l.width);
            } else if (alignment === 'top') {
              l.y = safe.top;
            } else if (alignment === 'bottom') {
              l.y = Math.max(safe.top, safe.bottom - l.height);
            }
          }
        }

        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            artboardId: board.id,
            alignment,
            alignedCount: targets.length,
            critique: scoreMcpArtboard(board, project.studioRules),
          }),
        };
      }

      if (toolName === 'open_in_studio') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        let deepLinkUrl = 'https://www.kreathief.com/editor';
        let deepLinkIncluded = false;
        try {
          const serialized = JSON.stringify(project);
          const encoded =
            typeof Buffer !== 'undefined'
              ? Buffer.from(serialized, 'utf8').toString('base64url')
              : btoa(unescape(encodeURIComponent(serialized)))
                  .replace(/\+/g, '-')
                  .replace(/\//g, '_')
                  .replace(/=+$/g, '');
          if (encoded.length <= 14000) {
            deepLinkUrl = `https://www.kreathief.com/editor?mcpProject=${encoded}`;
            deepLinkIncluded = true;
          }
        } catch {
          // Fallback to base Studio URL if encoding fails
        }
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            studioUrl: deepLinkUrl,
            deepLinkIncluded,
            projectId: project.id,
            projectName: project.name,
            activeArtboardId: board.id,
            artboardCount: project.artboards.length,
            handoffInstructions: deepLinkIncluded
              ? 'Open studioUrl in your browser to load this exact MCP project straight onto the Kreathief Studio canvas in 1 click.'
              : 'Project is large for a URL deep-link. Save the exported JSON (via export(format="json")) as a .kreathief.json file and open it in Kreathief Studio at https://www.kreathief.com/editor via File -> Import Project.',
            projectJson: project,
          }),
        };
      }

      if (toolName === 'extract_design_tokens') {
        const project = await adapter.getProject(args.projectId);
        const board = getTargetArtboard(project, args.artboardId);
        const bgHex = extractPrimaryBgHex(board.backgroundColor);
        const colorSet = new Set<string>([bgHex.toUpperCase()]);
        const fontSet = new Set<string>();
        const fontSizes = new Set<number>();

        for (const l of board.layers || []) {
          if (l.visible === false) {
            continue;
          }
          if ((l as any).color && /^#[0-9a-f]{3,6}$/i.test(String((l as any).color))) {
            colorSet.add(String((l as any).color).toUpperCase());
          }
          if (l.type === 'text') {
            const tl = l as TextLayer;
            if (tl.fontFamily) {
              fontSet.add(tl.fontFamily.split(',')[0].replace(/['"]/g, '').trim());
            }
            if (tl.fontSize) {
              fontSizes.add(Math.round(tl.fontSize));
            }
          }
        }

        const colors = Array.from(colorSet);
        const fonts = Array.from(fontSet);
        const typographyScale = Array.from(fontSizes).sort((a, b) => b - a);
        const cssVariables = [
          ':root {',
          `  --kt-bg: ${bgHex};`,
          ...colors.slice(1).map((c, i) => `  --kt-color-${i + 1}: ${c};`),
          ...(fonts[0] ? [`  --kt-font-heading: "${fonts[0]}", sans-serif;`] : []),
          ...(fonts[1] ? [`  --kt-font-body: "${fonts[1]}", sans-serif;`] : []),
          '}',
        ].join('\n');

        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            projectName: project.name,
            artboardId: board.id,
            dimensions: { width: board.width, height: board.height },
            colors,
            fonts,
            typographyScalePx: typographyScale,
            cssVariables,
          }),
        };
      }

      if (toolName === 'save_to_cloud') {
        const project = await adapter.getProject(args.projectId);
        if (!adapter.saveProjectToCloud) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError(
              'Cloud save is not authenticated on this session. Pass "Authorization: Bearer <supabase-jwt>" header to /api/mcp, or use export(format="json") in local stdio mode.'
            ),
          };
        }
        const saved = await adapter.saveProjectToCloud(project);
        return { jsonrpc: '2.0', id, result: toolOk({ ...saved, projectName: project.name }) };
      }

      if (toolName === 'load_from_cloud') {
        const cloudProjectId = String(args.cloudProjectId || '').trim();
        if (!cloudProjectId) {
          return { jsonrpc: '2.0', id, result: toolError('load_from_cloud requires "cloudProjectId".') };
        }
        if (!adapter.loadProjectFromCloud) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError(
              'Cloud load requires authentication. Pass "Authorization: Bearer <supabase-jwt>" header to /api/mcp.'
            ),
          };
        }
        const loaded = await adapter.loadProjectFromCloud(cloudProjectId);
        if (!loaded) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError(`Cloud project not found or not accessible: ${cloudProjectId}`),
          };
        }
        await adapter.saveProject(loaded);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            projectId: loaded.id,
            name: loaded.name,
            artboardCount: loaded.artboards.length,
            activeArtboardId: loaded.activeArtboardId,
          }),
        };
      }

      if (toolName === 'sync_to_live_canvas') {
        const roomCode = String(args.roomCode || '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '')
          .slice(0, 24);
        if (roomCode.length < 4) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError('sync_to_live_canvas requires a valid "roomCode" (at least 4 characters).'),
          };
        }
        const project = await adapter.getProject(args.projectId);
        if (!adapter.broadcastToLiveCanvas) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError('Live canvas broadcast is not configured on this MCP transport.'),
          };
        }
        const broadcast = await adapter.broadcastToLiveCanvas(roomCode, project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            roomCode,
            ...broadcast,
            artboardCount: project.artboards.length,
            activeArtboardId: project.activeArtboardId,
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
                { type: 'image', data: base64, mimeType: 'image/png' },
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

      if (toolName === 'media_designer_generate_poster') {
        const project = await adapter.getProject(args.projectId);
        const brief = String(args.brief || 'Modern Studio Launch 2027').trim();
        const direction = String(args.direction || 'swiss-editorial') as
          | 'swiss-editorial'
          | 'bold-streetwear'
          | 'luxury-minimal';
        const width = Math.max(400, Math.min(2400, Number(args.width) || 1080));
        const height = Math.max(400, Math.min(2400, Number(args.height) || 1350));
        const brandColors = Array.isArray(args.brandColors)
          ? args.brandColors.map((c: unknown) => String(c)).filter((c: string) => /^#[0-9a-fA-F]{6}$/.test(c))
          : [];
        const bg = brandColors[0] || (direction === 'swiss-editorial' ? '#F4F1EA' : '#0B0B0F');
        const accent = brandColors[1] || (direction === 'swiss-editorial' ? '#E04F33' : '#F59E0B');
        const ink = direction === 'swiss-editorial' && !brandColors[0] ? '#121214' : '#FAFAFA';
        const headingFont = String(args.headingFont || (direction === 'bold-streetwear' ? 'Syne' : 'Playfair Display'));
        const bodyFont = String(args.bodyFont || 'Inter');
        const words = brief.split(/\s+/).filter(Boolean);
        const headline = words.slice(0, Math.min(5, words.length)).join(' ').toUpperCase();
        const subhead = words.slice(5, 18).join(' ') || 'Editable poster generated via Kreathief Media Designer API.';
        const ts = Date.now().toString(36);
        const boardId = `mcp-poster-${ts}`;
        const board: Artboard = {
          id: boardId,
          name: `${String(args.brandName || 'Poster')} (${direction})`,
          x: 0,
          y: 0,
          width,
          height,
          backgroundColor: bg,
          layers: [
            {
              id: `bg-${ts}`,
              type: 'rectangle',
              name: 'Background',
              x: 0,
              y: 0,
              width,
              height,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              color: bg,
            },
            {
              id: `rule-${ts}`,
              type: 'rectangle',
              name: 'Top Structural Rule',
              x: 72,
              y: 108,
              width: width - 144,
              height: 3,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              color: accent,
            },
            {
              id: `h1-${ts}`,
              type: 'text',
              name: 'Hero Headline',
              text: headline,
              x: 72,
              y: 152,
              width: width - 144,
              height: 220,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              fontSize: 84,
              fontFamily: headingFont,
              fontWeight: '700',
              color: ink,
              lineHeight: 1.05,
              textAlign: direction === 'luxury-minimal' ? 'center' : 'left',
            },
            {
              id: `sub-${ts}`,
              type: 'text',
              name: 'Subhead Copy',
              text: subhead,
              x: 72,
              y: height - 200,
              width: width - 144,
              height: 100,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              fontSize: 28,
              fontFamily: bodyFont,
              fontWeight: '500',
              color: ink,
              lineHeight: 1.35,
              textAlign: direction === 'luxury-minimal' ? 'center' : 'left',
            },
          ],
        };
        project.artboards = [board];
        project.activeArtboardId = boardId;
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        const svg = renderArtboardToSvg(board);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            botRole: 'Bot #4: Media Designer',
            direction,
            artboardId: boardId,
            layerCount: board.layers.length,
            svg,
            artboard: board,
          }),
        };
      }

      if (toolName === 'media_designer_generate_carousel') {
        const project = await adapter.getProject(args.projectId);
        const topic = String(args.topic || 'Visual Design Playbook').trim();
        const slideCount = Math.max(5, Math.min(10, Math.round(Number(args.slideCount) || 7)));
        const format = String(args.format || 'linkedin-4-5');
        const width = 1080;
        const height = format === 'square-1-1' ? 1080 : 1350;
        const brandColors = Array.isArray(args.brandColors)
          ? args.brandColors.map((c: unknown) => String(c)).filter((c: string) => /^#[0-9a-fA-F]{6}$/.test(c))
          : [];
        const bg = brandColors[0] || '#0E0F14';
        const accent = brandColors[1] || '#F59E0B';
        const handle = String(args.authorHandle || '@KREATHIEF').toUpperCase();
        const ts = Date.now().toString(36);
        const slides: Artboard[] = Array.from({ length: slideCount }, (_, idx) => {
          const num = `${String(idx + 1).padStart(2, '0')} / ${String(slideCount).padStart(2, '0')}`;
          const slideTitle =
            idx === 0
              ? topic.toUpperCase()
              : idx === slideCount - 1
                ? 'SAVE & SHARE THIS DECK'
                : `INSIGHT ${String(idx).padStart(2, '0')} · ${topic}`;
          return {
            id: `mcp-slide-${idx + 1}-${ts}`,
            name: `Slide ${String(idx + 1).padStart(2, '0')}`,
            x: idx * (width + 80),
            y: 0,
            width,
            height,
            backgroundColor: bg,
            layers: [
              {
                id: `sbg-${idx}-${ts}`,
                type: 'rectangle',
                name: 'Slide Background',
                x: 0,
                y: 0,
                width,
                height,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
                color: bg,
              },
              {
                id: `shdr-${idx}-${ts}`,
                type: 'text',
                name: 'Header Handle',
                text: handle,
                x: 72,
                y: 58,
                width: 520,
                height: 30,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
                fontSize: 18,
                fontFamily: 'Inter',
                fontWeight: '700',
                color: accent,
              },
              {
                id: `snum-${idx}-${ts}`,
                type: 'text',
                name: 'Slide Number',
                text: num,
                x: width - 232,
                y: 58,
                width: 160,
                height: 30,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
                fontSize: 18,
                fontFamily: 'Inter',
                fontWeight: '700',
                color: '#FAFAFA',
                textAlign: 'right',
              },
              {
                id: `sh1-${idx}-${ts}`,
                type: 'text',
                name: 'Slide Headline',
                text: slideTitle,
                x: 72,
                y: 240,
                width: width - 144,
                height: 260,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
                fontSize: idx === 0 ? 74 : 58,
                fontFamily: 'Playfair Display',
                fontWeight: '700',
                color: '#FAFAFA',
                lineHeight: 1.1,
              },
            ],
          };
        });
        project.artboards = slides;
        project.activeArtboardId = slides[0].id;
        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            botRole: 'Bot #4: Media Designer',
            topic,
            slideCount: slides.length,
            safeMarginPx: 72,
            format,
            artboardIds: slides.map((s) => s.id),
          }),
        };
      }

      if (toolName === 'generate_headline_variants') {
        const rawHeadlines = Array.isArray(args.headlines)
          ? args.headlines.map((h: unknown) => String(h || '').trim()).filter(Boolean)
          : [];
        if (rawHeadlines.length === 0) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError('Provide at least 1 non-empty headline string in "headlines".'),
          };
        }
        const headlines = rawHeadlines.slice(0, 12);
        const project = await adapter.getProject(args.projectId);
        const sourceBoard = getTargetArtboard(project, args.artboardId);
        const textLayers = (sourceBoard.layers || []).filter((l) => l.type === 'text') as TextLayer[];
        const targetHeadline =
          (args.headlineLayerId ? textLayers.find((l) => l.id === args.headlineLayerId) : null) ||
          textLayers.slice().sort((a, b) => {
            const aBoost = /headline|title|hero/i.test(a.name || '') ? 1000 : 0;
            const bBoost = /headline|title|hero/i.test(b.name || '') ? 1000 : 0;
            return b.fontSize + bBoost - (a.fontSize + aBoost);
          })[0];

        if (!targetHeadline) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError('Source artboard has no text layer to vary. Add a headline layer first.'),
          };
        }

        const ts = Date.now().toString(36);
        const baseX = Math.max(0, ...project.artboards.map((a) => (a.x || 0) + (a.width || 1080) + 80));
        const createdVariants: Array<{ artboardId: string; name: string; headline: string }> = [];

        headlines.forEach((headlineText, idx) => {
          const variantBoardId = `hv-${idx + 1}-${ts}`;
          const clonedLayers: Layer[] = (sourceBoard.layers || []).map((layer) => {
            const cloned = structuredClone(layer);
            cloned.id = `${layer.id}_v${idx + 1}_${ts}`;
            if (layer.id === targetHeadline.id && cloned.type === 'text') {
              (cloned as TextLayer).text = headlineText;
            }
            return cloned;
          });
          const variantBoard: Artboard = {
            id: variantBoardId,
            name: `${sourceBoard.name} — Variant ${idx + 1}`,
            x: baseX + idx * ((sourceBoard.width || 1080) + 80),
            y: sourceBoard.y || 0,
            width: sourceBoard.width || 1080,
            height: sourceBoard.height || 1080,
            backgroundColor: sourceBoard.backgroundColor,
            layers: clonedLayers,
          };
          project.artboards.push(variantBoard);
          createdVariants.push({ artboardId: variantBoardId, name: variantBoard.name, headline: headlineText });
        });

        project.updatedAt = Date.now();
        await adapter.saveProject(project);
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            sourceArtboardId: sourceBoard.id,
            headlineLayerName: targetHeadline.name,
            variantCount: createdVariants.length,
            lockedNonHeadlineLayers: Math.max(0, (sourceBoard.layers || []).length - 1),
            imageGenerationCostUsd: 0,
            variants: createdVariants,
          }),
        };
      }

      if (toolName === 'generate_static_ad_batch') {
        const brandName = String(args.brandName || '').trim();
        const productName = String(args.productName || '').trim();
        const headline = String(args.headline || '').trim();
        const offerPrice = String(args.offerPrice || '').trim();
        if (!brandName || !productName || !headline || !offerPrice) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolError('brandName, productName, headline, and offerPrice are all required.'),
          };
        }
        const styleId = (
          AD_BATCH_STYLES.some((s) => s.id === args.styleId) ? args.styleId : 'obsidian-dtc'
        ) as AdBatchStyleId;
        const batch = generateStaticAdBatch({
          brandName,
          productName,
          headline,
          offerPrice,
          compareAtPrice: args.compareAtPrice ? String(args.compareAtPrice) : undefined,
          ctaText: args.ctaText ? String(args.ctaText) : undefined,
          productUrl: args.productUrl ? String(args.productUrl) : undefined,
          productImageUrl: args.productImageUrl ? String(args.productImageUrl) : undefined,
          benefits: Array.isArray(args.benefits) ? args.benefits.map((b: unknown) => String(b || '')) : undefined,
          customerQuote: args.customerQuote ? String(args.customerQuote) : undefined,
          proofStat: args.proofStat ? String(args.proofStat) : undefined,
          styleId,
        });

        const project = await adapter.getProject(args.projectId);
        let cursorX = 0;
        const placedBoards: Artboard[] = batch.ads.map((ad) => {
          const positioned: Artboard = {
            id: ad.artboard.id,
            name: `${String(ad.index).padStart(2, '0')} ${ad.title}`,
            x: cursorX,
            y: 0,
            width: ad.artboard.width,
            height: ad.artboard.height,
            backgroundColor: ad.artboard.backgroundColor || batch.palette.bg,
            layers: (ad.artboard.layers || []).map((l) => ({
              ...l,
              name: l.name || 'Layer',
            })) as unknown as Layer[],
          };
          cursorX += ad.width + 120;
          return positioned;
        });
        project.name = `${batch.brief.brandName} — 12 Static Ads`;
        project.artboards = placedBoards;
        project.activeArtboardId = placedBoards[0].id;
        project.updatedAt = Date.now();
        await adapter.saveProject(project);

        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            botRole: 'Bot #5: Creative Designer (Static Ad Batch Studio)',
            batchId: batch.id,
            styleId: batch.styleId,
            adCount: batch.ads.length,
            minContrastRatio: batch.minContrastRatio,
            imageGenerationCostUsd: 0,
            ads: batch.ads.map((a) => ({
              id: a.id,
              artboardId: a.artboard.id,
              title: a.title,
              framework: a.framework,
              placement: a.placement,
              aspectLabel: a.aspectLabel,
              dimensions: `${a.width}x${a.height}`,
              adHeadline: a.adHeadline,
              primaryText: a.primaryText,
              ctaLabel: a.ctaLabel,
            })),
            metaAdsCsv: batch.csvContent,
            nextStep: 'Call open_in_studio to edit all 12 artboards live or download the ZIP + CSV pack in Kreathief.',
          }),
        };
      }

      if (toolName === 'media_designer_brand_kit_mockups') {
        const brandName = String(args.brandName || 'Brand').trim();
        const logoWidthPx = Number(args.logoWidthPx) || 3600;
        const dpiAt11In = Math.round(logoWidthPx / 11.2);
        const items = [
          'streetwear_hoodie_flatlay',
          'boxy_tee_flatlay',
          'vintage_dad_cap_charcoal',
          'totebag',
          'shipping_box',
          'mug',
          'clay_iphone16_front',
          'billboard',
          'obsidian_business_card',
          'diecut_vinyl_sticker',
        ];
        return {
          jsonrpc: '2.0',
          id,
          result: toolOk({
            botRole: 'Bot #4: Media Designer',
            brandName,
            logoUrl: args.logoUrl || null,
            pieceCount: items.length,
            mockupIds: items,
            printPreflight: {
              effectiveDpi: dpiAt11In,
              status: dpiAt11In >= 300 ? 'pass' : dpiAt11In >= 150 ? 'caution' : 'fail',
            },
          }),
        };
      }

      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${toolName}` } };
    }

    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported MCP method: ${req.method}` } };
  } catch (err: any) {
    return { jsonrpc: '2.0', id, error: { code: -32603, message: err?.message || 'Internal MCP server error' } };
  }
}
