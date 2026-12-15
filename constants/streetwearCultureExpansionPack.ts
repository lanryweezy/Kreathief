import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * Collection 01 — Streetwear Culture Expansion (+20 bespoke tee/hoodie back-print graphics,
 * sneaker silhouettes, iced watches, fitted caps, skate decks & wildstyle graffiti tags),
 * pushing Collection 01 past 160+ authentic Streetwear Culture assets.
 * Isolated into its own lazy Vite chunk (`chunk-streetwear-vectors`).
 */
export const STREETWEAR_CULTURE_EXPANSION_PACKS: PremiumGraphicPack[] = [
  {
    id: 'streetwear-graffiti-drop-2027',
    title: 'Streetwear Prints, Footwear & Graffiti',
    subtitle: '20 chunky sneakers, hoodie back-prints, wildstyle tags, iced watches, fitted caps & skate decks',
    accentColor: '#c4f135',
    badge: 'STREETWEAR',
    items: [
      {
        id: 'sw27-hightop-sneaker',
        name: 'Retro High-Top Sneaker Profile',
        keywords: ['streetwear', 'sneaker', 'shoe', 'hightop', 'footwear', 'drop', 'kicks'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 110"><path d="M20 76 L26 22 H66 L76 44 C94 52 128 54 156 64 C164 68 166 78 160 86 H20 Z" fill="#fafafa" stroke="#09090b" stroke-width="3.5" stroke-linejoin="round"/><path d="M18 82 H164 V94 H18 Z" fill="#c4f135" stroke="#09090b" stroke-width="3"/><path d="M26 22 H66 L72 38 H24 Z" fill="#ef4444"/><path d="M62 66 L112 56 L104 72 L56 76 Z" fill="#09090b"/><path d="M74 42 L86 38 M80 48 L92 44 M86 54 L98 50" stroke="#09090b" stroke-width="3" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'sw27-chunky-runner',
        name: 'Y2K Chunky Mesh Runner Shoe',
        keywords: ['streetwear', 'sneaker', 'runner', 'chunky', 'y2k', 'footwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 100"><path d="M16 68 C22 44 40 28 62 28 C82 28 96 44 128 48 C150 50 164 58 164 72 C164 82 146 88 118 88 H32 C18 88 12 80 16 68 Z" fill="#e4e4e7" stroke="#09090b" stroke-width="3.5"/><path d="M14 74 Q48 84 86 74 T164 74 L160 88 H24 Z" fill="#18181b"/><path d="M36 56 Q72 38 118 58" fill="none" stroke="#38bdf8" stroke-width="6" stroke-linecap="round"/><circle cx="52" cy="80" r="4" fill="#c4f135"/><circle cx="116" cy="80" r="5" fill="#c4f135"/></svg>`,
      },
      {
        id: 'sw27-boxy-hoodie-flat',
        name: 'Heavyweight Boxy Hoodie Silhouette',
        keywords: ['streetwear', 'hoodie', 'apparel', 'merch', 'boxy', 'garment'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 140"><path d="M52 16 C58 8 92 8 98 16 L114 34 L140 88 L118 98 L106 62 V126 H44 V62 L32 98 L10 88 L36 34 Z" fill="#18181b" stroke="#fafafa" stroke-width="3" stroke-linejoin="round"/><path d="M56 26 C64 38 86 38 94 26" fill="none" stroke="#c4f135" stroke-width="3"/><rect x="54" y="84" width="42" height="24" rx="4" fill="none" stroke="#52525b" stroke-width="2.5"/><line x1="68" y1="34" x2="66" y2="58" stroke="#fafafa" stroke-width="2.5"/><line x1="82" y1="34" x2="84" y2="58" stroke="#fafafa" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'sw27-fitted-cap',
        name: 'Flat-Brim Fitted Streetwear Cap',
        keywords: ['streetwear', 'cap', 'hat', 'fitted', 'hiphop', 'apparel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><path d="M24 72 C24 30 50 14 82 14 C114 14 134 32 136 68 Z" fill="#18181b" stroke="#fafafa" stroke-width="3"/><path d="M22 68 H148 C154 68 156 80 144 82 H24 C16 82 14 68 22 68 Z" fill="#ef4444" stroke="#fafafa" stroke-width="2.5"/><circle cx="82" cy="12" r="5" fill="#facc15"/><circle cx="96" cy="46" r="12" fill="none" stroke="#facc15" stroke-width="3"/></svg>`,
      },
      {
        id: 'sw27-ribbed-beanie',
        name: 'Cuffed Knit Streetwear Beanie',
        keywords: ['streetwear', 'beanie', 'knit', 'hat', 'winter', 'skate'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 120"><path d="M24 78 C24 30 42 14 65 14 C88 14 106 30 106 78 Z" fill="#f97316" stroke="#09090b" stroke-width="3"/><rect x="18" y="72" width="94" height="30" rx="8" fill="#ea580c" stroke="#09090b" stroke-width="3"/><g stroke="#9a3412" stroke-width="2.2"><line x1="42" y1="22" x2="36" y2="72"/><line x1="65" y1="14" x2="65" y2="72"/><line x1="88" y1="22" x2="94" y2="72"/></g><rect x="52" y="80" width="26" height="14" rx="2" fill="#09090b"/></svg>`,
      },
      {
        id: 'sw27-iced-watch',
        name: 'Iced-Out Octagon Luxury Watch',
        keywords: ['streetwear', 'watch', 'iced', 'luxury', 'gold', 'hiphop', 'jewelry'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 150"><defs><linearGradient id="sw27_6" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fef08a"/><stop offset="0.5" stop-color="#d4af37"/><stop offset="1" stop-color="#a16207"/></linearGradient></defs><rect x="34" y="6" width="42" height="32" rx="4" fill="url(#sw27_6)" stroke="#09090b" stroke-width="2.5"/><rect x="34" y="112" width="42" height="32" rx="4" fill="url(#sw27_6)" stroke="#09090b" stroke-width="2.5"/><polygon points="36,34 74,34 92,52 92,98 74,116 36,116 18,98 18,52" fill="url(#sw27_6)" stroke="#ffffff" stroke-width="2.5"/><circle cx="55" cy="75" r="24" fill="#0f172a" stroke="#facc15" stroke-width="2.5"/><line x1="55" y1="75" x2="55" y2="58" stroke="#fafafa" stroke-width="3.5" stroke-linecap="round"/><line x1="55" y1="75" x2="70" y2="75" stroke="#c4f135" stroke-width="3" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'sw27-cuban-chain-arc',
        name: 'Heavy Cuban Link Chain Arc',
        keywords: ['streetwear', 'chain', 'cuban', 'gold', 'jewelry', 'hiphop'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 86"><defs><linearGradient id="sw27_7" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fef9c3"/><stop offset="0.5" stop-color="#d4af37"/><stop offset="1" stop-color="#78350f"/></linearGradient></defs><g fill="none" stroke="url(#sw27_7)" stroke-width="9">${[18, 44, 70, 96, 122, 148].map((x, i) => `<ellipse cx="${x}" cy="${30 + Math.abs(i - 2.5) * 9}" rx="16" ry="10" transform="rotate(${(i - 2.5) * -10} ${x} ${30 + Math.abs(i - 2.5) * 9})"/>`).join('')}</g></svg>`,
      },
      {
        id: 'sw27-skate-deck',
        name: 'Graphic Street Skate Deck',
        keywords: ['streetwear', 'skateboard', 'deck', 'skate', 'graphic', 'merch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 170"><rect x="18" y="8" width="54" height="154" rx="27" fill="#18181b" stroke="#c4f135" stroke-width="3.5"/><polygon points="45,38 55,66 80,68 58,84 66,112 45,94 24,112 32,84 10,68 35,66" fill="#f43f5e"/><g fill="#fafafa"><circle cx="38" cy="34" r="2.2"/><circle cx="52" cy="34" r="2.2"/><circle cx="38" cy="44" r="2.2"/><circle cx="52" cy="44" r="2.2"/><circle cx="38" cy="126" r="2.2"/><circle cx="52" cy="126" r="2.2"/><circle cx="38" cy="136" r="2.2"/><circle cx="52" cy="136" r="2.2"/></g></svg>`,
      },
      {
        id: 'sw27-spray-can',
        name: 'Graffiti Aerosol Spray Can',
        keywords: ['streetwear', 'graffiti', 'spray', 'paint', 'art', 'street'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 150"><rect x="38" y="10" width="20" height="16" rx="3" fill="#fafafa" stroke="#09090b" stroke-width="2.5"/><path d="M24 44 C24 30 34 26 48 26 C62 26 72 30 72 44 Z" fill="#e4e4e7" stroke="#09090b" stroke-width="2.5"/><rect x="20" y="44" width="56" height="96" rx="6" fill="#18181b" stroke="#fafafa" stroke-width="3"/><rect x="20" y="64" width="56" height="44" fill="#c4f135"/><polygon points="48,70 53,82 66,84 56,92 59,104 48,97 37,104 40,92 30,84 43,82" fill="#09090b"/></svg>`,
      },
      {
        id: 'sw27-wildstyle-tag',
        name: 'Wildstyle Graffiti Crown Arrow',
        keywords: ['streetwear', 'graffiti', 'wildstyle', 'tag', 'arrow', 'hiphop'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 96"><path d="M12 66 L48 24 L68 46 L94 14 L116 48 L142 28 L134 18 L172 22 L156 58 L146 46 L112 78 L88 46 L62 78 L36 52 Z" fill="#c4f135" stroke="#09090b" stroke-width="4" stroke-linejoin="miter"/><path d="M22 78 H156" stroke="#f43f5e" stroke-width="5" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'sw27-backprint-globe',
        name: 'Hoodie Back-Print Globe Emblem',
        keywords: ['streetwear', 'backprint', 'hoodie', 'tee', 'globe', 'merch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><circle cx="70" cy="70" r="56" fill="none" stroke="#fafafa" stroke-width="3.5"/><circle cx="70" cy="70" r="36" fill="none" stroke="#c4f135" stroke-width="2.5"/><ellipse cx="70" cy="70" rx="18" ry="36" fill="none" stroke="#c4f135" stroke-width="2"/><ellipse cx="70" cy="70" rx="36" ry="14" fill="none" stroke="#c4f135" stroke-width="2"/><text x="70" y="29" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="11" letter-spacing="2" fill="#fafafa">WORLDWIDE</text><text x="70" y="121" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="11" letter-spacing="2" fill="#fafafa">COLLECTIVE</text></svg>`,
      },
      {
        id: 'sw27-flame-skull-patch',
        name: 'Moto Flame Racing Crest',
        keywords: ['streetwear', 'moto', 'racing', 'flame', 'patch', 'hoodie', 'tee'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 96"><path d="M75 10 L138 30 V60 C138 78 106 88 75 92 C44 88 12 78 12 60 V30 Z" fill="#09090b" stroke="#f97316" stroke-width="4"/><path d="M36 66 C44 40 58 28 64 20 C64 36 74 40 80 22 C86 38 102 42 114 66 Z" fill="#f97316"/><text x="75" y="76" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="13" letter-spacing="2" fill="#fafafa">SPEED 27</text></svg>`,
      },
      {
        id: 'sw27-varsity-chenille',
        name: 'Varsity Jacket Chenille Patch',
        keywords: ['streetwear', 'varsity', 'chenille', 'patch', 'letterman', 'merch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><polygon points="60,8 108,34 94,106 26,106 12,34" fill="#16a34a" stroke="#fef08a" stroke-width="5" stroke-linejoin="round"/><text x="60" y="76" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="48" fill="#fef08a" stroke="#09090b" stroke-width="2">K</text></svg>`,
      },
      {
        id: 'sw27-tour-date-block',
        name: 'World Tour Tee Back-Print Grid',
        keywords: ['streetwear', 'tour', 'tee', 'backprint', 'concert', 'merch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 120"><rect x="6" y="6" width="138" height="108" fill="none" stroke="#fafafa" stroke-width="3"/><rect x="6" y="6" width="138" height="28" fill="#fafafa"/><text x="75" y="25" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#09090b">WORLD TOUR 27</text><g font-family="monospace" font-weight="700" font-size="10" fill="#fafafa"><text x="18" y="54">LAGOS // LDN</text><text x="18" y="72">NYC // TOKYO</text><text x="18" y="90">ACCRA // JOBURG</text><text x="18" y="106" fill="#c4f135">NAIROBI // PARIS</text></g></svg>`,
      },
      {
        id: 'sw27-y2k-shades',
        name: 'Wraparound Cyber Speed Shades',
        keywords: ['streetwear', 'sunglasses', 'shades', 'y2k', 'cyber', 'fashion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 76"><defs><linearGradient id="sw27_15" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><path d="M10 26 C34 10 68 12 90 24 C112 12 146 10 170 26 C164 56 136 66 106 54 C96 50 84 50 74 54 C44 66 16 56 10 26 Z" fill="url(#sw27_15)" stroke="#fafafa" stroke-width="4"/></svg>`,
      },
      {
        id: 'sw27-crossbody-sling',
        name: 'Techwear Tactical Sling Bag',
        keywords: ['streetwear', 'bag', 'sling', 'crossbody', 'techwear', 'accessories'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><path d="M16 14 L52 54 M124 14 L88 54" stroke="#52525b" stroke-width="8" stroke-linecap="round"/><rect x="30" y="42" width="80" height="62" rx="14" fill="#18181b" stroke="#fafafa" stroke-width="3"/><line x1="34" y1="62" x2="106" y2="62" stroke="#c4f135" stroke-width="3.5"/><rect x="58" y="74" width="24" height="16" rx="3" fill="#27272a" stroke="#fafafa" stroke-width="2"/></svg>`,
      },
      {
        id: 'sw27-graffiti-drip-star',
        name: 'Dripping Chrome Spray Star',
        keywords: ['streetwear', 'graffiti', 'drip', 'star', 'tee', 'print'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140"><path d="M60 10 L72 44 L108 46 L80 68 L90 104 L60 84 L30 104 L40 68 L12 46 L48 44 Z" fill="#c4f135" stroke="#09090b" stroke-width="3.5"/><path d="M40 96 V126 M60 84 V132 M80 96 V118" stroke="#c4f135" stroke-width="7" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'sw27-drop-ticket',
        name: 'Exclusive Sneaker Drop Raffle Pass',
        keywords: ['streetwear', 'raffle', 'ticket', 'sneaker', 'drop', 'pass'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 76"><path d="M8 8 H162 V26 A12 12 0 0 0 162 50 V68 H8 V50 A12 12 0 0 0 8 26 Z" fill="#18181b" stroke="#c4f135" stroke-width="3"/><line x1="56" y1="10" x2="56" y2="66" stroke="#c4f135" stroke-width="2" stroke-dasharray="5 4"/><text x="110" y="34" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#fafafa">DROP PASS</text><text x="110" y="52" text-anchor="middle" font-family="monospace" font-size="10" fill="#c4f135">TIER 01 // VIP</text></svg>`,
      },
      {
        id: 'sw27-checker-heart-patch',
        name: 'Skate Checkerboard Heart',
        keywords: ['streetwear', 'skate', 'checkerboard', 'heart', 'patch', 'tee'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 100"><defs><clipPath id="sw27_19c"><path d="M55 90 C22 68 10 46 16 28 C22 12 40 12 55 28 C70 12 88 12 94 28 C100 46 88 68 55 90 Z"/></clipPath><pattern id="sw27_19p" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#fafafa"/><rect width="10" height="10" fill="#09090b"/><rect x="10" y="10" width="10" height="10" fill="#09090b"/></pattern></defs><rect width="110" height="100" fill="url(#sw27_19p)" clip-path="url(#sw27_19c)"/><path d="M55 90 C22 68 10 46 16 28 C22 12 40 12 55 28 C70 12 88 12 94 28 C100 46 88 68 55 90 Z" fill="none" stroke="#ef4444" stroke-width="4"/></svg>`,
      },
      {
        id: 'sw27-garment-spec-stamp',
        name: 'Capsule Collection 01 Seal',
        keywords: ['streetwear', 'capsule', 'collection', 'seal', 'merch', 'drop'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#09090b" stroke="#c4f135" stroke-width="4"/><circle cx="60" cy="60" r="42" fill="none" stroke="#fafafa" stroke-width="1.5" stroke-dasharray="5 3"/><text x="60" y="54" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#c4f135">CAPSULE</text><text x="60" y="76" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="22" fill="#fafafa">01</text></svg>`,
      },
    ],
  },
];
