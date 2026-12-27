import { v4 as uuidv4 } from '../uuid';
import type { Layer, ShapeLayer, TextLayer } from '../../types';

/**
 * Data-Driven & Procedural Motion Engine (Cavalry / Midrender inspired)
 * 1. Parses CSV or JSON datasets safely (zero eval) into editable animated bar/progress chart layers.
 * 2. Generates Grid, Radial, or Linear procedural Duplicator rigs from any selected layer.
 */

export interface MotionDataDatum {
  label: string;
  value: number;
  color?: string;
}

const DEFAULT_CHART_COLORS = ['#f4f4f5', '#a1a1aa', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444'];

/** Parses CSV (`label,value[,color]`) or JSON array of `{ label, value, color? }` safely. */
export function parseMotionDataset(raw: string): MotionDataDatum[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      return arr
        .map((item, idx) => ({
          label: String(item?.label ?? item?.name ?? `Item ${idx + 1}`).trim(),
          value: Number(item?.value ?? item?.count ?? item?.score ?? 0),
          color: typeof item?.color === 'string' ? item.color.trim() : undefined,
        }))
        .filter((d) => Number.isFinite(d.value) && d.label.length > 0);
    } catch {
      return [];
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: MotionDataDatum[] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim().replace(/^["']|["']$/g, ''));
    if (parts.length < 2) {
      continue;
    }
    const num = Number(parts[1]);
    if (i === 0 && Number.isNaN(num)) {
      // Skip CSV header row (e.g., "label,value,color")
      continue;
    }
    if (!Number.isFinite(num)) {
      continue;
    }
    out.push({
      label: parts[0] || `Item ${out.length + 1}`,
      value: num,
      color: parts[2] || undefined,
    });
  }
  return out;
}

export interface AnimatedChartOptions {
  artboardWidth: number;
  artboardHeight: number;
  title?: string;
  staggerSec?: number;
  orientation?: 'horizontal' | 'vertical';
  accentColor?: string;
}

/**
 * Generates editable ShapeLayer bars + TextLayer labels/values with staggered
 * cubic-Bezier entrance keyframes for data-driven social graphics and reels.
 */
export function buildAnimatedChartLayers(data: MotionDataDatum[], options: AnimatedChartOptions): Layer[] {
  if (!data || data.length === 0) {
    return [];
  }
  const W = Math.max(320, options.artboardWidth || 1080);
  const H = Math.max(320, options.artboardHeight || 1080);
  const padX = Math.round(W * 0.09);
  const topY = Math.round(H * 0.16);
  const usableW = W - padX * 2;
  const usableH = H - topY - Math.round(H * 0.12);
  const stagger = Math.max(0.04, options.staggerSec ?? 0.12);
  const maxVal = Math.max(1e-6, ...data.map((d) => Math.max(0, d.value)));
  const layers: Layer[] = [];

  if (options.title?.trim()) {
    layers.push({
      id: `chart_title_${uuidv4().slice(0, 8)}`,
      name: 'Chart Title',
      type: 'text',
      text: options.title.trim(),
      x: padX,
      y: Math.round(H * 0.07),
      width: usableW,
      height: 56,
      fontSize: Math.round(Math.min(W, H) * 0.048),
      fontFamily: 'Inter',
      fontWeight: '700',
      color: '#f4f4f5',
      textAlign: 'left',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      animation: {
        type: 'fade',
        direction: 'up',
        duration: 0.45,
        delay: 0,
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        iterationCount: 1,
      },
    } as TextLayer);
  }

  const orientation = options.orientation || 'horizontal';
  if (orientation === 'vertical') {
    const gap = Math.round(usableW * 0.04);
    const barW = Math.max(24, Math.floor((usableW - gap * (data.length - 1)) / data.length));
    const maxBarH = Math.round(usableH * 0.72);
    const baseLineY = topY + maxBarH + 40;

    data.forEach((d, idx) => {
      const ratio = Math.max(0.03, d.value / maxVal);
      const barH = Math.max(12, Math.round(maxBarH * ratio));
      const x = padX + idx * (barW + gap);
      const y = baseLineY - barH;
      const delay = Number((0.15 + idx * stagger).toFixed(3));
      const color = d.color || options.accentColor || DEFAULT_CHART_COLORS[idx % DEFAULT_CHART_COLORS.length];

      layers.push({
        id: `chart_bar_${uuidv4().slice(0, 8)}`,
        name: `Bar ${d.label}`,
        type: 'rectangle',
        x,
        y,
        width: barW,
        height: barH,
        color,
        cornerRadius: 8,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        animation: {
          type: 'slide',
          direction: 'up',
          duration: 0.55,
          delay,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        },
      } as ShapeLayer);

      layers.push({
        id: `chart_val_${uuidv4().slice(0, 8)}`,
        name: `Value ${d.label}`,
        type: 'text',
        text: String(d.value),
        x,
        y: y - 34,
        width: barW,
        height: 28,
        fontSize: Math.max(16, Math.round(Math.min(W, H) * 0.022)),
        fontFamily: 'Inter',
        fontWeight: '700',
        color: '#f4f4f5',
        textAlign: 'center',
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        animation: {
          type: 'fade',
          duration: 0.35,
          delay: Number((delay + 0.18).toFixed(3)),
          easing: 'ease-out',
          iterationCount: 1,
        },
      } as TextLayer);

      layers.push({
        id: `chart_lbl_${uuidv4().slice(0, 8)}`,
        name: `Label ${d.label}`,
        type: 'text',
        text: d.label,
        x,
        y: baseLineY + 12,
        width: barW,
        height: 28,
        fontSize: Math.max(14, Math.round(Math.min(W, H) * 0.02)),
        fontFamily: 'Inter',
        fontWeight: '500',
        color: '#a1a1aa',
        textAlign: 'center',
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        animation: {
          type: 'fade',
          duration: 0.35,
          delay,
          easing: 'ease-out',
          iterationCount: 1,
        },
      } as TextLayer);
    });
    return layers;
  }

  // Horizontal editorial bars
  const rowStep = Math.max(58, Math.floor(usableH / Math.max(1, data.length)));
  const barH = Math.max(20, Math.min(44, Math.round(rowStep * 0.48)));
  const labelW = Math.round(usableW * 0.28);
  const trackX = padX + labelW;
  const maxBarW = Math.round(usableW * 0.58);

  data.forEach((d, idx) => {
    const ratio = Math.max(0.03, d.value / maxVal);
    const barW = Math.max(12, Math.round(maxBarW * ratio));
    const y = topY + idx * rowStep;
    const delay = Number((0.15 + idx * stagger).toFixed(3));
    const color = d.color || options.accentColor || DEFAULT_CHART_COLORS[idx % DEFAULT_CHART_COLORS.length];

    layers.push({
      id: `chart_lbl_${uuidv4().slice(0, 8)}`,
      name: `Label ${d.label}`,
      type: 'text',
      text: d.label,
      x: padX,
      y: y + Math.round((barH - 24) / 2),
      width: labelW - 14,
      height: 28,
      fontSize: Math.max(16, Math.round(Math.min(W, H) * 0.024)),
      fontFamily: 'Inter',
      fontWeight: '600',
      color: '#e4e4e7',
      textAlign: 'left',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      animation: {
        type: 'fade',
        duration: 0.35,
        delay,
        easing: 'ease-out',
        iterationCount: 1,
      },
    } as TextLayer);

    layers.push({
      id: `chart_bar_${uuidv4().slice(0, 8)}`,
      name: `Bar ${d.label}`,
      type: 'rectangle',
      x: trackX,
      y,
      width: barW,
      height: barH,
      color,
      cornerRadius: 6,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      animation: {
        type: 'slide',
        direction: 'left',
        duration: 0.55,
        delay,
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        iterationCount: 1,
      },
    } as ShapeLayer);

    layers.push({
      id: `chart_val_${uuidv4().slice(0, 8)}`,
      name: `Value ${d.label}`,
      type: 'text',
      text: String(d.value),
      x: trackX + barW + 14,
      y: y + Math.round((barH - 24) / 2),
      width: 96,
      height: 28,
      fontSize: Math.max(16, Math.round(Math.min(W, H) * 0.024)),
      fontFamily: 'Inter',
      fontWeight: '700',
      color: '#f4f4f5',
      textAlign: 'left',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      animation: {
        type: 'fade',
        duration: 0.35,
        delay: Number((delay + 0.16).toFixed(3)),
        easing: 'ease-out',
        iterationCount: 1,
      },
    } as TextLayer);
  });

  return layers;
}

export interface ProceduralDuplicatorConfig {
  mode: 'grid' | 'radial' | 'linear';
  count: number; // total clones (excluding original) or total items in grid
  columns?: number;
  spacingX?: number;
  spacingY?: number;
  radius?: number;
  rotationStepDeg?: number;
  scaleStep?: number; // multiplier delta per index, e.g. 0 or -0.05
  staggerDelaySec?: number;
}

/**
 * Cavalry-inspired Procedural Duplicator.
 * Generates deterministic clones arranged in a grid, radial ring, or linear stack with progressive stagger.
 */
export function buildProceduralDuplicatorLayers(source: Layer, config: ProceduralDuplicatorConfig): Layer[] {
  const clones: Layer[] = [];
  const count = Math.max(1, Math.min(36, Math.round(config.count)));
  const stagger = Math.max(0, config.staggerDelaySec ?? 0.06);
  const rotStep = config.rotationStepDeg ?? 0;
  const scaleStep = config.scaleStep ?? 0;
  const baseDelay = source.animation?.delay ?? 0;
  const cx = source.x + source.width / 2;
  const cy = source.y + source.height / 2;

  for (let i = 1; i <= count; i++) {
    let x = source.x;
    let y = source.y;
    let extraRot = rotStep * i;

    if (config.mode === 'radial') {
      const radius = config.radius ?? Math.max(source.width, source.height) * 1.4;
      const angle = (i / (count + 1)) * Math.PI * 2;
      x = cx + Math.cos(angle) * radius - source.width / 2;
      y = cy + Math.sin(angle) * radius - source.height / 2;
      extraRot += (angle * 180) / Math.PI;
    } else if (config.mode === 'grid') {
      const cols = Math.max(2, Math.round(config.columns ?? Math.ceil(Math.sqrt(count + 1))));
      const sx = config.spacingX ?? source.width * 1.2;
      const sy = config.spacingY ?? source.height * 1.2;
      const col = i % cols;
      const row = Math.floor(i / cols);
      x = source.x + col * sx;
      y = source.y + row * sy;
    } else {
      const sx = config.spacingX ?? source.width * 0.65;
      const sy = config.spacingY ?? 0;
      x = source.x + i * sx;
      y = source.y + i * sy;
    }

    const scaleMul = Math.max(0.2, 1 + scaleStep * i);
    const w = Math.max(4, Math.round(source.width * scaleMul));
    const h = Math.max(4, Math.round(source.height * scaleMul));

    clones.push({
      ...source,
      id: `dup_${uuidv4().slice(0, 8)}`,
      name: `${source.name || source.type} #${i + 1}`,
      x: Math.round(x),
      y: Math.round(y),
      width: w,
      height: h,
      rotation: (source.rotation || 0) + extraRot,
      animation: {
        ...(source.animation || {
          type: 'zoom',
          duration: 0.45,
          delay: 0,
          easing: 'expo-out',
          iterationCount: 1,
        }),
        delay: Number((baseDelay + i * stagger).toFixed(3)),
      },
    } as Layer);
  }

  return clones;
}
