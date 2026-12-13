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
    description: 'Search 440+ pre-rendered Nano Banana 3 transparent 3D cutouts and place on canvas',
    prompt:
      'Search the Studio NB3 3D cutout library for a matching 3D prop and place it cleanly into the composition: ',
    badge: 'NB3 3D',
  },
  {
    command: '/holiday',
    label: 'Decorate Christmas & NYE 2027',
    description: 'Add luxury Nano Banana 3 Christmas ornaments, gifts, or 2027 champagne cutouts',
    prompt:
      'Decorate this layout with matching Nano Banana 3 Christmas and New Year 2027 transparent 3D cutouts without covering the headline.',
    badge: 'NB3 3D',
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
    badge: 'NB3',
  },
  {
    command: '/upscale',
    label: '4K Print Upsample (NB3)',
    description: 'Upsample the selected image to sharp 4K resolution for commercial print',
    prompt: 'Upsample the selected image layer to sharp 4K print resolution using Nano Banana 3.',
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
  return STUDIO_SLASH_COMMANDS.filter(
    (cmd) =>
      cmd.command.startsWith(query) ||
      cmd.label.toLowerCase().includes(query.slice(1)) ||
      cmd.description.toLowerCase().includes(query.slice(1))
  );
}

const DOMAIN_ENHANCEMENTS: Array<{ pattern: RegExp; recipe: string }> = [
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
  return `${base}${styleClause} — ${craftClause}, keeping every layer cleanly editable.`;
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
