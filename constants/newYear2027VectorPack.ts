import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * 40 Scalable, Editable Pure-SVG Vector Assets for the Happy New Year 2027 Creative Universe.
 * Organized into 4 focused studio sub-packs (10 vectors each = 40 total):
 *  1. 2027 Sculptural Type & Monogram Vectors (10)
 *  2. 2027 Fireworks, Starbursts & Sparkle Vectors (10)
 *  3. 2027 Luxury Geometric Frames, Tickets & Seals (10)
 *  4. 2027 Editorial Badges, Dividers & Countdown UI (10)
 *
 * Every asset is pure resolution-independent `<svg>` markup with zero raster dependencies.
 */
export const NEW_YEAR_2027_VECTOR_PACKS: PremiumGraphicPack[] = [
  // =========================================================================
  // PACK 1: 2027 SCULPTURAL TYPE & MONOGRAM VECTORS (10)
  // =========================================================================
  {
    id: 'svg-2027-type-monograms',
    title: '2027 Type & Monogram Vectors (SVG)',
    subtitle:
      '10 scalable 2027 typography lockups: pop yellow-cobalt, Art Deco gold, Swiss grid, Bauhaus, Roman MMXXVII & neon',
    badge: 'SVG 2027',
    accentColor: '#FACC15',
    items: [
      {
        id: 'ny27-svg-pop-smiley-2027',
        name: 'Pop Yellow & Cobalt 2027 Smiley Lockup',
        keywords: ['2027', 'happy new year', 'pop', 'yellow', 'cobalt', 'smiley', 'type', 'svg', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 260"><rect width="600" height="260" fill="none"/><text x="306" y="192" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="168" letter-spacing="-4" fill="#1D4ED8" stroke="#09090B" stroke-width="14" stroke-linejoin="round">2027</text><text x="296" y="182" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="168" letter-spacing="-4" fill="#FACC15" stroke="#09090B" stroke-width="10" stroke-linejoin="round">2027</text><circle cx="242" cy="126" r="24" fill="#FACC15" stroke="#09090B" stroke-width="5"/><circle cx="234" cy="121" r="3.5" fill="#09090B"/><circle cx="250" cy="121" r="3.5" fill="#09090B"/><path d="M231 131 Q242 142 253 131" fill="none" stroke="#09090B" stroke-width="4" stroke-linecap="round"/><path d="M510 54 L518 76 L540 84 L518 92 L510 114 L502 92 L480 84 L502 76 Z" fill="#FACC15" stroke="#09090B" stroke-width="4"/></svg>`,
      },
      {
        id: 'ny27-svg-artdeco-gold-2027',
        name: 'Art Deco Beveled Gold 2027 Monogram',
        keywords: ['2027', 'art deco', 'gold', 'luxury', 'new year', 'monogram', 'svg', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 260"><defs><linearGradient id="g27" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FEF08A"/><stop offset="48%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#92400E"/></linearGradient></defs><rect x="24" y="24" width="552" height="212" fill="none" stroke="url(#g27)" stroke-width="3"/><rect x="34" y="34" width="532" height="192" fill="none" stroke="url(#g27)" stroke-width="1.2" opacity="0.7"/><text x="300" y="168" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="126" letter-spacing="18" fill="url(#g27)">2027</text><path d="M70 198 H530" stroke="url(#g27)" stroke-width="1.5"/><text x="300" y="216" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="15" letter-spacing="9" fill="#FDE68A">HAPPY NEW YEAR</text></svg>`,
      },
      {
        id: 'ny27-svg-swiss-stacked-2027',
        name: 'Swiss Brutalist Stacked 20/27 Grid Mark',
        keywords: ['2027', 'swiss', 'grid', 'stacked', 'minimal', 'editorial', 'svg', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect x="16" y="16" width="368" height="368" fill="none" stroke="#111827" stroke-width="4"/><line x1="16" y1="200" x2="384" y2="200" stroke="#111827" stroke-width="3"/><line x1="200" y1="16" x2="200" y2="384" stroke="#111827" stroke-width="3"/><text x="108" y="156" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="126" fill="#111827">2</text><text x="292" y="156" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="126" fill="#1D4ED8">0</text><text x="108" y="340" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="126" fill="#EF4444">2</text><text x="292" y="340" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="126" fill="#111827">7</text></svg>`,
      },
      {
        id: 'ny27-svg-bauhaus-blocks-2027',
        name: 'Bauhaus Primary Colorblock 2027',
        keywords: ['2027', 'bauhaus', 'primary', 'yellow', 'blue', 'red', 'geometric', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 220"><rect x="16" y="20" width="132" height="180" rx="14" fill="#FACC15" stroke="#09090B" stroke-width="5"/><rect x="160" y="20" width="132" height="180" rx="66" fill="#1D4ED8" stroke="#09090B" stroke-width="5"/><rect x="304" y="20" width="132" height="180" rx="14" fill="#EF4444" stroke="#09090B" stroke-width="5"/><rect x="448" y="20" width="136" height="180" rx="14" fill="#09090B"/><text x="82" y="152" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="112" fill="#09090B">2</text><text x="226" y="152" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="112" fill="#FFFFFF">0</text><text x="370" y="152" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="112" fill="#FFFFFF">2</text><text x="516" y="152" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="112" fill="#FACC15">7</text></svg>`,
      },
      {
        id: 'ny27-svg-roman-mmxxvii',
        name: 'Editorial Roman Numeral MMXXVII Crest',
        keywords: ['2027', 'mmxxvii', 'roman', 'luxury', 'serif', 'editorial', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180"><line x1="40" y1="36" x2="560" y2="36" stroke="#D4AF37" stroke-width="2"/><text x="300" y="114" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-weight="700" font-size="72" letter-spacing="14" fill="#D4AF37">MMXXVII</text><line x1="40" y1="142" x2="560" y2="142" stroke="#D4AF37" stroke-width="2"/><circle cx="300" cy="36" r="5" fill="#D4AF37"/><circle cx="300" cy="142" r="5" fill="#D4AF37"/></svg>`,
      },
      {
        id: 'ny27-svg-chrome-outline-2027',
        name: 'Y2K Chrome Wireframe Outline 2027',
        keywords: ['2027', 'y2k', 'chrome', 'outline', 'cyber', 'futuristic', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240"><defs><linearGradient id="chr27" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="45%" stop-color="#94A3B8"/><stop offset="55%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#E2E8F0"/></linearGradient></defs><ellipse cx="300" cy="120" rx="276" ry="96" fill="none" stroke="url(#chr27)" stroke-width="3" stroke-dasharray="10 6"/><text x="300" y="164" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="138" font-style="italic" letter-spacing="-4" fill="none" stroke="url(#chr27)" stroke-width="6">2027</text></svg>`,
      },
      {
        id: 'ny27-svg-varsity-crest-27',
        name: 'Varsity Championship Patch 27',
        keywords: ['27', '2027', 'varsity', 'streetwear', 'patch', 'emblem', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><polygon points="180,22 326,96 294,290 180,342 66,290 34,96" fill="#1D4ED8" stroke="#FACC15" stroke-width="12" stroke-linejoin="round"/><polygon points="180,44 304,108 276,276 180,320 84,276 56,108" fill="none" stroke="#FFFFFF" stroke-width="3"/><text x="180" y="236" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-size="152" fill="#FACC15" stroke="#09090B" stroke-width="7">27</text><text x="180" y="106" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="22" letter-spacing="5" fill="#FFFFFF">NEW ERA</text></svg>`,
      },
      {
        id: 'ny27-svg-riso-misreg-2027',
        name: 'Risograph Two-Plate Offset 2027',
        keywords: ['2027', 'riso', 'risograph', 'anti-slop', 'offset', 'cobalt', 'red', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240"><text x="309" y="176" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="156" letter-spacing="-6" fill="#EF4444" opacity="0.82">2027</text><text x="295" y="168" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="156" letter-spacing="-6" fill="#1D4ED8" opacity="0.88">2027</text></svg>`,
      },
      {
        id: 'ny27-svg-kinetic-echo-2027',
        name: 'Kinetic Triple-Echo Stack 2027',
        keywords: ['2027', 'kinetic', 'echo', 'poster', 'brutalist', 'typography', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 320"><text x="280" y="108" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="108" fill="none" stroke="#FACC15" stroke-width="3" opacity="0.45">2027</text><text x="280" y="196" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="108" fill="none" stroke="#FACC15" stroke-width="4" opacity="0.8">2027</text><text x="280" y="284" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="108" fill="#FACC15">2027</text></svg>`,
      },
      {
        id: 'ny27-svg-neon-glow-2027',
        name: 'Acid Lime Cyber Stencil 2027',
        keywords: ['2027', 'acid', 'lime', 'club', 'party', 'stencil', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 220"><rect x="18" y="24" width="564" height="172" rx="86" fill="#09090B" stroke="#A3E635" stroke-width="6"/><text x="300" y="152" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="122" letter-spacing="10" fill="#A3E635">2027</text></svg>`,
      },
    ],
  },

  // =========================================================================
  // PACK 2: 2027 FIREWORKS, STARBURSTS & SPARKLE VECTORS (10)
  // =========================================================================
  {
    id: 'svg-2027-fireworks-sparkles',
    title: '2027 Fireworks & Sparkles (SVG)',
    subtitle:
      '10 crisp festive vector accents: geometric fireworks, 8-point starbursts, champagne bubbles, rays & confetti',
    badge: 'FESTIVE SVG',
    accentColor: '#38BDF8',
    items: [
      {
        id: 'ny27-svg-firework-burst-gold',
        name: 'Geometric Gold Firework Burst',
        keywords: ['firework', 'burst', 'gold', 'celebration', 'new year', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><g stroke="#FACC15" stroke-linecap="round" stroke-width="5"><line x1="160" y1="22" x2="160" y2="96"/><line x1="160" y1="224" x2="160" y2="298"/><line x1="22" y1="160" x2="96" y2="160"/><line x1="224" y1="160" x2="298" y2="160"/><line x1="62" y1="62" x2="114" y2="114"/><line x1="206" y1="206" x2="258" y2="258"/><line x1="258" y1="62" x2="206" y2="114"/><line x1="114" y1="206" x2="62" y2="258"/></g><g stroke="#38BDF8" stroke-linecap="round" stroke-width="3.5"><line x1="108" y1="36" x2="136" y2="104"/><line x1="212" y1="36" x2="184" y2="104"/><line x1="108" y1="284" x2="136" y2="216"/><line x1="212" y1="284" x2="184" y2="216"/><line x1="36" y1="108" x2="104" y2="136"/><line x1="284" y1="108" x2="216" y2="136"/><line x1="36" y1="212" x2="104" y2="184"/><line x1="284" y1="212" x2="216" y2="184"/></g><circle cx="160" cy="160" r="14" fill="#FFFFFF"/></svg>`,
      },
      {
        id: 'ny27-svg-starburst-trio',
        name: 'Sparkle 4-Point Star Trio',
        keywords: ['sparkle', 'star', 'glitter', 'celebration', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><path d="M130 30 Q130 130 230 130 Q130 130 130 230 Q130 130 30 130 Q130 130 130 30 Z" fill="#FACC15"/><path d="M242 150 Q242 204 296 204 Q242 204 242 258 Q242 204 188 204 Q242 204 242 150 Z" fill="#38BDF8"/><path d="M84 218 Q84 252 118 252 Q84 252 84 286 Q84 252 50 252 Q84 252 84 218 Z" fill="#FFFFFF"/></svg>`,
      },
      {
        id: 'ny27-svg-champagne-bubbles',
        name: 'Rising Champagne Effervescence Stream',
        keywords: ['champagne', 'bubbles', 'gold', 'toast', 'party', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 420"><g fill="#FDE68A"><circle cx="110" cy="390" r="6"/><circle cx="96" cy="356" r="8"/><circle cx="128" cy="322" r="5"/><circle cx="104" cy="284" r="11" fill="none" stroke="#FACC15" stroke-width="3"/><circle cx="136" cy="242" r="7"/><circle cx="82" cy="212" r="13" fill="none" stroke="#FDE68A" stroke-width="3"/><circle cx="118" cy="168" r="9"/><circle cx="148" cy="126" r="16" fill="none" stroke="#FACC15" stroke-width="3"/><circle cx="88" cy="94" r="6"/><circle cx="122" cy="52" r="20" fill="none" stroke="#FEF08A" stroke-width="3.5"/><circle cx="154" cy="28" r="8"/></g></svg>`,
      },
      {
        id: 'ny27-svg-confetti-geometry',
        name: 'Festive Confetti Geometry Scatter',
        keywords: ['confetti', 'party', 'celebration', 'shapes', 'colorful', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320"><rect x="34" y="42" width="32" height="14" rx="4" transform="rotate(-24 50 49)" fill="#FACC15"/><circle cx="124" cy="56" r="12" fill="#38BDF8"/><polygon points="210,24 226,64 190,54" fill="#EF4444"/><rect x="290" y="38" width="28" height="28" transform="rotate(18 304 52)" fill="#A3E635"/><path d="M52 152 Q84 126 116 156 T180 154" fill="none" stroke="#FACC15" stroke-width="8" stroke-linecap="round"/><circle cx="248" cy="138" r="16" fill="none" stroke="#EC4899" stroke-width="6"/><rect x="320" y="142" width="38" height="14" rx="4" transform="rotate(-38 339 149)" fill="#38BDF8"/><polygon points="88,236 108,274 68,274" fill="#EC4899"/><path d="M188 242 Q220 214 252 246 T316 244" fill="none" stroke="#38BDF8" stroke-width="8" stroke-linecap="round"/><circle cx="348" cy="252" r="10" fill="#FACC15"/></svg>`,
      },
      {
        id: 'ny27-svg-sunburst-rays',
        name: 'Art Deco Rising Dawn Rays',
        keywords: ['rays', 'sunburst', 'dawn', 'art deco', 'gold', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 260"><g stroke="#D4AF37" stroke-width="3"><line x1="240" y1="240" x2="240" y2="20"/><line x1="240" y1="240" x2="176" y2="28"/><line x1="240" y1="240" x2="304" y2="28"/><line x1="240" y1="240" x2="112" y2="54"/><line x1="240" y1="240" x2="368" y2="54"/><line x1="240" y1="240" x2="58" y2="104"/><line x1="240" y1="240" x2="422" y2="104"/><line x1="240" y1="240" x2="24" y2="168"/><line x1="240" y1="240" x2="456" y2="168"/><line x1="240" y1="240" x2="16" y2="240"/><line x1="240" y1="240" x2="464" y2="240"/></g><path d="M160 240 A80 80 0 0 1 320 240 Z" fill="#FACC15"/></svg>`,
      },
      {
        id: 'ny27-svg-orbital-nova',
        name: 'Orbital Saturn Star Nova',
        keywords: ['orbit', 'star', 'nova', 'y2k', 'sparkle', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><ellipse cx="180" cy="180" rx="154" ry="52" transform="rotate(-24 180 180)" fill="none" stroke="#38BDF8" stroke-width="5"/><ellipse cx="180" cy="180" rx="154" ry="52" transform="rotate(24 180 180)" fill="none" stroke="#FACC15" stroke-width="4" opacity="0.85"/><path d="M180 68 L198 162 L292 180 L198 198 L180 292 L162 198 L68 180 L162 162 Z" fill="#FFFFFF"/></svg>`,
      },
      {
        id: 'ny27-svg-comet-swirl',
        name: 'Golden Comet Celebration Swirl',
        keywords: ['comet', 'swirl', 'motion', 'gold', 'ribbon', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 220"><path d="M24 176 C120 42, 260 206, 392 64" fill="none" stroke="#FACC15" stroke-width="10" stroke-linecap="round"/><path d="M52 192 C146 72, 274 218, 398 84" fill="none" stroke="#38BDF8" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round"/><path d="M402 36 L412 62 L438 72 L412 82 L402 108 L392 82 L366 72 L392 62 Z" fill="#FFFFFF"/></svg>`,
      },
      {
        id: 'ny27-svg-atomic-12pt',
        name: '12-Point Midnight Atomic Star',
        keywords: ['atomic', 'starburst', '12-point', 'retro', 'midnight', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><polygon points="160,12 178,108 234,32 204,122 288,86 218,148 308,160 218,172 288,234 204,198 234,288 178,212 160,308 142,212 86,288 116,198 32,234 102,172 12,160 102,148 32,86 116,122 86,32 142,108" fill="#FACC15" stroke="#09090B" stroke-width="5" stroke-linejoin="round"/></svg>`,
      },
      {
        id: 'ny27-svg-diamond-shimmer-grid',
        name: 'Diamond Shimmer Constellation Grid',
        keywords: ['diamond', 'shimmer', 'grid', 'luxury', 'pattern', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><g fill="none" stroke="#FDE68A" stroke-width="2"><polygon points="180,20 340,180 180,340 20,180"/><polygon points="180,70 290,180 180,290 70,180"/><polygon points="180,120 240,180 180,240 120,180"/></g><circle cx="180" cy="20" r="6" fill="#FACC15"/><circle cx="340" cy="180" r="6" fill="#FACC15"/><circle cx="180" cy="340" r="6" fill="#FACC15"/><circle cx="20" cy="180" r="6" fill="#FACC15"/></svg>`,
      },
      {
        id: 'ny27-svg-pop-comic-burst',
        name: 'Thick-Outline Pop Celebration Burst',
        keywords: ['comic', 'pop', 'burst', 'yellow', 'outline', 'sticker', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><polygon points="180,16 214,88 292,50 268,128 346,158 272,202 314,280 228,266 206,344 158,274 84,322 104,238 22,226 88,172 34,98 118,112" fill="#FACC15" stroke="#09090B" stroke-width="10" stroke-linejoin="round"/></svg>`,
      },
    ],
  },

  // =========================================================================
  // PACK 3: 2027 LUXURY GEOMETRIC FRAMES, TICKETS & SEALS (10)
  // =========================================================================
  {
    id: 'svg-2027-frames-seals',
    title: '2027 Luxury Frames & Seals (SVG)',
    subtitle:
      '10 editable borders & emblems: Art Deco gold frame, midnight clock dial, VIP NYE ticket, crossover arch & 2027 seals',
    badge: 'FRAMES SVG',
    accentColor: '#D4AF37',
    items: [
      {
        id: 'ny27-svg-artdeco-frame',
        name: 'Art Deco Black & Gold Geometric Frame',
        keywords: ['frame', 'art deco', 'gold', 'luxury', 'border', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><rect x="14" y="14" width="372" height="472" fill="none" stroke="#D4AF37" stroke-width="4"/><rect x="28" y="28" width="344" height="444" fill="none" stroke="#D4AF37" stroke-width="1.5"/><path d="M14 70 H70 V14 M386 70 H330 V14 M14 430 H70 V486 M386 430 H330 V486" fill="none" stroke="#FDE68A" stroke-width="3"/><polygon points="200,8 216,28 200,48 184,28" fill="#D4AF37"/><polygon points="200,452 216,472 200,492 184,472" fill="#D4AF37"/></svg>`,
      },
      {
        id: 'ny27-svg-midnight-clock-dial',
        name: 'Minimalist 12:00 Midnight Clock Dial',
        keywords: ['clock', 'midnight', 'countdown', '12:00', 'new year', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><circle cx="180" cy="180" r="156" fill="none" stroke="#D4AF37" stroke-width="5"/><circle cx="180" cy="180" r="138" fill="none" stroke="#D4AF37" stroke-width="1.5" stroke-dasharray="4 10"/><g stroke="#FDE68A" stroke-width="5" stroke-linecap="round"><line x1="180" y1="38" x2="180" y2="62"/><line x1="180" y1="298" x2="180" y2="322"/><line x1="38" y1="180" x2="62" y2="180"/><line x1="298" y1="180" x2="322" y2="180"/></g><line x1="180" y1="180" x2="180" y2="68" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/><line x1="180" y1="180" x2="168" y2="96" stroke="#FACC15" stroke-width="5" stroke-linecap="round"/><circle cx="180" cy="180" r="10" fill="#FACC15"/></svg>`,
      },
      {
        id: 'ny27-svg-hny-circular-seal',
        name: 'Circular HAPPY NEW YEAR 2027 Seal',
        keywords: ['seal', 'badge', 'stamp', 'happy new year', '2027', 'circle', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><path id="ring27" d="M160,160 m-112,0 a112,112 0 1,1 224,0 a112,112 0 1,1 -224,0"/></defs><circle cx="160" cy="160" r="144" fill="none" stroke="#FACC15" stroke-width="5"/><circle cx="160" cy="160" r="88" fill="none" stroke="#FACC15" stroke-width="2.5"/><text font-family="Arial, sans-serif" font-weight="900" font-size="22" letter-spacing="6" fill="#FACC15"><textPath href="#ring27" startOffset="4%">HAPPY NEW YEAR • WELCOME 2027 •</textPath></text><text x="160" y="176" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="52" fill="#FFFFFF">2027</text></svg>`,
      },
      {
        id: 'ny27-svg-vip-ticket-frame',
        name: 'Perforated VIP NYE Event Ticket Outline',
        keywords: ['ticket', 'vip', 'pass', 'party', 'event', 'nye', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 220"><path d="M20 20 H400 A22 22 0 0 0 444 20 H540 V86 A24 24 0 0 0 540 134 V200 H444 A22 22 0 0 0 400 200 H20 V134 A24 24 0 0 0 20 86 Z" fill="none" stroke="#FACC15" stroke-width="5"/><line x1="422" y1="44" x2="422" y2="176" stroke="#FACC15" stroke-width="3" stroke-dasharray="8 8"/><text x="218" y="96" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="20" letter-spacing="6" fill="#FDE68A">ADMIT ONE • VIP</text><text x="218" y="156" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="56" fill="#FFFFFF">NYE 2027</text><text x="480" y="122" text-anchor="middle" font-family="monospace" font-weight="700" font-size="22" fill="#FACC15">00:00</text></svg>`,
      },
      {
        id: 'ny27-svg-crossover-arch-frame',
        name: 'Cathedral Crossover Night Gold Arch',
        keywords: ['arch', 'church', 'crossover', 'cathedral', 'gold', 'frame', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><path d="M36 480 V200 A164 164 0 0 1 364 200 V480 Z" fill="none" stroke="#D4AF37" stroke-width="5"/><path d="M52 464 V202 A148 148 0 0 1 348 202 V464 Z" fill="none" stroke="#FDE68A" stroke-width="1.5"/><path d="M200 10 L208 32 L230 40 L208 48 L200 70 L192 48 L170 40 L192 32 Z" fill="#FDE68A"/></svg>`,
      },
      {
        id: 'ny27-svg-swiss-crop-frame',
        name: 'Swiss Studio Registration Corner Frame',
        keywords: ['swiss', 'crop', 'registration', 'editorial', 'frame', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420"><g stroke="#111827" stroke-width="4" fill="none"><path d="M20 72 V20 H72"/><path d="M348 20 H400 V72"/><path d="M20 348 V400 H72"/><path d="M348 400 H400 V348"/></g><text x="210" y="34" text-anchor="middle" font-family="monospace" font-weight="700" font-size="16" letter-spacing="4" fill="#1D4ED8">EDITION // 2027</text><text x="210" y="402" text-anchor="middle" font-family="monospace" font-weight="700" font-size="16" letter-spacing="4" fill="#111827">01.01.2027</text></svg>`,
      },
      {
        id: 'ny27-svg-checkered-strip-frame',
        name: 'Brutalist Cobalt & Yellow Checkered Border',
        keywords: ['checkerboard', 'brutalist', 'streetwear', 'frame', 'yellow', 'blue', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 80"><g><rect x="0" y="0" width="40" height="40" fill="#FACC15"/><rect x="40" y="0" width="40" height="40" fill="#1D4ED8"/><rect x="80" y="0" width="40" height="40" fill="#FACC15"/><rect x="120" y="0" width="40" height="40" fill="#1D4ED8"/><rect x="160" y="0" width="40" height="40" fill="#FACC15"/><rect x="200" y="0" width="40" height="40" fill="#1D4ED8"/><rect x="240" y="0" width="40" height="40" fill="#FACC15"/><rect x="280" y="0" width="40" height="40" fill="#1D4ED8"/><rect x="320" y="0" width="40" height="40" fill="#FACC15"/><rect x="360" y="0" width="40" height="40" fill="#1D4ED8"/><rect x="400" y="0" width="40" height="40" fill="#FACC15"/><rect x="440" y="0" width="40" height="40" fill="#1D4ED8"/><rect x="480" y="0" width="40" height="40" fill="#FACC15"/><rect x="520" y="0" width="40" height="40" fill="#1D4ED8"/><rect x="0" y="40" width="40" height="40" fill="#1D4ED8"/><rect x="40" y="40" width="40" height="40" fill="#FACC15"/><rect x="80" y="40" width="40" height="40" fill="#1D4ED8"/><rect x="120" y="40" width="40" height="40" fill="#FACC15"/><rect x="160" y="40" width="40" height="40" fill="#1D4ED8"/><rect x="200" y="40" width="40" height="40" fill="#FACC15"/><rect x="240" y="40" width="40" height="40" fill="#1D4ED8"/><rect x="280" y="40" width="40" height="40" fill="#FACC15"/><rect x="320" y="40" width="40" height="40" fill="#1D4ED8"/><rect x="360" y="40" width="40" height="40" fill="#FACC15"/><rect x="400" y="40" width="40" height="40" fill="#1D4ED8"/><rect x="440" y="40" width="40" height="40" fill="#FACC15"/><rect x="480" y="40" width="40" height="40" fill="#1D4ED8"/><rect x="520" y="40" width="40" height="40" fill="#FACC15"/></g></svg>`,
      },
      {
        id: 'ny27-svg-postage-stamp-2027',
        name: 'Vintage Scalloped EST. 2027 Stamp Frame',
        keywords: ['stamp', 'postage', 'vintage', '2027', 'analog', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 380"><rect x="22" y="22" width="276" height="336" fill="none" stroke="#EF4444" stroke-width="8" stroke-dasharray="12 10"/><rect x="42" y="42" width="236" height="296" fill="none" stroke="#EF4444" stroke-width="3"/><text x="160" y="106" text-anchor="middle" font-family="monospace" font-weight="700" font-size="22" letter-spacing="4" fill="#EF4444">AIRMAIL</text><text x="160" y="222" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="74" fill="#EF4444">2027</text><text x="160" y="294" text-anchor="middle" font-family="monospace" font-weight="700" font-size="18" letter-spacing="5" fill="#EF4444">JAN 01</text></svg>`,
      },
      {
        id: 'ny27-svg-laurel-2027',
        name: 'Golden Laurel Wreath 2027 Crest',
        keywords: ['laurel', 'wreath', 'award', 'gold', 'luxury', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 280"><path d="M108 232 C56 184, 52 92, 114 44" fill="none" stroke="#D4AF37" stroke-width="5" stroke-linecap="round"/><path d="M312 232 C364 184, 368 92, 306 44" fill="none" stroke="#D4AF37" stroke-width="5" stroke-linecap="round"/><g fill="#FDE68A"><ellipse cx="76" cy="184" rx="14" ry="7" transform="rotate(-35 76 184)"/><ellipse cx="66" cy="138" rx="14" ry="7" transform="rotate(-15 66 138)"/><ellipse cx="80" cy="92" rx="14" ry="7" transform="rotate(15 80 92)"/><ellipse cx="344" cy="184" rx="14" ry="7" transform="rotate(35 344 184)"/><ellipse cx="354" cy="138" rx="14" ry="7" transform="rotate(15 354 138)"/><ellipse cx="340" cy="92" rx="14" ry="7" transform="rotate(-15 340 92)"/></g><text x="210" y="130" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="18" letter-spacing="6" fill="#FDE68A">YEAR OF</text><text x="210" y="188" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="72" fill="#D4AF37">2027</text></svg>`,
      },
      {
        id: 'ny27-svg-ribbon-scroll-banner',
        name: 'Classic Gold Celebration Ribbon Banner',
        keywords: ['ribbon', 'banner', 'scroll', 'happy new year', 'gold', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 160"><polygon points="20,44 96,44 80,126 20,126 48,85" fill="#B45309"/><polygon points="540,44 464,44 480,126 540,126 512,85" fill="#B45309"/><rect x="76" y="24" width="408" height="92" rx="10" fill="#FACC15" stroke="#09090B" stroke-width="5"/><text x="280" y="84" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="36" letter-spacing="4" fill="#09090B">HAPPY 2027</text></svg>`,
      },
    ],
  },

  // =========================================================================
  // PACK 4: 2027 EDITORIAL BADGES, DIVIDERS & COUNTDOWN UI (10)
  // =========================================================================
  {
    id: 'svg-2027-badges-countdown',
    title: '2027 Badges, Dividers & Countdown (SVG)',
    subtitle:
      '10 modern commercial vectors: CHAPTER 2027 pill, 00:00 ticker, JAN 01 calendar card, NEW ERA arrow & kinetic rules',
    badge: 'BADGES SVG',
    accentColor: '#EF4444',
    items: [
      {
        id: 'ny27-svg-chapter-pill',
        name: 'CHAPTER 2027 High-Contrast Pill Badge',
        keywords: ['chapter', '2027', 'pill', 'badge', 'modern', 'editorial', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 96"><rect x="6" y="6" width="408" height="84" rx="42" fill="#FACC15" stroke="#09090B" stroke-width="5"/><text x="210" y="61" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="34" letter-spacing="5" fill="#09090B">CHAPTER 2027</text></svg>`,
      },
      {
        id: 'ny27-svg-countdown-ticker',
        name: '00:00:00 Midnight Countdown Ticker Bar',
        keywords: ['countdown', '00:00', 'midnight', 'clock', 'digital', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 120"><rect x="6" y="6" width="528" height="108" rx="18" fill="#09090B" stroke="#38BDF8" stroke-width="4"/><rect x="26" y="22" width="108" height="76" rx="10" fill="#18181B" stroke="#3F3F46" stroke-width="2"/><rect x="156" y="22" width="108" height="76" rx="10" fill="#18181B" stroke="#3F3F46" stroke-width="2"/><rect x="286" y="22" width="108" height="76" rx="10" fill="#18181B" stroke="#3F3F46" stroke-width="2"/><rect x="414" y="22" width="100" height="76" rx="10" fill="#FACC15"/><text x="80" y="75" text-anchor="middle" font-family="monospace" font-weight="900" font-size="44" fill="#FFFFFF">00</text><text x="210" y="75" text-anchor="middle" font-family="monospace" font-weight="900" font-size="44" fill="#FFFFFF">00</text><text x="340" y="75" text-anchor="middle" font-family="monospace" font-weight="900" font-size="44" fill="#FFFFFF">00</text><text x="464" y="72" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="34" fill="#09090B">27</text></svg>`,
      },
      {
        id: 'ny27-svg-new-era-arrow',
        name: 'Electric Cobalt NEW ERA Arrow Tag',
        keywords: ['new era', 'arrow', 'cobalt', 'badge', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 120"><polygon points="16,20 368,20 444,60 368,100 16,100" fill="#1D4ED8" stroke="#09090B" stroke-width="5" stroke-linejoin="round"/><text x="205" y="73" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="38" letter-spacing="5" fill="#FACC15">NEW ERA 27</text></svg>`,
      },
      {
        id: 'ny27-svg-jan01-calendar',
        name: 'Minimalist JAN 01 2027 Tear-Off Calendar',
        keywords: ['calendar', 'jan 01', 'date', 'new year', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 320"><rect x="16" y="28" width="248" height="276" rx="22" fill="#FAF7EE" stroke="#09090B" stroke-width="6"/><path d="M16 96 H264 V50 A22 22 0 0 0 242 28 H38 A22 22 0 0 0 16 50 Z" fill="#EF4444" stroke="#09090B" stroke-width="6"/><circle cx="76" cy="28" r="10" fill="#09090B"/><circle cx="204" cy="28" r="10" fill="#09090B"/><text x="140" y="74" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="30" letter-spacing="4" fill="#FFFFFF">JAN 2027</text><text x="140" y="246" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="136" fill="#09090B">01</text></svg>`,
      },
      {
        id: 'ny27-svg-2026-to-2027-pill',
        name: '2026 -> 2027 Transition Pill Graphic',
        keywords: ['2026', '2027', 'transition', 'arrow', 'recap', 'new year', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 100"><rect x="8" y="10" width="524" height="80" rx="40" fill="#111827" stroke="#FACC15" stroke-width="4"/><text x="122" y="64" text-anchor="middle" font-family="monospace" font-weight="700" font-size="36" fill="#9CA3AF" text-decoration="line-through">2026</text><path d="M226 50 H306 M288 34 L308 50 L288 66" fill="none" stroke="#FACC15" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><text x="418" y="66" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="42" fill="#FACC15">2027</text></svg>`,
      },
      {
        id: 'ny27-svg-curved-hny-arc',
        name: 'Arched HAPPY NEW YEAR Editorial Header',
        keywords: ['arc', 'curved', 'happy new year', 'header', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 180"><defs><path id="arcHny" d="M40,156 A220,165 0 0,1 480,156"/></defs><text font-family="Arial Black, sans-serif" font-size="38" letter-spacing="8" fill="#FACC15"><textPath href="#arcHny" startOffset="50%" text-anchor="middle">HAPPY NEW YEAR</textPath></text></svg>`,
      },
      {
        id: 'ny27-svg-zigzag-spark-divider',
        name: 'Kinetic Electric Zig-Zag Divider',
        keywords: ['divider', 'zigzag', 'line', 'electric', 'accent', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 60"><polyline points="12,42 52,18 92,42 132,18 172,42 212,18 252,42 292,18 332,42 372,18 412,42 452,18 492,42 548,18" fill="none" stroke="#FACC15" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      },
      {
        id: 'ny27-svg-day1-of-365-badge',
        name: 'DAY 01 / 365 Resolution Counter Badge',
        keywords: ['day 1', '365', 'resolution', 'fitness', 'goals', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 110"><rect x="6" y="6" width="408" height="98" rx="16" fill="#09090B" stroke="#F97316" stroke-width="5"/><text x="210" y="50" text-anchor="middle" font-family="monospace" font-weight="700" font-size="18" letter-spacing="5" fill="#FDBA74">FRESH START 2027</text><text x="210" y="88" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="38" letter-spacing="4" fill="#FFFFFF">DAY 01 / 365</text></svg>`,
      },
      {
        id: 'ny27-svg-27-off-promo-star',
        name: '27% OFF New Year Sale Promo Badge',
        keywords: ['27%', 'sale', 'discount', 'promo', 'ecommerce', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280"><circle cx="140" cy="140" r="126" fill="#EF4444" stroke="#09090B" stroke-width="7"/><circle cx="140" cy="140" r="108" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="8 6"/><text x="140" y="138" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="68" fill="#FACC15">27%</text><text x="140" y="186" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="32" letter-spacing="4" fill="#FFFFFF">OFF</text></svg>`,
      },
      {
        id: 'ny27-svg-gold-divider-diamond',
        name: 'Luxury Gold Hairline Diamond Divider',
        keywords: ['divider', 'gold', 'luxury', 'hairline', 'diamond', '2027', 'svg'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 48"><line x1="16" y1="24" x2="244" y2="24" stroke="#D4AF37" stroke-width="2.5"/><polygon points="280,6 298,24 280,42 262,24" fill="#D4AF37"/><line x1="316" y1="24" x2="544" y2="24" stroke="#D4AF37" stroke-width="2.5"/></svg>`,
      },
    ],
  },
];
