import { CHRISTMAS_GRAPHIC_PACK } from './christmasAssetsPack';
import { DANFO_GRAPHIC_PACK } from './danfoAssetsPack';
import { COLLAGE_KIT_PACK } from './collageKitPack';
import { EXPANDED_PACK_ITEMS, TREND_2026_VECTOR_PACKS } from './expandedPackItems';
import { STICKERS_2D_VECTOR_PACKS } from './stickers2dVectorPacks';
import { EDITORIAL_FRAMES_INFOGRAPHICS_PACKS } from './editorialFramesInfographicsPacks';
import { FUTURE_TECH_COLLECTION_PACKS } from './futureTechCollectionPacks';
import { PAN_AFRICAN_CONTEMPORARY_PACKS } from './panAfricanContemporaryPacks';
import { STREETWEAR_CULTURE_EXPANSION_PACKS } from './streetwearCultureExpansionPack';
import { TYPOGRAPHY_3D_LETTERING_PACKS } from './typography3dLetteringPack';
import { EXPANDED_PACK_ITEMS_WAVE_2A } from './expandedPackWave2A';
import { EXPANDED_PACK_ITEMS_WAVE_2B } from './expandedPackWave2B';
import { FOOD_HOSPITALITY_EXPANSION_ITEMS } from './foodHospitalityExpansion';
import { EDITORIAL_VECTOR_PEOPLE_PACKS } from './editorialVectorPeoplePacks';
import { CHURCH_ATMOSPHERE_OVERLAY_PACKS } from './churchAtmospherePack';
import { STAGE_ATMOSPHERE_OVERLAY_PACKS } from './stageAtmosphereOverlaysPack';
import { STUDIO_VECTOR_SYSTEMS_2027_PACKS } from './studioVectorSystems2027';
import { NEW_YEAR_2027_VECTOR_PACKS } from './newYear2027VectorPack';
import { NEW_YEAR_2027_COLLECTION_VECTORS } from './newYear2027CollectionVectors';

export interface PremiumGraphicAsset {
  id: string;
  name: string;
  svgData: string;
  src?: string;
  thumbSrc?: string;
  keywords: string[];
}

export interface PremiumGraphicPack {
  id: string;
  title: string;
  subtitle: string;
  accentColor: string;
  badge?: string;
  items: PremiumGraphicAsset[];
}

const BASE_PREMIUM_GRAPHIC_PACKS: PremiumGraphicPack[] = [
  DANFO_GRAPHIC_PACK,
  CHRISTMAS_GRAPHIC_PACK,
  COLLAGE_KIT_PACK,
  // =========================================================================
  // 1. LASER GRADIENT (Iridescent / Holographic Y2K & Cyber Graphics)
  // =========================================================================
  {
    id: 'laser-gradient',
    title: 'Laser Gradient',
    subtitle: 'Holographic wireframes, prisms & flares',
    accentColor: '#38bdf8',
    badge: 'HOLO',
    items: [
      {
        id: 'lg-wire-sparkle',
        name: 'Laser Wire Sparkle',
        keywords: ['laser', 'holographic', 'sparkle', 'star', 'y2k', 'gradient'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="50%" stop-color="#c084fc"/>
              <stop offset="100%" stop-color="#f472b6"/>
            </linearGradient>
          </defs>
          <path d="M50 8 C50 38 62 50 92 50 C62 50 50 62 50 92 C50 62 38 50 8 50 C38 50 50 38 50 8 Z" fill="none" stroke="url(#lg_g1)" stroke-width="3.5" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'lg-wire-asterisk',
        name: 'Cyber Wire Asterisk',
        keywords: ['laser', 'asterisk', 'wireframe', 'neon', 'gradient'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#a3e635"/>
              <stop offset="50%" stop-color="#22d3ee"/>
              <stop offset="100%" stop-color="#818cf8"/>
            </linearGradient>
          </defs>
          <path d="M40 12 H60 V34 L79 23 L89 40 L70 50 L89 60 L79 77 L60 66 V88 H40 V66 L21 77 L11 60 L30 50 L11 40 L21 23 L40 34 Z" fill="none" stroke="url(#lg_g2)" stroke-width="3" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'lg-cyber-globe',
        name: 'Laser Wire Globe',
        keywords: ['laser', 'globe', 'world', 'grid', 'y2k', 'cyan'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g3" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#22d3ee"/>
              <stop offset="60%" stop-color="#818cf8"/>
              <stop offset="100%" stop-color="#f472b6"/>
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="38" fill="none" stroke="url(#lg_g3)" stroke-width="3"/>
          <ellipse cx="50" cy="50" rx="18" ry="38" fill="none" stroke="url(#lg_g3)" stroke-width="2.5"/>
          <line x1="12" y1="50" x2="88" y2="50" stroke="url(#lg_g3)" stroke-width="2.5"/>
          <path d="M18 32 Q50 40 82 32 M18 68 Q50 60 82 68" fill="none" stroke="url(#lg_g3)" stroke-width="2.2"/>
        </svg>`,
      },
      {
        id: 'lg-prism-sparkle',
        name: 'Holographic Prism Star',
        keywords: ['holographic', 'prism', 'star', 'sparkle', 'iridescent'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g4" x1="10%" y1="0%" x2="90%" y2="100%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="30%" stop-color="#f472b6"/>
              <stop offset="65%" stop-color="#818cf8"/>
              <stop offset="100%" stop-color="#22d3ee"/>
            </linearGradient>
          </defs>
          <path d="M50 6 C52 36 64 48 94 50 C64 52 52 64 50 94 C48 64 36 52 6 50 C36 48 48 36 50 6 Z" fill="url(#lg_g4)"/>
        </svg>`,
      },
      {
        id: 'lg-holo-blob',
        name: 'Iridescent Cloud Blob',
        keywords: ['holographic', 'blob', 'cloud', 'gradient', 'iridescent'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g5" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#e879f9"/>
              <stop offset="45%" stop-color="#818cf8"/>
              <stop offset="100%" stop-color="#22d3ee"/>
            </linearGradient>
          </defs>
          <path d="M36 22 C48 12 68 18 70 34 C86 38 88 60 72 68 C68 84 44 88 34 74 C16 74 12 52 24 42 C18 28 26 24 36 22 Z" fill="url(#lg_g5)"/>
        </svg>`,
      },
      {
        id: 'lg-holo-foil-card',
        name: 'Holographic Foil Plate',
        keywords: ['holographic', 'foil', 'card', 'iridescent', 'rectangle'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g6" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#c4b5fd"/>
              <stop offset="25%" stop-color="#fbcfe8"/>
              <stop offset="50%" stop-color="#a5f3fc"/>
              <stop offset="75%" stop-color="#bbf7d0"/>
              <stop offset="100%" stop-color="#c084fc"/>
            </linearGradient>
          </defs>
          <rect x="12" y="20" width="76" height="60" rx="8" fill="url(#lg_g6)"/>
          <path d="M12 52 Q42 20 88 46 L88 68 Q48 40 12 72 Z" fill="#ffffff" fill-opacity="0.32"/>
        </svg>`,
      },
      {
        id: 'lg-holo-triangle',
        name: 'Iridescent Prism Triangle',
        keywords: ['holographic', 'triangle', 'prism', 'geometric'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g7" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stop-color="#f9a8d4"/>
              <stop offset="35%" stop-color="#a5f3fc"/>
              <stop offset="70%" stop-color="#c4b5fd"/>
              <stop offset="100%" stop-color="#6ee7b7"/>
            </linearGradient>
          </defs>
          <polygon points="50,12 88,84 12,84" fill="url(#lg_g7)"/>
          <polygon points="50,12 68,84 36,84" fill="#ffffff" fill-opacity="0.24"/>
        </svg>`,
      },
      {
        id: 'lg-laser-burst',
        name: 'Laser Burst Seal',
        keywords: ['laser', 'burst', 'seal', 'badge', 'gradient', 'sunset'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lg_g8" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fde047"/>
              <stop offset="50%" stop-color="#fb7185"/>
              <stop offset="100%" stop-color="#a855f7"/>
            </linearGradient>
          </defs>
          <polygon points="50,6 58,20 72,11 73,27 89,26 82,41 95,50 82,59 89,74 73,73 72,89 58,80 50,94 42,80 28,89 27,73 11,74 18,59 5,50 18,41 11,26 27,27 28,11 42,20" fill="url(#lg_g8)"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 2. BAUHAUS VECTOR (Mid-Century Swiss Geometric Tiles)
  // =========================================================================
  {
    id: 'bauhaus-vector',
    title: 'Bauhaus Vector',
    subtitle: 'Swiss geometric tiles & mid-century forms',
    accentColor: '#e8a838',
    badge: 'SWISS',
    items: [
      {
        id: 'bh-wave-tile',
        name: 'Bauhaus Arc Tile',
        keywords: ['bauhaus', 'swiss', 'geometric', 'tile', 'retro', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <rect x="10" y="10" width="80" height="80" fill="#f2ebd9"/>
          <path d="M10 10 H50 A40 40 0 0 0 90 50 V90 H50 A40 40 0 0 0 10 50 Z" fill="#d94e34"/>
          <path d="M50 10 H90 V50 A40 40 0 0 1 50 10 Z" fill="#2d8a7e"/>
          <path d="M10 50 A40 40 0 0 1 50 90 H10 Z" fill="#2d8a7e"/>
        </svg>`,
      },
      {
        id: 'bh-quad-pinwheel',
        name: 'Swiss Quad Pinwheel',
        keywords: ['bauhaus', 'pinwheel', 'quad', 'swiss', 'geometric'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <rect x="10" y="10" width="80" height="80" fill="#f2ebd9"/>
          <path d="M50 14 A36 36 0 0 1 86 50 H50 Z" fill="#e8a838"/>
          <path d="M86 50 A36 36 0 0 1 50 86 V50 Z" fill="#e8a838"/>
          <path d="M50 86 A36 36 0 0 1 14 50 H50 Z" fill="#d94e34"/>
          <path d="M14 50 A36 36 0 0 1 50 14 V50 Z" fill="#e8a838"/>
          <polygon points="14,50 50,14 50,50" fill="#d94e34"/>
        </svg>`,
      },
      {
        id: 'bh-diamond-corners',
        name: 'Bauhaus Star Negative',
        keywords: ['bauhaus', 'star', 'negative', 'diamond', 'teal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M10 10 H50 A40 40 0 0 1 10 50 Z" fill="#e8a838"/>
          <path d="M90 10 V50 A40 40 0 0 1 50 10 Z" fill="#2d8a7e"/>
          <path d="M90 90 H50 A40 40 0 0 1 90 50 Z" fill="#e8a838"/>
          <path d="M10 90 V50 A40 40 0 0 1 50 90 Z" fill="#2d8a7e"/>
        </svg>`,
      },
      {
        id: 'bh-arch-dome',
        name: 'Mid-Century Arch Dome',
        keywords: ['bauhaus', 'arch', 'dome', 'retro', 'architecture'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M14 52 A36 36 0 0 1 86 52 Z" fill="#f2ebd9"/>
          <path d="M32 52 A18 18 0 0 1 68 52 Z" fill="#111111"/>
          <rect x="14" y="52" width="36" height="36" fill="#e8a838"/>
          <rect x="50" y="52" width="36" height="36" fill="#d94e34"/>
        </svg>`,
      },
      {
        id: 'bh-bowtie',
        name: 'Geometric Bowtie Emblem',
        keywords: ['bauhaus', 'bowtie', 'emblem', 'geometric', 'retro'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="12,18 46,50 12,82" fill="#2d8a7e"/>
          <polygon points="88,18 54,50 88,82" fill="#2d8a7e"/>
          <circle cx="50" cy="30" r="18" fill="#d94e34"/>
          <circle cx="50" cy="70" r="18" fill="#d94e34"/>
        </svg>`,
      },
      {
        id: 'bh-tulip-cup',
        name: 'Bauhaus Tulip Bowl',
        keywords: ['bauhaus', 'tulip', 'bowl', 'geometric', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M18 52 A32 32 0 0 0 82 52 Z" fill="#d94e34"/>
          <path d="M18 52 V22 A30 30 0 0 1 50 52 Z" fill="#e8a838"/>
          <path d="M82 52 V22 A30 30 0 0 0 50 52 Z" fill="#e8a838"/>
        </svg>`,
      },
      {
        id: 'bh-layered-crescents',
        name: 'Layered Kinetic Arcs',
        keywords: ['bauhaus', 'crescent', 'layered', 'kinetic', 'swiss'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M48 16 A34 34 0 0 0 48 84 Z" fill="#f2ebd9"/>
          <path d="M64 16 A34 34 0 0 0 64 84 Z" fill="#e8a838"/>
          <path d="M80 16 A34 34 0 0 0 80 84 Z" fill="#d94e34"/>
        </svg>`,
      },
      {
        id: 'bh-blossom-quad',
        name: 'Bauhaus Four-Petal Tile',
        keywords: ['bauhaus', 'blossom', 'flower', 'tile', 'geometric'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="34" cy="34" r="20" fill="#e8a838"/>
          <circle cx="66" cy="34" r="20" fill="#2d8a7e"/>
          <circle cx="34" cy="66" r="20" fill="#d94e34"/>
          <circle cx="66" cy="66" r="20" fill="#e8a838"/>
          <polygon points="50,24 76,50 50,76 24,50" fill="#f2ebd9"/>
          <circle cx="50" cy="50" r="10" fill="#d94e34"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 3. DIFFUSION AURA (Soft Gaussian-Blur Halos & Ethereal Orbs)
  // =========================================================================
  {
    id: 'diffusion-aura',
    title: 'Diffusion Aura',
    subtitle: 'Soft blurred halos, light orbs & dreamy fades',
    accentColor: '#f472b6',
    badge: 'AURA',
    items: [
      {
        id: 'da-solar-halo',
        name: 'Solar Aura Orb',
        keywords: ['aura', 'diffusion', 'blur', 'orb', 'sun', 'glow'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <radialGradient id="da_g1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#fb923c" stop-opacity="1"/>
              <stop offset="55%" stop-color="#facc15" stop-opacity="0.85"/>
              <stop offset="100%" stop-color="#facc15" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="url(#da_g1)"/>
        </svg>`,
      },
      {
        id: 'da-pink-mist',
        name: 'Rose Mist Aura',
        keywords: ['aura', 'diffusion', 'pink', 'blur', 'glow', 'soft'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <radialGradient id="da_g2" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#f9a8d4" stop-opacity="1"/>
              <stop offset="50%" stop-color="#ec4899" stop-opacity="0.7"/>
              <stop offset="100%" stop-color="#ec4899" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="url(#da_g2)"/>
        </svg>`,
      },
      {
        id: 'da-cobalt-core',
        name: 'Cobalt Violet Halo',
        keywords: ['aura', 'cobalt', 'blue', 'violet', 'blur', 'diffusion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <radialGradient id="da_g3" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#f9a8d4" stop-opacity="1"/>
              <stop offset="32%" stop-color="#6366f1" stop-opacity="0.85"/>
              <stop offset="72%" stop-color="#1d4ed8" stop-opacity="0.5"/>
              <stop offset="100%" stop-color="#1e3a8a" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="46" fill="url(#da_g3)"/>
        </svg>`,
      },
      {
        id: 'da-dual-coral',
        name: 'Dual Coral Eclipse',
        keywords: ['aura', 'eclipse', 'coral', 'dual', 'blur', 'diffusion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <filter id="da_f4" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5"/>
            </filter>
          </defs>
          <circle cx="42" cy="44" r="24" fill="#fb7185" fill-opacity="0.85" filter="url(#da_f4)"/>
          <circle cx="58" cy="56" r="24" fill="#fb923c" fill-opacity="0.85" filter="url(#da_f4)"/>
        </svg>`,
      },
      {
        id: 'da-ice-eclipse',
        name: 'Glacier Eclipse Orb',
        keywords: ['aura', 'glacier', 'ice', 'blue', 'eclipse', 'diffusion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="da_g5" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#bae6fd" stop-opacity="1"/>
              <stop offset="65%" stop-color="#38bdf8" stop-opacity="0.6"/>
              <stop offset="100%" stop-color="#0284c7" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <circle cx="48" cy="50" r="38" fill="url(#da_g5)"/>
        </svg>`,
      },
      {
        id: 'da-crimson-prism',
        name: 'Crimson Fade Triangle',
        keywords: ['aura', 'crimson', 'red', 'triangle', 'gradient', 'diffusion'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="da_g6" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ef4444" stop-opacity="0.95"/>
              <stop offset="55%" stop-color="#f43f5e" stop-opacity="0.45"/>
              <stop offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <polygon points="50,12 88,84 12,84" fill="url(#da_g6)"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 4. ABSTRACT OP-ART & HALFTONE (Striped Spheres, Dot Matrices, Grids)
  // =========================================================================
  {
    id: 'abstract-op-art',
    title: 'Op-Art & Halftone',
    subtitle: 'Halftone grids, striped spheres & kinetic loops',
    accentColor: '#c084fc',
    badge: 'OP-ART',
    items: [
      {
        id: 'op-halftone-fade',
        name: 'Gold Halftone Matrix',
        keywords: ['halftone', 'dots', 'matrix', 'grid', 'opart', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="#fde68a">
            <circle cx="20" cy="82" r="4.5"/><circle cx="35" cy="82" r="4.5"/><circle cx="50" cy="82" r="4.5"/><circle cx="65" cy="82" r="4.5"/><circle cx="80" cy="82" r="4.5"/>
            <circle cx="20" cy="66" r="3.6"/><circle cx="35" cy="66" r="3.6"/><circle cx="50" cy="66" r="3.6"/><circle cx="65" cy="66" r="3.6"/><circle cx="80" cy="66" r="3.6"/>
            <circle cx="20" cy="50" r="2.7"/><circle cx="35" cy="50" r="2.7"/><circle cx="50" cy="50" r="2.7"/><circle cx="65" cy="50" r="2.7"/><circle cx="80" cy="50" r="2.7"/>
            <circle cx="20" cy="34" r="1.9"/><circle cx="35" cy="34" r="1.9"/><circle cx="50" cy="34" r="1.9"/><circle cx="65" cy="34" r="1.9"/><circle cx="80" cy="34" r="1.9"/>
            <circle cx="20" cy="18" r="1.2"/><circle cx="35" cy="18" r="1.2"/><circle cx="50" cy="18" r="1.2"/><circle cx="65" cy="18" r="1.2"/><circle cx="80" cy="18" r="1.2"/>
          </g>
        </svg>`,
      },
      {
        id: 'op-striped-disc',
        name: 'Violet Striped Disc',
        keywords: ['striped', 'disc', 'sphere', 'retro', 'opart', 'vaporwave'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <clipPath id="op_c2"><circle cx="50" cy="50" r="38"/></clipPath>
          </defs>
          <g clip-path="url(#op_c2)" fill="#818cf8">
            <rect x="10" y="12" width="80" height="4"/>
            <rect x="10" y="20" width="80" height="4.5"/>
            <rect x="10" y="29" width="80" height="5"/>
            <rect x="10" y="39" width="80" height="5.5"/>
            <rect x="10" y="50" width="80" height="6"/>
            <rect x="10" y="62" width="80" height="7"/>
            <rect x="10" y="74" width="80" height="14"/>
          </g>
        </svg>`,
      },
      {
        id: 'op-concentric-c',
        name: 'Concentric C-Rings',
        keywords: ['concentric', 'rings', 'spiral', 'opart', 'pink'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="none" stroke="#f0abfc" stroke-width="3.2" stroke-linecap="round">
            <path d="M22 36 A32 32 0 1 1 22 64"/>
            <path d="M29 39 A24 24 0 1 1 29 61"/>
            <path d="M36 42 A16 16 0 1 1 36 58"/>
            <path d="M43 45 A8 8 0 1 1 43 55"/>
          </g>
        </svg>`,
      },
      {
        id: 'op-ribbon-wave',
        name: 'Kinetic Wave Grid',
        keywords: ['wave', 'grid', 'kinetic', 'opart', 'cyan', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="none" stroke="#7dd3fc" stroke-width="2.5">
            <path d="M14 26 Q32 14 50 26 T86 26"/>
            <path d="M14 38 Q32 26 50 38 T86 38"/>
            <path d="M14 50 Q32 38 50 50 T86 50"/>
            <path d="M14 62 Q32 50 50 62 T86 62"/>
            <path d="M14 74 Q32 62 50 74 T86 74"/>
            <line x1="14" y1="26" x2="14" y2="74"/>
            <line x1="38" y1="20" x2="38" y2="68"/>
            <line x1="62" y1="32" x2="62" y2="80"/>
            <line x1="86" y1="26" x2="86" y2="74"/>
          </g>
        </svg>`,
      },
      {
        id: 'op-triple-rings',
        name: 'Offset Orbital Rings',
        keywords: ['orbital', 'rings', 'circles', 'wireframe', 'opart'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="none" stroke="#f59e0b" stroke-width="3">
            <circle cx="44" cy="50" r="28"/>
            <circle cx="56" cy="50" r="28" stroke="#fbbf24"/>
          </g>
        </svg>`,
      },
      {
        id: 'op-loop-squiggle',
        name: 'Bold Cream Squiggle',
        keywords: ['squiggle', 'wave', 'ribbon', 'abstract', 'loop'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M18 68 C26 24 44 24 46 58 C48 86 66 84 82 32" fill="none" stroke="#fef3c7" stroke-width="11" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 5. ACID & BEZIER (Gen-Z Lime/Pink Stars, Buzzsaws & Vector Handles)
  // =========================================================================
  {
    id: 'acid-bezier',
    title: 'Acid & Bezier',
    subtitle: 'Acid lime flares, buzzsaws & vector node motifs',
    accentColor: '#c4f135',
    badge: 'ACID',
    items: [
      {
        id: 'ab-lime-star',
        name: 'Acid Razor Star',
        keywords: ['acid', 'lime', 'star', 'y2k', 'brutalist', 'flare'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 4 L56 44 L96 50 L56 56 L50 96 L44 56 L4 50 L44 44 Z" fill="#c4f135"/>
        </svg>`,
      },
      {
        id: 'ab-pink-buzzsaw',
        name: 'Coral Pinwheel Saw',
        keywords: ['acid', 'buzzsaw', 'pinwheel', 'pink', 'brutalist'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 10 Q64 26 56 36 Q74 20 82 32 Q66 44 62 48 Q86 42 88 56 Q70 58 64 62 Q82 74 72 84 Q58 70 54 66 Q58 88 44 90 Q42 72 38 66 Q26 84 16 74 Q30 60 34 56 Q12 60 10 46 Q28 44 34 40 Q18 26 28 16 Q42 30 46 34 Q42 12 50 10 Z" fill="#ff8fa3"/>
        </svg>`,
      },
      {
        id: 'ab-lime-flower',
        name: 'Acid 6-Petal Daisy',
        keywords: ['acid', 'lime', 'flower', 'daisy', 'y2k'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="#c4f135">
            <ellipse cx="50" cy="24" rx="9" ry="20"/>
            <ellipse cx="50" cy="76" rx="9" ry="20"/>
            <ellipse cx="50" cy="24" rx="9" ry="20" transform="rotate(60 50 50)"/>
            <ellipse cx="50" cy="76" rx="9" ry="20" transform="rotate(60 50 50)"/>
            <ellipse cx="50" cy="24" rx="9" ry="20" transform="rotate(120 50 50)"/>
            <ellipse cx="50" cy="76" rx="9" ry="20" transform="rotate(120 50 50)"/>
          </g>
        </svg>`,
      },
      {
        id: 'ab-bezier-badge',
        name: 'Vector Node Badge',
        keywords: ['bezier', 'vector', 'node', 'anchor', 'acid', 'design'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <rect x="16" y="64" width="68" height="20" fill="#c4f135"/>
          <circle cx="64" cy="52" r="14" fill="#ff8fa3"/>
          <circle cx="44" cy="40" r="24" fill="none" stroke="#ffffff" stroke-width="1.8"/>
          <line x1="22" y1="16" x2="66" y2="16" stroke="#ffffff" stroke-width="1.5"/>
          <rect x="41" y="13" width="6" height="6" fill="#ffffff"/>
          <circle cx="22" cy="16" r="3" fill="#c4f135"/>
          <circle cx="66" cy="16" r="3" fill="#c4f135"/>
        </svg>`,
      },
      {
        id: 'ab-white-asterisk',
        name: 'Sharp 8-Point Burst',
        keywords: ['asterisk', 'star', 'burst', 'white', 'sharp', 'swiss'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 6 L54 42 L82 18 L58 46 L94 50 L58 54 L82 82 L54 58 L50 94 L46 58 L18 82 L42 54 L6 50 L42 46 L18 18 L46 42 Z" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'ab-lime-swirl',
        name: 'Acid Vortex Blob',
        keywords: ['acid', 'vortex', 'swirl', 'lime', 'y2k'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 12 C68 12 66 34 80 34 C92 34 88 54 74 58 C84 72 68 88 54 78 C46 92 26 86 30 70 C14 70 12 50 26 44 C18 28 34 14 50 12 Z" fill="#c4f135"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 6. PASTEL ABSTRACT SHAPES (Organic Soft UI & Editorial Silhouettes)
  // =========================================================================
  {
    id: 'pastel-abstract',
    title: 'Pastel Abstract',
    subtitle: 'Soft organic blobs, scalloped pills & arches',
    accentColor: '#d8b4e2',
    badge: 'SOFT',
    items: [
      {
        id: 'pa-wavy-pillow',
        name: 'Coral Wavy Pillow',
        keywords: ['pastel', 'blob', 'wavy', 'coral', 'abstract', 'shape'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M26 16 C38 16 42 24 50 24 C58 24 62 16 74 16 C84 16 84 30 80 38 C76 46 76 54 80 62 C84 70 84 84 74 84 C62 84 58 76 50 76 C42 76 38 84 26 84 C16 84 16 70 20 62 C24 54 24 46 20 38 C16 30 16 16 26 16 Z" fill="#ff9a8b"/>
        </svg>`,
      },
      {
        id: 'pa-triple-pill',
        name: 'Lavender Scallop Pill',
        keywords: ['pastel', 'scallop', 'pill', 'lavender', 'abstract'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <ellipse cx="28" cy="50" rx="16" ry="26" fill="#b8a9f5"/>
          <ellipse cx="50" cy="50" rx="16" ry="28" fill="#b8a9f5"/>
          <ellipse cx="72" cy="50" rx="16" ry="26" fill="#b8a9f5"/>
        </svg>`,
      },
      {
        id: 'pa-peanut',
        name: 'Terracotta Peanut Blob',
        keywords: ['pastel', 'peanut', 'blob', 'terracotta', 'organic'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M30 32 C42 32 44 40 50 40 C56 40 58 32 70 32 C82 32 88 40 88 50 C88 60 82 68 70 68 C58 68 56 60 50 60 C44 60 42 68 30 68 C18 68 12 60 12 50 C12 40 18 32 30 32 Z" fill="#d95338"/>
        </svg>`,
      },
      {
        id: 'pa-sky-leaf',
        name: 'Sky Tear Squircle',
        keywords: ['pastel', 'sky', 'blue', 'leaf', 'squircle', 'shape'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M46 14 H86 V54 C86 74 72 86 52 86 H14 V46 C14 26 26 14 46 14 Z" fill="#9be3f8"/>
        </svg>`,
      },
      {
        id: 'pa-hourglass',
        name: 'Cream Hourglass',
        keywords: ['pastel', 'hourglass', 'cream', 'geometric', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M16 14 H84 A34 34 0 0 1 16 14 Z" fill="#f4f3d8"/>
          <path d="M16 86 H84 A34 34 0 0 0 16 86 Z" fill="#f4f3d8"/>
        </svg>`,
      },
      {
        id: 'pa-pink-bridge',
        name: 'Blush Scallop Arch',
        keywords: ['pastel', 'arch', 'pink', 'scallop', 'rainbow'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M14 70 A36 36 0 0 1 86 70 A12 12 0 0 1 62 70 A12 12 0 0 1 38 70 A12 12 0 0 1 14 70 Z" fill="#f9b4c9"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 7. PAPER-CUT EMBOSSING (Crisp Off-White Editorial Cutout Marks)
  // =========================================================================
  {
    id: 'paper-cut-emboss',
    title: 'Paper-Cut Emboss',
    subtitle: 'Editorial Swiss negative-space & glyph marks',
    accentColor: '#e8e6df',
    badge: 'EDITORIAL',
    items: [
      {
        id: 'pc-star-square',
        name: 'Negative Star Cutout',
        keywords: ['papercut', 'editorial', 'star', 'negative', 'swiss', 'white'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path fill-rule="evenodd" d="M12 12 H88 V88 H12 Z M50 18 C50 42 58 50 82 50 C58 50 50 58 50 82 C50 58 42 50 18 50 C42 50 50 42 50 18 Z" fill="#e8e6df"/>
        </svg>`,
      },
      {
        id: 'pc-circle-square',
        name: 'Negative Circle Cutout',
        keywords: ['papercut', 'editorial', 'circle', 'negative', 'swiss'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path fill-rule="evenodd" d="M12 12 H88 V88 H12 Z M50 16 A34 34 0 1 0 50 84 A34 34 0 1 0 50 16 Z" fill="#e8e6df"/>
        </svg>`,
      },
      {
        id: 'pc-orbital-sparkle',
        name: 'Editorial Orbit Sparkle',
        keywords: ['papercut', 'orbit', 'sparkle', 'editorial', 'y2k'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <ellipse cx="48" cy="58" rx="34" ry="14" fill="none" stroke="#e8e6df" stroke-width="2" transform="rotate(-18 48 58)"/>
          <path d="M58 14 C58 28 62 32 76 32 C62 32 58 36 58 50 C58 36 54 32 40 32 C54 32 58 28 58 14 Z" fill="#e8e6df"/>
        </svg>`,
      },
      {
        id: 'pc-crescent-star',
        name: 'Crescent & Star Emblem',
        keywords: ['papercut', 'moon', 'crescent', 'star', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M56 16 A34 34 0 1 0 82 68 A26 26 0 1 1 56 16 Z" fill="#e8e6df"/>
          <path d="M68 24 C68 35 72 39 83 39 C72 39 68 43 68 54 C68 43 64 39 53 39 C64 39 68 35 68 24 Z" fill="#e8e6df"/>
        </svg>`,
      },
      {
        id: 'pc-star-matrix',
        name: 'Dot-Grid Starfield',
        keywords: ['papercut', 'grid', 'matrix', 'stars', 'swiss', 'pattern'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="#e8e6df">
            <circle cx="26" cy="26" r="10"/><circle cx="50" cy="26" r="10"/><circle cx="74" cy="26" r="10"/>
            <circle cx="26" cy="50" r="10"/><circle cx="50" cy="50" r="10"/><circle cx="74" cy="50" r="10"/>
            <circle cx="26" cy="74" r="10"/><circle cx="50" cy="74" r="10"/><circle cx="74" cy="74" r="10"/>
          </g>
        </svg>`,
      },
      {
        id: 'pc-four-clover',
        name: 'Editorial Four-Clover',
        keywords: ['papercut', 'clover', 'flower', 'editorial', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="#e8e6df">
            <circle cx="36" cy="36" r="18"/><circle cx="64" cy="36" r="18"/>
            <circle cx="36" cy="64" r="18"/><circle cx="64" cy="64" r="18"/>
          </g>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 8. RETRO OS & DOODLE (Browser Windows, Sticky Notes & Scribbles)
  // =========================================================================
  {
    id: 'retro-os-doodle',
    title: 'Retro OS & Doodle',
    subtitle: 'Browser windows, taped notes & playful strokes',
    accentColor: '#60a5fa',
    badge: 'RETRO',
    items: [
      {
        id: 'rd-browser-window',
        name: 'Retro OS Window',
        keywords: ['retro', 'browser', 'window', 'os', 'ui', 'doodle'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <rect x="14" y="20" width="76" height="64" rx="5" fill="#18181b"/>
          <rect x="10" y="16" width="76" height="64" rx="5" fill="#faf5e8" stroke="#18181b" stroke-width="2.5"/>
          <path d="M10 21 A5 5 0 0 1 15 16 H81 A5 5 0 0 1 86 21 V30 H10 Z" fill="#60a5fa" stroke="#18181b" stroke-width="2.5"/>
          <circle cx="19" cy="23" r="2.2" fill="#f87171"/>
          <circle cx="27" cy="23" r="2.2" fill="#facc15"/>
          <circle cx="35" cy="23" r="2.2" fill="#4ade80"/>
        </svg>`,
      },
      {
        id: 'rd-taped-note',
        name: 'Taped Pink Note',
        keywords: ['note', 'sticky', 'tape', 'pink', 'doodle', 'scrapbook'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <rect x="18" y="26" width="68" height="52" rx="6" fill="#18181b"/>
          <rect x="14" y="22" width="68" height="52" rx="6" fill="#f4a6c8" stroke="#18181b" stroke-width="2.5"/>
          <rect x="8" y="18" width="28" height="9" rx="2" fill="#fef3c7" stroke="#18181b" stroke-width="2" transform="rotate(-32 22 22)"/>
        </svg>`,
      },
      {
        id: 'rd-loop-scribble',
        name: 'Curly Loop Scribble',
        keywords: ['doodle', 'scribble', 'loop', 'stroke', 'coral'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M12 56 C20 34 38 34 36 54 C34 68 20 62 28 46 C38 28 58 32 54 54 C50 68 38 62 48 44 C58 26 80 30 88 54" fill="none" stroke="#fb923c" stroke-width="5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'rd-zigzag-stroke',
        name: 'Doodle Zigzag Ribbon',
        keywords: ['doodle', 'zigzag', 'stroke', 'pink', 'accent'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polyline points="10,58 22,40 36,58 50,40 64,58 78,40 90,58" fill="none" stroke="#f9a8d4" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'rd-doodle-arrow',
        name: 'Olive Shadow Arrow',
        keywords: ['doodle', 'arrow', 'pointer', 'olive', 'retro'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M84 56 L36 44 L44 26 L16 44 L36 72 L40 54 L82 64 Z" fill="#18181b" transform="translate(3,3)"/>
          <path d="M84 56 L36 44 L44 26 L16 44 L36 72 L40 54 L82 64 Z" fill="#84a92c" stroke="#18181b" stroke-width="2.5" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'rd-daisy-outline',
        name: 'Cream Doodle Daisy',
        keywords: ['doodle', 'daisy', 'flower', 'outline', 'cream'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="none" stroke="#faf5e8" stroke-width="3.2">
            <ellipse cx="50" cy="24" rx="7" ry="18"/>
            <ellipse cx="50" cy="76" rx="7" ry="18"/>
            <ellipse cx="50" cy="24" rx="7" ry="18" transform="rotate(45 50 50)"/>
            <ellipse cx="50" cy="76" rx="7" ry="18" transform="rotate(45 50 50)"/>
            <ellipse cx="50" cy="24" rx="7" ry="18" transform="rotate(90 50 50)"/>
            <ellipse cx="50" cy="76" rx="7" ry="18" transform="rotate(90 50 50)"/>
            <ellipse cx="50" cy="24" rx="7" ry="18" transform="rotate(135 50 50)"/>
            <ellipse cx="50" cy="76" rx="7" ry="18" transform="rotate(135 50 50)"/>
          </g>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 9. NOISE GLOW SHAPES (Neon-Rim & Luminous Gradient Geometry)
  // =========================================================================
  {
    id: 'noise-glow-shapes',
    title: 'Noise Glow Shapes',
    subtitle: 'Luminous neon rims, glowing arches & cylinders',
    accentColor: '#fb7185',
    badge: 'GLOW',
    items: [
      {
        id: 'ng-neon-arch',
        name: 'Neon Rim Arch',
        keywords: ['glow', 'neon', 'arch', 'orange', 'rim', 'noise'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <filter id="ng_f1" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="3.5" result="b"/>
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          <path d="M22 86 V48 A28 28 0 0 1 78 48 V86 Z" fill="#1f2937" stroke="#f97316" stroke-width="5" filter="url(#ng_f1)"/>
        </svg>`,
      },
      {
        id: 'ng-glow-clover',
        name: 'Aura Four-Lobe Blob',
        keywords: ['glow', 'clover', 'blob', 'purple', 'gradient', 'noise'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <radialGradient id="ng_g2" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="45%" stop-color="#f472b6"/>
              <stop offset="100%" stop-color="#6366f1"/>
            </radialGradient>
          </defs>
          <path d="M50 18 C64 8 86 18 82 38 C94 52 84 82 62 78 C50 92 18 86 22 62 C8 48 16 18 38 22 C44 18 46 20 50 18 Z" fill="url(#ng_g2)"/>
        </svg>`,
      },
      {
        id: 'ng-gradient-cylinder',
        name: 'Iridescent 3D Cylinder',
        keywords: ['glow', 'cylinder', 'pillar', 'gradient', 'purple', '3d'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="ng_g3" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#818cf8"/>
              <stop offset="50%" stop-color="#e879f9"/>
              <stop offset="100%" stop-color="#fb923c"/>
            </linearGradient>
          </defs>
          <rect x="28" y="20" width="44" height="60" rx="8" fill="url(#ng_g3)"/>
          <ellipse cx="50" cy="20" rx="22" ry="7" fill="#fbcfe8"/>
          <ellipse cx="50" cy="80" rx="22" ry="7" fill="#a855f7"/>
        </svg>`,
      },
      {
        id: 'ng-neon-heart',
        name: 'Neon Rim Heart',
        keywords: ['glow', 'heart', 'neon', 'coral', 'love'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <filter id="ng_f4" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="3" result="b"/>
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          <path d="M50 84 C22 64 12 46 16 30 C20 16 36 14 50 28 C64 14 80 16 84 30 C88 46 78 64 50 84 Z" fill="#64748b" stroke="#f97316" stroke-width="5" filter="url(#ng_f4)"/>
        </svg>`,
      },
      {
        id: 'ng-luminous-petal',
        name: 'Luminous Gradient Petal',
        keywords: ['glow', 'petal', 'leaf', 'gradient', 'sunset'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="ng_g5" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#818cf8"/>
              <stop offset="50%" stop-color="#f472b6"/>
              <stop offset="100%" stop-color="#fb923c"/>
            </linearGradient>
          </defs>
          <path d="M50 10 C78 30 78 70 50 90 C22 70 22 30 50 10 Z" fill="url(#ng_g5)"/>
        </svg>`,
      },
      {
        id: 'ng-sunset-arc',
        name: 'Sunset Neon Arc',
        keywords: ['glow', 'arc', 'rainbow', 'sunset', 'gradient'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="ng_g6" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#f472b6"/>
              <stop offset="50%" stop-color="#fb923c"/>
              <stop offset="100%" stop-color="#fef08a"/>
            </linearGradient>
          </defs>
          <path d="M16 74 A34 34 0 0 1 84 74" fill="none" stroke="url(#ng_g6)" stroke-width="11" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 10. PROMO & MARKETING STICKERS (SALE, WOW, Megaphone, Cursors)
  // =========================================================================
  {
    id: 'promo-marketing',
    title: 'Promo & Marketing',
    subtitle: 'High-converting sale bursts, arrows & callouts',
    accentColor: '#facc15',
    badge: 'PROMO',
    items: [
      {
        id: 'pm-sale-burst',
        name: 'SALE Starburst Sticker',
        keywords: ['sale', 'promo', 'marketing', 'badge', 'burst', 'discount'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,6 59,22 76,12 76,30 94,30 84,46 96,58 78,66 84,84 66,80 56,95 44,80 26,86 30,68 12,62 24,48 14,32 32,30 34,12 46,22" fill="#f43f5e" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
          <text x="50" y="57" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="22" fill="#ffffff">SALE</text>
        </svg>`,
      },
      {
        id: 'pm-wow-cloud',
        name: 'WOW Comic Callout',
        keywords: ['wow', 'promo', 'comic', 'callout', 'marketing', 'sticker'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M22 68 C10 64 10 46 22 42 C20 26 38 18 50 28 C62 16 82 26 78 44 C90 48 88 68 74 70 C68 82 48 84 40 74 C30 80 20 76 22 68 Z" fill="#facc15" stroke="#18181b" stroke-width="2.5"/>
          <text x="50" y="58" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="22" fill="#ef4444" stroke="#ffffff" stroke-width="1">WOW</text>
        </svg>`,
      },
      {
        id: 'pm-double-chevron',
        name: 'Bold Yellow Chevrons',
        keywords: ['arrow', 'chevron', 'promo', 'cta', 'yellow', 'swipe'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="18,16 42,16 64,50 42,84 18,84 40,50" fill="#facc15"/>
          <polygon points="48,16 72,16 94,50 72,84 48,84 70,50" fill="#eab308"/>
        </svg>`,
      },
      {
        id: 'pm-neon-cursor',
        name: 'Acid Pointer Cursor',
        keywords: ['cursor', 'pointer', 'click', 'cta', 'acid', 'ui'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="22,14 22,82 42,64 56,88 68,82 54,58 80,56" fill="#c4f135" stroke="#18181b" stroke-width="4" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'pm-megaphone',
        name: 'Promo Megaphone',
        keywords: ['megaphone', 'announce', 'marketing', 'promo', 'launch'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M18 46 L68 24 V74 L18 54 Z" fill="#3b82f6" stroke="#18181b" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="14" y="44" width="12" height="14" rx="3" fill="#facc15" stroke="#18181b" stroke-width="2.5"/>
          <path d="M26 56 L34 78 H22 L16 58 Z" fill="#facc15" stroke="#18181b" stroke-width="2.5"/>
          <path d="M76 36 L88 28 M76 50 H92 M76 64 L88 72" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'pm-pill-badge',
        name: 'Two-Tone Capsule Sticker',
        keywords: ['pill', 'capsule', 'sticker', 'pop', 'promo', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g transform="rotate(-18 50 50)">
            <path d="M14 50 A20 20 0 0 1 34 30 H50 V70 H34 A20 20 0 0 1 14 50 Z" fill="#ff5a45" stroke="#18181b" stroke-width="3"/>
            <path d="M50 30 H66 A20 20 0 0 1 66 70 H50 Z" fill="#fde047" stroke="#18181b" stroke-width="3"/>
          </g>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 11. LIQUID CHROME & Y2K (Metallic Cyber Emblems & Mercury Shapes)
  // =========================================================================
  {
    id: 'chrome-y2k',
    title: 'Liquid Chrome & Y2K',
    subtitle: 'Metallic stars, mercury hearts & cyber crests',
    accentColor: '#e4e4e7',
    badge: 'CHROME',
    items: [
      {
        id: 'cy-chrome-star',
        name: 'Liquid Chrome Star',
        keywords: ['chrome', 'y2k', 'star', 'metallic', 'silver', 'cyber'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="cy_g1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="28%" stop-color="#a1a1aa"/>
              <stop offset="52%" stop-color="#27272a"/>
              <stop offset="74%" stop-color="#f4f4f5"/>
              <stop offset="100%" stop-color="#52525b"/>
            </linearGradient>
          </defs>
          <path d="M50 4 C52 38 62 48 96 50 C62 52 52 62 50 96 C48 62 38 52 4 50 C38 48 48 38 50 4 Z" fill="url(#cy_g1)" stroke="#ffffff" stroke-width="1.4"/>
        </svg>`,
      },
      {
        id: 'cy-mercury-heart',
        name: 'Mercury Chrome Heart',
        keywords: ['chrome', 'heart', 'y2k', 'liquid', 'metallic', 'silver'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="cy_g2" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stop-color="#f4f4f5"/>
              <stop offset="35%" stop-color="#71717a"/>
              <stop offset="58%" stop-color="#18181b"/>
              <stop offset="82%" stop-color="#e4e4e7"/>
              <stop offset="100%" stop-color="#3f3f46"/>
            </linearGradient>
          </defs>
          <path d="M50 86 C26 68 12 52 12 34 C12 20 23 12 34 12 C42 12 47 17 50 23 C53 17 58 12 66 12 C77 12 88 20 88 34 C88 52 74 68 50 86 Z" fill="url(#cy_g2)" stroke="#ffffff" stroke-width="1.5"/>
          <path d="M24 30 C26 22 33 19 39 22" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
        </svg>`,
      },
      {
        id: 'cy-cyber-oval',
        name: 'Y2K Orbital Ring',
        keywords: ['y2k', 'orbit', 'ring', 'chrome', 'cyber', 'frame'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="cy_g3" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="50%" stop-color="#71717a"/>
              <stop offset="100%" stop-color="#e4e4e7"/>
            </linearGradient>
          </defs>
          <g transform="rotate(-22 50 50)">
            <ellipse cx="50" cy="50" rx="44" ry="20" fill="none" stroke="url(#cy_g3)" stroke-width="6"/>
            <ellipse cx="50" cy="50" rx="34" ry="12" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.7"/>
          </g>
          <circle cx="80" cy="34" r="6" fill="url(#cy_g3)" stroke="#ffffff" stroke-width="1"/>
        </svg>`,
      },
      {
        id: 'cy-chrome-chain',
        name: 'Industrial Chrome Link',
        keywords: ['chain', 'link', 'chrome', 'streetwear', 'metal', 'y2k'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="cy_g4" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fafafa"/>
              <stop offset="45%" stop-color="#52525b"/>
              <stop offset="100%" stop-color="#e4e4e7"/>
            </linearGradient>
          </defs>
          <g transform="rotate(-35 50 50)">
            <rect x="14" y="34" width="44" height="24" rx="12" fill="none" stroke="url(#cy_g4)" stroke-width="8"/>
            <rect x="42" y="42" width="44" height="24" rx="12" fill="none" stroke="url(#cy_g4)" stroke-width="8"/>
          </g>
        </svg>`,
      },
      {
        id: 'cy-y2k-butterfly',
        name: 'Cyber Tribal Crest',
        keywords: ['tribal', 'y2k', 'cyber', 'wings', 'chrome', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="cy_g5" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="50%" stop-color="#71717a"/>
              <stop offset="100%" stop-color="#f4f4f5"/>
            </linearGradient>
          </defs>
          <path d="M50 42 C38 22 14 14 8 28 C16 34 22 44 12 52 C24 54 34 52 44 58 C34 66 26 78 36 84 C44 78 48 68 50 60 C52 68 56 78 64 84 C74 78 66 66 56 58 C66 52 76 54 88 52 C78 44 84 34 92 28 C86 14 62 22 50 42 Z" fill="url(#cy_g5)" stroke="#ffffff" stroke-width="1.2"/>
        </svg>`,
      },
      {
        id: 'cy-chrome-globe',
        name: 'Chrome Wireframe Emblem',
        keywords: ['globe', 'chrome', 'y2k', 'world', 'silver', 'emblem'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="cy_g6" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="55%" stop-color="#71717a"/>
              <stop offset="100%" stop-color="#f4f4f5"/>
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="38" fill="none" stroke="url(#cy_g6)" stroke-width="4"/>
          <ellipse cx="50" cy="50" rx="20" ry="38" fill="none" stroke="url(#cy_g6)" stroke-width="2.5"/>
          <ellipse cx="50" cy="50" rx="38" ry="15" fill="none" stroke="url(#cy_g6)" stroke-width="2.5"/>
          <line x1="50" y1="12" x2="50" y2="88" stroke="url(#cy_g6)" stroke-width="2.5"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 12. SWISS GRID & EDITORIAL (International Typographic Style Marks)
  // =========================================================================
  {
    id: 'swiss-editorial',
    title: 'Swiss Grid & Editorial',
    subtitle: 'Crop marks, modernist arrows & modular grids',
    accentColor: '#ef4444',
    badge: 'SWISS',
    items: [
      {
        id: 'sw-crop-target',
        name: 'Registration Crosshair',
        keywords: ['swiss', 'crop', 'registration', 'editorial', 'print', 'target'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="24" fill="none" stroke="#ffffff" stroke-width="3"/>
          <line x1="50" y1="8" x2="50" y2="92" stroke="#ffffff" stroke-width="2.5"/>
          <line x1="8" y1="50" x2="92" y2="50" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="50" cy="50" r="6" fill="#ef4444"/>
        </svg>`,
      },
      {
        id: 'sw-swiss-cross',
        name: 'Swiss Modernist Cross',
        keywords: ['swiss', 'cross', 'plus', 'red', 'editorial', 'bauhaus'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <rect x="10" y="10" width="80" height="80" rx="8" fill="#ef4444"/>
          <rect x="40" y="24" width="20" height="52" fill="#ffffff"/>
          <rect x="24" y="40" width="52" height="20" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sw-arrow-cluster',
        name: 'Directional Grid Arrows',
        keywords: ['arrow', 'swiss', 'editorial', 'direction', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M18 82 L78 22 M78 22 H34 M78 22 V66" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="square"/>
        </svg>`,
      },
      {
        id: 'sw-hazard-stripes',
        name: 'Diagonal Caution Bar',
        keywords: ['hazard', 'stripes', 'diagonal', 'streetwear', 'swiss', 'industrial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40">
          <rect width="120" height="40" fill="#18181b"/>
          <polygon points="0,40 16,0 32,0 16,40" fill="#facc15"/>
          <polygon points="32,40 48,0 64,0 48,40" fill="#facc15"/>
          <polygon points="64,40 80,0 96,0 80,40" fill="#facc15"/>
          <polygon points="96,40 112,0 120,0 112,40" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'sw-index-bracket',
        name: 'Editorial Bracket Frame',
        keywords: ['bracket', 'frame', 'editorial', 'swiss', 'minimal', 'corner'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M28 14 H14 V86 H28 M72 14 H86 V86 H72" fill="none" stroke="#ffffff" stroke-width="5"/>
          <circle cx="50" cy="50" r="5" fill="#ef4444"/>
        </svg>`,
      },
      {
        id: 'sw-modular-grid',
        name: 'Bauhaus 3x3 Dot Matrix',
        keywords: ['grid', 'dots', 'swiss', 'bauhaus', 'matrix', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="22" cy="22" r="8" fill="#ffffff"/>
          <circle cx="50" cy="22" r="8" fill="#ffffff"/>
          <circle cx="78" cy="22" r="8" fill="#ef4444"/>
          <circle cx="22" cy="50" r="8" fill="#ffffff"/>
          <circle cx="50" cy="50" r="8" fill="#ef4444"/>
          <circle cx="78" cy="50" r="8" fill="#ffffff"/>
          <circle cx="22" cy="78" r="8" fill="#ef4444"/>
          <circle cx="50" cy="78" r="8" fill="#ffffff"/>
          <circle cx="78" cy="78" r="8" fill="#ffffff"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 13. STREETWEAR & GARMENT TAGS (Apparel Drop Labels & Barcodes)
  // =========================================================================
  {
    id: 'streetwear-stamps',
    title: 'Streetwear & Garment Tags',
    subtitle: 'Barcodes, care labels & limited drop stamps',
    accentColor: '#c4f135',
    badge: 'DROP',
    items: [
      {
        id: 'st-barcode-block',
        name: 'Industrial Barcode Tag',
        keywords: ['barcode', 'streetwear', 'tag', 'label', 'drop', 'apparel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80">
          <rect x="4" y="4" width="132" height="72" rx="4" fill="#ffffff"/>
          <g fill="#09090b">
            <rect x="14" y="14" width="5" height="40"/>
            <rect x="22" y="14" width="2" height="40"/>
            <rect x="28" y="14" width="7" height="40"/>
            <rect x="39" y="14" width="3" height="40"/>
            <rect x="46" y="14" width="5" height="40"/>
            <rect x="55" y="14" width="2" height="40"/>
            <rect x="61" y="14" width="8" height="40"/>
            <rect x="73" y="14" width="3" height="40"/>
            <rect x="80" y="14" width="6" height="40"/>
            <rect x="90" y="14" width="2" height="40"/>
            <rect x="96" y="14" width="5" height="40"/>
            <rect x="105" y="14" width="7" height="40"/>
            <rect x="116" y="14" width="4" height="40"/>
            <rect x="123" y="14" width="3" height="40"/>
          </g>
          <text x="70" y="68" text-anchor="middle" font-family="monospace" font-weight="700" font-size="11" fill="#09090b" letter-spacing="3">2026-DROP-01</text>
        </svg>`,
      },
      {
        id: 'st-limited-seal',
        name: 'Limited Edition Stamp',
        keywords: ['limited', 'stamp', 'seal', 'streetwear', 'drop', 'round'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" fill="none" stroke="#c4f135" stroke-width="4"/>
          <circle cx="60" cy="60" r="42" fill="none" stroke="#c4f135" stroke-width="1.5" stroke-dasharray="4 3"/>
          <text x="60" y="54" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="13" fill="#c4f135" letter-spacing="1.5">LIMITED</text>
          <text x="60" y="72" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="13" fill="#ffffff" letter-spacing="1.5">EDITION</text>
        </svg>`,
      },
      {
        id: 'st-care-icons',
        name: 'Garment Care Spec Block',
        keywords: ['care', 'wash', 'garment', 'streetwear', 'apparel', 'label'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 50">
          <rect x="3" y="3" width="134" height="44" rx="4" fill="none" stroke="#ffffff" stroke-width="2.5"/>
          <path d="M16 18 L20 34 H36 L40 18 M20 23 Q28 27 36 23" fill="none" stroke="#ffffff" stroke-width="2.2"/>
          <polygon points="58,34 68,16 78,34" fill="none" stroke="#ffffff" stroke-width="2.2"/>
          <rect x="88" y="16" width="18" height="18" fill="none" stroke="#ffffff" stroke-width="2.2"/>
          <circle cx="97" cy="25" r="5" fill="none" stroke="#ffffff" stroke-width="2"/>
          <circle cx="122" cy="25" r="9" fill="none" stroke="#ffffff" stroke-width="2.2"/>
        </svg>`,
      },
      {
        id: 'st-worldwide-globe',
        name: 'Worldwide Certified Badge',
        keywords: ['worldwide', 'globe', 'streetwear', 'badge', 'drop', 'international'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60">
          <rect x="4" y="4" width="132" height="52" rx="26" fill="#09090b" stroke="#ffffff" stroke-width="3"/>
          <circle cx="30" cy="30" r="14" fill="none" stroke="#c4f135" stroke-width="2.2"/>
          <ellipse cx="30" cy="30" rx="6" ry="14" fill="none" stroke="#c4f135" stroke-width="1.8"/>
          <line x1="16" y1="30" x2="44" y2="30" stroke="#c4f135" stroke-width="1.8"/>
          <text x="86" y="35" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="12" fill="#ffffff" letter-spacing="1">WORLDWIDE</text>
        </svg>`,
      },
      {
        id: 'st-bolt-emblem',
        name: 'High Voltage Street Emblem',
        keywords: ['bolt', 'lightning', 'energy', 'streetwear', 'acid', 'emblem'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="58,8 22,54 48,54 40,92 78,44 52,44" fill="#c4f135" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'st-size-tab',
        name: 'Woven Size Spec Label',
        keywords: ['size', 'label', 'tag', 'streetwear', 'merch', 'clothing'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70">
          <rect x="6" y="6" width="108" height="58" fill="#f5f1e8" stroke="#18181b" stroke-width="3"/>
          <line x1="6" y1="24" x2="114" y2="24" stroke="#18181b" stroke-width="2"/>
          <text x="60" y="19" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10" fill="#18181b">HEAVYWEIGHT 450GSM</text>
          <text x="60" y="50" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="22" fill="#18181b">OS / XL</text>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 14. SAAS & SOCIAL UI WIDGETS (Modern Product & Social Proof Cards)
  // =========================================================================
  {
    id: 'ui-saas-cards',
    title: 'SaaS & Social UI Widgets',
    subtitle: 'Review stars, verified pills & metric cards',
    accentColor: '#10b981',
    badge: 'UI',
    items: [
      {
        id: 'ui-five-stars',
        name: '5-Star Rating Pill',
        keywords: ['stars', 'rating', 'review', 'saas', 'social proof', 'testimonial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 54">
          <rect x="4" y="4" width="172" height="46" rx="23" fill="#18181b" stroke="#3f3f46" stroke-width="2"/>
          <g fill="#facc15" transform="translate(20, 15)">
            <polygon points="12,1 15,8 23,8 17,13 19,21 12,16 5,21 7,13 1,8 9,8"/>
            <polygon points="40,1 43,8 51,8 45,13 47,21 40,16 33,21 35,13 29,8 37,8"/>
            <polygon points="68,1 71,8 79,8 73,13 75,21 68,16 61,21 63,13 57,8 65,8"/>
            <polygon points="96,1 99,8 107,8 101,13 103,21 96,16 89,21 91,13 85,8 93,8"/>
            <polygon points="124,1 127,8 135,8 129,13 131,21 124,16 117,21 119,13 113,8 121,8"/>
          </g>
        </svg>`,
      },
      {
        id: 'ui-verified-seal',
        name: 'Verified Blue Checkmark',
        keywords: ['verified', 'check', 'badge', 'social', 'trust', 'blue'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 8 L61 17 L75 15 L80 28 L92 36 L88 50 L92 64 L80 72 L75 85 L61 83 L50 92 L39 83 L25 85 L20 72 L8 64 L12 50 L8 36 L20 28 L25 15 L39 17 Z" fill="#38bdf8"/>
          <path d="M34 51 L45 62 L68 38" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'ui-live-pill',
        name: 'Live Now Status Pill',
        keywords: ['live', 'stream', 'status', 'pill', 'social', 'red'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 50">
          <rect x="4" y="4" width="122" height="42" rx="21" fill="#ef4444"/>
          <circle cx="30" cy="25" r="7" fill="#ffffff"/>
          <text x="76" y="31" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="18" fill="#ffffff" letter-spacing="2">LIVE</text>
        </svg>`,
      },
      {
        id: 'ui-audio-wave',
        name: 'Podcast Audio Waveform',
        keywords: ['audio', 'waveform', 'podcast', 'music', 'voice', 'player'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 60">
          <rect x="4" y="4" width="172" height="52" rx="26" fill="#18181b" stroke="#ffffff" stroke-width="2" stroke-opacity="0.2"/>
          <polygon points="28,20 28,40 44,30" fill="#a855f7"/>
          <g fill="#ffffff" opacity="0.9">
            <rect x="56" y="24" width="4" height="12" rx="2"/>
            <rect x="65" y="16" width="4" height="28" rx="2"/>
            <rect x="74" y="20" width="4" height="20" rx="2"/>
            <rect x="83" y="12" width="4" height="36" rx="2" fill="#a855f7"/>
            <rect x="92" y="18" width="4" height="24" rx="2" fill="#a855f7"/>
            <rect x="101" y="14" width="4" height="32" rx="2" fill="#a855f7"/>
            <rect x="110" y="22" width="4" height="16" rx="2"/>
            <rect x="119" y="16" width="4" height="28" rx="2"/>
            <rect x="128" y="24" width="4" height="12" rx="2"/>
            <rect x="137" y="19" width="4" height="22" rx="2"/>
            <rect x="146" y="25" width="4" height="10" rx="2"/>
          </g>
        </svg>`,
      },
      {
        id: 'ui-growth-sparkline',
        name: 'Growth Metric Card',
        keywords: ['growth', 'chart', 'metric', 'saas', 'kpi', 'analytics'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 96">
          <rect x="4" y="4" width="152" height="88" rx="14" fill="#09090b" stroke="#27272a" stroke-width="2.5"/>
          <text x="18" y="30" font-family="Arial Black, sans-serif" font-size="16" fill="#10b981">+248%</text>
          <text x="18" y="44" font-family="Arial, sans-serif" font-size="9" fill="#a1a1aa">CONVERSION</text>
          <polyline points="18,78 46,68 72,72 100,50 124,54 142,26" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="142" cy="26" r="5" fill="#10b981"/>
        </svg>`,
      },
      {
        id: 'ui-swipe-pill',
        name: 'Swipe Up CTA Pill',
        keywords: ['swipe', 'cta', 'story', 'social', 'arrow', 'pill'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 52">
          <rect x="4" y="4" width="152" height="44" rx="22" fill="#ffffff"/>
          <text x="68" y="32" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="14" fill="#09090b" letter-spacing="1">SWIPE UP</text>
          <circle cx="132" cy="26" r="14" fill="#09090b"/>
          <path d="M126 28 L132 21 L138 28" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 15. NEO-TRIBAL & CYBER-SIGILISM (Sharp Y2K Symmetrical Sigils & Wings)
  // =========================================================================
  {
    id: 'neo-tribal',
    title: 'Neo-Tribal & Sigilism',
    subtitle: 'Cyber-sigil wings, thorns & Y2K tribal frames',
    accentColor: '#f43f5e',
    badge: 'SIGIL',
    items: [
      {
        id: 'nt-cyber-wings',
        name: 'Neo-Tribal Cyber Wings',
        keywords: ['tribal', 'sigil', 'wings', 'y2k', 'streetwear', 'sharp'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70">
          <path d="M70 38 C56 26 36 12 6 14 C24 22 34 30 16 36 C36 38 46 42 28 54 C46 50 58 46 70 46 C82 46 94 50 112 54 C94 42 104 38 124 36 C106 30 116 22 134 14 C104 12 84 26 70 38 Z" fill="#ffffff"/>
          <polygon points="70,12 74,34 70,58 66,34" fill="#f43f5e"/>
        </svg>`,
      },
      {
        id: 'nt-thorn-heart',
        name: 'Spiked Sigil Heart',
        keywords: ['tribal', 'heart', 'thorn', 'sigil', 'y2k', 'goth'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 86 C30 68 16 52 16 35 C16 22 28 16 39 24 L50 34 L61 24 C72 16 84 22 84 35 C84 52 70 68 50 86 Z" fill="none" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
          <path d="M8 50 L28 46 M92 50 L72 46 M50 6 L50 28 M50 96 L50 82 M20 20 L34 30 M80 20 L66 30" stroke="#f43f5e" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'nt-spine-emblem',
        name: 'Symmetrical Spine Sigil',
        keywords: ['sigil', 'spine', 'tribal', 'cyber', 'vertical', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 6 L55 24 L74 18 L58 36 L86 42 L58 50 L80 68 L55 62 L50 94 L45 62 L20 68 L42 50 L14 42 L42 36 L26 18 L45 24 Z" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'nt-tribal-eye',
        name: 'Cyber Sigil Eye',
        keywords: ['eye', 'tribal', 'sigil', 'y2k', 'mystic', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 70">
          <path d="M8 35 Q60 -4 112 35 Q60 74 8 35 Z" fill="none" stroke="#ffffff" stroke-width="3.5"/>
          <circle cx="60" cy="35" r="14" fill="none" stroke="#ffffff" stroke-width="3"/>
          <path d="M60 12 L63 32 L82 35 L63 38 L60 58 L57 38 L38 35 L57 32 Z" fill="#f43f5e"/>
        </svg>`,
      },
      {
        id: 'nt-tribal-frame',
        name: 'Neo-Tribal Oval Frame',
        keywords: ['frame', 'tribal', 'oval', 'border', 'y2k', 'sigil'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90">
          <path d="M18 45 C18 20 42 12 70 12 C98 12 122 20 122 45 C122 70 98 78 70 78 C42 78 18 70 18 45 Z" fill="none" stroke="#ffffff" stroke-width="3.5"/>
          <path d="M6 45 L26 36 L26 54 Z M134 45 L114 36 L114 54 Z M70 2 L62 18 L78 18 Z M70 88 L62 72 L78 72 Z" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'nt-spiked-halo',
        name: 'Spiked Thorn Halo',
        keywords: ['halo', 'thorn', 'tribal', 'ring', 'y2k', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60">
          <ellipse cx="60" cy="30" rx="46" ry="14" fill="none" stroke="#ffffff" stroke-width="3.5"/>
          <path d="M14 30 L2 24 M106 30 L118 24 M34 18 L28 6 M86 18 L92 6 M60 16 L60 4 M60 44 L60 56" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 16. STARBURSTS & Y2K STARS (Signature Designer Star Shapes)
  // =========================================================================
  {
    id: 'starburst-vault',
    title: '25 Starbursts & Y2K Stars',
    subtitle: '25 stretched sparkles, atomic bursts & brutalist stars',
    accentColor: '#facc15',
    badge: '25 STARS',
    items: [
      {
        id: 'sb-stretched-spark',
        name: 'Stretched Y2K Sparkle',
        keywords: ['star', 'sparkle', 'y2k', 'stretched', 'chrome', 'flare'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 2 C51 42 58 49 98 50 C58 51 51 58 50 98 C49 58 42 51 2 50 C42 49 49 42 50 2 Z" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sb-16pt-burst',
        name: '16-Point Brutalist Burst',
        keywords: ['starburst', 'star', 'brutalist', 'sticker', 'promo', 'yellow'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,4 56,28 73,10 66,34 89,26 72,44 96,50 72,56 89,74 66,66 73,90 56,72 50,96 44,72 27,90 34,66 11,74 28,56 4,50 28,44 11,26 34,34 27,10 44,28" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'sb-twin-sparkles',
        name: 'Twin Editorial Sparkles',
        keywords: ['sparkles', 'stars', 'twinkle', 'editorial', 'magic', 'white'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M38 10 C39 32 46 39 68 40 C46 41 39 48 38 70 C37 48 30 41 8 40 C30 39 37 32 38 10 Z" fill="#ffffff"/>
          <path d="M74 52 C74.5 64 78 67.5 90 68 C78 68.5 74.5 72 74 84 C73.5 72 70 68.5 58 68 C70 67.5 73.5 64 74 52 Z" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'sb-hollow-star',
        name: 'Hollow Y2K Star Outline',
        keywords: ['star', 'outline', 'hollow', 'y2k', 'streetwear', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,8 62,36 92,38 69,57 76,88 50,71 24,88 31,57 8,38 38,36" fill="none" stroke="#ffffff" stroke-width="5" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'sb-atomic-8pt',
        name: 'Retro Atomic 8-Point Star',
        keywords: ['atomic', 'retro', 'star', 'midcentury', 'sparkle', '8-point'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <line x1="50" y1="6" x2="50" y2="94" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
          <line x1="6" y1="50" x2="94" y2="50" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
          <line x1="20" y1="20" x2="80" y2="80" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
          <line x1="80" y1="20" x2="20" y2="80" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
          <circle cx="50" cy="50" r="10" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'sb-orbital-star',
        name: 'Orbital Planet Star',
        keywords: ['orbit', 'star', 'y2k', 'ring', 'space', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <ellipse cx="50" cy="50" rx="44" ry="15" transform="rotate(-24 50 50)" fill="none" stroke="#ffffff" stroke-width="3"/>
          <path d="M50 16 C51 40 57 49 78 50 C57 51 51 60 50 84 C49 60 43 51 22 50 C43 49 49 40 50 16 Z" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sb-needle-4pt',
        name: 'Needle Cross Flare',
        keywords: ['star', 'flare', 'needle', 'y2k', 'cross', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,2 54,46 98,50 54,54 50,98 46,54 2,50 46,46" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sb-chubby-5pt',
        name: 'Puffy 5-Point Sticker Star',
        keywords: ['star', 'puffy', 'sticker', 'pop', 'cute', 'y2k'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 10 C55 24 62 32 76 34 C90 36 92 46 80 56 C70 64 72 72 76 84 C80 94 70 96 58 88 C50 82 50 82 42 88 C30 96 20 94 24 84 C28 72 30 64 20 56 C8 46 10 36 24 34 C38 32 45 24 50 10 Z" fill="#f472b6"/>
        </svg>`,
      },
      {
        id: 'sb-jagged-punk',
        name: 'Jagged Punk Star',
        keywords: ['star', 'punk', 'brutalist', 'streetwear', 'grunge', 'sharp'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="52,4 58,36 92,22 66,48 94,70 58,60 62,96 44,64 10,82 36,52 8,30 42,40" fill="#c4f135"/>
        </svg>`,
      },
      {
        id: 'sb-double-outline-4pt',
        name: 'Double Wireframe Sparkle',
        keywords: ['star', 'wireframe', 'outline', 'double', 'y2k', 'cyber'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 6 C52 38 62 48 94 50 C62 52 52 62 50 94 C48 62 38 52 6 50 C38 48 48 38 50 6 Z" fill="none" stroke="#ffffff" stroke-width="2.5"/>
          <path d="M50 22 C51 42 58 49 78 50 C58 51 51 58 50 78 C49 58 42 51 22 50 C42 49 49 42 50 22 Z" fill="none" stroke="#38bdf8" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'sb-6pt-hex-star',
        name: 'Swiss 6-Point Asterisk',
        keywords: ['asterisk', 'star', 'swiss', '6-point', 'editorial', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="#ffffff">
            <rect x="42" y="8" width="16" height="84" rx="2"/>
            <rect x="42" y="8" width="16" height="84" rx="2" transform="rotate(60 50 50)"/>
            <rect x="42" y="8" width="16" height="84" rx="2" transform="rotate(120 50 50)"/>
          </g>
        </svg>`,
      },
      {
        id: 'sb-12pt-seal',
        name: '12-Point Sharp Starburst',
        keywords: ['starburst', '12-point', 'seal', 'badge', 'promo', 'star'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,4 58,28 73,10 68,34 90,27 72,42 96,50 72,58 90,73 68,66 73,90 58,72 50,96 42,72 27,90 32,66 10,73 28,58 4,50 28,42 10,27 32,34 27,10 42,28" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sb-triple-constellation',
        name: 'Triple Constellation Cluster',
        keywords: ['stars', 'constellation', 'cluster', 'sparkles', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M28 16 C29 30 34 35 48 36 C34 37 29 42 28 56 C27 42 22 37 8 36 C22 35 27 30 28 16 Z" fill="#ffffff"/>
          <path d="M74 14 C75 24 78 27 88 28 C78 29 75 32 74 42 C73 32 70 29 60 28 C70 27 73 24 74 14 Z" fill="#c084fc"/>
          <path d="M62 52 C63 66 68 71 82 72 C68 73 63 78 62 92 C61 78 56 73 42 72 C56 71 61 66 62 52 Z" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sb-sliced-cyber-star',
        name: 'Sliced Glitch Star',
        keywords: ['glitch', 'sliced', 'star', 'cyber', 'streetwear', 'y2k'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,6 60,34 90,34 66,50 34,50 10,34 40,34" fill="#ffffff"/>
          <polygon points="38,56 70,56 78,90 54,70 30,90" fill="#38bdf8"/>
        </svg>`,
      },
      {
        id: 'sb-ringed-star-badge',
        name: 'Encircled Star Stamp',
        keywords: ['star', 'circle', 'badge', 'stamp', 'streetwear', 'emblem'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#ffffff" stroke-width="5"/>
          <polygon points="50,14 60,38 86,40 66,56 72,82 50,68 28,82 34,56 14,40 40,38" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sb-tilted-y2k-star',
        name: 'Tilted Speed Star',
        keywords: ['star', 'tilted', 'speed', 'y2k', 'racing', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g transform="skewX(-16) translate(14 0)">
            <polygon points="50,10 61,38 90,38 66,56 75,86 50,68 25,86 34,56 10,38 39,38" fill="#ef4444"/>
          </g>
        </svg>`,
      },
      {
        id: 'sb-dot-halo-star',
        name: 'Dotted Halo Sparkle',
        keywords: ['star', 'dots', 'halo', 'sparkle', 'magic', 'editorial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="38" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="3 8" stroke-linecap="round"/>
          <path d="M50 20 C51 41 59 49 80 50 C59 51 51 59 50 80 C49 59 41 51 20 50 C41 49 49 41 50 20 Z" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'sb-compass-rose',
        name: 'Editorial Compass Star',
        keywords: ['compass', 'star', 'north', 'editorial', 'minimal', 'diamond'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,4 58,42 96,50 58,58 50,96 42,58 4,50 42,42" fill="#ffffff"/>
          <polygon points="50,24 54,46 76,50 54,54 50,76 46,54 24,50 46,46" fill="#09090b"/>
          <circle cx="50" cy="50" r="5" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'sb-soft-flower-star',
        name: '8-Petal Soft Starburst',
        keywords: ['flower', 'star', 'soft', 'retro', 'y2k', 'pastel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <g fill="#a855f7">
            <ellipse cx="50" cy="50" rx="14" ry="44"/>
            <ellipse cx="50" cy="50" rx="14" ry="44" transform="rotate(45 50 50)"/>
            <ellipse cx="50" cy="50" rx="14" ry="44" transform="rotate(90 50 50)"/>
            <ellipse cx="50" cy="50" rx="14" ry="44" transform="rotate(135 50 50)"/>
          </g>
          <circle cx="50" cy="50" r="12" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'sb-chrome-diamond-star',
        name: 'Faceted Diamond Star',
        keywords: ['diamond', 'star', 'facet', 'geometric', 'luxury', 'chrome'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,6 64,36 94,50 64,64 50,94 36,64 6,50 36,36" fill="#e4e4e7"/>
          <polygon points="50,6 64,36 50,50" fill="#ffffff"/>
          <polygon points="94,50 64,64 50,50" fill="#71717a"/>
          <polygon points="50,94 36,64 50,50" fill="#a1a1aa"/>
          <polygon points="6,50 36,36 50,50" fill="#d4d4d8"/>
        </svg>`,
      },
      {
        id: 'sb-shooting-star',
        name: 'Y2K Shooting Star Trail',
        keywords: ['shooting star', 'comet', 'y2k', 'trail', 'sparkle', 'retro'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80">
          <path d="M8 66 Q44 58 82 28" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
          <path d="M18 72 Q52 64 84 36" fill="none" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
          <polygon points="90,8 95,22 110,23 98,32 102,46 90,38 78,46 82,32 70,23 85,22" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'sb-star-row-3',
        name: 'Streetwear 3-Star Bar',
        keywords: ['stars', 'row', 'streetwear', 'divider', 'badge', '3-star'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 50">
          <g fill="#ffffff">
            <polygon points="25,6 30,19 44,19 33,28 37,42 25,33 13,42 17,28 6,19 20,19"/>
            <polygon points="75,6 80,19 94,19 83,28 87,42 75,33 63,42 67,28 56,19 70,19"/>
            <polygon points="125,6 130,19 144,19 133,28 137,42 125,33 113,42 117,28 106,19 120,19"/>
          </g>
        </svg>`,
      },
      {
        id: 'sb-hollow-burst-ring',
        name: 'Hollow Starburst Frame',
        keywords: ['starburst', 'frame', 'hollow', 'outline', 'promo', 'badge'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,6 57,24 75,12 70,31 90,29 76,44 94,55 75,60 85,78 65,73 66,93 50,80 34,93 35,73 15,78 25,60 6,55 24,44 10,29 30,31 25,12 43,24" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'sb-brutalist-cross-star',
        name: 'Brutalist Block Cross Star',
        keywords: ['brutalist', 'cross', 'star', 'swiss', 'bold', 'minimal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="40,6 60,6 60,40 94,40 94,60 60,60 60,94 40,94 40,60 6,60 6,40 40,40" fill="#ffffff"/>
          <circle cx="50" cy="50" r="10" fill="#09090b"/>
        </svg>`,
      },
      {
        id: 'sb-cyber-nova',
        name: 'Cyber Nova Core',
        keywords: ['nova', 'star', 'cyber', 'explosion', 'y2k', 'sparkle'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <polygon points="50,2 53,41 84,16 59,47 98,50 59,53 84,84 53,59 50,98 47,59 16,84 41,53 2,50 41,47 16,16 47,41" fill="#38bdf8"/>
          <circle cx="50" cy="50" r="8" fill="#ffffff"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 17. SCI-FI HUD & COLLAGE TAPE (Technical Blueprints, Tape & Stamps)
  // =========================================================================
  {
    id: 'scifi-hud-collage',
    title: 'Sci-Fi HUD & Collage',
    subtitle: 'HUD reticles, masking tape & vintage stamps',
    accentColor: '#22d3ee',
    badge: 'HUD',
    items: [
      {
        id: 'sh-hud-reticle',
        name: 'Sci-Fi HUD Corner Frame',
        keywords: ['hud', 'scifi', 'frame', 'tech', 'cyber', 'blueprint'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90">
          <path d="M6 26 V6 H28 M112 6 H134 V26 M134 64 V84 H112 M28 84 H6 V64" fill="none" stroke="#22d3ee" stroke-width="3.5"/>
          <line x1="18" y1="14" x2="46" y2="14" stroke="#22d3ee" stroke-width="2" opacity="0.7"/>
          <circle cx="122" cy="14" r="3" fill="#22d3ee"/>
          <text x="18" y="76" font-family="monospace" font-size="8" fill="#22d3ee" letter-spacing="1.5">SYS.04 // LOCKED</text>
        </svg>`,
      },
      {
        id: 'sh-radar-scope',
        name: 'Scientific Radar Diagram',
        keywords: ['radar', 'blueprint', 'graph', 'scheme', 'scifi', 'diagram'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#ffffff" stroke-width="1.8" opacity="0.8"/>
          <circle cx="50" cy="50" r="28" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.6"/>
          <circle cx="50" cy="50" r="14" fill="none" stroke="#22d3ee" stroke-width="1.5"/>
          <line x1="50" y1="4" x2="50" y2="96" stroke="#ffffff" stroke-width="1" opacity="0.45"/>
          <line x1="4" y1="50" x2="96" y2="50" stroke="#ffffff" stroke-width="1" opacity="0.45"/>
          <line x1="50" y1="50" x2="78" y2="24" stroke="#22d3ee" stroke-width="2.5"/>
          <circle cx="72" cy="30" r="3.5" fill="#22d3ee"/>
        </svg>`,
      },
      {
        id: 'sh-oscilloscope',
        name: 'Oscilloscope Sine Graph',
        keywords: ['wave', 'graph', 'scientific', 'blueprint', 'audio', 'scifi'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70">
          <rect x="4" y="4" width="132" height="62" rx="4" fill="none" stroke="#ffffff" stroke-width="1.8" opacity="0.6"/>
          <line x1="4" y1="35" x2="136" y2="35" stroke="#ffffff" stroke-width="1" stroke-dasharray="3 3" opacity="0.4"/>
          <path d="M10 35 Q24 8 38 35 T66 35 T94 35 T122 35 L130 28" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'sh-masking-tape',
        name: 'Masking Tape Strip',
        keywords: ['tape', 'paper', 'collage', 'sticker', 'scrapbook', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 54">
          <polygon points="8,10 152,8 148,18 154,28 147,38 153,46 6,44 12,34 6,24 11,16" fill="#f5e6c8" fill-opacity="0.82" stroke="#d6c29f" stroke-width="1.5"/>
        </svg>`,
      },
      {
        id: 'sh-torn-paper-strip',
        name: 'Torn Black Paper Strip',
        keywords: ['torn', 'paper', 'ripped', 'collage', 'grunge', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 48">
          <polygon points="2,10 18,6 34,12 52,5 70,11 90,6 108,13 128,7 148,12 164,6 178,10 176,38 160,43 142,36 122,42 102,37 84,43 64,36 44,42 24,37 4,41" fill="#09090b" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.35"/>
        </svg>`,
      },
      {
        id: 'sh-vintage-stamp',
        name: 'Archive 2026 Rubber Stamp',
        keywords: ['stamp', 'vintage', 'archive', 'postage', 'editorial', 'seal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 64">
          <g transform="rotate(-4 75 32)">
            <rect x="6" y="8" width="138" height="48" rx="6" fill="none" stroke="#ef4444" stroke-width="3.5"/>
            <rect x="12" y="14" width="126" height="36" rx="3" fill="none" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="4 2"/>
            <text x="75" y="38" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="15" fill="#ef4444" letter-spacing="2">ARCHIVE 2026</text>
          </g>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 18. MARKER DOODLES & SCRIBBLES (Hand-Drawn Highlights, Arrows & Crowns)
  // =========================================================================
  {
    id: 'marker-doodles',
    title: 'Marker Doodles & Scribbles',
    subtitle: 'Hand-drawn circles, arrows, underlines & crowns',
    accentColor: '#fb923c',
    badge: 'DOODLE',
    items: [
      {
        id: 'md-marker-circle',
        name: 'Hand-Drawn Marker Circle',
        keywords: ['doodle', 'circle', 'marker', 'scribble', 'highlight', 'outline'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80">
          <path d="M24 22 C48 6 112 8 126 32 C136 52 108 72 64 72 C24 72 8 54 14 34 C19 18 46 12 84 14" fill="none" stroke="#facc15" stroke-width="5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'md-curved-arrow',
        name: 'Sketchy Curved Arrow',
        keywords: ['arrow', 'doodle', 'scribble', 'handdrawn', 'pointer', 'cta'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M16 78 C24 34 52 20 82 26" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M64 14 L85 26 L68 42" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'md-double-underline',
        name: 'Double Marker Underline',
        keywords: ['underline', 'doodle', 'marker', 'highlight', 'scribble', 'swipe'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 44">
          <path d="M8 18 Q80 6 152 16" fill="none" stroke="#fb923c" stroke-width="6" stroke-linecap="round"/>
          <path d="M20 32 Q86 22 144 30" fill="none" stroke="#fb923c" stroke-width="4.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'md-scribble-crown',
        name: 'Streetwear Doodle Crown',
        keywords: ['crown', 'doodle', 'basquiat', 'scribble', 'streetwear', 'king'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80">
          <path d="M14 64 L22 22 L46 46 L60 14 L74 46 L98 22 L106 64 Z" fill="none" stroke="#facc15" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="16" y1="72" x2="104" y2="70" stroke="#facc15" stroke-width="5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'md-exclamation-burst',
        name: 'Comic Accent Lines',
        keywords: ['lines', 'burst', 'doodle', 'comic', 'emphasis', 'scribble'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 14 L50 40 M20 26 L36 44 M80 26 L64 44 M12 56 L34 56 M88 56 L66 56" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'md-lightning-scribble',
        name: 'Marker Lightning Bolt',
        keywords: ['lightning', 'bolt', 'doodle', 'scribble', 'energy', 'marker'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M58 10 L26 52 H52 L40 90 L76 44 H50 Z" fill="none" stroke="#c4f135" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
    ],
  },
];

const withExpandedItems = (pack: PremiumGraphicPack): PremiumGraphicPack => {
  const extra1 = EXPANDED_PACK_ITEMS[pack.id];
  const extra2a = EXPANDED_PACK_ITEMS_WAVE_2A[pack.id];
  const extra2b = EXPANDED_PACK_ITEMS_WAVE_2B[pack.id];
  const extraFood = pack.id === 'food-hospitality-menu-2027' ? FOOD_HOSPITALITY_EXPANSION_ITEMS : undefined;
  if (!extra1?.length && !extra2a?.length && !extra2b?.length && !extraFood?.length) {
    return pack;
  }
  return {
    ...pack,
    items: [...pack.items, ...(extra1 || []), ...(extra2a || []), ...(extra2b || []), ...(extraFood || [])],
  };
};

export const CORE_VECTOR_GRAPHIC_PACKS: PremiumGraphicPack[] = [
  ...NEW_YEAR_2027_COLLECTION_VECTORS,
  ...NEW_YEAR_2027_VECTOR_PACKS,
  ...STUDIO_VECTOR_SYSTEMS_2027_PACKS,
  ...CHURCH_ATMOSPHERE_OVERLAY_PACKS,
  ...STAGE_ATMOSPHERE_OVERLAY_PACKS,
  ...EDITORIAL_VECTOR_PEOPLE_PACKS,
  ...TYPOGRAPHY_3D_LETTERING_PACKS,
  ...STREETWEAR_CULTURE_EXPANSION_PACKS,
  ...PAN_AFRICAN_CONTEMPORARY_PACKS,
  ...FUTURE_TECH_COLLECTION_PACKS,
  ...EDITORIAL_FRAMES_INFOGRAPHICS_PACKS,
  ...STICKERS_2D_VECTOR_PACKS.map(withExpandedItems),
  ...TREND_2026_VECTOR_PACKS.map(withExpandedItems),
  ...BASE_PREMIUM_GRAPHIC_PACKS.map(withExpandedItems),
];
