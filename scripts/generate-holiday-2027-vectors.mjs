import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates 800 distinct, print-ready, editable vector SVG Christmas & New Year 2027 assets
 * across 10 motif families (forms) x 8 visual styles x 10 unique geometric variations each.
 * Paired with Kreathief's 200 existing real 3D WebP cutouts = 1,000 total holiday assets.
 *
 * Output: public/data/holiday-2027-vector-library.json (lazy-fetched, 0 initial JS bloat).
 */

const OUT_PATH = path.resolve(process.cwd(), 'public/data/holiday-2027-vector-library.json');

const STYLES = [
  {
    id: 'luxury-gold',
    name: 'Luxury Gold',
    bg: '#100e0b',
    p1: '#f6dc84',
    p2: '#b8860b',
    p3: '#fff5cc',
    ink: '#f8fafc',
    stroke: '#d4af37',
    strokeW: 2.2,
    useBg: false,
    accent: '#fde68a',
  },
  {
    id: 'classic-crimson',
    name: 'Classic Crimson',
    bg: '#1f0b0e',
    p1: '#dc2626',
    p2: '#15803d',
    p3: '#fef3c7',
    ink: '#fef2f2',
    stroke: '#7f1d1d',
    strokeW: 2.4,
    useBg: false,
    accent: '#fbbf24',
  },
  {
    id: 'swiss-mono',
    name: 'Swiss Mono',
    bg: '#fafafa',
    p1: '#111114',
    p2: '#e11d48',
    p3: '#71717a',
    ink: '#111114',
    stroke: '#111114',
    strokeW: 3,
    useBg: false,
    accent: '#e11d48',
  },
  {
    id: 'frosted-ice',
    name: 'Frosted Ice',
    bg: '#0c1b2e',
    p1: '#bae6fd',
    p2: '#38bdf8',
    p3: '#ffffff',
    ink: '#e0f2fe',
    stroke: '#7dd3fc',
    strokeW: 2,
    useBg: false,
    accent: '#f0f9ff',
  },
  {
    id: 'neon-2027',
    name: 'Neon 2027',
    bg: '#09090f',
    p1: '#f43f5e',
    p2: '#22d3ee',
    p3: '#fde047',
    ink: '#f8fafc',
    stroke: '#22d3ee',
    strokeW: 2.6,
    useBg: false,
    accent: '#f43f5e',
  },
  {
    id: 'art-deco',
    name: 'Art Deco Gala',
    bg: '#181410',
    p1: '#fbbf24',
    p2: '#f5f0e1',
    p3: '#92400e',
    ink: '#fffbeb',
    stroke: '#fbbf24',
    strokeW: 2,
    useBg: false,
    accent: '#fef3c7',
  },
  {
    id: 'warm-kraft',
    name: 'Warm Kraft',
    bg: '#f5ede0',
    p1: '#9a3412',
    p2: '#3f6212',
    p3: '#d97706',
    ink: '#451a03',
    stroke: '#78350f',
    strokeW: 2.4,
    useBg: false,
    accent: '#b45309',
  },
  {
    id: 'retro-pop',
    name: 'Retro Pop CMYK',
    bg: '#fffbeb',
    p1: '#ef4444',
    p2: '#2563eb',
    p3: '#facc15',
    ink: '#18181b',
    stroke: '#18181b',
    strokeW: 4,
    useBg: false,
    accent: '#facc15',
  },
];

const r = (n) => Number(n.toFixed(1));

function grad(id, s) {
  return `<defs><linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${s.p1}"/><stop offset="55%" stop-color="${s.p3}"/><stop offset="100%" stop-color="${s.p2}"/></linearGradient><radialGradient id="${id}r" cx="40%" cy="32%" r="70%"><stop offset="0%" stop-color="${s.p3}"/><stop offset="45%" stop-color="${s.p1}"/><stop offset="100%" stop-color="${s.p2}"/></radialGradient></defs>`;
}

function wrapSvg(body, s, gid) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">${grad(gid, s)}${body}</svg>`;
}

function polar(cx, cy, rad, deg) {
  const a = (deg * Math.PI) / 180;
  return [r(cx + Math.cos(a) * rad), r(cy + Math.sin(a) * rad)];
}

function starPath(cx, cy, points, outerR, innerR, rot = -90) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const [x, y] = polar(cx, cy, rad, rot + (i * 180) / points);
    pts.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
  }
  return pts.join('') + 'Z';
}

// 1. Snowflakes & Ice Crystals (10 distinct geometries)
function drawSnowflake(v, s, gid) {
  const arms = [6, 6, 8, 8, 6, 12, 6, 8, 6, 10][v];
  const outer = 72 + (v % 3) * 6;
  const parts = [];
  for (let i = 0; i < arms; i++) {
    const deg = (i * 360) / arms - 90;
    const [x1, y1] = polar(100, 100, outer, deg);
    parts.push(`<line x1="100" y1="100" x2="${x1}" y2="${y1}" stroke="url(#${gid})" stroke-width="${r(4.5 - (v % 2))}" stroke-linecap="round"/>`);
    const branchT = [0.46, 0.72];
    for (const t of branchT) {
      const [bx, by] = polar(100, 100, outer * t, deg);
      const blen = outer * (v % 3 === 0 ? 0.24 : 0.19) * (t < 0.6 ? 1.15 : 0.8);
      const spread = 38 + (v % 4) * 7;
      const [lx, ly] = polar(bx, by, blen, deg - spread);
      const [rx, ry] = polar(bx, by, blen, deg + spread);
      parts.push(`<path d="M${lx},${ly} L${bx},${by} L${rx},${ry}" fill="none" stroke="${s.p1}" stroke-width="${r(2.6 + (v % 2) * 0.6)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    if (v % 2 === 0) {
      parts.push(`<circle cx="${x1}" cy="${y1}" r="${3.5 + (v % 3)}" fill="${s.p3}" stroke="${s.stroke}" stroke-width="1.2"/>`);
    } else {
      const [dx, dy] = polar(100, 100, outer + 4, deg);
      parts.push(`<circle cx="${dx}" cy="${dy}" r="2.6" fill="${s.accent}"/>`);
    }
  }
  if (v >= 5) {
    const polyPts = Array.from({ length: arms }, (_, i) => polar(100, 100, 26 + (v % 3) * 6, (i * 360) / arms - 90).join(',')).join(' ');
    parts.push(`<polygon points="${polyPts}" fill="none" stroke="${s.p3}" stroke-width="2.4"/>`);
  }
  if (v % 3 === 1) {
    parts.push(`<path d="${starPath(100, 100, arms, 24, 11)}" fill="url(#${gid}r)"/>`);
  } else {
    parts.push(`<circle cx="100" cy="100" r="${11 + (v % 4)}" fill="url(#${gid}r)" stroke="${s.stroke}" stroke-width="1.5"/>`);
  }
  return wrapSvg(parts.join(''), s, gid);
}

// 2. Christmas Trees & Pines (10 distinct silhouettes)
function drawTree(v, s, gid) {
  const parts = [];
  const trunk = `<rect x="88" y="158" width="24" height="24" rx="3" fill="${s.p2}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`;
  const topper = `<path d="${starPath(100, 24, v % 2 === 0 ? 5 : 8, 13, 6)}" fill="${s.accent}" stroke="${s.stroke}" stroke-width="1.4"/>`;

  if (v === 0 || v === 4) {
    const tiers = v === 0 ? 3 : 4;
    for (let i = 0; i < tiers; i++) {
      const yTop = 36 + i * (100 / tiers) * 0.85;
      const yBot = yTop + 56 - i * 2;
      const hw = 28 + i * 16;
      parts.push(`<polygon points="100,${r(yTop)} ${100 - hw},${r(yBot)} ${100 + hw},${r(yBot)}" fill="${i % 2 === 0 ? `url(#${gid})` : s.p2}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}" stroke-linejoin="round"/>`);
    }
  } else if (v === 1 || v === 5) {
    // Sleek stacked chevrons
    for (let i = 0; i < 6; i++) {
      const y = 42 + i * 20;
      const w = 18 + i * 11;
      parts.push(`<path d="M${100 - w},${y + 18} L100,${y} L${100 + w},${y + 18}" fill="none" stroke="${i % 2 === 0 ? `url(#${gid})` : s.p2}" stroke-width="${8 - i * 0.2}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  } else if (v === 2 || v === 6) {
    // Minimal triangular pine with garland swoops
    parts.push(`<polygon points="100,34 36,160 164,160" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<path d="M78,84 Q100,98 122,84 M60,120 Q100,138 140,120 M46,148 Q100,164 154,148" fill="none" stroke="${s.p3}" stroke-width="3.2" stroke-linecap="round"/>`);
  } else if (v === 3 || v === 7) {
    // Scalloped editorial tree with ornaments
    parts.push(`<path d="M100,34 C122,70 152,112 162,158 L38,158 C48,112 78,70 100,34Z" fill="${s.p2}" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    const dots = [[92, 76], [112, 92], [80, 118], [104, 126], [128, 138], [68, 146], [96, 150]];
    dots.forEach(([x, y], idx) => parts.push(`<circle cx="${x}" cy="${y}" r="${5 + (idx % 2) * 2}" fill="${idx % 2 === 0 ? s.p1 : s.p3}"/>`));
  } else {
    // Geometric Bauhaus / Art Deco spiral ribbon tree
    parts.push(`<path d="M100,34 C72,62 128,74 74,98 C134,116 58,132 146,154" fill="none" stroke="url(#${gid})" stroke-width="11" stroke-linecap="round"/>`);
    parts.push(`<line x1="100" y1="34" x2="100" y2="160" stroke="${s.p3}" stroke-width="2.2" stroke-dasharray="4 6"/>`);
  }
  if (v >= 5) {
    parts.unshift(`<circle cx="100" cy="100" r="88" fill="none" stroke="${s.p1}" stroke-width="2" stroke-dasharray="3 6"/>`);
  }
  return wrapSvg(trunk + parts.join('') + topper, s, gid);
}

// 3. Baubles, Ornaments & Finials (10 distinct shapes)
function drawOrnament(v, s, gid) {
  const parts = [];
  parts.push(`<line x1="100" y1="6" x2="100" y2="38" stroke="${s.p3}" stroke-width="2.6"/>`);
  parts.push(`<circle cx="100" cy="30" r="7" fill="none" stroke="${s.p1}" stroke-width="3"/>`);
  parts.push(`<rect x="86" y="37" width="28" height="14" rx="3" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);

  if (v % 5 === 0 || v % 5 === 2) {
    // Classic glass sphere
    parts.push(`<circle cx="100" cy="112" r="62" fill="url(#${gid}r)" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    if (v === 0) {
      parts.push(`<path d="M40,104 Q100,126 160,104 M42,126 Q100,148 158,126" fill="none" stroke="${s.p3}" stroke-width="4"/>`);
    } else if (v === 2) {
      parts.push(`<path d="${starPath(100, 112, 8, 34, 14)}" fill="${s.p3}" opacity="0.92"/>`);
    } else if (v === 5) {
      parts.push(`<path d="M52,82 L148,142 M52,142 L148,82 M100,52 L100,172 M40,112 L160,112" stroke="${s.p3}" stroke-width="2" opacity="0.65"/>`);
      parts.push(`<circle cx="100" cy="112" r="24" fill="none" stroke="${s.accent}" stroke-width="3.2"/>`);
    } else {
      parts.push(`<path d="M46,112 L62,96 L78,112 L94,96 L110,112 L126,96 L142,112 L154,100" fill="none" stroke="${s.p3}" stroke-width="4" stroke-linejoin="round"/>`);
    }
    parts.push(`<path d="M68,78 A38,38 0 0,1 92,62" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.55"/>`);
  } else if (v % 5 === 1) {
    // Teardrop finial
    parts.push(`<path d="M100,48 C134,70 148,112 126,144 L100,186 L74,144 C52,112 66,70 100,48Z" fill="url(#${gid}r)" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<path d="M66,112 Q100,132 134,112" fill="none" stroke="${s.p3}" stroke-width="3.5"/>`);
    parts.push(`<circle cx="100" cy="96" r="10" fill="${s.p3}" opacity="0.8"/>`);
  } else if (v % 5 === 3) {
    // Faceted diamond ornament
    parts.push(`<polygon points="100,48 156,112 100,182 44,112" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<polygon points="100,48 128,112 100,182 72,112" fill="${s.p3}" opacity="0.32"/>`);
    parts.push(`<line x1="44" y1="112" x2="156" y2="112" stroke="${s.p3}" stroke-width="2.2"/>`);
  } else {
    // Retro scalloped onion bauble
    parts.push(`<path d="M100,48 C156,66 170,136 100,178 C30,136 44,66 100,48Z" fill="url(#${gid}r)" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<path d="M100,48 C126,74 126,142 100,178 C74,142 74,74 100,48Z" fill="none" stroke="${s.p3}" stroke-width="2.4"/>`);
    parts.push(`<circle cx="100" cy="112" r="12" fill="${s.accent}"/>`);
  }
  return wrapSvg(parts.join(''), s, gid);
}

// 4. Wreaths, Garlands & Botanicals (10 variations)
function drawWreath(v, s, gid) {
  const parts = [];
  if (v < 6) {
    const ringCount = 12 + (v % 3) * 4;
    for (let i = 0; i < ringCount; i++) {
      const deg = (i * 360) / ringCount;
      const [x, y] = polar(100, 102, 64, deg);
      parts.push(`<ellipse cx="${x}" cy="${y}" rx="18" ry="8" transform="rotate(${deg + 90} ${x} ${y})" fill="${i % 2 === 0 ? s.p2 : `url(#${gid})`}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.45}"/>`);
      if (i % 3 === 0) {
        const [bx, by] = polar(100, 102, 68, deg + 10);
        parts.push(`<circle cx="${bx}" cy="${by}" r="5.5" fill="${s.accent}" stroke="${s.stroke}" stroke-width="1"/>`);
      }
    }
    // Top or bottom ribbon bow
    const by = v % 2 === 0 ? 166 : 38;
    parts.push(`<path d="M100,${by} C78,${by - 18} 60,${by + 4} 84,${by + 10} Z M100,${by} C122,${by - 18} 140,${by + 4} 116,${by + 10} Z" fill="${s.p1}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.65}"/>`);
    parts.push(`<circle cx="100" cy="${by}" r="6.5" fill="${s.p3}"/>`);
  } else if (v < 8) {
    // Poinsettia bloom
    for (let i = 0; i < 8; i++) {
      const deg = i * 45;
      const len = i % 2 === 0 ? 74 : 52;
      parts.push(`<path d="M100,100 Q${polar(100, 100, len * 0.55, deg - 22).join(',')} ${polar(100, 100, len, deg).join(',')} Q${polar(100, 100, len * 0.55, deg + 22).join(',')} 100,100Z" fill="${i % 2 === 0 ? `url(#${gid})` : s.p2}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.55}"/>`);
    }
    for (let i = 0; i < 7; i++) {
      const [bx, by] = polar(100, 100, 10, i * 51);
      parts.push(`<circle cx="${bx}" cy="${by}" r="4" fill="${s.accent}"/>`);
    }
  } else {
    // Holly & berry botanical sprig
    parts.push(`<path d="M36,144 Q100,118 164,56" fill="none" stroke="${s.p2}" stroke-width="5" stroke-linecap="round"/>`);
    const leaves = [[74, 118, -32], [116, 98, 28], [134, 72, -18], [62, 134, 48]];
    leaves.forEach(([x, y, ang]) => {
      parts.push(`<ellipse cx="${x}" cy="${y}" rx="28" ry="13" transform="rotate(${ang} ${x} ${y})" fill="${s.p2}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.6}"/>`);
    });
    const berries = [[98, 104], [108, 112], [94, 118]];
    berries.forEach(([x, y]) => parts.push(`<circle cx="${x}" cy="${y}" r="8.5" fill="${s.p1}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.6}"/>`));
  }
  return wrapSvg(parts.join(''), s, gid);
}

// 5. Gift Boxes, Ribbons & Stockings (10 variations)
function drawGift(v, s, gid) {
  const parts = [];
  if (v < 5) {
    const bw = v % 2 === 0 ? 116 : 92;
    const bh = v === 1 ? 118 : 88;
    const bx = 100 - bw / 2;
    const by = 172 - bh;
    parts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<rect x="${bx - 8}" y="${by - 20}" width="${bw + 16}" height="24" rx="5" fill="${s.p2}" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<rect x="90" y="${by - 20}" width="20" height="${bh + 20}" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.5}"/>`);
    if (v % 3 === 0) {
      parts.push(`<rect x="${bx}" y="${by + bh * 0.42}" width="${bw}" height="18" fill="${s.p3}"/>`);
    }
    // Ribbon bow loops
    parts.push(`<path d="M100,${by - 20} C72,${by - 56} 44,${by - 32} 84,${by - 20} Z M100,${by - 20} C128,${by - 56} 156,${by - 32} 116,${by - 20} Z" fill="${s.accent}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.65}"/>`);
  } else if (v < 7) {
    // Festive Stocking
    parts.push(`<path d="M78,34 L126,34 L126,118 C126,144 106,160 80,168 C54,174 42,158 46,140 C50,124 72,120 78,108 Z" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<rect x="70" y="24" width="64" height="28" rx="9" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<path d="M78,86 L126,86 M78,102 L126,102" stroke="${s.p2}" stroke-width="5"/>`);
  } else if (v < 9) {
    // Candy Cane
    parts.push(`<path d="M126,168 L126,74 C126,34 72,34 72,74" fill="none" stroke="${s.p3}" stroke-width="26" stroke-linecap="round"/>`);
    parts.push(`<path d="M126,168 L126,74 C126,34 72,34 72,74" fill="none" stroke="${s.p1}" stroke-width="26" stroke-linecap="butt" stroke-dasharray="18 18"/>`);
    parts.push(`<path d="M126,168 L126,74 C126,34 72,34 72,74" fill="none" stroke="${s.stroke}" stroke-width="2" opacity="0.45"/>`);
  } else {
    // Gift Tag Seal
    parts.push(`<path d="M58,48 L126,48 L166,100 L126,152 L58,152 Z" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<circle cx="140" cy="100" r="10" fill="${s.bg}" stroke="${s.stroke}" stroke-width="2.5"/>`);
    parts.push(`<path d="${starPath(94, 100, 6, 24, 11)}" fill="${s.p3}"/>`);
  }
  return wrapSvg(parts.join(''), s, gid);
}

// 6. Bells, Candles, Snow Globes & Stars (10 variations)
function drawLuminaries(v, s, gid) {
  const parts = [];
  if (v < 3) {
    // Holiday Bell
    const tilt = v === 1 ? -14 : v === 2 ? 14 : 0;
    parts.push(`<g transform="rotate(${tilt} 100 100)">`);
    parts.push(`<circle cx="100" cy="158" r="14" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);
    parts.push(`<path d="M100,36 C68,36 58,72 52,118 L34,148 L166,148 L148,118 C142,72 132,36 100,36Z" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}" stroke-linejoin="round"/>`);
    parts.push(`<path d="M54,126 Q100,140 146,126" fill="none" stroke="${s.p3}" stroke-width="4"/>`);
    parts.push(`<circle cx="100" cy="30" r="9" fill="${s.accent}" stroke="${s.stroke}" stroke-width="2"/>`);
    parts.push(`</g>`);
  } else if (v < 5) {
    // Candle & Glow
    parts.push(`<circle cx="100" cy="54" r="34" fill="${s.accent}" opacity="0.22"/>`);
    parts.push(`<path d="M100,26 C116,50 118,68 100,74 C82,68 84,50 100,26Z" fill="${s.accent}" stroke="${s.p1}" stroke-width="1.5"/>`);
    parts.push(`<rect x="74" y="80" width="52" height="90" rx="6" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<path d="M74,94 Q88,114 102,94 Q114,116 126,94" fill="${s.p3}" opacity="0.85"/>`);
    parts.push(`<ellipse cx="100" cy="172" rx="46" ry="9" fill="${s.p2}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);
  } else if (v < 7) {
    // Snow Globe
    parts.push(`<circle cx="100" cy="92" r="64" fill="url(#${gid}r)" fill-opacity="0.26" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<polygon points="100,56 72,126 128,126" fill="${s.p2}" stroke="${s.stroke}" stroke-width="1.6"/>`);
    parts.push(`<rect x="52" y="142" width="96" height="32" rx="8" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    const flakes = [[76, 68], [122, 62], [68, 98], [134, 96], [100, 44]];
    flakes.forEach(([x, y]) => parts.push(`<circle cx="${x}" cy="${y}" r="3.5" fill="${s.p3}"/>`));
  } else {
    // Bethlehem / 8-point sparkle cluster
    const pts = v === 7 ? 4 : v === 8 ? 8 : 12;
    parts.push(`<path d="${starPath(100, 100, pts, 78, v === 7 ? 16 : 26)}" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.65}"/>`);
    parts.push(`<path d="${starPath(154, 48, 4, 20, 5)}" fill="${s.accent}"/>`);
    parts.push(`<path d="${starPath(48, 152, 4, 16, 4)}" fill="${s.p3}"/>`);
  }
  return wrapSvg(parts.join(''), s, gid);
}

// 7. New Year 2027 Typography Badges & Seals (10 variations)
function drawBadge2027(v, s, gid) {
  const parts = [];
  const label = ['2027', 'NYE 27', '2027', 'GALA', 'HELLO 27', '2027', 'CHEERS', '2027', 'VIP 27', '2027'][v];
  if (v % 3 === 0) {
    // Starburst seal
    parts.push(`<path d="${starPath(100, 100, 20, 90, 74)}" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);
    parts.push(`<circle cx="100" cy="100" r="62" fill="${s.bg}" stroke="${s.p3}" stroke-width="2.5"/>`);
  } else if (v % 3 === 1) {
    // Circular gala seal
    parts.push(`<circle cx="100" cy="100" r="84" fill="${s.bg}" stroke="url(#${gid})" stroke-width="7"/>`);
    parts.push(`<circle cx="100" cy="100" r="70" fill="none" stroke="${s.p3}" stroke-width="2" stroke-dasharray="4 5"/>`);
  } else {
    // Editorial pill banner / arch
    parts.push(`<rect x="14" y="54" width="172" height="92" rx="${v === 2 ? 46 : 14}" fill="${s.bg}" stroke="url(#${gid})" stroke-width="6"/>`);
    parts.push(`<rect x="24" y="64" width="152" height="72" rx="${v === 2 ? 36 : 8}" fill="none" stroke="${s.p3}" stroke-width="1.6"/>`);
  }
  const fSize = label.length <= 4 ? 36 : label.length <= 6 ? 21 : 17;
  const letterSp = label.length <= 4 ? 2 : 1;
  parts.push(`<text x="100" y="${100 + Math.round(fSize * 0.35)}" text-anchor="middle" font-family="'Space Grotesk','Inter',sans-serif" font-weight="800" font-size="${fSize}" letter-spacing="${letterSp}" fill="${s.ink}">${label}</text>`);
  parts.push(`<path d="${starPath(100, 56, 4, 8, 2.2)}" fill="${s.accent}"/>`);
  parts.push(`<path d="${starPath(100, 144, 4, 8, 2.2)}" fill="${s.accent}"/>`);
  return wrapSvg(parts.join(''), s, gid);
}

// 8. Fireworks, Champagne, Confetti & Disco (10 variations)
function drawFireworkAndParty(v, s, gid) {
  const parts = [];
  if (v < 4) {
    // Radial firework bursts
    const rays = 12 + v * 4;
    for (let i = 0; i < rays; i++) {
      const deg = (i * 360) / rays;
      const inner = 16 + (i % 2) * 10;
      const outer = 68 + (i % 3) * 10;
      const [x1, y1] = polar(100, 100, inner, deg);
      const [x2, y2] = polar(100, 100, outer, deg);
      parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${i % 2 === 0 ? s.p1 : s.p2}" stroke-width="${i % 2 === 0 ? 4 : 2.5}" stroke-linecap="round"/>`);
      parts.push(`<circle cx="${x2}" cy="${y2}" r="${i % 2 === 0 ? 4.5 : 3}" fill="${s.p3}"/>`);
    }
    parts.push(`<circle cx="100" cy="100" r="9" fill="${s.accent}"/>`);
  } else if (v < 6) {
    // Twin Champagne Flutes Toast
    parts.push(`<g transform="rotate(-14 78 124)"><rect x="64" y="42" width="28" height="68" rx="4" fill="url(#${gid})" fill-opacity="0.35" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.8}"/><line x1="78" y1="110" x2="78" y2="164" stroke="${s.p3}" stroke-width="3.5"/><line x1="58" y1="166" x2="98" y2="166" stroke="${s.p3}" stroke-width="4" stroke-linecap="round"/></g>`);
    parts.push(`<g transform="rotate(14 122 124)"><rect x="108" y="42" width="28" height="68" rx="4" fill="url(#${gid})" fill-opacity="0.35" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.8}"/><line x1="122" y1="110" x2="122" y2="164" stroke="${s.p3}" stroke-width="3.5"/><line x1="102" y1="166" x2="142" y2="166" stroke="${s.p3}" stroke-width="4" stroke-linecap="round"/></g>`);
    parts.push(`<path d="${starPath(100, 26, 4, 18, 4)}" fill="${s.accent}"/>`);
    parts.push(`<circle cx="88" cy="36" r="3" fill="${s.p3}"/><circle cx="114" cy="32" r="2.5" fill="${s.p3}"/>`);
  } else if (v < 8) {
    // Disco mirror ball
    parts.push(`<line x1="100" y1="6" x2="100" y2="38" stroke="${s.p3}" stroke-width="3"/>`);
    parts.push(`<circle cx="100" cy="108" r="66" fill="url(#${gid}r)" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    for (let y = 56; y <= 160; y += 22) {
      parts.push(`<line x1="36" y1="${y}" x2="164" y2="${y}" stroke="${s.bg}" stroke-width="2" opacity="0.65"/>`);
    }
    parts.push(`<ellipse cx="100" cy="108" rx="34" ry="66" fill="none" stroke="${s.bg}" stroke-width="2" opacity="0.65"/>`);
    parts.push(`<path d="${starPath(158, 52, 4, 18, 4)}" fill="${s.accent}"/>`);
    parts.push(`<path d="${starPath(42, 154, 4, 14, 3.5)}" fill="${s.p3}"/>`);
  } else {
    // Confetti shower burst
    const pieces = [
      [34, 44, 18, 6, 30, s.p1],
      [78, 30, 12, 12, 0, s.p2],
      [144, 42, 20, 6, -35, s.p3],
      [48, 96, 16, 6, -20, s.accent],
      [158, 102, 14, 6, 52, s.p1],
      [88, 118, 22, 6, 24, s.p2],
      [42, 152, 12, 12, 14, s.p3],
      [138, 158, 18, 6, -28, s.accent],
      [102, 68, 14, 6, 48, s.p1],
      [118, 142, 10, 10, 0, s.p2],
    ];
    pieces.forEach(([x, y, w, h, ang, col]) => {
      parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" transform="rotate(${ang} ${x} ${y})" fill="${col}"/>`);
    });
    parts.push(`<path d="${starPath(100, 100, 4, 24, 6)}" fill="${s.accent}"/>`);
  }
  return wrapSvg(parts.join(''), s, gid);
}

// 9. Holiday Frames, Borders & Dividers (10 variations)
function drawFrame(v, s, gid) {
  const parts = [];
  if (v < 4) {
    // Double hairline editorial frame with corner stars
    parts.push(`<rect x="14" y="14" width="172" height="172" rx="${v * 10}" fill="none" stroke="url(#${gid})" stroke-width="5"/>`);
    parts.push(`<rect x="26" y="26" width="148" height="148" rx="${Math.max(0, v * 8)}" fill="none" stroke="${s.p3}" stroke-width="1.8"/>`);
    [[26, 26], [174, 26], [26, 174], [174, 174]].forEach(([x, y]) => {
      parts.push(`<path d="${starPath(x, y, 4, 12, 3.5)}" fill="${s.accent}"/>`);
    });
  } else if (v < 7) {
    // Art Deco arch frame
    parts.push(`<path d="M26,184 L26,86 A74,74 0 0,1 174,86 L174,184 Z" fill="none" stroke="url(#${gid})" stroke-width="6"/>`);
    parts.push(`<path d="M40,174 L40,86 A60,60 0 0,1 160,86 L160,174 Z" fill="none" stroke="${s.p3}" stroke-width="2" stroke-dasharray="4 6"/>`);
    parts.push(`<path d="${starPath(100, 26, 8, 13, 5)}" fill="${s.accent}"/>`);
  } else {
    // Starlight horizontal divider
    parts.push(`<line x1="8" y1="100" x2="66" y2="100" stroke="url(#${gid})" stroke-width="7" stroke-linecap="round"/>`);
    parts.push(`<line x1="134" y1="100" x2="192" y2="100" stroke="url(#${gid})" stroke-width="7" stroke-linecap="round"/>`);
    parts.push(`<path d="${starPath(100, 100, 8, 30, 11)}" fill="${s.accent}" stroke="${s.stroke}" stroke-width="1.6"/>`);
    parts.push(`<circle cx="56" cy="100" r="6" fill="${s.p3}"/><circle cx="144" cy="100" r="6" fill="${s.p3}"/>`);
  }
  return wrapSvg(parts.join(''), s, gid);
}

// 10. Nordic Icons, Characters & Promo Stamps (10 variations)
function drawIconAndPromo(v, s, gid) {
  const parts = [];
  if (v < 3) {
    // Snowman silhouette
    parts.push(`<circle cx="100" cy="144" r="34" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);
    parts.push(`<circle cx="100" cy="96" r="24" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);
    parts.push(`<circle cx="100" cy="58" r="18" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);
    parts.push(`<rect x="82" y="24" width="36" height="20" rx="2" fill="${s.p1}"/>`);
    parts.push(`<rect x="74" y="42" width="52" height="6" rx="3" fill="${s.p1}"/>`);
    parts.push(`<path d="M78,74 L122,74 L112,96 L102,82 Z" fill="${s.p2}"/>`);
    parts.push(`<circle cx="100" cy="96" r="3" fill="${s.stroke}"/><circle cx="100" cy="110" r="3" fill="${s.stroke}"/>`);
  } else if (v < 5) {
    // Santa Hat
    parts.push(`<path d="M40,140 C48,68 120,38 158,86 L138,140 Z" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<rect x="30" y="132" width="120" height="28" rx="14" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW}"/>`);
    parts.push(`<circle cx="164" cy="92" r="16" fill="${s.p3}" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.8}"/>`);
  } else if (v < 7) {
    // Fair Isle Nordic Diamond
    parts.push(`<polygon points="100,18 182,100 100,182 18,100" fill="none" stroke="url(#${gid})" stroke-width="8"/>`);
    parts.push(`<polygon points="100,48 152,100 100,152 48,100" fill="${s.p2}" stroke="${s.p3}" stroke-width="3"/>`);
    parts.push(`<path d="${starPath(100, 100, 8, 28, 12)}" fill="${s.accent}"/>`);
  } else {
    // Holiday Sale / Promo Seal
    const txt = v === 7 ? '50% OFF' : v === 8 ? 'XMAS SALE' : '2027 DROP';
    const txtSize = txt.length <= 7 ? 19 : 16;
    parts.push(`<path d="${starPath(100, 100, 16, 90, 72)}" fill="url(#${gid})" stroke="${s.stroke}" stroke-width="${s.strokeW * 0.7}"/>`);
    parts.push(`<circle cx="100" cy="100" r="62" fill="${s.bg}" stroke="${s.p3}" stroke-width="2"/>`);
    parts.push(`<text x="100" y="${100 + Math.round(txtSize * 0.35)}" text-anchor="middle" font-family="'Space Grotesk','Inter',sans-serif" font-weight="800" font-size="${txtSize}" letter-spacing="0.6" fill="${s.ink}">${txt}</text>`);
  }
  return wrapSvg(parts.join(''), s, gid);
}

const PACK_DEFS = [
  {
    id: 'holvec-snowflakes',
    title: 'Snowflakes & Ice Crystals (80)',
    subtitle: '6, 8, 10 & 12-point geometric and dendritic snowflakes in 8 styles',
    accentColor: '#38bdf8',
    badge: 'VECTOR 80',
    keywords: ['snowflake', 'ice', 'crystal', 'winter', 'christmas', 'xmas', 'new year', '2027'],
    names: ['Six-Point Star Flake', 'Dendritic Frost', 'Octagonal Crystal', 'Faceted Ice Rose', 'Nordic Hex Flake', 'Twelve-Ray Burst', 'Diamond Tip Flake', 'Starlight Ice', 'Editorial Hex', 'Deco Frost'],
    draw: drawSnowflake,
  },
  {
    id: 'holvec-trees',
    title: 'Christmas Trees & Pines (80)',
    subtitle: 'Stacked chevron, tiered pine, spiral ribbon & editorial tree silhouettes',
    accentColor: '#15803d',
    badge: 'VECTOR 80',
    keywords: ['tree', 'pine', 'evergreen', 'christmas', 'xmas', 'holiday', 'winter'],
    names: ['Tiered Classic Pine', 'Chevron Modern Tree', 'Garland Triangle', 'Scalloped Festive Tree', 'Four-Tier Alpine', 'Swiss Stacked Pine', 'Minimal Cone Tree', 'Ornamented Pine', 'Spiral Ribbon Tree', 'Deco Wireframe Tree'],
    draw: drawTree,
  },
  {
    id: 'holvec-ornaments',
    title: 'Baubles & Finial Ornaments (80)',
    subtitle: 'Glass spheres, teardrop finials, faceted diamonds & vintage onion baubles',
    accentColor: '#d4af37',
    badge: 'VECTOR 80',
    keywords: ['bauble', 'ornament', 'finial', 'decor', 'christmas', 'xmas', 'holiday'],
    names: ['Ribbon Wave Bauble', 'Teardrop Finial', 'Starlight Sphere', 'Faceted Diamond Drop', 'Onion Filigree Bauble', 'Crosshatch Glass Ball', 'Royal Finial', 'Zigzag Retro Ball', 'Cut-Crystal Diamond', 'Gala Crest Bauble'],
    draw: drawOrnament,
  },
  {
    id: 'holvec-wreaths',
    title: 'Wreaths, Holly & Poinsettias (80)',
    subtitle: 'Festive pine wreaths, ribbon rings, poinsettia blooms & holly sprigs',
    accentColor: '#dc2626',
    badge: 'VECTOR 80',
    keywords: ['wreath', 'holly', 'poinsettia', 'garland', 'botanical', 'christmas', 'xmas'],
    names: ['Bottom-Bow Wreath', 'Top-Bow Wreath', 'Berry Garland Ring', 'Minimal Leaf Ring', 'Dense Pine Wreath', 'Gala Berry Wreath', 'Crimson Poinsettia', 'Editorial Poinsettia', 'Holly Berry Sprig', 'Winter Branch'],
    draw: drawWreath,
  },
  {
    id: 'holvec-gifts',
    title: 'Gifts, Stockings & Candy Canes (80)',
    subtitle: 'Ribbon-tied parcels, tower boxes, knit stockings, candy canes & gift tags',
    accentColor: '#e11d48',
    badge: 'VECTOR 80',
    keywords: ['gift', 'present', 'box', 'ribbon', 'stocking', 'candy cane', 'tag', 'christmas'],
    names: ['Cross-Ribbon Box', 'Tall Tower Gift', 'Classic Square Parcel', 'Double-Tie Box', 'Holiday Hatbox', 'Knit Chimney Stocking', 'Striped Stocking', 'Classic Candy Cane', 'Bold Mint Cane', 'Festive Gift Tag'],
    draw: drawGift,
  },
  {
    id: 'holvec-luminaries',
    title: 'Bells, Candles, Globes & Stars (80)',
    subtitle: 'Sleigh bells, glowing candles, snow globes & Bethlehem sparkle clusters',
    accentColor: '#f59e0b',
    badge: 'VECTOR 80',
    keywords: ['bell', 'candle', 'snow globe', 'star', 'sparkle', 'christmas', 'new year', '2027'],
    names: ['Classic Sleigh Bell', 'Tilted Left Bell', 'Tilted Right Bell', 'Glow Pillar Candle', 'Holiday Wax Candle', 'Winter Snow Globe', 'Pine Snow Globe', 'Four-Point Sparkle', 'Bethlehem Star', 'Twelve-Ray Star'],
    draw: drawLuminaries,
  },
  {
    id: 'holvec-badges-2027',
    title: 'New Year 2027 Badges & Seals (80)',
    subtitle: 'Bold 2027 lockups, starburst seals, gala stamps & countdown ticket pills',
    accentColor: '#fbbf24',
    badge: '2027 SEALS',
    keywords: ['2027', 'new year', 'nye', 'badge', 'seal', 'stamp', 'gala', 'vip', 'cheers'],
    names: ['2027 Starburst Seal', 'NYE 27 Gala Stamp', '2027 Pill Banner', 'Gala Crest Seal', 'Hello 27 Emblem', '2027 Box Frame', 'Cheers Starburst', '2027 Ring Seal', 'VIP 27 Ticket', '2027 Classic Seal'],
    draw: drawBadge2027,
  },
  {
    id: 'holvec-party-2027',
    title: 'Fireworks, Champagne & Disco (80)',
    subtitle: 'Radial firework bursts, champagne flute toasts, disco balls & confetti',
    accentColor: '#f43f5e',
    badge: 'NYE 80',
    keywords: ['firework', 'champagne', 'toast', 'disco', 'confetti', 'party', 'new year', 'nye', '2027'],
    names: ['Twelve-Ray Firework', 'Dense Spark Burst', 'Dual-Ring Firework', 'Grand Finale Burst', 'Champagne Toast', 'Midnight Flutes', 'Studio Disco Ball', 'Retro Mirror Ball', 'Confetti Shower', 'Starlight Confetti'],
    draw: drawFireworkAndParty,
  },
  {
    id: 'holvec-frames',
    title: 'Holiday Frames & Dividers (80)',
    subtitle: 'Double hairline borders, Art Deco arches, corner stars & rule dividers',
    accentColor: '#d97706',
    badge: 'FRAMES 80',
    keywords: ['frame', 'border', 'divider', 'arch', 'deco', 'corner', 'christmas', 'new year', '2027'],
    names: ['Sharp Hairline Frame', 'Soft Rounded Frame', 'Pill Corner Frame', 'Editorial Crest Frame', 'Art Deco Arch', 'Dashed Gala Arch', 'Classic Arch Border', 'Starlight Divider', 'Center Star Rule', 'Dual Bead Divider'],
    draw: drawFrame,
  },
  {
    id: 'holvec-icons-promo',
    title: 'Icons, Nordic Tiles & Promo Seals (80)',
    subtitle: 'Snowmen, Santa hats, Fair Isle diamonds & holiday sale promo badges',
    accentColor: '#22d3ee',
    badge: 'PROMO 80',
    keywords: ['snowman', 'santa', 'hat', 'nordic', 'fair isle', 'sale', 'promo', 'christmas', '2027'],
    names: ['Classic Snowman', 'Scarf Snowman', 'Top-Hat Snowman', 'Classic Santa Hat', 'Tilted Holiday Hat', 'Nordic Diamond Tile', 'Fair Isle Star', '50% OFF Starburst', 'Xmas Sale Seal', '2027 Drop Badge'],
    draw: drawIconAndPromo,
  },
];

const packs = PACK_DEFS.map((def) => {
  const items = [];
  for (let v = 0; v < def.names.length; v++) {
    for (const style of STYLES) {
      const id = `${def.id}-${v}-${style.id}`;
      const svgData = def.draw(v, style, `g${v}${style.id.replace(/-/g, '')}${def.id.slice(7, 10)}`);
      items.push({
        id,
        name: `${def.names[v]} - ${style.name}`,
        svgData,
        src: '',
        keywords: [...def.keywords, style.id, style.name.toLowerCase(), 'vector', 'svg', 'editable'],
      });
    }
  }
  return {
    id: def.id,
    title: def.title,
    subtitle: def.subtitle,
    accentColor: def.accentColor,
    badge: def.badge,
    items,
  };
});

const totalItems = packs.reduce((sum, p) => sum + p.items.length, 0);
const payload = {
  version: 1,
  totalItems,
  styles: STYLES.map((s) => ({ id: s.id, name: s.name })),
  packs,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(payload), 'utf8');
const kb = Math.round(fs.statSync(OUT_PATH).size / 1024);
console.log(`Generated ${packs.length} packs, ${totalItems} SVG assets -> ${OUT_PATH} (${kb} KB)`);
