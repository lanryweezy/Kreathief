export interface StudioSlashCommand {
  command: string;
  label: string;
  description: string;
  prompt: string;
  badge: string;
}

export const STUDIO_SLASH_COMMANDS: StudioSlashCommand[] = [
  {
    command: '/3d',
    label: 'Add 3D Studio Cutout',
    description: 'Search 6,300+ pre-rendered Studio 3D transparent cutouts and place on canvas',
    prompt: 'Search the Studio 3D cutout library for a matching 3D prop and place it cleanly into the composition: ',
    badge: '3D',
  },
  {
    command: '/matrix',
    label: 'Explore 2x2 Taste Matrix',
    description: 'Generate 4 axis-centered art directions (Light/Dark x Swiss/Kinetic) and stage on canvas',
    prompt: 'Explore directions with a 2x2 Surprise2Refine taste matrix and stage all 4 variants side by side.',
    badge: '2x2',
  },
  {
    command: '/menu',
    label: 'Compile Menu (DesignAsCode)',
    description: 'Compile a crisp, zero-overlap restaurant menu with right-aligned prices and WCAG contrast',
    prompt: 'Compile a structured restaurant menu layout using DesignAsCode with crisp prices and hierarchy: ',
    badge: 'GRID',
  },
  {
    command: '/pricing',
    label: 'Compile Pricing Sheet',
    description: 'Compile a clean tiered pricing table or rate card directly into editable layers',
    prompt: 'Compile a structured pricing sheet layout using DesignAsCode with highlighted recommended tier: ',
    badge: 'GRID',
  },
  {
    command: '/kpi',
    label: 'Compile KPI Stat Grid',
    description: 'Compile an executive 2x2 KPI metrics and impact report layout with exact alignment',
    prompt: 'Compile a structured KPI metric grid using DesignAsCode for this report: ',
    badge: 'GRID',
  },
  {
    command: '/attention',
    label: '1.7s Attention Heatmap & Boost',
    description: 'Audit first-glance visual attention across Headline, Hero, CTA, and Logo and auto-boost',
    prompt: 'Run a 1.7s attention heatmap audit on this artboard and boost CTA and headline visual clarity.',
    badge: 'EYE',
  },
  {
    command: '/sync-campaign',
    label: 'Sync Multi-Artboard Campaign',
    description: 'Audit and lock facts, CTA, typography, accent color, and logo across all sibling artboards',
    prompt:
      'Audit all sibling artboards for campaign drift and sync facts, CTA copy, typography, accent color, and logo to the Hero artboard.',
    badge: 'SYNC',
  },
  {
    command: '/localize',
    label: 'Localize & Transcreate Market',
    description: 'Adapt into Arabic (RTL), French, Spanish, German, Pidgin/Naira, Yoruba, Swahili, or Japanese',
    prompt:
      'Localize and transcreate this artboard into the target market locale with currency conversion, text-expansion fit, and RTL mirroring if needed: ',
    badge: 'INTL',
  },
  {
    command: '/bedazzled',
    label: '2027 Bedazzled & Crystal Drop',
    description: 'Coat headline text in rhinestone/crystal-pave facets over a luxury contrast gallery backdrop',
    prompt:
      'Apply the 2027 Bedazzled & Crystal Drop workflow to this artboard (rhinestone/crystal-pave display type, luxury contrast backdrop, and matching crystal accents).',
    badge: '2027',
  },
  {
    command: '/collage-drop',
    label: '2027 Phone-Native Collage',
    description: 'Add torn paper edges, tape pins, and frosted phone UI / digicam viewfinder cutouts',
    prompt:
      'Apply the 2027 Phone-Native Collage & Editorial workflow (torn paper edge, masking tape pin, and phone-native glass UI cutout in a safe zone).',
    badge: '2027',
  },
  {
    command: '/lofi-dither',
    label: '2027 Lo-Fi 1-Bit Dither',
    description: 'Transform photos with 1984 Atkinson or Floyd-Steinberg 1-bit bitmap dithering + duotone ink',
    prompt:
      'Apply the 2027 Lo-Fi 1-Bit Bitmap Dither workflow using Atkinson or Floyd-Steinberg dithering and a duotone ink/paper theme: ',
    badge: '2027',
  },
  {
    command: '/whimsical',
    label: '2027 Whimsical Mascot & Stickers',
    description: 'Warm tactile stationery palette, chunky offset sticker shadows, and retro mascot cutouts',
    prompt:
      'Apply the 2027 Whimsical Mascot & Sticker Pack workflow with warm tactile stationery tones, playful sticker framing, and a retro mascot cutout.',
    badge: '2027',
  },
  {
    command: '/ai-ugc',
    label: '2027 AI Hyperreal UGC Look',
    description: 'Clean candid natural-daylight contrast, editorial type, and zero artificial neon clutter',
    prompt:
      'Apply the 2027 AI Hyperreal Lifestyle & UGC workflow (natural candid daylight balance, clean editorial framing, and zero artificial clutter).',
    badge: '2027',
  },
  {
    command: '/director',
    label: 'Master Art Director Style',
    description: 'Apply Saul Bass, Chip Kidd, Vignelli, Paul Rand, Paula Scher, Jessica Walsh, Carson, or Brodovitch',
    prompt:
      'Apply Master Art Director styling to this artboard (e.g. Saul Bass, Vignelli, Jessica Walsh, or Chip Kidd): ',
    badge: 'MASTER',
  },
  {
    command: '/critique',
    label: 'Master Critique & Anti-Pattern Audit',
    description:
      'Score 150px thumbnail readability, font bloat, size-only hierarchy, palette budget, and breathing room',
    prompt:
      'Run a Master Art Director critique on this artboard checking 150px thumbnail legibility, font discipline, hierarchy, palette budget, and negative space, then recommend or apply fixes.',
    badge: 'AUDIT',
  },
  {
    command: '/book-cover',
    label: 'Book Cover Concept Art',
    description: 'Genre color coding, upper 30% title safe zone, lower author zone, and 100x150px thumbnail test',
    prompt:
      'Design and align this canvas using Book Cover Concept Art standards (single iconic visual metaphor, clear upper 30% title zone, lower author zone, and 100x150px thumbnail legibility): ',
    badge: 'COVER',
  },
  {
    command: '/pop-art',
    label: 'Pop Art CMYK Graphic',
    description: 'Flat saturated CMYK primary fields, heavy uniform black outlines, and bold halftone impact',
    prompt:
      'Transform this artboard into a bold Pop Art CMYK graphic with flat primary color fields, heavy black outlines, and punchy display typography.',
    badge: 'POP',
  },
  {
    command: '/storyboard',
    label: 'Minimal Graphic Storyboard',
    description: 'Silhouette readability test, 3-value contrast limit, and single-read frame clarity',
    prompt:
      'Refine this layout using Minimal Graphic Storyboard & Title Sequence rules (silhouette clarity, 3-value maximum, and single-read focal impact).',
    badge: 'BOARD',
  },
  {
    command: '/holiday',
    label: 'Decorate Christmas & NYE 2027',
    description: 'Add luxury Studio 3D Christmas ornaments, gifts, or 2027 champagne cutouts',
    prompt:
      'Decorate this layout with matching Studio 3D Christmas and New Year 2027 transparent cutouts without covering the headline.',
    badge: '3D',
  },
  {
    command: '/contrast',
    label: 'Audit & Fix WCAG Contrast',
    description: 'Auto-fix low-contrast text with crisp scrims, shadows, or palette adjustments',
    prompt:
      'Audit text contrast across every layer and fix any unreadable typography using high-contrast colors, subtle shadows, or clean contrast scrims.',
    badge: 'WCAG',
  },
  {
    command: '/restyle',
    label: '2027 Editorial Restyle',
    description: 'Upgrade typography hierarchy, spacing, and color harmony across the artboard',
    prompt:
      'Restyle this artboard with cohesive 2027 editorial typography hierarchy, disciplined spacing, and harmonized accent colors while preserving all copy.',
    badge: 'STYLE',
  },
  {
    command: '/resize',
    label: 'Smart Reflow to 9:16 Reel',
    description: 'Reflow active artboard into a safe-zone-locked 1080x1920 vertical Story/Reel',
    prompt:
      'Smart-resize and reflow this design into a 9:16 Instagram Reel / TikTok vertical layout with clear safe-zone margins.',
    badge: '9:16',
  },
  {
    command: '/remove-bg',
    label: 'Remove Image Background',
    description: 'Isolate the selected image subject onto a clean transparent cutout',
    prompt: 'Remove the background on the selected image cleanly and center the isolated cutout.',
    badge: 'AI',
  },
  {
    command: '/upscale',
    label: '4K Print Upsample',
    description: 'Upsample the selected image to sharp 4K resolution for commercial print',
    prompt: 'Upsample the selected image layer to sharp 4K print resolution.',
    badge: '4K',
  },
  {
    command: '/brand',
    label: 'Apply Active Brand Kit',
    description: 'Enforce Brand Kit palette, fonts, and guardrails across all layers',
    prompt: 'Apply my active Brand Kit colors and typography across this artboard and verify brand guardrails.',
    badge: 'BRAND',
  },
  {
    command: '/campaign',
    label: 'Multiply 4-Format Campaign',
    description: 'Generate IG Feed, 9:16 Story, YouTube Banner, and A4 Print variants from this hero',
    prompt:
      'Multiply this hero design into a full 4-format campaign pack (IG Feed, 9:16 Story, 16:9 Banner, and Print Flyer).',
    badge: 'PACK',
  },
  {
    command: '/tidy-up',
    label: 'Automatic Grid Tidy Up (0 cr)',
    description: 'Local rule-based alignment and proportional spacing across selected or active layers (no model call)',
    prompt: 'Tidy up spacing and align layers cleanly on this artboard.',
    badge: 'AUTO',
  },
  {
    command: '/ad-batch',
    label: 'Automatic 12-Angle Ad Batch (0 cr)',
    description:
      'Local rule-based builder staging 12 editable 4:5, 1:1, and 9:16 ad artboards on canvas (no model call)',
    prompt: 'Create a 12-angle static ad batch for ',
    badge: '12 ADS',
  },
  {
    command: '/launch-drop',
    label: 'Automatic 6-Piece Launch Drop (0 cr)',
    description: 'Local rule-based builder creating Launch Film, 9:16 Reel, Post, X Header, PH Card & 450GSM Mockup',
    prompt: 'Create a 6-piece launch drop kit for ',
    badge: 'DROP',
  },
  {
    command: '/launch-video',
    label: 'Automatic Motion Launch Film (0 cr)',
    description: 'Local rule-based Motion.md builder with browser UI frames and procedural SFX (no model call)',
    prompt:
      'Create a 16:9 motion design launch video showcasing our app screenshots with kinetic typography and procedural SFX: ',
    badge: 'FILM',
  },
  {
    command: '/launch-reel',
    label: 'Automatic 9:16 Launch Reel (0 cr)',
    description: 'Local rule-based 9:16 vertical launch reel builder with procedural SFX (no model call)',
    prompt: 'Build a 9:16 vertical launch reel with browser UI reveal, metric proof, and crisp procedural SFX for ',
    badge: '9:16',
  },
  {
    command: '/mockup',
    label: 'Compose 3D Product Mockup',
    description: 'Stage this artwork inside a photorealistic 3D studio product mockup',
    prompt: 'Compose this design onto a studio-lit 3D product mockup with realistic lighting and depth.',
    badge: 'MOCKUP',
  },
];

export function filterSlashCommands(input: string): StudioSlashCommand[] {
  const trimmed = input.trimStart();
  if (!trimmed.startsWith('/')) {
    return [];
  }
  // Stop showing autocomplete once user has typed a full sentence past the command token
  if (/\s/.test(trimmed)) {
    return [];
  }
  const query = trimmed.toLowerCase();
  const term = query.slice(1);
  return STUDIO_SLASH_COMMANDS.filter((cmd) => {
    if (term === 'trend' || term === 'trends') {
      return cmd.badge === '2027';
    }
    return (
      cmd.command.startsWith(query) ||
      cmd.label.toLowerCase().includes(term) ||
      cmd.description.toLowerCase().includes(term) ||
      cmd.badge.toLowerCase().includes(term)
    );
  });
}

const DOMAIN_ENHANCEMENTS: Array<{ pattern: RegExp; recipe: string }> = [
  {
    pattern:
      /\b(church|gospel|sunday\s*service|vigil|shiloh|revival|pastor|worship|praise|fellowship|crusade|harvest|anointing)\b/i,
    recipe:
      'authoritative royal sapphire or warm alabaster ground, serif display masthead, clean unobstructed minister portrait zone, restrained gold hairline rules, and high-contrast date/time/venue footer',
  },
  {
    pattern:
      /\b(real\s*estate|property|duplex|villa|apartment|shortlet|land|estate|plot|lekki|ikoyi|banana\s*island)\b/i,
    recipe:
      'warm architectural editorial layout, clean travertine or slate ground, refined serif-sans pairing, uncluttered property hero frame, and structured pricing/bedroom spec strip',
  },
  {
    pattern: /\b(christmas|xmas|holiday|new\s*year|2027|festive|winter|gala)\b/i,
    recipe:
      'rich obsidian-and-champagne gold palette, transparent 3D studio ornaments and gift props, crisp serif display headline with generous breathing room',
  },
  {
    pattern: /\b(streetwear|hoodie|sneaker|drop|merch|fashion|apparel|lookbook)\b/i,
    recipe:
      'editorial streetwear grid, oversized brutalist display type, isolated studio-lit 3D apparel/accessory hero cutout, technical micro-metadata tags',
  },
  {
    pattern: /\b(fintech|bank|crypto|web3|saas|app|startup|launch|tech|ai)\b/i,
    recipe:
      'clean Swiss-inspired modern layout, bold split-color headline, sharp 3D glass/metal focal object, high-contrast pill CTA badge with >= 4.5:1 WCAG legibility',
  },
  {
    pattern: /\b(food|bakery|cafe|coffee|restaurant|drink|soda|menu|burger)\b/i,
    recipe:
      'warm editorial appetizing lighting, appetizing 3D hero cutout positioned with depth behind giant display lettering, crisp price/offer badge and clean footer',
  },
  {
    pattern: /\b(music|concert|album|afrobeats|party|club|dj|event|summit|conference)\b/i,
    recipe:
      'kinetic high-impact poster hierarchy, dramatic spotlight contrast, focal 3D music/stage cutout, structured date/venue metadata block with clean safe zones',
  },
  {
    pattern: /\b(beauty|skincare|perfume|wellness|spa|luxury|jewelry|watch)\b/i,
    recipe:
      'quiet-luxury magazine composition, refined serif display typography, sculpted studio-lit product focal point, generous negative space and restrained accent foil',
  },
];

/**
 * Deterministic, zero-credit creative brief enhancer (<2ms).
 * Upgrades short/vague prompts into clear art-directed briefs without altering user facts or prices.
 */
export function enhanceCreativeBrief(rawPrompt: string, styleName?: string | null): string {
  const clean = rawPrompt.trim().replace(/\s+/g, ' ');
  if (!clean) {
    return clean;
  }
  // Avoid double-enhancing if the brief is already detailed or already enhanced
  if (clean.length >= 170 || /hierarchy|negative space|wcag|safe-zone/i.test(clean)) {
    return clean;
  }

  const matched = DOMAIN_ENHANCEMENTS.find((d) => d.pattern.test(clean));
  const craftClause =
    matched?.recipe ||
    'bold display headline (3x body scale), disciplined alignment, balanced negative space, crisp studio lighting, and WCAG AA+ high-contrast typography';
  const styleClause = styleName ? ` in ${styleName} art direction` : '';

  const base = clean.replace(/[.!?]+$/, '');
  return `${base}${styleClause} -- ${craftClause}, zero baked image text, zero cliche filler copy, keeping every layer cleanly editable.`;
}

export type RichTextSegment =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'hex'; value: string };

/**
 * Safely tokenizes assistant messages into plain text, **bold**, `code`, and #HEX swatch tokens
 * without HTML injection or heavy markdown dependencies.
 */
export function parseRichAgentSegments(line: string): RichTextSegment[] {
  const segments: RichTextSegment[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|#[0-9a-fA-F]{6}\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: line.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ kind: 'bold', value: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const inner = token.slice(1, -1);
      if (/^#[0-9a-fA-F]{6}$/.test(inner)) {
        segments.push({ kind: 'hex', value: inner });
      } else {
        segments.push({ kind: 'code', value: inner });
      }
    } else if (/^#[0-9a-fA-F]{6}$/.test(token)) {
      segments.push({ kind: 'hex', value: token });
    } else {
      segments.push({ kind: 'text', value: token });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    segments.push({ kind: 'text', value: line.slice(lastIndex) });
  }
  return segments;
}
