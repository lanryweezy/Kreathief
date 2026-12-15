import type { PremiumGraphicAsset } from './premiumGraphicPacks';

/**
 * Wave 2B: +20 bespoke studio vector assets for each of the remaining 11
 * studio vector packs (220 assets total), bringing every graphic pack in
 * Kreathief to 32-34 authentic bespoke items.
 * Isolated into its own Vite chunk (`chunk-pack-expansions-b`).
 */

const polyStar = (cx: number, cy: number, rOut: number, rIn: number, n: number, rotDeg = -90): string => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rotDeg + (i * 180) / n) * Math.PI) / 180;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
};

export const EXPANDED_PACK_ITEMS_WAVE_2B: Record<string, PremiumGraphicAsset[]> = {
  // =========================================================================
  // 1. NOISE GLOW SHAPES (+20 -> 32 assets)
  // =========================================================================
  'noise-glow-shapes': [
    {
      id: 'ng-glow-ring-orange',
      name: 'Neon Ember Halo Ring',
      keywords: ['glow', 'neon', 'ring', 'orange', 'ember', 'halo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><filter id="w2b_ng_1" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><circle cx="50" cy="50" r="34" fill="none" stroke="#f97316" stroke-width="6" filter="url(#w2b_ng_1)"/></svg>`,
    },
    {
      id: 'ng-glow-star-cyan',
      name: 'Luminous Cyan Four-Star',
      keywords: ['glow', 'neon', 'star', 'cyan', 'sparkle'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><filter id="w2b_ng_2" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path d="M50 8 C52 38 62 48 92 50 C62 52 52 62 50 92 C48 62 38 52 8 50 C38 48 48 38 50 8 Z" fill="#1e293b" stroke="#22d3ee" stroke-width="4" filter="url(#w2b_ng_2)"/></svg>`,
    },
    {
      id: 'ng-gradient-sphere',
      name: 'Sunset Gradient Orb',
      keywords: ['glow', 'sphere', 'orb', 'gradient', 'sunset', '3d'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2b_ng_3" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fef08a"/><stop offset="0.45" stop-color="#fb7185"/><stop offset="1" stop-color="#4f46e5"/></radialGradient></defs><circle cx="50" cy="50" r="42" fill="url(#w2b_ng_3)"/></svg>`,
    },
    {
      id: 'ng-neon-pill',
      name: 'Neon Rim Capsule',
      keywords: ['glow', 'neon', 'capsule', 'pill', 'magenta'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70"><defs><filter id="w2b_ng_4" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect x="12" y="14" width="116" height="42" rx="21" fill="#18181b" stroke="#e879f9" stroke-width="4.5" filter="url(#w2b_ng_4)"/></svg>`,
    },
    {
      id: 'ng-synth-pyramid',
      name: 'Synthwave Neon Pyramid',
      keywords: ['glow', 'triangle', 'pyramid', 'synthwave', 'neon'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><filter id="w2b_ng_5" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><polygon points="50,12 88,84 12,84" fill="#1e1b4b" stroke="#f43f5e" stroke-width="4.5" stroke-linejoin="round" filter="url(#w2b_ng_5)"/></svg>`,
    },
    {
      id: 'ng-iridescent-torus',
      name: 'Gradient Glow Torus',
      keywords: ['glow', 'torus', 'ring', 'gradient', '3d'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_ng_6" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#fb923c"/></linearGradient></defs><circle cx="50" cy="50" r="32" fill="none" stroke="url(#w2b_ng_6)" stroke-width="18"/></svg>`,
    },
    {
      id: 'ng-luminous-crescent',
      name: 'Glowing Violet Crescent',
      keywords: ['glow', 'crescent', 'moon', 'violet', 'gradient'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_ng_7" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbcfe8"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#312e81"/></linearGradient></defs><path d="M62 12 A38 38 0 1 0 88 70 A28 28 0 1 1 62 12 Z" fill="url(#w2b_ng_7)"/></svg>`,
    },
    {
      id: 'ng-glow-diamond',
      name: 'Neon Rim Diamond',
      keywords: ['glow', 'diamond', 'neon', 'lime', 'rim'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><filter id="w2b_ng_8" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><polygon points="50,10 88,50 50,90 12,50" fill="#18181b" stroke="#a3e635" stroke-width="4.5" filter="url(#w2b_ng_8)"/></svg>`,
    },
    {
      id: 'ng-gradient-cone',
      name: 'Luminous 3D Cone',
      keywords: ['glow', 'cone', '3d', 'gradient', 'abstract'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><linearGradient id="w2b_ng_9" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde047"/><stop offset="0.5" stop-color="#f472b6"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs><polygon points="50,10 86,88 14,88" fill="url(#w2b_ng_9)"/><ellipse cx="50" cy="88" rx="36" ry="10" fill="#818cf8"/></svg>`,
    },
    {
      id: 'ng-glow-wave',
      name: 'Neon Horizon Wave',
      keywords: ['glow', 'wave', 'neon', 'ribbon', 'gradient'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70"><defs><linearGradient id="w2b_ng_10" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#e879f9"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs><path d="M10 44 C32 10 56 10 70 35 C84 60 108 60 130 26" fill="none" stroke="url(#w2b_ng_10)" stroke-width="12" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'ng-glow-portal',
      name: 'Glowing Archway Portal',
      keywords: ['glow', 'portal', 'arch', 'gradient', 'dreamy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><defs><linearGradient id="w2b_ng_11" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde047"/><stop offset="0.45" stop-color="#fb7185"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs><path d="M16 112 V48 A34 34 0 0 1 84 48 V112 Z" fill="url(#w2b_ng_11)"/><path d="M30 112 V52 A20 20 0 0 1 70 52 V112 Z" fill="#09090b" fill-opacity="0.35"/></svg>`,
    },
    {
      id: 'ng-neon-lightning',
      name: 'Glowing Electric Bolt',
      keywords: ['glow', 'lightning', 'bolt', 'neon', 'energy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><filter id="w2b_ng_12" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><polygon points="58,8 20,58 48,58 38,102 82,46 52,46" fill="#0f172a" stroke="#38bdf8" stroke-width="4.5" stroke-linejoin="round" filter="url(#w2b_ng_12)"/></svg>`,
    },
    {
      id: 'ng-gradient-helix',
      name: 'Sunset Ribbon Twist',
      keywords: ['glow', 'ribbon', 'twist', 'gradient', 'fluid'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_ng_13" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb7185"/><stop offset="0.5" stop-color="#f59e0b"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><path d="M18 22 C44 6 86 20 82 48 C78 76 34 94 18 76 C6 62 24 38 52 44 C78 50 86 78 66 90" fill="none" stroke="url(#w2b_ng_13)" stroke-width="10" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'ng-glow-hexagon',
      name: 'Neon Rim Hexagon',
      keywords: ['glow', 'hexagon', 'neon', 'cyber', 'shape'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><filter id="w2b_ng_14" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><polygon points="50,10 86,30 86,70 50,90 14,70 14,30" fill="#18181b" stroke="#c084fc" stroke-width="4.5" filter="url(#w2b_ng_14)"/></svg>`,
    },
    {
      id: 'ng-gradient-flower',
      name: 'Iridescent Six-Petal Bloom',
      keywords: ['glow', 'flower', 'bloom', 'gradient', 'organic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2b_ng_15" cx="50%" cy="50%" r="55%"><stop offset="0" stop-color="#fef08a"/><stop offset="0.55" stop-color="#f472b6"/><stop offset="1" stop-color="#6366f1"/></radialGradient></defs><g fill="url(#w2b_ng_15)">${[0, 60, 120, 180, 240, 300].map((d) => `<ellipse cx="50" cy="24" rx="14" ry="20" transform="rotate(${d} 50 50)"/>`).join('')}</g></svg>`,
    },
    {
      id: 'ng-glow-stair',
      name: 'Luminous Gradient Steps',
      keywords: ['glow', 'steps', 'stair', 'gradient', 'architecture'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_ng_16" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs><path d="M12 88 V66 H34 V44 H56 V22 H88 V88 Z" fill="url(#w2b_ng_16)"/></svg>`,
    },
    {
      id: 'ng-neon-infinity',
      name: 'Glowing Neon Infinity',
      keywords: ['glow', 'infinity', 'neon', 'loop', 'pink'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 70"><defs><filter id="w2b_ng_17" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path d="M34 16 C14 16 14 54 34 54 C52 54 78 16 96 16 C116 16 116 54 96 54 C78 54 52 16 34 16 Z" fill="none" stroke="#f472b6" stroke-width="5.5" filter="url(#w2b_ng_17)"/></svg>`,
    },
    {
      id: 'ng-gradient-drop',
      name: 'Sunset Gradient Teardrop',
      keywords: ['glow', 'drop', 'teardrop', 'gradient', 'warm'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><linearGradient id="w2b_ng_18" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde047"/><stop offset="0.5" stop-color="#f97316"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs><path d="M50 8 C50 8 84 48 84 70 A34 34 0 1 1 16 70 C16 48 50 8 50 8 Z" fill="url(#w2b_ng_18)"/></svg>`,
    },
    {
      id: 'ng-glow-cube',
      name: 'Luminous Isometric Cube',
      keywords: ['glow', 'cube', '3d', 'isometric', 'gradient'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,10 86,30 50,50 14,30" fill="#fbcfe8"/><polygon points="14,30 50,50 50,90 14,70" fill="#a855f7"/><polygon points="86,30 50,50 50,90 86,70" fill="#fb923c"/></svg>`,
    },
    {
      id: 'ng-neon-eye',
      name: 'Neon Rim Vision Eye',
      keywords: ['glow', 'eye', 'neon', 'cyan', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 76"><defs><filter id="w2b_ng_20" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="2.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path d="M10 38 Q60 0 110 38 Q60 76 10 38 Z" fill="#18181b" stroke="#22d3ee" stroke-width="4.5" filter="url(#w2b_ng_20)"/><circle cx="60" cy="38" r="14" fill="#fb7185"/></svg>`,
    },
  ],

  // =========================================================================
  // 2. PROMO & MARKETING (+20 -> 32 assets)
  // =========================================================================
  'promo-marketing': [
    {
      id: 'pm-new-drop-burst',
      name: 'NEW Starburst Badge',
      keywords: ['new', 'promo', 'badge', 'burst', 'launch', 'marketing'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${polyStar(50, 50, 46, 34, 14)}" fill="#22c55e" stroke="#18181b" stroke-width="3"/><text x="50" y="57" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="22" fill="#ffffff">NEW</text></svg>`,
    },
    {
      id: 'pm-50-off-seal',
      name: '50% OFF Promo Seal',
      keywords: ['50%', 'off', 'discount', 'sale', 'promo', 'ecommerce'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#ef4444" stroke="#ffffff" stroke-width="3.5" stroke-dasharray="6 4"/><text x="50" y="48" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="24" fill="#facc15">50%</text><text x="50" y="68" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff">OFF</text></svg>`,
    },
    {
      id: 'pm-free-shipping-pill',
      name: 'FREE Pill Tag',
      keywords: ['free', 'promo', 'pill', 'tag', 'ecommerce', 'offer'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 56"><rect x="6" y="8" width="128" height="40" rx="20" fill="#c4f135" stroke="#18181b" stroke-width="3.5"/><text x="70" y="36" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="22" fill="#18181b">FREE</text></svg>`,
    },
    {
      id: 'pm-hot-deal-flame',
      name: 'HOT Deal Badge',
      keywords: ['hot', 'deal', 'fire', 'promo', 'trending', 'sale'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 8 C66 28 84 42 84 64 A34 34 0 1 1 16 64 C16 46 30 34 38 22 C40 34 48 30 50 8 Z" fill="#f97316" stroke="#18181b" stroke-width="3"/><text x="50" y="72" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="20" fill="#fef08a">HOT</text></svg>`,
    },
    {
      id: 'pm-price-tag',
      name: 'Bold Retail Price Tag',
      keywords: ['price', 'tag', 'retail', 'shop', 'promo', 'ecommerce'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><polygon points="10,40 38,12 130,12 130,68 38,68" fill="#facc15" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/><circle cx="34" cy="40" r="7" fill="#ffffff" stroke="#18181b" stroke-width="3"/><rect x="52" y="28" width="60" height="10" rx="3" fill="#18181b"/><rect x="52" y="44" width="40" height="8" rx="3" fill="#ef4444"/></svg>`,
    },
    {
      id: 'pm-limited-banner',
      name: 'LIMITED Edition Ribbon',
      keywords: ['limited', 'edition', 'ribbon', 'drop', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 56"><polygon points="4,16 28,16 28,44 4,44 14,30" fill="#be123c"/><polygon points="156,16 132,16 132,44 156,44 146,30" fill="#be123c"/><rect x="20" y="10" width="120" height="32" rx="4" fill="#f43f5e" stroke="#ffffff" stroke-width="2"/><text x="80" y="31" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" letter-spacing="1.5" fill="#ffffff">LIMITED</text></svg>`,
    },
    {
      id: 'pm-flash-cta',
      name: 'FLASH Sale Lightning Tag',
      keywords: ['flash', 'sale', 'lightning', 'promo', 'deal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64"><rect x="6" y="10" width="148" height="44" rx="10" fill="#18181b" stroke="#facc15" stroke-width="3.5"/><polygon points="34,16 20,36 30,36 26,50 42,30 32,30" fill="#facc15"/><text x="94" y="39" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="20" fill="#facc15">FLASH</text></svg>`,
    },
    {
      id: 'pm-five-stars',
      name: '5-Star Review Badge',
      keywords: ['5-star', 'stars', 'review', 'rating', 'trust', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><rect x="4" y="4" width="152" height="36" rx="18" fill="#18181b" stroke="#facc15" stroke-width="2.5"/>${[26, 53, 80, 107, 134].map((x) => `<polygon points="${polyStar(x, 22, 11, 4.8, 5)}" fill="#facc15"/>`).join('')}</svg>`,
    },
    {
      id: 'pm-swipe-up',
      name: 'Swipe Up Arrow Pill',
      keywords: ['swipe', 'arrow', 'story', 'cta', 'social', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 120"><rect x="10" y="10" width="60" height="100" rx="30" fill="#ffffff" stroke="#18181b" stroke-width="3.5"/><polyline points="24,52 40,34 56,52" fill="none" stroke="#18181b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><polyline points="24,74 40,56 56,74" fill="none" stroke="#ef4444" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'pm-verified-seal',
      name: 'Verified Official Check',
      keywords: ['verified', 'check', 'badge', 'trust', 'official', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${polyStar(50, 50, 44, 36, 12)}" fill="#3b82f6" stroke="#ffffff" stroke-width="3"/><polyline points="32,52 45,64 70,36" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'pm-coupon-ticket',
      name: 'VIP Coupon Ticket',
      keywords: ['coupon', 'voucher', 'ticket', 'discount', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 80"><path d="M10 10 H150 V28 A12 12 0 0 0 150 52 V70 H10 V52 A12 12 0 0 0 10 28 Z" fill="#facc15" stroke="#18181b" stroke-width="3"/><line x1="54" y1="12" x2="54" y2="68" stroke="#18181b" stroke-width="2.5" stroke-dasharray="5 5"/><text x="102" y="47" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="20" fill="#18181b">VIP</text></svg>`,
    },
    {
      id: 'pm-live-pill',
      name: 'LIVE Broadcast Pill',
      keywords: ['live', 'stream', 'broadcast', 'badge', 'promo', 'social'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 50"><rect x="4" y="5" width="122" height="40" rx="20" fill="#ef4444"/><circle cx="28" cy="25" r="7" fill="#ffffff"/><text x="78" y="32" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="20" fill="#ffffff">LIVE</text></svg>`,
    },
    {
      id: 'pm-shop-now-btn',
      name: 'Shop Now Brutalist CTA',
      keywords: ['shop', 'cta', 'button', 'ecommerce', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 60"><rect x="10" y="12" width="144" height="42" rx="8" fill="#18181b"/><rect x="4" y="6" width="144" height="42" rx="8" fill="#c4f135" stroke="#18181b" stroke-width="3"/><text x="76" y="34" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#18181b">SHOP NOW</text></svg>`,
    },
    {
      id: 'pm-sold-out-stamp',
      name: 'SOLD OUT Grungy Stamp',
      keywords: ['sold out', 'stamp', 'drop', 'ecommerce', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64"><g transform="rotate(-6 80 32)"><rect x="8" y="10" width="144" height="44" rx="6" fill="none" stroke="#ef4444" stroke-width="4.5"/><text x="80" y="39" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="20" fill="#ef4444">SOLD OUT</text></g></svg>`,
    },
    {
      id: 'pm-arrow-burst',
      name: 'Curved Callout Arrow',
      keywords: ['arrow', 'callout', 'pointer', 'cta', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M16 74 C24 28 66 20 100 32" fill="none" stroke="#facc15" stroke-width="8" stroke-linecap="round"/><polygon points="112,36 86,16 90,48" fill="#facc15"/></svg>`,
    },
    {
      id: 'pm-trophy-best',
      name: '#1 Best Seller Ribbon',
      keywords: ['best', 'seller', 'award', 'number 1', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><polygon points="34,76 22,114 42,102 50,114 50,76" fill="#2563eb"/><polygon points="66,76 78,114 58,102 50,114 50,76" fill="#1d4ed8"/><circle cx="50" cy="46" r="36" fill="#facc15" stroke="#18181b" stroke-width="3.5"/><text x="50" y="55" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="26" fill="#18181b">#1</text></svg>`,
    },
    {
      id: 'pm-percent-sticker',
      name: 'Bold Percent Sticker',
      keywords: ['percent', 'discount', 'sale', 'promo', 'sticker'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="20" fill="#a855f7" stroke="#ffffff" stroke-width="3.5"/><circle cx="34" cy="34" r="10" fill="none" stroke="#facc15" stroke-width="6"/><circle cx="66" cy="66" r="10" fill="none" stroke="#facc15" stroke-width="6"/><line x1="72" y1="28" x2="28" y2="72" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'pm-countdown-pill',
      name: '24H Drop Timer Pill',
      keywords: ['24h', 'timer', 'countdown', 'urgent', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 56"><rect x="6" y="8" width="128" height="40" rx="20" fill="#18181b" stroke="#f43f5e" stroke-width="3.5"/><circle cx="32" cy="28" r="11" fill="none" stroke="#f43f5e" stroke-width="3"/><polyline points="32,21 32,28 38,31" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/><text x="86" y="35" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="18" fill="#ffffff">24H ONLY</text></svg>`,
    },
    {
      id: 'pm-gift-tag-icon',
      name: 'Free Gift Bonus Sticker',
      keywords: ['gift', 'bonus', 'free', 'box', 'promo'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="16" y="40" width="68" height="48" rx="6" fill="#f43f5e" stroke="#18181b" stroke-width="3"/><rect x="12" y="28" width="76" height="16" rx="4" fill="#fb7185" stroke="#18181b" stroke-width="3"/><rect x="44" y="28" width="12" height="60" fill="#facc15"/><path d="M50 28 C34 10 22 18 30 28 Z M50 28 C66 10 78 18 70 28 Z" fill="#facc15" stroke="#18181b" stroke-width="2.5"/></svg>`,
    },
    {
      id: 'pm-top-pick-flag',
      name: 'TOP PICK Corner Ribbon',
      keywords: ['top pick', 'featured', 'flag', 'promo', 'ecommerce'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 52"><polygon points="6,8 144,8 132,26 144,44 6,44" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/><text x="72" y="32" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#ffffff">TOP PICK</text></svg>`,
    },
  ],

  // =========================================================================
  // 3. LIQUID CHROME & Y2K (+20 -> 32 assets)
  // =========================================================================
  'chrome-y2k': [
    {
      id: 'cy-chrome-heart',
      name: 'Liquid Mercury Heart',
      keywords: ['chrome', 'heart', 'mercury', 'y2k', 'silver', 'metallic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_cy_1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#a1a1aa"/><stop offset="0.52" stop-color="#18181b"/><stop offset="0.75" stop-color="#f4f4f5"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><path d="M50 86 C20 66 10 46 16 30 C22 14 38 14 50 28 C62 14 78 14 84 30 C90 46 80 66 50 86 Z" fill="url(#w2b_cy_1)" stroke="#ffffff" stroke-width="1.6"/></svg>`,
    },
    {
      id: 'cy-mercury-butterfly',
      name: 'Y2K Chrome Butterfly',
      keywords: ['chrome', 'butterfly', 'y2k', 'metallic', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><defs><linearGradient id="w2b_cy_2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#71717a"/><stop offset="0.55" stop-color="#18181b"/><stop offset="0.8" stop-color="#e4e4e7"/><stop offset="1" stop-color="#3f3f46"/></linearGradient></defs><path d="M60 44 C46 12 10 10 12 42 C14 60 36 56 54 54 C30 62 18 86 38 90 C52 92 58 72 60 60 C62 72 68 92 82 90 C102 86 90 62 66 54 C84 56 106 60 108 42 C110 10 74 12 60 44 Z" fill="url(#w2b_cy_2)" stroke="#ffffff" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'cy-chrome-ring-orbit',
      name: 'Mercury Orbital Ring',
      keywords: ['chrome', 'orbit', 'ring', 'planet', 'y2k', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><defs><linearGradient id="w2b_cy_3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#52525b"/><stop offset="0.7" stop-color="#f4f4f5"/><stop offset="1" stop-color="#27272a"/></linearGradient></defs><ellipse cx="70" cy="40" rx="60" ry="18" transform="rotate(-14 70 40)" fill="none" stroke="url(#w2b_cy_3)" stroke-width="7"/><circle cx="70" cy="40" r="14" fill="url(#w2b_cy_3)"/></svg>`,
    },
    {
      id: 'cy-chrome-tribalsigil',
      name: 'Chrome Tribal Crest',
      keywords: ['chrome', 'tribal', 'sigil', 'y2k', 'cyber', 'metal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><defs><linearGradient id="w2b_cy_4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.75" stop-color="#e4e4e7"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><path d="M70 10 L80 34 L132 18 L94 42 L126 62 L78 50 L70 72 L62 50 L14 62 L46 42 L8 18 L60 34 Z" fill="url(#w2b_cy_4)" stroke="#ffffff" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'cy-chrome-blob',
      name: 'Liquid Mercury Droplet',
      keywords: ['chrome', 'mercury', 'liquid', 'blob', '3d', 'metal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><defs><radialGradient id="w2b_cy_5" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#d4d4d8"/><stop offset="0.6" stop-color="#27272a"/><stop offset="0.85" stop-color="#a1a1aa"/><stop offset="1" stop-color="#09090b"/></radialGradient></defs><path d="M24 26 C42 8 88 8 104 28 C118 46 106 80 78 82 C54 84 48 64 32 72 C14 82 4 60 12 40 C16 32 18 30 24 26 Z" fill="url(#w2b_cy_5)" stroke="#ffffff" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'cy-chrome-infinity',
      name: 'Metallic Infinity Loop',
      keywords: ['chrome', 'infinity', 'loop', 'y2k', 'metallic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70"><defs><linearGradient id="w2b_cy_6" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.75" stop-color="#fafafa"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><path d="M36 16 C14 16 14 54 36 54 C54 54 86 16 104 16 C126 16 126 54 104 54 C86 54 54 16 36 16 Z" fill="none" stroke="url(#w2b_cy_6)" stroke-width="10"/></svg>`,
    },
    {
      id: 'cy-chrome-chain-link',
      name: 'Heavy Chrome Chain Link',
      keywords: ['chrome', 'chain', 'link', 'streetwear', 'silver', 'metal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70"><defs><linearGradient id="w2b_cy_7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.75" stop-color="#e4e4e7"/><stop offset="1" stop-color="#3f3f46"/></linearGradient></defs><rect x="10" y="16" width="66" height="38" rx="19" fill="none" stroke="url(#w2b_cy_7)" stroke-width="9"/><rect x="64" y="16" width="66" height="38" rx="19" fill="none" stroke="url(#w2b_cy_7)" stroke-width="9"/></svg>`,
    },
    {
      id: 'cy-gothic-chrome-cross',
      name: 'Gothic Chrome Cross',
      keywords: ['chrome', 'cross', 'gothic', 'y2k', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><defs><linearGradient id="w2b_cy_8" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#52525b"/><stop offset="0.65" stop-color="#18181b"/><stop offset="0.85" stop-color="#f4f4f5"/><stop offset="1" stop-color="#3f3f46"/></linearGradient></defs><path d="M50 6 L58 38 L88 46 L58 54 L50 114 L42 54 L12 46 L42 38 Z" fill="url(#w2b_cy_8)" stroke="#ffffff" stroke-width="1.4"/></svg>`,
    },
    {
      id: 'cy-chrome-crescent',
      name: 'Liquid Chrome Crescent',
      keywords: ['chrome', 'crescent', 'moon', 'y2k', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_cy_9" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.42" stop-color="#27272a"/><stop offset="0.74" stop-color="#e4e4e7"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><path d="M62 10 A40 40 0 1 0 90 72 A30 30 0 1 1 62 10 Z" fill="url(#w2b_cy_9)" stroke="#ffffff" stroke-width="1.4"/></svg>`,
    },
    {
      id: 'cy-chrome-flame',
      name: 'Chrome Cyber Flame',
      keywords: ['chrome', 'flame', 'fire', 'y2k', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><linearGradient id="w2b_cy_10" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#3f3f46"/><stop offset="0.72" stop-color="#f4f4f5"/><stop offset="1" stop-color="#18181b"/></linearGradient></defs><path d="M54 8 C66 32 88 46 84 74 C80 94 64 102 48 102 C28 102 14 86 16 64 C18 48 30 38 36 24 C38 38 48 34 54 8 Z" fill="url(#w2b_cy_10)" stroke="#ffffff" stroke-width="1.4"/></svg>`,
    },
    {
      id: 'cy-silver-lightning-bolt',
      name: 'Liquid Silver Bolt',
      keywords: ['chrome', 'lightning', 'bolt', 'y2k', 'metal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><linearGradient id="w2b_cy_11" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.75" stop-color="#f4f4f5"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><polygon points="58,6 18,58 46,58 36,104 84,44 52,44" fill="url(#w2b_cy_11)" stroke="#ffffff" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'cy-y2k-metallic-crown',
      name: 'Y2K Chrome Crown',
      keywords: ['chrome', 'crown', 'y2k', 'hiphop', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><defs><linearGradient id="w2b_cy_12" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.75" stop-color="#e4e4e7"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><polygon points="12,68 20,20 46,44 60,10 74,44 100,20 108,68" fill="url(#w2b_cy_12)" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'cy-chrome-spiral',
      name: 'Mercury Hypno Spiral',
      keywords: ['chrome', 'spiral', 'mercury', 'y2k', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_cy_13" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#3f3f46"/><stop offset="0.8" stop-color="#fafafa"/><stop offset="1" stop-color="#18181b"/></linearGradient></defs><path d="M50 50 C50 42 60 42 60 50 C60 62 38 62 38 48 C38 30 68 30 68 52 C68 74 26 74 26 46 C26 18 80 18 80 54 C80 86 14 86 14 44" fill="none" stroke="url(#w2b_cy_13)" stroke-width="6.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'cy-chrome-wings',
      name: 'Chrome Cyber Wings',
      keywords: ['chrome', 'wings', 'angel', 'y2k', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 80"><defs><linearGradient id="w2b_cy_14" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.78" stop-color="#f4f4f5"/><stop offset="1" stop-color="#3f3f46"/></linearGradient></defs><path d="M74 44 C56 14 26 10 6 18 C24 30 40 32 52 38 C32 38 18 44 10 52 C30 56 50 52 68 54 Z M86 44 C104 14 134 10 154 18 C136 30 120 32 108 38 C128 38 142 44 150 52 C130 56 110 52 92 54 Z" fill="url(#w2b_cy_14)" stroke="#ffffff" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'cy-wire-chrome-globe',
      name: 'Chrome Wireframe Globe',
      keywords: ['chrome', 'globe', 'world', 'y2k', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_cy_15" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#52525b"/><stop offset="1" stop-color="#f4f4f5"/></linearGradient></defs><g fill="none" stroke="url(#w2b_cy_15)" stroke-width="3"><circle cx="50" cy="50" r="40"/><ellipse cx="50" cy="50" rx="20" ry="40"/><ellipse cx="50" cy="50" rx="40" ry="16"/><line x1="50" y1="10" x2="50" y2="90"/><line x1="10" y1="50" x2="90" y2="50"/></g></svg>`,
    },
    {
      id: 'cy-chrome-oval-frame',
      name: 'Y2K Chrome Oval Frame',
      keywords: ['chrome', 'frame', 'oval', 'y2k', 'badge'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 84"><defs><linearGradient id="w2b_cy_16" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.75" stop-color="#f4f4f5"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><ellipse cx="75" cy="42" rx="66" ry="32" fill="none" stroke="url(#w2b_cy_16)" stroke-width="7"/><ellipse cx="75" cy="42" rx="56" ry="23" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'cy-chrome-flower',
      name: 'Liquid Silver Flower',
      keywords: ['chrome', 'flower', 'y2k', 'petal', 'metallic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w2b_cy_17" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#52525b"/><stop offset="0.78" stop-color="#e4e4e7"/><stop offset="1" stop-color="#18181b"/></radialGradient></defs><g fill="url(#w2b_cy_17)" stroke="#ffffff" stroke-width="1.2">${[0, 72, 144, 216, 288].map((d) => `<ellipse cx="50" cy="24" rx="14" ry="20" transform="rotate(${d} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="12" fill="#18181b" stroke="#ffffff" stroke-width="2"/></svg>`,
    },
    {
      id: 'cy-chrome-8star',
      name: 'Liquid Chrome 8-Star',
      keywords: ['chrome', 'star', 'sparkle', '8-point', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="w2b_cy_18" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#27272a"/><stop offset="0.75" stop-color="#f4f4f5"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><polygon points="${polyStar(50, 50, 46, 12, 8)}" fill="url(#w2b_cy_18)" stroke="#ffffff" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'cy-chrome-shield',
      name: 'Cyber Chrome Crest Shield',
      keywords: ['chrome', 'shield', 'crest', 'emblem', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 116"><defs><linearGradient id="w2b_cy_19" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.42" stop-color="#27272a"/><stop offset="0.74" stop-color="#f4f4f5"/><stop offset="1" stop-color="#52525b"/></linearGradient></defs><path d="M50 8 L88 22 V58 C88 84 68 100 50 108 C32 100 12 84 12 58 V22 Z" fill="url(#w2b_cy_19)" stroke="#ffffff" stroke-width="1.8"/></svg>`,
    },
    {
      id: 'cy-chrome-sphere-trio',
      name: 'Chrome Ball Bearing Trio',
      keywords: ['chrome', 'spheres', 'balls', '3d', 'metallic', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 80"><defs><radialGradient id="w2b_cy_20" cx="32%" cy="28%" r="72%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#a1a1aa"/><stop offset="0.65" stop-color="#18181b"/><stop offset="0.9" stop-color="#d4d4d8"/><stop offset="1" stop-color="#27272a"/></radialGradient></defs><circle cx="32" cy="46" r="24" fill="url(#w2b_cy_20)"/><circle cx="72" cy="34" r="28" fill="url(#w2b_cy_20)"/><circle cx="106" cy="52" r="18" fill="url(#w2b_cy_20)"/></svg>`,
    },
  ],

  // =========================================================================
  // 4. SWISS GRID & EDITORIAL (+20 -> 32 assets)
  // =========================================================================
  'swiss-editorial': [
    {
      id: 'sw-crop-marks',
      name: 'Editorial Crop Mark Frame',
      keywords: ['swiss', 'crop', 'marks', 'print', 'editorial', 'grid'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><g stroke="#fafafa" stroke-width="2.5"><path d="M18 4 V18 H4 M102 4 V18 H116 M18 96 V82 H4 M102 96 V82 H116"/><rect x="22" y="22" width="76" height="56" fill="none" stroke-opacity="0.35" stroke-width="1.2"/></g></svg>`,
    },
    {
      id: 'sw-cmyk-reg',
      name: 'Print Registration Target',
      keywords: ['swiss', 'cmyk', 'registration', 'print', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="2.5"><circle cx="50" cy="50" r="26"/><circle cx="50" cy="50" r="12"/><line x1="50" y1="4" x2="50" y2="96"/><line x1="4" y1="50" x2="96" y2="50"/></g></svg>`,
    },
    {
      id: 'sw-cmyk-bar',
      name: 'CMYK Color Proof Strip',
      keywords: ['swiss', 'cmyk', 'color', 'bar', 'print', 'prepress'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 36"><rect x="4" y="4" width="38" height="28" fill="#06b6d4"/><rect x="42" y="4" width="38" height="28" fill="#ec4899"/><rect x="80" y="4" width="38" height="28" fill="#facc15"/><rect x="118" y="4" width="38" height="28" fill="#18181b" stroke="#fafafa" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'sw-twelve-col-grid',
      name: '12-Column Swiss Grid',
      keywords: ['swiss', 'grid', 'columns', 'layout', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect x="4" y="4" width="112" height="82" fill="none" stroke="#fafafa" stroke-width="2"/><g stroke="#ef4444" stroke-width="1.2" opacity="0.85"><line x1="32" y1="4" x2="32" y2="86"/><line x1="60" y1="4" x2="60" y2="86"/><line x1="88" y1="4" x2="88" y2="86"/><line x1="4" y1="31" x2="116" y2="31"/><line x1="4" y1="59" x2="116" y2="59"/></g></svg>`,
    },
    {
      id: 'sw-index-arrow',
      name: 'Helvetica Direction Arrow',
      keywords: ['swiss', 'arrow', 'helvetica', 'direction', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M18 18 H82 V82 H68 V42 L24 86 L14 76 L58 32 H18 Z" fill="#ef4444"/></svg>`,
    },
    {
      id: 'sw-issue-badge',
      name: 'Magazine Issue Index Pill',
      keywords: ['swiss', 'issue', 'magazine', 'editorial', 'pill'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 48"><rect x="4" y="4" width="142" height="40" rx="20" fill="none" stroke="#fafafa" stroke-width="2.5"/><text x="75" y="30" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="16" letter-spacing="2" fill="#fafafa">NO. 01 / 2027</text></svg>`,
    },
    {
      id: 'sw-red-cross-emblem',
      name: 'Swiss Plus Emblem',
      keywords: ['swiss', 'cross', 'plus', 'minimal', 'red'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" fill="#ef4444"/><rect x="40" y="24" width="20" height="52" fill="#ffffff"/><rect x="24" y="40" width="52" height="20" fill="#ffffff"/></svg>`,
    },
    {
      id: 'sw-ruler-scale',
      name: 'Metric Editorial Ruler',
      keywords: ['swiss', 'ruler', 'scale', 'measure', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 36"><line x1="4" y1="30" x2="156" y2="30" stroke="#fafafa" stroke-width="2"/><g stroke="#fafafa" stroke-width="1.8">${Array.from({ length: 17 }, (_, i) => `<line x1="${8 + i * 9}" y1="30" x2="${8 + i * 9}" y2="${i % 4 === 0 ? 8 : 18}"/>`).join('')}</g></svg>`,
    },
    {
      id: 'sw-diagonal-stripes',
      name: 'Swiss Poster Slash Block',
      keywords: ['swiss', 'stripes', 'diagonal', 'poster', 'graphic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#fafafa" stroke-width="7"><line x1="8" y1="40" x2="40" y2="8"/><line x1="8" y1="68" x2="68" y2="8"/><line x1="8" y1="92" x2="92" y2="8"/><line x1="32" y1="92" x2="92" y2="32"/><line x1="60" y1="92" x2="92" y2="60"/></g></svg>`,
    },
    {
      id: 'sw-footnote-asterisk',
      name: 'Editorial Bold Asterisk',
      keywords: ['swiss', 'asterisk', 'footnote', 'typography', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#ef4444" stroke-width="11" stroke-linecap="butt"><line x1="50" y1="10" x2="50" y2="90"/><line x1="15" y1="30" x2="85" y2="70"/><line x1="85" y1="30" x2="15" y2="70"/></g></svg>`,
    },
    {
      id: 'sw-index-circle-01',
      name: 'Circled Chapter Number 01',
      keywords: ['swiss', 'number', 'chapter', '01', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#fafafa" stroke-width="3.5"/><text x="50" y="61" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="34" fill="#fafafa">01</text></svg>`,
    },
    {
      id: 'sw-table-header',
      name: 'Editorial Spec Table Header',
      keywords: ['swiss', 'table', 'spec', 'editorial', 'layout'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 56"><line x1="4" y1="8" x2="156" y2="8" stroke="#fafafa" stroke-width="3"/><line x1="4" y1="30" x2="156" y2="30" stroke="#fafafa" stroke-width="1.2"/><line x1="4" y1="50" x2="156" y2="50" stroke="#fafafa" stroke-width="1.2"/><line x1="54" y1="8" x2="54" y2="50" stroke="#fafafa" stroke-width="1.2"/><line x1="108" y1="8" x2="108" y2="50" stroke="#fafafa" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'sw-dot-divider',
      name: 'Minimalist Dot Rule',
      keywords: ['swiss', 'divider', 'dots', 'rule', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 24"><line x1="6" y1="12" x2="154" y2="12" stroke="#fafafa" stroke-width="1.5"/><circle cx="10" cy="12" r="4" fill="#ef4444"/><circle cx="80" cy="12" r="4" fill="#fafafa"/><circle cx="150" cy="12" r="4" fill="#ef4444"/></svg>`,
    },
    {
      id: 'sw-bracket-frame',
      name: 'Typography Square Brackets',
      keywords: ['swiss', 'brackets', 'frame', 'editorial', 'quote'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 80"><path d="M30 8 H10 V72 H30 M120 8 H140 V72 H120" fill="none" stroke="#fafafa" stroke-width="5"/></svg>`,
    },
    {
      id: 'sw-editorial-quote',
      name: 'Oversized Pull-Quote Mark',
      keywords: ['swiss', 'quote', 'typography', 'magazine', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><path d="M12 44 C12 22 24 12 42 10 V24 C32 26 28 32 28 42 H44 V70 H12 Z M56 44 C56 22 68 12 86 10 V24 C76 26 72 32 72 42 H88 V70 H56 Z" fill="#ef4444"/></svg>`,
    },
    {
      id: 'sw-swiss-spiral-grid',
      name: 'Golden Ratio Editorial Grid',
      keywords: ['swiss', 'golden', 'ratio', 'fibonacci', 'layout'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90"><g fill="none" stroke="#fafafa" stroke-width="2"><rect x="6" y="6" width="128" height="78"/><line x1="84" y1="6" x2="84" y2="84"/><line x1="84" y1="54" x2="134" y2="54"/><line x1="104" y1="54" x2="104" y2="84"/><path d="M6 84 A78 78 0 0 1 84 6 A48 48 0 0 1 134 54 A30 30 0 0 1 104 84" stroke="#ef4444" stroke-width="2.5"/></g></svg>`,
    },
    {
      id: 'sw-chevron-progress',
      name: 'Swiss Step Indicator',
      keywords: ['swiss', 'steps', 'chevron', 'editorial', 'deck'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 40"><polygon points="6,6 42,6 54,20 42,34 6,34 18,20" fill="#ef4444"/><polygon points="52,6 88,6 100,20 88,34 52,34 64,20" fill="#fafafa"/><polygon points="98,6 134,6 146,20 134,34 98,34 110,20" fill="none" stroke="#fafafa" stroke-width="2.5"/></svg>`,
    },
    {
      id: 'sw-vertical-bars',
      name: 'Kinetic Poster Bars',
      keywords: ['swiss', 'bars', 'kinetic', 'poster', 'graphic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa"><rect x="10" y="10" width="8" height="80"/><rect x="24" y="10" width="12" height="80"/><rect x="42" y="10" width="16" height="80"/><rect x="64" y="10" width="26" height="80" fill="#ef4444"/></g></svg>`,
    },
    {
      id: 'sw-paragraph-pilcrow',
      name: 'Editorial Pilcrow Sign',
      keywords: ['swiss', 'pilcrow', 'typography', 'editorial', 'symbol'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M44 12 H76 V22 H68 V88 H58 V22 H50 V88 H40 V54 C24 54 16 44 16 33 C16 20 26 12 44 12 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'sw-archive-stamp',
      name: 'ARCHIVE Grid Box',
      keywords: ['swiss', 'archive', 'label', 'editorial', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 52"><rect x="4" y="4" width="142" height="44" fill="none" stroke="#fafafa" stroke-width="2.5"/><rect x="4" y="4" width="38" height="44" fill="#ef4444"/><text x="95" y="33" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="18" letter-spacing="2" fill="#fafafa">ARCHIVE</text></svg>`,
    },
  ],

  // =========================================================================
  // 5. STREETWEAR & GARMENT TAGS (+20 -> 32 assets)
  // =========================================================================
  'streetwear-stamps': [
    {
      id: 'st-wash-care-row',
      name: 'Garment Wash Care Icons',
      keywords: ['streetwear', 'garment', 'wash', 'care', 'tag', 'label'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><g fill="none" stroke="#fafafa" stroke-width="2.4" stroke-linejoin="round"><path d="M8 16 L12 34 H36 L40 16 M10 20 Q24 25 38 20"/><polygon points="56,34 72,10 88,34"/><line x1="60" y1="12" x2="84" y2="34"/><line x1="84" y1="12" x2="60" y2="34"/><rect x="100" y="12" width="22" height="22"/><circle cx="111" cy="23" r="7"/><path d="M134 32 H154 L150 20 H138 L134 32 Z M140 20 V15 H150"/></g></svg>`,
    },
    {
      id: 'st-420gsm-badge',
      name: '420GSM Heavyweight Badge',
      keywords: ['streetwear', 'heavyweight', 'gsm', 'hoodie', 'tee', 'tag'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 56"><rect x="4" y="4" width="142" height="48" fill="none" stroke="#fafafa" stroke-width="3"/><rect x="10" y="10" width="130" height="36" fill="#fafafa"/><text x="75" y="35" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="18" fill="#09090b">420 GSM</text></svg>`,
    },
    {
      id: 'st-barbed-wire-strip',
      name: 'Streetwear Barbed Wire Strip',
      keywords: ['streetwear', 'barbed', 'wire', 'punk', 'grunge', 'border'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><line x1="4" y1="22" x2="156" y2="22" stroke="#fafafa" stroke-width="3"/><g stroke="#fafafa" stroke-width="2.5">${[32, 80, 128].map((x) => `<path d="M${x - 10} 10 L${x + 10} 34 M${x + 10} 10 L${x - 10} 34"/>`).join('')}</g></svg>`,
    },
    {
      id: 'st-shipping-barcode',
      name: 'Drop Manifest Barcode Tag',
      keywords: ['streetwear', 'barcode', 'manifest', 'tag', 'shipping'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 76"><rect x="4" y="4" width="132" height="68" fill="#fafafa"/><g fill="#09090b"><rect x="14" y="12" width="4" height="40"/><rect x="22" y="12" width="2" height="40"/><rect x="28" y="12" width="8" height="40"/><rect x="40" y="12" width="3" height="40"/><rect x="47" y="12" width="6" height="40"/><rect x="58" y="12" width="2" height="40"/><rect x="64" y="12" width="9" height="40"/><rect x="78" y="12" width="3" height="40"/><rect x="86" y="12" width="6" height="40"/><rect x="96" y="12" width="2" height="40"/><rect x="103" y="12" width="8" height="40"/><rect x="116" y="12" width="5" height="40"/></g><text x="70" y="64" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#09090b">DROP-2027-001</text></svg>`,
    },
    {
      id: 'st-size-spec-xl',
      name: 'Garment Size Spec Block',
      keywords: ['streetwear', 'size', 'xl', 'garment', 'tag', 'apparel'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" fill="none" stroke="#fafafa" stroke-width="3.5"/><line x1="8" y1="34" x2="92" y2="34" stroke="#fafafa" stroke-width="2.5"/><text x="50" y="26" text-anchor="middle" font-family="monospace" font-weight="700" font-size="12" fill="#fafafa">SIZE SPEC</text><text x="50" y="76" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="38" fill="#c4f135">XL</text></svg>`,
    },
    {
      id: 'st-worldwide-archive-stamp',
      name: 'WORLDWIDE Drop Stamp',
      keywords: ['streetwear', 'worldwide', 'globe', 'stamp', 'merch'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><circle cx="55" cy="55" r="46" fill="none" stroke="#fafafa" stroke-width="3"/><circle cx="55" cy="55" r="28" fill="none" stroke="#fafafa" stroke-width="2"/><ellipse cx="55" cy="55" rx="14" ry="28" fill="none" stroke="#fafafa" stroke-width="1.8"/><line x1="27" y1="55" x2="83" y2="55" stroke="#fafafa" stroke-width="1.8"/><text x="55" y="21" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="9" letter-spacing="1.5" fill="#fafafa">WORLDWIDE</text><text x="55" y="96" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="9" letter-spacing="1.5" fill="#fafafa">ARCHIVE</text></svg>`,
    },
    {
      id: 'st-caution-stripe-box',
      name: 'Industrial Caution Box',
      keywords: ['streetwear', 'industrial', 'caution', 'off-white', 'stripe'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 48"><defs><pattern id="w2b_st_1" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="20" height="20" fill="#fafafa"/><rect width="10" height="20" fill="#09090b"/></pattern></defs><rect x="4" y="4" width="142" height="40" fill="url(#w2b_st_1)" stroke="#fafafa" stroke-width="2"/></svg>`,
    },
    {
      id: 'st-woven-neck-label',
      name: 'Woven Neck Tag Patch',
      keywords: ['streetwear', 'woven', 'label', 'neck', 'patch', 'merch'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><rect x="8" y="8" width="124" height="64" fill="#18181b" stroke="#fafafa" stroke-width="2.5"/><rect x="14" y="14" width="112" height="52" fill="none" stroke="#fafafa" stroke-width="1.2" stroke-dasharray="4 3"/><text x="70" y="39" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" letter-spacing="2" fill="#fafafa">STUDIO</text><text x="70" y="55" text-anchor="middle" font-family="monospace" font-size="9" letter-spacing="1" fill="#a1a1aa">EST. 2027</text></svg>`,
    },
    {
      id: 'st-racing-check-flag',
      name: 'Streetwear Racing Checkers',
      keywords: ['streetwear', 'racing', 'checkered', 'flag', 'moto'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60"><g fill="#fafafa"><rect x="6" y="6" width="16" height="16"/><rect x="38" y="6" width="16" height="16"/><rect x="70" y="6" width="16" height="16"/><rect x="102" y="6" width="16" height="16"/><rect x="22" y="22" width="16" height="16"/><rect x="54" y="22" width="16" height="16"/><rect x="86" y="22" width="16" height="16"/><rect x="118" y="22" width="16" height="16"/><rect x="6" y="38" width="16" height="16"/><rect x="38" y="38" width="16" height="16"/><rect x="70" y="38" width="16" height="16"/><rect x="102" y="38" width="16" height="16"/></g></svg>`,
    },
    {
      id: 'st-recycle-loop',
      name: 'Eco Garment Recycle Emblem',
      keywords: ['streetwear', 'recycle', 'eco', 'cotton', 'label'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M36 22 L50 10 L64 22"/><path d="M50 14 A36 36 0 0 1 82 68"/><path d="M84 54 L82 70 L66 68"/><path d="M76 74 A36 36 0 0 1 18 68"/><path d="M26 78 L16 66 L28 56"/><path d="M18 58 A36 36 0 0 1 40 16"/></g></svg>`,
    },
    {
      id: 'st-hang-tag-blank',
      name: 'Apparel Hang Tag Card',
      keywords: ['streetwear', 'hangtag', 'tag', 'apparel', 'retail'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 140"><polygon points="24,10 66,10 80,28 80,130 10,130 10,28" fill="none" stroke="#fafafa" stroke-width="3.5"/><circle cx="45" cy="28" r="6" fill="none" stroke="#fafafa" stroke-width="2.5"/><line x1="20" y1="54" x2="70" y2="54" stroke="#fafafa" stroke-width="2"/><line x1="20" y1="70" x2="58" y2="70" stroke="#a1a1aa" stroke-width="2"/><rect x="20" y="96" width="50" height="22" fill="#fafafa"/></svg>`,
    },
    {
      id: 'st-crosshair-arrows',
      name: 'Industrial 4-Way Arrows',
      keywords: ['streetwear', 'arrows', 'industrial', 'cross', 'graphic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa"><polygon points="14,14 42,14 42,24 31,24 50,43 69,24 58,24 58,14 86,14 86,42 76,42 76,31 57,50 76,69 76,58 86,58 86,86 58,86 58,76 69,76 50,57 31,76 42,76 42,86 14,86 14,58 24,58 24,69 43,50 24,31 24,42 14,42"/></g></svg>`,
    },
    {
      id: 'st-100-cotton-stamp',
      name: '100% Cotton Spec Seal',
      keywords: ['streetwear', 'cotton', 'garment', 'seal', 'merch'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#fafafa" stroke-width="3"/><circle cx="50" cy="50" r="36" fill="none" stroke="#fafafa" stroke-width="1.2"/><text x="50" y="48" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="22" fill="#fafafa">100%</text><text x="50" y="66" text-anchor="middle" font-family="monospace" font-weight="700" font-size="11" fill="#c4f135">COTTON</text></svg>`,
    },
    {
      id: 'st-drop-serial-plate',
      name: 'Numbered Edition Plate',
      keywords: ['streetwear', 'serial', 'edition', 'plate', 'drop'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 52"><rect x="4" y="4" width="152" height="44" rx="4" fill="none" stroke="#fafafa" stroke-width="2.5"/><text x="80" y="24" text-anchor="middle" font-family="monospace" font-size="10" fill="#a1a1aa">LIMITED ARCHIVE RUN</text><text x="80" y="40" text-anchor="middle" font-family="monospace" font-weight="900" font-size="15" fill="#fafafa">001 / 500 PCS</text></svg>`,
    },
    {
      id: 'st-flames-strip',
      name: 'Tribal Flame Sleeve Border',
      keywords: ['streetwear', 'flames', 'sleeve', 'border', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 60"><path d="M4 54 C10 26 24 14 28 6 C26 24 38 30 44 12 C48 28 62 34 68 8 C72 28 84 32 92 14 C96 30 110 34 118 8 C122 28 136 32 144 14 C148 30 154 40 156 54 Z" fill="#f97316"/></svg>`,
    },
    {
      id: 'st-zip-tie-tag',
      name: 'Streetwear Zip-Tie Tag',
      keywords: ['streetwear', 'ziptie', 'sneaker', 'tag', 'hype'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><circle cx="32" cy="40" r="24" fill="none" stroke="#ef4444" stroke-width="7"/><rect x="50" y="30" width="80" height="20" rx="4" fill="#ef4444"/><rect x="60" y="36" width="60" height="8" fill="#ffffff"/></svg>`,
    },
    {
      id: 'st-authentic-holo-seal',
      name: 'Authentic Security Seal',
      keywords: ['streetwear', 'authentic', 'security', 'seal', 'tag'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><defs><linearGradient id="w2b_st_2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#f472b6"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><rect x="6" y="6" width="108" height="58" rx="8" fill="url(#w2b_st_2)" stroke="#ffffff" stroke-width="2"/><text x="60" y="34" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="13" fill="#09090b">AUTHENTIC</text><text x="60" y="50" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#09090b">VERIFIED</text></svg>`,
    },
    {
      id: 'st-lightning-crest',
      name: 'Oversized Bolt Patch',
      keywords: ['streetwear', 'bolt', 'patch', 'embroidery', 'tee'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#18181b" stroke="#c4f135" stroke-width="4" stroke-dasharray="6 3"/><polygon points="56,16 26,54 48,54 40,86 74,46 52,46" fill="#c4f135"/></svg>`,
    },
    {
      id: 'st-parental-style-box',
      name: 'Streetwear Advisory Box',
      keywords: ['streetwear', 'advisory', 'album', 'label', 'box'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><rect x="4" y="4" width="132" height="72" fill="#09090b" stroke="#fafafa" stroke-width="3"/><rect x="10" y="10" width="120" height="16" fill="#fafafa"/><text x="70" y="22" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="10" fill="#09090b">STUDIO EDITION</text><text x="70" y="54" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="22" fill="#fafafa">ORIGINAL</text></svg>`,
    },
    {
      id: 'st-coord-stamp',
      name: 'GPS Coordinates Spec Line',
      keywords: ['streetwear', 'coordinates', 'gps', 'spec', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40"><rect x="4" y="4" width="152" height="32" fill="none" stroke="#fafafa" stroke-width="2"/><text x="80" y="24" text-anchor="middle" font-family="monospace" font-weight="700" font-size="11" fill="#fafafa">6.5244 N / 3.3792 E</text></svg>`,
    },
  ],

  // =========================================================================
  // 6. SAAS & SOCIAL UI WIDGETS (+20 -> 32 assets)
  // =========================================================================
  'ui-saas-cards': [
    {
      id: 'ui-notif-toast',
      name: 'Glass Notification Toast',
      keywords: ['ui', 'saas', 'notification', 'toast', 'card', 'glass'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 64"><rect x="4" y="4" width="172" height="56" rx="14" fill="#18181b" stroke="#3f3f46" stroke-width="2"/><circle cx="32" cy="32" r="14" fill="#22c55e"/><polyline points="25,32 30,37 39,27" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="56" y="20" width="84" height="8" rx="4" fill="#fafafa"/><rect x="56" y="36" width="102" height="6" rx="3" fill="#71717a"/></svg>`,
    },
    {
      id: 'ui-kpi-revenue-card',
      name: 'SaaS Growth Metric Card',
      keywords: ['ui', 'saas', 'kpi', 'revenue', 'chart', 'dashboard'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect x="4" y="4" width="152" height="92" rx="14" fill="#0f172a" stroke="#334155" stroke-width="2"/><text x="18" y="28" font-family="sans-serif" font-size="10" fill="#94a3b8">MONTHLY GROWTH</text><text x="18" y="54" font-family="sans-serif" font-weight="900" font-size="22" fill="#ffffff">+148%</text><polyline points="18,82 48,74 78,78 110,60 142,46" fill="none" stroke="#22c55e" stroke-width="3.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'ui-audio-player',
      name: 'Voice Note Waveform Pill',
      keywords: ['ui', 'audio', 'voice', 'waveform', 'social', 'podcast'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 56"><rect x="4" y="4" width="172" height="48" rx="24" fill="#18181b" stroke="#3f3f46" stroke-width="2"/><circle cx="28" cy="28" r="14" fill="#3b82f6"/><polygon points="25,22 25,34 35,28" fill="#ffffff"/><g fill="#fafafa">${[
        56, 66, 76, 86, 96, 106, 116, 126, 136, 146,
      ]
        .map((x, i) => {
          const h = [10, 22, 16, 28, 14, 24, 18, 26, 12, 18][i];
          return `<rect x="${x}" y="${28 - h / 2}" width="4" height="${h}" rx="2"/>`;
        })
        .join('')}</g></svg>`,
    },
    {
      id: 'ui-chat-bubble-sent',
      name: 'iOS Blue Chat Bubble',
      keywords: ['ui', 'chat', 'message', 'bubble', 'social', 'imessage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 66"><path d="M22 10 H134 A16 16 0 0 1 150 26 V38 A16 16 0 0 1 134 54 H126 L142 62 L116 54 H22 A16 16 0 0 1 6 38 V26 A16 16 0 0 1 22 10 Z" fill="#3b82f6"/><rect x="24" y="24" width="96" height="6" rx="3" fill="#ffffff"/><rect x="24" y="36" width="66" height="6" rx="3" fill="#bfdbfe"/></svg>`,
    },
    {
      id: 'ui-search-bar',
      name: 'Spotlight Search Bar',
      keywords: ['ui', 'search', 'bar', 'saas', 'input', 'spotlight'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 52"><rect x="4" y="6" width="172" height="40" rx="20" fill="#18181b" stroke="#52525b" stroke-width="2"/><circle cx="28" cy="24" r="8" fill="none" stroke="#a1a1aa" stroke-width="2.5"/><line x1="34" y1="30" x2="40" y2="36" stroke="#a1a1aa" stroke-width="2.5" stroke-linecap="round"/><rect x="48" y="22" width="76" height="7" rx="3.5" fill="#52525b"/><rect x="136" y="16" width="28" height="20" rx="6" fill="#27272a"/><text x="150" y="30" text-anchor="middle" font-family="monospace" font-size="10" fill="#a1a1aa">K</text></svg>`,
    },
    {
      id: 'ui-toggle-switch',
      name: 'Active Pro Toggle Switch',
      keywords: ['ui', 'toggle', 'switch', 'saas', 'control'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 64"><rect x="6" y="8" width="108" height="48" rx="24" fill="#22c55e"/><circle cx="88" cy="32" r="19" fill="#ffffff"/></svg>`,
    },
    {
      id: 'ui-team-avatar-pill',
      name: 'Team Avatar Stack Pill',
      keywords: ['ui', 'avatars', 'users', 'team', 'social', 'proof'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 56"><rect x="4" y="4" width="152" height="48" rx="24" fill="#18181b" stroke="#3f3f46" stroke-width="2"/><circle cx="30" cy="28" r="14" fill="#f472b6" stroke="#18181b" stroke-width="2.5"/><circle cx="52" cy="28" r="14" fill="#38bdf8" stroke="#18181b" stroke-width="2.5"/><circle cx="74" cy="28" r="14" fill="#facc15" stroke="#18181b" stroke-width="2.5"/><text x="118" y="33" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="13" fill="#fafafa">+2.4K</text></svg>`,
    },
    {
      id: 'ui-like-counter',
      name: 'Social Like & Heart Pill',
      keywords: ['ui', 'like', 'heart', 'social', 'engagement', 'instagram'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 56"><rect x="4" y="4" width="132" height="48" rx="24" fill="#18181b" stroke="#f43f5e" stroke-width="2"/><path d="M34 40 C22 32 18 25 20 20 C22 15 28 15 34 21 C40 15 46 15 48 20 C50 25 46 32 34 40 Z" fill="#f43f5e"/><text x="88" y="35" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="18" fill="#ffffff">12.8K</text></svg>`,
    },
    {
      id: 'ui-code-terminal',
      name: 'Mini Developer Terminal',
      keywords: ['ui', 'terminal', 'code', 'dev', 'saas', 'window'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect x="4" y="4" width="152" height="92" rx="10" fill="#09090b" stroke="#3f3f46" stroke-width="2"/><circle cx="18" cy="18" r="4" fill="#ef4444"/><circle cx="30" cy="18" r="4" fill="#facc15"/><circle cx="42" cy="18" r="4" fill="#22c55e"/><line x1="4" y1="30" x2="156" y2="30" stroke="#27272a" stroke-width="1.5"/><text x="16" y="52" font-family="monospace" font-size="11" fill="#22c55e">$ deploy --prod</text><rect x="16" y="64" width="96" height="6" rx="3" fill="#38bdf8"/><rect x="16" y="76" width="64" height="6" rx="3" fill="#71717a"/></svg>`,
    },
    {
      id: 'ui-progress-ring',
      name: '98% Score Progress Ring',
      keywords: ['ui', 'progress', 'ring', 'score', 'saas', 'analytics'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#18181b"/><circle cx="50" cy="50" r="32" fill="none" stroke="#27272a" stroke-width="8"/><circle cx="50" cy="50" r="32" fill="none" stroke="#22c55e" stroke-width="8" stroke-dasharray="186 201" stroke-linecap="round" transform="rotate(-90 50 50)"/><text x="50" y="56" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="18" fill="#ffffff">98%</text></svg>`,
    },
    {
      id: 'ui-pricing-tier',
      name: 'Pro Pricing Card Mock',
      keywords: ['ui', 'pricing', 'card', 'saas', 'pro'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 150"><rect x="4" y="4" width="122" height="142" rx="14" fill="#18181b" stroke="#6366f1" stroke-width="2.5"/><rect x="16" y="16" width="46" height="18" rx="9" fill="#6366f1"/><text x="39" y="29" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="10" fill="#ffffff">PRO</text><text x="16" y="62" font-family="sans-serif" font-weight="900" font-size="26" fill="#ffffff">$19</text><rect x="16" y="78" width="90" height="6" rx="3" fill="#52525b"/><rect x="16" y="92" width="76" height="6" rx="3" fill="#52525b"/><rect x="16" y="114" width="98" height="22" rx="8" fill="#fafafa"/></svg>`,
    },
    {
      id: 'ui-verified-handle',
      name: 'Creator Handle Pill',
      keywords: ['ui', 'creator', 'handle', 'verified', 'social'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 52"><rect x="4" y="4" width="162" height="44" rx="22" fill="#18181b" stroke="#3f3f46" stroke-width="2"/><circle cx="28" cy="26" r="14" fill="#c084fc"/><rect x="50" y="18" width="72" height="7" rx="3.5" fill="#fafafa"/><rect x="50" y="30" width="48" height="5" rx="2.5" fill="#71717a"/><circle cx="144" cy="26" r="10" fill="#38bdf8"/><polyline points="139,26 143,30 149,22" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'ui-poll-widget',
      name: 'Interactive Story Poll Card',
      keywords: ['ui', 'poll', 'story', 'social', 'widget'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 96"><rect x="4" y="4" width="152" height="88" rx="14" fill="#ffffff"/><rect x="4" y="4" width="152" height="32" rx="14" fill="#18181b"/><rect x="16" y="16" width="84" height="7" rx="3.5" fill="#fafafa"/><rect x="16" y="46" width="128" height="16" rx="8" fill="#e4e4e7"/><rect x="16" y="46" width="92" height="16" rx="8" fill="#3b82f6"/><rect x="16" y="68" width="128" height="16" rx="8" fill="#e4e4e7"/><rect x="16" y="68" width="44" height="16" rx="8" fill="#f472b6"/></svg>`,
    },
    {
      id: 'ui-music-now-playing',
      name: 'Now Playing Mini Bar',
      keywords: ['ui', 'music', 'spotify', 'player', 'social', 'widget'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 64"><rect x="4" y="4" width="172" height="56" rx="14" fill="#18181b" stroke="#27272a" stroke-width="2"/><rect x="14" y="14" width="36" height="36" rx="8" fill="#f97316"/><rect x="60" y="20" width="76" height="7" rx="3.5" fill="#fafafa"/><rect x="60" y="34" width="52" height="5" rx="2.5" fill="#71717a"/><circle cx="154" cy="32" r="12" fill="#22c55e"/><polygon points="151,27 151,37 160,32" fill="#09090b"/></svg>`,
    },
    {
      id: 'ui-ai-prompt-pill',
      name: 'AI Prompt Sparkle Bar',
      keywords: ['ui', 'ai', 'prompt', 'sparkle', 'saas', 'input'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 52"><defs><linearGradient id="w2b_ui_1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><rect x="4" y="6" width="172" height="40" rx="20" fill="#09090b" stroke="url(#w2b_ui_1)" stroke-width="2.5"/><path d="M26 16 C27 22 29 24 35 25 C29 26 27 28 26 34 C25 28 23 26 17 25 C23 24 25 22 26 16 Z" fill="url(#w2b_ui_1)"/><rect x="44" y="22" width="84" height="7" rx="3.5" fill="#a1a1aa"/><circle cx="154" cy="26" r="12" fill="url(#w2b_ui_1)"/></svg>`,
    },
    {
      id: 'ui-location-pin-pill',
      name: 'Geo Location Tag Pill',
      keywords: ['ui', 'location', 'pin', 'tag', 'social', 'map'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 50"><rect x="4" y="4" width="142" height="42" rx="21" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/><path d="M28 14 C21 14 16 19 16 25 C16 33 28 40 28 40 C28 40 40 33 40 25 C40 19 35 14 28 14 Z" fill="#ef4444"/><circle cx="28" cy="24" r="4" fill="#ffffff"/><rect x="48" y="21" width="80" height="8" rx="4" fill="#18181b"/></svg>`,
    },
    {
      id: 'ui-calendar-badge',
      name: 'Event Date Widget Card',
      keywords: ['ui', 'calendar', 'date', 'event', 'widget', 'saas'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 106"><rect x="6" y="10" width="84" height="90" rx="14" fill="#ffffff"/><path d="M6 24 A14 14 0 0 1 20 10 H76 A14 14 0 0 1 90 24 V36 H6 Z" fill="#ef4444"/><text x="48" y="28" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="11" fill="#ffffff">DEC</text><text x="48" y="80" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="38" fill="#18181b">27</text></svg>`,
    },
    {
      id: 'ui-status-online',
      name: 'System Operational Pill',
      keywords: ['ui', 'status', 'online', 'live', 'saas', 'badge'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><rect x="4" y="4" width="152" height="36" rx="18" fill="#052e16" stroke="#22c55e" stroke-width="2"/><circle cx="24" cy="22" r="6" fill="#22c55e"/><text x="90" y="26" text-anchor="middle" font-family="monospace" font-weight="700" font-size="11" fill="#86efac">ALL SYSTEMS OK</text></svg>`,
    },
    {
      id: 'ui-credit-card-mini',
      name: 'Fintech Glass Card UI',
      keywords: ['ui', 'card', 'fintech', 'payment', 'saas', 'glass'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><defs><linearGradient id="w2b_ui_2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#312e81"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><rect x="4" y="4" width="152" height="92" rx="14" fill="url(#w2b_ui_2)" stroke="#a78bfa" stroke-width="1.5"/><rect x="18" y="24" width="26" height="18" rx="4" fill="#fde047"/><rect x="18" y="64" width="84" height="7" rx="3.5" fill="#e9d5ff"/><circle cx="122" cy="72" r="10" fill="#ef4444" fill-opacity="0.85"/><circle cx="134" cy="72" r="10" fill="#facc15" fill-opacity="0.85"/></svg>`,
    },
    {
      id: 'ui-bar-sparkline',
      name: 'Analytics Mini Bar Card',
      keywords: ['ui', 'analytics', 'bars', 'chart', 'saas', 'dashboard'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 90"><rect x="4" y="4" width="142" height="82" rx="12" fill="#18181b" stroke="#3f3f46" stroke-width="2"/><rect x="20" y="52" width="14" height="22" rx="4" fill="#3f3f46"/><rect x="42" y="40" width="14" height="34" rx="4" fill="#3f3f46"/><rect x="64" y="46" width="14" height="28" rx="4" fill="#3f3f46"/><rect x="86" y="26" width="14" height="48" rx="4" fill="#38bdf8"/><rect x="108" y="18" width="14" height="56" rx="4" fill="#c4f135"/></svg>`,
    },
  ],

  // =========================================================================
  // 7. NEO-TRIBAL & SIGILISM (+20 -> 32 assets)
  // =========================================================================
  'neo-tribal': [
    {
      id: 'nt-sigil-blade-wing',
      name: 'Cybersigil Twin Blade Wings',
      keywords: ['tribal', 'cybersigil', 'wings', 'gothic', 'y2k', 'sharp'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 80"><path d="M80 40 C66 20 34 8 6 14 C32 22 48 30 60 40 C42 42 22 50 12 64 C38 56 60 50 80 46 C100 50 122 56 148 64 C138 50 118 42 100 40 C112 30 128 22 154 14 C126 8 94 20 80 40 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-sigil-spine',
      name: 'Vertical Tribal Spine Sigil',
      keywords: ['tribal', 'spine', 'vertical', 'cybersigil', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 150"><path d="M40 4 L48 34 L70 26 L46 52 L66 64 L45 78 L62 96 L44 106 L40 146 L36 106 L18 96 L35 78 L14 64 L34 52 L10 26 L32 34 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-cyber-thorn-heart',
      name: 'Neo-Tribal Thorn Heart',
      keywords: ['tribal', 'heart', 'thorns', 'gothic', 'cybersigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110"><path d="M60 98 C30 72 10 50 16 28 C22 10 42 14 60 34 C78 14 98 10 104 28 C110 50 90 72 60 98 Z" fill="none" stroke="#fafafa" stroke-width="3.5"/><path d="M8 54 L36 42 L26 66 L60 52 L94 66 L84 42 L112 54" fill="none" stroke="#fafafa" stroke-width="3"/></svg>`,
    },
    {
      id: 'nt-sigil-crown',
      name: 'Razor Cybersigil Crown',
      keywords: ['tribal', 'crown', 'razor', 'cybersigil', 'gothic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><path d="M10 66 Q24 38 18 14 Q42 36 52 46 Q60 22 70 6 Q80 22 88 46 Q98 36 122 14 Q116 38 130 66 Q94 56 70 62 Q46 56 10 66 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-obsidian-star',
      name: 'Spiked Tribal North Star',
      keywords: ['tribal', 'star', 'spiked', 'cybersigil', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 2 L54 38 L82 18 L62 46 L98 50 L62 54 L82 82 L54 62 L50 98 L46 62 L18 82 L38 54 L2 50 L38 46 L18 18 L46 38 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-crescent-sigil-eye',
      name: 'Tribal Crescent Eye',
      keywords: ['tribal', 'eye', 'mystic', 'sigil', 'sharp'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 76"><path d="M6 38 Q75 -6 144 38 Q75 82 6 38 Z" fill="none" stroke="#fafafa" stroke-width="3.5"/><path d="M75 14 L82 38 L75 62 L68 38 Z" fill="#fafafa"/><path d="M22 18 L42 26 M128 18 L108 26 M22 58 L42 50 M128 58 L108 50" stroke="#fafafa" stroke-width="2.5"/></svg>`,
    },
    {
      id: 'nt-sigil-ring',
      name: 'Thorny Cybersigil Halo',
      keywords: ['tribal', 'ring', 'halo', 'thorns', 'cybersigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="32" fill="none" stroke="#fafafa" stroke-width="3"/>${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((d) => `<polygon points="50,6 53,20 47,20" fill="#fafafa" transform="rotate(${d} 50 50)"/>`).join('')}</svg>`,
    },
    {
      id: 'nt-cyber-butterfly',
      name: 'Razor Sigil Moth',
      keywords: ['tribal', 'moth', 'butterfly', 'gothic', 'cybersigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 96"><path d="M75 36 C58 10 24 4 8 24 C22 40 38 42 56 48 C34 54 18 70 30 84 C52 84 66 64 75 56 C84 64 98 84 120 84 C132 70 116 54 94 48 C112 42 128 40 142 24 C126 4 92 10 75 36 Z" fill="none" stroke="#fafafa" stroke-width="3.5"/><line x1="75" y1="16" x2="75" y2="86" stroke="#fafafa" stroke-width="3"/></svg>`,
    },
    {
      id: 'nt-dual-scythe',
      name: 'Symmetric Scythe Sigil',
      keywords: ['tribal', 'scythe', 'blade', 'symmetric', 'gothic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90"><path d="M10 22 C44 8 64 26 70 50 C76 26 96 8 130 22 C102 26 84 44 74 82 H66 C56 44 38 26 10 22 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-tribal-knot',
      name: 'Tribal Sharp Infinity',
      keywords: ['tribal', 'knot', 'infinity', 'sharp', 'sigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 70"><path d="M8 35 L42 10 L75 35 L108 10 L142 35 L108 60 L75 35 L42 60 Z" fill="none" stroke="#fafafa" stroke-width="3.5"/><polygon points="75,18 82,35 75,52 68,35" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-dagger-crest',
      name: 'Cybersigil Dagger Emblem',
      keywords: ['tribal', 'dagger', 'sword', 'gothic', 'sigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 140"><polygon points="40,6 47,94 40,134 33,94" fill="#fafafa"/><path d="M12 88 Q40 100 68 88 Q40 82 12 88 Z" fill="#fafafa"/><circle cx="40" cy="126" r="5" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-crescent-horns',
      name: 'Neo-Tribal Lunar Horns',
      keywords: ['tribal', 'horns', 'moon', 'crescent', 'gothic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M16 14 C10 54 34 82 60 82 C86 82 110 54 104 14 C94 48 78 64 60 64 C42 64 26 48 16 14 Z" fill="#fafafa"/><polygon points="60,16 66,40 60,54 54,40" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-web-corner',
      name: 'Gothic Spiderweb Corner',
      keywords: ['tribal', 'web', 'spiderweb', 'gothic', 'corner'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="2.2"><line x1="8" y1="8" x2="94" y2="8"/><line x1="8" y1="8" x2="86" y2="46"/><line x1="8" y1="8" x2="66" y2="78"/><line x1="8" y1="8" x2="36" y2="92"/><line x1="8" y1="8" x2="8" y2="94"/><path d="M32 8 Q26 26 8 32 M58 8 Q48 48 8 58 M84 8 Q68 68 8 84"/></g></svg>`,
    },
    {
      id: 'nt-tribal-divider',
      name: 'Symmetrical Sigil Divider',
      keywords: ['tribal', 'divider', 'border', 'cybersigil', 'sharp'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 44"><path d="M6 22 Q46 6 76 22 Q46 38 6 22 Z M174 22 Q134 6 104 22 Q134 38 174 22 Z" fill="none" stroke="#fafafa" stroke-width="2.6"/><polygon points="90,4 98,22 90,40 82,22" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-flame-crest',
      name: 'Tribal Flame Totem',
      keywords: ['tribal', 'flame', 'fire', 'totem', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M50 6 C64 34 86 48 80 80 C74 102 62 110 50 112 C38 110 26 102 20 80 C14 48 36 34 50 6 Z M50 42 C42 60 36 74 50 94 C64 74 58 60 50 42 Z" fill-rule="evenodd" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-sigil-orb',
      name: 'Orbiting Cybersigil Sphere',
      keywords: ['tribal', 'orb', 'orbit', 'cybersigil', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 90"><circle cx="65" cy="45" r="20" fill="#fafafa"/><path d="M8 58 C24 14 106 14 122 32 C106 76 24 76 8 58 Z" fill="none" stroke="#fafafa" stroke-width="3"/></svg>`,
    },
    {
      id: 'nt-sigil-cross-ornate',
      name: 'Ornate Cybersigil Cross',
      keywords: ['tribal', 'cross', 'ornate', 'gothic', 'sigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130"><path d="M50 6 L56 44 L92 50 L56 56 L50 124 L44 56 L8 50 L44 44 Z" fill="#fafafa"/><circle cx="50" cy="50" r="14" fill="none" stroke="#fafafa" stroke-width="2.5"/></svg>`,
    },
    {
      id: 'nt-tribal-vortex',
      name: 'Sharp Tribal Vortex',
      keywords: ['tribal', 'vortex', 'swirl', 'sharp', 'sigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa">${[0, 90, 180, 270].map((d) => `<path d="M50 50 C52 24 68 10 90 12 C68 24 62 36 50 50 Z" transform="rotate(${d} 50 50)"/>`).join('')}</g></svg>`,
    },
    {
      id: 'nt-barbed-heart',
      name: 'Spiked Chrome-Style Heart',
      keywords: ['tribal', 'heart', 'spiked', 'y2k', 'punk'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 100"><path d="M55 88 L14 44 L26 14 L55 34 L84 14 L96 44 Z" fill="none" stroke="#fafafa" stroke-width="4" stroke-linejoin="miter"/><polygon points="55,44 62,56 55,68 48,56" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-sigil-frame-oval',
      name: 'Spiked Oval Sigil Frame',
      keywords: ['tribal', 'frame', 'oval', 'spiked', 'cybersigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 90"><ellipse cx="75" cy="45" rx="58" ry="30" fill="none" stroke="#fafafa" stroke-width="3"/><polygon points="4,45 20,40 20,50" fill="#fafafa"/><polygon points="146,45 130,40 130,50" fill="#fafafa"/><polygon points="75,4 70,18 80,18" fill="#fafafa"/><polygon points="75,86 70,72 80,72" fill="#fafafa"/></svg>`,
    },
  ],

  // =========================================================================
  // 8. SCI-FI HUD & COLLAGE (+20 -> 32 assets)
  // =========================================================================
  'scifi-hud-collage': [
    {
      id: 'sf-radar-sweep',
      name: 'Orbital Radar Scanner',
      keywords: ['scifi', 'hud', 'radar', 'scanner', 'cyber', 'tech'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#22d3ee" stroke-width="2"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="28" stroke-dasharray="6 4"/><circle cx="50" cy="50" r="14"/><line x1="50" y1="8" x2="50" y2="92"/><line x1="8" y1="50" x2="92" y2="50"/></g><path d="M50 50 L50 8 A42 42 0 0 1 86 29 Z" fill="#22d3ee" fill-opacity="0.28"/></svg>`,
    },
    {
      id: 'sf-target-lock',
      name: 'Tactical Target Lock Box',
      keywords: ['scifi', 'hud', 'target', 'reticle', 'frame'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><g fill="none" stroke="#22d3ee" stroke-width="3"><path d="M12 32 V12 H32 M78 12 H98 V32 M98 78 V98 H78 M32 98 H12 V78"/><circle cx="55" cy="55" r="18" stroke-dasharray="4 4"/></g><circle cx="55" cy="55" r="4" fill="#f43f5e"/></svg>`,
    },
    {
      id: 'sf-telemetry-wave',
      name: 'Cyber Telemetry Oscilloscope',
      keywords: ['scifi', 'hud', 'oscilloscope', 'wave', 'signal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64"><rect x="4" y="4" width="152" height="56" rx="4" fill="none" stroke="#22d3ee" stroke-width="2"/><polyline points="10,34 32,34 42,14 54,50 66,22 78,42 90,34 114,34 124,18 134,46 144,34 152,34" fill="none" stroke="#c4f135" stroke-width="2.6" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'sf-hex-data-cell',
      name: 'HUD Hex Core Cluster',
      keywords: ['scifi', 'hud', 'hex', 'hexagon', 'tech', 'grid'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><g fill="none" stroke="#38bdf8" stroke-width="2.5"><polygon points="60,12 82,24 82,48 60,60 38,48 38,24"/><polygon points="38,48 60,60 60,84 38,96 16,84 16,60"/><polygon points="82,48 104,60 104,84 82,96 60,84 60,60"/></g><circle cx="60" cy="36" r="5" fill="#38bdf8"/></svg>`,
    },
    {
      id: 'sf-battery-cells',
      name: 'Cyber Power Cell Meter',
      keywords: ['scifi', 'hud', 'power', 'meter', 'battery', 'bars'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><rect x="4" y="6" width="142" height="32" rx="4" fill="none" stroke="#22d3ee" stroke-width="2.5"/><rect x="148" y="14" width="8" height="16" rx="2" fill="#22d3ee"/><g fill="#22d3ee"><rect x="12" y="12" width="18" height="20"/><rect x="36" y="12" width="18" height="20"/><rect x="60" y="12" width="18" height="20"/><rect x="84" y="12" width="18" height="20"/><rect x="108" y="12" width="18" height="20" fill-opacity="0.35"/></g></svg>`,
    },
    {
      id: 'sf-orbital-dial',
      name: 'Precision Arc Telemetry Dial',
      keywords: ['scifi', 'hud', 'dial', 'arc', 'gauge', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 4"/><path d="M16 50 A34 34 0 1 1 74 74" fill="none" stroke="#22d3ee" stroke-width="6"/><path d="M26 50 A24 24 0 0 1 74 50" fill="none" stroke="#f43f5e" stroke-width="3"/><circle cx="50" cy="50" r="6" fill="#fafafa"/></svg>`,
    },
    {
      id: 'sf-chamfer-panel',
      name: 'Beveled Cyber HUD Frame',
      keywords: ['scifi', 'hud', 'panel', 'frame', 'chamfer', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 96"><polygon points="18,6 154,6 154,78 142,90 6,90 6,18" fill="#0f172a" fill-opacity="0.55" stroke="#22d3ee" stroke-width="2.5"/><line x1="18" y1="22" x2="72" y2="22" stroke="#22d3ee" stroke-width="2"/></svg>`,
    },
    {
      id: 'sf-data-matrix',
      name: '2D Cyber Data Matrix',
      keywords: ['scifi', 'hud', 'qr', 'matrix', 'code', 'tech'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90"><g fill="#fafafa"><rect x="8" y="8" width="22" height="22" fill="none" stroke="#fafafa" stroke-width="4"/><rect x="14" y="14" width="10" height="10"/><rect x="60" y="8" width="22" height="22" fill="none" stroke="#fafafa" stroke-width="4"/><rect x="66" y="14" width="10" height="10"/><rect x="8" y="60" width="22" height="22" fill="none" stroke="#fafafa" stroke-width="4"/><rect x="14" y="66" width="10" height="10"/><rect x="40" y="10" width="8" height="8"/><rect x="40" y="26" width="8" height="8"/><rect x="40" y="42" width="12" height="12" fill="#22d3ee"/><rect x="60" y="44" width="10" height="10"/><rect x="60" y="62" width="20" height="8"/><rect x="40" y="68" width="12" height="12"/></g></svg>`,
    },
    {
      id: 'sf-chevron-track',
      name: 'HUD Speed Vector Chevrons',
      keywords: ['scifi', 'hud', 'chevrons', 'speed', 'vector'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 44"><g fill="none" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="square"><polyline points="14,10 30,22 14,34"/><polyline points="38,10 54,22 38,34"/><polyline points="62,10 78,22 62,34"/><polyline points="86,10 102,22 86,34" stroke="#f43f5e"/><polyline points="110,10 126,22 110,34" stroke="#f43f5e"/></g></svg>`,
    },
    {
      id: 'sf-compass-strip',
      name: 'Top Compass Heading Bar',
      keywords: ['scifi', 'hud', 'compass', 'heading', 'navigation'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 42"><line x1="6" y1="28" x2="174" y2="28" stroke="#22d3ee" stroke-width="2"/><polygon points="90,38 84,30 96,30" fill="#f43f5e"/><g stroke="#22d3ee" stroke-width="1.6">${[16, 34, 52, 70, 90, 110, 128, 146, 164].map((x) => `<line x1="${x}" y1="28" x2="${x}" y2="18"/>`).join('')}</g><text x="90" y="13" text-anchor="middle" font-family="monospace" font-size="10" fill="#fafafa">N 045</text></svg>`,
    },
    {
      id: 'sf-spectrum-bars',
      name: 'HUD Audio Frequency Grid',
      keywords: ['scifi', 'hud', 'equalizer', 'frequency', 'audio'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 70"><g fill="#22d3ee">${[
        10, 24, 38, 52, 66, 80, 94, 108, 122, 136,
      ]
        .map((x, i) => {
          const h = [18, 36, 26, 52, 42, 30, 56, 38, 22, 44][i];
          return `<rect x="${x}" y="${64 - h}" width="8" height="${h}"/>`;
        })
        .join('')}</g></svg>`,
    },
    {
      id: 'sf-globe-wire-hud',
      name: 'Satellite Orbit Projection',
      keywords: ['scifi', 'hud', 'satellite', 'globe', 'orbit'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><circle cx="60" cy="50" r="32" fill="none" stroke="#22d3ee" stroke-width="2"/><ellipse cx="60" cy="50" rx="52" ry="16" transform="rotate(-22 60 50)" fill="none" stroke="#f43f5e" stroke-width="2" stroke-dasharray="6 3"/><circle cx="106" cy="31" r="5" fill="#f43f5e"/></svg>`,
    },
    {
      id: 'sf-warning-hex',
      name: 'System Alert Hex Badge',
      keywords: ['scifi', 'hud', 'warning', 'alert', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,8 88,29 88,71 50,92 12,71 12,29" fill="#f43f5e" fill-opacity="0.2" stroke="#f43f5e" stroke-width="3.5"/><rect x="46" y="28" width="8" height="28" fill="#fafafa"/><rect x="46" y="64" width="8" height="8" fill="#fafafa"/></svg>`,
    },
    {
      id: 'sf-grid-perspective',
      name: 'Horizon Perspective Grid',
      keywords: ['scifi', 'hud', 'grid', 'perspective', 'synthwave'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 80"><g stroke="#22d3ee" stroke-width="1.6"><line x1="6" y1="14" x2="154" y2="14"/><line x1="6" y1="26" x2="154" y2="26"/><line x1="6" y1="42" x2="154" y2="42"/><line x1="6" y1="64" x2="154" y2="64"/><line x1="80" y1="14" x2="80" y2="74"/><line x1="60" y1="14" x2="36" y2="74"/><line x1="40" y1="14" x2="6" y2="74"/><line x1="100" y1="14" x2="124" y2="74"/><line x1="120" y1="14" x2="154" y2="74"/></g></svg>`,
    },
    {
      id: 'sf-bio-scan-bar',
      name: 'Biometric Scan Header',
      keywords: ['scifi', 'hud', 'biometric', 'scan', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 46"><rect x="4" y="4" width="152" height="38" fill="none" stroke="#22d3ee" stroke-width="2"/><rect x="12" y="12" width="22" height="22" fill="#22d3ee"/><text x="92" y="27" text-anchor="middle" font-family="monospace" font-weight="700" font-size="12" fill="#22d3ee">ID_SCAN // OK</text></svg>`,
    },
    {
      id: 'sf-node-network',
      name: 'Neural Mesh Node Graph',
      keywords: ['scifi', 'hud', 'network', 'nodes', 'ai', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><g stroke="#38bdf8" stroke-width="2"><line x1="20" y1="24" x2="60" y2="16"/><line x1="60" y1="16" x2="100" y2="30"/><line x1="20" y1="24" x2="44" y2="66"/><line x1="60" y1="16" x2="44" y2="66"/><line x1="100" y1="30" x2="84" y2="72"/><line x1="44" y1="66" x2="84" y2="72"/></g><g fill="#c4f135"><circle cx="20" cy="24" r="6"/><circle cx="60" cy="16" r="6"/><circle cx="100" cy="30" r="6"/><circle cx="44" cy="66" r="6"/><circle cx="84" cy="72" r="6"/></g></svg>`,
    },
    {
      id: 'sf-rec-viewfinder',
      name: 'Camcorder REC Indicator',
      keywords: ['scifi', 'hud', 'rec', 'camera', 'viewfinder', 'video'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 50"><rect x="4" y="4" width="132" height="42" fill="none" stroke="#fafafa" stroke-width="2" stroke-dasharray="10 4"/><circle cx="26" cy="25" r="8" fill="#ef4444"/><text x="78" y="31" text-anchor="middle" font-family="monospace" font-weight="900" font-size="18" fill="#fafafa">REC 00:42</text></svg>`,
    },
    {
      id: 'sf-crosshair-circle',
      name: 'Precision Optical Scope',
      keywords: ['scifi', 'hud', 'scope', 'crosshair', 'optics'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="none" stroke="#fafafa" stroke-width="2"/><path d="M50 4 V28 M50 72 V96 M4 50 H28 M72 50 H96" stroke="#22d3ee" stroke-width="3"/><circle cx="50" cy="50" r="4" fill="#f43f5e"/></svg>`,
    },
    {
      id: 'sf-callout-pointer',
      name: 'HUD Spec Leader Line',
      keywords: ['scifi', 'hud', 'callout', 'leader', 'annotation'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64"><circle cx="14" cy="50" r="6" fill="#22d3ee"/><polyline points="18,46 54,14 152,14" fill="none" stroke="#22d3ee" stroke-width="2.5"/><rect x="64" y="22" width="84" height="6" fill="#fafafa"/><rect x="64" y="34" width="56" height="5" fill="#94a3b8"/></svg>`,
    },
    {
      id: 'sf-bracket-corner-hud',
      name: 'Cyber Corner Brackets',
      keywords: ['scifi', 'hud', 'brackets', 'frame', 'tech'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 90"><path d="M26 8 H8 V28 M124 8 H142 V28 M142 62 V82 H124 M26 82 H8 V62" fill="none" stroke="#22d3ee" stroke-width="4"/></svg>`,
    },
  ],

  // =========================================================================
  // 9. MARKER DOODLES & SCRIBBLES (+20 -> 32 assets)
  // =========================================================================
  'marker-doodles': [
    {
      id: 'md-circle-highlight',
      name: 'Hand-Drawn Circle Highlight',
      keywords: ['marker', 'doodle', 'circle', 'highlight', 'scribble', 'accent'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><path d="M28 24 C66 6 146 14 148 44 C150 76 62 84 22 68 C4 60 8 28 44 18" fill="none" stroke="#facc15" stroke-width="6" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'md-highlighter-swipe',
      name: 'Chisel Marker Swipe',
      keywords: ['marker', 'highlighter', 'swipe', 'underline', 'neon'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 44"><polygon points="10,12 174,8 168,36 4,38" fill="#c4f135" fill-opacity="0.85"/></svg>`,
    },
    {
      id: 'md-brush-double-rule',
      name: 'Expressive Double Underline',
      keywords: ['marker', 'underline', 'brush', 'accent', 'doodle'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40"><path d="M8 14 Q80 6 152 14 M16 28 Q84 22 146 28" fill="none" stroke="#fb7185" stroke-width="5.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'md-loop-arrow-right',
      name: 'Curly Marker Pointer',
      keywords: ['marker', 'arrow', 'pointer', 'doodle', 'hand-drawn'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80"><path d="M10 62 C36 22 72 22 122 36" fill="none" stroke="#fafafa" stroke-width="5.5" stroke-linecap="round"/><path d="M104 20 L126 37 L102 48" fill="none" stroke="#fafafa" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-x-cross-out',
      name: 'Bold Marker Cross-Out X',
      keywords: ['marker', 'x', 'cross', 'scribble', 'punk', 'doodle'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M14 16 L86 84 M84 14 L16 86" stroke="#ef4444" stroke-width="10" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'md-star-sketch',
      name: 'Loose Sketchbook Star',
      keywords: ['marker', 'star', 'sketch', 'doodle', 'hand-drawn'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 10 L62 38 L92 40 L68 60 L76 90 L50 72 L24 90 L32 60 L8 40 L38 38 Z" fill="none" stroke="#facc15" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-heart-scribble',
      name: 'Marker Outline Heart',
      keywords: ['marker', 'heart', 'doodle', 'love', 'hand-drawn'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 84 C20 62 12 44 18 28 C24 14 40 16 50 30 C60 16 76 14 82 28 C88 44 80 62 50 84 Z" fill="none" stroke="#fb7185" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-zigzag-burst',
      name: 'Marker Zigzag Divider',
      keywords: ['marker', 'zigzag', 'divider', 'doodle', 'scribble'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><polyline points="8,32 28,12 48,32 68,12 88,32 108,12 128,32 152,12" fill="none" stroke="#38bdf8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-spiral-doodle',
      name: 'Hypno Marker Swirl',
      keywords: ['marker', 'spiral', 'swirl', 'doodle', 'scribble'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 50 C50 42 60 42 60 50 C60 62 38 62 38 48 C38 30 68 30 68 52 C68 74 26 74 26 46 C26 18 82 18 82 54" fill="none" stroke="#c084fc" stroke-width="5.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'md-check-mark',
      name: 'Bold Brush Checkmark',
      keywords: ['marker', 'check', 'tick', 'doodle', 'done'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M16 54 L40 78 L86 22" fill="none" stroke="#22c55e" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-exclamation-double',
      name: 'Comic Double Exclamation',
      keywords: ['marker', 'exclamation', 'emphasis', 'comic', 'doodle'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 100"><path d="M32 14 L28 60 M60 18 L52 62" stroke="#facc15" stroke-width="10" stroke-linecap="round"/><circle cx="27" cy="80" r="6" fill="#facc15"/><circle cx="49" cy="82" r="6" fill="#facc15"/></svg>`,
    },
    {
      id: 'md-halo-ring',
      name: 'Doodle Angel Halo',
      keywords: ['marker', 'halo', 'angel', 'doodle', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 56"><ellipse cx="70" cy="28" rx="56" ry="16" fill="none" stroke="#facc15" stroke-width="6.5" transform="rotate(-6 70 28)"/></svg>`,
    },
    {
      id: 'md-thought-cloud',
      name: 'Marker Doodle Cloud',
      keywords: ['marker', 'cloud', 'thought', 'doodle', 'sketch'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 84"><path d="M26 64 C10 64 8 44 22 38 C20 20 44 12 58 22 C72 10 100 18 98 38 C116 42 114 64 96 64 Z" fill="none" stroke="#fafafa" stroke-width="5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-bracket-curly',
      name: 'Hand-Drawn Curly Brace',
      keywords: ['marker', 'brace', 'bracket', 'doodle', 'note'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 120"><path d="M44 10 C26 10 26 24 26 42 C26 54 16 60 10 60 C16 60 26 66 26 78 C26 96 26 110 44 110" fill="none" stroke="#c4f135" stroke-width="6" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'md-sun-rays',
      name: 'Hand-Drawn Sun Doodle',
      keywords: ['marker', 'sun', 'rays', 'doodle', 'warm'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="20" fill="none" stroke="#facc15" stroke-width="5.5"/><g stroke="#facc15" stroke-width="5" stroke-linecap="round"><line x1="50" y1="8" x2="50" y2="20"/><line x1="50" y1="80" x2="50" y2="92"/><line x1="8" y1="50" x2="20" y2="50"/><line x1="80" y1="50" x2="92" y2="50"/><line x1="20" y1="20" x2="29" y2="29"/><line x1="71" y1="71" x2="80" y2="80"/><line x1="80" y1="20" x2="71" y2="29"/><line x1="29" y1="71" x2="20" y2="80"/></g></svg>`,
    },
    {
      id: 'md-scribble-box',
      name: 'Hand-Drawn Rectangle Box',
      keywords: ['marker', 'box', 'frame', 'doodle', 'sketch'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 86"><path d="M12 14 L138 10 L140 74 L10 76 Z" fill="none" stroke="#fafafa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-scribble-patch',
      name: 'Marker Zigzag Fill Patch',
      keywords: ['marker', 'scribble', 'patch', 'texture', 'brush'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70"><path d="M10 18 L124 14 L16 32 L130 28 L14 48 L128 46 L22 60" fill="none" stroke="#fb923c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-music-note',
      name: 'Marker Music Note Doodle',
      keywords: ['marker', 'music', 'note', 'doodle', 'audio'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M36 74 V24 L80 14 V64" fill="none" stroke="#38bdf8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="26" cy="74" r="10" fill="#38bdf8"/><circle cx="70" cy="64" r="10" fill="#38bdf8"/></svg>`,
    },
    {
      id: 'md-question-mark',
      name: 'Bold Doodle Question Mark',
      keywords: ['marker', 'question', 'doodle', 'comic', 'emphasis'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><path d="M22 30 C22 14 58 14 58 30 C58 44 40 46 40 62" fill="none" stroke="#f472b6" stroke-width="9" stroke-linecap="round"/><circle cx="40" cy="82" r="6.5" fill="#f472b6"/></svg>`,
    },
    {
      id: 'md-sparkle-lines',
      name: 'Corner Emphasis Sparks',
      keywords: ['marker', 'sparks', 'emphasis', 'corner', 'doodle'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90"><g stroke="#c4f135" stroke-width="6.5" stroke-linecap="round"><line x1="16" y1="68" x2="16" y2="28"/><line x1="34" y1="54" x2="66" y2="22"/><line x1="42" y1="74" x2="80" y2="74"/></g></svg>`,
    },
  ],

  // =========================================================================
  // 10. 2026 LO-FI XEROX & RISO (+20 -> 32 assets)
  // =========================================================================
  'lofi-xerox-2026': [
    {
      id: 'lx-riso-duotone-heart',
      name: 'Misregistered Riso Heart',
      keywords: ['riso', 'xerox', 'heart', 'misprint', 'lofi', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M46 84 C18 64 10 44 16 28 C22 14 38 14 46 28 C54 14 70 14 76 28 C82 44 74 64 46 84 Z" fill="#f43f5e" fill-opacity="0.82"/><path d="M54 88 C26 68 18 48 24 32 C30 18 46 18 54 32 C62 18 78 18 84 32 C90 48 82 68 54 88 Z" fill="#38bdf8" fill-opacity="0.65"/></svg>`,
    },
    {
      id: 'lx-riso-star-offset',
      name: 'Dual-Ink Riso Star',
      keywords: ['riso', 'star', 'offset', 'print', 'lofi', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${polyStar(46, 48, 40, 16, 5)}" fill="#facc15" fill-opacity="0.88"/><polygon points="${polyStar(54, 52, 40, 16, 5)}" fill="#f43f5e" fill-opacity="0.72"/></svg>`,
    },
    {
      id: 'lx-dither-gradient',
      name: '1-Bit Dither Gradient Block',
      keywords: ['dither', 'bitmap', '1bit', 'lofi', 'xerox', 'retro'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><g fill="#fafafa"><rect x="4" y="4" width="112" height="12"/><rect x="4" y="20" width="12" height="8"/><rect x="24" y="20" width="12" height="8"/><rect x="44" y="20" width="12" height="8"/><rect x="64" y="20" width="12" height="8"/><rect x="84" y="20" width="12" height="8"/><rect x="104" y="20" width="12" height="8"/><rect x="12" y="34" width="8" height="8"/><rect x="36" y="34" width="8" height="8"/><rect x="60" y="34" width="8" height="8"/><rect x="84" y="34" width="8" height="8"/><rect x="108" y="34" width="8" height="8"/><rect x="20" y="48" width="4" height="4"/><rect x="52" y="48" width="4" height="4"/><rect x="84" y="48" width="4" height="4"/></g></svg>`,
    },
    {
      id: 'lx-copy-stamp',
      name: 'PHOTOCOPY Proof Stamp',
      keywords: ['xerox', 'photocopy', 'stamp', 'zine', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 52"><rect x="4" y="4" width="142" height="44" fill="#fafafa"/><text x="75" y="33" text-anchor="middle" font-family="Courier New, monospace" font-weight="900" font-size="18" fill="#09090b">XEROX // 01</text></svg>`,
    },
    {
      id: 'lx-riso-flower',
      name: 'Misprinted Riso Daisy',
      keywords: ['riso', 'flower', 'daisy', 'lofi', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#f43f5e" fill-opacity="0.8">${[0, 60, 120, 180, 240, 300].map((d) => `<ellipse cx="46" cy="24" rx="12" ry="18" transform="rotate(${d} 46 48)"/>`).join('')}</g><g fill="#2563eb" fill-opacity="0.55">${[0, 60, 120, 180, 240, 300].map((d) => `<ellipse cx="54" cy="28" rx="12" ry="18" transform="rotate(${d} 54 52)"/>`).join('')}</g><circle cx="50" cy="50" r="12" fill="#facc15"/></svg>`,
    },
    {
      id: 'lx-zine-speech',
      name: 'Cutout Zine Speech Bubble',
      keywords: ['zine', 'speech', 'bubble', 'punk', 'xerox'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90"><polygon points="8,14 132,8 126,64 56,66 26,84 34,64 12,62" fill="#fafafa" stroke="#09090b" stroke-width="3.5"/></svg>`,
    },
    {
      id: 'lx-riso-lightning',
      name: 'Riso Overprint Bolt',
      keywords: ['riso', 'lightning', 'bolt', 'overprint', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><polygon points="54,6 16,58 44,58 34,102 78,44 50,44" fill="#facc15" fill-opacity="0.9"/><polygon points="62,10 24,62 52,62 42,106 86,48 58,48" fill="#f43f5e" fill-opacity="0.7"/></svg>`,
    },
    {
      id: 'lx-toner-frame',
      name: 'Distressed Toner Border',
      keywords: ['xerox', 'toner', 'frame', 'border', 'zine', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100"><rect x="6" y="6" width="128" height="88" fill="none" stroke="#fafafa" stroke-width="5" stroke-dasharray="20 4 8 3 14 5"/></svg>`,
    },
    {
      id: 'lx-riso-eye',
      name: 'Overprint Riso Eye',
      keywords: ['riso', 'eye', 'zine', 'editorial', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 76"><path d="M10 38 Q62 2 114 38 Q62 74 10 38 Z" fill="#38bdf8" fill-opacity="0.72"/><path d="M16 42 Q68 6 120 42 Q68 78 16 42 Z" fill="#f43f5e" fill-opacity="0.68"/><circle cx="65" cy="40" r="14" fill="#facc15"/><circle cx="65" cy="40" r="6" fill="#09090b"/></svg>`,
    },
    {
      id: 'lx-pixel-skull-tag',
      name: 'Lo-Fi 1-Bit Smiley Tag',
      keywords: ['lofi', '1bit', 'pixel', 'smiley', 'zine', 'xerox'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="14" y="14" width="72" height="72" fill="#fafafa"/><rect x="28" y="30" width="12" height="16" fill="#09090b"/><rect x="60" y="30" width="12" height="16" fill="#09090b"/><rect x="28" y="60" width="44" height="10" fill="#09090b"/></svg>`,
    },
    {
      id: 'lx-riso-arch',
      name: 'Riso Overprint Arch',
      keywords: ['riso', 'arch', 'overprint', 'editorial', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M12 108 V48 A34 34 0 0 1 80 48 V108 Z" fill="#f43f5e" fill-opacity="0.8"/><path d="M20 112 V52 A34 34 0 0 1 88 52 V112 Z" fill="#38bdf8" fill-opacity="0.65"/></svg>`,
    },
    {
      id: 'lx-cutout-hand',
      name: 'Zine Cutout Pointer',
      keywords: ['zine', 'pointer', 'arrow', 'cutout', 'punk', 'xerox'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60"><polygon points="6,20 96,16 92,4 136,30 94,56 98,42 8,44" fill="#f43f5e"/><polygon points="10,24 98,20 94,8 134,34 96,54 100,40 12,42" fill="#fafafa" fill-opacity="0.85"/></svg>`,
    },
    {
      id: 'lx-riso-checker',
      name: 'Riso Duotone Checker',
      keywords: ['riso', 'checker', 'duotone', 'lofi', 'zine'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><g fill="#f43f5e"><rect x="8" y="8" width="20" height="20"/><rect x="48" y="8" width="20" height="20"/><rect x="28" y="28" width="20" height="20"/><rect x="68" y="28" width="20" height="20"/><rect x="8" y="48" width="20" height="20"/><rect x="48" y="48" width="20" height="20"/></g><g fill="#38bdf8" fill-opacity="0.7"><rect x="12" y="12" width="20" height="20"/><rect x="52" y="12" width="20" height="20"/><rect x="32" y="32" width="20" height="20"/><rect x="72" y="32" width="20" height="20"/></g></svg>`,
    },
    {
      id: 'lx-stamp-approved',
      name: 'ZINE EDITION Stamp',
      keywords: ['zine', 'stamp', 'edition', 'lofi', 'print'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 64"><g transform="rotate(-5 70 32)"><rect x="6" y="10" width="128" height="44" fill="none" stroke="#38bdf8" stroke-width="3.5" stroke-dasharray="8 2"/><text x="70" y="38" text-anchor="middle" font-family="Courier New, monospace" font-weight="900" font-size="16" fill="#38bdf8">ZINE ISSUE</text></g></svg>`,
    },
    {
      id: 'lx-riso-crescent',
      name: 'Dual-Ink Riso Crescent',
      keywords: ['riso', 'crescent', 'moon', 'overprint', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M58 10 A38 38 0 1 0 84 68 A28 28 0 1 1 58 10 Z" fill="#facc15" fill-opacity="0.9"/><path d="M64 14 A38 38 0 1 0 90 72 A28 28 0 1 1 64 14 Z" fill="#f43f5e" fill-opacity="0.65"/></svg>`,
    },
    {
      id: 'lx-scan-artifact',
      name: 'Photocopy Glitch Lines',
      keywords: ['xerox', 'glitch', 'scan', 'lines', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 56"><g fill="#fafafa"><rect x="4" y="6" width="152" height="2"/><rect x="18" y="14" width="94" height="5"/><rect x="4" y="26" width="132" height="3"/><rect x="42" y="36" width="114" height="6"/><rect x="8" y="48" width="84" height="2"/></g></svg>`,
    },
    {
      id: 'lx-riso-spiral',
      name: 'Riso Overprint Spiral',
      keywords: ['riso', 'spiral', 'lofi', 'zine', 'print'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M48 48 C48 42 56 42 56 48 C56 58 38 58 38 46 C38 32 66 32 66 50 C66 72 26 72 26 44 C26 18 80 18 80 52" fill="none" stroke="#f43f5e" stroke-width="4"/><path d="M52 52 C52 46 60 46 60 52 C60 62 42 62 42 50 C42 36 70 36 70 54 C70 76 30 76 30 48 C30 22 84 22 84 56" fill="none" stroke="#38bdf8" stroke-width="3" opacity="0.78"/></svg>`,
    },
    {
      id: 'lx-zine-tag-strip',
      name: 'Ransom Note Strip Block',
      keywords: ['zine', 'ransom', 'collage', 'punk', 'xerox'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 54"><rect x="6" y="8" width="32" height="38" transform="rotate(-4 22 27)" fill="#fafafa"/><rect x="44" y="6" width="34" height="40" transform="rotate(3 61 26)" fill="#f43f5e"/><rect x="84" y="10" width="32" height="36" transform="rotate(-3 100 28)" fill="#facc15"/><rect x="122" y="8" width="32" height="38" transform="rotate(4 138 27)" fill="#38bdf8"/></svg>`,
    },
    {
      id: 'lx-dither-circle',
      name: '1-Bit Halftone Disc',
      keywords: ['dither', 'halftone', 'disc', '1bit', 'lofi'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="#fafafa" stroke-width="4" stroke-dasharray="6 4"/><circle cx="50" cy="50" r="26" fill="none" stroke="#f43f5e" stroke-width="5" stroke-dasharray="5 5"/><circle cx="50" cy="50" r="12" fill="#fafafa"/></svg>`,
    },
    {
      id: 'lx-riso-ticket',
      name: 'Lo-Fi Gig Ticket Stub',
      keywords: ['zine', 'ticket', 'gig', 'punk', 'lofi', 'riso'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 72"><path d="M8 8 H142 V24 A10 10 0 0 0 142 48 V64 H8 V48 A10 10 0 0 0 8 24 Z" fill="#facc15"/><path d="M12 12 H146 V28 A10 10 0 0 0 146 52 V68 H12 V52 A10 10 0 0 0 12 28 Z" fill="none" stroke="#f43f5e" stroke-width="3"/><text x="75" y="42" text-anchor="middle" font-family="Courier New, monospace" font-weight="900" font-size="14" fill="#09090b">ADMIT ONE</text></svg>`,
    },
  ],

  // =========================================================================
  // 11. 2026 NEO-DECO & EDITORIAL (+20 -> 32 assets)
  // =========================================================================
  'neo-deco-2026': [
    {
      id: 'nd-gatsby-arch',
      name: 'Gatsby Sunburst Arch',
      keywords: ['art-deco', 'gatsby', 'arch', 'gold', 'luxury', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><g fill="none" stroke="#d4af37" stroke-width="2.4"><path d="M12 110 V48 A38 38 0 0 1 88 48 V110 Z"/><path d="M22 110 V48 A28 28 0 0 1 78 48 V110"/><line x1="50" y1="48" x2="50" y2="10"/><line x1="50" y1="48" x2="22" y2="20"/><line x1="50" y1="48" x2="78" y2="20"/></g></svg>`,
    },
    {
      id: 'nd-deco-diamond-frame',
      name: 'Gilded Diamond Cartouche',
      keywords: ['art-deco', 'diamond', 'frame', 'gold', 'luxury'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,6 94,50 50,94 6,50" fill="none" stroke="#d4af37" stroke-width="3"/><polygon points="50,16 84,50 50,84 16,50" fill="none" stroke="#d4af37" stroke-width="1.4"/><polygon points="50,36 64,50 50,64 36,50" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-celestial-phases',
      name: 'Gilded Lunar Phase Strip',
      keywords: ['celestial', 'moon', 'phases', 'gold', 'luxury', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 48"><g stroke="#d4af37" stroke-width="2" fill="none"><circle cx="24" cy="24" r="12"/><circle cx="90" cy="24" r="14" fill="#d4af37"/><circle cx="156" cy="24" r="12"/></g><path d="M58 12 A12 12 0 1 0 58 36 A8 8 0 1 1 58 12 Z" fill="#d4af37"/><path d="M122 12 A12 12 0 1 1 122 36 A8 8 0 1 0 122 12 Z" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-champagne-crest',
      name: 'Gala Coupe Emblem',
      keywords: ['art-deco', 'champagne', 'gala', 'luxury', 'gold'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><g fill="none" stroke="#d4af37" stroke-width="2.6" stroke-linecap="round"><path d="M22 30 H78 C78 52 64 62 50 62 C36 62 22 52 22 30 Z"/><line x1="50" y1="62" x2="50" y2="104"/><line x1="30" y1="104" x2="70" y2="104"/><circle cx="44" cy="18" r="2.5" fill="#d4af37"/><circle cx="56" cy="14" r="3" fill="#d4af37"/><circle cx="50" cy="24" r="2" fill="#d4af37"/></g></svg>`,
    },
    {
      id: 'nd-deco-scallop-border',
      name: 'Art Deco Scallop Border',
      keywords: ['art-deco', 'scallop', 'border', 'gold', 'pattern'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 50"><g fill="none" stroke="#d4af37" stroke-width="2.2"><path d="M8 42 A22 22 0 0 1 52 42 A22 22 0 0 1 96 42 A22 22 0 0 1 140 42"/><path d="M18 42 A12 12 0 0 1 42 42 M62 42 A12 12 0 0 1 86 42 M106 42 A12 12 0 0 1 130 42"/><line x1="8" y1="42" x2="140" y2="42"/></g></svg>`,
    },
    {
      id: 'nd-gilded-sunburst',
      name: 'Luxury 16-Ray Sunburst',
      keywords: ['art-deco', 'sunburst', 'rays', 'gold', 'celestial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${polyStar(50, 50, 46, 20, 16)}" fill="none" stroke="#d4af37" stroke-width="2"/><circle cx="50" cy="50" r="14" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-serif-frame-tall',
      name: 'Editorial Invitation Frame',
      keywords: ['art-deco', 'invitation', 'frame', 'wedding', 'gold'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130"><path d="M22 8 H78 L92 22 V108 L78 122 H22 L8 108 V22 Z" fill="none" stroke="#d4af37" stroke-width="2.8"/><path d="M26 16 H74 L84 26 V104 L74 114 H26 L16 104 V26 Z" fill="none" stroke="#d4af37" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'nd-mystic-eye',
      name: 'Gilded Celestial Eye',
      keywords: ['celestial', 'eye', 'gold', 'luxury', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 80"><path d="M10 40 Q65 4 120 40 Q65 76 10 40 Z" fill="none" stroke="#d4af37" stroke-width="2.6"/><circle cx="65" cy="40" r="16" fill="none" stroke="#d4af37" stroke-width="2.2"/><path d="M65 28 C66 37 68 39 77 40 C68 41 66 43 65 52 C64 43 62 41 53 40 C62 39 64 37 65 28 Z" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-botanical-wreath',
      name: 'Fine-Line Gold Wreath',
      keywords: ['botanical', 'wreath', 'gold', 'wedding', 'luxury'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="36" fill="none" stroke="#d4af37" stroke-width="1.6"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => `<ellipse cx="50" cy="14" rx="5" ry="10" fill="none" stroke="#d4af37" stroke-width="1.8" transform="rotate(${d} 50 50)"/>`).join('')}</svg>`,
    },
    {
      id: 'nd-stepped-divider',
      name: 'Art Deco Stepped Rule',
      keywords: ['art-deco', 'divider', 'rule', 'gold', 'luxury'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 36"><path d="M6 18 H56 L66 8 H104 L114 18 H164" fill="none" stroke="#d4af37" stroke-width="2.5"/><path d="M6 18 H56 L66 28 H104 L114 18 H164" fill="none" stroke="#d4af37" stroke-width="2.5"/><circle cx="85" cy="18" r="4" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-diamond-drop',
      name: 'Art Deco Pendant Drop',
      keywords: ['art-deco', 'pendant', 'jewelry', 'gold', 'luxury'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 130"><line x1="40" y1="6" x2="40" y2="34" stroke="#d4af37" stroke-width="2"/><polygon points="40,34 64,68 40,120 16,68" fill="none" stroke="#d4af37" stroke-width="2.8"/><polygon points="40,48 54,68 40,100 26,68" fill="#d4af37" fill-opacity="0.35"/></svg>`,
    },
    {
      id: 'nd-gilded-crown',
      name: 'Fine-Line Atelier Crown',
      keywords: ['art-deco', 'crown', 'atelier', 'luxury', 'gold'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><path d="M14 64 L22 24 L46 46 L60 14 L74 46 L98 24 L106 64 Z" fill="none" stroke="#d4af37" stroke-width="2.8" stroke-linejoin="round"/><line x1="16" y1="72" x2="104" y2="72" stroke="#d4af37" stroke-width="2.5"/><circle cx="60" cy="10" r="3.5" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-sunburst-crest',
      name: 'Chandelier Fan Crest',
      keywords: ['art-deco', 'chandelier', 'fan', 'gold', 'luxury'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><g fill="none" stroke="#d4af37" stroke-width="2.2"><path d="M60 10 L14 68 H106 Z"/><path d="M60 10 L36 68 M60 10 V68 M60 10 L84 68"/><path d="M26 52 H94"/></g></svg>`,
    },
    {
      id: 'nd-floral-lotus-deco',
      name: 'Deco Geometric Lotus',
      keywords: ['art-deco', 'lotus', 'flower', 'gold', 'luxury'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 84"><g fill="none" stroke="#d4af37" stroke-width="2.5"><path d="M60 10 C74 30 74 56 60 72 C46 56 46 30 60 10 Z"/><path d="M60 72 C36 62 24 44 26 24 C42 34 52 50 60 72 Z"/><path d="M60 72 C84 62 96 44 94 24 C78 34 68 50 60 72 Z"/><line x1="16" y1="76" x2="104" y2="76"/></g></svg>`,
    },
    {
      id: 'nd-ribbon-crest',
      name: 'Luxury Atelier Ribbon',
      keywords: ['art-deco', 'ribbon', 'banner', 'gold', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 52"><path d="M10 14 H150 L138 26 L150 38 H10 L22 26 Z" fill="none" stroke="#d4af37" stroke-width="2.6"/><line x1="30" y1="20" x2="130" y2="20" stroke="#d4af37" stroke-width="1"/><line x1="30" y1="32" x2="130" y2="32" stroke="#d4af37" stroke-width="1"/></svg>`,
    },
    {
      id: 'nd-orbital-star',
      name: 'Celestial Ring & Star',
      keywords: ['celestial', 'star', 'ring', 'gold', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><ellipse cx="60" cy="45" rx="50" ry="20" transform="rotate(-18 60 45)" fill="none" stroke="#d4af37" stroke-width="2"/><path d="M60 12 C62 34 68 42 90 45 C68 48 62 56 60 78 C58 56 52 48 30 45 C52 42 58 34 60 12 Z" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-pillar-column',
      name: 'Deco Fluted Column',
      keywords: ['art-deco', 'column', 'pillar', 'architecture', 'gold'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 130"><g fill="none" stroke="#d4af37" stroke-width="2.4"><rect x="16" y="10" width="48" height="10"/><rect x="16" y="110" width="48" height="10"/><rect x="24" y="20" width="32" height="90"/><line x1="34" y1="20" x2="34" y2="110"/><line x1="46" y1="20" x2="46" y2="110"/></g></svg>`,
    },
    {
      id: 'nd-chevron-shield',
      name: 'Deco Stepped Shield',
      keywords: ['art-deco', 'shield', 'crest', 'monogram', 'gold'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M16 14 H84 V66 L50 110 L16 66 Z" fill="none" stroke="#d4af37" stroke-width="3"/><path d="M24 22 H76 V62 L50 96 L24 62 Z" fill="none" stroke="#d4af37" stroke-width="1.3"/></svg>`,
    },
    {
      id: 'nd-bowtie-ornament',
      name: 'Geometric Deco Bowtie',
      keywords: ['art-deco', 'bowtie', 'ornament', 'gold', 'divider'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60"><polygon points="10,12 62,30 10,48" fill="none" stroke="#d4af37" stroke-width="2.6"/><polygon points="130,12 78,30 130,48" fill="none" stroke="#d4af37" stroke-width="2.6"/><polygon points="70,18 80,30 70,42 60,30" fill="#d4af37"/></svg>`,
    },
    {
      id: 'nd-twinkle-border',
      name: 'Celestial Starlight Rule',
      keywords: ['celestial', 'stars', 'divider', 'gold', 'luxury'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 40"><line x1="6" y1="20" x2="62" y2="20" stroke="#d4af37" stroke-width="1.6"/><line x1="108" y1="20" x2="164" y2="20" stroke="#d4af37" stroke-width="1.6"/><path d="M85 4 C86 15 90 19 101 20 C90 21 86 25 85 36 C84 25 80 21 69 20 C80 19 84 15 85 4 Z" fill="#d4af37"/><circle cx="54" cy="20" r="2.5" fill="#d4af37"/><circle cx="116" cy="20" r="2.5" fill="#d4af37"/></svg>`,
    },
  ],
};
