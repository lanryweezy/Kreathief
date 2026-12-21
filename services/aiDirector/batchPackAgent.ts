/**
 * Batch / Background Pack Agent — "Weekly Church Pack" & Campaign Generator (Roadmap Phase 3, Item 7 / G8)
 *
 * Accepts a schedule of events (e.g., Sunday Service, Midweek Bible Study, Night of Fire Vigil)
 * plus target format sizes, clones the base template artboard for each event & size, injects
 * exact dates/times/ministers/titles (fact-preserving), applies Brand Kit / Studio Rules
 * auto-skinning, runs deterministic design-lint + Critic Panel verification, and reports
 * live progress until all deliverables are ready.
 */

import type { Artboard, BrandKit, Layer, TextLayer } from '../../types';
import { computeSafeZoneBounds } from '../agentSuperpowers';
import { runCriticPanelSubagent } from './specialistSubagents';
import { collectAgentDesignViolations, countHardViolations } from './agentDesignLint';
import type { StudioRules } from './studioRulesEngine';

export interface BatchScheduleEvent {
  id?: string;
  title: string;
  subtitle?: string;
  date: string;
  time: string;
  minister?: string;
  venue?: string;
  accentColor?: string;
}

export interface BatchSizeSpec {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const DEFAULT_WEEKLY_CHURCH_SIZES: BatchSizeSpec[] = [
  { id: 'flyer-4-5', label: 'Instagram / Flyer 4:5', width: 1080, height: 1350 },
  { id: 'square-1-1', label: 'Square 1:1', width: 1080, height: 1080 },
  { id: 'status-9-16', label: 'WhatsApp Status 9:16', width: 1080, height: 1920 },
];

export interface BatchPackJobOptions {
  packName?: string;
  events: BatchScheduleEvent[];
  sizes?: BatchSizeSpec[];
  brandKit?: BrandKit | null;
  studioRules?: StudioRules | null;
  onProgress?: (progress: { completed: number; total: number; currentLabel: string }) => void;
}

export interface BatchPackArtboardReport {
  artboardId: string;
  eventTitle: string;
  sizeLabel: string;
  width: number;
  height: number;
  criticScore: number;
  hardLintCount: number;
}

export interface BatchPackJobResult {
  jobId: string;
  packName: string;
  generatedArtboards: Artboard[];
  reports: BatchPackArtboardReport[];
  averageScore: number;
  totalGenerated: number;
  durationMs: number;
}

function makeBatchId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function cloneAndScaleArtboard(baseBoard: Artboard, target: BatchSizeSpec, offsetX: number, name: string): Artboard {
  const srcW = Math.max(1, baseBoard.width || 1080);
  const srcH = Math.max(1, baseBoard.height || 1080);
  const sx = target.width / srcW;
  const sy = target.height / srcH;
  const fontScale = Math.min(sx, sy);
  const safe = computeSafeZoneBounds(target.width, target.height);
  const safeW = Math.max(180, safe.right - safe.left);

  const clonedLayers: Layer[] = (baseBoard.layers || []).map((layer, idx) => {
    const copy: any = structuredClone(layer);
    copy.id = `${layer.id || 'l'}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    copy.x = Math.round((layer.x || 0) * sx);
    copy.y = Math.round((layer.y || 0) * sy);
    copy.width = Math.max(12, Math.round((layer.width || 100) * sx));
    copy.height = Math.max(12, Math.round((layer.height || 40) * sy));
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
    ...structuredClone(baseBoard),
    id: makeBatchId('ab_batch'),
    name,
    x: offsetX,
    y: baseBoard.y || 0,
    width: target.width,
    height: target.height,
    layers: clonedLayers,
  };
}

function injectEventCopyAndSkin(
  board: Artboard,
  event: BatchScheduleEvent,
  brandKit?: BrandKit | null,
  studioRules?: StudioRules | null
): Artboard {
  const brandPrimary = brandKit?.colors?.[0] || event.accentColor;
  const brandBg = brandKit?.colors?.[1];
  const preferredFont = (studioRules?.enabled && studioRules.preferredFonts[0]) || brandKit?.fonts?.[0] || undefined;

  if (brandBg && /^#[0-9a-f]{3,6}$/i.test(brandBg)) {
    board.backgroundColor = brandBg;
  }

  const textLayers = board.layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);
  const sortedBySize = [...textLayers].sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24));
  const headlineId = sortedBySize[0]?.id;
  const subheadId = sortedBySize[1]?.id;

  const scheduleLine = [event.date, event.time].filter(Boolean).join(' • ');
  const footerLine = [event.minister ? `Ministering: ${event.minister}` : '', event.venue || '']
    .filter(Boolean)
    .join(' | ');

  board.layers = board.layers.map((layer) => {
    if (layer.type !== 'text') {
      return layer;
    }
    const tl = { ...(layer as TextLayer) };
    const nameLower = `${tl.name || ''} ${tl.text || ''}`.toLowerCase();

    if (tl.id === headlineId || /\b(headline|title|service|theme)\b/.test(nameLower)) {
      tl.text = event.title;
      if (preferredFont) {
        tl.fontFamily = preferredFont;
      }
      if (brandPrimary && /^#[0-9a-f]{3,6}$/i.test(brandPrimary)) {
        tl.color = brandPrimary;
      }
    } else if (/\b(date|time|sunday|friday|wednesday|pm|am)\b/.test(nameLower) && scheduleLine) {
      tl.text = scheduleLine;
    } else if (/\b(minister|pastor|host|speaker|guest)\b/.test(nameLower) && event.minister) {
      tl.text = `Ministering: ${event.minister}`;
    } else if (/\b(venue|address|location|church|hall)\b/.test(nameLower) && event.venue) {
      tl.text = event.venue;
    } else if (tl.id === subheadId) {
      tl.text = event.subtitle || scheduleLine || footerLine || tl.text;
    } else if (footerLine && /\b(footer|details|info)\b/.test(nameLower)) {
      tl.text = footerLine;
    }

    return tl;
  });

  // Ensure schedule & minister are present even if the template had only 1 text layer
  if (textLayers.length === 1 && (scheduleLine || footerLine)) {
    const metaText: TextLayer = {
      id: makeBatchId('txt_meta'),
      type: 'text',
      name: 'Schedule & Minister',
      x: Math.round(board.width * 0.08),
      y: Math.round(board.height * 0.8),
      width: Math.round(board.width * 0.84),
      height: Math.round(board.height * 0.12),
      text: [scheduleLine, footerLine].filter(Boolean).join('\n'),
      fontSize: Math.max(20, Math.round(board.width * 0.028)),
      fontFamily: preferredFont || 'Inter',
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'center',
      letterSpacing: 0,
      lineHeight: 1.25,
      textTransform: 'none',
      color: '#FFFFFF',
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    };
    board.layers = [...board.layers, metaText];
  }

  return board;
}

/**
 * Runs a background batch generation job ("Weekly Church Pack" or multi-event campaign).
 */
export async function runBatchPackAgentJob(
  baseArtboard: Artboard,
  options: BatchPackJobOptions
): Promise<BatchPackJobResult> {
  const startedAt = Date.now();
  const jobId = makeBatchId('batch_job');
  const packName = options.packName || 'Weekly Church Pack';
  const events = (options.events || []).filter((e) => e && e.title?.trim());
  const sizes = options.sizes && options.sizes.length > 0 ? options.sizes : DEFAULT_WEEKLY_CHURCH_SIZES;
  const total = events.length * sizes.length;

  const generatedArtboards: Artboard[] = [];
  const reports: BatchPackArtboardReport[] = [];
  let cursorX = (baseArtboard.x || 0) + (baseArtboard.width || 1080) + 120;
  let completed = 0;

  for (const event of events) {
    for (const size of sizes) {
      const label = `${event.title} (${size.label})`;
      options.onProgress?.({ completed, total, currentLabel: `Generating ${label}...` });

      const scaled = cloneAndScaleArtboard(baseArtboard, size, cursorX, label);
      const skinned = injectEventCopyAndSkin(scaled, event, options.brandKit, options.studioRules);
      const lint = collectAgentDesignViolations(skinned, { studioRules: options.studioRules });
      const critic = runCriticPanelSubagent(skinned, { studioRules: options.studioRules });

      generatedArtboards.push(skinned);
      reports.push({
        artboardId: skinned.id,
        eventTitle: event.title,
        sizeLabel: size.label,
        width: size.width,
        height: size.height,
        criticScore: critic.overallScore,
        hardLintCount: countHardViolations(lint),
      });

      cursorX += size.width + 100;
      completed++;
      options.onProgress?.({ completed, total, currentLabel: `Completed ${label}` });
    }
  }

  const averageScore =
    reports.length > 0 ? Math.round(reports.reduce((acc, r) => acc + r.criticScore, 0) / reports.length) : 0;

  return {
    jobId,
    packName,
    generatedArtboards,
    reports,
    averageScore,
    totalGenerated: generatedArtboards.length,
    durationMs: Date.now() - startedAt,
  };
}
