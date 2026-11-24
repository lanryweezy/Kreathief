/**
 * Advanced Text Effects Presets Engine
 * Signature agency typography effects codified from Kittl, Pentagram, and Behance.
 */

import { TextLayer, TextGradient } from '../types';

export type TextEffectCategory =
  | 'all'
  | 'featured'
  | 'cool'
  | 'chrome'
  | 'bubble'
  | 'retro'
  | 'water'
  | '3d'
  | 'glow'
  | 'glitch'
  | 'gold'
  | 'metal'
  | 'fading'
  | 'melting'
  | 'liquid'
  | 'broken'
  | 'popular'
  | 'futuristic'
  | 'luxury';

export const TEXT_EFFECT_STUDIO_CATEGORIES: Array<{ id: TextEffectCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'featured', label: 'Featured' },
  { id: 'cool', label: 'Cool' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'bubble', label: 'Bubble' },
  { id: 'retro', label: 'Retro' },
  { id: 'water', label: 'Water' },
  { id: '3d', label: '3D' },
  { id: 'glow', label: 'Glow' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'gold', label: 'Gold' },
  { id: 'metal', label: 'Metal' },
  { id: 'fading', label: 'Fading' },
  { id: 'melting', label: 'Melting' },
  { id: 'liquid', label: 'Liquid' },
  { id: 'broken', label: 'Broken' },
];

export interface TextEffectPreset {
  id: string;
  name: string;
  category: Exclude<TextEffectCategory, 'all'>;
  featured?: boolean;
  tags?: Array<Exclude<TextEffectCategory, 'all'>>;
  icon: string;
  tagline: string;
  previewColor: string;
  previewBg: string;
  previewTextShadow: string;
  previewBorder?: string;
  changes: Partial<TextLayer>;
}

export const TEXT_EFFECT_PRESETS: Record<string, TextEffectPreset> = {
  // 1. Y2K Liquid Chrome
  liquidChrome: {
    id: 'liquidChrome',
    name: 'Liquid Chrome',
    category: 'futuristic',
    icon: '💿',
    tagline: 'Specular silver liquid chrome with cyan halo glow',
    previewColor: '#e2e8f0',
    previewBg: '#090d16',
    previewTextShadow: '0 0 10px rgba(56, 189, 248, 0.7), 0 4px 8px rgba(0, 0, 0, 0.9)',
    previewBorder: '1px solid #38bdf8',
    changes: {
      color: 'linear-gradient(180deg, #ffffff 0%, #cbd5e1 28%, #475569 50%, #94a3b8 72%, #1e293b 100%)',
      gradient: {
        enabled: true,
        startColor: '#ffffff',
        endColor: '#1e293b',
        angle: 180,
      },
      textStroke: {
        width: 1,
        color: '#38bdf8',
      },
      textShadow: {
        offsetX: 0,
        offsetY: 4,
        blur: 12,
        color: 'rgba(56, 189, 248, 0.5)',
      },
      neonGlow: {
        enabled: true,
        color: '#38bdf8',
        intensity: 45,
        spread: 15,
        flicker: false,
      },
      warpStyle: 'wave',
      curve: 12,
      letterSpacing: 3,
      textTransform: 'uppercase',
      fontWeight: '800',
    },
  },

  // 2. Pop Art Comic Boom
  comicBoom: {
    id: 'comicBoom',
    name: 'Comic Boom',
    category: 'popular',
    icon: '💥',
    tagline: 'Sunflower yellow fill with heavy 45° offset comic shadow',
    previewColor: '#facc15',
    previewBg: '#18181b',
    previewTextShadow: '3px 3px 0 #000000',
    previewBorder: '2px solid #000000',
    changes: {
      color: '#facc15',
      gradient: undefined,
      textStroke: {
        width: 2.5,
        color: '#000000',
      },
      textShadow: {
        offsetX: 5,
        offsetY: 5,
        blur: 0,
        color: '#000000',
      },
      neonGlow: {
        enabled: false,
        color: '#000000',
        intensity: 0,
        spread: 0,
        flicker: false,
      },
      warpStyle: 'arc',
      curve: 24,
      letterSpacing: 2,
      textTransform: 'uppercase',
      fontWeight: '900',
    },
  },

  // 3. Neo-Brutalist 3D Block
  neoBrutalistBlock: {
    id: 'neoBrutalistBlock',
    name: 'Neo-Brutalist',
    category: 'popular',
    icon: '⚡',
    tagline: 'High-voltage lime with sharp unblurred 5px black block shadow',
    previewColor: '#00ff66',
    previewBg: '#121212',
    previewTextShadow: '4px 4px 0 #000000',
    previewBorder: '2px solid #000000',
    changes: {
      color: '#00ff66',
      gradient: undefined,
      textStroke: {
        width: 2,
        color: '#000000',
      },
      textShadow: {
        offsetX: 5,
        offsetY: 5,
        blur: 0,
        color: '#000000',
      },
      neonGlow: {
        enabled: false,
        color: '#000000',
        intensity: 0,
        spread: 0,
        flicker: false,
      },
      warpStyle: 'none',
      curve: 0,
      letterSpacing: 1,
      textTransform: 'uppercase',
      fontWeight: '900',
    },
  },

  // 4. 80s Synthwave Sunset
  synthwaveSunset: {
    id: 'synthwaveSunset',
    name: '80s Synthwave',
    category: 'retro',
    icon: '🌆',
    tagline: 'Hot magenta to golden amber gradient with atmospheric neon aura',
    previewColor: '#ff007f',
    previewBg: '#090117',
    previewTextShadow: '0 0 12px #ff007f, 0 0 24px #06b6d4',
    previewBorder: '1px solid #ff007f',
    changes: {
      color: 'linear-gradient(180deg, #ff007f 0%, #f43f5e 40%, #fbbf24 85%, #fb923c 100%)',
      gradient: {
        enabled: true,
        startColor: '#ff007f',
        endColor: '#fb923c',
        angle: 180,
      },
      textStroke: {
        width: 1,
        color: '#ff007f',
      },
      textShadow: {
        offsetX: 0,
        offsetY: 0,
        blur: 15,
        color: '#ff007f',
      },
      neonGlow: {
        enabled: true,
        color: '#ff007f',
        intensity: 75,
        spread: 25,
        flicker: false,
      },
      warpStyle: 'arc',
      curve: -18,
      letterSpacing: 4,
      textTransform: 'uppercase',
      fontWeight: '800',
    },
  },

  // 5. Vintage Gold Foil
  goldFoil: {
    id: 'goldFoil',
    name: 'Vintage Gold Foil',
    category: 'luxury',
    icon: '🍸',
    tagline: 'Gilded metallic gold leaf with dark bronze outline and luxury spacing',
    previewColor: '#facc15',
    previewBg: '#0a0a0f',
    previewTextShadow: '0 3px 8px rgba(0, 0, 0, 0.7)',
    previewBorder: '1px solid #ca8a04',
    changes: {
      color: 'linear-gradient(135deg, #fef08a 0%, #ca8a04 38%, #fef9c3 65%, #a16207 100%)',
      gradient: {
        enabled: true,
        startColor: '#fef08a',
        endColor: '#a16207',
        angle: 135,
      },
      textStroke: {
        width: 1,
        color: '#713f12',
      },
      textShadow: {
        offsetX: 0,
        offsetY: 4,
        blur: 10,
        color: 'rgba(0, 0, 0, 0.75)',
      },
      neonGlow: {
        enabled: false,
        color: '#ca8a04',
        intensity: 0,
        spread: 0,
        flicker: false,
      },
      warpStyle: 'arc',
      curve: 28,
      letterSpacing: 6,
      textTransform: 'uppercase',
      fontWeight: '700',
      fontFamily: 'Cinzel',
    },
  },

  // 6. Cyberpunk Glitch
  cyberpunkGlitch: {
    id: 'cyberpunkGlitch',
    name: 'Cyberpunk Glitch',
    category: 'futuristic',
    icon: '🤖',
    tagline: 'Electric cyan with chromatic aberration dual RGB split shadow',
    previewColor: '#00f0ff',
    previewBg: '#05050a',
    previewTextShadow: '-2px 0 0 #ff0055, 2px 0 0 #00f0ff',
    previewBorder: '1px solid #00f0ff',
    changes: {
      color: '#00f0ff',
      gradient: undefined,
      textStroke: {
        width: 1,
        color: '#ff0055',
      },
      textShadow: {
        offsetX: 3,
        offsetY: 0,
        blur: 0,
        color: '#ff0055',
      },
      neonGlow: {
        enabled: true,
        color: '#00f0ff',
        intensity: 60,
        spread: 12,
        flicker: true,
      },
      warpStyle: 'rise',
      curve: 14,
      letterSpacing: 3,
      textTransform: 'uppercase',
      fontWeight: '900',
    },
  },

  // 7. Retro Risograph Halftone
  risographHalftone: {
    id: 'risographHalftone',
    name: 'Risograph Print',
    category: 'retro',
    icon: '📼',
    tagline: 'Two-tone spot color with intentional misregistered print shadow',
    previewColor: '#ff2a7a',
    previewBg: '#faf5eb',
    previewTextShadow: '3px 3px 0 #1e1b4b',
    previewBorder: '1px solid #1e1b4b',
    changes: {
      color: '#ff2a7a',
      gradient: undefined,
      textStroke: {
        width: 1,
        color: '#1e1b4b',
      },
      textShadow: {
        offsetX: 4,
        offsetY: 4,
        blur: 0,
        color: '#1e1b4b',
      },
      neonGlow: {
        enabled: false,
        color: '#000000',
        intensity: 0,
        spread: 0,
        flicker: false,
      },
      warpStyle: 'none',
      curve: 0,
      letterSpacing: 2,
      textTransform: 'uppercase',
      fontWeight: '800',
    },
  },

  // 8. Acid Psychedelic Trippy
  psychedelicTrippy: {
    id: 'psychedelicTrippy',
    name: 'Acid Psychedelic',
    category: 'retro',
    icon: '🍄',
    tagline: 'Warped horizontal rainbow spectrum with glowing aura wave',
    previewColor: '#ec4899',
    previewBg: '#0f051d',
    previewTextShadow: '0 0 12px #8b5cf6, 0 0 24px #ec4899',
    previewBorder: '1px solid #ffffff',
    changes: {
      color: 'linear-gradient(90deg, #ec4899 0%, #8b5cf6 35%, #06b6d4 70%, #10b981 100%)',
      gradient: {
        enabled: true,
        startColor: '#ec4899',
        endColor: '#10b981',
        angle: 90,
      },
      textStroke: {
        width: 1.5,
        color: '#ffffff',
      },
      textShadow: {
        offsetX: 0,
        offsetY: 0,
        blur: 16,
        color: '#8b5cf6',
      },
      neonGlow: {
        enabled: true,
        color: '#ec4899',
        intensity: 70,
        spread: 22,
        flicker: false,
      },
      warpStyle: 'wave',
      curve: 32,
      letterSpacing: 4,
      textTransform: 'uppercase',
      fontWeight: '900',
    },
  },

  // 9. Dark Gothic Bloodline
  gothicBloodline: {
    id: 'gothicBloodline',
    name: 'Gothic Bloodline',
    category: 'luxury',
    icon: '🩸',
    tagline: 'Deep crimson bloodline with pitch black stroke and sinister shadow',
    previewColor: '#dc2626',
    previewBg: '#050505',
    previewTextShadow: '0 0 10px rgba(220, 38, 38, 0.7), 3px 3px 0 #000000',
    previewBorder: '1px solid #000000',
    changes: {
      color: '#dc2626',
      gradient: undefined,
      textStroke: {
        width: 1.5,
        color: '#000000',
      },
      textShadow: {
        offsetX: 3,
        offsetY: 4,
        blur: 8,
        color: '#000000',
      },
      neonGlow: {
        enabled: true,
        color: '#dc2626',
        intensity: 55,
        spread: 14,
        flicker: false,
      },
      warpStyle: 'flag',
      curve: 12,
      letterSpacing: 5,
      textTransform: 'uppercase',
      fontWeight: '700',
      fontFamily: 'Cinzel',
    },
  },

  // 10. Clean Minimalist Hollow
  minimalHollow: {
    id: 'minimalHollow',
    name: 'Minimal Hollow',
    category: 'luxury',
    icon: '🕊️',
    tagline: 'Transparent knockout fill with crisp hairline stroke and 8px letterspacing',
    previewColor: 'transparent',
    previewBg: '#18181b',
    previewTextShadow: 'none',
    previewBorder: '1.5px solid #ffffff',
    changes: {
      color: 'transparent',
      gradient: undefined,
      textStroke: {
        width: 1.5,
        color: '#ffffff',
      },
      textShadow: {
        offsetX: 0,
        offsetY: 2,
        blur: 6,
        color: 'rgba(0, 0, 0, 0.4)',
      },
      neonGlow: {
        enabled: false,
        color: '#ffffff',
        intensity: 0,
        spread: 0,
        flicker: false,
      },
      warpStyle: 'none',
      curve: 0,
      letterSpacing: 8,
      textTransform: 'uppercase',
      fontWeight: '600',
      fontFamily: 'Inter',
    },
  },

  // 11. 2026 Distorted Cut
  distortedCut: {
    id: 'distortedCut',
    name: 'Distorted Cut',
    category: 'popular',
    icon: '✂️',
    tagline: '2026 anti-perfection trend: harsh jagged waves and tight negative tracking',
    previewColor: '#09090b',
    previewBg: '#e2e8f0',
    previewTextShadow: '2px 4px 0px rgba(0,0,0,0.2)',
    previewBorder: 'none',
    changes: {
      color: '#09090b',
      gradient: undefined,
      textStroke: undefined,
      textShadow: {
        offsetX: 2,
        offsetY: 4,
        blur: 0,
        color: 'rgba(0, 0, 0, 0.2)',
      },
      neonGlow: { enabled: false, color: '#000', intensity: 0, spread: 0, flicker: false },
      warpStyle: 'arc',
      curve: -15,
      letterSpacing: -2.5,
      textTransform: 'uppercase',
      fontWeight: '900',
    },
  },

  // 12. 2026 Kinetic Stretch
  kineticStretch: {
    id: 'kineticStretch',
    name: 'Kinetic Stretch',
    category: 'futuristic',
    icon: '🌪️',
    tagline: 'High-energy stretched typography driving the motion-led branding era',
    previewColor: 'transparent',
    previewBg: '#1e1b4b',
    previewTextShadow: 'none',
    previewBorder: '2px solid #818cf8',
    changes: {
      color: 'transparent',
      textStroke: {
        width: 2,
        color: '#818cf8',
      },
      textShadow: undefined,
      neonGlow: { enabled: true, color: '#818cf8', intensity: 40, spread: 10, flicker: false },
      warpStyle: 'wave',
      curve: 20,
      letterSpacing: 6,
      textTransform: 'uppercase',
      fontWeight: '800',
    },
  },

  // --- CHROME ---
  mirrorMercuryChrome: {
    id: 'mirrorMercuryChrome',
    name: 'Mirror Mercury Chrome',
    category: 'chrome',
    featured: true,
    tags: ['cool', 'metal', 'liquid'],
    icon: 'CHRM',
    tagline: 'Razor-sharp horizon reflection chrome with crisp white edge',
    previewColor: '#f1f5f9',
    previewBg: '#09090b',
    previewTextShadow: '0 2px 12px rgba(255,255,255,0.5), 0 6px 14px rgba(0,0,0,0.9)',
    previewBorder: '1px solid #cbd5e1',
    changes: {
      color: '#e2e8f0',
      gradient: { enabled: true, startColor: '#ffffff', endColor: '#334155', angle: 180 },
      textStroke: { width: 1.5, color: '#f8fafc' },
      textShadow: { offsetX: 0, offsetY: 6, blur: 14, color: 'rgba(0,0,0,0.85)' },
      styleType: 'emboss',
      depth: 4,
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },
  cyberSilverChrome: {
    id: 'cyberSilverChrome',
    name: 'Cyber Silver Chrome',
    category: 'chrome',
    tags: ['cool', 'metal'],
    icon: 'CHRM',
    tagline: 'Metallic silver typography with electric violet rim highlight',
    previewColor: '#cbd5e1',
    previewBg: '#0f172a',
    previewTextShadow: '0 0 12px rgba(168,85,247,0.75)',
    previewBorder: '1px solid #a855f7',
    changes: {
      color: '#cbd5e1',
      gradient: { enabled: true, startColor: '#f8fafc', endColor: '#475569', angle: 160 },
      textStroke: { width: 1.5, color: '#c084fc' },
      neonGlow: { enabled: true, color: '#a855f7', intensity: 40, spread: 14, flicker: false },
      fontWeight: '900',
      letterSpacing: 2,
    },
  },

  // --- WATER ---
  aquaCrystalGlass: {
    id: 'aquaCrystalGlass',
    name: 'Aqua Crystal Water',
    category: 'water',
    featured: true,
    tags: ['liquid', 'cool'],
    icon: 'WATR',
    tagline: 'Translucent glacial aqua glass with bright specular rim',
    previewColor: '#67e8f9',
    previewBg: '#082f49',
    previewTextShadow: '0 0 14px rgba(34,211,238,0.8), 0 4px 10px rgba(8,47,73,0.9)',
    previewBorder: '1px solid #22d3ee',
    changes: {
      color: '#a5f3fc',
      gradient: { enabled: true, startColor: '#ecfeff', endColor: '#0284c7', angle: 180 },
      textStroke: { width: 1.5, color: '#cffafe' },
      textShadow: { offsetX: 0, offsetY: 5, blur: 12, color: 'rgba(6,182,212,0.55)' },
      neonGlow: { enabled: true, color: '#22d3ee', intensity: 35, spread: 16, flicker: false },
      fontWeight: '800',
    },
  },
  frostedOceanDrop: {
    id: 'frostedOceanDrop',
    name: 'Ocean Droplet Glass',
    category: 'water',
    tags: ['liquid'],
    icon: 'DROP',
    tagline: 'Deep sapphire water sheen with soft icy inner glow',
    previewColor: '#38bdf8',
    previewBg: '#0c192c',
    previewTextShadow: '0 3px 10px rgba(56,189,248,0.7)',
    previewBorder: '1px solid #38bdf8',
    changes: {
      color: '#38bdf8',
      gradient: { enabled: true, startColor: '#bae6fd', endColor: '#0369a1', angle: 145 },
      textStroke: { width: 1, color: '#e0f2fe' },
      styleType: 'lift',
      depth: 6,
      fontWeight: '800',
    },
  },

  // --- 3D ---
  extrudedBlock3D: {
    id: 'extrudedBlock3D',
    name: 'Extruded Block 3D',
    category: '3d',
    featured: true,
    tags: ['cool'],
    icon: '3D',
    tagline: 'Deep isometric 3D extrusion with bold directional shadow',
    previewColor: '#ffffff',
    previewBg: '#1e1b4b',
    previewTextShadow: '2px 2px 0 #6366f1, 4px 4px 0 #4f46e5, 6px 6px 0 #312e81',
    previewBorder: '1px solid #6366f1',
    changes: {
      color: '#ffffff',
      textStroke: { width: 1.5, color: '#4f46e5' },
      textShadow: { offsetX: 6, offsetY: 6, blur: 0, color: '#312e81' },
      styleType: 'emboss',
      depth: 8,
      warpParams: { rotateX: 12, rotateY: -14, perspective: 800, is3dExtrusion: true, depth3d: 14 },
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },
  popBevel3D: {
    id: 'popBevel3D',
    name: 'Pop-Out Bevel 3D',
    category: '3d',
    tags: ['cool', 'retro'],
    icon: '3D',
    tagline: 'High-contrast coral & yellow stacked 3D poster block',
    previewColor: '#fde047',
    previewBg: '#18181b',
    previewTextShadow: '2px 2px 0 #f43f5e, 5px 5px 0 #881337',
    previewBorder: '1px solid #f43f5e',
    changes: {
      color: '#fde047',
      textStroke: { width: 2, color: '#be123c' },
      textShadow: { offsetX: 5, offsetY: 5, blur: 0, color: '#881337' },
      warpParams: { rotateX: 8, rotateY: 10, perspective: 750, is3dExtrusion: true, depth3d: 12 },
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },

  // --- GLOW ---
  neonCyberCyan: {
    id: 'neonCyberCyan',
    name: 'Neon Cyber Cyan',
    category: 'glow',
    featured: true,
    tags: ['cool'],
    icon: 'GLOW',
    tagline: 'Pure electric cyan neon tube with radiant night bloom',
    previewColor: '#ecfeff',
    previewBg: '#020617',
    previewTextShadow: '0 0 8px #22d3ee, 0 0 20px #06b6d4',
    previewBorder: '1px solid #22d3ee',
    changes: {
      color: '#ecfeff',
      textStroke: { width: 1.5, color: '#22d3ee' },
      neonGlow: { enabled: true, color: '#06b6d4', intensity: 85, spread: 28, flicker: false },
      fontWeight: '800',
      textTransform: 'uppercase',
    },
  },
  electricAcidBloom: {
    id: 'electricAcidBloom',
    name: 'Electric Acid Bloom',
    category: 'glow',
    tags: ['cool'],
    icon: 'ACID',
    tagline: 'Acid chartreuse glow engineered for dark streetwear posters',
    previewColor: '#e6ff00',
    previewBg: '#09090b',
    previewTextShadow: '0 0 10px #a3e635, 0 0 24px #65a30d',
    previewBorder: '1px solid #a3e635',
    changes: {
      color: '#e6ff00',
      neonGlow: { enabled: true, color: '#84cc16', intensity: 75, spread: 24, flicker: false },
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },

  // --- GLITCH ---
  rgbChromaticGlitch: {
    id: 'rgbChromaticGlitch',
    name: 'RGB Chromatic Split',
    category: 'glitch',
    featured: true,
    tags: ['cool'],
    icon: 'GLCH',
    tagline: 'Cyberpunk cyan-magenta RGB channel separation',
    previewColor: '#ffffff',
    previewBg: '#09090b',
    previewTextShadow: '-3px 0 0 #06b6d4, 3px 0 0 #ec4899',
    previewBorder: '1px solid #ec4899',
    changes: {
      color: '#ffffff',
      textStroke: { width: 1, color: '#06b6d4' },
      textShadow: { offsetX: 4, offsetY: 0, blur: 0, color: '#ec4899' },
      styleType: 'echo',
      depth: 4,
      letterSpacing: 3,
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },
  vhsSignalTear: {
    id: 'vhsSignalTear',
    name: 'VHS Signal Tear',
    category: 'glitch',
    tags: ['retro', 'broken'],
    icon: 'VHS',
    tagline: 'Analog tape distortion with crimson echo ghosting',
    previewColor: '#f8fafc',
    previewBg: '#111827',
    previewTextShadow: '-2px 1px 0 #ef4444, 2px -1px 0 #38bdf8',
    previewBorder: '1px solid #ef4444',
    changes: {
      color: '#f8fafc',
      textShadow: { offsetX: -3, offsetY: 2, blur: 1, color: '#ef4444' },
      neonGlow: { enabled: true, color: '#38bdf8', intensity: 30, spread: 8, flicker: true },
      styleType: 'echo',
      depth: 5,
      fontWeight: '800',
    },
  },

  // --- GOLD ---
  molten24kGold: {
    id: 'molten24kGold',
    name: '24K Molten Gold',
    category: 'gold',
    featured: true,
    tags: ['metal', 'luxury'],
    icon: 'GOLD',
    tagline: 'Rich bullion gold gradient with deep warm bevel shadow',
    previewColor: '#fde047',
    previewBg: '#1c1005',
    previewTextShadow: '0 2px 8px rgba(245,158,11,0.6), 0 4px 6px rgba(0,0,0,0.9)',
    previewBorder: '1px solid #f59e0b',
    changes: {
      color: '#facc15',
      gradient: { enabled: true, startColor: '#fef9c3', endColor: '#b45309', angle: 180 },
      textStroke: { width: 1.5, color: '#fef08a' },
      textShadow: { offsetX: 0, offsetY: 5, blur: 10, color: 'rgba(120,53,15,0.85)' },
      styleType: 'emboss',
      depth: 4,
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },
  roseGoldFoil: {
    id: 'roseGoldFoil',
    name: 'Rose Gold Foil',
    category: 'gold',
    tags: ['metal', 'luxury'],
    icon: 'ROSE',
    tagline: 'Editorial blush copper & champagne metallic foil',
    previewColor: '#fbcfe8',
    previewBg: '#1f1218',
    previewTextShadow: '0 2px 10px rgba(244,114,182,0.5)',
    previewBorder: '1px solid #f472b6',
    changes: {
      color: '#f9a8d4',
      gradient: { enabled: true, startColor: '#fff1f2', endColor: '#be185d', angle: 155 },
      textStroke: { width: 1, color: '#fce7f3' },
      textShadow: { offsetX: 0, offsetY: 4, blur: 10, color: 'rgba(80,7,36,0.75)' },
      fontWeight: '800',
    },
  },

  // --- METAL ---
  brushedSteelAlloy: {
    id: 'brushedSteelAlloy',
    name: 'Brushed Steel Alloy',
    category: 'metal',
    tags: ['chrome'],
    icon: 'METL',
    tagline: 'Industrial satin steel bevel with crisp dark drop shadow',
    previewColor: '#94a3b8',
    previewBg: '#0f172a',
    previewTextShadow: '0 3px 6px rgba(0,0,0,0.95)',
    previewBorder: '1px solid #64748b',
    changes: {
      color: '#94a3b8',
      gradient: { enabled: true, startColor: '#e2e8f0', endColor: '#334155', angle: 180 },
      textStroke: { width: 1.5, color: '#cbd5e1' },
      styleType: 'emboss',
      depth: 5,
      textShadow: { offsetX: 0, offsetY: 4, blur: 8, color: '#020617' },
      fontWeight: '900',
    },
  },
  anodizedBronze: {
    id: 'anodizedBronze',
    name: 'Anodized Bronze',
    category: 'metal',
    tags: ['gold', 'retro'],
    icon: 'BRNZ',
    tagline: 'Burnished antique bronze sheen for heritage branding',
    previewColor: '#fb923c',
    previewBg: '#1c0f06',
    previewTextShadow: '0 3px 8px rgba(0,0,0,0.9)',
    previewBorder: '1px solid #ea580c',
    changes: {
      color: '#d97706',
      gradient: { enabled: true, startColor: '#fed7aa', endColor: '#7c2d12', angle: 170 },
      textStroke: { width: 1, color: '#fdba74' },
      styleType: 'emboss',
      depth: 4,
      fontWeight: '800',
    },
  },

  // --- FADING ---
  mistHorizonFade: {
    id: 'mistHorizonFade',
    name: 'Mist Horizon Fade',
    category: 'fading',
    tags: ['cool'],
    icon: 'FADE',
    tagline: 'Cinematic top-to-bottom atmospheric transparency dissolve',
    previewColor: '#e2e8f0',
    previewBg: '#09090b',
    previewTextShadow: '0 6px 14px rgba(255,255,255,0.2)',
    previewBorder: '1px solid rgba(255,255,255,0.2)',
    changes: {
      color: '#ffffff',
      gradient: { enabled: true, startColor: '#ffffff', endColor: 'rgba(255,255,255,0.08)', angle: 180 },
      textShadow: { offsetX: 0, offsetY: 8, blur: 16, color: 'rgba(255,255,255,0.18)' },
      letterSpacing: 5,
      fontWeight: '800',
      textTransform: 'uppercase',
    },
  },
  ghostEchoTrail: {
    id: 'ghostEchoTrail',
    name: 'Ghost Echo Dissolve',
    category: 'fading',
    tags: ['cool', 'glitch'],
    icon: 'ECHO',
    tagline: 'Layered translucent echo receding into dark background',
    previewColor: '#c4b5fd',
    previewBg: '#0f0a1e',
    previewTextShadow: '0 5px 0 rgba(168,85,247,0.45), 0 10px 0 rgba(168,85,247,0.18)',
    previewBorder: '1px solid #8b5cf6',
    changes: {
      color: '#ede9fe',
      styleType: 'echo',
      depth: 7,
      textShadow: { offsetX: 0, offsetY: 8, blur: 6, color: 'rgba(139,92,246,0.4)' },
      fontWeight: '900',
    },
  },

  // --- MELTING ---
  acidNeonMelt: {
    id: 'acidNeonMelt',
    name: 'Acid Neon Melt',
    category: 'melting',
    featured: true,
    tags: ['liquid', 'cool'],
    icon: 'MELT',
    tagline: 'Warped psychedelic acid slime wave with glowing drip rim',
    previewColor: '#bef264',
    previewBg: '#052e16',
    previewTextShadow: '0 4px 10px rgba(132,204,22,0.8)',
    previewBorder: '1px solid #84cc16',
    changes: {
      color: '#bef264',
      gradient: { enabled: true, startColor: '#ecfccb', endColor: '#4d7c0f', angle: 180 },
      textStroke: { width: 2, color: '#365314' },
      neonGlow: { enabled: true, color: '#84cc16', intensity: 55, spread: 16, flicker: false },
      warpStyle: 'wave',
      curve: 28,
      fontWeight: '900',
    },
  },
  warmHoneyMelt: {
    id: 'warmHoneyMelt',
    name: 'Warm Honey Drip',
    category: 'melting',
    tags: ['liquid', 'gold'],
    icon: 'DRIP',
    tagline: 'Glossy golden amber melt with soft organic wave distortion',
    previewColor: '#fbbf24',
    previewBg: '#271504',
    previewTextShadow: '0 4px 8px rgba(217,119,6,0.75)',
    previewBorder: '1px solid #f59e0b',
    changes: {
      color: '#fbbf24',
      gradient: { enabled: true, startColor: '#fef08a', endColor: '#d97706', angle: 180 },
      textStroke: { width: 1.5, color: '#fef9c3' },
      warpStyle: 'wave',
      curve: 22,
      fontWeight: '900',
    },
  },

  // --- LIQUID ---
  iridescentOilLiquid: {
    id: 'iridescentOilLiquid',
    name: 'Iridescent Oil Liquid',
    category: 'liquid',
    featured: true,
    tags: ['chrome', 'cool'],
    icon: 'LIQ',
    tagline: 'Holographic petrol liquid sheen with fluid bulge warp',
    previewColor: '#f0abfc',
    previewBg: '#170a26',
    previewTextShadow: '0 0 12px rgba(232,121,249,0.7)',
    previewBorder: '1px solid #e879f9',
    changes: {
      color: '#e879f9',
      gradient: { enabled: true, startColor: '#38bdf8', endColor: '#f472b6', angle: 135 },
      textStroke: { width: 1.5, color: '#f5d0fe' },
      neonGlow: { enabled: true, color: '#c084fc', intensity: 45, spread: 14, flicker: false },
      warpStyle: 'bulge',
      curve: 18,
      fontWeight: '900',
    },
  },

  // --- BROKEN ---
  shatteredGlassBroken: {
    id: 'shatteredGlassBroken',
    name: 'Shattered Fracture',
    category: 'broken',
    tags: ['glitch', 'cool'],
    icon: 'BRKN',
    tagline: 'Hollow razor-outline split with sharp offset fracture shadow',
    previewColor: '#ffffff',
    previewBg: '#09090b',
    previewTextShadow: '3px -2px 0 #f43f5e, -3px 2px 0 #38bdf8',
    previewBorder: '1px solid #ffffff',
    changes: {
      color: 'transparent',
      styleType: 'hollow',
      textStroke: { width: 2.2, color: '#ffffff' },
      textShadow: { offsetX: 4, offsetY: -3, blur: 0, color: '#f43f5e' },
      letterSpacing: 4,
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },
  distressedStampBroken: {
    id: 'distressedStampBroken',
    name: 'Brutalist Concrete Crack',
    category: 'broken',
    tags: ['retro'],
    icon: 'CRCK',
    tagline: 'Heavy distressed deboss outline for underground zine headlines',
    previewColor: '#d6d3d1',
    previewBg: '#1c1917',
    previewTextShadow: '2px 2px 0 #000000',
    previewBorder: '1px solid #78716c',
    changes: {
      color: '#d6d3d1',
      styleType: 'deboss',
      depth: 4,
      textStroke: { width: 2, color: '#292524' },
      textShadow: { offsetX: 3, offsetY: 3, blur: 0, color: '#0c0a09' },
      letterSpacing: 2,
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },

  // --- COOL & RETRO HIGHLIGHTS ---
  synthwave80sRetro: {
    id: 'synthwave80sRetro',
    name: '80s Synthwave Sunset',
    category: 'retro',
    featured: true,
    tags: ['cool', 'glow'],
    icon: '80S',
    tagline: 'Hot pink to sunset orange retro arcade chrome gradient',
    previewColor: '#fb7185',
    previewBg: '#1e0b2e',
    previewTextShadow: '0 0 12px rgba(244,63,94,0.8), 0 4px 0 #4c0519',
    previewBorder: '1px solid #fb7185',
    changes: {
      color: '#fb7185',
      gradient: { enabled: true, startColor: '#fde047', endColor: '#ec4899', angle: 180 },
      textStroke: { width: 1.5, color: '#fff1f2' },
      textShadow: { offsetX: 0, offsetY: 4, blur: 0, color: '#4c0519' },
      neonGlow: { enabled: true, color: '#f43f5e', intensity: 50, spread: 16, flicker: false },
      fontWeight: '900',
      textTransform: 'uppercase',
    },
  },
  streetwearHeavyCool: {
    id: 'streetwearHeavyCool',
    name: 'Streetwear Heavy Pop',
    category: 'cool',
    featured: true,
    tags: ['3d'],
    icon: 'COOL',
    tagline: 'Ultra-bold white outline block with hard lime drop offset',
    previewColor: '#ffffff',
    previewBg: '#09090b',
    previewTextShadow: '4px 4px 0 #c4f135',
    previewBorder: '1px solid #c4f135',
    changes: {
      color: '#ffffff',
      textStroke: { width: 2.5, color: '#09090b' },
      textShadow: { offsetX: 5, offsetY: 5, blur: 0, color: '#c4f135' },
      fontWeight: '900',
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
  },

  // --- BUBBLE / INFLATED 3D BALLOON TEXT ---
  bubbleGumPop: {
    id: 'bubbleGumPop',
    name: 'Bubble Gum Pop',
    category: 'bubble',
    featured: true,
    tags: ['3d', 'cool'],
    icon: 'BUB',
    tagline: 'Inflated glossy pink balloon typography with specular 3D highlight',
    previewColor: '#ff77c8',
    previewBg: '#270a1f',
    previewTextShadow: '0 4px 0 #be185d, 0 8px 16px rgba(236,72,153,0.45)',
    previewBorder: '1px solid #f472b6',
    changes: {
      color: '#ff6ec7',
      fontFamily: 'Fredoka',
      fontWeight: '700',
      letterSpacing: 2,
      textStroke: { width: 2.5, color: '#ffffff' },
      textShadow: { offsetX: 0, offsetY: 5, blur: 0, color: '#be185d' },
      surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.15 },
    },
  },
  inflatedChromeBubble: {
    id: 'inflatedChromeBubble',
    name: 'Inflated Chrome Balloon',
    category: 'bubble',
    featured: true,
    tags: ['chrome', '3d'],
    icon: 'FOIL',
    tagline: 'Puffy Y2K metallic foil balloon letters with liquid chrome specular shine',
    previewColor: '#f4f4f5',
    previewBg: '#09090b',
    previewTextShadow: '0 3px 0 #52525b, 0 0 14px rgba(148,163,184,0.65)',
    previewBorder: '1px solid #e4e4e7',
    changes: {
      color: '#e4e4e7',
      fontFamily: 'Fredoka',
      fontWeight: '700',
      letterSpacing: 2,
      textStroke: { width: 2, color: '#ffffff' },
      textShadow: { offsetX: 0, offsetY: 4, blur: 10, color: 'rgba(15,23,42,0.75)' },
      surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.2 },
    },
  },
  skyJellyBubble: {
    id: 'skyJellyBubble',
    name: 'Sky Jelly Bubble',
    category: 'bubble',
    tags: ['water', '3d', 'liquid'],
    icon: 'JELLY',
    tagline: 'Glossy sky-cyan inflated jelly letters with soft glassy shine',
    previewColor: '#38bdf8',
    previewBg: '#082f49',
    previewTextShadow: '0 4px 0 #0369a1, 0 0 12px rgba(56,189,248,0.55)',
    previewBorder: '1px solid #7dd3fc',
    changes: {
      color: '#38bdf8',
      fontFamily: 'Fredoka',
      fontWeight: '700',
      letterSpacing: 2,
      textStroke: { width: 2, color: '#e0f2fe' },
      textShadow: { offsetX: 0, offsetY: 5, blur: 2, color: '#0369a1' },
      surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.25 },
    },
  },
  acidSlimeBubble: {
    id: 'acidSlimeBubble',
    name: 'Acid Slime Bubble',
    category: 'bubble',
    tags: ['cool', 'liquid', 'glow'],
    icon: 'SLIME',
    tagline: 'Neon lime inflated street-pop bubble text with bold obsidian rim',
    previewColor: '#c4f135',
    previewBg: '#09090b',
    previewTextShadow: '0 4px 0 #365314, 0 0 12px rgba(196,241,53,0.45)',
    previewBorder: '1px solid #c4f135',
    changes: {
      color: '#c4f135',
      fontFamily: 'Fredoka',
      fontWeight: '700',
      letterSpacing: 2,
      textStroke: { width: 3, color: '#18181b' },
      textShadow: { offsetX: 0, offsetY: 5, blur: 0, color: '#365314' },
      surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.1 },
    },
  },
  peachCreamBubble: {
    id: 'peachCreamBubble',
    name: 'Peach Cream Puff',
    category: 'bubble',
    tags: ['3d', 'retro'],
    icon: 'PUFF',
    tagline: 'Soft editorial coral-peach puffy bubble lettering with cream outline',
    previewColor: '#fb923c',
    previewBg: '#27140d',
    previewTextShadow: '0 4px 0 #c2410c, 0 6px 14px rgba(251,146,60,0.4)',
    previewBorder: '1px solid #fdba74',
    changes: {
      color: '#fb923c',
      fontFamily: 'Fredoka',
      fontWeight: '700',
      letterSpacing: 1.5,
      textStroke: { width: 2.5, color: '#fff7ed' },
      textShadow: { offsetX: 0, offsetY: 5, blur: 0, color: '#c2410c' },
      surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.05 },
    },
  },
};

export const TEXT_EFFECT_PRESET_LIST = Object.values(TEXT_EFFECT_PRESETS);

export function getPresetsByCategory(category: TextEffectCategory): TextEffectPreset[] {
  if (category === 'all') {
    return TEXT_EFFECT_PRESET_LIST;
  }
  if (category === 'featured') {
    return TEXT_EFFECT_PRESET_LIST.filter((p) => p.featured);
  }
  return TEXT_EFFECT_PRESET_LIST.filter(
    (p) => p.category === category || (Array.isArray(p.tags) && p.tags.includes(category))
  );
}

export function applyTextEffectPreset(layer: TextLayer, presetId: string): Partial<TextLayer> {
  const preset = TEXT_EFFECT_PRESETS[presetId];
  if (!preset) {
    return {};
  }
  return {
    ...preset.changes,
  };
}
