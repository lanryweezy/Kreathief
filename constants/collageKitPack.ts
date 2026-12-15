/**
 * Collage Kit graphic pack: tape, staples, pins and torn paper scraps for mixed-media and photo
 * collage layouts. Rip edges are generated with the same deterministic tear profile used by the
 * torn-edge image effect, so overlays and torn photos read as one physical material.
 */
import type { PremiumGraphicPack } from './premiumGraphicPacks';
import { hashNoise } from '../utils/collageFx';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Tape strip with torn (zig-zag fibre) ends and straight long edges. */
export function tapeStripPath(width: number, height: number, seed: number): string {
  const teeth = Math.max(6, Math.round(height / 4));
  const depth = Math.max(4, width * 0.035);
  const pts: string[] = [];
  // Left end, top -> bottom
  for (let i = 0; i <= teeth; i++) {
    const y = (height * i) / teeth;
    const x = depth * (0.25 + 0.75 * hashNoise(seed, i));
    pts.push(`${r1(x)} ${r1(y)}`);
  }
  // Right end, bottom -> top
  for (let i = teeth; i >= 0; i--) {
    const y = (height * i) / teeth;
    const x = width - depth * (0.25 + 0.75 * hashNoise(seed + 17, i));
    pts.push(`${r1(x)} ${r1(y)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/** Irregular torn paper scrap: every edge ripped with a slow wobble plus fine fibre. */
export function tornScrapPath(width: number, height: number, seed: number, amplitude: number): string {
  const pts: string[] = [];
  const step = Math.max(3, amplitude / 2);
  const offset = (edge: number, t: number) => {
    const k = t / (amplitude * 2.4);
    const k0 = Math.floor(k);
    const f = k - k0;
    const blend = (1 - Math.cos(f * Math.PI)) / 2;
    const wobble = hashNoise(seed + edge * 131, k0) * (1 - blend) + hashNoise(seed + edge * 131, k0 + 1) * blend;
    const fibre = hashNoise(seed + edge * 977, Math.floor(t / step));
    return amplitude * (0.15 + 0.6 * wobble + 0.25 * fibre);
  };
  for (let x = 0; x <= width; x += step) {
    pts.push(`${r1(x)} ${r1(offset(0, x))}`);
  }
  for (let y = step; y <= height; y += step) {
    pts.push(`${r1(width - offset(1, y))} ${r1(y)}`);
  }
  for (let x = width - step; x >= 0; x -= step) {
    pts.push(`${r1(x)} ${r1(height - offset(2, x))}`);
  }
  for (let y = height - step; y > 0; y -= step) {
    pts.push(`${r1(offset(3, y))} ${r1(y)}`);
  }
  return `M${pts.join(' L')} Z`;
}

const MASKING = tapeStripPath(200, 56, 11);
const WASHI_A = tapeStripPath(200, 52, 23);
const WASHI_B = tapeStripPath(200, 52, 37);
const DUCT = tapeStripPath(200, 60, 41);
const CLEAR = tapeStripPath(200, 50, 53);
const GAFFER = tapeStripPath(200, 58, 67);

const SCRAP_WHITE = tornScrapPath(240, 160, 71, 9);
const SCRAP_NOTEBOOK = tornScrapPath(240, 180, 83, 8);
const SCRAP_KRAFT = tornScrapPath(220, 150, 97, 10);
const SCRAP_NEWS = tornScrapPath(240, 170, 109, 9);

export const COLLAGE_KIT_PACK: PremiumGraphicPack = {
  id: 'collage-kit',
  title: 'Collage Kit',
  subtitle: 'Tape, staples, pins and torn paper for mixed media',
  accentColor: '#e7d8b5',
  badge: '2027',
  items: [
    {
      id: 'ck-masking-tape',
      name: 'Masking Tape Strip',
      keywords: ['tape', 'masking tape', 'collage', 'mixed media', 'scrapbook', 'paper'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 56">
          <path d="${MASKING}" fill="#efe4c6" fill-opacity="0.86"/>
          <path d="${MASKING}" fill="none" stroke="#d8c9a3" stroke-opacity="0.6" stroke-width="0.8"/>
          <path d="M14 14 H186 M10 28 H190 M14 42 H186" stroke="#d6c59a" stroke-opacity="0.35" stroke-width="0.6"/>
        </svg>`,
    },
    {
      id: 'ck-washi-stripes',
      name: 'Washi Tape Stripes',
      keywords: ['washi', 'tape', 'stripes', 'pink', 'collage', 'scrapbook', 'whimsical'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 52">
          <defs>
            <pattern id="ck_washi_stripes" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="14" height="14" fill="#f9c6d3"/>
              <rect width="6" height="14" fill="#ffffff" fill-opacity="0.75"/>
            </pattern>
          </defs>
          <path d="${WASHI_A}" fill="url(#ck_washi_stripes)" fill-opacity="0.88"/>
        </svg>`,
    },
    {
      id: 'ck-washi-dots',
      name: 'Washi Tape Polka',
      keywords: ['washi', 'tape', 'polka', 'dots', 'mint', 'collage', 'whimsical'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 52">
          <defs>
            <pattern id="ck_washi_dots" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#bfe8d6"/>
              <circle cx="6" cy="6" r="2.2" fill="#ffffff" fill-opacity="0.9"/>
            </pattern>
          </defs>
          <path d="${WASHI_B}" fill="url(#ck_washi_dots)" fill-opacity="0.9"/>
        </svg>`,
    },
    {
      id: 'ck-duct-tape',
      name: 'Silver Duct Tape',
      keywords: ['duct tape', 'tape', 'silver', 'grunge', 'collage', 'mixed media', 'punk'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60">
          <defs>
            <linearGradient id="ck_duct_grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#d9dbe0"/>
              <stop offset="0.45" stop-color="#9ea2aa"/>
              <stop offset="1" stop-color="#c7c9ce"/>
            </linearGradient>
          </defs>
          <path d="${DUCT}" fill="url(#ck_duct_grad)"/>
          <path d="M12 10 H188 M10 20 H190 M10 30 H190 M10 40 H190 M12 50 H188" stroke="#7d818a" stroke-opacity="0.28" stroke-width="0.7"/>
          <path d="M20 4 V56 M60 4 V56 M100 4 V56 M140 4 V56 M180 4 V56" stroke="#7d818a" stroke-opacity="0.18" stroke-width="0.6"/>
        </svg>`,
    },
    {
      id: 'ck-clear-tape',
      name: 'Clear Sticky Tape',
      keywords: ['clear tape', 'tape', 'transparent', 'scotch', 'collage', 'scrapbook'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50">
          <path d="${CLEAR}" fill="#ffffff" fill-opacity="0.32"/>
          <path d="${CLEAR}" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1"/>
          <path d="M18 9 H182" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2"/>
        </svg>`,
    },
    {
      id: 'ck-gaffer-tape',
      name: 'Black Gaffer Tape',
      keywords: ['gaffer', 'tape', 'black', 'grunge', 'collage', 'punk', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 58">
          <path d="${GAFFER}" fill="#18181b" fill-opacity="0.94"/>
          <path d="M12 12 H188 M10 29 H190 M12 46 H188" stroke="#3f3f46" stroke-opacity="0.5" stroke-width="0.7"/>
        </svg>`,
    },
    {
      id: 'ck-staple',
      name: 'Metal Staple',
      keywords: ['staple', 'metal', 'office', 'collage', 'zine', 'mixed media'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 24">
          <defs>
            <linearGradient id="ck_staple_grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#f4f4f5"/>
              <stop offset="0.5" stop-color="#9ca3af"/>
              <stop offset="1" stop-color="#d4d4d8"/>
            </linearGradient>
          </defs>
          <rect x="7" y="12" width="66" height="5" rx="2.5" fill="#000000" fill-opacity="0.22"/>
          <rect x="6" y="8" width="68" height="6" rx="3" fill="url(#ck_staple_grad)"/>
          <rect x="6" y="8" width="5" height="11" rx="2" fill="#a1a1aa"/>
          <rect x="69" y="8" width="5" height="11" rx="2" fill="#a1a1aa"/>
        </svg>`,
    },
    {
      id: 'ck-staple-pair',
      name: 'Double Staples',
      keywords: ['staples', 'staple', 'metal', 'collage', 'zine', 'office'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 52">
          <defs>
            <linearGradient id="ck_staple_pair_grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#f4f4f5"/>
              <stop offset="0.5" stop-color="#9ca3af"/>
              <stop offset="1" stop-color="#d4d4d8"/>
            </linearGradient>
          </defs>
          <g transform="rotate(-4 40 14)">
            <rect x="7" y="12" width="66" height="5" rx="2.5" fill="#000000" fill-opacity="0.22"/>
            <rect x="6" y="8" width="68" height="6" rx="3" fill="url(#ck_staple_pair_grad)"/>
          </g>
          <g transform="rotate(3 40 38)">
            <rect x="7" y="38" width="66" height="5" rx="2.5" fill="#000000" fill-opacity="0.22"/>
            <rect x="6" y="34" width="68" height="6" rx="3" fill="url(#ck_staple_pair_grad)"/>
          </g>
        </svg>`,
    },
    {
      id: 'ck-paper-clip',
      name: 'Paper Clip',
      keywords: ['paper clip', 'clip', 'metal', 'office', 'collage', 'scrapbook'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 120">
          <defs>
            <linearGradient id="ck_clip_grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#9ca3af"/>
              <stop offset="0.5" stop-color="#f4f4f5"/>
              <stop offset="1" stop-color="#71717a"/>
            </linearGradient>
          </defs>
          <path d="M12 96 V22 A8 8 0 0 1 28 22 V100 A12 12 0 0 1 4 100 V30" fill="none" stroke="#000000" stroke-opacity="0.18" stroke-width="4" transform="translate(2 2)"/>
          <path d="M12 96 V22 A8 8 0 0 1 28 22 V100 A12 12 0 0 1 4 100 V30" fill="none" stroke="url(#ck_clip_grad)" stroke-width="3.2" stroke-linecap="round"/>
        </svg>`,
    },
    {
      id: 'ck-push-pin',
      name: 'Red Push Pin',
      keywords: ['push pin', 'pin', 'thumbtack', 'red', 'collage', 'mood board'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">
          <defs>
            <radialGradient id="ck_pin_grad" cx="0.38" cy="0.32" r="0.7">
              <stop offset="0" stop-color="#ff8a8a"/>
              <stop offset="0.55" stop-color="#dc2626"/>
              <stop offset="1" stop-color="#7f1d1d"/>
            </radialGradient>
          </defs>
          <ellipse cx="34" cy="38" rx="16" ry="9" fill="#000000" fill-opacity="0.22"/>
          <circle cx="28" cy="27" r="17" fill="url(#ck_pin_grad)"/>
          <ellipse cx="22" cy="20" rx="6" ry="4" fill="#ffffff" fill-opacity="0.55"/>
        </svg>`,
    },
    {
      id: 'ck-torn-paper-white',
      name: 'Torn White Paper',
      keywords: ['torn paper', 'paper scrap', 'ripped', 'collage', 'mixed media', 'note'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
          <path d="${SCRAP_WHITE}" fill="#000000" fill-opacity="0.16" transform="translate(2 3)"/>
          <path d="${SCRAP_WHITE}" fill="#fbf9f3"/>
        </svg>`,
    },
    {
      id: 'ck-torn-notebook',
      name: 'Torn Notebook Page',
      keywords: ['notebook', 'lined paper', 'torn paper', 'school', 'collage', 'whimsical'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180">
          <defs>
            <clipPath id="ck_notebook_clip"><path d="${SCRAP_NOTEBOOK}"/></clipPath>
          </defs>
          <path d="${SCRAP_NOTEBOOK}" fill="#000000" fill-opacity="0.15" transform="translate(2 3)"/>
          <g clip-path="url(#ck_notebook_clip)">
            <rect width="240" height="180" fill="#fdfdf8"/>
            <path d="M0 40 H240 M0 62 H240 M0 84 H240 M0 106 H240 M0 128 H240 M0 150 H240" stroke="#93c5fd" stroke-width="1"/>
            <path d="M38 0 V180" stroke="#f87171" stroke-width="1.2"/>
          </g>
        </svg>`,
    },
    {
      id: 'ck-torn-kraft',
      name: 'Torn Kraft Paper',
      keywords: ['kraft', 'brown paper', 'torn paper', 'cardboard', 'collage', 'mixed media'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 150">
          <path d="${SCRAP_KRAFT}" fill="#000000" fill-opacity="0.18" transform="translate(2 3)"/>
          <path d="${SCRAP_KRAFT}" fill="#c49a6c"/>
          <path d="M20 40 H200 M30 75 H190 M18 110 H202" stroke="#a87c4f" stroke-opacity="0.35" stroke-width="0.8"/>
        </svg>`,
    },
    {
      id: 'ck-torn-newsprint',
      name: 'Torn Newsprint',
      keywords: ['newspaper', 'newsprint', 'torn paper', 'editorial', 'collage', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 170">
          <defs>
            <clipPath id="ck_news_clip"><path d="${SCRAP_NEWS}"/></clipPath>
          </defs>
          <path d="${SCRAP_NEWS}" fill="#000000" fill-opacity="0.16" transform="translate(2 3)"/>
          <g clip-path="url(#ck_news_clip)">
            <rect width="240" height="170" fill="#ece8dc"/>
            <rect x="22" y="22" width="150" height="14" fill="#2b2b2b"/>
            <path d="M22 50 H112 M22 60 H112 M22 70 H106 M22 80 H112 M22 90 H100 M22 100 H112 M22 110 H108 M22 120 H112 M22 130 H96 M128 50 H218 M128 60 H212 M128 70 H218 M128 80 H210 M128 90 H218 M128 100 H204 M128 110 H218 M128 120 H214 M128 130 H200" stroke="#5a5a5a" stroke-width="3"/>
          </g>
        </svg>`,
    },
  ],
};
