import type { PremiumGraphicAsset, PremiumGraphicPack } from './premiumGraphicPacks';

function wrapSvg(body: string, viewBox = '0 0 180 120'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;
}

function buildRouteBoard(
  id: string,
  routeLine1: string,
  routeLine2: string,
  bg: string,
  border: string,
  textColor: string,
  stripeColor: string
): string {
  return wrapSvg(
    `
    <rect x="6" y="18" width="168" height="84" rx="10" fill="${bg}" stroke="${border}" stroke-width="4"/>
    <rect x="12" y="24" width="156" height="72" rx="6" fill="none" stroke="${border}" stroke-width="1.2" opacity="0.55"/>
    <rect x="10" y="76" width="160" height="7" fill="${stripeColor}"/>
    <rect x="10" y="86" width="160" height="4" fill="${stripeColor}" opacity="0.85"/>
    <circle cx="18" cy="30" r="3" fill="${border}" opacity="0.7"/>
    <circle cx="162" cy="30" r="3" fill="${border}" opacity="0.7"/>
    <text x="90" y="${routeLine2 ? '49' : '58'}" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="${routeLine2 ? '16' : '18'}" fill="${textColor}" letter-spacing="1.2">${routeLine1}</text>
    ${routeLine2 ? `<text x="90" y="69" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="14" fill="${textColor}" opacity="0.92" letter-spacing="1.4">${routeLine2}</text>` : ''}
  `,
    '0 0 180 120'
  );
}

function buildSloganDecal(
  id: string,
  line1: string,
  line2: string,
  bg1: string,
  bg2: string,
  accent: string,
  textColor: string
): string {
  return wrapSvg(
    `
    <defs>
      <linearGradient id="${id}_g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <path d="M12 34 Q90 12 168 34 L164 88 Q90 70 16 88 Z" fill="url(#${id}_g)" stroke="${accent}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M18 39 Q90 20 162 39 L159 81 Q90 65 21 81 Z" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.75"/>
    <text x="90" y="${line2 ? '51' : '61'}" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="${line2 ? '13.5' : '16'}" fill="${textColor}" letter-spacing="1">${line1}</text>
    ${line2 ? `<text x="90" y="68" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="13.5" fill="${accent}" letter-spacing="1">${line2}</text>` : ''}
  `,
    '0 0 180 120'
  );
}

function buildSpeechBubble(line1: string, line2: string, fill: string, stroke: string, textColor: string): string {
  return wrapSvg(
    `
    <path d="M20 20 H160 Q172 20 172 32 V72 Q172 84 160 84 H68 L42 106 L48 84 H20 Q8 84 8 72 V32 Q8 20 20 20 Z" fill="${fill}" stroke="${stroke}" stroke-width="4.5" stroke-linejoin="round"/>
    <text x="90" y="${line2 ? '48' : '58'}" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="${line2 ? '15' : '21'}" fill="${textColor}" letter-spacing="0.8">${line1}</text>
    ${line2 ? `<text x="90" y="68" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="14" fill="${textColor}" letter-spacing="0.8">${line2}</text>` : ''}
  `,
    '0 0 180 120'
  );
}

export const DANFO_ASSETS: PremiumGraphicAsset[] = [
  // ── 1. HERO VEHICLES & LAGOS FLEET (6) ─────────────────────────────────────
  {
    id: 'danfo-side-profile',
    name: 'Classic Lagos Danfo (Side Profile)',
    keywords: ['danfo', 'bus', 'lagos', 'nigeria', 'yellow', 'vw', 'transport', 'street', 'naija'],
    svgData: wrapSvg(
      `
      <defs>
        <linearGradient id="df_body" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#FFE033"/>
          <stop offset="55%" stop-color="#FFD100"/>
          <stop offset="100%" stop-color="#E5A800"/>
        </linearGradient>
        <linearGradient id="df_glass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.85"/>
          <stop offset="100%" stop-color="#0F172A" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <!-- Ground shadow -->
      <ellipse cx="110" cy="116" rx="94" ry="7" fill="#000000" opacity="0.28"/>
      <!-- Roof luggage rack -->
      <rect x="40" y="16" width="112" height="6" rx="2" fill="#334155"/>
      <rect x="52" y="22" width="4" height="6" fill="#1E293B"/>
      <rect x="94" y="22" width="4" height="6" fill="#1E293B"/>
      <rect x="136" y="22" width="4" height="6" fill="#1E293B"/>
      <!-- Main VW T3 boxy van body -->
      <path d="M22 30 Q22 24 32 24 H182 Q196 24 200 38 L206 64 V98 Q206 104 198 104 H22 Q16 104 16 96 V36 Q16 30 22 30 Z" fill="url(#df_body)" stroke="#111111" stroke-width="2.5"/>
      <!-- Roof highlight -->
      <path d="M32 27 H180" stroke="#FEF9C3" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
      <!-- 3 Side Window Bays + Front Windshield -->
      <rect x="26" y="34" width="38" height="24" rx="4" fill="url(#df_glass)" stroke="#111111" stroke-width="2"/>
      <rect x="70" y="34" width="42" height="24" rx="4" fill="url(#df_glass)" stroke="#111111" stroke-width="2"/>
      <rect x="118" y="34" width="40" height="24" rx="4" fill="url(#df_glass)" stroke="#111111" stroke-width="2"/>
      <path d="M164 34 H191 Q196 34 198 40 L201 58 H164 Z" fill="url(#df_glass)" stroke="#111111" stroke-width="2"/>
      <!-- Glass reflections -->
      <path d="M34 56 L46 36 M82 56 L94 36 M130 56 L142 36 M174 56 L186 36" stroke="#FFFFFF" stroke-width="2.5" opacity="0.32" stroke-linecap="round"/>
      <!-- Iconic Lagos Double Black Horizontal Stripes -->
      <rect x="17" y="66" width="188" height="7.5" fill="#111111"/>
      <rect x="17" y="77" width="188" height="5" fill="#111111"/>
      <!-- Sliding Door Outline & Track -->
      <rect x="115" y="31" width="46" height="69" fill="none" stroke="#111111" stroke-width="1.6" stroke-dasharray="2 0" opacity="0.65"/>
      <rect x="120" y="62" width="9" height="3" rx="1.5" fill="#111111"/>
      <!-- Rear Engine Louvers -->
      <path d="M22 70 H30 M22 74 H30 M22 78 H30" stroke="#78350F" stroke-width="1.5"/>
      <!-- Front Headlight & Grille -->
      <circle cx="201" cy="76" r="5" fill="#FEF08A" stroke="#111111" stroke-width="1.8"/>
      <rect x="197" y="86" width="10" height="5" rx="1.5" fill="#F97316" stroke="#111111" stroke-width="1.2"/>
      <!-- Heavy Black Front & Rear Bumpers -->
      <rect x="12" y="94" width="14" height="9" rx="3" fill="#111111"/>
      <rect x="194" y="94" width="16" height="9" rx="3" fill="#111111"/>
      <!-- Wheel Arches & Wheels -->
      <circle cx="56" cy="102" r="16" fill="#18181B" stroke="#09090B" stroke-width="2.5"/>
      <circle cx="56" cy="102" r="8.5" fill="#CBD5E1" stroke="#334155" stroke-width="2"/>
      <circle cx="56" cy="102" r="3" fill="#1E293B"/>
      <circle cx="168" cy="102" r="16" fill="#18181B" stroke="#09090B" stroke-width="2.5"/>
      <circle cx="168" cy="102" r="8.5" fill="#CBD5E1" stroke="#334155" stroke-width="2"/>
      <circle cx="168" cy="102" r="3" fill="#1E293B"/>
    `,
      '0 0 220 130'
    ),
  },
  {
    id: 'danfo-front-view',
    name: 'Lagos Danfo (Front View)',
    keywords: ['danfo', 'front', 'bus', 'lagos', 'headlights', 'eko', 'yellow', 'nigeria'],
    svgData: wrapSvg(
      `
      <defs>
        <linearGradient id="dff_b" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#FFE033"/>
          <stop offset="100%" stop-color="#EAB308"/>
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="112" rx="56" ry="6" fill="#000" opacity="0.28"/>
      <!-- Side Mirrors -->
      <rect x="24" y="42" width="10" height="18" rx="3" fill="#111111"/>
      <rect x="146" y="42" width="10" height="18" rx="3" fill="#111111"/>
      <!-- Main Cab -->
      <rect x="34" y="14" width="112" height="88" rx="14" fill="url(#dff_b)" stroke="#111111" stroke-width="3"/>
      <!-- Windshield + EKO Header Banner -->
      <rect x="44" y="24" width="92" height="34" rx="6" fill="#0F172A" stroke="#111111" stroke-width="2"/>
      <rect x="45" y="25" width="90" height="9" rx="3" fill="#111111"/>
      <text x="90" y="32" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="6.5" fill="#FFD100" letter-spacing="1.2">EKO ONI BAJE</text>
      <path d="M52 54 L66 36 M68 54 L82 36" stroke="#FFFFFF" stroke-width="2.5" opacity="0.28"/>
      <!-- Double Black Stripes -->
      <rect x="35" y="64" width="110" height="7" fill="#111111"/>
      <rect x="35" y="74" width="110" height="4.5" fill="#111111"/>
      <!-- Front Grille & Round Headlights -->
      <rect x="64" y="65" width="52" height="13" rx="3" fill="#1E293B" stroke="#111111" stroke-width="1.5"/>
      <circle cx="50" cy="72" r="8" fill="#FEF08A" stroke="#111111" stroke-width="2.5"/>
      <circle cx="130" cy="72" r="8" fill="#FEF08A" stroke="#111111" stroke-width="2.5"/>
      <!-- Bumper & Lagos Plate -->
      <rect x="28" y="88" width="124" height="12" rx="4" fill="#111111"/>
      <rect x="68" y="89" width="44" height="10" rx="2" fill="#FFFFFF"/>
      <text x="90" y="96.5" text-anchor="middle" font-family="monospace" font-weight="900" font-size="6.5" fill="#1D4ED8">LSR-234LA</text>
      <!-- Tires -->
      <rect x="42" y="100" width="18" height="12" rx="3" fill="#18181B"/>
      <rect x="120" y="100" width="18" height="12" rx="3" fill="#18181B"/>
    `,
      '0 0 180 124'
    ),
  },
  {
    id: 'danfo-speed-motion',
    name: 'Express Danfo With Speed Lines',
    keywords: ['danfo', 'fast', 'speed', 'lagos', 'express', 'rush', 'traffic', 'bus'],
    svgData: wrapSvg(
      `
      <path d="M8 46 H46 M14 60 H40 M6 74 H48" stroke="#FACC15" stroke-width="4" stroke-linecap="round"/>
      <circle cx="38" cy="96" r="7" fill="#94A3B8" opacity="0.6"/>
      <circle cx="26" cy="92" r="10" fill="#CBD5E1" opacity="0.45"/>
      <g transform="translate(36, 4) skewX(-6)">
        <rect x="20" y="22" width="136" height="68" rx="12" fill="#FFD100" stroke="#111111" stroke-width="3"/>
        <rect x="30" y="30" width="32" height="20" rx="3" fill="#0F172A"/>
        <rect x="68" y="30" width="34" height="20" rx="3" fill="#0F172A"/>
        <rect x="108" y="30" width="38" height="20" rx="3" fill="#0F172A"/>
        <rect x="21" y="56" width="134" height="7" fill="#111111"/>
        <rect x="21" y="66" width="134" height="4.5" fill="#111111"/>
        <circle cx="52" cy="90" r="13" fill="#18181B"/>
        <circle cx="52" cy="90" r="6" fill="#E2E8F0"/>
        <circle cx="128" cy="90" r="13" fill="#18181B"/>
        <circle cx="128" cy="90" r="6" fill="#E2E8F0"/>
      </g>
    `,
      '0 0 210 120'
    ),
  },
  {
    id: 'lagos-keke-napep',
    name: 'Yellow Keke Napep (Tricycle)',
    keywords: ['keke', 'napep', 'tricycle', 'marwa', 'lagos', 'nigeria', 'yellow', 'transport'],
    svgData: wrapSvg(
      `
      <ellipse cx="90" cy="108" rx="64" ry="6" fill="#000" opacity="0.25"/>
      <!-- Curved Canopy -->
      <path d="M32 62 C32 24 62 18 112 18 C136 18 148 34 150 58 Z" fill="#111111"/>
      <path d="M36 62 C36 30 62 24 110 24 C132 24 142 36 144 58 Z" fill="#FFD100"/>
      <!-- Open Passenger Cabin -->
      <path d="M44 60 V34 H96 V60 Z" fill="#0F172A" opacity="0.88"/>
      <path d="M104 60 V32 L138 38 L142 60 Z" fill="#38BDF8" opacity="0.78"/>
      <!-- Lower Yellow Body + Black Stripes -->
      <path d="M26 60 H154 Q162 60 162 72 L156 92 H26 Q20 92 20 82 V66 Q20 60 26 60 Z" fill="#FFD100" stroke="#111111" stroke-width="2.5"/>
      <rect x="21" y="72" width="138" height="6" fill="#111111"/>
      <rect x="21" y="81" width="136" height="3.5" fill="#111111"/>
      <!-- Front Mudguard & Headlight -->
      <circle cx="158" cy="68" r="5" fill="#FEF08A" stroke="#111111" stroke-width="1.8"/>
      <!-- Wheels -->
      <circle cx="46" cy="94" r="14" fill="#18181B"/>
      <circle cx="46" cy="94" r="7" fill="#CBD5E1"/>
      <circle cx="144" cy="94" r="14" fill="#18181B"/>
      <circle cx="144" cy="94" r="7" fill="#CBD5E1"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'lagos-okada-bike',
    name: 'Lagos Commercial Okada (Motorcycle)',
    keywords: ['okada', 'bike', 'motorcycle', 'lagos', 'nigeria', 'dispatch', 'delivery', 'rider'],
    svgData: wrapSvg(
      `
      <ellipse cx="92" cy="108" rx="64" ry="5" fill="#000" opacity="0.24"/>
      <!-- Wheels -->
      <circle cx="44" cy="88" r="18" fill="none" stroke="#18181B" stroke-width="7"/>
      <circle cx="44" cy="88" r="8" fill="#CBD5E1"/>
      <circle cx="140" cy="88" r="18" fill="none" stroke="#18181B" stroke-width="7"/>
      <circle cx="140" cy="88" r="8" fill="#CBD5E1"/>
      <!-- Frame, Tank & Seat -->
      <path d="M44 88 L74 62 H112 L140 88" fill="none" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path d="M48 60 H88 Q96 60 98 68 H44 Z" fill="#111111"/>
      <path d="M88 58 Q106 44 124 58 L116 68 H88 Z" fill="#DC2626" stroke="#111111" stroke-width="2"/>
      <path d="M116 40 L140 88" stroke="#64748B" stroke-width="5" stroke-linecap="round"/>
      <path d="M110 40 H126" stroke="#111111" stroke-width="4" stroke-linecap="round"/>
      <circle cx="132" cy="52" r="6" fill="#FACC15" stroke="#111111" stroke-width="2"/>
      <!-- Exhaust -->
      <rect x="44" y="84" width="44" height="7" rx="3.5" fill="#94A3B8" stroke="#1E293B" stroke-width="1.5"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'lagos-classic-molue',
    name: 'Classic Lagos Molue Bus',
    keywords: ['molue', 'bus', 'vintage', 'lagos', 'retro', 'yellow', 'ojuelegba', 'nigeria'],
    svgData: wrapSvg(
      `
      <ellipse cx="110" cy="114" rx="96" ry="6" fill="#000" opacity="0.26"/>
      <!-- High-body Molue Silhouette with protruding hood -->
      <path d="M16 32 Q16 24 26 24 H170 Q178 24 180 34 L184 58 H200 Q208 58 208 68 V96 Q208 102 200 102 H18 Q14 102 14 96 Z" fill="#FFD100" stroke="#111111" stroke-width="2.5"/>
      <!-- Row of 5 Windows -->
      <rect x="24" y="34" width="24" height="20" rx="3" fill="#0F172A"/>
      <rect x="53" y="34" width="24" height="20" rx="3" fill="#0F172A"/>
      <rect x="82" y="34" width="24" height="20" rx="3" fill="#0F172A"/>
      <rect x="111" y="34" width="24" height="20" rx="3" fill="#0F172A"/>
      <rect x="140" y="34" width="32" height="20" rx="3" fill="#0F172A"/>
      <!-- Double Black Stripes -->
      <rect x="15" y="64" width="192" height="7" fill="#111111"/>
      <rect x="15" y="75" width="192" height="4.5" fill="#111111"/>
      <circle cx="202" cy="70" r="4.5" fill="#FEF08A" stroke="#111111" stroke-width="1.5"/>
      <!-- Wheels -->
      <circle cx="52" cy="100" r="15" fill="#18181B"/>
      <circle cx="52" cy="100" r="7.5" fill="#CBD5E1"/>
      <circle cx="174" cy="100" r="15" fill="#18181B"/>
      <circle cx="174" cy="100" r="7.5" fill="#CBD5E1"/>
    `,
      '0 0 220 128'
    ),
  },

  // ── 2. ICONIC LAGOS ROUTE DESTINATION BOARDS (8) ───────────────────────────
  {
    id: 'danfo-route-oshodi',
    name: 'Route Board: OSHODI - OKE',
    keywords: ['oshodi', 'route', 'danfo', 'lagos', 'bus stop', 'sign', 'board'],
    svgData: buildRouteBoard('ro1', 'OSHODI - OKE', 'EXPRESS', '#FFD100', '#111111', '#111111', '#111111'),
  },
  {
    id: 'danfo-route-ojuelegba',
    name: 'Route Board: OJUELEGBA - CMS',
    keywords: ['ojuelegba', 'yaba', 'cms', 'route', 'danfo', 'lagos', 'sign'],
    svgData: buildRouteBoard('ro2', 'OJUELEGBA', 'YABA  •  CMS', '#111111', '#FFD100', '#FFFFFF', '#FFD100'),
  },
  {
    id: 'danfo-route-lekki',
    name: 'Route Board: LEKKI - AJAH',
    keywords: ['lekki', 'ajah', 'island', 'route', 'danfo', 'lagos', 'sign'],
    svgData: buildRouteBoard('ro3', 'LEKKI - AJAH', 'ISLAND EXPRESS', '#0F172A', '#FACC15', '#FACC15', '#22C55E'),
  },
  {
    id: 'danfo-route-ikeja',
    name: 'Route Board: IKEJA ALONG',
    keywords: ['ikeja', 'along', 'mainland', 'route', 'danfo', 'lagos', 'sign'],
    svgData: buildRouteBoard('ro4', 'IKEJA ALONG', 'COMPUTER VILLAGE', '#065F46', '#FDE047', '#FFFFFF', '#FDE047'),
  },
  {
    id: 'danfo-route-berger',
    name: 'Route Board: BERGER - MILE 2',
    keywords: ['berger', 'mile 2', 'route', 'danfo', 'lagos', 'expressway', 'sign'],
    svgData: buildRouteBoard('ro5', 'BERGER - MILE 2', 'OSHODI DIRECT', '#EA580C', '#111111', '#FFFFFF', '#111111'),
  },
  {
    id: 'danfo-route-obalende',
    name: 'Route Board: OBALENDE - VI',
    keywords: ['obalende', 'victoria island', 'vi', 'route', 'danfo', 'lagos'],
    svgData: buildRouteBoard('ro6', 'OBALENDE - VI', 'IKOYI  •  CMS', '#1E3A8A', '#FACC15', '#FFFFFF', '#FACC15'),
  },
  {
    id: 'danfo-route-surulere',
    name: 'Route Board: SURULERE - STADIUM',
    keywords: ['surulere', 'stadium', 'route', 'danfo', 'lagos', 'sign'],
    svgData: buildRouteBoard('ro7', 'SURULERE', 'STADIUM  •  COSTAIN', '#991B1B', '#FFD100', '#FFFFFF', '#FFD100'),
  },
  {
    id: 'danfo-route-unilag',
    name: 'Route Board: BARIGA - UNILAG',
    keywords: ['bariga', 'unilag', 'yaba', 'campus', 'route', 'danfo', 'lagos'],
    svgData: buildRouteBoard('ro8', 'BARIGA - UNILAG', 'AKOKA GATE', '#14532D', '#FACC15', '#FEF08A', '#FACC15'),
  },

  // ── 3. CLASSIC DANFO SLOGANS & BUMPER DECALS (8) ───────────────────────────
  {
    id: 'danfo-slogan-no-hurry',
    name: 'Decal: NO HURRY IN LIFE',
    keywords: ['no hurry in life', 'danfo', 'slogan', 'decal', 'bumper', 'lagos', 'banner'],
    svgData: buildSloganDecal('sl1', 'NO HURRY', 'IN LIFE', '#111111', '#27272A', '#FFD100', '#FFFFFF'),
  },
  {
    id: 'danfo-slogan-eko',
    name: 'Decal: EKO ONI BAJE',
    keywords: ['eko oni baje', 'lagos', 'danfo', 'slogan', 'yoruba', 'heritage'],
    svgData: buildSloganDecal('sl2', 'EKO ONI BAJE', 'LAGOS PRIDE', '#064E3B', '#047857', '#FACC15', '#FFFFFF'),
  },
  {
    id: 'danfo-slogan-gods-time',
    name: "Decal: GOD'S TIME IS THE BEST",
    keywords: ['gods time', 'danfo', 'slogan', 'bumper', 'lagos', 'classic'],
    svgData: buildSloganDecal('sl3', "GOD'S TIME", 'IS THE BEST', '#7F1D1D', '#B91C1C', '#FDE047', '#FFFFFF'),
  },
  {
    id: 'danfo-slogan-sea-never-dry',
    name: 'Decal: SEA NEVER DRY',
    keywords: ['sea never dry', 'danfo', 'slogan', 'lagos', 'naija', 'hustle'],
    svgData: buildSloganDecal('sl4', 'SEA NEVER', 'DRY', '#0C4A6E', '#0369A1', '#38BDF8', '#FFFFFF'),
  },
  {
    id: 'danfo-slogan-shine-eye',
    name: 'Decal: SHINE YOUR EYE',
    keywords: ['shine your eye', 'lagos', 'danfo', 'slogan', 'street', 'pidgin'],
    svgData: buildSloganDecal('sl5', 'SHINE YOUR', 'EYE', '#FFD100', '#EAB308', '#111111', '#111111'),
  },
  {
    id: 'danfo-slogan-no-condition',
    name: 'Decal: NO CONDITION IS PERMANENT',
    keywords: ['no condition is permanent', 'danfo', 'slogan', 'motivation', 'lagos'],
    svgData: buildSloganDecal('sl6', 'NO CONDITION', 'IS PERMANENT', '#14532D', '#166534', '#86EFAC', '#FFFFFF'),
  },
  {
    id: 'danfo-slogan-carry-last',
    name: 'Decal: LAGOS NO DEY CARRY LAST',
    keywords: ['lagos no dey carry last', 'pidgin', 'danfo', 'slogan', 'naija'],
    svgData: buildSloganDecal('sl7', 'LAGOS NO DEY', 'CARRY LAST', '#18181B', '#09090B', '#FACC15', '#FFFFFF'),
  },
  {
    id: 'danfo-slogan-soft-work',
    name: 'Decal: SOFT WORK',
    keywords: ['soft work', 'lagos', 'slang', 'naija', 'danfo', 'badge'],
    svgData: buildSloganDecal('sl8', 'SOFT WORK', 'NO STRESS', '#3B0764', '#6D28D9', '#A3E635', '#FFFFFF'),
  },

  // ── 4. PIDGIN & COMMUTER COMIC SPEECH BUBBLES (6) ──────────────────────────
  {
    id: 'danfo-bubble-owa',
    name: 'Speech Bubble: "OWA O!"',
    keywords: ['owa o', 'stop', 'pidgin', 'danfo', 'speech bubble', 'lagos', 'comic'],
    svgData: buildSpeechBubble('"OWA O!"', 'DROP ME HERE!', '#FFD100', '#111111', '#111111'),
  },
  {
    id: 'danfo-bubble-change',
    name: 'Speech Bubble: "ENTER WITH YOUR CHANGE!"',
    keywords: ['enter with your change', 'conductor', 'pidgin', 'danfo', 'lagos'],
    svgData: buildSpeechBubble('ENTER WITH', 'YOUR CHANGE!', '#FFFFFF', '#111111', '#111111'),
  },
  {
    id: 'danfo-bubble-wole',
    name: 'Speech Bubble: "OYA WOLE, WOLE!"',
    keywords: ['oya wole', 'conductor', 'pidgin', 'danfo', 'lagos', 'speech'],
    svgData: buildSpeechBubble('OYA WOLE,', 'WOLE!', '#F97316', '#111111', '#FFFFFF'),
  },
  {
    id: 'danfo-bubble-shift',
    name: 'Speech Bubble: "SHIFT SMALL!"',
    keywords: ['shift small', 'commuter', 'pidgin', 'danfo', 'lagos', 'funny'],
    svgData: buildSpeechBubble('SHIFT SMALL,', 'MAKE I SIT!', '#10B981', '#111111', '#FFFFFF'),
  },
  {
    id: 'danfo-bubble-brake',
    name: 'Speech Bubble: "DRIVER, HOLD BRAKE!"',
    keywords: ['driver hold brake', 'danfo', 'pidgin', 'lagos', 'funny', 'comic'],
    svgData: buildSpeechBubble('DRIVER,', 'HOLD BRAKE!', '#DC2626', '#111111', '#FFFFFF'),
  },
  {
    id: 'danfo-bubble-no-1000',
    name: 'Speech Bubble: "NO N1,000 NOTE O!"',
    keywords: ['no 1000 note', 'naira', 'change', 'conductor', 'danfo', 'lagos'],
    svgData: buildSpeechBubble('NO N1,000', 'NOTE O!', '#111111', '#FFD100', '#FFD100'),
  },

  // ── 5. LAGOS STREET PROPS, FOOD & HARDWARE (6) ─────────────────────────────
  {
    id: 'danfo-prop-gala-water',
    name: 'Traffic Gala & Cold Water Combo',
    keywords: ['gala', 'sausage roll', 'water', 'traffic', 'lagos', 'snack', 'danfo', 'hawker'],
    svgData: wrapSvg(
      `
      <!-- Cold Bottled Water -->
      <rect x="28" y="34" width="38" height="72" rx="10" fill="#BAE6FD" stroke="#0284C7" stroke-width="2.5"/>
      <rect x="38" y="18" width="18" height="16" rx="3" fill="#E0F2FE" stroke="#0284C7" stroke-width="2"/>
      <rect x="36" y="13" width="22" height="8" rx="2" fill="#0284C7"/>
      <rect x="29" y="56" width="36" height="22" fill="#0369A1"/>
      <text x="47" y="70" text-anchor="middle" font-family="Inter, sans-serif" font-weight="900" font-size="8" fill="#FFFFFF">COLD</text>
      <!-- Gala Sausage Roll Pack -->
      <g transform="translate(80, 26) rotate(12)">
        <rect x="0" y="0" width="54" height="78" rx="8" fill="#DC2626" stroke="#7F1D1D" stroke-width="2.5"/>
        <rect x="4" y="14" width="46" height="44" rx="5" fill="#FACC15"/>
        <text x="27" y="36" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="13" fill="#991B1B">GALA</text>
        <text x="27" y="49" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="6.5" fill="#7F1D1D">TRAFFIC FUEL</text>
      </g>
    `,
      '0 0 160 124'
    ),
  },
  {
    id: 'danfo-prop-ghana-must-go',
    name: 'Checkered "Ghana Must Go" Bag',
    keywords: ['ghana must go', 'bag', 'checkered', 'market', 'lagos', 'nigeria', 'travel'],
    svgData: wrapSvg(
      `
      <defs>
        <pattern id="gmg_p" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#EFF6FF"/>
          <rect width="8" height="8" fill="#1D4ED8"/>
          <rect x="8" y="8" width="8" height="8" fill="#1D4ED8"/>
          <path d="M0 4 H16 M4 0 V16" stroke="#DC2626" stroke-width="1.4"/>
        </pattern>
      </defs>
      <!-- Handles -->
      <path d="M56 38 C56 14 124 14 124 38" fill="none" stroke="#1E3A8A" stroke-width="6" stroke-linecap="round"/>
      <!-- Bag Body -->
      <rect x="26" y="36" width="128" height="72" rx="10" fill="url(#gmg_p)" stroke="#1E3A8A" stroke-width="3.5"/>
      <!-- Zipper Line -->
      <line x1="26" y1="46" x2="154" y2="46" stroke="#111111" stroke-width="2.5" stroke-dasharray="4 2"/>
      <rect x="142" y="43" width="10" height="6" rx="2" fill="#FACC15" stroke="#111111" stroke-width="1"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'danfo-prop-yellow-keg',
    name: 'Yellow 25L Jerrycan (Keg)',
    keywords: ['jerrycan', 'keg', 'yellow', 'fuel', 'lagos', 'nigeria', 'prop'],
    svgData: wrapSvg(
      `
      <rect x="46" y="14" width="22" height="12" rx="3" fill="#111111"/>
      <path d="M36 28 H104 Q118 28 118 42 V102 Q118 112 106 112 H34 Q22 112 22 102 V42 Q22 28 36 28 Z" fill="#FACC15" stroke="#A16207" stroke-width="3"/>
      <rect x="76" y="34" width="28" height="14" rx="5" fill="#09090B" opacity="0.22"/>
      <line x1="34" y1="62" x2="106" y2="62" stroke="#CA8A04" stroke-width="4" stroke-linecap="round"/>
      <line x1="34" y1="78" x2="106" y2="78" stroke="#CA8A04" stroke-width="4" stroke-linecap="round"/>
      <line x1="34" y1="94" x2="106" y2="94" stroke="#CA8A04" stroke-width="4" stroke-linecap="round"/>
    `,
      '0 0 140 124'
    ),
  },
  {
    id: 'danfo-prop-lagos-plate',
    name: 'Lagos Commercial Number Plate',
    keywords: ['license plate', 'number plate', 'lagos', 'lsr', 'danfo', 'centre of excellence'],
    svgData: wrapSvg(
      `
      <rect x="8" y="20" width="164" height="80" rx="8" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="4"/>
      <rect x="14" y="26" width="152" height="16" rx="3" fill="#15803D"/>
      <text x="90" y="37" text-anchor="middle" font-family="Inter, sans-serif" font-weight="900" font-size="8" fill="#FFFFFF" letter-spacing="1.2">LAGOS • CENTRE OF EXCELLENCE</text>
      <text x="90" y="76" text-anchor="middle" font-family="monospace" font-weight="900" font-size="28" fill="#1D4ED8" letter-spacing="1.5">LSR-234LA</text>
      <circle cx="22" cy="88" r="3" fill="#64748B"/>
      <circle cx="158" cy="88" r="3" fill="#64748B"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'danfo-prop-road-barrier',
    name: 'Lagos Yellow-Black Road Divider & Cone',
    keywords: ['road', 'barrier', 'traffic cone', 'median', 'lagos', 'danfo', 'street'],
    svgData: wrapSvg(
      `
      <!-- Concrete Median Divider -->
      <path d="M12 86 L24 58 H118 L130 86 Z" fill="#FFD100" stroke="#111111" stroke-width="2.5"/>
      <polygon points="36,58 56,58 48,86 28,86" fill="#111111"/>
      <polygon points="78,58 98,58 90,86 70,86" fill="#111111"/>
      <rect x="10" y="86" width="122" height="14" rx="3" fill="#334155"/>
      <!-- Traffic Cone -->
      <polygon points="150,36 168,94 132,94" fill="#F97316" stroke="#111111" stroke-width="2"/>
      <polygon points="145,54 155,54 158,64 142,64" fill="#FFFFFF"/>
      <polygon points="140,72 160,72 163,82 137,82" fill="#FFFFFF"/>
      <rect x="126" y="94" width="48" height="8" rx="3" fill="#111111"/>
    `,
      '0 0 184 114'
    ),
  },
  {
    id: 'danfo-prop-plantain-chips',
    name: 'Lagos Traffic Plantain Chips (Ipekere)',
    keywords: ['plantain chips', 'ipekere', 'snack', 'traffic', 'lagos', 'danfo', 'food'],
    svgData: wrapSvg(
      `
      <rect x="34" y="28" width="72" height="80" rx="14" fill="#FEF9C3" stroke="#EAB308" stroke-width="3"/>
      <path d="M52 14 H88 L80 28 H60 Z" fill="#FDE047" stroke="#CA8A04" stroke-width="2"/>
      <rect x="54" y="25" width="32" height="6" rx="3" fill="#DC2626"/>
      <!-- Golden Plantain Slices -->
      <ellipse cx="56" cy="54" rx="12" ry="9" fill="#F59E0B" stroke="#B45309" stroke-width="1.5"/>
      <ellipse cx="82" cy="56" rx="12" ry="9" fill="#FBBF24" stroke="#B45309" stroke-width="1.5"/>
      <ellipse cx="68" cy="74" rx="13" ry="9" fill="#F59E0B" stroke="#B45309" stroke-width="1.5"/>
      <ellipse cx="54" cy="90" rx="12" ry="8" fill="#FBBF24" stroke="#B45309" stroke-width="1.5"/>
      <ellipse cx="84" cy="88" rx="12" ry="8" fill="#D97706" stroke="#92400E" stroke-width="1.5"/>
      <rect x="44" y="64" width="52" height="16" rx="4" fill="#111111" opacity="0.85"/>
      <text x="70" y="75" text-anchor="middle" font-family="Inter, sans-serif" font-weight="900" font-size="8" fill="#FACC15">IPEKERE</text>
    `,
      '0 0 140 120'
    ),
  },

  // ── 6. LAGOS LANDMARKS & CULTURAL EMBLEMS (6) ──────────────────────────────
  {
    id: 'danfo-landmark-eyo',
    name: 'Eyo Masquerade Hat & Staff Emblem',
    keywords: ['eyo', 'lagos', 'masquerade', 'culture', 'heritage', 'eko', 'emblem'],
    svgData: wrapSvg(
      `
      <circle cx="90" cy="60" r="52" fill="#064E3B" stroke="#FACC15" stroke-width="3.5"/>
      <!-- Opambata Staff -->
      <line x1="46" y1="98" x2="134" y2="24" stroke="#FACC15" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Eyo Wide-Brimmed Hat -->
      <ellipse cx="90" cy="64" rx="44" ry="12" fill="#FFFFFF" stroke="#111111" stroke-width="2"/>
      <path d="M62 60 C62 34 118 34 118 60 Z" fill="#FFFFFF" stroke="#111111" stroke-width="2"/>
      <rect x="63" y="51" width="54" height="7" fill="#DC2626"/>
      <text x="90" y="96" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="11" fill="#FACC15" letter-spacing="2">EKO EYO</text>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'danfo-landmark-theatre',
    name: 'National Theatre Lagos Badge',
    keywords: ['national theatre', 'iganmu', 'lagos', 'landmark', 'architecture', 'nigeria'],
    svgData: wrapSvg(
      `
      <rect x="10" y="14" width="160" height="92" rx="14" fill="#0F172A" stroke="#FACC15" stroke-width="3"/>
      <!-- Iconic National Theatre Sloped Roof Profile -->
      <path d="M26 74 L42 42 Q90 26 138 42 L154 74 Z" fill="#FACC15"/>
      <path d="M36 74 V56 H144 V74 Z" fill="#1E293B"/>
      <path d="M48 56 V74 M64 56 V74 M80 56 V74 M96 56 V74 M112 56 V74 M128 56 V74" stroke="#FACC15" stroke-width="2.5"/>
      <text x="90" y="94" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="10" fill="#FFFFFF" letter-spacing="1.8">NATIONAL THEATRE LAGOS</text>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'danfo-landmark-lekki-bridge',
    name: 'Lekki-Ikoyi Link Bridge Emblem',
    keywords: ['lekki', 'ikoyi', 'bridge', 'lagos', 'landmark', 'island', 'water'],
    svgData: wrapSvg(
      `
      <defs>
        <linearGradient id="lb_sky" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0C4A6E"/>
          <stop offset="100%" stop-color="#0284C7"/>
        </linearGradient>
      </defs>
      <rect x="10" y="14" width="160" height="92" rx="14" fill="url(#lb_sky)" stroke="#FACC15" stroke-width="3"/>
      <!-- Sunset Glow -->
      <circle cx="90" cy="68" r="24" fill="#FACC15" opacity="0.35"/>
      <!-- Pylon & Stay Cables -->
      <path d="M84 80 L90 24 L96 80" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"/>
      <path d="M90 32 L34 78 M90 42 L50 78 M90 52 L66 78 M90 32 L146 78 M90 42 L130 78 M90 52 L114 78" stroke="#E0F2FE" stroke-width="1.5"/>
      <!-- Bridge Deck -->
      <rect x="18" y="76" width="144" height="6" fill="#FACC15"/>
      <text x="90" y="96" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="9.5" fill="#FFFFFF" letter-spacing="1.8">LEKKI - IKOYI BRIDGE</text>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'danfo-landmark-3mb',
    name: 'Third Mainland Bridge Gantry Sign',
    keywords: ['third mainland bridge', '3mb', 'lagos', 'highway', 'sign', 'expressway'],
    svgData: wrapSvg(
      `
      <rect x="10" y="20" width="160" height="72" rx="8" fill="#15803D" stroke="#FFFFFF" stroke-width="3.5"/>
      <text x="90" y="45" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="11.5" fill="#FFFFFF" letter-spacing="1">THIRD MAINLAND</text>
      <text x="90" y="62" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="11.5" fill="#FACC15" letter-spacing="1.4">BRIDGE  →  ISLAND</text>
      <text x="90" y="80" text-anchor="middle" font-family="Inter, sans-serif" font-weight="700" font-size="8.5" fill="#DCFCE7" letter-spacing="1.5">OWORONSHOKI  •  ADENIJI</text>
      <rect x="44" y="92" width="8" height="18" fill="#64748B"/>
      <rect x="128" y="92" width="8" height="18" fill="#64748B"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'danfo-stripe-divider',
    name: 'Lagos Danfo Double-Stripe Divider',
    keywords: ['danfo', 'stripes', 'yellow', 'black', 'border', 'divider', 'lagos', 'pattern'],
    svgData: wrapSvg(
      `
      <rect x="6" y="32" width="168" height="56" rx="8" fill="#FFD100" stroke="#111111" stroke-width="3"/>
      <rect x="8" y="48" width="164" height="10" fill="#111111"/>
      <rect x="8" y="64" width="164" height="6" fill="#111111"/>
    `,
      '0 0 180 120'
    ),
  },
  {
    id: 'danfo-naija-shield',
    name: 'Lagos Naija Green-White-Green Shield',
    keywords: ['nigeria', 'naija', 'flag', 'lagos', 'shield', 'emblem', 'green white green'],
    svgData: wrapSvg(
      `
      <path d="M90 12 L144 28 V64 C144 90 116 106 90 112 C64 106 36 90 36 64 V28 Z" fill="#FFFFFF" stroke="#111111" stroke-width="3.5"/>
      <path d="M38 29 L68 20 V102 C50 94 38 80 38 64 Z" fill="#15803D"/>
      <path d="M142 29 L112 20 V102 C130 94 142 80 142 64 Z" fill="#15803D"/>
      <rect x="30" y="50" width="120" height="24" rx="6" fill="#FFD100" stroke="#111111" stroke-width="2.5"/>
      <text x="90" y="66" text-anchor="middle" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="12" fill="#111111" letter-spacing="2">LAGOS • NAIJA</text>
    `,
      '0 0 180 120'
    ),
  },
];

export const DANFO_GRAPHIC_PACK: PremiumGraphicPack = {
  id: 'lagos-danfo-street',
  title: 'Lagos Danfo & Street Culture',
  subtitle: '40 authentic Lagos Danfo vehicles, route boards, Pidgin bubbles, street props & landmarks',
  accentColor: '#FFD100',
  badge: '40 NEW',
  items: DANFO_ASSETS,
};
