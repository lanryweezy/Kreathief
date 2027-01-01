import { v4 as uuidv4 } from '../utils/uuid';
import type { Layer, ShapeLayer, TextLayer } from '../types';

/**
 * Named Motion Recipes — Zero-Credit, 100% Editable Vector & Typography Modules
 *
 * Designed for SaaS launch films, editorial explainers, and data storytelling:
 *   1. One Container Morph
 *   2. Curved Cursor + Click
 *   3. Exact Ring Gauge
 *   4. Vox Collage + Arrow
 */

export type MotionRecipeId =
  | 'one-container-morph'
  | 'curved-cursor-click'
  | 'exact-ring-gauge'
  | 'vox-collage-arrow'
  | 'ny2027-midnight-countdown-drop'
  | 'ny2027-pop-kinetic-reveal';

export interface MotionRecipeDefinition {
  id: MotionRecipeId;
  name: string;
  tag: string;
  description: string;
}

export const MOTION_RECIPES: ReadonlyArray<MotionRecipeDefinition> = [
  {
    id: 'one-container-morph',
    name: 'One Container Morph',
    tag: 'SAAS UI',
    description: 'Clean frame card that glides in and anchors a headline, metric, and pill CTA.',
  },
  {
    id: 'curved-cursor-click',
    name: 'Curved Cursor + Click',
    tag: 'DEMO',
    description: 'Editable button paired with an animated pointer path and click ripple ring.',
  },
  {
    id: 'exact-ring-gauge',
    name: 'Exact Ring Gauge',
    tag: 'DATA',
    description: 'Animated SVG radial progress ring with trim-path draw-in and crisp metric label.',
  },
  {
    id: 'vox-collage-arrow',
    name: 'Vox Collage + Arrow',
    tag: 'EDITORIAL',
    description: 'Paper-cutout frame, highlight rule, and curved vector arrow pointing to the callout.',
  },
  {
    id: 'ny2027-midnight-countdown-drop',
    name: '2027 Midnight Countdown Drop',
    tag: 'NEW YEAR',
    description: 'Gold Art Deco ring, 00:00 ticker badge, and elastic 2027 midnight celebration reveal.',
  },
  {
    id: 'ny2027-pop-kinetic-reveal',
    name: '2027 Pop Yellow-Cobalt Burst',
    tag: '2027 LAB',
    description: 'Thick-outlined pop card, animated starburst vector, and spring-physics HAPPY 2027 kinetic headline.',
  },
];

export function buildMotionRecipeLayers(recipeId: MotionRecipeId, canvasWidth = 1080, canvasHeight = 1350): Layer[] {
  const scale = Math.min(canvasWidth / 1080, canvasHeight / 1080);
  const cx = Math.round(canvasWidth / 2);
  const cy = Math.round(canvasHeight / 2);
  const uid = (prefix: string) => `${prefix}_${uuidv4().slice(0, 6)}`;

  switch (recipeId) {
    case 'one-container-morph': {
      const w = Math.round(620 * scale);
      const h = Math.round(280 * scale);
      const x = cx - Math.round(w / 2);
      const y = cy - Math.round(h / 2);
      const card: ShapeLayer = {
        id: uid('recipe_morph_card'),
        type: 'rectangle',
        name: 'Morph Container',
        x,
        y,
        width: w,
        height: h,
        rotation: 0,
        opacity: 1,
        color: '#141418',
        cornerRadius: Math.round(28 * scale),
        stroke: { color: '#3F3F46', width: 2 },
        visible: true,
        locked: false,
        animation: {
          type: 'zoom',
          duration: 0.65,
          delay: 0.05,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        },
      };
      const eyebrow: TextLayer = {
        id: uid('recipe_morph_kicker'),
        type: 'text',
        name: 'Morph Kicker',
        text: 'WORKFLOW STAGE 01',
        x: x + Math.round(44 * scale),
        y: y + Math.round(44 * scale),
        width: w - Math.round(88 * scale),
        height: Math.round(28 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'JetBrains Mono',
        fontSize: Math.round(16 * scale),
        fontWeight: '600',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#A1A1AA',
        letterSpacing: 2.5,
        lineHeight: 1.2,
        textAlign: 'left',
        visible: true,
        locked: false,
        animation: { type: 'fade', duration: 0.35, delay: 0.25, easing: 'ease-out', iterationCount: 1 },
      };
      const title: TextLayer = {
        id: uid('recipe_morph_title'),
        type: 'text',
        name: 'Morph Headline',
        text: 'One canvas. Zero tab switching.',
        x: x + Math.round(44 * scale),
        y: y + Math.round(88 * scale),
        width: w - Math.round(88 * scale),
        height: Math.round(96 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'Space Grotesk',
        fontSize: Math.round(44 * scale),
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'none',
        color: '#F5F5F2',
        letterSpacing: -1.4,
        lineHeight: 1.05,
        textAlign: 'left',
        visible: true,
        locked: false,
        animation: {
          type: 'slide',
          direction: 'up',
          duration: 0.5,
          delay: 0.32,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        },
      };
      const pill: ShapeLayer = {
        id: uid('recipe_morph_pill'),
        type: 'rectangle',
        name: 'Morph Pill',
        x: x + Math.round(44 * scale),
        y: y + h - Math.round(76 * scale),
        width: Math.round(180 * scale),
        height: Math.round(42 * scale),
        rotation: 0,
        opacity: 1,
        color: '#F5F5F2',
        cornerRadius: 999,
        visible: true,
        locked: false,
        animation: { type: 'fade', duration: 0.35, delay: 0.48, easing: 'ease-out', iterationCount: 1 },
      };
      const pillTxt: TextLayer = {
        id: uid('recipe_morph_pill_txt'),
        type: 'text',
        name: 'Morph Pill Label',
        text: 'LIVE PREVIEW',
        x: x + Math.round(44 * scale),
        y: y + h - Math.round(66 * scale),
        width: Math.round(180 * scale),
        height: Math.round(24 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'JetBrains Mono',
        fontSize: Math.round(14 * scale),
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#111113',
        letterSpacing: 1.2,
        lineHeight: 1.2,
        textAlign: 'center',
        visible: true,
        locked: false,
        animation: { type: 'fade', duration: 0.35, delay: 0.5, easing: 'ease-out', iterationCount: 1 },
      };
      return [card, eyebrow, title, pill, pillTxt];
    }

    case 'curved-cursor-click': {
      const btnW = Math.round(300 * scale);
      const btnH = Math.round(78 * scale);
      const bx = cx - Math.round(btnW / 2);
      const by = cy - Math.round(btnH / 2);
      const btn: ShapeLayer = {
        id: uid('recipe_cursor_btn'),
        type: 'rectangle',
        name: 'Target Button',
        x: bx,
        y: by,
        width: btnW,
        height: btnH,
        rotation: 0,
        opacity: 1,
        color: '#F5F5F2',
        cornerRadius: Math.round(16 * scale),
        visible: true,
        locked: false,
        animation: {
          type: 'pulse',
          duration: 0.35,
          delay: 0.85,
          easing: 'spring',
          iterationCount: 1,
        },
      };
      const label: TextLayer = {
        id: uid('recipe_cursor_lbl'),
        type: 'text',
        name: 'Target Button Label',
        text: 'START FREE',
        x: bx,
        y: by + Math.round(24 * scale),
        width: btnW,
        height: Math.round(32 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'Space Grotesk',
        fontSize: Math.round(22 * scale),
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#111113',
        letterSpacing: 1.5,
        lineHeight: 1.2,
        textAlign: 'center',
        visible: true,
        locked: false,
      };
      const ripple: ShapeLayer = {
        id: uid('recipe_cursor_ripple'),
        type: 'circle',
        name: 'Click Ripple',
        x: bx + btnW - Math.round(84 * scale),
        y: by + Math.round(14 * scale),
        width: Math.round(52 * scale),
        height: Math.round(52 * scale),
        rotation: 0,
        opacity: 0.45,
        color: 'transparent',
        cornerRadius: 0,
        stroke: { color: '#10B981', width: 3 },
        visible: true,
        locked: false,
        animation: {
          type: 'zoom',
          duration: 0.55,
          delay: 0.88,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        },
      };
      const cursor: ShapeLayer = {
        id: uid('recipe_cursor_ptr'),
        type: 'path',
        name: 'Curved Cursor',
        x: bx + btnW - Math.round(64 * scale),
        y: by + Math.round(34 * scale),
        width: Math.round(42 * scale),
        height: Math.round(48 * scale),
        rotation: 0,
        opacity: 1,
        color: '#FFFFFF',
        cornerRadius: 0,
        stroke: { color: '#09090B', width: 3 },
        pathData: 'M 4 4 L 4 36 L 13 27 L 20 42 L 26 39 L 19 24 L 32 24 Z',
        viewBox: '0 0 36 46',
        visible: true,
        locked: false,
        animation: {
          type: 'slide',
          direction: 'right',
          duration: 0.72,
          delay: 0.15,
          easing: 'expo-out',
          cubicBezier: [0.22, 1, 0.36, 1],
          iterationCount: 1,
        },
      };
      return [btn, label, ripple, cursor];
    }

    case 'exact-ring-gauge': {
      const size = Math.round(280 * scale);
      const rx = cx - Math.round(size / 2);
      const ry = cy - Math.round(size / 2);
      const track: ShapeLayer = {
        id: uid('recipe_ring_track'),
        type: 'path',
        name: 'Gauge Track',
        x: rx,
        y: ry,
        width: size,
        height: size,
        rotation: 0,
        opacity: 0.25,
        color: 'transparent',
        cornerRadius: 0,
        stroke: { color: '#71717A', width: 14 },
        pathData: 'M 100 18 A 82 82 0 1 1 99.9 18 Z',
        viewBox: '0 0 200 200',
        visible: true,
        locked: false,
      };
      const arc: ShapeLayer = {
        id: uid('recipe_ring_arc'),
        type: 'path',
        name: 'Gauge Progress Arc',
        x: rx,
        y: ry,
        width: size,
        height: size,
        rotation: 0,
        opacity: 1,
        color: 'transparent',
        cornerRadius: 0,
        stroke: { color: '#10B981', width: 14 },
        pathData: 'M 100 18 A 82 82 0 1 1 28 140',
        viewBox: '0 0 200 200',
        visible: true,
        locked: false,
        animation: {
          type: 'fade',
          duration: 0.9,
          delay: 0.12,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
          trimPath: { enabled: true, start: 0, end: 1 },
        },
      };
      const metric: TextLayer = {
        id: uid('recipe_ring_val'),
        type: 'text',
        name: 'Gauge Metric',
        text: '84%',
        x: rx,
        y: cy - Math.round(38 * scale),
        width: size,
        height: Math.round(64 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'Space Grotesk',
        fontSize: Math.round(58 * scale),
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'none',
        color: '#F5F5F2',
        letterSpacing: -2,
        lineHeight: 1.0,
        textAlign: 'center',
        visible: true,
        locked: false,
        animation: { type: 'zoom', duration: 0.5, delay: 0.2, easing: 'expo-out', iterationCount: 1 },
      };
      const caption: TextLayer = {
        id: uid('recipe_ring_cap'),
        type: 'text',
        name: 'Gauge Caption',
        text: 'RETENTION INDEX',
        x: rx,
        y: cy + Math.round(28 * scale),
        width: size,
        height: Math.round(24 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'JetBrains Mono',
        fontSize: Math.round(13 * scale),
        fontWeight: '600',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#A1A1AA',
        letterSpacing: 2,
        lineHeight: 1.2,
        textAlign: 'center',
        visible: true,
        locked: false,
      };
      return [track, arc, metric, caption];
    }

    case 'vox-collage-arrow': {
      const cardW = Math.round(440 * scale);
      const cardH = Math.round(210 * scale);
      const fx = cx - Math.round(cardW / 2);
      const fy = cy - Math.round(cardH / 2);
      const paper: ShapeLayer = {
        id: uid('recipe_vox_paper'),
        type: 'rectangle',
        name: 'Collage Paper Card',
        x: fx,
        y: fy,
        width: cardW,
        height: cardH,
        rotation: -2,
        opacity: 1,
        color: '#F4F1EA',
        cornerRadius: 4,
        stroke: { color: '#111113', width: 2 },
        visible: true,
        locked: false,
        animation: {
          type: 'slide',
          direction: 'up',
          duration: 0.5,
          delay: 0.08,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        },
      };
      const highlight: ShapeLayer = {
        id: uid('recipe_vox_hl'),
        type: 'rectangle',
        name: 'Editorial Highlight Bar',
        x: fx + Math.round(32 * scale),
        y: fy + Math.round(112 * scale),
        width: Math.round(300 * scale),
        height: Math.round(22 * scale),
        rotation: -2,
        opacity: 0.9,
        color: '#FACC15',
        cornerRadius: 2,
        visible: true,
        locked: false,
        animation: {
          type: 'slide',
          direction: 'left',
          duration: 0.42,
          delay: 0.28,
          easing: 'expo-out',
          iterationCount: 1,
        },
      };
      const note: TextLayer = {
        id: uid('recipe_vox_text'),
        type: 'text',
        name: 'Collage Callout',
        text: 'Key shift starts here.',
        x: fx + Math.round(32 * scale),
        y: fy + Math.round(52 * scale),
        width: cardW - Math.round(64 * scale),
        height: Math.round(92 * scale),
        rotation: -2,
        opacity: 1,
        fontFamily: 'Fraunces',
        fontSize: Math.round(38 * scale),
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'none',
        color: '#111113',
        letterSpacing: -0.8,
        lineHeight: 1.1,
        textAlign: 'left',
        visible: true,
        locked: false,
        animation: { type: 'fade', duration: 0.35, delay: 0.22, easing: 'ease-out', iterationCount: 1 },
      };
      const arrow: ShapeLayer = {
        id: uid('recipe_vox_arrow'),
        type: 'path',
        name: 'Curved Editorial Arrow',
        x: fx + cardW - Math.round(68 * scale),
        y: fy - Math.round(78 * scale),
        width: Math.round(130 * scale),
        height: Math.round(108 * scale),
        rotation: 0,
        opacity: 1,
        color: 'transparent',
        cornerRadius: 0,
        stroke: { color: '#EF4444', width: 5 },
        pathData: 'M 118 12 C 88 20, 48 48, 22 92 M 12 72 L 22 94 L 44 84',
        viewBox: '0 0 130 108',
        visible: true,
        locked: false,
        animation: {
          type: 'fade',
          duration: 0.55,
          delay: 0.42,
          easing: 'expo-out',
          iterationCount: 1,
          trimPath: { enabled: true, start: 0, end: 1 },
        },
      };
      return [paper, highlight, note, arrow];
    }

    case 'ny2027-midnight-countdown-drop': {
      const ringSize = Math.round(520 * scale);
      const rx = cx - Math.round(ringSize / 2);
      const ry = cy - Math.round(ringSize / 2);
      const ring: ShapeLayer = {
        id: uid('recipe_ny27_ring'),
        type: 'circle',
        name: '2027 Gold Countdown Ring',
        x: rx,
        y: ry,
        width: ringSize,
        height: ringSize,
        rotation: 0,
        opacity: 1,
        color: 'transparent',
        cornerRadius: 0,
        stroke: { color: '#D4AF37', width: Math.max(3, Math.round(5 * scale)) },
        visible: true,
        locked: false,
        animation: {
          type: 'zoom',
          duration: 0.72,
          delay: 0.05,
          easing: 'expo-out',
          cubicBezier: [0.16, 1, 0.3, 1],
          iterationCount: 1,
        },
      };
      const ticker: TextLayer = {
        id: uid('recipe_ny27_ticker'),
        type: 'text',
        name: 'Midnight Ticker',
        text: '00:00:00  •  JAN 01',
        x: cx - Math.round(220 * scale),
        y: cy - Math.round(118 * scale),
        width: Math.round(440 * scale),
        height: Math.round(36 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'IBM Plex Mono',
        fontSize: Math.round(24 * scale),
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#FDE68A',
        letterSpacing: 4,
        lineHeight: 1.2,
        textAlign: 'center',
        visible: true,
        locked: false,
        animation: { type: 'fade', duration: 0.4, delay: 0.18, easing: 'ease-out', iterationCount: 1 },
      };
      const year: TextLayer = {
        id: uid('recipe_ny27_year'),
        type: 'text',
        name: '2027 Hero Year',
        text: '2027',
        x: cx - Math.round(280 * scale),
        y: cy - Math.round(68 * scale),
        width: Math.round(560 * scale),
        height: Math.round(170 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'Cinzel',
        fontSize: Math.round(142 * scale),
        fontWeight: '900',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#FFFFFF',
        letterSpacing: 8,
        lineHeight: 1.0,
        textAlign: 'center',
        visible: true,
        locked: false,
        animation: {
          type: 'bounce',
          duration: 0.78,
          delay: 0.26,
          easing: 'spring',
          iterationCount: 1,
        },
      };
      const sub: TextLayer = {
        id: uid('recipe_ny27_sub'),
        type: 'text',
        name: 'New Year Greeting',
        text: 'HAPPY NEW YEAR',
        x: cx - Math.round(240 * scale),
        y: cy + Math.round(108 * scale),
        width: Math.round(480 * scale),
        height: Math.round(40 * scale),
        rotation: 0,
        opacity: 1,
        fontFamily: 'Space Grotesk',
        fontSize: Math.round(28 * scale),
        fontWeight: '800',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#FACC15',
        letterSpacing: 6,
        lineHeight: 1.2,
        textAlign: 'center',
        visible: true,
        locked: false,
        animation: {
          type: 'slide',
          direction: 'up',
          duration: 0.52,
          delay: 0.42,
          easing: 'expo-out',
          iterationCount: 1,
        },
      };
      return [ring, ticker, year, sub];
    }

    case 'ny2027-pop-kinetic-reveal': {
      const cardW = Math.round(640 * scale);
      const cardH = Math.round(310 * scale);
      const bx = cx - Math.round(cardW / 2);
      const by = cy - Math.round(cardH / 2);
      const shadowPlate: ShapeLayer = {
        id: uid('recipe_pop27_plate'),
        type: 'rectangle',
        name: 'Cobalt Offset Plate',
        x: bx + Math.round(14 * scale),
        y: by + Math.round(14 * scale),
        width: cardW,
        height: cardH,
        rotation: -2,
        opacity: 1,
        color: '#1D4ED8',
        cornerRadius: Math.round(24 * scale),
        stroke: { color: '#09090B', width: 5 },
        visible: true,
        locked: false,
        animation: {
          type: 'slide',
          direction: 'right',
          duration: 0.5,
          delay: 0.05,
          easing: 'expo-out',
          iterationCount: 1,
        },
      };
      const yellowCard: ShapeLayer = {
        id: uid('recipe_pop27_card'),
        type: 'rectangle',
        name: 'Pop Yellow Card',
        x: bx,
        y: by,
        width: cardW,
        height: cardH,
        rotation: -2,
        opacity: 1,
        color: '#FACC15',
        cornerRadius: Math.round(24 * scale),
        stroke: { color: '#09090B', width: 6 },
        visible: true,
        locked: false,
        animation: { type: 'zoom', duration: 0.58, delay: 0.12, easing: 'back-out', iterationCount: 1 },
      };
      const label: TextLayer = {
        id: uid('recipe_pop27_text'),
        type: 'text',
        name: 'Pop 2027 Headline',
        text: 'HAPPY 2027!',
        x: bx + Math.round(24 * scale),
        y: by + Math.round(88 * scale),
        width: cardW - Math.round(48 * scale),
        height: Math.round(130 * scale),
        rotation: -2,
        opacity: 1,
        fontFamily: 'Anton',
        fontSize: Math.round(108 * scale),
        fontWeight: '900',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#09090B',
        letterSpacing: 2,
        lineHeight: 1.0,
        textAlign: 'center',
        visible: true,
        locked: false,
        animation: { type: 'bounce', duration: 0.68, delay: 0.28, easing: 'spring', iterationCount: 1 },
      };
      return [shadowPlate, yellowCard, label];
    }
  }
}
