import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, Layer, ShapeLayer, TextLayer } from '../types';
import { getHexContrastRatio } from '../lib/utils';

/**
 * Autonomous Brief / Post -> Multi-Scene Motion Graphics Film Generator
 * Deterministic, zero-AI-credit engine enabling Kreathief to execute the full
 * creative-direction pipeline on its own:
 *   1. Narrative structuring (Hook -> Pain/Stat -> Solution/Stack -> Brand Signature)
 *   2. Semantic editorial palette + font trio assignment
 *   3. Structured editable vector/typography layouts (brand mark, crop marks, cards, CTA)
 *   4. Staggered cubic-Bezier motion choreography, camera rigs & transitions
 *   5. Automated pre-export QC (duration, valid cameras, margins, WCAG contrast)
 */

export type MotionCampaignPaletteId =
  | 'obsidian-emerald'
  | 'editorial-paper'
  | 'cobalt-layers'
  | 'matte-cmyk'
  | 'swiss-void';

export type MotionCampaignAspectId = '4:5' | '16:9' | '9:16' | '1:1';

export interface MotionCampaignPalette {
  id: MotionCampaignPaletteId;
  label: string;
  bg: string;
  bgAlt: string;
  surface: string;
  border: string;
  fg: string;
  muted: string;
  accent: string;
  accentContrast: string;
  alert: string;
  cropMarks?: boolean;
}

export const MOTION_CAMPAIGN_PALETTES: MotionCampaignPalette[] = [
  {
    id: 'obsidian-emerald',
    label: 'Obsidian',
    bg: '#09090B',
    bgAlt: '#07110D',
    surface: '#131317',
    border: '#2A2A32',
    fg: '#F5F5F2',
    muted: '#8A8A94',
    accent: '#10B981',
    accentContrast: '#04120C',
    alert: '#F59E0B',
  },
  {
    id: 'editorial-paper',
    label: 'Paper',
    bg: '#F6F4EF',
    bgAlt: '#111113',
    surface: '#FFFFFF',
    border: '#D6D3CB',
    fg: '#111113',
    muted: '#6E6D68',
    accent: '#047857',
    accentContrast: '#FFFFFF',
    alert: '#DC2626',
  },
  {
    id: 'cobalt-layers',
    label: 'Cobalt',
    bg: '#0B0D12',
    bgAlt: '#0A1020',
    surface: '#141A29',
    border: '#2B354D',
    fg: '#FFFFFF',
    muted: '#838C9E',
    accent: '#2563EB',
    accentContrast: '#FFFFFF',
    alert: '#EF4444',
  },
  {
    id: 'matte-cmyk',
    label: 'CMYK Print',
    bg: '#121214',
    bgAlt: '#0A0A0C',
    surface: '#1C1C20',
    border: '#2F2F36',
    fg: '#F4F4F0',
    muted: '#8F8F96',
    accent: '#FFF200',
    accentContrast: '#111113',
    alert: '#EC008C',
    cropMarks: true,
  },
  {
    id: 'swiss-void',
    label: 'Swiss Mono',
    bg: '#08080A',
    bgAlt: '#151519',
    surface: '#151519',
    border: '#27272F',
    fg: '#FAF9F5',
    muted: '#8E8E96',
    accent: '#FAF9F5',
    accentContrast: '#08080A',
    alert: '#A1A1AA',
  },
];

export const MOTION_CAMPAIGN_ASPECTS: Record<MotionCampaignAspectId, { width: number; height: number; label: string }> =
  {
    '4:5': { width: 1080, height: 1350, label: '4:5 Feed' },
    '16:9': { width: 1920, height: 1080, label: '16:9 Wide' },
    '9:16': { width: 1080, height: 1920, label: '9:16 Reel' },
    '1:1': { width: 1080, height: 1080, label: '1:1 Square' },
  };

export interface ParsedCampaignBrief {
  eyebrow: string;
  hook: string;
  statHighlight: string | null;
  painPoints: string[];
  solutionTitle: string;
  solutionPoints: string[];
  closingHeadline: string;
  ctaVerb: string;
  ctaUrl: string;
}

export interface MotionCampaignQcReport {
  sceneCount: number;
  totalDurationSec: number;
  fps: number;
  totalFrames: number;
  minMarginPx: number;
  contrastRatioPrimary: number;
  wcagPass: boolean;
  allCamerasValid: boolean;
}

export interface GeneratedMotionCampaign {
  brief: ParsedCampaignBrief;
  artboards: Artboard[];
  palette: MotionCampaignPalette;
  qc: MotionCampaignQcReport;
}

function truncateWords(text: string, maxChars: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return cleaned
    .slice(0, maxChars)
    .replace(/\s+\S*$/, '')
    .trim();
}

function stripDecorativeEmojis(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\uFE0F/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferCampaignIntent(text: string): { eyebrow: string; solutionTitle: string; ctaVerb: string } {
  const lower = text.toLowerCase();
  if (/\b(beta|waitlist|launch|introducing|live now|now live|drop|release|shipped)\b/.test(lower)) {
    return {
      eyebrow: 'LAUNCH  /  NOW LIVE',
      solutionTitle: 'Ready today. Not someday.',
      ctaVerb: /\bfree\b/.test(lower) ? 'TRY FREE' : 'EXPLORE',
    };
  }
  if (/\b(event|summit|conference|festival|webinar|doors open|tickets|rsvp|concert|showtime)\b/.test(lower)) {
    return { eyebrow: 'EVENT  /  FEATURED BRIEF', solutionTitle: 'Built for the moment.', ctaVerb: 'RSVP NOW' };
  }
  if (/\b(growth|revenue|benchmark|conversion|faster|speed|latency|fps|roi|impressions)\b/.test(lower)) {
    return { eyebrow: 'BENCHMARK  /  RESULTS', solutionTitle: 'What moves the needle.', ctaVerb: 'SEE RESULTS' };
  }
  if (/\b(free|pricing|tier|watermark|subscription|refund|cost|pay)\b/.test(lower)) {
    return {
      eyebrow: 'VALUE  /  TRANSPARENT PRICING',
      solutionTitle: 'No traps. Just real tools.',
      ctaVerb: 'TRY FREE',
    };
  }
  if (/\b(vector|3d|mockup|cmyk|psd|print|layer|timeline|motion|canvas)\b/.test(lower)) {
    return { eyebrow: 'STUDIO  /  ONE CANVAS', solutionTitle: 'Everything in one tab.', ctaVerb: 'TRY FREE' };
  }
  return {
    eyebrow: 'MOTION CAMPAIGN  /  KREATHIEF',
    solutionTitle: 'Built for real creative work.',
    ctaVerb: 'LEARN MORE',
  };
}

/**
 * Extracts structured editorial beats (hook, stat/pain, solution bullets, closing CTA, URL)
 * from any pasted LinkedIn post, ad script, or creative brief.
 */
export function parsePostToStoryboardBrief(rawText: string, fallbackUrl = 'kreathief.com'): ParsedCampaignBrief {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => stripDecorativeEmojis(l))
    .filter((l) => l.length > 0 && !/^[─—-]{3,}$/.test(l));

  const joined = lines.join(' ');
  const urlMatch = joined.match(/\b([a-z0-9-]+\.(?:com|io|ai|co|app|org|net|ng|uk|dev|design|store|shop))\b/i);
  const ctaUrl = urlMatch ? urlMatch[1].toLowerCase() : fallbackUrl;

  const statMatch = joined.match(
    /[$£€₦]\s?\d[\d,]*(?:\.\d+)?(?:\s*[–-]\s*[$£€₦]?\s?\d[\d,]*(?:\.\d+)?)?|\b\d[\d,]*(?:\.\d+)?\s*(?:DPI|%|x|fps|K\b|M\b)/i
  );
  const statHighlight = statMatch ? statMatch[0].replace(/\s+/g, ' ').trim().toUpperCase() : null;

  const bulletRe = /^(?:[•\-*→▸✓✔]|\d+\.)\s+/;
  const bullets = lines
    .filter((l) => bulletRe.test(l))
    .map((l) => l.replace(bulletRe, '').trim())
    .filter((l) => l.length >= 4);

  const prose = lines.filter((l) => !bulletRe.test(l));
  const hook = truncateWords(prose[0] || 'One workspace. Zero detours.', 124);
  const intent = inferCampaignIntent(joined);

  const painCandidates = bullets.slice(0, 3);
  const solutionCandidates = bullets.length > 3 ? bullets.slice(3, 8) : bullets.slice(0, 5);
  const fallbackProsePoints = prose
    .slice(1, 5)
    .map((l) => truncateWords(l, 64))
    .filter(Boolean);

  const painPoints =
    painCandidates.length >= 2
      ? painCandidates.map((p) => truncateWords(p, 64))
      : fallbackProsePoints.slice(0, 3).length > 0
        ? fallbackProsePoints.slice(0, 3)
        : ['Too many disconnected apps', 'Slow manual exports', 'Broken print & social sizing'];

  const solutionPoints =
    solutionCandidates.length >= 2
      ? solutionCandidates.map((s) => truncateWords(s, 78))
      : fallbackProsePoints.slice(0, 4).length > 0
        ? fallbackProsePoints.slice(0, 4)
        : ['Editable layers & precision vectors', 'Built-in 3D mockups', '300 DPI CMYK PDF & MP4 export'];

  const closingLine = prose[prose.length - 1] || 'Built for real creative work.';
  const closingHeadline = truncateWords(
    closingLine.length < 18 && prose.length > 1 ? prose[prose.length - 2] : closingLine,
    84
  );

  return {
    eyebrow: intent.eyebrow,
    hook,
    statHighlight,
    painPoints: painPoints.slice(0, 4),
    solutionTitle: intent.solutionTitle,
    solutionPoints: solutionPoints.slice(0, 5),
    closingHeadline,
    ctaVerb: intent.ctaVerb,
    ctaUrl,
  };
}

function makeRect(
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  opts: Partial<ShapeLayer> = {}
): ShapeLayer {
  return {
    id: `mc_r_${uuidv4().slice(0, 8)}`,
    name: opts.name || 'Shape',
    type: 'rectangle',
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: opts.rotation ?? 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    visible: true,
    blendMode: 'normal',
    color,
    cornerRadius: opts.cornerRadius ?? 0,
    ...(opts.stroke ? { stroke: opts.stroke } : {}),
    ...(opts.animation ? { animation: opts.animation } : {}),
  } as ShapeLayer;
}

function makeText(
  content: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  fontFamily: string,
  color: string,
  opts: Partial<TextLayer> = {}
): TextLayer {
  return {
    id: `mc_t_${uuidv4().slice(0, 8)}`,
    name: opts.name || content.slice(0, 24) || 'Text',
    type: 'text',
    text: content,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    fontSize: Math.round(fontSize),
    fontFamily,
    fontWeight: opts.fontWeight ?? '700',
    fontStyle: opts.fontStyle ?? 'normal',
    letterSpacing: opts.letterSpacing ?? 0,
    lineHeight: opts.lineHeight ?? 1.06,
    textAlign: opts.textAlign ?? 'left',
    color,
    rotation: 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    visible: true,
    blendMode: 'normal',
    ...(opts.animation ? { animation: opts.animation } : {}),
  } as TextLayer;
}

const VALID_CAMERAS = new Set(['static', 'ken-burns', 'dolly-push', 'beat-punch', 'handheld']);

export interface MotionCampaignStyleOverride {
  id?: string;
  palette?: Partial<MotionCampaignPalette>;
  displayFont?: string;
  bodyFont?: string;
  monoFont?: string;
}

export interface GenerateMotionCampaignOptions {
  paletteId?: MotionCampaignPaletteId;
  aspectId?: MotionCampaignAspectId;
  brandName?: string;
  brandUrl?: string;
  sceneDurationSec?: number;
  fps?: number;
  /** Optional brand/style-atlas override so distinct industries render with distinct palettes and typefaces. */
  styleOverride?: MotionCampaignStyleOverride;
}

/**
 * Generates a 4-scene editable Kreathief motion film ready for live playback,
 * manual layer edits, Lottie export, and deterministic H.264 MP4 rendering.
 */
export function generateAutonomousMotionCampaign(
  rawPost: string,
  options: GenerateMotionCampaignOptions = {}
): GeneratedMotionCampaign {
  const pickInk = (bg: string): string =>
    getHexContrastRatio(bg, '#F5F5F2') >= getHexContrastRatio(bg, '#111113') ? '#F5F5F2' : '#111113';
  const ensureContrastColor = (candidate: string, bg: string, minRatio: number, fallback?: string): string => {
    if (candidate.startsWith('#') && bg.startsWith('#') && getHexContrastRatio(bg, candidate) >= minRatio) {
      return candidate;
    }
    if (fallback && fallback.startsWith('#') && bg.startsWith('#') && getHexContrastRatio(bg, fallback) >= minRatio) {
      return fallback;
    }
    return pickInk(bg);
  };

  const basePalette = MOTION_CAMPAIGN_PALETTES.find((p) => p.id === options.paletteId) || MOTION_CAMPAIGN_PALETTES[0];
  const overridePal = options.styleOverride?.palette;
  const palette: MotionCampaignPalette = overridePal
    ? (() => {
        const bg = overridePal.bg || basePalette.bg;
        const bgAlt = overridePal.bgAlt || basePalette.bgAlt;
        const surface = overridePal.surface || basePalette.surface;
        const fg = ensureContrastColor(overridePal.fg || basePalette.fg, bg, 4.5);
        const muted = ensureContrastColor(
          overridePal.muted || basePalette.muted,
          bg,
          4.5,
          getHexContrastRatio(bg, '#A1A1AA') >= 4.5 ? '#A1A1AA' : '#4B5563'
        );
        const accent = overridePal.accent || basePalette.accent;
        const accentContrast = pickInk(accent);
        const alert = overridePal.alert || basePalette.alert;
        return {
          ...basePalette,
          ...overridePal,
          id: (options.styleOverride?.id as MotionCampaignPaletteId) || basePalette.id,
          bg,
          bgAlt,
          surface,
          fg,
          muted,
          accent,
          accentContrast,
          alert,
        };
      })()
    : basePalette;
  const displayFont = options.styleOverride?.displayFont?.trim() || 'Space Grotesk';
  const rawBodyFont = options.styleOverride?.bodyFont?.trim() || 'Inter';
  const bodyFont =
    rawBodyFont.toLowerCase() === displayFont.toLowerCase()
      ? displayFont.toLowerCase() === 'inter'
        ? 'DM Sans'
        : 'Inter'
      : rawBodyFont;
  const rawMonoFont = options.styleOverride?.monoFont?.trim() || 'JetBrains Mono';
  const monoFont =
    rawMonoFont.toLowerCase() === displayFont.toLowerCase() || rawMonoFont.toLowerCase() === bodyFont.toLowerCase()
      ? 'JetBrains Mono'
      : rawMonoFont;
  const accentTextOnBg = ensureContrastColor(palette.accent, palette.bg, 4.5, palette.fg);
  const alertTextOnBg = ensureContrastColor(palette.alert, palette.bg, 4.5, palette.fg);
  const surfaceFg = ensureContrastColor(palette.fg, palette.surface, 4.5);
  const aspect = MOTION_CAMPAIGN_ASPECTS[options.aspectId || '4:5'];
  const W = aspect.width;
  const H = aspect.height;
  const padX = Math.round(Math.min(W, H) * 0.075);
  const contentW = W - padX * 2;
  const sceneDur = Math.max(2, Math.min(8, options.sceneDurationSec ?? 3));
  const fps = options.fps ?? 24;
  const brandName = (options.brandName || 'KREATHIEF').trim().toUpperCase();
  const brief = parsePostToStoryboardBrief(rawPost, options.brandUrl || 'kreathief.com');
  const scale = Math.min(W / 1080, H / 1080);

  const buildChrome = (sceneIdx: number, fg: string, bg: string, muted: string): Layer[] => {
    const out: Layer[] = [
      makeRect(padX, Math.round(H * 0.055), Math.round(38 * scale), Math.round(38 * scale), fg, {
        name: 'Brand Mark',
        cornerRadius: 9,
      }),
      makeText(
        brandName.slice(0, 1),
        padX,
        Math.round(H * 0.055 + 6 * scale),
        Math.round(38 * scale),
        Math.round(28 * scale),
        20 * scale,
        displayFont,
        bg,
        { textAlign: 'center' }
      ),
      makeText(
        brandName,
        padX + Math.round(52 * scale),
        Math.round(H * 0.055 + 8 * scale),
        280,
        28,
        18 * scale,
        displayFont,
        fg,
        { letterSpacing: 2.5 }
      ),
      makeRect(padX, H - Math.round(H * 0.09), contentW, 1, muted, { opacity: 0.35, name: 'Footer Rule' }),
      makeText(brief.ctaUrl, padX, H - Math.round(H * 0.068), 360, 28, 17 * scale, monoFont, fg, {
        fontWeight: '500',
      }),
      makeText(`0${sceneIdx} / 04`, W - padX - 180, H - Math.round(H * 0.068), 180, 28, 15 * scale, monoFont, muted, {
        textAlign: 'right',
        fontWeight: '500',
        letterSpacing: 1.5,
      }),
    ];

    if (palette.cropMarks) {
      const m = 24;
      const len = 30;
      out.push(
        makeRect(m, m + 20, len, 2, fg),
        makeRect(m + 20, m, 2, len, fg),
        makeRect(W - m - len, m + 20, len, 2, fg),
        makeRect(W - m - 22, m, 2, len, fg),
        makeRect(m, H - m - 22, len, 2, fg),
        makeRect(m + 20, H - m - len, 2, len, fg),
        makeRect(W - m - len, H - m - 22, len, 2, fg),
        makeRect(W - m - 22, H - m - len, 2, len, fg)
      );
    }
    return out;
  };

  const hookFontSize = (brief.hook.length > 64 ? 58 : brief.hook.length > 42 ? 68 : 78) * scale;
  const closingFontSize = (brief.closingHeadline.length > 52 ? 56 : 68) * scale;

  // Scene 1: Editorial Hook
  const s1: Artboard = {
    id: `mc_s1_${uuidv4().slice(0, 6)}`,
    name: '01 - Hook',
    x: 0,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bg,
    motionSettings: { duration: sceneDur, camera: 'dolly-push', cameraIntensity: 0.4, transition: 'fade' },
    layers: [
      ...buildChrome(1, palette.fg, palette.bg, palette.muted),
      makeText(brief.eyebrow, padX, Math.round(H * 0.16), contentW, 28, 16 * scale, monoFont, accentTextOnBg, {
        letterSpacing: 2.5,
        animation: { type: 'fade', duration: 0.35, delay: 0, easing: 'ease-out', iterationCount: 1 },
      }),
      makeText(
        brief.hook,
        padX,
        Math.round(H * 0.22),
        contentW,
        Math.round(H * 0.45),
        hookFontSize,
        displayFont,
        palette.fg,
        {
          letterSpacing: -2.2,
          lineHeight: 1.02,
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.55,
            delay: 0.08,
            easing: 'expo-out',
            cubicBezier: [0.16, 1, 0.3, 1],
            iterationCount: 1,
          },
        }
      ),
      makeRect(padX, Math.round(H * 0.72), Math.round(160 * scale), 6, palette.accent, {
        cornerRadius: 3,
        animation: {
          type: 'slide',
          direction: 'left',
          duration: 0.4,
          delay: 0.28,
          easing: 'expo-out',
          iterationCount: 1,
        },
      }),
    ],
  };

  // Scene 2: Stat / Problem Contrast
  const s2Layers: Layer[] = [...buildChrome(2, palette.fg, palette.bg, palette.muted)];
  if (brief.statHighlight) {
    const isCostStat = /^[$£€₦]/.test(brief.statHighlight);
    s2Layers.push(
      makeText(
        isCostStat ? 'THE COST / BENCHMARK' : 'THE BENCHMARK',
        padX,
        Math.round(H * 0.18),
        contentW,
        28,
        16 * scale,
        monoFont,
        isCostStat ? alertTextOnBg : accentTextOnBg,
        { letterSpacing: 2.5 }
      ),
      makeText(
        brief.statHighlight,
        padX,
        Math.round(H * 0.25),
        contentW,
        Math.round(H * 0.22),
        140 * scale,
        displayFont,
        palette.fg,
        {
          letterSpacing: -5,
          animation: { type: 'zoom', duration: 0.5, delay: 0.08, easing: 'expo-out', iterationCount: 1 },
        }
      )
    );
    if (isCostStat) {
      s2Layers.push(
        makeRect(padX, Math.round(H * 0.33), Math.min(contentW, Math.round(620 * scale)), 8, palette.alert, {
          rotation: -3,
          cornerRadius: 4,
          animation: {
            type: 'slide',
            direction: 'left',
            duration: 0.4,
            delay: 0.35,
            easing: 'expo-out',
            iterationCount: 1,
          },
        })
      );
    } else {
      s2Layers.push(
        makeRect(padX, Math.round(H * 0.4), Math.round(180 * scale), 6, palette.accent, {
          cornerRadius: 3,
          animation: {
            type: 'slide',
            direction: 'left',
            duration: 0.4,
            delay: 0.3,
            easing: 'expo-out',
            iterationCount: 1,
          },
        })
      );
    }
  } else {
    s2Layers.push(
      makeText('THE PROBLEM', padX, Math.round(H * 0.17), contentW, 28, 16 * scale, monoFont, alertTextOnBg, {
        letterSpacing: 2.5,
      })
    );
  }

  const painStartY = Math.round(H * (brief.statHighlight ? 0.5 : 0.26));
  const painStep = Math.round(Math.min(126, (H * 0.45) / Math.max(1, brief.painPoints.length)));
  brief.painPoints.forEach((pt, idx) => {
    const y = painStartY + idx * painStep;
    const h = Math.max(66, painStep - 18);
    s2Layers.push(
      makeRect(padX, y, contentW, h, palette.surface, {
        cornerRadius: 16,
        stroke: { color: palette.border, width: 1.5 },
        animation: {
          type: 'slide',
          direction: 'left',
          duration: 0.45,
          delay: 0.12 + idx * 0.09,
          easing: 'expo-out',
          iterationCount: 1,
        },
      }),
      makeRect(padX, y, 8, h, palette.alert, { cornerRadius: 4 }),
      makeText(pt, padX + 30, y + Math.round((h - 30) / 2), contentW - 56, 36, 25 * scale, bodyFont, surfaceFg, {
        fontWeight: '600',
      })
    );
  });

  const s2: Artboard = {
    id: `mc_s2_${uuidv4().slice(0, 6)}`,
    name: '02 - Problem',
    x: W + 120,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bg,
    motionSettings: { duration: sceneDur, camera: 'ken-burns', cameraIntensity: 0.35, transition: 'slide-left' },
    layers: s2Layers,
  };

  // Scene 3: Solution Stack
  const s3Layers: Layer[] = [
    ...buildChrome(3, palette.fg, palette.bg, palette.muted),
    makeText('HOW WE SOLVE IT', padX, Math.round(H * 0.145), contentW, 26, 16 * scale, monoFont, accentTextOnBg, {
      letterSpacing: 2.5,
    }),
    makeText(
      brief.solutionTitle,
      padX,
      Math.round(H * 0.195),
      contentW,
      Math.round(H * 0.15),
      68 * scale,
      displayFont,
      palette.fg,
      {
        letterSpacing: -2.2,
        lineHeight: 0.98,
        animation: {
          type: 'slide',
          direction: 'up',
          duration: 0.5,
          delay: 0.06,
          easing: 'expo-out',
          iterationCount: 1,
        },
      }
    ),
  ];
  const solStartY = Math.round(H * 0.38);
  const solStep = Math.round(Math.min(112, (H * 0.46) / Math.max(1, brief.solutionPoints.length)));
  brief.solutionPoints.forEach((pt, idx) => {
    const y = solStartY + idx * solStep;
    const h = Math.max(60, solStep - 16);
    s3Layers.push(
      makeRect(padX, y, contentW, h, palette.surface, {
        cornerRadius: 14,
        stroke: { color: palette.border, width: 1.5 },
        animation: {
          type: 'slide',
          direction: idx % 2 === 0 ? 'left' : 'right',
          duration: 0.45,
          delay: 0.12 + idx * 0.08,
          easing: 'expo-out',
          iterationCount: 1,
        },
      }),
      makeRect(padX + 24, y + Math.round((h - 14) / 2), 14, 14, palette.accent, { cornerRadius: 7 }),
      makeText(
        pt,
        padX + 56,
        y + Math.round((h - 28) / 2),
        contentW - 80,
        34,
        (pt.length > 56 ? 20 : 24) * scale,
        bodyFont,
        surfaceFg,
        {
          fontWeight: '600',
        }
      )
    );
  });

  const s3: Artboard = {
    id: `mc_s3_${uuidv4().slice(0, 6)}`,
    name: '03 - Solution',
    x: (W + 120) * 2,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bg,
    motionSettings: { duration: sceneDur, camera: 'dolly-push', cameraIntensity: 0.35, transition: 'zoom' },
    layers: s3Layers,
  };

  // Scene 4: Brand Signature CTA
  const ctaW = Math.min(contentW, Math.round(540 * scale));
  const ctaH = Math.round(76 * scale);
  const ctaX = Math.round((W - ctaW) / 2);
  const ctaY = Math.round(H * 0.61);
  const s4Fg = getHexContrastRatio(palette.bgAlt, '#F5F5F2') >= 4.5 ? '#F5F5F2' : '#111113';
  const s4: Artboard = {
    id: `mc_s4_${uuidv4().slice(0, 6)}`,
    name: '04 - Signature',
    x: (W + 120) * 3,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bgAlt,
    motionSettings: { duration: sceneDur, camera: 'static', transition: 'fade' },
    layers: [
      makeText(
        brandName,
        padX,
        Math.round(H * 0.25),
        contentW,
        42,
        24 * scale,
        displayFont,
        ensureContrastColor(palette.accent, palette.bgAlt, 4.5, s4Fg),
        {
          textAlign: 'center',
          letterSpacing: 8,
          animation: { type: 'fade', duration: 0.4, delay: 0.05, easing: 'ease-out', iterationCount: 1 },
        }
      ),
      makeText(
        brief.closingHeadline,
        padX,
        Math.round(H * 0.34),
        contentW,
        Math.round(H * 0.24),
        closingFontSize,
        displayFont,
        s4Fg,
        {
          textAlign: 'center',
          letterSpacing: -2,
          lineHeight: 1.02,
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.55,
            delay: 0.14,
            easing: 'expo-out',
            cubicBezier: [0.34, 1.56, 0.64, 1],
            iterationCount: 1,
          },
        }
      ),
      makeRect(ctaX, ctaY, ctaW, ctaH, palette.accent, {
        cornerRadius: 16,
        animation: { type: 'zoom', duration: 0.45, delay: 0.3, easing: 'expo-out', iterationCount: 1 },
      }),
      makeText(
        `${brief.ctaVerb}  ·  ${brief.ctaUrl.toUpperCase()}`,
        ctaX,
        ctaY + Math.round((ctaH - 26 * scale) / 2),
        ctaW,
        30,
        19 * scale,
        monoFont,
        palette.accentContrast,
        { textAlign: 'center', letterSpacing: 1.5 }
      ),
    ],
  };

  const artboards = [s1, s2, s3, s4];
  const primaryContrast = getHexContrastRatio(palette.bg, palette.fg);
  const allCamerasValid = artboards.every((b) => VALID_CAMERAS.has(b.motionSettings?.camera || 'static'));

  return {
    brief,
    artboards,
    palette,
    qc: {
      sceneCount: artboards.length,
      totalDurationSec: artboards.length * sceneDur,
      fps,
      totalFrames: artboards.length * sceneDur * fps,
      minMarginPx: padX,
      contrastRatioPrimary: primaryContrast,
      wcagPass: primaryContrast >= 4.5,
      allCamerasValid,
    },
  };
}
