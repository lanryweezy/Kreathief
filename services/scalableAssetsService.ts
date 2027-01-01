/**
 * Scalable Studio Asset Expansion Service
 * 1. Microsoft Fluent 3D Render Vault (MIT-licensed official 3D PNGs via jsDelivr CDN)
 * 2. Curated Iconify Vector Packs (200,000+ open-source SVGs via api.iconify.design)
 * 3. Parametric Editable Promo Badge & Stamp Generator (infinite custom SVG badges)
 */

import { buildElementSearchPlan, scoreElementCandidate } from '../utils/elementSearchEngine';

export type Fluent3DCategory =
  | 'all'
  | 'lifestyle'
  | 'fashion'
  | 'music'
  | 'business'
  | 'food'
  | 'tech'
  | 'awards'
  | 'nature';

export interface Fluent3DAsset {
  id: string;
  name: string;
  category: Exclude<Fluent3DCategory, 'all'>;
  url: string;
  keywords: string[];
}

const FLUENT_CDN = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets';

function fluent3D(
  id: string,
  name: string,
  folder: string,
  slug: string,
  category: Exclude<Fluent3DCategory, 'all'>,
  keywords: string[]
): Fluent3DAsset {
  return {
    id: `f3d-${id}`,
    name,
    category,
    url: `${FLUENT_CDN}/${encodeURIComponent(folder)}/3D/${slug}_3d.png`,
    keywords: [name.toLowerCase(), category, '3d', ...keywords],
  };
}

export const FLUENT_3D_CATALOG: Fluent3DAsset[] = [
  // --- LIFESTYLE & WORK ---
  fluent3D('rocket', '3D Rocket', 'Rocket', 'rocket', 'lifestyle', ['launch', 'startup', 'space', 'fast']),
  fluent3D('megaphone', '3D Megaphone', 'Megaphone', 'megaphone', 'lifestyle', [
    'promo',
    'marketing',
    'announce',
    'sale',
  ]),
  fluent3D('shopping-bags', '3D Shopping Bags', 'Shopping bags', 'shopping_bags', 'lifestyle', [
    'shop',
    'ecommerce',
    'retail',
    'fashion',
  ]),
  fluent3D('gift', '3D Wrapped Gift', 'Wrapped gift', 'wrapped_gift', 'lifestyle', [
    'present',
    'birthday',
    'promo',
    'box',
  ]),
  fluent3D('party-popper', '3D Party Popper', 'Party popper', 'party_popper', 'lifestyle', [
    'celebration',
    'event',
    'confetti',
    'party',
  ]),
  fluent3D('balloon', '3D Red Balloon', 'Balloon', 'balloon', 'lifestyle', [
    'party',
    'birthday',
    'celebration',
    'float',
  ]),
  fluent3D('soccer-ball', '3D Soccer Ball', 'Soccer ball', 'soccer_ball', 'lifestyle', [
    'football',
    'sport',
    'ball',
    'game',
  ]),
  fluent3D('basketball', '3D Basketball', 'Basketball', 'basketball', 'lifestyle', ['sport', 'ball', 'hoop', 'game']),
  fluent3D('artist-palette', '3D Artist Palette', 'Artist palette', 'artist_palette', 'lifestyle', [
    'design',
    'art',
    'paint',
    'creative',
  ]),
  fluent3D('sunglasses', '3D Sunglasses', 'Sunglasses', 'sunglasses', 'lifestyle', [
    'summer',
    'fashion',
    'cool',
    'beach',
  ]),
  fluent3D('sneaker', '3D Running Shoe', 'Running shoe', 'running_shoe', 'lifestyle', [
    'streetwear',
    'fashion',
    'sport',
    'drop',
  ]),
  fluent3D('airplane', '3D Airplane', 'Airplane', 'airplane', 'lifestyle', ['travel', 'flight', 'vacation', 'trip']),

  // --- FOOD & DRINK ---
  fluent3D('pizza', '3D Pizza Slice', 'Pizza', 'pizza', 'food', ['cheese', 'italian', 'restaurant', 'fastfood']),
  fluent3D('burger', '3D Burger', 'Hamburger', 'hamburger', 'food', ['fastfood', 'restaurant', 'menu', 'grill']),
  fluent3D('fries', '3D French Fries', 'French fries', 'french_fries', 'food', [
    'fastfood',
    'snack',
    'restaurant',
    'chips',
  ]),
  fluent3D('coffee', '3D Hot Coffee', 'Hot beverage', 'hot_beverage', 'food', ['cafe', 'latte', 'espresso', 'drink']),
  fluent3D('ice-cream', '3D Soft Ice Cream', 'Soft ice cream', 'soft_ice_cream', 'food', [
    'dessert',
    'summer',
    'sweet',
    'cone',
  ]),
  fluent3D('donut', '3D Glazed Donut', 'Doughnut', 'doughnut', 'food', ['bakery', 'sweet', 'dessert', 'pink']),
  fluent3D('croissant', '3D Croissant', 'Croissant', 'croissant', 'food', ['bakery', 'pastry', 'french', 'breakfast']),
  fluent3D('strawberry', '3D Strawberry', 'Strawberry', 'strawberry', 'food', ['fruit', 'berry', 'fresh', 'red']),
  fluent3D('cheese', '3D Cheese Wedge', 'Cheese wedge', 'cheese_wedge', 'food', ['dairy', 'yellow', 'snack', 'food']),
  fluent3D('cupcake', '3D Cupcake', 'Cupcake', 'cupcake', 'food', ['bakery', 'cake', 'birthday', 'sweet']),
  fluent3D('cocktail', '3D Tropical Drink', 'Tropical drink', 'tropical_drink', 'food', [
    'summer',
    'bar',
    'party',
    'juice',
  ]),
  fluent3D('watermelon', '3D Watermelon', 'Watermelon', 'watermelon', 'food', ['fruit', 'summer', 'fresh', 'slice']),

  // --- TECH & MEDIA ---
  fluent3D('camera', '3D Studio Camera', 'Camera', 'camera', 'tech', ['photo', 'photography', 'lens', 'media']),
  fluent3D('laptop', '3D Laptop', 'Laptop', 'laptop', 'tech', ['computer', 'work', 'saas', 'macbook']),
  fluent3D('headphones', '3D Headphones', 'Headphone', 'headphone', 'tech', ['music', 'audio', 'podcast', 'dj']),
  fluent3D('microphone', '3D Studio Mic', 'Studio microphone', 'studio_microphone', 'tech', [
    'podcast',
    'music',
    'concert',
    'voice',
  ]),
  fluent3D('clapper', '3D Clapper Board', 'Clapper board', 'clapper_board', 'tech', [
    'film',
    'cinema',
    'video',
    'movie',
  ]),
  fluent3D('video-game', '3D Game Controller', 'Video game', 'video_game', 'tech', [
    'gaming',
    'esports',
    'console',
    'play',
  ]),
  fluent3D('light-bulb', '3D Light Bulb', 'Light bulb', 'light_bulb', 'tech', [
    'idea',
    'innovation',
    'creative',
    'glow',
  ]),
  fluent3D('mobile-phone', '3D Smartphone', 'Mobile phone', 'mobile_phone', 'tech', [
    'app',
    'iphone',
    'social',
    'screen',
  ]),
  fluent3D('watch', '3D Wristwatch', 'Watch', 'watch', 'tech', ['time', 'luxury', 'fashion', 'clock']),
  fluent3D('bell', '3D Notification Bell', 'Bell', 'bell', 'tech', ['alert', 'subscribe', 'gold', 'ring']),
  fluent3D('alarm-clock', '3D Alarm Clock', 'Alarm clock', 'alarm_clock', 'tech', [
    'time',
    'deadline',
    'flash sale',
    'timer',
  ]),
  fluent3D('compass', '3D Compass', 'Compass', 'compass', 'tech', ['explore', 'travel', 'direction', 'navigation']),

  // --- AWARDS, FINANCE & SYMBOLS ---
  fluent3D('trophy', '3D Gold Trophy', 'Trophy', 'trophy', 'awards', ['winner', 'award', 'champion', 'gold']),
  fluent3D('crown', '3D Royal Crown', 'Crown', 'crown', 'awards', ['king', 'queen', 'vip', 'luxury', 'gold']),
  fluent3D('gem-stone', '3D Diamond Gem', 'Gem stone', 'gem_stone', 'awards', ['diamond', 'luxury', 'crystal', 'blue']),
  fluent3D('fire', '3D Flame', 'Fire', 'fire', 'awards', ['hot', 'trending', 'drop', 'lit']),
  fluent3D('sparkles', '3D Sparkles', 'Sparkles', 'sparkles', 'awards', ['magic', 'ai', 'stars', 'gold']),
  fluent3D('high-voltage', '3D Lightning Bolt', 'High voltage', 'high_voltage', 'awards', [
    'energy',
    'fast',
    'flash',
    'electric',
  ]),
  fluent3D('star', '3D Puffy Star', 'Star', 'star', 'awards', ['rating', 'gold', 'favorite', 'badge']),
  fluent3D('money-bag', '3D Money Bag', 'Money bag', 'money_bag', 'awards', ['finance', 'cash', 'profit', 'business']),
  fluent3D('credit-card', '3D Credit Card', 'Credit card', 'credit_card', 'awards', [
    'payment',
    'fintech',
    'shop',
    'bank',
  ]),
  fluent3D('heart', '3D Glossy Heart', 'Red heart', 'red_heart', 'awards', ['love', 'like', 'social', 'valentine']),
  fluent3D('target', '3D Bullseye Target', 'Bullseye', 'bullseye', 'awards', ['goal', 'marketing', 'focus', 'dart']),
  fluent3D('shield', '3D Security Shield', 'Shield', 'shield', 'awards', ['safe', 'verified', 'trust', 'badge']),

  // --- NATURE & ATMOSPHERE ---
  fluent3D('palm-tree', '3D Palm Tree', 'Palm tree', 'palm_tree', 'nature', [
    'tropical',
    'beach',
    'summer',
    'vacation',
  ]),
  fluent3D('sun', '3D Radiant Sun', 'Sun', 'sun', 'nature', ['summer', 'bright', 'warm', 'weather']),
  fluent3D('rainbow', '3D Rainbow', 'Rainbow', 'rainbow', 'nature', ['colorful', 'pride', 'sky', 'pastel']),
  fluent3D('butterfly', '3D Blue Butterfly', 'Butterfly', 'butterfly', 'nature', [
    'y2k',
    'aesthetic',
    'wings',
    'nature',
  ]),
  fluent3D('globe', '3D Earth Globe', 'Globe with meridians', 'globe_with_meridians', 'nature', [
    'world',
    'global',
    'planet',
    'international',
  ]),
  fluent3D('hibiscus', '3D Hibiscus Flower', 'Hibiscus', 'hibiscus', 'nature', [
    'floral',
    'pink',
    'tropical',
    'summer',
  ]),
  fluent3D('crescent-moon', '3D Crescent Moon', 'Crescent moon', 'crescent_moon', 'nature', [
    'night',
    'sleep',
    'ramadan',
    'sky',
  ]),
  fluent3D('cloud', '3D Soft Cloud', 'Cloud', 'cloud', 'nature', ['sky', 'weather', 'saas', 'soft']),
  fluent3D('fireworks', '3D Fireworks', 'Fireworks', 'fireworks', 'nature', [
    'celebration',
    'new year',
    'party',
    'spark',
  ]),
  fluent3D('ringed-planet', '3D Ringed Planet', 'Ringed planet', 'ringed_planet', 'nature', [
    'space',
    'saturn',
    'cosmic',
    'y2k',
  ]),
  fluent3D('comet', '3D Comet', 'Comet', 'comet', 'nature', ['space', 'meteor', 'fast', 'star']),
  fluent3D('sunflower', '3D Sunflower', 'Sunflower', 'sunflower', 'nature', [
    'flower',
    'summer',
    'yellow',
    'botanical',
  ]),
  fluent3D('rose', '3D Red Rose', 'Rose', 'rose', 'nature', ['flower', 'romance', 'luxury', 'floral']),
  fluent3D('cactus', '3D Desert Cactus', 'Cactus', 'cactus', 'nature', ['plant', 'desert', 'green', 'boho']),
  fluent3D('water-wave', '3D Ocean Wave', 'Water wave', 'water_wave', 'nature', ['ocean', 'surf', 'summer', 'blue']),
  fluent3D('snowflake', '3D Snowflake', 'Snowflake', 'snowflake', 'nature', ['winter', 'cold', 'holiday', 'ice']),

  // --- FASHION & STREETWEAR ---
  fluent3D('t-shirt', '3D Streetwear Tee', 'T-shirt', 't-shirt', 'fashion', ['apparel', 'merch', 'clothing', 'drop']),
  fluent3D('jeans', '3D Denim Jeans', 'Jeans', 'jeans', 'fashion', ['apparel', 'streetwear', 'denim', 'style']),
  fluent3D('billed-cap', '3D Baseball Cap', 'Billed cap', 'billed_cap', 'fashion', [
    'hat',
    'streetwear',
    'merch',
    'headwear',
  ]),
  fluent3D('backpack', '3D Backpack', 'Backpack', 'backpack', 'fashion', ['bag', 'travel', 'streetwear', 'school']),
  fluent3D('handbag', '3D Luxury Handbag', 'Handbag', 'handbag', 'fashion', ['bag', 'luxury', 'retail', 'boutique']),
  fluent3D('high-heeled-shoe', '3D Stiletto Heel', 'High-heeled shoe', 'high-heeled_shoe', 'fashion', [
    'shoe',
    'editorial',
    'luxury',
    'glam',
  ]),
  fluent3D('lipstick', '3D Red Lipstick', 'Lipstick', 'lipstick', 'fashion', ['beauty', 'cosmetics', 'makeup', 'glam']),
  fluent3D('ring', '3D Diamond Ring', 'Ring', 'ring', 'fashion', ['jewelry', 'luxury', 'wedding', 'gold']),
  fluent3D('scarf', '3D Knit Scarf', 'Scarf', 'scarf', 'fashion', ['winter', 'apparel', 'cozy', 'fashion']),
  fluent3D('top-hat', '3D Top Hat', 'Top hat', 'top_hat', 'fashion', ['magic', 'gala', 'formal', 'classic']),
  fluent3D('ribbon', '3D Satin Ribbon', 'Ribbon', 'ribbon', 'fashion', ['bow', 'coquette', 'gift', 'pink']),
  fluent3D('lotion-bottle', '3D Skincare Bottle', 'Lotion bottle', 'lotion_bottle', 'fashion', [
    'beauty',
    'skincare',
    'cosmetics',
    'product',
  ]),

  // --- MUSIC, GAMING & EVENTS ---
  fluent3D('guitar', '3D Electric Guitar', 'Guitar', 'guitar', 'music', ['rock', 'concert', 'festival', 'band']),
  fluent3D('drum', '3D Snare Drum', 'Drum', 'drum', 'music', ['beat', 'concert', 'festival', 'rhythm']),
  fluent3D('saxophone', '3D Gold Saxophone', 'Saxophone', 'saxophone', 'music', ['jazz', 'live', 'concert', 'brass']),
  fluent3D('trumpet', '3D Brass Trumpet', 'Trumpet', 'trumpet', 'music', ['jazz', 'fanfare', 'music', 'horn']),
  fluent3D('violin', '3D Classical Violin', 'Violin', 'violin', 'music', [
    'orchestra',
    'acoustic',
    'strings',
    'concert',
  ]),
  fluent3D('musical-notes', '3D Musical Notes', 'Musical notes', 'musical_notes', 'music', [
    'audio',
    'song',
    'playlist',
    'sound',
  ]),
  fluent3D('mirror-ball', '3D Disco Ball', 'Mirror ball', 'mirror_ball', 'music', [
    'club',
    'nightlife',
    'party',
    'y2k',
  ]),
  fluent3D('ticket', '3D Event Ticket', 'Ticket', 'ticket', 'music', ['pass', 'vip', 'concert', 'admission']),
  fluent3D('admission-tickets', '3D Double Tickets', 'Admission tickets', 'admission_tickets', 'music', [
    'festival',
    'show',
    'cinema',
    'event',
  ]),
  fluent3D('joystick', '3D Arcade Joystick', 'Joystick', 'joystick', 'music', ['retro', 'gaming', 'esports', 'arcade']),
  fluent3D('game-die', '3D Dice', 'Game die', 'game_die', 'music', ['luck', 'casino', 'boardgame', 'play']),
  fluent3D('chess-pawn', '3D Chess Pawn', 'Chess pawn', 'chess_pawn', 'music', [
    'strategy',
    'game',
    'club',
    'editorial',
  ]),

  // --- BUSINESS, FINTECH & SAAS ---
  fluent3D('briefcase', '3D Briefcase', 'Briefcase', 'briefcase', 'business', ['corporate', 'agency', 'work', 'b2b']),
  fluent3D('chart-increasing', '3D Growth Chart', 'Chart increasing', 'chart_increasing', 'business', [
    'analytics',
    'saas',
    'metrics',
    'revenue',
  ]),
  fluent3D('bar-chart', '3D Bar Chart', 'Bar chart', 'bar_chart', 'business', ['data', 'dashboard', 'report', 'kpi']),
  fluent3D('calendar', '3D Calendar', 'Calendar', 'calendar', 'business', ['schedule', 'event', 'launch', 'date']),
  fluent3D('package', '3D Shipping Box', 'Package', 'package', 'business', [
    'delivery',
    'ecommerce',
    'fulfillment',
    'order',
  ]),
  fluent3D('delivery-truck', '3D Delivery Truck', 'Delivery truck', 'delivery_truck', 'business', [
    'shipping',
    'logistics',
    'express',
    'ecommerce',
  ]),
  fluent3D('coin', '3D Gold Coin', 'Coin', 'coin', 'business', ['crypto', 'finance', 'currency', 'reward']),
  fluent3D('money-wings', '3D Flying Cash', 'Money with wings', 'money_with_wings', 'business', [
    'profit',
    'payout',
    'fintech',
    'sale',
  ]),
  fluent3D('locked', '3D Security Padlock', 'Locked', 'locked', 'business', [
    'privacy',
    'cybersecurity',
    'safe',
    'auth',
  ]),
  fluent3D('key', '3D Golden Key', 'Key', 'key', 'business', ['access', 'vip', 'real estate', 'unlock']),
  fluent3D('pushpin', '3D Red Pushpin', 'Pushpin', 'pushpin', 'business', ['pin', 'location', 'note', 'board']),
  fluent3D('file-folder', '3D Studio Folder', 'File folder', 'file_folder', 'business', [
    'files',
    'assets',
    'docs',
    'archive',
  ]),

  // --- EXTRA LIFESTYLE, FOOD & TECH ---
  fluent3D('skateboard', '3D Skateboard', 'Skateboard', 'skateboard', 'lifestyle', [
    'streetwear',
    'skate',
    'urban',
    'youth',
  ]),
  fluent3D('racing-car', '3D Racing Car', 'Racing car', 'racing_car', 'lifestyle', [
    'f1',
    'speed',
    'motorsport',
    'fast',
  ]),
  fluent3D('boxing-glove', '3D Boxing Glove', 'Boxing glove', 'boxing_glove', 'lifestyle', [
    'fitness',
    'gym',
    'fight',
    'sport',
  ]),
  fluent3D('tennis', '3D Tennis Ball', 'Tennis', 'tennis', 'lifestyle', ['sport', 'club', 'court', 'summer']),
  fluent3D('luggage', '3D Travel Luggage', 'Luggage', 'luggage', 'lifestyle', ['vacation', 'hotel', 'flight', 'trip']),
  fluent3D('sushi', '3D Nigiri Sushi', 'Sushi', 'sushi', 'food', ['japanese', 'restaurant', 'menu', 'fresh']),
  fluent3D('taco', '3D Street Taco', 'Taco', 'taco', 'food', ['mexican', 'foodtruck', 'spicy', 'menu']),
  fluent3D('bubble-tea', '3D Bubble Tea', 'Bubble tea', 'bubble_tea', 'food', ['boba', 'cafe', 'drink', 'sweet']),
  fluent3D('popcorn', '3D Cinema Popcorn', 'Popcorn', 'popcorn', 'food', ['movie', 'cinema', 'snack', 'night']),
  fluent3D('avocado', '3D Fresh Avocado', 'Avocado', 'avocado', 'food', ['healthy', 'organic', 'brunch', 'green']),
  fluent3D('birthday-cake', '3D Birthday Cake', 'Birthday cake', 'birthday_cake', 'food', [
    'party',
    'celebration',
    'bakery',
    'event',
  ]),
  fluent3D('desktop-computer', '3D Desktop Display', 'Desktop computer', 'desktop_computer', 'tech', [
    'workspace',
    'monitor',
    'design',
    'mac',
  ]),
  fluent3D('keyboard', '3D Keyboard', 'Keyboard', 'keyboard', 'tech', ['coding', 'tech', 'gaming', 'hardware']),
  fluent3D('gear', '3D Metallic Gear', 'Gear', 'gear', 'tech', ['settings', 'engineering', 'automation', 'system']),
  fluent3D('magnet', '3D Red Magnet', 'Magnet', 'magnet', 'tech', ['lead', 'marketing', 'attract', 'growth']),
  fluent3D('crystal-ball', '3D Crystal Ball', 'Crystal ball', 'crystal_ball', 'awards', [
    'magic',
    'ai',
    'future',
    'mystic',
  ]),
  fluent3D('magic-wand', '3D Magic Wand', 'Magic wand', 'magic_wand', 'awards', ['ai', 'auto', 'sparkle', 'creative']),
  fluent3D('first-medal', '3D 1st Place Medal', '1st place medal', '1st_place_medal', 'awards', [
    'winner',
    'gold',
    'rank',
    'top',
  ]),
];

export function searchFluent3D(query: string, category: Fluent3DCategory = 'all'): Fluent3DAsset[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return FLUENT_3D_CATALOG.filter((item) => category === 'all' || item.category === category);
  }
  const plan = buildElementSearchPlan(q);
  return FLUENT_3D_CATALOG.filter((item) => category === 'all' || item.category === category)
    .map((item) => ({
      item,
      score: scoreElementCandidate({ name: item.name, keywords: item.keywords, packTitle: item.category }, plan),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}

// =========================================================================
// 2. CURATED ICONIFY OPEN-SOURCE VECTOR PACKS (200,000+ SVGs ON DEMAND)
// =========================================================================

export interface IconifyCuratedPack {
  prefix: string;
  name: string;
  description: string;
  sampleIcons: string[];
  accentColor: string;
  isMultiColor?: boolean;
}

export const ICONIFY_CURATED_PACKS: IconifyCuratedPack[] = [
  {
    prefix: 'fluent-color',
    name: 'Fluent Color Glass',
    description: 'Multi-tone glossy gradient studio icons',
    accentColor: '#06b6d4',
    isMultiColor: true,
    sampleIcons: [
      'trophy-24',
      'star-24',
      'heart-24',
      'lightbulb-24',
      'shield-checkmark-24',
      'gift-24',
      'megaphone-loud-24',
      'coin-multiple-24',
    ],
  },
  {
    prefix: 'flat-color-icons',
    name: 'Flat Color Business & SME',
    description: 'Vibrant multi-color commerce, delivery & marketing icons',
    accentColor: '#f59e0b',
    isMultiColor: true,
    sampleIcons: [
      'shop',
      'money-transfer',
      'shipped',
      'calendar',
      'advertising',
      'bullish',
      'approval',
      'graduation-cap',
    ],
  },
  {
    prefix: 'logos',
    name: 'Full-Color Brand & Payment Logos',
    description: 'Official multi-color social & payment marks for flyer footers',
    accentColor: '#22c55e',
    isMultiColor: true,
    sampleIcons: [
      'whatsapp-icon',
      'instagram-icon',
      'tiktok-icon',
      'youtube-icon',
      'spotify-icon',
      'stripe',
      'visa',
      'mastercard',
    ],
  },
  {
    prefix: 'circle-flags',
    name: 'Country & Remittance Flags',
    description: 'Crisp circular flags for travel, FX & international campaigns',
    accentColor: '#10b981',
    isMultiColor: true,
    sampleIcons: ['ng', 'gh', 'ke', 'za', 'gb', 'us', 'ca', 'fr'],
  },
  {
    prefix: 'noto',
    name: 'Full-Color Editorial Objects',
    description: 'Rich multi-color vector food, celebration & lifestyle graphics',
    accentColor: '#fb7185',
    isMultiColor: true,
    sampleIcons: [
      'wrapped-gift',
      'christmas-tree',
      'party-popper',
      'fire',
      'sparkles',
      'trophy',
      'hamburger',
      'clinking-glasses',
    ],
  },
  {
    prefix: 'solar',
    name: 'Solar Bold Duotone',
    description: 'Modern rounded duotone UI & studio icons',
    accentColor: '#a855f7',
    sampleIcons: [
      'star-bold-duotone',
      'fire-bold-duotone',
      'crown-bold-duotone',
      'bolt-bold-duotone',
      'camera-bold-duotone',
      'heart-bold-duotone',
      'rocket-bold-duotone',
      'shop-bold-duotone',
    ],
  },
  {
    prefix: 'ph',
    name: 'Phosphor Duotone',
    description: 'Clean Swiss editorial duotone vector glyphs',
    accentColor: '#38bdf8',
    sampleIcons: [
      'sparkle-duotone',
      'lightning-duotone',
      'globe-duotone',
      'planet-duotone',
      'music-notes-duotone',
      'megaphone-duotone',
      'diamond-duotone',
      'flame-duotone',
    ],
  },
  {
    prefix: 'simple-icons',
    name: 'Monochrome Brand Marks',
    description: 'Crisp single-color SVG social media & app logos',
    accentColor: '#10b981',
    sampleIcons: ['tiktok', 'whatsapp', 'instagram', 'youtube', 'spotify', 'x', 'linkedin', 'figma'],
  },
  {
    prefix: 'tabler',
    name: 'Tabler Editorial Line',
    description: 'Consistent 2px stroke minimalist icons',
    accentColor: '#f59e0b',
    sampleIcons: [
      'sparkles',
      'brand-dribbble',
      'arrow-up-right',
      'badge',
      'certificate',
      'confetti',
      'device-mobile',
      'palette',
    ],
  },
  {
    prefix: 'lucide',
    name: 'Lucide Studio UI',
    description: 'Ultra-crisp 2px product, SaaS & editorial icons',
    accentColor: '#ec4899',
    sampleIcons: ['zap', 'crown', 'sparkles', 'rocket', 'layers', 'compass', 'award', 'flame'],
  },
  {
    prefix: 'mingcute',
    name: 'MingCute Bold Studio',
    description: 'Geometric bold icons for social posts & decks',
    accentColor: '#8b5cf6',
    sampleIcons: [
      'sparkles-fill',
      'lightning-fill',
      'fire-fill',
      'diamond-2-fill',
      'rocket-fill',
      'camera-2-fill',
      'music-2-fill',
      'star-fill',
    ],
  },
  {
    prefix: 'game-icons',
    name: 'Esports & Crest Marks',
    description: 'High-impact emblems for streetwear & posters',
    accentColor: '#ef4444',
    sampleIcons: [
      'crowned-skull',
      'flame',
      'lightning-trio',
      'winged-sword',
      'dragon-head',
      'laurel-crown',
      'cyber-eye',
      'chess-king',
    ],
  },
];

export function buildIconifySvgUrl(prefix: string, iconName: string, color?: string): string {
  const multiColor = [
    'fluent-color',
    'flat-color-icons',
    'circle-flags',
    'flag',
    'logos',
    'noto',
    'twemoji',
    'openmoji',
  ].includes(prefix.toLowerCase());
  const query = color && !multiColor ? `?color=${encodeURIComponent(color)}` : '';
  return `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(iconName)}.svg${query}`;
}

const iconifyBatchCache = new Map<string, Record<string, string>>();
const iconifyInFlight = new Map<string, Promise<Record<string, string>>>();
let iconifyBatchActiveCount = 0;
const iconifyBatchQueue: Array<() => void> = [];

function runWithIconifyConcurrency<T>(task: () => Promise<T>, maxConcurrent = 2): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      iconifyBatchActiveCount++;
      task()
        .then(resolve, reject)
        .finally(() => {
          iconifyBatchActiveCount--;
          const next = iconifyBatchQueue.shift();
          if (next) {
            next();
          }
        });
    };
    if (iconifyBatchActiveCount < maxConcurrent) {
      run();
    } else {
      iconifyBatchQueue.push(run);
    }
  });
}

function readIconifySessionCache(key: string): Record<string, string> | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return null;
    }
    const raw = window.sessionStorage.getItem(`kreathief_iconify_${key}`);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : null;
  } catch {
    return null;
  }
}

function writeIconifySessionCache(key: string, value: Record<string, string>): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return;
    }
    window.sessionStorage.setItem(`kreathief_iconify_${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota or sandboxed iframe SecurityError
  }
}

/**
 * Fetches an entire Iconify pack preview in a SINGLE batched JSON request
 * (`/{prefix}.json?icons=a,b,c`) and returns inline SVG data URLs per icon.
 * Dramatically reduces HTTP requests (~8x fewer) and prevents Iconify CDN 429 rate-limits.
 */
export async function fetchIconifyPackBatch(
  prefix: string,
  iconNames: string[],
  color?: string
): Promise<Record<string, string>> {
  const safeIcons = iconNames.filter(Boolean);
  if (safeIcons.length === 0) {
    return {};
  }
  const cacheKey = `${prefix}:${color || 'multi'}:${safeIcons.join(',')}`;
  const memHit = iconifyBatchCache.get(cacheKey);
  if (memHit) {
    return memHit;
  }
  const sessHit = readIconifySessionCache(cacheKey);
  if (sessHit) {
    iconifyBatchCache.set(cacheKey, sessHit);
    return sessHit;
  }
  const pending = iconifyInFlight.get(cacheKey);
  if (pending) {
    return pending;
  }

  const request = runWithIconifyConcurrency(async () => {
    try {
      const url = `https://api.iconify.design/${encodeURIComponent(prefix)}.json?icons=${safeIcons
        .map((n) => encodeURIComponent(n))
        .join(',')}`;
      const res = await fetch(url);
      if (!res.ok) {
        return {};
      }
      const data = await res.json();
      const iconsObj = data?.icons || {};
      const defaultW = Number(data?.width) || 24;
      const defaultH = Number(data?.height) || 24;
      const result: Record<string, string> = {};

      for (const name of safeIcons) {
        const entry = iconsObj[name];
        if (!entry || typeof entry.body !== 'string') {
          continue;
        }
        const w = Number(entry.width) || defaultW;
        const h = Number(entry.height) || defaultH;
        const body = color ? entry.body.replace(/currentColor/g, color) : entry.body;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
        result[name] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      }
      if (Object.keys(result).length > 0) {
        iconifyBatchCache.set(cacheKey, result);
        writeIconifySessionCache(cacheKey, result);
      }
      return result;
    } catch {
      return {};
    } finally {
      iconifyInFlight.delete(cacheKey);
    }
  });

  iconifyInFlight.set(cacheKey, request);
  return request;
}

export async function searchIconifyPack(
  query: string,
  prefix?: string,
  limit = 24
): Promise<Array<{ id: string; name: string; url: string; prefix: string }>> {
  const q = query.trim();
  if (!q) {
    return [];
  }
  try {
    const params = new URLSearchParams({ query: q, limit: String(limit) });
    if (prefix) {
      params.set('prefix', prefix);
    }
    const res = await fetch(`https://api.iconify.design/search?${params.toString()}`);
    if (!res.ok) {
      return [];
    }
    const data = await res.json();
    const icons: string[] = Array.isArray(data?.icons) ? data.icons : [];
    return icons.map((full) => {
      const [p, name] = full.split(':');
      return {
        id: `icf-${full}`,
        name: name ? name.replace(/-/g, ' ') : full,
        prefix: p || prefix || 'lucide',
        url: buildIconifySvgUrl(p || 'lucide', name || full, '#ffffff'),
      };
    });
  } catch {
    return [];
  }
}

// =========================================================================
// 3. PARAMETRIC EDITABLE PROMO BADGE & STAMP GENERATOR
// =========================================================================

export type PromoBadgeShape =
  | 'starburst'
  | 'pill'
  | 'stamp'
  | 'comic'
  | 'ribbon'
  | 'acid-tag'
  | 'ticket'
  | 'shield'
  | 'diagonal-banner'
  | 'neon-frame';

export interface PromoBadgePalette {
  id: string;
  label: string;
  bg: string;
  fg: string;
  stroke: string;
}

export const PROMO_BADGE_PALETTES: PromoBadgePalette[] = [
  { id: 'crimson', label: 'Sale Red', bg: '#f43f5e', fg: '#ffffff', stroke: '#ffffff' },
  { id: 'acid', label: 'Acid Lime', bg: '#c4f135', fg: '#09090b', stroke: '#09090b' },
  { id: 'purple', label: 'Cyber Violet', bg: '#7c3aed', fg: '#ffffff', stroke: '#c4b5fd' },
  { id: 'gold', label: 'Luxury Gold', bg: '#facc15', fg: '#18181b', stroke: '#fef08a' },
  { id: 'cobalt', label: 'Electric Blue', bg: '#2563eb', fg: '#ffffff', stroke: '#93c5fd' },
  { id: 'obsidian', label: 'Editorial Dark', bg: '#09090b', fg: '#ffffff', stroke: '#e4e4e7' },
  { id: 'chrome', label: 'Liquid Chrome', bg: '#e4e4e7', fg: '#09090b', stroke: '#71717a' },
  { id: 'sunset', label: 'Sunset Coral', bg: '#fb7185', fg: '#18181b', stroke: '#fef08a' },
  { id: 'emerald', label: 'Mint Drop', bg: '#10b981', fg: '#022c22', stroke: '#a7f3d0' },
  { id: 'ivory', label: 'Swiss Ivory', bg: '#f5f1e8', fg: '#111111', stroke: '#111111' },
];

export const PROMO_BADGE_SHAPES: Array<{ id: PromoBadgeShape; label: string }> = [
  { id: 'starburst', label: 'Starburst' },
  { id: 'pill', label: 'Pill Tag' },
  { id: 'stamp', label: 'Round Seal' },
  { id: 'comic', label: 'Comic Cloud' },
  { id: 'ribbon', label: 'Ribbon' },
  { id: 'acid-tag', label: 'Acid Box' },
  { id: 'ticket', label: 'Event Ticket' },
  { id: 'shield', label: 'Crest Shield' },
  { id: 'diagonal-banner', label: 'Slash Tag' },
  { id: 'neon-frame', label: 'Cyber Frame' },
];

/**
 * Generates an infinitely scalable, editable promo badge SVG with any custom text.
 */
export function buildEditablePromoBadgeSvg(
  rawText: string,
  shape: PromoBadgeShape,
  palette: PromoBadgePalette
): string {
  const safeText = (rawText.trim() || '50% OFF')
    .slice(0, 18)
    .toUpperCase()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const fontSize = safeText.length <= 5 ? 24 : safeText.length <= 9 ? 18 : safeText.length <= 13 ? 14 : 11;

  switch (shape) {
    case 'pill':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 80">
        <rect x="8" y="10" width="184" height="60" rx="30" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="4"/>
        <text x="100" y="48" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize + 2}" fill="${palette.fg}" letter-spacing="1">${safeText}</text>
      </svg>`;

    case 'stamp':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r="62" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="4"/>
        <circle cx="70" cy="70" r="53" fill="none" stroke="${palette.stroke}" stroke-width="2" stroke-dasharray="5 4"/>
        <text x="70" y="77" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize}" fill="${palette.fg}">${safeText}</text>
      </svg>`;

    case 'comic':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 120">
        <path d="M26 84 C10 78 10 52 28 46 C26 24 52 14 72 26 C92 10 126 16 132 36 C158 34 170 58 154 78 C164 98 136 110 116 98 C98 112 68 110 56 96 C38 106 20 98 26 84 Z" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="4" stroke-linejoin="round"/>
        <text x="90" y="68" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize + 1}" fill="${palette.fg}">${safeText}</text>
      </svg>`;

    case 'ribbon':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 80">
        <polygon points="8,16 212,16 196,40 212,64 8,64 24,40" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <text x="110" y="47" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize}" fill="${palette.fg}" letter-spacing="1.5">${safeText}</text>
      </svg>`;

    case 'acid-tag':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 84">
        <rect x="14" y="16" width="176" height="58" rx="4" fill="#09090b"/>
        <rect x="8" y="10" width="176" height="58" rx="4" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="3.5"/>
        <text x="96" y="46" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize}" fill="${palette.fg}" letter-spacing="1">${safeText}</text>
      </svg>`;

    case 'ticket':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 88">
        <path d="M12 12 H208 V32 A12 12 0 0 0 208 56 V76 H12 V56 A12 12 0 0 0 12 32 Z" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <line x1="34" y1="18" x2="34" y2="70" stroke="${palette.stroke}" stroke-width="2" stroke-dasharray="4 4" opacity="0.65"/>
        <line x1="186" y1="18" x2="186" y2="70" stroke="${palette.stroke}" stroke-width="2" stroke-dasharray="4 4" opacity="0.65"/>
        <text x="110" y="51" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize}" fill="${palette.fg}" letter-spacing="1.2">${safeText}</text>
      </svg>`;

    case 'shield':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 160">
        <path d="M75 10 L136 30 V78 C136 116 108 140 75 152 C42 140 14 116 14 78 V30 Z" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M75 20 L126 37 V77 C126 109 102 130 75 140 C48 130 24 109 24 77 V37 Z" fill="none" stroke="${palette.stroke}" stroke-width="1.8" opacity="0.65"/>
        <text x="75" y="84" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${Math.max(10, fontSize - 2)}" fill="${palette.fg}" letter-spacing="0.8">${safeText}</text>
      </svg>`;

    case 'diagonal-banner':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 90">
        <polygon points="24,14 214,14 196,76 6,76" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <text x="110" y="52" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize}" fill="${palette.fg}" letter-spacing="1.4">${safeText}</text>
      </svg>`;

    case 'neon-frame':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 216 88">
        <rect x="8" y="8" width="200" height="72" rx="12" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="3.5"/>
        <rect x="16" y="16" width="184" height="56" rx="7" fill="none" stroke="${palette.stroke}" stroke-width="1.6" stroke-dasharray="10 4" opacity="0.8"/>
        <text x="108" y="51" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize}" fill="${palette.fg}" letter-spacing="1.5">${safeText}</text>
      </svg>`;

    case 'starburst':
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
        <polygon points="70,6 82,28 106,16 106,42 132,42 118,64 134,82 110,92 118,118 92,112 78,134 62,112 36,120 42,94 16,86 34,66 18,44 44,42 46,16 64,28" fill="${palette.bg}" stroke="${palette.stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <text x="70" y="77" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fontSize}" fill="${palette.fg}">${safeText}</text>
      </svg>`;
  }
}
