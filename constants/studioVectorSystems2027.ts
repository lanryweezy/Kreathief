import type { PremiumGraphicPack } from './coreVectorGraphicPacks';

/**
 * 5 Non-NB3 Scalable Studio Vector & Procedural Asset Systems (60 Assets Total):
 * 1. Mesh Aura & Editorial Gradient Backdrops (12)
 * 2. Swiss Editorial Grids, Crop Marks & Typography Rules (12)
 * 3. Tactile Paper, Fabric, Halftone & Risograph Textures (12)
 * 4. Commercial Promo Stamps, Seals & Trust Badges (12)
 * 5. UI Mockup Chrome, Social Cards & SaaS Wireframes (12)
 *
 * 100% pure vector SVG / procedural filters — infinite print scalability, zero raster bloat.
 */

function meshAuraSvg(
  uid: string,
  base: string,
  blobs: Array<{ cx: string; cy: string; r: string; color: string; opacity?: number }>,
  addGrain = true
): string {
  const grads = blobs
    .map(
      (b, idx) =>
        `<radialGradient id="${uid}_b${idx}" cx="${b.cx}" cy="${b.cy}" r="${b.r}"><stop offset="0%" stop-color="${b.color}" stop-opacity="${b.opacity ?? 0.9}"/><stop offset="55%" stop-color="${b.color}" stop-opacity="${((b.opacity ?? 0.9) * 0.35).toFixed(2)}"/><stop offset="100%" stop-color="${b.color}" stop-opacity="0"/></radialGradient>`
    )
    .join('');
  const rects = blobs.map((_, idx) => `<rect width="400" height="400" fill="url(#${uid}_b${idx})"/>`).join('');
  const grainDef = addGrain
    ? `<filter id="${uid}_gr"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`
    : '';
  const grainRect = addGrain
    ? `<rect width="400" height="400" filter="url(#${uid}_gr)" opacity="0.11" style="mix-blend-mode:overlay"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs>${grads}${grainDef}</defs><rect width="400" height="400" fill="${base}"/>${rects}${grainRect}</svg>`;
}

export const STUDIO_VECTOR_SYSTEMS_2027_PACKS: PremiumGraphicPack[] = [
  // =========================================================================
  // 1. MESH AURA & EDITORIAL GRADIENT BACKDROPS (12)
  // =========================================================================
  {
    id: 'mesh-aura-gradients-2027',
    title: 'Mesh Aura & Editorial Gradients',
    subtitle: '12 infinite-resolution multi-stop mesh & grain backdrops for posters, ads & slides',
    accentColor: '#A855F7',
    badge: 'MESH',
    items: [
      {
        id: 'mesh-aurora-27',
        name: 'AURORA Mesh Backdrop',
        keywords: ['gradient', 'mesh', 'aura', 'background', 'backdrop', 'aurora', 'teal', 'violet', 'editorial'],
        svgData: meshAuraSvg('ma_aur', '#05070A', [
          { cx: '20%', cy: '25%', r: '65%', color: '#002147', opacity: 0.95 },
          { cx: '78%', cy: '30%', r: '58%', color: '#40E0D0', opacity: 0.85 },
          { cx: '32%', cy: '80%', r: '62%', color: '#FF51BE', opacity: 0.78 },
          { cx: '80%', cy: '82%', r: '55%', color: '#4B0082', opacity: 0.9 },
        ]),
      },
      {
        id: 'mesh-magma-27',
        name: 'MAGMA Ember Aura',
        keywords: ['gradient', 'mesh', 'aura', 'background', 'magma', 'fire', 'crimson', 'orange', 'poster'],
        svgData: meshAuraSvg('ma_mag', '#140814', [
          { cx: '28%', cy: '72%', r: '72%', color: '#FD1A3A', opacity: 0.92 },
          { cx: '76%', cy: '28%', r: '64%', color: '#F88405', opacity: 0.88 },
          { cx: '52%', cy: '52%', r: '45%', color: '#FFF3B0', opacity: 0.35 },
        ]),
      },
      {
        id: 'mesh-giger-27',
        name: 'GIGER Obsidian Mist',
        keywords: ['gradient', 'mesh', 'dark', 'obsidian', 'minimal', 'slate', 'monochrome', 'luxury', 'background'],
        svgData: meshAuraSvg('ma_gig', '#0A0B0C', [
          { cx: '25%', cy: '25%', r: '65%', color: '#2D3831', opacity: 0.9 },
          { cx: '78%', cy: '65%', r: '68%', color: '#4A5150', opacity: 0.75 },
          { cx: '48%', cy: '45%', r: '48%', color: '#BCC2C1', opacity: 0.25 },
        ]),
      },
      {
        id: 'mesh-corv-27',
        name: 'CORV Velvet Crimson',
        keywords: ['gradient', 'mesh', 'crimson', 'red', 'coral', 'fashion', 'editorial', 'background'],
        svgData: meshAuraSvg('ma_cor', '#7F1D1D', [
          { cx: '22%', cy: '20%', r: '70%', color: '#ED351C', opacity: 0.92 },
          { cx: '80%', cy: '78%', r: '66%', color: '#FFB2A7', opacity: 0.82 },
          { cx: '65%', cy: '25%', r: '52%', color: '#B52512', opacity: 0.85 },
        ]),
      },
      {
        id: 'mesh-plasma-27',
        name: 'PLASMA Cobalt Pulse',
        keywords: ['gradient', 'mesh', 'blue', 'cobalt', 'saas', 'fintech', 'tech', 'background'],
        svgData: meshAuraSvg('ma_pla', '#0B1739', [
          { cx: '25%', cy: '30%', r: '68%', color: '#234BB3', opacity: 0.95 },
          { cx: '78%', cy: '24%', r: '60%', color: '#5078E0', opacity: 0.88 },
          { cx: '62%', cy: '80%', r: '58%', color: '#A1B7EE', opacity: 0.72 },
        ]),
      },
      {
        id: 'mesh-kinmino-27',
        name: 'KINMINO Sunset Prism',
        keywords: ['gradient', 'mesh', 'sunset', 'warm', 'purple', 'gold', 'y2k', 'vibrant', 'background'],
        svgData: meshAuraSvg('ma_kin', '#140514', [
          { cx: '22%', cy: '22%', r: '65%', color: '#8A3BD2', opacity: 0.9 },
          { cx: '80%', cy: '35%', r: '62%', color: '#FBAE60', opacity: 0.86 },
          { cx: '52%', cy: '82%', r: '62%', color: '#196F8F', opacity: 0.85 },
          { cx: '18%', cy: '75%', r: '45%', color: '#D1FB04', opacity: 0.45 },
        ]),
      },
      {
        id: 'mesh-solaris-27',
        name: 'SOLARIS 24K Amber Glow',
        keywords: ['gradient', 'mesh', 'gold', 'amber', 'luxury', 'skincare', 'beauty', 'warm', 'background'],
        svgData: meshAuraSvg('ma_sol', '#0E0A08', [
          { cx: '50%', cy: '45%', r: '64%', color: '#D97706', opacity: 0.88 },
          { cx: '78%', cy: '25%', r: '52%', color: '#FDE68A', opacity: 0.55 },
          { cx: '22%', cy: '78%', r: '60%', color: '#78350F', opacity: 0.9 },
        ]),
      },
      {
        id: 'mesh-lagos-nights-27',
        name: 'LAGOS NIGHTS Violet Gold',
        keywords: ['gradient', 'mesh', 'lagos', 'afrobeats', 'nightlife', 'club', 'violet', 'gold', 'background'],
        svgData: meshAuraSvg('ma_lag', '#090B1E', [
          { cx: '24%', cy: '28%', r: '66%', color: '#7C3AED', opacity: 0.92 },
          { cx: '78%', cy: '72%', r: '66%', color: '#F59E0B', opacity: 0.86 },
          { cx: '68%', cy: '22%', r: '48%', color: '#EC4899', opacity: 0.55 },
        ]),
      },
      {
        id: 'mesh-sage-linen-27',
        name: 'SAGE LINEN Minimalist',
        keywords: ['gradient', 'mesh', 'sage', 'green', 'cream', 'cafe', 'minimal', 'organic', 'background'],
        svgData: meshAuraSvg('ma_sag', '#EFECE3', [
          { cx: '22%', cy: '24%', r: '70%', color: '#D8E2D0', opacity: 0.95 },
          { cx: '78%', cy: '76%', r: '65%', color: '#C5B89E', opacity: 0.72 },
          { cx: '75%', cy: '22%', r: '52%', color: '#FAF8F2', opacity: 0.9 },
        ]),
      },
      {
        id: 'mesh-acid-brutal-27',
        name: 'ACID CHARTREUSE Brutalist',
        keywords: ['gradient', 'mesh', 'acid', 'lime', 'neon', 'streetwear', 'rave', 'brutalist', 'background'],
        svgData: meshAuraSvg('ma_acd', '#09090B', [
          { cx: '30%', cy: '32%', r: '64%', color: '#C8FF00', opacity: 0.85 },
          { cx: '78%', cy: '74%', r: '60%', color: '#10B981', opacity: 0.7 },
          { cx: '75%', cy: '22%', r: '48%', color: '#27272A', opacity: 0.9 },
        ]),
      },
      {
        id: 'mesh-pearl-opal-27',
        name: 'PEARL OPAL Iridescent',
        keywords: ['gradient', 'mesh', 'pastel', 'opal', 'holographic', 'y2k', 'iridescent', 'light', 'background'],
        svgData: meshAuraSvg('ma_opl', '#F8FAFC', [
          { cx: '24%', cy: '26%', r: '66%', color: '#A5F3FC', opacity: 0.88 },
          { cx: '78%', cy: '30%', r: '62%', color: '#F5D0FE', opacity: 0.88 },
          { cx: '50%', cy: '82%', r: '62%', color: '#FDE68A', opacity: 0.78 },
        ]),
      },
      {
        id: 'mesh-espresso-velvet-27',
        name: 'ESPRESSO VELVET Editorial',
        keywords: ['gradient', 'mesh', 'espresso', 'brown', 'mocha', 'coffee', 'fashion', 'luxury', 'background'],
        svgData: meshAuraSvg('ma_esp', '#1A110D', [
          { cx: '30%', cy: '28%', r: '68%', color: '#5C3A28', opacity: 0.9 },
          { cx: '76%', cy: '74%', r: '62%', color: '#9A6B4C', opacity: 0.75 },
          { cx: '65%', cy: '26%', r: '45%', color: '#D6B89C', opacity: 0.35 },
        ]),
      },
    ],
  },

  // =========================================================================
  // 2. SWISS EDITORIAL GRIDS, CROP MARKS & TYPOGRAPHY RULES (12)
  // =========================================================================
  {
    id: 'swiss-editorial-grids-2027',
    title: 'Swiss Grids, Crop Marks & Rules',
    subtitle: '12 technical print marks, layout grids, dividers & editorial framing vectors',
    accentColor: '#E4E4E7',
    badge: 'GRID',
    items: [
      {
        id: 'sg-swiss-4col-grid',
        name: '4-Column Swiss Poster Grid',
        keywords: ['grid', 'swiss', 'layout', 'columns', 'editorial', 'poster', 'guide', 'wireframe'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
          <g fill="none" stroke="#E4E4E7" stroke-width="1" opacity="0.65">
            <rect x="20" y="20" width="360" height="460"/>
            <line x1="110" y1="20" x2="110" y2="480"/>
            <line x1="200" y1="20" x2="200" y2="480"/>
            <line x1="290" y1="20" x2="290" y2="480"/>
            <line x1="20" y1="112" x2="380" y2="112"/>
            <line x1="20" y1="204" x2="380" y2="204"/>
            <line x1="20" y1="296" x2="380" y2="296"/>
            <line x1="20" y1="388" x2="380" y2="388"/>
          </g>
        </svg>`,
      },
      {
        id: 'sg-cmyk-crop-marks',
        name: 'CMYK Print Crop & Registration Marks',
        keywords: ['crop', 'marks', 'cmyk', 'print', 'registration', 'editorial', 'poster', 'frame', 'border'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
          <g stroke="#FAFAFA" stroke-width="1.5" fill="none">
            <path d="M24 44 V24 H44 M356 24 H376 V44 M24 356 V376 H44 M356 376 H376 V356"/>
            <circle cx="200" cy="24" r="7"/><line x1="188" y1="24" x2="212" y2="24"/><line x1="200" y1="12" x2="200" y2="36"/>
            <circle cx="200" cy="376" r="7"/><line x1="188" y1="376" x2="212" y2="376"/><line x1="200" y1="364" x2="200" y2="388"/>
          </g>
          <g transform="translate(152 346)">
            <rect x="0" y="0" width="20" height="10" fill="#06B6D4"/>
            <rect x="24" y="0" width="20" height="10" fill="#EC4899"/>
            <rect x="48" y="0" width="20" height="10" fill="#FACC15"/>
            <rect x="72" y="0" width="20" height="10" fill="#18181B" stroke="#71717A" stroke-width="0.8"/>
          </g>
        </svg>`,
      },
      {
        id: 'sg-corner-brackets',
        name: 'Architectural Viewfinder Brackets',
        keywords: ['brackets', 'viewfinder', 'camera', 'frame', 'corners', 'hud', 'cyber', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
          <g fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="square">
            <path d="M24 72 V24 H72 M328 24 H376 V72 M24 328 V376 H72 M328 376 H376 V328"/>
            <line x1="190" y1="200" x2="210" y2="200" stroke-width="2" opacity="0.65"/>
            <line x1="200" y1="190" x2="200" y2="210" stroke-width="2" opacity="0.65"/>
          </g>
        </svg>`,
      },
      {
        id: 'sg-film-sprocket-frame',
        name: '35mm Film Strip Sprocket Frame',
        keywords: ['film', '35mm', 'sprocket', 'cinema', 'vintage', 'analog', 'frame', 'border', 'photo'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
          <path fill="#111113" fill-rule="evenodd" d="M0 0 H400 V300 H0 Z M48 28 H352 V272 H48 Z"/>
          <g fill="#E4E4E7" opacity="0.85">
            <rect x="14" y="18" width="20" height="14" rx="3"/><rect x="14" y="54" width="20" height="14" rx="3"/>
            <rect x="14" y="90" width="20" height="14" rx="3"/><rect x="14" y="126" width="20" height="14" rx="3"/>
            <rect x="14" y="162" width="20" height="14" rx="3"/><rect x="14" y="198" width="20" height="14" rx="3"/>
            <rect x="14" y="234" width="20" height="14" rx="3"/><rect x="14" y="270" width="20" height="14" rx="3"/>
            <rect x="366" y="18" width="20" height="14" rx="3"/><rect x="366" y="54" width="20" height="14" rx="3"/>
            <rect x="366" y="90" width="20" height="14" rx="3"/><rect x="366" y="126" width="20" height="14" rx="3"/>
            <rect x="366" y="162" width="20" height="14" rx="3"/><rect x="366" y="198" width="20" height="14" rx="3"/>
            <rect x="366" y="234" width="20" height="14" rx="3"/><rect x="366" y="270" width="20" height="14" rx="3"/>
          </g>
        </svg>`,
      },
      {
        id: 'sg-isometric-floor-grid',
        name: 'Retro Perspective Horizon Grid',
        keywords: ['perspective', 'grid', 'horizon', 'y2k', 'synthwave', 'cyber', 'floor', 'wireframe'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220">
          <g stroke="#38BDF8" stroke-width="1.2" fill="none" opacity="0.85">
            <line x1="0" y1="20" x2="400" y2="20"/><line x1="0" y1="42" x2="400" y2="42"/>
            <line x1="0" y1="70" x2="400" y2="70"/><line x1="0" y1="108" x2="400" y2="108"/>
            <line x1="0" y1="158" x2="400" y2="158"/><line x1="0" y1="215" x2="400" y2="215"/>
            <line x1="200" y1="20" x2="200" y2="215"/>
            <line x1="170" y1="20" x2="110" y2="215"/><line x1="230" y1="20" x2="290" y2="215"/>
            <line x1="140" y1="20" x2="15" y2="215"/><line x1="260" y1="20" x2="385" y2="215"/>
            <line x1="110" y1="20" x2="-80" y2="215"/><line x1="290" y1="20" x2="480" y2="215"/>
          </g>
        </svg>`,
      },
      {
        id: 'sg-masthead-double-rule',
        name: 'Editorial Magazine Masthead Rule',
        keywords: ['divider', 'line', 'rule', 'editorial', 'magazine', 'newspaper', 'header', 'typography'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 48">
          <line x1="8" y1="14" x2="392" y2="14" stroke="#FAFAFA" stroke-width="4"/>
          <line x1="8" y1="24" x2="392" y2="24" stroke="#FAFAFA" stroke-width="1"/>
          <polygon points="200,29 206,36 200,43 194,36" fill="#FAFAFA"/>
          <line x1="8" y1="36" x2="184" y2="36" stroke="#FAFAFA" stroke-width="1" opacity="0.5"/>
          <line x1="216" y1="36" x2="392" y2="36" stroke="#FAFAFA" stroke-width="1" opacity="0.5"/>
        </svg>`,
      },
      {
        id: 'sg-tech-barcode-block',
        name: 'Streetwear Spec Barcode Block',
        keywords: ['barcode', 'streetwear', 'label', 'spec', 'tag', 'packaging', 'industrial', '450gsm'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 110">
          <rect x="4" y="4" width="312" height="102" rx="6" fill="none" stroke="#FAFAFA" stroke-width="2"/>
          <g fill="#FAFAFA">
            <rect x="20" y="18" width="5" height="54"/><rect x="30" y="18" width="2" height="54"/>
            <rect x="37" y="18" width="7" height="54"/><rect x="49" y="18" width="3" height="54"/>
            <rect x="57" y="18" width="2" height="54"/><rect x="65" y="18" width="8" height="54"/>
            <rect x="78" y="18" width="4" height="54"/><rect x="88" y="18" width="2" height="54"/>
            <rect x="95" y="18" width="6" height="54"/><rect x="108" y="18" width="3" height="54"/>
            <rect x="116" y="18" width="7" height="54"/><rect x="128" y="18" width="2" height="54"/>
            <rect x="135" y="18" width="5" height="54"/><rect x="146" y="18" width="8" height="54"/>
            <rect x="160" y="18" width="3" height="54"/><rect x="169" y="18" width="6" height="54"/>
            <rect x="181" y="18" width="2" height="54"/><rect x="189" y="18" width="5" height="54"/>
          </g>
          <text x="210" y="34" fill="#FAFAFA" font-family="monospace" font-size="11" font-weight="700">ED. 2027</text>
          <text x="210" y="52" fill="#A1A1AA" font-family="monospace" font-size="10">450GSM</text>
          <text x="210" y="70" fill="#FAFAFA" font-family="monospace" font-size="10">LAGOS-01</text>
          <text x="20" y="92" fill="#A1A1AA" font-family="monospace" font-size="10" letter-spacing="4">0 81375 02933 7</text>
        </svg>`,
      },
      {
        id: 'sg-radial-compass-reticle',
        name: 'Radial Coordinate Compass Ring',
        keywords: ['compass', 'radial', 'reticle', 'target', 'circle', 'cyber', 'minimal', 'diagram'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
          <g fill="none" stroke="#E4E4E7" stroke-width="1.4">
            <circle cx="120" cy="120" r="102" stroke-dasharray="4 6"/>
            <circle cx="120" cy="120" r="72"/>
            <circle cx="120" cy="120" r="18"/>
            <line x1="120" y1="8" x2="120" y2="232"/><line x1="8" y1="120" x2="232" y2="120"/>
            <line x1="48" y1="48" x2="192" y2="192" opacity="0.4"/><line x1="192" y1="48" x2="48" y2="192" opacity="0.4"/>
          </g>
        </svg>`,
      },
      {
        id: 'sg-brutalist-hazard-band',
        name: 'Brutalist Diagonal Caution Stripe',
        keywords: ['hazard', 'stripe', 'caution', 'brutalist', 'streetwear', 'industrial', 'divider', 'band'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 48">
          <defs>
            <pattern id="sg_hz" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="14" height="28" fill="#FACC15"/>
              <rect x="14" width="14" height="28" fill="#09090B"/>
            </pattern>
          </defs>
          <rect x="0" y="4" width="400" height="40" fill="url(#sg_hz)" stroke="#09090B" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'sg-bento-4cell-wire',
        name: 'Modular Bento 4-Cell Grid Frame',
        keywords: ['bento', 'grid', 'collage', 'layout', 'cards', 'saas', 'presentation', 'ui'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320">
          <g fill="rgba(255,255,255,0.04)" stroke="#FAFAFA" stroke-width="2">
            <rect x="12" y="12" width="236" height="176" rx="18"/>
            <rect x="260" y="12" width="128" height="176" rx="18"/>
            <rect x="12" y="200" width="144" height="108" rx="18"/>
            <rect x="168" y="200" width="220" height="108" rx="18"/>
          </g>
        </svg>`,
      },
      {
        id: 'sg-dot-matrix-grid',
        name: 'Swiss Micro-Dot Matrix Grid',
        keywords: ['dots', 'matrix', 'grid', 'swiss', 'minimal', 'pattern', 'background', 'halftone'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <pattern id="sg_dm" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="10" cy="10" r="2" fill="#E4E4E7" opacity="0.7"/>
            </pattern>
          </defs>
          <rect width="320" height="320" fill="url(#sg_dm)"/>
        </svg>`,
      },
      {
        id: 'sg-golden-spiral-guide',
        name: 'Golden Ratio Editorial Frame',
        keywords: ['golden', 'ratio', 'spiral', 'fibonacci', 'grid', 'composition', 'editorial', 'art'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 248">
          <g fill="none" stroke="#F59E0B" stroke-width="1.6" opacity="0.85">
            <rect x="4" y="4" width="392" height="240"/>
            <line x1="246" y1="4" x2="246" y2="244"/>
            <line x1="246" y1="154" x2="396" y2="154"/>
            <line x1="302" y1="154" x2="302" y2="244"/>
            <path d="M4 244 A240 240 0 0 1 246 4 A150 150 0 0 1 396 154 A90 90 0 0 1 302 244 A56 56 0 0 1 246 188" stroke-width="2.4"/>
          </g>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 3. TACTILE PAPER, FABRIC, HALFTONE & RISOGRAPH TEXTURES (12)
  // =========================================================================
  {
    id: 'tactile-textures-2027',
    title: 'Tactile Paper, Halftone & Craft Textures',
    subtitle: '12 scalable film grain, halftone, torn paper, tape, Ankara weave & retro CRT overlays',
    accentColor: '#F59E0B',
    badge: 'TEXTURE',
    items: [
      {
        id: 'tx-film-grain-overlay',
        name: '35mm Fine Film Grain Overlay',
        keywords: ['grain', 'film', 'noise', 'analog', 'texture', 'overlay', 'vintage', 'photography'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs><filter id="tx_fg"><feTurbulence type="fractalNoise" baseFrequency="0.92" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs>
          <rect width="320" height="320" fill="#808080" filter="url(#tx_fg)" opacity="0.55"/>
        </svg>`,
      },
      {
        id: 'tx-halftone-dot-fade',
        name: 'Newspaper Halftone Dot Fade',
        keywords: ['halftone', 'dots', 'risograph', 'print', 'comic', 'retro', 'texture', 'pattern'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <pattern id="tx_ht" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="8" cy="8" r="5" fill="#FAFAFA"/>
            </pattern>
            <linearGradient id="tx_htm" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#000000"/>
            </linearGradient>
            <mask id="tx_m"><rect width="320" height="320" fill="url(#tx_htm)"/></mask>
          </defs>
          <rect width="320" height="320" fill="url(#tx_ht)" mask="url(#tx_m)"/>
        </svg>`,
      },
      {
        id: 'tx-torn-paper-strip',
        name: 'Ripped Paper Collage Strip',
        keywords: ['paper', 'torn', 'ripped', 'collage', 'scrapbook', 'zine', 'craft', 'texture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 120">
          <path d="M0 18 L18 12 L34 20 L52 10 L74 18 L96 11 L118 20 L142 9 L164 17 L188 12 L212 20 L236 10 L258 19 L284 11 L308 18 L332 9 L356 18 L378 12 L400 16 V104 L382 110 L358 100 L334 109 L310 101 L286 111 L262 102 L238 110 L214 100 L190 109 L166 102 L140 111 L116 101 L92 109 L68 100 L44 109 L22 102 L0 108 Z" fill="#F5F0E4"/>
        </svg>`,
      },
      {
        id: 'tx-masking-tape-piece',
        name: 'Translucent Masking Tape Strip',
        keywords: ['tape', 'scotch', 'masking', 'collage', 'scrapbook', 'polaroid', 'craft', 'sticker'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 90">
          <g transform="rotate(-6 140 45)">
            <path d="M16 18 L24 26 L18 36 L25 46 L17 56 L23 68 H258 L252 58 L260 48 L253 38 L261 28 L254 18 Z" fill="#F3E8C8" opacity="0.72" stroke="#D6C79E" stroke-width="1"/>
          </g>
        </svg>`,
      },
      {
        id: 'tx-lace-doily-frame',
        name: 'Vintage Lace Doily Scrapbook Frame',
        keywords: ['lace', 'doily', 'scrapbook', 'coquette', 'vintage', 'border', 'frame', 'craft'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280">
          <rect x="26" y="26" width="188" height="228" rx="18" fill="none" stroke="#FAF5EE" stroke-width="12" stroke-dasharray="2 14" stroke-linecap="round"/>
          <rect x="34" y="34" width="172" height="212" rx="12" fill="none" stroke="#FAF5EE" stroke-width="3"/>
          <rect x="44" y="44" width="152" height="192" rx="6" fill="none" stroke="#FAF5EE" stroke-width="1.2" stroke-dasharray="4 4"/>
        </svg>`,
      },
      {
        id: 'tx-checkerboard-racing',
        name: 'Brutalist Checkerboard Pattern',
        keywords: ['checkerboard', 'checkered', 'racing', 'streetwear', 'ska', 'y2k', 'pattern', 'texture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <pattern id="tx_chk" width="40" height="40" patternUnits="userSpaceOnUse">
              <rect width="20" height="20" fill="#FAFAFA"/><rect x="20" y="20" width="20" height="20" fill="#FAFAFA"/>
              <rect x="20" width="20" height="20" fill="#111113"/><rect y="20" width="20" height="20" fill="#111113"/>
            </pattern>
          </defs>
          <rect width="320" height="320" fill="url(#tx_chk)"/>
        </svg>`,
      },
      {
        id: 'tx-ankara-adire-weave',
        name: 'Ankara & Adire Geometric Weave',
        keywords: ['ankara', 'adire', 'africa', 'african', 'lagos', 'pattern', 'fabric', 'textile', 'heritage'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <pattern id="tx_ank" width="64" height="64" patternUnits="userSpaceOnUse">
              <rect width="64" height="64" fill="#1E3A8A"/>
              <polygon points="32,4 60,32 32,60 4,32" fill="none" stroke="#F59E0B" stroke-width="3"/>
              <polygon points="32,16 48,32 32,48 16,32" fill="#DC2626"/>
              <circle cx="32" cy="32" r="5" fill="#FEF3C7"/>
              <circle cx="0" cy="0" r="4" fill="#FEF3C7"/><circle cx="64" cy="0" r="4" fill="#FEF3C7"/>
              <circle cx="0" cy="64" r="4" fill="#FEF3C7"/><circle cx="64" cy="64" r="4" fill="#FEF3C7"/>
            </pattern>
          </defs>
          <rect width="320" height="320" fill="url(#tx_ank)"/>
        </svg>`,
      },
      {
        id: 'tx-warm-linen-weave',
        name: 'Warm Cotton Rag Linen Weave',
        keywords: ['linen', 'cotton', 'paper', 'fabric', 'minimal', 'editorial', 'cream', 'texture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <pattern id="tx_lin" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#EFECE3"/>
              <line x1="0" y1="6" x2="12" y2="6" stroke="#D6CEBC" stroke-width="1"/>
              <line x1="6" y1="0" x2="6" y2="12" stroke="#E2DAC8" stroke-width="1"/>
            </pattern>
          </defs>
          <rect width="320" height="320" fill="url(#tx_lin)"/>
        </svg>`,
      },
      {
        id: 'tx-crt-scanlines',
        name: 'Retro CRT Monitor Scanlines',
        keywords: ['crt', 'scanlines', 'retro', 'vhs', 'tv', 'cyber', 'y2k', 'overlay', 'texture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <pattern id="tx_crt" width="8" height="6" patternUnits="userSpaceOnUse">
              <rect width="8" height="2" fill="#000000" opacity="0.45"/>
            </pattern>
          </defs>
          <rect width="320" height="320" fill="url(#tx_crt)"/>
        </svg>`,
      },
      {
        id: 'tx-diagonal-stripes-retro',
        name: 'Editorial Pinstripe Diagonal',
        keywords: ['pinstripe', 'stripes', 'diagonal', 'fashion', 'editorial', 'pattern', 'texture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <pattern id="tx_str" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <line x1="0" y1="0" x2="0" y2="18" stroke="#E4E4E7" stroke-width="2" opacity="0.5"/>
            </pattern>
          </defs>
          <rect width="320" height="320" fill="url(#tx_str)"/>
        </svg>`,
      },
      {
        id: 'tx-terrazzo-speckle',
        name: 'Italian Terrazzo Stone Pattern',
        keywords: ['terrazzo', 'stone', 'interior', 'speckle', 'pattern', 'minimal', 'texture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <rect width="320" height="320" fill="#F4EFE6"/>
          <g>
            <polygon points="35,40 58,32 64,56 42,64" fill="#C85A28"/>
            <polygon points="120,25 148,42 132,62 110,48" fill="#143628"/>
            <polygon points="220,38 252,30 264,58 230,68" fill="#D4A373"/>
            <polygon points="75,130 104,118 112,148 82,155" fill="#27272A"/>
            <polygon points="180,120 206,136 192,162 166,144" fill="#C85A28"/>
            <polygon points="265,140 294,132 302,160 274,168" fill="#143628"/>
            <polygon points="40,235 72,222 80,252 48,264" fill="#D4A373"/>
            <polygon points="150,245 182,230 192,262 158,274" fill="#27272A"/>
            <polygon points="245,235 278,225 288,258 256,268" fill="#C85A28"/>
          </g>
        </svg>`,
      },
      {
        id: 'tx-brushed-metal-sheen',
        name: 'Brushed Anodized Metal Sheen',
        keywords: ['metal', 'brushed', 'chrome', 'aluminum', 'industrial', 'texture', 'silver'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
          <defs>
            <linearGradient id="tx_bm" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#3F3F46"/><stop offset="30%" stop-color="#D4D4D8"/>
              <stop offset="55%" stop-color="#52525B"/><stop offset="80%" stop-color="#E4E4E7"/><stop offset="100%" stop-color="#27272A"/>
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#tx_bm)"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 4. COMMERCIAL PROMO STAMPS, SEALS, PRICE TAGS & TRUST BADGES (12)
  // =========================================================================
  {
    id: 'commercial-promo-seals-2027',
    title: 'Promo Seals, Price Tags & Trust Stamps',
    subtitle: '12 high-converting e-commerce starbursts, drop stamps, review pills & callout arrows',
    accentColor: '#F43F5E',
    badge: 'PROMO',
    items: [
      {
        id: 'ps-flash-starburst-24',
        name: '24-Point Flash Sale Starburst',
        keywords: ['sale', 'promo', 'starburst', 'badge', 'discount', 'flash', 'offer', 'ecommerce'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
          <polygon fill="#FACC15" stroke="#09090B" stroke-width="3" points="100,6 112,24 132,12 138,33 161,28 160,50 183,53 175,74 195,85 181,102 195,119 175,130 183,151 160,154 161,176 138,171 132,192 112,180 100,198 88,180 68,192 62,171 39,176 40,154 17,151 25,130 5,119 19,102 5,85 25,74 17,53 40,50 39,28 62,33 68,12 88,24"/>
          <text x="100" y="96" text-anchor="middle" fill="#09090B" font-family="sans-serif" font-size="24" font-weight="900">FLASH</text>
          <text x="100" y="122" text-anchor="middle" fill="#09090B" font-family="sans-serif" font-size="24" font-weight="900">SALE</text>
        </svg>`,
      },
      {
        id: 'ps-limited-450gsm-seal',
        name: 'Circular Limited Drop 450GSM Seal',
        keywords: ['450gsm', 'streetwear', 'seal', 'stamp', 'limited', 'drop', 'badge', 'merch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#C8FF00" stroke-width="4"/>
          <circle cx="100" cy="100" r="76" fill="none" stroke="#C8FF00" stroke-width="1.5" stroke-dasharray="4 4"/>
          <text x="100" y="88" text-anchor="middle" fill="#C8FF00" font-family="sans-serif" font-size="14" font-weight="800" letter-spacing="3">LIMITED DROP</text>
          <text x="100" y="118" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="26" font-weight="900">450GSM</text>
          <text x="100" y="140" text-anchor="middle" fill="#C8FF00" font-family="monospace" font-size="10" letter-spacing="2">HEAVYWEIGHT</text>
        </svg>`,
      },
      {
        id: 'ps-5star-review-pill',
        name: '5-Star Verified Review Pill',
        keywords: ['review', 'stars', 'trust', 'social-proof', 'rating', 'ecommerce', 'badge', 'ad'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 64">
          <rect x="2" y="2" width="276" height="60" rx="30" fill="#111113" stroke="#F59E0B" stroke-width="2"/>
          <text x="26" y="40" fill="#FACC15" font-family="sans-serif" font-size="22" letter-spacing="2">★★★★★</text>
          <text x="156" y="38" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="800">VERIFIED</text>
        </svg>`,
      },
      {
        id: 'ps-300dpi-print-stamp',
        name: '300 DPI Print-Ready Quality Stamp',
        keywords: ['print', '300dpi', 'cmyk', 'stamp', 'badge', 'seal', 'verified', 'studio'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 90">
          <g transform="rotate(-5 110 45)">
            <rect x="8" y="8" width="204" height="74" rx="10" fill="none" stroke="#10B981" stroke-width="4"/>
            <rect x="15" y="15" width="190" height="60" rx="6" fill="none" stroke="#10B981" stroke-width="1.5"/>
            <text x="110" y="45" text-anchor="middle" fill="#10B981" font-family="sans-serif" font-size="20" font-weight="900" letter-spacing="2">300 DPI READY</text>
            <text x="110" y="64" text-anchor="middle" fill="#10B981" font-family="monospace" font-size="10" letter-spacing="3">CMYK • VECTOR SAFE</text>
          </g>
        </svg>`,
      },
      {
        id: 'ps-new-arrival-ribbon',
        name: 'Curved New Arrival Ribbon Banner',
        keywords: ['ribbon', 'banner', 'new', 'arrival', 'badge', 'promo', 'ecommerce', 'fashion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 84">
          <polygon points="10,20 42,20 34,64 10,64 22,42" fill="#BE123C"/>
          <polygon points="290,20 258,20 266,64 290,64 278,42" fill="#BE123C"/>
          <rect x="34" y="12" width="232" height="52" rx="6" fill="#F43F5E"/>
          <text x="150" y="45" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="20" font-weight="900" letter-spacing="3">NEW ARRIVAL</text>
        </svg>`,
      },
      {
        id: 'ps-swiss-price-tag',
        name: 'Minimalist Swiss Price Hang-Tag',
        keywords: ['price', 'tag', 'hangtag', 'discount', 'ecommerce', 'retail', 'shop', 'fashion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 110">
          <path d="M18 12 H208 L248 55 L208 98 H18 A10 10 0 0 1 8 88 V22 A10 10 0 0 1 18 12 Z" fill="#FAFAFA" stroke="#111113" stroke-width="3"/>
          <circle cx="212" cy="55" r="8" fill="#111113"/>
          <text x="32" y="45" fill="#52525B" font-family="monospace" font-size="11" font-weight="700" letter-spacing="2">DROP PRICE</text>
          <text x="32" y="80" fill="#111113" font-family="sans-serif" font-size="30" font-weight="900">SPECIAL</text>
        </svg>`,
      },
      {
        id: 'ps-botanical-clean-seal',
        name: 'Clean Organic Skincare Botanical Seal',
        keywords: ['organic', 'natural', 'clean', 'skincare', 'beauty', 'vegan', 'seal', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="88" fill="#143628" stroke="#D97706" stroke-width="3"/>
          <circle cx="100" cy="100" r="76" fill="none" stroke="#D97706" stroke-width="1"/>
          <path d="M100 54 C118 68 118 96 100 114 C82 96 82 68 100 54 Z" fill="#FDE68A"/>
          <line x1="100" y1="68" x2="100" y2="114" stroke="#143628" stroke-width="2"/>
          <text x="100" y="142" text-anchor="middle" fill="#FAF5EE" font-family="sans-serif" font-size="13" font-weight="800" letter-spacing="3">100% CLEAN</text>
          <text x="100" y="158" text-anchor="middle" fill="#FCD34D" font-family="monospace" font-size="9" letter-spacing="2">BOTANICAL</text>
        </svg>`,
      },
      {
        id: 'ps-vip-concert-stub',
        name: 'VIP All-Access Event Ticket Stub',
        keywords: ['ticket', 'vip', 'pass', 'concert', 'party', 'event', 'festival', 'lagos', 'club'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120">
          <path d="M12 10 H308 V42 A18 18 0 0 0 308 78 V110 H12 V78 A18 18 0 0 0 12 42 Z" fill="#111113" stroke="#FACC15" stroke-width="3"/>
          <line x1="224" y1="14" x2="224" y2="106" stroke="#FACC15" stroke-width="2" stroke-dasharray="6 6"/>
          <text x="36" y="48" fill="#FACC15" font-family="monospace" font-size="11" letter-spacing="3">ALL ACCESS PASS</text>
          <text x="36" y="86" fill="#FFFFFF" font-family="sans-serif" font-size="32" font-weight="900">VIP ENTRY</text>
          <text x="266" y="66" text-anchor="middle" fill="#FACC15" font-family="monospace" font-size="14" font-weight="900">001</text>
        </svg>`,
      },
      {
        id: 'ps-handdrawn-circle-highlight',
        name: 'Hand-Drawn Marker Highlight Circle',
        keywords: ['circle', 'highlight', 'marker', 'doodle', 'hand-drawn', 'callout', 'ad', 'price'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 120">
          <path d="M36 30 C92 10 218 10 256 44 C278 66 248 104 160 108 C72 112 12 90 18 56 C24 28 84 18 144 20" fill="none" stroke="#EF4444" stroke-width="6" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'ps-curved-callout-arrow',
        name: 'Editorial Curved Callout Arrow',
        keywords: ['arrow', 'pointer', 'callout', 'curved', 'hand-drawn', 'ad', 'ugc', 'direction'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140">
          <path d="M22 116 C38 42 104 22 174 52" fill="none" stroke="#FAFAFA" stroke-width="6" stroke-linecap="round"/>
          <path d="M150 28 L178 54 L142 68" fill="none" stroke="#FAFAFA" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'ps-express-delivery-pill',
        name: 'Same-Day Express Delivery Pill',
        keywords: ['delivery', 'shipping', 'express', 'fast', 'ecommerce', 'badge', 'pill', 'shop'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 290 60">
          <rect x="2" y="2" width="286" height="56" rx="28" fill="#065F46" stroke="#34D399" stroke-width="2"/>
          <polygon points="36,16 24,33 34,33 30,45 46,27 36,27" fill="#6EE7B7"/>
          <text x="58" y="36" fill="#FFFFFF" font-family="sans-serif" font-size="15" font-weight="800" letter-spacing="1.5">SAME-DAY DELIVERY</text>
        </svg>`,
      },
      {
        id: 'ps-authentic-wax-crest',
        name: '100% Original Certified Crest',
        keywords: ['authentic', 'original', 'certified', 'guarantee', 'crest', 'trust', 'seal', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="84" fill="#991B1B" stroke="#FDE68A" stroke-width="4"/>
          <circle cx="100" cy="100" r="70" fill="none" stroke="#FDE68A" stroke-width="1.5"/>
          <path d="M74 102 L92 120 L130 78" fill="none" stroke="#FDE68A" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
          <text x="100" y="150" text-anchor="middle" fill="#FEF3C7" font-family="sans-serif" font-size="11" font-weight="800" letter-spacing="3">CERTIFIED</text>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 5. UI MOCKUP CHROME, SOCIAL CARDS & SAAS WIREFRAMES (12)
  // =========================================================================
  {
    id: 'ui-social-frames-2027',
    title: 'UI Chrome, Social Cards & SaaS Wireframes',
    subtitle: '12 crisp browser frames, chat bubbles, music bars, KPI cards & notification banners',
    accentColor: '#38BDF8',
    badge: 'UI KIT',
    items: [
      {
        id: 'ui-macos-browser-chrome',
        name: 'macOS Dark Browser Window Frame',
        keywords: ['browser', 'window', 'macos', 'saas', 'ui', 'mockup', 'frame', 'website', 'software'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260">
          <rect x="4" y="4" width="392" height="252" rx="14" fill="#111116" stroke="#3F3F46" stroke-width="2"/>
          <path d="M4 38 H396" stroke="#27272A" stroke-width="1.5"/>
          <circle cx="24" cy="21" r="5" fill="#EF4444"/><circle cx="42" cy="21" r="5" fill="#F59E0B"/><circle cx="60" cy="21" r="5" fill="#22C55E"/>
          <rect x="115" y="12" width="170" height="18" rx="9" fill="#1F1F26"/>
          <text x="200" y="24" text-anchor="middle" fill="#A1A1AA" font-family="monospace" font-size="9">kreathief.com</text>
        </svg>`,
      },
      {
        id: 'ui-imessage-chat-stack',
        name: 'Viral Chat Message Bubble Stack',
        keywords: ['chat', 'message', 'sms', 'imessage', 'whatsapp', 'bubble', 'ugc', 'social', 'ad'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 160">
          <rect x="12" y="14" width="210" height="52" rx="22" fill="#27272A"/>
          <text x="32" y="45" fill="#FAFAFA" font-family="sans-serif" font-size="14" font-weight="600">Where did you get this?</text>
          <rect x="96" y="84" width="232" height="56" rx="22" fill="#0EA5E9"/>
          <text x="118" y="117" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="700">Dropped today — link in bio!</text>
        </svg>`,
      },
      {
        id: 'ui-now-playing-bar',
        name: 'Music Now-Playing Glass Player',
        keywords: ['music', 'player', 'spotify', 'audio', 'song', 'album', 'ui', 'widget', 'glass'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 100">
          <rect x="4" y="4" width="332" height="92" rx="18" fill="#111116" stroke="#3F3F46" stroke-width="1.5"/>
          <rect x="18" y="18" width="64" height="64" rx="10" fill="#E11D48"/>
          <text x="98" y="42" fill="#FFFFFF" font-family="sans-serif" font-size="15" font-weight="800">MIDNIGHT IN LAGOS</text>
          <text x="98" y="60" fill="#A1A1AA" font-family="sans-serif" font-size="11">Studio Session • 2027</text>
          <rect x="98" y="72" width="160" height="4" rx="2" fill="#27272A"/>
          <rect x="98" y="72" width="102" height="4" rx="2" fill="#FAFAFA"/>
          <circle cx="298" cy="50" r="18" fill="#FAFAFA"/>
          <polygon points="294,42 306,50 294,58" fill="#09090B"/>
        </svg>`,
      },
      {
        id: 'ui-kpi-sparkline-card',
        name: 'Growth KPI Metric Sparkline Card',
        keywords: ['kpi', 'chart', 'graph', 'metric', 'analytics', 'growth', 'saas', 'business', 'card'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 150">
          <rect x="4" y="4" width="272" height="142" rx="18" fill="#0D1117" stroke="#22C55E" stroke-width="1.5"/>
          <text x="24" y="34" fill="#A1A1AA" font-family="sans-serif" font-size="11" font-weight="700" letter-spacing="1.5">CONVERSIONS</text>
          <text x="24" y="72" fill="#FFFFFF" font-family="sans-serif" font-size="32" font-weight="900">+248%</text>
          <path d="M24 122 L76 112 L124 116 L176 90 L218 82 L254 48" fill="none" stroke="#22C55E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="254" cy="48" r="5" fill="#22C55E"/>
        </svg>`,
      },
      {
        id: 'ui-notification-toast',
        name: 'iOS Lock-Screen Notification Card',
        keywords: ['notification', 'alert', 'toast', 'ios', 'phone', 'popup', 'social', 'viral', 'ad'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 88">
          <rect x="4" y="4" width="332" height="80" rx="20" fill="#18181B" stroke="#3F3F46" stroke-width="1.5"/>
          <rect x="18" y="20" width="48" height="48" rx="12" fill="#F59E0B"/>
          <text x="78" y="38" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="800">Order Confirmed</text>
          <text x="292" y="36" fill="#71717A" font-family="sans-serif" font-size="11">now</text>
          <text x="78" y="58" fill="#D4D4D8" font-family="sans-serif" font-size="12">Your limited drop is on the way.</text>
        </svg>`,
      },
      {
        id: 'ui-tweet-quote-frame',
        name: 'Social Post Quote Card Frame',
        keywords: ['tweet', 'social', 'post', 'quote', 'testimonial', 'card', 'x', 'twitter', 'ui'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 180">
          <rect x="4" y="4" width="352" height="172" rx="18" fill="#09090B" stroke="#27272A" stroke-width="2"/>
          <circle cx="38" cy="38" r="18" fill="#38BDF8"/>
          <text x="68" y="35" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="800">Founder Name</text>
          <text x="68" y="52" fill="#71717A" font-family="sans-serif" font-size="11">@handle</text>
          <rect x="22" y="76" width="310" height="10" rx="5" fill="#27272A"/>
          <rect x="22" y="98" width="268" height="10" rx="5" fill="#27272A"/>
          <rect x="22" y="120" width="200" height="10" rx="5" fill="#27272A"/>
        </svg>`,
      },
      {
        id: 'ui-countdown-timer-pill',
        name: 'Live Drop Countdown Timer Bar',
        keywords: ['countdown', 'timer', 'clock', 'urgency', 'sale', 'launch', 'drop', 'ui', 'promo'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 76">
          <rect x="4" y="4" width="312" height="68" rx="16" fill="#09090B" stroke="#F43F5E" stroke-width="2"/>
          <g fill="#18181B" stroke="#3F3F46">
            <rect x="22" y="14" width="60" height="48" rx="10"/><rect x="96" y="14" width="60" height="48" rx="10"/>
            <rect x="170" y="14" width="60" height="48" rx="10"/><rect x="244" y="14" width="54" height="48" rx="10"/>
          </g>
          <text x="52" y="44" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-size="20" font-weight="900">02d</text>
          <text x="126" y="44" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-size="20" font-weight="900">14h</text>
          <text x="200" y="44" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-size="20" font-weight="900">39m</text>
          <text x="271" y="44" text-anchor="middle" fill="#F43F5E" font-family="monospace" font-size="20" font-weight="900">12s</text>
        </svg>`,
      },
      {
        id: 'ui-before-after-divider',
        name: 'Before / After Split Comparison Slider',
        keywords: ['before', 'after', 'comparison', 'split', 'slider', 'skincare', 'ad', 'ui'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
          <line x1="160" y1="8" x2="160" y2="192" stroke="#FFFFFF" stroke-width="3"/>
          <circle cx="160" cy="100" r="20" fill="#FFFFFF"/>
          <path d="M153 93 L146 100 L153 107 M167 93 L174 100 L167 107" fill="none" stroke="#09090B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="20" y="16" width="84" height="28" rx="14" fill="#18181B" stroke="#52525B"/>
          <text x="62" y="34" text-anchor="middle" fill="#FAFAFA" font-family="sans-serif" font-size="11" font-weight="800">BEFORE</text>
          <rect x="216" y="16" width="84" height="28" rx="14" fill="#FAFAFA"/>
          <text x="258" y="34" text-anchor="middle" fill="#09090B" font-family="sans-serif" font-size="11" font-weight="800">AFTER</text>
        </svg>`,
      },
      {
        id: 'ui-cursor-tooltip-badge',
        name: 'Agent Cursor & Callout Pill',
        keywords: ['cursor', 'pointer', 'agent', 'ai', 'tooltip', 'click', 'ui', 'saas'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80">
          <polygon points="18,12 18,52 30,42 40,60 48,55 38,37 52,35" fill="#FAFAFA" stroke="#09090B" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="58" y="30" width="166" height="36" rx="18" fill="#6366F1"/>
          <text x="141" y="53" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="13" font-weight="800">Editable Layer</text>
        </svg>`,
      },
      {
        id: 'ui-iphone-frame-chrome',
        name: 'Sleek Smartphone Mockup Outline',
        keywords: ['phone', 'iphone', 'mobile', 'device', 'mockup', 'frame', 'ui', 'app', 'story'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 420">
          <rect x="10" y="10" width="200" height="400" rx="34" fill="none" stroke="#E4E4E7" stroke-width="6"/>
          <rect x="74" y="24" width="72" height="16" rx="8" fill="#E4E4E7"/>
          <rect x="72" y="392" width="76" height="5" rx="2.5" fill="#71717A"/>
        </svg>`,
      },
      {
        id: 'ui-glass-card-panel',
        name: 'Frosted Glassmorphism Card Surface',
        keywords: ['glass', 'glassmorphism', 'frosted', 'card', 'panel', 'overlay', 'ui', 'modern'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
          <defs>
            <linearGradient id="ui_gl" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.06"/>
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="308" height="188" rx="24" fill="url(#ui_gl)" stroke="#FFFFFF" stroke-opacity="0.4" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'ui-instagram-card-frame',
        name: 'Social Feed Post Frame Overlay',
        keywords: ['instagram', 'social', 'feed', 'post', 'card', 'frame', 'ui', 'mockup'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360">
          <rect x="4" y="4" width="292" height="352" rx="18" fill="none" stroke="#E4E4E7" stroke-width="2.5"/>
          <circle cx="30" cy="30" r="12" fill="#E4E4E7"/>
          <rect x="50" y="24" width="96" height="10" rx="5" fill="#E4E4E7" opacity="0.8"/>
          <line x1="4" y1="54" x2="296" y2="54" stroke="#E4E4E7" stroke-width="1.2" opacity="0.45"/>
          <line x1="4" y1="306" x2="296" y2="306" stroke="#E4E4E7" stroke-width="1.2" opacity="0.45"/>
          <circle cx="30" cy="330" r="9" fill="none" stroke="#E4E4E7" stroke-width="2"/>
          <circle cx="62" cy="330" r="9" fill="none" stroke="#E4E4E7" stroke-width="2"/>
          <circle cx="94" cy="330" r="9" fill="none" stroke="#E4E4E7" stroke-width="2"/>
        </svg>`,
      },
    ],
  },
];
