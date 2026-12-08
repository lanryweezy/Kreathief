/**
 * Typography Pairing Engine
 *
 * Maps a design style / campaign archetype to a curated heading + body
 * font pairing. Used by the omnichannel campaign generator and the AI
 * design director to enforce consistent, intentional typographic hierarchy
 * across generated compositions.
 */

export interface TypographyPairing {
  /** Display / heading font family. */
  heading: string;
  /** Body / supporting copy font family. */
  body: string;
  /** Optional accent font for labels, badges and CTAs. */
  accent?: string;
  /** Short descriptor of the pairing's mood, useful for prompt grounding. */
  mood: string;
  /** Typographic era / lineage pairing metadata. */
  era?: string;
  /** Explicit contrast rationale explaining why heading and body contrast well. */
  contrastRationale?: string;
  /** Optical display tracking ratio (negative tightens oversized display type). */
  displayTrackingRatio?: number;
  /** Wide uppercase tracking ratio for eyebrows and micro metadata labels. */
  microTrackingRatio?: number;
}

const DEFAULT_PAIRING: TypographyPairing = {
  heading: 'Fraunces',
  body: 'Plus Jakarta Sans',
  accent: 'JetBrains Mono',
  mood: 'editorial contrast contemporary',
  era: 'Contemporary Editorial / Geometric Grotesk',
  contrastRationale:
    'High-contrast expressive serif display paired with clean geometric sans and technical mono accents.',
  displayTrackingRatio: -0.035,
  microTrackingRatio: 0.16,
};

/**
 * Curated pairings keyed by style/archetype identifier. Every pairing enforces
 * deliberate typographic contrast by era and skeleton (high-contrast editorial
 * serif + geometric grotesk, or condensed grotesque display + clean monospace),
 * avoiding generic Inter/Montserrat defaults.
 */
const PAIRINGS: Record<string, TypographyPairing> = {
  cyberpunk: {
    heading: 'Orbitron',
    body: 'Rajdhani',
    accent: 'Share Tech Mono',
    mood: 'high-tech neon futurism',
    era: 'Cyber-Industrial Futurism',
    contrastRationale: 'Angular geometric display paired with condensed sci-fi sans and monospace HUD metadata.',
    displayTrackingRatio: -0.02,
    microTrackingRatio: 0.18,
  },
  synthwave: {
    heading: 'Syne',
    body: 'Space Grotesk',
    accent: 'JetBrains Mono',
    mood: 'retro 80s neon grid',
    era: 'Retro-Futurist Analog',
    contrastRationale: 'Wide sculptural display paired with sharp grotesk body and fixed-width technical indices.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.18,
  },
  luxury: {
    heading: 'Cormorant Garamond',
    body: 'Plus Jakarta Sans',
    accent: 'Cinzel',
    mood: 'refined premium elegance',
    era: 'High-Contrast Editorial Serif + Geometric Grotesk',
    contrastRationale:
      'Razor-thin hairline serif strokes paired with neutral geometric grotesk for museum-grade poise.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.2,
  },
  luxuryTypography: {
    heading: 'Cormorant Garamond',
    body: 'DM Sans',
    accent: 'Playfair Display',
    mood: 'expressive high-fashion serif',
    era: 'Haute Couture Editorial',
    contrastRationale: 'Dramatic serif modulation contrasted against calm low-contrast geometric sans.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.2,
  },
  neo_brutalist: {
    heading: 'Archivo Black',
    body: 'Space Grotesk',
    accent: 'IBM Plex Mono',
    mood: 'raw high-contrast boldness',
    era: 'Neo-Brutalist Utility',
    contrastRationale: 'Ultra-heavy grotesque slab weight paired with angular sans and utilitarian monospace stamps.',
    displayTrackingRatio: -0.04,
    microTrackingRatio: 0.15,
  },
  neoBrutalism: {
    heading: 'Archivo Black',
    body: 'Space Grotesk',
    accent: 'IBM Plex Mono',
    mood: 'raw high-contrast boldness',
    era: 'Neo-Brutalist Utility',
    contrastRationale: 'Ultra-heavy grotesque display paired with crisp technical monospace metadata.',
    displayTrackingRatio: -0.04,
    microTrackingRatio: 0.15,
  },
  brutalism: {
    heading: 'Bebas Neue',
    body: 'JetBrains Mono',
    accent: 'Space Grotesk',
    mood: 'unapologetic utilitarian weight',
    era: 'Condensed Grotesque Display + Clean Monospace',
    contrastRationale: 'Tall condensed poster display contrasted with disciplined fixed-width monospace copy.',
    displayTrackingRatio: -0.025,
    microTrackingRatio: 0.16,
  },
  kinetic: {
    heading: 'Bebas Neue',
    body: 'JetBrains Mono',
    accent: 'Syne',
    mood: 'high-energy kinetic poster',
    era: 'Condensed Grotesque Display + Clean Monospace',
    contrastRationale: 'Monumental vertical condensed headline anchored by clinical monospace metadata.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.18,
  },
  streetwear: {
    heading: 'Anton',
    body: 'IBM Plex Mono',
    accent: 'Space Grotesk',
    mood: 'raw streetwear drop poster',
    era: 'Condensed Poster Display + Technical Monospace',
    contrastRationale: 'Compressed high-impact poster display contrasted with crisp monospace edition stamps.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.18,
  },
  modern_editorial: {
    heading: 'Fraunces',
    body: 'Plus Jakarta Sans',
    accent: 'IBM Plex Mono',
    mood: 'crisp magazine editorial',
    era: 'High-Contrast Editorial Serif + Geometric Grotesk',
    contrastRationale:
      'Soft-optical editorial serif display paired with clean geometric sans and archival mono captions.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.17,
  },
  editorial: {
    heading: 'Playfair Display',
    body: 'DM Sans',
    accent: 'IBM Plex Mono',
    mood: 'crisp magazine editorial',
    era: 'High-Contrast Editorial Serif + Geometric Grotesk',
    contrastRationale: 'Transitional editorial serif contrasted with airy geometric sans and tabular mono metadata.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.18,
  },
  corporate_tech: {
    heading: 'Space Grotesk',
    body: 'Plus Jakarta Sans',
    accent: 'JetBrains Mono',
    mood: 'trustworthy modern enterprise',
    era: 'Precision Tech Grotesk + Technical Mono',
    contrastRationale:
      'Distinctive engineered grotesk headline paired with humanist-geometric body and code-grade mono eyebrows.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.16,
  },
  saas: {
    heading: 'Space Grotesk',
    body: 'Plus Jakarta Sans',
    accent: 'JetBrains Mono',
    mood: 'sharp product-led software',
    era: 'Precision Tech Grotesk + Technical Mono',
    contrastRationale: 'High-character display grotesk contrasted with legible geometric body and monospace pills.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.16,
  },
  minimalism: {
    heading: 'Playfair Display',
    body: 'DM Sans',
    accent: 'IBM Plex Mono',
    mood: 'quiet functional minimalism',
    era: 'Editorial Serif + Calm Geometric Grotesk',
    contrastRationale:
      'Sculpted editorial display headline offset by restrained geometric body and micro mono indices.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.18,
  },
  modernism: {
    heading: 'Syne',
    body: 'DM Sans',
    accent: 'IBM Plex Mono',
    mood: 'clean geometric modernism',
    era: 'Contemporary Modernist Display + Grotesk',
    contrastRationale: 'Architectural display geometry balanced with understated sans-serif clarity.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.16,
  },
  bauhaus: {
    heading: 'Archivo Black',
    body: 'DM Sans',
    accent: 'IBM Plex Mono',
    mood: 'constructivist geometric clarity',
    era: 'Constructivist Grotesk + Functional Mono',
    contrastRationale: 'Bold geometric mass contrasted with disciplined sans-serif copy and industrial monospace.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.16,
  },
  artDeco: {
    heading: 'Poiret One',
    body: 'Plus Jakarta Sans',
    accent: 'Cinzel',
    mood: 'opulent gilded-age glamour',
    era: 'Art Deco Display + Geometric Grotesk',
    contrastRationale: 'Geometric 1920s hairline display grounded by contemporary geometric sans legibility.',
    displayTrackingRatio: -0.015,
    microTrackingRatio: 0.22,
  },
  popArt: {
    heading: 'Bungee',
    body: 'Space Grotesk',
    accent: 'JetBrains Mono',
    mood: 'bold comic-book energy',
    era: 'Pop Display + Crisp Grotesk',
    contrastRationale: 'Playful block poster lettering anchored by tight geometric body copy.',
    displayTrackingRatio: -0.02,
    microTrackingRatio: 0.15,
  },
  swissStyle: {
    heading: 'Syne',
    body: 'DM Sans',
    accent: 'IBM Plex Mono',
    mood: 'rational international typographic',
    era: 'Swiss Neo-Grotesk + Monospace Grid',
    contrastRationale:
      'Sharp Swiss display tension paired with disciplined neutral sans and monospace grid coordinates.',
    displayTrackingRatio: -0.04,
    microTrackingRatio: 0.16,
  },
  swiss_grid: {
    heading: 'Syne',
    body: 'DM Sans',
    accent: 'IBM Plex Mono',
    mood: 'rational international typographic grid',
    era: 'Swiss Neo-Grotesk + Monospace Grid',
    contrastRationale: 'Architectural display scale contrasted with crisp sans body and monospace table labels.',
    displayTrackingRatio: -0.04,
    microTrackingRatio: 0.16,
  },
  psychedelic: {
    heading: 'Fraunces',
    body: 'Space Grotesk',
    accent: 'IBM Plex Mono',
    mood: 'kaleidoscopic retro swirl',
    era: 'Expressive Display Serif + Geometric Sans',
    contrastRationale: 'Organic soft-serif curves contrasted against rigid geometric sans.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.16,
  },
  postmodernism: {
    heading: 'Archivo Black',
    body: 'Source Sans 3',
    accent: 'JetBrains Mono',
    mood: 'playful ironic fragmentation',
    era: 'Postmodern Heavy Grotesk + Clean Humanist',
    contrastRationale: 'Brutal display mass paired with understated humanist sans and technical captions.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.16,
  },
  flat: {
    heading: 'Plus Jakarta Sans',
    body: 'DM Sans',
    accent: 'IBM Plex Mono',
    mood: 'friendly approachable simplicity',
    era: 'Geometric Humanist Contrast',
    contrastRationale: 'Confident geometric display contrasted with softer neutral body and mono badges.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.15,
  },
  contemporary: {
    heading: 'Sora',
    body: 'DM Sans',
    accent: 'JetBrains Mono',
    mood: 'current clean versatility',
    era: 'Contemporary Tech-Editorial',
    contrastRationale: 'Distinctive wide-aperture display sans paired with calm geometric body and mono micro labels.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.16,
  },
  y2k: {
    heading: 'Syne',
    body: 'Space Grotesk',
    accent: 'Share Tech Mono',
    mood: 'chrome-plated millennium nostalgia',
    era: 'Y2K Techno Display + Clean Mono',
    contrastRationale: 'Sculptural Y2K display width balanced with clean grotesk and retro terminal mono.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.18,
  },
  bentoGrid: {
    heading: 'Space Grotesk',
    body: 'Plus Jakarta Sans',
    accent: 'JetBrains Mono',
    mood: 'modular structured card layout',
    era: 'Modular Tech Grotesk + Technical Mono',
    contrastRationale: 'Crisp engineered display contrasted with refined geometric body and monospace metric tags.',
    displayTrackingRatio: -0.035,
    microTrackingRatio: 0.16,
  },
  aurora: {
    heading: 'Fraunces',
    body: 'Plus Jakarta Sans',
    accent: 'IBM Plex Mono',
    mood: 'luminous gradient serenity',
    era: 'Atmospheric Editorial Serif + Geometric Sans',
    contrastRationale: 'Warm organic serif headlines floating over clean geometric sans copy.',
    displayTrackingRatio: -0.03,
    microTrackingRatio: 0.16,
  },
};

/**
 * Resolve the curated font pairing for a given style or campaign archetype.
 * Falls back to a safe, balanced default for unknown identifiers so callers
 * always receive a usable pairing.
 */
export function recommendPairingForStyle(style: string): TypographyPairing {
  if (!style) {
    return { ...DEFAULT_PAIRING };
  }
  const key = style.toLowerCase();
  if (PAIRINGS[key]) {
    return { ...PAIRINGS[key] };
  }
  // Substring match: tolerate variants like 'neo-brutalist' or 'cyberpunk_neon'.
  const normalized = key.replace(/[^a-z]/g, '');
  for (const [name, pairing] of Object.entries(PAIRINGS)) {
    if (normalized.includes(name.replace(/[^a-z]/g, ''))) {
      return { ...pairing };
    }
  }
  return { ...DEFAULT_PAIRING };
}

/**
 * Phase 2 #9: Typography Pairing Intelligence.
 * Selects an era-aware, high-contrast font pairing based on prompt signals
 * and optional art-direction archetype, guaranteeing heading !== body and
 * avoiding generic Inter/Montserrat defaults.
 */
export function selectContrastTypographyPairing(
  promptOrStyle: string,
  artDirectionMode?: 'swiss-grid' | 'editorial-photo' | 'kinetic-poster'
): TypographyPairing {
  if (artDirectionMode === 'swiss-grid') {
    return { ...PAIRINGS.swiss_grid };
  }
  if (artDirectionMode === 'kinetic-poster') {
    return { ...PAIRINGS.kinetic };
  }
  if (artDirectionMode === 'editorial-photo') {
    const lower = (promptOrStyle || '').toLowerCase();
    if (/\b(luxury|perfume|oud|watch|jewelry|couture|fashion|bridal|hotel|real estate|wine)\b/.test(lower)) {
      return { ...PAIRINGS.luxury };
    }
    return { ...PAIRINGS.modern_editorial };
  }

  const lower = (promptOrStyle || '').toLowerCase();
  if (/\b(luxury|perfume|oud|watch|jewelry|fashion|bridal|real estate|villa|wine)\b/.test(lower)) {
    return { ...PAIRINGS.luxury };
  }
  if (/\b(concert|afrobeat|rave|club|streetwear|sneaker|drop|sports|fitness|boxing|poster|tour)\b/.test(lower)) {
    return { ...PAIRINGS.kinetic };
  }
  if (/\b(swiss|bauhaus|architecture|exhibition|gallery|minimal|monochrome|clean grid)\b/.test(lower)) {
    return { ...PAIRINGS.swiss_grid };
  }
  if (/\b(saas|fintech|ai|tech|startup|software|app|developer|dashboard|cloud)\b/.test(lower)) {
    return { ...PAIRINGS.saas };
  }
  if (/\b(cyberpunk|neon|gaming|esports|futuristic|sci-fi)\b/.test(lower)) {
    return { ...PAIRINGS.cyberpunk };
  }
  if (/\b(editorial|magazine|cafe|coffee|restaurant|artisan|bakery|book|podcast)\b/.test(lower)) {
    return { ...PAIRINGS.modern_editorial };
  }

  return recommendPairingForStyle(promptOrStyle);
}

export interface TypographyCategory {
  category: string;
  meta: {
    description: string;
    icon: string;
  };
  pairings: Array<{
    style: string;
    pairing: TypographyPairing;
  }>;
}

/**
 * Returns all curated pairings grouped into thematic categories, useful for
 * browse/picker surfaces in the design assistant.
 */
export function getCategoriesWithPairings(): TypographyCategory[] {
  const groups: Array<{ category: string; description: string; icon: string; keys: string[] }> = [
    {
      category: 'Futuristic & Neon',
      description: 'High-energy technology and retro-futurism aesthetics.',
      icon: 'FX',
      keys: ['cyberpunk', 'synthwave', 'y2k', 'aurora'],
    },
    {
      category: 'Luxury & Editorial',
      description: 'Refined serif-led systems for premium and print brands.',
      icon: 'ED',
      keys: ['luxury', 'luxuryTypography', 'modern_editorial', 'editorial', 'artDeco'],
    },
    {
      category: 'Bold & Brutalist',
      description: 'Heavy, high-contrast voices that command attention.',
      icon: 'BL',
      keys: ['neo_brutalist', 'neoBrutalism', 'brutalism', 'kinetic', 'streetwear', 'popArt', 'postmodernism'],
    },
    {
      category: 'Clean & Contemporary',
      description: 'Contrast-paired modern sans and monospace systems.',
      icon: 'CL',
      keys: [
        'corporate_tech',
        'saas',
        'minimalism',
        'modernism',
        'bauhaus',
        'swissStyle',
        'swiss_grid',
        'flat',
        'contemporary',
        'bentoGrid',
        'psychedelic',
      ],
    },
  ];

  return groups.map((group) => ({
    category: group.category,
    meta: { description: group.description, icon: group.icon },
    pairings: group.keys.filter((key) => PAIRINGS[key]).map((key) => ({ style: key, pairing: { ...PAIRINGS[key] } })),
  }));
}

export default recommendPairingForStyle;
