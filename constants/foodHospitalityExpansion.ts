import type { PremiumGraphicAsset } from './premiumGraphicPacks';

/**
 * Collection 04 — Food & Hospitality Expansion (+41 bespoke culinary assets),
 * expanding `food-hospitality-menu-2027` from 15 to 56 assets across all 6 pillars
 * (Nigerian/West African meals, international cuisine, drinks & mixology, kitchen
 * equipment, fresh ingredients, and bakery/desserts/menu seals).
 * Isolated into its own lazy Vite chunk (`chunk-food-hospitality-expansion`).
 */
export const FOOD_HOSPITALITY_EXPANSION_ITEMS: PremiumGraphicAsset[] = [
  // =========================================================================
  // 1. NIGERIAN & WEST AFRICAN CUISINE (+7)
  // =========================================================================
  {
    id: 'fh27x-suya-skewers',
    name: 'Spiced Beef Suya Skewers & Onions',
    keywords: ['food', 'suya', 'nigerian', 'lagos', 'grill', 'skewers', 'beef', 'streetfood'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110"><ellipse cx="80" cy="64" rx="68" ry="34" fill="#d6c59a" stroke="#78350f" stroke-width="3"/><line x1="20" y1="82" x2="132" y2="34" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/><line x1="34" y1="92" x2="146" y2="44" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/><g fill="#7c2d12" stroke="#451a03" stroke-width="2"><rect x="44" y="60" width="20" height="14" rx="5" transform="rotate(-24 54 67)"/><rect x="70" y="49" width="22" height="14" rx="5" transform="rotate(-24 81 56)"/><rect x="96" y="38" width="20" height="14" rx="5" transform="rotate(-24 106 45)"/><rect x="60" y="72" width="20" height="14" rx="5" transform="rotate(-24 70 79)"/><rect x="88" y="60" width="22" height="14" rx="5" transform="rotate(-24 99 67)"/></g><circle cx="44" cy="48" r="10" fill="none" stroke="#c084fc" stroke-width="3"/><circle cx="118" cy="72" r="9" fill="#ef4444"/><circle cx="104" cy="76" r="5" fill="#22c55e"/></svg>`,
  },
  {
    id: 'fh27x-egusi-pounded-yam',
    name: 'Egusi Soup & Pounded Yam Duo',
    keywords: ['food', 'egusi', 'pounded yam', 'swallow', 'nigerian', 'african', 'meal'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 100"><circle cx="52" cy="54" r="38" fill="#18181b" stroke="#facc15" stroke-width="3"/><circle cx="52" cy="54" r="30" fill="#eab308"/><circle cx="42" cy="46" r="7" fill="#7c2d12"/><circle cx="62" cy="58" r="8" fill="#7c2d12"/><path d="M36 62 Q52 44 68 62" fill="none" stroke="#15803d" stroke-width="4" stroke-linecap="round"/><circle cx="122" cy="56" r="32" fill="#e2e8f0" stroke="#94a3b8" stroke-width="3"/><ellipse cx="122" cy="52" rx="24" ry="20" fill="#fafafa"/><path d="M108 46 Q122 38 136 46" fill="none" stroke="#cbd5e1" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'fh27x-amala-ewedu-bowl',
    name: 'Lagos Amala, Ewedu & Stew Bowl',
    keywords: ['food', 'amala', 'ewedu', 'gbegiri', 'lagos', 'nigerian', 'yoruba'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110"><path d="M16 56 H124 A54 44 0 0 1 16 56 Z" fill="#92400e" stroke="#451a03" stroke-width="3"/><ellipse cx="70" cy="54" rx="52" ry="20" fill="#dc2626"/><ellipse cx="52" cy="50" rx="22" ry="14" fill="#3f2718"/><ellipse cx="90" cy="56" rx="18" ry="10" fill="#15803d"/><circle cx="72" cy="60" r="7" fill="#f59e0b"/></svg>`,
  },
  {
    id: 'fh27x-asun-peppered-goat',
    name: 'Sizzling Asun Peppered Goat Platter',
    keywords: ['food', 'asun', 'peppered', 'goat', 'spicy', 'nigerian', 'nightlife'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect x="12" y="22" width="136" height="62" rx="24" fill="#18181b" stroke="#ef4444" stroke-width="3"/><g fill="#7c2d12" stroke="#451a03" stroke-width="2"><rect x="30" y="38" width="24" height="18" rx="6"/><rect x="62" y="34" width="26" height="18" rx="6"/><rect x="96" y="40" width="26" height="18" rx="6"/><rect x="46" y="56" width="26" height="16" rx="6"/><rect x="80" y="56" width="24" height="16" rx="6"/></g><circle cx="42" cy="44" r="4" fill="#ef4444"/><circle cx="76" cy="54" r="4.5" fill="#22c55e"/><circle cx="108" cy="48" r="4" fill="#facc15"/></svg>`,
  },
  {
    id: 'fh27x-moi-moi-leaf',
    name: 'Steamed Leaf-Wrapped Moi-Moi',
    keywords: ['food', 'moi moi', 'moimoi', 'leaf', 'nigerian', 'traditional', 'meal'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110"><polygon points="18,86 70,16 122,86" fill="#15803d" stroke="#052e16" stroke-width="3" stroke-linejoin="round"/><polygon points="36,84 70,34 104,84" fill="#ea580c" stroke="#9a3412" stroke-width="2.5"/><ellipse cx="70" cy="64" rx="14" ry="10" fill="#fafafa"/><circle cx="70" cy="64" r="5" fill="#facc15"/></svg>`,
  },
  {
    id: 'fh27x-akara-pap-breakfast',
    name: 'Golden Akara & Hot Ogi Breakfast',
    keywords: ['food', 'akara', 'pap', 'ogi', 'breakfast', 'nigerian', 'streetfood'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><path d="M14 40 H72 V68 A22 22 0 0 1 50 90 H36 A22 22 0 0 1 14 68 Z" fill="#fafafa" stroke="#0f172a" stroke-width="3"/><ellipse cx="43" cy="40" rx="27" ry="7" fill="#fef08a"/><circle cx="106" cy="68" r="18" fill="#d97706" stroke="#78350f" stroke-width="2.5"/><circle cx="132" cy="66" r="17" fill="#ea580c" stroke="#78350f" stroke-width="2.5"/><circle cx="118" cy="44" r="17" fill="#f59e0b" stroke="#78350f" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'fh27x-bole-roasted-fish',
    name: 'Bole Roasted Plantain & Fish',
    keywords: ['food', 'bole', 'plantain', 'fish', 'grilled', 'nigerian', 'streetfood'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 100"><path d="M18 52 C42 26 98 24 134 52 C98 78 42 78 18 52 Z" fill="#9a3412" stroke="#451a03" stroke-width="3"/><polygon points="130,52 154,32 150,72" fill="#9a3412" stroke="#451a03" stroke-width="3"/><path d="M46 38 L56 64 M70 36 L80 66 M94 38 L104 64" stroke="#451a03" stroke-width="3"/><path d="M24 80 Q68 94 114 78" fill="none" stroke="#f59e0b" stroke-width="11" stroke-linecap="round"/><path d="M36 80 L40 85 M64 84 L68 89 M92 81 L96 86" stroke="#451a03" stroke-width="2.5"/></svg>`,
  },

  // =========================================================================
  // 2. INTERNATIONAL & FINE DINING (+8)
  // =========================================================================
  {
    id: 'fh27x-nigiri-sushi-platter',
    name: 'Artisan Salmon & Tuna Nigiri Set',
    keywords: ['food', 'sushi', 'nigiri', 'japanese', 'salmon', 'restaurant', 'dining'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect x="10" y="66" width="140" height="18" rx="4" fill="#18181b" stroke="#52525b" stroke-width="2.5"/><rect x="24" y="44" width="48" height="24" rx="10" fill="#fafafa"/><path d="M20 48 C30 28 64 28 76 48 Z" fill="#fb923c" stroke="#ea580c" stroke-width="2"/><path d="M34 36 L44 46 M48 34 L58 46" stroke="#fed7aa" stroke-width="2.5"/><rect x="88" y="44" width="48" height="24" rx="10" fill="#fafafa"/><path d="M84 48 C94 28 128 28 140 48 Z" fill="#ef4444" stroke="#991b1b" stroke-width="2"/><rect x="106" y="34" width="12" height="34" fill="#09090b"/></svg>`,
  },
  {
    id: 'fh27x-street-tacos-lime',
    name: 'Loaded Street Tacos & Fresh Lime',
    keywords: ['food', 'tacos', 'mexican', 'streetfood', 'lime', 'restaurant'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><path d="M18 78 A54 54 0 0 1 126 78 Z" fill="#facc15" stroke="#b45309" stroke-width="3"/><circle cx="48" cy="48" r="10" fill="#22c55e"/><circle cx="72" cy="42" r="11" fill="#7c2d12"/><circle cx="96" cy="48" r="10" fill="#ef4444"/><path d="M114 78 A24 24 0 0 0 152 60 Z" fill="#22c55e" stroke="#14532d" stroke-width="2.5"/><path d="M119 74 A18 18 0 0 0 146 62 Z" fill="#bef264"/></svg>`,
  },
  {
    id: 'fh27x-grilled-ribeye-steak',
    name: 'Seared Ribeye Steak & Herb Butter',
    keywords: ['food', 'steak', 'ribeye', 'grill', 'fine dining', 'beef', 'restaurant'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><path d="M24 56 C16 32 42 16 78 20 C114 24 146 32 144 58 C142 82 104 88 66 84 C36 80 28 72 24 56 Z" fill="#7c2d12" stroke="#451a03" stroke-width="3.5"/><path d="M44 26 L68 78 M68 24 L94 80 M94 26 L118 76" stroke="#27272a" stroke-width="4" stroke-linecap="round"/><circle cx="84" cy="50" r="11" fill="#fef08a"/><circle cx="84" cy="50" r="3" fill="#15803d"/></svg>`,
  },
  {
    id: 'fh27x-lobster-seafood-platter',
    name: 'Fine-Dining Buttered Lobster Tail',
    keywords: ['food', 'lobster', 'seafood', 'luxury', 'fine dining', 'restaurant'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><path d="M26 52 C42 22 96 20 122 44 L148 30 L142 52 L148 74 L122 60 C96 82 42 80 26 52 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="3" stroke-linejoin="round"/><path d="M52 34 V68 M76 30 V72 M100 34 V68" stroke="#991b1b" stroke-width="3"/><ellipse cx="66" cy="50" rx="22" ry="12" fill="#fef3c7"/></svg>`,
  },
  {
    id: 'fh27x-truffle-pasta-bowl',
    name: 'Artisan Truffle Tagliatelle Bowl',
    keywords: ['food', 'pasta', 'italian', 'truffle', 'fine dining', 'restaurant'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 110"><path d="M16 56 H134 A59 44 0 0 1 16 56 Z" fill="#fafafa" stroke="#18181b" stroke-width="3"/><g fill="none" stroke="#facc15" stroke-width="6" stroke-linecap="round"><path d="M34 52 C46 28 104 28 116 52"/><path d="M44 46 C56 32 94 32 106 46"/><path d="M56 42 C66 36 84 36 94 42"/></g><circle cx="64" cy="36" r="5" fill="#27272a"/><circle cx="84" cy="38" r="4.5" fill="#27272a"/><circle cx="74" cy="30" r="4" fill="#16a34a"/></svg>`,
  },
  {
    id: 'fh27x-crispy-fried-chicken',
    name: 'Crispy Glazed Chicken Wings Bucket',
    keywords: ['food', 'chicken', 'wings', 'fried', 'qsr', 'fast food', 'bucket'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130"><circle cx="44" cy="40" r="18" fill="#d97706" stroke="#78350f" stroke-width="2.5"/><circle cx="66" cy="32" r="20" fill="#ea580c" stroke="#78350f" stroke-width="2.5"/><circle cx="88" cy="42" r="18" fill="#d97706" stroke="#78350f" stroke-width="2.5"/><polygon points="24,48 106,48 94,120 36,120" fill="#ef4444" stroke="#0f172a" stroke-width="3"/><rect x="30" y="72" width="70" height="22" fill="#fafafa"/><text x="65" y="88" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="12" fill="#ef4444">CRISPY</text></svg>`,
  },
  {
    id: 'fh27x-shawarma-wrap',
    name: 'Grilled Shawarma Foil Wrap',
    keywords: ['food', 'shawarma', 'wrap', 'kebab', 'streetfood', 'qsr', 'lagos'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 100"><g transform="rotate(-18 75 50)"><rect x="20" y="30" width="110" height="40" rx="18" fill="#fef3c7" stroke="#92400e" stroke-width="3"/><path d="M36 30 L42 70 M56 30 L62 70 M76 30 L82 70" stroke="#92400e" stroke-width="3"/><rect x="86" y="30" width="44" height="40" rx="6" fill="#e4e4e7" stroke="#52525b" stroke-width="2.5"/><circle cx="24" cy="44" r="7" fill="#22c55e"/><circle cx="24" cy="56" r="6" fill="#ef4444"/></g></svg>`,
  },
  {
    id: 'fh27x-avocado-brunch-toast',
    name: 'Sourdough Avocado & Poached Egg',
    keywords: ['food', 'brunch', 'avocado', 'toast', 'egg', 'cafe', 'breakfast'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><path d="M24 44 C18 24 36 14 70 14 C104 14 122 24 116 44 L110 106 H30 Z" fill="#d97706" stroke="#78350f" stroke-width="3.5"/><path d="M34 46 C30 32 42 24 70 24 C98 24 110 32 106 46 L100 96 H40 Z" fill="#84cc16"/><ellipse cx="70" cy="60" rx="22" ry="18" fill="#fafafa"/><circle cx="70" cy="60" r="9" fill="#facc15"/></svg>`,
  },

  // =========================================================================
  // 3. DRINKS, COFFEE & MIXOLOGY (+7)
  // =========================================================================
  {
    id: 'fh27x-latte-rosetta-cup',
    name: 'Specialty Latte Art Rosetta Cup',
    keywords: ['drink', 'coffee', 'latte', 'espresso', 'cafe', 'barista', 'rosetta'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="#fafafa" stroke="#0f172a" stroke-width="3"/><circle cx="60" cy="60" r="36" fill="#92400e"/><path d="M60 32 C46 42 46 56 60 64 C74 56 74 42 60 32 Z M60 54 C42 60 40 74 60 82 C80 74 78 60 60 54 Z" fill="#fef3c7"/><line x1="60" y1="30" x2="60" y2="86" stroke="#92400e" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'fh27x-espresso-martini',
    name: 'Chilled Espresso Martini Coupe',
    keywords: ['drink', 'cocktail', 'martini', 'espresso', 'bar', 'nightlife', 'hospitality'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140"><polygon points="16,28 94,28 55,78" fill="#fef3c7" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/><polygon points="24,36 86,36 55,74" fill="#451a03"/><ellipse cx="55" cy="36" rx="31" ry="7" fill="#d6c59a"/><ellipse cx="47" cy="36" rx="3.5" ry="2" fill="#451a03"/><ellipse cx="55" cy="34" rx="3.5" ry="2" fill="#451a03"/><ellipse cx="63" cy="36" rx="3.5" ry="2" fill="#451a03"/><line x1="55" y1="78" x2="55" y2="124" stroke="#fafafa" stroke-width="4"/><line x1="32" y1="124" x2="78" y2="124" stroke="#fafafa" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'fh27x-boba-milk-tea',
    name: 'Brown Sugar Boba Pearl Tea Cup',
    keywords: ['drink', 'boba', 'bubble tea', 'milk tea', 'cafe', 'sweet'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140"><line x1="62" y1="6" x2="56" y2="44" stroke="#18181b" stroke-width="9" stroke-linecap="round"/><path d="M24 44 A31 24 0 0 1 86 44 Z" fill="#ffffff" fill-opacity="0.65" stroke="#0f172a" stroke-width="3"/><polygon points="24,44 86,44 76,128 34,128" fill="#fed7aa" stroke="#0f172a" stroke-width="3"/><g fill="#18181b"><circle cx="44" cy="116" r="5.5"/><circle cx="56" cy="118" r="5.5"/><circle cx="68" cy="114" r="5.5"/><circle cx="48" cy="104" r="5"/><circle cx="62" cy="104" r="5"/></g></svg>`,
  },
  {
    id: 'fh27x-palm-wine-calabash',
    name: 'Fresh Palm Wine Calabash Cup',
    keywords: ['drink', 'palm wine', 'calabash', 'nigerian', 'african', 'hospitality'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 100"><path d="M16 44 H114 A49 46 0 0 1 16 44 Z" fill="#b45309" stroke="#451a03" stroke-width="3"/><ellipse cx="65" cy="44" rx="47" ry="13" fill="#fefce8" stroke="#78350f" stroke-width="2.5"/><path d="M26 62 L40 70 L54 62 L68 70 L82 62 L96 70" fill="none" stroke="#fef08a" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'fh27x-champagne-bucket',
    name: 'Ice-Chilled Champagne Bottle & Bucket',
    keywords: ['drink', 'champagne', 'vip', 'nightlife', 'luxury', 'hospitality', 'bar'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 140"><g transform="rotate(14 65 44)"><rect x="56" y="8" width="16" height="40" rx="3" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/><rect x="48" y="42" width="32" height="44" rx="8" fill="#15803d" stroke="#0f172a" stroke-width="2.5"/></g><polygon points="22,64 108,64 94,130 36,130" fill="#e4e4e7" stroke="#0f172a" stroke-width="3"/><circle cx="24" cy="80" r="8" fill="none" stroke="#a1a1aa" stroke-width="3"/><circle cx="106" cy="80" r="8" fill="none" stroke="#a1a1aa" stroke-width="3"/></svg>`,
  },
  {
    id: 'fh27x-craft-smoothie-jar',
    name: 'Layered Mango-Berry Smoothie Glass',
    keywords: ['drink', 'smoothie', 'juice', 'healthy', 'cafe', 'fruit'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><defs><linearGradient id="fhx_18" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#facc15"/><stop offset="0.5" stop-color="#fb7185"/><stop offset="1" stop-color="#be123c"/></linearGradient></defs><line x1="60" y1="8" x2="54" y2="38" stroke="#22c55e" stroke-width="6" stroke-linecap="round"/><rect x="24" y="34" width="52" height="94" rx="14" fill="url(#fhx_18)" stroke="#ffffff" stroke-width="3"/><circle cx="38" cy="30" r="10" fill="#ef4444"/><circle cx="58" cy="28" r="9" fill="#facc15"/></svg>`,
  },
  {
    id: 'fh27x-sommelier-wine-glass',
    name: 'Fine-Dining Burgundy Wine Glass',
    keywords: ['drink', 'wine', 'sommelier', 'fine dining', 'restaurant', 'bar'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><path d="M24 14 H76 L72 52 C70 72 60 80 50 80 C40 80 30 72 28 52 Z" fill="#ffffff" fill-opacity="0.2" stroke="#fafafa" stroke-width="3"/><path d="M28 46 H72 C70 68 60 76 50 76 C40 76 30 68 28 46 Z" fill="#9f1239"/><line x1="50" y1="80" x2="50" y2="124" stroke="#fafafa" stroke-width="3.5"/><line x1="30" y1="124" x2="70" y2="124" stroke="#fafafa" stroke-width="3.5" stroke-linecap="round"/></svg>`,
  },

  // =========================================================================
  // 4. RESTAURANT EQUIPMENT & SERVICE (+6)
  // =========================================================================
  {
    id: 'fh27x-chef-knife-cleaver',
    name: 'Damascus Chef Knife & Block',
    keywords: ['equipment', 'knife', 'chef', 'kitchen', 'culinary', 'restaurant'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 76"><path d="M14 48 C34 22 76 16 112 18 V48 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/><rect x="112" y="24" width="46" height="16" rx="5" fill="#78350f" stroke="#0f172a" stroke-width="2.5"/><circle cx="124" cy="32" r="2.5" fill="#facc15"/><circle cx="144" cy="32" r="2.5" fill="#facc15"/></svg>`,
  },
  {
    id: 'fh27x-cast-iron-skillet',
    name: 'Sizzling Cast-Iron Skillet Pan',
    keywords: ['equipment', 'skillet', 'pan', 'cooking', 'kitchen', 'chef'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 110"><circle cx="62" cy="56" r="42" fill="#18181b" stroke="#52525b" stroke-width="3.5"/><circle cx="62" cy="56" r="32" fill="#27272a"/><rect x="102" y="48" width="56" height="16" rx="8" fill="#18181b" stroke="#52525b" stroke-width="3"/><circle cx="146" cy="56" r="4" fill="#fafafa"/><circle cx="52" cy="50" r="9" fill="#f97316"/><circle cx="72" cy="60" r="8" fill="#22c55e"/></svg>`,
  },
  {
    id: 'fh27x-coffee-grinder-v60',
    name: 'Barista Gooseneck Pour-Over Kettle',
    keywords: ['equipment', 'kettle', 'coffee', 'barista', 'pour over', 'cafe'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110"><polygon points="48,34 112,34 122,96 38,96" fill="#18181b" stroke="#fafafa" stroke-width="3"/><circle cx="80" cy="24" r="8" fill="#d97706"/><path d="M44 82 C20 82 20 34 8 30" fill="none" stroke="#fafafa" stroke-width="5" stroke-linecap="round"/><path d="M114 44 H134 C144 44 144 82 120 82" fill="none" stroke="#d97706" stroke-width="6" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'fh27x-pizza-peel-oven',
    name: 'Wood-Fired Brick Pizza Oven',
    keywords: ['equipment', 'oven', 'pizza', 'wood-fired', 'bakery', 'restaurant'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><path d="M14 106 V62 A56 50 0 0 1 126 62 V106 Z" fill="#b45309" stroke="#451a03" stroke-width="3"/><path d="M40 106 V74 A30 28 0 0 1 100 74 V106 Z" fill="#0f172a"/><path d="M70 62 C80 76 86 86 80 98 C74 104 66 104 60 98 C54 86 60 76 70 62 Z" fill="#f97316"/><path d="M70 76 C75 84 76 92 70 98 C64 92 65 84 70 76 Z" fill="#facc15"/></svg>`,
  },
  {
    id: 'fh27x-bamboo-steamer',
    name: 'Dim Sum Bamboo Steamer Basket',
    keywords: ['equipment', 'steamer', 'dim sum', 'asian', 'kitchen', 'restaurant'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110"><ellipse cx="70" cy="48" rx="54" ry="20" fill="#fef3c7" stroke="#b45309" stroke-width="3"/><path d="M16 48 V80 A54 20 0 0 0 124 80 V48" fill="#d97706" stroke="#78350f" stroke-width="3"/><circle cx="48" cy="46" r="11" fill="#fafafa"/><circle cx="70" cy="44" r="11" fill="#fafafa"/><circle cx="92" cy="46" r="11" fill="#fafafa"/></svg>`,
  },
  {
    id: 'fh27x-cocktail-shaker-set',
    name: 'Brushed Copper Cocktail Shaker',
    keywords: ['equipment', 'shaker', 'cocktail', 'bar', 'mixology', 'hospitality'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><defs><linearGradient id="fhx_28" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a3412"/><stop offset="0.45" stop-color="#fdba74"/><stop offset="1" stop-color="#7c2d12"/></linearGradient></defs><rect x="38" y="10" width="24" height="16" rx="4" fill="url(#fhx_28)" stroke="#0f172a" stroke-width="2.5"/><path d="M26 44 C26 28 38 26 50 26 C62 26 74 28 74 44 Z" fill="url(#fhx_28)" stroke="#0f172a" stroke-width="2.5"/><polygon points="24,44 76,44 68,128 32,128" fill="url(#fhx_28)" stroke="#0f172a" stroke-width="2.5"/></svg>`,
  },

  // =========================================================================
  // 5. FRESH INGREDIENTS & PRODUCE (+6)
  // =========================================================================
  {
    id: 'fh27x-halved-avocado',
    name: 'Fresh Halved Hass Avocado',
    keywords: ['ingredient', 'avocado', 'fresh', 'healthy', 'green', 'produce'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130"><path d="M50 10 C72 10 86 58 84 86 C82 110 68 122 50 122 C32 122 18 110 16 86 C14 58 28 10 50 10 Z" fill="#15803d" stroke="#052e16" stroke-width="3"/><path d="M50 18 C66 18 78 58 76 84 C74 102 64 114 50 114 C36 114 26 102 24 84 C22 58 34 18 50 18 Z" fill="#bef264"/><circle cx="50" cy="82" r="18" fill="#78350f"/></svg>`,
  },
  {
    id: 'fh27x-roasted-coffee-beans',
    name: 'Glossy Roasted Coffee Beans Trio',
    keywords: ['ingredient', 'coffee', 'beans', 'roast', 'espresso', 'cafe'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100"><g transform="rotate(-24 44 52)"><ellipse cx="44" cy="52" rx="20" ry="28" fill="#451a03" stroke="#92400e" stroke-width="2.5"/><path d="M44 26 Q38 52 44 78" fill="none" stroke="#d97706" stroke-width="3"/></g><g transform="rotate(18 96 54)"><ellipse cx="96" cy="54" rx="20" ry="28" fill="#451a03" stroke="#92400e" stroke-width="2.5"/><path d="M96 28 Q102 54 96 80" fill="none" stroke="#d97706" stroke-width="3"/></g></svg>`,
  },
  {
    id: 'fh27x-scotch-bonnet-peppers',
    name: 'Fiery Scotch Bonnet Pepper Trio',
    keywords: ['ingredient', 'pepper', 'scotch bonnet', 'ata rodo', 'spicy', 'nigerian'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 100"><path d="M44 24 C36 28 24 44 26 62 C28 76 42 82 54 78 C66 82 78 72 76 56 C74 40 60 28 44 24 Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="2.5"/><path d="M104 28 C96 32 84 48 86 66 C88 80 102 84 114 80 C126 84 138 74 136 58 C134 42 120 32 104 28 Z" fill="#facc15" stroke="#a16207" stroke-width="2.5"/><path d="M44 24 Q46 10 56 10 M104 28 Q106 14 116 14" fill="none" stroke="#16a34a" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'fh27x-garlic-herb-sprig',
    name: 'Artisan Garlic Bulb & Rosemary',
    keywords: ['ingredient', 'garlic', 'rosemary', 'herbs', 'cooking', 'culinary'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110"><path d="M52 16 L58 38 C78 44 88 64 82 84 C76 96 32 96 26 84 C20 64 30 44 48 38 Z" fill="#fef3c7" stroke="#a8a29e" stroke-width="3"/><path d="M52 38 C44 58 44 76 52 92 M54 38 C64 58 64 76 56 92" fill="none" stroke="#d6d3d1" stroke-width="2"/><path d="M96 92 L114 22" stroke="#15803d" stroke-width="4" stroke-linecap="round"/><path d="M104 70 L90 60 M104 70 L122 64 M108 50 L94 40 M108 50 L124 44" stroke="#22c55e" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'fh27x-honeycomb-dipper',
    name: 'Golden Honey Dipper & Drip',
    keywords: ['ingredient', 'honey', 'organic', 'sweet', 'bakery', 'natural'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 120"><line x1="22" y1="22" x2="72" y2="72" stroke="#b45309" stroke-width="9" stroke-linecap="round"/><g transform="rotate(45 78 78)" fill="#f59e0b" stroke="#78350f" stroke-width="2.5"><rect x="62" y="54" width="32" height="10" rx="5"/><rect x="58" y="68" width="40" height="12" rx="6"/><rect x="62" y="84" width="32" height="10" rx="5"/></g><path d="M92 94 C98 106 98 116 90 116 C82 116 82 106 88 94 Z" fill="#facc15"/></svg>`,
  },
  {
    id: 'fh27x-heirloom-tomato-vine',
    name: 'Vine-Ripened Heirloom Tomatoes',
    keywords: ['ingredient', 'tomato', 'fresh', 'organic', 'produce', 'farm'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 100"><path d="M22 24 Q75 10 128 24" fill="none" stroke="#15803d" stroke-width="4" stroke-linecap="round"/><circle cx="46" cy="60" r="24" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/><circle cx="100" cy="64" r="22" fill="#f97316" stroke="#9a3412" stroke-width="2.5"/><line x1="46" y1="20" x2="46" y2="36" stroke="#15803d" stroke-width="3"/><line x1="100" y1="20" x2="100" y2="42" stroke="#15803d" stroke-width="3"/></svg>`,
  },

  // =========================================================================
  // 6. BAKERY, DESSERTS & MENU SEALS (+7)
  // =========================================================================
  {
    id: 'fh27x-butter-croissant',
    name: 'Flaky French Butter Croissant',
    keywords: ['dessert', 'bakery', 'croissant', 'pastry', 'cafe', 'breakfast'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><path d="M16 74 C22 36 52 16 80 16 C108 16 138 36 144 74 C124 84 110 72 98 62 C88 54 72 54 62 62 C50 72 36 84 16 74 Z" fill="#f59e0b" stroke="#92400e" stroke-width="3.5" stroke-linejoin="round"/><path d="M58 22 C66 40 66 52 60 62 M102 22 C94 40 94 52 100 62 M36 38 C46 50 48 62 42 74 M124 38 C114 50 112 62 118 74" fill="none" stroke="#92400e" stroke-width="3"/></svg>`,
  },
  {
    id: 'fh27x-glazed-donut',
    name: 'Strawberry Sprinkled Glazed Donut',
    keywords: ['dessert', 'donut', 'bakery', 'sweet', 'pink', 'cafe'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="#d97706" stroke="#78350f" stroke-width="3"/><path d="M18 60 A42 42 0 1 1 102 60 C96 74 84 68 76 74 C66 80 54 72 44 76 C32 80 22 72 18 60 Z" fill="#f472b6"/><circle cx="60" cy="60" r="16" fill="#09090b"/><g stroke-width="4" stroke-linecap="round"><line x1="38" y1="36" x2="46" y2="32" stroke="#facc15"/><line x1="74" y1="32" x2="82" y2="38" stroke="#38bdf8"/><line x1="84" y1="54" x2="90" y2="62" stroke="#ffffff"/><line x1="30" y1="56" x2="36" y2="64" stroke="#a7f3d0"/></g></svg>`,
  },
  {
    id: 'fh27x-chocolate-lava-cake',
    name: 'Molten Dark Chocolate Lava Cake',
    keywords: ['dessert', 'cake', 'chocolate', 'lava', 'bakery', 'fine dining'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 120"><ellipse cx="65" cy="96" rx="54" ry="14" fill="#fafafa"/><polygon points="34,36 96,36 102,94 28,94" fill="#451a03" stroke="#1c1917" stroke-width="3"/><path d="M40 36 C48 56 56 50 62 72 C68 54 78 58 88 36 Z" fill="#7c2d12"/><circle cx="65" cy="26" r="10" fill="#ef4444"/><path d="M68 18 L78 10" stroke="#22c55e" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'fh27x-macaron-stack',
    name: 'Pastel French Macaron Trio',
    keywords: ['dessert', 'macaron', 'bakery', 'french', 'pastel', 'cafe'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><rect x="24" y="18" width="72" height="26" rx="13" fill="#fda4af"/><rect x="28" y="28" width="64" height="6" fill="#ffffff"/><rect x="20" y="52" width="80" height="28" rx="14" fill="#fef08a"/><rect x="24" y="63" width="72" height="6" fill="#ffffff"/><rect x="18" y="88" width="84" height="28" rx="14" fill="#a7f3d0"/><rect x="22" y="99" width="76" height="6" fill="#ffffff"/></svg>`,
  },
  {
    id: 'fh27x-halal-fresh-seal',
    name: '100% FRESH & HALAL Menu Seal',
    keywords: ['menu', 'seal', 'stamp', 'halal', 'fresh', 'restaurant', 'badge'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><circle cx="55" cy="55" r="48" fill="#052e16" stroke="#22c55e" stroke-width="4"/><circle cx="55" cy="55" r="39" fill="none" stroke="#86efac" stroke-width="1.5" stroke-dasharray="4 3"/><text x="55" y="50" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#ffffff">100%</text><text x="55" y="70" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#22c55e">FRESH</text></svg>`,
  },
  {
    id: 'fh27x-spicy-heat-meter',
    name: '3-Chili Spicy Menu Heat Rating',
    keywords: ['menu', 'spicy', 'hot', 'chili', 'rating', 'restaurant', 'badge'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 54"><rect x="4" y="4" width="152" height="46" rx="23" fill="#18181b" stroke="#ef4444" stroke-width="3"/>${[30, 56, 82].map((x) => `<path d="M${x} 16 C${x + 10} 22 ${x + 8} 36 ${x - 6} 40 C${x} 32 ${x} 24 ${x} 16 Z" fill="#ef4444"/>`).join('')}<text x="122" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#facc15">HOT</text></svg>`,
  },
  {
    id: 'fh27x-open-24h-neon',
    name: 'HOT & FAST DELIVERY Menu Badge',
    keywords: ['menu', 'delivery', 'hot', 'fast', 'restaurant', 'promo', 'badge'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 60"><rect x="4" y="4" width="162" height="52" rx="12" fill="#f97316" stroke="#ffffff" stroke-width="3"/><text x="85" y="29" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#ffffff">HOT DELIVERY</text><text x="85" y="46" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10" fill="#fef08a">ORDER NOW // 30 MIN</text></svg>`,
  },
];
