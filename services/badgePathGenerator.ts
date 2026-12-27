/**
 * Pro Curved Badges, Seals & Stamps Generator
 *
 * Mathematically concentric vector seal & curved arc typography engine.
 * Supports 5 true SVG perimeter geometries (double-ring, scalloped-wax,
 * notched-stamp, dashed-stitch, swiss-ticks), 8 commercial design archetypes,
 * transparent rubber-stamp mode, exact `buildCurvedTextGeometry` alignment,
 * grouped multi-layer editable canvas insertion, and standalone crisp SVG export.
 */

import { Layer, TextLayer, ShapeLayer, ImageLayer } from '../types';
import { v4 as uuidv4 } from '../utils/uuid';
import { buildCurvedTextGeometry } from '../utils/curvedTextPath';

export type BadgeFrameStyle = 'double-ring' | 'scalloped-wax' | 'notched-stamp' | 'dashed-stitch' | 'swiss-ticks';

export type BadgeCategory = 'streetwear' | 'luxury' | 'vintage' | 'minimal' | 'music' | 'organic';

export interface BadgeConfig {
  id: string;
  name: string;
  category: BadgeCategory;
  frameStyle: BadgeFrameStyle;
  description: string;
  /** Primary ink / border / curved typography color */
  primaryColor: string;
  /** Seal fill background color (ignored when transparentFill is true) */
  secondaryColor: string;
  /** Accent color for ornaments, inner core rule, or subtitle */
  accentColor: string;
  /** When true, omits solid background fill so the seal stamps cleanly over photos & apparel */
  transparentFill?: boolean;
  /** Optional subtle vintage rubber-stamp tilt angle in degrees (e.g. -8) */
  stampRotation?: number;
  topText: string;
  centerText: string;
  subtitleText?: string;
  bottomText: string;
  fontFamily: string;
  letterSpacing?: number;
}

export const BADGE_FRAME_STYLES: Array<{ id: BadgeFrameStyle; label: string }> = [
  { id: 'double-ring', label: 'Double Ring' },
  { id: 'scalloped-wax', label: 'Wax Seal' },
  { id: 'notched-stamp', label: 'Stamp Edge' },
  { id: 'dashed-stitch', label: 'Stitch Patch' },
  { id: 'swiss-ticks', label: 'Swiss Ticks' },
];

export const BADGE_PRESETS: BadgeConfig[] = [
  {
    id: 'streetwearHeavy',
    name: '450GSM Streetwear Seal',
    category: 'streetwear',
    frameStyle: 'dashed-stitch',
    description: 'Heavyweight chest patch with stitched inner track and bold geometric arc lettering',
    primaryColor: '#F5F5F2',
    secondaryColor: '#111216',
    accentColor: '#E6FF00',
    transparentFill: false,
    topText: 'HEAVYWEIGHT 450GSM · LAGOS',
    centerText: 'STREET HEART',
    subtitleText: 'DROP 004',
    bottomText: 'OFFICIAL CAPSULE EDITION',
    fontFamily: 'Space Grotesk',
    letterSpacing: 3.5,
  },
  {
    id: 'atelierWax',
    name: 'Maison Luxury Wax Seal',
    category: 'luxury',
    frameStyle: 'scalloped-wax',
    description: '24-lobe scalloped medallion with champagne gold hairlines and classic serif type',
    primaryColor: '#D4AF37',
    secondaryColor: '#151210',
    accentColor: '#F6E7C1',
    transparentFill: false,
    topText: 'MAISON DE PARFUM · PARIS',
    centerText: 'NOIR',
    subtitleText: 'EAU DE CEDRE',
    bottomText: 'EDITION LIMITEE · MMXXVII',
    fontFamily: 'Cinzel',
    letterSpacing: 4,
  },
  {
    id: 'rubberApproved',
    name: 'Verified Ink Stamp',
    category: 'vintage',
    frameStyle: 'notched-stamp',
    description: 'Transparent vermilion ink stamp designed to overlay directly on flyers and mockups',
    primaryColor: '#DC2626',
    secondaryColor: '#FFFFFF',
    accentColor: '#EF4444',
    transparentFill: true,
    stampRotation: -8,
    topText: 'AUTHENTIC · VERIFIED',
    centerText: 'ORIGINAL',
    subtitleText: '100% CERTIFIED',
    bottomText: 'OFFICIAL STUDIO SEAL',
    fontFamily: 'Montserrat',
    letterSpacing: 3.5,
  },
  {
    id: 'roasteryStamp',
    name: 'Artisan Roastery Stamp',
    category: 'vintage',
    frameStyle: 'double-ring',
    description: 'Warm espresso concentric seal built for coffee bags, bakery boxes, and print labels',
    primaryColor: '#2B1D14',
    secondaryColor: '#F5EFE2',
    accentColor: '#9A6338',
    transparentFill: false,
    topText: 'SINGLE ORIGIN ARABICA',
    centerText: 'KANO ROAST',
    subtitleText: 'SMALL BATCH',
    bottomText: 'ROASTED FRESH · EST. 2026',
    fontFamily: 'Playfair Display',
    letterSpacing: 3,
  },
  {
    id: 'swissMinimal',
    name: 'Swiss Modernist Mark',
    category: 'minimal',
    frameStyle: 'swiss-ticks',
    description: 'Calibrated architectural crosshair seal with monochrome Swiss grotesk precision',
    primaryColor: '#0A0A0C',
    secondaryColor: '#FAFAFA',
    accentColor: '#52525B',
    transparentFill: false,
    topText: 'DESIGN SYSTEMS · ZURICH',
    centerText: 'STUDIO 01',
    subtitleText: 'ARCHIVE',
    bottomText: 'EDITION 2027 · SERIES A',
    fontFamily: 'Inter',
    letterSpacing: 4,
  },
  {
    id: 'varsityCrest',
    name: 'Varsity Heavyweight Crest',
    category: 'streetwear',
    frameStyle: 'double-ring',
    description: 'Heritage forest and vintage cream collegiate seal for hoodies, caps, and team merch',
    primaryColor: '#F4EFE6',
    secondaryColor: '#133126',
    accentColor: '#E0A82E',
    transparentFill: false,
    topText: 'CHAMPIONSHIP DIVISION',
    centerText: 'VARSITY',
    subtitleText: 'DEPT. 26',
    bottomText: 'ALL-STAR ATHLETIC CLUB',
    fontFamily: 'Anton',
    letterSpacing: 3,
  },
  {
    id: 'recordVinyl',
    name: 'Vinyl & Tour Pressing',
    category: 'music',
    frameStyle: 'notched-stamp',
    description: 'High-contrast nocturnal seal crafted for Afrobeats tours, vinyl sleeves, and DJ flyers',
    primaryColor: '#F8FAFC',
    secondaryColor: '#0C0C14',
    accentColor: '#F59E0B',
    transparentFill: false,
    topText: 'HIGH FIDELITY · 33 RPM',
    centerText: 'LAGOS LIVE',
    subtitleText: 'SIDE A',
    bottomText: 'LIMITED STEREO PRESSING',
    fontFamily: 'Outfit',
    letterSpacing: 3.5,
  },
  {
    id: 'ecoOrganic',
    name: 'Botanical Craft Seal',
    category: 'organic',
    frameStyle: 'scalloped-wax',
    description: 'Scalloped natural-packaging emblem for skincare bottles, organic food, and eco boxes',
    primaryColor: '#1F3A2E',
    secondaryColor: '#EFECE4',
    accentColor: '#B85D3B',
    transparentFill: false,
    topText: '100% COLD PRESSED',
    centerText: 'BOTANICAL',
    subtitleText: 'PURE FORMULA',
    bottomText: 'SMALL BATCH · SUSTAINABLE',
    fontFamily: 'Playfair Display',
    letterSpacing: 3,
  },
];

// ---------------------------------------------------------------------------
// Parametric SVG Seal Geometry (400 x 400 normalized coordinate space)
// ---------------------------------------------------------------------------

/** Smooth 24-lobe scalloped wax/award medallion SVG path centered at (cx, cy). */
export function buildScallopedSealPath(cx = 200, cy = 200, outerR = 190, lobes = 24, depth = 9): string {
  const steps = lobes * 2;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < steps; i += 1) {
    const angle = (i * Math.PI * 2) / steps - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : outerR - depth;
    pts.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
  }
  let d = '';
  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[(i - 1 + pts.length) % pts.length]!;
    const curr = pts[i]!;
    const next = pts[(i + 1) % pts.length]!;
    const midStartX = (prev.x + curr.x) / 2;
    const midStartY = (prev.y + curr.y) / 2;
    const midEndX = (curr.x + next.x) / 2;
    const midEndY = (curr.y + next.y) / 2;
    if (i === 0) {
      d += `M ${midStartX.toFixed(2)} ${midStartY.toFixed(2)} `;
    }
    d += `Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midEndX.toFixed(2)} ${midEndY.toFixed(2)} `;
  }
  return `${d}Z`;
}

/** Crisp 36-tooth serrated postage / rubber-stamp SVG path centered at (cx, cy). */
export function buildNotchedStampPath(cx = 200, cy = 200, outerR = 190, teeth = 36, depth = 7.5): string {
  const steps = teeth * 2;
  const parts: string[] = [];
  for (let i = 0; i < steps; i += 1) {
    const angle = (i * Math.PI * 2) / steps - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : outerR - depth;
    const x = (cx + Math.cos(angle) * r).toFixed(2);
    const y = (cy + Math.sin(angle) * r).toFixed(2);
    parts.push(`${i === 0 ? 'M' : 'L'} ${x} ${y}`);
  }
  return `${parts.join(' ')} Z`;
}

/** Sharp 4-point editorial star ornament centered at (cx, cy). */
export function buildFourPointStarPath(cx: number, cy: number, outerR = 9, innerR = 3): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(
      `${i === 0 ? 'M' : 'L'} ${(cx + Math.cos(angle) * r).toFixed(2)} ${(cy + Math.sin(angle) * r).toFixed(2)}`
    );
  }
  return `${pts.join(' ')} Z`;
}

/** Concentric SVG circle path centered at (cx, cy) with radius r. */
export function buildCirclePath(cx = 200, cy = 200, r = 186): string {
  return `M ${(cx - r).toFixed(2)} ${cy.toFixed(2)} A ${r} ${r} 0 1 0 ${(cx + r).toFixed(2)} ${cy.toFixed(2)} A ${r} ${r} 0 1 0 ${(cx - r).toFixed(2)} ${cy.toFixed(2)} Z`;
}

/** Swiss crosshair ticks at 12, 3, 6, and 9 o'clock around the outer channel. */
export function buildSwissTicksPath(cx = 200, cy = 200, innerR = 171, outerR = 186): string {
  const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  return angles
    .map((a) => {
      const x1 = (cx + Math.cos(a) * innerR).toFixed(2);
      const y1 = (cy + Math.sin(a) * innerR).toFixed(2);
      const x2 = (cx + Math.cos(a) * outerR).toFixed(2);
      const y2 = (cy + Math.sin(a) * outerR).toFixed(2);
      return `M ${x1} ${y1} L ${x2} ${y2}`;
    })
    .join(' ');
}

function escapeSvgText(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getOuterPerimeterPath(frameStyle: BadgeFrameStyle): string {
  if (frameStyle === 'scalloped-wax') {
    return buildScallopedSealPath(200, 200, 190, 24, 9);
  }
  if (frameStyle === 'notched-stamp') {
    return buildNotchedStampPath(200, 200, 190, 36, 7.5);
  }
  return buildCirclePath(200, 200, 188);
}

/**
 * Renders a pixel-accurate, standalone SVG preview/stamp of the badge using true circular <textPath>
 * so sidebar thumbnails, live interactive customizer, and 1-click vector stamps match the canvas 1:1.
 */
export function renderBadgeToSvgString(badge: BadgeConfig, uid = 'preview'): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  const outerPath = getOuterPerimeterPath(badge.frameStyle);
  const fillBg = badge.transparentFill ? 'none' : badge.secondaryColor;
  const ink = badge.primaryColor;
  const accent = badge.accentColor || badge.primaryColor;
  const font = escapeSvgText(badge.fontFamily || 'Space Grotesk');
  const tracking = badge.letterSpacing ?? 3.5;

  const topStr = escapeSvgText((badge.topText || '').toUpperCase().trim());
  const centerStr = escapeSvgText((badge.centerText || '').toUpperCase().trim());
  const subStr = escapeSvgText((badge.subtitleText || '').toUpperCase().trim());
  const bottomStr = escapeSvgText((badge.bottomText || '').toUpperCase().trim());

  const centerLen = Math.max(1, (badge.centerText || '').trim().length);
  const centerFontSize = centerLen > 12 ? 26 : centerLen > 8 ? 32 : centerLen > 5 ? 38 : 44;

  // Exact non-degenerate 210-degree concentric circle text paths:
  // Top arc clockwise over 12 o'clock (r = 136 -> optical midline ~144)
  // Bottom arc counter-clockwise right-side-up under 6 o'clock (r = 152 -> optical midline ~144)
  const topR = 136;
  const botR = 152;
  const topDx = (topR * 0.9659258).toFixed(2);
  const topDy = (topR * 0.258819).toFixed(2);
  const botDx = (botR * 0.9659258).toFixed(2);
  const botDy = (botR * 0.258819).toFixed(2);
  const topArcD = `M ${(200 - Number(topDx)).toFixed(2)} ${(200 + Number(topDy)).toFixed(2)} A ${topR} ${topR} 0 1 1 ${(200 + Number(topDx)).toFixed(2)} ${(200 + Number(topDy)).toFixed(2)}`;
  const botArcD = `M ${(200 - Number(botDx)).toFixed(2)} ${(200 - Number(botDy)).toFixed(2)} A ${botR} ${botR} 0 1 0 ${(200 + Number(botDx)).toFixed(2)} ${(200 - Number(botDy)).toFixed(2)}`;

  const leftStar = buildFourPointStarPath(56, 200, 7.5, 2.5);
  const rightStar = buildFourPointStarPath(344, 200, 7.5, 2.5);
  const innerRingDash = badge.frameStyle === 'dashed-stitch' ? '6 5' : undefined;
  const swissTicks = badge.frameStyle === 'swiss-ticks' ? buildSwissTicksPath(200, 200, 169, 186) : '';
  const rotAttr = badge.stampRotation ? ` transform="rotate(${badge.stampRotation} 200 200)"` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 400" width="400" height="400" role="img" aria-label="${escapeSvgText(badge.name)}">
  <defs>
    <path id="kt-top-${safeUid}" d="${topArcD}" fill="none" />
    <path id="kt-bot-${safeUid}" d="${botArcD}" fill="none" />
  </defs>
  <g${rotAttr}>
    <!-- Outer Seal Frame -->
    <path d="${outerPath}" fill="${fillBg}" stroke="${ink}" stroke-width="${badge.frameStyle === 'double-ring' ? 5 : 3.5}" stroke-linejoin="round" />

    <!-- Inner Concentric Track Ring -->
    <circle cx="200" cy="200" r="172" fill="none" stroke="${ink}" stroke-width="${badge.frameStyle === 'dashed-stitch' ? 2.2 : 1.75}" stroke-opacity="0.88"${innerRingDash ? ` stroke-dasharray="${innerRingDash}"` : ''} />

    ${swissTicks ? `<path d="${swissTicks}" stroke="${accent}" stroke-width="2.5" stroke-linecap="round" />` : ''}

    <!-- Inner Core Medallion Ring -->
    <circle cx="200" cy="200" r="114" fill="${badge.transparentFill ? 'none' : ink}" fill-opacity="${badge.transparentFill ? 0 : 0.06}" stroke="${ink}" stroke-width="2" stroke-opacity="0.9" />
    <circle cx="200" cy="200" r="106" fill="none" stroke="${accent}" stroke-width="1" stroke-opacity="0.55" stroke-dasharray="2.5 3.5" />

    <!-- 3 & 9 O'Clock Ornamental Star Dividers -->
    <path d="${leftStar}" fill="${accent}" />
    <path d="${rightStar}" fill="${accent}" />

    <!-- Horizontal Framing Rules Inside Core -->
    <line x1="124" y1="${subStr ? 156 : 164}" x2="276" y2="${subStr ? 156 : 164}" stroke="${accent}" stroke-width="1.25" stroke-opacity="0.65" />
    <line x1="124" y1="${subStr ? 248 : 236}" x2="276" y2="${subStr ? 248 : 236}" stroke="${accent}" stroke-width="1.25" stroke-opacity="0.65" />

    <!-- Top Curved Arc Typography -->
    ${
      topStr
        ? `<text fill="${ink}" font-family="${font}, Inter, sans-serif" font-size="18.5" font-weight="800" letter-spacing="${tracking}" text-anchor="middle">
      <textPath href="#kt-top-${safeUid}" xlink:href="#kt-top-${safeUid}" startOffset="50%">${topStr}</textPath>
    </text>`
        : ''
    }

    <!-- Center Hero Wordmark -->
    ${
      centerStr
        ? `<text x="200" y="${subStr ? 204 : 213}" fill="${ink}" font-family="${font}, Inter, sans-serif" font-size="${centerFontSize}" font-weight="900" letter-spacing="2.5" text-anchor="middle">${centerStr}</text>`
        : ''
    }

    <!-- Optional Inner Subtitle -->
    ${
      subStr
        ? `<text x="200" y="232" fill="${accent}" font-family="${font}, Inter, sans-serif" font-size="12.5" font-weight="800" letter-spacing="3.5" text-anchor="middle">${subStr}</text>`
        : ''
    }

    <!-- Bottom Curved Arc Typography (Right-Side-Up) -->
    ${
      bottomStr
        ? `<text fill="${ink}" fill-opacity="0.92" font-family="${font}, Inter, sans-serif" font-size="17" font-weight="700" letter-spacing="${Math.max(1.5, tracking - 0.5)}" text-anchor="middle">
      <textPath href="#kt-bot-${safeUid}" xlink:href="#kt-bot-${safeUid}" startOffset="50%">${bottomStr}</textPath>
    </text>`
        : ''
    }
  </g>
</svg>`;
}

/**
 * Generates a single crisp vector SVG ImageLayer stamp (ideal for 1-click dragging onto mockups or photos).
 */
export function generateStampImageLayer(
  badge: BadgeConfig,
  canvasWidth: number = 1080,
  canvasHeight: number = 1080
): ImageLayer {
  const size = Math.round(Math.min(canvasWidth, canvasHeight) * 0.48);
  const svg = renderBadgeToSvgString(badge, uuidv4().slice(0, 6));
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return {
    id: `badge_stamp_${uuidv4().slice(0, 8)}`,
    type: 'image',
    name: `${badge.name} (Vector Stamp)`,
    src: dataUrl,
    x: Math.round((canvasWidth - size) / 2),
    y: Math.round((canvasHeight - size) / 2),
    width: size,
    height: size,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      sepia: 0,
      grayscale: 0,
      blur: 0,
      opacity: 1,
      vignette: 0,
      hueRotate: 0,
    },
  } as ImageLayer;
}

/**
 * Generates a mathematically concentric, grouped multi-layer editable badge emblem on the canvas.
 * Every text arc, center headline, and vector border stays 100% editable and moves together via shared `groupId`.
 */
export function generateBadgeLayers(
  badge: BadgeConfig,
  canvasWidth: number = 1080,
  canvasHeight: number = 1080
): Layer[] {
  const badgeSize = Math.round(Math.min(canvasWidth, canvasHeight) * 0.52);
  const centerX = Math.round((canvasWidth - badgeSize) / 2);
  const centerY = Math.round((canvasHeight - badgeSize) / 2);
  const cx = centerX + badgeSize / 2;
  const cy = centerY + badgeSize / 2;
  const groupId = `badge_grp_${uuidv4().slice(0, 8)}`;
  const rotation = badge.stampRotation ?? 0;

  const ink = badge.primaryColor;
  const accent = badge.accentColor || badge.primaryColor;
  const bgFill = badge.transparentFill ? 'transparent' : badge.secondaryColor;
  const font = badge.fontFamily || 'Space Grotesk';
  const tracking = badge.letterSpacing ?? 3.5;

  const baseZ = 10;
  const layers: Layer[] = [];

  // 0. Parent Group Marker Layer (required by CanvasLayerRenderer so grouped children render & move as 1 unit!)
  layers.push({
    id: groupId,
    type: 'group',
    name: badge.name,
    x: centerX,
    y: centerY,
    width: badgeSize,
    height: badgeSize,
    rotation,
    opacity: 1,
    locked: false,
    visible: true,
    isGroup: true,
    isExpanded: true,
    color: 'transparent',
    zIndex: baseZ - 1,
  } as any);

  // 1. Outer Vector Perimeter Frame (Scalloped Wax / Notched Stamp / Clean Concentric Ring)
  // Note: rotation lives on the parent group so children stay unrotated in group local space.
  const childRotation = 0;
  const outerPathData = getOuterPerimeterPath(badge.frameStyle);
  layers.push({
    id: `badge_outer_${uuidv4().slice(0, 8)}`,
    groupId,
    type: 'path',
    name: `${badge.name} - Outer Frame`,
    x: centerX,
    y: centerY,
    width: badgeSize,
    height: badgeSize,
    pathData: outerPathData,
    viewBox: '0 0 400 400',
    color: bgFill,
    cornerRadius: 0,
    opacity: 1,
    rotation: childRotation,
    locked: false,
    visible: true,
    zIndex: baseZ,
    stroke: {
      color: ink,
      width: badge.frameStyle === 'double-ring' ? 5 : 3.5,
      join: 'round',
      cap: 'round',
    },
  } as ShapeLayer);

  // 2. Inner Concentric Track Ring (Solid or Dashed Stitch Patch)
  layers.push({
    id: `badge_track_${uuidv4().slice(0, 8)}`,
    groupId,
    type: 'path',
    name: `${badge.name} - Track Ring`,
    x: centerX,
    y: centerY,
    width: badgeSize,
    height: badgeSize,
    pathData: buildCirclePath(200, 200, 172),
    viewBox: '0 0 400 400',
    color: 'transparent',
    cornerRadius: 0,
    opacity: 0.9,
    rotation: childRotation,
    locked: false,
    visible: true,
    zIndex: baseZ + 1,
    stroke: {
      color: ink,
      width: badge.frameStyle === 'dashed-stitch' ? 2.4 : 1.75,
    },
    ...(badge.frameStyle === 'dashed-stitch' ? { strokeDasharray: '7 5' } : {}),
  } as ShapeLayer);

  // 3. Inner Core Medallion + Optional Swiss Ticks
  const corePath =
    badge.frameStyle === 'swiss-ticks'
      ? `${buildCirclePath(200, 200, 114)} ${buildSwissTicksPath(200, 200, 169, 186)}`
      : buildCirclePath(200, 200, 114);
  layers.push({
    id: `badge_core_${uuidv4().slice(0, 8)}`,
    groupId,
    type: 'path',
    name: `${badge.name} - Inner Core`,
    x: centerX,
    y: centerY,
    width: badgeSize,
    height: badgeSize,
    pathData: corePath,
    viewBox: '0 0 400 400',
    color: 'transparent',
    cornerRadius: 0,
    opacity: 0.9,
    rotation: childRotation,
    locked: false,
    visible: true,
    zIndex: baseZ + 2,
    stroke: {
      color: ink,
      width: 2,
    },
  } as ShapeLayer);

  // 4. Twin 3 & 9 O'Clock 4-Point Star Dividers + Framing Hairlines
  const ornamentPath = `${buildFourPointStarPath(56, 200, 7.5, 2.5)} ${buildFourPointStarPath(344, 200, 7.5, 2.5)}`;
  layers.push({
    id: `badge_ornaments_${uuidv4().slice(0, 8)}`,
    groupId,
    type: 'path',
    name: `${badge.name} - Star Ornaments`,
    x: centerX,
    y: centerY,
    width: badgeSize,
    height: badgeSize,
    pathData: ornamentPath,
    viewBox: '0 0 400 400',
    color: accent,
    cornerRadius: 0,
    opacity: 0.95,
    rotation: childRotation,
    locked: false,
    visible: true,
    zIndex: baseZ + 3,
  } as ShapeLayer);

  // 5. Top Curved Arc Text (True Concentric Circle, Clockwise Over 12 O'Clock -> Positive Curve!)
  const topFontSize = Math.max(14, Math.round(badgeSize * 0.047));
  const topCurve = 71;
  const topGeom = buildCurvedTextGeometry({
    width: badgeSize,
    fontSize: topFontSize,
    mode: 'circle',
    curve: topCurve,
  });
  const topVbHeight = Number(topGeom.viewBox.split(/\s+/)[3]) || badgeSize;
  layers.push({
    id: `badge_text_top_${uuidv4().slice(0, 8)}`,
    groupId,
    type: 'text',
    name: `${badge.name} - Top Arc`,
    text: (badge.topText || '').toUpperCase(),
    x: centerX,
    y: Math.round(cy - topVbHeight / 2),
    width: badgeSize,
    height: topVbHeight,
    fontSize: topFontSize,
    fontFamily: font,
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'center',
    color: ink,
    opacity: 1,
    rotation: childRotation,
    locked: false,
    visible: true,
    zIndex: baseZ + 4,
    letterSpacing: tracking,
    textTransform: 'uppercase',
    warpStyle: 'circle',
    curve: topCurve,
  } as TextLayer);

  // 6. Center Hero Wordmark (width-calibrated so 1-2 word brand names stay single-line inside the inner core)
  const centerLen = Math.max(1, (badge.centerText || '').trim().length);
  const maxCenterPx = Math.round(badgeSize * 0.105);
  const fittedCenterPx = Math.floor((badgeSize * 0.44) / Math.max(3.8, centerLen * 0.68));
  const centerFontSize = Math.max(20, Math.min(maxCenterPx, fittedCenterPx));
  const hasSubtitle = Boolean(badge.subtitleText && badge.subtitleText.trim());
  const centerHeight = Math.round(centerFontSize * 1.2);
  layers.push({
    id: `badge_text_center_${uuidv4().slice(0, 8)}`,
    groupId,
    type: 'text',
    name: `${badge.name} - Center Wordmark`,
    text: (badge.centerText || '').toUpperCase(),
    x: Math.round(centerX + badgeSize * 0.2),
    y: Math.round(cy - centerHeight * (hasSubtitle ? 0.78 : 0.52)),
    width: Math.round(badgeSize * 0.6),
    height: centerHeight,
    fontSize: centerFontSize,
    fontFamily: font,
    fontWeight: '900',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'center',
    lineHeight: 1.05,
    color: ink,
    opacity: 1,
    rotation: childRotation,
    locked: false,
    visible: true,
    zIndex: baseZ + 5,
    letterSpacing: centerLen > 9 ? 1.5 : 2.5,
    textTransform: 'uppercase',
  } as TextLayer);

  // 7. Optional Center Subtitle / Edition Tag
  if (hasSubtitle) {
    const subFontSize = Math.max(11, Math.round(badgeSize * 0.029));
    layers.push({
      id: `badge_text_sub_${uuidv4().slice(0, 8)}`,
      groupId,
      type: 'text',
      name: `${badge.name} - Subtitle`,
      text: (badge.subtitleText || '').toUpperCase(),
      x: Math.round(centerX + badgeSize * 0.22),
      y: Math.round(cy + centerFontSize * 0.56),
      width: Math.round(badgeSize * 0.56),
      height: Math.round(subFontSize * 1.6),
      fontSize: subFontSize,
      fontFamily: font,
      fontWeight: '800',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'center',
      color: accent,
      opacity: 0.95,
      rotation: childRotation,
      locked: false,
      visible: true,
      zIndex: baseZ + 6,
      letterSpacing: 3,
      textTransform: 'uppercase',
    } as TextLayer);
  }

  // 8. Bottom Curved Arc Text (True Concentric Circle, Counter-Clockwise Right-Side-Up -> Negative Curve!)
  const bottomFontSize = Math.max(13, Math.round(badgeSize * 0.043));
  const bottomCurve = -62;
  const botGeom = buildCurvedTextGeometry({
    width: badgeSize,
    fontSize: bottomFontSize,
    mode: 'circle',
    curve: bottomCurve,
  });
  const botVbHeight = Number(botGeom.viewBox.split(/\s+/)[3]) || badgeSize;
  layers.push({
    id: `badge_text_bottom_${uuidv4().slice(0, 8)}`,
    groupId,
    type: 'text',
    name: `${badge.name} - Bottom Arc`,
    text: (badge.bottomText || '').toUpperCase(),
    x: centerX,
    y: Math.round(cy - botVbHeight / 2),
    width: badgeSize,
    height: botVbHeight,
    fontSize: bottomFontSize,
    fontFamily: font,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'center',
    color: ink,
    opacity: 0.92,
    rotation: childRotation,
    locked: false,
    visible: true,
    zIndex: baseZ + 7,
    letterSpacing: Math.max(1.5, tracking - 0.5),
    textTransform: 'uppercase',
    warpStyle: 'circle',
    curve: bottomCurve,
  } as TextLayer);

  return layers;
}
