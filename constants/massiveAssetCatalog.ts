import type { PremiumGraphicAsset, PremiumGraphicPack } from './premiumGraphicPacks';

export type PackCategory =
  | 'nb3-3d'
  | 'finance-crypto'
  | 'seasonal'
  | 'tech-creator'
  | 'commerce-lifestyle'
  | 'industries'
  | 'trends-2027';

export type StudioTreatment =
  | 'glass-orb'
  | 'obsidian-gold'
  | 'chrome-y2k'
  | 'swiss-grid'
  | 'die-cut-sticker'
  | 'risograph'
  | 'neon-hud'
  | 'wax-seal'
  | 'bauhaus-tile'
  | 'tactile-clay'
  | 'brutalist-card'
  | 'floating-duotone';

interface TreatmentMeta {
  id: StudioTreatment;
  label: string;
  keyword: string;
}

const TREATMENT_META: Record<StudioTreatment, TreatmentMeta> = {
  'glass-orb': { id: 'glass-orb', label: 'Liquid Glass', keyword: 'glass' },
  'obsidian-gold': { id: 'obsidian-gold', label: 'Obsidian Foil', keyword: 'luxury' },
  'chrome-y2k': { id: 'chrome-y2k', label: 'Chrome Y2K', keyword: 'chrome' },
  'swiss-grid': { id: 'swiss-grid', label: 'Swiss Grid', keyword: 'swiss' },
  'die-cut-sticker': { id: 'die-cut-sticker', label: 'Vinyl Sticker', keyword: 'sticker' },
  risograph: { id: 'risograph', label: 'Risograph Print', keyword: 'risograph' },
  'neon-hud': { id: 'neon-hud', label: 'Neon HUD', keyword: 'neon' },
  'wax-seal': { id: 'wax-seal', label: 'Studio Seal', keyword: 'seal' },
  'bauhaus-tile': { id: 'bauhaus-tile', label: 'Bauhaus Block', keyword: 'bauhaus' },
  'tactile-clay': { id: 'tactile-clay', label: 'Tactile Clay', keyword: 'clay' },
  'brutalist-card': { id: 'brutalist-card', label: 'Neo-Brutalist', keyword: 'brutalist' },
  'floating-duotone': { id: 'floating-duotone', label: 'Duotone Emblem', keyword: 'duotone' },
};

// 72 hand-crafted 100x100 centered vector motifs spanning every major industry and 2026/2027 aesthetic.
// Each returns crisp SVG primitives using currentColor / stroke / accent tokens.
type MotifRenderer = (fg: string, accent: string) => string;

const MOTIFS: Record<string, { label: string; tags: string[]; render: MotifRenderer }> = {
  bitcoin: {
    label: 'Bitcoin Coin',
    tags: ['bitcoin', 'btc', 'crypto', 'coin'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="24" fill="none" stroke="${fg}" stroke-width="3.5"/><path d="M44 35v30M52 35v30M40 40h13a6 6 0 0 1 0 10H40M40 50h15a6 6 0 0 1 0 11H40" fill="none" stroke="${acc}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  ethereum: {
    label: 'Ethereum Prism',
    tags: ['ethereum', 'eth', 'web3', 'prism'],
    render: (fg, acc) =>
      `<polygon points="50,20 70,51 50,62 30,51" fill="${acc}" fill-opacity="0.28" stroke="${fg}" stroke-width="3" stroke-linejoin="round"/><polygon points="50,80 70,56 50,67 30,56" fill="${fg}" fill-opacity="0.9"/><line x1="50" y1="20" x2="50" y2="62" stroke="${fg}" stroke-width="2.2"/>`,
  },
  solana: {
    label: 'Solana Wave',
    tags: ['solana', 'sol', 'crypto', 'bars'],
    render: (fg, acc) =>
      `<path d="M30 34h36l6-7H36z" fill="${fg}"/><path d="M36 53h36l-6-7H30z" fill="${acc}"/><path d="M30 72h36l6-7H36z" fill="${fg}"/>`,
  },
  wallet: {
    label: 'Cold Wallet',
    tags: ['wallet', 'vault', 'fintech', 'crypto'],
    render: (fg, acc) =>
      `<rect x="25" y="32" width="50" height="36" rx="8" fill="none" stroke="${fg}" stroke-width="3.5"/><path d="M58 44h17v12H58a6 6 0 0 1 0-12z" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3"/><circle cx="60" cy="50" r="2.8" fill="${acc}"/>`,
  },
  candlestick: {
    label: 'Trading Candles',
    tags: ['trading', 'chart', 'candles', 'market'],
    render: (fg, acc) =>
      `<line x1="33" y1="26" x2="33" y2="74" stroke="${fg}" stroke-width="2.5"/><rect x="28" y="42" width="10" height="20" rx="2" fill="${fg}"/><line x1="50" y1="22" x2="50" y2="68" stroke="${acc}" stroke-width="2.5"/><rect x="45" y="32" width="10" height="22" rx="2" fill="${acc}"/><line x1="67" y1="28" x2="67" y2="76" stroke="${fg}" stroke-width="2.5"/><rect x="62" y="38" width="10" height="24" rx="2" fill="${fg}"/>`,
  },
  blockchain: {
    label: 'Chain Nodes',
    tags: ['blockchain', 'nodes', 'network', 'defi'],
    render: (fg, acc) =>
      `<polygon points="50,24 68,34 68,54 50,64 32,54 32,34" fill="none" stroke="${fg}" stroke-width="3"/><line x1="50" y1="24" x2="50" y2="44" stroke="${acc}" stroke-width="2.5"/><line x1="50" y1="44" x2="68" y2="34" stroke="${acc}" stroke-width="2.5"/><line x1="50" y1="44" x2="32" y2="34" stroke="${acc}" stroke-width="2.5"/><circle cx="50" cy="44" r="4" fill="${acc}"/><circle cx="50" cy="74" r="4" fill="${fg}"/><line x1="50" y1="64" x2="50" y2="70" stroke="${fg}" stroke-width="2.5"/>`,
  },
  creditCard: {
    label: 'Metal Card',
    tags: ['card', 'payment', 'fintech', 'bank'],
    render: (fg, acc) =>
      `<rect x="22" y="32" width="56" height="36" rx="7" fill="none" stroke="${fg}" stroke-width="3.5"/><line x1="22" y1="44" x2="78" y2="44" stroke="${fg}" stroke-width="3"/><rect x="30" y="51" width="12" height="9" rx="2" fill="${acc}"/><line x1="48" y1="57" x2="68" y2="57" stroke="${fg}" stroke-width="3" stroke-linecap="round"/>`,
  },
  bankPillars: {
    label: 'Reserve Bank',
    tags: ['bank', 'finance', 'wealth', 'institution'],
    render: (fg, acc) =>
      `<polygon points="50,24 24,38 76,38" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3" stroke-linejoin="round"/><line x1="32" y1="42" x2="32" y2="66" stroke="${fg}" stroke-width="4" stroke-linecap="round"/><line x1="44" y1="42" x2="44" y2="66" stroke="${fg}" stroke-width="4" stroke-linecap="round"/><line x1="56" y1="42" x2="56" y2="66" stroke="${fg}" stroke-width="4" stroke-linecap="round"/><line x1="68" y1="42" x2="68" y2="66" stroke="${fg}" stroke-width="4" stroke-linecap="round"/><line x1="22" y1="72" x2="78" y2="72" stroke="${fg}" stroke-width="4" stroke-linecap="round"/>`,
  },
  nfcTap: {
    label: 'Contactless Pay',
    tags: ['nfc', 'tap', 'contactless', 'pay'],
    render: (fg, acc) =>
      `<circle cx="32" cy="50" r="5" fill="${acc}"/><path d="M43 41a13 13 0 0 1 0 18M52 34a22 22 0 0 1 0 32M61 27a31 31 0 0 1 0 46" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  coinStack: {
    label: 'Currency Stack',
    tags: ['coins', 'money', 'savings', 'wealth'],
    render: (fg, acc) =>
      `<ellipse cx="50" cy="34" rx="20" ry="8" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3"/><path d="M30 34v12c0 4.4 9 8 20 8s20-3.6 20-8V34M30 46v12c0 4.4 9 8 20 8s20-3.6 20-8V46M30 58v10c0 4.4 9 8 20 8s20-3.6 20-8V58" fill="none" stroke="${fg}" stroke-width="3"/>`,
  },
  growthChart: {
    label: 'Growth Arrow',
    tags: ['growth', 'analytics', 'kpi', 'revenue'],
    render: (fg, acc) =>
      `<rect x="26" y="56" width="10" height="18" rx="2" fill="${fg}" opacity="0.65"/><rect x="44" y="46" width="10" height="28" rx="2" fill="${fg}" opacity="0.85"/><rect x="62" y="34" width="10" height="40" rx="2" fill="${acc}"/><path d="M26 44l18-12 12 6 16-14m-10 0h10v10" fill="none" stroke="${fg}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  vaultDoor: {
    label: 'Vault Safe',
    tags: ['vault', 'safe', 'security', 'deposit'],
    render: (fg, acc) =>
      `<rect x="24" y="24" width="52" height="52" rx="10" fill="none" stroke="${fg}" stroke-width="3.5"/><circle cx="50" cy="50" r="14" fill="none" stroke="${acc}" stroke-width="3.5"/><circle cx="50" cy="50" r="4" fill="${fg}"/><path d="M50 36v-6M50 70v-6M36 50h-6M70 50h-6" stroke="${fg}" stroke-width="3" stroke-linecap="round"/>`,
  },
  shieldCheck: {
    label: 'Trust Shield',
    tags: ['shield', 'security', 'verified', 'trust'],
    render: (fg, acc) =>
      `<path d="M50 22l24 9v18c0 14-10 24-24 29-14-5-24-15-24-29V31z" fill="${acc}" fill-opacity="0.22" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><path d="M39 50l7 7 15-16" fill="none" stroke="${acc}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  keyLock: {
    label: 'Crypto Key',
    tags: ['key', 'access', 'private', 'unlock'],
    render: (fg, acc) =>
      `<circle cx="38" cy="48" r="12" fill="none" stroke="${fg}" stroke-width="3.5"/><circle cx="38" cy="48" r="4" fill="${acc}"/><path d="M50 48h26M64 48v10M73 48v7" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  globeWire: {
    label: 'Global Wire',
    tags: ['globe', 'world', 'remittance', 'international'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="24" fill="none" stroke="${fg}" stroke-width="3.2"/><ellipse cx="50" cy="50" rx="11" ry="24" fill="none" stroke="${acc}" stroke-width="2.6"/><line x1="26" y1="50" x2="74" y2="50" stroke="${fg}" stroke-width="2.6"/><path d="M31 38h38M31 62h38" stroke="${fg}" stroke-width="2" opacity="0.7"/>`,
  },
  christmasTree: {
    label: 'Holiday Pine',
    tags: ['christmas', 'tree', 'pine', 'holiday'],
    render: (fg, acc) =>
      `<polygon points="50,20 32,44 68,44" fill="${fg}"/><polygon points="50,34 26,60 74,60" fill="${fg}" opacity="0.9"/><polygon points="50,48 22,74 78,74" fill="${fg}" opacity="0.82"/><rect x="45" y="74" width="10" height="8" rx="1.5" fill="${acc}"/><circle cx="50" cy="18" r="4.5" fill="${acc}"/><circle cx="44" cy="52" r="3" fill="${acc}"/><circle cx="58" cy="64" r="3" fill="${acc}"/>`,
  },
  snowflake: {
    label: 'Winter Snowflake',
    tags: ['snowflake', 'winter', 'christmas', 'frost'],
    render: (fg, acc) =>
      `<path d="M50 22v56M22 50h56M30 30l40 40M70 30L30 70" stroke="${fg}" stroke-width="3.2" stroke-linecap="round"/><path d="M44 28l6 6 6-6M44 72l6-6 6 6M28 44l6 6-6 6M72 44l-6 6 6 6" fill="none" stroke="${acc}" stroke-width="2.8" stroke-linecap="round"/><circle cx="50" cy="50" r="5" fill="${acc}"/>`,
  },
  bauble: {
    label: 'Festive Bauble',
    tags: ['bauble', 'ornament', 'christmas', 'decor'],
    render: (fg, acc) =>
      `<rect x="44" y="22" width="12" height="7" rx="2" fill="${acc}"/><circle cx="50" cy="55" r="23" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="3.5"/><path d="M29 52q10 8 21 0t21 0" fill="none" stroke="${acc}" stroke-width="3.2"/><circle cx="42" cy="45" r="3.5" fill="${fg}" opacity="0.6"/>`,
  },
  giftBox: {
    label: 'Luxury Gift',
    tags: ['gift', 'present', 'box', 'holiday'],
    render: (fg, acc) =>
      `<rect x="26" y="42" width="48" height="34" rx="5" fill="none" stroke="${fg}" stroke-width="3.5"/><rect x="23" y="34" width="54" height="10" rx="3" fill="${fg}" fill-opacity="0.2" stroke="${fg}" stroke-width="3"/><line x1="50" y1="34" x2="50" y2="76" stroke="${acc}" stroke-width="4"/><path d="M50 34c-8-12-18-8-12 0M50 34c8-12 18-8 12 0" fill="none" stroke="${acc}" stroke-width="3.2" stroke-linecap="round"/>`,
  },
  bell: {
    label: 'Sleigh Bell',
    tags: ['bell', 'christmas', 'jingle', 'holiday'],
    render: (fg, acc) =>
      `<path d="M50 26c-12 0-18 9-18 22v10l-6 7h48l-6-7V48c0-13-6-22-18-22z" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="72" r="5" fill="${acc}"/><circle cx="50" cy="23" r="3" fill="${acc}"/>`,
  },
  candyCane: {
    label: 'Candy Cane',
    tags: ['candy', 'christmas', 'sweet', 'festive'],
    render: (fg, acc) =>
      `<path d="M42 76V40a12 12 0 1 1 24 0v4" fill="none" stroke="${fg}" stroke-width="9" stroke-linecap="round"/><path d="M42 76V40a12 12 0 1 1 24 0v4" fill="none" stroke="${acc}" stroke-width="9" stroke-dasharray="6 8" stroke-linecap="round"/>`,
  },
  wreath: {
    label: 'Holiday Wreath',
    tags: ['wreath', 'christmas', 'pine', 'ribbon'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="22" fill="none" stroke="${fg}" stroke-width="10" stroke-dasharray="10 4"/><circle cx="50" cy="28" r="4" fill="${acc}"/><circle cx="72" cy="50" r="4" fill="${acc}"/><circle cx="28" cy="50" r="4" fill="${acc}"/><path d="M42 72l8-6 8 6-4-10h-8z" fill="${acc}"/>`,
  },
  champagne: {
    label: 'Gala Flutes',
    tags: ['champagne', 'celebration', 'newyear', 'party'],
    render: (fg, acc) =>
      `<path d="M36 28h12l-2 22a6 6 0 0 1-8 0zM42 52v22M35 74h14" fill="none" stroke="${fg}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 28h12l-2 22a6 6 0 0 1-8 0zM60 52v22M53 74h14" fill="none" stroke="${fg}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="20" r="3" fill="${acc}"/><circle cx="44" cy="23" r="2" fill="${acc}"/><circle cx="57" cy="22" r="2" fill="${acc}"/>`,
  },
  sparkle4: {
    label: 'Four-Point Sparkle',
    tags: ['sparkle', 'star', 'glint', 'y2k'],
    render: (fg, acc) =>
      `<path d="M50 18c0 20 12 32 32 32-20 0-32 12-32 32 0-20-12-32-32-32 20 0 32-12 32-32z" fill="${fg}"/><path d="M74 22c0 6 3 9 9 9-6 0-9 3-9 9 0-6-3-9-9-9 6 0 9-3 9-9z" fill="${acc}"/>`,
  },
  starburst: {
    label: 'Promo Starburst',
    tags: ['starburst', 'burst', 'badge', 'promo'],
    render: (fg, acc) =>
      `<polygon points="50,18 57,33 74,26 68,42 84,50 68,58 74,74 57,67 50,82 43,67 26,74 32,58 16,50 32,42 26,26 43,33" fill="${acc}" fill-opacity="0.28" stroke="${fg}" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="50" r="10" fill="${fg}"/>`,
  },
  crown: {
    label: 'Royal Crown',
    tags: ['crown', 'luxury', 'vip', 'king'],
    render: (fg, acc) =>
      `<path d="M24 68L28 36l14 14 8-20 8 20 14-14 4 32z" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><line x1="24" y1="75" x2="76" y2="75" stroke="${fg}" stroke-width="4" stroke-linecap="round"/>`,
  },
  diamond: {
    label: 'Cut Diamond',
    tags: ['diamond', 'gem', 'jewelry', 'luxury'],
    render: (fg, acc) =>
      `<polygon points="34,28 66,28 78,44 50,76 22,44" fill="${acc}" fill-opacity="0.25" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><line x1="22" y1="44" x2="78" y2="44" stroke="${fg}" stroke-width="2.5"/><path d="M34 28l8 16 8 32 8-32 8-16" fill="none" stroke="${fg}" stroke-width="2.2"/>`,
  },
  flame: {
    label: 'Kinetic Flame',
    tags: ['flame', 'fire', 'hot', 'trending'],
    render: (fg, acc) =>
      `<path d="M52 20c14 14 20 26 20 38a22 22 0 1 1-44 0c0-10 6-20 12-26 0 7 4 11 8 11-2-9 0-17 4-23z" fill="${fg}" fill-opacity="0.2" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><path d="M50 48c6 6 9 11 9 16a9 9 0 1 1-18 0c0-5 3-10 9-16z" fill="${acc}"/>`,
  },
  lightning: {
    label: 'Flash Bolt',
    tags: ['lightning', 'bolt', 'flash', 'energy'],
    render: (fg, acc) =>
      `<polygon points="56,18 28,54 48,54 42,82 72,46 52,46" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/>`,
  },
  heart: {
    label: 'Sculpted Heart',
    tags: ['heart', 'love', 'like', 'beauty'],
    render: (fg, acc) =>
      `<path d="M50 76C32 64 22 52 22 39a14 14 0 0 1 28-3 14 14 0 0 1 28 3c0 13-10 25-28 37z" fill="${acc}" fill-opacity="0.32" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/>`,
  },
  trophy: {
    label: 'Champion Cup',
    tags: ['trophy', 'award', 'winner', 'sports'],
    render: (fg, acc) =>
      `<path d="M34 26h32v16a16 16 0 0 1-32 0z" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3.5"/><path d="M34 32h-8c0 10 4 14 8 14M66 32h8c0 10-4 14-8 14M50 58v12M38 74h24" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  microphone: {
    label: 'Studio Mic',
    tags: ['microphone', 'podcast', 'music', 'voice'],
    render: (fg, acc) =>
      `<rect x="40" y="22" width="20" height="32" rx="10" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3.5"/><path d="M31 46a19 19 0 0 0 38 0M50 65v11M39 76h22" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  headphones: {
    label: 'DJ Headphones',
    tags: ['headphones', 'audio', 'music', 'dj'],
    render: (fg, acc) =>
      `<path d="M26 54v-6a24 24 0 0 1 48 0v6" fill="none" stroke="${fg}" stroke-width="4" stroke-linecap="round"/><rect x="22" y="50" width="11" height="22" rx="5" fill="${acc}" stroke="${fg}" stroke-width="3"/><rect x="67" y="50" width="11" height="22" rx="5" fill="${acc}" stroke="${fg}" stroke-width="3"/>`,
  },
  vinyl: {
    label: 'Vinyl Record',
    tags: ['vinyl', 'record', 'music', 'album'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="26" fill="none" stroke="${fg}" stroke-width="4"/><circle cx="50" cy="50" r="18" fill="none" stroke="${fg}" stroke-width="1.5" opacity="0.5"/><circle cx="50" cy="50" r="9" fill="${acc}"/><circle cx="50" cy="50" r="2.8" fill="${fg}"/>`,
  },
  waveform: {
    label: 'Audio Wave',
    tags: ['waveform', 'sound', 'podcast', 'equalizer'],
    render: (fg, acc) =>
      `<path d="M24 50v0M31 42v16M39 32v36M47 24v52M55 34v32M63 28v44M71 40v20M78 46v8" stroke="${fg}" stroke-width="4.5" stroke-linecap="round"/><line x1="47" y1="24" x2="47" y2="76" stroke="${acc}" stroke-width="4.5" stroke-linecap="round"/>`,
  },
  sneaker: {
    label: 'Street Runner',
    tags: ['sneaker', 'shoe', 'streetwear', 'drop'],
    render: (fg, acc) =>
      `<path d="M22 62h56v8H22z" fill="${acc}"/><path d="M24 60V42l12 6 12-10 8 10 18 4c4 1 6 4 6 8H24z" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/>`,
  },
  perfume: {
    label: 'Atelier Flacon',
    tags: ['perfume', 'fragrance', 'beauty', 'luxury'],
    render: (fg, acc) =>
      `<rect x="42" y="22" width="16" height="10" rx="2" fill="${acc}"/><rect x="30" y="36" width="40" height="40" rx="8" fill="none" stroke="${fg}" stroke-width="3.5"/><rect x="38" y="48" width="24" height="16" rx="2" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="2"/>`,
  },
  hanger: {
    label: 'Couture Hanger',
    tags: ['fashion', 'apparel', 'clothing', 'lookbook'],
    render: (fg, acc) =>
      `<path d="M50 36a6 6 0 1 0-6-6M50 36L22 58c-2 2-1 6 2 6h52c3 0 4-4 2-6z" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="48" r="3.5" fill="${acc}"/>`,
  },
  leaf: {
    label: 'Botanical Leaf',
    tags: ['leaf', 'organic', 'eco', 'botanical'],
    render: (fg, acc) =>
      `<path d="M28 72C28 42 46 24 74 24c0 28-18 48-46 48z" fill="${acc}" fill-opacity="0.28" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 74L60 40" stroke="${fg}" stroke-width="3" stroke-linecap="round"/>`,
  },
  lotus: {
    label: 'Wellness Lotus',
    tags: ['lotus', 'spa', 'yoga', 'wellness'],
    render: (fg, acc) =>
      `<path d="M50 26c9 12 9 28 0 42-9-14-9-30 0-42z" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3"/><path d="M50 68c-16-2-24-12-26-26 12 2 20 10 26 26zM50 68c16-2 24-12 26-26-12 2-20 10-26 26z" fill="none" stroke="${fg}" stroke-width="3" stroke-linejoin="round"/>`,
  },
  sun: {
    label: 'Solar Emblem',
    tags: ['sun', 'solar', 'summer', 'radiant'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="13" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3.5"/><path d="M50 20v8M50 72v8M20 50h8M72 50h8M29 29l6 6M65 65l6 6M71 29l-6 6M35 65l-6 6" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  crescent: {
    label: 'Gold Crescent',
    tags: ['moon', 'crescent', 'eid', 'ramadan', 'night'],
    render: (fg, acc) =>
      `<path d="M58 24a24 24 0 1 0 14 44 20 20 0 1 1-14-44z" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><path d="M66 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="${acc}"/>`,
  },
  rocket: {
    label: 'Launch Rocket',
    tags: ['rocket', 'launch', 'startup', 'growth'],
    render: (fg, acc) =>
      `<path d="M50 20c10 10 14 24 12 40H38c-2-16 2-30 12-40z" fill="${fg}" fill-opacity="0.16" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="42" r="5" fill="${acc}"/><path d="M38 50l-10 10h10M62 50l10 10H62M45 66l5 12 5-12" fill="none" stroke="${fg}" stroke-width="3" stroke-linejoin="round"/>`,
  },
  microchip: {
    label: 'AI Silicon Chip',
    tags: ['ai', 'chip', 'processor', 'tech'],
    render: (fg, acc) =>
      `<rect x="33" y="33" width="34" height="34" rx="6" fill="none" stroke="${fg}" stroke-width="3.5"/><rect x="42" y="42" width="16" height="16" rx="3" fill="${acc}"/><path d="M42 23v10M58 23v10M42 67v10M58 67v10M23 42h10M23 58h10M67 42h10M67 58h10" stroke="${fg}" stroke-width="3" stroke-linecap="round"/>`,
  },
  neuralNet: {
    label: 'Neural Mesh',
    tags: ['neural', 'ai', 'agent', 'intelligence'],
    render: (fg, acc) =>
      `<path d="M28 34l22-10 22 10-22 16zM28 34v32l22 10 22-10V34M28 66l22-16 22 16" fill="none" stroke="${fg}" stroke-width="2.5" opacity="0.8"/><circle cx="50" cy="24" r="4.5" fill="${acc}"/><circle cx="28" cy="34" r="4" fill="${fg}"/><circle cx="72" cy="34" r="4" fill="${fg}"/><circle cx="50" cy="50" r="5.5" fill="${acc}"/><circle cx="28" cy="66" r="4" fill="${fg}"/><circle cx="72" cy="66" r="4" fill="${fg}"/><circle cx="50" cy="76" r="4.5" fill="${acc}"/>`,
  },
  codeTag: {
    label: 'Code Brackets',
    tags: ['code', 'dev', 'api', 'saas'],
    render: (fg, acc) =>
      `<path d="M36 34L22 50l14 16M64 34l14 16-14 16" fill="none" stroke="${fg}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><line x1="55" y1="28" x2="45" y2="72" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>`,
  },
  cloud: {
    label: 'Cloud Engine',
    tags: ['cloud', 'saas', 'infra', 'sync'],
    render: (fg, acc) =>
      `<path d="M34 66h34a12 12 0 0 0 2-23.8A16 16 0 0 0 38 38a14 14 0 0 0-4 28z" fill="${acc}" fill-opacity="0.25" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/>`,
  },
  terminal: {
    label: 'CLI Console',
    tags: ['terminal', 'console', 'developer', 'os'],
    render: (fg, acc) =>
      `<rect x="22" y="28" width="56" height="44" rx="7" fill="none" stroke="${fg}" stroke-width="3.5"/><path d="M33 44l8 6-8 6" fill="none" stroke="${acc}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="47" y1="56" x2="64" y2="56" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  house: {
    label: 'Modern Villa',
    tags: ['house', 'realestate', 'home', 'property'],
    render: (fg, acc) =>
      `<path d="M22 48L50 24l28 24" fill="none" stroke="${fg}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 44v30h40V44" fill="none" stroke="${fg}" stroke-width="3.5"/><rect x="44" y="54" width="12" height="20" rx="2" fill="${acc}"/>`,
  },
  skyscraper: {
    label: 'City Tower',
    tags: ['architecture', 'tower', 'commercial', 'realestate'],
    render: (fg, acc) =>
      `<rect x="30" y="24" width="24" height="52" fill="none" stroke="${fg}" stroke-width="3.2"/><rect x="54" y="40" width="18" height="36" fill="${acc}" fill-opacity="0.25" stroke="${fg}" stroke-width="3.2"/><path d="M37 33h4M45 33h4M37 43h4M45 43h4M37 53h4M45 53h4M60 49h6M60 59h6" stroke="${fg}" stroke-width="3" stroke-linecap="round"/>`,
  },
  plane: {
    label: 'Jet Aviation',
    tags: ['travel', 'flight', 'aviation', 'hotel'],
    render: (fg, acc) =>
      `<path d="M50 22l6 20 20 8v7l-20-5v14l7 5v5l-13-3-13 3v-5l7-5V52l-20 5v-7l20-8z" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3" stroke-linejoin="round"/>`,
  },
  compass: {
    label: 'Studio Compass',
    tags: ['compass', 'travel', 'explore', 'navigation'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="24" fill="none" stroke="${fg}" stroke-width="3.5"/><polygon points="62,38 54,54 38,62 46,46" fill="${acc}" stroke="${fg}" stroke-width="2.5" stroke-linejoin="round"/>`,
  },
  car: {
    label: 'EV Coupe',
    tags: ['car', 'automotive', 'ev', 'motorsport'],
    render: (fg, acc) =>
      `<path d="M24 56l6-14h40l6 14v10H24z" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="34" cy="66" r="5" fill="${acc}"/><circle cx="66" cy="66" r="5" fill="${acc}"/><line x1="34" y1="50" x2="66" y2="50" stroke="${acc}" stroke-width="2.5"/>`,
  },
  solarPanel: {
    label: 'Solar Array',
    tags: ['solar', 'energy', 'epc', 'cleantech'],
    render: (fg, acc) =>
      `<polygon points="28,34 72,34 78,64 22,64" fill="${acc}" fill-opacity="0.22" stroke="${fg}" stroke-width="3.2" stroke-linejoin="round"/><line x1="42" y1="34" x2="39" y2="64" stroke="${fg}" stroke-width="2.4"/><line x1="58" y1="34" x2="61" y2="64" stroke="${fg}" stroke-width="2.4"/><line x1="25" y1="49" x2="75" y2="49" stroke="${fg}" stroke-width="2.4"/><line x1="50" y1="64" x2="50" y2="76" stroke="${fg}" stroke-width="3.5"/><line x1="38" y1="76" x2="62" y2="76" stroke="${acc}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  dumbbell: {
    label: 'Iron Dumbbell',
    tags: ['fitness', 'gym', 'workout', 'strength'],
    render: (fg, acc) =>
      `<line x1="26" y1="50" x2="74" y2="50" stroke="${fg}" stroke-width="4.5"/><rect x="24" y="36" width="8" height="28" rx="3" fill="${acc}" stroke="${fg}" stroke-width="2.5"/><rect x="68" y="36" width="8" height="28" rx="3" fill="${acc}" stroke="${fg}" stroke-width="2.5"/><rect x="34" y="41" width="5" height="18" rx="2" fill="${fg}"/><rect x="61" y="41" width="5" height="18" rx="2" fill="${fg}"/>`,
  },
  pulse: {
    label: 'Vital Pulse',
    tags: ['health', 'medical', 'fitness', 'biotech'],
    render: (fg, acc) =>
      `<path d="M20 52h14l6-18 10 34 8-22 6 6h16" fill="none" stroke="${fg}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="52" r="4" fill="${acc}"/>`,
  },
  gradCap: {
    label: 'Academy Cap',
    tags: ['education', 'course', 'academy', 'edtech'],
    render: (fg, acc) =>
      `<polygon points="50,28 22,42 50,56 78,42" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3.2" stroke-linejoin="round"/><path d="M32 48v14c0 5 8 9 18 9s18-4 18-9V48" fill="none" stroke="${fg}" stroke-width="3.2"/><line x1="76" y1="43" x2="76" y2="62" stroke="${acc}" stroke-width="3" stroke-linecap="round"/>`,
  },
  shoppingBag: {
    label: 'Retail Tote',
    tags: ['shop', 'ecommerce', 'retail', 'bag'],
    render: (fg, acc) =>
      `<path d="M28 38h44l4 36H24z" fill="${acc}" fill-opacity="0.24" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><path d="M38 38v-6a12 12 0 0 1 24 0v6" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  priceTag: {
    label: 'Drop Tag',
    tags: ['sale', 'price', 'discount', 'promo'],
    render: (fg, acc) =>
      `<path d="M26 26h22l28 28-22 22-28-28z" fill="${acc}" fill-opacity="0.28" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="38" cy="38" r="4" fill="${fg}"/>`,
  },
  barcode: {
    label: 'Studio Barcode',
    tags: ['barcode', 'packaging', 'streetwear', 'label'],
    render: (fg, acc) =>
      `<path d="M26 30v40M33 30v40M39 30v40M47 30v40M53 30v40M61 30v40M68 30v40M74 30v40" stroke="${fg}" stroke-width="3.5" stroke-linecap="square"/><line x1="22" y1="50" x2="78" y2="50" stroke="${acc}" stroke-width="3"/>`,
  },
  truck: {
    label: 'Express Freight',
    tags: ['logistics', 'delivery', 'shipping', 'cargo'],
    render: (fg, acc) =>
      `<rect x="22" y="36" width="34" height="26" rx="3" fill="none" stroke="${fg}" stroke-width="3.2"/><path d="M56 44h14l8 10v8H56z" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3.2" stroke-linejoin="round"/><circle cx="34" cy="66" r="5" fill="${fg}"/><circle cx="66" cy="66" r="5" fill="${fg}"/>`,
  },
  scales: {
    label: 'Advisory Scales',
    tags: ['legal', 'consulting', 'justice', 'b2b'],
    render: (fg, acc) =>
      `<line x1="50" y1="24" x2="50" y2="74" stroke="${fg}" stroke-width="3.5"/><line x1="28" y1="34" x2="72" y2="34" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/><path d="M28 34l-7 18h14zM72 34l-7 18h14z" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="2.5" stroke-linejoin="round"/><line x1="36" y1="74" x2="64" y2="74" stroke="${fg}" stroke-width="4" stroke-linecap="round"/>`,
  },
  coffee: {
    label: 'Artisan Espresso',
    tags: ['coffee', 'cafe', 'matcha', 'drink'],
    render: (fg, acc) =>
      `<path d="M28 40h34v18a14 14 0 0 1-14 14h-6a14 14 0 0 1-14-14z" fill="${acc}" fill-opacity="0.25" stroke="${fg}" stroke-width="3.5"/><path d="M62 44h7a6 6 0 0 1 0 12h-7" fill="none" stroke="${fg}" stroke-width="3.5"/><path d="M38 30c0-4 4-4 4-8M50 30c0-4 4-4 4-8" fill="none" stroke="${acc}" stroke-width="2.8" stroke-linecap="round"/>`,
  },
  burger: {
    label: 'Gourmet Burger',
    tags: ['food', 'burger', 'qsr', 'restaurant'],
    render: (fg, acc) =>
      `<path d="M24 46c0-14 12-20 26-20s26 6 26 20z" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3.5"/><line x1="22" y1="54" x2="78" y2="54" stroke="${acc}" stroke-width="5" stroke-linecap="round"/><rect x="25" y="61" width="50" height="10" rx="5" fill="none" stroke="${fg}" stroke-width="3.5"/>`,
  },
  camera: {
    label: 'Editorial Camera',
    tags: ['camera', 'photo', 'film', 'studio'],
    render: (fg, acc) =>
      `<path d="M24 38h10l5-8h22l5 8h10v32H24z" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="54" r="10" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3.2"/>`,
  },
  gamepad: {
    label: 'Esports Controller',
    tags: ['gaming', 'esports', 'controller', 'stream'],
    render: (fg, acc) =>
      `<path d="M24 58c0-14 8-22 26-22s26 8 26 22c0 8-6 12-12 8l-6-4H42l-6 4c-6 4-12 0-12-8z" fill="none" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><path d="M36 47v8M32 51h8" stroke="${fg}" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="49" r="2.8" fill="${acc}"/><circle cx="66" cy="54" r="2.8" fill="${acc}"/>`,
  },
  playBtn: {
    label: 'Creator Play',
    tags: ['video', 'youtube', 'reels', 'tiktok'],
    render: (fg, acc) =>
      `<rect x="22" y="30" width="56" height="40" rx="12" fill="${acc}" fill-opacity="0.25" stroke="${fg}" stroke-width="3.5"/><polygon points="44,41 62,50 44,59" fill="${fg}"/>`,
  },
  megaphone: {
    label: 'Campaign Horn',
    tags: ['marketing', 'announcement', 'promo', 'viral'],
    render: (fg, acc) =>
      `<path d="M26 46h12l26-14v36L38 54H26z" fill="${acc}" fill-opacity="0.28" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/><path d="M34 54l4 16h8l-3-16" fill="none" stroke="${fg}" stroke-width="3"/>`,
  },
  ribbonBow: {
    label: 'Coquette Bow',
    tags: ['bow', 'ribbon', 'coquette', 'gift'],
    render: (fg, acc) =>
      `<path d="M50 48C34 30 20 38 26 52c4 8 16 4 24-4zM50 48c16-18 30-10 24 4-4 8-16 4-24-4z" fill="${acc}" fill-opacity="0.35" stroke="${fg}" stroke-width="3.2" stroke-linejoin="round"/><path d="M46 52l-8 22M54 52l8 22" stroke="${fg}" stroke-width="3.5" stroke-linecap="round"/><circle cx="50" cy="48" r="5" fill="${fg}"/>`,
  },
  swissGrid: {
    label: 'Modular Grid',
    tags: ['swiss', 'grid', 'editorial', 'layout'],
    render: (fg, acc) =>
      `<rect x="24" y="24" width="52" height="52" fill="none" stroke="${fg}" stroke-width="3"/><line x1="24" y1="42" x2="76" y2="42" stroke="${fg}" stroke-width="2.2"/><line x1="24" y1="58" x2="76" y2="58" stroke="${fg}" stroke-width="2.2"/><line x1="42" y1="24" x2="42" y2="76" stroke="${fg}" stroke-width="2.2"/><line x1="58" y1="24" x2="58" y2="76" stroke="${fg}" stroke-width="2.2"/><rect x="42" y="42" width="16" height="16" fill="${acc}"/>`,
  },
  cyberSigil: {
    label: 'Cyber Sigil',
    tags: ['cybercore', 'sigil', 'y2k', 'tribal'],
    render: (fg, acc) =>
      `<path d="M50 18c4 18 14 28 32 32-18 4-28 14-32 32-4-18-14-28-32-32 18-4 28-14 32-32z" fill="none" stroke="${fg}" stroke-width="3"/><ellipse cx="50" cy="50" rx="28" ry="10" fill="none" stroke="${acc}" stroke-width="2.5" transform="rotate(-35 50 50)"/><ellipse cx="50" cy="50" rx="28" ry="10" fill="none" stroke="${acc}" stroke-width="2.5" transform="rotate(35 50 50)"/>`,
  },
  orbitRings: {
    label: 'Orbital Rings',
    tags: ['orbit', 'kinetic', 'abstract', 'space'],
    render: (fg, acc) =>
      `<ellipse cx="50" cy="50" rx="28" ry="11" fill="none" stroke="${fg}" stroke-width="3" transform="rotate(-24 50 50)"/><ellipse cx="50" cy="50" rx="28" ry="11" fill="none" stroke="${acc}" stroke-width="3" transform="rotate(24 50 50)"/><circle cx="50" cy="50" r="6" fill="${fg}"/>`,
  },
  targetReticle: {
    label: 'Precision Reticle',
    tags: ['target', 'hud', 'focus', 'prepress'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="20" fill="none" stroke="${fg}" stroke-width="3"/><circle cx="50" cy="50" r="7" fill="${acc}"/><path d="M50 20v12M50 68v12M20 50h12M68 50h12" stroke="${fg}" stroke-width="3.2" stroke-linecap="round"/>`,
  },
  windowFrame: {
    label: 'Retro OS Window',
    tags: ['retro', 'window', 'os', 'ui'],
    render: (fg, acc) =>
      `<rect x="22" y="26" width="56" height="48" rx="4" fill="none" stroke="${fg}" stroke-width="3.5"/><line x1="22" y1="38" x2="78" y2="38" stroke="${fg}" stroke-width="3"/><circle cx="30" cy="32" r="2.4" fill="${acc}"/><circle cx="38" cy="32" r="2.4" fill="${fg}"/><rect x="30" y="46" width="40" height="20" rx="2" fill="${acc}" fill-opacity="0.25"/>`,
  },
  cursorArrow: {
    label: 'Pixel Pointer',
    tags: ['cursor', 'arrow', 'click', 'cta'],
    render: (fg, acc) =>
      `<polygon points="30,22 30,72 44,58 56,78 65,73 53,53 72,53" fill="${acc}" fill-opacity="0.3" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/>`,
  },
  tapeStrip: {
    label: 'Masking Tape',
    tags: ['tape', 'collage', 'mixed-media', 'zine'],
    render: (fg, acc) =>
      `<path d="M22 40l50-14 6 20-50 14z" fill="${acc}" fill-opacity="0.45" stroke="${fg}" stroke-width="2.5" stroke-dasharray="6 3"/><path d="M26 56l48 12-5 16-48-12z" fill="${fg}" fill-opacity="0.22" stroke="${fg}" stroke-width="2.2"/>`,
  },
  pieChart: {
    label: 'KPI Donut',
    tags: ['chart', 'kpi', 'data', 'pitch'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="23" fill="none" stroke="${fg}" stroke-width="8" opacity="0.3"/><path d="M50 27a23 23 0 0 1 23 23" fill="none" stroke="${acc}" stroke-width="8" stroke-linecap="round"/><path d="M73 50a23 23 0 0 1-23 23" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round"/>`,
  },
  fiveStars: {
    label: '5-Star Proof',
    tags: ['rating', 'stars', 'review', 'trust'],
    render: (fg, acc) =>
      `<polygon points="50,24 54,36 66,36 56,44 60,56 50,49 40,56 44,44 34,36 46,36" fill="${acc}" stroke="${fg}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="30" cy="68" r="4" fill="${fg}"/><circle cx="43" cy="68" r="4" fill="${acc}"/><circle cx="57" cy="68" r="4" fill="${acc}"/><circle cx="70" cy="68" r="4" fill="${fg}"/>`,
  },
  verifiedSeal: {
    label: 'Verified Seal',
    tags: ['verified', 'authentic', 'badge', 'certificate'],
    render: (fg, acc) =>
      `<circle cx="50" cy="50" r="24" fill="${acc}" fill-opacity="0.22" stroke="${fg}" stroke-width="3.5" stroke-dasharray="6 3"/><path d="M39 50l7 7 15-16" fill="none" stroke="${fg}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  cropMarks: {
    label: 'CMYK Registration',
    tags: ['print', 'cmyk', 'prepress', 'crop'],
    render: (fg, acc) =>
      `<path d="M22 36V22h14M64 22h14v14M78 64v14H64M36 78H22V64" fill="none" stroke="${fg}" stroke-width="3.2"/><circle cx="50" cy="50" r="10" fill="none" stroke="${acc}" stroke-width="2.8"/><path d="M50 34v32M34 50h32" stroke="${fg}" stroke-width="2.2"/>`,
  },
  qrMark: {
    label: 'Smart QR Frame',
    tags: ['qr', 'scan', 'nfc', 'link'],
    render: (fg, acc) =>
      `<rect x="24" y="24" width="18" height="18" rx="3" fill="none" stroke="${fg}" stroke-width="3.5"/><rect x="58" y="24" width="18" height="18" rx="3" fill="none" stroke="${fg}" stroke-width="3.5"/><rect x="24" y="58" width="18" height="18" rx="3" fill="none" stroke="${fg}" stroke-width="3.5"/><rect x="58" y="58" width="8" height="8" fill="${acc}"/><rect x="68" y="68" width="8" height="8" fill="${fg}"/><rect x="46" y="46" width="8" height="8" fill="${acc}"/>`,
  },
};

const MOTIF_KEYS = Object.keys(MOTIFS);

interface PaletteQuad {
  bg: string;
  surface: string;
  fg: string;
  accent: string;
}

function renderStyledStudioSvg(
  uid: string,
  motifKey: string,
  treatment: StudioTreatment,
  palette: PaletteQuad
): string {
  const motif = MOTIFS[motifKey] || MOTIFS.sparkle4;
  const { bg, surface, fg, accent } = palette;
  const safeId = uid.replace(/[^a-zA-Z0-9_-]/g, '');

  switch (treatment) {
    case 'glass-orb':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="${safeId}_g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${accent}" stop-opacity="0.42"/><stop offset="55%" stop-color="${surface}" stop-opacity="0.88"/><stop offset="100%" stop-color="${bg}" stop-opacity="0.96"/></linearGradient></defs><rect x="10" y="10" width="100" height="100" rx="28" fill="url(#${safeId}_g)" stroke="${fg}" stroke-opacity="0.35" stroke-width="2"/><path d="M22 30c18-14 54-14 76 0" fill="none" stroke="#ffffff" stroke-opacity="0.42" stroke-width="3" stroke-linecap="round"/><g transform="translate(10,10)">${motif.render(fg, accent)}</g></svg>`;

    case 'obsidian-gold':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="${safeId}_g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${accent}"/><stop offset="50%" stop-color="${fg}"/><stop offset="100%" stop-color="${accent}"/></linearGradient></defs><rect x="12" y="12" width="96" height="96" rx="22" fill="${bg}" stroke="url(#${safeId}_g)" stroke-width="3"/><rect x="18" y="18" width="84" height="84" rx="16" fill="none" stroke="${accent}" stroke-opacity="0.4" stroke-width="1"/><g transform="translate(10,10)">${motif.render(fg, accent)}</g></svg>`;

    case 'chrome-y2k':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="${safeId}_g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f8fafc"/><stop offset="45%" stop-color="${accent}"/><stop offset="100%" stop-color="${surface}"/></linearGradient></defs><circle cx="60" cy="60" r="48" fill="${bg}" stroke="url(#${safeId}_g)" stroke-width="4"/><ellipse cx="60" cy="60" rx="52" ry="18" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="2" transform="rotate(-28 60 60)"/><g transform="translate(10,10)">${motif.render('#f8fafc', accent)}</g></svg>`;

    case 'swiss-grid':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="10" y="10" width="100" height="100" rx="6" fill="${bg}" stroke="${fg}" stroke-width="2.5"/><line x1="10" y1="30" x2="110" y2="30" stroke="${fg}" stroke-opacity="0.22" stroke-width="1.2"/><line x1="90" y1="10" x2="90" y2="110" stroke="${fg}" stroke-opacity="0.22" stroke-width="1.2"/><circle cx="22" cy="20" r="3.5" fill="${accent}"/><circle cx="98" cy="100" r="3.5" fill="${accent}"/><g transform="translate(10,10)">${motif.render(fg, accent)}</g></svg>`;

    case 'die-cut-sticker':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="12" y="14" width="96" height="96" rx="28" fill="#000000" fill-opacity="0.28"/><rect x="10" y="10" width="96" height="96" rx="28" fill="#fafafa"/><rect x="16" y="16" width="84" height="84" rx="22" fill="${surface}"/><g transform="translate(8,8)">${motif.render(fg, accent)}</g></svg>`;

    case 'risograph':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="14" y="14" width="92" height="92" rx="14" fill="${accent}" fill-opacity="0.22"/><rect x="10" y="10" width="92" height="92" rx="14" fill="${bg}" stroke="${fg}" stroke-width="2.5"/><g transform="translate(14,13)" opacity="0.45">${motif.render(accent, fg)}</g><g transform="translate(9,9)">${motif.render(fg, accent)}</g></svg>`;

    case 'neon-hud':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="12" y="12" width="96" height="96" rx="16" fill="${bg}" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.5"/><path d="M14 30V14h16M90 14h16v16M106 90v16H90M30 106H14V90" fill="none" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/><g transform="translate(10,10)">${motif.render(fg, accent)}</g></svg>`;

    case 'wax-seal':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="${bg}" stroke="${accent}" stroke-width="3.5"/><circle cx="60" cy="60" r="42" fill="none" stroke="${fg}" stroke-opacity="0.55" stroke-width="1.8" stroke-dasharray="4 4"/><g transform="translate(10,10)">${motif.render(fg, accent)}</g></svg>`;

    case 'bauhaus-tile':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="10" y="10" width="100" height="100" rx="12" fill="${bg}"/><path d="M10 10h50v100H10z" fill="${surface}" opacity="0.75"/><circle cx="88" cy="34" r="18" fill="${accent}" opacity="0.85"/><g transform="translate(10,10)">${motif.render(fg, accent)}</g></svg>`;

    case 'tactile-clay':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="${safeId}_g" cx="30%" cy="25%" r="75%"><stop offset="0%" stop-color="${surface}"/><stop offset="100%" stop-color="${bg}"/></radialGradient></defs><rect x="10" y="12" width="100" height="100" rx="34" fill="#000000" fill-opacity="0.24"/><rect x="10" y="8" width="100" height="100" rx="34" fill="url(#${safeId}_g)" stroke="#ffffff" stroke-opacity="0.22" stroke-width="2"/><g transform="translate(10,8)">${motif.render(fg, accent)}</g></svg>`;

    case 'brutalist-card':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="16" y="16" width="94" height="94" rx="10" fill="${accent}"/><rect x="10" y="10" width="94" height="94" rx="10" fill="${bg}" stroke="${fg}" stroke-width="3.5"/><g transform="translate(7,7)">${motif.render(fg, accent)}</g></svg>`;

    case 'floating-duotone':
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="38" fill="${accent}" fill-opacity="0.14"/><g transform="translate(10,10)">${motif.render(fg, accent)}</g></svg>`;
  }
}

/**
 * Creates a PremiumGraphicAsset whose `svgData` is lazily materialized and memoized
 * on first access so 5,000+ studio assets add near-zero startup CPU and memory cost.
 */
function createLazyVectorAsset(
  id: string,
  name: string,
  keywords: string[],
  motifKey: string,
  treatment: StudioTreatment,
  palette: PaletteQuad
): PremiumGraphicAsset {
  let cachedSvg: string | null = null;
  const asset = {
    id,
    name,
    keywords,
  } as PremiumGraphicAsset;

  Object.defineProperty(asset, 'svgData', {
    enumerable: true,
    configurable: true,
    get() {
      if (cachedSvg === null) {
        cachedSvg = renderStyledStudioSvg(id, motifKey, treatment, palette);
      }
      return cachedSvg;
    },
  });

  return asset;
}

interface IndustryPackBlueprint {
  id: string;
  title: string;
  subtitle: string;
  accentColor: string;
  badge: string;
  category: PackCategory;
  tags: string[];
  motifs: string[];
  treatments: StudioTreatment[];
  palettes: PaletteQuad[];
}

const DEFAULT_TREATMENTS: StudioTreatment[] = [
  'glass-orb',
  'obsidian-gold',
  'die-cut-sticker',
  'swiss-grid',
  'neon-hud',
  'floating-duotone',
];

function buildPackItemsFromBlueprint(bp: IndustryPackBlueprint, count: number, startOffset = 0): PremiumGraphicAsset[] {
  const items: PremiumGraphicAsset[] = [];
  const motifs = bp.motifs.length > 0 ? bp.motifs : MOTIF_KEYS.slice(0, 10);
  const treatments = bp.treatments.length > 0 ? bp.treatments : DEFAULT_TREATMENTS;
  const palettes = bp.palettes;

  for (let i = 0; i < count; i++) {
    const seq = startOffset + i;
    const motifKey = motifs[seq % motifs.length];
    const treatment = treatments[Math.floor(seq / motifs.length) % treatments.length];
    const palette = palettes[(seq + Math.floor(seq / motifs.length)) % palettes.length];
    const motifMeta = MOTIFS[motifKey] || MOTIFS.sparkle4;
    const treatmentMeta = TREATMENT_META[treatment];
    const variantNum = Math.floor(seq / (motifs.length * treatments.length));
    const suffix = variantNum > 0 ? ` ${variantNum + 1}` : '';
    const id = `${bp.id}-v${seq + 1}`;
    const name = `${treatmentMeta.label} ${motifMeta.label}${suffix}`;
    const keywords = Array.from(
      new Set([...bp.tags, ...motifMeta.tags, treatmentMeta.keyword, bp.badge.toLowerCase()])
    );
    items.push(createLazyVectorAsset(id, name, keywords, motifKey, treatment, palette));
  }

  return items;
}

// ---------------------------------------------------------------------------
// 1. Pack Category Mapping & Top-Up Blueprints for ALL Existing Packs -> 60 items each
// ---------------------------------------------------------------------------

export const PACK_CATEGORY_MAP: Record<string, PackCategory> = {
  'nb3-xmas-ornaments-2027': 'nb3-3d',
  'nb3-xmas-gifts-wrapping-2027': 'nb3-3d',
  'nb3-winter-wonderland-2027': 'nb3-3d',
  'nb3-festive-bakery-feast-2027': 'nb3-3d',
  'nb3-north-pole-magic-2027': 'nb3-3d',
  'nb3-newyear-2027-gala': 'nb3-3d',
  'nb3-newyear-2027-party-neon': 'nb3-3d',
  'nb3-holiday-promo-sale-2027': 'nb3-3d',
  'nb3-streetwear-archive-2027': 'nb3-3d',
  'nb3-album-art-3d-2027': 'nb3-3d',
  'nb3-y2k-chrome-3d-2027': 'nb3-3d',
  'nb3-liquid-glass-2026': 'nb3-3d',
  'nb3-inflated-clay-2026': 'nb3-3d',
  'nb3-clay-craft-2026': 'nb3-3d',
  'nb3-tactile-collage-2026': 'nb3-3d',
  'nb3-bedazzled-editorial-2026': 'nb3-3d',
  'nb3-christmas-luxury-2026': 'nb3-3d',
  'nb3-crypto-web3-2026': 'nb3-3d',
  'nb3-fintech-banking-2026': 'nb3-3d',
  'nb3-ai-robotics-2027': 'nb3-3d',
  'nb3-creator-gaming-2027': 'nb3-3d',
  'nb3-ecommerce-drops-2027': 'nb3-3d',
  'nb3-food-cafe-2027': 'nb3-3d',
  'nb3-beauty-wellness-2027': 'nb3-3d',
  'nb3-realestate-green-2027': 'nb3-3d',
  'nb3-afrobeats-nightlife-2027': 'nb3-3d',
  'nb3-streetwear-sports-2027': 'nb3-3d',
  'christmas-holiday': 'seasonal',
  'danfo-lagos': 'commerce-lifestyle',
  'collage-kit': 'trends-2027',
  'liquid-glass-2026': 'trends-2027',
  'risograph-craft-2026': 'trends-2027',
  'laser-gradient': 'trends-2027',
  'bauhaus-vector': 'trends-2027',
  'diffusion-aura': 'trends-2027',
  'abstract-op-art': 'trends-2027',
  'acid-bezier': 'trends-2027',
  'pastel-abstract': 'trends-2027',
  'paper-cut-emboss': 'trends-2027',
  'retro-os-doodle': 'tech-creator',
  'noise-glow-shapes': 'trends-2027',
  'promo-marketing': 'commerce-lifestyle',
  'chrome-y2k': 'trends-2027',
  'swiss-editorial': 'trends-2027',
  'streetwear-stamps': 'commerce-lifestyle',
  'ui-saas-cards': 'tech-creator',
  'neo-tribal': 'trends-2027',
  'starburst-vault': 'commerce-lifestyle',
  'scifi-hud-collage': 'tech-creator',
  'marker-doodles': 'trends-2027',
};

const EXISTING_PACK_MOTIF_HINTS: Record<
  string,
  { motifs: string[]; treatments: StudioTreatment[]; palettes: PaletteQuad[] }
> = {
  'nb3-xmas-ornaments-2027': {
    motifs: [
      'bauble',
      'snowflake',
      'christmasTree',
      'bell',
      'wreath',
      'ribbonBow',
      'sparkle4',
      'crown',
      'heart',
      'starburst',
    ],
    treatments: ['obsidian-gold', 'glass-orb', 'chrome-y2k', 'wax-seal', 'die-cut-sticker', 'floating-duotone'],
    palettes: [
      { bg: '#18090d', surface: '#881337', fg: '#fff1f2', accent: '#facc15' },
      { bg: '#061a14', surface: '#064e3b', fg: '#ecfdf5', accent: '#fde047' },
      { bg: '#0a0f1d', surface: '#1e3a8a', fg: '#eff6ff', accent: '#93c5fd' },
    ],
  },
  'nb3-xmas-gifts-wrapping-2027': {
    motifs: [
      'giftBox',
      'ribbonBow',
      'shoppingBag',
      'priceTag',
      'verifiedSeal',
      'bauble',
      'sparkle4',
      'heart',
      'crown',
      'wreath',
    ],
    treatments: ['obsidian-gold', 'wax-seal', 'glass-orb', 'die-cut-sticker', 'tactile-clay', 'floating-duotone'],
    palettes: [
      { bg: '#061a14', surface: '#065f46', fg: '#ecfdf5', accent: '#facc15' },
      { bg: '#18090d', surface: '#7f1d1d', fg: '#fef2f2', accent: '#fbbf24' },
      { bg: '#141108', surface: '#423310', fg: '#fffbeb', accent: '#fde047' },
    ],
  },
  'nb3-winter-wonderland-2027': {
    motifs: ['snowflake', 'christmasTree', 'house', 'crescent', 'cloud', 'flame', 'wreath', 'sparkle4', 'leaf', 'bell'],
    treatments: ['glass-orb', 'tactile-clay', 'risograph', 'obsidian-gold', 'die-cut-sticker', 'floating-duotone'],
    palettes: [
      { bg: '#081320', surface: '#1e3a5f', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#13161b', surface: '#334155', fg: '#f8fafc', accent: '#cbd5e1' },
      { bg: '#1a110b', surface: '#7c2d12', fg: '#fff7ed', accent: '#fb923c' },
    ],
  },
  'nb3-festive-bakery-feast-2027': {
    motifs: [
      'coffee',
      'champagne',
      'candyCane',
      'sparkle4',
      'heart',
      'flame',
      'fiveStars',
      'ribbonBow',
      'wreath',
      'bell',
    ],
    treatments: ['tactile-clay', 'die-cut-sticker', 'wax-seal', 'risograph', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#1c1109', surface: '#7c2d12', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#18090d', surface: '#7f1d1d', fg: '#fef2f2', accent: '#facc15' },
      { bg: '#071a12', surface: '#065f46', fg: '#ecfdf5', accent: '#34d399' },
    ],
  },
  'nb3-north-pole-magic-2027': {
    motifs: [
      'bell',
      'giftBox',
      'christmasTree',
      'snowflake',
      'keyLock',
      'compass',
      'sparkle4',
      'crown',
      'candyCane',
      'wreath',
    ],
    treatments: ['obsidian-gold', 'tactile-clay', 'wax-seal', 'die-cut-sticker', 'glass-orb', 'floating-duotone'],
    palettes: [
      { bg: '#19080e', surface: '#881337', fg: '#fff1f2', accent: '#facc15' },
      { bg: '#071913', surface: '#065f46', fg: '#ecfdf5', accent: '#fde047' },
      { bg: '#0c1220', surface: '#1e3a8a', fg: '#eff6ff', accent: '#60a5fa' },
    ],
  },
  'nb3-newyear-2027-gala': {
    motifs: [
      'champagne',
      'crown',
      'diamond',
      'sparkle4',
      'starburst',
      'orbitRings',
      'trophy',
      'verifiedSeal',
      'heart',
      'crescent',
    ],
    treatments: ['obsidian-gold', 'glass-orb', 'chrome-y2k', 'wax-seal', 'neon-hud', 'floating-duotone'],
    palettes: [
      { bg: '#0b0a07', surface: '#423310', fg: '#fffbeb', accent: '#facc15' },
      { bg: '#0e0b16', surface: '#3b0764', fg: '#faf5ff', accent: '#e879f9' },
      { bg: '#0c111d', surface: '#1e293b', fg: '#f8fafc', accent: '#38bdf8' },
    ],
  },
  'nb3-newyear-2027-party-neon': {
    motifs: [
      'starburst',
      'sparkle4',
      'lightning',
      'rocket',
      'champagne',
      'crown',
      'diamond',
      'waveform',
      'flame',
      'heart',
    ],
    treatments: ['neon-hud', 'chrome-y2k', 'glass-orb', 'die-cut-sticker', 'brutalist-card', 'obsidian-gold'],
    palettes: [
      { bg: '#13081f', surface: '#4c1d95', fg: '#f5f3ff', accent: '#c084fc' },
      { bg: '#141007', surface: '#713f12', fg: '#fefce8', accent: '#facc15' },
      { bg: '#071421', surface: '#0c4a6e', fg: '#f0f9ff', accent: '#38bdf8' },
    ],
  },
  'nb3-holiday-promo-sale-2027': {
    motifs: [
      'shoppingBag',
      'priceTag',
      'megaphone',
      'giftBox',
      'fiveStars',
      'verifiedSeal',
      'lightning',
      'bell',
      'coinStack',
      'truck',
    ],
    treatments: ['obsidian-gold', 'die-cut-sticker', 'wax-seal', 'brutalist-card', 'glass-orb', 'swiss-grid'],
    palettes: [
      { bg: '#18090d', surface: '#7f1d1d', fg: '#fef2f2', accent: '#facc15' },
      { bg: '#061a14', surface: '#065f46', fg: '#ecfdf5', accent: '#34d399' },
      { bg: '#141108', surface: '#423310', fg: '#fffbeb', accent: '#fbbf24' },
    ],
  },
  'nb3-streetwear-archive-2027': {
    motifs: [
      'sneaker',
      'hanger',
      'flame',
      'lightning',
      'barcode',
      'crown',
      'starburst',
      'cyberSigil',
      'targetReticle',
      'keyLock',
    ],
    treatments: ['brutalist-card', 'chrome-y2k', 'obsidian-gold', 'die-cut-sticker', 'risograph', 'swiss-grid'],
    palettes: [
      { bg: '#0c0c0f', surface: '#27272a', fg: '#fafafa', accent: '#f97316' },
      { bg: '#111608', surface: '#365314', fg: '#f7fee7', accent: '#a3e635' },
      { bg: '#170a0d', surface: '#7f1d1d', fg: '#fef2f2', accent: '#fb7185' },
    ],
  },
  'nb3-album-art-3d-2027': {
    motifs: [
      'vinyl',
      'microphone',
      'waveform',
      'headphones',
      'crescent',
      'diamond',
      'crown',
      'heart',
      'flame',
      'orbitRings',
    ],
    treatments: ['obsidian-gold', 'chrome-y2k', 'glass-orb', 'risograph', 'neon-hud', 'floating-duotone'],
    palettes: [
      { bg: '#110a1a', surface: '#3b0764', fg: '#faf5ff', accent: '#c084fc' },
      { bg: '#16090c', surface: '#881337', fg: '#fff1f2', accent: '#fb7185' },
      { bg: '#141108', surface: '#423310', fg: '#fffbeb', accent: '#facc15' },
    ],
  },
  'nb3-y2k-chrome-3d-2027': {
    motifs: [
      'cyberSigil',
      'orbitRings',
      'sparkle4',
      'heart',
      'starburst',
      'cursorArrow',
      'vinyl',
      'crown',
      'flame',
      'diamond',
    ],
    treatments: ['chrome-y2k', 'glass-orb', 'neon-hud', 'die-cut-sticker', 'brutalist-card', 'floating-duotone'],
    palettes: [
      { bg: '#160918', surface: '#500724', fg: '#fdf2f8', accent: '#f472b6' },
      { bg: '#07131f', surface: '#0c4a6e', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#111608', surface: '#365314', fg: '#f7fee7', accent: '#a3e635' },
    ],
  },
  'nb3-liquid-glass-2026': {
    motifs: [
      'diamond',
      'sparkle4',
      'orbitRings',
      'heart',
      'ethereum',
      'cyberSigil',
      'cloud',
      'flame',
      'crown',
      'starburst',
    ],
    treatments: ['glass-orb', 'chrome-y2k', 'floating-duotone', 'neon-hud', 'wax-seal', 'tactile-clay'],
    palettes: [
      { bg: '#0c1220', surface: '#1e293b', fg: '#e0f2fe', accent: '#38bdf8' },
      { bg: '#130f26', surface: '#2e1065', fg: '#f5f3ff', accent: '#c084fc' },
      { bg: '#0b1c1f', surface: '#134e4a', fg: '#ccfbf1', accent: '#2dd4bf' },
    ],
  },
  'nb3-inflated-clay-2026': {
    motifs: ['heart', 'sparkle4', 'lightning', 'cloud', 'coffee', 'burger', 'vinyl', 'leaf', 'sun', 'trophy'],
    treatments: ['tactile-clay', 'die-cut-sticker', 'bauhaus-tile', 'floating-duotone', 'wax-seal', 'brutalist-card'],
    palettes: [
      { bg: '#2c1810', surface: '#7c2d12', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#1f1629', surface: '#581c87', fg: '#fdf4ff', accent: '#f472b6' },
      { bg: '#14261c', surface: '#166534', fg: '#f0fdf4', accent: '#4ade80' },
    ],
  },
  'nb3-ai-robotics-2027': {
    motifs: [
      'neuralNet',
      'microchip',
      'terminal',
      'codeTag',
      'orbitRings',
      'cloud',
      'cyberSigil',
      'sparkle4',
      'rocket',
      'targetReticle',
    ],
    treatments: ['glass-orb', 'neon-hud', 'chrome-y2k', 'swiss-grid', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#070e1c', surface: '#172554', fg: '#eff6ff', accent: '#38bdf8' },
      { bg: '#0d081d', surface: '#2e1065', fg: '#f5f3ff', accent: '#a855f7' },
      { bg: '#061717', surface: '#134e4a', fg: '#f0fdfa', accent: '#2dd4bf' },
    ],
  },
  'nb3-creator-gaming-2027': {
    motifs: [
      'microphone',
      'playBtn',
      'gamepad',
      'camera',
      'headphones',
      'trophy',
      'waveform',
      'crown',
      'bell',
      'flame',
    ],
    treatments: ['neon-hud', 'chrome-y2k', 'glass-orb', 'die-cut-sticker', 'brutalist-card', 'floating-duotone'],
    palettes: [
      { bg: '#14081f', surface: '#3b0764', fg: '#faf5ff', accent: '#c084fc' },
      { bg: '#19080f', surface: '#881337', fg: '#fff1f2', accent: '#fb7185' },
      { bg: '#071421', surface: '#0c4a6e', fg: '#f0f9ff', accent: '#38bdf8' },
    ],
  },
  'nb3-ecommerce-drops-2027': {
    motifs: [
      'shoppingBag',
      'giftBox',
      'priceTag',
      'megaphone',
      'fiveStars',
      'truck',
      'verifiedSeal',
      'barcode',
      'qrMark',
      'starburst',
    ],
    treatments: ['obsidian-gold', 'die-cut-sticker', 'glass-orb', 'brutalist-card', 'wax-seal', 'swiss-grid'],
    palettes: [
      { bg: '#190a10', surface: '#7f1d1d', fg: '#fff1f2', accent: '#fb7185' },
      { bg: '#141109', surface: '#3f3011', fg: '#fffbeb', accent: '#facc15' },
      { bg: '#071812', surface: '#065f46', fg: '#ecfdf5', accent: '#34d399' },
    ],
  },
  'nb3-food-cafe-2027': {
    motifs: ['burger', 'coffee', 'champagne', 'leaf', 'flame', 'heart', 'fiveStars', 'sun', 'priceTag', 'verifiedSeal'],
    treatments: ['tactile-clay', 'die-cut-sticker', 'risograph', 'wax-seal', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#1c1109', surface: '#7c2d12', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#1a0c0d', surface: '#7f1d1d', fg: '#fef2f2', accent: '#f87171' },
      { bg: '#0f1c11', surface: '#14532d', fg: '#f0fdf4', accent: '#86efac' },
    ],
  },
  'nb3-beauty-wellness-2027': {
    motifs: ['perfume', 'lotus', 'leaf', 'dumbbell', 'diamond', 'sparkle4', 'ribbonBow', 'heart', 'sun', 'crescent'],
    treatments: ['glass-orb', 'obsidian-gold', 'wax-seal', 'tactile-clay', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#1c1017', surface: '#701a45', fg: '#fdf2f8', accent: '#f472b6' },
      { bg: '#111a14', surface: '#14532d', fg: '#f0fdf4', accent: '#6ee7b7' },
      { bg: '#1a1510', surface: '#453521', fg: '#fefce8', accent: '#fde68a' },
    ],
  },
  'nb3-realestate-green-2027': {
    motifs: [
      'house',
      'skyscraper',
      'solarPanel',
      'keyLock',
      'compass',
      'leaf',
      'globeWire',
      'verifiedSeal',
      'growthChart',
      'shieldCheck',
    ],
    treatments: ['obsidian-gold', 'swiss-grid', 'glass-orb', 'bauhaus-tile', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#071717', surface: '#115e59', fg: '#f0fdfa', accent: '#2dd4bf' },
      { bg: '#141108', surface: '#423310', fg: '#fffbeb', accent: '#fbbf24' },
      { bg: '#0a1220', surface: '#1e3a5f', fg: '#eff6ff', accent: '#60a5fa' },
    ],
  },
  'nb3-afrobeats-nightlife-2027': {
    motifs: [
      'vinyl',
      'headphones',
      'champagne',
      'microphone',
      'waveform',
      'crown',
      'flame',
      'sparkle4',
      'starburst',
      'diamond',
    ],
    treatments: ['obsidian-gold', 'chrome-y2k', 'neon-hud', 'risograph', 'die-cut-sticker', 'brutalist-card'],
    palettes: [
      { bg: '#161106', surface: '#713f12', fg: '#fefce8', accent: '#facc15' },
      { bg: '#1a0a16', surface: '#701a75', fg: '#fdf4ff', accent: '#f0abfc' },
      { bg: '#071a12', surface: '#065f46', fg: '#ecfdf5', accent: '#34d399' },
    ],
  },
  'nb3-streetwear-sports-2027': {
    motifs: [
      'sneaker',
      'hanger',
      'trophy',
      'lightning',
      'flame',
      'crown',
      'targetReticle',
      'starburst',
      'barcode',
      'sparkle4',
    ],
    treatments: ['chrome-y2k', 'brutalist-card', 'die-cut-sticker', 'neon-hud', 'obsidian-gold', 'swiss-grid'],
    palettes: [
      { bg: '#111608', surface: '#365314', fg: '#f7fee7', accent: '#a3e635' },
      { bg: '#141418', surface: '#27272a', fg: '#fafafa', accent: '#f97316' },
      { bg: '#081220', surface: '#1e3a8a', fg: '#eff6ff', accent: '#38bdf8' },
    ],
  },
  'nb3-clay-craft-2026': {
    motifs: ['heart', 'sparkle4', 'lightning', 'cloud', 'coffee', 'burger', 'vinyl', 'leaf', 'sun', 'trophy'],
    treatments: ['tactile-clay', 'die-cut-sticker', 'bauhaus-tile', 'floating-duotone', 'wax-seal', 'brutalist-card'],
    palettes: [
      { bg: '#2c1810', surface: '#7c2d12', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#1f1629', surface: '#581c87', fg: '#fdf4ff', accent: '#f472b6' },
      { bg: '#14261c', surface: '#166534', fg: '#f0fdf4', accent: '#4ade80' },
    ],
  },
  'nb3-tactile-collage-2026': {
    motifs: [
      'tapeStrip',
      'camera',
      'leaf',
      'verifiedSeal',
      'barcode',
      'swissGrid',
      'sparkle4',
      'ribbonBow',
      'priceTag',
      'cropMarks',
    ],
    treatments: ['risograph', 'die-cut-sticker', 'wax-seal', 'swiss-grid', 'brutalist-card', 'floating-duotone'],
    palettes: [
      { bg: '#1c1917', surface: '#44403c', fg: '#fafaf9', accent: '#f59e0b' },
      { bg: '#18181b', surface: '#3f3f46', fg: '#f4f4f5', accent: '#fb7185' },
      { bg: '#1a2018', surface: '#365314', fg: '#ecfccb', accent: '#a3e635' },
    ],
  },
  'nb3-bedazzled-editorial-2026': {
    motifs: [
      'diamond',
      'crown',
      'perfume',
      'ribbonBow',
      'sneaker',
      'camera',
      'champagne',
      'heart',
      'sparkle4',
      'hanger',
    ],
    treatments: ['obsidian-gold', 'chrome-y2k', 'glass-orb', 'wax-seal', 'floating-duotone', 'swiss-grid'],
    palettes: [
      { bg: '#09090b', surface: '#27272a', fg: '#fafafa', accent: '#f472b6' },
      { bg: '#120d16', surface: '#3b0764', fg: '#faf5ff', accent: '#facc15' },
      { bg: '#0f1117', surface: '#1e293b', fg: '#f8fafc', accent: '#e2e8f0' },
    ],
  },
  'christmas-holiday': {
    motifs: [
      'christmasTree',
      'snowflake',
      'bauble',
      'giftBox',
      'bell',
      'candyCane',
      'wreath',
      'champagne',
      'sparkle4',
      'ribbonBow',
    ],
    treatments: ['obsidian-gold', 'glass-orb', 'die-cut-sticker', 'wax-seal', 'tactile-clay', 'floating-duotone'],
    palettes: [
      { bg: '#1b0a0e', surface: '#7f1d1d', fg: '#fef2f2', accent: '#facc15' },
      { bg: '#071c15', surface: '#065f46', fg: '#ecfdf5', accent: '#fbbf24' },
      { bg: '#0f172a', surface: '#1e3a8a', fg: '#f8fafc', accent: '#38bdf8' },
    ],
  },
  'nb3-christmas-luxury-2026': {
    motifs: [
      'christmasTree',
      'snowflake',
      'bauble',
      'giftBox',
      'bell',
      'candyCane',
      'wreath',
      'champagne',
      'sparkle4',
      'crown',
    ],
    treatments: ['obsidian-gold', 'glass-orb', 'chrome-y2k', 'wax-seal', 'die-cut-sticker', 'floating-duotone'],
    palettes: [
      { bg: '#18090d', surface: '#881337', fg: '#fff1f2', accent: '#facc15' },
      { bg: '#061a14', surface: '#064e3b', fg: '#ecfdf5', accent: '#fde047' },
      { bg: '#0a0c14', surface: '#1e293b', fg: '#f8fafc', accent: '#93c5fd' },
    ],
  },
  'nb3-crypto-web3-2026': {
    motifs: [
      'bitcoin',
      'ethereum',
      'solana',
      'wallet',
      'candlestick',
      'blockchain',
      'vaultDoor',
      'shieldCheck',
      'keyLock',
      'rocket',
    ],
    treatments: ['neon-hud', 'glass-orb', 'obsidian-gold', 'chrome-y2k', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#080b14', surface: '#1e1b4b', fg: '#f8fafc', accent: '#f59e0b' },
      { bg: '#07121a', surface: '#164e63', fg: '#ecfeff', accent: '#22d3ee' },
      { bg: '#0f0a1e', surface: '#3b0764', fg: '#faf5ff', accent: '#a855f7' },
    ],
  },
  'nb3-fintech-banking-2026': {
    motifs: [
      'creditCard',
      'bankPillars',
      'nfcTap',
      'coinStack',
      'growthChart',
      'vaultDoor',
      'shieldCheck',
      'globeWire',
      'pieChart',
      'verifiedSeal',
    ],
    treatments: ['glass-orb', 'obsidian-gold', 'swiss-grid', 'neon-hud', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#071318', surface: '#0f2937', fg: '#f8fafc', accent: '#10b981' },
      { bg: '#090d16', surface: '#1e3a8a', fg: '#eff6ff', accent: '#38bdf8' },
      { bg: '#0c0b09', surface: '#292524', fg: '#fafaf9', accent: '#eab308' },
    ],
  },
  'danfo-lagos': {
    motifs: [
      'sun',
      'lightning',
      'crown',
      'headphones',
      'vinyl',
      'megaphone',
      'flame',
      'starburst',
      'sneaker',
      'barcode',
    ],
    treatments: ['brutalist-card', 'die-cut-sticker', 'risograph', 'bauhaus-tile', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#141106', surface: '#422006', fg: '#fefce8', accent: '#facc15' },
      { bg: '#071a12', surface: '#065f46', fg: '#ecfdf5', accent: '#22c55e' },
      { bg: '#1c0f0a', surface: '#7c2d12', fg: '#fff7ed', accent: '#f97316' },
    ],
  },
};

function makeFallbackPalettes(accent: string): PaletteQuad[] {
  return [
    { bg: '#0b0d14', surface: '#181c2a', fg: '#f8fafc', accent },
    { bg: '#141418', surface: '#27272f', fg: '#fafafa', accent },
    { bg: '#0e1519', surface: '#1c2b33', fg: '#f1f5f9', accent },
  ];
}

/**
 * Ensures any pack with fewer than `targetCount` (default 60) items is topped up
 * cleanly with style-matched, lazily materialized vector assets.
 */
export function expandPackToTargetCount(pack: PremiumGraphicPack, targetCount = 60): PremiumGraphicPack {
  if (pack.items.length >= targetCount) {
    return pack;
  }
  const needed = targetCount - pack.items.length;
  const hint = EXISTING_PACK_MOTIF_HINTS[pack.id];
  const seedIndex = Array.from(pack.id).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const defaultMotifs = Array.from({ length: 10 }, (_, idx) => MOTIF_KEYS[(seedIndex + idx * 5) % MOTIF_KEYS.length]);

  const bp: IndustryPackBlueprint = {
    id: `${pack.id}-ext`,
    title: pack.title,
    subtitle: pack.subtitle,
    accentColor: pack.accentColor,
    badge: pack.badge || 'PRO',
    category: PACK_CATEGORY_MAP[pack.id] || 'trends-2027',
    tags: [pack.id, ...pack.title.toLowerCase().split(/\s+/).filter(Boolean)],
    motifs: hint?.motifs || defaultMotifs,
    treatments: hint?.treatments || DEFAULT_TREATMENTS,
    palettes: hint?.palettes || makeFallbackPalettes(pack.accentColor),
  };

  const extra = buildPackItemsFromBlueprint(bp, needed);
  return {
    ...pack,
    items: [...pack.items, ...extra],
  };
}

// ---------------------------------------------------------------------------
// 2. 60 Curated Trending Industry & 2026/2027 Design Packs (60 Assets Each = 3,600 Assets)
// ---------------------------------------------------------------------------

const INDUSTRY_AND_TREND_BLUEPRINTS: IndustryPackBlueprint[] = [
  // FINANCE, CRYPTO & BANKING (6 vector industry packs; plus the 2 NB3 3D packs = 8 finance/crypto packs)
  {
    id: 'banking-wealth-pro',
    title: 'Corporate Banking & Wealth',
    subtitle: 'Private banking crests, reserve vaults, portfolio KPIs & institutional seals',
    accentColor: '#d4af37',
    badge: 'BANKING',
    category: 'finance-crypto',
    tags: ['banking', 'wealth', 'private-bank', 'finance', 'corporate', 'gold'],
    motifs: [
      'bankPillars',
      'vaultDoor',
      'coinStack',
      'growthChart',
      'shieldCheck',
      'creditCard',
      'globeWire',
      'scales',
      'pieChart',
      'verifiedSeal',
    ],
    treatments: ['obsidian-gold', 'swiss-grid', 'wax-seal', 'glass-orb', 'floating-duotone', 'bauhaus-tile'],
    palettes: [
      { bg: '#090b10', surface: '#1a1f2c', fg: '#f8fafc', accent: '#d4af37' },
      { bg: '#061512', surface: '#0f362d', fg: '#ecfdf5', accent: '#eab308' },
      { bg: '#111318', surface: '#232836', fg: '#ffffff', accent: '#38bdf8' },
    ],
  },
  {
    id: 'defi-trading-signals',
    title: 'DeFi, Charts & Trading UI',
    subtitle: 'Candlesticks, liquidity pools, bull signals, wallets & terminal badges',
    accentColor: '#10b981',
    badge: 'DEFI',
    category: 'finance-crypto',
    tags: ['defi', 'trading', 'crypto', 'charts', 'candles', 'bull', 'exchange'],
    motifs: [
      'candlestick',
      'growthChart',
      'bitcoin',
      'ethereum',
      'solana',
      'blockchain',
      'rocket',
      'targetReticle',
      'pieChart',
      'lightning',
    ],
    treatments: ['neon-hud', 'glass-orb', 'obsidian-gold', 'swiss-grid', 'brutalist-card', 'floating-duotone'],
    palettes: [
      { bg: '#05110d', surface: '#0c2920', fg: '#ecfdf5', accent: '#10b981' },
      { bg: '#090b16', surface: '#1a1d36', fg: '#f8fafc', accent: '#22d3ee' },
      { bg: '#140b0e', surface: '#2c131c', fg: '#fff1f2', accent: '#f43f5e' },
    ],
  },
  {
    id: 'payments-pos-cards',
    title: 'Payments, Cards & Checkout',
    subtitle: 'Contactless NFC, virtual cards, QR pay frames, receipts & instant transfer icons',
    accentColor: '#38bdf8',
    badge: 'PAY',
    category: 'finance-crypto',
    tags: ['payments', 'pos', 'cards', 'nfc', 'checkout', 'fintech', 'stripe'],
    motifs: [
      'creditCard',
      'nfcTap',
      'qrMark',
      'wallet',
      'shieldCheck',
      'verifiedSeal',
      'coinStack',
      'globeWire',
      'lightning',
      'shoppingBag',
    ],
    treatments: ['glass-orb', 'tactile-clay', 'swiss-grid', 'die-cut-sticker', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#07121e', surface: '#0f2847', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#0a1612', surface: '#11382c', fg: '#ecfdf5', accent: '#34d399' },
      { bg: '#11101d', surface: '#25214d', fg: '#eef2ff', accent: '#818cf8' },
    ],
  },
  {
    id: 'nft-metaverse-badges',
    title: 'NFT, DAO & Token Drops',
    subtitle: 'Holographic mint seals, token passes, cyber sigils & chrome collector marks',
    accentColor: '#a855f7',
    badge: 'WEB3',
    category: 'finance-crypto',
    tags: ['nft', 'dao', 'web3', 'token', 'mint', 'metaverse', 'crypto'],
    motifs: [
      'ethereum',
      'blockchain',
      'diamond',
      'cyberSigil',
      'crown',
      'keyLock',
      'orbitRings',
      'sparkle4',
      'verifiedSeal',
      'rocket',
    ],
    treatments: ['chrome-y2k', 'neon-hud', 'glass-orb', 'risograph', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#0d0718', surface: '#2b1252', fg: '#faf5ff', accent: '#c084fc' },
      { bg: '#071218', surface: '#12394a', fg: '#ecfeff', accent: '#22d3ee' },
      { bg: '#170815', surface: '#4a1040', fg: '#fdf2f8', accent: '#f472b6' },
    ],
  },
  {
    id: 'insurtech-compliance',
    title: 'InsureTech, Trust & Compliance',
    subtitle: 'Audit shields, biometric vaults, ISO badges, legal scales & zero-fraud seals',
    accentColor: '#0ea5e9',
    badge: 'TRUST',
    category: 'finance-crypto',
    tags: ['insurtech', 'compliance', 'kyc', 'security', 'banking', 'trust', 'audit'],
    motifs: [
      'shieldCheck',
      'verifiedSeal',
      'vaultDoor',
      'keyLock',
      'scales',
      'bankPillars',
      'pulse',
      'house',
      'car',
      'globeWire',
    ],
    treatments: ['swiss-grid', 'wax-seal', 'glass-orb', 'obsidian-gold', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#08131d', surface: '#132d46', fg: '#f0f9ff', accent: '#0ea5e9' },
      { bg: '#091614', surface: '#133d36', fg: '#f0fdfa', accent: '#14b8a6' },
      { bg: '#11131a', surface: '#242938', fg: '#f8fafc', accent: '#60a5fa' },
    ],
  },
  {
    id: 'african-fintech-fx',
    title: 'Pan-African Fintech & FX',
    subtitle: 'Cross-border transfers, multi-currency stacks, mobile pay & remittance graphics',
    accentColor: '#22c55e',
    badge: 'FX',
    category: 'finance-crypto',
    tags: ['fintech', 'africa', 'lagos', 'paystack', 'remittance', 'fx', 'naira', 'usd'],
    motifs: [
      'globeWire',
      'nfcTap',
      'creditCard',
      'coinStack',
      'wallet',
      'growthChart',
      'lightning',
      'shieldCheck',
      'qrMark',
      'bankPillars',
    ],
    treatments: ['glass-orb', 'brutalist-card', 'obsidian-gold', 'die-cut-sticker', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#05190e', surface: '#0c3f24', fg: '#f0fdf4', accent: '#22c55e' },
      { bg: '#141106', surface: '#3b2f0b', fg: '#fefce8', accent: '#facc15' },
      { bg: '#07141f', surface: '#0e324d', fg: '#f0f9ff', accent: '#38bdf8' },
    ],
  },

  // SEASONAL & HOLIDAY CAMPAIGNS (5 packs + Christmas NB3 + Christmas Vector = 7 seasonal packs)
  {
    id: 'new-year-countdown-2027',
    title: 'New Year 2027 & Gala Gold',
    subtitle: 'Champagne flutes, midnight starbursts, gold crowns & VIP countdown badges',
    accentColor: '#facc15',
    badge: '2027',
    category: 'seasonal',
    tags: ['newyear', '2027', 'gala', 'party', 'countdown', 'champagne', 'gold'],
    motifs: [
      'champagne',
      'sparkle4',
      'starburst',
      'crown',
      'diamond',
      'crescent',
      'orbitRings',
      'trophy',
      'ribbonBow',
      'verifiedSeal',
    ],
    treatments: ['obsidian-gold', 'chrome-y2k', 'glass-orb', 'wax-seal', 'neon-hud', 'floating-duotone'],
    palettes: [
      { bg: '#09090d', surface: '#1f1d14', fg: '#fefce8', accent: '#facc15' },
      { bg: '#110b1c', surface: '#2d1a4a', fg: '#faf5ff', accent: '#e879f9' },
      { bg: '#09101a', surface: '#1b2b44', fg: '#f8fafc', accent: '#93c5fd' },
    ],
  },
  {
    id: 'black-friday-cyber-sale',
    title: 'Black Friday & Cyber Drops',
    subtitle: 'High-contrast promo tags, flash bolts, countdown starbursts & brutalist price seals',
    accentColor: '#ef4444',
    badge: 'SALE',
    category: 'seasonal',
    tags: ['blackfriday', 'cybermonday', 'sale', 'discount', 'promo', 'flash'],
    motifs: [
      'priceTag',
      'starburst',
      'lightning',
      'shoppingBag',
      'flame',
      'megaphone',
      'barcode',
      'cursorArrow',
      'qrMark',
      'trophy',
    ],
    treatments: ['brutalist-card', 'neon-hud', 'die-cut-sticker', 'obsidian-gold', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#0a0a0c', surface: '#260b0e', fg: '#ffffff', accent: '#ef4444' },
      { bg: '#0c0c0e', surface: '#24240b', fg: '#fefce8', accent: '#facc15' },
      { bg: '#09090b', surface: '#1e1b4b', fg: '#f8fafc', accent: '#22d3ee' },
    ],
  },
  {
    id: 'valentines-coquette-love',
    title: 'Valentine & Coquette Romance',
    subtitle: 'Silk ribbon bows, glossy hearts, perfume flacons & love letter wax seals',
    accentColor: '#f43f5e',
    badge: 'LOVE',
    category: 'seasonal',
    tags: ['valentine', 'love', 'romance', 'coquette', 'heart', 'bow', 'pink'],
    motifs: [
      'heart',
      'ribbonBow',
      'perfume',
      'diamond',
      'champagne',
      'giftBox',
      'sparkle4',
      'lotus',
      'crown',
      'verifiedSeal',
    ],
    treatments: ['tactile-clay', 'glass-orb', 'wax-seal', 'die-cut-sticker', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#1f0812', surface: '#5c1230', fg: '#fff1f2', accent: '#fb7185' },
      { bg: '#210b16', surface: '#6b1840', fg: '#fdf2f8', accent: '#f472b6' },
      { bg: '#1c1215', surface: '#4a212b', fg: '#fef2f2', accent: '#fda4af' },
    ],
  },
  {
    id: 'ramadan-eid-luxury',
    title: 'Ramadan & Eid Gold Crescent',
    subtitle: 'Ornamental crescents, evening stars, gift boxes & luxury gold greeting seals',
    accentColor: '#eab308',
    badge: 'EID',
    category: 'seasonal',
    tags: ['ramadan', 'eid', 'crescent', 'islamic', 'gold', 'lantern', 'holiday'],
    motifs: [
      'crescent',
      'sparkle4',
      'giftBox',
      'crown',
      'diamond',
      'lotus',
      'starburst',
      'orbitRings',
      'verifiedSeal',
      'ribbonBow',
    ],
    treatments: ['obsidian-gold', 'wax-seal', 'glass-orb', 'swiss-grid', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#071713', surface: '#0e3a2f', fg: '#fefce8', accent: '#eab308' },
      { bg: '#0a0f1f', surface: '#18264d', fg: '#f8fafc', accent: '#facc15' },
      { bg: '#171009', surface: '#3d2a12', fg: '#fffbeb', accent: '#fbbf24' },
    ],
  },
  {
    id: 'summer-festival-beach',
    title: 'Summer Drops & Beach Clubs',
    subtitle: 'Radiant suns, vinyl vibes, tropical botanicals, cocktails & concert passes',
    accentColor: '#fb923c',
    badge: 'SUMMER',
    category: 'seasonal',
    tags: ['summer', 'festival', 'beach', 'sun', 'vacation', 'party', 'tropical'],
    motifs: ['sun', 'leaf', 'headphones', 'vinyl', 'champagne', 'plane', 'compass', 'camera', 'flame', 'sparkle4'],
    treatments: ['die-cut-sticker', 'risograph', 'tactile-clay', 'bauhaus-tile', 'glass-orb', 'floating-duotone'],
    palettes: [
      { bg: '#1c1008', surface: '#542a0d', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#071b1f', surface: '#0f4c5c', fg: '#ecfeff', accent: '#22d3ee' },
      { bg: '#210c14', surface: '#691939', fg: '#fff1f2', accent: '#f472b6' },
    ],
  },

  // TECH, AI & CREATOR ECONOMY (8 packs)
  {
    id: 'ai-agents-neural-2027',
    title: 'AI Agents, LLMs & Neural UI',
    subtitle: 'Silicon chips, neural meshes, sparkle engines, workflow nodes & model badges',
    accentColor: '#8b5cf6',
    badge: 'AI 2027',
    category: 'tech-creator',
    tags: ['ai', 'llm', 'agent', 'neural', 'automation', 'chip', 'saas'],
    motifs: [
      'neuralNet',
      'microchip',
      'sparkle4',
      'blockchain',
      'terminal',
      'cloud',
      'rocket',
      'orbitRings',
      'codeTag',
      'lightning',
    ],
    treatments: ['glass-orb', 'neon-hud', 'chrome-y2k', 'swiss-grid', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#0b0818', surface: '#22154a', fg: '#f5f3ff', accent: '#8b5cf6' },
      { bg: '#07131d', surface: '#103452', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#091414', surface: '#133a38', fg: '#f0fdfa', accent: '#2dd4bf' },
    ],
  },
  {
    id: 'saas-product-launch',
    title: 'SaaS Launch & Product Hunt',
    subtitle: 'Launch rockets, upvote trophies, KPI donuts, changelog pills & founder seals',
    accentColor: '#f97316',
    badge: 'SAAS',
    category: 'tech-creator',
    tags: ['saas', 'launch', 'startup', 'producthunt', 'software', 'kpi'],
    motifs: [
      'rocket',
      'trophy',
      'growthChart',
      'pieChart',
      'windowFrame',
      'cursorArrow',
      'cloud',
      'fiveStars',
      'verifiedSeal',
      'megaphone',
    ],
    treatments: ['swiss-grid', 'glass-orb', 'brutalist-card', 'die-cut-sticker', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#140c08', surface: '#3b1f12', fg: '#fff7ed', accent: '#f97316' },
      { bg: '#0b0e18', surface: '#1c2542', fg: '#f8fafc', accent: '#60a5fa' },
      { bg: '#0b1410', surface: '#163829', fg: '#ecfdf5', accent: '#34d399' },
    ],
  },
  {
    id: 'developer-devtools-hud',
    title: 'DevTools, Terminal & APIs',
    subtitle: 'CLI consoles, code brackets, silicon badges, retro windows & HUD reticles',
    accentColor: '#22d3ee',
    badge: 'DEV',
    category: 'tech-creator',
    tags: ['developer', 'devtools', 'api', 'cli', 'code', 'sdk', 'github'],
    motifs: [
      'terminal',
      'codeTag',
      'microchip',
      'windowFrame',
      'cloud',
      'blockchain',
      'targetReticle',
      'keyLock',
      'lightning',
      'swissGrid',
    ],
    treatments: ['neon-hud', 'swiss-grid', 'brutalist-card', 'obsidian-gold', 'chrome-y2k', 'floating-duotone'],
    palettes: [
      { bg: '#061117', surface: '#0f2c3b', fg: '#ecfeff', accent: '#22d3ee' },
      { bg: '#0c0d12', surface: '#202430', fg: '#f8fafc', accent: '#a3e635' },
      { bg: '#100c1c', surface: '#281d47', fg: '#f5f3ff', accent: '#a78bfa' },
    ],
  },
  {
    id: 'cybersecurity-zero-trust',
    title: 'Cybersecurity & Zero-Trust',
    subtitle: 'Encrypted shields, cryptographic keys, vaults, reticles & verified lock badges',
    accentColor: '#14b8a6',
    badge: 'SEC',
    category: 'tech-creator',
    tags: ['cybersecurity', 'infosec', 'privacy', 'shield', 'encryption', 'cloud'],
    motifs: [
      'shieldCheck',
      'keyLock',
      'vaultDoor',
      'targetReticle',
      'terminal',
      'cloud',
      'microchip',
      'verifiedSeal',
      'globeWire',
      'blockchain',
    ],
    treatments: ['neon-hud', 'obsidian-gold', 'swiss-grid', 'glass-orb', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#051414', surface: '#0e3636', fg: '#f0fdfa', accent: '#14b8a6' },
      { bg: '#080e1a', surface: '#152542', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#14090d', surface: '#381520', fg: '#fff1f2', accent: '#fb7185' },
    ],
  },
  {
    id: 'youtube-thumbnail-pack',
    title: 'YouTube Thumbnails & Viral CTA',
    subtitle: 'Play badges, clickable cursors, flash bolts, fire reactions & bold sticker bursts',
    accentColor: '#ef4444',
    badge: 'YT',
    category: 'tech-creator',
    tags: ['youtube', 'thumbnail', 'creator', 'viral', 'video', 'subscribe'],
    motifs: [
      'playBtn',
      'cursorArrow',
      'flame',
      'lightning',
      'starburst',
      'megaphone',
      'trophy',
      'fiveStars',
      'camera',
      'targetReticle',
    ],
    treatments: ['die-cut-sticker', 'brutalist-card', 'tactile-clay', 'neon-hud', 'chrome-y2k', 'floating-duotone'],
    palettes: [
      { bg: '#170709', surface: '#4f1018', fg: '#ffffff', accent: '#ef4444' },
      { bg: '#171406', surface: '#4a3d0a', fg: '#fefce8', accent: '#facc15' },
      { bg: '#0a0e1a', surface: '#1d2d59', fg: '#f8fafc', accent: '#38bdf8' },
    ],
  },
  {
    id: 'tiktok-reels-overlays',
    title: 'TikTok, Reels & Short-Form',
    subtitle: 'Creator stickers, audio waves, trending flames, hearts & kinetic social callouts',
    accentColor: '#ec4899',
    badge: 'REELS',
    category: 'tech-creator',
    tags: ['tiktok', 'reels', 'shorts', 'social', 'instagram', 'creator'],
    motifs: [
      'playBtn',
      'waveform',
      'heart',
      'flame',
      'sparkle4',
      'camera',
      'headphones',
      'megaphone',
      'cursorArrow',
      'ribbonBow',
    ],
    treatments: ['die-cut-sticker', 'glass-orb', 'neon-hud', 'tactile-clay', 'chrome-y2k', 'floating-duotone'],
    palettes: [
      { bg: '#160814', surface: '#4a1240', fg: '#fdf2f8', accent: '#ec4899' },
      { bg: '#06151a', surface: '#0e3c4a', fg: '#ecfeff', accent: '#22d3ee' },
      { bg: '#141508', surface: '#3b3e11', fg: '#f7fee7', accent: '#a3e635' },
    ],
  },
  {
    id: 'podcast-audio-studio',
    title: 'Podcast & Audio Shows',
    subtitle: 'Studio condensers, waveforms, DJ headphones, vinyl badges & live-on-air seals',
    accentColor: '#a855f7',
    badge: 'AUDIO',
    category: 'tech-creator',
    tags: ['podcast', 'audio', 'microphone', 'waveform', 'radio', 'show'],
    motifs: [
      'microphone',
      'waveform',
      'headphones',
      'vinyl',
      'playBtn',
      'megaphone',
      'sparkle4',
      'verifiedSeal',
      'fiveStars',
      'orbitRings',
    ],
    treatments: ['obsidian-gold', 'glass-orb', 'risograph', 'die-cut-sticker', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#11081c', surface: '#321454', fg: '#faf5ff', accent: '#a855f7' },
      { bg: '#1a0c0a', surface: '#4f1e18', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#0a121a', surface: '#18304a', fg: '#f0f9ff', accent: '#38bdf8' },
    ],
  },
  {
    id: 'gaming-esports-arena',
    title: 'Esports, Gaming & Streams',
    subtitle: 'Controllers, neon HUD brackets, cyber sigils, champion cups & tournament crests',
    accentColor: '#84cc16',
    badge: 'ESPORTS',
    category: 'tech-creator',
    tags: ['gaming', 'esports', 'twitch', 'stream', 'controller', 'arena'],
    motifs: [
      'gamepad',
      'trophy',
      'lightning',
      'flame',
      'cyberSigil',
      'targetReticle',
      'headphones',
      'crown',
      'shieldCheck',
      'playBtn',
    ],
    treatments: ['neon-hud', 'brutalist-card', 'chrome-y2k', 'die-cut-sticker', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#0c1406', surface: '#253d0d', fg: '#f7fee7', accent: '#84cc16' },
      { bg: '#13081c', surface: '#3a1257', fg: '#faf5ff', accent: '#c084fc' },
      { bg: '#17080c', surface: '#4d1221', fg: '#fff1f2', accent: '#f43f5e' },
    ],
  },

  // COMMERCE, FASHION, FOOD & LIFESTYLE (10 packs)
  {
    id: 'ecommerce-conversion-pro',
    title: 'E-Commerce & Conversion UI',
    subtitle: 'Retail totes, drop tags, express freight, 5-star proof & checkout trust marks',
    accentColor: '#f59e0b',
    badge: 'SHOP',
    category: 'commerce-lifestyle',
    tags: ['ecommerce', 'shopify', 'store', 'discount', 'retail', 'shipping'],
    motifs: [
      'shoppingBag',
      'priceTag',
      'truck',
      'fiveStars',
      'verifiedSeal',
      'creditCard',
      'starburst',
      'qrMark',
      'barcode',
      'giftBox',
    ],
    treatments: ['die-cut-sticker', 'brutalist-card', 'swiss-grid', 'glass-orb', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#171106', surface: '#45310b', fg: '#fffbeb', accent: '#f59e0b' },
      { bg: '#081612', surface: '#123d31', fg: '#ecfdf5', accent: '#10b981' },
      { bg: '#141418', surface: '#292933', fg: '#ffffff', accent: '#38bdf8' },
    ],
  },
  {
    id: 'streetwear-hype-archive',
    title: 'Streetwear, Sneakers & Archive',
    subtitle: 'Chrome runners, apparel barcodes, cyber sigils, drop stamps & kinetic flames',
    accentColor: '#c4f135',
    badge: 'ARCHIVE',
    category: 'commerce-lifestyle',
    tags: ['streetwear', 'sneakers', 'hype', 'drop', 'apparel', 'merch'],
    motifs: [
      'sneaker',
      'barcode',
      'hanger',
      'flame',
      'crown',
      'cyberSigil',
      'priceTag',
      'starburst',
      'tapeStrip',
      'verifiedSeal',
    ],
    treatments: ['brutalist-card', 'chrome-y2k', 'risograph', 'die-cut-sticker', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#0c0e08', surface: '#232912', fg: '#f7fee7', accent: '#c4f135' },
      { bg: '#0d0d10', surface: '#26262e', fg: '#fafafa', accent: '#f97316' },
      { bg: '#14090c', surface: '#3b131d', fg: '#fff1f2', accent: '#ef4444' },
    ],
  },
  {
    id: 'luxury-beauty-skincare',
    title: 'Beauty, Skincare & Perfume',
    subtitle: 'Atelier flacons, botanical leaves, satin bows, luxury monograms & radiant stars',
    accentColor: '#f472b6',
    badge: 'BEAUTY',
    category: 'commerce-lifestyle',
    tags: ['beauty', 'skincare', 'perfume', 'cosmetics', 'salon', 'luxury'],
    motifs: ['perfume', 'lotus', 'leaf', 'ribbonBow', 'diamond', 'heart', 'sparkle4', 'crown', 'sun', 'verifiedSeal'],
    treatments: ['glass-orb', 'obsidian-gold', 'wax-seal', 'tactile-clay', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#1a0e14', surface: '#472133', fg: '#fdf2f8', accent: '#f472b6' },
      { bg: '#171411', surface: '#3b3228', fg: '#fafaf9', accent: '#e5c185' },
      { bg: '#0e1714', surface: '#203b31', fg: '#f0fdf4', accent: '#86efac' },
    ],
  },
  {
    id: 'fashion-lookbook-magazine',
    title: 'Fashion Editorial & Lookbook',
    subtitle: 'Couture hangers, magazine grids, prepress crop marks, cameras & monochrome seals',
    accentColor: '#e4e4e7',
    badge: 'EDITORIAL',
    category: 'commerce-lifestyle',
    tags: ['fashion', 'lookbook', 'magazine', 'editorial', 'vogue', 'runway'],
    motifs: [
      'hanger',
      'camera',
      'swissGrid',
      'cropMarks',
      'diamond',
      'sparkle4',
      'ribbonBow',
      'barcode',
      'tapeStrip',
      'crown',
    ],
    treatments: ['swiss-grid', 'obsidian-gold', 'risograph', 'wax-seal', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#09090b', surface: '#27272a', fg: '#fafafa', accent: '#e4e4e7' },
      { bg: '#181411', surface: '#3d332a', fg: '#fafaf9', accent: '#d6a86e' },
      { bg: '#170a0d', surface: '#421620', fg: '#fff1f2', accent: '#fb7185' },
    ],
  },
  {
    id: 'jewelry-watches-atelier',
    title: 'Luxury Watches & Fine Jewelry',
    subtitle: 'Faceted diamonds, royal crowns, brushed gold seals, compass dials & heritage stamps',
    accentColor: '#fbbf24',
    badge: 'ATELIER',
    category: 'commerce-lifestyle',
    tags: ['jewelry', 'watches', 'diamond', 'gold', 'luxury', 'horology'],
    motifs: [
      'diamond',
      'crown',
      'compass',
      'sparkle4',
      'verifiedSeal',
      'orbitRings',
      'sun',
      'heart',
      'giftBox',
      'ribbonBow',
    ],
    treatments: ['obsidian-gold', 'wax-seal', 'glass-orb', 'chrome-y2k', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#0a0a0d', surface: '#1f1e1a', fg: '#fffbeb', accent: '#fbbf24' },
      { bg: '#071412', surface: '#12362f', fg: '#ecfdf5', accent: '#d4af37' },
      { bg: '#0b0e18', surface: '#1b2440', fg: '#f8fafc', accent: '#e2e8f0' },
    ],
  },
  {
    id: 'packaging-labels-avery',
    title: 'Packaging, Labels & Barcodes',
    subtitle: 'Product barcodes, QR frames, CMYK marks, wax seals & die-cut packaging badges',
    accentColor: '#34d399',
    badge: 'PRINT',
    category: 'commerce-lifestyle',
    tags: ['packaging', 'labels', 'avery', 'barcode', 'print', 'cmyk', 'sticker'],
    motifs: [
      'barcode',
      'qrMark',
      'cropMarks',
      'verifiedSeal',
      'priceTag',
      'leaf',
      'shoppingBag',
      'truck',
      'swissGrid',
      'tapeStrip',
    ],
    treatments: ['swiss-grid', 'wax-seal', 'die-cut-sticker', 'brutalist-card', 'risograph', 'floating-duotone'],
    palettes: [
      { bg: '#0d1412', surface: '#1d362e', fg: '#ecfdf5', accent: '#34d399' },
      { bg: '#171512', surface: '#383228', fg: '#fafaf9', accent: '#f59e0b' },
      { bg: '#0f1117', surface: '#252a38', fg: '#f8fafc', accent: '#38bdf8' },
    ],
  },
  {
    id: 'coffee-bakery-cafe',
    title: 'Specialty Coffee & Artisan Cafe',
    subtitle: 'Espresso cups, botanical leaves, warm clay stamps, menu seals & loyalty badges',
    accentColor: '#d97706',
    badge: 'CAFE',
    category: 'commerce-lifestyle',
    tags: ['coffee', 'cafe', 'matcha', 'bakery', 'roastery', 'menu'],
    motifs: [
      'coffee',
      'leaf',
      'sun',
      'heart',
      'fiveStars',
      'verifiedSeal',
      'priceTag',
      'qrMark',
      'giftBox',
      'sparkle4',
    ],
    treatments: ['tactile-clay', 'wax-seal', 'risograph', 'die-cut-sticker', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#1a110a', surface: '#472d18', fg: '#fffbeb', accent: '#f59e0b' },
      { bg: '#0d1a12', surface: '#1e422c', fg: '#f0fdf4', accent: '#86efac' },
      { bg: '#1c1714', surface: '#45382e', fg: '#fafaf9', accent: '#fb923c' },
    ],
  },
  {
    id: 'food-qsr-delivery',
    title: 'Restaurants, Burgers & QSR',
    subtitle: 'Gourmet burgers, spicy flames, delivery trucks, combo starbursts & 5-star badges',
    accentColor: '#fb7185',
    badge: 'FOOD',
    category: 'commerce-lifestyle',
    tags: ['food', 'restaurant', 'burger', 'delivery', 'qsr', 'menu', 'kitchen'],
    motifs: [
      'burger',
      'coffee',
      'flame',
      'truck',
      'starburst',
      'fiveStars',
      'priceTag',
      'megaphone',
      'qrMark',
      'heart',
    ],
    treatments: ['die-cut-sticker', 'brutalist-card', 'tactile-clay', 'risograph', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#1c0b0b', surface: '#541818', fg: '#fef2f2', accent: '#fb7185' },
      { bg: '#1a1306', surface: '#4d370c', fg: '#fefce8', accent: '#facc15' },
      { bg: '#1c1008', surface: '#542a0d', fg: '#fff7ed', accent: '#fb923c' },
    ],
  },
  {
    id: 'nightlife-afrobeats-club',
    title: 'Afrobeats, Nightlife & Flyers',
    subtitle: 'Detty December flames, VIP crowns, DJ headphones, champagne & kinetic neon marks',
    accentColor: '#facc15',
    badge: 'NIGHTLIFE',
    category: 'commerce-lifestyle',
    tags: ['afrobeats', 'nightlife', 'club', 'flyer', 'lagos', 'party', 'detty-december'],
    motifs: [
      'headphones',
      'champagne',
      'crown',
      'flame',
      'vinyl',
      'microphone',
      'sparkle4',
      'lightning',
      'starburst',
      'orbitRings',
    ],
    treatments: ['neon-hud', 'chrome-y2k', 'obsidian-gold', 'brutalist-card', 'risograph', 'floating-duotone'],
    palettes: [
      { bg: '#0d0914', surface: '#2e164d', fg: '#faf5ff', accent: '#facc15' },
      { bg: '#170812', surface: '#52123b', fg: '#fdf2f8', accent: '#f472b6' },
      { bg: '#081414', surface: '#123d3d', fg: '#ecfeff', accent: '#22d3ee' },
    ],
  },
  {
    id: 'music-concert-vinyl',
    title: 'Music, Concerts & Vinyl Drops',
    subtitle: 'Pressed vinyl discs, tour badges, audio waves, studio mics & poster collage stamps',
    accentColor: '#38bdf8',
    badge: 'MUSIC',
    category: 'commerce-lifestyle',
    tags: ['music', 'concert', 'vinyl', 'album', 'tour', 'dj', 'festival'],
    motifs: [
      'vinyl',
      'waveform',
      'microphone',
      'headphones',
      'lightning',
      'barcode',
      'tapeStrip',
      'starburst',
      'playBtn',
      'camera',
    ],
    treatments: ['risograph', 'chrome-y2k', 'die-cut-sticker', 'swiss-grid', 'brutalist-card', 'floating-duotone'],
    palettes: [
      { bg: '#08101a', surface: '#162d4d', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#140c1a', surface: '#381b4d', fg: '#faf5ff', accent: '#c084fc' },
      { bg: '#17100a', surface: '#472b14', fg: '#fff7ed', accent: '#fb923c' },
    ],
  },

  // HIGH-VALUE REAL-WORLD INDUSTRIES (14 packs)
  {
    id: 'real-estate-luxury-homes',
    title: 'Real Estate & Architecture',
    subtitle: 'Modern villas, city towers, property keys, location compasses & listing seals',
    accentColor: '#d4af37',
    badge: 'REALTY',
    category: 'industries',
    tags: ['realestate', 'property', 'architecture', 'home', 'luxury', 'listing'],
    motifs: [
      'house',
      'skyscraper',
      'keyLock',
      'compass',
      'verifiedSeal',
      'fiveStars',
      'growthChart',
      'swissGrid',
      'crown',
      'qrMark',
    ],
    treatments: ['obsidian-gold', 'swiss-grid', 'glass-orb', 'wax-seal', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#0d1117', surface: '#1e293b', fg: '#f8fafc', accent: '#d4af37' },
      { bg: '#0c1614', surface: '#1b3832', fg: '#ecfdf5', accent: '#34d399' },
      { bg: '#141210', surface: '#302b24', fg: '#fafaf9', accent: '#e5c185' },
    ],
  },
  {
    id: 'interior-japandi-home',
    title: 'Interior Design & Japandi',
    subtitle: 'Warm architectural grids, botanical leaves, minimalist villas & craft home seals',
    accentColor: '#a8a29e',
    badge: 'HOME',
    category: 'industries',
    tags: ['interior', 'japandi', 'furniture', 'decor', 'architecture', 'minimal'],
    motifs: [
      'house',
      'leaf',
      'lotus',
      'sun',
      'swissGrid',
      'bauhaus-tile' in MOTIFS ? 'swissGrid' : 'compass',
      'camera',
      'sparkle4',
      'verifiedSeal',
      'cropMarks',
    ],
    treatments: ['swiss-grid', 'tactile-clay', 'wax-seal', 'bauhaus-tile', 'risograph', 'floating-duotone'],
    palettes: [
      { bg: '#181614', surface: '#38322c', fg: '#fafaf9', accent: '#d6c7b2' },
      { bg: '#141714', surface: '#2b362b', fg: '#f0fdf4', accent: '#a3b18a' },
      { bg: '#1a1512', surface: '#403128', fg: '#fff7ed', accent: '#d4a373' },
    ],
  },
  {
    id: 'fitness-gym-supplements',
    title: 'Fitness, Gym & Supplements',
    subtitle: 'Iron dumbbells, vital pulses, kinetic bolts, champion cups & coaching badges',
    accentColor: '#ef4444',
    badge: 'FITNESS',
    category: 'industries',
    tags: ['fitness', 'gym', 'workout', 'protein', 'supplements', 'training'],
    motifs: [
      'dumbbell',
      'pulse',
      'lightning',
      'flame',
      'trophy',
      'targetReticle',
      'verifiedSeal',
      'fiveStars',
      'growthChart',
      'barcode',
    ],
    treatments: ['brutalist-card', 'neon-hud', 'die-cut-sticker', 'obsidian-gold', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#14080a', surface: '#421218', fg: '#fff1f2', accent: '#ef4444' },
      { bg: '#0c1406', surface: '#253d0c', fg: '#f7fee7', accent: '#a3e635' },
      { bg: '#0d0e14', surface: '#232638', fg: '#f8fafc', accent: '#f97316' },
    ],
  },
  {
    id: 'wellness-spa-holistic',
    title: 'Wellness, Spa & Mindfulness',
    subtitle: 'Lotus petals, botanical leaves, morning suns, serene crescents & organic seals',
    accentColor: '#86efac',
    badge: 'WELLNESS',
    category: 'industries',
    tags: ['wellness', 'spa', 'yoga', 'mindfulness', 'holistic', 'organic'],
    motifs: [
      'lotus',
      'leaf',
      'sun',
      'crescent',
      'heart',
      'pulse',
      'sparkle4',
      'perfume',
      'wax-seal' in MOTIFS ? 'lotus' : 'verifiedSeal',
      'orbitRings',
    ],
    treatments: ['tactile-clay', 'glass-orb', 'wax-seal', 'floating-duotone', 'swiss-grid', 'risograph'],
    palettes: [
      { bg: '#0b1713', surface: '#1b3b30', fg: '#f0fdf4', accent: '#86efac' },
      { bg: '#17131a', surface: '#382a42', fg: '#faf5ff', accent: '#d8b4fe' },
      { bg: '#191511', surface: '#3d3328', fg: '#fffbeb', accent: '#fde68a' },
    ],
  },
  {
    id: 'healthcare-medtech-clinic',
    title: 'Healthcare, Clinics & MedTech',
    subtitle: 'Vital ECG pulses, trust shields, biotech nodes, verified badges & clinic cards',
    accentColor: '#06b6d4',
    badge: 'MEDTECH',
    category: 'industries',
    tags: ['healthcare', 'medical', 'clinic', 'biotech', 'pharma', 'health'],
    motifs: [
      'pulse',
      'shieldCheck',
      'verifiedSeal',
      'neuralNet',
      'microchip',
      'heart',
      'leaf',
      'cloud',
      'pieChart',
      'fiveStars',
    ],
    treatments: ['glass-orb', 'swiss-grid', 'tactile-clay', 'wax-seal', 'neon-hud', 'floating-duotone'],
    palettes: [
      { bg: '#06151a', surface: '#0f3947', fg: '#ecfeff', accent: '#06b6d4' },
      { bg: '#071713', surface: '#113d32', fg: '#ecfdf5', accent: '#34d399' },
      { bg: '#0b101d', surface: '#1a284a', fg: '#eff6ff', accent: '#60a5fa' },
    ],
  },
  {
    id: 'travel-aviation-hotels',
    title: 'Travel, Aviation & Resorts',
    subtitle: 'Jet silhouettes, compass dials, global globes, camera stamps & boarding marks',
    accentColor: '#38bdf8',
    badge: 'TRAVEL',
    category: 'industries',
    tags: ['travel', 'aviation', 'flight', 'hotel', 'resort', 'tourism'],
    motifs: [
      'plane',
      'compass',
      'globeWire',
      'sun',
      'camera',
      'barcode',
      'qrMark',
      'fiveStars',
      'verifiedSeal',
      'tapeStrip',
    ],
    treatments: ['wax-seal', 'glass-orb', 'die-cut-sticker', 'swiss-grid', 'risograph', 'floating-duotone'],
    palettes: [
      { bg: '#07131f', surface: '#12314f', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#1a1108', surface: '#472d12', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#081715', surface: '#133d37', fg: '#f0fdfa', accent: '#2dd4bf' },
    ],
  },
  {
    id: 'automotive-ev-motorsport',
    title: 'Automotive, EV & Motorsport',
    subtitle: 'EV coupes, charging bolts, precision reticles, chrome crests & racing flags',
    accentColor: '#f97316',
    badge: 'AUTO EV',
    category: 'industries',
    tags: ['automotive', 'car', 'ev', 'motorsport', 'racing', 'electric'],
    motifs: [
      'car',
      'lightning',
      'targetReticle',
      'trophy',
      'flame',
      'shieldCheck',
      'compass',
      'orbitRings',
      'barcode',
      'verifiedSeal',
    ],
    treatments: ['chrome-y2k', 'neon-hud', 'obsidian-gold', 'brutalist-card', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#110d0a', surface: '#332215', fg: '#fff7ed', accent: '#f97316' },
      { bg: '#090d14', surface: '#1a253b', fg: '#f8fafc', accent: '#38bdf8' },
      { bg: '#14090c', surface: '#3d131d', fg: '#fff1f2', accent: '#ef4444' },
    ],
  },
  {
    id: 'solar-green-energy-epc',
    title: 'Solar EPC & Clean Energy',
    subtitle: 'Solar arrays, radiant suns, clean bolts, leaf icons & sustainability KPI marks',
    accentColor: '#22c55e',
    badge: 'SOLAR',
    category: 'industries',
    tags: ['solar', 'renewable', 'energy', 'epc', 'sustainability', 'cleantech', 'green'],
    motifs: [
      'solarPanel',
      'sun',
      'lightning',
      'leaf',
      'globeWire',
      'growthChart',
      'shieldCheck',
      'house',
      'pieChart',
      'verifiedSeal',
    ],
    treatments: ['glass-orb', 'swiss-grid', 'bauhaus-tile', 'tactile-clay', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#06170e', surface: '#103d24', fg: '#f0fdf4', accent: '#22c55e' },
      { bg: '#141206', surface: '#3d340d', fg: '#fefce8', accent: '#facc15' },
      { bg: '#07141a', surface: '#113545', fg: '#ecfeff', accent: '#22d3ee' },
    ],
  },
  {
    id: 'education-edtech-courses',
    title: 'Education, Courses & EdTech',
    subtitle: 'Academy caps, verified certificates, launch rockets, video courses & badges',
    accentColor: '#6366f1',
    badge: 'EDTECH',
    category: 'industries',
    tags: ['education', 'courses', 'edtech', 'coaching', 'academy', 'certificate'],
    motifs: [
      'gradCap',
      'verifiedSeal',
      'playBtn',
      'trophy',
      'rocket',
      'fiveStars',
      'pieChart',
      'windowFrame',
      'sparkle4',
      'megaphone',
    ],
    treatments: ['tactile-clay', 'glass-orb', 'swiss-grid', 'wax-seal', 'die-cut-sticker', 'floating-duotone'],
    palettes: [
      { bg: '#0d0c1f', surface: '#25215c', fg: '#eef2ff', accent: '#818cf8' },
      { bg: '#07141a', surface: '#12384a', fg: '#ecfeff', accent: '#38bdf8' },
      { bg: '#171207', surface: '#453511', fg: '#fffbeb', accent: '#fbbf24' },
    ],
  },
  {
    id: 'wedding-luxury-invites',
    title: 'Weddings & Luxury Invitations',
    subtitle: 'Silk bows, champagne toasts, botanical seals, crests & diamond monograms',
    accentColor: '#e5c185',
    badge: 'EVENTS',
    category: 'industries',
    tags: ['wedding', 'invitation', 'event', 'monogram', 'luxury', 'floral'],
    motifs: [
      'ribbonBow',
      'champagne',
      'heart',
      'diamond',
      'lotus',
      'leaf',
      'crown',
      'sparkle4',
      'giftBox',
      'verifiedSeal',
    ],
    treatments: ['wax-seal', 'obsidian-gold', 'glass-orb', 'swiss-grid', 'tactile-clay', 'floating-duotone'],
    palettes: [
      { bg: '#14110e', surface: '#332b22', fg: '#fafaf9', accent: '#e5c185' },
      { bg: '#1a0f14', surface: '#452433', fg: '#fdf2f8', accent: '#fbcfe8' },
      { bg: '#0d1512', surface: '#20382f', fg: '#f0fdf4', accent: '#d4af37' },
    ],
  },
  {
    id: 'sports-football-merch',
    title: 'Sports, Football & Athletics',
    subtitle: 'Champion trophies, jersey crests, lightning stripes, shields & tournament seals',
    accentColor: '#10b981',
    badge: 'SPORTS',
    category: 'industries',
    tags: ['sports', 'football', 'soccer', 'athletics', 'jersey', 'tournament'],
    motifs: [
      'trophy',
      'shieldCheck',
      'lightning',
      'flame',
      'crown',
      'starburst',
      'targetReticle',
      'dumbbell',
      'fiveStars',
      'verifiedSeal',
    ],
    treatments: ['brutalist-card', 'die-cut-sticker', 'obsidian-gold', 'bauhaus-tile', 'neon-hud', 'floating-duotone'],
    palettes: [
      { bg: '#061710', surface: '#10402c', fg: '#ecfdf5', accent: '#10b981' },
      { bg: '#090e1c', surface: '#192a54', fg: '#eff6ff', accent: '#facc15' },
      { bg: '#1a090c', surface: '#4f141f', fg: '#fff1f2', accent: '#f43f5e' },
    ],
  },
  {
    id: 'legal-consulting-b2b',
    title: 'Legal, Consulting & B2B Decks',
    subtitle: 'Advisory scales, institutional pillars, KPI charts, globes & executive seals',
    accentColor: '#94a3b8',
    badge: 'B2B',
    category: 'industries',
    tags: ['legal', 'consulting', 'b2b', 'deck', 'enterprise', 'corporate'],
    motifs: [
      'scales',
      'bankPillars',
      'growthChart',
      'pieChart',
      'globeWire',
      'shieldCheck',
      'verifiedSeal',
      'skyscraper',
      'swissGrid',
      'targetReticle',
    ],
    treatments: ['swiss-grid', 'obsidian-gold', 'wax-seal', 'glass-orb', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#0b0e14', surface: '#1e2536', fg: '#f8fafc', accent: '#94a3b8' },
      { bg: '#0c111d', surface: '#1b2847', fg: '#eff6ff', accent: '#60a5fa' },
      { bg: '#12110d', surface: '#2e2b20', fg: '#fafaf9', accent: '#d4af37' },
    ],
  },
  {
    id: 'logistics-cargo-supply',
    title: 'Logistics, Freight & Supply',
    subtitle: 'Express trucks, air cargo jets, barcodes, QR tracking & global route seals',
    accentColor: '#fb923c',
    badge: 'CARGO',
    category: 'industries',
    tags: ['logistics', 'freight', 'shipping', 'delivery', 'supplychain', 'cargo'],
    motifs: [
      'truck',
      'plane',
      'barcode',
      'qrMark',
      'globeWire',
      'compass',
      'shieldCheck',
      'verifiedSeal',
      'targetReticle',
      'growthChart',
    ],
    treatments: ['swiss-grid', 'brutalist-card', 'die-cut-sticker', 'neon-hud', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#171008', surface: '#452c10', fg: '#fff7ed', accent: '#fb923c' },
      { bg: '#09121c', surface: '#18304d', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#111317', surface: '#282d38', fg: '#f8fafc', accent: '#facc15' },
    ],
  },
  {
    id: 'church-community-events',
    title: 'Conferences, Summits & Events',
    subtitle: 'Keynote microphones, stage passes, event QR frames, announcement horns & badges',
    accentColor: '#c084fc',
    badge: 'SUMMIT',
    category: 'industries',
    tags: ['conference', 'summit', 'event', 'community', 'church', 'flyer'],
    motifs: [
      'megaphone',
      'microphone',
      'sparkle4',
      'globeWire',
      'qrMark',
      'sun',
      'heart',
      'crown',
      'verifiedSeal',
      'playBtn',
    ],
    treatments: ['glass-orb', 'obsidian-gold', 'swiss-grid', 'die-cut-sticker', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#120a1c', surface: '#331952', fg: '#faf5ff', accent: '#c084fc' },
      { bg: '#0a121f', surface: '#1b3154', fg: '#f0f9ff', accent: '#38bdf8' },
      { bg: '#171208', surface: '#453411', fg: '#fffbeb', accent: '#fbbf24' },
    ],
  },

  // 2026 / 2027 TRENDING GRAPHIC DESIGN AESTHETICS (14 packs)
  {
    id: 'trend-bedazzled-rhinestone',
    title: '2027 Bedazzled & Rhinestone',
    subtitle: 'Faceted sparkle clusters, crystal hearts, chrome bows & luxury glint emblems',
    accentColor: '#f472b6',
    badge: '2027 TREND',
    category: 'trends-2027',
    tags: ['bedazzled', 'rhinestone', 'glitter', 'crystal', '2027', 'sparkle'],
    motifs: [
      'diamond',
      'sparkle4',
      'heart',
      'crown',
      'ribbonBow',
      'starburst',
      'perfume',
      'champagne',
      'cyberSigil',
      'orbitRings',
    ],
    treatments: ['chrome-y2k', 'obsidian-gold', 'glass-orb', 'floating-duotone', 'wax-seal', 'neon-hud'],
    palettes: [
      { bg: '#120814', surface: '#3b1242', fg: '#fdf2f8', accent: '#f472b6' },
      { bg: '#0a0d17', surface: '#1d2747', fg: '#f8fafc', accent: '#e2e8f0' },
      { bg: '#141108', surface: '#3d3312', fg: '#fefce8', accent: '#facc15' },
    ],
  },
  {
    id: 'trend-mixed-media-zine',
    title: 'Mixed Media, Tape & Collage',
    subtitle: 'Masking tape strips, risograph stamps, barcodes, cameras & DIY zine stickers',
    accentColor: '#fb923c',
    badge: 'COLLAGE',
    category: 'trends-2027',
    tags: ['mixed-media', 'collage', 'zine', 'tape', 'ripped', '2027'],
    motifs: [
      'tapeStrip',
      'camera',
      'barcode',
      'leaf',
      'starburst',
      'vinyl',
      'priceTag',
      'cropMarks',
      'cursorArrow',
      'sparkle4',
    ],
    treatments: ['risograph', 'die-cut-sticker', 'brutalist-card', 'wax-seal', 'swiss-grid', 'floating-duotone'],
    palettes: [
      { bg: '#1a1612', surface: '#42362a', fg: '#fafaf9', accent: '#fb923c' },
      { bg: '#171217', surface: '#3d293d', fg: '#fdf4ff', accent: '#f472b6' },
      { bg: '#121712', surface: '#2b3d2b', fg: '#f0fdf4', accent: '#a3e635' },
    ],
  },
  {
    id: 'trend-lofi-xerox-halftone',
    title: 'Lo-Fi Xerox & Halftone Ink',
    subtitle: 'Photocopy duotone marks, misregistered prints, scanlines & brutalist poster ink',
    accentColor: '#f8fafc',
    badge: 'LO-FI',
    category: 'trends-2027',
    tags: ['lofi', 'xerox', 'dither', 'halftone', 'print', 'zine', '2027'],
    motifs: [
      'cropMarks',
      'barcode',
      'swissGrid',
      'cyberSigil',
      'targetReticle',
      'starburst',
      'lightning',
      'vinyl',
      'windowFrame',
      'cursorArrow',
    ],
    treatments: ['risograph', 'brutalist-card', 'swiss-grid', 'wax-seal', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#09090b', surface: '#27272a', fg: '#fafafa', accent: '#e4e4e7' },
      { bg: '#14090c', surface: '#38151e', fg: '#fafafa', accent: '#f43f5e' },
      { bg: '#0a1217', surface: '#1b3242', fg: '#f8fafc', accent: '#38bdf8' },
    ],
  },
  {
    id: 'trend-dark-gothic-noir',
    title: 'Dark Gothic & Tenebrism',
    subtitle: 'Noir silver crests, sculpted sigils, obsidian wax seals & gothic chrome emblems',
    accentColor: '#a1a1aa',
    badge: 'GOTHIC',
    category: 'trends-2027',
    tags: ['gothic', 'dark', 'noir', 'tenebrism', 'chrome', '2027'],
    motifs: [
      'cyberSigil',
      'crown',
      'crescent',
      'diamond',
      'sparkle4',
      'flame',
      'keyLock',
      'shieldCheck',
      'heart',
      'orbitRings',
    ],
    treatments: ['obsidian-gold', 'chrome-y2k', 'wax-seal', 'neon-hud', 'risograph', 'floating-duotone'],
    palettes: [
      { bg: '#070709', surface: '#1c1c21', fg: '#f4f4f5', accent: '#a1a1aa' },
      { bg: '#12070a', surface: '#38101a', fg: '#fff1f2', accent: '#e11d48' },
      { bg: '#0c0814', surface: '#24143d', fg: '#f5f3ff', accent: '#a855f7' },
    ],
  },
  {
    id: 'trend-afrofuturism-gold',
    title: 'Afrofuturism & Geometric Gold',
    subtitle: 'Solar crowns, kinetic gold geometry, orbital rings & contemporary African luxury',
    accentColor: '#f59e0b',
    badge: 'AFROFUTURE',
    category: 'trends-2027',
    tags: ['afrofuturism', 'african', 'gold', 'geometric', 'culture', '2027'],
    motifs: [
      'sun',
      'crown',
      'orbitRings',
      'diamond',
      'lightning',
      'globeWire',
      'headphones',
      'starburst',
      'cyberSigil',
      'sparkle4',
    ],
    treatments: ['obsidian-gold', 'bauhaus-tile', 'brutalist-card', 'glass-orb', 'wax-seal', 'floating-duotone'],
    palettes: [
      { bg: '#120e07', surface: '#382a0e', fg: '#fffbeb', accent: '#f59e0b' },
      { bg: '#071710', surface: '#10402b', fg: '#ecfdf5', accent: '#facc15' },
      { bg: '#1a0c09', surface: '#4f1f14', fg: '#fff7ed', accent: '#fb923c' },
    ],
  },
  {
    id: 'trend-wabi-sabi-organic',
    title: 'Wabi-Sabi & Tactile Craft',
    subtitle: 'Organic leaves, ceramic clay seals, lotus forms, earth palettes & quiet luxury',
    accentColor: '#d6a86e',
    badge: 'CRAFT',
    category: 'trends-2027',
    tags: ['wabi-sabi', 'organic', 'tactile', 'ceramic', 'craft', '2027'],
    motifs: ['leaf', 'lotus', 'sun', 'crescent', 'coffee', 'tapeStrip', 'house', 'perfume', 'verifiedSeal', 'sparkle4'],
    treatments: ['tactile-clay', 'wax-seal', 'risograph', 'swiss-grid', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#171410', surface: '#382f24', fg: '#fafaf9', accent: '#d6a86e' },
      { bg: '#111712', surface: '#28382a', fg: '#f0fdf4', accent: '#86efac' },
      { bg: '#1a1310', surface: '#422e24', fg: '#fff7ed', accent: '#e09f7d' },
    ],
  },
  {
    id: 'trend-kinetic-swiss-grid',
    title: 'Kinetic Swiss Poster Grids',
    subtitle: 'International typographic tiles, modular grids, registration marks & bold geometry',
    accentColor: '#ef4444',
    badge: 'SWISS',
    category: 'trends-2027',
    tags: ['swiss', 'international', 'grid', 'bauhaus', 'poster', 'typography'],
    motifs: [
      'swissGrid',
      'cropMarks',
      'targetReticle',
      'orbitRings',
      'cursorArrow',
      'barcode',
      'pieChart',
      'growthChart',
      'globeWire',
      'starburst',
    ],
    treatments: ['swiss-grid', 'bauhaus-tile', 'brutalist-card', 'risograph', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#0e0e11', surface: '#24242b', fg: '#ffffff', accent: '#ef4444' },
      { bg: '#0c1018', surface: '#1c2842', fg: '#ffffff', accent: '#3b82f6' },
      { bg: '#12110b', surface: '#302c16', fg: '#ffffff', accent: '#facc15' },
    ],
  },
  {
    id: 'trend-thermal-infrared',
    title: 'Thermal & Infrared Gradients',
    subtitle: 'Heatmap spectrum orbs, infrared waves, kinetic flames & glowing editorial marks',
    accentColor: '#f97316',
    badge: 'THERMAL',
    category: 'trends-2027',
    tags: ['thermal', 'infrared', 'heatmap', 'gradient', 'aura', '2027'],
    motifs: [
      'flame',
      'sun',
      'waveform',
      'orbitRings',
      'pulse',
      'heart',
      'cyberSigil',
      'sparkle4',
      'lightning',
      'starburst',
    ],
    treatments: ['glass-orb', 'neon-hud', 'chrome-y2k', 'risograph', 'tactile-clay', 'floating-duotone'],
    palettes: [
      { bg: '#12081c', surface: '#4a1242', fg: '#fff7ed', accent: '#f97316' },
      { bg: '#090c21', surface: '#1e2b6b', fg: '#fefce8', accent: '#facc15' },
      { bg: '#1c080e', surface: '#5c1428', fg: '#ecfeff', accent: '#22d3ee' },
    ],
  },
  {
    id: 'trend-cybercore-sigils',
    title: 'Cybercore & Liquid Metal',
    subtitle: 'Liquid silver sigils, holographic prisms, Y2K rings & sharp futuristic chrome',
    accentColor: '#38bdf8',
    badge: 'CYBERCORE',
    category: 'trends-2027',
    tags: ['cybercore', 'liquid-metal', 'y2k', 'chrome', 'sigil', 'futuristic'],
    motifs: [
      'cyberSigil',
      'orbitRings',
      'ethereum',
      'diamond',
      'sparkle4',
      'lightning',
      'targetReticle',
      'microchip',
      'neuralNet',
      'rocket',
    ],
    treatments: ['chrome-y2k', 'neon-hud', 'glass-orb', 'obsidian-gold', 'brutalist-card', 'floating-duotone'],
    palettes: [
      { bg: '#080c14', surface: '#17253d', fg: '#f8fafc', accent: '#38bdf8' },
      { bg: '#0d0917', surface: '#271747', fg: '#faf5ff', accent: '#c084fc' },
      { bg: '#091412', surface: '#143832', fg: '#ecfdf5', accent: '#2dd4bf' },
    ],
  },
  {
    id: 'trend-coquette-ribbons',
    title: 'Coquette Bows & Pearl Frames',
    subtitle: 'Satin ribbons, pearl seals, romantic hearts, flacons & dainty pastel badges',
    accentColor: '#f9a8d4',
    badge: 'COQUETTE',
    category: 'trends-2027',
    tags: ['coquette', 'bows', 'ribbons', 'pearls', 'pastel', 'aesthetic'],
    motifs: [
      'ribbonBow',
      'heart',
      'perfume',
      'sparkle4',
      'diamond',
      'lotus',
      'giftBox',
      'crown',
      'champagne',
      'verifiedSeal',
    ],
    treatments: ['tactile-clay', 'glass-orb', 'wax-seal', 'die-cut-sticker', 'floating-duotone', 'obsidian-gold'],
    palettes: [
      { bg: '#1f1018', surface: '#4f243b', fg: '#fdf2f8', accent: '#f9a8d4' },
      { bg: '#1a1518', surface: '#42323c', fg: '#fff1f2', accent: '#fda4af' },
      { bg: '#14121f', surface: '#322b4f', fg: '#f5f3ff', accent: '#ddd6fe' },
    ],
  },
  {
    id: 'trend-retro-90s-os',
    title: 'Retro 90s OS & Pixel UI',
    subtitle: 'Classic desktop windows, pixel cursors, CLI consoles, folders & nostalgia stickers',
    accentColor: '#60a5fa',
    badge: 'RETRO OS',
    category: 'trends-2027',
    tags: ['retro', '90s', 'os', 'pixel', 'windows', 'cursor', 'nostalgia'],
    motifs: [
      'windowFrame',
      'cursorArrow',
      'terminal',
      'codeTag',
      'gamepad',
      'vinyl',
      'camera',
      'sparkle4',
      'starburst',
      'megaphone',
    ],
    treatments: ['brutalist-card', 'die-cut-sticker', 'swiss-grid', 'bauhaus-tile', 'risograph', 'floating-duotone'],
    palettes: [
      { bg: '#0c1221', surface: '#1e3059', fg: '#f8fafc', accent: '#60a5fa' },
      { bg: '#17171c', surface: '#363642', fg: '#fafafa', accent: '#a3e635' },
      { bg: '#1a0e19', surface: '#472145', fg: '#fdf2f8', accent: '#f472b6' },
    ],
  },
  {
    id: 'trend-print-prepress-marks',
    title: 'Print Prepress & CMYK Marks',
    subtitle: 'Registration targets, crop marks, studio barcodes, QR blocks & proof seals',
    accentColor: '#22d3ee',
    badge: 'CMYK',
    category: 'trends-2027',
    tags: ['print', 'prepress', 'cmyk', 'crop', 'registration', 'editorial'],
    motifs: [
      'cropMarks',
      'targetReticle',
      'barcode',
      'qrMark',
      'swissGrid',
      'verifiedSeal',
      'tapeStrip',
      'pieChart',
      'camera',
      'starburst',
    ],
    treatments: ['swiss-grid', 'risograph', 'wax-seal', 'brutalist-card', 'obsidian-gold', 'floating-duotone'],
    palettes: [
      { bg: '#091217', surface: '#152e3b', fg: '#f8fafc', accent: '#22d3ee' },
      { bg: '#170a12', surface: '#421631', fg: '#fdf2f8', accent: '#ec4899' },
      { bg: '#171508', surface: '#423c12', fg: '#fefce8', accent: '#facc15' },
    ],
  },
  {
    id: 'trend-data-kpi-infographics',
    title: 'KPI Callouts & Pitch Graphics',
    subtitle: 'Growth bars, KPI donuts, market candles, target metrics & executive stat cards',
    accentColor: '#34d399',
    badge: 'KPI',
    category: 'trends-2027',
    tags: ['kpi', 'data', 'infographic', 'pitch', 'metrics', 'charts', 'deck'],
    motifs: [
      'growthChart',
      'pieChart',
      'candlestick',
      'targetReticle',
      'rocket',
      'trophy',
      'globeWire',
      'coinStack',
      'swissGrid',
      'verifiedSeal',
    ],
    treatments: ['glass-orb', 'swiss-grid', 'obsidian-gold', 'neon-hud', 'bauhaus-tile', 'floating-duotone'],
    palettes: [
      { bg: '#071411', surface: '#12382e', fg: '#ecfdf5', accent: '#34d399' },
      { bg: '#09101d', surface: '#182b4d', fg: '#eff6ff', accent: '#60a5fa' },
      { bg: '#130c1d', surface: '#321c4f', fg: '#f5f3ff', accent: '#a78bfa' },
    ],
  },
  {
    id: 'trend-social-proof-stamps',
    title: '5-Star Proof & Trust Seals',
    subtitle: 'Verified checkmarks, 5-star review badges, award ribbons & conversion trust marks',
    accentColor: '#fbbf24',
    badge: 'TRUST',
    category: 'trends-2027',
    tags: ['reviews', '5-star', 'verified', 'trust', 'social-proof', 'award'],
    motifs: [
      'fiveStars',
      'verifiedSeal',
      'shieldCheck',
      'trophy',
      'crown',
      'heart',
      'megaphone',
      'starburst',
      'priceTag',
      'sparkle4',
    ],
    treatments: ['wax-seal', 'obsidian-gold', 'die-cut-sticker', 'glass-orb', 'brutalist-card', 'floating-duotone'],
    palettes: [
      { bg: '#141108', surface: '#3d3212', fg: '#fffbeb', accent: '#fbbf24' },
      { bg: '#071711', surface: '#123d2d', fg: '#ecfdf5', accent: '#10b981' },
      { bg: '#0a111f', surface: '#1a2d54', fg: '#eff6ff', accent: '#38bdf8' },
    ],
  },
];

// Register every new blueprint's category in PACK_CATEGORY_MAP so ElementsPanel filters know them instantly
for (const bp of INDUSTRY_AND_TREND_BLUEPRINTS) {
  PACK_CATEGORY_MAP[bp.id] = bp.category;
}

export const MASSIVE_INDUSTRY_PACKS: PremiumGraphicPack[] = INDUSTRY_AND_TREND_BLUEPRINTS.map((bp) => ({
  id: bp.id,
  title: bp.title,
  subtitle: bp.subtitle,
  accentColor: bp.accentColor,
  badge: bp.badge,
  items: buildPackItemsFromBlueprint(bp, 60),
}));

export function getPackCategory(packId: string): PackCategory {
  return PACK_CATEGORY_MAP[packId] || 'trends-2027';
}
