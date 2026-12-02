import { BrandKit } from '../types';
import { getLogoUrl } from '../services/logoDevService';

interface SeedBrandEntry {
  id: string;
  name: string;
  domain: string;
  category: 'African Leaders' | 'Fortune 50' | 'Top Startups' | 'Streetwear & Luxury';
  colors: string[];
  fonts: [string, string];
}

const SEED_BRAND_ENTRIES: SeedBrandEntry[] = [
  // ── African Leaders ────────────────────────────────────────────────────────
  {
    id: 'brand-default-konga',
    name: 'Konga',
    domain: 'konga.com',
    category: 'African Leaders',
    colors: ['#ED017F', '#0B0D24', '#F472B6', '#FFFFFF', '#1E293B'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-paystack',
    name: 'Paystack',
    domain: 'paystack.com',
    category: 'African Leaders',
    colors: ['#00C3F7', '#011B33', '#3BB75E', '#F8FAFC', '#0BA4DB'],
    fonts: ['Plus Jakarta Sans', 'Inter'],
  },
  {
    id: 'brand-default-flutterwave',
    name: 'Flutterwave',
    domain: 'flutterwave.com',
    category: 'African Leaders',
    colors: ['#F5A623', '#0A0E27', '#00AB4E', '#FB4E20', '#FFFFFF'],
    fonts: ['Space Grotesk', 'DM Sans'],
  },
  {
    id: 'brand-default-gtbank',
    name: 'GTBank / GTCO',
    domain: 'gtbank.com',
    category: 'African Leaders',
    colors: ['#DD4F05', '#1A1A1A', '#FFFFFF', '#F5F5F5', '#8C2D04'],
    fonts: ['Montserrat', 'Inter'],
  },
  {
    id: 'brand-default-accessbank',
    name: 'Access Bank',
    domain: 'accessbankplc.com',
    category: 'African Leaders',
    colors: ['#FF6B00', '#0033A0', '#00A859', '#FFFFFF', '#0F172A'],
    fonts: ['Plus Jakarta Sans', 'Inter'],
  },
  {
    id: 'brand-default-moniepoint',
    name: 'Moniepoint',
    domain: 'moniepoint.com',
    category: 'African Leaders',
    colors: ['#0361F0', '#0B1A3C', '#00C2FF', '#F1F5F9', '#FFFFFF'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-kuda',
    name: 'Kuda Bank',
    domain: 'kuda.com',
    category: 'African Leaders',
    colors: ['#40196D', '#EFF1FF', '#48D38A', '#121212', '#FFFFFF'],
    fonts: ['Plus Jakarta Sans', 'Inter'],
  },
  {
    id: 'brand-default-mtn',
    name: 'MTN',
    domain: 'mtn.ng',
    category: 'African Leaders',
    colors: ['#FFCC00', '#000000', '#FFFFFF', '#00678F', '#1F2937'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-jumia',
    name: 'Jumia',
    domain: 'jumia.com.ng',
    category: 'African Leaders',
    colors: ['#F68B1E', '#282828', '#FFFFFF', '#F5F5F5', '#111827'],
    fonts: ['Montserrat', 'Roboto'],
  },
  {
    id: 'brand-default-piggyvest',
    name: 'PiggyVest',
    domain: 'piggyvest.com',
    category: 'African Leaders',
    colors: ['#0D60D8', '#0C1825', '#39C277', '#F2F7F8', '#FFFFFF'],
    fonts: ['Plus Jakarta Sans', 'DM Sans'],
  },
  {
    id: 'brand-default-chowdeck',
    name: 'Chowdeck',
    domain: 'chowdeck.com',
    category: 'African Leaders',
    colors: ['#0C513F', '#FFC501', '#FF88D1', '#FFFFFF', '#082F25'],
    fonts: ['Space Grotesk', 'Plus Jakarta Sans'],
  },
  {
    id: 'brand-default-airpeace',
    name: 'Air Peace',
    domain: 'flyairpeace.com',
    category: 'African Leaders',
    colors: ['#003399', '#E31837', '#FFFFFF', '#F8FAFC', '#0A192F'],
    fonts: ['Montserrat', 'Inter'],
  },

  // ── Fortune 50 ─────────────────────────────────────────────────────────────
  {
    id: 'brand-default-apple',
    name: 'Apple',
    domain: 'apple.com',
    category: 'Fortune 50',
    colors: ['#000000', '#F5F5F7', '#0071E3', '#1D1D1F', '#86868B'],
    fonts: ['Inter', 'Plus Jakarta Sans'],
  },
  {
    id: 'brand-default-microsoft',
    name: 'Microsoft',
    domain: 'microsoft.com',
    category: 'Fortune 50',
    colors: ['#00A4EF', '#F25022', '#7FBA00', '#FFB900', '#737373'],
    fonts: ['Inter', 'Open Sans'],
  },
  {
    id: 'brand-default-google',
    name: 'Google',
    domain: 'google.com',
    category: 'Fortune 50',
    colors: ['#4285F4', '#EA4335', '#FBBC05', '#34A853', '#202124'],
    fonts: ['Plus Jakarta Sans', 'Roboto'],
  },
  {
    id: 'brand-default-amazon',
    name: 'Amazon',
    domain: 'amazon.com',
    category: 'Fortune 50',
    colors: ['#FF9900', '#146EB4', '#232F3E', '#F2F2F2', '#000000'],
    fonts: ['Inter', 'Lato'],
  },
  {
    id: 'brand-default-nvidia',
    name: 'NVIDIA',
    domain: 'nvidia.com',
    category: 'Fortune 50',
    colors: ['#76B900', '#1A1A1A', '#FFFFFF', '#666666', '#000000'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-meta',
    name: 'Meta',
    domain: 'meta.com',
    category: 'Fortune 50',
    colors: ['#0668E1', '#0081FB', '#1C2B33', '#F0F2F5', '#FFFFFF'],
    fonts: ['Plus Jakarta Sans', 'Inter'],
  },
  {
    id: 'brand-default-tesla',
    name: 'Tesla',
    domain: 'tesla.com',
    category: 'Fortune 50',
    colors: ['#E82127', '#171A20', '#393C41', '#F4F4F4', '#FFFFFF'],
    fonts: ['Space Grotesk', 'Montserrat'],
  },
  {
    id: 'brand-default-walmart',
    name: 'Walmart',
    domain: 'walmart.com',
    category: 'Fortune 50',
    colors: ['#0071CE', '#FFC220', '#041E42', '#F2F8FD', '#FFFFFF'],
    fonts: ['Plus Jakarta Sans', 'Nunito'],
  },
  {
    id: 'brand-default-jpmorgan',
    name: 'JPMorgan Chase',
    domain: 'jpmorganchase.com',
    category: 'Fortune 50',
    colors: ['#117ACA', '#0B2D4D', '#54595F', '#F5F7FA', '#FFFFFF'],
    fonts: ['Playfair Display', 'Inter'],
  },
  {
    id: 'brand-default-visa',
    name: 'Visa',
    domain: 'visa.com',
    category: 'Fortune 50',
    colors: ['#1A1F71', '#F7B600', '#2E3192', '#F5F6FA', '#FFFFFF'],
    fonts: ['Montserrat', 'Open Sans'],
  },
  {
    id: 'brand-default-mastercard',
    name: 'Mastercard',
    domain: 'mastercard.com',
    category: 'Fortune 50',
    colors: ['#EB001B', '#F79E1B', '#FF5F00', '#191919', '#FFFFFF'],
    fonts: ['DM Sans', 'Inter'],
  },
  {
    id: 'brand-default-cocacola',
    name: 'Coca-Cola',
    domain: 'coca-cola.com',
    category: 'Fortune 50',
    colors: ['#F40009', '#1E1E1E', '#FFFFFF', '#F5F5F5', '#B50007'],
    fonts: ['Playfair Display', 'Montserrat'],
  },
  {
    id: 'brand-default-nike',
    name: 'Nike',
    domain: 'nike.com',
    category: 'Fortune 50',
    colors: ['#111111', '#FA5400', '#757575', '#F5F5F5', '#FFFFFF'],
    fonts: ['Oswald', 'Inter'],
  },
  {
    id: 'brand-default-netflix',
    name: 'Netflix',
    domain: 'netflix.com',
    category: 'Fortune 50',
    colors: ['#E50914', '#141414', '#000000', '#B3B3B3', '#FFFFFF'],
    fonts: ['Bebas Neue', 'Inter'],
  },
  {
    id: 'brand-default-disney',
    name: 'Disney',
    domain: 'disney.com',
    category: 'Fortune 50',
    colors: ['#113CCF', '#040714', '#F9F9F9', '#CACACA', '#0063E5'],
    fonts: ['Cinzel', 'Plus Jakarta Sans'],
  },
  {
    id: 'brand-default-samsung',
    name: 'Samsung',
    domain: 'samsung.com',
    category: 'Fortune 50',
    colors: ['#1428A0', '#000000', '#F7F7F7', '#555555', '#FFFFFF'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-target',
    name: 'Target',
    domain: 'target.com',
    category: 'Fortune 50',
    colors: ['#CC0000', '#333333', '#F7F7F7', '#FFFFFF', '#888888'],
    fonts: ['Plus Jakarta Sans', 'Inter'],
  },
  {
    id: 'brand-default-costco',
    name: 'Costco',
    domain: 'costco.com',
    category: 'Fortune 50',
    colors: ['#E31837', '#005DAA', '#FFFFFF', '#F4F4F4', '#222222'],
    fonts: ['Montserrat', 'Open Sans'],
  },
  {
    id: 'brand-default-homedepot',
    name: 'Home Depot',
    domain: 'homedepot.com',
    category: 'Fortune 50',
    colors: ['#F96302', '#222222', '#F5F5F5', '#FFFFFF', '#666666'],
    fonts: ['Oswald', 'Roboto'],
  },
  {
    id: 'brand-default-ibm',
    name: 'IBM',
    domain: 'ibm.com',
    category: 'Fortune 50',
    colors: ['#0F62FE', '#161616', '#F4F4F4', '#393939', '#FFFFFF'],
    fonts: ['IBM Plex Sans', 'IBM Plex Mono'],
  },

  // ── Top Startups & Tech Leaders ────────────────────────────────────────────
  {
    id: 'brand-default-openai',
    name: 'OpenAI',
    domain: 'openai.com',
    category: 'Top Startups',
    colors: ['#10A37F', '#000000', '#FFFFFF', '#F7F7F8', '#343541'],
    fonts: ['Inter', 'JetBrains Mono'],
  },
  {
    id: 'brand-default-anthropic',
    name: 'Anthropic',
    domain: 'anthropic.com',
    category: 'Top Startups',
    colors: ['#D97757', '#141413', '#FAF9F5', '#E8E6DC', '#B0AEA5'],
    fonts: ['Playfair Display', 'Inter'],
  },
  {
    id: 'brand-default-stripe',
    name: 'Stripe',
    domain: 'stripe.com',
    category: 'Top Startups',
    colors: ['#635BFF', '#0A2540', '#00D4B6', '#F6F9FC', '#FFFFFF'],
    fonts: ['Plus Jakarta Sans', 'Inter'],
  },
  {
    id: 'brand-default-linear',
    name: 'Linear',
    domain: 'linear.app',
    category: 'Top Startups',
    colors: ['#5E6AD2', '#08090A', '#F7F8F8', '#8A8F98', '#FFFFFF'],
    fonts: ['Inter', 'JetBrains Mono'],
  },
  {
    id: 'brand-default-vercel',
    name: 'Vercel',
    domain: 'vercel.com',
    category: 'Top Startups',
    colors: ['#000000', '#FFFFFF', '#0070F3', '#666666', '#FAFAFA'],
    fonts: ['Inter', 'JetBrains Mono'],
  },
  {
    id: 'brand-default-figma',
    name: 'Figma',
    domain: 'figma.com',
    category: 'Top Startups',
    colors: ['#F24E1E', '#A259FF', '#1ABCFE', '#0ACF83', '#2C2C2C'],
    fonts: ['Plus Jakarta Sans', 'Inter'],
  },
  {
    id: 'brand-default-notion',
    name: 'Notion',
    domain: 'notion.so',
    category: 'Top Startups',
    colors: ['#000000', '#FFFFFF', '#EB5757', '#F7F6F3', '#37352F'],
    fonts: ['Playfair Display', 'Inter'],
  },
  {
    id: 'brand-default-airbnb',
    name: 'Airbnb',
    domain: 'airbnb.com',
    category: 'Top Startups',
    colors: ['#FF5A5F', '#00A699', '#FC642D', '#484848', '#FFFFFF'],
    fonts: ['Plus Jakarta Sans', 'DM Sans'],
  },
  {
    id: 'brand-default-spotify',
    name: 'Spotify',
    domain: 'spotify.com',
    category: 'Top Startups',
    colors: ['#1DB954', '#191414', '#FFFFFF', '#B3B3B3', '#121212'],
    fonts: ['Montserrat', 'DM Sans'],
  },
  {
    id: 'brand-default-shopify',
    name: 'Shopify',
    domain: 'shopify.com',
    category: 'Top Startups',
    colors: ['#95BF47', '#008060', '#004C3F', '#F6F6F7', '#FFFFFF'],
    fonts: ['Inter', 'Plus Jakarta Sans'],
  },
  {
    id: 'brand-default-supabase',
    name: 'Supabase',
    domain: 'supabase.com',
    category: 'Top Startups',
    colors: ['#3ECF8E', '#1C1C1C', '#111827', '#EDEDED', '#FFFFFF'],
    fonts: ['Inter', 'JetBrains Mono'],
  },
  {
    id: 'brand-default-raycast',
    name: 'Raycast',
    domain: 'raycast.com',
    category: 'Top Startups',
    colors: ['#FF6363', '#101010', '#1C1C1C', '#FFFFFF', '#9B9B9B'],
    fonts: ['Inter', 'JetBrains Mono'],
  },
  {
    id: 'brand-default-discord',
    name: 'Discord',
    domain: 'discord.com',
    category: 'Top Startups',
    colors: ['#5865F2', '#57F287', '#FEE75C', '#23272A', '#FFFFFF'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-slack',
    name: 'Slack',
    domain: 'slack.com',
    category: 'Top Startups',
    colors: ['#4A154B', '#36C5F0', '#2EB67D', '#ECB22E', '#E01E5A'],
    fonts: ['Plus Jakarta Sans', 'Lato'],
  },
  {
    id: 'brand-default-ramp',
    name: 'Ramp',
    domain: 'ramp.com',
    category: 'Top Startups',
    colors: ['#E4F222', '#1A1A1A', '#F4F4F4', '#666666', '#FFFFFF'],
    fonts: ['Inter', 'DM Sans'],
  },
  {
    id: 'brand-default-perplexity',
    name: 'Perplexity',
    domain: 'perplexity.ai',
    category: 'Top Startups',
    colors: ['#20808D', '#191A1A', '#F3F3EE', '#FFFFFF', '#64748B'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-canva',
    name: 'Canva',
    domain: 'canva.com',
    category: 'Top Startups',
    colors: ['#00C4CC', '#7D2AE8', '#FF6F61', '#11171D', '#FFFFFF'],
    fonts: ['Plus Jakarta Sans', 'Open Sans'],
  },
  {
    id: 'brand-default-databricks',
    name: 'Databricks',
    domain: 'databricks.com',
    category: 'Top Startups',
    colors: ['#FF3621', '#1B3139', '#00A972', '#F9F7F4', '#FFFFFF'],
    fonts: ['DM Sans', 'Inter'],
  },
  {
    id: 'brand-default-coinbase',
    name: 'Coinbase',
    domain: 'coinbase.com',
    category: 'Top Startups',
    colors: ['#0052FF', '#0A0B0D', '#FFFFFF', '#F5F8FF', '#5B616E'],
    fonts: ['Inter', 'Plus Jakarta Sans'],
  },
  {
    id: 'brand-default-spacex',
    name: 'SpaceX',
    domain: 'spacex.com',
    category: 'Top Startups',
    colors: ['#005288', '#000000', '#A7A9AC', '#FFFFFF', '#141414'],
    fonts: ['Space Grotesk', 'Montserrat'],
  },

  // ── Streetwear & Luxury (Hypebeast Top 10) ─────────────────────────────────
  {
    id: 'brand-default-supreme',
    name: 'Supreme',
    domain: 'supremenewyork.com',
    category: 'Streetwear & Luxury',
    colors: ['#DA2727', '#FFFFFF', '#000000', '#F4F4F4', '#1F1F1F'],
    fonts: ['Montserrat', 'Inter'],
  },
  {
    id: 'brand-default-adidas',
    name: 'adidas',
    domain: 'adidas.com',
    category: 'Streetwear & Luxury',
    colors: ['#000000', '#FFFFFF', '#0051BA', '#767677', '#ECEFF1'],
    fonts: ['Space Grotesk', 'Inter'],
  },
  {
    id: 'brand-default-newbalance',
    name: 'New Balance',
    domain: 'newbalance.com',
    category: 'Streetwear & Luxury',
    colors: ['#CF0A2C', '#8C8E90', '#D8D6D0', '#1A1A1A', '#FFFFFF'],
    fonts: ['Oswald', 'Inter'],
  },
  {
    id: 'brand-default-louisvuitton',
    name: 'Louis Vuitton',
    domain: 'louisvuitton.com',
    category: 'Streetwear & Luxury',
    colors: ['#45322E', '#C49A6C', '#1A1412', '#F5EFE6', '#FFFFFF'],
    fonts: ['Playfair Display', 'Montserrat'],
  },
  {
    id: 'brand-default-balenciaga',
    name: 'Balenciaga',
    domain: 'balenciaga.com',
    category: 'Streetwear & Luxury',
    colors: ['#000000', '#FFFFFF', '#8E8E93', '#D1D1D6', '#FF3B30'],
    fonts: ['Oswald', 'Space Grotesk'],
  },
  {
    id: 'brand-default-fearofgod',
    name: 'Fear of God',
    domain: 'fearofgod.com',
    category: 'Streetwear & Luxury',
    colors: ['#181818', '#D6CFC7', '#A89F91', '#F2EFE9', '#4A4640'],
    fonts: ['Playfair Display', 'DM Sans'],
  },
  {
    id: 'brand-default-gucci',
    name: 'Gucci',
    domain: 'gucci.com',
    category: 'Streetwear & Luxury',
    colors: ['#006B3C', '#B31942', '#C5A059', '#111111', '#F8F5EE'],
    fonts: ['Playfair Display', 'Lora'],
  },
  {
    id: 'brand-default-palace',
    name: 'Palace',
    domain: 'palaceskateboards.com',
    category: 'Streetwear & Luxury',
    colors: ['#000000', '#FFFFFF', '#0047FF', '#C4F135', '#FF2E63'],
    fonts: ['Space Grotesk', 'Oswald'],
  },
  {
    id: 'brand-default-rolex',
    name: 'Rolex',
    domain: 'rolex.com',
    category: 'Streetwear & Luxury',
    colors: ['#006039', '#A37E2C', '#111111', '#E5E7EB', '#FFFFFF'],
    fonts: ['Playfair Display', 'Montserrat'],
  },
  {
    id: 'brand-default-offwhite',
    name: 'Off-White',
    domain: 'off---white.com',
    category: 'Streetwear & Luxury',
    colors: ['#000000', '#FFFFFF', '#FFE600', '#FF3B00', '#D4D4D8'],
    fonts: ['Space Grotesk', 'Inter'],
  },
];

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getContrastInk(hex: string): string {
  const clean = (hex || '#000000').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 155 ? '#0B0D14' : '#FFFFFF';
}

function getBrandMonogram(name: string): string {
  const tokens = name
    .replace(/[^a-zA-Z0-9\s/-]/g, '')
    .split(/[\s/-]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length >= 2) {
    return `${tokens[0][0]}${tokens[1][0]}`.toUpperCase();
  }
  const word = tokens[0] || 'KR';
  if (word.length === 1) {
    return word.toUpperCase();
  }
  const rest = word.slice(1);
  const consonant = rest.match(/[bcdfghjklmnpqrstvwxyz0-9]/i)?.[0] || rest[0];
  return `${word[0]}${consonant}`.toUpperCase();
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildWordmarkBadgeSvg(name: string, domain: string, colors: string[], fonts: string[]): string {
  const primary = colors[0] || '#111827';
  const secondary = colors[1] || '#0B0D14';
  const accent = colors[2] || colors[1] || '#FFFFFF';
  const ink = getContrastInk(primary);
  const badgeBg = secondary.toLowerCase() === primary.toLowerCase() ? ink : secondary;
  const badgeInk = getContrastInk(badgeBg);
  const fontMain = escapeXml(fonts[0] || 'Inter');
  const monogram = escapeXml(getBrandMonogram(name));
  const titleText = escapeXml(name.toUpperCase());
  const subText = escapeXml((domain || 'OFFICIAL BRAND').toUpperCase());
  const titleSize = titleText.length > 14 ? 26 : titleText.length > 10 ? 32 : 38;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180" width="600" height="180">
  <rect width="600" height="180" rx="28" fill="${escapeXml(primary)}"/>
  <rect x="0" y="164" width="600" height="16" fill="${escapeXml(accent)}" opacity="0.9"/>
  <rect x="28" y="34" width="112" height="112" rx="24" fill="${escapeXml(badgeBg)}"/>
  <text x="84" y="105" text-anchor="middle" font-family="${fontMain}, system-ui, sans-serif" font-weight="800" font-size="44" letter-spacing="2" fill="${escapeXml(badgeInk)}">${monogram}</text>
  <text x="166" y="88" font-family="${fontMain}, system-ui, sans-serif" font-weight="800" font-size="${titleSize}" letter-spacing="2" fill="${escapeXml(ink)}">${titleText}</text>
  <text x="166" y="124" font-family="${fontMain}, system-ui, sans-serif" font-weight="600" font-size="14" letter-spacing="3.5" fill="${escapeXml(ink)}" opacity="0.78">${subText}</text>
</svg>`;
  return svgToDataUri(svg);
}

function buildMonogramCrestSvg(name: string, colors: string[], fonts: string[]): string {
  const c0 = colors[0] || '#635BFF';
  const c1 = colors[1] || '#0F1117';
  const c2 = colors[2] || '#FFFFFF';
  const bg = getContrastInk(c1) === '#FFFFFF' ? c1 : '#0F1117';
  const ring = c0.toLowerCase() === bg.toLowerCase() ? c2 : c0;
  const ink = getContrastInk(bg);
  const fontMain = escapeXml(fonts[0] || 'Inter');
  const monogram = escapeXml(getBrandMonogram(name));
  const label = escapeXml(name.toUpperCase().slice(0, 18));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <rect width="400" height="400" rx="88" fill="${escapeXml(bg)}"/>
  <rect x="18" y="18" width="364" height="364" rx="74" fill="none" stroke="${escapeXml(ring)}" stroke-width="8"/>
  <rect x="34" y="34" width="332" height="332" rx="60" fill="none" stroke="${escapeXml(c2)}" stroke-width="2" opacity="0.45"/>
  <text x="200" y="218" text-anchor="middle" font-family="${fontMain}, system-ui, sans-serif" font-weight="900" font-size="124" letter-spacing="6" fill="${escapeXml(ink)}">${monogram}</text>
  <text x="200" y="294" text-anchor="middle" font-family="${fontMain}, system-ui, sans-serif" font-weight="700" font-size="18" letter-spacing="5" fill="${escapeXml(ring)}">${label}</text>
  <circle cx="176" cy="330" r="6" fill="${escapeXml(c0)}"/>
  <circle cx="200" cy="330" r="6" fill="${escapeXml(c2)}"/>
  <circle cx="224" cy="330" r="6" fill="${escapeXml(colors[3] || c0)}"/>
</svg>`;
  return svgToDataUri(svg);
}

function buildPaletteRibbonSvg(name: string, domain: string, colors: string[], fonts: string[]): string {
  const palette = [
    colors[0] || '#111827',
    colors[1] || '#374151',
    colors[2] || '#6B7280',
    colors[3] || '#D1D5DB',
    colors[4] || '#F9FAFB',
  ];
  const fontHeading = fonts[0] || 'Inter';
  const fontBody = fonts[1] || fontHeading;
  const footerText = escapeXml(`${fontHeading} / ${fontBody}${domain ? `  |  ${domain}` : ''}`);
  const titleText = escapeXml(name.toUpperCase());

  const swatchBlocks = palette
    .map((hex, idx) => `<rect x="${idx * 128}" y="0" width="128" height="84" fill="${escapeXml(hex)}"/>`)
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 180" width="640" height="180">
  <rect width="640" height="180" rx="20" fill="#0E1016"/>
  <clipPath id="topClip"><rect width="640" height="84" rx="20"/></clipPath>
  <g clip-path="url(#topClip)">${swatchBlocks}</g>
  <rect x="0" y="64" width="640" height="20" fill="#0E1016" opacity="0.08"/>
  <text x="28" y="128" font-family="${escapeXml(fontHeading)}, system-ui, sans-serif" font-weight="800" font-size="24" letter-spacing="1.5" fill="#FFFFFF">${titleText}</text>
  <text x="28" y="154" font-family="${escapeXml(fontBody)}, system-ui, sans-serif" font-weight="500" font-size="13" letter-spacing="0.8" fill="#9CA3AF">${footerText}</text>
</svg>`;
  return svgToDataUri(svg);
}

export function buildCompanyBrandAssets(params: {
  name: string;
  domain?: string;
  colors: string[];
  fonts: string[];
  primaryLogo?: string;
}): string[] {
  const { name, domain = '', colors, fonts, primaryLogo } = params;
  const wordmarkBanner = buildWordmarkBadgeSvg(name, domain, colors, fonts);
  const monogramCrest = buildMonogramCrestSvg(name, colors, fonts);
  const paletteRibbon = buildPaletteRibbonSvg(name, domain, colors, fonts);
  const logoAsset = primaryLogo || (domain ? getLogoUrl(domain, { size: 512, format: 'png' }) : monogramCrest);

  if (!primaryLogo && !domain) {
    const monoCrest = buildMonogramCrestSvg(
      name,
      [colors[1] || '#111827', colors[0] || '#FFFFFF', colors[2] || '#6B7280'],
      fonts
    );
    return [monoCrest, wordmarkBanner, monogramCrest, paletteRibbon];
  }

  return [logoAsset, wordmarkBanner, monogramCrest, paletteRibbon];
}

export const DEFAULT_BRAND_KITS: BrandKit[] = SEED_BRAND_ENTRIES.map((entry) => {
  const primaryUrl = getLogoUrl(entry.domain, { size: 512, format: 'png' });
  const assets = buildCompanyBrandAssets({
    name: entry.name,
    domain: entry.domain,
    colors: entry.colors,
    fonts: entry.fonts,
    primaryLogo: primaryUrl,
  });
  return {
    id: entry.id,
    name: entry.name,
    domain: entry.domain,
    category: entry.category,
    colors: entry.colors,
    fonts: entry.fonts,
    logos: assets,
    primaryLogo: assets[0],
    secondaryLogo: assets[1],
    isDefault: true,
  };
});

export function mergeDefaultBrandKits(userKits?: BrandKit[]): BrandKit[] {
  const existing = Array.isArray(userKits) ? userKits : [];
  const defaultMap = new Map(DEFAULT_BRAND_KITS.map((k) => [k.id, k]));

  const upgradedExisting = existing.map((k) => {
    const def = defaultMap.get(k.id);
    if (def && (!k.logos || k.logos.length < 4)) {
      return {
        ...k,
        logos: def.logos,
        primaryLogo: def.primaryLogo,
        secondaryLogo: def.secondaryLogo,
      };
    }
    return k;
  });

  const existingIds = new Set(upgradedExisting.map((k) => k.id));
  const defaultsToAdd = DEFAULT_BRAND_KITS.filter((k) => !existingIds.has(k.id));
  return [...upgradedExisting, ...defaultsToAdd];
}
