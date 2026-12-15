import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * Collection 02 — Pan-African Contemporary Life Expansion (+54 bespoke studio assets across 3 country packs):
 * - South Africa Contemporary (Joburg & Cape Town, 18 assets)
 * - Kenya Contemporary (Nairobi & Coast, 18 assets)
 * - Ghana Contemporary (Accra & Kumasi, 18 assets)
 * Combined with Nigeria/Lagos 3D + editorial packs (66 assets), this brings Collection 02 to 120 assets
 * across Nigeria, South Africa, Kenya, and Ghana. Isolated into `chunk-african-contemporary`.
 */
export const PAN_AFRICAN_CONTEMPORARY_PACKS: PremiumGraphicPack[] = [
  // =========================================================================
  // 1. SOUTH AFRICA CONTEMPORARY (JOBURG & CAPE TOWN — 18 ASSETS)
  // =========================================================================
  {
    id: 'south-africa-contemporary-2027',
    title: 'South Africa Contemporary (SA)',
    subtitle: '18 Table Mountain, Soweto Towers, Bo-Kaap, Amapiano, Ndebele geometry, King Protea & braai culture',
    accentColor: '#eab308',
    badge: 'SOUTH AFRICA',
    items: [
      {
        id: 'za27-table-mountain',
        name: 'Table Mountain & Cableway Silhouette',
        keywords: ['south africa', 'sa', 'cape town', 'table mountain', 'landmark', 'architecture', 'africa'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 110"><defs><linearGradient id="za27_1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f97316"/><stop offset="1" stop-color="#fde047"/></linearGradient></defs><circle cx="132" cy="30" r="18" fill="url(#za27_1)"/><path d="M8 94 L38 42 H126 L154 66 L172 94 Z" fill="#1e293b" stroke="#facc15" stroke-width="2.5"/><path d="M44 42 H120 L114 54 H50 Z" fill="#f8fafc" fill-opacity="0.72"/><line x1="12" y1="78" x2="110" y2="34" stroke="#e2e8f0" stroke-width="1.5" stroke-dasharray="4 3"/><rect x="64" y="48" width="14" height="10" rx="2" fill="#facc15" stroke="#0f172a" stroke-width="1.5"/></svg>`,
      },
      {
        id: 'za27-soweto-towers',
        name: 'Soweto Orlando Twin Towers',
        keywords: ['south africa', 'sa', 'soweto', 'johannesburg', 'joburg', 'towers', 'architecture', 'mural'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><path d="M22 108 C30 74 30 42 26 16 H68 C64 42 64 74 72 108 Z" fill="#ef4444" stroke="#0f172a" stroke-width="2.5"/><path d="M28 52 H66 M26 74 H68" stroke="#facc15" stroke-width="6"/><path d="M88 108 C96 74 96 42 92 16 H134 C130 42 130 74 138 108 Z" fill="#2563eb" stroke="#0f172a" stroke-width="2.5"/><path d="M94 46 H132 M92 70 H134" stroke="#22c55e" stroke-width="6"/><line x1="65" y1="26" x2="95" y2="26" stroke="#fafafa" stroke-width="3"/></svg>`,
      },
      {
        id: 'za27-bokaap-houses',
        name: 'Bo-Kaap Colorful Row Houses',
        keywords: ['south africa', 'cape town', 'bokaap', 'houses', 'colorful', 'architecture', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 110"><rect x="10" y="34" width="48" height="66" fill="#ec4899" stroke="#0f172a" stroke-width="2.5"/><rect x="60" y="24" width="50" height="76" fill="#22c55e" stroke="#0f172a" stroke-width="2.5"/><rect x="112" y="38" width="48" height="62" fill="#f97316" stroke="#0f172a" stroke-width="2.5"/><g fill="#fafafa"><rect x="26" y="72" width="16" height="28"/><rect x="77" y="68" width="16" height="32"/><rect x="128" y="74" width="16" height="26"/><rect x="20" y="46" width="10" height="14"/><rect x="38" y="46" width="10" height="14"/><rect x="70" y="38" width="10" height="14"/><rect x="90" y="38" width="10" height="14"/><rect x="122" y="50" width="10" height="14"/><rect x="140" y="50" width="10" height="14"/></g></svg>`,
      },
      {
        id: 'za27-ndebele-geometry',
        name: 'Ndebele Geometric Heritage Tile',
        keywords: ['south africa', 'ndebele', 'pattern', 'geometric', 'art', 'fashion', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100"><rect x="4" y="4" width="132" height="92" fill="#fafafa" stroke="#0f172a" stroke-width="4"/><polygon points="70,12 126,50 70,88 14,50" fill="#ef4444" stroke="#0f172a" stroke-width="3.5"/><polygon points="70,26 106,50 70,74 34,50" fill="#facc15" stroke="#0f172a" stroke-width="3"/><polygon points="70,38 88,50 70,62 52,50" fill="#2563eb" stroke="#0f172a" stroke-width="2.5"/><rect x="10" y="10" width="20" height="14" fill="#22c55e" stroke="#0f172a" stroke-width="2"/><rect x="110" y="10" width="20" height="14" fill="#22c55e" stroke="#0f172a" stroke-width="2"/><rect x="10" y="76" width="20" height="14" fill="#2563eb" stroke="#0f172a" stroke-width="2"/><rect x="110" y="76" width="20" height="14" fill="#2563eb" stroke="#0f172a" stroke-width="2"/></svg>`,
      },
      {
        id: 'za27-king-protea',
        name: 'King Protea National Flower',
        keywords: ['south africa', 'protea', 'flower', 'botanical', 'cape town', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><path d="M60 122 V82" stroke="#15803d" stroke-width="6" stroke-linecap="round"/><path d="M60 88 C32 82 14 54 22 28 C38 38 48 56 60 88 Z" fill="#f43f5e"/><path d="M60 88 C88 82 106 54 98 28 C82 38 72 56 60 88 Z" fill="#f43f5e"/><path d="M60 84 C40 66 34 32 46 16 C56 30 60 52 60 84 Z" fill="#fb7185"/><path d="M60 84 C80 66 86 32 74 16 C64 30 60 52 60 84 Z" fill="#fb7185"/><path d="M60 18 L72 64 H48 Z" fill="#fef3c7" stroke="#f43f5e" stroke-width="2"/></svg>`,
      },
      {
        id: 'za27-amapiano-logdrum',
        name: 'Amapiano Log-Drum & Deck Crest',
        keywords: ['south africa', 'amapiano', 'music', 'dj', 'nightlife', 'joburg', 'yano'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 96"><rect x="6" y="10" width="148" height="76" rx="12" fill="#0f172a" stroke="#facc15" stroke-width="3"/><circle cx="42" cy="48" r="24" fill="#1e293b" stroke="#22c55e" stroke-width="3"/><circle cx="42" cy="48" r="7" fill="#facc15"/><circle cx="118" cy="48" r="24" fill="#1e293b" stroke="#22c55e" stroke-width="3"/><circle cx="118" cy="48" r="7" fill="#facc15"/><rect x="72" y="24" width="16" height="48" rx="4" fill="#27272a"/><rect x="76" y="34" width="8" height="10" fill="#ef4444"/><rect x="76" y="52" width="8" height="10" fill="#22c55e"/></svg>`,
      },
      {
        id: 'za27-quantum-taxi',
        name: 'Joburg Minibus Taxi Graphic',
        keywords: ['south africa', 'taxi', 'minibus', 'transport', 'joburg', 'street'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 96"><path d="M16 68 V34 C16 22 26 16 40 16 H128 C142 16 154 28 156 46 V68 Z" fill="#fafafa" stroke="#0f172a" stroke-width="3"/><rect x="26" y="24" width="32" height="20" rx="3" fill="#0f172a"/><rect x="64" y="24" width="32" height="20" rx="3" fill="#0f172a"/><rect x="102" y="24" width="36" height="20" rx="3" fill="#38bdf8"/><rect x="16" y="48" width="140" height="8" fill="#eab308"/><circle cx="44" cy="72" r="14" fill="#18181b" stroke="#fafafa" stroke-width="3"/><circle cx="126" cy="72" r="14" fill="#18181b" stroke="#fafafa" stroke-width="3"/></svg>`,
      },
      {
        id: 'za27-calabash-stadium',
        name: 'Joburg Calabash Stadium Emblem',
        keywords: ['south africa', 'stadium', 'soccer', 'football', 'joburg', 'architecture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 96"><defs><linearGradient id="za27_8" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a3412"/><stop offset="0.5" stop-color="#f97316"/><stop offset="1" stop-color="#7c2d12"/></linearGradient></defs><path d="M16 74 C22 30 48 16 85 16 C122 16 148 30 154 74 Z" fill="url(#za27_8)" stroke="#fde047" stroke-width="2.5"/><ellipse cx="85" cy="26" rx="52" ry="10" fill="#0f172a" stroke="#fde047" stroke-width="2"/><path d="M24 54 H146 M20 66 H150" stroke="#7c2d12" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'za27-ponte-tower',
        name: 'Joburg Cylindrical Skyline Tower',
        keywords: ['south africa', 'johannesburg', 'ponte', 'skyline', 'architecture', 'urban'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140"><rect x="26" y="20" width="58" height="110" rx="6" fill="#334155" stroke="#fafafa" stroke-width="2.5"/><rect x="22" y="10" width="66" height="14" rx="3" fill="#ef4444"/>${[34, 48, 62, 76, 90, 104, 118].map((y) => `<line x1="32" y1="${y}" x2="78" y2="${y}" stroke="#facc15" stroke-width="2.5" stroke-dasharray="6 4"/>`).join('')}</svg>`,
      },
      {
        id: 'za27-shweshwe-fan',
        name: 'Indigo Shweshwe Textile Motif',
        keywords: ['south africa', 'shweshwe', 'fabric', 'textile', 'fashion', 'indigo'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#1e3a8a" stroke="#fafafa" stroke-width="3"/><circle cx="60" cy="60" r="36" fill="none" stroke="#93c5fd" stroke-width="2.5" stroke-dasharray="4 4"/><circle cx="60" cy="60" r="22" fill="none" stroke="#fafafa" stroke-width="2.5" stroke-dasharray="3 3"/><circle cx="60" cy="60" r="10" fill="#facc15"/></svg>`,
      },
      {
        id: 'za27-braai-grill',
        name: 'Shisa Nyama Braai Grill',
        keywords: ['south africa', 'braai', 'shisa nyama', 'bbq', 'food', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 120"><path d="M24 58 H106 A41 34 0 0 1 24 58 Z" fill="#18181b" stroke="#f97316" stroke-width="3"/><line x1="20" y1="54" x2="110" y2="54" stroke="#e2e8f0" stroke-width="4"/><path d="M44 46 Q38 30 48 18 M65 44 Q59 26 69 12 M86 46 Q80 30 90 18" fill="none" stroke="#f97316" stroke-width="4" stroke-linecap="round"/><path d="M40 88 L30 112 M90 88 L100 112" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'za27-bunny-chow',
        name: 'Durban Bunny Chow Curry Loaf',
        keywords: ['south africa', 'durban', 'bunny chow', 'food', 'curry', 'streetfood'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110"><rect x="18" y="34" width="104" height="64" rx="14" fill="#d97706" stroke="#78350f" stroke-width="3"/><ellipse cx="70" cy="36" rx="42" ry="18" fill="#fef3c7" stroke="#b45309" stroke-width="3"/><ellipse cx="70" cy="36" rx="30" ry="11" fill="#dc2626"/><circle cx="58" cy="35" r="4" fill="#facc15"/><circle cx="76" cy="37" r="4.5" fill="#22c55e"/><circle cx="84" cy="33" r="3.5" fill="#facc15"/></svg>`,
      },
      {
        id: 'za27-rooibos-cup',
        name: 'Cape Rooibos Tea Cup',
        keywords: ['south africa', 'rooibos', 'tea', 'cape', 'drink', 'hospitality'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 100"><path d="M24 34 H92 V64 A26 26 0 0 1 66 90 H50 A26 26 0 0 1 24 64 Z" fill="#fafafa" stroke="#18181b" stroke-width="3"/><path d="M92 42 H104 A12 12 0 0 1 104 66 H92" fill="none" stroke="#fafafa" stroke-width="6"/><ellipse cx="58" cy="34" rx="32" ry="8" fill="#b91c1c"/><path d="M46 20 Q42 10 50 6 M66 20 Q62 10 70 6" fill="none" stroke="#f97316" stroke-width="3" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'za27-vuvuzela-horn',
        name: 'Matchday Vuvuzela Horn',
        keywords: ['south africa', 'vuvuzela', 'soccer', 'matchday', 'music', 'sports'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 80"><polygon points="16,46 114,26 144,12 150,62 114,48 16,52" fill="#22c55e" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/><ellipse cx="147" cy="37" rx="8" ry="25" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'za27-sa-flag-ribbon',
        name: 'SA Rainbow Nation Ribbon',
        keywords: ['south africa', 'sa', 'flag', 'ribbon', 'heritage', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect x="6" y="8" width="148" height="36" fill="#ef4444"/><rect x="6" y="46" width="148" height="36" fill="#1d4ed8"/><polygon points="6,8 68,45 6,82" fill="#0f172a"/><path d="M6 16 L58 45 L6 74 M58 45 H154" fill="none" stroke="#16a34a" stroke-width="14"/><path d="M6 16 L58 45 L6 74" fill="none" stroke="#facc15" stroke-width="4"/></svg>`,
      },
      {
        id: 'za27-joburg-stamp',
        name: 'JOBURG / CPT Culture Stamp',
        keywords: ['south africa', 'joburg', 'cape town', 'stamp', 'streetwear', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 64"><rect x="4" y="4" width="142" height="56" rx="10" fill="#0f172a" stroke="#facc15" stroke-width="3"/><text x="75" y="30" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#facc15">JOBURG // CPT</text><text x="75" y="48" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#22c55e">MZANSI STUDIO 2027</text></svg>`,
      },
      {
        id: 'za27-gold-bullion',
        name: 'Jozi Gold Bullion Emblem',
        keywords: ['south africa', 'gold', 'johannesburg', 'egoli', 'wealth', 'luxury'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 86"><defs><linearGradient id="za27_17" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fef08a"/><stop offset="0.5" stop-color="#d97706"/><stop offset="1" stop-color="#facc15"/></linearGradient></defs><polygon points="28,18 122,18 142,68 8,68" fill="url(#za27_17)" stroke="#78350f" stroke-width="3"/><polygon points="36,26 114,26 124,54 26,54" fill="#fef9c3" fill-opacity="0.45"/><text x="75" y="46" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="13" fill="#78350f">EGOLI 999</text></svg>`,
      },
      {
        id: 'za27-cape-wheel',
        name: 'Cape Waterfront Ferris Wheel',
        keywords: ['south africa', 'cape town', 'ferris wheel', 'waterfront', 'landmark', 'travel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><circle cx="60" cy="54" r="40" fill="none" stroke="#fafafa" stroke-width="3.5"/><circle cx="60" cy="54" r="24" fill="none" stroke="#38bdf8" stroke-width="2"/><g stroke="#94a3b8" stroke-width="2">${[0, 45, 90, 135].map((d) => `<line x1="60" y1="14" x2="60" y2="94" transform="rotate(${d} 60 54)"/>`).join('')}</g><polygon points="30,118 60,54 90,118" fill="none" stroke="#facc15" stroke-width="4" stroke-linejoin="round"/></svg>`,
      },
    ],
  },

  // =========================================================================
  // 2. KENYA CONTEMPORARY (NAIROBI & COAST — 18 ASSETS)
  // =========================================================================
  {
    id: 'kenya-nairobi-contemporary-2027',
    title: 'Kenya Contemporary (Nairobi)',
    subtitle: '18 Nairobi Matatu art, KICC tower, Maasai shuka, Silicon Savannah fintech, nyama choma & Lamu',
    accentColor: '#16a34a',
    badge: 'KENYA',
    items: [
      {
        id: 'ke27-nairobi-matatu',
        name: 'Nairobi Graffiti Matatu (Nganya)',
        keywords: ['kenya', 'nairobi', 'matatu', 'nganya', 'bus', 'transport', 'street', 'africa'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 100"><defs><linearGradient id="ke27_1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#facc15"/><stop offset="0.5" stop-color="#ef4444"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs><rect x="12" y="18" width="156" height="58" rx="10" fill="url(#ke27_1)" stroke="#0f172a" stroke-width="3.5"/><rect x="22" y="26" width="34" height="22" rx="3" fill="#0f172a"/><rect x="62" y="26" width="34" height="22" rx="3" fill="#0f172a"/><rect x="102" y="26" width="34" height="22" rx="3" fill="#0f172a"/><rect x="142" y="26" width="18" height="22" rx="3" fill="#22d3ee"/><polygon points="22,68 48,54 74,68 100,54 126,68 152,54 152,72 22,72" fill="#0f172a"/><circle cx="46" cy="78" r="14" fill="#18181b" stroke="#c4f135" stroke-width="3.5"/><circle cx="134" cy="78" r="14" fill="#18181b" stroke="#c4f135" stroke-width="3.5"/></svg>`,
      },
      {
        id: 'ke27-kicc-tower',
        name: 'KICC Nairobi Landmark Tower',
        keywords: ['kenya', 'nairobi', 'kicc', 'tower', 'skyline', 'architecture', 'landmark'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140"><rect x="36" y="20" width="38" height="106" fill="#d97757" stroke="#0f172a" stroke-width="2.5"/><ellipse cx="55" cy="20" rx="28" ry="8" fill="#fafafa" stroke="#0f172a" stroke-width="2.5"/><polygon points="16,126 36,96 36,126" fill="#9a3412"/><polygon points="94,126 74,96 74,126" fill="#9a3412"/>${[34, 48, 62, 76, 90, 104].map((y) => `<line x1="40" y1="${y}" x2="70" y2="${y}" stroke="#0f172a" stroke-width="2"/>`).join('')}</svg>`,
      },
      {
        id: 'ke27-maasai-shuka',
        name: 'Maasai Shuka Heritage Plaid',
        keywords: ['kenya', 'maasai', 'shuka', 'plaid', 'textile', 'fashion', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="6" y="6" width="108" height="108" rx="8" fill="#dc2626"/><g fill="#1d4ed8" fill-opacity="0.72"><rect x="26" y="6" width="14" height="108"/><rect x="78" y="6" width="14" height="108"/><rect x="6" y="26" width="108" height="14"/><rect x="6" y="78" width="108" height="14"/></g><g stroke="#0f172a" stroke-width="3"><line x1="56" y1="6" x2="56" y2="114"/><line x1="6" y1="56" x2="114" y2="56"/></g><g stroke="#fafafa" stroke-width="1.5"><line x1="33" y1="6" x2="33" y2="114"/><line x1="6" y1="33" x2="114" y2="33"/></g></svg>`,
      },
      {
        id: 'ke27-maasai-collar',
        name: 'Maasai Beaded Collar Disc',
        keywords: ['kenya', 'maasai', 'beads', 'jewelry', 'collar', 'fashion', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#ef4444" stroke="#0f172a" stroke-width="3"/><circle cx="60" cy="60" r="42" fill="none" stroke="#facc15" stroke-width="6" stroke-dasharray="6 4"/><circle cx="60" cy="60" r="32" fill="none" stroke="#2563eb" stroke-width="6" stroke-dasharray="5 3"/><circle cx="60" cy="60" r="22" fill="#0f172a" stroke="#22c55e" stroke-width="4"/></svg>`,
      },
      {
        id: 'ke27-mobile-money',
        name: 'Silicon Savannah Mobile Pay',
        keywords: ['kenya', 'nairobi', 'fintech', 'mobile money', 'mpesa', 'tech', 'payment'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140"><rect x="18" y="8" width="74" height="124" rx="14" fill="#0f172a" stroke="#22c55e" stroke-width="3.5"/><rect x="26" y="22" width="58" height="84" rx="6" fill="#052e16"/><circle cx="55" cy="58" r="20" fill="#22c55e"/><polyline points="45,58 52,65 66,49" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><text x="55" y="96" text-anchor="middle" font-family="monospace" font-weight="900" font-size="11" fill="#86efac">KES SENT</text></svg>`,
      },
      {
        id: 'ke27-nyama-choma',
        name: 'Nyama Choma & Kachumbari Board',
        keywords: ['kenya', 'nyama choma', 'food', 'grill', 'meat', 'nairobi', 'hospitality'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect x="10" y="18" width="140" height="68" rx="18" fill="#92400e" stroke="#451a03" stroke-width="3"/><rect x="24" y="30" width="46" height="22" rx="8" fill="#7c2d12"/><rect x="34" y="56" width="48" height="20" rx="8" fill="#7c2d12"/><path d="M28 36 L66 46 M38 60 L78 70" stroke="#451a03" stroke-width="3"/><circle cx="114" cy="52" r="24" fill="#fafafa"/><circle cx="108" cy="48" r="6" fill="#ef4444"/><circle cx="122" cy="54" r="5" fill="#22c55e"/><circle cx="114" cy="60" r="4.5" fill="#facc15"/></svg>`,
      },
      {
        id: 'ke27-kenya-aa-coffee',
        name: 'Kenyan AA Coffee Pour-Over',
        keywords: ['kenya', 'coffee', 'aa', 'cafe', 'barista', 'drink', 'export'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><polygon points="24,18 96,18 70,56 50,56" fill="#fafafa" stroke="#0f172a" stroke-width="3"/><path d="M40 56 H80 L92 114 H28 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="3"/><path d="M32 92 H88 L92 114 H28 Z" fill="#451a03"/><path d="M84 68 H98 A12 12 0 0 1 98 92 H88" fill="none" stroke="#0f172a" stroke-width="4"/></svg>`,
      },
      {
        id: 'ke27-lamu-dhow',
        name: 'Lamu Swahili Coast Dhow Boat',
        keywords: ['kenya', 'lamu', 'mombasa', 'dhow', 'sail', 'coast', 'travel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 120"><path d="M20 92 Q75 112 134 90 L122 108 H32 Z" fill="#78350f" stroke="#0f172a" stroke-width="2.5"/><line x1="74" y1="92" x2="74" y2="18" stroke="#fafafa" stroke-width="3.5"/><path d="M74 18 C110 34 122 62 118 82 L74 74 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="2.5"/><path d="M12 112 Q45 104 75 112 T138 112" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'ke27-acacia-sunset',
        name: 'Savannah Acacia Golden Sunset',
        keywords: ['kenya', 'savannah', 'acacia', 'safari', 'nature', 'sunset', 'travel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110"><circle cx="80" cy="54" r="38" fill="#f97316"/><path d="M80 96 V56 M80 62 L52 44 M80 62 L108 44" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/><ellipse cx="80" cy="40" rx="58" ry="12" fill="#0f172a"/><rect x="10" y="94" width="140" height="8" rx="4" fill="#0f172a"/></svg>`,
      },
      {
        id: 'ke27-safari-4x4',
        name: 'Nairobi Safari 4x4 Cruiser',
        keywords: ['kenya', 'safari', '4x4', 'cruiser', 'travel', 'transport', 'adventure'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 96"><path d="M18 68 V34 H104 L126 42 H152 V68 Z" fill="#d6c59a" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/><rect x="28" y="40" width="28" height="16" fill="#0f172a"/><rect x="64" y="40" width="32" height="16" fill="#0f172a"/><line x1="22" y1="26" x2="100" y2="26" stroke="#18181b" stroke-width="4"/><circle cx="46" cy="72" r="15" fill="#18181b" stroke="#fafafa" stroke-width="3.5"/><circle cx="126" cy="72" r="15" fill="#18181b" stroke="#fafafa" stroke-width="3.5"/></svg>`,
      },
      {
        id: 'ke27-shield-emblem',
        name: 'East African Heritage Shield',
        keywords: ['kenya', 'shield', 'heritage', 'emblem', 'culture', 'crest'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130"><path d="M50 8 C74 20 86 44 86 65 C86 86 74 110 50 122 C26 110 14 86 14 65 C14 44 26 20 50 8 Z" fill="#dc2626" stroke="#fafafa" stroke-width="3.5"/><path d="M50 8 V122" stroke="#0f172a" stroke-width="14"/><path d="M50 18 V112" stroke="#fafafa" stroke-width="3" stroke-dasharray="6 4"/><circle cx="50" cy="65" r="9" fill="#22c55e" stroke="#fafafa" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'ke27-marathon-runner',
        name: 'East Africa Champion Runner Crest',
        keywords: ['kenya', 'marathon', 'running', 'athletics', 'sports', 'champion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#0f172a" stroke="#16a34a" stroke-width="4"/><circle cx="68" cy="30" r="8" fill="#facc15"/><path d="M36 52 L58 44 L78 56 M58 44 L50 70 L32 88 M50 70 L72 78 L84 96" fill="none" stroke="#fafafa" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      },
      {
        id: 'ke27-masala-chai',
        name: 'Spiced Kenyan Chai & Mandazi',
        keywords: ['kenya', 'chai', 'mandazi', 'breakfast', 'food', 'cafe'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 100"><path d="M16 40 H74 V70 A20 20 0 0 1 54 90 H36 A20 20 0 0 1 16 70 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="3"/><ellipse cx="45" cy="40" rx="27" ry="7" fill="#b45309"/><polygon points="88,84 114,34 142,84" fill="#d97706" stroke="#78350f" stroke-width="3" stroke-linejoin="round"/></svg>`,
      },
      {
        id: 'ke27-nairobi-stamp',
        name: 'NAIROBI 254 Culture Stamp',
        keywords: ['kenya', 'nairobi', '254', 'stamp', 'streetwear', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 64"><rect x="4" y="4" width="142" height="56" rx="10" fill="#0f172a" stroke="#ef4444" stroke-width="3"/><text x="75" y="30" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#fafafa">NAIROBI 254</text><text x="75" y="48" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#22c55e">SILICON SAVANNAH</text></svg>`,
      },
      {
        id: 'ke27-lamu-arch-door',
        name: 'Swahili Carved Arch Portal',
        keywords: ['kenya', 'lamu', 'swahili', 'door', 'arch', 'architecture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130"><path d="M14 120 V48 C14 26 32 14 50 10 C68 14 86 26 86 48 V120 Z" fill="#78350f" stroke="#facc15" stroke-width="3"/><line x1="50" y1="14" x2="50" y2="120" stroke="#451a03" stroke-width="3"/><circle cx="38" cy="70" r="3.5" fill="#facc15"/><circle cx="62" cy="70" r="3.5" fill="#facc15"/></svg>`,
      },
      {
        id: 'ke27-kikoy-stripes',
        name: 'Coastal Kikoy Woven Swatch',
        keywords: ['kenya', 'kikoy', 'fabric', 'stripes', 'coast', 'fashion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90"><rect x="6" y="8" width="128" height="74" rx="6" fill="#0ea5e9"/><rect x="6" y="20" width="128" height="10" fill="#facc15"/><rect x="6" y="36" width="128" height="8" fill="#16a34a"/><rect x="6" y="52" width="128" height="12" fill="#ef4444"/><rect x="6" y="68" width="128" height="6" fill="#fafafa"/></svg>`,
      },
      {
        id: 'ke27-mount-kenya',
        name: 'Mount Kenya Twin Peaks',
        keywords: ['kenya', 'mountain', 'peaks', 'nature', 'landscape', 'travel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><polygon points="10,92 66,18 118,92" fill="#334155"/><polygon points="56,92 108,24 152,92" fill="#1e293b"/><polygon points="66,18 52,40 66,34 80,40" fill="#fafafa"/><polygon points="108,24 96,44 108,38 120,44" fill="#fafafa"/></svg>`,
      },
      {
        id: 'ke27-nairobi-tech-hub',
        name: 'Nairobi Tech Hub Skyline',
        keywords: ['kenya', 'nairobi', 'skyline', 'tech', 'architecture', 'business'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110"><rect x="16" y="48" width="24" height="52" fill="#334155"/><rect x="46" y="22" width="28" height="78" fill="#16a34a"/><rect x="80" y="36" width="26" height="64" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><rect x="112" y="14" width="32" height="86" fill="#ef4444"/><line x1="8" y1="100" x2="152" y2="100" stroke="#fafafa" stroke-width="3"/></svg>`,
      },
    ],
  },

  // =========================================================================
  // 3. GHANA CONTEMPORARY (ACCRA & KUMASI — 18 ASSETS)
  // =========================================================================
  {
    id: 'ghana-accra-contemporary-2027',
    title: 'Ghana Contemporary (Accra)',
    subtitle: '18 Black Star Gate, Kente weaves, Adinkra gold symbols, Jamestown lighthouse, Waakye & cocoa',
    accentColor: '#f59e0b',
    badge: 'GHANA',
    items: [
      {
        id: 'gh27-black-star-gate',
        name: 'Accra Black Star Independence Arch',
        keywords: ['ghana', 'accra', 'black star', 'independence', 'arch', 'landmark', 'architecture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect x="18" y="34" width="124" height="22" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/><rect x="26" y="56" width="32" height="54" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.5"/><rect x="102" y="56" width="32" height="54" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.5"/><polygon points="80,6 85,18 98,18 88,26 92,38 80,30 68,38 72,26 62,18 75,18" fill="#0f172a"/><rect x="26" y="42" width="108" height="6" fill="#facc15"/></svg>`,
      },
      {
        id: 'gh27-kente-royal-weave',
        name: 'Royal Ashanti Kente Weave Block',
        keywords: ['ghana', 'kente', 'ashanti', 'kumasi', 'fabric', 'textile', 'fashion', 'gold'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100"><rect x="4" y="4" width="132" height="92" fill="#eab308" stroke="#0f172a" stroke-width="3"/><rect x="4" y="20" width="132" height="14" fill="#16a34a"/><rect x="4" y="66" width="132" height="14" fill="#dc2626"/><rect x="40" y="4" width="22" height="92" fill="#0f172a"/><rect x="78" y="4" width="22" height="92" fill="#0f172a"/><g fill="#facc15"><rect x="44" y="14" width="14" height="8"/><rect x="44" y="46" width="14" height="8"/><rect x="44" y="78" width="14" height="8"/><rect x="82" y="30" width="14" height="8"/><rect x="82" y="62" width="14" height="8"/></g></svg>`,
      },
      {
        id: 'gh27-adinkra-gye-nyame',
        name: 'Gold Adinkra Medallion Emblem',
        keywords: ['ghana', 'adinkra', 'gold', 'symbol', 'heritage', 'culture', 'luxury'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><circle cx="55" cy="55" r="46" fill="#0f172a" stroke="#d4af37" stroke-width="4"/><circle cx="55" cy="55" r="36" fill="none" stroke="#d4af37" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M34 38 C34 22 76 22 76 38 C76 52 55 55 55 55 C55 55 34 58 34 72 C34 88 76 88 76 72" fill="none" stroke="#facc15" stroke-width="7" stroke-linecap="round"/><circle cx="55" cy="36" r="5" fill="#facc15"/><circle cx="55" cy="74" r="5" fill="#facc15"/></svg>`,
      },
      {
        id: 'gh27-adinkra-sankofa',
        name: 'Sankofa Heritage Heart Crest',
        keywords: ['ghana', 'sankofa', 'adinkra', 'heart', 'gold', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><path d="M55 96 C24 74 16 52 22 34 C28 18 46 18 55 34 C64 18 82 18 88 34 C94 52 86 74 55 96 Z" fill="none" stroke="#facc15" stroke-width="6.5"/><path d="M36 44 C36 32 48 32 55 44 C62 32 74 32 74 44" fill="none" stroke="#facc15" stroke-width="4" stroke-linecap="round"/><circle cx="55" cy="64" r="7" fill="#facc15"/></svg>`,
      },
      {
        id: 'gh27-jamestown-lighthouse',
        name: 'Jamestown Accra Lighthouse',
        keywords: ['ghana', 'accra', 'jamestown', 'lighthouse', 'landmark', 'architecture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140"><polygon points="36,128 44,34 66,34 74,128" fill="#fafafa" stroke="#0f172a" stroke-width="2.5"/><polygon points="41,66 69,66 71,90 39,90" fill="#ef4444"/><rect x="42" y="22" width="26" height="14" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/><polygon points="38,22 55,8 72,22" fill="#ef4444" stroke="#0f172a" stroke-width="2.5"/><path d="M20 28 L38 28 M72 28 L90 28" stroke="#facc15" stroke-width="3" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'gh27-accra-trotro',
        name: 'Accra Tro-Tro Minibus',
        keywords: ['ghana', 'accra', 'trotro', 'bus', 'transport', 'street'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 96"><rect x="14" y="20" width="142" height="54" rx="10" fill="#fafafa" stroke="#0f172a" stroke-width="3"/><rect x="14" y="50" width="142" height="8" fill="#ef4444"/><rect x="14" y="58" width="142" height="6" fill="#facc15"/><rect x="24" y="28" width="32" height="18" rx="3" fill="#0f172a"/><rect x="64" y="28" width="32" height="18" rx="3" fill="#0f172a"/><rect x="104" y="28" width="42" height="18" rx="3" fill="#38bdf8"/><circle cx="44" cy="76" r="14" fill="#18181b" stroke="#16a34a" stroke-width="3"/><circle cx="126" cy="76" r="14" fill="#18181b" stroke="#16a34a" stroke-width="3"/></svg>`,
      },
      {
        id: 'gh27-bolga-basket',
        name: 'Woven Bolga Market Basket',
        keywords: ['ghana', 'bolga', 'basket', 'craft', 'market', 'makola', 'fashion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><path d="M40 50 C40 14 100 14 100 50" fill="none" stroke="#92400e" stroke-width="7" stroke-linecap="round"/><path d="M18 52 H122 L106 106 H34 Z" fill="#fef3c7" stroke="#92400e" stroke-width="3"/><path d="M22 68 H118 M28 84 H112" stroke="#dc2626" stroke-width="5"/><path d="M25 76 H115" stroke="#16a34a" stroke-width="4"/></svg>`,
      },
      {
        id: 'gh27-cocoa-pod',
        name: 'Ghana Golden Cocoa Pod',
        keywords: ['ghana', 'cocoa', 'chocolate', 'agriculture', 'food', 'gold'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 130"><defs><linearGradient id="gh27_8" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#facc15"/><stop offset="1" stop-color="#b45309"/></linearGradient></defs><path d="M55 14 C82 28 90 66 76 102 C68 116 55 122 55 122 C55 122 42 116 34 102 C20 66 28 28 55 14 Z" fill="url(#gh27_8)" stroke="#78350f" stroke-width="3"/><path d="M55 16 V118 M40 28 C34 60 36 86 48 112 M70 28 C76 60 74 86 62 112" fill="none" stroke="#78350f" stroke-width="2.2"/></svg>`,
      },
      {
        id: 'gh27-waakye-bowl',
        name: 'Accra Waakye & Plantain Leaf Bowl',
        keywords: ['ghana', 'waakye', 'food', 'plantain', 'accra', 'meal', 'hospitality'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110"><path d="M16 54 H124 A54 46 0 0 1 16 54 Z" fill="#16a34a" stroke="#0f172a" stroke-width="3"/><ellipse cx="70" cy="52" rx="50" ry="20" fill="#7c2d12"/><ellipse cx="52" cy="48" rx="18" ry="10" fill="#f59e0b"/><circle cx="90" cy="52" r="10" fill="#fafafa"/><circle cx="90" cy="52" r="5" fill="#facc15"/></svg>`,
      },
      {
        id: 'gh27-sobolo-bottle',
        name: 'Chilled Sobolo Hibiscus Bottle',
        keywords: ['ghana', 'sobolo', 'hibiscus', 'drink', 'accra', 'beverage'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 140"><rect x="34" y="10" width="22" height="14" rx="3" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/><path d="M36 24 H54 L66 54 V122 A10 10 0 0 1 56 132 H34 A10 10 0 0 1 24 122 V54 Z" fill="#9f1239" stroke="#0f172a" stroke-width="3"/><rect x="28" y="68" width="34" height="30" rx="4" fill="#fef3c7"/><text x="45" y="87" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="9" fill="#9f1239">SOBOLO</text></svg>`,
      },
      {
        id: 'gh27-djembe-drum',
        name: 'Carved West African Djembe Drum',
        keywords: ['ghana', 'djembe', 'drum', 'music', 'highlife', 'afrobeats', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 130"><path d="M22 22 H88 L72 74 L78 118 H32 L38 74 Z" fill="#92400e" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/><ellipse cx="55" cy="22" rx="33" ry="10" fill="#fef3c7" stroke="#0f172a" stroke-width="3"/><path d="M26 28 L38 70 M42 30 L48 72 M68 30 L62 72 M84 28 L72 70" stroke="#facc15" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'gh27-kelewele-cone',
        name: 'Spiced Kelewele Plantain Cone',
        keywords: ['ghana', 'kelewele', 'plantain', 'streetfood', 'accra', 'food'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 130"><polygon points="24,48 86,48 55,122" fill="#d6c59a" stroke="#78350f" stroke-width="3" stroke-linejoin="round"/><circle cx="42" cy="40" r="12" fill="#ea580c"/><circle cx="64" cy="36" r="13" fill="#d97706"/><circle cx="52" cy="24" r="11" fill="#f59e0b"/><circle cx="72" cy="46" r="10" fill="#b45309"/></svg>`,
      },
      {
        id: 'gh27-accra-stamp',
        name: 'ACCRA 233 Detty December Stamp',
        keywords: ['ghana', 'accra', '233', 'december', 'stamp', 'nightlife', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 64"><rect x="4" y="4" width="142" height="56" rx="10" fill="#0f172a" stroke="#facc15" stroke-width="3"/><text x="75" y="30" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#facc15">ACCRA 233</text><text x="75" y="48" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#ef4444">GOLD COAST STUDIO</text></svg>`,
      },
      {
        id: 'gh27-golden-stool',
        name: 'Ashanti Royal Stool Silhouette',
        keywords: ['ghana', 'ashanti', 'kumasi', 'gold', 'royal', 'heritage'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110"><path d="M16 24 Q70 46 124 24 L118 38 Q70 58 22 38 Z" fill="#facc15" stroke="#78350f" stroke-width="2.5"/><rect x="54" y="42" width="32" height="46" fill="#eab308" stroke="#78350f" stroke-width="2.5"/><rect x="26" y="88" width="88" height="12" rx="3" fill="#d97706" stroke="#78350f" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'gh27-highlife-guitar',
        name: 'Accra Highlife Acoustic Guitar',
        keywords: ['ghana', 'highlife', 'guitar', 'music', 'afrobeats', 'concert'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><line x1="68" y1="52" x2="104" y2="16" stroke="#facc15" stroke-width="7" stroke-linecap="round"/><circle cx="42" cy="78" r="26" fill="#d97706" stroke="#0f172a" stroke-width="3"/><circle cx="62" cy="58" r="18" fill="#d97706" stroke="#0f172a" stroke-width="3"/><circle cx="52" cy="68" r="8" fill="#0f172a"/></svg>`,
      },
      {
        id: 'gh27-ghana-star-crest',
        name: 'Black Star Tricolor Crest',
        keywords: ['ghana', 'black star', 'flag', 'crest', 'sports', 'culture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><clipPath id="gh27_16c"><circle cx="60" cy="60" r="48"/></clipPath><g clip-path="url(#gh27_16c)"><rect x="10" y="10" width="100" height="34" fill="#ef4444"/><rect x="10" y="44" width="100" height="32" fill="#facc15"/><rect x="10" y="76" width="100" height="34" fill="#16a34a"/></g><polygon points="60,46 64,56 75,56 66,62 69,73 60,67 51,73 54,62 45,56 56,56" fill="#0f172a"/><circle cx="60" cy="60" r="48" fill="none" stroke="#fafafa" stroke-width="3"/></svg>`,
      },
      {
        id: 'gh27-cowrie-shell',
        name: 'Cowrie Shell Coastal Accent',
        keywords: ['ghana', 'west africa', 'cowrie', 'shell', 'fashion', 'jewelry'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120"><ellipse cx="45" cy="60" rx="28" ry="44" fill="#fef3c7" stroke="#92400e" stroke-width="3.5"/><line x1="45" y1="24" x2="45" y2="96" stroke="#78350f" stroke-width="4.5" stroke-linecap="round"/><g stroke="#92400e" stroke-width="2.2">${[36, 48, 60, 72, 84].map((y) => `<line x1="36" y1="${y}" x2="54" y2="${y}"/>`).join('')}</g></svg>`,
      },
      {
        id: 'gh27-accra-palm-sunset',
        name: 'Labadi Beach Palm Sunset',
        keywords: ['ghana', 'accra', 'labadi', 'beach', 'palm', 'sunset', 'travel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><circle cx="70" cy="60" r="42" fill="#f97316"/><path d="M74 106 Q72 72 64 46" fill="none" stroke="#0f172a" stroke-width="6" stroke-linecap="round"/><path d="M64 46 Q40 34 26 48 M64 46 Q46 22 36 22 M64 46 Q88 30 104 42 M64 46 Q84 18 96 20" fill="none" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round"/></svg>`,
      },
    ],
  },
];
