import { Layer, TextLayer, ImageLayer, ShapeLayer } from '../types';

export type CoverCheckStatus = 'pass' | 'warn';

export interface AlbumCoverCheckItem {
  id: 'aspect-ratio' | 'title-contrast' | 'thumbnail-scale' | 'focal-anchor';
  label: string;
  status: CoverCheckStatus;
  metric: string;
  summary: string;
  guidance: string;
}

export interface FocalWeightHotspot {
  id: string;
  label: string;
  kind: 'subject' | 'headline' | 'accent';
  /** Normalized center X (0..1) */
  cx: number;
  /** Normalized center Y (0..1) */
  cy: number;
  /** Normalized radius (0.08..0.38) */
  radius: number;
  /** Relative visual weight (0.25..1) */
  weight: number;
}

export interface AutomaticAlbumCoverReport {
  isRuleBased: true;
  methodologyNote: string;
  canvasWidth: number;
  canvasHeight: number;
  isSquare: boolean;
  isStreamingDspResolution: boolean;
  passCount: number;
  totalChecks: number;
  checks: AlbumCoverCheckItem[];
  hotspots: FocalWeightHotspot[];
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function parseHexColor(hex?: string | null): Rgb | null {
  if (!hex || typeof hex !== 'string') {
    return null;
  }
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3 && /^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if ((clean.length === 6 || clean.length === 8) && /^[0-9a-fA-F]{6,8}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

function relativeLuminance({ r, g, b }: Rgb): number {
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHexColor(hexA);
  const rgbB = parseHexColor(hexB);
  if (!rgbA || !rgbB) {
    return 1;
  }
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return +((lighter + 0.05) / (darker + 0.05)).toFixed(2);
}

function isDecorativeAtmosphereImage(layer: ImageLayer): boolean {
  const name = (layer.name || '').toLowerCase();
  const src = (layer.src || '').toLowerCase();
  if (src.startsWith('data:image/svg+xml')) {
    if (
      name.includes('glow') ||
      name.includes('halo') ||
      name.includes('grain') ||
      name.includes('texture') ||
      name.includes('vignette') ||
      name.includes('aura') ||
      name.includes('overlay')
    ) {
      return true;
    }
  }
  return false;
}

function getEffectiveBackdropHex(
  target: { x: number; y: number; width: number; height: number; zIndex?: number },
  allLayers: Layer[],
  canvasBackgroundColor: string
): string {
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  const targetIndex = allLayers.findIndex((l) => l === (target as unknown as Layer));

  // Walk downward from just behind the text layer to find any opaque backing card/shape
  for (let i = targetIndex - 1; i >= 0; i--) {
    const l = allLayers[i];
    if (l.visible === false || (l.opacity !== undefined && l.opacity < 0.65)) {
      continue;
    }
    if (l.type === 'rectangle' || l.type === 'circle') {
      const shape = l as ShapeLayer;
      const fill = shape.color;
      if (
        fill &&
        fill !== 'transparent' &&
        parseHexColor(fill) &&
        cx >= shape.x &&
        cx <= shape.x + shape.width &&
        cy >= shape.y &&
        cy <= shape.y + shape.height
      ) {
        return fill;
      }
    }
  }
  return canvasBackgroundColor || '#0A0A0C';
}

/**
 * Deterministic, local rule-based check inspired by album-art visual hierarchy principles:
 * - Streaming square format & 3000x3000 DSP readiness
 * - Primary title WCAG luminance contrast
 * - 64px playlist thumbnail legibility threshold
 * - Focal subject anchor & rule-based visual weight map (NOT AI and NOT human eye-tracking)
 */
export function runAutomaticAlbumCoverCheck(
  layers: Layer[],
  canvasWidth: number,
  canvasHeight: number,
  canvasBackgroundColor: string
): AutomaticAlbumCoverReport {
  const safeW = Math.max(1, canvasWidth || 1080);
  const safeH = Math.max(1, canvasHeight || 1080);
  const visibleLayers = (Array.isArray(layers) ? layers : []).filter((l) => l && l.visible !== false);

  const isSquare = Math.abs(safeW - safeH) <= 2;
  const isStreamingDspResolution = isSquare && safeW >= 3000 && safeH >= 3000;

  // 1. Aspect Ratio & DSP Spec Check
  const aspectCheck: AlbumCoverCheckItem = {
    id: 'aspect-ratio',
    label: 'Square Format & DSP Spec',
    status: isSquare ? 'pass' : 'warn',
    metric: `${Math.round(safeW)} x ${Math.round(safeH)} px`,
    summary: isStreamingDspResolution
      ? 'Square 1:1 at 3000x3000+ DSP master resolution.'
      : isSquare
        ? 'Square 1:1 ratio ready. Scale to 3000x3000 before Spotify/Apple Music upload.'
        : 'Non-square canvas. Streaming platforms crop album covers to 1:1 square.',
    guidance: isSquare
      ? 'Use the 1-click 3000x3000 button below before final PNG/JPG export.'
      : 'Switch to 1:1 square (1080x1080 for drafting, 3000x3000 for distribution).',
  };

  // Identify visible text layers and pick the primary display headline
  const textLayers = visibleLayers.filter(
    (l): l is TextLayer =>
      l.type === 'text' && typeof (l as TextLayer).text === 'string' && (l as TextLayer).text.trim().length > 0
  );

  const sortedByProminence = [...textLayers].sort((a, b) => {
    const aSize = (a.fontSize || 24) * (String(a.fontWeight || '').includes('9') || a.fontWeight === 'bold' ? 1.15 : 1);
    const bSize = (b.fontSize || 24) * (String(b.fontWeight || '').includes('9') || b.fontWeight === 'bold' ? 1.15 : 1);
    return bSize - aSize;
  });

  const primaryTitle = sortedByProminence[0];

  // 2. Primary Title Contrast Check
  let contrastCheck: AlbumCoverCheckItem;
  if (!primaryTitle) {
    contrastCheck = {
      id: 'title-contrast',
      label: 'Primary Title Contrast',
      status: 'pass',
      metric: 'Text-free cover',
      summary: 'No text layer detected (pure visual / photographic cover).',
      guidance:
        'Text-free covers work best for established artists; breaking artists usually benefit from clear artist/title text.',
    };
  } else {
    const bgHex = getEffectiveBackdropHex(primaryTitle, visibleLayers, canvasBackgroundColor);
    const fgHex = primaryTitle.color || '#FFFFFF';
    const ratio = computeContrastRatio(fgHex, bgHex);
    const isLargeDisplay = (primaryTitle.fontSize || 0) / safeW >= 0.065;
    const threshold = isLargeDisplay ? 3.5 : 4.5;
    const passes = ratio >= threshold;

    contrastCheck = {
      id: 'title-contrast',
      label: 'Primary Title Contrast',
      status: passes ? 'pass' : 'warn',
      metric: `${ratio}:1 (${fgHex.toUpperCase()} on ${bgHex.toUpperCase()})`,
      summary: passes
        ? `Primary title "${primaryTitle.text.slice(0, 26)}" separates cleanly from its backdrop.`
        : `Primary title contrast (${ratio}:1) is low against ${bgHex.toUpperCase()}.`,
      guidance: passes
        ? 'High color contrast stops scrolling faster in crowded streaming feeds.'
        : 'Increase brightness separation between title color and backdrop, or add a dark/light backing strip.',
    };
  }

  // 3. 64px Streaming Thumbnail Readability Check
  let thumbnailCheck: AlbumCoverCheckItem;
  if (!primaryTitle) {
    thumbnailCheck = {
      id: 'thumbnail-scale',
      label: '64px Thumbnail Readability',
      status: 'pass',
      metric: 'Visual-led',
      summary: 'No small headline text to blur at 64px playlist size.',
      guidance: 'Verify your main visual silhouette reads cleanly in the 64px Spotify row preview.',
    };
  } else {
    const sizeRatio = (primaryTitle.fontSize || 0) / safeW;
    const renderedAt64 = +(sizeRatio * 64).toFixed(1);
    const passes = sizeRatio >= 0.062;
    thumbnailCheck = {
      id: 'thumbnail-scale',
      label: '64px Thumbnail Readability',
      status: passes ? 'pass' : 'warn',
      metric: `${renderedAt64}px cap height at 64px`,
      summary: passes
        ? `Title scales to ~${renderedAt64}px in a 64px playlist row — legible without zooming.`
        : `Primary title shrinks to ~${renderedAt64}px at 64px — risks disappearing in streaming queues.`,
      guidance: passes
        ? 'Keep secondary metadata concise so the main title stays unmistakable.'
        : 'Increase primary title size to at least 7% of canvas width (~76px on a 1080px canvas).',
    };
  }

  // 4. Focal Subject & Gaze Anchor Check
  const subjectImages = visibleLayers.filter(
    (l): l is ImageLayer => l.type === 'image' && !isDecorativeAtmosphereImage(l as ImageLayer)
  );
  const canvasArea = safeW * safeH;
  const heroImage = [...subjectImages].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const heroCoverage = heroImage ? Math.min(1, (heroImage.width * heroImage.height) / canvasArea) : 0;
  const isTypeDominant =
    !!primaryTitle && (primaryTitle.fontSize || 0) / safeW >= 0.095 && primaryTitle.width / safeW >= 0.45;
  const hasStrongFocalAnchor = heroCoverage >= 0.16 || isTypeDominant;

  const focalCheck: AlbumCoverCheckItem = {
    id: 'focal-anchor',
    label: 'Focal Subject & Hierarchy',
    status: hasStrongFocalAnchor ? 'pass' : 'warn',
    metric: heroImage
      ? `${Math.round(heroCoverage * 100)}% hero frame`
      : isTypeDominant
        ? 'Type-dominant cover'
        : 'No primary anchor',
    summary: heroImage
      ? heroCoverage >= 0.16
        ? `Hero visual "${heroImage.name || 'Image'}" commands ${Math.round(heroCoverage * 100)}% of the frame.`
        : `Hero visual only covers ${Math.round(heroCoverage * 100)}% of the frame — may feel distant at mobile scale.`
      : isTypeDominant
        ? 'Oversized centerpiece typography acts as the sole focal anchor.'
        : 'No dominant subject image or oversized typographic anchor detected.',
    guidance: hasStrongFocalAnchor
      ? 'Strong single-anchor covers hold attention across streaming grids, vinyl sleeves, and tour merch.'
      : 'Scale up your central portrait/object cutout to 25-60% of the canvas or commit to bold centerpiece type.',
  };

  // Build deterministic rule-based focal-weight hotspots (up to 4)
  const hotspots: FocalWeightHotspot[] = [];

  if (heroImage) {
    const cx = Math.max(0.08, Math.min(0.92, (heroImage.x + heroImage.width / 2) / safeW));
    // Faces/subjects typically pull gaze slightly toward upper-center of the cutout
    const cy = Math.max(0.1, Math.min(0.9, (heroImage.y + heroImage.height * 0.42) / safeH));
    hotspots.push({
      id: `hs-subject-${heroImage.id}`,
      label: heroImage.name || 'Hero Subject',
      kind: 'subject',
      cx,
      cy,
      radius: Math.max(0.16, Math.min(0.34, Math.sqrt(heroCoverage) * 0.46)),
      weight: 1,
    });
  }

  if (primaryTitle) {
    const cx = Math.max(0.1, Math.min(0.9, (primaryTitle.x + primaryTitle.width / 2) / safeW));
    const cy = Math.max(
      0.08,
      Math.min(0.92, (primaryTitle.y + (primaryTitle.height || primaryTitle.fontSize || 80) / 2) / safeH)
    );
    hotspots.push({
      id: `hs-title-${primaryTitle.id}`,
      label: `Title: ${primaryTitle.text.slice(0, 18)}`,
      kind: 'headline',
      cx,
      cy,
      radius: Math.max(0.14, Math.min(0.28, ((primaryTitle.fontSize || 80) / safeW) * 1.45)),
      weight: heroImage ? 0.85 : 1,
    });
  }

  // Secondary text or badge accent hotspots (top 2)
  const secondaryTexts = sortedByProminence.slice(1, 3);
  for (const sec of secondaryTexts) {
    if ((sec.fontSize || 0) / safeW < 0.022) {
      continue;
    }
    const cx = Math.max(0.08, Math.min(0.92, (sec.x + sec.width / 2) / safeW));
    const cy = Math.max(0.08, Math.min(0.92, (sec.y + (sec.height || sec.fontSize || 32) / 2) / safeH));
    hotspots.push({
      id: `hs-accent-${sec.id}`,
      label: sec.text.slice(0, 18),
      kind: 'accent',
      cx,
      cy,
      radius: 0.11,
      weight: 0.45,
    });
  }

  const checks: AlbumCoverCheckItem[] = [aspectCheck, contrastCheck, thumbnailCheck, focalCheck];
  const passCount = checks.filter((c) => c.status === 'pass').length;

  return {
    isRuleBased: true,
    methodologyNote:
      'Automatic rule-based check (geometry, luminance contrast, and scale — not AI or human eye-tracking).',
    canvasWidth: safeW,
    canvasHeight: safeH,
    isSquare,
    isStreamingDspResolution,
    passCount,
    totalChecks: checks.length,
    checks,
    hotspots,
  };
}

/**
 * Proportionally scales every layer on an artboard to a target square dimension
 * (e.g. 1080x1080 -> 3000x3000 for Spotify / Apple Music / DistroKid distribution).
 */
export function scaleLayersProportionallyForSquare(
  layers: Layer[],
  fromWidth: number,
  fromHeight: number,
  targetSize = 3000
): Layer[] {
  const safeFromW = Math.max(1, fromWidth || 1080);
  const safeFromH = Math.max(1, fromHeight || 1080);
  const scale = targetSize / Math.max(safeFromW, safeFromH);
  const offsetX = (targetSize - safeFromW * scale) / 2;
  const offsetY = (targetSize - safeFromH * scale) / 2;

  return layers.map((layer) => {
    const next: any = {
      ...layer,
      x: Math.round(layer.x * scale + offsetX),
      y: Math.round(layer.y * scale + offsetY),
      width: Math.max(1, Math.round(layer.width * scale)),
      height: Math.max(1, Math.round(layer.height * scale)),
    };

    if (typeof next.fontSize === 'number') {
      next.fontSize = Math.max(8, Math.round(next.fontSize * scale));
    }
    if (typeof next.letterSpacing === 'number') {
      next.letterSpacing = +(next.letterSpacing * scale).toFixed(2);
    }
    if (typeof next.cornerRadius === 'number') {
      next.cornerRadius = Math.round(next.cornerRadius * scale);
    }
    if (next.stroke && typeof next.stroke.width === 'number') {
      next.stroke = { ...next.stroke, width: +(next.stroke.width * scale).toFixed(2) };
    }
    if (next.shadow && next.shadow.enabled) {
      next.shadow = {
        ...next.shadow,
        blur: Math.round((next.shadow.blur || 0) * scale),
        offsetX: Math.round((next.shadow.offsetX || 0) * scale),
        offsetY: Math.round((next.shadow.offsetY || 0) * scale),
      };
    }

    return next as Layer;
  });
}
