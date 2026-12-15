import type { PremiumGraphicAsset } from './premiumGraphicPacks';
import { tapeStripPath, tornScrapPath } from './collageKitPack';

/**
 * Wave 2A: +20 bespoke studio vector assets for each of the 9 flagship
 * graphic packs (180 assets total), bringing each pack to 32-34 authentic items.
 * Isolated into its own Vite chunk (`chunk-pack-expansions-a`).
 */

// Procedural torn tape & paper geometries matching Collage Kit's physical rip profile
const CK_W_CHECK = tapeStripPath(200, 52, 201);
const CK_W_GRID = tapeStripPath(200, 52, 211);
const CK_W_FOIL = tapeStripPath(200, 54, 223);
const CK_W_HOLO = tapeStripPath(200, 54, 227);
const CK_W_CRAFT = tapeStripPath(200, 56, 229);
const CK_W_HAZARD = tapeStripPath(200, 56, 233);
const CK_W_SHORT = tapeStripPath(140, 48, 239);
const CK_W_SHORT2 = tapeStripPath(140, 48, 241);
const CK_S_GRAPH = tornScrapPath(240, 170, 251, 8);
const CK_S_PINK = tornScrapPath(200, 190, 257, 7);
const CK_S_RECEIPT = tornScrapPath(160, 220, 263, 7);
const CK_S_BLACK = tornScrapPath(230, 155, 269, 9);
const CK_S_POLAROID = tornScrapPath(200, 230, 271, 6);
const CK_S_STRIP = tornScrapPath(260, 84, 277, 8);
const CK_S_SAGE = tornScrapPath(220, 150, 281, 9);

const starPts = (cx: number, cy: number, rOut: number, rIn: number, n: number, rotDeg = -90): string => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rotDeg + (i * 180) / n) * Math.PI) / 180;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
};

const halftoneGrid = (
  cols: number,
  rows: number,
  color: string,
  radiusFn: (c: number, r: number) => number
): string => {
  const out: string[] = [];
  const stepX = 84 / Math.max(1, cols - 1);
  const stepY = 84 / Math.max(1, rows - 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rad = radiusFn(c, r);
      if (rad > 0.4) {
        out.push(
          `<circle cx="${(8 + c * stepX).toFixed(1)}" cy="${(8 + r * stepY).toFixed(1)}" r="${rad.toFixed(1)}" fill="${color}"/>`
        );
      }
    }
  }
  return out.join('');
};

export const EXPANDED_PACK_ITEMS_WAVE_2A: Record<string, PremiumGraphicAsset[]> = {
  // =========================================================================
  // 1. COLLAGE KIT (+20 -> 34 assets)
  // =========================================================================
  'collage-kit': [
    {
      id: 'ck-washi-checker',
      name: 'Checkerboard Washi Tape',
      keywords: ['washi', 'tape', 'checker', 'collage', 'streetwear', 'scrapbook'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 52"><defs><pattern id="w2a_ck_chk" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fafaf9"/><rect width="8" height="8" fill="#18181b"/><rect x="8" y="8" width="8" height="8" fill="#18181b"/></pattern></defs><path d="${CK_W_CHECK}" fill="url(#w2a_ck_chk)" fill-opacity="0.9"/></svg>`,
    },
    {
      id: 'ck-washi-grid-blue',
      name: 'Blueprint Grid Washi Tape',
      keywords: ['washi', 'tape', 'grid', 'graph', 'blue', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 52"><defs><pattern id="w2a_ck_grd" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#e0f2fe"/><path d="M12 0 H0 V12" fill="none" stroke="#38bdf8" stroke-width="0.9"/></pattern></defs><path d="${CK_W_GRID}" fill="url(#w2a_ck_grd)" fill-opacity="0.9"/></svg>`,
    },
    {
      id: 'ck-gold-foil-tape',
      name: 'Gold Foil Masking Tape',
      keywords: ['gold', 'foil', 'tape', 'metallic', 'luxury', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 54"><defs><linearGradient id="w2a_ck_gld" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stop-color="#d4af37"/><stop offset="0.35" stop-color="#fef08a"/><stop offset="0.65" stop-color="#b45309"/><stop offset="1" stop-color="#facc15"/></linearGradient></defs><path d="${CK_W_FOIL}" fill="url(#w2a_ck_gld)" fill-opacity="0.92"/><path d="M12 16 H188 M10 38 H190" stroke="#ffffff" stroke-opacity="0.3" stroke-width="0.8"/></svg>`,
    },
    {
      id: 'ck-holo-tape',
      name: 'Iridescent Holo Tape',
      keywords: ['holo', 'holographic', 'iridescent', 'tape', 'y2k', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 54"><defs><linearGradient id="w2a_ck_holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset="0.33" stop-color="#f0abfc"/><stop offset="0.66" stop-color="#fde047"/><stop offset="1" stop-color="#86efac"/></linearGradient></defs><path d="${CK_W_HOLO}" fill="url(#w2a_ck_holo)" fill-opacity="0.84"/><path d="M18 10 H182" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2"/></svg>`,
    },
    {
      id: 'ck-kraft-packing-tape',
      name: 'Kraft Packing Tape',
      keywords: ['kraft', 'brown', 'packing', 'tape', 'shipping', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 56"><path d="${CK_W_CRAFT}" fill="#b08968" fill-opacity="0.92"/><path d="M10 14 H190 M8 28 H192 M10 42 H190" stroke="#7f5539" stroke-opacity="0.32" stroke-width="1"/></svg>`,
    },
    {
      id: 'ck-hazard-tape',
      name: 'Caution Hazard Tape',
      keywords: ['caution', 'hazard', 'tape', 'streetwear', 'yellow', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 56"><defs><pattern id="w2a_ck_haz" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="24" height="24" fill="#facc15"/><rect width="12" height="24" fill="#18181b"/></pattern></defs><path d="${CK_W_HAZARD}" fill="url(#w2a_ck_haz)" fill-opacity="0.95"/></svg>`,
    },
    {
      id: 'ck-tape-x-cross',
      name: 'Crossed Masking Tape X',
      keywords: ['tape', 'cross', 'x', 'masking', 'collage', 'corner'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><g transform="translate(10 56) rotate(32 70 24)"><path d="${CK_W_SHORT}" fill="#efe4c6" fill-opacity="0.88" stroke="#d4c39b" stroke-width="0.8"/></g><g transform="translate(10 56) rotate(-32 70 24)"><path d="${CK_W_SHORT2}" fill="#e9dcb8" fill-opacity="0.88" stroke="#d4c39b" stroke-width="0.8"/></g></svg>`,
    },
    {
      id: 'ck-corner-tape-pair',
      name: 'Dual Corner Photo Tapes',
      keywords: ['corner', 'tape', 'photo', 'mount', 'collage', 'scrapbook'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 120"><g transform="translate(-14 26) rotate(-38 70 24) scale(0.68)"><path d="${CK_W_SHORT}" fill="#f3e9ce" fill-opacity="0.88"/></g><g transform="translate(86 26) rotate(38 70 24) scale(0.68)"><path d="${CK_W_SHORT2}" fill="#f3e9ce" fill-opacity="0.88"/></g></svg>`,
    },
    {
      id: 'ck-binder-clip',
      name: 'Black Metal Binder Clip',
      keywords: ['binder', 'clip', 'office', 'metal', 'collage', 'paper'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><path d="M36 46 V20 C36 8 64 8 64 20 V46" fill="none" stroke="#d4d4d8" stroke-width="4.5" stroke-linecap="round"/><path d="M42 46 V24 C42 14 58 14 58 24 V46" fill="none" stroke="#a1a1aa" stroke-width="3" stroke-linecap="round"/><polygon points="22,44 78,44 86,94 14,94" fill="#18181b"/><rect x="14" y="84" width="72" height="12" rx="4" fill="#27272a"/><path d="M24 48 H76" stroke="#52525b" stroke-width="2"/></svg>`,
    },
    {
      id: 'ck-safety-pin',
      name: 'Punk Silver Safety Pin',
      keywords: ['safety pin', 'pin', 'punk', 'metal', 'zine', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 50"><defs><linearGradient id="w2a_ck_pin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fafafa"/><stop offset="0.5" stop-color="#a1a1aa"/><stop offset="1" stop-color="#e4e4e7"/></linearGradient></defs><path d="M26 24 H116 C126 24 126 36 114 36 H34" fill="none" stroke="url(#w2a_ck_pin)" stroke-width="4" stroke-linecap="round"/><circle cx="22" cy="28" r="8" fill="none" stroke="url(#w2a_ck_pin)" stroke-width="4"/><rect x="104" y="16" width="22" height="18" rx="9" fill="url(#w2a_ck_pin)" stroke="#71717a" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'ck-blue-pushpin',
      name: 'Cobalt Push Pin',
      keywords: ['pushpin', 'thumbtack', 'blue', 'pin', 'moodboard', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><defs><radialGradient id="w2a_ck_bpin" cx="0.36" cy="0.32" r="0.7"><stop offset="0" stop-color="#93c5fd"/><stop offset="0.55" stop-color="#2563eb"/><stop offset="1" stop-color="#1e3a8a"/></radialGradient></defs><ellipse cx="34" cy="38" rx="16" ry="9" fill="#000" fill-opacity="0.22"/><circle cx="28" cy="27" r="17" fill="url(#w2a_ck_bpin)"/><ellipse cx="22" cy="20" rx="6" ry="4" fill="#fff" fill-opacity="0.55"/></svg>`,
    },
    {
      id: 'ck-brass-brad',
      name: 'Gold Brass Paper Fastener',
      keywords: ['brad', 'brass', 'gold', 'fastener', 'rivet', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><defs><radialGradient id="w2a_ck_brad" cx="0.35" cy="0.3" r="0.72"><stop offset="0" stop-color="#fef9c3"/><stop offset="0.5" stop-color="#d4af37"/><stop offset="1" stop-color="#78350f"/></radialGradient></defs><circle cx="32" cy="33" r="18" fill="#000" fill-opacity="0.2"/><circle cx="30" cy="30" r="18" fill="url(#w2a_ck_brad)"/><circle cx="30" cy="30" r="14" fill="none" stroke="#fef08a" stroke-opacity="0.45" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'ck-wax-seal',
      name: 'Crimson Wax Stamp Seal',
      keywords: ['wax', 'seal', 'stamp', 'crimson', 'editorial', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_ck_wax" cx="0.38" cy="0.32" r="0.7"><stop offset="0" stop-color="#f87171"/><stop offset="0.55" stop-color="#b91c1c"/><stop offset="1" stop-color="#7f1d1d"/></radialGradient></defs><path d="M50 8 C66 6 82 14 88 28 C96 44 92 68 78 82 C64 94 36 96 22 82 C8 68 6 42 16 26 C24 12 36 10 50 8 Z" fill="url(#w2a_ck_wax)"/><circle cx="50" cy="50" r="28" fill="none" stroke="#fecaca" stroke-opacity="0.45" stroke-width="2.5"/><polygon points="${starPts(50, 50, 15, 7, 5)}" fill="#fca5a5" fill-opacity="0.65"/></svg>`,
    },
    {
      id: 'ck-torn-graph-paper',
      name: 'Torn Graph Paper Scrap',
      keywords: ['graph', 'grid', 'torn paper', 'notebook', 'collage', 'scrap'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 170"><defs><clipPath id="w2a_ck_grc"><path d="${CK_S_GRAPH}"/></clipPath><pattern id="w2a_ck_grp" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0 H0 V16" fill="none" stroke="#93c5fd" stroke-width="0.9"/></pattern></defs><path d="${CK_S_GRAPH}" fill="#000" fill-opacity="0.16" transform="translate(2 3)"/><g clip-path="url(#w2a_ck_grc)"><rect width="240" height="170" fill="#f8fafc"/><rect width="240" height="170" fill="url(#w2a_ck_grp)"/></g></svg>`,
    },
    {
      id: 'ck-torn-pink-note',
      name: 'Torn Blush Sticky Note',
      keywords: ['sticky', 'note', 'pink', 'torn paper', 'collage', 'scrapbook'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 190"><path d="${CK_S_PINK}" fill="#000" fill-opacity="0.14" transform="translate(3 4)"/><path d="${CK_S_PINK}" fill="#fbcfe8"/><path d="M24 54 H176 M24 84 H176 M24 114 H156" stroke="#ec4899" stroke-opacity="0.28" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'ck-torn-receipt',
      name: 'Torn Thermal Receipt Slip',
      keywords: ['receipt', 'thermal', 'paper', 'streetwear', 'collage', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 220"><defs><clipPath id="w2a_ck_rcp"><path d="${CK_S_RECEIPT}"/></clipPath></defs><path d="${CK_S_RECEIPT}" fill="#000" fill-opacity="0.16" transform="translate(2 3)"/><g clip-path="url(#w2a_ck_rcp)"><rect width="160" height="220" fill="#f5f5f4"/><g fill="#52525b"><rect x="26" y="24" width="108" height="8"/><rect x="26" y="46" width="64" height="4"/><rect x="108" y="46" width="26" height="4"/><rect x="26" y="62" width="72" height="4"/><rect x="108" y="62" width="26" height="4"/><rect x="26" y="78" width="56" height="4"/><rect x="108" y="78" width="26" height="4"/><rect x="26" y="96" width="108" height="2"/><rect x="26" y="110" width="46" height="6"/><rect x="98" y="110" width="36" height="6"/></g><g fill="#27272a"><rect x="28" y="142" width="3" height="32"/><rect x="35" y="142" width="6" height="32"/><rect x="45" y="142" width="2" height="32"/><rect x="52" y="142" width="8" height="32"/><rect x="64" y="142" width="3" height="32"/><rect x="72" y="142" width="5" height="32"/><rect x="82" y="142" width="2" height="32"/><rect x="89" y="142" width="7" height="32"/><rect x="100" y="142" width="4" height="32"/><rect x="109" y="142" width="6" height="32"/><rect x="120" y="142" width="3" height="32"/></g></g></svg>`,
    },
    {
      id: 'ck-torn-black-card',
      name: 'Torn Black Cardstock',
      keywords: ['black', 'cardstock', 'torn paper', 'grunge', 'dark', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 155"><path d="${CK_S_BLACK}" fill="#000" fill-opacity="0.28" transform="translate(2 3)"/><path d="${CK_S_BLACK}" fill="#18181b"/><path d="${CK_S_BLACK}" fill="none" stroke="#52525b" stroke-opacity="0.55" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'ck-torn-polaroid',
      name: 'Torn Instant Photo Frame',
      keywords: ['polaroid', 'instant', 'frame', 'photo', 'collage', 'scrapbook'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 230"><defs><clipPath id="w2a_ck_pol"><path d="${CK_S_POLAROID}"/></clipPath></defs><path d="${CK_S_POLAROID}" fill="#000" fill-opacity="0.2" transform="translate(3 4)"/><g clip-path="url(#w2a_ck_pol)"><rect width="200" height="230" fill="#faf8f5"/><rect x="18" y="18" width="164" height="156" fill="#27272a"/></g></svg>`,
    },
    {
      id: 'ck-torn-headline-strip',
      name: 'Torn Paper Headline Strip',
      keywords: ['strip', 'banner', 'torn paper', 'headline', 'collage', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 84"><path d="${CK_S_STRIP}" fill="#000" fill-opacity="0.16" transform="translate(2 3)"/><path d="${CK_S_STRIP}" fill="#fef3c7"/></svg>`,
    },
    {
      id: 'ck-torn-sage-paper',
      name: 'Torn Sage Botanical Scrap',
      keywords: ['sage', 'green', 'torn paper', 'editorial', 'collage', 'scrap'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 150"><path d="${CK_S_SAGE}" fill="#000" fill-opacity="0.16" transform="translate(2 3)"/><path d="${CK_S_SAGE}" fill="#a7c4b5"/><path d="M24 38 H196 M20 76 H200 M28 112 H192" stroke="#6b8f7e" stroke-opacity="0.3" stroke-width="0.9"/></svg>`,
    },
  ],

  // =========================================================================
  // 2. LASER GRADIENT (+20 -> 32 assets)
  // =========================================================================
  'laser-gradient': [
    {
      id: 'lg-holo-torus',
      name: 'Iridescent Wire Torus',
      keywords: ['laser', 'torus', 'donut', 'wireframe', 'holographic', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><g fill="none" stroke="url(#w2a_lg_1)" stroke-width="2"><circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="16"/><ellipse cx="50" cy="50" rx="40" ry="18"/><ellipse cx="50" cy="50" rx="18" ry="40"/><ellipse cx="50" cy="50" rx="34" ry="26" transform="rotate(45 50 50)"/><ellipse cx="50" cy="50" rx="34" ry="26" transform="rotate(-45 50 50)"/></g></svg>`,
    },
    {
      id: 'lg-holo-heart',
      name: 'Laser Wireframe Heart',
      keywords: ['laser', 'heart', 'holographic', 'y2k', 'cyber', 'love'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset="0.5" stop-color="#e879f9"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs><path d="M50 86 C20 66 10 46 15 30 C20 15 38 14 50 28 C62 14 80 15 85 30 C90 46 80 66 50 86 Z" fill="url(#w2a_lg_2)" fill-opacity="0.18" stroke="url(#w2a_lg_2)" stroke-width="3.5"/><path d="M50 74 C28 58 22 44 26 33 C29 24 41 23 50 34 C59 23 71 24 74 33 C78 44 72 58 50 74 Z" fill="none" stroke="url(#w2a_lg_2)" stroke-width="1.8"/></svg>`,
    },
    {
      id: 'lg-prism-pyramid',
      name: 'Chromatic Glass Pyramid',
      keywords: ['laser', 'pyramid', 'prism', 'triangle', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#818cf8"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><polygon points="50,10 90,78 50,90 10,78" fill="url(#w2a_lg_3)" fill-opacity="0.2" stroke="url(#w2a_lg_3)" stroke-width="3"/><line x1="50" y1="10" x2="50" y2="90" stroke="url(#w2a_lg_3)" stroke-width="2.5"/><line x1="10" y1="78" x2="90" y2="78" stroke="url(#w2a_lg_3)" stroke-width="1.5" stroke-dasharray="4 3"/></svg>`,
    },
    {
      id: 'lg-laser-spiral',
      name: 'Laser Vortex Spiral',
      keywords: ['laser', 'spiral', 'vortex', 'hypnotic', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><path d="M50 50 C50 44 58 44 58 50 C58 60 40 60 40 48 C40 34 66 34 66 52 C66 72 30 72 30 46 C30 22 76 22 76 54 C76 84 18 84 18 44 C18 10 88 10 88 56" fill="none" stroke="url(#w2a_lg_4)" stroke-width="3.2" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'lg-spectral-butterfly',
      name: 'Cyber Laser Butterfly',
      keywords: ['laser', 'butterfly', 'y2k', 'holographic', 'wings'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><defs><linearGradient id="w2a_lg_5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#e879f9"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><path d="M60 44 C46 12 10 10 12 42 C14 60 36 56 54 54 C30 62 18 86 38 90 C52 92 58 72 60 60 C62 72 68 92 82 90 C102 86 90 62 66 54 C84 56 106 60 108 42 C110 10 74 12 60 44 Z" fill="url(#w2a_lg_5)" fill-opacity="0.22" stroke="url(#w2a_lg_5)" stroke-width="3"/><line x1="60" y1="24" x2="60" y2="78" stroke="url(#w2a_lg_5)" stroke-width="3.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'lg-tunnel-grid',
      name: 'Chromatic Tunnel Grid',
      keywords: ['laser', 'tunnel', 'grid', 'perspective', 'synthwave', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_6" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><g fill="none" stroke="url(#w2a_lg_6)" stroke-width="2"><rect x="8" y="8" width="84" height="84"/><rect x="20" y="20" width="60" height="60"/><rect x="32" y="32" width="36" height="36"/><rect x="42" y="42" width="16" height="16"/><line x1="8" y1="8" x2="42" y2="42"/><line x1="92" y1="8" x2="58" y2="42"/><line x1="8" y1="92" x2="42" y2="58"/><line x1="92" y1="92" x2="58" y2="58"/></g></svg>`,
    },
    {
      id: 'lg-dichroic-knot',
      name: 'Dichroic Infinity Knot',
      keywords: ['laser', 'infinity', 'knot', 'loop', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><defs><linearGradient id="w2a_lg_7" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs><path d="M32 16 C12 16 12 54 32 54 C50 54 70 16 88 16 C108 16 108 54 88 54 C70 54 50 16 32 16 Z" fill="none" stroke="url(#w2a_lg_7)" stroke-width="6"/><path d="M32 23 C20 23 20 47 32 47 C47 47 73 23 88 23 C100 23 100 47 88 47 C73 47 47 23 32 23 Z" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'lg-laser-reticle',
      name: 'Holographic Target Reticle',
      keywords: ['laser', 'target', 'crosshair', 'reticle', 'cyber', 'hud'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_8" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><g fill="none" stroke="url(#w2a_lg_8)" stroke-width="2.6"><circle cx="50" cy="50" r="36" stroke-dasharray="18 8"/><circle cx="50" cy="50" r="22"/><line x1="50" y1="4" x2="50" y2="26"/><line x1="50" y1="74" x2="50" y2="96"/><line x1="4" y1="50" x2="26" y2="50"/><line x1="74" y1="50" x2="96" y2="50"/></g><circle cx="50" cy="50" r="5" fill="url(#w2a_lg_8)"/></svg>`,
    },
    {
      id: 'lg-spectral-crescent',
      name: 'Iridescent Crescent Moon',
      keywords: ['laser', 'crescent', 'moon', 'celestial', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_9" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><path d="M62 12 A38 38 0 1 0 88 70 A29 29 0 1 1 62 12 Z" fill="url(#w2a_lg_9)" fill-opacity="0.3" stroke="url(#w2a_lg_9)" stroke-width="3.2"/><path d="M72 22 C73 30 76 33 84 34 C76 35 73 38 72 46 C71 38 68 35 60 34 C68 33 71 30 72 22 Z" fill="url(#w2a_lg_9)"/></svg>`,
    },
    {
      id: 'lg-laser-eye',
      name: 'Cyber Prism Eye',
      keywords: ['laser', 'eye', 'vision', 'prism', 'cyber', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 76"><defs><linearGradient id="w2a_lg_10" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs><path d="M8 38 Q60 -4 112 38 Q60 80 8 38 Z" fill="url(#w2a_lg_10)" fill-opacity="0.16" stroke="url(#w2a_lg_10)" stroke-width="3.5"/><circle cx="60" cy="38" r="18" fill="none" stroke="url(#w2a_lg_10)" stroke-width="3"/><path d="M60 22 C61 34 64 37 76 38 C64 39 61 42 60 54 C59 42 56 39 44 38 C56 37 59 34 60 22 Z" fill="url(#w2a_lg_10)"/></svg>`,
    },
    {
      id: 'lg-holo-helix',
      name: 'Spectral DNA Helix',
      keywords: ['laser', 'helix', 'dna', 'wave', 'science', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><defs><linearGradient id="w2a_lg_11" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#e879f9"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><path d="M8 16 C30 16 34 54 60 54 C86 54 90 16 112 16" fill="none" stroke="url(#w2a_lg_11)" stroke-width="3.5"/><path d="M8 54 C30 54 34 16 60 16 C86 16 90 54 112 54" fill="none" stroke="url(#w2a_lg_11)" stroke-width="3.5"/><g stroke="url(#w2a_lg_11)" stroke-width="1.8" opacity="0.8"><line x1="20" y1="22" x2="20" y2="48"/><line x1="48" y1="22" x2="48" y2="48"/><line x1="72" y1="22" x2="72" y2="48"/><line x1="100" y1="22" x2="100" y2="48"/></g></svg>`,
    },
    {
      id: 'lg-holo-flower',
      name: 'Iridescent Wire Lotus',
      keywords: ['laser', 'flower', 'lotus', 'petal', 'holographic', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_12" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><g fill="url(#w2a_lg_12)" fill-opacity="0.16" stroke="url(#w2a_lg_12)" stroke-width="2.4"><ellipse cx="50" cy="50" rx="14" ry="40"/><ellipse cx="50" cy="50" rx="14" ry="40" transform="rotate(45 50 50)"/><ellipse cx="50" cy="50" rx="14" ry="40" transform="rotate(90 50 50)"/><ellipse cx="50" cy="50" rx="14" ry="40" transform="rotate(135 50 50)"/></g><circle cx="50" cy="50" r="8" fill="url(#w2a_lg_12)"/></svg>`,
    },
    {
      id: 'lg-prism-arch',
      name: 'Prismatic Portal Arch',
      keywords: ['laser', 'arch', 'portal', 'frame', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><defs><linearGradient id="w2a_lg_13" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs><path d="M14 110 V46 A36 36 0 0 1 86 46 V110 Z" fill="url(#w2a_lg_13)" fill-opacity="0.14" stroke="url(#w2a_lg_13)" stroke-width="3.5"/><path d="M24 110 V48 A26 26 0 0 1 76 48 V110" fill="none" stroke="url(#w2a_lg_13)" stroke-width="2"/><path d="M34 110 V50 A16 16 0 0 1 66 50 V110" fill="none" stroke="url(#w2a_lg_13)" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'lg-liquid-drop',
      name: 'Dichroic Liquid Droplet',
      keywords: ['laser', 'drop', 'liquid', 'water', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><linearGradient id="w2a_lg_14" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a5f3fc"/><stop offset="0.45" stop-color="#c084fc"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><path d="M50 8 C50 8 84 48 84 70 A34 34 0 1 1 16 70 C16 48 50 8 50 8 Z" fill="url(#w2a_lg_14)" fill-opacity="0.3" stroke="url(#w2a_lg_14)" stroke-width="3.5"/><path d="M32 68 A18 18 0 0 0 50 86" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="3" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'lg-laser-wave-disc',
      name: 'Holographic Wave Disc',
      keywords: ['laser', 'disc', 'vinyl', 'wave', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2a_lg_15" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#f472b6"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><circle cx="50" cy="50" r="42" fill="url(#w2a_lg_15)" fill-opacity="0.16" stroke="url(#w2a_lg_15)" stroke-width="3"/><path d="M12 42 Q30 28 50 42 T88 42 M10 54 Q30 40 50 54 T90 54 M14 66 Q32 52 50 66 T86 66" fill="none" stroke="url(#w2a_lg_15)" stroke-width="2.4"/></svg>`,
    },
    {
      id: 'lg-plasma-orb',
      name: 'Plasma Wire Sphere',
      keywords: ['laser', 'sphere', 'orb', '3d', 'wireframe', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_lg_16" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#38bdf8"/><stop offset="0.7" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></radialGradient></defs><circle cx="50" cy="50" r="40" fill="url(#w2a_lg_16)" fill-opacity="0.28" stroke="url(#w2a_lg_16)" stroke-width="3"/><ellipse cx="50" cy="50" rx="40" ry="14" fill="none" stroke="url(#w2a_lg_16)" stroke-width="1.8"/><ellipse cx="50" cy="50" rx="14" ry="40" fill="none" stroke="url(#w2a_lg_16)" stroke-width="1.8"/></svg>`,
    },
    {
      id: 'lg-star-cluster',
      name: 'Laser Sparkle Cluster',
      keywords: ['laser', 'stars', 'sparkles', 'cluster', 'y2k', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><defs><linearGradient id="w2a_lg_17" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset="0.5" stop-color="#e879f9"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><path d="M44 10 C46 34 52 40 76 42 C52 44 46 50 44 74 C42 50 36 44 12 42 C36 40 42 34 44 10 Z" fill="url(#w2a_lg_17)"/><path d="M90 16 C91 28 95 32 108 33 C95 34 91 38 90 50 C89 38 85 34 72 33 C85 32 89 28 90 16 Z" fill="none" stroke="url(#w2a_lg_17)" stroke-width="2.5"/><path d="M78 56 C79 66 82 69 92 70 C82 71 79 74 78 84 C77 74 74 71 64 70 C74 69 77 66 78 56 Z" fill="url(#w2a_lg_17)"/></svg>`,
    },
    {
      id: 'lg-prism-bolt',
      name: 'Chromatic Lightning Bolt',
      keywords: ['laser', 'lightning', 'bolt', 'energy', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><linearGradient id="w2a_lg_18" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs><polygon points="58,6 20,58 48,58 38,104 82,46 52,46" fill="url(#w2a_lg_18)" fill-opacity="0.28" stroke="url(#w2a_lg_18)" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'lg-cyber-crown',
      name: 'Holographic Wire Crown',
      keywords: ['laser', 'crown', 'cyber', 'y2k', 'holographic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><defs><linearGradient id="w2a_lg_19" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#e879f9"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><polygon points="14,66 22,22 46,44 60,12 74,44 98,22 106,66" fill="url(#w2a_lg_19)" fill-opacity="0.2" stroke="url(#w2a_lg_19)" stroke-width="3.5" stroke-linejoin="round"/><circle cx="60" cy="12" r="4.5" fill="url(#w2a_lg_19)"/><circle cx="22" cy="22" r="4" fill="url(#w2a_lg_19)"/><circle cx="98" cy="22" r="4" fill="url(#w2a_lg_19)"/></svg>`,
    },
    {
      id: 'lg-spectral-badge',
      name: 'Iridescent Ribbon Frame',
      keywords: ['laser', 'badge', 'frame', 'ribbon', 'holographic', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70"><defs><linearGradient id="w2a_lg_20" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs><rect x="6" y="10" width="128" height="50" rx="25" fill="url(#w2a_lg_20)" fill-opacity="0.16" stroke="url(#w2a_lg_20)" stroke-width="3.5"/><rect x="14" y="18" width="112" height="34" rx="17" fill="none" stroke="url(#w2a_lg_20)" stroke-width="1.5" stroke-dasharray="6 4"/></svg>`,
    },
  ],

  // =========================================================================
  // 3. BAUHAUS VECTOR (+20 -> 32 assets)
  // =========================================================================
  'bauhaus-vector': [
    {
      id: 'bh-stacked-arches',
      name: 'Bauhaus Stacked Arches',
      keywords: ['bauhaus', 'arch', 'swiss', 'geometric', 'primary'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 90 V50 A40 40 0 0 1 90 50 V90 Z" fill="#2563eb"/><path d="M24 90 V54 A26 26 0 0 1 76 54 V90 Z" fill="#facc15"/><path d="M38 90 V58 A12 12 0 0 1 62 58 V90 Z" fill="#ef4444"/></svg>`,
    },
    {
      id: 'bh-diagonal-stripes',
      name: 'Modernist Stripe Disc',
      keywords: ['bauhaus', 'stripes', 'disc', 'circle', 'swiss'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="w2a_bh_1"><circle cx="50" cy="50" r="42"/></clipPath></defs><circle cx="50" cy="50" r="42" fill="#fafafa"/><g clip-path="url(#w2a_bh_1)"><rect x="0" y="8" width="100" height="12" fill="#18181b"/><rect x="0" y="32" width="100" height="12" fill="#ef4444"/><rect x="0" y="56" width="100" height="12" fill="#2563eb"/><rect x="0" y="80" width="100" height="12" fill="#facc15"/></g></svg>`,
    },
    {
      id: 'bh-totem-pillar',
      name: 'Bauhaus Geometric Totem',
      keywords: ['bauhaus', 'totem', 'shapes', 'mid-century', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 120"><circle cx="40" cy="24" r="18" fill="#ef4444"/><polygon points="18,68 62,68 40,42" fill="#facc15"/><rect x="18" y="72" width="44" height="38" fill="#2563eb"/><circle cx="40" cy="91" r="10" fill="#fafafa"/></svg>`,
    },
    {
      id: 'bh-balance-beam',
      name: 'Kandinsky Balance Beam',
      keywords: ['bauhaus', 'kandinsky', 'balance', 'geometric', 'art'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="36,88 64,88 50,58" fill="#18181b"/><line x1="12" y1="54" x2="88" y2="34" stroke="#18181b" stroke-width="6"/><circle cx="22" cy="36" r="14" fill="#ef4444"/><rect x="68" y="10" width="20" height="20" fill="#2563eb"/><circle cx="50" cy="44" r="7" fill="#facc15"/></svg>`,
    },
    {
      id: 'bh-interlock-rings',
      name: 'Bauhaus Interlock Rings',
      keywords: ['bauhaus', 'rings', 'circles', 'swiss', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><circle cx="42" cy="40" r="28" fill="none" stroke="#ef4444" stroke-width="10"/><circle cx="78" cy="40" r="28" fill="none" stroke="#2563eb" stroke-width="10"/><circle cx="60" cy="40" r="10" fill="#facc15"/></svg>`,
    },
    {
      id: 'bh-half-moon-grid',
      name: 'Swiss Semicircle Grid',
      keywords: ['bauhaus', 'semicircle', 'grid', 'tile', 'pattern'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10 H50 A40 40 0 0 1 10 50 Z" fill="#18181b"/><path d="M50 10 H90 A40 40 0 0 1 50 50 Z" fill="#ef4444"/><path d="M10 50 H50 A40 40 0 0 1 10 90 Z" fill="#facc15"/><path d="M50 50 H90 A40 40 0 0 1 50 90 Z" fill="#2563eb"/></svg>`,
    },
    {
      id: 'bh-construct-wedge',
      name: 'Constructivist Red Wedge',
      keywords: ['bauhaus', 'constructivist', 'wedge', 'triangle', 'poster'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="64" cy="50" r="30" fill="#fafafa"/><polygon points="8,24 68,50 8,76" fill="#ef4444"/><rect x="64" y="14" width="8" height="72" fill="#18181b"/></svg>`,
    },
    {
      id: 'bh-sundial-fan',
      name: 'Bauhaus Primary Fan',
      keywords: ['bauhaus', 'fan', 'sun', 'radial', 'geometric'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><path d="M60 64 L10 64 A50 50 0 0 1 25 28 Z" fill="#ef4444"/><path d="M60 64 L25 28 A50 50 0 0 1 60 14 Z" fill="#facc15"/><path d="M60 64 L60 14 A50 50 0 0 1 95 28 Z" fill="#2563eb"/><path d="M60 64 L95 28 A50 50 0 0 1 110 64 Z" fill="#18181b"/></svg>`,
    },
    {
      id: 'bh-nested-frame',
      name: 'Albers Nested Squares',
      keywords: ['bauhaus', 'albers', 'squares', 'homage', 'color'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" fill="#18181b"/><rect x="18" y="22" width="64" height="64" fill="#2563eb"/><rect x="28" y="34" width="44" height="44" fill="#ef4444"/><rect x="38" y="46" width="24" height="24" fill="#facc15"/></svg>`,
    },
    {
      id: 'bh-dual-bridge',
      name: 'Modernist Twin Bridge',
      keywords: ['bauhaus', 'bridge', 'arch', 'architecture', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect x="10" y="14" width="100" height="14" fill="#18181b"/><path d="M10 68 V36 A22 22 0 0 1 54 36 V68 H40 V40 A8 8 0 0 0 24 40 V68 Z" fill="#ef4444"/><path d="M66 68 V36 A22 22 0 0 1 110 36 V68 H96 V40 A8 8 0 0 0 80 40 V68 Z" fill="#2563eb"/><circle cx="60" cy="48" r="7" fill="#facc15"/></svg>`,
    },
    {
      id: 'bh-pendulum',
      name: 'Bauhaus Clock Pendulum',
      keywords: ['bauhaus', 'pendulum', 'clock', 'kinetic', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><rect x="16" y="10" width="68" height="10" fill="#18181b"/><line x1="50" y1="20" x2="66" y2="76" stroke="#18181b" stroke-width="5"/><circle cx="68" cy="82" r="18" fill="#facc15"/><circle cx="34" cy="54" r="12" fill="#ef4444"/><rect x="24" y="80" width="20" height="20" fill="#2563eb"/></svg>`,
    },
    {
      id: 'bh-checker-diamond',
      name: 'Swiss Diagonal Diamond',
      keywords: ['bauhaus', 'diamond', 'checker', 'swiss', 'geometric'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,8 92,50 50,50" fill="#ef4444"/><polygon points="50,8 50,50 8,50" fill="#facc15"/><polygon points="8,50 50,50 50,92" fill="#2563eb"/><polygon points="92,50 50,92 50,50" fill="#18181b"/></svg>`,
    },
    {
      id: 'bh-pill-stack',
      name: 'Bauhaus Capsule Stack',
      keywords: ['bauhaus', 'capsule', 'pill', 'bars', 'swiss'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="12" width="80" height="20" rx="10" fill="#ef4444"/><rect x="24" y="40" width="66" height="20" rx="10" fill="#facc15"/><rect x="10" y="68" width="56" height="20" rx="10" fill="#2563eb"/><circle cx="80" cy="78" r="10" fill="#18181b"/></svg>`,
    },
    {
      id: 'bh-hourglass',
      name: 'Primary Hourglass Emblem',
      keywords: ['bauhaus', 'hourglass', 'triangles', 'geometric'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="16,12 84,12 50,50" fill="#ef4444"/><polygon points="16,88 84,88 50,50" fill="#2563eb"/><circle cx="24" cy="50" r="10" fill="#facc15"/><circle cx="76" cy="50" r="10" fill="#18181b"/></svg>`,
    },
    {
      id: 'bh-split-pillar',
      name: 'Split Circle Pillar',
      keywords: ['bauhaus', 'pillar', 'circle', 'mid-century', 'graphic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M46 10 A40 40 0 0 0 46 90 Z" fill="#2563eb"/><path d="M54 10 A40 40 0 0 1 54 90 Z" fill="#ef4444"/><rect x="44" y="10" width="12" height="80" fill="#facc15"/></svg>`,
    },
    {
      id: 'bh-pennant-flag',
      name: 'Constructivist Pennant',
      keywords: ['bauhaus', 'flag', 'pennant', 'signal', 'poster'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="16" y="10" width="8" height="82" fill="#18181b"/><polygon points="24,14 90,34 24,54" fill="#ef4444"/><circle cx="44" cy="34" r="9" fill="#fafafa"/><rect x="24" y="58" width="44" height="16" fill="#facc15"/></svg>`,
    },
    {
      id: 'bh-quarter-mandala',
      name: 'Bauhaus Clover Wheel',
      keywords: ['bauhaus', 'clover', 'wheel', 'mandala', 'geometric'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="32" cy="32" r="22" fill="#ef4444"/><circle cx="68" cy="32" r="22" fill="#facc15"/><circle cx="32" cy="68" r="22" fill="#2563eb"/><circle cx="68" cy="68" r="22" fill="#18181b"/><rect x="38" y="38" width="24" height="24" fill="#fafafa"/></svg>`,
    },
    {
      id: 'bh-stair-arch',
      name: 'Modernist Stair Portal',
      keywords: ['bauhaus', 'stairs', 'portal', 'architecture', 'swiss'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M12 88 V44 A38 38 0 0 1 88 44 V88 Z" fill="#facc15"/><path d="M12 88 V72 H32 V56 H52 V40 H72 V88 Z" fill="#18181b"/><circle cx="30" cy="32" r="10" fill="#ef4444"/></svg>`,
    },
    {
      id: 'bh-clock-face',
      name: 'Swiss Minimalist Dial',
      keywords: ['bauhaus', 'clock', 'dial', 'swiss', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#fafafa" stroke="#18181b" stroke-width="6"/><line x1="50" y1="50" x2="50" y2="20" stroke="#18181b" stroke-width="6" stroke-linecap="round"/><line x1="50" y1="50" x2="76" y2="50" stroke="#18181b" stroke-width="5" stroke-linecap="round"/><line x1="50" y1="50" x2="30" y2="70" stroke="#ef4444" stroke-width="3"/><circle cx="50" cy="50" r="5" fill="#ef4444"/></svg>`,
    },
    {
      id: 'bh-asymmetric-block',
      name: 'Dessau Grid Composition',
      keywords: ['bauhaus', 'dessau', 'grid', 'composition', 'poster'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="42" height="52" fill="#2563eb"/><rect x="54" y="8" width="38" height="24" fill="#ef4444"/><rect x="54" y="36" width="38" height="56" fill="#facc15"/><circle cx="29" cy="76" r="16" fill="#18181b"/></svg>`,
    },
  ],

  // =========================================================================
  // 4. DIFFUSION AURA (+20 -> 32 assets)
  // =========================================================================
  'diffusion-aura': [
    {
      id: 'da-aurora-veil',
      name: 'Northern Aurora Veil',
      keywords: ['aura', 'aurora', 'teal', 'violet', 'glow', 'diffusion'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><defs><radialGradient id="w2a_da_1" cx="45%" cy="50%" r="55%"><stop offset="0" stop-color="#5eead4" stop-opacity="0.95"/><stop offset="0.45" stop-color="#818cf8" stop-opacity="0.7"/><stop offset="1" stop-color="#4c1d95" stop-opacity="0"/></radialGradient></defs><ellipse cx="60" cy="40" rx="56" ry="34" fill="url(#w2a_da_1)"/></svg>`,
    },
    {
      id: 'da-lime-cyber-glow',
      name: 'Acid Lime Mist Orb',
      keywords: ['aura', 'lime', 'acid', 'neon', 'glow', 'blur'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_2" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ecfccb"/><stop offset="0.4" stop-color="#a3e635" stop-opacity="0.82"/><stop offset="1" stop-color="#3f6212" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_2)"/></svg>`,
    },
    {
      id: 'da-ruby-eclipse',
      name: 'Crimson Ruby Eclipse',
      keywords: ['aura', 'ruby', 'crimson', 'red', 'eclipse', 'glow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_3" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#09090b"/><stop offset="0.42" stop-color="#09090b"/><stop offset="0.58" stop-color="#f43f5e" stop-opacity="0.95"/><stop offset="1" stop-color="#be123c" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_3)"/></svg>`,
    },
    {
      id: 'da-peach-lavender',
      name: 'Peach & Lavender Cloud',
      keywords: ['aura', 'peach', 'lavender', 'pastel', 'cloud', 'soft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><defs><radialGradient id="w2a_da_4a" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fdba74" stop-opacity="0.9"/><stop offset="1" stop-color="#fdba74" stop-opacity="0"/></radialGradient><radialGradient id="w2a_da_4b" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#d8b4fe" stop-opacity="0.9"/><stop offset="1" stop-color="#d8b4fe" stop-opacity="0"/></radialGradient></defs><circle cx="42" cy="44" r="38" fill="url(#w2a_da_4a)"/><circle cx="76" cy="56" r="38" fill="url(#w2a_da_4b)"/></svg>`,
    },
    {
      id: 'da-thermal-bloom',
      name: 'Infrared Thermal Bloom',
      keywords: ['aura', 'thermal', 'infrared', 'heat', 'gradient', 'glow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_5" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fef08a"/><stop offset="0.3" stop-color="#f97316"/><stop offset="0.6" stop-color="#db2777" stop-opacity="0.8"/><stop offset="0.82" stop-color="#4338ca" stop-opacity="0.55"/><stop offset="1" stop-color="#1e1b4b" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="48" fill="url(#w2a_da_5)"/></svg>`,
    },
    {
      id: 'da-pearl-iridescent',
      name: 'Iridescent Pearl Mist',
      keywords: ['aura', 'pearl', 'white', 'iridescent', 'dreamy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_6" cx="38%" cy="35%" r="60%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#e0f2fe" stop-opacity="0.85"/><stop offset="0.72" stop-color="#f5d0fe" stop-opacity="0.55"/><stop offset="1" stop-color="#f5d0fe" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_6)"/></svg>`,
    },
    {
      id: 'da-golden-horizon',
      name: 'Golden Hour Horizon',
      keywords: ['aura', 'gold', 'sunset', 'horizon', 'warm', 'light'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70"><defs><radialGradient id="w2a_da_7" cx="50%" cy="70%" r="65%"><stop offset="0" stop-color="#fef9c3"/><stop offset="0.38" stop-color="#f59e0b" stop-opacity="0.85"/><stop offset="0.75" stop-color="#ea580c" stop-opacity="0.45"/><stop offset="1" stop-color="#ea580c" stop-opacity="0"/></radialGradient></defs><ellipse cx="70" cy="48" rx="68" ry="34" fill="url(#w2a_da_7)"/></svg>`,
    },
    {
      id: 'da-ultraviolet-core',
      name: 'Ultraviolet Plasma Core',
      keywords: ['aura', 'ultraviolet', 'purple', 'indigo', 'neon'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_8" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f0abfc"/><stop offset="0.42" stop-color="#9333ea" stop-opacity="0.85"/><stop offset="1" stop-color="#3b0764" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_8)"/></svg>`,
    },
    {
      id: 'da-mint-glacier',
      name: 'Glacier Mint Diffusion',
      keywords: ['aura', 'mint', 'ice', 'cyan', 'cool', 'glow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_9" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ecfeff"/><stop offset="0.45" stop-color="#2dd4bf" stop-opacity="0.75"/><stop offset="1" stop-color="#0f766e" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_9)"/></svg>`,
    },
    {
      id: 'da-tri-prism-orb',
      name: 'Tri-Color Mesh Aura',
      keywords: ['aura', 'mesh', 'rainbow', 'gradient', 'tri-color'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="w2a_da_10a" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#38bdf8" stop-opacity="0.88"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></radialGradient><radialGradient id="w2a_da_10b" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f472b6" stop-opacity="0.88"/><stop offset="1" stop-color="#f472b6" stop-opacity="0"/></radialGradient><radialGradient id="w2a_da_10c" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fde047" stop-opacity="0.88"/><stop offset="1" stop-color="#fde047" stop-opacity="0"/></radialGradient></defs><circle cx="44" cy="44" r="36" fill="url(#w2a_da_10a)"/><circle cx="76" cy="46" r="36" fill="url(#w2a_da_10b)"/><circle cx="60" cy="76" r="36" fill="url(#w2a_da_10c)"/></svg>`,
    },
    {
      id: 'da-rose-ring',
      name: 'Rose Gold Halo Ring',
      keywords: ['aura', 'rose', 'ring', 'halo', 'soft', 'glow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_11" cx="50%" cy="50%" r="50%"><stop offset="0.32" stop-color="#fda4af" stop-opacity="0"/><stop offset="0.65" stop-color="#fb7185" stop-opacity="0.9"/><stop offset="0.82" stop-color="#fde68a" stop-opacity="0.55"/><stop offset="1" stop-color="#fb7185" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_11)"/></svg>`,
    },
    {
      id: 'da-cyan-beam',
      name: 'Electric Cyan Light Beam',
      keywords: ['aura', 'cyan', 'beam', 'streak', 'light', 'flare'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60"><defs><radialGradient id="w2a_da_12" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#22d3ee" stop-opacity="0.85"/><stop offset="1" stop-color="#0284c7" stop-opacity="0"/></radialGradient></defs><ellipse cx="70" cy="30" rx="68" ry="22" fill="url(#w2a_da_12)"/></svg>`,
    },
    {
      id: 'da-magenta-diagonal',
      name: 'Magenta Diagonal Flare',
      keywords: ['aura', 'magenta', 'pink', 'diagonal', 'light leak'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="w2a_da_13" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fbcfe8"/><stop offset="0.4" stop-color="#ec4899" stop-opacity="0.8"/><stop offset="1" stop-color="#831843" stop-opacity="0"/></radialGradient></defs><ellipse cx="60" cy="60" rx="56" ry="24" transform="rotate(-35 60 60)" fill="url(#w2a_da_13)"/></svg>`,
    },
    {
      id: 'da-solar-ring-gold',
      name: 'Solar Corona Ring',
      keywords: ['aura', 'solar', 'corona', 'gold', 'sun', 'halo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_14" cx="50%" cy="50%" r="50%"><stop offset="0.38" stop-color="#f59e0b" stop-opacity="0"/><stop offset="0.62" stop-color="#fef08a" stop-opacity="0.95"/><stop offset="0.8" stop-color="#f97316" stop-opacity="0.65"/><stop offset="1" stop-color="#ea580c" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_14)"/></svg>`,
    },
    {
      id: 'da-indigo-mist',
      name: 'Midnight Sapphire Aura',
      keywords: ['aura', 'sapphire', 'indigo', 'midnight', 'dark', 'glow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_15" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#818cf8"/><stop offset="0.45" stop-color="#3730a3" stop-opacity="0.8"/><stop offset="1" stop-color="#1e1b4b" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_15)"/></svg>`,
    },
    {
      id: 'da-coral-sunset-arc',
      name: 'Coral Sunset Arch Glow',
      keywords: ['aura', 'coral', 'arch', 'sunset', 'diffusion'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><defs><linearGradient id="w2a_da_16" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde047"/><stop offset="0.45" stop-color="#fb7185" stop-opacity="0.85"/><stop offset="1" stop-color="#c084fc" stop-opacity="0"/></linearGradient></defs><path d="M12 114 V48 A38 38 0 0 1 88 48 V114 Z" fill="url(#w2a_da_16)"/></svg>`,
    },
    {
      id: 'da-aqua-eclipse',
      name: 'Aqua Dark Eclipse',
      keywords: ['aura', 'aqua', 'eclipse', 'neon', 'dark'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_17" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#09090b"/><stop offset="0.44" stop-color="#09090b"/><stop offset="0.6" stop-color="#22d3ee" stop-opacity="0.95"/><stop offset="1" stop-color="#0891b2" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#w2a_da_17)"/></svg>`,
    },
    {
      id: 'da-pastel-rainbow',
      name: 'Pastel Prism Mist',
      keywords: ['aura', 'pastel', 'rainbow', 'prism', 'soft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><defs><linearGradient id="w2a_da_18" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fda4af" stop-opacity="0"/><stop offset="0.25" stop-color="#fda4af" stop-opacity="0.85"/><stop offset="0.5" stop-color="#fde68a" stop-opacity="0.85"/><stop offset="0.75" stop-color="#a7f3d0" stop-opacity="0.85"/><stop offset="1" stop-color="#93c5fd" stop-opacity="0"/></linearGradient></defs><ellipse cx="70" cy="40" rx="66" ry="30" fill="url(#w2a_da_18)"/></svg>`,
    },
    {
      id: 'da-neon-flame-orb',
      name: 'Molten Ember Glow',
      keywords: ['aura', 'ember', 'orange', 'flame', 'warm'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2a_da_19" cx="50%" cy="58%" r="52%"><stop offset="0" stop-color="#fef08a"/><stop offset="0.38" stop-color="#f97316" stop-opacity="0.88"/><stop offset="0.75" stop-color="#dc2626" stop-opacity="0.45"/><stop offset="1" stop-color="#7f1d1d" stop-opacity="0"/></radialGradient></defs><ellipse cx="50" cy="54" rx="44" ry="42" fill="url(#w2a_da_19)"/></svg>`,
    },
    {
      id: 'da-dream-halo-dual',
      name: 'Violet & Gold Twin Orbs',
      keywords: ['aura', 'violet', 'gold', 'twin', 'dual', 'glow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><defs><radialGradient id="w2a_da_20a" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#c084fc" stop-opacity="0.9"/><stop offset="1" stop-color="#7e22ce" stop-opacity="0"/></radialGradient><radialGradient id="w2a_da_20b" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fde047" stop-opacity="0.9"/><stop offset="1" stop-color="#d97706" stop-opacity="0"/></radialGradient></defs><circle cx="44" cy="45" r="36" fill="url(#w2a_da_20a)"/><circle cx="78" cy="45" r="34" fill="url(#w2a_da_20b)"/></svg>`,
    },
  ],

  // =========================================================================
  // 5. OP-ART & HALFTONE (+20 -> 32 assets)
  // =========================================================================
  'abstract-op-art': [
    {
      id: 'op-radial-dots',
      name: 'Radial Halftone Burst',
      keywords: ['op-art', 'halftone', 'dots', 'radial', 'burst', 'retro'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${halftoneGrid(9, 9, '#facc15', (c, r) => Math.max(0, 4.4 - Math.hypot(c - 4, r - 4) * 0.85))}</svg>`,
    },
    {
      id: 'op-diag-halftone',
      name: 'Diagonal Halftone Sweep',
      keywords: ['op-art', 'halftone', 'diagonal', 'gradient', 'dots'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${halftoneGrid(9, 9, '#fafafa', (c, r) => Math.max(0.5, 4.6 - (c + r) * 0.28))}</svg>`,
    },
    {
      id: 'op-wave-halftone',
      name: 'Sine Wave Halftone Field',
      keywords: ['op-art', 'halftone', 'wave', 'dots', 'kinetic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${halftoneGrid(9, 9, '#c084fc', (c, r) => 2.3 + Math.sin((c + r) * 0.7) * 1.6)}</svg>`,
    },
    {
      id: 'op-warped-checker',
      name: 'Kinetic Warped Checker',
      keywords: ['op-art', 'checker', 'warp', 'illusion', 'optical'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa"><path d="M8 8 Q30 16 50 8 V28 Q30 36 8 28 Z"/><path d="M50 28 Q70 20 92 28 V48 Q70 40 50 48 Z"/><path d="M8 48 Q30 56 50 48 V68 Q30 76 8 68 Z"/><path d="M50 68 Q70 60 92 68 V88 Q70 80 50 88 Z"/></g><g fill="#a855f7"><path d="M50 8 Q70 0 92 8 V28 Q70 20 50 28 Z"/><path d="M8 28 Q30 36 50 28 V48 Q30 56 8 48 Z"/><path d="M50 48 Q70 40 92 48 V68 Q70 60 50 68 Z"/><path d="M8 68 Q30 76 50 68 V88 Q30 96 8 88 Z"/></g></svg>`,
    },
    {
      id: 'op-moire-rings',
      name: 'Moire Interference Discs',
      keywords: ['op-art', 'moire', 'rings', 'optical', 'illusion'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><g fill="none" stroke="#fafafa" stroke-width="2"><circle cx="48" cy="50" r="10"/><circle cx="48" cy="50" r="18"/><circle cx="48" cy="50" r="26"/><circle cx="48" cy="50" r="34"/><circle cx="48" cy="50" r="42"/></g><g fill="none" stroke="#facc15" stroke-width="2"><circle cx="72" cy="50" r="10"/><circle cx="72" cy="50" r="18"/><circle cx="72" cy="50" r="26"/><circle cx="72" cy="50" r="34"/><circle cx="72" cy="50" r="42"/></g></svg>`,
    },
    {
      id: 'op-spiral-tunnel',
      name: 'Hypnotic Square Vortex',
      keywords: ['op-art', 'vortex', 'spiral', 'tunnel', 'optical'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="2.5"><rect x="10" y="10" width="80" height="80"/><rect x="18" y="18" width="64" height="64" transform="rotate(10 50 50)"/><rect x="26" y="26" width="48" height="48" transform="rotate(20 50 50)"/><rect x="33" y="33" width="34" height="34" transform="rotate(30 50 50)"/><rect x="39" y="39" width="22" height="22" transform="rotate(40 50 50)"/><rect x="44" y="44" width="12" height="12" transform="rotate(50 50 50)"/></g></svg>`,
    },
    {
      id: 'op-zebra-disc',
      name: 'Zebra Wave Optical Disc',
      keywords: ['op-art', 'zebra', 'stripes', 'wave', 'disc'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="w2a_op_1"><circle cx="50" cy="50" r="44"/></clipPath></defs><circle cx="50" cy="50" r="44" fill="#18181b"/><g clip-path="url(#w2a_op_1)" fill="none" stroke="#fafafa" stroke-width="4.5"><path d="M0 16 Q25 6 50 16 T100 16"/><path d="M0 30 Q25 20 50 30 T100 30"/><path d="M0 44 Q25 34 50 44 T100 44"/><path d="M0 58 Q25 48 50 58 T100 58"/><path d="M0 72 Q25 62 50 72 T100 72"/><path d="M0 86 Q25 76 50 86 T100 86"/></g></svg>`,
    },
    {
      id: 'op-pinch-lines',
      name: 'Vertical Pinch Illusion',
      keywords: ['op-art', 'lines', 'pinch', 'kinetic', 'riley'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="2.6"><path d="M12 8 Q28 50 12 92"/><path d="M24 8 Q38 50 24 92"/><path d="M36 8 Q46 50 36 92"/><path d="M50 8 V92"/><path d="M64 8 Q54 50 64 92"/><path d="M76 8 Q62 50 76 92"/><path d="M88 8 Q72 50 88 92"/></g></svg>`,
    },
    {
      id: 'op-diamond-ripple',
      name: 'Concentric Diamond Ripple',
      keywords: ['op-art', 'diamond', 'concentric', 'ripple', 'geometric'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#facc15" stroke-width="2.6"><polygon points="50,6 94,50 50,94 6,50"/><polygon points="50,18 82,50 50,82 18,50"/><polygon points="50,30 70,50 50,70 30,50"/><polygon points="50,40 60,50 50,60 40,50"/></g></svg>`,
    },
    {
      id: 'op-sunbeam-lines',
      name: 'Optical Radial Sunbeam',
      keywords: ['op-art', 'sunbeam', 'rays', 'radial', 'vintage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#fafafa" stroke-width="3">${Array.from(
        { length: 16 },
        (_, i) => {
          const a = (i * 22.5 * Math.PI) / 180;
          return `<line x1="${(50 + Math.cos(a) * 14).toFixed(1)}" y1="${(50 + Math.sin(a) * 14).toFixed(1)}" x2="${(50 + Math.cos(a) * 46).toFixed(1)}" y2="${(50 + Math.sin(a) * 46).toFixed(1)}"/>`;
        }
      ).join('')}</g><circle cx="50" cy="50" r="10" fill="#facc15"/></svg>`,
    },
    {
      id: 'op-iso-cube-grid',
      name: 'Vasarely Isometric Cubes',
      keywords: ['op-art', 'vasarely', 'isometric', 'cubes', '3d', 'illusion'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,8 84,28 50,48 16,28" fill="#fafafa"/><polygon points="16,28 50,48 50,88 16,68" fill="#a855f7"/><polygon points="84,28 50,48 50,88 84,68" fill="#3b0764"/><polygon points="50,24 68,34 50,44 32,34" fill="#facc15"/></svg>`,
    },
    {
      id: 'op-halftone-bar',
      name: 'Gradient Bar Halftone Strip',
      keywords: ['op-art', 'bars', 'strip', 'halftone', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60"><g fill="#fafafa"><rect x="6" y="6" width="128" height="10"/><rect x="6" y="20" width="128" height="7"/><rect x="6" y="31" width="128" height="5"/><rect x="6" y="40" width="128" height="3.5"/><rect x="6" y="47" width="128" height="2.2"/><rect x="6" y="53" width="128" height="1.2"/></g></svg>`,
    },
    {
      id: 'op-warped-bullseye',
      name: 'Offset Kinetic Bullseye',
      keywords: ['op-art', 'bullseye', 'target', 'offset', 'retro'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#fafafa"/><circle cx="53" cy="50" r="35" fill="#18181b"/><circle cx="56" cy="50" r="27" fill="#fafafa"/><circle cx="59" cy="50" r="19" fill="#18181b"/><circle cx="62" cy="50" r="11" fill="#facc15"/></svg>`,
    },
    {
      id: 'op-sine-stack',
      name: 'Oscillating Sine Stack',
      keywords: ['op-art', 'sine', 'waves', 'sound', 'lines'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><g fill="none" stroke="#facc15" stroke-width="2.5">${[14, 24, 34, 44, 54, 64].map((y) => `<path d="M6 ${y} Q24 ${y - 10} 42 ${y} T78 ${y} T114 ${y}"/>`).join('')}</g></svg>`,
    },
    {
      id: 'op-herringbone',
      name: 'Optical Herringbone Block',
      keywords: ['op-art', 'herringbone', 'chevron', 'zigzag', 'pattern'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="4" stroke-linejoin="miter">${[18, 34, 50, 66, 82].map((y) => `<polyline points="10,${y} 30,${y - 12} 50,${y} 70,${y - 12} 90,${y}"/>`).join('')}</g></svg>`,
    },
    {
      id: 'op-ribbon-twist',
      name: 'Mobius Stripe Ribbon',
      keywords: ['op-art', 'mobius', 'ribbon', 'twist', 'stripe'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><path d="M12 46 C26 12 50 12 60 35 C70 58 94 58 108 24" fill="none" stroke="#fafafa" stroke-width="10" stroke-linecap="round"/><path d="M12 46 C26 12 50 12 60 35 C70 58 94 58 108 24" fill="none" stroke="#18181b" stroke-width="4" stroke-dasharray="6 6"/></svg>`,
    },
    {
      id: 'op-arch-interference',
      name: 'Interlocking Line Arches',
      keywords: ['op-art', 'arches', 'lines', 'rainbow', 'geometric'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><g fill="none" stroke="#c084fc" stroke-width="2.6"><path d="M10 70 A40 40 0 0 1 90 70"/><path d="M20 70 A30 30 0 0 1 80 70"/><path d="M30 70 A20 20 0 0 1 70 70"/></g><g fill="none" stroke="#fafafa" stroke-width="2.6"><path d="M30 70 A40 40 0 0 1 110 70"/><path d="M40 70 A30 30 0 0 1 100 70"/><path d="M50 70 A20 20 0 0 1 90 70"/></g></svg>`,
    },
    {
      id: 'op-dot-sphere',
      name: 'Halftone 3D Sphere',
      keywords: ['op-art', 'sphere', 'dots', 'halftone', '3d'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${halftoneGrid(
        9,
        9,
        '#fafafa',
        (c, r) => {
          const d = Math.hypot(c - 4, r - 4);
          if (d > 4.2) {
            return 0;
          }
          return Math.max(0.8, 3.8 * (1 - Math.hypot(c - 2.8, r - 2.6) / 6.8));
        }
      )}</svg>`,
    },
    {
      id: 'op-crescent-dots',
      name: 'Halftone Eclipse Crescent',
      keywords: ['op-art', 'crescent', 'halftone', 'moon', 'dots'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${halftoneGrid(
        9,
        9,
        '#facc15',
        (c, r) => {
          const d1 = Math.hypot(c - 4, r - 4);
          const d2 = Math.hypot(c - 5.4, r - 3.6);
          return d1 <= 4.1 && d2 >= 2.6 ? 3.2 : 0;
        }
      )}</svg>`,
    },
    {
      id: 'op-cross-grid',
      name: 'Kinetic Crosshair Matrix',
      keywords: ['op-art', 'plus', 'cross', 'matrix', 'grid', 'swiss'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#fafafa" stroke-width="2.5" stroke-linecap="round">${[18, 40, 62, 84].flatMap((x) => [18, 40, 62, 84].map((y) => `<path d="M${x - 6} ${y} H${x + 6} M${x} ${y - 6} V${y + 6}"/>`)).join('')}</g></svg>`,
    },
  ],

  // =========================================================================
  // 6. ACID & BEZIER (+20 -> 32 assets)
  // =========================================================================
  'acid-bezier': [
    {
      id: 'ab-bezier-anchor-arc',
      name: 'Bezier Anchor Curve',
      keywords: ['acid', 'bezier', 'vector', 'pen', 'handles', 'design'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><path d="M14 64 C28 10 92 10 106 64" fill="none" stroke="#c4f135" stroke-width="4"/><line x1="18" y1="22" x2="102" y2="22" stroke="#22d3ee" stroke-width="2"/><circle cx="18" cy="22" r="5" fill="#22d3ee"/><circle cx="102" cy="22" r="5" fill="#22d3ee"/><rect x="54" y="16" width="12" height="12" fill="#fb7185" stroke="#ffffff" stroke-width="2"/><rect x="9" y="59" width="10" height="10" fill="#ffffff"/><rect x="101" y="59" width="10" height="10" fill="#ffffff"/></svg>`,
    },
    {
      id: 'ab-razor-12star',
      name: 'Acid 12-Point Razor Star',
      keywords: ['acid', 'star', 'razor', 'spiky', 'y2k', 'lime'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${starPts(50, 50, 47, 14, 12)}" fill="#c4f135"/></svg>`,
    },
    {
      id: 'ab-serrated-ring',
      name: 'Serrated Sawblade Ring',
      keywords: ['acid', 'sawblade', 'ring', 'punk', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${starPts(50, 50, 46, 33, 18)}" fill="#fb7185"/><circle cx="50" cy="50" r="18" fill="#09090b"/></svg>`,
    },
    {
      id: 'ab-acid-smiley',
      name: 'Melted Acid Smiley',
      keywords: ['acid', 'smiley', 'rave', 'melt', 'y2k', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 8 C74 8 92 24 92 48 C92 68 82 78 76 88 C70 94 64 82 58 88 C50 96 44 82 36 86 C26 90 12 72 10 50 C8 26 26 8 50 8 Z" fill="#c4f135"/><ellipse cx="36" cy="38" rx="5" ry="10" fill="#09090b"/><ellipse cx="64" cy="38" rx="5" ry="10" fill="#09090b"/><path d="M28 56 Q50 76 72 56" fill="none" stroke="#09090b" stroke-width="5.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'ab-stretched-flare',
      name: 'Stretched Cyber Star',
      keywords: ['acid', 'star', 'stretched', 'flare', 'y2k', 'chrome'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 60"><path d="M80 2 C82 24 96 28 158 30 C96 32 82 36 80 58 C78 36 64 32 2 30 C64 28 78 24 80 2 Z" fill="#ffffff"/></svg>`,
    },
    {
      id: 'ab-metaball-wire',
      name: 'Acid Wireframe Metaball',
      keywords: ['acid', 'metaball', 'blob', 'wireframe', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><path d="M34 14 C16 14 10 26 10 35 C10 46 18 56 34 56 C48 56 50 44 60 44 C70 44 72 56 86 56 C102 56 110 46 110 35 C110 24 102 14 86 14 C72 14 70 26 60 26 C50 26 48 14 34 14 Z" fill="#c4f135" fill-opacity="0.22" stroke="#c4f135" stroke-width="3.5"/></svg>`,
    },
    {
      id: 'ab-cyber-flower',
      name: 'Sharp Acid Cyber Flower',
      keywords: ['acid', 'flower', 'spiky', 'petal', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#22d3ee">${[0, 60, 120, 180, 240, 300].map((deg) => `<path d="M50 50 Q38 24 50 6 Q62 24 50 50 Z" transform="rotate(${deg} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="10" fill="#09090b" stroke="#c4f135" stroke-width="3"/></svg>`,
    },
    {
      id: 'ab-lightning-trio',
      name: 'Acid Bolt Cluster',
      keywords: ['acid', 'lightning', 'bolt', 'energy', 'rave'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><polygon points="36,8 14,48 30,48 22,82 48,40 32,40" fill="#c4f135"/><polygon points="70,12 48,52 64,52 56,84 82,42 66,42" fill="#fb7185"/><polygon points="102,16 82,52 96,52 88,80 112,44 98,44" fill="#22d3ee"/></svg>`,
    },
    {
      id: 'ab-jagged-burst',
      name: 'Jagged Punk Callout',
      keywords: ['acid', 'jagged', 'burst', 'punk', 'callout'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><polygon points="14,34 26,12 46,24 64,6 78,24 106,14 96,42 114,58 92,68 98,86 70,74 52,86 42,70 12,78 24,54 6,42" fill="none" stroke="#c4f135" stroke-width="3.5" stroke-linejoin="miter"/></svg>`,
    },
    {
      id: 'ab-node-diamond',
      name: 'Vector Node Diamond',
      keywords: ['acid', 'node', 'bezier', 'diamond', 'vector'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,12 88,50 50,88 12,50" fill="none" stroke="#ffffff" stroke-width="3"/><rect x="44" y="6" width="12" height="12" fill="#c4f135"/><rect x="82" y="44" width="12" height="12" fill="#c4f135"/><rect x="44" y="82" width="12" height="12" fill="#c4f135"/><rect x="6" y="44" width="12" height="12" fill="#c4f135"/><circle cx="50" cy="50" r="10" fill="#fb7185"/></svg>`,
    },
    {
      id: 'ab-barbed-ring',
      name: 'Acid Spiked Ring',
      keywords: ['acid', 'barbed', 'spiked', 'ring', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="none" stroke="#c4f135" stroke-width="5"/><g fill="#c4f135">${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => `<polygon points="50,4 55,22 45,22" transform="rotate(${d} 50 50)"/>`).join('')}</g></svg>`,
    },
    {
      id: 'ab-boomerang-star',
      name: 'Kinetic Boomerang Cross',
      keywords: ['acid', 'boomerang', 'cross', 'blade', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fb7185">${[0, 90, 180, 270].map((d) => `<path d="M50 50 C52 24 66 12 88 10 C64 26 58 38 50 50 Z" transform="rotate(${d} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="7" fill="#ffffff"/></svg>`,
    },
    {
      id: 'ab-twisted-shard',
      name: 'Twisted Infinity Shard',
      keywords: ['acid', 'infinity', 'shard', 'sharp', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><path d="M10 35 L38 10 L60 32 L82 10 L110 35 L82 60 L60 38 L38 60 Z" fill="none" stroke="#22d3ee" stroke-width="4" stroke-linejoin="miter"/><circle cx="38" cy="35" r="5" fill="#c4f135"/><circle cx="82" cy="35" r="5" fill="#c4f135"/></svg>`,
    },
    {
      id: 'ab-bio-petal',
      name: 'Acid Bio-Hazard Bloom',
      keywords: ['acid', 'bio', 'rave', 'cyber', 'club'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#c4f135" stroke-width="7"><circle cx="50" cy="30" r="18"/><circle cx="33" cy="60" r="18"/><circle cx="67" cy="60" r="18"/></g><circle cx="50" cy="50" r="10" fill="#09090b" stroke="#fb7185" stroke-width="3"/></svg>`,
    },
    {
      id: 'ab-double-chevron',
      name: 'Razor Double Chevron',
      keywords: ['acid', 'chevron', 'arrow', 'sharp', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><polygon points="10,12 42,12 68,40 42,68 10,68 36,40" fill="#c4f135"/><polygon points="52,12 84,12 110,40 84,68 52,68 78,40" fill="none" stroke="#ffffff" stroke-width="3.5"/></svg>`,
    },
    {
      id: 'ab-pixel-cross',
      name: 'Acid Pixel Crosshair',
      keywords: ['acid', 'pixel', 'cross', 'grid', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#c4f135"><rect x="42" y="8" width="16" height="28"/><rect x="42" y="64" width="16" height="28"/><rect x="8" y="42" width="28" height="16"/><rect x="64" y="42" width="28" height="16"/></g><rect x="42" y="42" width="16" height="16" fill="#fb7185"/></svg>`,
    },
    {
      id: 'ab-pen-emblem',
      name: 'Vector Pen Nib Badge',
      keywords: ['acid', 'pen', 'nib', 'bezier', 'designer'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><polygon points="50,8 82,62 66,86 34,86 18,62" fill="none" stroke="#c4f135" stroke-width="4" stroke-linejoin="round"/><line x1="50" y1="8" x2="50" y2="54" stroke="#c4f135" stroke-width="3"/><circle cx="50" cy="58" r="7" fill="#fb7185"/><rect x="30" y="90" width="40" height="12" rx="3" fill="#ffffff"/></svg>`,
    },
    {
      id: 'ab-razor-pinwheel',
      name: 'Razor Vortex Pinwheel',
      keywords: ['acid', 'pinwheel', 'vortex', 'spiral', 'sharp'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#22d3ee">${[0, 60, 120, 180, 240, 300].map((d) => `<polygon points="50,50 56,14 78,24" transform="rotate(${d} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="10" fill="#c4f135"/></svg>`,
    },
    {
      id: 'ab-cyber-oval-badge',
      name: 'Y2K Orbit Oval Pill',
      keywords: ['acid', 'orbit', 'oval', 'pill', 'y2k', 'frame'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 74"><ellipse cx="70" cy="37" rx="62" ry="26" fill="none" stroke="#c4f135" stroke-width="4"/><ellipse cx="70" cy="37" rx="58" ry="16" transform="rotate(-10 70 37)" fill="none" stroke="#fb7185" stroke-width="2.5"/><path d="M114 14 C115 21 118 24 125 25 C118 26 115 29 114 36 C113 29 110 26 103 25 C110 24 113 21 114 14 Z" fill="#ffffff"/></svg>`,
    },
    {
      id: 'ab-acid-crown-shard',
      name: 'Spiked Cyber Crown',
      keywords: ['acid', 'crown', 'spikes', 'streetwear', 'punk'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 76"><polygon points="8,66 18,16 42,46 60,8 78,46 102,16 112,66" fill="#c4f135"/><polygon points="22,60 30,34 46,52 60,26 74,52 90,34 98,60" fill="#09090b"/></svg>`,
    },
  ],

  // =========================================================================
  // 7. PASTEL ABSTRACT (+20 -> 32 assets)
  // =========================================================================
  'pastel-abstract': [
    {
      id: 'pa-kidney-blob',
      name: 'Butter Organic Kidney Blob',
      keywords: ['pastel', 'blob', 'organic', 'matisse', 'soft', 'yellow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M26 22 C44 6 88 8 104 28 C118 46 108 78 82 82 C62 84 54 64 38 72 C18 82 4 64 10 42 C14 30 18 28 26 22 Z" fill="#fef08a"/></svg>`,
    },
    {
      id: 'pa-scallop-cloud',
      name: 'Sky Scalloped Cloud',
      keywords: ['pastel', 'cloud', 'scallop', 'sky', 'blue', 'dreamy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><path d="M24 62 A16 16 0 0 1 22 32 A22 22 0 0 1 60 18 A20 20 0 0 1 94 30 A16 16 0 0 1 94 62 Z" fill="#bae6fd"/></svg>`,
    },
    {
      id: 'pa-stacked-pebbles',
      name: 'Balanced Pastel Pebbles',
      keywords: ['pastel', 'pebbles', 'stones', 'zen', 'organic', 'wellness'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><ellipse cx="50" cy="86" rx="38" ry="16" fill="#fda4af"/><ellipse cx="48" cy="56" rx="28" ry="15" transform="rotate(-6 48 56)" fill="#fef08a"/><ellipse cx="54" cy="28" rx="18" ry="13" transform="rotate(8 54 28)" fill="#a7f3d0"/></svg>`,
    },
    {
      id: 'pa-arch-trio',
      name: 'Soft Pastel Arch Trio',
      keywords: ['pastel', 'arch', 'rainbow', 'boho', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M12 82 V48 A48 48 0 0 1 108 48 V82" fill="none" stroke="#fda4af" stroke-width="12" stroke-linecap="round"/><path d="M28 82 V50 A32 32 0 0 1 92 50 V82" fill="none" stroke="#fef08a" stroke-width="12" stroke-linecap="round"/><path d="M44 82 V52 A16 16 0 0 1 76 52 V82" fill="none" stroke="#d8b4fe" stroke-width="12" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'pa-daisy-bloom',
      name: 'Cream & Peach Soft Daisy',
      keywords: ['pastel', 'daisy', 'flower', 'cute', 'retro'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fed7aa">${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => `<ellipse cx="50" cy="22" rx="11" ry="18" transform="rotate(${d} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="15" fill="#fef08a"/></svg>`,
    },
    {
      id: 'pa-scallop-star',
      name: 'Mint Scallop Stamp',
      keywords: ['pastel', 'scallop', 'seal', 'mint', 'badge'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#a7f3d0">${Array.from(
        { length: 12 },
        (_, i) => {
          const a = (i * 30 * Math.PI) / 180;
          return `<circle cx="${(50 + Math.cos(a) * 32).toFixed(1)}" cy="${(50 + Math.sin(a) * 32).toFixed(1)}" r="13"/>`;
        }
      ).join('')}<circle cx="50" cy="50" r="32"/></g></svg>`,
    },
    {
      id: 'pa-wavy-ribbon',
      name: 'Lavender Wavy Ribbon',
      keywords: ['pastel', 'wave', 'ribbon', 'lavender', 'soft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60"><path d="M12 34 C28 10 48 10 64 30 C80 50 100 50 128 24" fill="none" stroke="#d8b4fe" stroke-width="18" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'pa-leaf-cluster',
      name: 'Matisse Pastel Leaves',
      keywords: ['pastel', 'leaf', 'matisse', 'botanical', 'organic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><path d="M50 100 Q48 56 50 14" fill="none" stroke="#86efac" stroke-width="5" stroke-linecap="round"/><path d="M50 82 C20 76 14 54 28 48 C40 44 48 64 50 82 Z" fill="#a7f3d0"/><path d="M50 64 C80 58 86 36 72 30 C60 26 52 46 50 64 Z" fill="#bbf7d0"/><path d="M50 42 C24 38 20 18 34 14 C44 12 48 28 50 42 Z" fill="#6ee7b7"/></svg>`,
    },
    {
      id: 'pa-double-dome',
      name: 'Blush Twin Dome Card',
      keywords: ['pastel', 'dome', 'arch', 'blush', 'shape'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M10 80 V44 A25 25 0 0 1 60 44 A25 25 0 0 1 110 44 V80 Z" fill="#fbcfe8"/></svg>`,
    },
    {
      id: 'pa-melted-heart',
      name: 'Soft Coral Organic Heart',
      keywords: ['pastel', 'heart', 'coral', 'organic', 'love'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 86 C20 68 10 46 16 28 C22 12 40 14 50 28 C60 14 78 12 84 28 C90 46 80 68 50 86 Z" fill="#fda4af"/></svg>`,
    },
    {
      id: 'pa-clover-badge',
      name: 'Butter Four-Leaf Clover',
      keywords: ['pastel', 'clover', 'lucky', 'soft', 'badge'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="34" cy="34" r="24" fill="#fef08a"/><circle cx="66" cy="34" r="24" fill="#fef08a"/><circle cx="34" cy="66" r="24" fill="#fef08a"/><circle cx="66" cy="66" r="24" fill="#fef08a"/></svg>`,
    },
    {
      id: 'pa-ticket-stub',
      name: 'Periwinkle Scallop Ticket',
      keywords: ['pastel', 'ticket', 'frame', 'card', 'stub'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><path d="M12 10 H128 V28 A12 12 0 0 0 128 52 V70 H12 V52 A12 12 0 0 0 12 28 Z" fill="#c7d2fe"/></svg>`,
    },
    {
      id: 'pa-droplet-pair',
      name: 'Pastel Teardrop Pair',
      keywords: ['pastel', 'droplet', 'teardrop', 'pair', 'soft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 100"><path d="M36 12 C36 12 60 44 60 62 A24 24 0 1 1 12 62 C12 44 36 12 36 12 Z" fill="#bae6fd"/><path d="M78 28 C78 28 98 54 98 68 A20 20 0 1 1 58 68 C58 54 78 28 78 28 Z" fill="#fbcfe8"/></svg>`,
    },
    {
      id: 'pa-moon-cloud',
      name: 'Dreamy Crescent & Cloud',
      keywords: ['pastel', 'moon', 'cloud', 'dreamy', 'sleep'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><path d="M74 12 A28 28 0 1 0 98 54 A21 21 0 1 1 74 12 Z" fill="#fef08a"/><path d="M20 84 A14 14 0 0 1 20 58 A18 18 0 0 1 52 46 A16 16 0 0 1 78 58 A13 13 0 0 1 78 84 Z" fill="#e9d5ff"/></svg>`,
    },
    {
      id: 'pa-tulip-form',
      name: 'Terracotta Soft Tulip',
      keywords: ['pastel', 'tulip', 'flower', 'terracotta', 'organic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><path d="M22 24 C22 60 36 74 50 74 C64 74 78 60 78 24 C66 36 58 34 50 18 C42 34 34 36 22 24 Z" fill="#fdba74"/><rect x="47" y="72" width="6" height="30" rx="3" fill="#86efac"/></svg>`,
    },
    {
      id: 'pa-bean-cluster',
      name: 'Pastel Confetti Beans',
      keywords: ['pastel', 'confetti', 'organic', 'dots', 'playful'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect x="14" y="16" width="38" height="22" rx="11" transform="rotate(-18 33 27)" fill="#fda4af"/><rect x="64" y="14" width="42" height="22" rx="11" transform="rotate(20 85 25)" fill="#bae6fd"/><rect x="34" y="50" width="46" height="24" rx="12" transform="rotate(-6 57 62)" fill="#fef08a"/></svg>`,
    },
    {
      id: 'pa-scallop-pill',
      name: 'Peach Wavy Oval Frame',
      keywords: ['pastel', 'wavy', 'frame', 'peach', 'scallop'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><path d="M24 14 Q42 4 60 14 T96 14 Q124 14 124 40 T96 66 Q78 76 60 66 T24 66 Q8 60 12 40 T24 14 Z" fill="#fed7aa"/></svg>`,
    },
    {
      id: 'pa-sun-horizon',
      name: 'Soft Rising Sun Semicircle',
      keywords: ['pastel', 'sun', 'horizon', 'semicircle', 'warm'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 76"><path d="M16 62 A44 44 0 0 1 104 62 Z" fill="#fde047"/><rect x="8" y="66" width="104" height="6" rx="3" fill="#fda4af"/></svg>`,
    },
    {
      id: 'pa-checker-blob',
      name: 'Lavender Wavy Checker Blob',
      keywords: ['pastel', 'checker', 'blob', 'lavender', 'trend'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="w2a_pa_1"><path d="M50 8 C74 6 94 24 90 50 C88 78 72 94 46 92 C20 90 6 70 10 44 C14 18 28 10 50 8 Z"/></clipPath><pattern id="w2a_pa_2" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#f3e8ff"/><rect width="10" height="10" fill="#c084fc"/><rect x="10" y="10" width="10" height="10" fill="#c084fc"/></pattern></defs><rect width="100" height="100" fill="url(#w2a_pa_2)" clip-path="url(#w2a_pa_1)"/></svg>`,
    },
    {
      id: 'pa-butterfly-soft',
      name: 'Soft Organic Butterfly',
      keywords: ['pastel', 'butterfly', 'cute', 'organic', 'spring'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><circle cx="36" cy="34" r="24" fill="#fbcfe8"/><circle cx="84" cy="34" r="24" fill="#fbcfe8"/><circle cx="42" cy="64" r="16" fill="#d8b4fe"/><circle cx="78" cy="64" r="16" fill="#d8b4fe"/><rect x="56" y="20" width="8" height="54" rx="4" fill="#fef08a"/></svg>`,
    },
  ],

  // =========================================================================
  // 8. PAPER-CUT EMBOSS (+20 -> 32 assets)
  // =========================================================================
  'paper-cut-emboss': [
    {
      id: 'pc-topo-layers',
      name: 'Layered Topographic Cutout',
      keywords: ['paper-cut', 'emboss', 'layers', 'topographic', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="10" fill="#d97757"/><path d="M6 34 C30 20 68 48 94 30 V94 H6 Z" fill="#e9c46a"/><path d="M6 58 C34 44 62 74 94 56 V94 H6 Z" fill="#84a98c"/><path d="M6 76 C36 68 68 86 94 74 V94 H6 Z" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-arch-window',
      name: 'Negative Arch Window Card',
      keywords: ['paper-cut', 'arch', 'window', 'negative', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path fill-rule="evenodd" d="M8 8 H92 V112 H8 Z M24 100 V50 A26 26 0 0 1 76 50 V100 Z" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-diamond-grid',
      name: 'Punched Diamond Tile',
      keywords: ['paper-cut', 'diamond', 'grid', 'punched', 'negative'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M6 6 H94 V94 H6 Z M30 16 L44 30 L30 44 L16 30 Z M70 16 L84 30 L70 44 L56 30 Z M30 56 L44 70 L30 84 L16 70 Z M70 56 L84 70 L70 84 L56 70 Z" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-sun-disc-card',
      name: 'Embossed Sun Medallion',
      keywords: ['paper-cut', 'sun', 'emboss', 'editorial', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#f5f0e6"/><circle cx="52" cy="52" r="24" fill="#d6cfc2"/><circle cx="50" cy="50" r="24" fill="#e9c46a"/></svg>`,
    },
    {
      id: 'pc-negative-crescent',
      name: 'Negative Crescent Moon Tile',
      keywords: ['paper-cut', 'crescent', 'moon', 'negative', 'tile'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M8 8 H92 V92 H8 Z M56 20 A30 30 0 1 0 78 66 A22 22 0 1 1 56 20 Z" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-paper-leaf',
      name: 'Cut-Paper Botanical Leaf',
      keywords: ['paper-cut', 'leaf', 'botanical', 'craft', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M52 10 C84 32 84 82 52 108 Z" fill="#6b8f7e"/><path d="M52 10 C20 32 20 82 52 108 Z" fill="#84a98c"/></svg>`,
    },
    {
      id: 'pc-folded-sheet',
      name: 'Folded Corner Paper Card',
      keywords: ['paper-cut', 'folded', 'page', 'corner', 'emboss'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><polygon points="12,10 64,10 88,34 88,110 12,110" fill="#f5f0e6"/><polygon points="64,10 64,34 88,34" fill="#d6cfc2"/></svg>`,
    },
    {
      id: 'pc-8star-tile',
      name: 'Negative 8-Point Star Tile',
      keywords: ['paper-cut', 'star', 'negative', 'editorial', 'tile'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M8 8 H92 V92 H8 Z M50 16 L58 42 L84 50 L58 58 L50 84 L42 58 L16 50 L42 42 Z" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-scallop-medallion',
      name: 'Layered Scallop Seal',
      keywords: ['paper-cut', 'scallop', 'seal', 'medallion', 'emboss'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${starPts(52, 52, 44, 38, 16)}" fill="#c8bfb0"/><polygon points="${starPts(50, 50, 44, 38, 16)}" fill="#f5f0e6"/><circle cx="50" cy="50" r="24" fill="none" stroke="#d6cfc2" stroke-width="2"/></svg>`,
    },
    {
      id: 'pc-mountain-layers',
      name: 'Cut-Paper Horizon Peaks',
      keywords: ['paper-cut', 'mountain', 'landscape', 'layers', 'craft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect x="6" y="6" width="108" height="78" rx="8" fill="#f5f0e6"/><polygon points="6,84 42,32 78,84" fill="#84a98c"/><polygon points="44,84 82,26 114,84" fill="#d97757"/><circle cx="28" cy="24" r="9" fill="#e9c46a"/></svg>`,
    },
    {
      id: 'pc-keyhole-card',
      name: 'Negative Keyhole Portal',
      keywords: ['paper-cut', 'keyhole', 'portal', 'negative', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path fill-rule="evenodd" d="M8 8 H92 V112 H8 Z M50 26 A18 18 0 1 0 40 58 L32 94 H68 L60 58 A18 18 0 0 0 50 26 Z" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-ribbon-banner',
      name: 'Folded Paper Ribbon',
      keywords: ['paper-cut', 'ribbon', 'banner', 'folded', 'label'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 56"><polygon points="6,18 32,18 32,46 6,46 16,32" fill="#d6cfc2"/><polygon points="144,18 118,18 118,46 144,46 134,32" fill="#d6cfc2"/><rect x="24" y="10" width="102" height="30" rx="2" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-fan-cutout',
      name: 'Pleated Paper Fan',
      keywords: ['paper-cut', 'fan', 'pleated', 'origami', 'craft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 74"><path d="M60 66 L10 66 A50 50 0 0 1 22 34 Z" fill="#e6dfd3"/><path d="M60 66 L22 34 A50 50 0 0 1 46 18 Z" fill="#f5f0e6"/><path d="M60 66 L46 18 A50 50 0 0 1 74 18 Z" fill="#e6dfd3"/><path d="M60 66 L74 18 A50 50 0 0 1 98 34 Z" fill="#f5f0e6"/><path d="M60 66 L98 34 A50 50 0 0 1 110 66 Z" fill="#e6dfd3"/></svg>`,
    },
    {
      id: 'pc-punched-bookmark',
      name: 'Punched Paper Bookmark',
      keywords: ['paper-cut', 'bookmark', 'tag', 'punched', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 140"><path fill-rule="evenodd" d="M12 10 H68 V128 L40 108 L12 128 Z M40 24 A6 6 0 1 0 40 36 A6 6 0 1 0 40 24 Z" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-eye-cutout',
      name: 'Negative Editorial Eye',
      keywords: ['paper-cut', 'eye', 'negative', 'editorial', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><path fill-rule="evenodd" d="M8 8 H112 V72 H8 Z M20 40 Q60 12 100 40 Q60 68 20 40 Z" fill="#f5f0e6"/><circle cx="60" cy="40" r="10" fill="#d97757"/></svg>`,
    },
    {
      id: 'pc-overlapping-discs',
      name: 'Embossed Triple Discs',
      keywords: ['paper-cut', 'discs', 'circles', 'emboss', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 80"><circle cx="38" cy="40" r="28" fill="#d97757"/><circle cx="65" cy="40" r="28" fill="#e9c46a"/><circle cx="92" cy="40" r="28" fill="#f5f0e6"/></svg>`,
    },
    {
      id: 'pc-paper-vase',
      name: 'Cut-Paper Ceramic Vase',
      keywords: ['paper-cut', 'vase', 'ceramic', 'editorial', 'craft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M36 14 H64 L58 36 C78 46 82 86 64 108 H36 C18 86 22 46 42 36 Z" fill="#f5f0e6"/><path d="M50 14 H64 L58 36 C78 46 82 86 64 108 H50 Z" fill="#e6dfd3"/></svg>`,
    },
    {
      id: 'pc-postage-frame',
      name: 'Perforated Stamp Frame',
      keywords: ['paper-cut', 'stamp', 'postage', 'frame', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><rect x="10" y="10" width="80" height="100" fill="#f5f0e6" stroke="#f5f0e6" stroke-width="6" stroke-dasharray="4 6"/><rect x="20" y="20" width="60" height="80" fill="#18181b"/></svg>`,
    },
    {
      id: 'pc-layered-ripple',
      name: 'Stacked Paper Ripples',
      keywords: ['paper-cut', 'ripple', 'circles', 'emboss', 'depth'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#d6cfc2"/><circle cx="50" cy="50" r="34" fill="#e6dfd3"/><circle cx="50" cy="50" r="24" fill="#f5f0e6"/><circle cx="50" cy="50" r="12" fill="#d97757"/></svg>`,
    },
    {
      id: 'pc-negative-heart-tile',
      name: 'Negative Heart Cutout Tile',
      keywords: ['paper-cut', 'heart', 'negative', 'tile', 'craft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M8 8 H92 V92 H8 Z M50 76 C28 60 20 46 24 34 C28 24 40 24 50 34 C60 24 72 24 76 34 C80 46 72 60 50 76 Z" fill="#f5f0e6"/></svg>`,
    },
  ],

  // =========================================================================
  // 9. RETRO OS & DOODLE (+20 -> 32 assets)
  // =========================================================================
  'retro-os-doodle': [
    {
      id: 'rd-alert-dialog',
      name: 'Retro OS Alert Dialog',
      keywords: ['retro', 'os', 'window', 'alert', '90s', 'ui'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 96"><rect x="6" y="8" width="128" height="82" fill="#18181b"/><rect x="2" y="4" width="128" height="82" fill="#e4e4e7" stroke="#18181b" stroke-width="3"/><rect x="2" y="4" width="128" height="20" fill="#2563eb" stroke="#18181b" stroke-width="3"/><rect x="112" y="9" width="12" height="10" fill="#e4e4e7" stroke="#18181b" stroke-width="1.5"/><circle cx="26" cy="48" r="12" fill="#facc15" stroke="#18181b" stroke-width="2.5"/><text x="26" y="53" text-anchor="middle" font-family="monospace" font-weight="900" font-size="14" fill="#18181b">!</text><rect x="48" y="38" width="68" height="7" fill="#71717a"/><rect x="48" y="50" width="48" height="6" fill="#a1a1aa"/><rect x="48" y="64" width="38" height="14" fill="#fafafa" stroke="#18181b" stroke-width="2"/></svg>`,
    },
    {
      id: 'rd-floppy-disk',
      name: 'Retro 3.5 Floppy Disk',
      keywords: ['retro', 'floppy', 'disk', 'save', '90s', 'computer'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="10,10 78,10 90,22 90,90 10,90" fill="#3b82f6" stroke="#18181b" stroke-width="3.5"/><rect x="24" y="10" width="42" height="28" fill="#e4e4e7" stroke="#18181b" stroke-width="3"/><rect x="48" y="15" width="10" height="18" fill="#18181b"/><rect x="22" y="50" width="56" height="40" fill="#fafafa" stroke="#18181b" stroke-width="3"/><line x1="30" y1="62" x2="70" y2="62" stroke="#f43f5e" stroke-width="3"/><line x1="30" y1="74" x2="70" y2="74" stroke="#93c5fd" stroke-width="2.5"/></svg>`,
    },
    {
      id: 'rd-pixel-hand',
      name: 'Classic Pixel Hand Cursor',
      keywords: ['retro', 'cursor', 'hand', 'pixel', 'click', 'os'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><path d="M36 10 H48 V42 H58 V36 H68 V42 H78 V52 H84 V78 L72 94 H34 L16 68 V54 H26 V64 H36 Z" fill="#ffffff" stroke="#18181b" stroke-width="4" stroke-linejoin="miter"/><line x1="48" y1="42" x2="48" y2="62" stroke="#18181b" stroke-width="3"/><line x1="60" y1="42" x2="60" y2="62" stroke="#18181b" stroke-width="3"/><line x1="72" y1="46" x2="72" y2="64" stroke="#18181b" stroke-width="3"/></svg>`,
    },
    {
      id: 'rd-loading-bar',
      name: '90s Segmented Progress Bar',
      keywords: ['retro', 'loading', 'progress', 'bar', '90s', 'os'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><rect x="4" y="6" width="152" height="32" fill="#e4e4e7" stroke="#18181b" stroke-width="3"/><g fill="#2563eb"><rect x="10" y="12" width="14" height="20"/><rect x="28" y="12" width="14" height="20"/><rect x="46" y="12" width="14" height="20"/><rect x="64" y="12" width="14" height="20"/><rect x="82" y="12" width="14" height="20"/><rect x="100" y="12" width="14" height="20"/></g></svg>`,
    },
    {
      id: 'rd-classic-folder',
      name: 'Retro Desktop Folder',
      keywords: ['retro', 'folder', 'desktop', '90s', 'os', 'yellow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 96"><path d="M10 22 H44 L54 32 H110 V84 H10 Z" fill="#facc15" stroke="#18181b" stroke-width="3.5" stroke-linejoin="miter"/><rect x="10" y="34" width="100" height="50" fill="#fde047" stroke="#18181b" stroke-width="3.5"/></svg>`,
    },
    {
      id: 'rd-pixel-hourglass',
      name: 'Retro Wait Hourglass',
      keywords: ['retro', 'hourglass', 'wait', 'cursor', '90s'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><rect x="12" y="8" width="56" height="10" fill="#18181b"/><rect x="12" y="82" width="56" height="10" fill="#18181b"/><polygon points="20,18 60,18 44,50 60,82 20,82 36,50" fill="#fafafa" stroke="#18181b" stroke-width="3.5"/><polygon points="28,78 52,78 40,62" fill="#38bdf8"/><polygon points="28,24 52,24 40,42" fill="#38bdf8"/></svg>`,
    },
    {
      id: 'rd-media-player',
      name: 'Retro Mini Media Player',
      keywords: ['retro', 'player', 'music', 'mp3', 'winamp', '90s'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 68"><rect x="4" y="4" width="142" height="60" fill="#27272a" stroke="#18181b" stroke-width="3"/><rect x="12" y="12" width="126" height="22" fill="#09090b" stroke="#52525b" stroke-width="1.5"/><g fill="#c4f135"><rect x="18" y="22" width="6" height="8"/><rect x="28" y="16" width="6" height="14"/><rect x="38" y="19" width="6" height="11"/><rect x="48" y="15" width="6" height="15"/><rect x="58" y="24" width="6" height="6"/></g><polygon points="18,44 18,56 30,50" fill="#fafafa"/><rect x="38" y="44" width="4" height="12" fill="#fafafa"/><rect x="45" y="44" width="4" height="12" fill="#fafafa"/><rect x="60" y="48" width="76" height="4" fill="#52525b"/><rect x="60" y="48" width="44" height="4" fill="#c4f135"/></svg>`,
    },
    {
      id: 'rd-doodle-speech',
      name: 'Hand-Drawn Speech Bubble',
      keywords: ['doodle', 'speech', 'bubble', 'comic', 'note', 'retro'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 90"><path d="M18 18 C18 8 112 8 114 22 C116 42 116 62 96 66 H48 L22 82 L28 64 C14 60 16 38 18 18 Z" fill="#fef08a" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'rd-curly-arrow',
      name: 'Marker Curly Pointer Arrow',
      keywords: ['doodle', 'arrow', 'curly', 'pointer', 'marker'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M14 70 C24 30 58 26 56 48 C54 64 36 58 44 42 C54 22 86 24 104 38" fill="none" stroke="#fb7185" stroke-width="4.5" stroke-linecap="round"/><polyline points="90,24 106,39 88,48" fill="none" stroke="#fb7185" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'rd-doodle-stars',
      name: 'Sketchbook Star Trio',
      keywords: ['doodle', 'stars', 'sketch', 'hand-drawn', 'cute'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><polygon points="${starPts(38, 46, 26, 12, 5)}" fill="#facc15" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/><polygon points="${starPts(86, 28, 16, 7, 5)}" fill="#f472b6" stroke="#18181b" stroke-width="2.5" stroke-linejoin="round"/><polygon points="${starPts(88, 66, 12, 5, 5)}" fill="#38bdf8" stroke="#18181b" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'rd-doodle-crown',
      name: 'Playful Marker Crown',
      keywords: ['doodle', 'crown', 'hand-drawn', 'cute', 'marker'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><path d="M16 62 L24 22 L48 44 L60 14 L72 44 L96 22 L104 62 Z" fill="#facc15" stroke="#18181b" stroke-width="4" stroke-linejoin="round"/><circle cx="24" cy="18" r="5" fill="#fb7185" stroke="#18181b" stroke-width="2"/><circle cx="60" cy="10" r="5" fill="#38bdf8" stroke="#18181b" stroke-width="2"/><circle cx="96" cy="18" r="5" fill="#fb7185" stroke="#18181b" stroke-width="2"/></svg>`,
    },
    {
      id: 'rd-doodle-heart-burst',
      name: 'Doodle Heart & Rays',
      keywords: ['doodle', 'heart', 'burst', 'hand-drawn', 'love'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 76 C28 60 22 46 26 36 C30 26 42 26 50 36 C58 26 70 26 74 36 C78 46 72 60 50 76 Z" fill="#fb7185" stroke="#18181b" stroke-width="3.5"/><g stroke="#facc15" stroke-width="3.5" stroke-linecap="round"><line x1="50" y1="8" x2="50" y2="18"/><line x1="16" y1="22" x2="24" y2="28"/><line x1="84" y1="22" x2="76" y2="28"/><line x1="10" y1="50" x2="18" y2="50"/><line x1="82" y1="50" x2="90" y2="50"/></g></svg>`,
    },
    {
      id: 'rd-doodle-lightning',
      name: 'Comic Doodle Bolt',
      keywords: ['doodle', 'lightning', 'bolt', 'comic', 'energy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 110"><polygon points="54,8 16,58 44,58 34,102 76,46 48,46" fill="#facc15" stroke="#18181b" stroke-width="4" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'rd-squiggle-underline',
      name: 'Hand-Drawn Wave Underline',
      keywords: ['doodle', 'underline', 'squiggle', 'marker', 'accent'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40"><path d="M8 22 Q24 6 40 22 T72 22 T104 22 T136 22 T154 20" fill="none" stroke="#c4f135" stroke-width="6" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'rd-doodle-smiley',
      name: 'Retro Sticker Smiley',
      keywords: ['doodle', 'smiley', 'retro', 'sticker', 'happy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#fde047" stroke="#18181b" stroke-width="4"/><circle cx="36" cy="40" r="5" fill="#18181b"/><circle cx="64" cy="40" r="5" fill="#18181b"/><path d="M30 58 Q50 76 70 58" fill="none" stroke="#18181b" stroke-width="4.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'rd-retro-checkbox',
      name: 'Retro OS Checklist Card',
      keywords: ['retro', 'checkbox', 'list', 'todo', '90s', 'os'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 86"><rect x="4" y="4" width="132" height="78" fill="#fafafa" stroke="#18181b" stroke-width="3"/><rect x="14" y="14" width="16" height="16" fill="#c4f135" stroke="#18181b" stroke-width="2.5"/><polyline points="17,22 21,26 27,17" fill="none" stroke="#18181b" stroke-width="2.5"/><rect x="38" y="19" width="82" height="6" fill="#18181b"/><rect x="14" y="38" width="16" height="16" fill="#c4f135" stroke="#18181b" stroke-width="2.5"/><polyline points="17,46 21,50 27,41" fill="none" stroke="#18181b" stroke-width="2.5"/><rect x="38" y="43" width="66" height="6" fill="#52525b"/><rect x="14" y="62" width="16" height="12" fill="#e4e4e7" stroke="#18181b" stroke-width="2"/><rect x="38" y="65" width="74" height="6" fill="#a1a1aa"/></svg>`,
    },
    {
      id: 'rd-spiral-tab',
      name: 'Spiral Notebook Tab Card',
      keywords: ['retro', 'notebook', 'spiral', 'card', 'doodle'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110"><rect x="10" y="18" width="100" height="84" rx="4" fill="#fef9c3" stroke="#18181b" stroke-width="3"/><g fill="none" stroke="#18181b" stroke-width="3">${[24, 42, 60, 78, 96].map((x) => `<path d="M${x} 8 C${x - 6} 8 ${x - 6} 24 ${x} 24"/>`).join('')}</g><path d="M22 44 H98 M22 60 H98 M22 76 H84" stroke="#93c5fd" stroke-width="2"/></svg>`,
    },
    {
      id: 'rd-pixel-globe',
      name: 'Retro Web 1.0 Globe',
      keywords: ['retro', 'globe', 'web', 'internet', '90s', 'os'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="#38bdf8" stroke="#18181b" stroke-width="3.5"/><ellipse cx="50" cy="50" rx="18" ry="38" fill="none" stroke="#18181b" stroke-width="2.5"/><line x1="12" y1="50" x2="88" y2="50" stroke="#18181b" stroke-width="2.5"/><path d="M18 32 H82 M18 68 H82" stroke="#18181b" stroke-width="2"/></svg>`,
    },
    {
      id: 'rd-sparkle-trio',
      name: 'Doodle Four-Point Sparkles',
      keywords: ['doodle', 'sparkles', 'stars', 'hand-drawn', 'cute'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 90"><path d="M36 10 C38 30 44 36 64 38 C44 40 38 46 36 66 C34 46 28 40 8 38 C28 36 34 30 36 10 Z" fill="#fafafa" stroke="#18181b" stroke-width="3"/><path d="M82 20 C83 30 86 33 96 34 C86 35 83 38 82 48 C81 38 78 35 68 34 C78 33 81 30 82 20 Z" fill="#facc15" stroke="#18181b" stroke-width="2.5"/><circle cx="72" cy="68" r="6" fill="#fb7185" stroke="#18181b" stroke-width="2.5"/></svg>`,
    },
    {
      id: 'rd-retro-window-pink',
      name: 'Pastel Retro Browser Tab',
      keywords: ['retro', 'browser', 'window', 'pink', 'y2k', 'os'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 96"><rect x="6" y="8" width="128" height="82" fill="#18181b"/><rect x="2" y="4" width="128" height="82" fill="#fdf2f8" stroke="#18181b" stroke-width="3"/><rect x="2" y="4" width="128" height="22" fill="#f472b6" stroke="#18181b" stroke-width="3"/><circle cx="14" cy="15" r="3.5" fill="#fef08a" stroke="#18181b" stroke-width="1.5"/><circle cx="26" cy="15" r="3.5" fill="#a7f3d0" stroke="#18181b" stroke-width="1.5"/><circle cx="38" cy="15" r="3.5" fill="#bae6fd" stroke="#18181b" stroke-width="1.5"/><rect x="14" y="36" width="104" height="40" fill="#ffffff" stroke="#18181b" stroke-width="2"/></svg>`,
    },
  ],
};
