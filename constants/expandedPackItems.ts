import type { PremiumGraphicAsset, PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * Curated expansion assets bringing every 6-item and 8-item category in
 * PREMIUM_GRAPHIC_PACKS up to a minimum of 12 bespoke vector assets each
 * (+98 expansion items), plus 2 new 2026 design trend vector packs (+24 items).
 */
export const EXPANDED_PACK_ITEMS: Record<string, PremiumGraphicAsset[]> = {
  'laser-gradient': [
    {
      id: 'lg-prism-ring',
      name: 'Holographic Orbit Ring',
      keywords: ['laser', 'ring', 'orbit', 'holographic', 'y2k', '2026'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="lgx_1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#f472b6"/></linearGradient></defs><ellipse cx="50" cy="50" rx="42" ry="18" transform="rotate(-24 50 50)" fill="none" stroke="url(#lgx_1)" stroke-width="4"/><ellipse cx="50" cy="50" rx="42" ry="18" transform="rotate(24 50 50)" fill="none" stroke="url(#lgx_1)" stroke-width="2.5" opacity="0.75"/><circle cx="50" cy="50" r="8" fill="url(#lgx_1)"/></svg>`,
    },
    {
      id: 'lg-prism-diamond',
      name: 'Dichroic Diamond Cut',
      keywords: ['laser', 'diamond', 'crystal', 'dichroic', 'prism'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="lgx_2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22d3ee"/><stop offset="50%" stop-color="#e879f9"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs><polygon points="50,6 88,50 50,94 12,50" fill="none" stroke="url(#lgx_2)" stroke-width="3.5"/><polygon points="50,20 74,50 50,80 26,50" fill="url(#lgx_2)" fill-opacity="0.25" stroke="url(#lgx_2)" stroke-width="2"/><line x1="50" y1="6" x2="50" y2="94" stroke="url(#lgx_2)" stroke-width="1.5"/><line x1="12" y1="50" x2="88" y2="50" stroke="url(#lgx_2)" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'lg-wave-ribbon',
      name: 'Laser Sine Ribbon',
      keywords: ['laser', 'wave', 'ribbon', 'spectrum', 'gradient'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="lgx_3" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#fb7185"/></linearGradient></defs><path d="M6 62 C24 22 40 22 50 50 C60 78 76 78 94 38" fill="none" stroke="url(#lgx_3)" stroke-width="6" stroke-linecap="round"/><path d="M6 72 C24 32 40 32 50 60 C60 88 76 88 94 48" fill="none" stroke="url(#lgx_3)" stroke-width="2.5" stroke-linecap="round" opacity="0.65"/></svg>`,
    },
    {
      id: 'lg-hex-mesh',
      name: 'Iridescent Hex Prism',
      keywords: ['laser', 'hexagon', 'cube', 'cyber', 'gradient'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="lgx_4" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#67e8f9"/><stop offset="50%" stop-color="#818cf8"/><stop offset="100%" stop-color="#f472b6"/></linearGradient></defs><polygon points="50,8 86,29 86,71 50,92 14,71 14,29" fill="url(#lgx_4)" fill-opacity="0.18" stroke="url(#lgx_4)" stroke-width="3.5"/><path d="M50 8 V50 M50 50 L86 71 M50 50 L14 71 M14 29 L50 50 L86 29" fill="none" stroke="url(#lgx_4)" stroke-width="2.2"/></svg>`,
    },
  ],

  'bauhaus-vector': [
    {
      id: 'bh-quad-quarter',
      name: 'Bauhaus Quarter Arcs',
      keywords: ['bauhaus', 'swiss', 'geometric', 'arch', 'mid-century'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10 H50 V50 A40 40 0 0 1 10 10 Z" fill="#ef4444"/><path d="M90 10 V50 H50 A40 40 0 0 1 90 10 Z" fill="#facc15"/><path d="M10 90 V50 H50 A40 40 0 0 1 10 90 Z" fill="#2563eb"/><circle cx="70" cy="70" r="20" fill="#fafafa"/></svg>`,
    },
    {
      id: 'bh-checker-pill',
      name: 'Modernist Checker Pillar',
      keywords: ['bauhaus', 'checker', 'grid', 'swiss', 'graphic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="14" y="10" width="36" height="36" fill="#18181b"/><rect x="50" y="10" width="36" height="36" fill="#facc15"/><rect x="14" y="46" width="36" height="44" rx="18" fill="#ef4444"/><circle cx="68" cy="68" r="18" fill="#2563eb"/></svg>`,
    },
    {
      id: 'bh-step-ladder',
      name: 'Bauhaus Stepped Block',
      keywords: ['bauhaus', 'steps', 'architecture', 'geometric'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="12" y="64" width="76" height="24" fill="#18181b"/><rect x="26" y="40" width="62" height="24" fill="#ef4444"/><rect x="44" y="16" width="44" height="24" fill="#facc15"/><circle cx="24" cy="28" r="12" fill="#2563eb"/></svg>`,
    },
    {
      id: 'bh-split-eye',
      name: 'Constructivist Lens',
      keywords: ['bauhaus', 'eye', 'lens', 'constructivist', 'poster'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M8 50 Q50 10 92 50 Q50 90 8 50 Z" fill="#fafafa"/><circle cx="50" cy="50" r="18" fill="#2563eb"/><circle cx="50" cy="50" r="8" fill="#18181b"/><rect x="48" y="10" width="4" height="80" fill="#ef4444"/></svg>`,
    },
  ],

  'diffusion-aura': [
    {
      id: 'da-sunset-halo',
      name: 'Sunset Peach Halo',
      keywords: ['aura', 'diffusion', 'blur', 'sunset', 'glow', 'peach'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="dax_1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fde047" stop-opacity="0.95"/><stop offset="45%" stop-color="#fb7185" stop-opacity="0.72"/><stop offset="100%" stop-color="#fb7185" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#dax_1)"/></svg>`,
    },
    {
      id: 'da-cobalt-bloom',
      name: 'Cobalt Mist Bloom',
      keywords: ['aura', 'cobalt', 'blue', 'glow', 'gradient', 'blur'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="dax_2" cx="45%" cy="45%" r="52%"><stop offset="0%" stop-color="#93c5fd"/><stop offset="45%" stop-color="#3b82f6" stop-opacity="0.75"/><stop offset="100%" stop-color="#1e3a8a" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#dax_2)"/></svg>`,
    },
    {
      id: 'da-emerald-veil',
      name: 'Emerald Aura Orb',
      keywords: ['aura', 'emerald', 'mint', 'glow', 'dreamy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="dax_3" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#a7f3d0"/><stop offset="50%" stop-color="#10b981" stop-opacity="0.68"/><stop offset="100%" stop-color="#064e3b" stop-opacity="0"/></radialGradient></defs><ellipse cx="50" cy="50" rx="46" ry="38" fill="url(#dax_3)"/></svg>`,
    },
    {
      id: 'da-dual-eclipse',
      name: 'Twin Aura Eclipse',
      keywords: ['aura', 'eclipse', 'dual', 'magenta', 'cyan', 'blur'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="dax_4a" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#f472b6" stop-opacity="0.9"/><stop offset="100%" stop-color="#f472b6" stop-opacity="0"/></radialGradient><radialGradient id="dax_4b" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#22d3ee" stop-opacity="0.9"/><stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/></radialGradient></defs><circle cx="36" cy="46" r="34" fill="url(#dax_4a)"/><circle cx="64" cy="54" r="34" fill="url(#dax_4b)"/></svg>`,
    },
    {
      id: 'da-amber-flare',
      name: 'Warm Amber Solar Flare',
      keywords: ['aura', 'amber', 'gold', 'solar', 'light', 'leak'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="dax_5" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fffbeb"/><stop offset="30%" stop-color="#f59e0b" stop-opacity="0.85"/><stop offset="100%" stop-color="#ea580c" stop-opacity="0"/></radialGradient></defs><ellipse cx="50" cy="50" rx="48" ry="26" transform="rotate(-20 50 50)" fill="url(#dax_5)"/></svg>`,
    },
    {
      id: 'da-violet-ring',
      name: 'Soft Violet Halo Ring',
      keywords: ['aura', 'violet', 'halo', 'ring', 'dreamy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="dax_6" cx="50%" cy="50%" r="50%"><stop offset="35%" stop-color="#c084fc" stop-opacity="0"/><stop offset="68%" stop-color="#a855f7" stop-opacity="0.85"/><stop offset="100%" stop-color="#a855f7" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#dax_6)"/></svg>`,
    },
  ],

  'abstract-op-art': [
    {
      id: 'op-concentric-tunnel',
      name: 'Kinetic Tunnel Rings',
      keywords: ['op-art', 'kinetic', 'rings', 'optical', 'black', 'white'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#fafafa" stroke-width="5"/><circle cx="53" cy="50" r="34" fill="none" stroke="#fafafa" stroke-width="4.5"/><circle cx="56" cy="50" r="24" fill="none" stroke="#fafafa" stroke-width="4"/><circle cx="59" cy="50" r="14" fill="none" stroke="#fafafa" stroke-width="3.5"/><circle cx="62" cy="50" r="5" fill="#fafafa"/></svg>`,
    },
    {
      id: 'op-warp-checker',
      name: 'Perspective Checker Wave',
      keywords: ['op-art', 'checker', 'warp', 'retro', 'grid'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa"><rect x="10" y="10" width="20" height="20"/><rect x="50" y="10" width="20" height="20"/><rect x="30" y="30" width="20" height="20"/><rect x="70" y="30" width="20" height="20"/><rect x="10" y="50" width="20" height="20"/><rect x="50" y="50" width="20" height="20"/><rect x="30" y="70" width="20" height="20"/><rect x="70" y="70" width="20" height="20"/></g><circle cx="50" cy="50" r="22" fill="#09090b" stroke="#fafafa" stroke-width="3"/></svg>`,
    },
    {
      id: 'op-radial-burst',
      name: 'Optical Pinwheel Rays',
      keywords: ['op-art', 'rays', 'sunburst', 'optical', 'retro'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa"><polygon points="50,50 42,6 58,6"/><polygon points="50,50 94,42 94,58"/><polygon points="50,50 42,94 58,94"/><polygon points="50,50 6,42 6,58"/><polygon points="50,50 76,12 88,24"/><polygon points="50,50 88,76 76,88"/><polygon points="50,50 24,88 12,76"/><polygon points="50,50 12,24 24,12"/></g></svg>`,
    },
    {
      id: 'op-halftone-diamond',
      name: 'Graduated Halftone Matrix',
      keywords: ['op-art', 'halftone', 'dots', 'print', 'screen'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa"><circle cx="50" cy="14" r="3"/><circle cx="34" cy="32" r="4.5"/><circle cx="50" cy="32" r="6"/><circle cx="66" cy="32" r="4.5"/><circle cx="18" cy="50" r="3.5"/><circle cx="34" cy="50" r="6.5"/><circle cx="50" cy="50" r="8"/><circle cx="66" cy="50" r="6.5"/><circle cx="82" cy="50" r="3.5"/><circle cx="34" cy="68" r="4.5"/><circle cx="50" cy="68" r="6"/><circle cx="66" cy="68" r="4.5"/><circle cx="50" cy="86" r="3"/></g></svg>`,
    },
    {
      id: 'op-moire-bars',
      name: 'Kinetic Moire Stripes',
      keywords: ['op-art', 'stripes', 'moire', 'barcode', 'kinetic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fafafa"><rect x="10" y="14" width="80" height="4"/><rect x="10" y="23" width="80" height="6"/><rect x="10" y="34" width="80" height="9"/><rect x="10" y="48" width="80" height="12"/><rect x="10" y="65" width="80" height="8"/><rect x="10" y="78" width="80" height="5"/><rect x="10" y="87" width="80" height="3"/></g></svg>`,
    },
    {
      id: 'op-hourglass-grid',
      name: 'Twisted Hourglass Mesh',
      keywords: ['op-art', 'hourglass', 'wireframe', 'mesh', 'kinetic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="2.5"><path d="M16 12 L84 88 M84 12 L16 88"/><path d="M30 12 L70 88 M70 12 L30 88"/><path d="M44 12 L56 88 M56 12 L44 88"/><line x1="16" y1="12" x2="84" y2="12"/><line x1="16" y1="88" x2="84" y2="88"/></g></svg>`,
    },
  ],

  'acid-bezier': [
    {
      id: 'ab-acid-smile',
      name: 'Acid Rave Distorted Smile',
      keywords: ['acid', 'lime', 'smiley', 'rave', 'brutalist'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ellipse cx="50" cy="50" rx="42" ry="34" fill="#bef264" stroke="#09090b" stroke-width="4"/><ellipse cx="36" cy="40" rx="5" ry="9" fill="#09090b"/><ellipse cx="64" cy="40" rx="5" ry="9" fill="#09090b"/><path d="M26 56 Q50 76 74 56" fill="none" stroke="#09090b" stroke-width="5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'ab-bezier-handle',
      name: 'Vector Pen Anchor Curve',
      keywords: ['acid', 'bezier', 'vector', 'anchor', 'pen', 'design'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M14 82 C14 26 86 74 86 18" fill="none" stroke="#bef264" stroke-width="4"/><line x1="14" y1="82" x2="14" y2="32" stroke="#fafafa" stroke-width="2" stroke-dasharray="3 3"/><line x1="86" y1="18" x2="86" y2="68" stroke="#fafafa" stroke-width="2" stroke-dasharray="3 3"/><rect x="9" y="77" width="10" height="10" fill="#bef264"/><rect x="81" y="13" width="10" height="10" fill="#bef264"/><circle cx="14" cy="32" r="5" fill="#fafafa"/><circle cx="86" cy="68" r="5" fill="#fafafa"/></svg>`,
    },
    {
      id: 'ab-acid-oval-burst',
      name: 'Stretched Acid Spike Ring',
      keywords: ['acid', 'spike', 'star', 'lime', 'brutalist'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,4 58,34 94,20 66,46 96,58 64,62 84,92 54,70 42,96 42,66 8,80 34,54 4,42 36,38 16,8 46,30" fill="#bef264"/></svg>`,
    },
    {
      id: 'ab-acid-globe',
      name: 'Acid Lime Wireframe Globe',
      keywords: ['acid', 'globe', 'wireframe', 'lime', 'rave'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#a3e635" stroke-width="3"><circle cx="50" cy="50" r="40"/><ellipse cx="50" cy="50" rx="22" ry="40"/><ellipse cx="50" cy="50" rx="40" ry="18"/><line x1="50" y1="10" x2="50" y2="90"/></g></svg>`,
    },
    {
      id: 'ab-hazard-badge',
      name: 'Brutalist Warning Pill',
      keywords: ['acid', 'warning', 'pill', 'brutalist', 'sticker'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 50"><rect x="4" y="5" width="112" height="40" rx="20" fill="#bef264" stroke="#09090b" stroke-width="3"/><text x="60" y="31" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#09090b">RAW 2026</text></svg>`,
    },
    {
      id: 'ab-chrome-thorn-arrow',
      name: 'Acid Kinetic Lightning',
      keywords: ['acid', 'lightning', 'bolt', 'lime', 'energy'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="58,6 18,54 48,54 38,94 82,42 52,42" fill="#a3e635" stroke="#09090b" stroke-width="3" stroke-linejoin="round"/></svg>`,
    },
  ],

  'pastel-abstract': [
    {
      id: 'pa-peach-arch',
      name: 'Soft Terracotta Arch',
      keywords: ['pastel', 'arch', 'window', 'soft', 'organic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M18 90 V42 A32 32 0 0 1 82 42 V90 Z" fill="#fdba74"/><circle cx="50" cy="36" r="14" fill="#fef3c7"/></svg>`,
    },
    {
      id: 'pa-lilac-flower',
      name: 'Soft Lilac Bloom',
      keywords: ['pastel', 'flower', 'lilac', 'daisy', 'organic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#ddd6fe"><circle cx="50" cy="24" r="16"/><circle cx="74" cy="40" r="16"/><circle cx="66" cy="70" r="16"/><circle cx="34" cy="70" r="16"/><circle cx="26" cy="40" r="16"/></g><circle cx="50" cy="50" r="15" fill="#fde68a"/></svg>`,
    },
    {
      id: 'pa-mint-ribbon',
      name: 'Pastel Mint Wave Ribbon',
      keywords: ['pastel', 'mint', 'wave', 'ribbon', 'soft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 64 Q30 22 50 50 T90 36" fill="none" stroke="#a7f3d0" stroke-width="18" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'pa-butter-scallop',
      name: 'Buttercream Scallop Seal',
      keywords: ['pastel', 'butter', 'scallop', 'sticker', 'soft'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 8 C58 8 60 16 68 18 C76 20 82 16 86 24 C90 32 84 38 86 46 C88 54 94 58 90 66 C86 74 78 74 74 82 C70 90 62 92 54 88 C46 84 42 92 34 88 C26 84 24 76 18 72 C10 68 8 60 12 52 C16 44 10 38 14 30 C18 22 26 24 32 18 C38 12 42 8 50 8 Z" fill="#fef08a"/></svg>`,
    },
    {
      id: 'pa-blush-pebbles',
      name: 'Blush Organic Pebbles',
      keywords: ['pastel', 'blush', 'pink', 'pebbles', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ellipse cx="38" cy="60" rx="28" ry="22" transform="rotate(-14 38 60)" fill="#fbcfe8"/><ellipse cx="66" cy="36" rx="22" ry="18" transform="rotate(18 66 36)" fill="#bae6fd" opacity="0.9"/></svg>`,
    },
    {
      id: 'pa-sage-leaf-pair',
      name: 'Sage Botanical Duo',
      keywords: ['pastel', 'sage', 'leaf', 'botanical', 'wellness'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M18 82 C18 36 52 18 82 18 C82 52 58 82 18 82 Z" fill="#bbf7d0"/><path d="M18 82 L82 18" stroke="#166534" stroke-width="2.5" stroke-opacity="0.35"/></svg>`,
    },
  ],

  'paper-cut-emboss': [
    {
      id: 'pc-folded-ribbon',
      name: 'Emboss Origami Fold',
      keywords: ['paper', 'emboss', 'origami', 'editorial', 'swiss'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="12,24 52,12 52,88 12,76" fill="#f4f4f5"/><polygon points="52,12 88,28 88,80 52,88" fill="#d4d4d8"/></svg>`,
    },
    {
      id: 'pc-cutout-arch',
      name: 'Layered Paper Window',
      keywords: ['paper', 'cutout', 'arch', 'shadow', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="12" y="12" width="76" height="76" rx="10" fill="#e4e4e7"/><path d="M28 88 V46 A22 22 0 0 1 72 46 V88 Z" fill="#18181b"/></svg>`,
    },
    {
      id: 'pc-stacked-discs',
      name: 'Blind-Deboss Discs',
      keywords: ['paper', 'deboss', 'circles', 'monochrome', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="38" cy="50" r="28" fill="#a1a1aa"/><circle cx="62" cy="50" r="28" fill="#fafafa" fill-opacity="0.9"/></svg>`,
    },
    {
      id: 'pc-notch-ticket',
      name: 'Die-Cut Editorial Ticket',
      keywords: ['paper', 'ticket', 'die-cut', 'emboss', 'label'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><path d="M8 8 H112 V22 A8 8 0 0 0 112 38 V52 H8 V38 A8 8 0 0 0 8 22 Z" fill="#fafafa"/><line x1="34" y1="12" x2="34" y2="48" stroke="#a1a1aa" stroke-width="2" stroke-dasharray="4 4"/></svg>`,
    },
    {
      id: 'pc-negative-star',
      name: 'Negative-Space Star Tile',
      keywords: ['paper', 'star', 'negative-space', 'swiss', 'tile'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M10 10 H90 V90 H10 Z M50 18 C52 42 58 48 82 50 C58 52 52 58 50 82 C48 58 42 52 18 50 C42 48 48 42 50 18 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'pc-stepped-card',
      name: 'Folio Index Card Tab',
      keywords: ['paper', 'folder', 'tab', 'editorial', 'minimal'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><path d="M8 22 H38 L46 12 H92 V72 H8 Z" fill="#f4f4f5" stroke="#a1a1aa" stroke-width="2"/></svg>`,
    },
  ],

  'retro-os-doodle': [
    {
      id: 'ro-alert-dialog',
      name: 'Retro OS Alert Window',
      keywords: ['retro', 'os', 'window', 'dialog', '90s', 'mac'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 84"><rect x="6" y="6" width="108" height="72" rx="4" fill="#fafafa" stroke="#09090b" stroke-width="3"/><rect x="6" y="6" width="108" height="18" fill="#e4e4e7" stroke="#09090b" stroke-width="3"/><circle cx="16" cy="15" r="3" fill="#ef4444"/><circle cx="26" cy="15" r="3" fill="#facc15"/><circle cx="36" cy="15" r="3" fill="#22c55e"/><rect x="40" y="52" width="40" height="16" rx="3" fill="#09090b"/><text x="60" y="63" text-anchor="middle" font-family="monospace" font-size="10" fill="#fafafa">OK</text></svg>`,
    },
    {
      id: 'ro-pixel-cursor',
      name: 'Classic Pixel Pointer',
      keywords: ['retro', 'cursor', 'pointer', 'pixel', 'os'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="22,12 22,82 40,66 54,90 66,84 52,60 76,60" fill="#fafafa" stroke="#09090b" stroke-width="5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'ro-floppy-disk',
      name: '90s Floppy Save Disk',
      keywords: ['retro', 'floppy', 'save', 'disk', 'nostalgia'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M14 14 H74 L86 26 V86 H14 Z" fill="#6366f1" stroke="#09090b" stroke-width="4"/><rect x="26" y="14" width="36" height="24" fill="#e4e4e7" stroke="#09090b" stroke-width="3"/><rect x="24" y="52" width="52" height="34" fill="#fafafa" stroke="#09090b" stroke-width="3"/></svg>`,
    },
    {
      id: 'ro-folder-icon',
      name: 'Retro Desktop Folder',
      keywords: ['retro', 'folder', 'desktop', 'os', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 84"><path d="M10 22 H40 L48 12 H90 V72 H10 Z" fill="#fde047" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/><line x1="10" y1="30" x2="90" y2="30" stroke="#09090b" stroke-width="3"/></svg>`,
    },
    {
      id: 'ro-hourglass-wait',
      name: 'Pixel Loading Hourglass',
      keywords: ['retro', 'hourglass', 'loading', 'wait', 'os'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="22" y="10" width="56" height="8" fill="#fafafa" stroke="#09090b" stroke-width="3"/><rect x="22" y="82" width="56" height="8" fill="#fafafa" stroke="#09090b" stroke-width="3"/><polygon points="28,18 72,18 50,50" fill="#38bdf8" stroke="#09090b" stroke-width="3"/><polygon points="50,50 72,82 28,82" fill="#fafafa" stroke="#09090b" stroke-width="3"/></svg>`,
    },
    {
      id: 'ro-progress-bar',
      name: 'Retro Loading Bar',
      keywords: ['retro', 'loading', 'progress', 'bar', 'ui'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 40"><rect x="4" y="8" width="132" height="24" rx="4" fill="#fafafa" stroke="#09090b" stroke-width="3"/><rect x="10" y="14" width="14" height="12" fill="#2563eb"/><rect x="28" y="14" width="14" height="12" fill="#2563eb"/><rect x="46" y="14" width="14" height="12" fill="#2563eb"/><rect x="64" y="14" width="14" height="12" fill="#2563eb"/><rect x="82" y="14" width="14" height="12" fill="#2563eb"/></svg>`,
    },
  ],

  'noise-glow-shapes': [
    {
      id: 'ng-neon-portal',
      name: 'Luminous Portal Arch',
      keywords: ['glow', 'neon', 'portal', 'arch', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="ngx_1" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#a855f7"/></linearGradient></defs><path d="M20 90 V42 A30 30 0 0 1 80 42 V90" fill="none" stroke="url(#ngx_1)" stroke-width="8" stroke-linecap="round"/><path d="M20 90 V42 A30 30 0 0 1 80 42 V90" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'ng-solar-halo',
      name: 'Radiant Ember Ring',
      keywords: ['glow', 'ring', 'ember', 'neon', 'orange'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="ngx_2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fde047"/><stop offset="100%" stop-color="#f43f5e"/></linearGradient></defs><circle cx="50" cy="50" r="36" fill="none" stroke="url(#ngx_2)" stroke-width="9"/><circle cx="50" cy="50" r="36" fill="none" stroke="#fffbeb" stroke-width="2"/></svg>`,
    },
    {
      id: 'ng-glow-capsule',
      name: 'Neon Pill Frame',
      keywords: ['glow', 'pill', 'capsule', 'neon', 'frame'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><defs><linearGradient id="ngx_3" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><rect x="8" y="8" width="104" height="44" rx="22" fill="none" stroke="url(#ngx_3)" stroke-width="7"/><rect x="8" y="8" width="104" height="44" rx="22" fill="none" stroke="#ffffff" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'ng-glow-triangle',
      name: 'Electric Prism Triangle',
      keywords: ['glow', 'triangle', 'prism', 'neon', 'synthwave'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="ngx_4" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#f472b6"/><stop offset="100%" stop-color="#6366f1"/></linearGradient></defs><polygon points="50,12 88,84 12,84" fill="none" stroke="url(#ngx_4)" stroke-width="7" stroke-linejoin="round"/><polygon points="50,12 88,84 12,84" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'ng-glow-orb-cylinder',
      name: 'Luminous Horizon Disc',
      keywords: ['glow', 'horizon', 'disc', 'sunset', 'neon'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="ngx_5" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#facc15"/><stop offset="50%" stop-color="#fb7185"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs><circle cx="50" cy="50" r="40" fill="url(#ngx_5)"/><rect x="8" y="54" width="84" height="4" fill="#09090b"/><rect x="8" y="64" width="84" height="5" fill="#09090b"/><rect x="8" y="75" width="84" height="6" fill="#09090b"/></svg>`,
    },
    {
      id: 'ng-glow-wave-rim',
      name: 'Cyber Rim Wave',
      keywords: ['glow', 'wave', 'rim', 'cyan', 'neon'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M8 58 Q30 16 50 50 T92 42" fill="none" stroke="#22d3ee" stroke-width="9" stroke-linecap="round"/><path d="M8 58 Q30 16 50 50 T92 42" fill="none" stroke="#ecfeff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    },
  ],

  'promo-marketing': [
    {
      id: 'pm-flash-drop-pill',
      name: 'Flash Drop Pill Tag',
      keywords: ['promo', 'sale', 'flash', 'drop', 'badge', 'marketing'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 48"><rect x="3" y="4" width="134" height="40" rx="20" fill="#ef4444"/><text x="70" y="29" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff" letter-spacing="1.5">FLASH SALE</text></svg>`,
    },
    {
      id: 'pm-limited-ribbon',
      name: 'Limited Edition Ribbon',
      keywords: ['promo', 'limited', 'ribbon', 'banner', 'offer'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 50"><polygon points="6,10 144,10 134,25 144,40 6,40 16,25" fill="#facc15"/><text x="75" y="30" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#09090b">LIMITED DROP</text></svg>`,
    },
    {
      id: 'pm-new-arrival-seal',
      name: 'New Arrival Star Seal',
      keywords: ['promo', 'new', 'seal', 'sticker', 'badge'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,4 61,20 80,14 80,34 96,46 82,60 88,78 68,78 58,96 44,82 26,90 24,70 6,62 18,46 10,28 30,26 38,8" fill="#10b981"/><text x="50" y="55" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="16" fill="#09090b">NEW</text></svg>`,
    },
    {
      id: 'pm-discount-tag',
      name: 'Price Tag Hang Sticker',
      keywords: ['promo', 'price', 'tag', 'discount', 'shop'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><path d="M10 35 L34 10 H112 V60 H34 Z" fill="#fafafa" stroke="#09090b" stroke-width="3"/><circle cx="34" cy="35" r="6" fill="#09090b"/><text x="74" y="42" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="18" fill="#09090b">-50%</text></svg>`,
    },
    {
      id: 'pm-cta-arrow-pill',
      name: 'Shop Now Arrow Pill',
      keywords: ['promo', 'cta', 'button', 'arrow', 'shop'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 48"><rect x="3" y="4" width="144" height="40" rx="20" fill="#fafafa"/><text x="64" y="29" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="13" fill="#09090b">SHOP NOW</text><path d="M112 24 H130 M124 18 L130 24 L124 30" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'pm-free-shipping',
      name: 'Verified Express Stamp',
      keywords: ['promo', 'express', 'shipping', 'stamp', 'badge'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#fafafa" stroke-width="3" stroke-dasharray="6 4"/><circle cx="50" cy="50" r="36" fill="none" stroke="#fafafa" stroke-width="1.5"/><text x="50" y="46" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="11" fill="#fafafa">FREE</text><text x="50" y="62" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="11" fill="#facc15">SHIPPING</text></svg>`,
    },
  ],

  'chrome-y2k': [
    {
      id: 'cy-chrome-cross',
      name: 'Liquid Chrome Flare Cross',
      keywords: ['chrome', 'y2k', 'metallic', 'cross', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="cyx_1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#94a3b8"/><stop offset="60%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs><path d="M50 4 C54 36 64 46 96 50 C64 54 54 64 50 96 C46 64 36 54 4 50 C36 46 46 36 50 4 Z" fill="url(#cyx_1)" stroke="#ffffff" stroke-width="1.5"/></svg>`,
    },
    {
      id: 'cy-mercury-oval',
      name: 'Y2K Chrome Orbit Emblem',
      keywords: ['chrome', 'y2k', 'orbit', 'oval', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><defs><linearGradient id="cyx_2" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#64748b"/><stop offset="65%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs><ellipse cx="60" cy="35" rx="52" ry="20" transform="rotate(-10 60 35)" fill="none" stroke="url(#cyx_2)" stroke-width="7"/><circle cx="60" cy="35" r="10" fill="url(#cyx_2)"/></svg>`,
    },
    {
      id: 'cy-chrome-butterfly',
      name: 'Metallic Cyber Butterfly',
      keywords: ['chrome', 'butterfly', 'y2k', 'silver', 'metallic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="cyx_3" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#94a3b8"/><stop offset="70%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs><path d="M50 42 C36 12 8 18 14 44 C18 58 34 54 46 54 C30 58 20 74 34 84 C44 90 48 72 50 62 C52 72 56 90 66 84 C80 74 70 58 54 54 C66 54 82 58 86 44 C92 18 64 12 50 42 Z" fill="url(#cyx_3)" stroke="#ffffff" stroke-width="1.2"/></svg>`,
    },
    {
      id: 'cy-chrome-crown',
      name: 'Liquid Silver Crown',
      keywords: ['chrome', 'crown', 'y2k', 'luxury', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><defs><linearGradient id="cyx_4" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs><path d="M12 64 L8 22 L32 42 L50 14 L68 42 L92 22 L88 64 Z" fill="url(#cyx_4)" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'cy-chrome-chain',
      name: 'Chrome Chain Links',
      keywords: ['chrome', 'chain', 'y2k', 'streetwear', 'metallic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><defs><linearGradient id="cyx_5" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#64748b"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient></defs><rect x="8" y="14" width="46" height="32" rx="16" fill="none" stroke="url(#cyx_5)" stroke-width="8"/><rect x="42" y="14" width="46" height="32" rx="16" fill="none" stroke="url(#cyx_5)" stroke-width="8"/><rect x="76" y="14" width="36" height="32" rx="16" fill="none" stroke="url(#cyx_5)" stroke-width="8"/></svg>`,
    },
    {
      id: 'cy-chrome-bolt',
      name: 'Mercury Lightning Crest',
      keywords: ['chrome', 'lightning', 'bolt', 'y2k', 'silver'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="cyx_6" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#64748b"/><stop offset="72%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><polygon points="56,6 20,54 48,54 38,94 82,42 52,42" fill="url(#cyx_6)" stroke="#ffffff" stroke-width="1.5"/></svg>`,
    },
  ],

  'swiss-editorial': [
    {
      id: 'sw-crosshair-reg',
      name: 'Print Registration Target',
      keywords: ['swiss', 'editorial', 'print', 'registration', 'crop'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="2.2"><circle cx="50" cy="50" r="26"/><line x1="50" y1="8" x2="50" y2="92"/><line x1="8" y1="50" x2="92" y2="50"/><circle cx="50" cy="50" r="6" fill="#fafafa"/></g></svg>`,
    },
    {
      id: 'sw-index-pill',
      name: 'Editorial Issue Pill',
      keywords: ['swiss', 'editorial', 'magazine', 'issue', 'stamp'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 40"><rect x="2" y="4" width="136" height="32" rx="16" fill="none" stroke="#fafafa" stroke-width="2"/><text x="70" y="24" text-anchor="middle" font-family="monospace" font-size="12" fill="#fafafa" letter-spacing="2">VOL. 04 // 26</text></svg>`,
    },
    {
      id: 'sw-arrow-diag',
      name: 'Swiss Diagonal Arrow',
      keywords: ['swiss', 'arrow', 'editorial', 'minimal', 'direction'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M20 80 L80 20 M34 20 H80 V66" fill="none" stroke="#fafafa" stroke-width="7" stroke-linecap="square" stroke-linejoin="miter"/></svg>`,
    },
    {
      id: 'sw-rule-scale',
      name: 'Modular Typographic Ruler',
      keywords: ['swiss', 'ruler', 'grid', 'scale', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 36"><g stroke="#fafafa" stroke-width="2"><line x1="6" y1="28" x2="134" y2="28"/><line x1="6" y1="8" x2="6" y2="28"/><line x1="22" y1="18" x2="22" y2="28"/><line x1="38" y1="14" x2="38" y2="28"/><line x1="54" y1="18" x2="54" y2="28"/><line x1="70" y1="8" x2="70" y2="28"/><line x1="86" y1="18" x2="86" y2="28"/><line x1="102" y1="14" x2="102" y2="28"/><line x1="118" y1="18" x2="118" y2="28"/><line x1="134" y1="8" x2="134" y2="28"/></g></svg>`,
    },
    {
      id: 'sw-corner-brackets',
      name: 'Editorial Crop Corners',
      keywords: ['swiss', 'corners', 'frame', 'brackets', 'layout'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="3"><path d="M10 30 V10 H30"/><path d="M70 10 H90 V30"/><path d="M90 70 V90 H70"/><path d="M30 90 H10 V70"/></g></svg>`,
    },
    {
      id: 'sw-color-bar',
      name: 'Prepress CMYK Color Strip',
      keywords: ['swiss', 'cmyk', 'print', 'prepress', 'editorial'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 30"><rect x="4" y="4" width="26" height="22" fill="#06b6d4"/><rect x="32" y="4" width="26" height="22" fill="#ec4899"/><rect x="60" y="4" width="26" height="22" fill="#facc15"/><rect x="88" y="4" width="28" height="22" fill="#18181b" stroke="#fafafa" stroke-width="1"/></svg>`,
    },
  ],

  'streetwear-stamps': [
    {
      id: 'st-size-label',
      name: 'Woven Neck Size Tag',
      keywords: ['streetwear', 'garment', 'tag', 'size', 'apparel'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="14" y="10" width="72" height="80" fill="#fafafa"/><rect x="20" y="16" width="60" height="68" fill="none" stroke="#09090b" stroke-width="2"/><text x="50" y="44" text-anchor="middle" font-family="monospace" font-weight="900" font-size="11" fill="#09090b">ARCHIVE</text><text x="50" y="68" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="22" fill="#09090b">XL</text></svg>`,
    },
    {
      id: 'st-globe-worldwide',
      name: 'Worldwide Delivery Stamp',
      keywords: ['streetwear', 'worldwide', 'globe', 'stamp', 'drop'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><rect x="4" y="4" width="112" height="62" rx="8" fill="none" stroke="#fafafa" stroke-width="2.5"/><circle cx="34" cy="35" r="18" fill="none" stroke="#fafafa" stroke-width="2"/><ellipse cx="34" cy="35" rx="9" ry="18" fill="none" stroke="#fafafa" stroke-width="1.5"/><line x1="16" y1="35" x2="52" y2="35" stroke="#fafafa" stroke-width="1.5"/><text x="82" y="32" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="10" fill="#fafafa">WORLD</text><text x="82" y="46" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="10" fill="#fafafa">WIDE</text></svg>`,
    },
    {
      id: 'st-wash-icons',
      name: 'Garment Care Symbols Row',
      keywords: ['streetwear', 'care', 'wash', 'apparel', 'label'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 44"><g fill="none" stroke="#fafafa" stroke-width="2.5"><path d="M12 16 L18 32 H38 L44 16 M15 20 Q28 24 41 20"/><polygon points="68,14 54,32 82,32"/><rect x="96" y="14" width="22" height="18"/><circle cx="107" cy="23" r="6"/></g></svg>`,
    },
    {
      id: 'st-serial-block',
      name: 'Numbered Drop Serial',
      keywords: ['streetwear', 'serial', 'limited', 'edition', 'drop'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 48"><rect x="3" y="4" width="134" height="40" fill="none" stroke="#fafafa" stroke-width="2.5"/><line x1="56" y1="4" x2="56" y2="44" stroke="#fafafa" stroke-width="2"/><text x="30" y="29" text-anchor="middle" font-family="monospace" font-weight="900" font-size="12" fill="#fafafa">NO.</text><text x="98" y="29" text-anchor="middle" font-family="monospace" font-weight="900" font-size="14" fill="#facc15">001/100</text></svg>`,
    },
    {
      id: 'st-heavyweight-seal',
      name: 'Heavyweight 420GSM Seal',
      keywords: ['streetwear', 'gsm', 'heavyweight', 'cotton', 'stamp'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#fafafa" stroke-width="3"/><text x="50" y="44" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="18" fill="#fafafa">420</text><text x="50" y="60" text-anchor="middle" font-family="monospace" font-size="10" fill="#a1a1aa">GSM COTTON</text></svg>`,
    },
    {
      id: 'st-qr-patch',
      name: 'Graphic Matrix Patch',
      keywords: ['streetwear', 'matrix', 'qr', 'patch', 'techwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" fill="#fafafa"/><g fill="#09090b"><rect x="16" y="16" width="24" height="24"/><rect x="22" y="22" width="12" height="12" fill="#fafafa"/><rect x="25" y="25" width="6" height="6"/><rect x="60" y="16" width="24" height="24"/><rect x="66" y="22" width="12" height="12" fill="#fafafa"/><rect x="69" y="25" width="6" height="6"/><rect x="16" y="60" width="24" height="24"/><rect x="22" y="66" width="12" height="12" fill="#fafafa"/><rect x="25" y="69" width="6" height="6"/><rect x="48" y="48" width="10" height="10"/><rect x="64" y="54" width="18" height="8"/><rect x="52" y="70" width="28" height="12"/></g></svg>`,
    },
  ],

  'ui-saas-cards': [
    {
      id: 'ui-growth-pill',
      name: 'Metric Growth Pill (+148%)',
      keywords: ['saas', 'ui', 'metric', 'growth', 'pill', 'analytics'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 48"><rect x="2" y="4" width="146" height="40" rx="20" fill="#18181b" stroke="#27272a" stroke-width="2"/><circle cx="24" cy="24" r="6" fill="#22c55e"/><text x="84" y="29" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="14" fill="#fafafa">+148% Growth</text></svg>`,
    },
    {
      id: 'ui-toggle-on',
      name: 'Glass UI Switch Toggle',
      keywords: ['saas', 'ui', 'toggle', 'switch', 'widget'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 56"><rect x="6" y="8" width="88" height="40" rx="20" fill="#6366f1"/><circle cx="72" cy="28" r="15" fill="#ffffff"/></svg>`,
    },
    {
      id: 'ui-sparkline-card',
      name: 'Mini Revenue Sparkline',
      keywords: ['saas', 'chart', 'sparkline', 'graph', 'dashboard'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 84"><rect x="4" y="4" width="142" height="76" rx="14" fill="#18181b" stroke="#27272a" stroke-width="2"/><path d="M18 62 L44 48 L68 54 L96 28 L132 18" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="132" cy="18" r="5" fill="#38bdf8"/></svg>`,
    },
    {
      id: 'ui-live-badge',
      name: 'Live Status Indicator',
      keywords: ['saas', 'live', 'status', 'badge', 'dot'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 42"><rect x="3" y="3" width="114" height="36" rx="18" fill="#09090b" stroke="#22c55e" stroke-width="2"/><circle cx="26" cy="21" r="6" fill="#22c55e"/><text x="70" y="26" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="13" fill="#fafafa">LIVE NOW</text></svg>`,
    },
    {
      id: 'ui-notification-toast',
      name: 'Payment Received Toast',
      keywords: ['saas', 'notification', 'toast', 'stripe', 'card'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 56"><rect x="3" y="3" width="174" height="50" rx="14" fill="#18181b" stroke="#3f3f46" stroke-width="2"/><circle cx="28" cy="28" r="12" fill="#22c55e" fill-opacity="0.2"/><path d="M23 28 L27 32 L34 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"/><text x="50" y="25" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="11" fill="#fafafa">New Sale Received</text><text x="50" y="40" font-family="Inter, Arial, sans-serif" font-size="10" fill="#a1a1aa">+$199.00 · Just now</text></svg>`,
    },
    {
      id: 'ui-avatar-stack',
      name: 'Social Proof Avatar Stack',
      keywords: ['saas', 'avatars', 'users', 'social', 'proof'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 48"><circle cx="24" cy="24" r="16" fill="#38bdf8" stroke="#09090b" stroke-width="3"/><circle cx="46" cy="24" r="16" fill="#f472b6" stroke="#09090b" stroke-width="3"/><circle cx="68" cy="24" r="16" fill="#facc15" stroke="#09090b" stroke-width="3"/><circle cx="90" cy="24" r="16" fill="#27272a" stroke="#09090b" stroke-width="3"/><text x="90" y="28" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="11" fill="#fafafa">+9k</text></svg>`,
    },
  ],

  'neo-tribal': [
    {
      id: 'nt-sigil-sym',
      name: 'Cyber Sigil Crest',
      keywords: ['tribal', 'sigil', 'y2k', 'gothic', 'cyber'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><path d="M60 10 C54 28 38 34 8 24 C26 38 36 44 20 60 C42 50 54 48 60 64 C66 48 78 50 100 60 C84 44 94 38 112 24 C82 34 66 28 60 10 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-thorn-heart',
      name: 'Thorny Sigil Heart',
      keywords: ['tribal', 'heart', 'thorn', 'gothic', 'y2k'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 86 C26 66 10 48 16 28 C22 12 40 16 50 32 C60 16 78 12 84 28 C90 48 74 66 50 86 Z" fill="none" stroke="#fafafa" stroke-width="3.5"/><path d="M6 50 Q50 32 94 50" fill="none" stroke="#fafafa" stroke-width="3"/></svg>`,
    },
    {
      id: 'nt-vertical-spine',
      name: 'Neo-Tribal Spine Totem',
      keywords: ['tribal', 'totem', 'vertical', 'sigil', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 120"><path d="M30 4 C34 26 48 34 56 30 C44 46 36 52 30 62 C24 52 16 46 4 30 C12 34 26 26 30 4 Z M30 58 C34 78 48 86 56 84 C44 98 34 106 30 116 C26 106 16 98 4 84 C12 86 26 78 30 58 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-wing-arch',
      name: 'Cyber Wing Divider',
      keywords: ['tribal', 'wing', 'divider', 'y2k', 'gothic'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 50"><path d="M70 25 C52 10 26 6 6 18 C24 22 36 26 18 38 C42 32 56 30 70 42 C84 30 98 32 122 38 C104 26 116 22 134 18 C114 6 88 10 70 25 Z" fill="#fafafa"/></svg>`,
    },
    {
      id: 'nt-cyber-star-frame',
      name: 'Spiked Sigil Star',
      keywords: ['tribal', 'star', 'spiked', 'cyber', 'sigil'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 4 L56 40 L94 26 L62 50 L94 74 L56 60 L50 96 L44 60 L6 74 L38 50 L6 26 L44 40 Z" fill="none" stroke="#fafafa" stroke-width="3" stroke-linejoin="miter"/></svg>`,
    },
    {
      id: 'nt-flame-loop',
      name: 'Tribal Flame Loop',
      keywords: ['tribal', 'flame', 'loop', 'y2k', 'streetwear'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 10 C68 30 88 46 78 74 C70 90 30 90 22 74 C12 46 32 30 50 10 Z M50 38 C40 50 34 62 42 72 C48 78 52 78 58 72 C66 62 60 50 50 38 Z" fill-rule="evenodd" fill="#fafafa"/></svg>`,
    },
  ],

  'scifi-hud-collage': [
    {
      id: 'sh-radar-sweep',
      name: 'HUD Radar Scanner',
      keywords: ['hud', 'scifi', 'radar', 'tech', 'scanner'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#38bdf8" stroke-width="2"/><circle cx="50" cy="50" r="28" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="50" cy="50" r="14" fill="none" stroke="#38bdf8" stroke-width="1.5"/><path d="M50 50 L80 20 A42 42 0 0 1 92 50 Z" fill="#38bdf8" fill-opacity="0.28"/><line x1="50" y1="8" x2="50" y2="92" stroke="#38bdf8" stroke-width="1"/><line x1="8" y1="50" x2="92" y2="50" stroke="#38bdf8" stroke-width="1"/></svg>`,
    },
    {
      id: 'sh-telemetry-bars',
      name: 'HUD Signal Equalizer',
      keywords: ['hud', 'bars', 'telemetry', 'scifi', 'audio'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><g fill="#38bdf8"><rect x="8" y="34" width="8" height="20"/><rect x="22" y="18" width="8" height="36"/><rect x="36" y="26" width="8" height="28"/><rect x="50" y="8" width="8" height="46"/><rect x="64" y="22" width="8" height="32"/><rect x="78" y="14" width="8" height="40"/><rect x="92" y="30" width="8" height="24"/><rect x="106" y="38" width="8" height="16"/></g></svg>`,
    },
    {
      id: 'sh-target-bracket',
      name: 'Optical Lock Reticle',
      keywords: ['hud', 'target', 'reticle', 'focus', 'camera'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#fafafa" stroke-width="2.5"><path d="M16 34 V16 H34"/><path d="M66 16 H84 V34"/><path d="M84 66 V84 H66"/><path d="M34 84 H16 V66"/><circle cx="50" cy="50" r="10"/><line x1="50" y1="30" x2="50" y2="38"/><line x1="50" y1="62" x2="50" y2="70"/><line x1="30" y1="50" x2="38" y2="50"/><line x1="62" y1="50" x2="70" y2="50"/></g></svg>`,
    },
    {
      id: 'sh-rec-indicator',
      name: 'Viewfinder REC Overlay',
      keywords: ['hud', 'rec', 'camera', 'video', 'overlay'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 44"><rect x="4" y="6" width="112" height="32" rx="6" fill="none" stroke="#fafafa" stroke-width="2"/><circle cx="24" cy="22" r="7" fill="#ef4444"/><text x="72" y="27" text-anchor="middle" font-family="monospace" font-weight="900" font-size="14" fill="#fafafa">REC 4K</text></svg>`,
    },
    {
      id: 'sh-coord-grid',
      name: 'Sector Coordinate Frame',
      keywords: ['hud', 'grid', 'coordinates', 'scifi', 'collage'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect x="6" y="6" width="108" height="68" fill="none" stroke="#fafafa" stroke-width="1.5" stroke-dasharray="6 4"/><line x1="6" y1="24" x2="114" y2="24" stroke="#fafafa" stroke-width="1.5"/><text x="14" y="18" font-family="monospace" font-size="9" fill="#38bdf8">SEC-09 // 60FPS</text></svg>`,
    },
    {
      id: 'sh-postage-airmail',
      name: 'Airmail Collage Frame',
      keywords: ['collage', 'airmail', 'stamp', 'vintage', 'frame'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><rect x="6" y="6" width="108" height="58" fill="none" stroke="#ef4444" stroke-width="4" stroke-dasharray="10 6"/><rect x="14" y="14" width="92" height="42" fill="none" stroke="#3b82f6" stroke-width="2"/><text x="60" y="39" text-anchor="middle" font-family="monospace" font-weight="900" font-size="12" fill="#fafafa">PAR AVION</text></svg>`,
    },
  ],

  'marker-doodles': [
    {
      id: 'md-double-underline',
      name: 'Hand-Drawn Double Swoosh',
      keywords: ['marker', 'doodle', 'underline', 'highlight', 'hand-drawn'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><path d="M8 18 Q76 8 152 16" fill="none" stroke="#facc15" stroke-width="6" stroke-linecap="round"/><path d="M22 32 Q86 24 142 30" fill="none" stroke="#facc15" stroke-width="4.5" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'md-loop-arrow',
      name: 'Curly Loop Pointer Arrow',
      keywords: ['marker', 'arrow', 'doodle', 'loop', 'sketch'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M16 78 C24 38 66 28 58 52 C52 68 32 54 46 34 C58 18 76 18 84 26 M70 16 L86 26 L74 38" fill="none" stroke="#fafafa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-scribble-heart',
      name: 'Sketchbook Scribble Heart',
      keywords: ['marker', 'heart', 'doodle', 'sketch', 'love'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 84 C20 62 12 36 26 22 C38 12 48 24 50 32 C54 20 68 12 78 24 C90 38 78 62 50 84 Z" fill="none" stroke="#fb7185" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
    {
      id: 'md-spark-rays',
      name: 'Marker Accent Rays',
      keywords: ['marker', 'burst', 'accent', 'doodle', 'comic', 'rays'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M24 72 L14 34 M50 66 L50 16 M76 72 L86 34" fill="none" stroke="#facc15" stroke-width="7" stroke-linecap="round"/></svg>`,
    },
    {
      id: 'md-highlighter-bar',
      name: 'Chisel Marker Highlight',
      keywords: ['marker', 'highlighter', 'brush', 'stroke', 'yellow'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44"><path d="M10 30 L18 12 L152 10 L144 32 Z" fill="#bef264" fill-opacity="0.88"/></svg>`,
    },
    {
      id: 'md-hand-star',
      name: 'Sketchbook 5-Point Star',
      keywords: ['marker', 'star', 'doodle', 'hand-drawn', 'sketch'],
      svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 10 L61 38 L92 39 L67 57 L76 88 L50 70 L24 88 L33 57 L8 39 L39 38 Z" fill="none" stroke="#fafafa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    },
  ],
};

/**
 * Brand-new 2026 Design Trend Vector Packs (12 crisp vector assets each = +24 assets).
 */
export const TREND_2026_VECTOR_PACKS: PremiumGraphicPack[] = [
  {
    id: 'lofi-xerox-2026',
    title: '2026 Lo-Fi Xerox & Riso',
    subtitle: 'Halftone zine stamps, dither grids & raw photocopy graphics',
    accentColor: '#f43f5e',
    badge: '2026',
    items: [
      {
        id: 'lx-riso-sun',
        name: 'Risograph Dither Sunburst',
        keywords: ['2026', 'risograph', 'xerox', 'lofi', 'sunburst', 'halftone'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="24" fill="#f43f5e"/><g stroke="#38bdf8" stroke-width="4" stroke-dasharray="4 4"><line x1="50" y1="6" x2="50" y2="20"/><line x1="50" y1="80" x2="50" y2="94"/><line x1="6" y1="50" x2="20" y2="50"/><line x1="80" y1="50" x2="94" y2="50"/><line x1="18" y1="18" x2="29" y2="29"/><line x1="71" y1="71" x2="82" y2="82"/><line x1="82" y1="18" x2="71" y2="29"/><line x1="29" y1="71" x2="18" y2="82"/></g></svg>`,
      },
      {
        id: 'lx-misprint-circle',
        name: 'Misregistered Riso Circles',
        keywords: ['2026', 'risograph', 'misprint', 'ink', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="44" cy="48" r="32" fill="#f43f5e" fill-opacity="0.78"/><circle cx="58" cy="52" r="32" fill="#2563eb" fill-opacity="0.68"/><circle cx="51" cy="42" r="22" fill="#facc15" fill-opacity="0.65"/></svg>`,
      },
      {
        id: 'lx-xerox-strip',
        name: 'Photocopy Scanline Strip',
        keywords: ['2026', 'xerox', 'scanline', 'zine', 'distressed'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 44"><g fill="#fafafa"><rect x="4" y="6" width="132" height="3"/><rect x="10" y="13" width="118" height="2"/><rect x="4" y="19" width="132" height="5"/><rect x="14" y="28" width="108" height="2"/><rect x="4" y="34" width="132" height="4"/></g></svg>`,
      },
      {
        id: 'lx-zine-arrow',
        name: 'Punk Zine Cutout Arrow',
        keywords: ['2026', 'zine', 'punk', 'arrow', 'xerox'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><polygon points="8,24 76,20 72,6 114,30 74,54 78,38 10,40" fill="#fafafa" stroke="#09090b" stroke-width="3"/></svg>`,
      },
      {
        id: 'lx-dither-checker',
        name: '1-Bit Bitmap Dither Tile',
        keywords: ['2026', 'dither', 'bitmap', '1bit', 'lofi'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><g fill="#fafafa"><rect x="8" y="8" width="8" height="8"/><rect x="24" y="8" width="8" height="8"/><rect x="40" y="8" width="8" height="8"/><rect x="56" y="8" width="8" height="8"/><rect x="16" y="16" width="8" height="8"/><rect x="32" y="16" width="8" height="8"/><rect x="48" y="16" width="8" height="8"/><rect x="64" y="16" width="8" height="8"/><rect x="8" y="24" width="16" height="8"/><rect x="40" y="24" width="16" height="8"/><rect x="24" y="32" width="16" height="8"/><rect x="56" y="32" width="16" height="8"/><rect x="8" y="40" width="24" height="8"/><rect x="48" y="40" width="24" height="8"/><rect x="8" y="56" width="64" height="14"/></g></svg>`,
      },
      {
        id: 'lx-ink-stamp-box',
        name: 'Distressed Print Proof Box',
        keywords: ['2026', 'stamp', 'proof', 'xerox', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 54"><rect x="4" y="4" width="132" height="46" fill="none" stroke="#f43f5e" stroke-width="4" stroke-dasharray="12 3 4 2"/><text x="70" y="33" text-anchor="middle" font-family="Courier New, monospace" font-weight="900" font-size="16" fill="#f43f5e">RISO PROOF</text></svg>`,
      },
      {
        id: 'lx-halftone-wave',
        name: 'Riso Dot Frequency Wave',
        keywords: ['2026', 'halftone', 'wave', 'dots', 'risograph'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><g fill="#fb7185"><circle cx="14" cy="36" r="5"/><circle cx="30" cy="24" r="6"/><circle cx="46" cy="18" r="7"/><circle cx="62" cy="26" r="6"/><circle cx="78" cy="38" r="5"/><circle cx="94" cy="42" r="4.5"/><circle cx="108" cy="34" r="5"/></g><g fill="#38bdf8" opacity="0.8"><circle cx="18" cy="40" r="4"/><circle cx="34" cy="28" r="5"/><circle cx="50" cy="22" r="6"/><circle cx="66" cy="30" r="5"/><circle cx="82" cy="42" r="4"/><circle cx="98" cy="46" r="3.5"/><circle cx="112" cy="38" r="4"/></g></svg>`,
      },
      {
        id: 'lx-zine-star-burst',
        name: 'Raw Cutout Burst Sticker',
        keywords: ['2026', 'zine', 'burst', 'sticker', 'lofi'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,4 58,28 84,12 72,38 96,46 70,58 86,84 56,72 48,96 40,70 14,84 28,58 4,46 30,38 16,14 42,28" fill="#facc15" stroke="#09090b" stroke-width="3"/></svg>`,
      },
      {
        id: 'lx-tape-cross',
        name: 'Crisscross Zine Tape X',
        keywords: ['2026', 'tape', 'collage', 'zine', 'lofi'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="40" width="80" height="20" transform="rotate(35 50 50)" fill="#fef3c7" fill-opacity="0.82"/><rect x="10" y="40" width="80" height="20" transform="rotate(-35 50 50)" fill="#fef3c7" fill-opacity="0.82"/></svg>`,
      },
      {
        id: 'lx-barcode-riso',
        name: 'Zine Issue Barcode',
        keywords: ['2026', 'barcode', 'zine', 'print', 'lofi'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><g fill="#fafafa"><rect x="10" y="8" width="4" height="36"/><rect x="18" y="8" width="2" height="36"/><rect x="24" y="8" width="6" height="36"/><rect x="34" y="8" width="2" height="36"/><rect x="40" y="8" width="8" height="36"/><rect x="52" y="8" width="3" height="36"/><rect x="59" y="8" width="5" height="36"/><rect x="68" y="8" width="2" height="36"/><rect x="74" y="8" width="7" height="36"/><rect x="85" y="8" width="3" height="36"/><rect x="92" y="8" width="6" height="36"/><rect x="102" y="8" width="4" height="36"/></g><text x="60" y="55" text-anchor="middle" font-family="monospace" font-size="8" fill="#a1a1aa">2026-RISO-01</text></svg>`,
      },
      {
        id: 'lx-crop-sheet',
        name: 'Contact Sheet Frame',
        keywords: ['2026', 'film', 'contact', 'sheet', 'photography'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 84"><rect x="4" y="4" width="112" height="76" fill="none" stroke="#fafafa" stroke-width="3"/><g fill="#fafafa"><rect x="10" y="10" width="8" height="6"/><rect x="26" y="10" width="8" height="6"/><rect x="42" y="10" width="8" height="6"/><rect x="58" y="10" width="8" height="6"/><rect x="74" y="10" width="8" height="6"/><rect x="90" y="10" width="8" height="6"/><rect x="10" y="68" width="8" height="6"/><rect x="26" y="68" width="8" height="6"/><rect x="42" y="68" width="8" height="6"/><rect x="58" y="68" width="8" height="6"/><rect x="74" y="68" width="8" height="6"/><rect x="90" y="68" width="8" height="6"/></g></svg>`,
      },
      {
        id: 'lx-ink-splatter-ring',
        name: 'Press Ink Registration Ring',
        keywords: ['2026', 'ink', 'press', 'risograph', 'print'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="36" fill="none" stroke="#f43f5e" stroke-width="5" stroke-dasharray="14 6 4 6"/><circle cx="52" cy="52" r="24" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="8 4"/></svg>`,
      },
    ],
  },
  {
    id: 'neo-deco-2026',
    title: '2026 Neo-Deco & Editorial',
    subtitle: 'Art Deco fans, gilded crests, celestial medallions & luxury frames',
    accentColor: '#d4af37',
    badge: '2026',
    items: [
      {
        id: 'nd-deco-fan',
        name: 'Art Deco Sunburst Fan',
        keywords: ['2026', 'art-deco', 'gold', 'fan', 'luxury', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70"><g fill="none" stroke="#d4af37" stroke-width="2.5"><path d="M10 62 A50 50 0 0 1 110 62"/><path d="M24 62 A36 36 0 0 1 96 62"/><path d="M38 62 A22 22 0 0 1 82 62"/><line x1="60" y1="62" x2="60" y2="12"/><line x1="60" y1="62" x2="26" y2="26"/><line x1="60" y1="62" x2="94" y2="26"/><line x1="10" y1="62" x2="110" y2="62"/></g></svg>`,
      },
      {
        id: 'nd-celestial-sun',
        name: 'Celestial Editorial Sun-Moon',
        keywords: ['2026', 'celestial', 'sun', 'moon', 'luxury', 'gold'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="22" fill="none" stroke="#d4af37" stroke-width="2.5"/><path d="M56 32 A18 18 0 1 0 56 68 A13 13 0 1 1 56 32 Z" fill="#d4af37"/><g stroke="#d4af37" stroke-width="2"><line x1="50" y1="6" x2="50" y2="22"/><line x1="50" y1="78" x2="50" y2="94"/><line x1="6" y1="50" x2="22" y2="50"/><line x1="78" y1="50" x2="94" y2="50"/><line x1="18" y1="18" x2="30" y2="30"/><line x1="70" y1="70" x2="82" y2="82"/><line x1="82" y1="18" x2="70" y2="30"/><line x1="30" y1="70" x2="18" y2="82"/></g></svg>`,
      },
      {
        id: 'nd-scallop-crest',
        name: 'Luxury Menu Cartouche',
        keywords: ['2026', 'crest', 'frame', 'menu', 'luxury', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M22 10 H98 A12 12 0 0 0 110 22 V68 A12 12 0 0 0 98 80 H22 A12 12 0 0 0 10 68 V22 A12 12 0 0 0 22 10 Z" fill="none" stroke="#d4af37" stroke-width="2.5"/><path d="M26 16 H94 A8 8 0 0 0 104 26 V64 A8 8 0 0 0 94 74 H26 A8 8 0 0 0 16 64 V26 A8 8 0 0 0 26 16 Z" fill="none" stroke="#d4af37" stroke-width="1.2"/></svg>`,
      },
      {
        id: 'nd-gilded-arch',
        name: 'Neo-Deco Stepped Arch',
        keywords: ['2026', 'arch', 'art-deco', 'gold', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M12 112 V38 H22 V24 H36 V12 H64 V24 H78 V38 H88 V112 Z" fill="none" stroke="#d4af37" stroke-width="3"/><path d="M20 104 V44 H30 V32 H42 V20 H58 V32 H70 V44 H80 V104 Z" fill="none" stroke="#d4af37" stroke-width="1.5"/></svg>`,
      },
      {
        id: 'nd-botanical-sprig',
        name: 'Fine-Line Botanical Sprig',
        keywords: ['2026', 'botanical', 'leaf', 'line-art', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><g fill="none" stroke="#d4af37" stroke-width="2.2" stroke-linecap="round"><path d="M50 110 Q48 60 50 12"/><path d="M50 86 Q26 78 22 58 Q40 62 50 86 Z"/><path d="M50 74 Q74 66 78 46 Q60 50 50 74 Z"/><path d="M50 54 Q28 46 26 28 Q42 34 50 54 Z"/><path d="M50 42 Q72 34 74 18 Q58 24 50 42 Z"/></g></svg>`,
      },
      {
        id: 'nd-serif-divider',
        name: 'Editorial Diamond Rule',
        keywords: ['2026', 'divider', 'rule', 'diamond', 'luxury'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 32"><line x1="6" y1="16" x2="66" y2="16" stroke="#d4af37" stroke-width="2"/><line x1="94" y1="16" x2="154" y2="16" stroke="#d4af37" stroke-width="2"/><polygon points="80,6 90,16 80,26 70,16" fill="#d4af37"/></svg>`,
      },
      {
        id: 'nd-laurel-wreath',
        name: 'Minimalist Award Laurel',
        keywords: ['2026', 'laurel', 'award', 'wreath', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><g fill="none" stroke="#d4af37" stroke-width="2.2" stroke-linecap="round"><path d="M48 76 C22 66 16 38 30 16"/><path d="M72 76 C98 66 104 38 90 16"/><path d="M24 54 L14 48 M20 40 L12 32 M26 26 L20 16 M34 66 L26 64"/><path d="M96 54 L106 48 M100 40 L108 32 M94 26 L100 16 M86 66 L94 64"/></g></svg>`,
      },
      {
        id: 'nd-keyhole-portal',
        name: 'Gilded Keyhole Emblem',
        keywords: ['2026', 'keyhole', 'portal', 'luxury', 'mysterious'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M50 14 A24 24 0 1 0 38 58 L28 106 H72 L62 58 A24 24 0 0 0 50 14 Z" fill="none" stroke="#d4af37" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
      },
      {
        id: 'nd-oval-monogram',
        name: 'Double Oval Monogram Crest',
        keywords: ['2026', 'monogram', 'oval', 'crest', 'branding'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><ellipse cx="50" cy="60" rx="38" ry="50" fill="none" stroke="#d4af37" stroke-width="3"/><ellipse cx="50" cy="60" rx="31" ry="43" fill="none" stroke="#d4af37" stroke-width="1.2"/><circle cx="50" cy="10" r="4" fill="#d4af37"/><circle cx="50" cy="110" r="4" fill="#d4af37"/></svg>`,
      },
      {
        id: 'nd-deco-corner',
        name: 'Art Deco Corner Ornament',
        keywords: ['2026', 'corner', 'art-deco', 'gold', 'border'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#d4af37" stroke-width="3"><path d="M12 88 V12 H88"/><path d="M24 72 V24 H72"/><path d="M12 12 L42 42"/><rect x="34" y="34" width="14" height="14" fill="#d4af37"/></g></svg>`,
      },
      {
        id: 'nd-star-constellation',
        name: 'Whimsical Star Cluster',
        keywords: ['2026', 'stars', 'whimsical', 'celestial', 'gold'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><path d="M40 12 C42 32 48 38 68 40 C48 42 42 48 40 68 C38 48 32 42 12 40 C32 38 38 32 40 12 Z" fill="#d4af37"/><path d="M88 18 C89 28 92 31 102 32 C92 33 89 36 88 46 C87 36 84 33 74 32 C84 31 87 28 88 18 Z" fill="#fef08a"/><circle cx="76" cy="58" r="3.5" fill="#d4af37"/><circle cx="102" cy="54" r="2.5" fill="#fef08a"/></svg>`,
      },
      {
        id: 'nd-ribbon-seal',
        name: 'Gilded Edition Medallion',
        keywords: ['2026', 'medallion', 'seal', 'gold', 'luxury'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#d4af37" stroke-width="3"/><circle cx="50" cy="50" r="34" fill="none" stroke="#d4af37" stroke-width="1.5" stroke-dasharray="3 3"/><polygon points="50,24 57,43 76,50 57,57 50,76 43,57 24,50 43,43" fill="#d4af37"/></svg>`,
      },
    ],
  },
];
