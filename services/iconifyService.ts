import { log } from '../utils/log';

export interface IconifyAsset {
  id: string;
  name: string;
  prefix: string;
  svgData: string;
}

const MULTI_COLOR_PREFIXES = new Set([
  'fluent-color',
  'flat-color-icons',
  'circle-flags',
  'flag',
  'logos',
  'noto',
  'twemoji',
  'openmoji',
  'vscode-icons',
  'skill-icons',
]);

const inlineSvgCache = new Map<string, string>();

export function isMultiColorIconifyPrefix(prefix: string): boolean {
  return MULTI_COLOR_PREFIXES.has(prefix.toLowerCase());
}

/**
 * Fetches an Iconify icon as a self-contained inline SVG data URI
 * so inserted canvas layers export reliably offline (PNG, PDF, SVG, PSD).
 */
export async function fetchIconifyInlineDataUrl(prefix: string, iconName: string, color?: string): Promise<string> {
  const useColor = color && !isMultiColorIconifyPrefix(prefix) ? color : undefined;
  const cacheKey = `${prefix}:${iconName}:${useColor || 'native'}`;
  const cached = inlineSvgCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const query = useColor ? `?color=${encodeURIComponent(useColor)}` : '';
  const directUrl = `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(iconName)}.svg${query}`;

  try {
    const res = await fetch(directUrl);
    if (!res.ok) {
      return directUrl;
    }
    const svgText = await res.text();
    if (!svgText.includes('<svg')) {
      return directUrl;
    }
    const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText.trim())}`;
    inlineSvgCache.set(cacheKey, dataUri);
    return dataUri;
  } catch (error) {
    log.warn('[IconifyService] Inline SVG fetch fallback to remote URL', error);
    return directUrl;
  }
}

/**
 * Resolves a semantic, palette-matched Iconify vector URL for AI-generated layouts.
 */
export function resolveContextualIconUrl(prompt: string, archetype: string, accentHex = '#facc15'): string {
  const lower = prompt.toLowerCase();
  let prefix = 'lucide';
  let name = 'sparkles';

  if (/\b(christmas|xmas|holiday|snow|winter|santa)\b/.test(lower)) {
    prefix = 'lucide';
    name = 'snowflake';
  } else if (/\b(nigeria|lagos|abuja|naira|danfo|naija)\b/.test(lower)) {
    prefix = 'circle-flags';
    name = 'ng';
  } else if (/\b(ghana|accra)\b/.test(lower)) {
    prefix = 'circle-flags';
    name = 'gh';
  } else if (/\b(whatsapp)\b/.test(lower)) {
    prefix = 'logos';
    name = 'whatsapp-icon';
  } else if (/\b(real estate|apartment|villa|house|home|property|lekki)\b/.test(lower) || archetype === 'realEstate') {
    prefix = 'lucide';
    name = 'building-2';
  } else if (/\b(church|worship|carol|service|gospel|ministry)\b/.test(lower)) {
    prefix = 'lucide';
    name = 'flame';
  } else if (/\b(fintech|bank|finance|ipo|payment|card|crypto|money)\b/.test(lower)) {
    prefix = 'lucide';
    name = 'shield-check';
  } else if (
    /\b(food|burger|shawarma|grill|restaurant|cafe|coffee|noodles|kitchen)\b/.test(lower) ||
    archetype === 'food'
  ) {
    prefix = 'lucide';
    name = 'utensils';
  } else if (/\b(concert|festival|party|gala|club|dj|music|afrobeats)\b/.test(lower) || archetype === 'event') {
    prefix = 'lucide';
    name = 'music';
  } else if (/\b(gym|fitness|workout|sport|run|sneaker)\b/.test(lower) || archetype === 'fitness') {
    prefix = 'lucide';
    name = 'dumbbell';
  } else if (/\b(sale|discount|off|promo|offer|voucher|deal)\b/.test(lower) || archetype === 'ecommerce') {
    prefix = 'lucide';
    name = 'tag';
  } else if (/\b(travel|flight|maldives|hotel|vacation|tour)\b/.test(lower)) {
    prefix = 'lucide';
    name = 'plane';
  } else if (archetype === 'saas') {
    prefix = 'lucide';
    name = 'zap';
  } else if (archetype === 'luxury') {
    prefix = 'lucide';
    name = 'crown';
  } else if (archetype === 'education') {
    prefix = 'lucide';
    name = 'graduation-cap';
  }

  const query = isMultiColorIconifyPrefix(prefix) ? '' : `?color=${encodeURIComponent(accentHex)}`;
  return `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg${query}`;
}

/**
 * Searches the Iconify open source API for icons (300,000+ SVGs across 200+ sets)
 */
export async function searchIcons(query: string, limit = 20): Promise<IconifyAsset[]> {
  if (!query) {
    return [];
  }

  try {
    const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=${limit}`);

    if (!res.ok) {
      throw new Error(`Iconify search failed: ${res.status}`);
    }

    const data = await res.json();
    if (!data.icons || data.icons.length === 0) {
      return [];
    }

    const svgPromises = data.icons.map(async (iconName: string) => {
      const [prefix, name] = iconName.split(':');
      try {
        const svgRes = await fetch(`https://api.iconify.design/${prefix}/${name}.svg`);
        if (!svgRes.ok) {
          return null;
        }

        const svgText = await svgRes.text();
        return {
          id: `iconify-${iconName}`,
          name,
          prefix,
          svgData: svgText,
        };
      } catch {
        return null;
      }
    });

    const results = await Promise.all(svgPromises);
    return results.filter(Boolean) as IconifyAsset[];
  } catch (error) {
    log.error('[IconifyService] Error searching icons', error);
    return [];
  }
}
