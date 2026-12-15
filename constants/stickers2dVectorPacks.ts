import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * 30 hand-crafted, zero-dependency 2D stickers and editorial vector elements
 * covering arrows, stars, flames, badges, symbols, doodles, icons, speech bubbles,
 * hand-drawn illustrations, and decorative shapes.
 * All SVG def IDs are uniquely prefixed (`stk27_`) to prevent DOM collisions.
 */
export const STICKERS_2D_VECTOR_PACKS: PremiumGraphicPack[] = [
  {
    id: 'stickers-2d-street-2027',
    title: '2D Stickers: Y2K & Streetwear',
    subtitle:
      '15 die-cut arrows, sparkle stars, racing flames, promo badges, Y2K symbols, comic speech bubbles & icons',
    accentColor: '#ec4899',
    badge: '2D STICKERS',
    items: [
      {
        id: 'stk27-curved-arrow',
        name: 'Die-Cut Curved Pointer Arrow',
        keywords: ['arrow', 'pointer', 'sticker', '2d', 'vector', 'cta', 'direction', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120">
          <path d="M18 92 C28 38 66 24 106 38" fill="none" stroke="#ffffff" stroke-width="20" stroke-linecap="round"/>
          <path d="M88 18 L120 40 L90 58" fill="none" stroke="#ffffff" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M18 92 C28 38 66 24 106 38" fill="none" stroke="#09090b" stroke-width="11" stroke-linecap="round"/>
          <path d="M88 18 L120 40 L90 58" fill="none" stroke="#09090b" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M18 92 C28 38 66 24 106 38" fill="none" stroke="#c4f135" stroke-width="6" stroke-linecap="round"/>
          <path d="M88 18 L120 40 L90 58" fill="none" stroke="#c4f135" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'stk27-block-arrow',
        name: 'Brutalist Block Direction Arrow',
        keywords: ['arrow', 'block', 'brutalist', 'sticker', '2d', 'vector', 'cta', 'bold'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
          <path d="M12 34 H74 V14 L128 50 L74 86 V66 H12 Z" fill="#ffffff" stroke="#ffffff" stroke-width="14" stroke-linejoin="round"/>
          <path d="M16 38 H78 V18 L130 54 L78 90 V70 H16 Z" fill="#09090b"/>
          <path d="M12 34 H74 V14 L128 50 L74 86 V66 H12 Z" fill="#ff3b8d" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M22 44 H78" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
        </svg>`,
      },
      {
        id: 'stk27-y2k-stars',
        name: 'Y2K Chrome Sparkle Star Cluster',
        keywords: ['star', 'stars', 'sparkle', 'y2k', 'sticker', '2d', 'vector', 'glitter'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <defs>
            <linearGradient id="stk27_star_g" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="50%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#a855f7"/>
            </linearGradient>
          </defs>
          <path d="M52 10 Q54 48 92 52 Q54 56 52 94 Q50 56 12 52 Q50 48 52 10 Z" fill="#ffffff" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/>
          <path d="M52 10 Q54 48 92 52 Q54 56 52 94 Q50 56 12 52 Q50 48 52 10 Z" fill="url(#stk27_star_g)" stroke="#09090b" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M94 68 Q95 84 110 86 Q95 88 94 104 Q93 88 78 86 Q93 84 94 68 Z" fill="#facc15" stroke="#09090b" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="94" cy="24" r="6" fill="#ff3b8d" stroke="#09090b" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'stk27-serrated-star',
        name: '12-Point Acid Burst Star Sticker',
        keywords: ['star', 'starburst', 'burst', 'badge', 'sticker', '2d', 'vector', 'promo'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <polygon points="60,6 71,24 91,14 90,35 112,38 99,55 114,72 93,78 96,99 76,94 66,114 54,96 34,106 35,85 13,82 26,65 11,48 32,42 29,21 49,26" fill="#ffffff" stroke="#ffffff" stroke-width="9" stroke-linejoin="round"/>
          <polygon points="60,6 71,24 91,14 90,35 112,38 99,55 114,72 93,78 96,99 76,94 66,114 54,96 34,106 35,85 13,82 26,65 11,48 32,42 29,21 49,26" fill="#c4f135" stroke="#09090b" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="60" cy="60" r="22" fill="#09090b"/>
          <polygon points="60,44 64,56 76,56 66,63 70,75 60,68 50,75 54,63 44,56 56,56" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'stk27-racing-flame',
        name: 'Racing Streetwear Flame Decal',
        keywords: ['flame', 'flames', 'fire', 'racing', 'streetwear', 'sticker', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <defs>
            <linearGradient id="stk27_flm_g" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="45%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#dc2626"/>
            </linearGradient>
          </defs>
          <path d="M62 10 C78 28 96 42 94 72 C92 94 76 110 58 110 C34 110 22 92 26 68 C28 54 38 46 42 36 C44 48 50 50 54 44 C56 32 52 20 62 10 Z" fill="#ffffff" stroke="#ffffff" stroke-width="11" stroke-linejoin="round"/>
          <path d="M62 10 C78 28 96 42 94 72 C92 94 76 110 58 110 C34 110 22 92 26 68 C28 54 38 46 42 36 C44 48 50 50 54 44 C56 32 52 20 62 10 Z" fill="url(#stk27_flm_g)" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <path d="M60 54 C70 66 76 76 72 90 C68 100 54 102 48 92 C42 82 50 68 60 54 Z" fill="#fef08a"/>
        </svg>`,
      },
      {
        id: 'stk27-neon-flames',
        name: 'Acid-Cyan Twin Flame Sticker',
        keywords: ['flame', 'flames', 'fire', 'neon', 'cyber', 'sticker', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
          <defs>
            <linearGradient id="stk27_nflm_g" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#22d3ee"/>
              <stop offset="55%" stop-color="#a855f7"/>
              <stop offset="100%" stop-color="#ec4899"/>
            </linearGradient>
          </defs>
          <path d="M14 78 C24 44 52 22 86 16 C72 34 78 44 108 32 C94 52 100 60 128 54 C104 82 64 90 14 78 Z" fill="#ffffff" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/>
          <path d="M14 78 C24 44 52 22 86 16 C72 34 78 44 108 32 C94 52 100 60 128 54 C104 82 64 90 14 78 Z" fill="url(#stk27_nflm_g)" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'stk27-new-drop-badge',
        name: 'Die-Cut NEW DROP Sticker Badge',
        keywords: ['badge', 'drop', 'new', 'sticker', '2d', 'promo', 'ecommerce', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 88">
          <rect x="10" y="12" width="140" height="64" rx="16" transform="rotate(-4 80 44)" fill="#ffffff" stroke="#ffffff" stroke-width="10"/>
          <rect x="14" y="16" width="140" height="64" rx="16" transform="rotate(-4 80 44)" fill="#09090b"/>
          <rect x="10" y="12" width="140" height="64" rx="16" transform="rotate(-4 80 44)" fill="#facc15" stroke="#09090b" stroke-width="4"/>
          <text x="80" y="52" text-anchor="middle" transform="rotate(-4 80 44)" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="22" fill="#09090b" letter-spacing="1">NEW DROP</text>
        </svg>`,
      },
      {
        id: 'stk27-limited-seal',
        name: 'Holo LIMITED Pill Badge',
        keywords: ['badge', 'limited', 'pill', 'sticker', '2d', 'promo', 'holo', 'label'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 72">
          <defs>
            <linearGradient id="stk27_holo_b" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f472b6"/>
              <stop offset="50%" stop-color="#818cf8"/>
              <stop offset="100%" stop-color="#22d3ee"/>
            </linearGradient>
          </defs>
          <rect x="10" y="12" width="140" height="48" rx="24" fill="#ffffff" stroke="#ffffff" stroke-width="8"/>
          <rect x="10" y="12" width="140" height="48" rx="24" fill="url(#stk27_holo_b)" stroke="#09090b" stroke-width="4"/>
          <rect x="17" y="19" width="126" height="34" rx="17" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-dasharray="5 4"/>
          <text x="80" y="42" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#ffffff" letter-spacing="2">LIMITED</text>
        </svg>`,
      },
      {
        id: 'stk27-acid-smiley',
        name: 'Acid Smiley Street Symbol',
        keywords: ['symbol', 'smiley', 'acid', 'y2k', 'sticker', '2d', 'streetwear', 'icon'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="46" fill="#ffffff" stroke="#ffffff" stroke-width="10"/>
          <circle cx="60" cy="60" r="46" fill="#facc15" stroke="#09090b" stroke-width="5"/>
          <ellipse cx="44" cy="48" rx="6" ry="10" fill="#09090b"/>
          <ellipse cx="76" cy="48" rx="6" ry="10" fill="#09090b"/>
          <path d="M36 68 Q60 94 84 68" fill="none" stroke="#09090b" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M33 65 L40 72 M87 65 L80 72" stroke="#09090b" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'stk27-orbit-globe',
        name: 'Y2K Orbit Globe Symbol',
        keywords: ['symbol', 'globe', 'orbit', 'worldwide', 'y2k', 'sticker', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="38" fill="#09090b" stroke="#ffffff" stroke-width="8"/>
          <circle cx="60" cy="60" r="36" fill="#18181b" stroke="#38bdf8" stroke-width="3.5"/>
          <ellipse cx="60" cy="60" rx="18" ry="36" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
          <line x1="24" y1="60" x2="96" y2="60" stroke="#38bdf8" stroke-width="2.5"/>
          <path d="M30 42 Q60 50 90 42 M30 78 Q60 70 90 78" fill="none" stroke="#38bdf8" stroke-width="2.2"/>
          <ellipse cx="60" cy="60" rx="52" ry="16" transform="rotate(-24 60 60)" fill="none" stroke="#c4f135" stroke-width="4"/>
          <circle cx="104" cy="40" r="5" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'stk27-lightning-icon',
        name: 'Die-Cut High-Voltage Bolt Icon',
        keywords: ['icon', 'lightning', 'bolt', 'flash', 'energy', 'sticker', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120">
          <polygon points="58,8 18,64 48,64 38,112 84,52 54,52" fill="#ffffff" stroke="#ffffff" stroke-width="12" stroke-linejoin="round"/>
          <polygon points="58,8 18,64 48,64 38,112 84,52 54,52" fill="#facc15" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <polygon points="56,18 32,58 52,58 46,94 70,58 50,58" fill="#fef08a" opacity="0.65"/>
        </svg>`,
      },
      {
        id: 'stk27-checker-heart',
        name: 'Pop Checker Heart Icon Sticker',
        keywords: ['icon', 'heart', 'checker', 'pop', 'y2k', 'sticker', '2d', 'love'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 112">
          <path d="M60 98 C56 95 16 68 16 38 C16 20 30 10 44 10 C53 10 58 16 60 22 C62 16 67 10 76 10 C90 10 104 20 104 38 C104 68 64 95 60 98 Z" fill="#ffffff" stroke="#ffffff" stroke-width="11" stroke-linejoin="round"/>
          <path d="M60 98 C56 95 16 68 16 38 C16 20 30 10 44 10 C53 10 58 16 60 22 C62 16 67 10 76 10 C90 10 104 20 104 38 C104 68 64 95 60 98 Z" fill="#ff3b8d" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M32 32 C34 22 44 20 48 24" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'stk27-comic-bubble',
        name: 'Comic Pop Speech Bubble',
        keywords: ['speech', 'bubble', 'comic', 'callout', 'sticker', '2d', 'vector', 'text'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 112">
          <path d="M22 14 H128 A14 14 0 0 1 142 28 V68 A14 14 0 0 1 128 82 H62 L34 102 L40 82 H22 A14 14 0 0 1 8 68 V28 A14 14 0 0 1 22 14 Z" fill="#09090b" transform="translate(5 5)"/>
          <path d="M22 14 H128 A14 14 0 0 1 142 28 V68 A14 14 0 0 1 128 82 H62 L34 102 L40 82 H22 A14 14 0 0 1 8 68 V28 A14 14 0 0 1 22 14 Z" fill="#ffffff" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <circle cx="52" cy="48" r="6" fill="#ff3b8d"/>
          <circle cx="75" cy="48" r="6" fill="#facc15"/>
          <circle cx="98" cy="48" r="6" fill="#22d3ee"/>
        </svg>`,
      },
      {
        id: 'stk27-pixel-bubble',
        name: 'Retro Pixel Speech Bubble',
        keywords: ['speech', 'bubble', 'pixel', 'retro', '90s', 'sticker', '2d', 'chat'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 108">
          <path d="M18 12 H130 V18 H136 V70 H130 V76 H58 V84 H48 V92 H36 V76 H18 V70 H12 V18 H18 Z" fill="#09090b" transform="translate(5 5)"/>
          <path d="M18 12 H130 V18 H136 V70 H130 V76 H58 V84 H48 V92 H36 V76 H18 V70 H12 V18 H18 Z" fill="#c4f135" stroke="#09090b" stroke-width="4.5" stroke-linejoin="miter"/>
          <rect x="28" y="32" width="58" height="8" fill="#09090b"/>
          <rect x="28" y="48" width="90" height="8" fill="#09090b"/>
        </svg>`,
      },
      {
        id: 'stk27-racing-ribbon',
        name: 'Checkered Racing Decorative Ribbon',
        keywords: ['decorative', 'shape', 'ribbon', 'checker', 'racing', 'banner', '2d', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 56">
          <rect x="6" y="10" width="168" height="36" rx="6" fill="#ffffff" stroke="#09090b" stroke-width="4"/>
          <rect x="10" y="14" width="16" height="14" fill="#09090b"/>
          <rect x="42" y="14" width="16" height="14" fill="#09090b"/>
          <rect x="74" y="14" width="16" height="14" fill="#09090b"/>
          <rect x="106" y="14" width="16" height="14" fill="#09090b"/>
          <rect x="138" y="14" width="16" height="14" fill="#09090b"/>
          <rect x="26" y="28" width="16" height="14" fill="#09090b"/>
          <rect x="58" y="28" width="16" height="14" fill="#09090b"/>
          <rect x="90" y="28" width="16" height="14" fill="#09090b"/>
          <rect x="122" y="28" width="16" height="14" fill="#09090b"/>
          <rect x="154" y="28" width="16" height="14" fill="#09090b"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'vectors-handdrawn-editorial-2027',
    title: 'Hand-Drawn Doodles & Editorial Vectors',
    subtitle:
      '15 sketched arrows, naive stars, speech clouds, craft badges, hand-drawn illustrations & decorative shapes',
    accentColor: '#f59e0b',
    badge: 'DOODLES 2D',
    items: [
      {
        id: 'stk27-loop-arrow',
        name: 'Hand-Drawn Looped Swirl Arrow',
        keywords: ['arrow', 'doodle', 'handdrawn', 'loop', 'swirl', 'sketch', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110">
          <path d="M16 86 C36 74 52 54 44 38 C36 22 18 36 28 52 C42 74 84 64 116 32" fill="none" stroke="#fafafa" stroke-width="5" stroke-linecap="round"/>
          <path d="M96 28 L120 28 L114 52" fill="none" stroke="#fafafa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'stk27-triple-arrows',
        name: 'Sketchy Emphasis Triple Arrows',
        keywords: ['arrow', 'arrows', 'doodle', 'handdrawn', 'callout', 'sketch', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110">
          <path d="M16 28 Q54 22 96 34 M80 22 L98 34 L82 44" fill="none" stroke="#fb923c" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M14 56 Q58 50 104 58 M88 46 L106 58 L88 68" fill="none" stroke="#facc15" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M20 84 Q56 78 94 86 M78 74 L96 86 L78 96" fill="none" stroke="#fb923c" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'stk27-naive-sun',
        name: 'Hand-Drawn Folk Sunburst Star',
        keywords: ['star', 'sun', 'doodle', 'handdrawn', 'illustration', 'naive', '2d', 'craft'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="24" fill="#f59e0b" stroke="#fef3c7" stroke-width="3.5"/>
          <path d="M60 10 L60 28 M60 92 L60 110 M10 60 L28 60 M92 60 L110 60 M24 24 L37 37 M83 83 L96 96 M96 24 L83 37 M37 83 L24 96" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
          <circle cx="52" cy="56" r="2.6" fill="#09090b"/>
          <circle cx="68" cy="56" r="2.6" fill="#09090b"/>
          <path d="M52 66 Q60 72 68 66" fill="none" stroke="#09090b" stroke-width="2.6" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'stk27-doodle-twinkles',
        name: 'Notebook Doodle Sparkle Set',
        keywords: ['star', 'stars', 'sparkle', 'doodle', 'handdrawn', 'twinkle', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M46 14 L52 42 L80 48 L52 54 L46 82 L40 54 L12 48 L40 42 Z" fill="none" stroke="#fef08a" stroke-width="4" stroke-linejoin="round"/>
          <path d="M90 62 L94 78 L110 82 L94 86 L90 102 L86 86 L70 82 L86 78 Z" fill="#fef08a"/>
          <path d="M88 18 L92 30 L104 34 L92 38 L88 50 L84 38 L72 34 L84 30 Z" fill="none" stroke="#f472b6" stroke-width="3.2" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'stk27-sketch-flame',
        name: 'Hand-Sketched Campfire Flame',
        keywords: ['flame', 'fire', 'doodle', 'handdrawn', 'sketch', 'camp', '2d', 'illustration'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 120">
          <path d="M56 12 C74 34 90 50 86 78 C82 98 68 108 54 108 C34 108 22 92 26 70 C30 54 40 46 44 34 C48 46 54 44 56 12 Z" fill="none" stroke="#fb923c" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M55 56 C64 68 68 78 64 90 C60 98 48 98 44 88 C42 78 48 66 55 56 Z" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'stk27-craft-badge',
        name: 'Serrated HANDMADE Craft Stamp',
        keywords: ['badge', 'stamp', 'handmade', 'craft', 'editorial', 'label', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="48" fill="none" stroke="#fb923c" stroke-width="4" stroke-dasharray="8 5"/>
          <circle cx="60" cy="60" r="39" fill="none" stroke="#fb923c" stroke-width="2"/>
          <text x="60" y="54" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="12" fill="#fef3c7" letter-spacing="1.2">HAND</text>
          <text x="60" y="72" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="12" fill="#fb923c" letter-spacing="1.5">MADE</text>
        </svg>`,
      },
      {
        id: 'stk27-original-oval',
        name: 'Editorial 100% ORIGINAL Oval Badge',
        keywords: ['badge', 'original', 'stamp', 'editorial', 'vintage', '2d', 'label'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 96">
          <ellipse cx="80" cy="48" rx="70" ry="38" fill="none" stroke="#e2e8f0" stroke-width="4"/>
          <ellipse cx="80" cy="48" rx="61" ry="30" fill="none" stroke="#e2e8f0" stroke-width="1.6"/>
          <text x="80" y="42" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#facc15" letter-spacing="1">100%</text>
          <text x="80" y="61" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff" letter-spacing="1.8">ORIGINAL</text>
        </svg>`,
      },
      {
        id: 'stk27-infinity-loop',
        name: 'Hand-Drawn Infinity Orbit Symbol',
        keywords: ['symbol', 'infinity', 'loop', 'doodle', 'handdrawn', 'decorative', '2d', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 80">
          <path d="M40 20 C16 20 12 60 40 60 C62 60 88 20 110 20 C138 20 134 60 110 60 C88 60 62 20 40 20 Z" fill="none" stroke="#38bdf8" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M42 26 C22 26 20 54 42 54 C62 54 88 26 108 26 C128 26 126 54 108 54 C88 54 62 26 42 26 Z" fill="none" stroke="#e0f2fe" stroke-width="2" stroke-dasharray="6 5"/>
        </svg>`,
      },
      {
        id: 'stk27-speech-cloud',
        name: 'Hand-Drawn Thought Cloud Bubble',
        keywords: ['speech', 'bubble', 'thought', 'cloud', 'doodle', 'handdrawn', '2d', 'comic'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 114">
          <path d="M36 74 C20 74 12 62 16 48 C18 36 30 30 40 32 C46 16 66 12 80 20 C94 12 116 18 120 34 C134 36 140 50 134 62 C130 74 116 78 104 76 C94 84 74 84 64 76 C54 82 42 80 36 74 Z" fill="#ffffff" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <circle cx="38" cy="92" r="7" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <circle cx="24" cy="103" r="4.5" fill="#ffffff" stroke="#09090b" stroke-width="3"/>
        </svg>`,
      },
      {
        id: 'stk27-shout-bubble',
        name: 'Comic Shout Starburst Bubble',
        keywords: ['speech', 'bubble', 'shout', 'comic', 'burst', 'callout', '2d', 'sticker'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 116">
          <polygon points="75,6 90,26 118,12 112,38 142,40 120,60 138,82 108,82 110,104 82,90 66,110 58,86 24,96 36,72 8,60 32,46 18,22 48,32 54,10" fill="#fef08a" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'stk27-doodle-coffee',
        name: 'Hand-Drawn Steaming Coffee Cup',
        keywords: ['illustration', 'handdrawn', 'coffee', 'cup', 'cafe', 'doodle', '2d', 'craft'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M40 24 C36 16 44 12 40 6 M56 24 C52 16 60 12 56 6 M72 24 C68 16 76 12 72 6" fill="none" stroke="#fef3c7" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M24 38 H86 V74 C86 92 72 104 55 104 C38 104 24 92 24 74 Z" fill="#fef3c7" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M86 48 H98 C106 48 108 58 106 66 C104 74 96 78 86 78" fill="none" stroke="#fef3c7" stroke-width="6" stroke-linecap="round"/>
          <path d="M24 62 Q55 70 86 62" fill="none" stroke="#b45309" stroke-width="4"/>
        </svg>`,
      },
      {
        id: 'stk27-doodle-daisy',
        name: 'Naive Hand-Drawn Daisy Flower',
        keywords: ['illustration', 'handdrawn', 'flower', 'daisy', 'botanical', 'doodle', '2d', 'craft'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <ellipse cx="60" cy="24" rx="13" ry="20" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="60" cy="96" rx="13" ry="20" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="24" cy="60" rx="20" ry="13" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="96" cy="60" rx="20" ry="13" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="34" cy="34" rx="13" ry="19" transform="rotate(-45 34 34)" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="86" cy="86" rx="13" ry="19" transform="rotate(-45 86 86)" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="86" cy="34" rx="13" ry="19" transform="rotate(45 86 34)" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="34" cy="86" rx="13" ry="19" transform="rotate(45 34 86)" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          <circle cx="60" cy="60" r="18" fill="#facc15" stroke="#09090b" stroke-width="4"/>
        </svg>`,
      },
      {
        id: 'stk27-doodle-vinyl',
        name: 'Hand-Drawn Vinyl & Music Notes',
        keywords: ['illustration', 'handdrawn', 'vinyl', 'music', 'record', 'doodle', '2d', 'album'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 120">
          <circle cx="56" cy="64" r="42" fill="#18181b" stroke="#ffffff" stroke-width="4"/>
          <circle cx="56" cy="64" r="30" fill="none" stroke="#52525b" stroke-width="2" stroke-dasharray="14 8"/>
          <circle cx="56" cy="64" r="15" fill="#ec4899" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="56" cy="64" r="4" fill="#18181b"/>
          <path d="M98 46 V16 L118 12 V38" fill="none" stroke="#c4f135" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="92" cy="48" r="6" fill="#c4f135"/>
          <circle cx="112" cy="40" r="6" fill="#c4f135"/>
        </svg>`,
      },
      {
        id: 'stk27-scallop-frame',
        name: 'Scalloped Postage Decorative Frame',
        keywords: ['decorative', 'shape', 'frame', 'scallop', 'postage', 'stamp', '2d', 'border'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
          <rect x="14" y="14" width="112" height="112" rx="14" fill="none" stroke="#f8fafc" stroke-width="6" stroke-dasharray="12 10" stroke-linecap="round"/>
          <rect x="24" y="24" width="92" height="92" rx="8" fill="none" stroke="#facc15" stroke-width="3"/>
        </svg>`,
      },
      {
        id: 'stk27-wave-divider',
        name: 'Organic Wavy Decorative Divider',
        keywords: ['decorative', 'shape', 'divider', 'wave', 'squiggle', 'editorial', '2d', 'border'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 48">
          <path d="M10 24 Q25 8 40 24 T70 24 T100 24 T130 24 T160 24" fill="none" stroke="#f472b6" stroke-width="6" stroke-linecap="round"/>
          <path d="M10 34 Q25 18 40 34 T70 34 T100 34 T130 34 T160 34" fill="none" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'streetwear-merch-graffiti-2027',
    title: 'Streetwear Culture: Merch, Tags & Graffiti',
    subtitle:
      '15 streetwear tee back-prints, cybersigil wings, graffiti throw-ups, garment care tags, barcode drop labels & sneaker/hoodie graphics',
    accentColor: '#a855f7',
    badge: 'STREETWEAR',
    items: [
      {
        id: 'swg27-cybersigil-wings',
        name: 'Chrome Cybersigil Tribal Wings',
        keywords: ['streetwear', 'cybersigil', 'tribal', 'wings', 'y2k', 'tshirt', 'hoodie', 'print', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 96">
          <defs>
            <linearGradient id="swg27_sigil_g" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="50%" stop-color="#94a3b8"/>
              <stop offset="100%" stop-color="#e2e8f0"/>
            </linearGradient>
          </defs>
          <path d="M90 48 C76 26 48 16 14 22 C38 30 52 40 62 50 C42 46 24 48 8 60 C34 56 54 60 72 64 C60 72 48 78 36 86 C58 78 76 70 90 60 C104 70 122 78 144 86 C132 78 120 72 108 64 C126 60 146 56 172 60 C156 48 138 46 118 50 C128 40 142 30 166 22 C132 16 104 26 90 48 Z" fill="url(#swg27_sigil_g)" stroke="#09090b" stroke-width="2.5" stroke-linejoin="round"/>
          <polygon points="90,26 96,48 90,72 84,48" fill="#ffffff" stroke="#09090b" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'swg27-garment-care-tag',
        name: 'Heavyweight Garment Care Label',
        keywords: ['streetwear', 'label', 'tag', 'care', 'merch', 'hoodie', 'tshirt', 'apparel', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 160">
          <rect x="12" y="10" width="116" height="140" rx="6" fill="#fafafa" stroke="#09090b" stroke-width="4"/>
          <line x1="22" y1="36" x2="118" y2="36" stroke="#09090b" stroke-width="2.5"/>
          <text x="70" y="28" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="11" fill="#09090b" letter-spacing="1.5">ARCHIVE 01</text>
          <text x="24" y="54" font-family="monospace" font-weight="700" font-size="8" fill="#09090b">100% HEAVY COTTON</text>
          <text x="24" y="66" font-family="monospace" font-weight="700" font-size="8" fill="#09090b">480 GSM / BOXY FIT</text>
          <line x1="22" y1="78" x2="118" y2="78" stroke="#09090b" stroke-width="1.5" stroke-dasharray="4 3"/>
          <path d="M28 92 H52 L48 106 H32 Z" fill="none" stroke="#09090b" stroke-width="2"/>
          <polygon points="62,106 72,90 82,106" fill="none" stroke="#09090b" stroke-width="2"/>
          <rect x="92" y="90" width="16" height="16" fill="none" stroke="#09090b" stroke-width="2"/>
          <circle cx="100" cy="98" r="4" fill="none" stroke="#09090b" stroke-width="1.8"/>
          <rect x="24" y="120" width="92" height="18" fill="#09090b"/>
          <text x="70" y="133" text-anchor="middle" font-family="monospace" font-weight="700" font-size="9" fill="#fafafa" letter-spacing="2">EDITION 2027</text>
        </svg>`,
      },
      {
        id: 'swg27-barcode-drop-label',
        name: 'Streetwear Serial Barcode Drop Tag',
        keywords: ['streetwear', 'barcode', 'drop', 'tag', 'label', 'packaging', 'merch', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 92">
          <rect x="6" y="8" width="168" height="76" rx="8" fill="#09090b" stroke="#ffffff" stroke-width="3.5"/>
          <g fill="#ffffff">
            <rect x="20" y="20" width="4" height="36"/>
            <rect x="28" y="20" width="2" height="36"/>
            <rect x="34" y="20" width="7" height="36"/>
            <rect x="45" y="20" width="3" height="36"/>
            <rect x="52" y="20" width="5" height="36"/>
            <rect x="62" y="20" width="2" height="36"/>
            <rect x="68" y="20" width="8" height="36"/>
            <rect x="80" y="20" width="3" height="36"/>
            <rect x="88" y="20" width="6" height="36"/>
            <rect x="98" y="20" width="2" height="36"/>
            <rect x="104" y="20" width="5" height="36"/>
            <rect x="114" y="20" width="3" height="36"/>
            <rect x="121" y="20" width="7" height="36"/>
            <rect x="132" y="20" width="2" height="36"/>
            <rect x="138" y="20" width="6" height="36"/>
            <rect x="148" y="20" width="4" height="36"/>
            <rect x="156" y="20" width="3" height="36"/>
          </g>
          <text x="90" y="72" text-anchor="middle" font-family="monospace" font-weight="700" font-size="11" fill="#c4f135" letter-spacing="3">01-2027-DROP-88</text>
        </svg>`,
      },
      {
        id: 'swg27-graffiti-crown-tag',
        name: 'Wildstyle Graffiti Spray Crown',
        keywords: ['streetwear', 'graffiti', 'crown', 'tag', 'hiphop', 'spray', 'tshirt', 'print'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 112">
          <defs>
            <linearGradient id="swg27_crn_g" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#facc15"/>
              <stop offset="55%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#ec4899"/>
            </linearGradient>
          </defs>
          <path d="M18 82 L10 30 L48 54 L75 14 L102 54 L140 30 L132 82 Z" fill="#09090b" transform="translate(5 6)"/>
          <path d="M18 82 L10 30 L48 54 L75 14 L102 54 L140 30 L132 82 Z" fill="url(#swg27_crn_g)" stroke="#09090b" stroke-width="5" stroke-linejoin="round"/>
          <path d="M22 92 Q75 102 128 92" fill="none" stroke="#c4f135" stroke-width="6" stroke-linecap="round"/>
          <circle cx="75" cy="14" r="6" fill="#ffffff" stroke="#09090b" stroke-width="3"/>
          <circle cx="10" cy="30" r="5" fill="#ffffff" stroke="#09090b" stroke-width="3"/>
          <circle cx="140" cy="30" r="5" fill="#ffffff" stroke="#09090b" stroke-width="3"/>
        </svg>`,
      },
      {
        id: 'swg27-barbed-wire-frame',
        name: 'Streetwear Barbed Wire Oval Frame',
        keywords: ['streetwear', 'barbed', 'wire', 'frame', 'border', 'gothic', 'grunge', 'hoodie'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 110">
          <ellipse cx="90" cy="55" rx="76" ry="40" fill="none" stroke="#e2e8f0" stroke-width="4"/>
          <ellipse cx="90" cy="55" rx="71" ry="35" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="10 8"/>
          <path d="M84 10 L96 20 M96 10 L84 20 M84 90 L96 100 M96 90 L84 100 M10 49 L20 61 M20 49 L10 61 M160 49 L170 61 M170 49 L160 61" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'swg27-hoodie-silhouette-blueprint',
        name: 'Boxy Heavyweight Hoodie Tech Spec',
        keywords: ['streetwear', 'hoodie', 'apparel', 'blueprint', 'techpack', 'fashion', 'merch', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
          <path d="M46 22 Q70 8 94 22 L106 38 L128 66 L112 78 L100 62 V120 H40 V62 L28 78 L12 66 L34 38 Z" fill="#18181b" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <path d="M52 24 Q70 42 88 24" fill="none" stroke="#c4f135" stroke-width="3"/>
          <rect x="48" y="82" width="44" height="24" rx="4" fill="none" stroke="#ffffff" stroke-width="2.5"/>
          <line x1="63" y1="34" x2="63" y2="54" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="77" y1="34" x2="77" y2="54" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'swg27-sneaker-profile-badge',
        name: 'High-Top Sneaker Graphic Emblem',
        keywords: ['streetwear', 'sneaker', 'shoe', 'kicks', 'hightop', 'fashion', 'badge', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
          <path d="M22 74 V26 L48 22 L66 44 L98 48 C120 50 138 60 142 74 Z" fill="#ffffff" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <rect x="18" y="72" width="128" height="14" rx="5" fill="#dc2626" stroke="#09090b" stroke-width="4"/>
          <path d="M48 44 L86 58 L60 66 Z" fill="#09090b"/>
          <line x1="56" y1="30" x2="68" y2="34" stroke="#09090b" stroke-width="3.5" stroke-linecap="round"/>
          <line x1="62" y1="38" x2="74" y2="42" stroke="#09090b" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'swg27-cuban-link-divider',
        name: 'Gold Cuban Chain Graphic Divider',
        keywords: ['streetwear', 'chain', 'cuban', 'gold', 'jewelry', 'divider', 'hiphop', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 56">
          <g fill="none" stroke="#facc15" stroke-width="6">
            <rect x="10" y="16" width="30" height="24" rx="12"/>
            <rect x="34" y="16" width="30" height="24" rx="12" stroke="#b45309"/>
            <rect x="58" y="16" width="30" height="24" rx="12"/>
            <rect x="82" y="16" width="30" height="24" rx="12" stroke="#b45309"/>
            <rect x="106" y="16" width="30" height="24" rx="12"/>
            <rect x="130" y="16" width="30" height="24" rx="12" stroke="#b45309"/>
          </g>
        </svg>`,
      },
      {
        id: 'swg27-chronograph-dial',
        name: 'Luxury Chrono Watch Bezel Graphic',
        keywords: ['streetwear', 'watch', 'chrono', 'luxury', 'dial', 'bezel', 'accessory', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="48" fill="#18181b" stroke="#facc15" stroke-width="6"/>
          <circle cx="60" cy="60" r="39" fill="#09090b" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="4 6"/>
          <circle cx="60" cy="40" r="8" fill="none" stroke="#94a3b8" stroke-width="2"/>
          <circle cx="42" cy="68" r="8" fill="none" stroke="#94a3b8" stroke-width="2"/>
          <circle cx="78" cy="68" r="8" fill="none" stroke="#94a3b8" stroke-width="2"/>
          <line x1="60" y1="60" x2="60" y2="30" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
          <line x1="60" y1="60" x2="82" y2="52" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="60" cy="60" r="5" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'swg27-fitted-cap-crest',
        name: 'Streetwear Fitted Cap Patch Emblem',
        keywords: ['streetwear', 'cap', 'hat', 'fitted', 'patch', 'crest', 'fashion', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 96">
          <path d="M24 62 C24 30 50 18 76 18 C102 18 118 32 120 62 Z" fill="#18181b" stroke="#ffffff" stroke-width="4"/>
          <path d="M20 62 H138 C134 74 114 78 96 74 H20 Z" fill="#c4f135" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <polygon points="74,30 78,42 90,42 80,49 84,60 74,53 64,60 68,49 58,42 70,42" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'swg27-worldwide-arch',
        name: 'WORLDWIDE ARCHIVE Street Crest',
        keywords: ['streetwear', 'worldwide', 'archive', 'crest', 'tshirt', 'hoodie', 'print', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110">
          <rect x="10" y="14" width="140" height="82" rx="10" fill="#09090b" stroke="#ffffff" stroke-width="4"/>
          <rect x="18" y="22" width="124" height="66" rx="5" fill="none" stroke="#c4f135" stroke-width="2"/>
          <text x="80" y="50" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="16" fill="#ffffff" letter-spacing="1.5">WORLDWIDE</text>
          <text x="80" y="72" text-anchor="middle" font-family="monospace" font-weight="700" font-size="11" fill="#c4f135" letter-spacing="3">STREET ARCHIVE</text>
        </svg>`,
      },
      {
        id: 'swg27-gothic-cross-star',
        name: 'Chrome Gothic Star Back-Print Motif',
        keywords: ['streetwear', 'gothic', 'star', 'chrome', 'tshirt', 'hoodie', 'print', 'symbol'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M60 6 L68 48 L114 60 L68 72 L60 114 L52 72 L6 60 L52 48 Z" fill="#ffffff" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <path d="M60 22 L65 52 L98 60 L65 68 L60 98 L55 68 L22 60 L55 52 Z" fill="#09090b"/>
          <circle cx="60" cy="60" r="8" fill="#c4f135"/>
        </svg>`,
      },
      {
        id: 'swg27-spray-drip-splatter',
        name: 'Graffiti Aerosol Paint Drip Accent',
        keywords: ['streetwear', 'graffiti', 'drip', 'paint', 'splatter', 'spray', 'urban', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 88">
          <path d="M10 18 H150 V34 C140 34 138 68 130 68 C122 68 120 38 110 38 C100 38 98 80 90 80 C82 80 80 34 68 34 C58 34 56 58 48 58 C40 58 38 36 28 36 C20 36 18 48 10 44 Z" fill="#ff3b8d" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'swg27-size-matrix-tag',
        name: 'Apparel Size Run S-M-L-XL Matrix',
        keywords: ['streetwear', 'size', 'tag', 'merch', 'apparel', 'label', 'tshirt', 'hoodie'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 56">
          <rect x="6" y="8" width="164" height="40" rx="6" fill="#09090b" stroke="#ffffff" stroke-width="3"/>
          <rect x="90" y="13" width="34" height="30" rx="4" fill="#c4f135"/>
          <text x="27" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#94a3b8">S</text>
          <text x="67" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#94a3b8">M</text>
          <text x="107" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#09090b">L</text>
          <text x="148" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#ffffff">XL</text>
        </svg>`,
      },
      {
        id: 'swg27-no-restock-seal',
        name: 'NO RESTOCK Heavyweight Drop Stamp',
        keywords: ['streetwear', 'restock', 'drop', 'limited', 'stamp', 'badge', 'merch', 'promo'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="50" fill="#dc2626" stroke="#ffffff" stroke-width="5"/>
          <circle cx="60" cy="60" r="41" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="6 4"/>
          <text x="60" y="54" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="15" fill="#ffffff" letter-spacing="1">NO</text>
          <text x="60" y="73" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="13" fill="#fef08a" letter-spacing="1.2">RESTOCK</text>
        </svg>`,
      },
    ],
  },
  {
    id: 'african-contemporary-editorial-2027',
    title: 'African Contemporary Life & Lagos Editorial',
    subtitle:
      '15 Lagos transport, Adire/Ankara fashion motifs, Lekki bridge skyline, Afrobeats music, Yabacon tech, Naira fintech & Eko stamps',
    accentColor: '#10b981',
    badge: 'LAGOS 2D',
    items: [
      {
        id: 'afr27-danfo-stripe-badge',
        name: 'Lagos Danfo Express Route Badge',
        keywords: ['lagos', 'danfo', 'transport', 'bus', 'nigeria', 'eko', 'yellow', 'badge', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 84">
          <rect x="6" y="8" width="168" height="68" rx="12" fill="#facc15" stroke="#09090b" stroke-width="5"/>
          <rect x="6" y="34" width="168" height="8" fill="#09090b"/>
          <rect x="6" y="46" width="168" height="6" fill="#09090b"/>
          <text x="90" y="28" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="14" fill="#09090b" letter-spacing="2">OSHODI - VI - LEKKI</text>
          <text x="90" y="68" text-anchor="middle" font-family="monospace" font-weight="800" font-size="11" fill="#09090b" letter-spacing="3">EKO EXPRESS</text>
        </svg>`,
      },
      {
        id: 'afr27-lagos-route-pin',
        name: 'Lagos Island Transit Pin Emblem',
        keywords: ['lagos', 'transport', 'map', 'pin', 'island', 'lekki', 'nigeria', 'location'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 132">
          <path d="M60 10 C32 10 14 32 14 58 C14 90 60 122 60 122 C60 122 106 90 106 58 C106 32 88 10 60 10 Z" fill="#10b981" stroke="#ffffff" stroke-width="5" stroke-linejoin="round"/>
          <circle cx="60" cy="54" r="24" fill="#09090b" stroke="#facc15" stroke-width="4"/>
          <text x="60" y="60" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="15" fill="#facc15" letter-spacing="1">LOS</text>
        </svg>`,
      },
      {
        id: 'afr27-adire-indigo-tile',
        name: 'Adire Indigo Geometric Textile Motif',
        keywords: ['african', 'lagos', 'fashion', 'adire', 'indigo', 'textile', 'pattern', 'yoruba', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="8" y="8" width="104" height="104" rx="14" fill="#1e3a8a" stroke="#e0f2fe" stroke-width="4"/>
          <polygon points="60,18 102,60 60,102 18,60" fill="none" stroke="#93c5fd" stroke-width="3.5"/>
          <polygon points="60,34 86,60 60,86 34,60" fill="none" stroke="#ffffff" stroke-width="3"/>
          <circle cx="60" cy="60" r="10" fill="#facc15"/>
          <circle cx="30" cy="30" r="5" fill="#93c5fd"/>
          <circle cx="90" cy="30" r="5" fill="#93c5fd"/>
          <circle cx="30" cy="90" r="5" fill="#93c5fd"/>
          <circle cx="90" cy="90" r="5" fill="#93c5fd"/>
        </svg>`,
      },
      {
        id: 'afr27-asooke-crest',
        name: 'Royal Aso-Oke & Gele Fashion Crest',
        keywords: ['african', 'lagos', 'fashion', 'asooke', 'gele', 'owambe', 'emerald', 'gold', 'crest'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 112">
          <path d="M18 76 C22 36 46 20 70 20 C94 20 118 36 122 76 Z" fill="#065f46" stroke="#facc15" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M26 64 Q70 36 114 64 M34 50 Q70 28 106 50" fill="none" stroke="#facc15" stroke-width="3"/>
          <rect x="22" y="76" width="96" height="16" rx="8" fill="#facc15" stroke="#09090b" stroke-width="3.5"/>
          <circle cx="70" cy="18" r="6" fill="#dc2626" stroke="#facc15" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'afr27-ankara-diamond',
        name: 'Contemporary Ankara Sunburst Emblem',
        keywords: ['african', 'fashion', 'ankara', 'pattern', 'geometric', 'gold', 'textile', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <polygon points="60,8 112,60 60,112 8,60" fill="#ea580c" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <polygon points="60,24 96,60 60,96 24,60" fill="#facc15" stroke="#09090b" stroke-width="3.5"/>
          <polygon points="60,40 80,60 60,80 40,60" fill="#065f46"/>
          <circle cx="60" cy="60" r="8" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'afr27-jollof-stamp',
        name: 'Smoky Party Jollof Culinary Seal',
        keywords: ['lagos', 'food', 'jollof', 'rice', 'nigeria', 'restaurant', 'menu', 'badge', 'stamp'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <circle cx="65" cy="65" r="54" fill="#dc2626" stroke="#fef08a" stroke-width="5"/>
          <circle cx="65" cy="65" r="44" fill="none" stroke="#fef08a" stroke-width="2" stroke-dasharray="5 4"/>
          <text x="65" y="54" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="14" fill="#fef08a" letter-spacing="1.5">PARTY</text>
          <text x="65" y="76" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="18" fill="#ffffff" letter-spacing="1">JOLLOF</text>
          <text x="65" y="94" text-anchor="middle" font-family="monospace" font-weight="700" font-size="9" fill="#fef08a" letter-spacing="2">SMOKY &amp; HOT</text>
        </svg>`,
      },
      {
        id: 'afr27-suya-grill-badge',
        name: 'Lagos Suya Night-Grill Flame Emblem',
        keywords: ['lagos', 'food', 'suya', 'grill', 'yaji', 'nightlife', 'restaurant', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 156 88">
          <rect x="8" y="10" width="140" height="68" rx="14" fill="#09090b" stroke="#f97316" stroke-width="4.5"/>
          <path d="M36 22 C44 32 48 40 46 52 C44 62 36 66 30 62 C22 58 22 46 28 38 C32 32 34 26 36 22 Z" fill="#f97316"/>
          <text x="94" y="44" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="19" fill="#ffffff" letter-spacing="2">SUYA</text>
          <text x="94" y="64" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#facc15" letter-spacing="2">YAJI SPICE</text>
        </svg>`,
      },
      {
        id: 'afr27-gangan-rhythm',
        name: 'Afrobeats Gangan Drum Emblem',
        keywords: ['lagos', 'music', 'afrobeats', 'gangan', 'talking', 'drum', 'nigeria', 'concert'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130">
          <path d="M26 20 H94 L74 65 L94 110 H26 L46 65 Z" fill="#b45309" stroke="#fef08a" stroke-width="4.5" stroke-linejoin="round"/>
          <ellipse cx="60" cy="20" rx="34" ry="8" fill="#fef3c7" stroke="#09090b" stroke-width="3"/>
          <ellipse cx="60" cy="110" rx="34" ry="8" fill="#78350f" stroke="#fef08a" stroke-width="3"/>
          <line x1="36" y1="26" x2="50" y2="104" stroke="#fef3c7" stroke-width="2.5"/>
          <line x1="60" y1="28" x2="60" y2="102" stroke="#fef3c7" stroke-width="2.5"/>
          <line x1="84" y1="26" x2="70" y2="104" stroke="#fef3c7" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'afr27-afrobeats-wave',
        name: 'Afrobeats Live Soundwave Badge',
        keywords: ['lagos', 'music', 'afrobeats', 'soundwave', 'concert', 'detty', 'december', 'flyer'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 76">
          <rect x="6" y="8" width="164" height="60" rx="30" fill="#09090b" stroke="#10b981" stroke-width="4"/>
          <g stroke="#facc15" stroke-width="5" stroke-linecap="round">
            <line x1="32" y1="30" x2="32" y2="46"/>
            <line x1="44" y1="20" x2="44" y2="56"/>
            <line x1="56" y1="26" x2="56" y2="50"/>
            <line x1="68" y1="18" x2="68" y2="58"/>
          </g>
          <text x="122" y="44" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff" letter-spacing="1.2">AFROBEATS</text>
        </svg>`,
      },
      {
        id: 'afr27-lekki-bridge-lineart',
        name: 'Lekki-Ikoyi Link Bridge Architectural Vector',
        keywords: ['lagos', 'architecture', 'lekki', 'ikoyi', 'bridge', 'landmark', 'eko', 'lineart'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 116">
          <line x1="12" y1="88" x2="168" y2="88" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
          <path d="M90 14 L74 102 M90 14 L106 102" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round"/>
          <g stroke="#facc15" stroke-width="2.2">
            <line x1="90" y1="22" x2="24" y2="86"/>
            <line x1="90" y1="32" x2="42" y2="86"/>
            <line x1="90" y1="44" x2="58" y2="86"/>
            <line x1="90" y1="22" x2="156" y2="86"/>
            <line x1="90" y1="32" x2="138" y2="86"/>
            <line x1="90" y1="44" x2="122" y2="86"/>
          </g>
        </svg>`,
      },
      {
        id: 'afr27-vi-skyline',
        name: 'Victoria Island Geometric Skyline',
        keywords: ['lagos', 'architecture', 'skyline', 'victoria', 'island', 'buildings', 'city', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 96">
          <path d="M12 84 V52 H32 V84 M36 84 V34 H58 V84 M62 84 V18 H88 V84 M92 84 V30 H116 V84 M120 84 V44 H142 V84 M146 84 V56 H168 V84" fill="#18181b" stroke="#38bdf8" stroke-width="3.5" stroke-linejoin="round"/>
          <line x1="8" y1="84" x2="172" y2="84" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
          <rect x="68" y="28" width="6" height="6" fill="#facc15"/>
          <rect x="78" y="28" width="6" height="6" fill="#facc15"/>
          <rect x="68" y="42" width="6" height="6" fill="#facc15"/>
          <rect x="100" y="40" width="6" height="6" fill="#38bdf8"/>
        </svg>`,
      },
      {
        id: 'afr27-yabacon-tech-crest',
        name: 'Yabacon Valley Tech Startup Crest',
        keywords: ['lagos', 'technology', 'yaba', 'yabacon', 'startup', 'africa', 'fintech', 'circuit'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
          <polygon points="70,10 124,40 124,100 70,130 16,100 16,40" fill="#09090b" stroke="#10b981" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M44 50 H64 V70 H96 M44 90 H76 V70" fill="none" stroke="#22d3ee" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="44" cy="50" r="5" fill="#10b981"/>
          <circle cx="96" cy="70" r="5" fill="#facc15"/>
          <circle cx="44" cy="90" r="5" fill="#22d3ee"/>
        </svg>`,
      },
      {
        id: 'afr27-naira-pay-badge',
        name: 'Instant Naira Fintech Pay Emblem',
        keywords: ['lagos', 'technology', 'fintech', 'naira', 'payment', 'nigeria', 'banking', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <defs>
            <linearGradient id="afr27_ngn_g" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#10b981"/>
              <stop offset="100%" stop-color="#047857"/>
            </linearGradient>
          </defs>
          <circle cx="65" cy="65" r="52" fill="url(#afr27_ngn_g)" stroke="#ffffff" stroke-width="5"/>
          <text x="65" y="82" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="52" fill="#ffffff">₦</text>
        </svg>`,
      },
      {
        id: 'afr27-eko-vibe-stamp',
        name: 'EKO NO WAHALA Street Stamp',
        keywords: ['lagos', 'eko', 'everyday', 'culture', 'nigeria', 'stamp', 'badge', 'pidgin'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 88">
          <rect x="8" y="10" width="148" height="68" rx="10" transform="rotate(-3 82 44)" fill="#10b981" stroke="#09090b" stroke-width="4.5"/>
          <text x="82" y="42" text-anchor="middle" transform="rotate(-3 82 44)" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="16" fill="#09090b" letter-spacing="1.5">EKO FOR SHOW</text>
          <text x="82" y="62" text-anchor="middle" transform="rotate(-3 82 44)" font-family="monospace" font-weight="800" font-size="10" fill="#ffffff" letter-spacing="2.5">LAGOS • 2027</text>
        </svg>`,
      },
      {
        id: 'afr27-lagos-sunset-palm',
        name: 'Detty December Palm Sunset Emblem',
        keywords: ['lagos', 'detty', 'december', 'sunset', 'palm', 'beach', 'everyday', 'party'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <defs>
            <linearGradient id="afr27_sun_g" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#facc15"/>
              <stop offset="55%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#ec4899"/>
            </linearGradient>
          </defs>
          <circle cx="65" cy="65" r="50" fill="url(#afr27_sun_g)" stroke="#ffffff" stroke-width="4.5"/>
          <path d="M22 86 H108 M28 96 H102" stroke="#09090b" stroke-width="4" stroke-linecap="round"/>
          <path d="M64 106 C64 80 68 62 76 44" fill="none" stroke="#09090b" stroke-width="6" stroke-linecap="round"/>
          <path d="M76 44 C60 32 44 36 34 48 M76 44 C66 26 52 20 40 24 M76 44 C90 30 104 34 112 46 M76 44 C90 42 100 50 104 60" fill="none" stroke="#09090b" stroke-width="5" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'future-tech-ai-hud-2027',
    title: 'Future Technology: AI, Chips & Cyber HUD',
    subtitle:
      '15 autonomous robots, neural AI chips, holographic HUDs, orbital satellites, quadcopter drones & quantum machines',
    accentColor: '#06b6d4',
    badge: 'FUTURE TECH',
    items: [
      {
        id: 'ftc27-robot-head',
        name: 'Autonomous Humanoid Robot Visor Head',
        keywords: ['tech', 'future', 'robot', 'android', 'ai', 'cyber', 'machine', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130">
          <rect x="22" y="24" width="76" height="82" rx="26" fill="#0f172a" stroke="#38bdf8" stroke-width="4"/>
          <rect x="34" y="48" width="52" height="22" rx="11" fill="#020617" stroke="#22d3ee" stroke-width="2.5"/>
          <circle cx="48" cy="59" r="5.5" fill="#22d3ee"/>
          <circle cx="72" cy="59" r="5.5" fill="#22d3ee"/>
          <line x1="60" y1="8" x2="60" y2="24" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
          <circle cx="60" cy="8" r="5" fill="#c4f135"/>
          <line x1="46" y1="86" x2="74" y2="86" stroke="#64748b" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'ftc27-mech-bot',
        name: 'Bipedal Autonomous Mech Unit',
        keywords: ['tech', 'future', 'robot', 'mech', 'machine', 'ai', 'blueprint', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 132">
          <rect x="42" y="14" width="36" height="24" rx="8" fill="#1e293b" stroke="#22d3ee" stroke-width="3.5"/>
          <rect x="49" y="22" width="22" height="7" rx="3.5" fill="#22d3ee"/>
          <rect x="30" y="44" width="60" height="44" rx="10" fill="#0f172a" stroke="#e2e8f0" stroke-width="3.5"/>
          <circle cx="60" cy="66" r="10" fill="none" stroke="#a855f7" stroke-width="3.5"/>
          <circle cx="60" cy="66" r="4" fill="#22d3ee"/>
          <path d="M22 50 V78 M98 50 V78 M44 88 V116 M76 88 V116" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'ftc27-spatial-headset',
        name: 'Spatial AR/VR Neural Headset',
        keywords: ['tech', 'future', 'ai', 'device', 'vr', 'ar', 'spatial', 'headset', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
          <defs>
            <linearGradient id="ftc27_vr_g" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="50%" stop-color="#818cf8"/>
              <stop offset="100%" stop-color="#ec4899"/>
            </linearGradient>
          </defs>
          <path d="M18 44 C18 24 38 18 80 18 C122 18 142 24 142 44 V66 C142 80 128 86 112 86 C98 86 90 74 80 74 C70 74 62 86 48 86 C32 86 18 80 18 66 Z" fill="#0f172a" stroke="#e2e8f0" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M28 46 C28 32 46 28 80 28 C114 28 132 32 132 46 V60 C132 70 122 74 110 74 C98 74 90 64 80 64 C70 64 62 74 50 74 C38 74 28 70 28 60 Z" fill="url(#ftc27_vr_g)" opacity="0.88"/>
          <path d="M38 40 Q80 34 122 40" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/>
        </svg>`,
      },
      {
        id: 'ftc27-ai-orb-device',
        name: 'Neural AI Pocket Assistant Core',
        keywords: ['tech', 'future', 'ai', 'device', 'orb', 'assistant', 'quantum', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <defs>
            <radialGradient id="ftc27_orb_g" cx="38%" cy="34%" r="65%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="35%" stop-color="#22d3ee"/>
              <stop offset="75%" stop-color="#6366f1"/>
              <stop offset="100%" stop-color="#1e1b4b"/>
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="46" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 5"/>
          <circle cx="60" cy="60" r="34" fill="url(#ftc27_orb_g)" stroke="#e0f2fe" stroke-width="3"/>
          <ellipse cx="60" cy="60" rx="52" ry="15" transform="rotate(-22 60 60)" fill="none" stroke="#c4f135" stroke-width="2.8"/>
        </svg>`,
      },
      {
        id: 'ftc27-npu-chip',
        name: 'Quantum Silicon AI Chip (NPU-X)',
        keywords: ['tech', 'future', 'chip', 'processor', 'silicon', 'ai', 'npu', 'hardware', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <g stroke="#38bdf8" stroke-width="4" stroke-linecap="round">
            <line x1="42" y1="8" x2="42" y2="24"/><line x1="65" y1="8" x2="65" y2="24"/><line x1="88" y1="8" x2="88" y2="24"/>
            <line x1="42" y1="106" x2="42" y2="122"/><line x1="65" y1="106" x2="65" y2="122"/><line x1="88" y1="106" x2="88" y2="122"/>
            <line x1="8" y1="42" x2="24" y2="42"/><line x1="8" y1="65" x2="24" y2="65"/><line x1="8" y1="88" x2="24" y2="88"/>
            <line x1="106" y1="42" x2="122" y2="42"/><line x1="106" y1="65" x2="122" y2="65"/><line x1="106" y1="88" x2="122" y2="88"/>
          </g>
          <rect x="24" y="24" width="82" height="82" rx="14" fill="#09090b" stroke="#e2e8f0" stroke-width="4"/>
          <rect x="36" y="36" width="58" height="58" rx="8" fill="#1e293b" stroke="#22d3ee" stroke-width="2.5"/>
          <text x="65" y="71" text-anchor="middle" font-family="Arial Black, monospace" font-weight="900" font-size="16" fill="#22d3ee" letter-spacing="1">AI</text>
        </svg>`,
      },
      {
        id: 'ftc27-photonic-wafer',
        name: 'Photonic Neural Silicon Die',
        keywords: ['tech', 'future', 'chip', 'wafer', 'quantum', 'circuit', 'silicon', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="48" fill="#0f172a" stroke="#a855f7" stroke-width="4"/>
          <g stroke="#38bdf8" stroke-width="1.8" opacity="0.8">
            <line x1="22" y1="40" x2="98" y2="40"/><line x1="14" y1="60" x2="106" y2="60"/><line x1="22" y1="80" x2="98" y2="80"/>
            <line x1="40" y1="22" x2="40" y2="98"/><line x1="60" y1="14" x2="60" y2="106"/><line x1="80" y1="22" x2="80" y2="98"/>
          </g>
          <rect x="44" y="44" width="32" height="32" rx="4" fill="#a855f7" fill-opacity="0.35" stroke="#f0abfc" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'ftc27-holo-radar-hud',
        name: 'Holographic Telemetry Radar HUD',
        keywords: ['tech', 'future', 'holographic', 'interface', 'hud', 'radar', 'ui', 'scifi'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <circle cx="65" cy="65" r="54" fill="none" stroke="#22d3ee" stroke-width="2.5" stroke-dasharray="16 8"/>
          <circle cx="65" cy="65" r="40" fill="none" stroke="#38bdf8" stroke-width="2" opacity="0.7"/>
          <circle cx="65" cy="65" r="24" fill="#22d3ee" fill-opacity="0.14" stroke="#22d3ee" stroke-width="2"/>
          <line x1="65" y1="8" x2="65" y2="122" stroke="#38bdf8" stroke-width="1.5" opacity="0.45"/>
          <line x1="8" y1="65" x2="122" y2="65" stroke="#38bdf8" stroke-width="1.5" opacity="0.45"/>
          <path d="M65 65 L98 34" stroke="#c4f135" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="94" cy="38" r="5" fill="#c4f135"/>
          <circle cx="65" cy="65" r="4.5" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'ftc27-holo-window-hud',
        name: 'Floating Holographic AI Interface Panel',
        keywords: ['tech', 'future', 'holographic', 'interface', 'hud', 'window', 'dashboard', 'ui'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 112">
          <path d="M16 10 H164 L170 16 V96 L160 104 H12 L6 98 V20 Z" fill="#09090b" fill-opacity="0.88" stroke="#22d3ee" stroke-width="3"/>
          <line x1="18" y1="30" x2="158" y2="30" stroke="#22d3ee" stroke-width="1.8" opacity="0.6"/>
          <circle cx="26" cy="20" r="3.5" fill="#c4f135"/>
          <circle cx="38" cy="20" r="3.5" fill="#38bdf8"/>
          <text x="152" y="24" text-anchor="end" font-family="monospace" font-weight="700" font-size="9" fill="#22d3ee">SYS.ONLINE</text>
          <rect x="22" y="44" width="64" height="10" rx="3" fill="#22d3ee" opacity="0.75"/>
          <rect x="22" y="62" width="108" height="8" rx="3" fill="#818cf8" opacity="0.65"/>
          <rect x="22" y="78" width="84" height="8" rx="3" fill="#c4f135" opacity="0.8"/>
        </svg>`,
      },
      {
        id: 'ftc27-holo-spectrum',
        name: 'Neural Frequency Spectrum Hologram',
        keywords: ['tech', 'future', 'holographic', 'interface', 'waveform', 'spectrum', 'ai', 'hud'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 96">
          <rect x="6" y="10" width="168" height="76" rx="10" fill="#020617" stroke="#a855f7" stroke-width="3"/>
          <path d="M18 58 Q34 22 50 54 T82 46 T114 58 T146 34 T164 52" fill="none" stroke="#22d3ee" stroke-width="4" stroke-linecap="round"/>
          <path d="M18 52 Q38 74 58 46 T98 56 T138 38 T164 56" fill="none" stroke="#e879f9" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
        </svg>`,
      },
      {
        id: 'ftc27-leo-satellite',
        name: 'Low-Earth Orbit Comms Satellite',
        keywords: ['tech', 'future', 'satellite', 'space', 'orbit', 'comms', 'machine', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
          <g transform="rotate(-18 80 60)">
            <rect x="10" y="42" width="46" height="36" rx="4" fill="#1d4ed8" stroke="#93c5fd" stroke-width="3"/>
            <line x1="25" y1="42" x2="25" y2="78" stroke="#93c5fd" stroke-width="1.8"/>
            <line x1="41" y1="42" x2="41" y2="78" stroke="#93c5fd" stroke-width="1.8"/>
            <rect x="104" y="42" width="46" height="36" rx="4" fill="#1d4ed8" stroke="#93c5fd" stroke-width="3"/>
            <line x1="119" y1="42" x2="119" y2="78" stroke="#93c5fd" stroke-width="1.8"/>
            <line x1="135" y1="42" x2="135" y2="78" stroke="#93c5fd" stroke-width="1.8"/>
            <rect x="62" y="34" width="36" height="52" rx="6" fill="#e2e8f0" stroke="#09090b" stroke-width="3.5"/>
            <path d="M68 86 Q80 104 92 86" fill="none" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
            <circle cx="80" cy="60" r="8" fill="#0f172a" stroke="#22d3ee" stroke-width="2.5"/>
          </g>
        </svg>`,
      },
      {
        id: 'ftc27-orbital-dish',
        name: 'Deep-Space Orbital Telemetry Dish',
        keywords: ['tech', 'future', 'satellite', 'dish', 'space', 'signal', 'comms', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <path d="M26 42 C24 78 52 104 88 102 Z" fill="#1e293b" stroke="#e2e8f0" stroke-width="4" stroke-linejoin="round"/>
          <line x1="58" y1="70" x2="88" y2="40" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
          <circle cx="92" cy="36" r="6" fill="#c4f135"/>
          <path d="M98 18 A28 28 0 0 1 114 34 M102 8 A40 40 0 0 1 124 30" fill="none" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M36 116 L54 96 L72 116 Z" fill="#64748b" stroke="#e2e8f0" stroke-width="3"/>
        </svg>`,
      },
      {
        id: 'ftc27-quadcopter-drone',
        name: 'Autonomous Quadcopter Tech Drone',
        keywords: ['tech', 'future', 'drone', 'quadcopter', 'uav', 'robotics', 'machine', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110">
          <line x1="26" y1="36" x2="134" y2="36" stroke="#94a3b8" stroke-width="6" stroke-linecap="round"/>
          <ellipse cx="26" cy="26" rx="20" ry="5" fill="#22d3ee" opacity="0.85"/>
          <ellipse cx="134" cy="26" rx="20" ry="5" fill="#22d3ee" opacity="0.85"/>
          <rect x="52" y="28" width="56" height="26" rx="12" fill="#0f172a" stroke="#ffffff" stroke-width="3.5"/>
          <circle cx="80" cy="41" r="7" fill="#22d3ee"/>
          <path d="M60 54 L46 84 M100 54 L114 84 M38 84 H62 M98 84 H122" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'ftc27-stealth-drone',
        name: 'Stealth Autonomous Wing Drone',
        keywords: ['tech', 'future', 'drone', 'stealth', 'aerospace', 'uav', 'machine', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
          <polygon points="80,14 148,68 118,82 80,62 42,82 12,68" fill="#18181b" stroke="#38bdf8" stroke-width="4" stroke-linejoin="round"/>
          <polygon points="80,26 92,52 80,46 68,52" fill="#c4f135"/>
        </svg>`,
      },
      {
        id: 'ftc27-robotic-arm',
        name: 'Precision Industrial Robotic Arm',
        keywords: ['tech', 'future', 'machine', 'robot', 'arm', 'automation', 'factory', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 130">
          <rect x="20" y="102" width="60" height="16" rx="6" fill="#334155" stroke="#e2e8f0" stroke-width="3.5"/>
          <line x1="50" y1="102" x2="34" y2="54" stroke="#f59e0b" stroke-width="12" stroke-linecap="round"/>
          <line x1="34" y1="54" x2="94" y2="30" stroke="#e2e8f0" stroke-width="10" stroke-linecap="round"/>
          <circle cx="50" cy="100" r="9" fill="#0f172a" stroke="#38bdf8" stroke-width="3.5"/>
          <circle cx="34" cy="54" r="9" fill="#0f172a" stroke="#38bdf8" stroke-width="3.5"/>
          <circle cx="94" cy="30" r="8" fill="#0f172a" stroke="#22d3ee" stroke-width="3.5"/>
          <path d="M102 24 L120 18 L114 34 M102 36 L120 44 L114 28" fill="none" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'ftc27-fusion-core',
        name: 'Quantum Fusion Core Reactor',
        keywords: ['tech', 'future', 'machine', 'quantum', 'fusion', 'reactor', 'energy', 'scifi'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <polygon points="65,10 114,38 114,92 65,120 16,92 16,38" fill="#020617" stroke="#22d3ee" stroke-width="4" stroke-linejoin="round"/>
          <circle cx="65" cy="65" r="28" fill="none" stroke="#a855f7" stroke-width="4" stroke-dasharray="10 6"/>
          <circle cx="65" cy="65" r="14" fill="#22d3ee"/>
          <circle cx="65" cy="65" r="6" fill="#ffffff"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'food-hospitality-menu-2027',
    title: 'Food & Hospitality: Culinary & Menu Vectors',
    subtitle:
      '15 Nigerian meals, international cuisine, specialty drinks, chef equipment, fresh ingredients & artisan dessert graphics',
    accentColor: '#f97316',
    badge: 'FOOD 2D',
    items: [
      {
        id: 'fhp27-jollof-bowl-vec',
        name: 'Nigerian Jollof & Plantain Bowl Graphic',
        keywords: ['food', 'hospitality', 'nigerian', 'jollof', 'plantain', 'dodo', 'meal', 'menu', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120">
          <path d="M22 62 H118 C114 94 94 108 70 108 C46 108 26 94 22 62 Z" fill="#18181b" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <ellipse cx="70" cy="62" rx="48" ry="18" fill="#ea580c" stroke="#fef08a" stroke-width="3.5"/>
          <ellipse cx="52" cy="58" rx="12" ry="7" transform="rotate(-18 52 58)" fill="#facc15" stroke="#92400e" stroke-width="2.5"/>
          <ellipse cx="76" cy="54" rx="12" ry="7" transform="rotate(14 76 54)" fill="#facc15" stroke="#92400e" stroke-width="2.5"/>
          <ellipse cx="92" cy="62" rx="11" ry="6" transform="rotate(-10 92 62)" fill="#f59e0b" stroke="#92400e" stroke-width="2.5"/>
          <path d="M50 32 C46 22 54 16 50 10 M70 28 C66 18 74 12 70 6 M90 32 C86 22 94 16 90 10" fill="none" stroke="#fef3c7" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'fhp27-peppersoup-pot',
        name: 'Steaming Spiced Pepper Soup Pot',
        keywords: ['food', 'hospitality', 'nigerian', 'peppersoup', 'soup', 'pot', 'meal', 'restaurant'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120">
          <path d="M18 56 H122 M28 56 V88 C28 100 40 108 70 108 C100 108 112 100 112 88 V56 Z" fill="#dc2626" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <ellipse cx="70" cy="56" rx="42" ry="11" fill="#f97316" stroke="#fef08a" stroke-width="3"/>
          <path d="M54 34 C50 24 58 18 54 12 M72 30 C68 20 76 14 72 8 M90 34 C86 24 94 18 90 12" fill="none" stroke="#fef3c7" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'fhp27-puff-puff-cone',
        name: 'Golden Puff-Puff Small Chops Cone',
        keywords: ['food', 'hospitality', 'nigerian', 'puffpuff', 'smallchops', 'snack', 'lagos', 'dessert'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 132">
          <circle cx="44" cy="48" r="18" fill="#d97706" stroke="#09090b" stroke-width="3.5"/>
          <circle cx="76" cy="48" r="18" fill="#f59e0b" stroke="#09090b" stroke-width="3.5"/>
          <circle cx="60" cy="34" r="19" fill="#fbbf24" stroke="#09090b" stroke-width="3.5"/>
          <polygon points="28,58 92,58 60,122" fill="#fafafa" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <line x1="38" y1="76" x2="82" y2="76" stroke="#10b981" stroke-width="4"/>
          <line x1="46" y1="92" x2="74" y2="92" stroke="#dc2626" stroke-width="4"/>
        </svg>`,
      },
      {
        id: 'fhp27-smash-burger',
        name: 'Double Smash Burger Menu Icon',
        keywords: ['food', 'hospitality', 'burger', 'qsr', 'international', 'cuisine', 'restaurant', 'fastfood'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120">
          <path d="M22 50 C22 24 44 16 70 16 C96 16 118 24 118 50 Z" fill="#f59e0b" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <circle cx="48" cy="30" r="3" fill="#fef3c7"/><circle cx="70" cy="25" r="3" fill="#fef3c7"/><circle cx="92" cy="32" r="3" fill="#fef3c7"/>
          <path d="M18 58 Q32 50 46 58 T74 58 T102 58 T122 58" fill="none" stroke="#22c55e" stroke-width="7" stroke-linecap="round"/>
          <rect x="20" y="64" width="100" height="14" rx="6" fill="#78350f" stroke="#09090b" stroke-width="3.5"/>
          <polygon points="34,64 56,82 78,64 98,80 112,64" fill="#facc15"/>
          <rect x="20" y="80" width="100" height="14" rx="6" fill="#78350f" stroke="#09090b" stroke-width="3.5"/>
          <rect x="22" y="96" width="96" height="14" rx="7" fill="#f59e0b" stroke="#09090b" stroke-width="4"/>
        </svg>`,
      },
      {
        id: 'fhp27-artisan-pizza',
        name: 'Wood-Fired Pepperoni Pizza Slice',
        keywords: ['food', 'hospitality', 'pizza', 'italian', 'international', 'cuisine', 'restaurant'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <path d="M18 28 Q65 10 112 28 L65 118 Z" fill="#facc15" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M16 28 Q65 8 114 28" fill="none" stroke="#d97706" stroke-width="12" stroke-linecap="round"/>
          <circle cx="52" cy="52" r="9" fill="#dc2626" stroke="#09090b" stroke-width="2.5"/>
          <circle cx="78" cy="58" r="9" fill="#dc2626" stroke="#09090b" stroke-width="2.5"/>
          <circle cx="64" cy="84" r="8" fill="#dc2626" stroke="#09090b" stroke-width="2.5"/>
          <circle cx="65" cy="40" r="4" fill="#22c55e"/>
        </svg>`,
      },
      {
        id: 'fhp27-ramen-bowl',
        name: 'Artisan Steaming Ramen Bowl',
        keywords: ['food', 'hospitality', 'ramen', 'noodles', 'asian', 'international', 'cuisine', 'restaurant'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 128">
          <line x1="68" y1="16" x2="130" y2="32" stroke="#fef3c7" stroke-width="5" stroke-linecap="round"/>
          <line x1="66" y1="28" x2="128" y2="42" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
          <path d="M18 62 H126 C122 98 100 114 72 114 C44 114 22 98 18 62 Z" fill="#dc2626" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <ellipse cx="72" cy="62" rx="54" ry="15" fill="#fbbf24" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="50" cy="58" rx="13" ry="9" fill="#ffffff" stroke="#09090b" stroke-width="2.5"/>
          <circle cx="50" cy="58" r="5" fill="#f97316"/>
          <circle cx="92" cy="60" r="10" fill="#fce7f3" stroke="#ec4899" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'fhp27-iced-latte-cup',
        name: 'Specialty Iced Coffee & Matcha Cup',
        keywords: ['food', 'hospitality', 'drink', 'drinks', 'coffee', 'latte', 'cafe', 'iced'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140">
          <line x1="64" y1="8" x2="54" y2="46" stroke="#22c55e" stroke-width="7" stroke-linecap="round"/>
          <path d="M26 44 C26 24 40 18 55 18 C70 18 84 24 84 44 Z" fill="#ffffff" fill-opacity="0.25" stroke="#ffffff" stroke-width="3.5"/>
          <polygon points="24,44 86,44 76,126 34,126" fill="#fef3c7" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <polygon points="28,74 82,74 76,124 34,124" fill="#92400e"/>
          <rect x="40" y="54" width="12" height="12" rx="2" fill="#ffffff" opacity="0.85"/>
          <rect x="58" y="58" width="12" height="12" rx="2" fill="#ffffff" opacity="0.85"/>
        </svg>`,
      },
      {
        id: 'fhp27-zobo-cocktail',
        name: 'Chilled Zobo Hibiscus Citrus Cocktail',
        keywords: ['food', 'hospitality', 'drink', 'drinks', 'zobo', 'cocktail', 'hibiscus', 'bar', 'lagos'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140">
          <circle cx="84" cy="36" r="16" fill="#facc15" stroke="#09090b" stroke-width="3"/>
          <polygon points="24,36 96,36 60,84" fill="#be123c" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <line x1="60" y1="84" x2="60" y2="124" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
          <line x1="38" y1="124" x2="82" y2="124" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
          <line x1="42" y1="48" x2="78" y2="48" stroke="#fda4af" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'fhp27-espresso-portafilter',
        name: 'Barista Espresso Portafilter Emblem',
        keywords: ['food', 'hospitality', 'equipment', 'espresso', 'barista', 'coffee', 'cafe', 'restaurant'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 92">
          <rect x="14" y="28" width="54" height="36" rx="10" fill="#cbd5e1" stroke="#09090b" stroke-width="4"/>
          <rect x="20" y="20" width="42" height="10" rx="4" fill="#f8fafc" stroke="#09090b" stroke-width="3.5"/>
          <path d="M68 42 H104 L160 32 C166 32 168 40 168 46 C168 52 166 60 160 60 L104 50 H68 Z" fill="#18181b" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M36 64 V78 M46 64 V78" stroke="#d97706" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'fhp27-chef-cloche-crest',
        name: 'Fine-Dining Cloche & Cutlery Crest',
        keywords: ['food', 'hospitality', 'equipment', 'restaurant', 'chef', 'cloche', 'dining', 'hotel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 112">
          <circle cx="75" cy="24" r="8" fill="#facc15" stroke="#09090b" stroke-width="3.5"/>
          <path d="M22 82 C22 46 46 32 75 32 C104 32 128 46 128 82 Z" fill="#e2e8f0" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <path d="M40 62 C44 48 56 42 66 42" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
          <rect x="12" y="82" width="126" height="14" rx="7" fill="#facc15" stroke="#09090b" stroke-width="4"/>
        </svg>`,
      },
      {
        id: 'fhp27-chili-spice-set',
        name: 'Red Chili Pepper & Fresh Basil',
        keywords: ['food', 'hospitality', 'ingredients', 'chili', 'pepper', 'spicy', 'herbs', 'cooking'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 120">
          <path d="M92 26 C104 42 96 86 58 102 C36 110 22 104 20 96 C38 92 64 74 72 34 Z" fill="#dc2626" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <path d="M72 34 C76 22 88 18 96 22" fill="none" stroke="#22c55e" stroke-width="6" stroke-linecap="round"/>
          <ellipse cx="42" cy="48" rx="18" ry="10" transform="rotate(-32 42 48)" fill="#22c55e" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="54" cy="30" rx="14" ry="8" transform="rotate(24 54 30)" fill="#16a34a" stroke="#09090b" stroke-width="3.5"/>
        </svg>`,
      },
      {
        id: 'fhp27-citrus-slice-vec',
        name: 'Fresh Sliced Citrus & Mint Ingredient',
        keywords: ['food', 'hospitality', 'ingredients', 'citrus', 'orange', 'lemon', 'fresh', 'fruit'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="48" fill="#f97316" stroke="#09090b" stroke-width="4.5"/>
          <circle cx="60" cy="60" r="40" fill="#fef3c7"/>
          <circle cx="60" cy="60" r="34" fill="#fb923c"/>
          <g stroke="#fef3c7" stroke-width="3.5">
            <line x1="60" y1="24" x2="60" y2="96"/>
            <line x1="24" y1="60" x2="96" y2="60"/>
            <line x1="35" y1="35" x2="85" y2="85"/>
            <line x1="85" y1="35" x2="35" y2="85"/>
          </g>
          <circle cx="60" cy="60" r="6" fill="#fef3c7"/>
        </svg>`,
      },
      {
        id: 'fhp27-berry-cake-slice',
        name: 'Artisan Strawberry Layer Cake Slice',
        keywords: ['food', 'hospitality', 'dessert', 'desserts', 'cake', 'bakery', 'pastry', 'sweet'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 124">
          <polygon points="20,58 118,46 118,104 20,104" fill="#fef3c7" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <rect x="22" y="72" width="94" height="10" fill="#f472b6"/>
          <polygon points="20,58 92,30 118,46" fill="#f472b6" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <circle cx="68" cy="30" r="11" fill="#dc2626" stroke="#09090b" stroke-width="3"/>
          <path d="M62 18 L68 22 L74 18" fill="none" stroke="#22c55e" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'fhp27-softserve-cone',
        name: 'Swirled Soft-Serve Dessert Cone',
        keywords: ['food', 'hospitality', 'dessert', 'desserts', 'icecream', 'cone', 'gelato', 'sweet'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140">
          <path d="M55 12 C62 24 76 26 76 38 C76 46 84 52 82 62 H28 C26 52 34 46 34 38 C34 26 48 24 55 12 Z" fill="#f472b6" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <polygon points="30,62 80,62 55,130" fill="#f59e0b" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <line x1="38" y1="80" x2="72" y2="80" stroke="#92400e" stroke-width="2.5"/>
          <line x1="44" y1="98" x2="66" y2="98" stroke="#92400e" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'fhp27-fresh-daily-seal',
        name: 'CHEF SPECIAL Fresh Daily Menu Stamp',
        keywords: ['food', 'hospitality', 'menu', 'restaurant', 'badge', 'stamp', 'chef', 'fresh'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <circle cx="65" cy="65" r="54" fill="#18181b" stroke="#f59e0b" stroke-width="5"/>
          <circle cx="65" cy="65" r="44" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4"/>
          <text x="65" y="52" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#facc15" letter-spacing="1.5">CHEF&apos;S</text>
          <text x="65" y="72" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="15" fill="#ffffff" letter-spacing="1.2">SPECIAL</text>
          <text x="65" y="92" text-anchor="middle" font-family="monospace" font-weight="700" font-size="9" fill="#fb923c" letter-spacing="2">FRESH DAILY</text>
        </svg>`,
      },
    ],
  },
];
