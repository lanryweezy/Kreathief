/**
 * SVG Vector Texture Overlay Engine
 * Resolution-independent procedural textures codified for agency-grade graphic design.
 */

import { TextureOverlayConfig } from '../types';

export type TextureStudioCategory =
  | 'all'
  | 'paper'
  | 'backgrounds'
  | 'gradient'
  | 'abstract'
  | 'grain'
  | 'light-leak'
  | 'halftone'
  | 'smudge'
  | 'liquid';

export const TEXTURE_STUDIO_CATEGORIES: Array<{ id: TextureStudioCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'paper', label: 'Paper' },
  { id: 'backgrounds', label: 'Backgrounds' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'abstract', label: 'Abstract' },
  { id: 'grain', label: 'Grain' },
  { id: 'light-leak', label: 'Light Leak' },
  { id: 'halftone', label: 'Halftone' },
  { id: 'smudge', label: 'Smudge' },
  { id: 'liquid', label: 'Liquid' },
];

export interface TextureDefinition {
  id: string;
  name: string;
  category: TextureOverlayConfig['category'];
  icon: string;
  description: string;
  defaultBlendMode: 'overlay' | 'multiply' | 'screen' | 'soft-light' | 'hard-light';
  defaultOpacity: number;
  generateSvgUri: () => string;
}

export function normalizeTextureCategory(cat: TextureOverlayConfig['category']): Exclude<TextureStudioCategory, 'all'> {
  switch (cat) {
    case 'paper':
    case 'backgrounds':
    case 'gradient':
    case 'abstract':
    case 'grain':
    case 'light-leak':
    case 'halftone':
    case 'smudge':
    case 'liquid':
      return cat;
    case 'grunge':
      return 'smudge';
    case 'film':
      return 'grain';
    case 'holographic':
    case 'foil':
      return 'gradient';
    case 'fabric':
    case 'microgrid':
    default:
      return 'backgrounds';
  }
}

/**
 * Helper to turn SVG markup into a clean, URL-encoded data URI
 */
function svgToDataUri(svg: string): string {
  const cleaned = svg
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return `data:image/svg+xml;utf8,${encodeURIComponent(cleaned)}`;
}

export const TEXTURE_DEFINITIONS: Record<string, TextureDefinition> = {
  // 1. Vintage Paper Grain & Kraft
  paperGrain: {
    id: 'paperGrain',
    name: 'Vintage Paper Grain',
    category: 'paper',
    icon: 'PAPER',
    description: 'Organic pulp fibers and tooth for vintage editorial and posters',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
          <filter id="paperNoise" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="4" stitchTiles="stitch" result="noise" />
            <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0.85 0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#paperNoise)" opacity="0.9" />
        </svg>
      `),
  },

  // 2. Risograph Halftone Dot Screen
  risoHalftone: {
    id: 'risoHalftone',
    name: 'Risograph Halftone',
    category: 'halftone',
    icon: 'RISO',
    description: 'Classic 45° offset halftone dot matrix from Japanese stencil printmakers',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.3,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
          <pattern id="halftonePattern" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx="2" cy="2" r="2.2" fill="#111827" />
            <circle cx="8" cy="8" r="1.4" fill="#111827" />
            <circle cx="2" cy="8" r="0.8" fill="#374151" />
            <circle cx="8" cy="2" r="0.8" fill="#374151" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#halftonePattern)" />
        </svg>
      `),
  },

  // 3. Distressed Grunge & Scratches
  grungeScratches: {
    id: 'grungeScratches',
    name: 'Grunge Scratches',
    category: 'grunge',
    icon: 'GRUNGE',
    description: 'Tactile vinyl scuffs, street distressing, and weathered scratches',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.4,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <filter id="grungeFilter">
            <feTurbulence type="fractalNoise" baseFrequency="0.04 0.95" numOctaves="3" result="streaks" />
            <feDisplacementMap in="SourceGraphic" in2="streaks" scale="30" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <g filter="url(#grungeFilter)" stroke="#000000" opacity="0.75" stroke-linecap="round">
            <line x1="20" y1="30" x2="380" y2="40" stroke-width="1.8" />
            <line x1="60" y1="120" x2="340" y2="135" stroke-width="2.4" />
            <line x1="10" y1="220" x2="390" y2="215" stroke-width="1.2" />
            <line x1="40" y1="310" x2="360" y2="330" stroke-width="2.2" />
            <line x1="100" y1="70" x2="280" y2="85" stroke-width="3" />
          </g>
        </svg>
      `),
  },

  // 4. Subtle 35mm Analog Film Grain
  filmGrain: {
    id: 'filmGrain',
    name: '35mm Film Grain',
    category: 'film',
    icon: '35MM',
    description: 'Crisp cinematic silver-halide grain for depth and atmospheric warmth',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.28,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="250" height="250" viewBox="0 0 250 250">
          <filter id="filmNoise">
            <feTurbulence type="turbulence" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="1.4" />
              <feFuncG type="linear" slope="1.4" />
              <feFuncB type="linear" slope="1.4" />
            </feComponentTransfer>
          </filter>
          <rect width="100%" height="100%" filter="url(#filmNoise)" />
        </svg>
      `),
  },

  // 5. Holographic Foil & Iridescent Waves
  holographicFoil: {
    id: 'holographicFoil',
    name: 'Holographic Foil',
    category: 'holographic',
    icon: 'HOLO',
    description: 'Specular iridescent color wave sheen for Y2K, cybercore, and packaging',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <linearGradient id="holoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ff0080" stop-opacity="0.8"/>
              <stop offset="25%" stop-color="#7928ca" stop-opacity="0.8"/>
              <stop offset="50%" stop-color="#0070f3" stop-opacity="0.8"/>
              <stop offset="75%" stop-color="#00dfd8" stop-opacity="0.8"/>
              <stop offset="100%" stop-color="#ff4d4d" stop-opacity="0.8"/>
            </linearGradient>
            <filter id="holoWave">
              <feTurbulence type="fractalNoise" baseFrequency="0.02 0.05" numOctaves="2" result="wave" />
              <feDisplacementMap in="SourceGraphic" in2="wave" scale="40" />
            </filter>
          </defs>
          <rect width="100%" height="100%" fill="url(#holoGrad)" filter="url(#holoWave)" />
        </svg>
      `),
  },

  // 6. Woven Canvas & Fabric Texture
  canvasWeave: {
    id: 'canvasWeave',
    name: 'Canvas & Fabric Weave',
    category: 'fabric',
    icon: 'WEAVE',
    description: 'Fine crosshatch warp and weft fibers for tactile physical artboards',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.25,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">
          <pattern id="weave" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M0,0 L10,10 M10,0 L0,10" stroke="#4b5563" stroke-width="0.8" stroke-opacity="0.6" />
            <rect x="1" y="1" width="3" height="3" fill="#9ca3af" opacity="0.3" />
            <rect x="6" y="6" width="3" height="3" fill="#9ca3af" opacity="0.3" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#weave)" />
        </svg>
      `),
  },

  // 7. Blueprint Microgrid & Coordinates
  blueprintGrid: {
    id: 'blueprintGrid',
    name: 'Blueprint Microgrid',
    category: 'microgrid',
    icon: 'GRID',
    description: 'Technical draftsman millimeter grid lines with coordinate crosshairs',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.3,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
          <pattern id="microgrid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#94a3b8" stroke-width="0.75" stroke-opacity="0.4" />
            <circle cx="20" cy="20" r="1" fill="#38bdf8" opacity="0.7" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#microgrid)" />
        </svg>
      `),
  },

  // 8. Acid Psychedelic Marbled Grain
  marbledAcid: {
    id: 'marbledAcid',
    name: 'Acid Marbled Grain',
    category: 'grunge',
    icon: 'MARBLE',
    description: 'Swirling liquid fluid dynamics for 60s/70s acid rock and rave aesthetics',
    defaultBlendMode: 'soft-light',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="350" height="350" viewBox="0 0 350 350">
          <filter id="marbleFilter">
            <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="4" result="warp" />
            <feColorMatrix type="matrix" values="
              1 0 0 0 0
              0 1 0 0 0
              0 0 1 0 0
              0 0 0 18 -7" />
          </filter>
          <rect width="100%" height="100%" filter="url(#marbleFilter)" fill="#6366f1" opacity="0.8" />
        </svg>
      `),
  },

  // 9. Dust Specks & Specks
  dustSpecks: {
    id: 'dustSpecks',
    name: 'Dust & Specks',
    category: 'film',
    icon: 'DUST',
    description: 'Authentic camera lens dust fibers and film gate lint artifacts',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.45,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
          <g fill="#ffffff" opacity="0.85">
            <circle cx="24" cy="48" r="1.5" />
            <circle cx="88" cy="19" r="2.2" />
            <circle cx="152" cy="112" r="1.1" />
            <circle cx="240" cy="85" r="1.8" />
            <circle cx="45" cy="210" r="2.0" />
            <circle cx="180" cy="240" r="1.4" />
            <circle cx="270" cy="270" r="2.5" />
            <circle cx="120" cy="285" r="0.9" />
            <circle cx="210" cy="160" r="1.3" />
            <path d="M95,140 Q100,145 105,142" stroke="#ffffff" stroke-width="1.2" fill="none" />
            <path d="M220,50 Q225,58 222,65" stroke="#ffffff" stroke-width="1" fill="none" />
          </g>
        </svg>
      `),
  },

  // 10. Crinkled Gold Foil Specular
  goldFoilTexture: {
    id: 'goldFoilTexture',
    name: 'Crinkled Gold Foil',
    category: 'foil',
    icon: 'FOIL',
    description: 'Crumpled metallic gold leaf with specular micro-highlights',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.38,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
          <defs>
            <linearGradient id="goldSheen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="50%" stop-color="#ca8a04"/>
              <stop offset="100%" stop-color="#854d0e"/>
            </linearGradient>
            <filter id="crinkle">
              <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="4" result="crinkles" />
              <feDiffuseLighting in="crinkles" lighting-color="#fef9c3" surfaceScale="2" result="light">
                <feDistantLight azimuth="45" elevation="60" />
              </feDiffuseLighting>
              <feBlend mode="multiply" in="SourceGraphic" in2="light" />
            </filter>
          </defs>
          <rect width="100%" height="100%" fill="url(#goldSheen)" filter="url(#crinkle)" />
        </svg>
      `),
  },

  // 11. 2026 Tactile Grainy Blur
  grainyBlur: {
    id: 'grainyBlur',
    name: 'Grainy Blur',
    category: 'grunge',
    icon: 'BLUR',
    description: '2026 sensory texture with soft out-of-focus blur and high-frequency noise',
    defaultBlendMode: 'soft-light',
    defaultOpacity: 0.65,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
          <filter id="grainyBlurFilter">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" result="noise" />
            <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.5 0" in="noise" result="coloredNoise" />
            <feBlend mode="overlay" in="coloredNoise" in2="blur" />
          </filter>
          <rect width="100%" height="100%" filter="url(#grainyBlurFilter)" fill="#ffffff" opacity="0.9" />
        </svg>
      `),
  },

  // --- EXPANDED PAPER TEXTURES ---
  crumpledPosterPaper: {
    id: 'crumpledPosterPaper',
    name: 'Crumpled Poster Paper',
    category: 'paper',
    icon: 'PAPER',
    description: 'Street wheatpaste poster creases and sharp paper folds',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.45,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <filter id="texCrumple">
              <feTurbulence type="turbulence" baseFrequency="0.025" numOctaves="5" seed="7" result="f" />
              <feDiffuseLighting in="f" lighting-color="#ffffff" surfaceScale="5" result="lit">
                <feDistantLight azimuth="45" elevation="55" />
              </feDiffuseLighting>
            </filter>
          </defs>
          <rect width="320" height="320" filter="url(#texCrumple)" />
        </svg>
      `),
  },
  kraftCardboardFiber: {
    id: 'kraftCardboardFiber',
    name: 'Kraft Cardboard Fiber',
    category: 'paper',
    icon: 'KRAFT',
    description: 'Warm recycled kraft board with organic directional fibers',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.42,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
          <defs>
            <filter id="texKraft">
              <feTurbulence type="fractalNoise" baseFrequency="0.08 0.65" numOctaves="4" stitchTiles="stitch" />
              <feColorMatrix type="matrix" values="0.65 0 0 0 0.25  0 0.48 0 0 0.16  0 0 0.30 0 0.08  0 0 0 0.85 0" />
            </filter>
          </defs>
          <rect width="300" height="300" fill="#d6b588" />
          <rect width="300" height="300" filter="url(#texKraft)" />
        </svg>
      `),
  },
  foldedPosterCrease: {
    id: 'foldedPosterCrease',
    name: 'Folded Zine Crease',
    category: 'paper',
    icon: 'FOLD',
    description: 'Four-panel editorial magazine fold lines with soft specular highlight',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.5,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <linearGradient id="texFoldH" x1="0" y1="0" x2="0" y2="1">
              <stop offset="47%" stop-color="#000" stop-opacity="0" />
              <stop offset="49.5%" stop-color="#000" stop-opacity="0.45" />
              <stop offset="50.5%" stop-color="#fff" stop-opacity="0.55" />
              <stop offset="53%" stop-color="#fff" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="texFoldV" x1="0" y1="0" x2="1" y2="0">
              <stop offset="47%" stop-color="#000" stop-opacity="0" />
              <stop offset="49.5%" stop-color="#000" stop-opacity="0.45" />
              <stop offset="50.5%" stop-color="#fff" stop-opacity="0.55" />
              <stop offset="53%" stop-color="#fff" stop-opacity="0" />
            </linearGradient>
          </defs>
          <rect width="400" height="400" fill="url(#texFoldH)" />
          <rect width="400" height="400" fill="url(#texFoldV)" />
        </svg>
      `),
  },

  // --- BACKGROUNDS ---
  brutalistConcrete: {
    id: 'brutalistConcrete',
    name: 'Brutalist Concrete',
    category: 'backgrounds',
    icon: 'STONE',
    description: 'Raw architectural concrete surface with matte stone relief',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.55,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <filter id="texConcrete">
              <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="5" seed="14" result="n" />
              <feDiffuseLighting in="n" lighting-color="#d4d4d8" surfaceScale="3.2">
                <feDistantLight azimuth="135" elevation="50" />
              </feDiffuseLighting>
            </filter>
          </defs>
          <rect width="320" height="320" filter="url(#texConcrete)" />
        </svg>
      `),
  },
  brushedTitanium: {
    id: 'brushedTitanium',
    name: 'Brushed Titanium',
    category: 'backgrounds',
    icon: 'METAL',
    description: 'Fine anisotropic horizontal brushed alloy finish',
    defaultBlendMode: 'soft-light',
    defaultOpacity: 0.5,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <filter id="texTitanium">
              <feTurbulence type="fractalNoise" baseFrequency="0.01 0.85" numOctaves="3" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>
          <rect width="320" height="320" fill="#71717a" />
          <rect width="320" height="320" filter="url(#texTitanium)" opacity="0.65" />
        </svg>
      `),
  },
  darkMarbleVeins: {
    id: 'darkMarbleVeins',
    name: 'Obsidian Marble Veins',
    category: 'backgrounds',
    icon: 'MARBL',
    description: 'Luxury dark stone surface with subtle mineral marbling',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <filter id="texMarble">
              <feTurbulence type="turbulence" baseFrequency="0.018" numOctaves="4" seed="21" />
              <feColorMatrix type="matrix" values="0 0 0 0 0.85  0 0 0 0 0.85  0 0 0 0 0.90  0 0 0 0.45 0" />
            </filter>
          </defs>
          <rect width="320" height="320" filter="url(#texMarble)" />
        </svg>
      `),
  },

  // --- GRADIENT TEXTURES ---
  sunsetAuraMesh: {
    id: 'sunsetAuraMesh',
    name: 'Sunset Aura Mesh',
    category: 'gradient',
    icon: 'AURA',
    description: 'Warm coral, amber, and violet atmospheric color mesh',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.65,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <radialGradient id="texAura1" cx="25%" cy="25%" r="65%">
              <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.95" />
              <stop offset="100%" stop-color="#f43f5e" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="texAura2" cx="78%" cy="72%" r="65%">
              <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.9" />
              <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="texAura3" cx="75%" cy="20%" r="55%">
              <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.85" />
              <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="400" fill="#09090b" />
          <rect width="400" height="400" fill="url(#texAura1)" />
          <rect width="400" height="400" fill="url(#texAura2)" />
          <rect width="400" height="400" fill="url(#texAura3)" />
        </svg>
      `),
  },
  cyberNeonDuotone: {
    id: 'cyberNeonDuotone',
    name: 'Cyber Neon Duotone',
    category: 'gradient',
    icon: 'CYBER',
    description: 'High-voltage cyan and magenta gradient wash for posters',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.6,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <linearGradient id="texCyberDuo" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#06b6d4" />
              <stop offset="50%" stop-color="#6366f1" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
          </defs>
          <rect width="400" height="400" fill="url(#texCyberDuo)" />
        </svg>
      `),
  },
  acidLimeHaze: {
    id: 'acidLimeHaze',
    name: 'Acid Lime Studio Haze',
    category: 'gradient',
    icon: 'ACID',
    description: 'Brutalist chartreuse and emerald directional gradient mist',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.55,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <radialGradient id="texAcid1" cx="30%" cy="35%" r="60%">
              <stop offset="0%" stop-color="#c4f135" stop-opacity="0.95" />
              <stop offset="100%" stop-color="#c4f135" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="texAcid2" cx="75%" cy="75%" r="55%">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.85" />
              <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="400" fill="#052e16" />
          <rect width="400" height="400" fill="url(#texAcid1)" />
          <rect width="400" height="400" fill="url(#texAcid2)" />
        </svg>
      `),
  },

  // --- ABSTRACT TEXTURES ---
  topographicContour: {
    id: 'topographicContour',
    name: 'Topographic Contour',
    category: 'abstract',
    icon: 'TOPO',
    description: 'Cartographic elevation contour lines for editorial covers',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
          <g fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.65">
            <path d="M-20 60 Q60 10 120 60 T260 60" />
            <path d="M-20 90 Q60 40 120 90 T260 90" />
            <path d="M-20 120 Q60 70 120 120 T260 120" />
            <path d="M-20 150 Q60 100 120 150 T260 150" />
            <path d="M-20 180 Q60 130 120 180 T260 180" />
            <ellipse cx="120" cy="120" rx="70" ry="38" />
            <ellipse cx="120" cy="120" rx="45" ry="22" />
          </g>
        </svg>
      `),
  },
  opticalMoireWaves: {
    id: 'opticalMoireWaves',
    name: 'Optical Moire Waves',
    category: 'abstract',
    icon: 'MOIRE',
    description: 'Kinetic op-art concentric interference lines',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.32,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
          <g fill="none" stroke="#e2e8f0" stroke-width="1.1" opacity="0.6">
            <circle cx="90" cy="100" r="20" /><circle cx="90" cy="100" r="35" /><circle cx="90" cy="100" r="50" /><circle cx="90" cy="100" r="65" /><circle cx="90" cy="100" r="80" />
            <circle cx="110" cy="100" r="20" /><circle cx="110" cy="100" r="35" /><circle cx="110" cy="100" r="50" /><circle cx="110" cy="100" r="65" /><circle cx="110" cy="100" r="80" />
          </g>
        </svg>
      `),
  },
  reededGlassPrism: {
    id: 'reededGlassPrism',
    name: 'Reeded Glass Flutes',
    category: 'abstract',
    icon: 'GLASS',
    description: 'Architectural vertical fluted glass refraction ribs',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.48,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="200" viewBox="0 0 40 200">
          <defs>
            <linearGradient id="texFlute" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#000000" stop-opacity="0.35" />
              <stop offset="30%" stop-color="#ffffff" stop-opacity="0.55" />
              <stop offset="65%" stop-color="#ffffff" stop-opacity="0.05" />
              <stop offset="100%" stop-color="#000000" stop-opacity="0.4" />
            </linearGradient>
          </defs>
          <rect width="40" height="200" fill="url(#texFlute)" />
        </svg>
      `),
  },

  // --- GRAIN TEXTURES ---
  iso3200Speckle: {
    id: 'iso3200Speckle',
    name: 'ISO-3200 Darkroom Grain',
    category: 'grain',
    icon: '3200',
    description: 'High-speed monochrome analog film grain with punchy texture',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.45,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
          <defs>
            <filter id="texIso3200">
              <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="3" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
              <feComponentTransfer>
                <feFuncR type="linear" slope="1.8" intercept="-0.4" />
                <feFuncG type="linear" slope="1.8" intercept="-0.4" />
                <feFuncB type="linear" slope="1.8" intercept="-0.4" />
              </feComponentTransfer>
            </filter>
          </defs>
          <rect width="240" height="240" filter="url(#texIso3200)" />
        </svg>
      `),
  },
  subtleStudioNoise: {
    id: 'subtleStudioNoise',
    name: 'Subtle Studio Noise',
    category: 'grain',
    icon: 'NOISE',
    description: 'Ultra-fine micro-grain to eliminate digital gradient banding',
    defaultBlendMode: 'soft-light',
    defaultOpacity: 0.25,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
          <defs>
            <filter id="texStudioNoise">
              <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>
          <rect width="180" height="180" filter="url(#texStudioNoise)" opacity="0.6" />
        </svg>
      `),
  },

  // --- LIGHT LEAK OVERLAYS ---
  amberFilmBurn: {
    id: 'amberFilmBurn',
    name: '35mm Amber Film Burn',
    category: 'light-leak',
    icon: 'LEAK',
    description: 'Warm analog 35mm sprocket edge light burn',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.72,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <radialGradient id="texLeakAmb1" cx="8%" cy="50%" r="55%">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95" />
              <stop offset="38%" stop-color="#f97316" stop-opacity="0.8" />
              <stop offset="72%" stop-color="#dc2626" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#dc2626" stop-opacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="400" fill="url(#texLeakAmb1)" />
        </svg>
      `),
  },
  prismRainbowFlare: {
    id: 'prismRainbowFlare',
    name: 'Prism Rainbow Flare',
    category: 'light-leak',
    icon: 'PRISM',
    description: 'Optical glass dispersion flare with spectral edge leak',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.65,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <linearGradient id="texPrismFlare" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0" />
              <stop offset="30%" stop-color="#38bdf8" stop-opacity="0.65" />
              <stop offset="50%" stop-color="#f472b6" stop-opacity="0.75" />
              <stop offset="70%" stop-color="#facc15" stop-opacity="0.65" />
              <stop offset="100%" stop-color="#facc15" stop-opacity="0" />
            </linearGradient>
          </defs>
          <rect width="400" height="400" fill="url(#texPrismFlare)" />
        </svg>
      `),
  },
  anamorphicCyanStreak: {
    id: 'anamorphicCyanStreak',
    name: 'Anamorphic Cinema Streak',
    category: 'light-leak',
    icon: 'FLARE',
    description: 'Horizontal sci-fi cinema lens flare streak',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.75,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <radialGradient id="texAnaStreak" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
              <stop offset="35%" stop-color="#38bdf8" stop-opacity="0.7" />
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="200" cy="200" rx="200" ry="18" fill="url(#texAnaStreak)" />
          <circle cx="200" cy="200" r="55" fill="url(#texAnaStreak)" opacity="0.55" />
        </svg>
      `),
  },

  // --- HALFTONE TEXTURES ---
  classicComicDots: {
    id: 'classicComicDots',
    name: 'Classic Comic Dot Screen',
    category: 'halftone',
    icon: 'COMIC',
    description: 'Bold pop-art Ben-Day halftone dot screen',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
          <circle cx="4" cy="4" r="2.6" fill="#09090b" />
          <circle cx="12" cy="12" r="2.6" fill="#09090b" />
        </svg>
      `),
  },
  diagonalEngravingLines: {
    id: 'diagonalEngravingLines',
    name: 'Engraving Line Screen',
    category: 'halftone',
    icon: 'LINE',
    description: 'Fine vintage currency and woodcut diagonal line screen',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.28,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
          <path d="M-2 18 L18 -2 M-2 10 L10 -2 M6 18 L18 6" stroke="#18181b" stroke-width="1.6" />
        </svg>
      `),
  },

  // --- SMUDGE TEXTURES ---
  charcoalSmear: {
    id: 'charcoalSmear',
    name: 'Charcoal Dust Smear',
    category: 'smudge',
    icon: 'SMUDG',
    description: 'Expressive charcoal & pastel wipe texture for posters',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.42,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <filter id="texCharcoal">
              <feTurbulence type="fractalNoise" baseFrequency="0.03 0.22" numOctaves="4" seed="9" result="t" />
              <feDisplacementMap in="SourceGraphic" in2="t" scale="28" />
            </filter>
          </defs>
          <path d="M-20 80 Q160 30 340 120 M-20 200 Q160 150 340 240" stroke="#18181b" stroke-width="46" stroke-linecap="round" fill="none" opacity="0.55" filter="url(#texCharcoal)" />
        </svg>
      `),
  },
  xeroxTonerSmudge: {
    id: 'xeroxTonerSmudge',
    name: 'Xerox Toner Distress',
    category: 'smudge',
    icon: 'XEROX',
    description: 'Photocopy zine toner rollers and gritty dust streaks',
    defaultBlendMode: 'hard-light',
    defaultOpacity: 0.4,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
          <defs>
            <filter id="texXerox">
              <feTurbulence type="turbulence" baseFrequency="0.55 0.04" numOctaves="3" seed="3" />
              <feColorMatrix type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.1  0 0 0 0 0.1  0 0 0 0.55 0" />
            </filter>
          </defs>
          <rect width="300" height="300" filter="url(#texXerox)" />
        </svg>
      `),
  },

  // --- LIQUID TEXTURES ---
  moltenMercuryChrome: {
    id: 'moltenMercuryChrome',
    name: 'Molten Mercury Chrome',
    category: 'liquid',
    icon: 'LIQ',
    description: 'High-contrast liquid silver chrome ripples for Y2K posters',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.65,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <filter id="texMercury">
              <feTurbulence type="turbulence" baseFrequency="0.022" numOctaves="3" seed="11" result="t" />
              <feSpecularLighting in="t" surfaceScale="8" specularConstant="1.4" specularExponent="28" lighting-color="#ffffff">
                <fePointLight x="140" y="90" z="180" />
              </feSpecularLighting>
            </filter>
          </defs>
          <rect width="320" height="320" fill="#1e293b" />
          <rect width="320" height="320" filter="url(#texMercury)" />
        </svg>
      `),
  },
  holographicOilSlick: {
    id: 'holographicOilSlick',
    name: 'Holographic Oil Slick',
    category: 'liquid',
    icon: 'OIL',
    description: 'Iridescent rainbow liquid petrol swirl',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.6,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <linearGradient id="texOilGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#06b6d4" />
              <stop offset="35%" stop-color="#c084fc" />
              <stop offset="68%" stop-color="#f472b6" />
              <stop offset="100%" stop-color="#facc15" />
            </linearGradient>
            <filter id="texOilWarp">
              <feTurbulence type="turbulence" baseFrequency="0.018" numOctaves="3" seed="5" result="w" />
              <feDisplacementMap in="SourceGraphic" in2="w" scale="55" />
            </filter>
          </defs>
          <rect width="320" height="320" fill="url(#texOilGrad)" filter="url(#texOilWarp)" />
        </svg>
      `),
  },
  acrylicMarbleSwirl: {
    id: 'acrylicMarbleSwirl',
    name: 'Acrylic Fluid Swirl',
    category: 'liquid',
    icon: 'FLUID',
    description: 'Organic fluid acrylic pour waves in indigo and rose',
    defaultBlendMode: 'soft-light',
    defaultOpacity: 0.65,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <filter id="texAcrylic">
              <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="4" seed="17" result="w" />
              <feDisplacementMap in="SourceGraphic" in2="w" scale="65" />
            </filter>
          </defs>
          <g filter="url(#texAcrylic)">
            <rect width="320" height="320" fill="#1e1b4b" />
            <path d="M-20 80 C80 20 220 180 340 80 L340 170 C220 260 80 110 -20 170 Z" fill="#ec4899" opacity="0.85" />
            <path d="M-20 210 C100 140 220 300 340 210 L340 320 L-20 320 Z" fill="#38bdf8" opacity="0.75" />
          </g>
        </svg>
      `),
  },

  // --- EXPANDED PAPER (+3) ---
  kraftCardboard: {
    id: 'kraftCardboard',
    name: 'Warm Kraft Cardboard',
    category: 'paper',
    icon: 'KRAFT',
    description: 'Unbleached recycled kraft paper fibers for packaging and organic brands',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.42,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <filter id="texKraft">
            <feTurbulence type="fractalNoise" baseFrequency="0.55 0.12" numOctaves="4" seed="8" />
            <feColorMatrix type="matrix" values="0.65 0 0 0 0.35  0.52 0 0 0 0.25  0.34 0 0 0 0.14  0 0 0 0.9 0" />
          </filter>
          <rect width="320" height="320" fill="#b08968" />
          <rect width="320" height="320" filter="url(#texKraft)" opacity="0.85" />
        </svg>
      `),
  },
  tornVellum: {
    id: 'tornVellum',
    name: 'Frosted Vellum Sheet',
    category: 'paper',
    icon: 'VELLUM',
    description: 'Translucent architectural tracing vellum with soft cloud tooth',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
          <filter id="texVellum">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="5" seed="3" />
            <feColorMatrix type="matrix" values="0.9 0 0 0 0.15  0.92 0 0 0 0.16  0.98 0 0 0 0.2  0 0 0 0.55 0" />
          </filter>
          <rect width="300" height="300" filter="url(#texVellum)" />
        </svg>
      `),
  },
  blueprintPaper: {
    id: 'blueprintPaper',
    name: 'Architect Blueprint',
    category: 'paper',
    icon: 'PRINT',
    description: 'Technical cyanotype drafting grid with subtle paper grain',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.45,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
          <rect width="80" height="80" fill="#0f294a" opacity="0.35" />
          <path d="M0 20 H80 M0 40 H80 M0 60 H80 M20 0 V80 M40 0 V80 M60 0 V80" stroke="#93c5fd" stroke-width="0.6" opacity="0.35" />
          <path d="M0 0 H80 V80 H0 Z" fill="none" stroke="#bfdbfe" stroke-width="1.2" opacity="0.7" />
        </svg>
      `),
  },

  // --- EXPANDED BACKGROUNDS (+3) ---
  concreteBrutalist: {
    id: 'concreteBrutalist',
    name: 'Brutalist Concrete',
    category: 'backgrounds',
    icon: 'STONE',
    description: 'Raw architectural cast concrete surface with matte mineral pitting',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.45,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <filter id="texConcrete">
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="5" seed="14" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="320" height="320" fill="#71717a" />
          <rect width="320" height="320" filter="url(#texConcrete)" opacity="0.9" />
        </svg>
      `),
  },
  brushedTitaniumPlate: {
    id: 'brushedTitaniumPlate',
    name: 'Brushed Titanium Plate',
    category: 'backgrounds',
    icon: 'METAL',
    description: 'Fine horizontal CNC-machined anodized metal sheen',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.48,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <linearGradient id="texTiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#e4e4e7" />
              <stop offset="50%" stop-color="#52525b" />
              <stop offset="100%" stop-color="#d4d4d8" />
            </linearGradient>
            <filter id="texTiBrush">
              <feTurbulence type="fractalNoise" baseFrequency="0.01 0.85" numOctaves="3" seed="2" />
            </filter>
          </defs>
          <rect width="320" height="320" fill="url(#texTiGrad)" />
          <rect width="320" height="320" filter="url(#texTiBrush)" opacity="0.35" />
        </svg>
      `),
  },
  dotMatrixBoard: {
    id: 'dotMatrixBoard',
    name: 'Swiss Dot Grid',
    category: 'backgrounds',
    icon: 'DOTS',
    description: 'Clean Swiss editorial dot-matrix canvas background for decks and UI',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.35,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="1.4" fill="#ffffff" opacity="0.7" />
        </svg>
      `),
  },

  // --- EXPANDED GRADIENT (+3) ---
  auroraBorealis: {
    id: 'auroraBorealis',
    name: 'Northern Aurora Mesh',
    category: 'gradient',
    icon: 'AURORA',
    description: 'Luminous emerald, cyan, and violet atmospheric curtain gradient',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.58,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
          <defs>
            <radialGradient id="texAur1" cx="25%" cy="25%" r="60%">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.9" />
              <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="texAur2" cx="75%" cy="35%" r="55%">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.85" />
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="texAur3" cx="55%" cy="80%" r="60%">
              <stop offset="0%" stop-color="#a855f7" stop-opacity="0.85" />
              <stop offset="100%" stop-color="#a855f7" stop-opacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="360" fill="url(#texAur1)" />
          <rect width="360" height="360" fill="url(#texAur2)" />
          <rect width="360" height="360" fill="url(#texAur3)" />
        </svg>
      `),
  },
  sunsetHaze: {
    id: 'sunsetHaze',
    name: 'Miami Sunset Vapor',
    category: 'gradient',
    icon: 'VAPOR',
    description: 'Warm coral, amber, and magenta dusk atmosphere wash',
    defaultBlendMode: 'soft-light',
    defaultOpacity: 0.62,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
          <defs>
            <linearGradient id="texSunset" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f97316" />
              <stop offset="48%" stop-color="#ec4899" />
              <stop offset="100%" stop-color="#6366f1" />
            </linearGradient>
          </defs>
          <rect width="360" height="360" fill="url(#texSunset)" />
        </svg>
      `),
  },
  obsidianViolet: {
    id: 'obsidianViolet',
    name: 'Studio Spotlight Vignette',
    category: 'gradient',
    icon: 'SPOT',
    description: 'Dramatic dark-studio radial spotlight with violet rim glow',
    defaultBlendMode: 'hard-light',
    defaultOpacity: 0.55,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
          <defs>
            <radialGradient id="texSpot" cx="50%" cy="40%" r="65%">
              <stop offset="0%" stop-color="#c084fc" stop-opacity="0.55" />
              <stop offset="55%" stop-color="#3b0764" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#09090b" stop-opacity="0.92" />
            </radialGradient>
          </defs>
          <rect width="360" height="360" fill="url(#texSpot)" />
        </svg>
      `),
  },

  // --- EXPANDED ABSTRACT (+2) ---
  topographicLines: {
    id: 'topographicLines',
    name: 'Topographic Contours',
    category: 'abstract',
    icon: 'TOPO',
    description: 'Editorial cartography elevation contour rings for tech and outdoor posters',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.4,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <g fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.65">
            <path d="M-10 80 C60 40 120 120 200 70 C260 35 300 90 330 60" />
            <path d="M-10 120 C70 75 130 155 210 105 C265 70 305 125 330 95" />
            <path d="M-10 165 C80 115 140 195 220 145 C270 115 310 165 330 135" />
            <path d="M-10 215 C90 160 150 240 230 190 C280 160 315 210 330 185" />
            <path d="M-10 265 C95 215 160 285 245 240 C290 215 315 255 330 235" />
          </g>
        </svg>
      `),
  },
  chromaticWaves: {
    id: 'chromaticWaves',
    name: 'Op-Art Interference Waves',
    category: 'abstract',
    icon: 'WAVE',
    description: 'Hypnotic concentric optical-art interference ripples',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.36,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <g fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.6">
            <circle cx="160" cy="160" r="24" />
            <circle cx="160" cy="160" r="48" />
            <circle cx="160" cy="160" r="72" />
            <circle cx="160" cy="160" r="96" />
            <circle cx="160" cy="160" r="120" />
            <circle cx="160" cy="160" r="144" />
            <circle cx="160" cy="160" r="168" />
          </g>
        </svg>
      `),
  },

  // --- EXPANDED GRAIN (+2) ---
  kodakPortraGrain: {
    id: 'kodakPortraGrain',
    name: 'Warm Portra 400 Grain',
    category: 'grain',
    icon: '400',
    description: 'Fine warm analog portrait film emulsion grain with golden midtones',
    defaultBlendMode: 'soft-light',
    defaultOpacity: 0.42,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" viewBox="0 0 260 260">
          <filter id="texPortra">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="11" />
            <feColorMatrix type="matrix" values="0.6 0 0 0 0.25  0.52 0 0 0 0.2  0.42 0 0 0 0.14  0 0 0 0.75 0" />
          </filter>
          <rect width="260" height="260" filter="url(#texPortra)" />
        </svg>
      `),
  },
  xeroxTonerDust: {
    id: 'xeroxTonerDust',
    name: 'Zine Xerox Toner Dust',
    category: 'grain',
    icon: 'ZINE',
    description: 'High-contrast photocopy speckle and underground poster toner grit',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.48,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
          <filter id="texXerox">
            <feTurbulence type="turbulence" baseFrequency="1.15" numOctaves="2" seed="23" />
            <feComponentTransfer>
              <feFuncA type="discrete" tableValues="0 0 0 0.85" />
            </feComponentTransfer>
          </filter>
          <rect width="240" height="240" filter="url(#texXerox)" />
        </svg>
      `),
  },

  // --- EXPANDED LIGHT LEAK (+2) ---
  opticalPrismFlare: {
    id: 'opticalPrismFlare',
    name: 'Optical Prism Flare',
    category: 'light-leak',
    icon: 'PRISM',
    description: 'Diagonal glass prism spectrum streak for editorial portraits',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.62,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
          <defs>
            <linearGradient id="texPrism" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#000000" stop-opacity="0" />
              <stop offset="35%" stop-color="#ef4444" stop-opacity="0.7" />
              <stop offset="48%" stop-color="#facc15" stop-opacity="0.85" />
              <stop offset="60%" stop-color="#22d3ee" stop-opacity="0.75" />
              <stop offset="72%" stop-color="#a855f7" stop-opacity="0.65" />
              <stop offset="100%" stop-color="#000000" stop-opacity="0" />
            </linearGradient>
          </defs>
          <rect width="360" height="360" fill="url(#texPrism)" />
        </svg>
      `),
  },
  goldenHourEdge: {
    id: 'goldenHourEdge',
    name: '35mm Golden Hour Burn',
    category: 'light-leak',
    icon: 'GOLD',
    description: 'Warm amber-crimson edge light leak from vintage 35mm film gates',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.68,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
          <defs>
            <radialGradient id="texGoldLeak" cx="92%" cy="15%" r="65%">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95" />
              <stop offset="40%" stop-color="#f97316" stop-opacity="0.75" />
              <stop offset="75%" stop-color="#dc2626" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#000000" stop-opacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="360" fill="url(#texGoldLeak)" />
        </svg>
      `),
  },

  // --- EXPANDED HALFTONE (+2) ---
  comicBenDay: {
    id: 'comicBenDay',
    name: 'Pop-Art Ben-Day Dots',
    category: 'halftone',
    icon: 'POP',
    description: 'Bold retro comic book cyan-magenta offset Ben-Day halftone pattern',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.32,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">
          <circle cx="5" cy="5" r="2.6" fill="#06b6d4" opacity="0.75" />
          <circle cx="15" cy="15" r="2.6" fill="#ec4899" opacity="0.75" />
        </svg>
      `),
  },
  lineScreenEngraving: {
    id: 'lineScreenEngraving',
    name: 'Banknote Line Engraving',
    category: 'halftone',
    icon: 'LINES',
    description: 'Precision engraved diagonal scanlines for luxury editorial print',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.34,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
          <path d="M-2 14 L14 -2 M2 18 L18 2" stroke="#18181b" stroke-width="1.5" opacity="0.65" />
        </svg>
      `),
  },

  // --- EXPANDED SMUDGE (+2) ---
  charcoalRub: {
    id: 'charcoalRub',
    name: 'Editorial Charcoal Rub',
    category: 'smudge',
    icon: 'COAL',
    description: 'Organic hand-rubbed dry charcoal shading and pastel smudge',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.44,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <filter id="texCharcoal">
            <feTurbulence type="fractalNoise" baseFrequency="0.025 0.08" numOctaves="5" seed="31" />
            <feColorMatrix type="matrix" values="0.15 0 0 0 0  0.15 0 0 0 0  0.15 0 0 0 0  0 0 0 0.72 0" />
          </filter>
          <rect width="320" height="320" filter="url(#texCharcoal)" />
        </svg>
      `),
  },
  inkRollerDistress: {
    id: 'inkRollerDistress',
    name: 'Printmaker Brayer Smudge',
    category: 'smudge',
    icon: 'INK',
    description: 'Uneven screenprint ink roller streaks for indie posters and streetwear',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.46,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <filter id="texBrayer">
            <feTurbulence type="turbulence" baseFrequency="0.015 0.22" numOctaves="3" seed="9" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="320" height="320" filter="url(#texBrayer)" opacity="0.65" />
        </svg>
      `),
  },

  // --- EXPANDED LIQUID (+2) ---
  chromeMercuryPool: {
    id: 'chromeMercuryPool',
    name: 'Liquid Mercury Chrome',
    category: 'liquid',
    icon: 'MERC',
    description: 'Reflective molten silver ripples with stark dark-chrome contrast',
    defaultBlendMode: 'hard-light',
    defaultOpacity: 0.56,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <linearGradient id="texMercGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="25%" stop-color="#3f3f46" />
              <stop offset="50%" stop-color="#f4f4f5" />
              <stop offset="75%" stop-color="#18181b" />
              <stop offset="100%" stop-color="#e4e4e7" />
            </linearGradient>
            <filter id="texMercWarp">
              <feTurbulence type="turbulence" baseFrequency="0.022" numOctaves="3" seed="12" result="w" />
              <feDisplacementMap in="SourceGraphic" in2="w" scale="70" />
            </filter>
          </defs>
          <rect width="320" height="320" fill="url(#texMercGrad)" filter="url(#texMercWarp)" />
        </svg>
      `),
  },
  iridescentSoapFilm: {
    id: 'iridescentSoapFilm',
    name: 'Iridescent Soap Film',
    category: 'liquid',
    icon: 'SOAP',
    description: 'Pearlescent oil-and-soap interference sheen in pastel cyan and lilac',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.54,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <defs>
            <linearGradient id="texSoapGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#a5f3fc" />
              <stop offset="30%" stop-color="#f0abfc" />
              <stop offset="65%" stop-color="#fde047" />
              <stop offset="100%" stop-color="#818cf8" />
            </linearGradient>
            <filter id="texSoapWarp">
              <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="4" seed="29" result="w" />
              <feDisplacementMap in="SourceGraphic" in2="w" scale="80" />
            </filter>
          </defs>
          <rect width="320" height="320" fill="url(#texSoapGrad)" filter="url(#texSoapWarp)" />
        </svg>
      `),
  },

  // --- STREET PRINT & COLLAGE PACK (+4) ---
  wheatPasteWall: {
    id: 'wheatPasteWall',
    name: 'Wheat Paste Poster',
    category: 'paper',
    icon: 'PASTE',
    description: 'Glued street-poster paper creases and damp wheat-paste wall texture',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.48,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <filter id="texWheatPaste">
            <feTurbulence type="turbulence" baseFrequency="0.02 0.06" numOctaves="4" seed="41" result="n" />
            <feDiffuseLighting in="n" surfaceScale="5" lighting-color="#ffffff">
              <feDistantLight azimuth="45" elevation="55" />
            </feDiffuseLighting>
          </filter>
          <rect width="320" height="320" filter="url(#texWheatPaste)" opacity="0.85" />
        </svg>
      `),
  },
  dustAndScratches: {
    id: 'dustAndScratches',
    name: '35mm Dust & Scratches',
    category: 'grain',
    icon: 'DUST',
    description: 'Analog film negative lint specks and vertical emulsion hairlines',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.52,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <g stroke="#ffffff" fill="#ffffff" opacity="0.72">
            <circle cx="34" cy="48" r="1.4" />
            <circle cx="118" cy="24" r="1.1" />
            <circle cx="242" cy="76" r="1.8" />
            <circle cx="72" cy="192" r="1.2" />
            <circle cx="288" cy="214" r="1.5" />
            <circle cx="164" cy="284" r="1.3" />
            <path d="M52 0 L54 320" stroke-width="0.6" opacity="0.45" />
            <path d="M214 0 L212 320" stroke-width="0.8" opacity="0.35" />
            <path d="M138 64 Q146 82 140 96" fill="none" stroke-width="1" />
            <path d="M262 140 Q254 156 266 168" fill="none" stroke-width="0.9" />
          </g>
        </svg>
      `),
  },
  filmBurnCrimson: {
    id: 'filmBurnCrimson',
    name: '35mm Crimson Film Burn',
    category: 'light-leak',
    icon: 'BURN',
    description: 'Overexposed red-orange analog film roll end burn flare',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.72,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
          <defs>
            <radialGradient id="texBurn1" cx="8%" cy="85%" r="65%">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95" />
              <stop offset="35%" stop-color="#ef4444" stop-opacity="0.82" />
              <stop offset="72%" stop-color="#991b1b" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#000000" stop-opacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="360" fill="url(#texBurn1)" />
        </svg>
      `),
  },
  sprayPaintScan: {
    id: 'sprayPaintScan',
    name: 'Aerosol Spray Scan',
    category: 'smudge',
    icon: 'SPRAY',
    description: 'Fine overspray aerosol mist grain for zines and streetwear flyers',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.46,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="280" height="280" viewBox="0 0 280 280">
          <filter id="texSpray">
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="19" />
            <feComponentTransfer>
              <feFuncA type="discrete" tableValues="0 0 0.25 0.85" />
            </feComponentTransfer>
          </filter>
          <rect width="280" height="280" filter="url(#texSpray)" />
        </svg>
      `),
  },
  blackTornPaperEdge: {
    id: 'blackTornPaperEdge',
    name: 'Black Torn Paper Matte',
    category: 'paper',
    icon: 'TORN',
    description: 'Heavyweight matte black torn-fiber poster stock with pale pulp flecks',
    defaultBlendMode: 'multiply',
    defaultOpacity: 0.55,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
          <filter id="texBlackTorn">
            <feTurbulence type="fractalNoise" baseFrequency="0.45 0.18" numOctaves="4" seed="52" />
            <feColorMatrix type="matrix" values="0.18 0 0 0 0.04  0.18 0 0 0 0.04  0.20 0 0 0 0.05  0 0 0 0.92 0" />
          </filter>
          <rect width="320" height="320" fill="#18181b" />
          <rect width="320" height="320" filter="url(#texBlackTorn)" opacity="0.9" />
        </svg>
      `),
  },
  photocopyHalftoneScan: {
    id: 'photocopyHalftoneScan',
    name: 'Zine Photocopy Scan',
    category: 'halftone',
    icon: 'SCAN',
    description: 'High-contrast flatbed scanner halftone bands with subtle ink bleed',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.38,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
          <circle cx="7" cy="7" r="2.2" fill="#09090b" opacity="0.7" />
          <circle cx="21" cy="7" r="1.4" fill="#09090b" opacity="0.55" />
          <circle cx="14" cy="21" r="2.4" fill="#09090b" opacity="0.72" />
          <line x1="0" y1="14" x2="28" y2="14" stroke="#ffffff" stroke-width="0.6" opacity="0.22" />
        </svg>
      `),
  },
  // 2027 New Year Universe Procedural Overlays (4)
  champagneGoldDust: {
    id: 'champagneGoldDust',
    name: '2027 Champagne Gold Dust',
    category: 'foil',
    icon: 'GOLD',
    description: 'Delicate glittering champagne-gold micro-sparkles for midnight luxury covers',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.45,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
          <g fill="#FDE68A">
            <circle cx="24" cy="36" r="1.8" opacity="0.85"/><circle cx="78" cy="18" r="1.1" opacity="0.6"/>
            <circle cx="144" cy="52" r="2.3" opacity="0.9"/><circle cx="210" cy="28" r="1.4" opacity="0.7"/>
            <circle cx="46" cy="112" r="2.0" opacity="0.75"/><circle cx="118" cy="96" r="1.2" opacity="0.65"/>
            <circle cx="186" cy="128" r="2.6" opacity="0.9"/><circle cx="32" cy="196" r="1.5" opacity="0.7"/>
            <circle cx="98" cy="174" r="2.2" opacity="0.85"/><circle cx="164" cy="214" r="1.3" opacity="0.6"/>
            <circle cx="222" cy="184" r="1.9" opacity="0.8"/>
          </g>
          <path d="M144 42 L146 50 L154 52 L146 54 L144 62 L142 54 L134 52 L142 50 Z" fill="#FFFFFF" opacity="0.85"/>
          <path d="M186 118 L188 126 L196 128 L188 130 L186 138 L184 130 L176 128 L184 126 Z" fill="#FACC15" opacity="0.8"/>
        </svg>
      `),
  },
  midnightConfettiBokeh: {
    id: 'midnightConfettiBokeh',
    name: '2027 Midnight Confetti Bokeh',
    category: 'light-leak',
    icon: 'BOKEH',
    description: 'Soft out-of-focus gold and cobalt midnight celebration bokeh orbs',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.36,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
          <defs>
            <radialGradient id="bkG" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FACC15" stop-opacity="0.7"/><stop offset="100%" stop-color="#FACC15" stop-opacity="0"/></radialGradient>
            <radialGradient id="bkB" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#38BDF8" stop-opacity="0.65"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></radialGradient>
          </defs>
          <circle cx="72" cy="84" r="56" fill="url(#bkG)"/><circle cx="328" cy="96" r="70" fill="url(#bkB)"/>
          <circle cx="290" cy="310" r="64" fill="url(#bkG)"/><circle cx="104" cy="320" r="52" fill="url(#bkB)"/>
          <circle cx="212" cy="184" r="34" fill="url(#bkG)"/>
        </svg>
      `),
  },
  artDecoGoldLines: {
    id: 'artDecoGoldLines',
    name: '2027 Art Deco Gold Fan Pattern',
    category: 'microgrid',
    icon: 'DECO',
    description: 'Gatsby-inspired hairline 24K gold scalloped fan geometry for gala & luxury backdrops',
    defaultBlendMode: 'screen',
    defaultOpacity: 0.24,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
          <g fill="none" stroke="#D4AF37" stroke-width="1">
            <path d="M0 120 A60 60 0 0 1 120 120"/><path d="M15 120 A45 45 0 0 1 105 120"/>
            <path d="M30 120 A30 30 0 0 1 90 120"/><path d="M-60 60 A60 60 0 0 1 60 60"/>
            <path d="M60 60 A60 60 0 0 1 180 60"/><line x1="60" y1="60" x2="60" y2="120"/>
          </g>
        </svg>
      `),
  },
  cobaltYellowHalftone2027: {
    id: 'cobaltYellowHalftone2027',
    name: '2027 Pop Cobalt & Yellow Halftone',
    category: 'halftone',
    icon: 'POP',
    description: 'Playful graphic-lab two-tone offset halftone dot matrix for experimental 2027 posters',
    defaultBlendMode: 'overlay',
    defaultOpacity: 0.26,
    generateSvgUri: () =>
      svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
          <circle cx="6" cy="6" r="2.2" fill="#1D4ED8" opacity="0.75"/>
          <circle cx="18" cy="18" r="2.2" fill="#FACC15" opacity="0.8"/>
        </svg>
      `),
  },
};

export const ALL_TEXTURE_DEFINITIONS = Object.values(TEXTURE_DEFINITIONS);

export function getTextureById(id: string): TextureDefinition | undefined {
  return TEXTURE_DEFINITIONS[id];
}

/**
 * Creates a TextureOverlayConfig ready for artboard assignment
 */
export function createTextureOverlayConfig(
  textureId: string,
  options?: Partial<{
    opacity: number;
    blendMode: 'overlay' | 'multiply' | 'screen' | 'soft-light' | 'hard-light' | 'normal';
    scale: number;
    invert: boolean;
  }>
): TextureOverlayConfig | null {
  const def = getTextureById(textureId);
  if (!def) {
    return null;
  }

  return {
    id: def.id,
    name: def.name,
    category: def.category,
    svgDataUri: def.generateSvgUri(),
    opacity: options?.opacity ?? def.defaultOpacity,
    blendMode: options?.blendMode ?? def.defaultBlendMode,
    scale: options?.scale ?? 1,
    invert: options?.invert ?? false,
  };
}
