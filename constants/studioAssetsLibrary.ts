import { Gradient } from '../types';
import { NB3_STUDIO_3D_PROPS } from './nb3Studio2026Packs';

export type Typography3DMaterial =
  | 'liquid-chrome'
  | 'chrome-drip'
  | 'chrome-razor'
  | 'inflatable-chrome'
  | 'balloon-gold'
  | 'frosted-glass'
  | 'prism-glass'
  | 'foil-gold'
  | 'molten-gold'
  | 'obsidian-gold'
  | 'diamond-iced'
  | 'graffiti-neon'
  | 'graffiti-wildstyle'
  | 'neon-tube'
  | 'liquid-metal'
  | 'acid-slime'
  | 'holographic-foil'
  | 'extruded-block'
  | 'foil-ruby'
  | 'gummy-blue'
  | 'gummy-pink'
  | 'concrete'
  | 'faceted-mint'
  | 'cartoon-clay';

export type Typography3DCategory =
  | 'all'
  | 'chrome'
  | 'inflatable'
  | 'glass'
  | 'gold'
  | 'graffiti'
  | 'liquid-metal'
  | 'numbers'
  | 'symbols';

export const STUDIO_3D_TYPOGRAPHY_MATERIALS: Array<{
  id: Typography3DMaterial;
  label: string;
  category: Exclude<Typography3DCategory, 'all' | 'numbers' | 'symbols'>;
}> = [
  { id: 'liquid-chrome', label: 'Chrome', category: 'chrome' },
  { id: 'chrome-drip', label: 'Chrome Drip', category: 'chrome' },
  { id: 'chrome-razor', label: 'Razor Chrome', category: 'chrome' },
  { id: 'inflatable-chrome', label: 'Inflatable', category: 'inflatable' },
  { id: 'balloon-gold', label: 'Gold Balloon', category: 'inflatable' },
  { id: 'frosted-glass', label: 'Glass', category: 'glass' },
  { id: 'prism-glass', label: 'Prism Glass', category: 'glass' },
  { id: 'foil-gold', label: 'Gold Foil', category: 'gold' },
  { id: 'molten-gold', label: 'Molten Gold', category: 'gold' },
  { id: 'obsidian-gold', label: 'Obsidian Gold', category: 'gold' },
  { id: 'diamond-iced', label: 'Iced Diamond', category: 'gold' },
  { id: 'graffiti-neon', label: 'Graffiti 3D', category: 'graffiti' },
  { id: 'graffiti-wildstyle', label: 'Wildstyle 3D', category: 'graffiti' },
  { id: 'neon-tube', label: 'Neon Tube', category: 'graffiti' },
  { id: 'liquid-metal', label: 'Liquid Metal', category: 'liquid-metal' },
  { id: 'acid-slime', label: 'Acid Liquid', category: 'liquid-metal' },
  { id: 'holographic-foil', label: 'Holo Foil', category: 'liquid-metal' },
  { id: 'extruded-block', label: 'Extruded 3D', category: 'chrome' },
  { id: 'foil-ruby', label: 'Ruby Foil', category: 'inflatable' },
  { id: 'gummy-blue', label: 'Blue Balloon', category: 'inflatable' },
  { id: 'gummy-pink', label: 'Pink Balloon', category: 'inflatable' },
  { id: 'concrete', label: 'Concrete', category: 'chrome' },
  { id: 'faceted-mint', label: 'Mint Glass', category: 'glass' },
  { id: 'cartoon-clay', label: 'Clay Pop', category: 'graffiti' },
];

export interface Studio3DProp {
  id: string;
  name: string;
  subcategory: 'downloaded' | 'lifestyle' | 'stickers' | 'decorative';
  src?: string;
  svgData?: string;
  keywords: string[];
}

export interface StudioVectorPack {
  id: string;
  title: string;
  accentColor: string;
  items: Array<{
    id: string;
    name: string;
    svgData: string;
    keywords: string[];
  }>;
}

export interface AtmosphericGradientPreset {
  id: string;
  name: string;
  description: string;
  previewCss: string;
  gradient: Gradient;
  defaultOpacity: number;
  keywords: string[];
}

function escapeSvgXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashTypographyKey(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Computes responsive SVG viewBox dimensions for 1-to-10 character 3D typography glyphs.
 */
export function get3DTypographyDimensions(text: string): { width: number; height: number; fontSize: number } {
  const len = Math.max(1, Math.min(10, (text || 'A').trim().length));
  if (len <= 1) {
    return { width: 120, height: 120, fontSize: 92 };
  }
  if (len === 2) {
    return { width: 170, height: 120, fontSize: 84 };
  }
  if (len === 3) {
    return { width: 230, height: 120, fontSize: 78 };
  }
  if (len === 4) {
    return { width: 290, height: 120, fontSize: 74 };
  }
  if (len <= 6) {
    return { width: 370, height: 120, fontSize: 66 };
  }
  if (len <= 8) {
    return { width: 450, height: 120, fontSize: 60 };
  }
  return { width: 520, height: 120, fontSize: 54 };
}

/**
 * Generates a scalable, transparent SVG 3D letter, word (up to 10 chars), number, or symbol
 * in one of 24 physical 3D material finishes (chrome, inflatable, glass, gold, diamond, graffiti, neon, liquid metal, extruded).
 */
export function build3DTypographySvg(char: string, material: Typography3DMaterial, idPrefix = 't3d'): string {
  const raw = (char || 'A').trim().slice(0, 10).toUpperCase() || 'A';
  const safeXml = escapeSvgXml(raw);
  const { width: vw, height: vh, fontSize: fs } = get3DTypographyDimensions(raw);
  const cx = Math.round(vw / 2);
  const cy = 92;
  const uid = `${idPrefix}_${material.replace(/[^a-z0-9]/g, '')}_${hashTypographyKey(raw)}`;

  const buildExtrusionStack = (
    steps: number,
    dxStep: number,
    dyStep: number,
    fills: string[],
    fontFamily: string,
    extraStroke?: string
  ): string => {
    const layers: string[] = [];
    for (let i = steps; i >= 1; i--) {
      const fill = fills[Math.min(fills.length - 1, Math.floor(((i - 1) / Math.max(1, steps)) * fills.length))];
      layers.push(
        `<text x="${(cx + i * dxStep).toFixed(1)}" y="${(cy + i * dyStep).toFixed(1)}" text-anchor="middle" font-family="${fontFamily}" font-weight="900" font-size="${fs}" fill="${fill}"${extraStroke || ''}>${safeXml}</text>`
      );
    }
    return layers.join('\n        ');
  };

  switch (material) {
    case 'chrome-drip': {
      const ff = 'Arial Black, Impact, sans-serif';
      const stack = buildExtrusionStack(7, 0.8, 2.0, ['#64748b', '#334155', '#0f172a', '#020617'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="28%" stop-color="#94a3b8"/>
            <stop offset="48%" stop-color="#020617"/>
            <stop offset="56%" stop-color="#e0f2fe"/>
            <stop offset="80%" stop-color="#64748b"/>
            <stop offset="100%" stop-color="#f1f5f9"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="7" stdDeviation="4" flood-color="#000000" flood-opacity="0.5"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#f8fafc" stroke-width="3" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 1.5}" y="${cy - 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.8">${safeXml}</text>
      </svg>`;
    }

    case 'diamond-iced': {
      const ff = 'Arial Black, Impact, sans-serif';
      const stack = buildExtrusionStack(5, 1.3, 1.6, ['#cbd5e1', '#94a3b8', '#475569'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <pattern id="${uid}_pave" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="#e2e8f0"/>
            <circle cx="4" cy="4" r="2.7" fill="#ffffff" stroke="#94a3b8" stroke-width="0.7"/>
            <circle cx="3.1" cy="3.1" r="0.9" fill="#bae6fd"/>
          </pattern>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#0ea5e9" flood-opacity="0.45"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_pave)" stroke="#f8fafc" stroke-width="3.2" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 1.5}" y="${cy - 2}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.85">${safeXml}</text>
      </svg>`;
    }

    case 'neon-tube': {
      const ff = 'Arial Rounded MT Bold, Arial Black, sans-serif';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#22d3ee"/>
            <stop offset="50%" stop-color="#e879f9"/>
            <stop offset="100%" stop-color="#f43f5e"/>
          </linearGradient>
          <filter id="${uid}_glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="5" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="url(#${uid}_g)" stroke-width="10" stroke-linejoin="round" filter="url(#${uid}_glow)">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="3" stroke-linejoin="round">${safeXml}</text>
      </svg>`;
    }

    case 'holographic-foil': {
      const ff = 'Arial Black, Impact, sans-serif';
      const stack = buildExtrusionStack(5, 1.4, 1.6, ['#a855f7', '#ec4899', '#0ea5e9', '#1e1b4b'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="24%" stop-color="#f472b6"/>
            <stop offset="48%" stop-color="#60a5fa"/>
            <stop offset="72%" stop-color="#34d399"/>
            <stop offset="100%" stop-color="#e879f9"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#3b0764" flood-opacity="0.45"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 2}" y="${cy - 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-opacity="0.75">${safeXml}</text>
      </svg>`;
    }

    case 'liquid-chrome': {
      const ff = 'Arial Black, Impact, sans-serif';
      const stack = buildExtrusionStack(5, 1.3, 1.6, ['#475569', '#334155', '#1e293b', '#0f172a'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="12%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="22%" stop-color="#cbd5e1"/>
            <stop offset="46%" stop-color="#0f172a"/>
            <stop offset="52%" stop-color="#f8fafc"/>
            <stop offset="76%" stop-color="#94a3b8"/>
            <stop offset="100%" stop-color="#e2e8f0"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#000000" flood-opacity="0.45"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 1.5}" y="${cy - 2.5}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.72">${safeXml}</text>
      </svg>`;
    }

    case 'inflatable-chrome': {
      const ff = 'Arial Rounded MT Bold, Arial Black, sans-serif';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <radialGradient id="${uid}_g" cx="35%" cy="24%" r="74%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="26%" stop-color="#e0e7ff"/>
            <stop offset="54%" stop-color="#818cf8"/>
            <stop offset="78%" stop-color="#312e81"/>
            <stop offset="100%" stop-color="#c4b5fd"/>
          </radialGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="7" stdDeviation="5" flood-color="#1e1b4b" flood-opacity="0.45"/>
          </filter>
        </defs>
        <text x="${cx + 2}" y="${cy + 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="#1e1b4b" stroke="#1e1b4b" stroke-width="12" stroke-linejoin="round">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#e0e7ff" stroke-width="7" stroke-linejoin="round" paint-order="stroke fill" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 2.5}" y="${cy - 3.5}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-opacity="0.65" stroke-linejoin="round">${safeXml}</text>
      </svg>`;
    }

    case 'frosted-glass': {
      const ff = 'Arial Black, Impact, sans-serif';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
            <stop offset="35%" stop-color="#bae6fd" stop-opacity="0.45"/>
            <stop offset="68%" stop-color="#c4b5fd" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#e0f2fe" stop-opacity="0.68"/>
          </linearGradient>
          <linearGradient id="${uid}_rim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="48%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#f472b6"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#0284c7" flood-opacity="0.35"/>
          </filter>
        </defs>
        <text x="${cx + 4}" y="${cy + 4}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="#38bdf8" fill-opacity="0.22">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="url(#${uid}_rim)" stroke-width="3" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 2}" y="${cy - 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-opacity="0.82">${safeXml}</text>
      </svg>`;
    }

    case 'graffiti-neon': {
      const ff = 'Impact, Arial Black, sans-serif';
      const stack = buildExtrusionStack(
        6,
        1.7,
        1.8,
        ['#09090b', '#09090b'],
        ff,
        ' stroke="#09090b" stroke-width="10" stroke-linejoin="round"'
      );
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#facc15"/>
            <stop offset="42%" stop-color="#ec4899"/>
            <stop offset="78%" stop-color="#8b5cf6"/>
            <stop offset="100%" stop-color="#22d3ee"/>
          </linearGradient>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#09090b" stroke-width="8" stroke-linejoin="round" paint-order="stroke fill">${safeXml}</text>
        <text x="${cx - 2}" y="${cy - 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-opacity="0.72" stroke-dasharray="18 6">${safeXml}</text>
      </svg>`;
    }

    case 'liquid-metal': {
      const ff = 'Arial Black, Impact, sans-serif';
      const stack = buildExtrusionStack(5, 1.4, 1.5, ['#3b0764', '#1e1b4b', '#09090b'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="5%" y1="0%" x2="95%" y2="100%">
            <stop offset="0%" stop-color="#f5d0fe"/>
            <stop offset="20%" stop-color="#c084fc"/>
            <stop offset="42%" stop-color="#0f172a"/>
            <stop offset="56%" stop-color="#38bdf8"/>
            <stop offset="76%" stop-color="#e2e8f0"/>
            <stop offset="100%" stop-color="#1e293b"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#581c87" flood-opacity="0.45"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#e9d5ff" stroke-width="2.2" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 2}" y="${cy - 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.7">${safeXml}</text>
      </svg>`;
    }

    case 'extruded-block': {
      const ff = 'Impact, Arial Black, sans-serif';
      const stack = buildExtrusionStack(7, 1.6, 1.8, ['#1d4ed8', '#1e40af', '#1e3a8a', '#172554'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="45%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#ea580c"/>
          </linearGradient>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#fef9c3" stroke-width="2" stroke-linejoin="round">${safeXml}</text>
      </svg>`;
    }

    case 'molten-gold': {
      const ff = 'Arial Black, Impact, sans-serif';
      const stack = buildExtrusionStack(6, 1.4, 1.7, ['#b45309', '#92400e', '#78350f', '#451a03'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="22%" stop-color="#facc15"/>
            <stop offset="48%" stop-color="#92400e"/>
            <stop offset="68%" stop-color="#fde047"/>
            <stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#451a03" flood-opacity="0.45"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#fef08a" stroke-width="2.5" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 2}" y="${cy - 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.68">${safeXml}</text>
      </svg>`;
    }

    case 'foil-gold':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="#fff7c2"/>
            <stop offset="28%" stop-color="#f5b800"/>
            <stop offset="55%" stop-color="#b45309"/>
            <stop offset="78%" stop-color="#fde047"/>
            <stop offset="100%" stop-color="#78350f"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#000000" flood-opacity="0.38"/>
          </filter>
        </defs>
        <text x="${cx + 3}" y="${cy + 4}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="#78350f">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#fef08a" stroke-width="2.5" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 2}" y="${cy - 4}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.55">${safeXml}</text>
      </svg>`;

    case 'foil-ruby':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="10%" y1="5%" x2="90%" y2="95%">
            <stop offset="0%" stop-color="#fda4af"/>
            <stop offset="30%" stop-color="#e11d48"/>
            <stop offset="60%" stop-color="#881337"/>
            <stop offset="82%" stop-color="#fb7185"/>
            <stop offset="100%" stop-color="#4c0519"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#000000" flood-opacity="0.38"/>
          </filter>
        </defs>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#fecdd3" stroke-width="2" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 3}" y="${cy - 4}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.5">${safeXml}</text>
      </svg>`;

    case 'gummy-blue':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#93c5fd"/>
            <stop offset="35%" stop-color="#2563eb"/>
            <stop offset="78%" stop-color="#1d4ed8"/>
            <stop offset="100%" stop-color="#1e3a8a"/>
          </radialGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#0f172a" flood-opacity="0.35"/>
          </filter>
        </defs>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial Black, sans-serif" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#1e40af" stroke-width="4" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 3}" y="${cy - 4}" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial Black, sans-serif" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.45">${safeXml}</text>
      </svg>`;

    case 'gummy-pink':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#fdf2f8"/>
            <stop offset="32%" stop-color="#f472b6"/>
            <stop offset="75%" stop-color="#db2777"/>
            <stop offset="100%" stop-color="#831843"/>
          </radialGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#500724" flood-opacity="0.35"/>
          </filter>
        </defs>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial Black, sans-serif" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#ec4899" stroke-width="3.5" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 3}" y="${cy - 4}" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial Black, sans-serif" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.55">${safeXml}</text>
      </svg>`;

    case 'concrete':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#d6d3d1"/>
            <stop offset="50%" stop-color="#a8a29e"/>
            <stop offset="100%" stop-color="#78716c"/>
          </linearGradient>
        </defs>
        <text x="${cx + 5}" y="${cy + 5}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="#44403c">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#e7e5e4" stroke-width="1.5">${safeXml}</text>
      </svg>`;

    case 'faceted-mint':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ccfbf1"/>
            <stop offset="50%" stop-color="#5eead4"/>
            <stop offset="100%" stop-color="#0d9488"/>
          </linearGradient>
        </defs>
        <text x="${cx + 5}" y="${cy + 5}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="#115e59">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#99f6e4" stroke-width="1.8">${safeXml}</text>
      </svg>`;

    case 'chrome-razor': {
      const ff = 'Impact, Arial Black, sans-serif';
      const stack = buildExtrusionStack(8, 1.1, 1.8, ['#38bdf8', '#334155', '#0f172a', '#020617'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="22%" stop-color="#bae6fd"/>
            <stop offset="46%" stop-color="#0f172a"/>
            <stop offset="53%" stop-color="#f0abfc"/>
            <stop offset="76%" stop-color="#94a3b8"/>
            <stop offset="100%" stop-color="#ffffff"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#38bdf8" flood-opacity="0.45"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="miter" filter="url(#${uid}_s)">${safeXml}</text>
      </svg>`;
    }

    case 'balloon-gold': {
      const ff = 'Arial Black, sans-serif';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <radialGradient id="${uid}_g" cx="38%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#fffbeb"/>
            <stop offset="28%" stop-color="#fde047"/>
            <stop offset="68%" stop-color="#d97706"/>
            <stop offset="100%" stop-color="#78350f"/>
          </radialGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="4" flood-color="#451a03" flood-opacity="0.45"/>
          </filter>
        </defs>
        <text x="${cx + 3}" y="${cy + 5}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="#78350f" stroke="#78350f" stroke-width="16" stroke-linejoin="round">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#fef08a" stroke-width="9" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
        <text x="${cx - 2}" y="${cy - 4}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-opacity="0.72" stroke-width="2.2" stroke-linejoin="round">${safeXml}</text>
      </svg>`;
    }

    case 'prism-glass': {
      const ff = 'Arial Black, sans-serif';
      const stack = buildExtrusionStack(5, 1.0, 1.5, ['#38bdf8', '#818cf8', '#c084fc'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.92"/>
            <stop offset="45%" stop-color="#c084fc" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#f472b6" stop-opacity="0.82"/>
          </linearGradient>
          <linearGradient id="${uid}_r" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="50%" stop-color="#67e8f9"/>
            <stop offset="100%" stop-color="#f472b6"/>
          </linearGradient>
        </defs>
        <g opacity="0.42">${stack}</g>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="url(#${uid}_r)" stroke-width="3.2" stroke-linejoin="round">${safeXml}</text>
      </svg>`;
    }

    case 'graffiti-wildstyle': {
      const ff = 'Impact, Arial Black, sans-serif';
      const stack = buildExtrusionStack(
        9,
        1.3,
        1.7,
        ['#18181b', '#09090b'],
        ff,
        ' stroke="#09090b" stroke-width="10" stroke-linejoin="round"'
      );
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#facc15"/>
            <stop offset="48%" stop-color="#f97316"/>
            <stop offset="100%" stop-color="#ec4899"/>
          </linearGradient>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#09090b" stroke-width="6" stroke-linejoin="round">${safeXml}</text>
        <text x="${cx - 1.5}" y="${cy - 3}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="none" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.6">${safeXml}</text>
      </svg>`;
    }

    case 'obsidian-gold': {
      const ff = 'Arial Black, Impact, sans-serif';
      const stack = buildExtrusionStack(7, 1.1, 1.8, ['#fef08a', '#d4af37', '#b45309', '#78350f'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3f3f46"/>
            <stop offset="50%" stop-color="#18181b"/>
            <stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#facc15" stroke-width="3.2" stroke-linejoin="round">${safeXml}</text>
      </svg>`;
    }

    case 'acid-slime': {
      const ff = 'Arial Black, sans-serif';
      const stack = buildExtrusionStack(7, 0.9, 2.0, ['#4d7c0f', '#1a2e05', '#09090b'], ff);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <defs>
          <linearGradient id="${uid}_g" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ecfccb"/>
            <stop offset="32%" stop-color="#c4f135"/>
            <stop offset="72%" stop-color="#65a30d"/>
            <stop offset="100%" stop-color="#bef264"/>
          </linearGradient>
          <filter id="${uid}_s" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#84cc16" flood-opacity="0.45"/>
          </filter>
        </defs>
        ${stack}
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="${ff}" font-weight="900" font-size="${fs}" fill="url(#${uid}_g)" stroke="#ecfccb" stroke-width="2.4" stroke-linejoin="round" filter="url(#${uid}_s)">${safeXml}</text>
      </svg>`;
    }

    case 'cartoon-clay':
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}">
        <text x="${cx + 3}" y="${cy + 4}" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="${fs}" fill="#7e22ce" stroke="#7e22ce" stroke-width="14" stroke-linejoin="round">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="${fs}" fill="#facc15" stroke="#a855f7" stroke-width="7" stroke-linejoin="round">${safeXml}</text>
        <text x="${cx}" y="${cy}" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="${fs}" fill="#fde047">${safeXml}</text>
      </svg>`;
  }
}

export const STUDIO_3D_TYPOGRAPHY_PRESETS: Array<{
  id: string;
  char: string;
  material: Typography3DMaterial;
  category: Exclude<Typography3DCategory, 'all'>;
  name: string;
  keywords: string[];
}> = [
  // Chrome Letters
  {
    id: 't3d-chrome-A',
    char: 'A',
    material: 'liquid-chrome',
    category: 'chrome',
    name: 'Chrome Letter A',
    keywords: ['3d', 'chrome', 'letter', 'metallic', 'silver', 'a'],
  },
  {
    id: 't3d-chrome-K',
    char: 'K',
    material: 'liquid-chrome',
    category: 'chrome',
    name: 'Chrome Letter K',
    keywords: ['3d', 'chrome', 'letter', 'metallic', 'silver', 'k'],
  },
  {
    id: 't3d-chrome-X',
    char: 'X',
    material: 'liquid-chrome',
    category: 'chrome',
    name: 'Chrome Letter X',
    keywords: ['3d', 'chrome', 'letter', 'metallic', 'y2k', 'x'],
  },
  {
    id: 't3d-chrome-VIP',
    char: 'VIP',
    material: 'liquid-chrome',
    category: 'chrome',
    name: 'Chrome VIP Badge',
    keywords: ['3d', 'chrome', 'word', 'vip', 'flyer', 'club'],
  },
  {
    id: 't3d-chrome-NEW',
    char: 'NEW',
    material: 'liquid-chrome',
    category: 'chrome',
    name: 'Chrome NEW Tag',
    keywords: ['3d', 'chrome', 'word', 'new', 'drop', 'launch'],
  },
  // Inflatable Text & Balloons
  {
    id: 't3d-infl-HYPE',
    char: 'HYPE',
    material: 'inflatable-chrome',
    category: 'inflatable',
    name: 'Inflatable HYPE',
    keywords: ['3d', 'inflatable', 'balloon', 'puffy', 'hype', 'poster'],
  },
  {
    id: 't3d-infl-POP',
    char: 'POP',
    material: 'gummy-pink',
    category: 'inflatable',
    name: 'Inflatable Pink POP',
    keywords: ['3d', 'inflatable', 'balloon', 'pink', 'pop'],
  },
  {
    id: 't3d-infl-B',
    char: 'B',
    material: 'inflatable-chrome',
    category: 'inflatable',
    name: 'Inflatable Chrome B',
    keywords: ['3d', 'inflatable', 'balloon', 'letter', 'b'],
  },
  {
    id: 't3d-ruby-A',
    char: 'A',
    material: 'foil-ruby',
    category: 'inflatable',
    name: 'Ruby Foil A',
    keywords: ['3d', 'letter', 'foil', 'balloon', 'red', 'a'],
  },
  {
    id: 't3d-pink-O',
    char: 'O',
    material: 'gummy-pink',
    category: 'inflatable',
    name: 'Balloon Pink O',
    keywords: ['3d', 'letter', 'gummy', 'bubble', 'pink', 'o'],
  },
  {
    id: 't3d-pink-X',
    char: 'X',
    material: 'gummy-pink',
    category: 'inflatable',
    name: 'Balloon Pink X',
    keywords: ['3d', 'letter', 'gummy', 'bubble', 'pink', 'x'],
  },
  // Glass Lettering
  {
    id: 't3d-glass-G',
    char: 'G',
    material: 'frosted-glass',
    category: 'glass',
    name: 'Frosted Glass G',
    keywords: ['3d', 'glass', 'crystal', 'letter', 'frosted', 'g'],
  },
  {
    id: 't3d-glass-AIR',
    char: 'AIR',
    material: 'frosted-glass',
    category: 'glass',
    name: 'Glass AIR Wordmark',
    keywords: ['3d', 'glass', 'crystal', 'air', 'editorial'],
  },
  {
    id: 't3d-glass-01',
    char: '01',
    material: 'frosted-glass',
    category: 'glass',
    name: 'Frosted Glass 01',
    keywords: ['3d', 'glass', 'number', '01', 'minimal'],
  },
  {
    id: 't3d-mint-2',
    char: '2',
    material: 'faceted-mint',
    category: 'glass',
    name: 'Faceted Mint 2',
    keywords: ['3d', 'number', 'faceted', 'mint', 'glass', '2'],
  },
  {
    id: 't3d-mint-4',
    char: '4',
    material: 'faceted-mint',
    category: 'glass',
    name: 'Faceted Mint 4',
    keywords: ['3d', 'number', 'faceted', 'mint', 'glass', '4'],
  },
  // Gold Lettering
  {
    id: 't3d-gold-24K',
    char: '24K',
    material: 'molten-gold',
    category: 'gold',
    name: 'Molten Gold 24K',
    keywords: ['3d', 'gold', 'luxury', '24k', 'metallic'],
  },
  {
    id: 't3d-gold-PRO',
    char: 'PRO',
    material: 'molten-gold',
    category: 'gold',
    name: 'Molten Gold PRO',
    keywords: ['3d', 'gold', 'luxury', 'pro', 'badge'],
  },
  {
    id: 't3d-gold-N',
    char: 'N',
    material: 'foil-gold',
    category: 'gold',
    name: 'Gold Foil N',
    keywords: ['3d', 'letter', 'foil', 'balloon', 'gold', 'n'],
  },
  {
    id: 't3d-gold-1',
    char: '1',
    material: 'foil-gold',
    category: 'gold',
    name: 'Gold Foil 1',
    keywords: ['3d', 'number', 'foil', 'gold', '1'],
  },
  // Graffiti 3D
  {
    id: 't3d-graf-YO',
    char: 'YO!',
    material: 'graffiti-neon',
    category: 'graffiti',
    name: 'Graffiti 3D YO!',
    keywords: ['3d', 'graffiti', 'street', 'hiphop', 'neon', 'yo'],
  },
  {
    id: 't3d-graf-RAW',
    char: 'RAW',
    material: 'graffiti-neon',
    category: 'graffiti',
    name: 'Graffiti 3D RAW',
    keywords: ['3d', 'graffiti', 'street', 'hiphop', 'raw'],
  },
  {
    id: 't3d-graf-Z',
    char: 'Z',
    material: 'graffiti-neon',
    category: 'graffiti',
    name: 'Graffiti Wildstyle Z',
    keywords: ['3d', 'graffiti', 'letter', 'neon', 'z'],
  },
  {
    id: 't3d-clay-A',
    char: 'A',
    material: 'cartoon-clay',
    category: 'graffiti',
    name: 'Clay Pop A',
    keywords: ['3d', 'letter', 'cartoon', 'clay', 'yellow', 'a'],
  },
  {
    id: 't3d-clay-X',
    char: 'X',
    material: 'cartoon-clay',
    category: 'graffiti',
    name: 'Clay Pop X',
    keywords: ['3d', 'letter', 'cartoon', 'clay', 'yellow', 'x'],
  },
  // Liquid Metal
  {
    id: 't3d-lmet-Y2K',
    char: 'Y2K',
    material: 'liquid-metal',
    category: 'liquid-metal',
    name: 'Liquid Metal Y2K',
    keywords: ['3d', 'liquid', 'metal', 'y2k', 'cyber', 'chrome'],
  },
  {
    id: 't3d-lmet-M',
    char: 'M',
    material: 'liquid-metal',
    category: 'liquid-metal',
    name: 'Liquid Metal M',
    keywords: ['3d', 'liquid', 'metal', 'letter', 'cyber', 'm'],
  },
  {
    id: 't3d-lmet-V',
    char: 'V',
    material: 'liquid-metal',
    category: 'liquid-metal',
    name: 'Liquid Metal V',
    keywords: ['3d', 'liquid', 'metal', 'letter', 'cyber', 'v'],
  },
  {
    id: 't3d-lmet-00',
    char: '00',
    material: 'liquid-metal',
    category: 'liquid-metal',
    name: 'Liquid Metal 00',
    keywords: ['3d', 'liquid', 'metal', 'number', '00'],
  },
  // Extruded Numbers
  {
    id: 't3d-ext-2027',
    char: '2027',
    material: 'extruded-block',
    category: 'numbers',
    name: 'Extruded 2027',
    keywords: ['3d', 'number', 'extruded', '2027', 'newyear', 'poster'],
  },
  {
    id: 't3d-ext-num1',
    char: '#1',
    material: 'extruded-block',
    category: 'numbers',
    name: 'Extruded #1',
    keywords: ['3d', 'number', 'extruded', 'rank', 'sports', '1'],
  },
  {
    id: 't3d-ext-50',
    char: '50%',
    material: 'extruded-block',
    category: 'numbers',
    name: 'Extruded 50% Promo',
    keywords: ['3d', 'number', 'extruded', 'sale', 'discount', '50'],
  },
  {
    id: 't3d-concrete-B',
    char: 'B',
    material: 'concrete',
    category: 'numbers',
    name: 'Concrete B',
    keywords: ['3d', 'letter', 'concrete', 'stone', 'brutalist', 'b'],
  },
  {
    id: 't3d-concrete-3',
    char: '3',
    material: 'concrete',
    category: 'numbers',
    name: 'Concrete 3',
    keywords: ['3d', 'number', 'concrete', 'stone', '3'],
  },
  {
    id: 't3d-gummy-0',
    char: '0',
    material: 'gummy-blue',
    category: 'numbers',
    name: 'Glossy Blue 0',
    keywords: ['3d', 'number', 'gummy', 'bubble', 'blue', '0'],
  },
  {
    id: 't3d-gummy-6',
    char: '6',
    material: 'gummy-blue',
    category: 'numbers',
    name: 'Glossy Blue 6',
    keywords: ['3d', 'number', 'gummy', 'bubble', 'blue', '6'],
  },
  // 3D Symbols
  {
    id: 't3d-sym-dollar',
    char: '$',
    material: 'molten-gold',
    category: 'symbols',
    name: '3D Gold Dollar $',
    keywords: ['3d', 'symbol', 'dollar', 'money', 'gold', 'finance'],
  },
  {
    id: 't3d-sym-percent',
    char: '%',
    material: 'extruded-block',
    category: 'symbols',
    name: '3D Extruded Percent %',
    keywords: ['3d', 'symbol', 'percent', 'sale', 'promo', 'discount'],
  },
  {
    id: 't3d-sym-hash',
    char: '#',
    material: 'liquid-chrome',
    category: 'symbols',
    name: '3D Chrome Hashtag #',
    keywords: ['3d', 'symbol', 'hashtag', 'chrome', 'social', 'number'],
  },
  {
    id: 't3d-sym-amp',
    char: '&',
    material: 'frosted-glass',
    category: 'symbols',
    name: '3D Glass Ampersand &',
    keywords: ['3d', 'symbol', 'ampersand', 'glass', 'editorial', 'wedding'],
  },
  {
    id: 't3d-sym-bang',
    char: '!',
    material: 'graffiti-neon',
    category: 'symbols',
    name: '3D Graffiti Exclamation !',
    keywords: ['3d', 'symbol', 'exclamation', 'graffiti', 'hype', 'alert'],
  },
  {
    id: 't3d-sym-plus',
    char: '+',
    material: 'liquid-metal',
    category: 'symbols',
    name: '3D Liquid Metal Plus +',
    keywords: ['3d', 'symbol', 'plus', 'metal', 'cyber', 'add'],
  },
  {
    id: 't3d-sym-naira',
    char: '₦',
    material: 'molten-gold',
    category: 'symbols',
    name: '3D Gold Naira ₦',
    keywords: ['3d', 'symbol', 'naira', 'lagos', 'nigeria', 'gold', 'fintech'],
  },
  {
    id: 't3d-sym-quest',
    char: '?',
    material: 'holographic-foil',
    category: 'symbols',
    name: '3D Holo Question ?',
    keywords: ['3d', 'symbol', 'question', 'holo', 'mystery', 'poster'],
  },
  {
    id: 't3d-sym-at',
    char: '@',
    material: 'neon-tube',
    category: 'symbols',
    name: '3D Neon Handle @',
    keywords: ['3d', 'symbol', 'at', 'social', 'neon', 'handle'],
  },
  {
    id: 't3d-sym-star',
    char: '★',
    material: 'diamond-iced',
    category: 'symbols',
    name: '3D Iced Diamond Star',
    keywords: ['3d', 'symbol', 'star', 'diamond', 'iced', 'hiphop'],
  },
  {
    id: 't3d-num-5',
    char: '5',
    material: 'chrome-drip',
    category: 'numbers',
    name: 'Chrome Drip 5',
    keywords: ['3d', 'number', 'chrome', '5'],
  },
  {
    id: 't3d-num-7',
    char: '7',
    material: 'molten-gold',
    category: 'numbers',
    name: 'Molten Gold 7',
    keywords: ['3d', 'number', 'gold', '7', 'lucky'],
  },
  {
    id: 't3d-num-8',
    char: '8',
    material: 'diamond-iced',
    category: 'numbers',
    name: 'Iced Diamond 8',
    keywords: ['3d', 'number', 'diamond', '8'],
  },
  {
    id: 't3d-num-9',
    char: '9',
    material: 'holographic-foil',
    category: 'numbers',
    name: 'Holo Foil 9',
    keywords: ['3d', 'number', 'holo', '9'],
  },
  {
    id: 't3d-num-100',
    char: '100',
    material: 'graffiti-neon',
    category: 'numbers',
    name: 'Graffiti 100',
    keywords: ['3d', 'number', 'graffiti', '100', 'hiphop'],
  },
  {
    id: 't3d-word-drop',
    char: 'DROP',
    material: 'chrome-drip',
    category: 'chrome',
    name: 'Chrome Drip DROP',
    keywords: ['3d', 'chrome', 'drop', 'streetwear', 'launch'],
  },
  {
    id: 't3d-word-goat',
    char: 'GOAT',
    material: 'diamond-iced',
    category: 'gold',
    name: 'Iced Diamond GOAT',
    keywords: ['3d', 'diamond', 'goat', 'sports', 'hiphop', 'mvp'],
  },
  {
    id: 't3d-word-mvp',
    char: 'MVP',
    material: 'molten-gold',
    category: 'gold',
    name: 'Molten Gold MVP',
    keywords: ['3d', 'gold', 'mvp', 'basketball', 'football', 'sports'],
  },
  {
    id: 't3d-word-live',
    char: 'LIVE',
    material: 'neon-tube',
    category: 'graffiti',
    name: 'Neon Tube LIVE',
    keywords: ['3d', 'neon', 'live', 'concert', 'party', 'flyer'],
  },
  {
    id: 't3d-word-lagos',
    char: 'LAGOS',
    material: 'holographic-foil',
    category: 'liquid-metal',
    name: 'Holo Foil LAGOS',
    keywords: ['3d', 'holo', 'lagos', 'nigeria', 'eko', 'party'],
  },
  {
    id: 't3d-word-sale',
    char: 'SALE',
    material: 'extruded-block',
    category: 'inflatable',
    name: 'Extruded 3D SALE',
    keywords: ['3d', 'sale', 'promo', 'ecommerce', 'discount'],
  },
  {
    id: 't3d-word-hot',
    char: 'HOT',
    material: 'foil-ruby',
    category: 'inflatable',
    name: 'Ruby Foil HOT',
    keywords: ['3d', 'hot', 'foil', 'promo', 'trending'],
  },
  // Wave 2 Expanded 3D Typography & Lettering Presets (+48 across all 8 classes -> 106 total)
  {
    id: 't3d-razor-B',
    char: 'B',
    material: 'chrome-razor',
    category: 'chrome',
    name: 'Razor Chrome B',
    keywords: ['3d', 'chrome', 'letter', 'razor', 'b', 'y2k'],
  },
  {
    id: 't3d-razor-C',
    char: 'C',
    material: 'chrome-razor',
    category: 'chrome',
    name: 'Razor Chrome C',
    keywords: ['3d', 'chrome', 'letter', 'razor', 'c', 'y2k'],
  },
  {
    id: 't3d-razor-D',
    char: 'D',
    material: 'chrome-razor',
    category: 'chrome',
    name: 'Razor Chrome D',
    keywords: ['3d', 'chrome', 'letter', 'razor', 'd', 'y2k'],
  },
  {
    id: 't3d-razor-E',
    char: 'E',
    material: 'liquid-chrome',
    category: 'chrome',
    name: 'Chrome Letter E',
    keywords: ['3d', 'chrome', 'letter', 'e', 'silver'],
  },
  {
    id: 't3d-razor-F',
    char: 'F',
    material: 'chrome-drip',
    category: 'chrome',
    name: 'Chrome Drip F',
    keywords: ['3d', 'chrome', 'letter', 'f', 'drip'],
  },
  {
    id: 't3d-razor-H',
    char: 'H',
    material: 'chrome-razor',
    category: 'chrome',
    name: 'Razor Chrome H',
    keywords: ['3d', 'chrome', 'letter', 'h', 'y2k'],
  },
  {
    id: 't3d-razor-M',
    char: 'M',
    material: 'liquid-chrome',
    category: 'chrome',
    name: 'Chrome Letter M',
    keywords: ['3d', 'chrome', 'letter', 'm', 'silver'],
  },
  {
    id: 't3d-razor-R',
    char: 'R',
    material: 'chrome-razor',
    category: 'chrome',
    name: 'Razor Chrome R',
    keywords: ['3d', 'chrome', 'letter', 'r', 'y2k'],
  },
  {
    id: 't3d-razor-S',
    char: 'S',
    material: 'chrome-drip',
    category: 'chrome',
    name: 'Chrome Drip S',
    keywords: ['3d', 'chrome', 'letter', 's', 'drip'],
  },
  {
    id: 't3d-razor-Z',
    char: 'Z',
    material: 'chrome-razor',
    category: 'chrome',
    name: 'Razor Chrome Z',
    keywords: ['3d', 'chrome', 'letter', 'z', 'y2k'],
  },
  {
    id: 't3d-inf-pop',
    char: 'POP',
    material: 'balloon-gold',
    category: 'inflatable',
    name: 'Gold Balloon POP',
    keywords: ['3d', 'inflatable', 'balloon', 'pop', 'gold'],
  },
  {
    id: 't3d-inf-fun',
    char: 'FUN',
    material: 'gummy-pink',
    category: 'inflatable',
    name: 'Pink Balloon FUN',
    keywords: ['3d', 'inflatable', 'balloon', 'fun', 'pink'],
  },
  {
    id: 't3d-inf-yay',
    char: 'YAY',
    material: 'gummy-blue',
    category: 'inflatable',
    name: 'Blue Balloon YAY',
    keywords: ['3d', 'inflatable', 'balloon', 'yay', 'blue'],
  },
  {
    id: 't3d-inf-wow',
    char: 'WOW',
    material: 'balloon-gold',
    category: 'inflatable',
    name: 'Gold Balloon WOW',
    keywords: ['3d', 'inflatable', 'balloon', 'wow', 'promo'],
  },
  {
    id: 't3d-inf-cool',
    char: 'COOL',
    material: 'inflatable-chrome',
    category: 'inflatable',
    name: 'Chrome Balloon COOL',
    keywords: ['3d', 'inflatable', 'balloon', 'cool', 'chrome'],
  },
  {
    id: 't3d-inf-party',
    char: 'PARTY',
    material: 'foil-ruby',
    category: 'inflatable',
    name: 'Ruby Balloon PARTY',
    keywords: ['3d', 'inflatable', 'balloon', 'party', 'flyer'],
  },
  {
    id: 't3d-gls-pure',
    char: 'PURE',
    material: 'prism-glass',
    category: 'glass',
    name: 'Prism Glass PURE',
    keywords: ['3d', 'glass', 'prism', 'pure', 'beauty'],
  },
  {
    id: 't3d-gls-aura',
    char: 'AURA',
    material: 'prism-glass',
    category: 'glass',
    name: 'Prism Glass AURA',
    keywords: ['3d', 'glass', 'prism', 'aura', 'glow'],
  },
  {
    id: 't3d-gls-ice',
    char: 'ICE',
    material: 'frosted-glass',
    category: 'glass',
    name: 'Frosted Glass ICE',
    keywords: ['3d', 'glass', 'frosted', 'ice', 'cool'],
  },
  {
    id: 't3d-gls-air',
    char: 'AIR',
    material: 'faceted-mint',
    category: 'glass',
    name: 'Mint Glass AIR',
    keywords: ['3d', 'glass', 'mint', 'air', 'clean'],
  },
  {
    id: 't3d-gls-glow',
    char: 'GLOW',
    material: 'prism-glass',
    category: 'glass',
    name: 'Prism Glass GLOW',
    keywords: ['3d', 'glass', 'prism', 'glow', 'skincare'],
  },
  {
    id: 't3d-gls-zero',
    char: 'ZERO',
    material: 'frosted-glass',
    category: 'glass',
    name: 'Frosted Glass ZERO',
    keywords: ['3d', 'glass', 'zero', 'minimal'],
  },
  {
    id: 't3d-gld-king',
    char: 'KING',
    material: 'obsidian-gold',
    category: 'gold',
    name: 'Obsidian Gold KING',
    keywords: ['3d', 'gold', 'obsidian', 'king', 'luxury'],
  },
  {
    id: 't3d-gld-boss',
    char: 'BOSS',
    material: 'obsidian-gold',
    category: 'gold',
    name: 'Obsidian Gold BOSS',
    keywords: ['3d', 'gold', 'obsidian', 'boss', 'luxury'],
  },
  {
    id: 't3d-gld-luxe',
    char: 'LUXE',
    material: 'foil-gold',
    category: 'gold',
    name: 'Gold Foil LUXE',
    keywords: ['3d', 'gold', 'luxe', 'luxury', 'fashion'],
  },
  {
    id: 't3d-gld-win',
    char: 'WIN',
    material: 'molten-gold',
    category: 'gold',
    name: 'Molten Gold WIN',
    keywords: ['3d', 'gold', 'win', 'sports', 'award'],
  },
  {
    id: 't3d-gld-pro',
    char: 'PRO',
    material: 'obsidian-gold',
    category: 'gold',
    name: 'Obsidian Gold PRO',
    keywords: ['3d', 'gold', 'pro', 'saas', 'badge'],
  },
  {
    id: 't3d-gld-icon',
    char: 'ICON',
    material: 'diamond-iced',
    category: 'gold',
    name: 'Iced Diamond ICON',
    keywords: ['3d', 'diamond', 'iced', 'icon', 'hiphop'],
  },
  {
    id: 't3d-grf-hype',
    char: 'HYPE',
    material: 'graffiti-wildstyle',
    category: 'graffiti',
    name: 'Wildstyle 3D HYPE',
    keywords: ['3d', 'graffiti', 'wildstyle', 'hype', 'streetwear'],
  },
  {
    id: 't3d-grf-fire',
    char: 'FIRE',
    material: 'graffiti-wildstyle',
    category: 'graffiti',
    name: 'Wildstyle 3D FIRE',
    keywords: ['3d', 'graffiti', 'wildstyle', 'fire', 'drop'],
  },
  {
    id: 't3d-grf-rave',
    char: 'RAVE',
    material: 'graffiti-neon',
    category: 'graffiti',
    name: 'Neon Graffiti RAVE',
    keywords: ['3d', 'graffiti', 'neon', 'rave', 'club'],
  },
  {
    id: 't3d-grf-vibe',
    char: 'VIBE',
    material: 'graffiti-wildstyle',
    category: 'graffiti',
    name: 'Wildstyle 3D VIBE',
    keywords: ['3d', 'graffiti', 'vibe', 'music', 'afrobeats'],
  },
  {
    id: 't3d-grf-boom',
    char: 'BOOM',
    material: 'cartoon-clay',
    category: 'graffiti',
    name: 'Clay Pop BOOM',
    keywords: ['3d', 'graffiti', 'clay', 'boom', 'comic'],
  },
  {
    id: 't3d-grf-club',
    char: 'CLUB',
    material: 'neon-tube',
    category: 'graffiti',
    name: 'Neon Tube CLUB',
    keywords: ['3d', 'neon', 'club', 'nightlife', 'flyer'],
  },
  {
    id: 't3d-lm-cyber',
    char: 'CYBER',
    material: 'liquid-metal',
    category: 'liquid-metal',
    name: 'Liquid Metal CYBER',
    keywords: ['3d', 'liquid-metal', 'cyber', 'y2k', 'future'],
  },
  {
    id: 't3d-lm-acid',
    char: 'ACID',
    material: 'acid-slime',
    category: 'liquid-metal',
    name: 'Acid Liquid ACID',
    keywords: ['3d', 'acid', 'liquid', 'slime', 'streetwear'],
  },
  {
    id: 't3d-lm-wave',
    char: 'WAVE',
    material: 'holographic-foil',
    category: 'liquid-metal',
    name: 'Holo Foil WAVE',
    keywords: ['3d', 'holo', 'wave', 'liquid-metal', 'music'],
  },
  {
    id: 't3d-lm-drop',
    char: 'DROP',
    material: 'acid-slime',
    category: 'liquid-metal',
    name: 'Acid Liquid DROP',
    keywords: ['3d', 'acid', 'drop', 'streetwear', 'launch'],
  },
  {
    id: 't3d-lm-next',
    char: 'NEXT',
    material: 'liquid-metal',
    category: 'liquid-metal',
    name: 'Liquid Metal NEXT',
    keywords: ['3d', 'liquid-metal', 'next', 'tech', 'ai'],
  },
  {
    id: 't3d-lm-flux',
    char: 'FLUX',
    material: 'holographic-foil',
    category: 'liquid-metal',
    name: 'Holo Foil FLUX',
    keywords: ['3d', 'holo', 'flux', 'y2k'],
  },
  {
    id: 't3d-num-50pct',
    char: '50%',
    material: 'extruded-block',
    category: 'numbers',
    name: 'Extruded 3D 50%',
    keywords: ['3d', 'number', '50%', 'sale', 'discount', 'extruded'],
  },
  {
    id: 't3d-num-100',
    char: '100',
    material: 'obsidian-gold',
    category: 'numbers',
    name: 'Obsidian Gold 100',
    keywords: ['3d', 'number', '100', 'gold', 'score'],
  },
  {
    id: 't3d-num-247',
    char: '24/7',
    material: 'chrome-razor',
    category: 'numbers',
    name: 'Razor Chrome 24/7',
    keywords: ['3d', 'number', '24/7', 'chrome', 'always'],
  },
  {
    id: 't3d-num-no1',
    char: '#1',
    material: 'balloon-gold',
    category: 'numbers',
    name: 'Gold Balloon #1',
    keywords: ['3d', 'number', '#1', 'winner', 'gold'],
  },
  {
    id: 't3d-sym-euro',
    char: '€',
    material: 'obsidian-gold',
    category: 'symbols',
    name: 'Obsidian Gold Euro €',
    keywords: ['3d', 'symbol', 'euro', 'currency', 'finance'],
  },
  {
    id: 't3d-sym-pound',
    char: '£',
    material: 'foil-gold',
    category: 'symbols',
    name: 'Gold Foil Pound £',
    keywords: ['3d', 'symbol', 'pound', 'currency', 'finance'],
  },
  {
    id: 't3d-sym-heart',
    char: '♥',
    material: 'foil-ruby',
    category: 'symbols',
    name: 'Ruby Foil Heart ♥',
    keywords: ['3d', 'symbol', 'heart', 'love', 'ruby'],
  },
  {
    id: 't3d-sym-crown',
    char: '♛',
    material: 'balloon-gold',
    category: 'symbols',
    name: 'Gold Balloon Crown ♛',
    keywords: ['3d', 'symbol', 'crown', 'king', 'luxury'],
  },
];

export const STUDIO_3D_PROPS: Studio3DProp[] = [
  ...NB3_STUDIO_3D_PROPS,
  // Real downloaded 3D studio assets
  {
    id: 'prop-club-chrome',
    name: '3D Chrome Club',
    subcategory: 'downloaded',
    src: '/images/downloads/club.png',
    keywords: ['3d', 'club', 'chrome', 'icon', 'glossy'],
  },
  {
    id: 'prop-club-cyan',
    name: '3D Cyan Club',
    subcategory: 'downloaded',
    src: '/images/downloads/club_1.png',
    keywords: ['3d', 'club', 'cyan', 'neon', 'icon'],
  },
  {
    id: 'prop-club-gold',
    name: '3D Molten Club',
    subcategory: 'downloaded',
    src: '/images/downloads/club_2.png',
    keywords: ['3d', 'club', 'gold', 'molten', 'icon'],
  },
  {
    id: 'prop-spray-paint',
    name: '3D Spray Paint Can',
    subcategory: 'downloaded',
    src: '/images/downloads/spray_paint_bottles.webp',
    keywords: ['3d', 'spray', 'paint', 'streetwear', 'graffiti', 'prop'],
  },
  {
    id: 'prop-barrel-industrial',
    name: '3D Industrial Barrel',
    subcategory: 'downloaded',
    src: '/images/downloads/barrel_01.webp',
    keywords: ['3d', 'barrel', 'industrial', 'metal', 'prop'],
  },
  {
    id: 'prop-hatchet-steel',
    name: '3D Steel Hatchet',
    subcategory: 'downloaded',
    src: '/images/downloads/hatchet.webp',
    keywords: ['3d', 'hatchet', 'axe', 'tool', 'prop'],
  },
  {
    id: 'prop-rubber-duck',
    name: '3D Rubber Duck',
    subcategory: 'downloaded',
    src: '/images/downloads/rubber_duck_toy.webp',
    keywords: ['3d', 'duck', 'toy', 'yellow', 'cute', 'prop'],
  },

  // Procedural 3D Lifestyle, Stickers & Decorative Objects
  {
    id: 'prop-3d-puffy-star',
    name: '3D Puffy Star',
    subcategory: 'stickers',
    keywords: ['3d', 'star', 'puffy', 'sticker', 'gold', 'badge'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs>
        <radialGradient id="p3d_star" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="45%" stop-color="#fbbf24"/>
          <stop offset="85%" stop-color="#ea580c"/>
          <stop offset="100%" stop-color="#9a3412"/>
        </radialGradient>
      </defs>
      <path d="M50 8 C54 8 61 28 64 31 C67 34 89 35 91 39 C93 43 76 57 75 61 C74 65 80 86 76 89 C72 92 54 79 50 79 C46 79 28 92 24 89 C20 86 26 65 25 61 C24 57 7 43 9 39 C11 35 33 34 36 31 C39 28 46 8 50 8 Z" fill="url(#p3d_star)"/>
      <ellipse cx="42" cy="36" rx="10" ry="5" fill="#ffffff" fill-opacity="0.55" transform="rotate(-20 42 36)"/>
    </svg>`,
  },
  {
    id: 'prop-3d-curved-arrow',
    name: '3D Curved Arrow',
    subcategory: 'stickers',
    keywords: ['3d', 'arrow', 'curved', 'pointer', 'sticker'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="p3d_arr" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef9c3"/>
          <stop offset="55%" stop-color="#eab308"/>
          <stop offset="100%" stop-color="#a16207"/>
        </linearGradient>
      </defs>
      <path d="M78 22 C44 18 24 38 26 70 L14 64 L32 88 L50 64 L38 69 C38 46 52 34 78 36 Z" fill="url(#p3d_arr)"/>
    </svg>`,
  },
  {
    id: 'prop-3d-chrome-sphere',
    name: '3D Chrome Sphere',
    subcategory: 'decorative',
    keywords: ['3d', 'ball', 'sphere', 'chrome', 'metallic', 'orb'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs>
        <radialGradient id="p3d_chr" cx="34%" cy="28%" r="68%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="28%" stop-color="#e2e8f0"/>
          <stop offset="60%" stop-color="#64748b"/>
          <stop offset="88%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#020617"/>
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="42" fill="url(#p3d_chr)"/>
      <ellipse cx="36" cy="32" rx="14" ry="8" fill="#ffffff" fill-opacity="0.8" transform="rotate(-25 36 32)"/>
    </svg>`,
  },
  {
    id: 'prop-3d-spiral-coil',
    name: '3D Ribbon Coil',
    subcategory: 'decorative',
    keywords: ['3d', 'spiral', 'coil', 'ribbon', 'pink', 'decorative'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="p3d_coil" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fbcfe8"/>
          <stop offset="50%" stop-color="#ec4899"/>
          <stop offset="100%" stop-color="#831843"/>
        </linearGradient>
      </defs>
      <path d="M22 76 C12 58 34 34 52 46 C64 54 56 72 44 64 C32 56 48 22 70 30 C86 36 86 58 70 72" fill="none" stroke="url(#p3d_coil)" stroke-width="14" stroke-linecap="round"/>
      <path d="M22 76 C12 58 34 34 52 46 C64 54 56 72 44 64 C32 56 48 22 70 30 C86 36 86 58 70 72" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'prop-3d-rocket',
    name: '3D Launch Rocket',
    subcategory: 'lifestyle',
    keywords: ['3d', 'rocket', 'launch', 'startup', 'space', 'work'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="p3d_rb" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="65%" stop-color="#cbd5e1"/>
          <stop offset="100%" stop-color="#64748b"/>
        </linearGradient>
        <linearGradient id="p3d_rf" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#dc2626"/>
        </linearGradient>
      </defs>
      <path d="M50 8 C66 22 70 46 66 68 L34 68 C30 46 34 22 50 8 Z" fill="url(#p3d_rb)"/>
      <path d="M50 8 C57 14 62 22 64 28 L36 28 C38 22 43 14 50 8 Z" fill="url(#p3d_rf)"/>
      <path d="M34 54 L18 72 L34 68 Z" fill="url(#p3d_rf)"/>
      <path d="M66 54 L82 72 L66 68 Z" fill="url(#p3d_rf)"/>
      <circle cx="50" cy="44" r="9" fill="#0f172a" stroke="#94a3b8" stroke-width="3"/>
      <path d="M40 70 Q50 94 60 70 Z" fill="#f59e0b"/>
    </svg>`,
  },
  {
    id: 'prop-3d-iridescent-orb',
    name: '3D Iridescent Orb',
    subcategory: 'decorative',
    keywords: ['3d', 'orb', 'ball', 'iridescent', 'pearl', 'holographic'],
    svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs>
        <radialGradient id="p3d_iri" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="28%" stop-color="#fed7aa"/>
          <stop offset="56%" stop-color="#f472b6"/>
          <stop offset="80%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#312e81"/>
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="42" fill="url(#p3d_iri)"/>
      <ellipse cx="36" cy="31" rx="13" ry="7" fill="#ffffff" fill-opacity="0.85" transform="rotate(-28 36 31)"/>
    </svg>`,
  },
];

export const CURATED_VECTOR_PACKS: StudioVectorPack[] = [
  {
    id: 'bold-foliage',
    title: 'Bold Foliage',
    accentColor: '#ec4899',
    items: [
      {
        id: 'vec-anthurium',
        name: 'Heart Anthurium Leaf',
        keywords: ['foliage', 'leaf', 'pink', 'botanical', 'tropical'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 92 C24 72 10 48 16 26 C22 10 40 12 50 26 C60 12 78 10 84 26 C90 48 76 72 50 92 Z" fill="#f43f5e"/>
          <path d="M50 26 V88 M50 42 L26 32 M50 56 L22 50 M50 70 L32 68 M50 42 L74 32 M50 56 L78 50 M50 70 L68 68" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec-monstera',
        name: 'Violet Monstera',
        keywords: ['foliage', 'monstera', 'leaf', 'purple', 'tropical'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 86 C26 84 14 66 18 44 L34 46 L20 34 C26 20 38 14 50 12 C62 14 74 20 80 34 L66 46 L82 44 C86 66 74 84 50 86 Z" fill="#a855f7" stroke="#312e81" stroke-width="2.5"/>
          <path d="M50 18 V94" stroke="#312e81" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec-botanical-cluster',
        name: 'Indigo Leaf Cluster',
        keywords: ['foliage', 'botanical', 'cluster', 'indigo', 'nature'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <ellipse cx="32" cy="48" rx="10" ry="28" fill="#1e3a8a" transform="rotate(-35 32 48)"/>
          <ellipse cx="68" cy="48" rx="10" ry="28" fill="#312e81" transform="rotate(35 68 48)"/>
          <ellipse cx="50" cy="42" rx="11" ry="30" fill="#2563eb"/>
          <ellipse cx="50" cy="62" rx="9" ry="20" fill="#34d399" transform="rotate(15 50 62)"/>
        </svg>`,
      },
      {
        id: 'vec-bright-leaf',
        name: 'Pastel Drawn Leaf',
        keywords: ['foliage', 'leaf', 'pastel', 'drawn', 'botanical'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M22 80 C24 44 46 18 82 18 C80 54 58 78 22 80 Z" fill="#f5d0fe" stroke="#312e81" stroke-width="2.5"/>
          <path d="M14 88 L74 26 M38 62 L36 44 M52 48 L50 32 M44 56 L62 54" stroke="#312e81" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'organic-summer',
    title: 'Organic Summer & Florals',
    accentColor: '#fb7185',
    items: [
      {
        id: 'vec-folk-flower',
        name: 'Coral Folk Flower',
        keywords: ['flower', 'summer', 'organic', 'coral', 'floral'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="50" cy="26" r="18" fill="#fda4af"/>
          <circle cx="74" cy="44" r="18" fill="#fda4af"/>
          <circle cx="64" cy="72" r="18" fill="#fda4af"/>
          <circle cx="36" cy="72" r="18" fill="#fda4af"/>
          <circle cx="26" cy="44" r="18" fill="#fda4af"/>
          <circle cx="50" cy="52" r="16" fill="#1e3a8a"/>
          <circle cx="46" cy="48" r="2.2" fill="#ffffff"/>
          <circle cx="55" cy="50" r="2.2" fill="#ffffff"/>
          <circle cx="50" cy="57" r="2.2" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'vec-boho-rainbow',
        name: 'Earthy Boho Rainbow',
        keywords: ['rainbow', 'boho', 'organic', 'summer', 'pastel'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M14 78 A36 36 0 0 1 86 78" fill="none" stroke="#f59e0b" stroke-width="10" stroke-linecap="round"/>
          <path d="M26 78 A24 24 0 0 1 74 78" fill="none" stroke="#99c1b9" stroke-width="10" stroke-linecap="round"/>
          <path d="M38 78 A12 12 0 0 1 62 78" fill="none" stroke="#fbcfe8" stroke-width="10" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec-sketch-tulip',
        name: 'Sketchy Orange Tulip',
        keywords: ['flower', 'tulip', 'sketch', 'orange', 'floral'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 54 V92 M50 78 C36 74 30 64 28 56 M50 82 C64 78 72 68 74 58" fill="none" stroke="#84cc16" stroke-width="5" stroke-linecap="round"/>
          <path d="M32 32 C32 54 42 60 50 60 C58 60 68 54 68 32 L58 40 L50 22 L42 40 Z" fill="#f97316" stroke="#fde047" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'vec-rustic-moon',
        name: 'Rustic Crescent Moon',
        keywords: ['moon', 'camping', 'rustic', 'night', 'stars'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M62 16 A34 34 0 1 0 78 78 A26 26 0 1 1 62 16 Z" fill="#d97706" stroke="#fef3c7" stroke-width="2"/>
          <path d="M74 26 L77 32 L83 35 L77 38 L74 44 L71 38 L65 35 L71 32 Z" fill="#facc15"/>
          <path d="M84 48 L86 52 L90 54 L86 56 L84 60 L82 56 L78 54 L82 52 Z" fill="#fde047"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'y2k-chrome',
    title: 'Y2K & Acid Motifs',
    accentColor: '#38bdf8',
    items: [
      {
        id: 'vec-y2k-star',
        name: 'Chrome Flare Star',
        keywords: ['y2k', 'star', 'chrome', 'flare', 'sparkle'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="vy2k_s" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="45%" stop-color="#c084fc"/>
              <stop offset="75%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#0f172a"/>
            </linearGradient>
          </defs>
          <path d="M50 6 C50 34 55 45 94 50 C55 55 50 66 50 94 C50 66 45 55 6 50 C45 45 50 34 50 6 Z" fill="url(#vy2k_s)" stroke="#ffffff" stroke-width="1.5"/>
        </svg>`,
      },
      {
        id: 'vec-y2k-orbit',
        name: 'Twin Ring Orbit',
        keywords: ['y2k', 'orbit', 'ring', 'cyber', 'futuristic'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <ellipse cx="50" cy="50" rx="42" ry="14" fill="none" stroke="#22d3ee" stroke-width="3" transform="rotate(30 50 50)"/>
          <ellipse cx="50" cy="50" rx="42" ry="14" fill="none" stroke="#f472b6" stroke-width="3" transform="rotate(-30 50 50)"/>
          <circle cx="50" cy="50" r="10" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'vec-y2k-cross',
        name: 'Acid Cyber Cross',
        keywords: ['y2k', 'acid', 'cross', 'badge', 'streetwear'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M40 10 H60 V40 H90 V60 H60 V90 H40 V60 H10 V40 H40 Z" fill="#181824" stroke="#a855f7" stroke-width="4"/>
          <path d="M45 18 H55 V45 H82 V55 H55 V82 H45 V55 H18 V45 H45 Z" fill="#e6ff00"/>
        </svg>`,
      },
      {
        id: 'vec-y2k-barcode',
        name: 'Streetwear Barcode',
        keywords: ['y2k', 'barcode', 'tag', 'streetwear', 'poster'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <rect x="12" y="24" width="6" height="52" fill="#ffffff"/>
          <rect x="22" y="24" width="3" height="52" fill="#ffffff"/>
          <rect x="30" y="24" width="9" height="52" fill="#ffffff"/>
          <rect x="44" y="24" width="4" height="52" fill="#ffffff"/>
          <rect x="53" y="24" width="11" height="52" fill="#ffffff"/>
          <rect x="69" y="24" width="3" height="52" fill="#ffffff"/>
          <rect x="77" y="24" width="10" height="52" fill="#ffffff"/>
        </svg>`,
      },
    ],
  },
  {
    id: 'hand-drawn-icons',
    title: 'Hand-Drawn Sketch Icons',
    accentColor: '#e2e8f0',
    items: [
      {
        id: 'vec-sketch-clock',
        name: 'Sketch Clock',
        keywords: ['sketch', 'icon', 'clock', 'time', 'handdrawn'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="40" fill="none" stroke="#ffffff" stroke-width="4" stroke-dasharray="14 3 28 2"/>
          <path d="M50 24 V50 L68 62" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M50 14 V20 M50 80 V86 M14 50 H20 M80 50 H86" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec-sketch-download',
        name: 'Sketch Download',
        keywords: ['sketch', 'icon', 'download', 'arrow', 'handdrawn'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M50 14 V66 M30 48 L50 68 L70 48" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M16 68 V84 H84 V68" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'vec-sketch-bolt',
        name: 'Sketch Lightning',
        keywords: ['sketch', 'icon', 'bolt', 'energy', 'handdrawn'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M56 10 L24 54 H48 L42 90 L76 44 H52 Z" fill="none" stroke="#facc15" stroke-width="4.5" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'vec-sketch-crown',
        name: 'Sketch Crown',
        keywords: ['sketch', 'icon', 'crown', 'vip', 'handdrawn'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <path d="M16 74 L22 34 L40 50 L50 24 L60 50 L78 34 L84 74 Z" fill="none" stroke="#fbbf24" stroke-width="4.5" stroke-linejoin="round"/>
        </svg>`,
      },
    ],
  },
];

export const ATMOSPHERIC_GRADIENTS: AtmosphericGradientPreset[] = [
  {
    id: 'grad-bottom-shadow',
    name: 'Bottom Text Shadow Fade',
    description: 'Dark bottom vignette for crisp headline contrast over photos',
    previewCss: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 100%)',
    gradient: {
      enabled: true,
      type: 'linear',
      angle: 180,
      colors: [
        { color: 'rgba(0,0,0,0)', position: 0 },
        { color: 'rgba(0,0,0,0.9)', position: 1 },
      ],
    },
    defaultOpacity: 0.9,
    keywords: ['gradient', 'shadow', 'fade', 'dark', 'overlay', 'vignette'],
  },
  {
    id: 'grad-top-vignette',
    name: 'Top Cinema Vignette',
    description: 'Soft dark fade from top edge for editorial headers',
    previewCss: 'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 100%)',
    gradient: {
      enabled: true,
      type: 'linear',
      angle: 180,
      colors: [
        { color: 'rgba(0,0,0,0.9)', position: 0 },
        { color: 'rgba(0,0,0,0)', position: 1 },
      ],
    },
    defaultOpacity: 0.85,
    keywords: ['gradient', 'top', 'cinema', 'vignette', 'overlay'],
  },
  {
    id: 'grad-purple-aura',
    name: 'Violet Ambient Wash',
    description: 'Editorial neon purple directional light leak',
    previewCss: 'linear-gradient(90deg, rgba(147,51,234,0.85) 0%, rgba(147,51,234,0) 100%)',
    gradient: {
      enabled: true,
      type: 'linear',
      angle: 90,
      colors: [
        { color: 'rgba(147,51,234,0.9)', position: 0 },
        { color: 'rgba(147,51,234,0)', position: 1 },
      ],
    },
    defaultOpacity: 0.8,
    keywords: ['gradient', 'purple', 'violet', 'neon', 'wash', 'overlay'],
  },
  {
    id: 'grad-cyber-duotone',
    name: 'Cyber Cyan-Magenta',
    description: 'Atmospheric dual-color glow for posters and covers',
    previewCss: 'linear-gradient(135deg, rgba(6,182,212,0.75) 0%, rgba(236,72,153,0.75) 100%)',
    gradient: {
      enabled: true,
      type: 'linear',
      angle: 135,
      colors: [
        { color: 'rgba(6,182,212,0.8)', position: 0 },
        { color: 'rgba(236,72,153,0.8)', position: 1 },
      ],
    },
    defaultOpacity: 0.65,
    keywords: ['gradient', 'cyber', 'duotone', 'cyan', 'magenta', 'overlay'],
  },
  {
    id: 'grad-radial-spotlight',
    name: 'Radial Spotlight Glow',
    description: 'Warm central glow fading to transparent edges',
    previewCss: 'radial-gradient(circle, rgba(251,191,36,0.7) 0%, rgba(251,191,36,0) 70%)',
    gradient: {
      enabled: true,
      type: 'radial',
      angle: 0,
      colors: [
        { color: 'rgba(251,191,36,0.75)', position: 0 },
        { color: 'rgba(251,191,36,0)', position: 1 },
      ],
    },
    defaultOpacity: 0.75,
    keywords: ['gradient', 'radial', 'spotlight', 'glow', 'warm', 'overlay'],
  },
  {
    id: 'grad-frost-veil',
    name: 'Soft White Mist',
    description: 'Airy light-mode gradient fade for minimal editorial layouts',
    previewCss: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.85) 100%)',
    gradient: {
      enabled: true,
      type: 'linear',
      angle: 180,
      colors: [
        { color: 'rgba(255,255,255,0)', position: 0 },
        { color: 'rgba(255,255,255,0.9)', position: 1 },
      ],
    },
    defaultOpacity: 0.8,
    keywords: ['gradient', 'white', 'mist', 'light', 'fade', 'overlay'],
  },
];

export interface MaterialPatternPreset {
  id: string;
  name: string;
  description: string;
  blendMode: 'normal' | 'multiply' | 'overlay' | 'screen' | 'soft-light';
  defaultOpacity: number;
  previewCss: string;
  svg: string;
  keywords: string[];
}

export const MATERIAL_PATTERN_PACK: MaterialPatternPreset[] = [
  {
    id: 'mat-croc-leather',
    name: 'Oxblood Croc Leather',
    description: 'Glossy embossed crocodile leather texture with specular highlights',
    blendMode: 'overlay',
    defaultOpacity: 0.72,
    previewCss: 'linear-gradient(135deg, #4b090f 0%, #230306 60%, #7f1d1d 100%)',
    keywords: ['leather', 'croc', 'oxblood', 'luxury', 'texture', 'material'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <radialGradient id="crocGloss" cx="30%" cy="25%" r="75%">
      <stop offset="0%" stop-color="#8b1d24" />
      <stop offset="55%" stop-color="#45070c" />
      <stop offset="100%" stop-color="#1a0204" />
    </radialGradient>
    <pattern id="crocScales" width="160" height="160" patternUnits="userSpaceOnUse">
      <rect width="160" height="160" fill="#170204" />
      <rect x="6" y="6" width="68" height="68" rx="14" fill="url(#crocGloss)" stroke="#681319" stroke-width="2" />
      <rect x="84" y="6" width="70" height="64" rx="16" fill="url(#crocGloss)" stroke="#681319" stroke-width="2" />
      <rect x="8" y="84" width="64" height="70" rx="15" fill="url(#crocGloss)" stroke="#681319" stroke-width="2" />
      <rect x="82" y="80" width="72" height="74" rx="14" fill="url(#crocGloss)" stroke="#681319" stroke-width="2" />
      <ellipse cx="26" cy="24" rx="16" ry="7" fill="#ffffff" opacity="0.16" />
      <ellipse cx="106" cy="98" rx="18" ry="8" fill="#ffffff" opacity="0.14" />
    </pattern>
  </defs>
  <rect width="800" height="800" fill="url(#crocScales)" />
</svg>`,
  },
  {
    id: 'mat-crt-glow',
    name: 'Magenta CRT Glow',
    description: 'Electric pink duotone scanline glow inspired by stacked analog CRT screens',
    blendMode: 'screen',
    defaultOpacity: 0.85,
    previewCss: 'radial-gradient(circle at 50% 45%, #ff2ec4 0%, #831843 55%, #0b0610 100%)',
    keywords: ['crt', 'scanlines', 'magenta', 'pink', 'retro', 'tv', 'glow'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <radialGradient id="crtCore" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stop-color="#ff66d9" stop-opacity="0.95" />
      <stop offset="55%" stop-color="#db2777" stop-opacity="0.7" />
      <stop offset="100%" stop-color="#09040d" stop-opacity="0.98" />
    </radialGradient>
    <pattern id="crtLines" width="800" height="8" patternUnits="userSpaceOnUse">
      <rect width="800" height="4" fill="#000000" opacity="0.32" />
    </pattern>
  </defs>
  <rect width="800" height="800" fill="url(#crtCore)" />
  <rect x="44" y="44" width="712" height="712" rx="48" fill="none" stroke="#ff7ce5" stroke-opacity="0.45" stroke-width="6" />
  <rect width="800" height="800" fill="url(#crtLines)" />
</svg>`,
  },
  {
    id: 'mat-liquid-blobs',
    name: 'Tangerine Liquid Blobs',
    description: 'Seamless 70s organic metaball vector pattern in bright tangerine on warm cream',
    blendMode: 'normal',
    defaultOpacity: 0.95,
    previewCss: 'linear-gradient(135deg, #ff5e00 0%, #f5efe7 100%)',
    keywords: ['liquid', 'blobs', 'orange', 'pattern', 'metaball', 'retro', 'svg'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#f5efe7" />
  <g fill="#ff5a00">
    <path d="M120,60 C210,10 290,90 250,180 C210,260 310,300 260,390 C210,470 90,430 60,340 C30,250 40,110 120,60 Z" />
    <path d="M510,40 C620,10 730,90 700,210 C670,320 560,290 480,350 C400,410 340,320 370,220 C400,120 420,70 510,40 Z" />
    <path d="M160,520 C260,470 360,560 330,670 C300,770 160,790 90,710 C20,630 60,570 160,520 Z" />
    <path d="M560,460 C680,430 770,540 730,660 C690,770 540,760 470,680 C410,610 450,490 560,460 Z" />
    <ellipse cx="410" cy="460" rx="52" ry="88" transform="rotate(-24 410 460)" />
  </g>
</svg>`,
  },
  {
    id: 'mat-thread-mesh',
    name: 'Crimson Thread Mesh',
    description: 'Layered generative red string tension web for avant-garde editorial depth',
    blendMode: 'multiply',
    defaultOpacity: 0.78,
    previewCss: 'linear-gradient(160deg, #dc2626 0%, #450a0a 50%, #e5e7eb 100%)',
    keywords: ['thread', 'mesh', 'web', 'crimson', 'red', 'editorial', 'lines'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#e8e4e1" />
  <g stroke="#b91c1c" stroke-width="1.6" stroke-opacity="0.65" fill="none">
    <path d="M0,120 L800,40 M0,210 L800,90 M0,320 L800,180 M0,480 L800,260 M0,620 L800,390 M0,760 L800,520" />
    <path d="M60,0 L280,800 M160,0 L430,800 M290,0 L620,800 M440,0 L780,800 M620,0 L120,800 M740,0 L360,800" />
    <path d="M0,40 L760,800 M0,260 L540,800 M220,0 L800,640 M480,0 L800,380" stroke="#991b1b" stroke-opacity="0.55" />
    <path d="M0,690 L800,160 M140,800 L800,340 M0,410 L580,0" stroke="#dc2626" stroke-opacity="0.7" />
  </g>
</svg>`,
  },
];
