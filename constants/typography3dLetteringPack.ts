import type { PremiumGraphicAsset, PremiumGraphicPack } from './premiumGraphicPacks';
import { build3DTypographySvg, type Typography3DMaterial } from './studioAssetsLibrary';

/**
 * Ready-to-drop 3D Typography & Lettering Studio Packs (64 assets across 2 packs):
 * Covers all 8 classes: chrome letters, inflatable text, glass lettering, gold lettering,
 * graffiti, liquid metal, extruded numbers, and 3D symbols.
 * Isolated into its own lazy Vite chunk (`chunk-3d-typography-pack`).
 */

const make3DLetterAsset = (
  idx: number,
  id: string,
  name: string,
  char: string,
  material: Typography3DMaterial,
  keywords: string[]
): PremiumGraphicAsset => ({
  id,
  name,
  keywords: ['3d', 'typography', 'lettering', ...keywords],
  svgData: build3DTypographySvg(char, material, `tpk${idx}`),
});

export const TYPOGRAPHY_3D_LETTERING_PACKS: PremiumGraphicPack[] = [
  {
    id: 'typography-3d-chrome-gold-2027',
    title: '3D Chrome, Inflatable, Glass & Gold Letters',
    subtitle: '32 chrome letters, helium inflatable words, frosted prism glass & obsidian-gold lettering',
    accentColor: '#facc15',
    badge: '3D TYPE',
    items: [
      // Chrome Letters (8)
      make3DLetterAsset(1, 'tp3d-chr-a', 'Liquid Chrome Letter A', 'A', 'liquid-chrome', [
        'chrome',
        'letter',
        'a',
        'silver',
      ]),
      make3DLetterAsset(2, 'tp3d-chr-k', 'Razor Chrome Letter K', 'K', 'chrome-razor', [
        'chrome',
        'letter',
        'k',
        'y2k',
      ]),
      make3DLetterAsset(3, 'tp3d-chr-s', 'Chrome Drip Letter S', 'S', 'chrome-drip', ['chrome', 'letter', 's', 'drip']),
      make3DLetterAsset(4, 'tp3d-chr-x', 'Razor Chrome Letter X', 'X', 'chrome-razor', [
        'chrome',
        'letter',
        'x',
        'y2k',
      ]),
      make3DLetterAsset(5, 'tp3d-chr-vip', 'Liquid Chrome VIP', 'VIP', 'liquid-chrome', [
        'chrome',
        'vip',
        'club',
        'flyer',
      ]),
      make3DLetterAsset(6, 'tp3d-chr-new', 'Razor Chrome NEW', 'NEW', 'chrome-razor', [
        'chrome',
        'new',
        'launch',
        'drop',
      ]),
      make3DLetterAsset(7, 'tp3d-chr-drop', 'Chrome Drip DROP', 'DROP', 'chrome-drip', [
        'chrome',
        'drop',
        'streetwear',
        'merch',
      ]),
      make3DLetterAsset(8, 'tp3d-chr-2027', 'Razor Chrome 2027', '2027', 'chrome-razor', [
        'chrome',
        '2027',
        'newyear',
        'gala',
      ]),

      // Inflatable Text (8)
      make3DLetterAsset(9, 'tp3d-inf-love', 'Pink Balloon LOVE', 'LOVE', 'gummy-pink', [
        'inflatable',
        'balloon',
        'love',
        'pink',
      ]),
      make3DLetterAsset(10, 'tp3d-inf-pop', 'Gold Balloon POP', 'POP', 'balloon-gold', [
        'inflatable',
        'balloon',
        'pop',
        'gold',
      ]),
      make3DLetterAsset(11, 'tp3d-inf-wow', 'Ruby Foil WOW', 'WOW', 'foil-ruby', [
        'inflatable',
        'balloon',
        'wow',
        'promo',
      ]),
      make3DLetterAsset(12, 'tp3d-inf-cool', 'Inflatable Chrome COOL', 'COOL', 'inflatable-chrome', [
        'inflatable',
        'balloon',
        'cool',
        'chrome',
      ]),
      make3DLetterAsset(13, 'tp3d-inf-fun', 'Blue Balloon FUN', 'FUN', 'gummy-blue', [
        'inflatable',
        'balloon',
        'fun',
        'blue',
      ]),
      make3DLetterAsset(14, 'tp3d-inf-hot', 'Ruby Foil HOT', 'HOT', 'foil-ruby', [
        'inflatable',
        'balloon',
        'hot',
        'sale',
      ]),
      make3DLetterAsset(15, 'tp3d-inf-yes', 'Gold Balloon YES', 'YES', 'balloon-gold', [
        'inflatable',
        'balloon',
        'yes',
        'gold',
      ]),
      make3DLetterAsset(16, 'tp3d-inf-yay', 'Pink Balloon YAY', 'YAY', 'gummy-pink', [
        'inflatable',
        'balloon',
        'yay',
        'party',
      ]),

      // Glass Lettering (8)
      make3DLetterAsset(17, 'tp3d-gls-glow', 'Prism Glass GLOW', 'GLOW', 'prism-glass', [
        'glass',
        'prism',
        'glow',
        'beauty',
      ]),
      make3DLetterAsset(18, 'tp3d-gls-ice', 'Frosted Glass ICE', 'ICE', 'frosted-glass', [
        'glass',
        'frosted',
        'ice',
        'crystal',
      ]),
      make3DLetterAsset(19, 'tp3d-gls-pure', 'Prism Glass PURE', 'PURE', 'prism-glass', [
        'glass',
        'prism',
        'pure',
        'skincare',
      ]),
      make3DLetterAsset(20, 'tp3d-gls-air', 'Mint Glass AIR', 'AIR', 'faceted-mint', ['glass', 'mint', 'air', 'fresh']),
      make3DLetterAsset(21, 'tp3d-gls-aura', 'Prism Glass AURA', 'AURA', 'prism-glass', [
        'glass',
        'prism',
        'aura',
        'editorial',
      ]),
      make3DLetterAsset(22, 'tp3d-gls-zero', 'Frosted Glass ZERO', 'ZERO', 'frosted-glass', [
        'glass',
        'frosted',
        'zero',
        'minimal',
      ]),
      make3DLetterAsset(23, 'tp3d-gls-g', 'Mint Glass Letter G', 'G', 'faceted-mint', ['glass', 'mint', 'letter', 'g']),
      make3DLetterAsset(24, 'tp3d-gls-01', 'Prism Glass Number 01', '01', 'prism-glass', [
        'glass',
        'prism',
        '01',
        'number',
      ]),

      // Gold & Obsidian Lettering (8)
      make3DLetterAsset(25, 'tp3d-gld-luxe', 'Molten Gold LUXE', 'LUXE', 'molten-gold', [
        'gold',
        'molten',
        'luxe',
        'luxury',
      ]),
      make3DLetterAsset(26, 'tp3d-gld-king', 'Obsidian Gold KING', 'KING', 'obsidian-gold', [
        'gold',
        'obsidian',
        'king',
        'luxury',
      ]),
      make3DLetterAsset(27, 'tp3d-gld-gold', 'Gold Foil GOLD', 'GOLD', 'foil-gold', ['gold', 'foil', 'luxury', 'gala']),
      make3DLetterAsset(28, 'tp3d-gld-boss', 'Obsidian Gold BOSS', 'BOSS', 'obsidian-gold', [
        'gold',
        'obsidian',
        'boss',
        'editorial',
      ]),
      make3DLetterAsset(29, 'tp3d-gld-win', 'Molten Gold WIN', 'WIN', 'molten-gold', [
        'gold',
        'win',
        'sports',
        'trophy',
      ]),
      make3DLetterAsset(30, 'tp3d-gld-pro', 'Obsidian Gold PRO', 'PRO', 'obsidian-gold', [
        'gold',
        'pro',
        'saas',
        'badge',
      ]),
      make3DLetterAsset(31, 'tp3d-gld-icon', 'Iced Diamond ICON', 'ICON', 'diamond-iced', [
        'gold',
        'diamond',
        'iced',
        'icon',
      ]),
      make3DLetterAsset(32, 'tp3d-gld-mvp', 'Iced Diamond MVP', 'MVP', 'diamond-iced', [
        'gold',
        'diamond',
        'mvp',
        'sports',
      ]),
    ],
  },
  {
    id: 'typography-3d-graffiti-numbers-2027',
    title: '3D Graffiti, Liquid Metal, Numbers & Symbols',
    subtitle: '32 wildstyle graffiti tags, liquid mercury words, extruded 3D numbers & sculpted 3D symbols',
    accentColor: '#c4f135',
    badge: '3D FX TYPE',
    items: [
      // Graffiti 3D (8)
      make3DLetterAsset(33, 'tp3d-grf-hype', 'Wildstyle 3D HYPE', 'HYPE', 'graffiti-wildstyle', [
        'graffiti',
        'wildstyle',
        'hype',
        'streetwear',
      ]),
      make3DLetterAsset(34, 'tp3d-grf-fire', 'Wildstyle 3D FIRE', 'FIRE', 'graffiti-wildstyle', [
        'graffiti',
        'wildstyle',
        'fire',
        'drop',
      ]),
      make3DLetterAsset(35, 'tp3d-grf-rave', 'Neon Graffiti RAVE', 'RAVE', 'graffiti-neon', [
        'graffiti',
        'neon',
        'rave',
        'club',
      ]),
      make3DLetterAsset(36, 'tp3d-grf-live', 'Neon Tube LIVE', 'LIVE', 'neon-tube', [
        'graffiti',
        'neon',
        'live',
        'concert',
      ]),
      make3DLetterAsset(37, 'tp3d-grf-vibe', 'Wildstyle 3D VIBE', 'VIBE', 'graffiti-wildstyle', [
        'graffiti',
        'vibe',
        'music',
        'afrobeats',
      ]),
      make3DLetterAsset(38, 'tp3d-grf-boom', 'Clay Pop BOOM', 'BOOM', 'cartoon-clay', [
        'graffiti',
        'clay',
        'boom',
        'comic',
      ]),
      make3DLetterAsset(39, 'tp3d-grf-club', 'Neon Tube CLUB', 'CLUB', 'neon-tube', [
        'graffiti',
        'neon',
        'club',
        'nightlife',
      ]),
      make3DLetterAsset(40, 'tp3d-grf-soon', 'Neon Graffiti SOON', 'SOON', 'graffiti-neon', [
        'graffiti',
        'soon',
        'teaser',
        'launch',
      ]),

      // Liquid Metal & Acid (8)
      make3DLetterAsset(41, 'tp3d-lm-cyber', 'Liquid Metal CYBER', 'CYBER', 'liquid-metal', [
        'liquid-metal',
        'mercury',
        'cyber',
        'y2k',
      ]),
      make3DLetterAsset(42, 'tp3d-lm-acid', 'Acid Liquid ACID', 'ACID', 'acid-slime', [
        'liquid-metal',
        'acid',
        'slime',
        'streetwear',
      ]),
      make3DLetterAsset(43, 'tp3d-lm-wave', 'Holo Foil WAVE', 'WAVE', 'holographic-foil', [
        'liquid-metal',
        'holo',
        'wave',
        'music',
      ]),
      make3DLetterAsset(44, 'tp3d-lm-next', 'Liquid Metal NEXT', 'NEXT', 'liquid-metal', [
        'liquid-metal',
        'next',
        'tech',
        'ai',
      ]),
      make3DLetterAsset(45, 'tp3d-lm-flux', 'Holo Foil FLUX', 'FLUX', 'holographic-foil', [
        'liquid-metal',
        'holo',
        'flux',
        'y2k',
      ]),
      make3DLetterAsset(46, 'tp3d-lm-sync', 'Acid Liquid SYNC', 'SYNC', 'acid-slime', [
        'liquid-metal',
        'acid',
        'sync',
        'tech',
      ]),
      make3DLetterAsset(47, 'tp3d-lm-y2k', 'Liquid Metal Y2K', 'Y2K', 'liquid-metal', [
        'liquid-metal',
        'y2k',
        'chrome',
        'retro',
      ]),
      make3DLetterAsset(48, 'tp3d-lm-eko', 'Holo Foil LAGOS', 'LAGOS', 'holographic-foil', [
        'liquid-metal',
        'holo',
        'lagos',
        'party',
      ]),

      // Extruded Numbers (8)
      make3DLetterAsset(49, 'tp3d-num-0', 'Extruded 3D Zero 0', '0', 'extruded-block', [
        'number',
        'extruded',
        '0',
        'zero',
      ]),
      make3DLetterAsset(50, 'tp3d-num-1', 'Obsidian Gold Number 1', '1', 'obsidian-gold', [
        'number',
        'extruded',
        '1',
        'one',
      ]),
      make3DLetterAsset(51, 'tp3d-num-2', 'Razor Chrome Number 2', '2', 'chrome-razor', [
        'number',
        'extruded',
        '2',
        'two',
      ]),
      make3DLetterAsset(52, 'tp3d-num-7', 'Gold Balloon Number 7', '7', 'balloon-gold', [
        'number',
        'extruded',
        '7',
        'lucky',
      ]),
      make3DLetterAsset(53, 'tp3d-num-50', 'Extruded 3D 50% OFF', '50%', 'extruded-block', [
        'number',
        'extruded',
        '50%',
        'sale',
        'discount',
      ]),
      make3DLetterAsset(54, 'tp3d-num-100', 'Obsidian Gold 100', '100', 'obsidian-gold', [
        'number',
        'extruded',
        '100',
        'score',
      ]),
      make3DLetterAsset(55, 'tp3d-num-247', 'Acid Liquid 24/7', '24/7', 'acid-slime', [
        'number',
        'extruded',
        '24/7',
        'promo',
      ]),
      make3DLetterAsset(56, 'tp3d-num-no1', 'Molten Gold #1', '#1', 'molten-gold', [
        'number',
        'extruded',
        '#1',
        'winner',
      ]),

      // 3D Sculpted Symbols (8)
      make3DLetterAsset(57, 'tp3d-sym-star', 'Gold Balloon 3D Star', '★', 'balloon-gold', [
        'symbol',
        'star',
        'gold',
        'sparkle',
      ]),
      make3DLetterAsset(58, 'tp3d-sym-inf', 'Acid Liquid 3D Infinity', '∞', 'acid-slime', [
        'symbol',
        'infinity',
        'loop',
        'acid',
      ]),
      make3DLetterAsset(59, 'tp3d-sym-naira', 'Molten Gold Naira ₦', '₦', 'molten-gold', [
        'symbol',
        'naira',
        'nigeria',
        'fintech',
        'currency',
      ]),
      make3DLetterAsset(60, 'tp3d-sym-dollar', 'Obsidian Gold Dollar $', '$', 'obsidian-gold', [
        'symbol',
        'dollar',
        'money',
        'fintech',
        'currency',
      ]),
      make3DLetterAsset(61, 'tp3d-sym-pct', 'Extruded 3D Percent %', '%', 'extruded-block', [
        'symbol',
        'percent',
        'sale',
        'discount',
      ]),
      make3DLetterAsset(62, 'tp3d-sym-amp', 'Prism Glass Ampersand &', '&', 'prism-glass', [
        'symbol',
        'ampersand',
        'glass',
        'editorial',
      ]),
      make3DLetterAsset(63, 'tp3d-sym-at', 'Razor Chrome At Sign @', '@', 'chrome-razor', [
        'symbol',
        'at',
        'social',
        'handle',
      ]),
      make3DLetterAsset(64, 'tp3d-sym-heart', 'Ruby Foil 3D Heart', '♥', 'foil-ruby', [
        'symbol',
        'heart',
        'love',
        'ruby',
      ]),
    ],
  },
];
