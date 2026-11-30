import type { StarterTemplate } from './templates';
import {
  singleArtboardState,
  imgLayer,
  txtLayer,
  rectLayer,
  svgDataUrl,
  fullBleedTextureUrl,
} from './flagshipTemplates';

const SQ = { width: 1080, height: 1080, name: 'Instagram Square' };
const PORTRAIT = { width: 1080, height: 1350, name: 'Portrait Flyer (4:5)' };
const STORY = { width: 1080, height: 1920, name: 'Vertical Poster (9:16)' };

// ── Custom crisp vector illustrations for self-contained, zero-broken-link templates ──

const SPADE_GIFTBOX_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420" width="600" height="420">
  <defs>
    <radialGradient id="spGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#00FF66" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#004D18" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="boxBody" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#8B5CF6"/>
      <stop offset="55%" stop-color="#590DF2"/>
      <stop offset="100%" stop-color="#31058A"/>
    </linearGradient>
    <linearGradient id="goldCoin" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF0A6"/>
      <stop offset="50%" stop-color="#FFD000"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
    <linearGradient id="nairaBill" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4ADE80"/>
      <stop offset="100%" stop-color="#15803D"/>
    </linearGradient>
  </defs>
  <circle cx="300" cy="210" r="210" fill="url(#spGlow)"/>
  <!-- Flying Naira banknotes -->
  <g transform="translate(80,105) rotate(-24)">
    <rect width="128" height="62" rx="8" fill="url(#nairaBill)" stroke="#DCFCE7" stroke-width="3"/>
    <text x="64" y="40" text-anchor="middle" fill="#FFFFFF" font-family="Inter,sans-serif" font-weight="900" font-size="22">N300K</text>
  </g>
  <g transform="translate(395,70) rotate(22)">
    <rect width="132" height="64" rx="8" fill="url(#nairaBill)" stroke="#DCFCE7" stroke-width="3"/>
    <text x="66" y="41" text-anchor="middle" fill="#FFFFFF" font-family="Inter,sans-serif" font-weight="900" font-size="22">N300K</text>
  </g>
  <g transform="translate(420,230) rotate(-14)">
    <rect width="116" height="56" rx="8" fill="url(#nairaBill)" stroke="#DCFCE7" stroke-width="3"/>
    <text x="58" y="36" text-anchor="middle" fill="#FFFFFF" font-family="Inter,sans-serif" font-weight="900" font-size="20">BONUS</text>
  </g>
  <!-- Gold coins -->
  <g transform="translate(135,260)"><circle r="28" fill="url(#goldCoin)" stroke="#FEF08A" stroke-width="4"/><text y="9" text-anchor="middle" fill="#78350F" font-family="Inter,sans-serif" font-weight="900" font-size="24">N</text></g>
  <g transform="translate(475,180)"><circle r="24" fill="url(#goldCoin)" stroke="#FEF08A" stroke-width="4"/><text y="8" text-anchor="middle" fill="#78350F" font-family="Inter,sans-serif" font-weight="900" font-size="20">N</text></g>
  <g transform="translate(220,76)"><circle r="20" fill="url(#goldCoin)" stroke="#FEF08A" stroke-width="3"/><text y="7" text-anchor="middle" fill="#78350F" font-family="Inter,sans-serif" font-weight="900" font-size="16">N</text></g>
  <!-- 3D Glossy Purple Gift Box -->
  <g transform="translate(180,145) rotate(-4)">
    <ellipse cx="120" cy="218" rx="115" ry="22" fill="#00280A" opacity="0.45"/>
    <rect x="20" y="55" width="200" height="150" rx="22" fill="url(#boxBody)" stroke="#C4B5FD" stroke-width="3"/>
    <rect x="102" y="55" width="36" height="150" fill="#34D399"/>
    <rect x="8" y="18" width="224" height="48" rx="14" fill="#6D28D9" stroke="#DDD6FE" stroke-width="3" transform="rotate(-6 120 42)"/>
    <rect x="102" y="14" width="36" height="52" fill="#6EE7B7" transform="rotate(-6 120 42)"/>
    <path d="M120 18 C82 -18, 52 8, 92 26 Z" fill="#34D399" stroke="#A7F3D0" stroke-width="2"/>
    <path d="M120 18 C158 -18, 188 8, 148 26 Z" fill="#10B981" stroke="#A7F3D0" stroke-width="2"/>
  </g>
</svg>
`);

const DEFI_PHONE_MOCKUP_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 720" width="460" height="720">
  <defs>
    <linearGradient id="phoneFrame" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#334155"/>
      <stop offset="50%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
    <linearGradient id="cardGlow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#14B8A6" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.1"/>
    </linearGradient>
  </defs>
  <g transform="translate(45,35) rotate(8 185 320)">
    <rect x="0" y="0" width="370" height="650" rx="54" fill="url(#phoneFrame)" stroke="#64748B" stroke-width="4"/>
    <rect x="16" y="16" width="338" height="618" rx="42" fill="#0B1218"/>
    <rect x="135" y="30" width="100" height="22" rx="11" fill="#020617"/>
    <!-- App UI -->
    <text x="44" y="108" fill="#94A3B8" font-family="Inter,sans-serif" font-size="16" font-weight="600">defi.com</text>
    <rect x="38" y="140" width="294" height="92" rx="18" fill="url(#cardGlow)" stroke="#2DD4BF" stroke-width="1.5"/>
    <text x="58" y="176" fill="#5EEAD4" font-family="Inter,sans-serif" font-size="13" font-weight="700">CLAIM YOUR HANDLE</text>
    <text x="58" y="210" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="24" font-weight="800">henry.defi.com</text>
    <text x="44" y="290" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="28" font-weight="800">Welcome to defi.com</text>
    <text x="44" y="324" fill="#94A3B8" font-family="Inter,sans-serif" font-size="15">Verify your identity to activate</text>
    <text x="44" y="346" fill="#94A3B8" font-family="Inter,sans-serif" font-size="15">your defi.com metal card.</text>
    <rect x="38" y="390" width="294" height="145" rx="20" fill="#111C24" stroke="#1E293B" stroke-width="1.5"/>
    <circle cx="80" cy="436" r="18" fill="#14B8A6"/>
    <text x="112" y="432" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="16" font-weight="700">Virtual + Metal Card</text>
    <text x="112" y="454" fill="#64748B" font-family="Inter,sans-serif" font-size="13">Zero FX fees worldwide</text>
    <rect x="58" y="480" width="254" height="36" rx="10" fill="#14B8A6"/>
    <text x="185" y="503" text-anchor="middle" fill="#042F2E" font-family="Inter,sans-serif" font-size="14" font-weight="800">ACTIVATE DEFI ID</text>
  </g>
</svg>
`);

const ISOMETRIC_LAPTOP_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 440" width="560" height="440">
  <defs>
    <linearGradient id="lapBody" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="100%" stop-color="#64748B"/>
    </linearGradient>
    <linearGradient id="lapScreen" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
  </defs>
  <ellipse cx="290" cy="365" rx="220" ry="38" fill="#0B1320" opacity="0.45"/>
  <!-- Screen lid -->
  <polygon points="165,65 495,120 450,305 120,248" fill="#94A3B8" stroke="#CBD5E1" stroke-width="3"/>
  <polygon points="175,78 482,129 442,292 134,240" fill="url(#lapScreen)"/>
  <!-- Metrics bars on screen -->
  <rect x="195" y="135" width="90" height="14" rx="7" fill="#FF6B4A" transform="rotate(9 195 135)"/>
  <rect x="190" y="164" width="160" height="10" rx="5" fill="#38BDF8" opacity="0.8" transform="rotate(9 190 164)"/>
  <rect x="186" y="188" width="120" height="10" rx="5" fill="#475569" transform="rotate(9 186 188)"/>
  <polyline points="195,228 245,212 290,225 355,180 415,192" fill="none" stroke="#34D399" stroke-width="5" stroke-linecap="round"/>
  <!-- Base keyboard deck -->
  <polygon points="120,248 450,305 335,375 35,310" fill="url(#lapBody)" stroke="#F1F5F9" stroke-width="2"/>
  <polygon points="135,264 395,308 325,350 76,304" fill="#334155" opacity="0.65"/>
</svg>
`);

const BAMBOO_PHONE_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 660" width="460" height="660">
  <g transform="translate(55,30) rotate(-6 175 300)">
    <rect width="350" height="600" rx="48" fill="#0B1410" stroke="#4ADE80" stroke-opacity="0.35" stroke-width="3"/>
    <rect x="14" y="14" width="322" height="572" rx="38" fill="#101D17"/>
    <rect x="128" y="26" width="94" height="20" rx="10" fill="#050A08"/>
    <text x="38" y="96" fill="#86EFAC" font-family="Inter,sans-serif" font-size="14" font-weight="800" letter-spacing="1.5">IPO ORDER SUMMARY</text>
    <rect x="34" y="118" width="282" height="84" rx="18" fill="#172A21" stroke="#22C55E" stroke-opacity="0.3"/>
    <circle cx="72" cy="160" r="20" fill="#22C55E"/>
    <text x="72" y="166" text-anchor="middle" fill="#052E16" font-family="Inter,sans-serif" font-weight="900" font-size="16">DC</text>
    <text x="106" y="154" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="18" font-weight="800">Dangote Cement</text>
    <text x="106" y="176" fill="#86EFAC" font-family="Inter,sans-serif" font-size="13">NGX: DANGCEM</text>
    <text x="38" y="246" fill="#94A3B8" font-family="Inter,sans-serif" font-size="15">No. of units</text>
    <text x="312" y="246" text-anchor="end" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="16" font-weight="800">100</text>
    <line x1="38" y1="266" x2="312" y2="266" stroke="#1E3A2F" stroke-width="1.5"/>
    <text x="38" y="302" fill="#94A3B8" font-family="Inter,sans-serif" font-size="15">Offer price</text>
    <text x="312" y="302" text-anchor="end" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="16" font-weight="800">N525.00</text>
    <line x1="38" y1="322" x2="312" y2="322" stroke="#1E3A2F" stroke-width="1.5"/>
    <text x="38" y="358" fill="#94A3B8" font-family="Inter,sans-serif" font-size="15">IPO Fee</text>
    <text x="312" y="358" text-anchor="end" fill="#4ADE80" font-family="Inter,sans-serif" font-size="16" font-weight="900">N0.00 (FREE)</text>
    <rect x="34" y="396" width="282" height="76" rx="18" fill="#14532D"/>
    <text x="54" y="424" fill="#BBF7D0" font-family="Inter,sans-serif" font-size="13" font-weight="700">TOTAL INVESTMENT</text>
    <text x="54" y="456" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="28" font-weight="900">N52,500.00</text>
    <rect x="34" y="498" width="282" height="52" rx="26" fill="#4ADE80"/>
    <text x="175" y="530" text-anchor="middle" fill="#052E16" font-family="Inter,sans-serif" font-size="16" font-weight="900">CONFIRM ORDER</text>
  </g>
</svg>
`);

const MALDIVES_SANDBAR_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs>
    <linearGradient id="oceanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284C7"/>
      <stop offset="50%" stop-color="#06B6D4"/>
      <stop offset="100%" stop-color="#0F766E"/>
    </linearGradient>
    <radialGradient id="sandbar" cx="50%" cy="62%" r="48%">
      <stop offset="0%" stop-color="#FEF3C7"/>
      <stop offset="65%" stop-color="#FDE68A" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#oceanGrad)"/>
  <ellipse cx="540" cy="660" rx="520" ry="260" fill="url(#sandbar)"/>
  <ellipse cx="540" cy="690" rx="340" ry="110" fill="#FEF9C3" opacity="0.9"/>
  <!-- Stylized palm fronds -->
  <g fill="#064E3B" opacity="0.82">
    <path d="M-20 420 Q120 340 240 440 Q130 415 -20 465 Z"/>
    <path d="M-20 450 Q100 410 190 520 Q95 470 -20 500 Z"/>
    <path d="M1100 380 Q950 310 830 420 Q950 390 1100 440 Z"/>
    <path d="M1100 430 Q970 395 880 500 Q980 450 1100 485 Z"/>
  </g>
</svg>
`);

const BARCODE_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 70" width="240" height="70">
  <g fill="#111111">
    <rect x="0" y="0" width="6" height="54"/><rect x="10" y="0" width="3" height="54"/><rect x="18" y="0" width="9" height="54"/>
    <rect x="32" y="0" width="4" height="54"/><rect x="42" y="0" width="8" height="54"/><rect x="55" y="0" width="3" height="54"/>
    <rect x="64" y="0" width="11" height="54"/><rect x="80" y="0" width="4" height="54"/><rect x="90" y="0" width="6" height="54"/>
    <rect x="102" y="0" width="3" height="54"/><rect x="110" y="0" width="10" height="54"/><rect x="126" y="0" width="4" height="54"/>
    <rect x="136" y="0" width="7" height="54"/><rect x="148" y="0" width="3" height="54"/><rect x="158" y="0" width="9" height="54"/>
    <rect x="172" y="0" width="5" height="54"/><rect x="184" y="0" width="3" height="54"/><rect x="194" y="0" width="8" height="54"/>
    <rect x="208" y="0" width="4" height="54"/><rect x="218" y="0" width="10" height="54"/><rect x="234" y="0" width="6" height="54"/>
  </g>
  <text x="120" y="68" text-anchor="middle" fill="#111111" font-family="monospace" font-size="12" letter-spacing="4">DL-2026-INTVRT</text>
</svg>
`);

const ARCHITECTURAL_LUXURY_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 620" width="1080" height="620">
  <defs>
    <linearGradient id="skyBlue" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0284C7"/>
      <stop offset="70%" stop-color="#7DD3FC"/>
      <stop offset="100%" stop-color="#E0F2FE"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="620" fill="url(#skyBlue)"/>
  <!-- Contemporary luxury white & slate apartment block -->
  <rect x="120" y="130" width="840" height="440" rx="6" fill="#F8FAFC"/>
  <rect x="120" y="130" width="840" height="24" fill="#1E293B"/>
  <rect x="155" y="180" width="220" height="130" fill="#0F172A"/>
  <rect x="425" y="180" width="230" height="130" fill="#334155"/>
  <rect x="705" y="180" width="220" height="130" fill="#0F172A"/>
  <!-- Wood louver accents -->
  <rect x="385" y="180" width="28" height="350" fill="#B45309"/>
  <rect x="667" y="180" width="28" height="350" fill="#B45309"/>
  <!-- Second floor balconies -->
  <rect x="155" y="340" width="220" height="115" fill="#1E293B"/>
  <rect x="425" y="340" width="230" height="115" fill="#0F172A"/>
  <rect x="705" y="340" width="220" height="115" fill="#1E293B"/>
  <rect x="120" y="455" width="840" height="12" fill="#CBD5E1"/>
  <!-- Landscaped foreground strip -->
  <rect x="0" y="555" width="1080" height="65" fill="#14532D"/>
</svg>
`);

/**
 * 15 High-Craft Curated Templates derived from the Kreathief Prompt Library:
 * Covers African Market, Fintech/Web3, SaaS, Nightlife/Events, Streetwear,
 * Editorial Print, Real Estate, Travel, and Podcast Cover archetypes.
 */
export const CURATED_PROMPT_TEMPLATES: StarterTemplate[] = [
  // 1. 3D Commercial Gaming Promo (SPADE.NG — N300,000 Welcome Bonus)
  {
    id: 'prompt_spade_gaming_promo',
    name: '3D Bonus Promo (N300K Welcome)',
    category: 'African Market',
    description: 'Electric lime-green 3D gift box promo with extruded purple Naira typography and compliance footer.',
    size: SQ,
    state: singleArtboardState(SQ, '#00B843', [
      rectLayer(
        'sp_bg_grad',
        'Radial Lime Backdrop',
        0,
        0,
        1080,
        1080,
        'radial-gradient(circle at 50% 38%, #00FF66 0%, #009930 62%, #004D18 100%)'
      ),
      txtLayer('sp_brand', 'Brand Header', 'SPADE', 360, 48, 360, 44, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
      }),
      imgLayer('sp_gift', '3D Gift Box & Cash', SPADE_GIFTBOX_SVG, 240, 110, 600, 420),
      rectLayer('sp_pill_bg', 'Get Up To Pill', 360, 520, 360, 56, '#FFFFFF', { cornerRadius: 28 }),
      txtLayer('sp_pill_txt', 'Get Up To Label', 'GET UP TO', 360, 530, 360, 30, '#590DF2', {
        textAlign: 'center',
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
      txtLayer('sp_amount', 'Hero Bonus Amount', 'N300,000', 80, 582, 920, 146, '#590DF2', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#FFFFFF', width: 12 },
        shadow: { offsetX: 0, offsetY: 14, blur: 0, color: '#31058A', opacity: 1 },
      }),
      rectLayer('sp_ribbon', 'Welcome Bonus Ribbon', 200, 760, 680, 80, '#590DF2', { cornerRadius: 14, rotation: -2 }),
      txtLayer('sp_ribbon_txt', 'Welcome Bonus Text', 'WELCOME BONUS', 200, 774, 680, 46, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        letterSpacing: 4,
        rotation: -2,
      }),
      txtLayer('sp_cta', 'Join CTA', 'WHEN YOU JOIN SPADE.NG TODAY.', 120, 875, 840, 28, '#052E16', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 2,
      }),
      rectLayer('sp_18_pill', 'Compliance Badge', 280, 945, 340, 42, 'transparent', {
        cornerRadius: 21,
        stroke: { color: '#052E16', width: 2 },
      }),
      txtLayer('sp_18_txt', 'Compliance Text', '18+ GAMBLE RESPONSIBLY', 280, 956, 340, 16, '#052E16', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('sp_tcs', 'Terms Text', 'T&Cs Apply', 640, 956, 160, 18, '#052E16', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
    ]),
  },

  // 2. Web3 Fintech Identity Banner (defi.com)
  {
    id: 'prompt_defi_fintech_ad',
    name: 'Fintech Identity Ad (defi.com)',
    category: 'Business',
    description:
      'High-conversion dark slate-teal split layout with bold geometric typography and angled smartphone UI.',
    size: SQ,
    state: singleArtboardState(SQ, '#1E2930', [
      rectLayer('df_bg', 'Slate Teal Backdrop', 0, 0, 1080, 1080, 'linear-gradient(135deg, #232B32 0%, #141E24 100%)'),
      rectLayer('df_logo_sq', 'Brand Emblem', 76, 84, 44, 44, '#14B8A6', { cornerRadius: 12 }),
      txtLayer('df_brand', 'Brand Wordmark', 'defi.com', 136, 86, 260, 34, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
      }),
      txtLayer('df_hl_1', 'Headline Line 1', 'Get in early.', 76, 330, 520, 74, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.05,
      }),
      txtLayer('df_hl_2', 'Headline Line 2', 'Claim your', 76, 420, 520, 74, '#94A3B8', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.05,
      }),
      txtLayer('df_hl_3', 'Headline Line 3', 'defi ID', 76, 510, 520, 82, '#2DD4BF', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.05,
      }),
      txtLayer(
        'df_sub',
        'Supporting Copy',
        'One human-readable handle for multi-chain wallets, global cards, and instant transfers.',
        76,
        630,
        440,
        24,
        '#CBD5E1',
        {
          fontFamily: 'Inter',
          fontWeight: '500',
          lineHeight: 1.5,
        }
      ),
      rectLayer('df_cta_bg', 'CTA Pill', 76, 810, 290, 64, '#14B8A6', { cornerRadius: 32 }),
      txtLayer('df_cta_txt', 'CTA Label', 'RESERVE HANDLE', 76, 830, 290, 20, '#042F2E', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 2,
      }),
      imgLayer('df_phone', 'Smartphone UI Mockup', DEFI_PHONE_MOCKUP_SVG, 570, 175, 460, 720),
    ]),
  },

  // 3. Web3 SaaS Dashboard Graphic (Addressable)
  {
    id: 'prompt_addressable_web3_saas',
    name: 'SaaS Audience Targeting Card',
    category: 'Business',
    description:
      'Minimalist pastel off-white Web3 SaaS graphic with magenta highlight typography and 3 glassmorphic UI cards.',
    size: SQ,
    state: singleArtboardState(SQ, '#F8F7FC', [
      rectLayer(
        'ad_bg',
        'Pastel Glow Backdrop',
        0,
        0,
        1080,
        1080,
        'radial-gradient(circle at 80% 18%, #F5D0FE 0%, #F8F7FC 48%, #EDE9FE 100%)'
      ),
      rectLayer('ad_mark1', 'Logo Segment 1', 420, 74, 24, 24, '#F97316', { cornerRadius: 6, rotation: 45 }),
      rectLayer('ad_mark2', 'Logo Segment 2', 434, 74, 24, 24, '#D946EF', {
        cornerRadius: 6,
        rotation: 45,
        opacity: 0.85,
      }),
      txtLayer('ad_brand', 'Brand Name', 'Addressable', 474, 68, 260, 32, '#1E1B4B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
      }),
      txtLayer('ad_hl1', 'Headline Top', 'Target', 80, 175, 920, 88, '#18181B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('ad_hl2', 'Headline Highlight', 'Wallet Owners', 80, 272, 920, 96, '#C026D3', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('ad_hl3', 'Headline Bottom', 'Using Ads', 80, 376, 920, 88, '#18181B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      // Card 1: Top Locations
      rectLayer('ad_c1', 'Locations Card', 64, 560, 295, 420, '#FFFFFF', {
        cornerRadius: 24,
        stroke: { color: '#E9D5FF', width: 2 },
      }),
      txtLayer('ad_c1_t', 'Locations Title', 'Top Locations', 92, 594, 240, 24, '#18181B', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('ad_c1_r1', 'Loc 1', 'United States      42%', 92, 656, 240, 20, '#3F3F46', {
        fontFamily: 'Inter',
        fontWeight: '600',
      }),
      txtLayer('ad_c1_r2', 'Loc 2', 'United Kingdom    19%', 92, 712, 240, 20, '#3F3F46', {
        fontFamily: 'Inter',
        fontWeight: '600',
      }),
      txtLayer('ad_c1_r3', 'Loc 3', 'Nigeria               16%', 92, 768, 240, 20, '#C026D3', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('ad_c1_r4', 'Loc 4', 'Germany             12%', 92, 824, 240, 20, '#3F3F46', {
        fontFamily: 'Inter',
        fontWeight: '600',
      }),
      // Card 2: Optimization
      rectLayer('ad_c2', 'Optimization Card', 392, 520, 296, 460, '#FFFFFF', {
        cornerRadius: 24,
        stroke: { color: '#E9D5FF', width: 2 },
      }),
      txtLayer('ad_c2_t', 'Optimization Title', 'Optimization', 420, 554, 240, 24, '#18181B', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('ad_c2_m', 'ROAS Metric', '+312%', 420, 610, 240, 62, '#9333EA', { fontFamily: 'Space Grotesk' }),
      txtLayer('ad_c2_s', 'ROAS Sub', 'Wallet Conversion Lift', 420, 690, 240, 18, '#71717A', {
        fontFamily: 'Inter',
        fontWeight: '600',
      }),
      rectLayer('ad_bar1', 'Bar 1', 424, 860, 36, 80, '#E9D5FF', { cornerRadius: 8 }),
      rectLayer('ad_bar2', 'Bar 2', 474, 820, 36, 120, '#D8B4FE', { cornerRadius: 8 }),
      rectLayer('ad_bar3', 'Bar 3', 524, 780, 36, 160, '#C084FC', { cornerRadius: 8 }),
      rectLayer('ad_bar4', 'Bar 4', 574, 740, 36, 200, '#A855F7', { cornerRadius: 8 }),
      rectLayer('ad_bar5', 'Bar 5', 624, 710, 36, 230, '#C026D3', { cornerRadius: 8 }),
      // Card 3: On-chain Audience
      rectLayer('ad_c3', 'Audience Card', 720, 560, 296, 420, '#FFFFFF', {
        cornerRadius: 24,
        stroke: { color: '#E9D5FF', width: 2 },
      }),
      txtLayer('ad_c3_t', 'Audience Title', 'On-chain Behaviour', 748, 594, 240, 22, '#18181B', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('ad_tk1', 'Token 1 Pill', 748, 650, 240, 54, '#FAF5FF', {
        cornerRadius: 12,
        stroke: { color: '#C026D3', width: 1.5 },
      }),
      txtLayer('ad_tk1_t', 'Token 1 Text', '[x]  Uniswap LP', 768, 665, 200, 20, '#6B21A8', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      rectLayer('ad_tk2', 'Token 2 Pill', 748, 722, 240, 54, '#FAF5FF', {
        cornerRadius: 12,
        stroke: { color: '#C026D3', width: 1.5 },
      }),
      txtLayer('ad_tk2_t', 'Token 2 Text', '[x]  1INCH Swappers', 768, 737, 200, 20, '#6B21A8', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      rectLayer('ad_tk3', 'Token 3 Pill', 748, 794, 240, 54, '#FAF5FF', {
        cornerRadius: 12,
        stroke: { color: '#C026D3', width: 1.5 },
      }),
      txtLayer('ad_tk3_t', 'Token 3 Text', '[x]  Pudgy Holders', 768, 809, 200, 20, '#6B21A8', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
    ]),
  },

  // 4. B2B Tech Pricing Ad (proxy-cheap — Speed is Profit)
  {
    id: 'prompt_proxy_cheap_b2b',
    name: 'B2B Tech Pricing Ad (Speed is Profit)',
    category: 'Business',
    description: 'Slate-blue B2B SaaS ad with coral-orange headline, bold pricing pill, and isometric metallic laptop.',
    size: SQ,
    state: singleArtboardState(SQ, '#243447', [
      rectLayer('pc_bg', 'Slate Blue Backdrop', 0, 0, 1080, 1080, 'linear-gradient(145deg, #2D4057 0%, #1A2736 100%)'),
      txtLayer('pc_hl1', 'Headline White', 'Speed is Profit', 76, 92, 760, 76, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('pc_hl2', 'Headline Coral', 'High-Performance\nDatacenter Proxies', 76, 192, 680, 56, '#FF6B4A', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.15,
      }),
      txtLayer('pc_kicker', 'Starts From Kicker', 'STARTS FROM', 76, 380, 280, 18, '#CBD5E1', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 4,
      }),
      rectLayer('pc_price_pill', 'Price Badge', 76, 418, 355, 112, '#FFFFFF', { cornerRadius: 24 }),
      txtLayer('pc_price_val', 'Price Value', '$1.13', 104, 434, 195, 72, '#FF4D3D', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('pc_price_unit', 'Price Unit', '/ proxy', 298, 466, 120, 28, '#64748B', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      imgLayer('pc_laptop', 'Isometric Laptop', ISOMETRIC_LAPTOP_SVG, 460, 420, 580, 460),
      txtLayer('pc_logo', 'Company Logo', 'proxy-cheap', 76, 940, 360, 34, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
      }),
      rectLayer('pc_arrow_btn', 'CTA Arrow Circle', 912, 916, 88, 88, '#FF6B4A', { cornerRadius: 44 }),
      txtLayer('pc_arrow_txt', 'Arrow Glyph', '->', 912, 938, 88, 38, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
    ]),
  },

  // 5. Dark Classical Halftone Print Poster (BROKEN / HOLLO PRAYER)
  {
    id: 'prompt_broken_hollow_prayer',
    name: 'Dark Classical Poster (BROKEN)',
    category: 'Personal',
    description:
      'Distressed crimson & charcoal editorial poster with serif typography, halftone grain, and classical frame.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#14080A', [
      rectLayer(
        'bp_bg',
        'Crimson Charcoal Base',
        0,
        0,
        1080,
        1350,
        'radial-gradient(circle at 50% 45%, #4A0E17 0%, #14080A 72%, #090405 100%)'
      ),
      imgLayer('bp_grain', 'Halftone Print Grain', fullBleedTextureUrl('heavyGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.35,
      }),
      txtLayer('bp_title', 'Top Title BROKEN', 'BROKEN', 60, 56, 960, 178, '#DC2626', {
        textAlign: 'center',
        fontFamily: 'Playfair Display',
        letterSpacing: 12,
      }),
      rectLayer('bp_frame', 'Classical Portrait Frame', 220, 280, 640, 680, '#1F1215', {
        cornerRadius: 6,
        stroke: { color: '#7F1D1D', width: 3 },
      }),
      txtLayer(
        'bp_frame_hint',
        'Artwork Placeholder',
        'DROP CLASSICAL\nSCULPTURE / PORTRAIT',
        260,
        565,
        560,
        28,
        '#991B1B',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 4,
        }
      ),
      txtLayer(
        'bp_quote',
        'Fine Print Editorial',
        'HER LIPS FORGOT THE PRAYERS  //  ONLY THE FRACTURES REMEMBER WHAT SHE BEGGED FOR',
        90,
        995,
        900,
        18,
        '#FCA5A5',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 3,
        }
      ),
      txtLayer('bp_footer_title', 'Bottom Antique Title', 'HOLLO PRAYER', 60, 1055, 960, 118, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Playfair Display',
        letterSpacing: 8,
      }),
      txtLayer('bp_credit', 'Studio Credit', 'ARCHIVE EDITION 04  •  PRESS PROOF', 80, 1260, 920, 16, '#DC2626', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 6,
      }),
    ]),
  },

  // 6. Streetwear Techwear Blueprint Poster (SOCIAL INTROVERT / COMFORTZONE)
  {
    id: 'prompt_social_introvert_streetwear',
    name: 'Techwear Blueprint (SOCIAL INTROVERT)',
    category: 'Personal',
    description:
      'Off-white industrial streetwear spec sheet with crop marks, toxic slime-green graffiti overlay, and barcode.',
    size: STORY,
    state: singleArtboardState(STORY, '#ECEAE1', [
      // Technical border & crop lines
      rectLayer('si_border', 'Spec Sheet Frame', 44, 44, 992, 1832, 'transparent', {
        stroke: { color: '#1A1A1A', width: 2 },
      }),
      txtLayer('si_meta_tl', 'Top Left Tag', 'DREAMLAB // SPEC 04', 76, 72, 360, 20, '#1A1A1A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 3,
      }),
      txtLayer('si_meta_tr', 'Top Right Tag', 'LOWKEY MODE [ON]', 640, 72, 360, 20, '#1A1A1A', {
        textAlign: 'right',
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 3,
      }),
      txtLayer('si_social', 'Giant SOCIAL Header', 'SOCIAL', 60, 140, 960, 220, '#1A1A1A', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: -4,
      }),
      txtLayer('si_introvert', 'Slime Green Graffiti Overlay', 'INTROVERT', 60, 290, 960, 152, '#52FF00', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#111111', width: 10 },
        rotation: -3,
      }),
      rectLayer('si_model_box', 'Model Cutout Frame', 190, 500, 700, 920, '#18181B', {
        cornerRadius: 4,
      }),
      txtLayer(
        'si_model_lbl',
        'Model Slot Hint',
        'REPLACE WITH\nSTREETWEAR LOOKBOOK PHOTO',
        230,
        910,
        620,
        28,
        '#A1A1AA',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 3,
        }
      ),
      txtLayer(
        'si_col_l',
        'Manifesto Left',
        'QUIET MIND.\nLOUD AMBITION.\nSTAY IN YOUR LANE.',
        76,
        1460,
        440,
        22,
        '#1A1A1A',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          lineHeight: 1.45,
        }
      ),
      txtLayer(
        'si_col_r',
        'Manifesto Right',
        'I DO NOT HATE PEOPLE,\nI JUST PREFER QUALITY\nOVER QUANTITY.',
        560,
        1460,
        440,
        22,
        '#1A1A1A',
        {
          textAlign: 'right',
          fontFamily: 'Inter',
          fontWeight: '700',
          lineHeight: 1.45,
        }
      ),
      txtLayer('si_comfort', 'Bottom Industrial Title', 'COMFORTZONE', 60, 1620, 960, 114, '#111111', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 4,
      }),
      imgLayer('si_barcode', 'Techwear Barcode', BARCODE_SVG, 420, 1770, 240, 70),
    ]),
  },

  // 7. Afrobeats Monochrome Torn-Paper Editorial (MR MONEY WITH THE VIBE)
  {
    id: 'prompt_asake_editorial_collage',
    name: 'Afrobeats Editorial Collage',
    category: 'African Market',
    description:
      'High-contrast monochrome music editorial poster with bold white masthead, vertical column, and orange accent.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#09090B', [
      txtLayer('as_mast', 'Giant Artist Masthead', 'ASAKE', 50, 36, 980, 245, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 10,
      }),
      rectLayer('as_rip_white', 'Editorial Paper Band', 0, 920, 1080, 430, '#F4F4F5'),
      rectLayer('as_portrait', 'Artist Cutout Frame', 310, 260, 560, 720, '#18181B', {
        stroke: { color: '#FFFFFF', width: 4 },
      }),
      txtLayer('as_portrait_lbl', 'Portrait Placeholder', 'MONOCHROME\nARTIST CUTOUT', 340, 580, 500, 28, '#71717A', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 4,
      }),
      txtLayer('as_left_col', 'Stacked Title Column', 'MR\nMONEY\nWITH\nTHE VIBE', 56, 330, 240, 48, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.05,
      }),
      txtLayer('as_sub_left', 'Artist Full Name', 'OLOLADE MI\nLIVE IN CONCERT', 56, 620, 240, 22, '#FF5500', {
        fontFamily: 'Inter',
        fontWeight: '900',
        lineHeight: 1.3,
      }),
      rectLayer('as_orange_badge', 'Vivid Orange Accent', 875, 970, 145, 145, '#FF5500', { cornerRadius: 73 }),
      txtLayer('as_orange_txt', 'Accent Glyph', 'LIVE', 875, 1020, 145, 36, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer(
        'as_bio',
        'Editorial Copy',
        'LAGOS TO LONDON  //  AN EXPLOSIVE FUSION OF AMAPIANO, FUJI, AND AFROBEATS ENERGY.',
        64,
        980,
        760,
        30,
        '#09090B',
        {
          fontFamily: 'Space Grotesk',
          lineHeight: 1.25,
        }
      ),
      imgLayer('as_barcode', 'Editorial Barcode', BARCODE_SVG, 64, 1220, 240, 70),
      txtLayer('as_issue', 'Issue Metadata', 'ISSUE 01  •  0123456789', 580, 1245, 430, 22, '#09090B', {
        textAlign: 'right',
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 3,
      }),
    ]),
  },

  // 8. Detty Dec Fest Lagos Nightlife Poster
  {
    id: 'prompt_detty_dec_fest',
    name: 'Detty Dec Fest Nightlife Poster',
    category: 'African Market',
    description:
      'High-contrast neon-green, electric-red, and obsidian festival poster with sticker date/ticket badges.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#0B0B0F', [
      rectLayer('dd_red_slash', 'Electric Red Accent Block', -60, 620, 1200, 340, '#FF1E42', { rotation: -6 }),
      txtLayer('dd_top', 'Festival Header', 'DETTY DEC FEST', 60, 56, 960, 86, '#39FF14', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#000000', width: 6 },
        rotation: -2,
      }),
      txtLayer('dd_headliner', 'Massive Headliner', 'HEADLINER', 40, 152, 1000, 168, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#39FF14', width: 6 },
      }),
      rectLayer('dd_photo', 'Artist Photo Frame', 240, 355, 600, 580, '#18181B', {
        cornerRadius: 24,
        stroke: { color: '#39FF14', width: 4 },
      }),
      txtLayer('dd_photo_txt', 'Artist Slot', 'DROP HEADLINER\nPHOTOGRAPH HERE', 270, 610, 540, 28, '#A1A1AA', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      // Stylized vector stickers
      rectLayer('dd_stk_date', 'Date Sticker Pink', 64, 965, 340, 74, '#F472B6', { cornerRadius: 14, rotation: -4 }),
      txtLayer('dd_stk_date_t', 'Date Text', '18TH DEC. 2026', 64, 985, 340, 30, '#09090B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: -4,
      }),
      rectLayer('dd_stk_loc', 'Location Sticker Blue', 710, 960, 300, 74, '#38BDF8', { cornerRadius: 14, rotation: 3 }),
      txtLayer('dd_stk_loc_t', 'Location Text', 'LAGOS, NG', 710, 980, 300, 32, '#09090B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: 3,
      }),
      rectLayer('dd_stk_tix', 'Ticket Sticker Beige', 160, 1080, 760, 76, '#FEF3C7', { cornerRadius: 16 }),
      txtLayer('dd_stk_tix_t', 'Ticket Text', 'GET YOUR TICKETS AT DETTYDECFEST.COM', 160, 1102, 760, 26, '#09090B', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 1.5,
      }),
      txtLayer('dd_sub', 'Grand Opening Line', 'GRAND OPENING  -  DAY 1 OF 13', 80, 1190, 920, 26, '#39FF14', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 4,
      }),
      txtLayer(
        'dd_partners',
        'Partner Logos',
        'DOT TIX   •   LIVESPOT   •   LAGOS NIGHTLIFE',
        80,
        1265,
        920,
        18,
        '#A1A1AA',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
          letterSpacing: 4,
        }
      ),
    ]),
  },

  // 9. Summer Festival Flyer (PARTY IN THE YARD)
  {
    id: 'prompt_party_in_the_yard',
    name: 'Summer Festival (PARTY IN THE YARD)',
    category: 'African Market',
    description:
      'Cream halftone festival flyer with mint-lime comic brutalist headline, 3-column lineup grid, and black footer.',
    size: STORY,
    state: singleArtboardState(STORY, '#F5F2E8', [
      txtLayer('py_pre', 'Presenter Header', 'TASTE N CHILL PRESENTS', 80, 72, 920, 26, '#111111', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 8,
      }),
      txtLayer('py_l1', 'Title PARTY', 'PARTY', 60, 128, 960, 210, '#4ADE80', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#111111', width: 12 },
        shadow: { offsetX: 8, offsetY: 12, blur: 0, color: '#111111', opacity: 1 },
      }),
      txtLayer('py_mid', 'Connector IN THE', 'IN THE', 340, 355, 400, 42, '#111111', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
      }),
      txtLayer('py_l2', 'Title YARD', 'YARD', 60, 395, 960, 210, '#4ADE80', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#111111', width: 12 },
        shadow: { offsetX: 8, offsetY: 12, blur: 0, color: '#111111', opacity: 1 },
      }),
      // Time pill
      rectLayer('py_time_pill', 'Time Pill', 64, 650, 180, 108, '#14532D', { cornerRadius: 22, rotation: -6 }),
      txtLayer('py_time_txt', 'Time Value', 'TIME\n7PM', 64, 668, 180, 32, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: -6,
        lineHeight: 1.15,
      }),
      // Main Trio Photo Slot
      rectLayer('py_photo', 'Festival Trio Frame', 140, 680, 800, 720, '#E2DDD0', {
        cornerRadius: 28,
        stroke: { color: '#111111', width: 4 },
      }),
      txtLayer(
        'py_photo_hint',
        'Photo Slot Label',
        'DROP FESTIVAL GROUP\nPHOTOGRAPH HERE',
        180,
        1000,
        720,
        30,
        '#57534E',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
      // 3-Column Event Grid Card
      rectLayer('py_grid_bg', 'Lineup Info Card', 56, 1440, 740, 220, '#FFFFFF', {
        cornerRadius: 20,
        stroke: { color: '#111111', width: 3 },
      }),
      txtLayer('py_c1', 'Hosts Col', 'HOSTED BY:\nUNKLE LOUDA\nPEARL • ELNINO', 78, 1474, 220, 22, '#111111', {
        fontFamily: 'Inter',
        fontWeight: '800',
        lineHeight: 1.4,
      }),
      txtLayer('py_c2', 'Music Col', 'MUSIC BY:\nDJ GOLD\nYAGI', 318, 1474, 210, 22, '#111111', {
        fontFamily: 'Inter',
        fontWeight: '800',
        lineHeight: 1.4,
      }),
      txtLayer('py_c3', 'Drums Hype Col', 'DRUMS BY:\nAY DRUMS\nHYPE: AGBA', 548, 1474, 220, 22, '#111111', {
        fontFamily: 'Inter',
        fontWeight: '800',
        lineHeight: 1.4,
      }),
      // Calendar Badge
      rectLayer('py_cal_bg', 'Date Badge', 820, 1440, 204, 220, '#4D7C0F', {
        cornerRadius: 20,
        stroke: { color: '#111111', width: 3 },
      }),
      txtLayer('py_cal_txt', 'Date Text', '12\nFEB\nTHU', 820, 1470, 204, 52, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.05,
      }),
      // Solid Black Footer
      rectLayer('py_footer', 'Footer Bar', 0, 1710, 1080, 210, '#09090B'),
      txtLayer(
        'py_ft_1',
        'Venue Title',
        'TASTE N CHILL  •  1ST AVENUE CORNERSHOP, GWARIMPA',
        56,
        1756,
        968,
        26,
        '#FFFFFF',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
        }
      ),
      txtLayer(
        'py_ft_2',
        'Contact Info',
        'FOR MORE INFO: +234 814 192 9338  |  +234 816 804 2545',
        56,
        1815,
        968,
        24,
        '#4ADE80',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '700',
        }
      ),
    ]),
  },

  // 10. Outdoor Hiking Event Card (The Ado-Awaye Ascent)
  {
    id: 'prompt_ado_awaye_ascent',
    name: 'Hiking Trip Flyer (ADO-AWAYE ASCENT)',
    category: 'African Market',
    description:
      'Vibrant sky-blue outdoor event card with rounded white stage, 3-tone stacked title, and adventure stickers.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#38BDF8', [
      rectLayer(
        'aa_sky',
        'Sky Blue Backdrop',
        0,
        0,
        1080,
        1350,
        'linear-gradient(180deg, #38BDF8 0%, #0EA5E9 75%, #064E3B 100%)'
      ),
      txtLayer('aa_present', 'Presenter Line', 'TMARVEL ENTERTAINMENT PRESENTS', 80, 44, 920, 22, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 5,
      }),
      rectLayer('aa_card', 'Main White Card', 64, 96, 952, 970, '#FFFFFF', { cornerRadius: 36 }),
      txtLayer('aa_t1', 'Title THE', 'THE', 100, 136, 880, 42, '#111111', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 12,
      }),
      txtLayer('aa_t2', 'Title ADO-AWAYE', 'ADO-AWAYE', 90, 188, 900, 112, '#FACC15', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#111111', width: 4 },
      }),
      txtLayer('aa_t3', 'Title ASCENT', 'ASCENT', 90, 294, 900, 154, '#DC2626', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('aa_photo', 'Hiker Action Frame', 160, 475, 760, 480, '#E2E8F0', {
        cornerRadius: 24,
      }),
      txtLayer(
        'aa_photo_lbl',
        'Photo Placeholder',
        'DROP HIKING ACTION\nPHOTOGRAPH HERE',
        200,
        680,
        680,
        28,
        '#475569',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
      // Adventure stickers
      rectLayer('aa_s1', 'Experience Sticker', 96, 920, 240, 56, '#F97316', { cornerRadius: 12, rotation: -5 }),
      txtLayer('aa_s1_t', 'Experience Text', 'EXPERIENCE', 96, 935, 240, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: -5,
      }),
      rectLayer('aa_s2', 'Climb Sticker', 420, 936, 200, 56, '#FACC15', { cornerRadius: 12, rotation: 3 }),
      txtLayer('aa_s2_t', 'Climb Text', 'CLIMB', 420, 951, 200, 26, '#111111', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: 3,
      }),
      rectLayer('aa_s3', 'Explore Sticker', 724, 916, 240, 56, '#9333EA', { cornerRadius: 12, rotation: -3 }),
      txtLayer('aa_s3_t', 'Explore Text', 'EXPLORE', 724, 931, 240, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: -3,
      }),
      // Dark green destination panel
      rectLayer('aa_footer', 'Destination Panel', 64, 1100, 952, 200, '#064E3B', { cornerRadius: 26 }),
      txtLayer(
        'aa_dest',
        'Destination Text',
        'DESTINATION: ADO-AWAYE, OYO STATE  |  IYAKE LAKE',
        96,
        1134,
        888,
        26,
        '#FACC15',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
        }
      ),
      txtLayer('aa_date', 'Date Line', 'OCTOBER 2026', 96, 1180, 888, 32, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 6,
      }),
      txtLayer(
        'aa_info',
        'Contact Details',
        'FOR MORE INFO: TMARVEL 07065014101  •  IG: @TMARVEL_ENTERTAINMENT',
        96,
        1236,
        888,
        20,
        '#D1FAE5',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '700',
        }
      ),
    ]),
  },

  // 11. Luxury Real Estate Promo (CITADEL OASIS LEKKI)
  {
    id: 'prompt_citadel_oasis_realestate',
    name: 'Real Estate Promo (CITADEL OASIS)',
    category: 'African Market',
    description:
      'Luxury Lekki real estate flyer with architectural render, crossed-out price, and orange/navy payment plan cards.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#FFFFFF', [
      imgLayer('co_arch', 'Architectural Rendering', ARCHITECTURAL_LUXURY_SVG, 0, 0, 1080, 620),
      rectLayer('co_badge', 'Exclusive Release Corner', 740, 32, 308, 64, '#0F172A', { cornerRadius: 32 }),
      txtLayer('co_badge_t', 'Exclusive Text', 'AN EXCLUSIVE RELEASE', 740, 52, 308, 20, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer('co_name', 'Estate Title', 'CITADEL OASIS', 64, 654, 620, 62, '#0F172A', {
        fontFamily: 'Playfair Display',
      }),
      rectLayer('co_loc_pill', 'Location Pill', 710, 668, 306, 48, '#F97316', { cornerRadius: 24 }),
      txtLayer('co_loc_txt', 'Location Text', 'Ogombo Road, Lekki', 710, 680, 306, 22, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('co_promo', 'Campaign Headline', "FOUNDER'S OCTOBER PROMO", 64, 742, 952, 46, '#EA580C', {
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('co_dep_tag', 'Deposit Tag', 64, 808, 340, 48, '#09090B', { cornerRadius: 10 }),
      txtLayer('co_dep_txt', 'Deposit Copy', '10% DOWN DEPOSIT', 64, 820, 340, 22, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer('co_unit', 'Unit Type', '2 Bed Apartment (with Solar)', 430, 818, 560, 26, '#334155', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      // Price comparison grid
      rectLayer('co_old_box', 'Original Price Box', 64, 895, 250, 260, '#0F172A', { cornerRadius: 20 }),
      txtLayer('co_old_lbl', 'Was Label', 'ORIGINAL PRICE', 80, 932, 218, 18, '#94A3B8', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('co_old_val', 'Old Price 114M', 'N114M', 80, 995, 218, 54, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        textDecoration: 'line-through',
      }),
      rectLayer('co_open_card', 'Open Kitchen Card', 340, 895, 326, 260, '#F97316', { cornerRadius: 20 }),
      txtLayer('co_open_lbl', 'Open Kitchen Title', 'OPEN KITCHEN', 360, 932, 286, 22, '#FFF7ED', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
      }),
      txtLayer('co_open_val', 'Open Price 100M', 'N100M', 360, 985, 286, 68, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('co_open_sub', 'Open Plan', '3 Months Payment Plan', 360, 1085, 286, 20, '#FFEDD5', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      rectLayer('co_closed_card', 'Closed Kitchen Card', 690, 895, 326, 260, '#1E3A8A', { cornerRadius: 20 }),
      txtLayer('co_closed_lbl', 'Closed Kitchen Title', 'CLOSED KITCHEN', 710, 932, 286, 22, '#DBEAFE', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
      }),
      txtLayer('co_closed_val', 'Closed Price 110M', 'N110M', 710, 985, 286, 68, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('co_closed_sub', 'Closed Plan', '3 Months Payment Plan', 710, 1085, 286, 20, '#BFDBFE', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      rectLayer('co_ft', 'Terms Footer', 0, 1210, 1080, 140, '#F1F5F9'),
      txtLayer(
        'co_ft_txt',
        'Validity Copy',
        '3 MONTHS PAYMENT PLAN (OCT - DEC 2026)  •  OFFER VALID 7TH - 31ST OCT  •  T&Cs APPLY',
        48,
        1265,
        984,
        20,
        '#334155',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
    ]),
  },

  // 12. Fintech Zero-Fee Ad (Bamboo — IPO fee? Zero on Bamboo)
  {
    id: 'prompt_bamboo_ipo_fintech',
    name: 'Fintech Investment Ad (Zero Fees)',
    category: 'African Market',
    description:
      'Moody olive-forest fintech ad with lime-green headline, neon CTA pill, and live stock order smartphone UI.',
    size: SQ,
    state: singleArtboardState(SQ, '#16241C', [
      rectLayer(
        'bm_bg',
        'Forest Gradient',
        0,
        0,
        1080,
        1080,
        'radial-gradient(circle at 72% 45%, #244032 0%, #16241C 58%, #0C1510 100%)'
      ),
      txtLayer('bm_q', 'Question Line', 'IPO fee?', 76, 130, 500, 74, '#86EFAC', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('bm_a', 'Answer Headline', 'Zero on\nBamboo.', 76, 224, 520, 96, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.05,
      }),
      txtLayer(
        'bm_sub',
        'Value Prop',
        'Buy NGX & US stocks with zero brokerage friction and instant Naira funding.',
        76,
        465,
        440,
        26,
        '#A7F3D0',
        {
          fontFamily: 'Inter',
          fontWeight: '500',
          lineHeight: 1.5,
        }
      ),
      rectLayer('bm_cta', 'Download Button', 76, 620, 320, 68, '#4ADE80', { cornerRadius: 34 }),
      txtLayer('bm_cta_t', 'CTA Copy', 'Download Bamboo', 76, 641, 320, 24, '#052E16', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
      }),
      txtLayer('bm_brand', 'Bamboo Wordmark', 'bamboo', 76, 940, 260, 40, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
      }),
      imgLayer('bm_phone', 'Order Summary Phone', BAMBOO_PHONE_SVG, 575, 210, 460, 660),
    ]),
  },

  // 13. Interactive Energy Quiz Card (Greenbucks Solar — POWER QUIZ)
  {
    id: 'prompt_greenbucks_solar_quiz',
    name: 'Interactive B2B Quiz (POWER QUIZ)',
    category: 'Business',
    description: 'High-contrast white engagement card with 3D emerald/yellow POWER QUIZ badge and 3 poll option pills.',
    size: SQ,
    state: singleArtboardState(SQ, '#FFFFFF', [
      txtLayer('gb_url', 'Website URL', 'www.greenbucks.com.ng', 64, 52, 420, 22, '#64748B', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('gb_logo', 'Brand Wordmark', 'GREENBUCKS SOLAR', 620, 52, 396, 24, '#15803D', {
        textAlign: 'right',
        fontFamily: 'Space Grotesk',
        letterSpacing: 2,
      }),
      // 3D Stacked POWER QUIZ badge
      rectLayer('gb_b1', 'POWER Banner', 300, 140, 480, 112, '#14532D', {
        cornerRadius: 22,
        rotation: -3,
        stroke: { color: '#052E16', width: 5 },
      }),
      txtLayer('gb_b1_t', 'POWER Text', 'POWER', 300, 158, 480, 74, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
        rotation: -3,
      }),
      rectLayer('gb_b2', 'QUIZ Bubble', 360, 236, 360, 100, '#FACC15', {
        cornerRadius: 24,
        rotation: 2,
        stroke: { color: '#14532D', width: 5 },
      }),
      txtLayer('gb_b2_t', 'QUIZ Text', 'QUIZ', 360, 250, 360, 68, '#14532D', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
        rotation: 2,
      }),
      txtLayer(
        'gb_q',
        'Quiz Question',
        'What should a business assess first\nbefore choosing a solar system?',
        80,
        385,
        920,
        40,
        '#0F172A',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
          lineHeight: 1.25,
        }
      ),
      // 3 Option Pills
      rectLayer('gb_optA', 'Option A Pill', 140, 535, 800, 84, '#166534', { cornerRadius: 42 }),
      txtLayer('gb_optA_t', 'Option A Text', 'A.  Power needs & peak load', 180, 560, 720, 30, '#FFFFFF', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('gb_optB', 'Option B Pill', 140, 645, 800, 84, '#166534', { cornerRadius: 42 }),
      txtLayer('gb_optB_t', 'Option B Text', 'B.  Available roof installation space', 180, 670, 720, 30, '#FFFFFF', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('gb_optC', 'Option C Pill', 140, 755, 800, 84, '#166534', { cornerRadius: 42 }),
      txtLayer('gb_optC_t', 'Option C Text', 'C.  Current monthly energy spend', 180, 780, 720, 30, '#FFFFFF', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('gb_cta', 'Comment CTA', 'Drop your answer in the comments below.', 120, 875, 840, 26, '#15803D', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('gb_footer', 'Footer Strip', 0, 960, 1080, 120, '#14532D'),
      txtLayer(
        'gb_ft_t',
        'Footer Contact',
        'HELLO@GREENBUCKS.COM.NG   •   SWITCH TO SMARTER ENERGY',
        64,
        1008,
        952,
        22,
        '#FACC15',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
          letterSpacing: 2,
        }
      ),
    ]),
  },

  // 14. Luxury Travel Package Flyer (5 Nights in Maldives)
  {
    id: 'prompt_maldives_travel_flyer',
    name: 'Travel Package (5 Nights in Maldives)',
    category: 'Social',
    description:
      'Vibrant turquoise sandbar travel promo with golden script title, inclusion pill, and Naira pricing badge.',
    size: SQ,
    state: singleArtboardState(SQ, '#0284C7', [
      imgLayer('mv_ocean', 'Maldives Sandbar Backdrop', MALDIVES_SANDBAR_SVG, 0, 0, 1080, 1080),
      rectLayer('mv_brand_pill', 'Agency Badge', 64, 56, 210, 52, '#FFFFFF', { cornerRadius: 26 }),
      txtLayer('mv_brand_t', 'Agency Name', 'DIP TOUR', 64, 70, 210, 24, '#0284C7', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 3,
      }),
      txtLayer('mv_kicker', 'Duration Header', '5 NIGHTS IN', 80, 175, 920, 44, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 10,
      }),
      txtLayer('mv_title', 'Maldives Hero Title', 'Maldives', 60, 225, 960, 182, '#FDE047', {
        textAlign: 'center',
        fontFamily: 'Playfair Display',
        fontStyle: 'italic',
        shadow: { offsetX: 0, offsetY: 12, blur: 24, color: '#083344', opacity: 0.45 },
      }),
      rectLayer('mv_sub_pill', 'Tagline Pill', 170, 455, 740, 62, 'rgba(8, 51, 68, 0.72)', { cornerRadius: 31 }),
      txtLayer(
        'mv_sub_txt',
        'Tagline Copy',
        'Experience paradise without breaking the bank!',
        170,
        473,
        740,
        26,
        '#FFFFFF',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '700',
        }
      ),
      rectLayer('mv_price_card', 'Pricing Card', 280, 720, 520, 150, '#FFFFFF', { cornerRadius: 28 }),
      txtLayer('mv_price_val', 'Price Amount', 'N1.3M', 280, 740, 520, 74, '#0F172A', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('mv_price_sub', 'Price Note', 'PER PERSON SHARING  •  PAY 30% NOW', 280, 830, 520, 20, '#0284C7', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 1.5,
      }),
      rectLayer('mv_footer', 'Yellow Booking Bar', 0, 956, 1080, 124, '#FACC15'),
      txtLayer(
        'mv_ft_txt',
        'Booking Details',
        'WWW.DIPTOUR.COM   •   FLIGHTS + HOTEL + VISA ASSISTANCE',
        56,
        1004,
        968,
        24,
        '#0F172A',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
          letterSpacing: 1.5,
        }
      ),
    ]),
  },

  // 15. Financial Investment Podcast Cover (BUY OR SELL)
  {
    id: 'prompt_podcast_buy_or_sell',
    name: 'Finance Podcast Cover (BUY OR SELL)',
    category: 'Video',
    description:
      'Deep navy editorial podcast cover with stacked white/crimson slab display typography and portrait slot.',
    size: SQ,
    state: singleArtboardState(SQ, '#0B1D3A', [
      rectLayer('bs_bg', 'Deep Navy Backdrop', 0, 0, 1080, 1080, 'linear-gradient(135deg, #102A54 0%, #071327 100%)'),
      txtLayer('bs_wm1', 'Diagonal Watermark', 'BUY SELL  BUY SELL  BUY SELL', -60, 140, 1200, 96, '#FFFFFF', {
        opacity: 0.05,
        rotation: -18,
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('bs_wm2', 'Diagonal Watermark 2', 'SELL BUY  SELL BUY  SELL BUY', -60, 540, 1200, 96, '#FFFFFF', {
        opacity: 0.05,
        rotation: -18,
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('bs_buy', 'Headline BUY', 'BUY', 72, 130, 480, 180, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('bs_or', 'Headline OR', 'OR', 84, 336, 260, 74, '#94A3B8', {
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
      }),
      txtLayer('bs_sell', 'Headline SELL', 'SELL', 72, 420, 520, 180, '#EF4444', {
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('bs_host_frame', 'Host Portrait Frame', 560, 190, 450, 680, '#1E293B', {
        cornerRadius: 28,
        stroke: { color: '#38BDF8', width: 3 },
      }),
      txtLayer('bs_host_lbl', 'Host Slot Hint', 'DROP HOST\nSTUDIO PORTRAIT', 590, 500, 390, 26, '#94A3B8', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('bs_ep_pill', 'Show Tag Pill', 72, 680, 360, 56, '#EF4444', { cornerRadius: 28 }),
      txtLayer('bs_ep_txt', 'Show Tag Copy', 'WEEKLY MARKETS SHOW', 72, 697, 360, 22, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer('bs_brand', 'Network Brand', 'EQUITYMATES', 72, 946, 460, 38, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        letterSpacing: 5,
      }),
    ]),
  },
];
