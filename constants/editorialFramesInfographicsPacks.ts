import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * 45 bespoke editorial vector assets across 3 high-demand packs:
 * 1. Dark Gothic, Cybersigil & Film Frames (Class 10: Frames, Borders & Overlays)
 * 2. Infographics, Charts & Pitch Callouts (Class 12: Information & Infographics)
 * 3. World Football & Fight Night Matchday Graphics (Class 3: Sports Assets)
 * All SVG def IDs are uniquely prefixed (`gth27_`, `inf27_`, `spt27_`).
 */
export const EDITORIAL_FRAMES_INFOGRAPHICS_PACKS: PremiumGraphicPack[] = [
  {
    id: 'frames-gothic-cybersigil-2027',
    title: 'Dark Gothic, Cybersigil & Film Frames',
    subtitle:
      '15 ornate barbed chrome borders, baroque gothic frames, 35mm film strips, Polaroid mounts, masking tape & light-leak overlays',
    accentColor: '#c084fc',
    badge: 'FRAMES',
    items: [
      {
        id: 'gth27-cybersigil-rect-frame',
        name: 'Cybersigil Chrome Poster Frame',
        keywords: ['frame', 'border', 'gothic', 'cybersigil', 'chrome', 'poster', 'album', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 220">
          <rect x="18" y="18" width="144" height="184" fill="none" stroke="#e2e8f0" stroke-width="3.5"/>
          <path d="M8 38 C16 14 26 8 48 8 M172 38 C164 14 154 8 132 8 M8 182 C16 206 26 212 48 212 M172 182 C164 206 154 212 132 212" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
          <polygon points="90,6 98,18 90,30 82,18" fill="#ffffff"/>
          <polygon points="90,190 98,202 90,214 82,202" fill="#ffffff"/>
          <path d="M6 110 L26 104 L18 110 L26 116 Z M174 110 L154 104 L162 110 L154 116 Z" fill="#c084fc"/>
        </svg>`,
      },
      {
        id: 'gth27-baroque-gold-frame',
        name: 'Baroque Gilded Gothic Arch Frame',
        keywords: ['frame', 'border', 'gothic', 'baroque', 'gold', 'arch', 'editorial', 'luxury'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 210">
          <path d="M22 194 V76 C22 34 52 16 80 12 C108 16 138 34 138 76 V194 Z" fill="none" stroke="#facc15" stroke-width="5" stroke-linejoin="round"/>
          <path d="M32 184 V78 C32 44 56 28 80 24 C104 28 128 44 128 78 V184 Z" fill="none" stroke="#fef08a" stroke-width="1.8" stroke-dasharray="6 4"/>
          <polygon points="80,2 86,12 80,22 74,12" fill="#facc15"/>
          <circle cx="22" cy="194" r="5" fill="#facc15"/>
          <circle cx="138" cy="194" r="5" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'gth27-spiked-crest-border',
        name: 'Spiked Gothic Oval Mirror Frame',
        keywords: ['frame', 'border', 'gothic', 'spiked', 'oval', 'dark', 'album', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200">
          <ellipse cx="80" cy="100" rx="56" ry="74" fill="none" stroke="#f8fafc" stroke-width="4.5"/>
          <ellipse cx="80" cy="100" rx="48" ry="66" fill="none" stroke="#a855f7" stroke-width="2"/>
          <polygon points="80,8 86,26 74,26" fill="#f8fafc"/>
          <polygon points="80,192 86,174 74,174" fill="#f8fafc"/>
          <polygon points="8,100 24,94 24,106" fill="#f8fafc"/>
          <polygon points="152,100 136,94 136,106" fill="#f8fafc"/>
        </svg>`,
      },
      {
        id: 'gth27-film-35mm-strip',
        name: '35mm Analog Film Frame Overlay',
        keywords: ['frame', 'border', 'overlay', 'film', '35mm', 'analog', 'cinema', 'photography'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
          <rect x="6" y="8" width="168" height="124" rx="4" fill="none" stroke="#18181b" stroke-width="12"/>
          <rect x="6" y="8" width="168" height="124" rx="4" fill="none" stroke="#f59e0b" stroke-width="2" opacity="0.6"/>
          <g fill="#fafafa" opacity="0.85">
            <rect x="18" y="4" width="12" height="7" rx="1.5"/><rect x="42" y="4" width="12" height="7" rx="1.5"/>
            <rect x="66" y="4" width="12" height="7" rx="1.5"/><rect x="90" y="4" width="12" height="7" rx="1.5"/>
            <rect x="114" y="4" width="12" height="7" rx="1.5"/><rect x="138" y="4" width="12" height="7" rx="1.5"/>
            <rect x="18" y="129" width="12" height="7" rx="1.5"/><rect x="42" y="129" width="12" height="7" rx="1.5"/>
            <rect x="66" y="129" width="12" height="7" rx="1.5"/><rect x="90" y="129" width="12" height="7" rx="1.5"/>
            <rect x="114" y="129" width="12" height="7" rx="1.5"/><rect x="138" y="129" width="12" height="7" rx="1.5"/>
          </g>
          <text x="160" y="122" text-anchor="end" font-family="monospace" font-weight="700" font-size="8" fill="#f59e0b">KRT 400 • 27A</text>
        </svg>`,
      },
      {
        id: 'gth27-polaroid-mount',
        name: 'Instant Polaroid Photo Mount Frame',
        keywords: ['frame', 'border', 'polaroid', 'instant', 'collage', 'photo', 'scrapbook', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 196">
          <path d="M10 10 H150 V186 H10 Z M22 22 V146 H138 V22 Z" fill="#fafafa" fill-rule="evenodd" stroke="#d4d4d8" stroke-width="2"/>
          <line x1="36" y1="168" x2="124" y2="168" stroke="#a1a1aa" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'gth27-masking-tape-pair',
        name: 'Kraft Masking Tape Corner Strips',
        keywords: ['overlay', 'tape', 'masking', 'collage', 'paper', 'scrapbook', 'craft', 'frame'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
          <polygon points="10,36 74,10 82,30 18,56" fill="#fef3c7" fill-opacity="0.86" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 2"/>
          <polygon points="78,70 144,44 152,64 86,90" fill="#fde68a" fill-opacity="0.84" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 2"/>
        </svg>`,
      },
      {
        id: 'gth27-torn-paper-border',
        name: 'Ripped Kraft Paper Collage Strip',
        keywords: ['overlay', 'paper', 'torn', 'ripped', 'collage', 'border', 'zine', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 64">
          <polygon points="4,16 18,10 34,18 52,8 70,16 88,10 106,18 124,9 142,17 160,10 178,18 196,12 196,52 180,46 162,55 144,48 126,56 108,47 90,54 72,48 54,56 36,46 18,54 4,48" fill="#fef3c7" stroke="#d6d3d1" stroke-width="2" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'gth27-viewfinder-rec-hud',
        name: 'Cinema Camera Viewfinder REC Frame',
        keywords: ['frame', 'overlay', 'camera', 'viewfinder', 'rec', 'cinema', 'video', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 120">
          <g fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round">
            <path d="M12 30 V12 H30"/><path d="M150 12 H168 V30"/>
            <path d="M12 90 V108 H30"/><path d="M150 108 H168 V90"/>
            <line x1="82" y1="60" x2="98" y2="60" stroke-width="2"/><line x1="90" y1="52" x2="90" y2="68" stroke-width="2"/>
          </g>
          <circle cx="28" cy="28" r="5" fill="#ef4444"/>
          <text x="38" y="32" font-family="monospace" font-weight="700" font-size="10" fill="#ffffff">REC 4K</text>
          <text x="156" y="100" text-anchor="end" font-family="monospace" font-weight="700" font-size="9" fill="#cbd5e1">ISO 800  1/125</text>
        </svg>`,
      },
      {
        id: 'gth27-frosted-glass-card',
        name: 'Frosted Liquid-Glass UI Card Frame',
        keywords: ['frame', 'overlay', 'glass', 'glassmorphism', 'card', 'ui', 'editorial', 'modern'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 120">
          <defs>
            <linearGradient id="gth27_gl_bg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.1"/>
            </linearGradient>
            <linearGradient id="gth27_gl_rim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#c084fc" stop-opacity="0.45"/>
            </linearGradient>
          </defs>
          <rect x="10" y="10" width="160" height="100" rx="20" fill="url(#gth27_gl_bg)" stroke="url(#gth27_gl_rim)" stroke-width="3"/>
          <line x1="28" y1="22" x2="88" y2="22" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
        </svg>`,
      },
      {
        id: 'gth27-lens-flare-prism',
        name: 'Anamorphic Optical Lens Flare Overlay',
        keywords: ['overlay', 'lens', 'flare', 'light', 'leak', 'glow', 'cinema', 'sparkle'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
          <defs>
            <radialGradient id="gth27_fl_core" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
              <stop offset="35%" stop-color="#38bdf8" stop-opacity="0.65"/>
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <ellipse cx="100" cy="50" rx="92" ry="6" fill="url(#gth27_fl_core)"/>
          <circle cx="100" cy="50" r="32" fill="url(#gth27_fl_core)"/>
          <circle cx="144" cy="50" r="10" fill="#f472b6" opacity="0.4"/>
          <circle cx="54" cy="50" r="7" fill="#c4f135" opacity="0.4"/>
        </svg>`,
      },
      {
        id: 'gth27-warm-light-leak',
        name: '35mm Warm Amber Light Leak Overlay',
        keywords: ['overlay', 'light', 'leak', 'amber', 'film', 'vintage', 'analog', 'glow'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
          <defs>
            <radialGradient id="gth27_lk_g" cx="25%" cy="50%" r="72%">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.88"/>
              <stop offset="42%" stop-color="#f97316" stop-opacity="0.58"/>
              <stop offset="78%" stop-color="#dc2626" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#dc2626" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="180" height="140" fill="url(#gth27_lk_g)"/>
        </svg>`,
      },
      {
        id: 'gth27-gothic-divider',
        name: 'Ornate Gothic Symmetrical Divider',
        keywords: ['border', 'divider', 'gothic', 'ornate', 'dark', 'editorial', 'cybersigil', 'frame'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50">
          <line x1="12" y1="25" x2="78" y2="25" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
          <line x1="122" y1="25" x2="188" y2="25" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
          <path d="M100 6 L112 25 L100 44 L88 25 Z" fill="#c084fc" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="72" cy="25" r="4" fill="#ffffff"/>
          <circle cx="128" cy="25" r="4" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'gth27-registration-marks',
        name: 'Editorial Print Crop & Registration Frame',
        keywords: ['frame', 'border', 'print', 'crop', 'registration', 'swiss', 'editorial', 'cmyk'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
          <g stroke="#ffffff" stroke-width="2" fill="none">
            <path d="M18 6 V22 M6 18 H22 M162 6 V22 M158 18 H174 M18 134 V118 M6 122 H22 M162 134 V118 M158 122 H174"/>
            <circle cx="90" cy="14" r="6"/><line x1="80" y1="14" x2="100" y2="14"/><line x1="90" y1="4" x2="90" y2="24"/>
          </g>
          <rect x="66" y="124" width="12" height="8" fill="#06b6d4"/>
          <rect x="78" y="124" width="12" height="8" fill="#ec4899"/>
          <rect x="90" y="124" width="12" height="8" fill="#facc15"/>
          <rect x="102" y="124" width="12" height="8" fill="#09090b" stroke="#ffffff" stroke-width="1"/>
        </svg>`,
      },
      {
        id: 'gth27-shadow-window-gobo',
        name: 'Venetian Window Blind Shadow Overlay',
        keywords: ['overlay', 'shadow', 'gobo', 'window', 'sunlight', 'editorial', 'photo', 'aesthetic'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
          <g fill="#09090b" opacity="0.48" transform="skewX(-14)">
            <rect x="18" y="10" width="160" height="16"/>
            <rect x="18" y="38" width="160" height="16"/>
            <rect x="18" y="66" width="160" height="16"/>
            <rect x="18" y="94" width="160" height="16"/>
            <rect x="18" y="122" width="160" height="12"/>
          </g>
        </svg>`,
      },
      {
        id: 'gth27-wax-corner-seal',
        name: 'Crimson Gothic Wax Seal Border Badge',
        keywords: ['frame', 'border', 'gothic', 'wax', 'seal', 'crimson', 'vintage', 'invitation'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M60 10 C78 8 92 20 102 32 C112 46 112 72 100 88 C88 106 66 112 46 106 C24 100 10 82 12 58 C14 34 32 14 60 10 Z" fill="#991b1b" stroke="#fecaca" stroke-width="3"/>
          <circle cx="60" cy="60" r="34" fill="#7f1d1d" stroke="#fca5a5" stroke-width="2.5"/>
          <polygon points="60,36 66,54 84,60 66,66 60,84 54,66 36,60 54,54" fill="#fef08a"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'infographics-data-pitch-2027',
    title: 'Infographics, Charts & Pitch Data',
    subtitle:
      '15 crisp bar/line/donut charts, KPI stat cards, progress rings, timelines, funnel diagrams, maps & data callouts',
    accentColor: '#3b82f6',
    badge: 'INFOGRAPHICS',
    items: [
      {
        id: 'inf27-growth-bar-chart',
        name: '4-Quarter Growth Bar Chart Card',
        keywords: ['infographic', 'chart', 'bar', 'data', 'growth', 'pitch', 'deck', 'business'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 130">
          <rect x="6" y="6" width="168" height="118" rx="14" fill="#0f172a" stroke="#334155" stroke-width="3"/>
          <line x1="22" y1="102" x2="158" y2="102" stroke="#475569" stroke-width="2.5"/>
          <rect x="30" y="72" width="22" height="30" rx="4" fill="#38bdf8"/>
          <rect x="62" y="56" width="22" height="46" rx="4" fill="#6366f1"/>
          <rect x="94" y="40" width="22" height="62" rx="4" fill="#a855f7"/>
          <rect x="126" y="22" width="22" height="80" rx="4" fill="#10b981"/>
          <text x="41" y="116" text-anchor="middle" font-family="monospace" font-size="8" fill="#94a3b8">Q1</text>
          <text x="73" y="116" text-anchor="middle" font-family="monospace" font-size="8" fill="#94a3b8">Q2</text>
          <text x="105" y="116" text-anchor="middle" font-family="monospace" font-size="8" fill="#94a3b8">Q3</text>
          <text x="137" y="116" text-anchor="middle" font-family="monospace" font-size="8" fill="#10b981">Q4</text>
        </svg>`,
      },
      {
        id: 'inf27-trend-area-chart',
        name: 'Upward Revenue Line & Area Chart',
        keywords: ['infographic', 'chart', 'line', 'area', 'trend', 'revenue', 'saas', 'pitch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124">
          <defs>
            <linearGradient id="inf27_area_g" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.55"/>
              <stop offset="100%" stop-color="#10b981" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="168" height="112" rx="14" fill="#09090b" stroke="#27272a" stroke-width="3"/>
          <path d="M22 96 L52 80 L84 84 L118 50 L156 26 V100 H22 Z" fill="url(#inf27_area_g)"/>
          <path d="M22 96 L52 80 L84 84 L118 50 L156 26" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="156" cy="26" r="6" fill="#ffffff" stroke="#10b981" stroke-width="3.5"/>
        </svg>`,
      },
      {
        id: 'inf27-donut-chart',
        name: 'Multi-Segment Donut Breakdown Chart',
        keywords: ['infographic', 'chart', 'donut', 'pie', 'percentage', 'data', 'report', 'deck'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
          <circle cx="70" cy="70" r="46" fill="none" stroke="#1e293b" stroke-width="18"/>
          <circle cx="70" cy="70" r="46" fill="none" stroke="#3b82f6" stroke-width="18" stroke-dasharray="140 290" transform="rotate(-90 70 70)"/>
          <circle cx="70" cy="70" r="46" fill="none" stroke="#10b981" stroke-width="18" stroke-dasharray="80 290" stroke-dashoffset="-145" transform="rotate(-90 70 70)"/>
          <circle cx="70" cy="70" r="46" fill="none" stroke="#f59e0b" stroke-width="18" stroke-dasharray="55 290" stroke-dashoffset="-230" transform="rotate(-90 70 70)"/>
          <text x="70" y="75" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="20" fill="#ffffff">84%</text>
        </svg>`,
      },
      {
        id: 'inf27-kpi-metric-card',
        name: 'Executive KPI Growth Stat Card',
        keywords: ['infographic', 'kpi', 'stat', 'card', 'metric', 'saas', 'pitch', 'callout'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 104">
          <rect x="6" y="6" width="172" height="92" rx="16" fill="#09090b" stroke="#3b82f6" stroke-width="3"/>
          <text x="22" y="30" font-family="monospace" font-weight="700" font-size="10" fill="#94a3b8" letter-spacing="1.5">MONTHLY GROWTH</text>
          <text x="22" y="72" font-family="Arial Black, sans-serif" font-weight="900" font-size="34" fill="#ffffff">+248%</text>
          <rect x="130" y="18" width="36" height="20" rx="10" fill="#10b981" fill-opacity="0.22"/>
          <text x="148" y="32" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#10b981">UP</text>
        </svg>`,
      },
      {
        id: 'inf27-radial-progress',
        name: 'Circular 92% Score Progress Ring',
        keywords: ['infographic', 'progress', 'ring', 'gauge', 'score', 'kpi', 'data', 'metric'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
          <circle cx="65" cy="65" r="50" fill="#09090b" stroke="#1e293b" stroke-width="12"/>
          <circle cx="65" cy="65" r="50" fill="none" stroke="#22d3ee" stroke-width="12" stroke-linecap="round" stroke-dasharray="282 315" transform="rotate(-90 65 65)"/>
          <text x="65" y="72" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="24" fill="#ffffff">92%</text>
        </svg>`,
      },
      {
        id: 'inf27-roadmap-timeline',
        name: '4-Step Horizontal Milestone Timeline',
        keywords: ['infographic', 'timeline', 'roadmap', 'steps', 'process', 'diagram', 'pitch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 72">
          <line x1="24" y1="32" x2="186" y2="32" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
          <line x1="24" y1="32" x2="132" y2="32" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
          <circle cx="24" cy="32" r="11" fill="#38bdf8" stroke="#09090b" stroke-width="3"/><text x="24" y="36" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#09090b">1</text>
          <circle cx="78" cy="32" r="11" fill="#38bdf8" stroke="#09090b" stroke-width="3"/><text x="78" y="36" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#09090b">2</text>
          <circle cx="132" cy="32" r="11" fill="#10b981" stroke="#09090b" stroke-width="3"/><text x="132" y="36" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#09090b">3</text>
          <circle cx="186" cy="32" r="11" fill="#1e293b" stroke="#64748b" stroke-width="3"/><text x="186" y="36" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#94a3b8">4</text>
        </svg>`,
      },
      {
        id: 'inf27-conversion-funnel',
        name: '3-Stage Marketing Conversion Funnel',
        keywords: ['infographic', 'funnel', 'diagram', 'marketing', 'sales', 'conversion', 'pitch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 132">
          <polygon points="14,14 146,14 130,44 30,44" fill="#3b82f6" stroke="#09090b" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="34,50 126,50 110,80 50,80" fill="#8b5cf6" stroke="#09090b" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="54,86 106,86 92,118 68,118" fill="#10b981" stroke="#09090b" stroke-width="3" stroke-linejoin="round"/>
          <text x="80" y="33" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#ffffff">100K REACH</text>
          <text x="80" y="69" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#ffffff">18K LEADS</text>
          <text x="80" y="106" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#09090b">4.2K</text>
        </svg>`,
      },
      {
        id: 'inf27-step-badge-01',
        name: 'Numbered Callout Pill (STEP 01)',
        keywords: ['infographic', 'number', 'step', 'label', 'callout', 'guide', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 156 56">
          <rect x="6" y="8" width="144" height="40" rx="20" fill="#18181b" stroke="#38bdf8" stroke-width="3"/>
          <circle cx="28" cy="28" r="14" fill="#38bdf8"/>
          <text x="28" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="12" fill="#09090b">01</text>
          <text x="92" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="13" fill="#ffffff" letter-spacing="1.5">PHASE ONE</text>
        </svg>`,
      },
      {
        id: 'inf27-measurement-ruler',
        name: 'Technical Dimension Measurement Ruler',
        keywords: ['infographic', 'measurement', 'ruler', 'dimension', 'spec', 'diagram', 'architecture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 56">
          <line x1="14" y1="28" x2="186" y2="28" stroke="#facc15" stroke-width="3"/>
          <line x1="14" y1="12" x2="14" y2="44" stroke="#facc15" stroke-width="3.5"/>
          <line x1="186" y1="12" x2="186" y2="44" stroke="#facc15" stroke-width="3.5"/>
          <g stroke="#facc15" stroke-width="2">
            <line x1="48" y1="20" x2="48" y2="36"/><line x1="82" y1="20" x2="82" y2="36"/>
            <line x1="118" y1="20" x2="118" y2="36"/><line x1="152" y1="20" x2="152" y2="36"/>
          </g>
          <rect x="76" y="16" width="48" height="24" rx="5" fill="#09090b" stroke="#facc15" stroke-width="2"/>
          <text x="100" y="32" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#facc15">100 MM</text>
        </svg>`,
      },
      {
        id: 'inf27-callout-pointer',
        name: 'Product Spec Leader Callout Line',
        keywords: ['infographic', 'callout', 'label', 'pointer', 'annotation', 'product', 'diagram'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 84">
          <circle cx="18" cy="64" r="7" fill="#c4f135" stroke="#09090b" stroke-width="3"/>
          <polyline points="24,58 58,24 166,24" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="64" y="6" width="102" height="24" rx="6" fill="#09090b" stroke="#c4f135" stroke-width="2.5"/>
          <text x="115" y="22" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#c4f135">KEY FEATURE</text>
        </svg>`,
      },
      {
        id: 'inf27-venn-diagram',
        name: '3-Circle Strategy Venn Diagram',
        keywords: ['infographic', 'diagram', 'venn', 'strategy', 'overlap', 'pitch', 'presentation'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 140">
          <circle cx="75" cy="48" r="36" fill="#3b82f6" fill-opacity="0.45" stroke="#93c5fd" stroke-width="3"/>
          <circle cx="50" cy="92" r="36" fill="#ec4899" fill-opacity="0.45" stroke="#f9a8d4" stroke-width="3"/>
          <circle cx="100" cy="92" r="36" fill="#10b981" fill-opacity="0.45" stroke="#6ee7b7" stroke-width="3"/>
          <circle cx="75" cy="76" r="6" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'inf27-comparison-bars',
        name: 'Before vs After Comparison Meter',
        keywords: ['infographic', 'comparison', 'chart', 'bar', 'before', 'after', 'metric', 'saas'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 92">
          <rect x="6" y="6" width="178" height="80" rx="12" fill="#09090b" stroke="#334155" stroke-width="2.5"/>
          <text x="20" y="30" font-family="monospace" font-size="9" fill="#94a3b8">BEFORE</text>
          <rect x="20" y="36" width="54" height="10" rx="5" fill="#64748b"/>
          <text x="20" y="62" font-family="monospace" font-size="9" fill="#10b981">AFTER</text>
          <rect x="20" y="68" width="144" height="10" rx="5" fill="#10b981"/>
        </svg>`,
      },
      {
        id: 'inf27-world-network-map',
        name: 'Global Market Nodes Connectivity Map',
        keywords: ['infographic', 'map', 'global', 'network', 'world', 'expansion', 'pitch', 'data'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 116">
          <rect x="6" y="6" width="178" height="104" rx="14" fill="#0f172a" stroke="#1e293b" stroke-width="3"/>
          <g stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="4 3" fill="none">
            <path d="M36 42 Q84 18 104 62"/>
            <path d="M104 62 Q132 34 156 48"/>
            <path d="M36 42 Q72 86 104 62"/>
          </g>
          <circle cx="36" cy="42" r="7" fill="#38bdf8"/>
          <circle cx="104" cy="62" r="9" fill="#10b981" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="156" cy="48" r="7" fill="#facc15"/>
          <circle cx="64" cy="82" r="5" fill="#a855f7"/>
        </svg>`,
      },
      {
        id: 'inf27-star-rating-card',
        name: '5.0 Verified Rating Social Proof Pill',
        keywords: ['infographic', 'rating', 'stars', 'review', 'socialproof', 'badge', 'callout', 'metric'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 56">
          <rect x="6" y="6" width="172" height="44" rx="22" fill="#09090b" stroke="#facc15" stroke-width="3"/>
          <g fill="#facc15">
            <polygon points="30,18 33,25 40,25 34,29 36,36 30,32 24,36 26,29 20,25 27,25"/>
            <polygon points="54,18 57,25 64,25 58,29 60,36 54,32 48,36 50,29 44,25 51,25"/>
            <polygon points="78,18 81,25 88,25 82,29 84,36 78,32 72,36 74,29 68,25 75,25"/>
            <polygon points="102,18 105,25 112,25 106,29 108,36 102,32 96,36 98,29 92,25 99,25"/>
            <polygon points="126,18 129,25 136,25 130,29 132,36 126,32 120,36 122,29 116,25 123,25"/>
          </g>
          <text x="156" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff">5.0</text>
        </svg>`,
      },
      {
        id: 'inf27-live-data-pill',
        name: 'Verified Live Metric Callout Tag',
        keywords: ['infographic', 'data', 'badge', 'label', 'callout', 'live', 'metric', 'saas'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 52">
          <rect x="6" y="6" width="148" height="40" rx="20" fill="#064e3b" stroke="#10b981" stroke-width="3"/>
          <circle cx="28" cy="26" r="6" fill="#34d399"/>
          <text x="90" y="31" text-anchor="middle" font-family="monospace" font-weight="800" font-size="12" fill="#ecfdf5" letter-spacing="1.2">99.9% UPTIME</text>
        </svg>`,
      },
    ],
  },
  {
    id: 'sports-soccer-fightnight-2027',
    title: 'World Football & Fight Night Graphics',
    subtitle:
      '15 matchday VS badges, soccer crests, pitch diagrams, championship belts, boxing gloves, octagon cages & tournament brackets',
    accentColor: '#ef4444',
    badge: 'MATCHDAY',
    items: [
      {
        id: 'spt27-soccer-ball-crest',
        name: 'World Football Matchday Ball Emblem',
        keywords: ['sports', 'soccer', 'football', 'champions', 'matchday', 'ball', 'crest', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="48" fill="#ffffff" stroke="#09090b" stroke-width="5"/>
          <polygon points="60,36 78,49 71,70 49,70 42,49" fill="#09090b"/>
          <line x1="60" y1="36" x2="60" y2="14" stroke="#09090b" stroke-width="4"/>
          <line x1="78" y1="49" x2="100" y2="42" stroke="#09090b" stroke-width="4"/>
          <line x1="71" y1="70" x2="86" y2="94" stroke="#09090b" stroke-width="4"/>
          <line x1="49" y1="70" x2="34" y2="94" stroke="#09090b" stroke-width="4"/>
          <line x1="42" y1="49" x2="20" y2="42" stroke="#09090b" stroke-width="4"/>
        </svg>`,
      },
      {
        id: 'spt27-champions-shield',
        name: 'Champions Club Heraldic Shield Crest',
        keywords: ['sports', 'soccer', 'football', 'shield', 'crest', 'champions', 'club', 'emblem'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 144">
          <path d="M20 18 H110 V76 C110 108 65 132 65 132 C65 132 20 108 20 76 Z" fill="#1e3a8a" stroke="#facc15" stroke-width="5.5" stroke-linejoin="round"/>
          <path d="M65 20 V126" stroke="#facc15" stroke-width="3" opacity="0.5"/>
          <polygon points="65,42 71,58 88,58 74,68 79,84 65,74 51,84 56,68 42,58 59,58" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'spt27-soccer-pitch-tactical',
        name: 'Tactical Football Pitch Lineup Board',
        keywords: ['sports', 'soccer', 'football', 'pitch', 'lineup', 'tactics', 'matchday', 'diagram'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124">
          <rect x="8" y="8" width="164" height="108" rx="8" fill="#15803d" stroke="#ffffff" stroke-width="4"/>
          <line x1="90" y1="8" x2="90" y2="116" stroke="#ffffff" stroke-width="3"/>
          <circle cx="90" cy="62" r="18" fill="none" stroke="#ffffff" stroke-width="3"/>
          <circle cx="90" cy="62" r="3" fill="#ffffff"/>
          <rect x="8" y="34" width="26" height="56" fill="none" stroke="#ffffff" stroke-width="3"/>
          <rect x="146" y="34" width="26" height="56" fill="none" stroke="#ffffff" stroke-width="3"/>
        </svg>`,
      },
      {
        id: 'spt27-matchday-vs-bolt',
        name: 'High-Impact Matchday VS Lightning Emblem',
        keywords: ['sports', 'vs', 'versus', 'matchday', 'fight', 'boxing', 'ufc', 'soccer', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 130">
          <polygon points="78,8 34,70 66,70 54,122 108,58 74,58" fill="#facc15" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <text x="68" y="76" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="34" fill="#ffffff" stroke="#09090b" stroke-width="5" paint-order="stroke fill">VS</text>
        </svg>`,
      },
      {
        id: 'spt27-championship-belt',
        name: 'Gold Undisputed Fight Championship Belt',
        keywords: ['sports', 'boxing', 'ufc', 'mma', 'fight', 'belt', 'champion', 'gold', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 92">
          <path d="M10 30 H190 V62 H10 Z" fill="#18181b" stroke="#facc15" stroke-width="4"/>
          <ellipse cx="100" cy="46" rx="38" ry="34" fill="#facc15" stroke="#09090b" stroke-width="4.5"/>
          <ellipse cx="44" cy="46" rx="16" ry="20" fill="#eab308" stroke="#09090b" stroke-width="3.5"/>
          <ellipse cx="156" cy="46" rx="16" ry="20" fill="#eab308" stroke="#09090b" stroke-width="3.5"/>
          <polygon points="100,24 106,40 122,40 109,50 114,66 100,56 86,66 91,50 78,40 94,40" fill="#09090b"/>
        </svg>`,
      },
      {
        id: 'spt27-boxing-gloves-crossed',
        name: 'Crossed Crimson Fight-Night Gloves',
        keywords: ['sports', 'boxing', 'fight', 'gloves', 'mma', 'ufc', 'knockout', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 120">
          <g transform="rotate(-22 52 58)">
            <rect x="26" y="24" width="48" height="52" rx="22" fill="#dc2626" stroke="#09090b" stroke-width="4"/>
            <rect x="34" y="72" width="32" height="20" rx="4" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          </g>
          <g transform="rotate(22 98 58)">
            <rect x="76" y="24" width="48" height="52" rx="22" fill="#ef4444" stroke="#09090b" stroke-width="4"/>
            <rect x="84" y="72" width="32" height="20" rx="4" fill="#ffffff" stroke="#09090b" stroke-width="3.5"/>
          </g>
        </svg>`,
      },
      {
        id: 'spt27-octagon-cage-badge',
        name: 'MMA Fight Night Octagon Frame',
        keywords: ['sports', 'mma', 'ufc', 'fight', 'octagon', 'cage', 'badge', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
          <polygon points="44,10 96,10 130,44 130,96 96,130 44,130 10,96 10,44" fill="#09090b" stroke="#dc2626" stroke-width="5.5" stroke-linejoin="round"/>
          <polygon points="48,22 92,22 118,48 118,92 92,118 48,118 22,92 22,48" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="6 4"/>
          <text x="70" y="66" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="16" fill="#ffffff" letter-spacing="1.5">MAIN</text>
          <text x="70" y="88" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="16" fill="#ef4444" letter-spacing="1.5">EVENT</text>
        </svg>`,
      },
      {
        id: 'spt27-golden-boot-award',
        name: 'Golden Cleat Top-Scorer Award',
        keywords: ['sports', 'soccer', 'football', 'boot', 'cleat', 'gold', 'award', 'scorer'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
          <path d="M22 68 V34 L50 28 L72 48 L128 54 C138 56 144 64 142 74 H22 Z" fill="#facc15" stroke="#09090b" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M30 74 V84 M56 74 V84 M96 74 V84 M126 74 V84" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
          <path d="M54 50 L86 60" stroke="#09090b" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'spt27-champions-cup',
        name: 'Silver European Champions Cup Trophy',
        keywords: ['sports', 'soccer', 'football', 'trophy', 'cup', 'champions', 'silver', 'award'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 144">
          <path d="M36 22 H94 L84 82 C82 94 74 100 65 100 C56 100 48 94 46 82 Z" fill="#e2e8f0" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
          <path d="M36 30 C16 30 14 66 42 70 M94 30 C114 30 116 66 88 70" fill="none" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round"/>
          <rect x="54" y="100" width="22" height="16" fill="#94a3b8" stroke="#09090b" stroke-width="3"/>
          <rect x="36" y="116" width="58" height="16" rx="4" fill="#18181b" stroke="#facc15" stroke-width="3.5"/>
        </svg>`,
      },
      {
        id: 'spt27-tournament-bracket',
        name: 'Playoff Tournament Bracket Diagram',
        keywords: ['sports', 'tournament', 'bracket', 'playoffs', 'finals', 'esports', 'diagram'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 120">
          <g fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 24 H54 V46 H16 M54 35 H86 V60"/>
            <path d="M16 74 H54 V96 H16 M54 85 H86 V60"/>
            <path d="M174 24 H136 V46 H174 M136 35 H104 V60"/>
            <path d="M174 74 H136 V96 H174 M136 85 H104 V60"/>
          </g>
          <rect x="78" y="48" width="34" height="24" rx="6" fill="#facc15" stroke="#09090b" stroke-width="3"/>
          <text x="95" y="64" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#09090b">FINAL</text>
        </svg>`,
      },
      {
        id: 'spt27-scoreboard-ticker',
        name: 'Broadcast Matchday Scoreboard Bar',
        keywords: ['sports', 'scoreboard', 'matchday', 'soccer', 'broadcast', 'score', 'ticker'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 56">
          <rect x="6" y="8" width="188" height="40" rx="8" fill="#09090b" stroke="#ffffff" stroke-width="3"/>
          <rect x="76" y="8" width="48" height="40" fill="#dc2626"/>
          <text x="41" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff">HOME</text>
          <text x="100" y="34" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="17" fill="#ffffff">2 - 1</text>
          <text x="159" y="33" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="14" fill="#ffffff">AWAY</text>
        </svg>`,
      },
      {
        id: 'spt27-red-yellow-cards',
        name: 'Referee Yellow & Red Match Cards',
        keywords: ['sports', 'soccer', 'football', 'referee', 'card', 'yellow', 'red', 'matchday'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 124">
          <rect x="22" y="20" width="52" height="76" rx="6" transform="rotate(-12 48 58)" fill="#facc15" stroke="#09090b" stroke-width="4"/>
          <rect x="46" y="24" width="52" height="76" rx="6" transform="rotate(10 72 62)" fill="#dc2626" stroke="#09090b" stroke-width="4"/>
        </svg>`,
      },
      {
        id: 'spt27-ko-burst-stamp',
        name: 'Fight Night KNOCKOUT Stamp Badge',
        keywords: ['sports', 'boxing', 'ufc', 'mma', 'ko', 'knockout', 'fight', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
          <polygon points="70,6 88,24 118,14 114,42 136,56 112,70 116,94 86,82 70,96 54,82 24,94 28,70 4,56 26,42 22,14 52,24" fill="#dc2626" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <text x="70" y="61" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="28" fill="#fef08a" letter-spacing="2">K.O.</text>
        </svg>`,
      },
      {
        id: 'spt27-jersey-number-10',
        name: 'Playmaker Matchday #10 Jersey Badge',
        keywords: ['sports', 'soccer', 'football', 'jersey', 'kit', 'number', '10', 'matchday'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 132">
          <path d="M36 16 H94 L120 38 L104 58 L92 48 V116 H38 V48 L26 58 L10 38 Z" fill="#10b981" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <path d="M50 16 Q65 30 80 16" fill="none" stroke="#ffffff" stroke-width="4"/>
          <text x="65" y="84" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="34" fill="#ffffff">10</text>
        </svg>`,
      },
      {
        id: 'spt27-stadium-floodlights',
        name: 'Night-Game Stadium Floodlight Tower',
        keywords: ['sports', 'stadium', 'floodlights', 'night', 'matchday', 'soccer', 'football', 'arena'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 136">
          <rect x="26" y="16" width="78" height="40" rx="6" fill="#1e293b" stroke="#e2e8f0" stroke-width="4"/>
          <g fill="#fef08a">
            <circle cx="42" cy="28" r="5"/><circle cx="65" cy="28" r="5"/><circle cx="88" cy="28" r="5"/>
            <circle cx="42" cy="44" r="5"/><circle cx="65" cy="44" r="5"/><circle cx="88" cy="44" r="5"/>
          </g>
          <path d="M56 56 L46 124 M74 56 L84 124 M50 86 H80 M48 106 H82" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },
];
