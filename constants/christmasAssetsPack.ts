import type { PremiumGraphicAsset, PremiumGraphicPack } from './premiumGraphicPacks';

function wrapSvg(body: string, viewBox = '0 0 120 120'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;
}

function buildBauble(id: string, c1: string, c2: string, stripe?: string): string {
  return wrapSvg(`
    <defs>
      <radialGradient id="${id}_g" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </radialGradient>
    </defs>
    <path d="M54 12 C54 6 66 6 66 12" fill="none" stroke="#facc15" stroke-width="3.5"/>
    <rect x="49" y="13" width="22" height="11" rx="3" fill="#eab308"/>
    <circle cx="60" cy="68" r="42" fill="url(#${id}_g)"/>
    ${stripe || ''}
    <ellipse cx="45" cy="50" rx="9" ry="15" fill="#ffffff" opacity="0.28" transform="rotate(-24 45 50)"/>
  `);
}

function buildGiftBox(id: string, box1: string, box2: string, rib: string): string {
  return wrapSvg(`
    <defs>
      <linearGradient id="${id}_g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${box1}"/>
        <stop offset="100%" stop-color="${box2}"/>
      </linearGradient>
    </defs>
    <path d="M60 32 C42 10 22 22 44 36 Z" fill="${rib}"/>
    <path d="M60 32 C78 10 98 22 76 36 Z" fill="${rib}" opacity="0.88"/>
    <rect x="18" y="34" width="84" height="20" rx="5" fill="url(#${id}_g)" stroke="#ffffff" stroke-opacity="0.25" stroke-width="1.5"/>
    <rect x="24" y="54" width="72" height="54" rx="6" fill="url(#${id}_g)"/>
    <rect x="52" y="34" width="16" height="74" fill="${rib}"/>
    <rect x="24" y="74" width="72" height="12" fill="${rib}"/>
  `);
}

function buildFestiveBadge(
  id: string,
  topText: string,
  bottomText: string,
  bg1: string,
  bg2: string,
  border: string,
  textColor = '#ffffff'
): string {
  return wrapSvg(
    `
    <defs>
      <linearGradient id="${id}_bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect x="8" y="24" width="164" height="72" rx="18" fill="url(#${id}_bg)" stroke="${border}" stroke-width="3.5"/>
    <rect x="14" y="30" width="152" height="60" rx="13" fill="none" stroke="${border}" stroke-width="1" stroke-dasharray="4 3" opacity="0.7"/>
    <text x="90" y="${bottomText ? '57' : '68'}" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="${bottomText ? '18' : '20'}" fill="${textColor}" letter-spacing="1.5">${topText}</text>
    ${bottomText ? `<text x="90" y="79" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="22" fill="${border}" letter-spacing="1">${bottomText}</text>` : ''}
  `,
    '0 0 180 120'
  );
}

export const CHRISTMAS_ASSETS: PremiumGraphicAsset[] = [
  // ── 1. TREES & FOLIAGE (7) ─────────────────────────────────────────────────
  {
    id: 'xmas-classic-tree',
    name: 'Classic Christmas Tree',
    keywords: ['christmas', 'xmas', 'tree', 'pine', 'holiday', 'december', 'festive'],
    svgData: wrapSvg(`
      <rect x="52" y="92" width="16" height="18" rx="2" fill="#78350f"/>
      <polygon points="60,16 26,56 94,56" fill="#15803d"/>
      <polygon points="60,36 20,78 100,78" fill="#166534"/>
      <polygon points="60,56 14,96 106,96" fill="#14532d"/>
      <polygon points="60,6 63,14 72,14 65,19 68,27 60,22 52,27 55,19 48,14 57,14" fill="#facc15"/>
      <circle cx="48" cy="48" r="4" fill="#ef4444"/><circle cx="72" cy="52" r="4" fill="#facc15"/>
      <circle cx="42" cy="72" r="4.5" fill="#38bdf8"/><circle cx="64" cy="70" r="4.5" fill="#ef4444"/>
      <circle cx="80" cy="86" r="4.5" fill="#facc15"/><circle cx="38" cy="88" r="4.5" fill="#f43f5e"/>
    `),
  },
  {
    id: 'xmas-snowy-pine',
    name: 'Snow-Capped Pine Tree',
    keywords: ['christmas', 'xmas', 'tree', 'snow', 'winter', 'pine', 'holiday'],
    svgData: wrapSvg(`
      <rect x="52" y="92" width="16" height="18" rx="2" fill="#713f12"/>
      <polygon points="60,18 28,54 92,54" fill="#0f766e"/>
      <polygon points="60,38 20,76 100,76" fill="#115e59"/>
      <polygon points="60,58 14,95 106,95" fill="#134e4a"/>
      <path d="M60 18 L44 36 Q52 40 60 34 Q68 40 76 36 Z" fill="#f8fafc"/>
      <path d="M36 58 Q48 64 60 56 Q72 64 84 58 L76 48 L44 48 Z" fill="#e0f2fe" opacity="0.9"/>
      <path d="M26 82 Q44 88 60 80 Q76 88 94 82 L85 72 L35 72 Z" fill="#f8fafc" opacity="0.92"/>
    `),
  },
  {
    id: 'xmas-gold-tree',
    name: 'Luxury Gold Christmas Tree',
    keywords: ['christmas', 'xmas', 'gold', 'luxury', 'tree', 'minimal', 'holiday'],
    svgData: wrapSvg(`
      <defs>
        <linearGradient id="xgt_g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#eab308"/><stop offset="100%" stop-color="#a16207"/>
        </linearGradient>
      </defs>
      <polygon points="60,12 20,100 100,100" fill="none" stroke="url(#xgt_g)" stroke-width="5" stroke-linejoin="round"/>
      <path d="M34 80 Q60 66 86 80 M42 60 Q60 48 78 60 M50 40 Q60 32 70 40" fill="none" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="60,4 63,11 71,11 65,16 67,23 60,19 53,23 55,16 49,11 57,11" fill="#fef08a"/>
      <rect x="54" y="100" width="12" height="12" rx="2" fill="#ca8a04"/>
    `),
  },
  {
    id: 'xmas-minimal-tree',
    name: 'Geometric Modern Tree',
    keywords: ['christmas', 'xmas', 'tree', 'geometric', 'modern', 'vector'],
    svgData: wrapSvg(`
      <rect x="55" y="94" width="10" height="16" rx="2" fill="#92400e"/>
      <polygon points="60,14 34,50 86,50" fill="#22c55e"/>
      <polygon points="60,38 24,74 96,74" fill="#16a34a"/>
      <polygon points="60,62 16,96 104,96" fill="#15803d"/>
      <circle cx="60" cy="12" r="6" fill="#facc15"/>
    `),
  },
  {
    id: 'xmas-holly-sprig',
    name: 'Festive Holly & Berries',
    keywords: ['christmas', 'xmas', 'holly', 'berries', 'leaf', 'holiday', 'decor'],
    svgData: wrapSvg(`
      <path d="M60 60 C38 30 14 40 16 66 C34 62 46 72 60 60 Z" fill="#15803d" stroke="#14532d" stroke-width="2"/>
      <path d="M60 60 C82 30 106 40 104 66 C86 62 74 72 60 60 Z" fill="#16a34a" stroke="#14532d" stroke-width="2"/>
      <path d="M60 60 C46 84 52 106 60 110 C68 106 74 84 60 60 Z" fill="#166534"/>
      <circle cx="52" cy="58" r="10" fill="#dc2626"/><circle cx="68" cy="58" r="10" fill="#ef4444"/><circle cx="60" cy="46" r="10" fill="#b91c1c"/>
      <circle cx="49" cy="55" r="2.5" fill="#fecaca"/><circle cx="65" cy="55" r="2.5" fill="#fecaca"/><circle cx="57" cy="43" r="2.5" fill="#fecaca"/>
    `),
  },
  {
    id: 'xmas-wreath',
    name: 'Christmas Wreath & Bow',
    keywords: ['christmas', 'xmas', 'wreath', 'bow', 'holiday', 'door', 'garland'],
    svgData: wrapSvg(`
      <circle cx="60" cy="62" r="38" fill="none" stroke="#14532d" stroke-width="20"/>
      <circle cx="60" cy="62" r="38" fill="none" stroke="#16a34a" stroke-width="12" stroke-dasharray="14 8"/>
      <circle cx="28" cy="46" r="4" fill="#ef4444"/><circle cx="92" cy="46" r="4" fill="#ef4444"/>
      <circle cx="26" cy="76" r="4" fill="#facc15"/><circle cx="94" cy="76" r="4" fill="#facc15"/>
      <circle cx="60" cy="100" r="4.5" fill="#ef4444"/>
      <path d="M60 26 C42 8 28 24 48 32 Z" fill="#dc2626"/>
      <path d="M60 26 C78 8 92 24 72 32 Z" fill="#ef4444"/>
      <circle cx="60" cy="27" r="6" fill="#991b1b"/>
    `),
  },
  {
    id: 'xmas-mistletoe',
    name: 'Mistletoe Ribbon',
    keywords: ['christmas', 'xmas', 'mistletoe', 'holiday', 'romance', 'leaf'],
    svgData: wrapSvg(`
      <path d="M60 22 L42 64 M60 22 L78 64 M60 22 L60 76" stroke="#15803d" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="36" cy="64" rx="14" ry="8" fill="#16a34a" transform="rotate(-30 36 64)"/>
      <ellipse cx="84" cy="64" rx="14" ry="8" fill="#16a34a" transform="rotate(30 84 64)"/>
      <ellipse cx="48" cy="84" rx="12" ry="7" fill="#22c55e" transform="rotate(-15 48 84)"/>
      <ellipse cx="72" cy="84" rx="12" ry="7" fill="#22c55e" transform="rotate(15 72 84)"/>
      <circle cx="52" cy="72" r="5" fill="#f8fafc"/><circle cx="68" cy="72" r="5" fill="#f8fafc"/><circle cx="60" cy="80" r="5" fill="#e2e8f0"/>
      <path d="M60 22 C46 10 38 22 52 26 Z M60 22 C74 10 82 22 68 26 Z" fill="#dc2626"/>
    `),
  },

  // ── 2. ORNAMENTS & BAUBLES (8) ─────────────────────────────────────────────
  {
    id: 'xmas-bauble-red',
    name: 'Ruby Red Ornament',
    keywords: ['christmas', 'xmas', 'ornament', 'bauble', 'red', 'ball', 'holiday'],
    svgData: buildBauble('xbr', '#fb7185', '#991b1b'),
  },
  {
    id: 'xmas-bauble-gold',
    name: 'Metallic Gold Ornament',
    keywords: ['christmas', 'xmas', 'ornament', 'bauble', 'gold', 'luxury', 'holiday'],
    svgData: buildBauble(
      'xbg',
      '#fef08a',
      '#a16207',
      '<path d="M22 68 Q60 52 98 68" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.5"/>'
    ),
  },
  {
    id: 'xmas-bauble-emerald',
    name: 'Emerald Striped Bauble',
    keywords: ['christmas', 'xmas', 'ornament', 'bauble', 'green', 'emerald', 'holiday'],
    svgData: buildBauble(
      'xbe',
      '#4ade80',
      '#14532d',
      '<path d="M20 62 L100 62 M20 76 L100 76" stroke="#facc15" stroke-width="4" opacity="0.85"/>'
    ),
  },
  {
    id: 'xmas-bauble-blue',
    name: 'Frost Blue Ornament',
    keywords: ['christmas', 'xmas', 'ornament', 'bauble', 'blue', 'winter', 'snow'],
    svgData: buildBauble(
      'xbb',
      '#7dd3fc',
      '#1e3a8a',
      '<circle cx="60" cy="68" r="14" fill="none" stroke="#e0f2fe" stroke-width="2.5" stroke-dasharray="4 3"/>'
    ),
  },
  {
    id: 'xmas-bauble-violet',
    name: 'Royal Violet Ornament',
    keywords: ['christmas', 'xmas', 'ornament', 'bauble', 'purple', 'royal', 'party'],
    svgData: buildBauble(
      'xbv',
      '#c084fc',
      '#581c87',
      '<polygon points="60,52 64,62 75,62 66,68 69,78 60,72 51,78 54,68 45,62 56,62" fill="#fde047"/>'
    ),
  },
  {
    id: 'xmas-ornament-trio',
    name: 'Hanging Ornament Trio',
    keywords: ['christmas', 'xmas', 'ornaments', 'hanging', 'header', 'decor', 'gold'],
    svgData: wrapSvg(`
      <line x1="28" y1="0" x2="28" y2="56" stroke="#facc15" stroke-width="2"/>
      <line x1="60" y1="0" x2="60" y2="34" stroke="#facc15" stroke-width="2"/>
      <line x1="92" y1="0" x2="92" y2="66" stroke="#facc15" stroke-width="2"/>
      <circle cx="28" cy="74" r="18" fill="#dc2626"/>
      <circle cx="60" cy="54" r="20" fill="#eab308"/>
      <circle cx="92" cy="84" r="16" fill="#16a34a"/>
      <circle cx="23" cy="68" r="4" fill="#ffffff" opacity="0.35"/>
      <circle cx="54" cy="47" r="4.5" fill="#ffffff" opacity="0.35"/>
      <circle cx="88" cy="79" r="3.5" fill="#ffffff" opacity="0.35"/>
    `),
  },
  {
    id: 'xmas-star-ornament',
    name: 'Silver Star Ornament',
    keywords: ['christmas', 'xmas', 'star', 'silver', 'ornament', 'holiday'],
    svgData: wrapSvg(`
      <line x1="60" y1="4" x2="60" y2="24" stroke="#cbd5e1" stroke-width="3"/>
      <polygon points="60,22 72,48 100,52 80,71 85,100 60,86 35,100 40,71 20,52 48,48" fill="#e2e8f0" stroke="#94a3b8" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="60,34 67,51 84,54 72,66 75,83 60,75 45,83 48,66 36,54 53,51" fill="#ffffff"/>
    `),
  },
  {
    id: 'xmas-icicle-drop',
    name: 'Crystal Icicle Ornament',
    keywords: ['christmas', 'xmas', 'icicle', 'winter', 'ice', 'crystal', 'frost'],
    svgData: wrapSvg(`
      <defs>
        <linearGradient id="xic_g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e0f2fe"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <polygon points="60,12 78,44 60,112 42,44" fill="url(#xic_g)" stroke="#ffffff" stroke-width="2"/>
      <line x1="60" y1="12" x2="60" y2="112" stroke="#ffffff" stroke-width="1.5" opacity="0.7"/>
    `),
  },

  // ── 3. GIFTS & RIBBONS (7) ─────────────────────────────────────────────────
  {
    id: 'xmas-gift-red',
    name: 'Classic Red Gift Box',
    keywords: ['christmas', 'xmas', 'gift', 'present', 'box', 'red', 'gold', 'sale'],
    svgData: buildGiftBox('xgr', '#ef4444', '#991b1b', '#facc15'),
  },
  {
    id: 'xmas-gift-emerald',
    name: 'Emerald Holiday Gift',
    keywords: ['christmas', 'xmas', 'gift', 'present', 'box', 'green', 'holiday'],
    svgData: buildGiftBox('xge', '#22c55e', '#14532d', '#ef4444'),
  },
  {
    id: 'xmas-gift-luxury',
    name: 'Luxury Black & Gold Gift',
    keywords: ['christmas', 'xmas', 'gift', 'luxury', 'black', 'gold', 'vip'],
    svgData: buildGiftBox('xgl', '#27272a', '#09090b', '#facc15'),
  },
  {
    id: 'xmas-gift-violet',
    name: 'Festive Purple Gift Box',
    keywords: ['christmas', 'xmas', 'gift', 'present', 'purple', 'bonus', 'promo'],
    svgData: buildGiftBox('xgv', '#8b5cf6', '#4c1d95', '#34d399'),
  },
  {
    id: 'xmas-gift-stack',
    name: 'Stacked Holiday Gifts',
    keywords: ['christmas', 'xmas', 'gifts', 'presents', 'stack', 'holiday', 'promo'],
    svgData: wrapSvg(`
      <rect x="16" y="64" width="88" height="44" rx="6" fill="#dc2626"/>
      <rect x="54" y="64" width="12" height="44" fill="#facc15"/>
      <rect x="30" y="34" width="60" height="30" rx="5" fill="#16a34a"/>
      <rect x="55" y="34" width="10" height="30" fill="#ffffff"/>
      <path d="M60 34 C46 16 34 26 48 34 Z M60 34 C74 16 86 26 72 34 Z" fill="#facc15"/>
    `),
  },
  {
    id: 'xmas-velvet-bow',
    name: 'Velvet Crimson Bow',
    keywords: ['christmas', 'xmas', 'bow', 'ribbon', 'red', 'gift', 'decor'],
    svgData: wrapSvg(`
      <path d="M60 52 C28 18 8 44 36 66 C44 68 54 62 60 52 Z" fill="#dc2626"/>
      <path d="M60 52 C92 18 112 44 84 66 C76 68 66 62 60 52 Z" fill="#ef4444"/>
      <polygon points="50,58 30,108 46,98 56,108 60,62" fill="#b91c1c"/>
      <polygon points="70,58 90,108 74,98 64,108 60,62" fill="#991b1b"/>
      <circle cx="60" cy="54" r="11" fill="#7f1d1d" stroke="#fca5a5" stroke-width="2"/>
    `),
  },
  {
    id: 'xmas-gold-ribbon-banner',
    name: 'Satin Gold Ribbon Banner',
    keywords: ['christmas', 'xmas', 'ribbon', 'banner', 'gold', 'label', 'holiday'],
    svgData: wrapSvg(
      `
      <polygon points="8,44 32,44 32,82 8,82 20,63" fill="#b45309"/>
      <polygon points="172,44 148,44 148,82 172,82 160,63" fill="#b45309"/>
      <rect x="26" y="34" width="128" height="44" rx="6" fill="#facc15" stroke="#fef08a" stroke-width="2.5"/>
    `,
      '0 0 180 120'
    ),
  },

  // ── 4. SANTA, CHARACTERS & HOLIDAY ICONS (8) ───────────────────────────────
  {
    id: 'xmas-santa-hat',
    name: 'Santa Claus Hat',
    keywords: ['christmas', 'xmas', 'santa', 'hat', 'red', 'holiday', 'avatar'],
    svgData: wrapSvg(`
      <path d="M22 82 C26 30 68 18 96 42 C82 44 74 58 84 82 Z" fill="#dc2626"/>
      <rect x="16" y="76" width="76" height="20" rx="10" fill="#f8fafc"/>
      <circle cx="98" cy="46" r="12" fill="#f8fafc"/>
    `),
  },
  {
    id: 'xmas-santa-sleigh',
    name: 'Santa Sleigh Silhouette',
    keywords: ['christmas', 'xmas', 'santa', 'sleigh', 'gold', 'night', 'silhouette'],
    svgData: wrapSvg(
      `
      <path d="M24 84 Q88 94 152 78 M36 82 L44 64 M124 82 L130 62" stroke="#facc15" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M32 42 C40 68 60 72 96 72 L136 72 C146 72 154 58 148 48 C134 56 116 56 96 52 C74 48 56 32 32 42 Z" fill="#dc2626" stroke="#facc15" stroke-width="3"/>
      <circle cx="72" cy="42" r="12" fill="#facc15"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'xmas-reindeer-face',
    name: 'Rudolph Reindeer',
    keywords: ['christmas', 'xmas', 'reindeer', 'rudolph', 'deer', 'holiday', 'cute'],
    svgData: wrapSvg(`
      <path d="M38 38 L24 14 M30 24 L18 24 M82 38 L96 14 M90 24 L102 24" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="60" cy="66" rx="34" ry="38" fill="#b45309"/>
      <ellipse cx="60" cy="78" rx="22" ry="18" fill="#fde68a"/>
      <circle cx="46" cy="56" r="4.5" fill="#18181b"/><circle cx="74" cy="56" r="4.5" fill="#18181b"/>
      <circle cx="60" cy="72" r="10" fill="#ef4444"/><circle cx="57" cy="69" r="3" fill="#fecaca"/>
    `),
  },
  {
    id: 'xmas-reindeer-antlers',
    name: 'Gold Antlers Emblem',
    keywords: ['christmas', 'xmas', 'antlers', 'reindeer', 'gold', 'luxury', 'logo'],
    svgData: wrapSvg(`
      <path d="M48 92 C28 74 16 48 22 18 M28 52 L10 42 M34 68 L14 66 M36 38 L26 26" stroke="#facc15" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M72 92 C92 74 104 48 98 18 M92 52 L110 42 M86 68 L106 66 M84 38 L94 26" stroke="#facc15" stroke-width="6" fill="none" stroke-linecap="round"/>
      <circle cx="60" cy="96" r="8" fill="#dc2626"/>
    `),
  },
  {
    id: 'xmas-snowman',
    name: 'Winter Snowman',
    keywords: ['christmas', 'xmas', 'snowman', 'winter', 'snow', 'scarf', 'holiday'],
    svgData: wrapSvg(`
      <circle cx="60" cy="84" r="28" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
      <circle cx="60" cy="46" r="19" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="44" y="14" width="32" height="16" rx="3" fill="#18181b"/>
      <rect x="36" y="28" width="48" height="6" rx="3" fill="#18181b"/>
      <rect x="44" y="24" width="32" height="4" fill="#dc2626"/>
      <rect x="42" y="60" width="36" height="8" rx="4" fill="#dc2626"/>
      <polygon points="60,46 76,50 60,52" fill="#f97316"/>
      <circle cx="53" cy="42" r="2.5" fill="#18181b"/><circle cx="67" cy="42" r="2.5" fill="#18181b"/>
      <circle cx="60" cy="78" r="3" fill="#18181b"/><circle cx="60" cy="90" r="3" fill="#18181b"/>
    `),
  },
  {
    id: 'xmas-gingerbread',
    name: 'Gingerbread Cookie',
    keywords: ['christmas', 'xmas', 'gingerbread', 'cookie', 'sweet', 'bakery', 'holiday'],
    svgData: wrapSvg(`
      <circle cx="60" cy="34" r="18" fill="#b45309"/>
      <rect x="44" y="50" width="32" height="34" rx="10" fill="#b45309"/>
      <rect x="20" y="52" width="80" height="14" rx="7" fill="#b45309"/>
      <rect x="42" y="76" width="14" height="32" rx="7" fill="#b45309"/>
      <rect x="64" y="76" width="14" height="32" rx="7" fill="#b45309"/>
      <circle cx="53" cy="31" r="2.5" fill="#ffffff"/><circle cx="67" cy="31" r="2.5" fill="#ffffff"/>
      <path d="M52 40 Q60 46 68 40" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="60" cy="60" r="3.5" fill="#ef4444"/><circle cx="60" cy="72" r="3.5" fill="#22c55e"/>
    `),
  },
  {
    id: 'xmas-elf-hat',
    name: 'Festive Elf Hat',
    keywords: ['christmas', 'xmas', 'elf', 'hat', 'green', 'holiday', 'fun'],
    svgData: wrapSvg(`
      <path d="M24 84 C32 34 62 18 98 30 C78 44 74 62 88 84 Z" fill="#16a34a"/>
      <polygon points="20,84 36,68 48,84 60,68 72,84 84,68 96,84 96,94 20,94" fill="#dc2626"/>
      <circle cx="98" cy="32" r="9" fill="#facc15"/>
    `),
  },
  {
    id: 'xmas-nutcracker-emblem',
    name: 'Nutcracker Crown Crest',
    keywords: ['christmas', 'xmas', 'crown', 'nutcracker', 'royal', 'gold', 'holiday'],
    svgData: wrapSvg(`
      <polygon points="18,86 26,34 46,56 60,22 74,56 94,34 102,86" fill="#eab308" stroke="#fef08a" stroke-width="3" stroke-linejoin="round"/>
      <rect x="18" y="86" width="84" height="14" rx="4" fill="#dc2626"/>
      <circle cx="60" cy="68" r="7" fill="#ef4444"/><circle cx="38" cy="72" r="5" fill="#22c55e"/><circle cx="82" cy="72" r="5" fill="#22c55e"/>
    `),
  },

  // ── 5. LIGHTS, SNOW & WINTER (8) ───────────────────────────────────────────
  {
    id: 'xmas-snowflake-crystal',
    name: 'Crystal Snowflake',
    keywords: ['christmas', 'xmas', 'snowflake', 'snow', 'winter', 'ice', 'frost'],
    svgData: wrapSvg(`
      <g stroke="#bae6fd" stroke-width="4.5" stroke-linecap="round">
        <line x1="60" y1="12" x2="60" y2="108"/>
        <line x1="18" y1="36" x2="102" y2="84"/>
        <line x1="18" y1="84" x2="102" y2="36"/>
        <path d="M50 24 L60 34 L70 24 M50 96 L60 86 L70 96" fill="none"/>
        <path d="M26 50 L38 48 L34 36 M94 70 L82 72 L86 84" fill="none"/>
        <path d="M34 84 L38 72 L26 70 M86 36 L82 48 L94 50" fill="none"/>
      </g>
      <circle cx="60" cy="60" r="8" fill="#ffffff"/>
    `),
  },
  {
    id: 'xmas-snowflake-gold',
    name: 'Gold Star Snowflake',
    keywords: ['christmas', 'xmas', 'snowflake', 'gold', 'luxury', 'winter', 'sparkle'],
    svgData: wrapSvg(`
      <g stroke="#fde047" stroke-width="4" stroke-linecap="round">
        <line x1="60" y1="10" x2="60" y2="110"/><line x1="10" y1="60" x2="110" y2="60"/>
        <line x1="24" y1="24" x2="96" y2="96"/><line x1="96" y1="24" x2="24" y2="96"/>
      </g>
      <polygon points="60,40 66,54 80,60 66,66 60,80 54,66 40,60 54,54" fill="#fef08a"/>
    `),
  },
  {
    id: 'xmas-snow-globe',
    name: 'Holiday Snow Globe',
    keywords: ['christmas', 'xmas', 'snow globe', 'winter', 'tree', 'gift', 'glass'],
    svgData: wrapSvg(`
      <circle cx="60" cy="52" r="40" fill="#0ea5e9" fill-opacity="0.25" stroke="#bae6fd" stroke-width="3.5"/>
      <polygon points="60,26 42,66 78,66" fill="#15803d"/>
      <circle cx="42" cy="36" r="2.5" fill="#ffffff"/><circle cx="78" cy="40" r="2.5" fill="#ffffff"/>
      <circle cx="36" cy="54" r="2" fill="#ffffff"/><circle cx="84" cy="56" r="2" fill="#ffffff"/>
      <path d="M28 74 Q60 66 92 74 L96 86 L24 86 Z" fill="#f8fafc"/>
      <rect x="26" y="84" width="68" height="22" rx="6" fill="#991b1b"/>
      <rect x="42" y="91" width="36" height="8" rx="3" fill="#facc15"/>
    `),
  },
  {
    id: 'xmas-fairy-lights',
    name: 'Festive Fairy Lights',
    keywords: ['christmas', 'xmas', 'lights', 'fairy', 'string', 'garland', 'glow'],
    svgData: wrapSvg(
      `
      <path d="M6 36 Q48 76 90 42 Q132 76 174 36" fill="none" stroke="#334155" stroke-width="3.5"/>
      <ellipse cx="30" cy="58" rx="8" ry="13" fill="#ef4444"/>
      <ellipse cx="62" cy="64" rx="8" ry="13" fill="#facc15"/>
      <ellipse cx="90" cy="54" rx="8" ry="13" fill="#22c55e"/>
      <ellipse cx="118" cy="64" rx="8" ry="13" fill="#38bdf8"/>
      <ellipse cx="150" cy="58" rx="8" ry="13" fill="#f43f5e"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'xmas-north-star',
    name: 'Bethlehem North Star',
    keywords: ['christmas', 'xmas', 'star', 'bethlehem', 'church', 'carol', 'gold'],
    svgData: wrapSvg(`
      <defs>
        <radialGradient id="xns_g" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="60" cy="56" r="44" fill="url(#xns_g)" opacity="0.55"/>
      <path d="M60 6 L66 48 L108 56 L66 64 L60 114 L54 64 L12 56 L54 48 Z" fill="#fef08a"/>
      <path d="M60 28 L64 52 L86 56 L64 60 L60 86 L56 60 L34 56 L56 52 Z" fill="#ffffff"/>
    `),
  },
  {
    id: 'xmas-gold-comet',
    name: 'Sparkling Gold Comet',
    keywords: ['christmas', 'xmas', 'comet', 'shooting star', 'gold', 'sparkle'],
    svgData: wrapSvg(
      `
      <path d="M16 90 Q70 76 132 36" stroke="#fde047" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.7"/>
      <path d="M28 96 Q80 86 134 44" stroke="#f59e0b" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.5"/>
      <polygon points="140,18 146,32 162,34 150,44 153,60 140,52 127,60 130,44 118,34 134,32" fill="#fef08a"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'xmas-sparkle-cluster',
    name: 'Holiday Gold Sparkles',
    keywords: ['christmas', 'xmas', 'sparkle', 'glitter', 'stars', 'gold', 'new year'],
    svgData: wrapSvg(`
      <path d="M44 16 L49 38 L70 44 L49 50 L44 72 L39 50 L18 44 L39 38 Z" fill="#facc15"/>
      <path d="M88 52 L92 66 L106 70 L92 74 L88 88 L84 74 L70 70 L84 66 Z" fill="#fef08a"/>
      <path d="M42 82 L44 92 L54 94 L44 96 L42 106 L40 96 L30 94 L40 92 Z" fill="#fde047"/>
      <circle cx="84" cy="28" r="4" fill="#ffffff"/>
    `),
  },
  {
    id: 'xmas-cozy-mitten',
    name: 'Cozy Winter Mitten',
    keywords: ['christmas', 'xmas', 'mitten', 'winter', 'cozy', 'red', 'cold'],
    svgData: wrapSvg(`
      <path d="M40 34 C40 16 82 16 82 34 L82 82 L40 82 Z" fill="#dc2626"/>
      <path d="M40 52 C22 46 18 66 36 72 L46 72 Z" fill="#b91c1c"/>
      <rect x="34" y="80" width="54" height="20" rx="8" fill="#f8fafc"/>
      <circle cx="60" cy="48" r="8" fill="none" stroke="#fef08a" stroke-width="2.5" stroke-dasharray="3 3"/>
    `),
  },

  // ── 6. BELLS, CANDLES & TREATS (6) ─────────────────────────────────────────
  {
    id: 'xmas-jingle-bells',
    name: 'Golden Jingle Bells',
    keywords: ['christmas', 'xmas', 'bells', 'jingle', 'gold', 'music', 'carol'],
    svgData: wrapSvg(`
      <g transform="rotate(-18 46 62)">
        <path d="M46 28 C30 28 24 52 20 76 L72 76 C68 52 62 28 46 28 Z" fill="#eab308"/>
        <circle cx="46" cy="80" r="7" fill="#a16207"/>
      </g>
      <g transform="rotate(18 76 62)">
        <path d="M76 28 C60 28 54 52 50 76 L102 76 C98 52 92 28 76 28 Z" fill="#facc15"/>
        <circle cx="76" cy="80" r="7" fill="#a16207"/>
      </g>
      <path d="M60 26 C44 10 34 24 50 30 Z M60 26 C76 10 86 24 70 30 Z" fill="#dc2626"/>
    `),
  },
  {
    id: 'xmas-festive-candle',
    name: 'Holiday Glow Candle',
    keywords: ['christmas', 'xmas', 'candle', 'flame', 'church', 'carol', 'warm'],
    svgData: wrapSvg(`
      <circle cx="60" cy="24" r="18" fill="#fef08a" opacity="0.35"/>
      <path d="M60 8 C68 20 68 32 60 36 C52 32 52 20 60 8 Z" fill="#f59e0b"/>
      <path d="M60 16 C64 23 64 30 60 33 C56 30 56 23 60 16 Z" fill="#fef08a"/>
      <rect x="42" y="40" width="36" height="62" rx="6" fill="#dc2626"/>
      <path d="M42 46 Q50 56 56 46 Q64 58 72 46 L78 46 L78 40 L42 40 Z" fill="#f8fafc"/>
      <ellipse cx="60" cy="104" rx="34" ry="8" fill="#eab308"/>
    `),
  },
  {
    id: 'xmas-candy-cane',
    name: 'Peppermint Candy Cane',
    keywords: ['christmas', 'xmas', 'candy', 'cane', 'peppermint', 'sweet', 'red'],
    svgData: wrapSvg(`
      <path d="M78 44 C78 16 42 16 42 44 L42 106" fill="none" stroke="#f8fafc" stroke-width="18" stroke-linecap="round"/>
      <path d="M78 44 C78 16 42 16 42 44 L42 106" fill="none" stroke="#dc2626" stroke-width="18" stroke-dasharray="12 12" stroke-linecap="butt"/>
    `),
  },
  {
    id: 'xmas-twin-candy-canes',
    name: 'Crossed Candy Canes & Bow',
    keywords: ['christmas', 'xmas', 'candy', 'canes', 'bow', 'holiday', 'sweet'],
    svgData: wrapSvg(`
      <g transform="rotate(-20 60 60)">
        <path d="M74 36 C74 16 48 16 48 36 L48 102" fill="none" stroke="#f8fafc" stroke-width="12" stroke-linecap="round"/>
        <path d="M74 36 C74 16 48 16 48 36 L48 102" fill="none" stroke="#dc2626" stroke-width="12" stroke-dasharray="9 9"/>
      </g>
      <g transform="rotate(20 60 60)">
        <path d="M46 36 C46 16 72 16 72 36 L72 102" fill="none" stroke="#f8fafc" stroke-width="12" stroke-linecap="round"/>
        <path d="M46 36 C46 16 72 16 72 36 L72 102" fill="none" stroke="#16a34a" stroke-width="12" stroke-dasharray="9 9"/>
      </g>
      <circle cx="60" cy="60" r="10" fill="#dc2626"/>
    `),
  },
  {
    id: 'xmas-stocking',
    name: 'Christmas Stocking',
    keywords: ['christmas', 'xmas', 'stocking', 'sock', 'fireplace', 'gift', 'red'],
    svgData: wrapSvg(`
      <path d="M44 26 L78 26 L78 72 C78 92 64 104 42 104 C26 104 20 92 26 80 C30 72 44 68 44 60 Z" fill="#dc2626"/>
      <rect x="38" y="14" width="46" height="18" rx="6" fill="#f8fafc"/>
      <path d="M24 88 C32 82 40 92 38 104" fill="#16a34a" opacity="0.9"/>
    `),
  },
  {
    id: 'xmas-hot-cocoa',
    name: 'Festive Hot Cocoa Mug',
    keywords: ['christmas', 'xmas', 'cocoa', 'coffee', 'mug', 'drink', 'winter'],
    svgData: wrapSvg(`
      <path d="M46 28 Q42 18 48 12 M62 28 Q58 18 64 12 M76 28 Q72 18 78 12" stroke="#e2e8f0" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M88 48 C106 48 106 82 88 82" fill="none" stroke="#dc2626" stroke-width="9" stroke-linecap="round"/>
      <rect x="26" y="38" width="64" height="62" rx="12" fill="#dc2626"/>
      <ellipse cx="58" cy="40" rx="28" ry="8" fill="#78350f"/>
      <rect x="44" y="34" width="10" height="8" rx="3" fill="#f8fafc"/>
      <rect x="58" y="36" width="10" height="8" rx="3" fill="#f8fafc"/>
      <circle cx="58" cy="70" r="10" fill="none" stroke="#fef08a" stroke-width="2.5"/>
    `),
  },

  // ── 7. PROMO BADGES, SEALS & FESTIVE STICKERS (12) ─────────────────────────
  {
    id: 'xmas-badge-merry',
    name: 'Merry Christmas Banner',
    keywords: ['christmas', 'xmas', 'merry', 'banner', 'badge', 'holiday', 'text'],
    svgData: buildFestiveBadge('xbm', 'MERRY', 'CHRISTMAS', '#b91c1c', '#7f1d1d', '#facc15'),
  },
  {
    id: 'xmas-badge-holidays',
    name: 'Happy Holidays Seal',
    keywords: ['christmas', 'xmas', 'happy', 'holidays', 'badge', 'green', 'gold'],
    svgData: buildFestiveBadge('xbh', 'HAPPY', 'HOLIDAYS', '#15803d', '#064e3b', '#facc15'),
  },
  {
    id: 'xmas-badge-sale',
    name: 'XMAS SALE Burst Badge',
    keywords: ['christmas', 'xmas', 'sale', 'discount', 'promo', 'badge', 'shop'],
    svgData: buildFestiveBadge('xbs', 'XMAS SALE', 'UP TO 50% OFF', '#dc2626', '#991b1b', '#fde047'),
  },
  {
    id: 'xmas-badge-dec25',
    name: 'DEC 25 Date Stamp',
    keywords: ['christmas', 'xmas', 'dec 25', 'date', 'calendar', 'flyer', 'event'],
    svgData: wrapSvg(`
      <rect x="14" y="16" width="92" height="90" rx="18" fill="#ffffff" stroke="#dc2626" stroke-width="4"/>
      <path d="M14 34 C14 24 22 16 32 16 L88 16 C98 16 106 24 106 34 L106 44 L14 44 Z" fill="#dc2626"/>
      <text x="60" y="36" text-anchor="middle" font-family="Inter, sans-serif" font-weight="900" font-size="16" fill="#ffffff" letter-spacing="2">DEC</text>
      <text x="60" y="90" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="44" fill="#0f172a">25</text>
    `),
  },
  {
    id: 'xmas-badge-holiday-drop',
    name: 'Holiday Drop Streetwear Tag',
    keywords: ['christmas', 'xmas', 'holiday', 'drop', 'streetwear', 'merch', 'badge'],
    svgData: buildFestiveBadge('xbhd', 'HOLIDAY DROP', 'LIMITED', '#09090b', '#18181b', '#4ade80'),
  },
  {
    id: 'xmas-badge-gift-voucher',
    name: 'Gold Gift Voucher Ticket',
    keywords: ['christmas', 'xmas', 'gift', 'voucher', 'coupon', 'ticket', 'gold'],
    svgData: buildFestiveBadge('xbgv', 'GIFT VOUCHER', 'SPECIAL OFFER', '#ca8a04', '#854d0e', '#fef08a'),
  },
  {
    id: 'xmas-badge-carol-night',
    name: 'Carol Night Church Emblem',
    keywords: ['christmas', 'xmas', 'carol', 'church', 'night', 'event', 'gold'],
    svgData: buildFestiveBadge('xbcn', 'CAROL NIGHT', 'LIVE WORSHIP', '#1e1b4b', '#0f172a', '#facc15'),
  },
  {
    id: 'xmas-badge-seasons',
    name: 'Seasons Greetings Pill',
    keywords: ['christmas', 'xmas', 'seasons', 'greetings', 'card', 'holiday'],
    svgData: buildFestiveBadge('xbsg', "SEASON'S", 'GREETINGS', '#065f46', '#022c22', '#fef08a'),
  },
  {
    id: 'xmas-badge-newyear',
    name: 'Happy New Year 2027 Badge',
    keywords: ['christmas', 'xmas', 'new year', '2027', 'party', 'gold', 'celebration'],
    svgData: buildFestiveBadge('xbny', 'HAPPY NEW YEAR', '2027', '#09090b', '#27272a', '#facc15'),
  },
  {
    id: 'xmas-badge-detty-dec',
    name: 'Detty Dec Festive Badge',
    keywords: ['christmas', 'xmas', 'detty', 'december', 'lagos', 'party', 'club'],
    svgData: buildFestiveBadge('xbdd', 'DETTY DEC', 'LAGOS EDITION', '#09090b', '#14532d', '#39ff14'),
  },
  {
    id: 'xmas-badge-free-gift',
    name: 'Free Gift Promo Pill',
    keywords: ['christmas', 'xmas', 'free', 'gift', 'promo', 'ecommerce', 'badge'],
    svgData: buildFestiveBadge('xbfg', 'FREE GIFT', 'INSIDE', '#e11d48', '#881337', '#fde047'),
  },
  {
    id: 'xmas-badge-santa-approved',
    name: 'North Pole Circular Seal',
    keywords: ['christmas', 'xmas', 'north pole', 'stamp', 'seal', 'santa', 'badge'],
    svgData: wrapSvg(`
      <circle cx="60" cy="60" r="50" fill="#991b1b" stroke="#facc15" stroke-width="4"/>
      <circle cx="60" cy="60" r="42" fill="none" stroke="#fef08a" stroke-width="1.5" stroke-dasharray="4 3"/>
      <text x="60" y="54" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="13" fill="#fef08a" letter-spacing="1.5">NORTH POLE</text>
      <text x="60" y="74" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff" letter-spacing="1">APPROVED</text>
    `),
  },

  // ── 8. EXTRA FESTIVE DECOR, FRAMES & DIVIDERS (8) — TOTAL 56 ASSETS ────────
  {
    id: 'xmas-champagne-glasses',
    name: 'New Year Champagne Toast',
    keywords: ['christmas', 'xmas', 'champagne', 'toast', 'new year', 'party', 'gold'],
    svgData: wrapSvg(`
      <g transform="rotate(-14 44 62)">
        <path d="M34 24 L54 24 L50 62 C49 70 39 70 38 62 Z" fill="#fde047" stroke="#ffffff" stroke-width="2"/>
        <line x1="44" y1="68" x2="44" y2="98" stroke="#facc15" stroke-width="3.5"/>
        <line x1="34" y1="98" x2="54" y2="98" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
      </g>
      <g transform="rotate(14 76 62)">
        <path d="M66 24 L86 24 L82 62 C81 70 71 70 70 62 Z" fill="#fef08a" stroke="#ffffff" stroke-width="2"/>
        <line x1="76" y1="68" x2="76" y2="98" stroke="#facc15" stroke-width="3.5"/>
        <line x1="66" y1="98" x2="86" y2="98" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
      </g>
      <circle cx="60" cy="16" r="4" fill="#ffffff"/><circle cx="50" cy="12" r="2.5" fill="#fde047"/><circle cx="70" cy="12" r="2.5" fill="#fde047"/>
    `),
  },
  {
    id: 'xmas-pinecone',
    name: 'Winter Pinecone',
    keywords: ['christmas', 'xmas', 'pinecone', 'winter', 'nature', 'decor'],
    svgData: wrapSvg(`
      <ellipse cx="60" cy="64" rx="28" ry="40" fill="#78350f"/>
      <path d="M36 48 Q60 62 84 48 M32 66 Q60 80 88 66 M38 84 Q60 96 82 84" stroke="#b45309" stroke-width="4" fill="none"/>
      <path d="M40 34 Q60 44 80 34" stroke="#d97706" stroke-width="3.5" fill="none"/>
      <rect x="56" y="14" width="8" height="14" rx="3" fill="#451a03"/>
    `),
  },
  {
    id: 'xmas-poinsettia',
    name: 'Red Poinsettia Flower',
    keywords: ['christmas', 'xmas', 'poinsettia', 'flower', 'red', 'holiday', 'floral'],
    svgData: wrapSvg(`
      <g fill="#dc2626">
        <ellipse cx="60" cy="28" rx="12" ry="24"/>
        <ellipse cx="60" cy="92" rx="12" ry="24"/>
        <ellipse cx="28" cy="60" rx="24" ry="12"/>
        <ellipse cx="92" cy="60" rx="24" ry="12"/>
      </g>
      <g fill="#ef4444" transform="rotate(45 60 60)">
        <ellipse cx="60" cy="30" rx="10" ry="20"/>
        <ellipse cx="60" cy="90" rx="10" ry="20"/>
        <ellipse cx="30" cy="60" rx="20" ry="10"/>
        <ellipse cx="90" cy="60" rx="20" ry="10"/>
      </g>
      <circle cx="60" cy="60" r="10" fill="#facc15"/>
    `),
  },
  {
    id: 'xmas-gold-divider',
    name: 'Festive Gold Star Divider',
    keywords: ['christmas', 'xmas', 'divider', 'line', 'gold', 'star', 'ornament'],
    svgData: wrapSvg(
      `
      <line x1="12" y1="60" x2="72" y2="60" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="108" y1="60" x2="168" y2="60" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="90,38 95,54 112,60 95,66 90,82 85,66 68,60 85,54" fill="#fef08a"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'xmas-garland-corner',
    name: 'Pine & Berry Corner Garland',
    keywords: ['christmas', 'xmas', 'garland', 'corner', 'frame', 'border', 'pine'],
    svgData: wrapSvg(`
      <path d="M12 108 Q16 24 108 12" fill="none" stroke="#15803d" stroke-width="16" stroke-linecap="round"/>
      <path d="M12 108 Q16 24 108 12" fill="none" stroke="#22c55e" stroke-width="8" stroke-dasharray="10 8" stroke-linecap="round"/>
      <circle cx="28" cy="56" r="6" fill="#ef4444"/><circle cx="56" cy="28" r="6" fill="#ef4444"/><circle cx="38" cy="38" r="5" fill="#facc15"/>
    `),
  },
  {
    id: 'xmas-gold-frame',
    name: 'Luxury Gold Holiday Frame',
    keywords: ['christmas', 'xmas', 'frame', 'border', 'gold', 'card', 'invitation'],
    svgData: wrapSvg(`
      <rect x="12" y="12" width="96" height="96" rx="14" fill="none" stroke="#eab308" stroke-width="4"/>
      <rect x="20" y="20" width="80" height="80" rx="10" fill="none" stroke="#fef08a" stroke-width="1.5" stroke-dasharray="5 4"/>
      <circle cx="12" cy="12" r="5" fill="#fef08a"/><circle cx="108" cy="12" r="5" fill="#fef08a"/>
      <circle cx="12" cy="108" r="5" fill="#fef08a"/><circle cx="108" cy="108" r="5" fill="#fef08a"/>
    `),
  },
  {
    id: 'xmas-snowfall-overlay',
    name: 'Snowfall Bokeh Cluster',
    keywords: ['christmas', 'xmas', 'snowfall', 'snow', 'bokeh', 'winter', 'dots'],
    svgData: wrapSvg(`
      <circle cx="24" cy="26" r="8" fill="#ffffff" opacity="0.85"/>
      <circle cx="72" cy="20" r="5" fill="#e0f2fe" opacity="0.75"/>
      <circle cx="96" cy="48" r="9" fill="#ffffff" opacity="0.65"/>
      <circle cx="48" cy="58" r="6" fill="#ffffff" opacity="0.9"/>
      <circle cx="22" cy="86" r="5" fill="#bae6fd" opacity="0.8"/>
      <circle cx="80" cy="92" r="10" fill="#ffffff" opacity="0.7"/>
      <circle cx="56" cy="100" r="4" fill="#ffffff" opacity="0.85"/>
    `),
  },
  {
    id: 'xmas-firework-burst',
    name: 'New Year Gold Firework',
    keywords: ['christmas', 'xmas', 'firework', 'new year', 'celebration', 'gold', 'party'],
    svgData: wrapSvg(`
      <g stroke="#facc15" stroke-width="3.5" stroke-linecap="round">
        <line x1="60" y1="14" x2="60" y2="38"/><line x1="60" y1="82" x2="60" y2="106"/>
        <line x1="14" y1="60" x2="38" y2="60"/><line x1="82" y1="60" x2="106" y2="60"/>
        <line x1="26" y1="26" x2="44" y2="44"/><line x1="76" y1="76" x2="94" y2="94"/>
        <line x1="94" y1="26" x2="76" y2="44"/><line x1="44" y1="76" x2="26" y2="94"/>
      </g>
      <circle cx="60" cy="60" r="7" fill="#fef08a"/>
      <circle cx="60" cy="10" r="3.5" fill="#f43f5e"/><circle cx="110" cy="60" r="3.5" fill="#38bdf8"/>
      <circle cx="60" cy="110" r="3.5" fill="#4ade80"/><circle cx="10" cy="60" r="3.5" fill="#f43f5e"/>
    `),
  },
];

export const CHRISTMAS_GRAPHIC_PACK: PremiumGraphicPack = {
  id: 'christmas-holiday',
  title: 'Christmas & Holiday',
  subtitle: '64 festive trees, ornaments, gifts, snow, bells & promo badges',
  accentColor: '#ef4444',
  badge: '64 NEW',
  items: CHRISTMAS_ASSETS,
};
