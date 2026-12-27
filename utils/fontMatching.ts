/**
 * Pure, zero-dependency font matching helper shared by SVG/IR compilation
 * and AI layer explosion without coupling pure parsers to AI service chunks.
 */

const STUDIO_FONT_MAP: ReadonlyArray<{ pattern: RegExp; font: string }> = [
  { pattern: /playfair|didot|bodoni|vogue|caslon|garamond/i, font: 'Playfair Display' },
  { pattern: /cormorant|editorial\s*serif|times/i, font: 'Cormorant Garamond' },
  { pattern: /lora|georgia|merriweather/i, font: 'Lora' },
  { pattern: /bebas|impact|anton|condensed|poster/i, font: 'Bebas Neue' },
  { pattern: /oswald|din|knockout/i, font: 'Oswald' },
  { pattern: /syne|extended|wide|streetwear|brutalist/i, font: 'Syne' },
  { pattern: /space\s*grotesk|grotesk|akzidenz|suisse/i, font: 'Space Grotesk' },
  { pattern: /montserrat|futura|gotham|avenir|proxima/i, font: 'Montserrat' },
  { pattern: /poppins|circular|geometric/i, font: 'Poppins' },
  { pattern: /dm\s*sans|helvetica|arial|sf\s*pro|neue/i, font: 'DM Sans' },
  { pattern: /roboto|open\s*sans|lato/i, font: 'Roboto' },
  { pattern: /mono|courier|jetbrains|fira\s*code/i, font: 'JetBrains Mono' },
];

// O(1) exact case-insensitive lookup cache alongside regex fallback table
const EXACT_STUDIO_FONT_BY_LOWER = new Map<string, string>(
  STUDIO_FONT_MAP.map((entry) => [entry.font.toLowerCase(), entry.font])
);

/**
 * Maps any detected font family string to a reliable Kreathief studio Google Font.
 */
export function matchBestStudioFont(rawFont?: string): string {
  if (!rawFont || !rawFont.trim()) {
    return 'Inter';
  }
  const trimmed = rawFont.trim().replace(/^["']|["']$/g, '');
  // An exact studio font name (e.g. "Cormorant Garamond" from a model's SVG) is kept as-is;
  // only fuzzy/foreign names go through the pattern table, which would otherwise remap it.
  const exact = EXACT_STUDIO_FONT_BY_LOWER.get(trimmed.toLowerCase());
  if (exact) {
    return exact;
  }
  for (let i = 0; i < STUDIO_FONT_MAP.length; i++) {
    const entry = STUDIO_FONT_MAP[i];
    if (entry.pattern.test(trimmed)) {
      return entry.font;
    }
  }
  return trimmed;
}
