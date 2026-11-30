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

// ── Self-contained studio SVG artwork for Batch 2 templates ──

const OPAY_CASH_ROLL_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 360" width="560" height="360">
  <defs>
    <linearGradient id="billGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#34D399"/>
      <stop offset="100%" stop-color="#059669"/>
    </linearGradient>
    <linearGradient id="coinSilver" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
  </defs>
  <ellipse cx="280" cy="310" rx="210" ry="26" fill="#064E3B" opacity="0.22"/>
  <!-- Rolled Naira cash cylinder -->
  <g transform="translate(80,95) rotate(-8)">
    <rect x="0" y="20" width="150" height="190" rx="24" fill="url(#billGrad)" stroke="#A7F3D0" stroke-width="3"/>
    <ellipse cx="75" cy="24" rx="75" ry="22" fill="#6EE7B7" stroke="#A7F3D0" stroke-width="3"/>
    <ellipse cx="75" cy="24" rx="44" ry="12" fill="#047857"/>
    <rect x="0" y="96" width="150" height="34" fill="#FEF08A"/>
    <text x="75" y="120" text-anchor="middle" fill="#064E3B" font-family="Inter,sans-serif" font-weight="900" font-size="20">N1,000</text>
  </g>
  <!-- Smartphone displaying security shield -->
  <g transform="translate(245,45) rotate(6)">
    <rect width="195" height="275" rx="28" fill="#0F172A" stroke="#334155" stroke-width="4"/>
    <rect x="10" y="10" width="175" height="255" rx="20" fill="#ECFDF5"/>
    <circle cx="97" cy="95" r="38" fill="#10B981"/>
    <text x="97" y="106" text-anchor="middle" fill="#FFFFFF" font-family="Inter,sans-serif" font-weight="900" font-size="28">22%</text>
    <rect x="28" y="158" width="138" height="18" rx="9" fill="#065F46"/>
    <rect x="44" y="190" width="106" height="12" rx="6" fill="#6EE7B7"/>
    <rect x="28" y="218" width="138" height="30" rx="15" fill="#059669"/>
  </g>
  <!-- Silver coins -->
  <g transform="translate(465,240)"><circle r="30" fill="url(#coinSilver)" stroke="#FFFFFF" stroke-width="3"/><text y="9" text-anchor="middle" fill="#334155" font-family="Inter,sans-serif" font-weight="900" font-size="24">N</text></g>
  <g transform="translate(115,275)"><circle r="22" fill="url(#coinSilver)" stroke="#FFFFFF" stroke-width="3"/><text y="7" text-anchor="middle" fill="#334155" font-family="Inter,sans-serif" font-weight="900" font-size="18">N</text></g>
</svg>
`);

const COKE_SPLASH_CAN_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 760" width="640" height="760">
  <defs>
    <linearGradient id="canRed" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#7F1D1D"/>
      <stop offset="28%" stop-color="#DC2626"/>
      <stop offset="52%" stop-color="#EF4444"/>
      <stop offset="78%" stop-color="#B91C1C"/>
      <stop offset="100%" stop-color="#450A0A"/>
    </linearGradient>
    <linearGradient id="canRim" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#94A3B8"/>
      <stop offset="50%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="#64748B"/>
    </linearGradient>
    <radialGradient id="splashGlow" cx="50%" cy="55%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#FCA5A5" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- Dynamic water splash arcs -->
  <circle cx="320" cy="410" r="280" fill="url(#splashGlow)"/>
  <path d="M90 480 Q150 280 260 350 Q190 450 250 560 Q140 560 90 480 Z" fill="#FFFFFF" opacity="0.28"/>
  <path d="M550 420 Q490 210 380 320 Q460 410 400 540 Q520 530 550 420 Z" fill="#FFFFFF" opacity="0.32"/>
  <circle cx="145" cy="240" r="14" fill="#FFFFFF" opacity="0.65"/>
  <circle cx="510" cy="210" r="18" fill="#FFFFFF" opacity="0.55"/>
  <circle cx="485" cy="560" r="12" fill="#FFFFFF" opacity="0.6"/>
  <circle cx="165" cy="590" r="16" fill="#FFFFFF" opacity="0.5"/>
  <!-- Ice cubes -->
  <rect x="115" y="455" width="76" height="76" rx="14" fill="#E0F2FE" opacity="0.5" stroke="#FFFFFF" stroke-width="2" transform="rotate(-18 153 493)"/>
  <rect x="445" y="470" width="84" height="84" rx="16" fill="#E0F2FE" opacity="0.45" stroke="#FFFFFF" stroke-width="2" transform="rotate(22 487 512)"/>
  <!-- Tilted Aluminum Soda Can -->
  <g transform="translate(185,120) rotate(-8 135 260)">
    <rect x="14" y="28" width="242" height="464" rx="28" fill="url(#canRed)"/>
    <ellipse cx="135" cy="34" rx="112" ry="20" fill="url(#canRim)"/>
    <ellipse cx="135" cy="490" rx="112" ry="18" fill="url(#canRim)"/>
    <!-- Crisp white ribbon swoosh -->
    <path d="M14 290 Q135 210 256 260 L256 290 Q135 245 14 325 Z" fill="#FFFFFF" opacity="0.92"/>
    <text x="135" y="242" text-anchor="middle" fill="#FFFFFF" font-family="Playfair Display,serif" font-style="italic" font-weight="900" font-size="64">Classic</text>
    <text x="135" y="378" text-anchor="middle" fill="#FECACA" font-family="Inter,sans-serif" font-weight="800" font-size="18" letter-spacing="4">ORIGINAL TASTE</text>
  </g>
</svg>
`);

const SPRITE_CITRUS_CAN_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <defs>
    <linearGradient id="limeCan" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#064E3B"/>
      <stop offset="35%" stop-color="#16A34A"/>
      <stop offset="60%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#14532D"/>
    </linearGradient>
  </defs>
  <!-- Flying lemon & lime slices -->
  <g transform="translate(115,170) rotate(-20)">
    <circle r="56" fill="#FACC15" stroke="#FEF9C3" stroke-width="7"/>
    <circle r="44" fill="#FEF08A"/>
  </g>
  <g transform="translate(485,155) rotate(18)">
    <circle r="50" fill="#16A34A" stroke="#DCFCE7" stroke-width="7"/>
    <circle r="38" fill="#86EFAC"/>
  </g>
  <g transform="translate(475,445) rotate(28)">
    <circle r="54" fill="#FACC15" stroke="#FEF9C3" stroke-width="7"/>
    <circle r="42" fill="#FEF08A"/>
  </g>
  <!-- Mint leaves -->
  <ellipse cx="145" cy="435" rx="46" ry="20" fill="#15803D" transform="rotate(-32 145 435)"/>
  <ellipse cx="435" cy="290" rx="42" ry="18" fill="#16A34A" transform="rotate(26 435 290)"/>
  <!-- Angled Green Soda Can -->
  <g transform="translate(185,80) rotate(12 115 220)">
    <rect x="0" y="22" width="230" height="415" rx="26" fill="url(#limeCan)"/>
    <ellipse cx="115" cy="26" rx="104" ry="18" fill="#E2E8F0"/>
    <ellipse cx="115" cy="434" rx="104" ry="16" fill="#CBD5E1"/>
    <circle cx="115" cy="215" r="76" fill="#FACC15" opacity="0.22"/>
    <text x="115" y="232" text-anchor="middle" fill="#FFFFFF" font-family="Space Grotesk,sans-serif" font-weight="900" font-size="56">SPRITE</text>
    <text x="115" y="274" text-anchor="middle" fill="#FEF08A" font-family="Inter,sans-serif" font-weight="800" font-size="16" letter-spacing="3">LEMON-LIME</text>
  </g>
</svg>
`);

const EIFFEL_OUTLINE_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 620" width="360" height="620">
  <g fill="none" stroke="#D4D4D8" stroke-width="3" stroke-linecap="round">
    <path d="M180 20 L165 220 L125 430 L60 600 M180 20 L195 220 L235 430 L300 600"/>
    <path d="M112 600 Q180 480 248 600"/>
    <line x1="145" y1="260" x2="215" y2="260"/>
    <line x1="120" y1="410" x2="240" y2="410"/>
    <line x1="162" y1="150" x2="198" y2="150"/>
  </g>
</svg>
`);

const SPY_NOIR_SILHOUETTE_SVG = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  <defs>
    <radialGradient id="moonGlow" cx="68%" cy="22%" r="45%">
      <stop offset="0%" stop-color="#F8FAFC" stop-opacity="0.75"/>
      <stop offset="55%" stop-color="#64748B" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="#09090B" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="800" fill="url(#moonGlow)"/>
  <circle cx="420" cy="175" r="78" fill="#E2E8F0" opacity="0.85"/>
  <!-- Foggy Eiffel silhouette in distance -->
  <path d="M440 240 L432 390 L405 560 L375 650 L410 650 Q440 590 470 650 L505 650 L475 560 L448 390 Z" fill="#18181B" opacity="0.65"/>
  <!-- Trench coat & fedora noir silhouette -->
  <ellipse cx="265" cy="312" rx="92" ry="18" fill="#050507"/>
  <path d="M210 310 Q235 238 295 248 L322 308 Z" fill="#050507"/>
  <path d="M232 330 Q268 380 302 330 L390 430 L420 800 L110 800 L145 420 Z" fill="#050507"/>
</svg>
`);

/**
 * Batch 2 — 15 Additional Curated Templates from the Prompt Library:
 * Balanced across African Market, Social, Business, Personal, and Video.
 */
export const CURATED_PROMPT_TEMPLATES_BATCH_2: StarterTemplate[] = [
  // 1. OPay Fixed Savings In-App Promo (22% p.a.)
  {
    id: 'prompt_opay_fixed_savings',
    name: 'Fixed Savings Promo (22% p.a.)',
    category: 'African Market',
    description: 'Mint-green fintech savings modal with 3D Naira cash roll, sticky rate badges, and dark forest CTA.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#064E3B', [
      rectLayer(
        'op_bg',
        'Dark Banking Backdrop',
        0,
        0,
        1080,
        1350,
        'radial-gradient(circle at 50% 25%, #065F46 0%, #022C22 100%)'
      ),
      rectLayer('op_modal', 'Mint Modal Card', 72, 110, 936, 1130, '#ECFDF5', { cornerRadius: 42 }),
      txtLayer('op_title', 'Headline', 'Fixed Savings Starts\nat Just N1,000', 110, 168, 860, 66, '#064E3B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.15,
      }),
      txtLayer(
        'op_sub',
        'Subtext',
        'Grow your savings with as little as N1,000 and earn up to 22% p.a.',
        130,
        340,
        820,
        28,
        '#047857',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '600',
          lineHeight: 1.4,
        }
      ),
      imgLayer('op_art', '3D Cash Roll & Phone', OPAY_CASH_ROLL_SVG, 260, 440, 560, 360),
      // Sticky badges
      rectLayer('op_n1', 'Rate Sticky Note', 120, 830, 390, 126, '#FFFFFF', {
        cornerRadius: 20,
        rotation: -2,
        stroke: { color: '#A7F3D0', width: 2 },
      }),
      txtLayer('op_n1_t', 'Rate Text', 'TOP RATE\n22% p.a. Interest', 140, 858, 350, 28, '#064E3B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: -2,
        lineHeight: 1.25,
      }),
      rectLayer('op_n2', 'Fast Pay Sticky Note', 570, 830, 390, 126, '#FFFFFF', {
        cornerRadius: 20,
        rotation: 2,
        stroke: { color: '#A7F3D0', width: 2 },
      }),
      txtLayer('op_n2_t', 'Fast Pay Text', 'FAST PAY\nOnly 7 Day Lock', 590, 858, 350, 28, '#064E3B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        rotation: 2,
        lineHeight: 1.25,
      }),
      rectLayer('op_cta', 'Save Now Pill', 160, 1045, 760, 96, '#059669', { cornerRadius: 48 }),
      txtLayer('op_cta_t', 'Save Now Label', 'Save Now', 160, 1072, 760, 36, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
    ]),
  },

  // 2. Alert Microfinance Bank — Myth vs. Fact Sticky Notes
  {
    id: 'prompt_alert_mfb_myth_fact',
    name: 'Myth vs. Fact Advisory (N250M)',
    category: 'African Market',
    description: 'Royal-blue financial advisory card with dual pinned sticky notes and ochre-gold contact ribbon.',
    size: SQ,
    state: singleArtboardState(SQ, '#1E3A8A', [
      rectLayer(
        'am_bg',
        'Royal Blue Backdrop',
        0,
        0,
        1080,
        1080,
        'linear-gradient(145deg, #1D4ED8 0%, #1E3A8A 55%, #172554 100%)'
      ),
      txtLayer('am_url', 'Website URL', 'www.alertmfb.com.ng', 64, 52, 420, 22, '#BFDBFE', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('am_brand', 'Bank Wordmark', 'ALERT MFB', 640, 52, 376, 26, '#FFFFFF', {
        textAlign: 'right',
        fontFamily: 'Space Grotesk',
        letterSpacing: 3,
      }),
      // Sticky note 1: MYTH
      rectLayer('am_s1', 'Myth Sticky Note', 96, 150, 888, 225, '#FFFFFF', { cornerRadius: 16, rotation: -1.5 }),
      rectLayer('am_p1', 'Red Pushpin', 520, 134, 34, 34, '#EF4444', { cornerRadius: 17 }),
      txtLayer('am_m_lbl', 'MYTH Label', 'MYTH:', 136, 186, 800, 34, '#D97706', {
        fontFamily: 'Space Grotesk',
        letterSpacing: 4,
        rotation: -1.5,
      }),
      txtLayer(
        'am_m_txt',
        'MYTH Body',
        'BUSINESS LOANS ARE ONLY FOR\nBUSINESSES IN TROUBLE.',
        136,
        236,
        800,
        38,
        '#334155',
        {
          fontFamily: 'Space Grotesk',
          lineHeight: 1.25,
          rotation: -1.5,
        }
      ),
      // Sticky note 2: FACT
      rectLayer('am_s2', 'Fact Sticky Note', 96, 425, 888, 200, '#FEF9C3', { cornerRadius: 16, rotation: 1.2 }),
      rectLayer('am_p2', 'Green Pushpin', 520, 408, 34, 34, '#16A34A', { cornerRadius: 17 }),
      txtLayer('am_f_lbl', 'FACT Label', 'FACT:', 136, 460, 800, 34, '#15803D', {
        fontFamily: 'Space Grotesk',
        letterSpacing: 4,
        rotation: 1.2,
      }),
      txtLayer('am_f_txt', 'FACT Body', 'A LOAN IS A GROWTH TOOL.', 136, 512, 800, 48, '#0F172A', {
        fontFamily: 'Space Grotesk',
        rotation: 1.2,
      }),
      txtLayer(
        'am_offer',
        'Q4 Growth Offer',
        'Access up to N250M to stock up before demand peaks.\nFund your Q4 move early.',
        84,
        700,
        912,
        34,
        '#FFFFFF',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '700',
          lineHeight: 1.45,
        }
      ),
      rectLayer('am_footer', 'Ochre Gold Footer', 0, 945, 1080, 135, '#D97706'),
      txtLayer(
        'am_ft_t',
        'Contact Strip',
        'CALL 0700-ALERT-MFB   •   INFO@ALERTMFB.COM.NG',
        64,
        998,
        952,
        24,
        '#FFFFFF',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
          letterSpacing: 2,
        }
      ),
    ]),
  },

  // 3. The Prem Buy Back Sales 2026 (Real Estate Investment Table)
  {
    id: 'prompt_the_prem_buyback',
    name: 'Real Estate ROI Table (BUY BACK 2026)',
    category: 'African Market',
    description:
      'Structured property buy-back investment table with emerald/slate pill headers and Lekki C of O footer.',
    size: SQ,
    state: singleArtboardState(SQ, '#FFFFFF', [
      rectLayer('pr_wave', 'Emerald Bottom Split', 0, 790, 1080, 290, '#065F46'),
      txtLayer('pr_hdr', 'Estate Header', 'THE PREM COMMERCIAL ESTATE BY AYHOMES', 64, 48, 952, 22, '#065F46', {
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 3,
      }),
      rectLayer('pr_b1', 'Buy Back Pill', 64, 105, 380, 78, '#064E3B', { cornerRadius: 39 }),
      txtLayer('pr_b1_t', 'Buy Back Text', 'BUY BACK', 64, 122, 380, 42, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 3,
      }),
      rectLayer('pr_b2', 'Sales 2026 Pill', 462, 105, 300, 78, '#E2E8F0', { cornerRadius: 39 }),
      txtLayer('pr_b2_t', 'Sales 2026 Text', 'SALES 2026', 462, 124, 300, 38, '#0F172A', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      // Table Column Headers
      rectLayer('pr_th1', 'Col 1 Header', 64, 245, 290, 58, '#10B981', { cornerRadius: 29 }),
      txtLayer('pr_th1_t', 'BUY Header', 'BUY', 64, 260, 290, 26, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('pr_th2', 'Col 2 Header', 376, 245, 370, 58, '#10B981', { cornerRadius: 29 }),
      txtLayer('pr_th2_t', 'PROFIT Header', 'PROFIT AFTER SALES', 376, 260, 370, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('pr_th3', 'Col 3 Header', 768, 245, 248, 58, '#10B981', { cornerRadius: 29 }),
      txtLayer('pr_th3_t', 'DURATION Header', 'DURATION', 768, 260, 248, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      // Row 1
      rectLayer('pr_r1', 'Row 1 Bg', 64, 330, 952, 92, '#F1F5F9', { cornerRadius: 20 }),
      txtLayer('pr_r1_c1', 'Row 1 Buy', 'N10,000,000', 84, 358, 270, 32, '#0F172A', { fontFamily: 'Space Grotesk' }),
      txtLayer('pr_r1_c2', 'Row 1 Profit', 'N13,500,000 (+35%)', 386, 358, 360, 32, '#059669', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('pr_r1_c3', 'Row 1 Dur', '12 Months', 780, 360, 210, 28, '#334155', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      // Row 2
      rectLayer('pr_r2', 'Row 2 Bg', 64, 444, 952, 92, '#ECFDF5', {
        cornerRadius: 20,
        stroke: { color: '#10B981', width: 2 },
      }),
      txtLayer('pr_r2_c1', 'Row 2 Buy', 'N25,000,000', 84, 472, 270, 32, '#0F172A', { fontFamily: 'Space Grotesk' }),
      txtLayer('pr_r2_c2', 'Row 2 Profit', 'N34,500,000 (+38%)', 386, 472, 360, 32, '#059669', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('pr_r2_c3', 'Row 2 Dur', '12 Months', 780, 474, 210, 28, '#065F46', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      // Row 3
      rectLayer('pr_r3', 'Row 3 Bg', 64, 558, 952, 92, '#F1F5F9', { cornerRadius: 20 }),
      txtLayer('pr_r3_c1', 'Row 3 Buy', 'N50,000,000', 84, 586, 270, 32, '#0F172A', { fontFamily: 'Space Grotesk' }),
      txtLayer('pr_r3_c2', 'Row 3 Profit', 'N70,000,000 (+40%)', 386, 586, 360, 32, '#059669', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('pr_r3_c3', 'Row 3 Dur', '12 Months', 780, 588, 210, 28, '#334155', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      // Footer metadata
      txtLayer(
        'pr_loc',
        'Location Text',
        'LAGOS-CALABAR COASTAL ROAD, ORIMEDU, IBEJU-LEKKI',
        64,
        855,
        952,
        26,
        '#FFFFFF',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
          letterSpacing: 1.5,
        }
      ),
      txtLayer(
        'pr_title_doc',
        'Title Badge',
        'TITLE: GOVT ALLOCATION / C OF O   •   LIMITED PLOTS AVAILABLE',
        64,
        920,
        952,
        24,
        '#A7F3D0',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
    ]),
  },

  // 4. Live Concert Editorial (Paris La Defense)
  {
    id: 'prompt_rema_live_paris',
    name: 'Live Concert Poster (PARIS ARENA)',
    category: 'African Market',
    description:
      'Textured off-white stadium concert poster with Eiffel Tower line art, giant orange CONCERT title, and ticket pills.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F5F3EE', [
      imgLayer('rm_eiffel', 'Eiffel Tower Line Art', EIFFEL_OUTLINE_SVG, 690, 90, 360, 620, { opacity: 0.7 }),
      txtLayer('rm_live', 'Script Live', 'Live', 110, 44, 420, 92, '#111111', {
        fontFamily: 'Playfair Display',
        fontStyle: 'italic',
      }),
      txtLayer('rm_concert', 'Massive Orange CONCERT', 'CONCERT', 44, 126, 992, 188, '#F97316', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 4,
      }),
      txtLayer('rm_date', 'Date Left', '3RD JUN\n2026', 64, 360, 220, 36, '#111111', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.15,
      }),
      txtLayer('rm_time', 'Time Right', '6PM\n7PM', 860, 360, 156, 36, '#F97316', {
        textAlign: 'right',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.15,
      }),
      rectLayer('rm_portrait', 'Artist Cutout Frame', 260, 340, 560, 660, '#18181B', { cornerRadius: 16 }),
      txtLayer('rm_sig', 'Artist Signature Script', 'Headliner', 240, 845, 600, 98, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Playfair Display',
        fontStyle: 'italic',
      }),
      // Ticket tier pills
      rectLayer('rm_t1', 'Standard Pill', 64, 1060, 290, 76, '#111111', { cornerRadius: 38 }),
      txtLayer('rm_t1_t', 'Standard Price', 'STANDARD  $50', 64, 1084, 290, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('rm_t2', 'VIP Pill', 395, 1060, 290, 76, '#F97316', { cornerRadius: 38 }),
      txtLayer('rm_t2_t', 'VIP Price', 'VIP  $100', 395, 1084, 290, 26, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('rm_t3', 'VVIP Pill', 726, 1060, 290, 76, '#111111', { cornerRadius: 38 }),
      txtLayer('rm_t3_t', 'VVIP Price', 'VVIP  $500', 726, 1084, 290, 26, '#FACC15', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('rm_venue', 'Stadium Venue', 'PARIS LA DEFENSE ARENA STADIUM', 64, 1210, 952, 30, '#111111', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 6,
      }),
    ]),
  },

  // 5. Sports Bonus Promo (PARIPESA — N180,000)
  {
    id: 'prompt_paripesa_sports_bonus',
    name: 'Sports Bonus Promo (N180,000)',
    category: 'African Market',
    description: 'Royal-blue sports betting promo with illuminated golden N180,000 badge and ambassador cutout frame.',
    size: SQ,
    state: singleArtboardState(SQ, '#1D4ED8', [
      rectLayer(
        'pp_bg',
        'Royal Blue Neon Arc',
        0,
        0,
        1080,
        1080,
        'radial-gradient(circle at 50% 42%, #2563EB 0%, #1E3A8A 68%, #0F172A 100%)'
      ),
      txtLayer('pp_brand', 'PARIPESA Brand', 'PARIPESA', 80, 54, 920, 56, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        fontStyle: 'italic',
        letterSpacing: 6,
      }),
      txtLayer('pp_sub', 'Betting Bonus Sub', 'BETTING BONUS', 80, 126, 920, 28, '#93C5FD', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 6,
      }),
      rectLayer('pp_box', 'Golden Bonus Frame', 150, 186, 780, 152, 'rgba(15, 23, 42, 0.55)', {
        cornerRadius: 28,
        stroke: { color: '#FACC15', width: 4 },
      }),
      txtLayer('pp_amt', 'Bonus Amount', 'N180,000', 150, 206, 780, 106, '#FACC15', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('pp_amb', 'Ambassador Cutout Slot', 290, 380, 500, 480, '#1E293B', {
        cornerRadius: 24,
        stroke: { color: '#60A5FA', width: 3 },
      }),
      txtLayer('pp_amb_lbl', 'Ambassador Hint', 'DROP AMBASSADOR\nSTUDIO PORTRAIT', 320, 585, 440, 26, '#93C5FD', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('pp_bar', 'Bottom CTA Bar', 0, 915, 1080, 165, '#0F172A'),
      txtLayer('pp_cta', 'Bottom CTA Text', 'Sign up and place your bets today.', 64, 962, 952, 34, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('pp_legal', 'Compliance Note', '18+  •  PLAY RESPONSIBLY  •  T&Cs APPLY', 64, 1018, 952, 18, '#94A3B8', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 3,
      }),
    ]),
  },

  // 6. Commercial Beverage Poster (COKE SPLASH)
  {
    id: 'prompt_coca_cola_splash',
    name: 'Commercial Beverage Poster (SPLASH)',
    category: 'Social',
    description:
      'High-impact crimson beverage ad with repeating vertical typography, water splash, ice cubes, and soda can.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#450A0A', [
      rectLayer(
        'cc_bg',
        'Crimson Studio Vignette',
        0,
        0,
        1080,
        1350,
        'radial-gradient(circle at 50% 48%, #B91C1C 0%, #7F1D1D 52%, #2A0606 100%)'
      ),
      txtLayer('cc_bg1', 'Repeating Type 1', 'COKE', 60, 80, 960, 250, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        opacity: 0.14,
      }),
      txtLayer('cc_bg2', 'Repeating Type 2', 'COKE', 60, 380, 960, 250, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        opacity: 0.24,
      }),
      txtLayer('cc_bg3', 'Repeating Type 3', 'COKE', 60, 680, 960, 250, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        opacity: 0.14,
      }),
      txtLayer('cc_bg4', 'Repeating Type 4', 'COKE', 60, 980, 960, 250, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        opacity: 0.08,
      }),
      imgLayer('cc_can', 'Beverage Can Splash', COKE_SPLASH_CAN_SVG, 220, 240, 640, 760),
      txtLayer('cc_kicker', 'Top Campaign Tag', 'ICE-COLD REFRESHMENT', 80, 72, 920, 26, '#FECACA', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 8,
      }),
      txtLayer('cc_ft', 'Bottom Tagline', 'TASTE THE FEELING  •  SERVE CHILLED', 80, 1235, 920, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 5,
      }),
    ]),
  },

  // 7. Commercial Citrus Soda Ad (FRESH SPRITE)
  {
    id: 'prompt_sprite_fresh_citrus',
    name: 'Citrus Soda Product Ad (FRESH)',
    category: 'Social',
    description:
      'High-key warm ivory commercial beverage ad with forest-green background type, angled can, and price tag.',
    size: SQ,
    state: singleArtboardState(SQ, '#FAF6EE', [
      txtLayer('sp_f1', 'Giant FRESH', 'FRESH', 40, 90, 1000, 238, '#15803D', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
      }),
      txtLayer('sp_f2', 'Giant SPRITE', 'SPRITE', 40, 690, 1000, 238, '#15803D', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
      }),
      imgLayer('sp_can', 'Citrus Soda Can', SPRITE_CITRUS_CAN_SVG, 240, 220, 600, 600),
      rectLayer('sp_price', 'Navy Price Circle', 790, 445, 200, 200, '#0F172A', { cornerRadius: 100 }),
      txtLayer('sp_price_t', 'Price Label', 'ONLY\n$1.99', 790, 495, 200, 40, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.15,
      }),
      txtLayer('sp_ft', 'Bottom Copy', 'CRISP LEMON-LIME  •  100% NATURAL FLAVORS', 80, 990, 920, 22, '#14532D', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 5,
      }),
    ]),
  },

  // 8. Molten Gold Club Flyer (Spicy Saturday)
  {
    id: 'prompt_spicy_saturday_gold',
    name: 'Molten Gold Club Flyer (Spicy Saturday)',
    category: 'Social',
    description:
      'Cream-beige luxury nightlife flyer with satin gold script title, symmetrical DJ billing, and bottle specials grid.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F3EBD8', [
      rectLayer('ss_top_gold', 'Molten Gold Header Bar', 0, 0, 1080, 44, '#B45309'),
      txtLayer('ss_date', 'Date Header', 'APRIL 19TH', 80, 88, 920, 34, '#92400E', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 10,
      }),
      txtLayer('ss_title', 'Satin Gold Script Title', 'Spicy Saturday', 50, 145, 980, 148, '#B45309', {
        textAlign: 'center',
        fontFamily: 'Playfair Display',
        fontStyle: 'italic',
        shadow: { offsetX: 0, offsetY: 10, blur: 18, color: '#78350F', opacity: 0.35 },
      }),
      rectLayer('ss_center', 'Centerpiece Frame', 290, 360, 500, 480, '#1C1917', {
        cornerRadius: 250,
        stroke: { color: '#D97706', width: 6 },
      }),
      txtLayer('ss_center_lbl', 'Centerpiece Slot', 'DROP GOLD 3D\nCENTERPIECE', 330, 570, 420, 26, '#FDE68A', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('ss_dj_l', 'DJ Left', 'MUSIC BY\nDJ JHONNYD', 56, 540, 210, 26, '#1C1917', {
        fontFamily: 'Space Grotesk',
        lineHeight: 1.35,
      }),
      txtLayer('ss_dj_r', 'DJ Right', 'MUSIC BY\nDJ WALLY', 814, 540, 210, 26, '#1C1917', {
        textAlign: 'right',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.35,
      }),
      // Gold-bordered specials grid
      rectLayer('ss_tbl', 'Bottle Specials Grid', 76, 910, 928, 220, 'transparent', {
        cornerRadius: 16,
        stroke: { color: '#B45309', width: 3 },
      }),
      txtLayer(
        'ss_sp1',
        'Bottle Specials',
        'BOTTLE SPECIALS 2X340 ALL NIGHT   |   COCKTAILS $9.99',
        100,
        950,
        880,
        26,
        '#78350F',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
        }
      ),
      txtLayer(
        'ss_sp2',
        'Spirits Lineup',
        'BUCHANANS 12  •  BUCHANANS MASTER  •  GOLD LABEL  •  MOET',
        100,
        1025,
        880,
        24,
        '#1C1917',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
      txtLayer(
        'ss_ft',
        'Venue Footer',
        'PHYSICAL ID REQUIRED   •   VALET PARKING   •   DOORS 10PM - 4AM',
        64,
        1205,
        952,
        20,
        '#78350F',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
          letterSpacing: 3,
        }
      ),
    ]),
  },

  // 9. Duotone Nightlife Flyer (SUNDAY BOILER)
  {
    id: 'prompt_sunday_boiler_duotone',
    name: 'Duotone Club Poster (SUNDAY BOILER)',
    category: 'Social',
    description: 'High-contrast crimson-and-black club flyer with split solid/wireframe BOILER display typography.',
    size: STORY,
    state: singleArtboardState(STORY, '#090204', [
      rectLayer(
        'sb_bg',
        'Crimson Noir Gradient',
        0,
        0,
        1080,
        1920,
        'radial-gradient(circle at 50% 45%, #B91C1C 0%, #450A0A 52%, #090204 100%)'
      ),
      txtLayer('sb_pre', 'Club Presents', 'TOY BOY PRESENTS', 80, 80, 920, 26, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 10,
      }),
      txtLayer('sb_day', 'Spaced SUNDAY', 'S  U  N  D  A  Y', 80, 155, 920, 44, '#FCA5A5', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 14,
      }),
      txtLayer('sb_boiler_solid', 'BOILER Solid', 'BOILER', 40, 235, 1000, 240, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 6,
      }),
      txtLayer('sb_boiler_wire', 'BOILER Wireframe Echo', 'BOILER', 40, 430, 1000, 240, 'transparent', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 6,
        stroke: { color: '#FFFFFF', width: 3 },
        opacity: 0.75,
      }),
      rectLayer('sb_portrait', 'Duotone Portrait Slot', 190, 680, 700, 720, '#2A060B', {
        cornerRadius: 24,
        stroke: { color: '#EF4444', width: 3 },
      }),
      txtLayer(
        'sb_portrait_lbl',
        'Portrait Placeholder',
        'DROP RED-LIT CLUB\nPORTRAIT HERE',
        230,
        1010,
        620,
        28,
        '#FCA5A5',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
      txtLayer('sb_promo', 'Discount Line', 'GET 15% OFF ON PRE-RESERVED BOOKINGS', 80, 1465, 920, 28, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 3,
      }),
      rectLayer('sb_date_pill', 'Date Pill', 170, 1540, 740, 78, '#DC2626', { cornerRadius: 39 }),
      txtLayer('sb_date_txt', 'Date & Time', '26.07.2026 SUNDAY   |   08 PM ONWARDS', 170, 1564, 740, 28, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 2,
      }),
      txtLayer(
        'sb_venue',
        'Venue Address',
        'PERFORMING LIVE: RESIDENT DJ  •  OPEN TILL 1 AM',
        80,
        1690,
        920,
        24,
        '#FCA5A5',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '700',
        }
      ),
      txtLayer(
        'sb_ft',
        'Footer Location',
        '3RD FLOOR, LULU MALL  •  RED NETWORK ENTERTAINMENT',
        80,
        1790,
        920,
        20,
        '#FFFFFF',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
          letterSpacing: 4,
        }
      ),
    ]),
  },

  // 10. FundedNext 2-Step Chrome Challenge
  {
    id: 'prompt_fundednext_chrome',
    name: 'Trading Challenge Ad (2-STEP CHROME)',
    category: 'Business',
    description: 'Sky-blue cloudscape trading promo with beveled metallic headline, dark podium, and 4 feature pills.',
    size: SQ,
    state: singleArtboardState(SQ, '#0284C7', [
      rectLayer(
        'fn_sky',
        'Daytime Sky Gradient',
        0,
        0,
        1080,
        1080,
        'linear-gradient(180deg, #0369A1 0%, #38BDF8 48%, #E0F2FE 100%)'
      ),
      txtLayer('fn_brand', 'Brand Header', 'FUNDEDNEXT', 80, 64, 920, 32, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
      }),
      txtLayer('fn_sub', 'Subheadline', 'The Most Rewarding', 80, 126, 920, 42, '#E0F2FE', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('fn_hl1', 'Chrome Headline 1', '2-STEP', 60, 190, 960, 164, '#F8FAFC', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#0F172A', width: 6 },
        shadow: { offsetX: 0, offsetY: 16, blur: 24, color: '#0C4A6E', opacity: 0.65 },
      }),
      txtLayer('fn_hl2', 'Chrome Headline 2', 'CHALLENGE', 60, 354, 960, 134, '#E2E8F0', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#0F172A', width: 5 },
      }),
      // Dark Monolith Podium
      rectLayer('fn_podium', 'Dark Podium Card', 96, 560, 888, 430, '#0F172A', {
        cornerRadius: 32,
        stroke: { color: '#38BDF8', width: 2 },
      }),
      rectLayer('fn_p1', 'Pill 1', 136, 610, 388, 128, '#1E293B', { cornerRadius: 20 }),
      txtLayer('fn_p1_t', 'Pill 1 Copy', '100% Fee Refunded\non 1st Payout', 156, 640, 348, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.3,
      }),
      rectLayer('fn_p2', 'Pill 2', 556, 610, 388, 128, '#1E293B', { cornerRadius: 20 }),
      txtLayer('fn_p2_t', 'Pill 2 Copy', 'News Trading &\nWeekend Holding', 576, 640, 348, 24, '#38BDF8', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.3,
      }),
      rectLayer('fn_p3', 'Pill 3', 136, 768, 388, 128, '#1E293B', { cornerRadius: 20 }),
      txtLayer('fn_p3_t', 'Pill 3 Copy', 'No Consistency\nRule Required', 156, 798, 348, 24, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.3,
      }),
      rectLayer('fn_p4', 'Pill 4', 556, 768, 388, 128, '#0284C7', { cornerRadius: 20 }),
      txtLayer('fn_p4_t', 'Pill 4 Copy', 'Up to 95%\nProfit Share', 576, 798, 348, 28, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.25,
      }),
    ]),
  },

  // 11. SudoSim Cyber Readiness Check (SaaS Checklist)
  {
    id: 'prompt_sudosim_cyber_checklist',
    name: 'SaaS Checklist (Cyber Readiness)',
    category: 'Business',
    description:
      'Emerald-green SaaS infographic centering a mint audit checklist card with 5 security checks and risk tiers.',
    size: SQ,
    state: singleArtboardState(SQ, '#065F46', [
      rectLayer(
        'sd_bg',
        'Emerald Backdrop',
        0,
        0,
        1080,
        1080,
        'linear-gradient(155deg, #10B981 0%, #065F46 58%, #022C22 100%)'
      ),
      txtLayer('sd_brand', 'SUDOSIM Logo', 'SUDOSIM', 64, 48, 340, 28, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        letterSpacing: 4,
      }),
      txtLayer('sd_pow', 'Powered By', 'Powered by SudoForce', 640, 52, 376, 20, '#A7F3D0', {
        textAlign: 'right',
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      rectLayer('sd_card', 'Checklist Parchment', 84, 118, 912, 825, '#ECFDF5', { cornerRadius: 30 }),
      txtLayer('sd_title', 'Title', 'Cyber Readiness', 124, 160, 560, 56, '#064E3B', { fontFamily: 'Space Grotesk' }),
      rectLayer('sd_chk_pill', 'Check Badge', 696, 160, 220, 72, '#F97316', { cornerRadius: 18 }),
      txtLayer('sd_chk_t', 'Check Text', 'CHECK', 696, 178, 220, 36, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('sd_sub_pill', 'Sub Pill', 124, 252, 520, 48, '#064E3B', { cornerRadius: 24 }),
      txtLayer('sd_sub_t', 'Sub Label', 'HOW MANY OF THESE DO YOU DO?', 124, 265, 520, 20, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '900',
        letterSpacing: 1.5,
      }),
      txtLayer('sd_q1', 'Q1', '1.  Enforce phishing-resistant MFA across all teams', 132, 336, 816, 26, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('sd_q2', 'Q2', '2.  Run quarterly incident response tabletop drills', 132, 404, 816, 26, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('sd_q3', 'Q3', '3.  Maintain immutable offline backups tested monthly', 132, 472, 816, 26, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('sd_q4', 'Q4', '4.  Monitor third-party vendor API access continuously', 132, 540, 816, 26, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('sd_q5', 'Q5', '5.  Patch critical CVEs within 48 hours of disclosure', 132, 608, 816, 26, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      // Risk tiers
      rectLayer('sd_r1', 'Tier Low', 132, 700, 250, 110, '#FEE2E2', { cornerRadius: 18 }),
      txtLayer('sd_r1_t', 'Tier 1 Text', '0 - 1\nHIGH RISK', 132, 724, 250, 26, '#B91C1C', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.25,
      }),
      rectLayer('sd_r2', 'Tier Mid', 415, 700, 250, 110, '#FEF3C7', { cornerRadius: 18 }),
      txtLayer('sd_r2_t', 'Tier 2 Text', '2 - 3\nVULNERABLE', 415, 724, 250, 26, '#B45309', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.25,
      }),
      rectLayer('sd_r3', 'Tier High', 698, 700, 250, 110, '#DCFCE7', { cornerRadius: 18 }),
      txtLayer('sd_r3_t', 'Tier 3 Text', '4 - 5\nRESILIENT', 698, 724, 250, 26, '#15803D', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.25,
      }),
      txtLayer('sd_ft_l', 'Book Demo', 'Book A Live Simulation Demo', 84, 982, 480, 28, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
      }),
      rectLayer('sd_ft_r', 'URL Badge', 670, 968, 326, 62, '#FFFFFF', { cornerRadius: 31 }),
      txtLayer('sd_ft_rt', 'URL Copy', 'www.sudosim.io', 670, 986, 326, 24, '#064E3B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
      }),
    ]),
  },

  // 12. Techy Jaunt — Private Tech Tutor (95% Sponsored)
  {
    id: 'prompt_techy_jaunt_tutor',
    name: 'EdTech Promo (Private Tech Tutor)',
    category: 'Business',
    description:
      'Clean white-and-cyan EdTech recruitment card with 95% Sponsored badge, Benefits checklist, and 100% Virtual seal.',
    size: SQ,
    state: singleArtboardState(SQ, '#E0F2FE', [
      rectLayer('tj_card', 'White Stage Card', 48, 48, 984, 984, '#FFFFFF', { cornerRadius: 32 }),
      txtLayer('tj_brand', 'Brand Left', 'Techy Jaunt', 92, 92, 360, 30, '#0F172A', { fontFamily: 'Space Grotesk' }),
      txtLayer('tj_tag', 'Tagline Right', '...Journey into Tech', 640, 96, 348, 22, '#0284C7', {
        textAlign: 'right',
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('tj_hl1', 'Headline Navy', 'Get a Private', 92, 175, 560, 68, '#0F172A', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('tj_hl2', 'Headline Cyan', 'Tech Tutor', 92, 250, 560, 74, '#0284C7', { fontFamily: 'Space Grotesk' }),
      rectLayer('tj_spon', 'Sponsored Pill', 92, 346, 300, 52, '#FACC15', { cornerRadius: 26 }),
      txtLayer('tj_spon_t', 'Sponsored Text', '95% SPONSORED', 92, 360, 300, 22, '#0F172A', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 2,
      }),
      // Benefits Card
      rectLayer('tj_ben', 'Benefits Box', 92, 440, 480, 410, '#F0F9FF', {
        cornerRadius: 22,
        stroke: { color: '#38BDF8', width: 2 },
      }),
      rectLayer('tj_ben_tab', 'Benefits Tab', 120, 420, 190, 44, '#0284C7', { cornerRadius: 22 }),
      txtLayer('tj_ben_tab_t', 'Benefits Label', 'BENEFITS', 120, 431, 190, 20, '#FFFFFF', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 2,
      }),
      txtLayer('tj_b1', 'Benefit 1', '>  Dedicated private 1-on-1 mentor', 122, 498, 420, 24, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('tj_b2', 'Benefit 2', '>  Personalized career roadmap', 122, 568, 420, 24, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('tj_b3', 'Benefit 3', '>  Weekly 45-min live coaching', 122, 638, 420, 24, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      txtLayer('tj_b4', 'Benefit 4', '>  Portfolio & interview reviews', 122, 708, 420, 24, '#0F172A', {
        fontFamily: 'Inter',
        fontWeight: '700',
      }),
      // Student Portrait Frame
      rectLayer('tj_student', 'Student Cutout Frame', 610, 300, 376, 550, '#E2E8F0', { cornerRadius: 26 }),
      txtLayer('tj_st_lbl', 'Student Slot', 'DROP STUDENT\nPORTRAIT HERE', 630, 540, 336, 24, '#475569', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('tj_virt', 'Virtual Seal', 840, 240, 152, 152, '#FACC15', {
        cornerRadius: 76,
        stroke: { color: '#FFFFFF', width: 5 },
      }),
      txtLayer('tj_virt_t', 'Virtual Text', '100%\nVIRTUAL', 840, 286, 152, 26, '#0F172A', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.15,
      }),
      rectLayer('tj_ft', 'CTA Strip', 92, 895, 896, 84, '#0F172A', { cornerRadius: 20 }),
      txtLayer(
        'tj_ft_t',
        'Register Copy',
        'LIMITED SLOTS AVAILABLE  •  APPLY AT TECHYJAUNT.COM',
        92,
        924,
        896,
        24,
        '#FFFFFF',
        {
          textAlign: 'center',
          fontFamily: 'Space Grotesk',
          letterSpacing: 1.5,
        }
      ),
    ]),
  },

  // 13. Caladium Consulting — Corporate Hiring Banner
  {
    id: 'prompt_caladium_now_hiring',
    name: 'Corporate Hiring Banner (Now Hiring)',
    category: 'Business',
    description:
      'Deep purple corporate recruitment banner with lime-green geometric accent, role list, and application footer.',
    size: SQ,
    state: singleArtboardState(SQ, '#2E1065', [
      rectLayer('cl_bg', 'Deep Purple Base', 0, 0, 1080, 1080, 'linear-gradient(135deg, #3B0764 0%, #1E1B4B 100%)'),
      rectLayer('cl_sector', 'Lime Accent Sector', 690, -140, 520, 520, '#84CC16', { cornerRadius: 260 }),
      txtLayer('cl_brand', 'Brand Right', 'CALADIUM\nCONSULTING', 750, 76, 270, 28, '#1E1B4B', {
        textAlign: 'right',
        fontFamily: 'Space Grotesk',
        lineHeight: 1.15,
      }),
      txtLayer('cl_hl', 'Now Hiring Headline', 'Now\nHiring', 84, 120, 560, 136, '#E9D5FF', {
        fontFamily: 'Space Grotesk',
        lineHeight: 0.96,
      }),
      rectLayer('cl_pill', 'Open Positions Pill', 84, 420, 340, 56, '#84CC16', { cornerRadius: 28 }),
      txtLayer('cl_pill_t', 'Open Positions Text', 'OPEN POSITIONS', 84, 436, 340, 24, '#1E1B4B', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 3,
      }),
      txtLayer('cl_r1', 'Role 1', '•  HR Analyst', 84, 530, 520, 42, '#FFFFFF', { fontFamily: 'Space Grotesk' }),
      txtLayer('cl_r2', 'Role 2', '•  Personal Assistant', 84, 608, 520, 42, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
      }),
      txtLayer('cl_r3', 'Role 3', '•  Sales Officer', 84, 686, 520, 42, '#FFFFFF', { fontFamily: 'Space Grotesk' }),
      rectLayer('cl_desk', 'Office Desk Photo Slot', 620, 450, 384, 410, '#1E1B4B', {
        cornerRadius: 24,
        stroke: { color: '#A855F7', width: 2 },
      }),
      txtLayer('cl_desk_lbl', 'Photo Placeholder', 'OFFICE DESK /\nTEAM PHOTO', 640, 625, 344, 24, '#C4B5FD', {
        textAlign: 'center',
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      rectLayer('cl_footer', 'Apply Footer Bar', 0, 936, 1080, 144, '#09090B'),
      txtLayer('cl_ft_t', 'Apply URL', 'TO APPLY VISIT:  WWW.CALADIUMCONSULTING.COM', 64, 992, 952, 26, '#84CC16', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 2,
      }),
    ]),
  },

  // 14. Steeze Denim Editorial Magazine Cover
  {
    id: 'prompt_steeze_denim_cover',
    name: 'Editorial Magazine Cover (STEEZE)',
    category: 'Personal',
    description:
      'Turquoise denim-inspired magazine cover with bold cyan masthead, portrait cutout frame, and definition copy.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#0E7490', [
      rectLayer(
        'st_bg',
        'Turquoise Denim Base',
        0,
        0,
        1080,
        1350,
        'linear-gradient(160deg, #155E75 0%, #0E7490 50%, #164E63 100%)'
      ),
      imgLayer('st_grain', '35mm Magazine Grain', fullBleedTextureUrl('heavyGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.25,
      }),
      rectLayer('st_stitch', 'Denim Stitch Frame', 36, 36, 1008, 1278, 'transparent', {
        cornerRadius: 16,
        stroke: { color: '#CFFAFE', width: 2 },
        opacity: 0.45,
      }),
      txtLayer('st_mast_top', 'Top Masthead STEEZE', 'STEEZE', 40, 44, 1000, 214, '#67E8F9', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#FFFFFF', width: 4 },
      }),
      rectLayer('st_portrait', 'Editorial Portrait Frame', 210, 270, 660, 740, '#083344', {
        cornerRadius: 20,
        stroke: { color: '#FFFFFF', width: 3 },
      }),
      txtLayer(
        'st_portrait_lbl',
        'Portrait Placeholder',
        'DROP HIGH-ANGLE\nEDITORIAL PORTRAIT',
        250,
        600,
        580,
        28,
        '#A5F3FC',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
      rectLayer('st_badge', 'Mid-Right Cyan Tag', 780, 690, 220, 64, '#22D3EE', { cornerRadius: 14 }),
      txtLayer('st_badge_t', 'Badge Text', 'STEEZE', 780, 706, 220, 30, '#083344', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        letterSpacing: 3,
      }),
      txtLayer(
        'st_def',
        'Definition Copy',
        "Steeze is a blend of 'style' and 'ease' — effortless natural swagger in fashion, movement, and daily life.",
        76,
        1040,
        928,
        24,
        '#ECFEFF',
        {
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: '600',
          lineHeight: 1.45,
        }
      ),
      txtLayer('st_mast_bot', 'Bottom Echo STEEZE', 'STEEZE', 40, 1125, 1000, 192, 'transparent', {
        textAlign: 'center',
        fontFamily: 'Space Grotesk',
        stroke: { color: '#67E8F9', width: 3 },
        opacity: 0.65,
      }),
    ]),
  },

  // 15. Spy Cities — Historical Noir Thriller Podcast Cover
  {
    id: 'prompt_podcast_spy_cities',
    name: 'Noir Thriller Podcast (SPY CITIES)',
    category: 'Video',
    description:
      'High-contrast monochrome film-noir podcast cover with foggy skyline silhouette and weathered stencil title.',
    size: SQ,
    state: singleArtboardState(SQ, '#09090B', [
      rectLayer('sc_bg', 'Noir Charcoal Base', 0, 0, 1080, 1080, 'linear-gradient(135deg, #18181B 0%, #09090B 100%)'),
      imgLayer('sc_noir', 'Noir Trench & Skyline', SPY_NOIR_SILHOUETTE_SVG, 460, 140, 600, 800),
      imgLayer('sc_grain', '35mm Noir Grain', fullBleedTextureUrl('heavyGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.35,
      }),
      txtLayer('sc_kicker', 'Series Kicker', 'ORIGINAL DOCUMENTARY SERIES', 72, 76, 620, 20, '#A1A1AA', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 5,
      }),
      txtLayer('sc_t1', 'Title SPY', 'SPY', 68, 175, 520, 224, '#F4F4F5', {
        fontFamily: 'Space Grotesk',
        letterSpacing: 8,
      }),
      txtLayer('sc_t2', 'Title CITIES', 'CITIES', 68, 405, 580, 168, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        letterSpacing: 6,
      }),
      rectLayer('sc_rule', 'Divider Rule', 72, 625, 420, 4, '#EF4444'),
      txtLayer(
        'sc_sub',
        'Noir Subtext',
        'THE CHARACTERS  •  QUESTIONABLE\nTHE LOCATIONS  •  CLASSIFIED',
        72,
        668,
        520,
        24,
        '#D4D4D8',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          letterSpacing: 3,
          lineHeight: 1.65,
        }
      ),
      txtLayer('sc_ft', 'Audio Credit', 'NEW EPISODES EVERY THURSDAY', 72, 965, 560, 20, '#71717A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 4,
      }),
    ]),
  },
];
