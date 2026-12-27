/**
 * Retention QA, Anti-Generic Design Constitution & Grayscale Contrast Audit Engine
 * Pure, deterministic, zero-credit studio QC engine for Motion & multi-scene campaigns.
 */

import type { Artboard, ShapeLayer, TextLayer } from '../types';
import { getHexContrastRatio, getHexRelativeLuminance } from '../lib/utils';

export interface QaCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  severity: 'pass' | 'warn' | 'fail';
}

export interface GrayscaleContrastFinding {
  artboardId: string;
  artboardName: string;
  layerId: string;
  layerName: string;
  textPreview: string;
  fgColor: string;
  bgColor: string;
  fgLuminance: number;
  bgLuminance: number;
  contrastRatio: number;
  requiredRatio: number;
  suggestedInk: '#F5F5F2' | '#111113';
}

export interface RetentionQaReport {
  retentionScore: number;
  constitutionScore: number;
  grayscalePassRate: number;
  retentionChecks: QaCheckItem[];
  constitutionChecks: QaCheckItem[];
  grayscaleFindings: GrayscaleContrastFinding[];
  totalTextLayersAudited: number;
  recommendedDurationSec: number;
  totalDurationSec: number;
}

const SLOP_PHRASE_RE =
  /\b(?:elevate\s+your|unleash\s+(?:your|the\s+power)|unlock\s+your\s+potential|seamless\s+experience|experience\s+the\s+future|crafted\s+with\s+passion|revolutionize\s+your|game[- ]changer|next-level\s+solution|discover\s+more|lorem\s+ipsum)\b/i;
const MOJIBAKE_RE = /ðŸ|â†|âš|âœ|â˜|Â·|â€”|â€¢|â”€|Ã‰|Ã—/;

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function findSurfaceBehindText(layer: TextLayer, board: Artboard): string {
  const layers = board.layers || [];
  const idx = layers.findIndex((l) => l.id === layer.id);
  const cx = (layer.x || 0) + (layer.width || 0) / 2;
  const cy = (layer.y || 0) + (layer.height || 0) / 2;

  for (let i = idx - 1; i >= 0; i--) {
    const candidate = layers[i];
    if (!candidate || candidate.visible === false) {
      continue;
    }
    if (candidate.type !== 'rectangle' && candidate.type !== 'circle') {
      continue;
    }
    const shape = candidate as ShapeLayer;
    if ((shape.opacity ?? 1) < 0.45) {
      continue;
    }
    if (
      cx >= (shape.x || 0) &&
      cx <= (shape.x || 0) + (shape.width || 0) &&
      cy >= (shape.y || 0) &&
      cy <= (shape.y || 0) + (shape.height || 0) &&
      typeof shape.color === 'string' &&
      shape.color.startsWith('#')
    ) {
      return shape.color;
    }
  }
  return typeof board.backgroundColor === 'string' && board.backgroundColor.startsWith('#')
    ? board.backgroundColor
    : '#09090B';
}

function countWords(text: string): number {
  return (text || '').trim().split(/\s+/).filter(Boolean).length;
}

export function evaluateRetentionAndConstitution(
  artboards: Artboard[],
  options: { hasAudioTrack?: boolean } = {}
): RetentionQaReport {
  const boards = Array.isArray(artboards) ? artboards.filter(Boolean) : [];
  if (boards.length === 0) {
    return {
      retentionScore: 0,
      constitutionScore: 0,
      grayscalePassRate: 0,
      retentionChecks: [],
      constitutionChecks: [],
      grayscaleFindings: [],
      totalTextLayersAudited: 0,
      recommendedDurationSec: 12,
      totalDurationSec: 0,
    };
  }

  const totalDurationSec = boards.reduce(
    (sum, b) =>
      sum +
      (typeof b.motionSettings?.duration === 'number' && b.motionSettings.duration > 0 ? b.motionSettings.duration : 3),
    0
  );

  // 1. Hook speed (first animated layer starts <= 0.4s)
  const firstSceneLayers = boards[0].layers || [];
  const firstAnimDelays = firstSceneLayers
    .filter((l) => l.animation && l.animation.type && l.animation.type !== 'none')
    .map((l) => (typeof l.animation?.delay === 'number' ? l.animation.delay : 0));
  const hookStartSec = firstAnimDelays.length > 0 ? Math.min(...firstAnimDelays) : Infinity;
  const hookFast = hookStartSec <= 0.4;

  // 2. Scene wordiness (ideal <= 28 words per scene for thumb-stopping motion)
  const wordCounts = boards.map((b) =>
    (b.layers || [])
      .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
      .reduce((sum, tl) => sum + countWords(tl.text || ''), 0)
  );
  const maxWords = Math.max(0, ...wordCounts);
  const wordinessOk = maxWords <= 38;

  // 3. Camera & transition variety
  const cameras = new Set(boards.map((b) => b.motionSettings?.camera || 'static'));
  const transitions = new Set(boards.map((b) => b.motionSettings?.transition || 'none'));
  const cameraVarietyOk = boards.length === 1 ? cameras.size >= 1 : cameras.size >= 2;
  const transitionVarietyOk = boards.length <= 2 ? true : transitions.size >= 2;

  // 4. Staggered entrances
  const delays = new Set<number>();
  for (const b of boards) {
    for (const l of b.layers || []) {
      if (l.animation && l.animation.type !== 'none' && typeof l.animation.delay === 'number') {
        delays.add(Number(l.animation.delay.toFixed(2)));
      }
    }
  }
  const staggerOk = delays.size >= 2;

  // 5. Duration pacing (5-30s optimal short-form range)
  const pacingOk = totalDurationSec >= 3 && totalDurationSec <= 35;

  // 6. Audio readiness
  const audioPresent = Boolean(
    options.hasAudioTrack || boards.some((b) => Boolean(b.motionSettings?.audioTrack?.name))
  );

  const retentionChecks: QaCheckItem[] = [
    {
      id: 'hook-speed',
      label: '0-3s Hook Entry',
      passed: hookFast,
      detail:
        hookStartSec === Infinity
          ? 'No entrance animation on scene 1.'
          : `First movement begins at ${hookStartSec.toFixed(2)}s (target <= 0.40s).`,
      severity: hookFast ? 'pass' : 'fail',
    },
    {
      id: 'word-density',
      label: 'Scene Copy Pacing',
      passed: wordinessOk,
      detail: `Peak scene has ${maxWords} word(s) (target <= 38 for crisp readability).`,
      severity: maxWords <= 28 ? 'pass' : wordinessOk ? 'warn' : 'fail',
    },
    {
      id: 'camera-variety',
      label: 'Camera Movement',
      passed: cameraVarietyOk,
      detail: `${cameras.size} distinct camera rig(s) across ${boards.length} scene(s).`,
      severity: cameraVarietyOk ? 'pass' : 'warn',
    },
    {
      id: 'transition-variety',
      label: 'Transition Rhythm',
      passed: transitionVarietyOk,
      detail: `${transitions.size} transition style(s) across ${boards.length} scene(s).`,
      severity: transitionVarietyOk ? 'pass' : 'warn',
    },
    {
      id: 'stagger-timing',
      label: 'Staggered Choreography',
      passed: staggerOk,
      detail: `${delays.size} staggered timing beat(s) detected.`,
      severity: staggerOk ? 'pass' : 'warn',
    },
    {
      id: 'pacing-window',
      label: 'Film Duration Window',
      passed: pacingOk,
      detail: `Total runtime is ${totalDurationSec.toFixed(1)}s (short-form sweet spot: 5-30s).`,
      severity: pacingOk ? 'pass' : 'warn',
    },
    {
      id: 'audio-bed',
      label: 'Audio & Beat Sync',
      passed: audioPresent,
      detail: audioPresent
        ? 'Audio track attached for rhythmic pacing.'
        : 'Optional: attach a music or voiceover track in the Audio tab.',
      severity: audioPresent ? 'pass' : 'warn',
    },
  ];

  const retentionRaw =
    (hookFast ? 22 : 0) +
    (wordinessOk ? (maxWords <= 28 ? 20 : 14) : 4) +
    (cameraVarietyOk ? 14 : 4) +
    (transitionVarietyOk ? 12 : 4) +
    (staggerOk ? 14 : 4) +
    (pacingOk ? 10 : 4) +
    (audioPresent ? 8 : 4);

  // Anti-Generic Design Constitution + Grayscale Luminance Contrast Audit
  const allTextLayers: TextLayer[] = [];
  const grayscaleFindings: GrayscaleContrastFinding[] = [];
  let totalTextLayersAudited = 0;
  let passingTextLayers = 0;

  for (const board of boards) {
    for (const layer of board.layers || []) {
      if (layer.type !== 'text' || layer.visible === false) {
        continue;
      }
      const tl = layer as TextLayer;
      allTextLayers.push(tl);
      const fg = typeof tl.color === 'string' && tl.color.startsWith('#') ? tl.color : '#FFFFFF';
      const bg = findSurfaceBehindText(tl, board);
      const ratio = getHexContrastRatio(fg, bg);
      const required = (tl.fontSize || 16) >= 32 ? 3.0 : 4.5;
      totalTextLayersAudited += 1;

      if (ratio >= required) {
        passingTextLayers += 1;
      } else {
        const suggestedInk: '#F5F5F2' | '#111113' =
          getHexContrastRatio('#F5F5F2', bg) >= getHexContrastRatio('#111113', bg) ? '#F5F5F2' : '#111113';
        grayscaleFindings.push({
          artboardId: board.id,
          artboardName: board.name || 'Artboard',
          layerId: tl.id,
          layerName: tl.name || 'Text',
          textPreview: (tl.text || '').slice(0, 36),
          fgColor: fg,
          bgColor: bg,
          fgLuminance: Number(getHexRelativeLuminance(fg).toFixed(3)),
          bgLuminance: Number(getHexRelativeLuminance(bg).toFixed(3)),
          contrastRatio: Number(ratio.toFixed(2)),
          requiredRatio: required,
          suggestedInk,
        });
      }
    }
  }

  const combinedCopy = allTextLayers.map((t) => t.text || '').join(' ');
  const noSlop = !SLOP_PHRASE_RE.test(combinedCopy);
  const noMojibake = !MOJIBAKE_RE.test(combinedCopy);
  const fonts = new Set(allTextLayers.map((t) => (t.fontFamily || '').trim()).filter(Boolean));
  const fontDisciplineOk = fonts.size >= 1 && fonts.size <= 3;
  const sizes = allTextLayers.map((t) => t.fontSize || 16).sort((a, b) => b - a);
  const scaleRatio = sizes.length >= 2 ? sizes[0] / Math.max(1, sizes[sizes.length - 1]) : 1;
  const scaleOk = sizes.length < 2 || scaleRatio >= 2.0;
  const grayscalePassRate =
    totalTextLayersAudited > 0 ? clamp100((passingTextLayers / totalTextLayersAudited) * 100) : 100;

  const constitutionChecks: QaCheckItem[] = [
    {
      id: 'no-ai-slop',
      label: 'Zero AI Buzzword Cliches',
      passed: noSlop,
      detail: noSlop
        ? 'Copy is free of banned cliche phrases.'
        : 'Banned AI cliche detected; rewrite in sharper voice.',
      severity: noSlop ? 'pass' : 'fail',
    },
    {
      id: 'clean-encoding',
      label: 'Clean UTF-8 Typography',
      passed: noMojibake,
      detail: noMojibake ? 'Zero corrupted characters found.' : 'Corrupted mojibake detected in text layers.',
      severity: noMojibake ? 'pass' : 'fail',
    },
    {
      id: 'font-discipline',
      label: 'Font Discipline (<= 3 Families)',
      passed: fontDisciplineOk,
      detail: `${fonts.size} font family/families active across scenes.`,
      severity: fontDisciplineOk ? 'pass' : 'warn',
    },
    {
      id: 'scale-hierarchy',
      label: 'Typographic Scale (>= 2.0x)',
      passed: scaleOk,
      detail: `Display-to-micro scale ratio is ${scaleRatio.toFixed(2)}x.`,
      severity: scaleOk ? 'pass' : 'warn',
    },
    {
      id: 'grayscale-contrast',
      label: 'Grayscale Luminance Contrast',
      passed: grayscaleFindings.length === 0,
      detail: `${passingTextLayers}/${totalTextLayersAudited} text layers pass WCAG AA luminance contrast.`,
      severity: grayscaleFindings.length === 0 ? 'pass' : 'fail',
    },
  ];

  const constitutionRaw =
    (noSlop ? 25 : 0) +
    (noMojibake ? 20 : 0) +
    (fontDisciplineOk ? 15 : 5) +
    (scaleOk ? 15 : 5) +
    Math.round((grayscalePassRate / 100) * 25);

  return {
    retentionScore: clamp100(retentionRaw),
    constitutionScore: clamp100(constitutionRaw),
    grayscalePassRate,
    retentionChecks,
    constitutionChecks,
    grayscaleFindings,
    totalTextLayersAudited,
    recommendedDurationSec: Math.min(30, Math.max(8, boards.length * 3)),
    totalDurationSec: Number(totalDurationSec.toFixed(1)),
  };
}
