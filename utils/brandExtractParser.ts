export interface ExtractedBrandKitData {
  name: string;
  domain?: string;
  logoUrl?: string;
  colors: string[];
  fonts: string[];
  brandVoice?: string;
  forbiddenWords: string[];
  forbiddenColors: string[];
  source: 'url' | 'pdf';
}

const KNOWN_STUDIO_FONTS = [
  'Inter',
  'Space Grotesk',
  'Outfit',
  'DM Sans',
  'Plus Jakarta Sans',
  'Playfair Display',
  'Montserrat',
  'Raleway',
  'Nunito',
  'Poppins',
  'Roboto',
  'Roboto Flex',
  'Lora',
  'Merriweather',
  'Oswald',
  'Syne',
  'Fraunces',
  'Cormorant Garamond',
  'Bebas Neue',
  'JetBrains Mono',
  'Bricolage Grotesque',
  'Manrope',
  'Work Sans',
  'Rubik',
  'Lexend',
  'Recursive',
  'Josefin Sans',
];

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  if (!host) {
    return true;
  }
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    return true;
  }
  if (/^(fe80:|fc[0-9a-f]{2}:|fd[0-9a-f]{2}:)/i.test(host)) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return true;
    }
  }
  return false;
}

export function isSafePublicBrandUrl(rawUrl: string): {
  safe: boolean;
  normalizedUrl?: string;
  domain?: string;
  reason?: string;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { safe: false, reason: 'Please enter a website URL.' };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { safe: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { safe: false, reason: 'Only http and https URLs are supported.' };
  }

  if (isPrivateOrBlockedHost(parsed.hostname) || !parsed.hostname.includes('.')) {
    return { safe: false, reason: 'Private, loopback, and local network hosts are blocked.' };
  }

  return {
    safe: true,
    normalizedUrl: parsed.toString(),
    domain: parsed.hostname.replace(/^www\./i, '').toLowerCase(),
  };
}

function normalizeHex(rawHex: string): string | null {
  const clean = rawHex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    const [r, g, b] = clean.split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return null;
}

function rgbToHexUpper(r: number, g: number, b: number): string {
  const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function parseColorMatchesWithContext(text: string): { allowed: string[]; forbidden: string[] } {
  const counts = new Map<string, number>();
  const forbiddenSet = new Set<string>();
  const forbidWindowRegex = /\b(forbidden|avoid|never\s+use|do\s+not\s+use|banned)\b[^.\n]{0,48}$/i;

  const hexRegex = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
  let m: RegExpExecArray | null;
  while ((m = hexRegex.exec(text)) !== null) {
    const hex = normalizeHex(m[0]);
    if (!hex) {
      continue;
    }
    const prefix = text.slice(Math.max(0, m.index - 64), m.index);
    if (forbidWindowRegex.test(prefix)) {
      forbiddenSet.add(hex);
    } else {
      counts.set(hex, (counts.get(hex) || 0) + 1);
    }
  }

  const rgbRegex = /rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/gi;
  while ((m = rgbRegex.exec(text)) !== null) {
    const hex = rgbToHexUpper(Number(m[1]), Number(m[2]), Number(m[3]));
    const prefix = text.slice(Math.max(0, m.index - 64), m.index);
    if (forbidWindowRegex.test(prefix)) {
      forbiddenSet.add(hex);
    } else {
      counts.set(hex, (counts.get(hex) || 0) + 1);
    }
  }

  const rankedAllowed = Array.from(counts.entries())
    .filter(([hex]) => !forbiddenSet.has(hex))
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex)
    .slice(0, 6);

  return {
    allowed: rankedAllowed,
    forbidden: Array.from(forbiddenSet).slice(0, 8),
  };
}

function extractFontsFromText(raw: string): string[] {
  const matches: Array<{ font: string; index: number }> = [];
  const lower = raw.toLowerCase();
  for (const font of KNOWN_STUDIO_FONTS) {
    const escaped = font.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`\\b${escaped}\\b`, 'i').exec(lower);
    if (m) {
      matches.push({ font, index: m.index });
    }
  }
  return matches
    .sort((a, b) => a.index - b.index)
    .map((m) => m.font)
    .slice(0, 4);
}

function extractForbiddenWordsFromText(raw: string): string[] {
  const results = new Set<string>();
  const clauseRegex =
    /(?:forbidden\s+words?|never\s+use|do\s+not\s+(?:use|say)|words?\s+to\s+avoid|banned\s+(?:words?|terms?)|avoid\s+saying)\s*[:-]\s*([^\n.;!?]{2,200})/gi;
  let m: RegExpExecArray | null;
  while ((m = clauseRegex.exec(raw)) !== null) {
    const chunk = m[1];
    chunk
      .split(/[,;/|]+/)
      .map((item) => item.replace(/['"`]/g, '').trim())
      .filter((item) => item.length >= 2 && item.length <= 40 && !/^#[0-9a-f]{3,6}$/i.test(item))
      .forEach((word) => results.add(word));
  }
  return Array.from(results).slice(0, 12);
}

function extractBrandVoiceFromText(raw: string): string | undefined {
  const explicitMatch = raw.match(
    /(?:brand\s+voice|tone\s+of\s+voice|writing\s+style|voice\s*&\s*tone)\s*[:-]\s*([^\n.;]{3,140})/i
  );
  if (explicitMatch && explicitMatch[1]) {
    return explicitMatch[1].trim();
  }
  return undefined;
}

export function parseBrandTokensFromText(
  text: string,
  fallbackName = 'Extracted Brand',
  extra?: { domain?: string; logoUrl?: string; source?: 'url' | 'pdf' }
): ExtractedBrandKitData {
  const cleanText = (text || '').trim();
  const { allowed, forbidden } = parseColorMatchesWithContext(cleanText);
  const fonts = extractFontsFromText(cleanText);
  const forbiddenWords = extractForbiddenWordsFromText(cleanText);
  const brandVoice = extractBrandVoiceFromText(cleanText);

  const nameMatch = cleanText.match(
    /(?:brand\s+name|brand\s+guidelines\s*(?:for|:))\s*[:-]?\s*([A-Z][A-Za-z0-9 &.-]{1,40})/i
  );
  const name = nameMatch?.[1]?.trim() || fallbackName;

  return {
    name,
    domain: extra?.domain,
    logoUrl: extra?.logoUrl,
    colors: allowed.length > 0 ? allowed : ['#0B0B0D', '#F8FAFC', '#7C3AED'],
    fonts: fonts.length > 0 ? fonts : ['Space Grotesk', 'Inter'],
    brandVoice,
    forbiddenWords,
    forbiddenColors: forbidden,
    source: extra?.source || 'pdf',
  };
}

function resolveMaybeRelativeUrl(candidate: string | undefined, baseUrl: string): string | undefined {
  if (!candidate) {
    return undefined;
  }
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.startsWith('data:image/svg+xml')) {
    return undefined;
  }
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return undefined;
  }
}

export function parseBrandTokensFromHtml(html: string, urlStr: string): ExtractedBrandKitData {
  let domain = '';
  try {
    domain = new URL(urlStr).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    domain = 'brand';
  }
  const domainLabel = domain.split('.')[0] || 'Brand';
  const fallbackName = domainLabel.charAt(0).toUpperCase() + domainLabel.slice(1);

  const ogSiteName =
    html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i)?.[1];
  const titleTag = html.match(/<title[^>]*>([^<]{1,120})<\/title>/i)?.[1];
  const cleanedTitle = titleTag ? titleTag.split(/\s+[|\-\u2013\u2014:]\s+/)[0].trim() : undefined;
  const name = (ogSiteName || cleanedTitle || fallbackName).trim().slice(0, 48);

  const metaIcon =
    html.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i)?.[1] ||
    html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1];
  const logoUrl = resolveMaybeRelativeUrl(metaIcon, urlStr) || `https://img.logo.dev/${domain}?size=256&format=png`;

  const themeColors: string[] = [];
  const themeColorMatch = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/i)?.[1];
  if (themeColorMatch) {
    const norm = normalizeHex(themeColorMatch);
    if (norm) {
      themeColors.push(norm);
    }
  }
  const cssVarRegex = /--[a-z0-9-]*(?:brand|primary|accent|bg|surface|theme)[a-z0-9-]*\s*:\s*(#[0-9a-f]{3,6})/gi;
  let cssVarMatch: RegExpExecArray | null;
  while ((cssVarMatch = cssVarRegex.exec(html)) !== null) {
    const norm = normalizeHex(cssVarMatch[1]);
    if (norm && !themeColors.includes(norm)) {
      themeColors.push(norm);
    }
  }

  const googleFonts: string[] = [];
  const gfRegex = /fonts\.googleapis\.com\/css2?\?([^"'>\s]+)/gi;
  let gfMatch: RegExpExecArray | null;
  while ((gfMatch = gfRegex.exec(html)) !== null) {
    const famRegex = /family=([^:&]+)/gi;
    let fm: RegExpExecArray | null;
    while ((fm = famRegex.exec(gfMatch[1])) !== null) {
      const famName = decodeURIComponent(fm[1]).replace(/\+/g, ' ').split(':')[0].trim();
      if (famName && !googleFonts.includes(famName)) {
        googleFonts.push(famName);
      }
    }
  }

  const metaDescription =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i)?.[1] ||
    '';

  const visibleText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const styleChunks = Array.from(html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi))
    .map((m) => m[1])
    .join('\n');
  const styleTokens = parseBrandTokensFromText(`${styleChunks}\n${metaDescription}\n${visibleText}`, name, {
    domain,
    logoUrl,
    source: 'url',
  });

  const mergedColors = Array.from(new Set([...themeColors, ...styleTokens.colors])).slice(0, 6);
  const mergedFonts = Array.from(new Set([...googleFonts, ...styleTokens.fonts])).slice(0, 4);

  return {
    name,
    domain,
    logoUrl,
    colors: mergedColors.length > 0 ? mergedColors : ['#0B0B0D', '#F8FAFC', '#7C3AED'],
    fonts: mergedFonts.length > 0 ? mergedFonts : ['Space Grotesk', 'Inter'],
    brandVoice: styleTokens.brandVoice || (metaDescription ? metaDescription.slice(0, 120) : undefined),
    forbiddenWords: styleTokens.forbiddenWords,
    forbiddenColors: styleTokens.forbiddenColors,
    source: 'url',
  };
}
