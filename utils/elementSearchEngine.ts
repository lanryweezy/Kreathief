/**
 * Typo-Tolerant + Semantic-Relation Search Engine for Kreathief Elements & Studio Assets.
 *
 * Capabilities:
 * 1. Spelling correction using Damerau-Levenshtein + phonetic matching against the live catalog vocabulary
 *    (e.g. "elefant" -> "elephant", "chare" -> "chair", "holografic" -> "holographic", "baddis" -> "baddie").
 * 2. Conceptual & domain relation graph (multi-word phrases + single terms) so searching
 *    "living room" surfaces sofas, chairs, lamps, rugs & mirrors; "jungle" surfaces lions, tigers,
 *    elephants & gorillas; "girl" surfaces Gen-Z baddies; "guy" surfaces boys & menswear; etc.
 * 3. Relevance-ranked scoring across exact matches, typo matches, semantic relations, and pack-level context.
 */

import { getDamerauLevenshteinDistance, isTypoMatch, maxAllowedTypoDistance, phoneticKey, stemWord } from './search';

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'by',
  'for',
  'from',
  'in',
  'into',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);

/**
 * Curated concept clusters and directional/bidirectional semantic relations across Kreathief's
 * 71+ studio asset packs, vector graphics, shapes, frames, and commercial design niches.
 */
const CONCEPT_GROUPS: Array<{ triggers: string[]; related: string[] }> = [
  // 1. Wild Mammals, Big Cats & Safari
  {
    triggers: [
      'jungle',
      'safari',
      'wild',
      'wildlife',
      'zoo',
      'savanna',
      'savannah',
      'predator',
      'beast',
      'mammal',
      'animal',
    ],
    related: [
      'lion',
      'tiger',
      'panther',
      'leopard',
      'cheetah',
      'jaguar',
      'elephant',
      'rhino',
      'giraffe',
      'zebra',
      'gorilla',
      'wolf',
      'fox',
      'bear',
      'panda',
      'stallion',
      'deer',
      'stag',
      'moose',
      'bison',
      'kangaroo',
      'koala',
      'capybara',
      'hyena',
      'lynx',
      'wildlife',
    ],
  },
  {
    triggers: ['big cat', 'big cats', 'feline', 'wildcat', 'cat'],
    related: [
      'lion',
      'tiger',
      'panther',
      'leopard',
      'cheetah',
      'jaguar',
      'lynx',
      'cougar',
      'sphynx',
      'persian-cat',
      'cat',
    ],
  },
  {
    triggers: ['pet', 'pets', 'puppy', 'dog', 'dogs', 'hound', 'canine'],
    related: ['doberman', 'husky', 'frenchie', 'french-bulldog', 'afghan-hound', 'dog', 'wolf', 'fox', 'cat', 'fish'],
  },
  {
    triggers: ['kitten', 'kitty', 'meow'],
    related: ['cat', 'sphynx', 'persian-cat', 'lion', 'tiger', 'panther'],
  },
  {
    triggers: ['horse', 'horses', 'pony', 'equine', 'ranch', 'western', 'cowboy'],
    related: ['stallion', 'friesian', 'arabian', 'horse', 'bison', 'highland-cow', 'bull', 'deer', 'stag'],
  },
  {
    triggers: ['forest', 'woodland', 'nature', 'outdoor', 'camping', 'mountain'],
    related: [
      'wolf',
      'fox',
      'bear',
      'grizzly',
      'deer',
      'stag',
      'moose',
      'lynx',
      'owl',
      'eagle',
      'hedgehog',
      'raccoon',
      'plant',
      'tree',
      'leaf',
    ],
  },
  {
    triggers: ['arctic', 'snow', 'ice', 'winter', 'cold', 'frozen', 'polar'],
    related: [
      'polar-bear',
      'white-wolf',
      'snow-leopard',
      'husky',
      'seal',
      'penguin',
      'winter',
      'snowflake',
      'christmas',
      'cabin',
    ],
  },

  // 2. Ocean, Fish & Marine Life
  {
    triggers: [
      'ocean',
      'sea',
      'marine',
      'underwater',
      'aquarium',
      'reef',
      'coral',
      'beach',
      'seafood',
      'sushi',
      'water',
      'swim',
    ],
    related: [
      'fish',
      'shark',
      'ray',
      'orca',
      'whale',
      'dolphin',
      'seal',
      'reef',
      'tropical',
      'aquarium',
      'marine',
      'ocean',
    ],
  },

  // 3. Birds & Flight
  {
    triggers: [
      'bird',
      'birds',
      'fly',
      'flying',
      'sky',
      'feather',
      'feathers',
      'wing',
      'wings',
      'raptor',
      'parrot',
      'avian',
    ],
    related: [
      'bird',
      'eagle',
      'owl',
      'hawk',
      'falcon',
      'flamingo',
      'toucan',
      'macaw',
      'peacock',
      'swan',
      'hummingbird',
      'dove',
      'wings',
      'butterfly',
    ],
  },

  // 4. Designer Furniture, Interiors & Real Estate
  {
    triggers: [
      'living room',
      'bedroom',
      'home',
      'house',
      'apartment',
      'interior',
      'interiors',
      'room',
      'decor',
      'decoration',
      'airbnb',
      'furniture',
      'furnishings',
      'cozy',
      'real estate',
      'architecture',
    ],
    related: [
      'sofa',
      'chair',
      'table',
      'lamp',
      'chandelier',
      'mirror',
      'vase',
      'credenza',
      'bookshelf',
      'rug',
      'olive-tree',
      'fiddle-leaf',
      'desk',
      'bench',
      'ottoman',
      'boucle',
      'travertine',
      'walnut',
      'marble',
      'interior',
      'furniture',
      'decor',
    ],
  },
  {
    triggers: ['seat', 'seating', 'couch', 'lounge', 'armchair', 'stool'],
    related: ['chair', 'sofa', 'togo', 'wassily', 'daybed', 'bench', 'ottoman', 'rattan', 'butterfly', 'chaise'],
  },
  {
    triggers: ['light', 'lighting', 'lights', 'glow', 'lantern', 'bulb', 'fixture'],
    related: [
      'lamp',
      'chandelier',
      'sconce',
      'pendant',
      'murano',
      'akari',
      'floor-lamp',
      'candle',
      'fireplace',
      'neon',
    ],
  },
  {
    triggers: ['kitchen', 'barista', 'coffee bar', 'dining', 'tableware', 'appliance'],
    related: [
      'espresso',
      'kettle',
      'carafe',
      'mortar',
      'dining-table',
      'bar-cart',
      'coffee',
      'matcha',
      'croissant',
      'bowl',
    ],
  },
  {
    triggers: ['bath', 'bathroom', 'spa', 'resort', 'relax', 'wellness', 'hotel'],
    related: [
      'bathtub',
      'sink',
      'tray',
      'apothecary',
      'candle',
      'fireplace',
      'travertine',
      'marble',
      'serum',
      'towel',
      'plant',
    ],
  },
  {
    triggers: ['office', 'workspace', 'study', 'work from home', 'wfh'],
    related: ['desk', 'chair', 'lamp', 'bookshelf', 'clock', 'books', 'laptop', 'monitor', 'coffee'],
  },
  {
    triggers: ['plant', 'plants', 'botanical', 'garden', 'greenery', 'flower', 'floral'],
    related: [
      'olive-tree',
      'fiddle-leaf',
      'plant',
      'flower',
      'rose',
      'lotus',
      'daisy',
      'leaf',
      'botanical',
      'vase',
      'planter',
    ],
  },

  // 5. Gen-Z Fashion, People, Models, Baddies & Boys
  {
    triggers: [
      'girl',
      'girls',
      'woman',
      'women',
      'female',
      'lady',
      'ladies',
      'baddie',
      'baddies',
      'chick',
      'queen',
      'she',
      'her',
    ],
    related: [
      'baddie',
      'woman',
      'fashion',
      'model',
      'editorial',
      'braids',
      'afro',
      'satin',
      'beauty',
      'handbag',
      'heels',
      'jewelry',
    ],
  },
  {
    triggers: ['guy', 'guys', 'boy', 'boys', 'man', 'men', 'male', 'dude', 'bro', 'king', 'menswear', 'he', 'him'],
    related: [
      'boy',
      'man',
      'menswear',
      'streetwear',
      'hoodie',
      'trench',
      'suit',
      'bomber',
      'varsity',
      'overcoat',
      'sneaker',
      'model',
    ],
  },
  {
    triggers: ['person', 'people', 'human', 'portrait', 'model', 'models', 'character', 'avatar', 'influencer'],
    related: ['baddie', 'boy', 'woman', 'man', 'model', 'portrait', 'character', 'mascot', 'dancer', 'hand'],
  },
  {
    triggers: [
      'fashion',
      'outfit',
      'drip',
      'clothing',
      'clothes',
      'apparel',
      'lookbook',
      'runway',
      'streetwear',
      'hypebeast',
      'merch',
    ],
    related: [
      'streetwear',
      '450gsm',
      'hoodie',
      'sneaker',
      'jacket',
      'blazer',
      'trench',
      'puffer',
      'cargo',
      'sunglasses',
      'visor',
      'backpack',
      'hat',
      'baddie',
      'boy',
      'fashion',
    ],
  },
  {
    triggers: ['shoes', 'shoe', 'kicks', 'footwear', 'boots', 'trainers'],
    related: ['sneaker', 'platform', 'shoe', 'boots', 'basketball', 'streetwear'],
  },
  {
    triggers: ['accessories', 'jewelry', 'jewellery', 'bling', 'shades', 'glasses', 'eyewear', 'bag', 'purse'],
    related: [
      'sunglasses',
      'visor',
      'choker',
      'earrings',
      'hoops',
      'backpack',
      'charm',
      'chain',
      'diamond',
      'crown',
      'crystal',
      'watch',
    ],
  },

  // 6. Y2K, Liquid Chrome & Cyber-Sigilism
  {
    triggers: [
      'y2k',
      '2000s',
      '90s',
      'retro',
      'nostalgia',
      'nostalgic',
      'cyber',
      'futuristic',
      'sci-fi',
      'scifi',
      'vaporwave',
      'frutiger',
      'aero',
    ],
    related: [
      'y2k',
      'holographic',
      'iridescent',
      'chrome',
      'liquid-chrome',
      'dichroic',
      'flip-phone',
      'cd',
      'cassette',
      'walkman',
      'boombox',
      'crt',
      'floppy',
      'cursor',
      'saturn',
      'alien',
      'butterfly',
      'tamagotchi',
      'lava-lamp',
      'dolphin',
      'visor',
      'orb',
      'starburst',
    ],
  },
  {
    triggers: [
      'chrome',
      'metallic',
      'metal',
      'silver',
      'mercury',
      'liquid',
      'shiny',
      'mirror',
      'sigil',
      'cybersigil',
      'cybersigilism',
      'tribal',
      'gothic',
      'edgy',
      'punk',
      'grunge',
    ],
    related: [
      'chrome',
      'liquid-chrome',
      'silver',
      'mercury',
      'cybersigilism',
      'tribal',
      'spiked',
      'flame',
      'lightning',
      'skull',
      'dagger',
      'barbed',
      'chain',
      'star',
      'eye',
      'rose',
      'wings',
      'frame',
    ],
  },

  // 7. Beauty, Skincare & Luxury
  {
    triggers: [
      'beauty',
      'skincare',
      'skin',
      'cosmetics',
      'makeup',
      'glow',
      'serum',
      'perfume',
      'fragrance',
      'scent',
      'salon',
      'luxe',
      'luxury',
      'expensive',
      'royal',
      'vip',
    ],
    related: [
      'serum',
      'dropper',
      'perfume',
      'flacon',
      'beauty',
      'skincare',
      'crystal',
      'gold',
      'marble',
      'travertine',
      'crown',
      'champagne',
      'diamond',
      'satin',
      'apothecary',
    ],
  },

  // 8. Food, Cafe, Drink & QSR
  {
    triggers: [
      'food',
      'eat',
      'meal',
      'hungry',
      'snack',
      'fast food',
      'qsr',
      'restaurant',
      'menu',
      'diner',
      'lunch',
      'dinner',
      'breakfast',
      'brunch',
    ],
    related: [
      'burger',
      'pizza',
      'fries',
      'croissant',
      'matcha',
      'coffee',
      'espresso',
      'cake',
      'bakery',
      'food',
      'drink',
      'cola',
    ],
  },
  {
    triggers: ['cafe', 'coffee', 'tea', 'boba', 'latte', 'bakery', 'pastry', 'sweet', 'dessert', 'candy'],
    related: ['matcha', 'coffee', 'espresso', 'kettle', 'croissant', 'cake', 'donut', 'gummy-bear', 'bakery', 'cafe'],
  },
  {
    triggers: ['drink', 'drinks', 'beverage', 'soda', 'alcohol', 'cocktail', 'bar', 'party drink'],
    related: ['cola', 'energy', 'can', 'champagne', 'wine', 'carafe', 'matcha', 'coffee', 'bar-cart'],
  },

  // 9. Music, Nightlife, Club & Afrobeats
  {
    triggers: [
      'music',
      'audio',
      'sound',
      'song',
      'beat',
      'album',
      'cover',
      'dj',
      'club',
      'nightlife',
      'party',
      'rave',
      'concert',
      'festival',
      'afrobeats',
      'amapiano',
      'hiphop',
      'rap',
      'band',
    ],
    related: [
      'headphones',
      'vinyl',
      'record',
      'boombox',
      'cassette',
      'cd',
      'disco',
      'talking-drum',
      'drum',
      'whistle',
      'dancer',
      'microphone',
      'speaker',
      'music',
      'afrobeats',
      'nightlife',
    ],
  },

  // 10. Lagos, Nigeria & African Culture
  {
    triggers: [
      'lagos',
      'nigeria',
      'naija',
      'eko',
      'africa',
      'african',
      'owambe',
      'alte',
      'detty december',
      'lekki',
      'abuja',
      'afro',
    ],
    related: [
      'lagos',
      'danfo',
      'alte',
      'afrobeats',
      'talking-drum',
      'owambe',
      'wedding',
      'braids',
      'afro',
      'lion',
      'elephant',
      'leopard',
      'giraffe',
      'zebra',
      'africa',
    ],
  },

  // 11. Money, Business, Fintech, Crypto & E-Commerce
  {
    triggers: [
      'money',
      'cash',
      'wealth',
      'rich',
      'bank',
      'banking',
      'finance',
      'fintech',
      'payment',
      'pay',
      'wallet',
      'card',
      'naira',
      'dollar',
    ],
    related: [
      'fintech',
      'gold-card',
      'card',
      'coin',
      'money',
      'bank',
      'phone',
      'crypto',
      'diamond',
      'trophy',
      'luxury',
    ],
  },
  {
    triggers: ['crypto', 'web3', 'bitcoin', 'btc', 'eth', 'nft', 'blockchain', 'token'],
    related: ['crypto', 'web3', 'coin', 'globe', 'orb', 'holographic', 'chrome', 'fintech'],
  },
  {
    triggers: [
      'business',
      'corporate',
      'agency',
      'startup',
      'brand',
      'marketing',
      'ad',
      'ads',
      'ecommerce',
      'shop',
      'store',
      'retail',
      'product',
      'packaging',
    ],
    related: [
      'podium',
      'pedestal',
      'packaging',
      'box',
      'bottle',
      'can',
      'badge',
      'starburst',
      'seal',
      'promo',
      'sale',
      'tag',
      'chart',
      'corporate',
      'trophy',
    ],
  },
  {
    triggers: [
      'sale',
      'discount',
      'offer',
      'promo',
      'deal',
      'flash',
      'black friday',
      'price',
      'sticker',
      'stamp',
      'label',
    ],
    related: ['sale', 'promo', 'badge', 'starburst', 'seal', 'sticker', 'stamp', 'ribbon', 'tag', 'fire', 'lightning'],
  },

  // 12. Faith, Church, Weddings & Holidays
  {
    triggers: [
      'church',
      'faith',
      'gospel',
      'christian',
      'worship',
      'prayer',
      'harvest',
      'sunday',
      'pastor',
      'ministry',
    ],
    related: ['church', 'faith', 'gospel', 'cross', 'bible', 'dove', 'angel', 'halo', 'wings', 'choir'],
  },
  {
    triggers: ['wedding', 'marriage', 'bride', 'groom', 'engagement', 'love', 'valentine', 'romance', 'romantic'],
    related: ['wedding', 'owambe', 'heart', 'rose', 'ring', 'champagne', 'cake', 'flower', 'bow', 'satin'],
  },
  {
    triggers: [
      'christmas',
      'xmas',
      'holiday',
      'holidays',
      'festive',
      'santa',
      'gift',
      'present',
      'new year',
      'celebration',
      'birthday',
    ],
    related: [
      'christmas',
      'ornament',
      'santa',
      'gift',
      'winter',
      'champagne',
      'fireworks',
      'gala',
      'party',
      'cake',
      'ribbon',
      'star',
    ],
  },

  // 13. Tech, AI, Gaming & Sports
  {
    triggers: [
      'tech',
      'technology',
      'ai',
      'robot',
      'software',
      'app',
      'code',
      'developer',
      'computer',
      'phone',
      'mobile',
      'device',
      'camera',
      'photo',
    ],
    related: [
      'phone',
      'flip-phone',
      'monitor',
      'crt',
      'floppy',
      'cursor',
      'camcorder',
      'camera',
      'robot',
      'ai',
      'gaming',
      'console',
      'headphones',
    ],
  },
  {
    triggers: ['game', 'gaming', 'gamer', 'esports', 'arcade', 'play'],
    related: ['gaming', 'console', 'handheld', 'controller', 'mascot', 'neon', 'cyber', 'headphones', 'energy'],
  },
  {
    triggers: [
      'sport',
      'sports',
      'gym',
      'fitness',
      'workout',
      'athlete',
      'champion',
      'winner',
      'football',
      'soccer',
      'basketball',
      'boxing',
      'fight',
      'skate',
    ],
    related: [
      'basketball',
      'football',
      'trophy',
      'sneaker',
      'skateboard',
      'gloves',
      'sports',
      'energy',
      'cheetah',
      'lion',
    ],
  },
  {
    triggers: [
      'car',
      'cars',
      'auto',
      'automotive',
      'supercar',
      'vehicle',
      'drive',
      'racing',
      'delivery',
      'shipping',
      'logistics',
    ],
    related: ['car', 'supercar', 'truck', 'van', 'automotive', 'moto-jacket', 'danfo', 'lightning', 'flame'],
  },
  {
    triggers: [
      'doctor',
      'hospital',
      'medical',
      'health',
      'healthcare',
      'clinic',
      'dental',
      'dentist',
      'pharmacy',
      'medicine',
    ],
    related: ['medical', 'healthcare', 'dental', 'heart', 'pill', 'bottle', 'clean'],
  },

  // 14. Geometry, Shapes, Arrows, Frames & UI
  {
    triggers: [
      'shape',
      'shapes',
      'geometry',
      'geometric',
      'box',
      'square',
      'round',
      'circle',
      'oval',
      'line',
      'divider',
      'arrow',
      'pointer',
      'frame',
      'border',
      'collage',
      'bubble',
      'chat',
      'message',
    ],
    related: [
      'rectangle',
      'circle',
      'triangle',
      'star',
      'polygon',
      'blob',
      'frame',
      'border',
      'arrow',
      'cursor',
      'speech-bubble',
      'pill',
      'ring',
      'halo',
      'sparkle',
    ],
  },
  // 15. Mesh Gradients, Textures, Grids, Print Marks & UI Wireframes (Non-NB3 Vector Systems)
  {
    triggers: [
      'background',
      'backgrounds',
      'wallpaper',
      'backdrop',
      'gradient',
      'gradients',
      'mesh',
      'aura',
      'blur',
      'glow',
    ],
    related: [
      'gradient',
      'mesh',
      'aura',
      'aurora',
      'magma',
      'obsidian',
      'cobalt',
      'amber',
      'linen',
      'opal',
      'background',
      'overlay',
    ],
  },
  {
    triggers: [
      'texture',
      'textures',
      'grain',
      'noise',
      'paper',
      'fabric',
      'pattern',
      'patterns',
      'halftone',
      'risograph',
      'scrapbook',
      'tape',
      'lace',
      'ankara',
      'adire',
      'terrazzo',
    ],
    related: [
      'grain',
      'film',
      'halftone',
      'paper',
      'torn',
      'tape',
      'lace',
      'checkerboard',
      'ankara',
      'adire',
      'linen',
      'crt',
      'terrazzo',
      'texture',
      'pattern',
    ],
  },
  {
    triggers: [
      'grid',
      'grids',
      'swiss',
      'layout',
      'blueprint',
      'wireframe',
      'guide',
      'crop',
      'print',
      'cmyk',
      'barcode',
      'filmstrip',
    ],
    related: [
      'grid',
      'swiss',
      'crop',
      'cmyk',
      'brackets',
      'film',
      'perspective',
      'divider',
      'barcode',
      'compass',
      'bento',
      'golden',
      '300dpi',
    ],
  },
  {
    triggers: [
      'ui',
      'ux',
      'mockup',
      'website',
      'browser',
      'saas',
      'social',
      'tweet',
      'instagram',
      'notification',
      'countdown',
      'timer',
      'comparison',
      'before after',
      'widget',
      'player',
    ],
    related: [
      'browser',
      'macos',
      'chat',
      'imessage',
      'player',
      'kpi',
      'sparkline',
      'notification',
      'tweet',
      'countdown',
      'before',
      'after',
      'cursor',
      'iphone',
      'glass',
      'instagram',
    ],
  },
  // 16. Handmade & Analog Craft, Scrapbook, Zines, Tape, Wax Seals & Risograph
  {
    triggers: [
      'handmade',
      'analog',
      'craft',
      'scrapbook',
      'zine',
      'diy',
      'stationery',
      'corkboard',
      'moodboard',
      'journal',
      'anti-slop',
    ],
    related: [
      'masking-tape',
      'washi-tape',
      'scotch-tape',
      'kraft-tape',
      'gaffer-tape',
      'tape',
      'torn-paper',
      'notebook',
      'memo',
      'graph-paper',
      'receipt',
      'newsprint',
      'index-card',
      'polaroid',
      '35mm',
      'film-strip',
      'wax-seal',
      'rubber-stamp',
      'postmark',
      'pushpin',
      'thumbtack',
      'binder-clip',
      'paperclip',
      'clothespin',
      'safety-pin',
      'twine',
      'ransom-letter',
      'riso',
      'risograph',
      'doodle',
      'hand-drawn',
      'collage',
    ],
  },
  {
    triggers: ['wax', 'wax seal', 'envelope', 'letter', 'invitation', 'wedding', 'mail', 'postage', 'stamp'],
    related: ['wax-seal', 'seal', 'rubber-stamp', 'postmark', 'postage-stamp', 'shipping-tag', 'twine', 'paper'],
  },
  {
    triggers: ['pin', 'clip', 'tack', 'fastener', 'attach', 'hang', 'board'],
    related: [
      'pushpin',
      'thumbtack',
      'map-tack',
      'binder-clip',
      'paperclip',
      'clothespin',
      'safety-pin',
      'masking-tape',
      'red-string',
    ],
  },
  {
    triggers: ['doodle', 'sketch', 'hand-drawn', 'riso', 'marker', 'highlight', 'underline', 'annotate', 'process'],
    related: [
      'riso',
      'risograph',
      'doodle',
      'marker',
      'arrow',
      'star',
      'circle',
      'underline',
      'crown',
      'smiley',
      'hand-drawn',
    ],
  },
  // 17. Happy New Year 2027 Creative Universe
  {
    triggers: [
      'new year',
      'happy new year',
      '2027',
      'nye',
      'countdown',
      'midnight',
      'crossover',
      'january',
      'jan 01',
      'resolution',
      'resolutions',
    ],
    related: [
      '2027',
      'new-year',
      'happy-new-year',
      'nye',
      'champagne',
      'firework',
      'sparkler',
      'confetti',
      'disco-ball',
      'clock',
      '00:00',
      'hourglass',
      'balloon',
      'toast',
      'crown',
      'dove',
      'lantern',
      'ticket',
      'starburst',
      'art-deco',
      'gold',
      'celebration',
      'party-popper',
    ],
  },
];

// Build fast lookup maps once at module load
const PHRASE_RELATIONS = new Map<string, Set<string>>();
const TOKEN_RELATIONS = new Map<string, Set<string>>();
const RELATION_VOCABULARY = new Set<string>();

function addRelation(key: string, targets: string[]) {
  const cleanKey = key.toLowerCase().trim();
  if (!cleanKey) {
    return;
  }
  if (cleanKey.includes(' ')) {
    let set = PHRASE_RELATIONS.get(cleanKey);
    if (!set) {
      set = new Set<string>();
      PHRASE_RELATIONS.set(cleanKey, set);
    }
    for (const t of targets) {
      set.add(t.toLowerCase());
      RELATION_VOCABULARY.add(t.toLowerCase());
    }
  } else {
    const stemmed = stemWord(cleanKey);
    RELATION_VOCABULARY.add(cleanKey);
    RELATION_VOCABULARY.add(stemmed);
    for (const k of [cleanKey, stemmed]) {
      let set = TOKEN_RELATIONS.get(k);
      if (!set) {
        set = new Set<string>();
        TOKEN_RELATIONS.set(k, set);
      }
      for (const t of targets) {
        set.add(t.toLowerCase());
        RELATION_VOCABULARY.add(t.toLowerCase());
      }
    }
  }
}

for (const group of CONCEPT_GROUPS) {
  // Forward: every trigger -> all related terms
  for (const trigger of group.triggers) {
    addRelation(trigger, group.related);
  }
  // Reverse soft links: related items also know key parent themes (up to 6 sibling/parent anchors)
  const parentAnchors = group.triggers.filter((t) => !t.includes(' ')).slice(0, 5);
  for (const rel of group.related) {
    if (!rel.includes(' ')) {
      addRelation(rel, parentAnchors);
    }
  }
}

export interface ElementSearchPlan {
  rawQuery: string;
  normalizedQuery: string;
  correctedQuery: string;
  wasCorrected: boolean;
  corrections: Array<{ from: string; to: string }>;
  coreTokens: string[];
  expandedTerms: string[];
  relatedChips: string[];
}

export interface SearchableElementCandidate {
  name: string;
  keywords: string[];
  packTitle?: string;
  packSubtitle?: string;
}

/**
 * Extracts a deduplicated searchable vocabulary from loaded studio packs & shapes
 * so spelling correction always knows every real asset word in Kreathief.
 */
export function buildCatalogVocabulary(
  packs: Array<{ title?: string; items: Array<{ name: string; keywords?: string[] }> }>
): Set<string> {
  const vocab = new Set<string>(RELATION_VOCABULARY);
  for (const pack of packs) {
    if (pack.title) {
      for (const w of pack.title.toLowerCase().split(/[\s\W_]+/)) {
        if (w.length >= 3 && !STOP_WORDS.has(w)) {
          vocab.add(w);
        }
      }
    }
    for (const item of pack.items) {
      for (const w of item.name.toLowerCase().split(/[\s\W_]+/)) {
        if (w.length >= 3 && !STOP_WORDS.has(w)) {
          vocab.add(w);
        }
      }
      if (item.keywords) {
        for (const kw of item.keywords) {
          for (const w of kw.toLowerCase().split(/[\s\W_]+/)) {
            if (w.length >= 3 && !STOP_WORDS.has(w)) {
              vocab.add(w);
            }
          }
        }
      }
    }
  }
  return vocab;
}

/**
 * Finds the closest correctly spelled term in `vocabulary` for a potentially misspelled token.
 */
export function correctSpellingToken(token: string, vocabulary: Set<string>): string {
  const clean = token.toLowerCase().trim();
  if (clean.length <= 2) {
    return clean;
  }
  const stemmed = stemWord(clean);
  if (vocabulary.has(clean)) {
    return clean;
  }
  if (vocabulary.has(stemmed)) {
    return stemmed;
  }

  const targetPhonetic = phoneticKey(clean);
  const stripVowels = (s: string) => s.replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1');
  const cleanConsonants = stripVowels(clean);
  const maxDist = maxAllowedTypoDistance(clean.length);

  let bestWord = clean;
  let bestScore = Infinity;

  for (const candidate of vocabulary) {
    if (candidate.length < 3 || candidate.includes(' ')) {
      continue;
    }
    // Fast length pre-filter
    if (Math.abs(candidate.length - clean.length) > maxDist + 2) {
      continue;
    }

    // Prioritize high-signal core design/catalog concepts over rare single-occurrence words
    const coreBonus = RELATION_VOCABULARY.has(candidate) ? -0.22 : 0;
    // Strong bonus when all consonants match ("tigr" -> "tiger", "lmp" -> "lamp", "chari" -> "chair")
    const consonantBonus = cleanConsonants.length >= 2 && stripVowels(candidate) === cleanConsonants ? -0.42 : 0;

    // Exact prefix autocomplete ONLY if 1-2 chars longer (e.g. "sof" -> "sofa", "chrom" -> "chrome")
    if (clean.length >= 3 && candidate.startsWith(clean) && candidate.length - clean.length <= 2) {
      const diff = candidate.length - clean.length;
      const score = (diff === 1 ? 0.62 : 0.88) + coreBonus + consonantBonus;
      if (score < bestScore) {
        bestScore = score;
        bestWord = candidate;
      }
      continue;
    }

    const d1 = getDamerauLevenshteinDistance(clean, candidate);
    const d2 = stemmed !== clean ? getDamerauLevenshteinDistance(stemmed, candidate) : d1;
    const dist = Math.min(d1, d2);

    if (dist <= maxDist) {
      // Bonus if first letter matches (typos rarely change the starting letter)
      const firstPenalty = candidate[0] === clean[0] ? 0 : 0.35;
      // Same-length distance-1 transposition/substitution ("chari" -> "chair") is a stronger typo signal than 2-char suffix completion
      const baseCost = dist === 1 && candidate.length === clean.length ? 0.58 : dist;
      const score =
        baseCost + firstPenalty + Math.abs(candidate.length - clean.length) * 0.05 + coreBonus + consonantBonus;
      if (score < bestScore) {
        bestScore = score;
        bestWord = candidate;
      }
      continue;
    }

    // Phonetic fallback ("elefant" -> "elephant", "holografic" -> "holographic", "koffee" -> "coffee", "sniker" -> "sneaker")
    if (clean.length >= 4 && targetPhonetic.length >= 3) {
      const candPhonetic = phoneticKey(candidate);
      if (candPhonetic === targetPhonetic) {
        const firstPenalty = candidate[0] === clean[0] ? 0 : 0.4;
        const score =
          0.72 + firstPenalty + Math.abs(candidate.length - clean.length) * 0.05 + coreBonus + consonantBonus;
        if (score < bestScore) {
          bestScore = score;
          bestWord = candidate;
        }
      }
    }
  }

  return bestWord;
}

/**
 * Builds a complete search plan with spell correction + conceptual relation expansion.
 */
export function buildElementSearchPlan(rawQuery: string, vocabulary?: Set<string>): ElementSearchPlan {
  const vocab = vocabulary && vocabulary.size > 0 ? vocabulary : RELATION_VOCABULARY;
  const normalizedQuery = rawQuery.toLowerCase().trim().replace(/\s+/g, ' ');
  if (!normalizedQuery) {
    return {
      rawQuery,
      normalizedQuery: '',
      correctedQuery: '',
      wasCorrected: false,
      corrections: [],
      coreTokens: [],
      expandedTerms: [],
      relatedChips: [],
    };
  }

  const rawTokens = normalizedQuery.split(/[\s,/]+/).filter(Boolean);
  const meaningfulTokens = rawTokens.filter((t) => !STOP_WORDS.has(t));
  const tokensToProcess = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;

  const corrections: Array<{ from: string; to: string }> = [];
  const coreTokens: string[] = [];

  for (const tok of tokensToProcess) {
    const corrected = correctSpellingToken(tok, vocab);
    if (corrected !== tok && stemWord(corrected) !== stemWord(tok)) {
      corrections.push({ from: tok, to: corrected });
    }
    coreTokens.push(corrected);
  }

  const correctedQuery = coreTokens.join(' ');
  const wasCorrected = corrections.length > 0;

  const expandedSet = new Set<string>();
  const chipCandidates: string[] = [];

  // 1. Check multi-word phrase relations on both raw and corrected queries
  for (const candidatePhrase of [normalizedQuery, correctedQuery]) {
    for (const [phrase, rels] of PHRASE_RELATIONS.entries()) {
      if (candidatePhrase === phrase || candidatePhrase.includes(phrase)) {
        for (const r of rels) {
          expandedSet.add(r);
          chipCandidates.push(r);
        }
      }
    }
  }

  // 2. Check single-token relations for every core token
  for (const tok of coreTokens) {
    const st = stemWord(tok);
    const rels = TOKEN_RELATIONS.get(tok) || TOKEN_RELATIONS.get(st);
    if (rels) {
      for (const r of rels) {
        expandedSet.add(r);
        chipCandidates.push(r);
      }
    }
  }

  // Remove tokens already typed by user from related chips
  const coreStemSet = new Set(coreTokens.map((t) => stemWord(t)));
  const relatedChips: string[] = [];
  const seenChips = new Set<string>();
  for (const chip of chipCandidates) {
    const display = chip.replace(/-/g, ' ');
    const st = stemWord(display);
    if (!coreStemSet.has(st) && !seenChips.has(display)) {
      seenChips.add(display);
      relatedChips.push(display);
      if (relatedChips.length >= 6) {
        break;
      }
    }
  }

  return {
    rawQuery,
    normalizedQuery,
    correctedQuery,
    wasCorrected,
    corrections,
    coreTokens,
    expandedTerms: Array.from(expandedSet),
    relatedChips,
  };
}

/**
 * Scores a single asset candidate against a built ElementSearchPlan.
 * Returns 0 if no match, or a positive relevance score (higher = better match):
 * - Exact phrase / name match: 110 - 150
 * - Direct token match in name/keywords: 65 - 100
 * - Typo / phonetic match in name/keywords: 42 - 64
 * - Semantic relation match in name/keywords: 26 - 46
 * - Pack-level title/subtitle direct or relation match: 14 - 32
 */
export function scoreElementCandidate(candidate: SearchableElementCandidate, plan: ElementSearchPlan): number {
  if (!plan.normalizedQuery) {
    return 1;
  }

  const nameLower = candidate.name.toLowerCase();
  const nameWords = nameLower.split(/[\s\W_]+/).filter(Boolean);
  const kwList = (candidate.keywords || []).map((k) => k.toLowerCase());
  const kwWords = kwList.flatMap((k) => k.split(/[\s\W_]+/).filter(Boolean));
  const packTitleLower = (candidate.packTitle || '').toLowerCase();
  const packSubtitleLower = (candidate.packSubtitle || '').toLowerCase();
  const packWords = `${packTitleLower} ${packSubtitleLower}`.split(/[\s\W_]+/).filter(Boolean);

  let score = 0;

  // 1. Exact full-phrase match
  if (nameLower === plan.normalizedQuery || nameLower === plan.correctedQuery) {
    score += 150;
  } else if (nameLower.includes(plan.normalizedQuery) || nameLower.includes(plan.correctedQuery)) {
    score += 115;
  } else if (kwList.some((k) => k === plan.normalizedQuery || k === plan.correctedQuery)) {
    score += 95;
  }

  // 2. Per-token direct & typo matching
  if (plan.coreTokens.length > 0) {
    let matchedCoreTokens = 0;
    let tokenScoreSum = 0;

    for (const tok of plan.coreTokens) {
      const st = stemWord(tok);
      // Direct exact/stem word hit in item name
      if (nameWords.some((w) => w === tok || stemWord(w) === st)) {
        matchedCoreTokens++;
        tokenScoreSum += 80;
        continue;
      }
      // Direct prefix hit in item name ("holo" -> "holographic")
      if (tok.length >= 3 && nameWords.some((w) => w.startsWith(tok))) {
        matchedCoreTokens++;
        tokenScoreSum += 68;
        continue;
      }
      // Direct exact/stem word hit in keywords
      if (kwWords.some((w) => w === tok || stemWord(w) === st)) {
        matchedCoreTokens++;
        tokenScoreSum += 64;
        continue;
      }
      // Typo/phonetic hit in name
      if (nameWords.some((w) => isTypoMatch(tok, w))) {
        matchedCoreTokens++;
        tokenScoreSum += 52;
        continue;
      }
      // Typo/phonetic hit in keywords
      if (kwWords.some((w) => isTypoMatch(tok, w))) {
        matchedCoreTokens++;
        tokenScoreSum += 44;
        continue;
      }
      // Direct hit in pack title / subtitle
      if (packWords.some((w) => w === tok || stemWord(w) === st)) {
        matchedCoreTokens++;
        tokenScoreSum += 24;
        continue;
      }
      // Typo hit in pack title
      if (packTitleLower && packWords.some((w) => isTypoMatch(tok, w))) {
        matchedCoreTokens++;
        tokenScoreSum += 16;
      }
    }

    if (matchedCoreTokens === plan.coreTokens.length) {
      score += Math.round(tokenScoreSum / plan.coreTokens.length) + (plan.coreTokens.length > 1 ? 18 : 0);
    } else if (matchedCoreTokens > 0 && plan.coreTokens.length > 1) {
      // Partial multi-word match still gets partial credit if high confidence
      score += Math.round((tokenScoreSum / plan.coreTokens.length) * 0.55);
    }
  }

  // 3. Semantic relation match (e.g. "living room" -> sofa/chair/lamp, "jungle" -> lion/elephant)
  if (plan.expandedTerms.length > 0) {
    let relationHits = 0;
    let bestRelBonus = 0;

    for (const rel of plan.expandedTerms) {
      const relClean = rel.replace(/-/g, ' ');
      const relStem = stemWord(relClean);
      if (nameLower.includes(relClean) || nameWords.some((w) => w === relClean || stemWord(w) === relStem)) {
        relationHits++;
        bestRelBonus = Math.max(bestRelBonus, 42);
      } else if (
        kwList.some((k) => k === rel || k === relClean) ||
        kwWords.some((w) => w === relClean || stemWord(w) === relStem)
      ) {
        relationHits++;
        bestRelBonus = Math.max(bestRelBonus, 34);
      } else if (packTitleLower.includes(relClean)) {
        relationHits++;
        bestRelBonus = Math.max(bestRelBonus, 20);
      }
    }

    if (relationHits > 0) {
      score += bestRelBonus + Math.min(12, (relationHits - 1) * 4);
    }
  }

  return score;
}

/**
 * Convenience boolean matcher for Shapes / Frames / Quick Lists that uses both typo tolerance and relations.
 */
export function smartElementMatches(candidate: SearchableElementCandidate, plan: ElementSearchPlan): boolean {
  return scoreElementCandidate(candidate, plan) > 0;
}
