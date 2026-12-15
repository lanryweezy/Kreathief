/**
 * Master Art Director, Concept Art & Typography Skills Engine
 *
 * Encodes 16 iconic design philosophies (Saul Bass, Chip Kidd, Massimo Vignelli,
 * Paul Rand, Paula Scher, Jessica Walsh, David Carson, Alexey Brodovitch,
 * Herb Lubalin, Milton Glaser, April Greiman, Sachin Teng, Tibor Kalman,
 * Pop Art Graphic, Book Cover Pro, and Minimal Storyboard / Title Sequence)
 * as executable prompt directives, quantitative anti-pattern auditors,
 * and 1-click live canvas art-direction transforms.
 */

import type { Artboard, Layer, TextLayer } from '../types';

export type MasterSkillId =
  | 'saul-bass'
  | 'chip-kidd'
  | 'massimo-vignelli'
  | 'paul-rand'
  | 'paula-scher'
  | 'jessica-walsh'
  | 'david-carson'
  | 'alexey-brodovitch'
  | 'herb-lubalin'
  | 'milton-glaser'
  | 'april-greiman'
  | 'sachin-teng'
  | 'tibor-kalman'
  | 'pop-art-graphic'
  | 'book-cover-pro'
  | 'minimal-storyboard';

export interface MasterDesignSkill {
  id: MasterSkillId;
  name: string;
  shortLabel: string;
  category: 'graphic-master' | 'concept-art' | 'editorial-system' | 'motion-storyboard';
  triggers: RegExp;
  philosophy: string;
  specifications: string[];
  antiPatterns: string[];
  /** Executable quantitative budgets & typography/color targets */
  constraints: {
    maxFonts: number;
    maxColors: number;
    minNegativeSpaceRatio: number;
    displayFont: string;
    bodyFont: string;
    displayTracking: number;
    displayLineHeight: number;
    headlineScaleRatio: number;
    palette: {
      background: string;
      primaryText: string;
      secondaryText: string;
      accent: string;
      surface: string;
    };
    preferred3DAssetQueries: string[];
    allowDeconstructivistChaos?: boolean;
    enforceUpperTitleZone?: boolean;
  };
}

export const MASTER_DESIGN_SKILLS: MasterDesignSkill[] = [
  {
    id: 'saul-bass',
    name: 'Saul Bass',
    shortLabel: 'Saul Bass',
    category: 'graphic-master',
    triggers: /\b(saul\s*bass|bass\s*style|cut.?paper\s*poster|vertigo\s*style|kinetic\s*poster)\b/i,
    philosophy:
      'Reduce the entire narrative to one bold cut-paper graphic silhouette and dramatic negative space using at most 2-3 high-contrast colors.',
    specifications: [
      'Reduce narrative to a single unmistakable bold silhouette or geometric symbol.',
      'Limit palette strictly to 2-3 high-contrast colors (e.g., obsidian, warm off-white, vermilion accent).',
      'Treat typography as a kinetic, angular graphic shape integrated with negative space.',
      'Imply tension and motion through bold diagonals and asymmetric cropping.',
    ],
    antiPatterns: [
      'Over-rendering gradients or cluttered multi-photo collages.',
      'More than 3 competing colors diluting instant silhouette impact.',
      'Timid centered typography detached from the graphic shape.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 3,
      minNegativeSpaceRatio: 0.38,
      displayFont: 'Anton',
      bodyFont: 'Space Grotesk',
      displayTracking: -0.02,
      displayLineHeight: 0.92,
      headlineScaleRatio: 3.0,
      palette: {
        background: '#111111',
        primaryText: '#F5EFE6',
        secondaryText: '#D6CEC2',
        accent: '#E6392E',
        surface: '#1F1F1F',
      },
      preferred3DAssetQueries: ['minimal geometric sculpture', 'chrome sphere', 'abstract symbol'],
    },
  },
  {
    id: 'chip-kidd',
    name: 'Chip Kidd',
    shortLabel: 'Chip Kidd',
    category: 'graphic-master',
    triggers: /\b(chip\s*kidd|kidd\s*style|conceptual\s*cover|visual\s*metaphor\s*cover)\b/i,
    philosophy:
      'Treat the canvas as a conceptual puzzle: one unexpected visual metaphor that intrigues without spoiling and reads unmistakably at 100x150px thumbnail scale.',
    specifications: [
      'Build around one single witty visual metaphor instead of literal illustration.',
      'Reserve a clean high-contrast upper 25-35% title zone so typography never fights the artwork.',
      'Verify readability at 100x150px thumbnail scale (bold focal object + crisp display title).',
      'Use tactile restraint: found imagery, physical objects, or sharp typographic contrast.',
    ],
    antiPatterns: [
      'Literal cluttered scenes instead of one iconic metaphor.',
      'Tiny thin title typography that disappears at thumbnail scale.',
      'Over-designing decorative borders that compete with the concept.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 4,
      minNegativeSpaceRatio: 0.35,
      displayFont: 'Playfair Display',
      bodyFont: 'Inter',
      displayTracking: -0.02,
      displayLineHeight: 1.0,
      headlineScaleRatio: 2.8,
      palette: {
        background: '#F4EFE6',
        primaryText: '#141414',
        secondaryText: '#4B463F',
        accent: '#C81D25',
        surface: '#E6DFD3',
      },
      preferred3DAssetQueries: ['specimen beetle', 'wax seal', '35mm film', 'skull'],
      enforceUpperTitleZone: true,
    },
  },
  {
    id: 'massimo-vignelli',
    name: 'Massimo Vignelli',
    shortLabel: 'Vignelli Grid',
    category: 'editorial-system',
    triggers:
      /\b(vignelli|massimo\s*vignelli|swiss\s*grid|swiss\s*typography|modernist\s*grid|international\s*style)\b/i,
    philosophy:
      'Discipline produces intellectual elegance: strict modular grid, at most 2 classic typefaces, massive scale contrast, multi-variable hierarchy, and confident white space.',
    specifications: [
      'Enforce a strict grid with sharp shared X/Y alignment rails across every layer.',
      'Limit the entire artboard to at most 2 deliberate typefaces (zero six-typeface chaos).',
      'Build hierarchy with multiple contrast variables (weight, tracking, color, position — never size-only).',
      'Protect >=35% open negative space; achieve drama through proportion rather than ornament.',
    ],
    antiPatterns: [
      'More than 2 font families competing on the same composition.',
      'Size-only hierarchy where headline and body share the same weight, tracking, and tone.',
      'Decorative shadows, sparkles, or clutter breaking grid clarity.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 3,
      minNegativeSpaceRatio: 0.35,
      displayFont: 'Inter',
      bodyFont: 'Inter',
      displayTracking: -0.04,
      displayLineHeight: 0.94,
      headlineScaleRatio: 3.2,
      palette: {
        background: '#F7F7F5',
        primaryText: '#0E0E0E',
        secondaryText: '#4A4A4A',
        accent: '#E10600',
        surface: '#EAEAE6',
      },
      preferred3DAssetQueries: ['frosted bento card', 'basalt stone', 'monolith'],
    },
  },
  {
    id: 'paul-rand',
    name: 'Paul Rand',
    shortLabel: 'Paul Rand',
    category: 'graphic-master',
    triggers: /\b(paul\s*rand|rand\s*style|modernist\s*logo|geometric\s*wit)\b/i,
    philosophy:
      'Strip away everything that does not serve communication until one playful, timeless geometric visual idea carries the entire design.',
    specifications: [
      'Present one unified geometric idea (circles, squares, stripes) rather than multiple competing motifs.',
      'Use a restrained primary or monochrome palette with one confident playful accent.',
      'Treat typography as an equal geometric partner to the mark or visual symbol.',
      'Eliminate trend ornaments in favor of timeless form-and-content unity.',
    ],
    antiPatterns: [
      'Trying to communicate 5 unrelated ideas on one canvas.',
      'Excessive gradients or effects obscuring simple geometric form.',
      'Weak spacing between logotype and geometric symbol.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 3,
      minNegativeSpaceRatio: 0.4,
      displayFont: 'Outfit',
      bodyFont: 'Inter',
      displayTracking: -0.02,
      displayLineHeight: 1.0,
      headlineScaleRatio: 2.6,
      palette: {
        background: '#FAF9F6',
        primaryText: '#111111',
        secondaryText: '#52525B',
        accent: '#0057B8',
        surface: '#EFECE6',
      },
      preferred3DAssetQueries: ['geometric cube', 'gold orb', 'minimal sculpture'],
    },
  },
  {
    id: 'paula-scher',
    name: 'Paula Scher',
    shortLabel: 'Paula Scher',
    category: 'graphic-master',
    triggers: /\b(paula\s*scher|scher\s*style|public\s*theater|painterly\s*typography|type\s*is\s*the\s*image)\b/i,
    philosophy:
      'Typography IS the artwork: massive architectural display letterforms, bold rhythmic weight shifts, and expressive saturated color that energizes every edge.',
    specifications: [
      'Scale display typography massively so letterforms command the canvas like painting.',
      'Use confident weight, case, and angle rhythm across stacked typographic blocks.',
      'Pair bold high-energy color planes with razor-sharp contrast.',
      'Activate edges intentionally while preserving clear focal scan order.',
    ],
    antiPatterns: [
      'Shy small headlines leaving awkward dead margins.',
      'Timid muted beige palettes when bold typographic energy is required.',
      'Stock photo clutter fighting the hero typography.',
    ],
    constraints: {
      maxFonts: 3,
      maxColors: 4,
      minNegativeSpaceRatio: 0.2,
      displayFont: 'Bebas Neue',
      bodyFont: 'Space Grotesk',
      displayTracking: -0.01,
      displayLineHeight: 0.88,
      headlineScaleRatio: 3.4,
      palette: {
        background: '#0F172A',
        primaryText: '#FACC15',
        secondaryText: '#F8FAFC',
        accent: '#EC4899',
        surface: '#1E293B',
      },
      preferred3DAssetQueries: ['liquid ink ampersand', 'chrome star', 'graffiti crown'],
      allowDeconstructivistChaos: true,
    },
  },
  {
    id: 'jessica-walsh',
    name: 'Jessica Walsh',
    shortLabel: 'Jessica Walsh',
    category: 'graphic-master',
    triggers: /\b(jessica\s*walsh|walsh\s*style|maximalist\s*campaign|saturated\s*maximalis)\b/i,
    philosophy:
      'Unapologetically vibrant, sculptural, shareable maximalism: saturated electric color fields paired with tactile 3D props and playful dimensional display typography.',
    specifications: [
      'Lead with saturated, joyful, high-chroma color palettes that stop social feeds immediately.',
      'Stage tactile 3D hero cutouts as an art-directed physical set with confident scale.',
      'Pair sculptural playful display typography with crisp, scannable campaign copy.',
      'Design for instant social shareability while keeping primary CTA contrast >= 4.5:1.',
    ],
    antiPatterns: [
      'Washed-out desaturated corporate grays.',
      'Random clutter where maximalist props do not reinforce the core concept.',
      'Unreadable neon-on-neon text lacking dark/light contrast backing.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 5,
      minNegativeSpaceRatio: 0.24,
      displayFont: 'Syne',
      bodyFont: 'Plus Jakarta Sans',
      displayTracking: -0.03,
      displayLineHeight: 0.94,
      headlineScaleRatio: 2.8,
      palette: {
        background: '#FF2E7E',
        primaryText: '#FFFDF5',
        secondaryText: '#FFE4F0',
        accent: '#FFE600',
        surface: '#D91B65',
      },
      preferred3DAssetQueries: ['inflated clay', 'lipstick', 'crystal perfume', 'acid smiley'],
    },
  },
  {
    id: 'david-carson',
    name: 'David Carson',
    shortLabel: 'David Carson',
    category: 'graphic-master',
    triggers: /\b(david\s*carson|carson\s*style|ray\s*gun|deconstructivist|grunge\s*editorial)\b/i,
    philosophy:
      'Emotion is information: dissolve the boundary between photography, texture, and fragmented overlapping typography for raw cultural energy.',
    specifications: [
      'Layer overlapping typography across photography, analog film strips, and torn paper scraps.',
      'Create intentional typographic tension through contrasting font weights, scales, and slight rotations.',
      'Break rigid symmetric boxes in favor of intuitive emotional pacing.',
      'Keep the anchor hook/subject recognizable even inside raw grunge texture density.',
    ],
    antiPatterns: [
      'Sterile corporate symmetry or polite centered boxes.',
      'Clean flat pastel SaaS cards when raw cultural attitude is requested.',
      'Completely unreadable essential details (date/price/brand) when the brief requires them.',
    ],
    constraints: {
      maxFonts: 4,
      maxColors: 4,
      minNegativeSpaceRatio: 0.18,
      displayFont: 'Archivo Black',
      bodyFont: 'Roboto Mono',
      displayTracking: -0.05,
      displayLineHeight: 0.88,
      headlineScaleRatio: 3.1,
      palette: {
        background: '#121212',
        primaryText: '#F2EDE4',
        secondaryText: '#A8A29E',
        accent: '#E11D48',
        surface: '#242220',
      },
      preferred3DAssetQueries: ['torn risograph paper', '35mm film strip', 'cyber sigil', 'barbed wire'],
      allowDeconstructivistChaos: true,
    },
  },
  {
    id: 'alexey-brodovitch',
    name: 'Alexey Brodovitch',
    shortLabel: 'Brodovitch Editorial',
    category: 'editorial-system',
    triggers:
      /\b(brodovitch|alexey\s*brodovitch|harper.?s\s*bazaar|astonish\s*me|editorial\s*spread|magazine\s*spread)\b/i,
    philosophy:
      '"Astonish me": dramatic asymmetrical cropping, generous breathing white space (>=45%), and cinematic rhythm between fine photography and poised serif typography.',
    specifications: [
      'Reserve generous open white space (>=45%) so the hero photograph or 3D cutout dominates effortlessly.',
      'Use dramatic asymmetrical cropping and bold scale contrast between imagery and fine serif titles.',
      'Integrate typography cleanly alongside the negative space created by the subject.',
      'Pace multi-artboard spreads like cinema rather than repeating identical boxy templates.',
    ],
    antiPatterns: [
      'Crowding the canvas with badges, borders, or filler shapes.',
      'Shrinking hero photography inside heavy boxed frames.',
      'Heavy blocky fonts overpowering refined editorial luxury.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 3,
      minNegativeSpaceRatio: 0.45,
      displayFont: 'Playfair Display',
      bodyFont: 'Inter',
      displayTracking: -0.02,
      displayLineHeight: 0.98,
      headlineScaleRatio: 3.2,
      palette: {
        background: '#FAF8F5',
        primaryText: '#141413',
        secondaryText: '#6B6660',
        accent: '#B91C1C',
        surface: '#F0ECE4',
      },
      preferred3DAssetQueries: ['perfume flacon', 'hibiscus', 'marble column', 'designer chair'],
    },
  },
  {
    id: 'herb-lubalin',
    name: 'Herb Lubalin',
    shortLabel: 'Herb Lubalin',
    category: 'graphic-master',
    triggers: /\b(herb\s*lubalin|lubalin|avant\s*garde\s*type|conceptual\s*typography|tight\s*tracking\s*logotype)\b/i,
    philosophy:
      'Make typography do double duty as word and image through ultra-tight negative letter-spacing, compressed leading, and sculptural conceptual letterforms.',
    specifications: [
      'Set hero display headlines with ultra-tight negative tracking (-0.05em to -0.07em) and tight leading (0.85-0.92).',
      'Let the monumental typographic lockup act as the primary focal image.',
      'Use negative space inside and between giant letterforms as an active design element.',
      'Keep supporting graphics ultra-minimal so typographic ingenuity owns the frame.',
    ],
    antiPatterns: [
      'Loose airy tracking on monumental display logotypes.',
      'Adding unnecessary stock clip-art that dilutes a conceptual wordmark.',
      'Mixing competing decorative fonts next to the hero type lockup.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 3,
      minNegativeSpaceRatio: 0.36,
      displayFont: 'Syne',
      bodyFont: 'Space Grotesk',
      displayTracking: -0.06,
      displayLineHeight: 0.86,
      headlineScaleRatio: 3.6,
      palette: {
        background: '#F5F0E6',
        primaryText: '#111111',
        secondaryText: '#44403C',
        accent: '#EA580C',
        surface: '#E7E0D3',
      },
      preferred3DAssetQueries: ['liquid ink ampersand', 'chrome sphere', 'gold percent'],
    },
  },
  {
    id: 'milton-glaser',
    name: 'Milton Glaser',
    shortLabel: 'Milton Glaser',
    category: 'graphic-master',
    triggers: /\b(milton\s*glaser|glaser\s*style|humanist\s*poster|i\s*heart\s*ny)\b/i,
    philosophy:
      'Inform, delight, and move people: combine warm illustrative wit, bold flat color, and approachable iconic typography into immediately memorable popular culture.',
    specifications: [
      'Pair bold expressive illustration or retro mascots as equal partners with confident typography.',
      'Use warm, bold flat color fields that feel human, welcoming, and immediate.',
      'Anchor the composition with visual wit that rewards a second look.',
      'Keep hierarchy crystal-clear for everyday public legibility.',
    ],
    antiPatterns: [
      'Cold, sterile, overly corporate layouts devoid of warmth or wit.',
      'Murky low-contrast muddy palettes.',
      'Separating illustration and text into disconnected boxes.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 4,
      minNegativeSpaceRatio: 0.3,
      displayFont: 'Oswald',
      bodyFont: 'Lora',
      displayTracking: -0.01,
      displayLineHeight: 0.96,
      headlineScaleRatio: 2.7,
      palette: {
        background: '#FFF8EB',
        primaryText: '#18181B',
        secondaryText: '#57534E',
        accent: '#DC2626',
        surface: '#FDE68A',
      },
      preferred3DAssetQueries: ['retro coffee mascot', 'retro earth mascot', 'engraved rose', 'wax seal'],
    },
  },
  {
    id: 'april-greiman',
    name: 'April Greiman',
    shortLabel: 'April Greiman',
    category: 'graphic-master',
    triggers: /\b(april\s*greiman|greiman|new\s*wave\s*digital|hybrid\s*digital\s*analog|80s\s*mac\s*poster)\b/i,
    philosophy:
      'Technology is a creative medium: layer digitized imagery, visible pixel artifacts, geometric planes, and Swiss New Wave typography in deep overlapping space.',
    specifications: [
      'Create spatial depth through layered translucent planes, stepped pixel graphics, and floating cutouts.',
      'Combine crisp Swiss technical typography (monospace + geometric sans) with experimental angles.',
      'Embrace retro digital artifacts (CRT screens, pixel cursors, holographic discs, bento glass).',
      'Balance dense tech layering with a clear focal anchor and legible typographic callouts.',
    ],
    antiPatterns: [
      'Flat single-plane layouts with zero spatial layering.',
      'Traditional ornate serif styling that fights the digital-hybrid aesthetic.',
      'Uncontrolled overlap hiding critical callout text.',
    ],
    constraints: {
      maxFonts: 3,
      maxColors: 5,
      minNegativeSpaceRatio: 0.25,
      displayFont: 'Space Grotesk',
      bodyFont: 'Roboto Mono',
      displayTracking: -0.02,
      displayLineHeight: 0.95,
      headlineScaleRatio: 2.7,
      palette: {
        background: '#0B1120',
        primaryText: '#F0F9FF',
        secondaryText: '#94A3B8',
        accent: '#06B6D4',
        surface: '#1E293B',
      },
      preferred3DAssetQueries: ['retro crt', 'pixel cursor', 'frutiger aero orb', 'minidisc', 'frosted bento'],
    },
  },
  {
    id: 'sachin-teng',
    name: 'Sachin Teng',
    shortLabel: 'Sachin Teng',
    category: 'concept-art',
    triggers: /\b(sachin\s*teng|teng\s*style|geometric\s*editorial|angular\s*planes|flat\s*saturated\s*editorial)\b/i,
    philosophy:
      'Architectural geometric precision meets emotional resonance: reduce subjects into crisp hard-edged flat planes with 4-6 saturated colors and dynamic asymmetric balance.',
    specifications: [
      'Use crisp hard-edged geometric color fields with zero muddy soft gradients.',
      'Limit palette to 4-6 high-saturation mutual-contrast hues (using chromatic shadow shifts, e.g. cool violet shadows on warm coral).',
      'Compose asymmetrically along diagonal tension axes with strategic edge cropping.',
      'Use figure-ground play so negative space shapes feel as intentional as foreground shapes.',
    ],
    antiPatterns: [
      'Soft muddy airbrushed gradients destroying hard-edge geometric clarity.',
      'Static centered symmetry without directional tension.',
      'Over-rendering surface noise at the expense of clean conceptual geometry.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 6,
      minNegativeSpaceRatio: 0.3,
      displayFont: 'Space Grotesk',
      bodyFont: 'Inter',
      displayTracking: -0.03,
      displayLineHeight: 0.96,
      headlineScaleRatio: 2.8,
      palette: {
        background: '#1A1033',
        primaryText: '#FFFBEB',
        secondaryText: '#CBD5E1',
        accent: '#FF4D6D',
        surface: '#00D2D3',
      },
      preferred3DAssetQueries: ['geometric sculpture', 'prism star', 'candlestick', 'chrome sphere'],
    },
  },
  {
    id: 'tibor-kalman',
    name: 'Tibor Kalman',
    shortLabel: 'Tibor Kalman',
    category: 'graphic-master',
    triggers: /\b(tibor\s*kalman|kalman\s*style|colors\s*magazine|vernacular\s*typography|provocative\s*editorial)\b/i,
    philosophy:
      'Prioritize raw cultural authenticity and sharp conceptual wit over slick corporate polish using bold vernacular typography and found imagery.',
    specifications: [
      'Lead with one provocative, honest headline or visual juxtaposition that makes viewers pause.',
      'Mix blunt vernacular typography with raw analog collage or high-impact photography.',
      'Edit ruthlessly — cut decorative polish that weakens urgency.',
      'Maintain razor-sharp black/white/accent readability so the message hits instantly.',
    ],
    antiPatterns: [
      'Generic corporate stock photography and hollow marketing buzzwords.',
      'Over-polished glossy gradients softening an urgent message.',
      'Timid typography hiding the core statement.',
    ],
    constraints: {
      maxFonts: 3,
      maxColors: 3,
      minNegativeSpaceRatio: 0.3,
      displayFont: 'Archivo Black',
      bodyFont: 'Roboto Mono',
      displayTracking: -0.02,
      displayLineHeight: 0.94,
      headlineScaleRatio: 2.9,
      palette: {
        background: '#F4F4F0',
        primaryText: '#09090B',
        secondaryText: '#3F3F46',
        accent: '#EF4444',
        surface: '#E4E4DC',
      },
      preferred3DAssetQueries: ['torn risograph paper', '35mm film', 'postage stamp', 'wax seal'],
      allowDeconstructivistChaos: true,
    },
  },
  {
    id: 'pop-art-graphic',
    name: 'Pop Art Graphic',
    shortLabel: 'Pop Art CMYK',
    category: 'concept-art',
    triggers: /\b(pop\s*art|warhol|lichtenstein|comic\s*lettering|halftone\s*poster|cmyk\s*pop)\b/i,
    philosophy:
      'High-impact mass-reproduction graphics: flat saturated CMYK color fields, heavy uniform black outlines, visible halftone dot texture, and bold comic/billboard typography.',
    specifications: [
      'Build from saturated CMYK primaries (cyan, magenta, yellow, vivid red) plus crisp black and white.',
      'Frame key shapes and badges with bold uniform black contours and hard-edged graphic shadows.',
      'Integrate visible halftone dots and bold uppercase display callouts/speech tags.',
      'Exploit serial repetition or graphic starburst symbols for instant billboard impact.',
    ],
    antiPatterns: [
      'Muted tertiary pastel washes or photorealistic soft drop shadows.',
      'Thin delicate serif typography that gets swallowed by flat color fields.',
      'Weak outline contrast letting color zones bleed together.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 6,
      minNegativeSpaceRatio: 0.22,
      displayFont: 'Anton',
      bodyFont: 'Space Grotesk',
      displayTracking: 0.01,
      displayLineHeight: 0.92,
      headlineScaleRatio: 3.0,
      palette: {
        background: '#FFE600',
        primaryText: '#0A0A0A',
        secondaryText: '#18181B',
        accent: '#FF007F',
        surface: '#00D4FF',
      },
      preferred3DAssetQueries: ['airbrushed starburst', 'retro mascot', 'flaming dice', 'acid smiley'],
    },
  },
  {
    id: 'book-cover-pro',
    name: 'Book Cover Concept Art',
    shortLabel: 'Book Cover Pro',
    category: 'concept-art',
    triggers: /\b(book\s*cover|novel\s*cover|ebook\s*cover|paperback|hardcover|publishing\s*cover|genre\s*cover)\b/i,
    philosophy:
      'One iconic image to contain a thousand pages: genre-coded color contract, clean upper 25-35% title safe zone, lower 10-15% author zone, and 100x150px thumbnail impact.',
    specifications: [
      'Reserve the upper 25-35% of the cover as a low-detail uniform value zone for the Title and lower 10-15% for the Author name.',
      'Distill the story into ONE iconic central symbol, silhouette, or object — never a cluttered narrative scene.',
      'Enforce genre color coding (Thriller: black/red/gold; Sci-Fi: teal/silver/blue; Fantasy: emerald/gold/purple; Romance: coral/blush; Literary: muted graphic restraint).',
      'Pass the 100x150px thumbnail legibility test and keep typography layers cleanly separated from artwork for CMYK print + sRGB ebook export.',
    ],
    antiPatterns: [
      'Busy background detail behind the upper title zone.',
      'Tiny ornate title fonts that become unreadable at 100x150px bookstore thumbnail size.',
      'Genre-mismatched palettes that confuse target readers.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 4,
      minNegativeSpaceRatio: 0.36,
      displayFont: 'Cinzel',
      bodyFont: 'Lora',
      displayTracking: 0.04,
      displayLineHeight: 1.02,
      headlineScaleRatio: 2.9,
      palette: {
        background: '#0D1117',
        primaryText: '#F8F3E6',
        secondaryText: '#C9A96E',
        accent: '#C81D25',
        surface: '#161B22',
      },
      preferred3DAssetQueries: ['dagger rose', 'astrolabe', 'winged angel', 'specimen beetle', 'vault key'],
      enforceUpperTitleZone: true,
    },
  },
  {
    id: 'minimal-storyboard',
    name: 'Minimal Graphic Storyboard & Title Sequence',
    shortLabel: 'Storyboard / Titles',
    category: 'motion-storyboard',
    triggers:
      /\b(storyboard|title\s*sequence|opening\s*credits|pitch\s*board|silhouette\s*board|logo\s*reveal\s*board)\b/i,
    philosophy:
      'Finish by subtraction: silhouette-readable frames, 3-value maximum (black, white, one accent/gray), single-read clarity, and intentional value progression across artboards.',
    specifications: [
      'Every frame must pass the Silhouette Test — focal subject and tension read cleanly as solid shapes.',
      'Commit to a maximum 3-value tonal range (pure dark, pure light, and one mid/accent value) with zero muddy gradients.',
      'Enforce Single-Read Composition: exactly one visual idea per artboard/panel.',
      'Track value progression across sequential artboards (darkening for tension, lightening for release).',
    ],
    antiPatterns: [
      'Over-rendering detail to mask weak staging or ambiguous silhouette.',
      'More than one competing story beat inside a single frame.',
      'Static repetitive panel layouts with no visual rhythm or pacing.',
    ],
    constraints: {
      maxFonts: 2,
      maxColors: 3,
      minNegativeSpaceRatio: 0.42,
      displayFont: 'Space Grotesk',
      bodyFont: 'Roboto Mono',
      displayTracking: 0.06,
      displayLineHeight: 1.0,
      headlineScaleRatio: 2.6,
      palette: {
        background: '#0A0A0A',
        primaryText: '#FFFFFF',
        secondaryText: '#A1A1AA',
        accent: '#EF4444',
        surface: '#27272A',
      },
      preferred3DAssetQueries: ['monolith', 'spotlight', 'chrome sphere'],
    },
  },
];

export function getMasterDesignSkillById(id: string | undefined | null): MasterDesignSkill | null {
  if (!id) {
    return null;
  }
  const normalized = id.trim().toLowerCase();
  return (
    MASTER_DESIGN_SKILLS.find(
      (s) =>
        s.id === normalized ||
        s.name.toLowerCase() === normalized ||
        s.shortLabel.toLowerCase() === normalized ||
        s.id.endsWith(`-${normalized}`)
    ) || null
  );
}

/**
 * Matches an explicit Master Art Director or discipline from a user prompt (or `/director <name>` / `/critique <name>`).
 */
export function matchMasterDesignSkill(prompt: string): MasterDesignSkill | null {
  const clean = String(prompt || '').trim();
  if (!clean) {
    return null;
  }
  // Explicit slash syntax: /director bass, /critique vignelli, /book-cover, /pop-art, /storyboard
  const slashMatch = clean.match(/^\/(?:director|critique|master)\s+([a-z0-9-]+)/i);
  if (slashMatch) {
    const byId = getMasterDesignSkillById(slashMatch[1]);
    if (byId) {
      return byId;
    }
  }
  if (/^\/book-cover\b/i.test(clean)) {
    return getMasterDesignSkillById('book-cover-pro');
  }
  if (/^\/pop-art\b/i.test(clean)) {
    return getMasterDesignSkillById('pop-art-graphic');
  }
  if (/^\/storyboard\b/i.test(clean)) {
    return getMasterDesignSkillById('minimal-storyboard');
  }

  for (const skill of MASTER_DESIGN_SKILLS) {
    if (skill.triggers.test(clean)) {
      return skill;
    }
  }
  return null;
}

/**
 * Formats a compact, high-signal Art Director directive block for the AI Agent's pre-flight reasoning.
 */
export function formatMasterSkillDirective(skill: MasterDesignSkill): string {
  const c = skill.constraints;
  return [
    `ACTIVE MASTER ART DIRECTOR SKILL: ${skill.name} (${skill.id})`,
    `- Core Philosophy: ${skill.philosophy}`,
    `- Executable Budgets: maxFonts=${c.maxFonts} (Display: ${c.displayFont}, Body: ${c.bodyFont}), maxColors=${c.maxColors}, targetNegativeSpace>=${Math.round(c.minNegativeSpaceRatio * 100)}%, displayTracking=${c.displayTracking}em, displayLineHeight=${c.displayLineHeight}`,
    `- Palette Anchor: bg=${c.palette.background}, primaryText=${c.palette.primaryText}, accent=${c.palette.accent}`,
    `- Specifications:\n${skill.specifications.map((s) => `  * ${s}`).join('\n')}`,
    `- Anti-Patterns to Reject:\n${skill.antiPatterns.map((a) => `  * ${a}`).join('\n')}`,
    `- Recommended Studio 3D Cutout Queries: ${c.preferred3DAssetQueries.join(', ')}`,
    `- Available Tools: Call \`audit_master_design_critique\` to score the canvas against ${skill.name}'s specifications or \`apply_master_art_direction\` with skillId="${skill.id}" to restyle live layers atomically.`,
  ].join('\n');
}

export interface MasterAuditFinding {
  code:
    | 'SIX_TYPEFACE_BLOAT'
    | 'SIZE_ONLY_HIERARCHY'
    | 'THUMBNAIL_LEGIBILITY'
    | 'PALETTE_OVERFLOW'
    | 'LOW_NEGATIVE_SPACE'
    | 'TITLE_SAFE_ZONE';
  severity: 'critical' | 'warning';
  message: string;
  fixHint: string;
}

export interface MasterCritiqueReport {
  skillId: MasterSkillId;
  masterName: string;
  score: number;
  findings: MasterAuditFinding[];
  passedChecks: string[];
  metrics: {
    fontCount: number;
    colorCount: number;
    estimatedNegativeSpaceRatio: number;
    thumbnailTitlePx: number | null;
  };
  summary: string;
}

function normalizeHexColor(val: unknown): string | null {
  if (typeof val !== 'string') {
    return null;
  }
  const m = val.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) {
    return null;
  }
  const raw = m[1].toUpperCase();
  if (raw.length === 3) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
  }
  return `#${raw}`;
}

/**
 * Quantitatively audits a live artboard against a Master Art Director's specifications & anti-patterns.
 */
export function auditCanvasWithMasterSkill(
  board: Pick<Artboard, 'width' | 'height' | 'layers'> & { backgroundColor?: string },
  skillId?: string | null
): MasterCritiqueReport {
  const skill = getMasterDesignSkillById(skillId) || getMasterDesignSkillById('massimo-vignelli')!;
  const c = skill.constraints;
  const width = Math.max(1, board.width || 1080);
  const height = Math.max(1, board.height || 1080);
  const visibleLayers = (board.layers || []).filter((l) => l.visible !== false);

  const findings: MasterAuditFinding[] = [];
  const passedChecks: string[] = [];

  // 1. Font discipline / Six-typeface bloat check
  const textLayers = visibleLayers.filter((l): l is TextLayer => l.type === 'text');
  const uniqueFonts = new Set(
    textLayers
      .map((t) =>
        String(t.fontFamily || 'Inter')
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  );
  if (!c.allowDeconstructivistChaos && uniqueFonts.size > c.maxFonts) {
    findings.push({
      code: 'SIX_TYPEFACE_BLOAT',
      severity: uniqueFonts.size >= 4 ? 'critical' : 'warning',
      message: `Using ${uniqueFonts.size} distinct font families (budget for ${skill.name} is <= ${c.maxFonts}).`,
      fixHint: `Consolidate typography to ${c.displayFont} (display) and ${c.bodyFont} (body).`,
    });
  } else {
    passedChecks.push(`Font discipline (${uniqueFonts.size}/${c.maxFonts} families)`);
  }

  // 2. Size-only hierarchy check (Swiss / Editorial anti-pattern)
  if (textLayers.length >= 2) {
    const sortedText = [...textLayers].sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));
    const headline = sortedText[0];
    const body = sortedText[sortedText.length - 1];
    const sameWeight = String(headline.fontWeight || '400') === String(body.fontWeight || '400');
    const sameColor = (normalizeHexColor(headline.color) || '') === (normalizeHexColor(body.color) || '');
    const sameFont = String(headline.fontFamily || '').toLowerCase() === String(body.fontFamily || '').toLowerCase();
    const sameTracking = Math.abs((headline.letterSpacing || 0) - (body.letterSpacing || 0)) < 0.01;
    const sizeGap = (headline.fontSize || 24) / Math.max(12, body.fontSize || 16);

    if (sameWeight && sameColor && sameFont && sameTracking && sizeGap < 2.2) {
      findings.push({
        code: 'SIZE_ONLY_HIERARCHY',
        severity: 'warning',
        message: 'Hierarchy relies only on mild font-size difference with identical weight, tracking, and color.',
        fixHint:
          'Differentiate headline vs body using bold weight contrast, tighter display tracking, and tonal hierarchy.',
      });
    } else {
      passedChecks.push('Multi-variable typographic hierarchy');
    }
  }

  // 3. 100x150px / 160px Thumbnail Legibility Test (Chip Kidd & Book Cover rule)
  let thumbnailTitlePx: number | null = null;
  if (textLayers.length > 0) {
    const maxFontPx = Math.max(...textLayers.map((t) => Number(t.fontSize) || 16));
    const thumbScale = 150 / Math.max(width, height);
    thumbnailTitlePx = Math.round(maxFontPx * thumbScale * 10) / 10;
    if (thumbnailTitlePx < 6.5) {
      findings.push({
        code: 'THUMBNAIL_LEGIBILITY',
        severity: 'critical',
        message: `Hero headline shrinks to ~${thumbnailTitlePx}px at 150px thumbnail scale (minimum recommended: 6.5px+).`,
        fixHint: `Increase primary display headline size to at least ${Math.ceil(6.5 / thumbScale)}px for instant feed/bookshelf impact.`,
      });
    } else {
      passedChecks.push(`Thumbnail legibility (${thumbnailTitlePx}px at 150px preview)`);
    }
  }

  // 4. Palette discipline / Color budget check
  const colors = new Set<string>();
  const bgHex = normalizeHexColor(board.backgroundColor);
  if (bgHex) {
    colors.add(bgHex);
  }
  for (const layer of visibleLayers as any[]) {
    const col = normalizeHexColor(layer.color) || normalizeHexColor(layer.fill);
    if (col) {
      colors.add(col);
    }
  }
  if (colors.size > c.maxColors + 1) {
    findings.push({
      code: 'PALETTE_OVERFLOW',
      severity: 'warning',
      message: `Canvas uses ${colors.size} distinct solid colors (${skill.name} target is <= ${c.maxColors}).`,
      fixHint: `Restrict palette to ${c.palette.background}, ${c.palette.primaryText}, and accent ${c.palette.accent}.`,
    });
  } else {
    passedChecks.push(`Palette restraint (${colors.size} solid colors)`);
  }

  // 5. Negative Space / Breathing Room estimation (excluding full-bleed background shapes)
  const canvasArea = width * height;
  let occupiedArea = 0;
  for (const layer of visibleLayers) {
    const lw = Math.max(0, Number(layer.width) || 0);
    const lh = Math.max(0, Number(layer.height) || 0);
    const area = lw * lh;
    // Ignore full-bleed backdrop rectangles/images covering >= 85% of canvas
    if (area >= canvasArea * 0.85) {
      continue;
    }
    occupiedArea += area;
  }
  const clampedCoverage = Math.min(1, occupiedArea / canvasArea);
  const estimatedNegativeSpaceRatio = Math.round((1 - clampedCoverage) * 100) / 100;
  if (estimatedNegativeSpaceRatio < c.minNegativeSpaceRatio * 0.7) {
    findings.push({
      code: 'LOW_NEGATIVE_SPACE',
      severity: 'warning',
      message: `Estimated open negative space is ${Math.round(estimatedNegativeSpaceRatio * 100)}% (below ${skill.name}'s ${Math.round(c.minNegativeSpaceRatio * 100)}% target).`,
      fixHint: 'Remove secondary decorative clutter or scale back non-hero layers to restore breathing room.',
    });
  } else {
    passedChecks.push(`Negative space (${Math.round(estimatedNegativeSpaceRatio * 100)}% open)`);
  }

  // 6. Book Cover / Chip Kidd Upper-Third Title Safe Zone check
  if (c.enforceUpperTitleZone && textLayers.length > 0) {
    const heroTitle = [...textLayers].sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];
    const titleYRatio = (Number(heroTitle.y) || 0) / height;
    if (titleYRatio > 0.42) {
      findings.push({
        code: 'TITLE_SAFE_ZONE',
        severity: 'warning',
        message: `Primary title sits at ${Math.round(titleYRatio * 100)}% down the cover; book covers perform best with titles anchored in the upper 25-35% zone.`,
        fixHint: 'Move the primary title cleanly into the upper third with uniform background value behind it.',
      });
    } else {
      passedChecks.push('Upper-third cover title zone');
    }
  }

  const penalty = findings.reduce((acc, f) => acc + (f.severity === 'critical' ? 22 : 12), 0);
  const score = Math.max(20, Math.min(100, 100 - penalty));

  const summary =
    findings.length === 0
      ? `${skill.name} Critique: ${score}/100. Passed all ${passedChecks.length} specifications cleanly.`
      : `${skill.name} Critique: ${score}/100. Found ${findings.length} anti-pattern issue(s): ${findings
          .map((f) => f.message)
          .join(' ')}`;

  return {
    skillId: skill.id,
    masterName: skill.name,
    score,
    findings,
    passedChecks,
    metrics: {
      fontCount: uniqueFonts.size,
      colorCount: colors.size,
      estimatedNegativeSpaceRatio,
      thumbnailTitlePx,
    },
    summary,
  };
}

/**
 * Deterministically transforms an artboard's live layers to obey a Master Art Director's
 * curated palette, 2-font system, display tracking/leading, and hierarchy scale.
 */
export function applyMasterSkillToArtboard(
  board: Artboard,
  skillId: string
): {
  skill: MasterDesignSkill;
  backgroundColor: string;
  layers: Layer[];
  touchedLayerIds: string[];
} {
  const skill = getMasterDesignSkillById(skillId) || getMasterDesignSkillById('massimo-vignelli')!;
  const c = skill.constraints;
  const height = Math.max(1, board.height || 1080);

  const textLayers = (board.layers || []).filter((l): l is TextLayer => l.type === 'text');
  const maxFont = textLayers.length > 0 ? Math.max(...textLayers.map((t) => Number(t.fontSize) || 24)) : 64;
  const touchedLayerIds: string[] = [];

  const updatedLayers: Layer[] = (board.layers || []).map((layer) => {
    if (layer.locked) {
      return layer;
    }

    if (layer.type === 'text') {
      const t = layer as TextLayer;
      const isHeadline = (Number(t.fontSize) || 0) >= maxFont * 0.72;
      const isShortTag = String(t.text || '').trim().length <= 22 && !isHeadline;
      const nextFontSize = isHeadline
        ? Math.max(Number(t.fontSize) || 56, Math.round(Math.max(board.width || 1080, height) * 0.068))
        : Number(t.fontSize) || 22;

      const patch: Partial<TextLayer> = {
        fontFamily: isHeadline ? c.displayFont : c.bodyFont,
        fontWeight: isHeadline ? '800' : isShortTag ? '700' : '400',
        fontSize: nextFontSize,
        letterSpacing: isHeadline ? c.displayTracking : isShortTag ? 0.08 : 0,
        lineHeight: isHeadline ? c.displayLineHeight : 1.35,
        color: isHeadline ? c.palette.primaryText : isShortTag ? c.palette.accent : c.palette.secondaryText,
      };

      // Book Cover / Chip Kidd upper-third title placement when title is sitting too low
      if (isHeadline && c.enforceUpperTitleZone && (Number(t.y) || 0) > height * 0.45) {
        patch.y = Math.round(height * 0.09);
      }

      touchedLayerIds.push(layer.id);
      return { ...t, ...patch };
    }

    if (layer.type === 'rectangle' || layer.type === 'circle' || layer.type === 'triangle' || layer.type === 'star') {
      const isBackdrop =
        (Number(layer.width) || 0) >= (board.width || 1080) * 0.85 && (Number(layer.height) || 0) >= height * 0.85;
      const nextColor = isBackdrop ? c.palette.background : c.palette.accent;
      touchedLayerIds.push(layer.id);
      return {
        ...layer,
        color: nextColor,
        ...(skill.id === 'pop-art-graphic' && !isBackdrop ? { stroke: { color: '#0A0A0A', width: 5 } } : {}),
      } as Layer;
    }

    return layer;
  });

  return {
    skill,
    backgroundColor: c.palette.background,
    layers: updatedLayers,
    touchedLayerIds,
  };
}
