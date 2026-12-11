import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'images', 'studio-2026');

function loadFalKey() {
  if (process.env.FAL_KEY && process.env.FAL_KEY.trim()) {
    return process.env.FAL_KEY.trim();
  }
  for (const name of ['.env.local', '.env']) {
    const p = path.join(ROOT_DIR, name);
    if (!fs.existsSync(p)) {
      continue;
    }
    const text = fs.readFileSync(p, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*FAL_KEY\s*=\s*(.+?)\s*$/);
      if (m) {
        return m[1].replace(/^['"]|['"]$/g, '').trim();
      }
    }
  }
  return '';
}

async function callFal(endpoint, body, falKey, timeoutMs = 120000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${falKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 220)}`);
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

const STYLE_SUFFIX =
  'isolated single centered 3D studio product render on pure solid flat #FFFFFF white background, crisp studio rim lighting, clean silhouette, no text, no watermark, no shadow cast on floor, ultra sharp Octane render aesthetic';

const ASSETS = [
  // Christmas Luxury 3D (12)
  {
    id: 'nb3-xmas-crystal-bauble',
    prompt: `Luxury faceted ruby crimson glass Christmas bauble ornament with brushed 24k gold filigree cap and specular reflections, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-velvet-gift',
    prompt: `Luxury deep emerald velvet square Christmas gift box tied with a sculpted metallic gold satin ribbon bow, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-snow-globe',
    prompt: `Translucent crystal glass Christmas snow globe on matte obsidian and gold base with miniature snow-dusted pine trees inside, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-gold-star',
    prompt: `Sculpted 3D brushed 24k gold faceted eight-point Christmas tree topper star with subtle crystalline glow, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-candy-cane',
    prompt: `Glossy blown-glass crimson red and pearl white swirled Christmas candy cane tied with a tiny gold silk bow, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-pine-wreath',
    prompt: `Lush frosted winter pine Christmas wreath decorated with a scarlet velvet bow and metallic gold berries, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-gingerbread',
    prompt: `Tactile sculpted ceramic and clay miniature Christmas gingerbread house with glossy pearl white icing roof, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-sleigh-bell',
    prompt: `Polished antique gold 3D Christmas sleigh bell with emerald holly leaves and ruby berries at the top, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-santa-hat',
    prompt: `Plush deep crimson velvet 3D Santa hat with thick fluffy cream shearling fur trim and pom-pom, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-champagne-flutes',
    prompt: `Pair of clinking faceted crystal champagne flutes filled with sparkling golden champagne and rising bubbles, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-neon-tree',
    prompt: `Modern translucent emerald dichroic glass sculpted spiral Christmas tree with miniature gold spheres, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-xmas-stocking',
    prompt: `Cozy tactile 3D cream cable-knit and ruby velvet Christmas stocking with gold embroidered cuff, ${STYLE_SUFFIX}`,
  },

  // Crypto & Web3 3D (12)
  {
    id: 'nb3-crypto-btc-coin',
    prompt: `Sculpted 24k liquid gold 3D Bitcoin medallion coin tilted slightly with micro-engraved metallic circuit bevels, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-eth-prism',
    prompt: `Dichroic iridescent crystal glass Ethereum octahedron diamond prism refracting cyan and violet light, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-sol-ribbon',
    prompt: `Three floating translucent liquid-glass diagonal gradient bars transitioning from neon mint teal to electric violet, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-cold-wallet',
    prompt: `Sleek matte obsidian anodized titanium hardware cryptocurrency cold wallet USB device with glowing cyan status ring, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-vault-lock',
    prompt: `Futuristic matte black carbon and brushed 24k gold 3D cryptographic padlock with glowing emerald keyhole, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-candlesticks',
    prompt: `Floating 3D translucent emerald green and ruby glass crypto trading candlestick chart bars ascending diagonally, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-rocket',
    prompt: `Sleek liquid silver chrome and electric cyan 3D space rocket launching upward with subtle frosted glass fins, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-nft-cube',
    prompt: `Isometric frosted holographic glass blockchain cube enclosing a glowing iridescent crystal core, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-defi-orb',
    prompt: `Interlocking translucent aqua glass DeFi liquidity spheres orbiting a brushed chrome ring, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-shield',
    prompt: `Faceted sapphire glass and brushed titanium 3D Web3 security shield emblem with subtle cyan edge glow, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-key',
    prompt: `Sculpted geometric 24k gold and obsidian glass 3D cryptographic private key icon, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-crypto-bull',
    prompt: `Modern geometric faceted metallic emerald and liquid gold 3D charging bull sculpture for financial markets, ${STYLE_SUFFIX}`,
  },

  // Fintech & Banking 3D (12)
  {
    id: 'nb3-fintech-black-card',
    prompt: `Floating matte obsidian brushed titanium metal credit card tilted at isometric angle with reflective gold EMV chip, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-glass-card',
    prompt: `Frosted translucent liquid glass virtual fintech debit card with iridescent holo edge refraction and metallic chip, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-nfc-tap',
    prompt: `Sculpted translucent sapphire glass 3D contactless NFC payment wave symbol with chrome rim highlights, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-gold-bars',
    prompt: `Three neatly stacked 24k brushed solid gold bullion reserve bars with crisp chamfered studio reflections, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-growth-chart',
    prompt: `Four ascending translucent emerald crystal glass 3D bar chart columns with a sleek metallic gold upward arrow, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-piggy-bank',
    prompt: `Minimalist modern glossy pearl ceramic piggy bank with a gleaming 24k gold coin hovering above its slot, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-pos-terminal',
    prompt: `Sleek modern matte black and frosted glass wireless contactless payment POS terminal with glowing green checkmark screen, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-bank-vault',
    prompt: `Precision machined brushed steel and 24k gold circular bank vault door with spoked locking wheel, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-coin-stack',
    prompt: `Neat floating stack of reflective 24k gold and brushed platinum currency coins at isometric angle, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-biometric-cube',
    prompt: `Frosted sapphire glass 3D security badge with glowing white concentric fingerprint lines inside, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-invoice-doc',
    prompt: `Translucent frosted glass 3D digital receipt card paired with a glossy emerald green verified checkmark sphere, ${STYLE_SUFFIX}`,
  },
  {
    id: 'nb3-fintech-global-wire',
    prompt: `Translucent sapphire crystal 3D globe encircled by two sweeping 24k gold orbital payment rings, ${STYLE_SUFFIX}`,
  },
];

async function generateOne(item, falKey) {
  const outPath = path.join(OUT_DIR, `${item.id}.webp`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 4000) {
    console.log(`[skip] ${item.id}.webp already exists`);
    return { id: item.id, status: 'cached' };
  }

  // 1. Generate studio render via Nano Banana 3 (with nano-banana-2 fallback if needed)
  let rawUrl = null;
  for (const endpoint of ['https://fal.run/google/nano-banana-3', 'https://fal.run/fal-ai/nano-banana-2']) {
    try {
      const gen = await callFal(
        endpoint,
        {
          prompt: item.prompt,
          aspect_ratio: '1:1',
          num_images: 1,
          output_format: 'png',
        },
        falKey
      );
      rawUrl = gen?.images?.[0]?.url || gen?.image?.url || null;
      if (rawUrl) {
        break;
      }
    } catch (err) {
      console.warn(`[warn] ${item.id} on ${endpoint}: ${err.message}`);
    }
  }

  if (!rawUrl) {
    throw new Error(`Generation failed for ${item.id}`);
  }

  // 2. Remove background via Bria RMBG 2.0 for crisp lossless-alpha cutout
  let cutoutUrl = rawUrl;
  try {
    const rmbg = await callFal(
      'https://fal.run/fal-ai/bria/background/remove',
      { image_url: rawUrl },
      falKey
    );
    cutoutUrl = rmbg?.image?.url || rmbg?.images?.[0]?.url || rawUrl;
  } catch (err) {
    console.warn(`[warn] RMBG fallback for ${item.id}: ${err.message}`);
  }

  // 3. Download and save trimmed 512x512 transparent WebP
  const resp = await fetch(cutoutUrl);
  if (!resp.ok) {
    throw new Error(`Download failed (${resp.status}) for ${item.id}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  await sharp(buf)
    .trim({ threshold: 10 })
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 86, alphaQuality: 95 })
    .toFile(outPath);

  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`[ok] ${item.id}.webp (${kb} KB)`);
  return { id: item.id, status: 'generated' };
}

async function main() {
  const falKey = loadFalKey();
  if (!falKey) {
    console.error('Missing FAL_KEY in environment or .env.local');
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const concurrency = 4;
  let index = 0;
  const results = [];
  const failures = [];

  async function worker() {
    while (index < ASSETS.length) {
      const current = ASSETS[index++];
      try {
        results.push(await generateOne(current, falKey));
      } catch (err) {
        console.error(`[fail] ${current.id}: ${err.message}`);
        failures.push({ id: current.id, error: err.message });
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  console.log(`\nDone! Generated/cached: ${results.length}/${ASSETS.length}, Failures: ${failures.length}`);
  if (failures.length > 0) {
    console.error('Failed items:', failures);
    process.exit(1);
  }
}

main();
