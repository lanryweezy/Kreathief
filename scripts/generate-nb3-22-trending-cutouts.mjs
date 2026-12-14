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

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callFal(endpoint, body, falKey, timeoutMs = 120000) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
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
        const err = new Error(`HTTP ${res.status}: ${text.slice(0, 220)}`);
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          lastError = err;
          await sleep(2500);
          continue;
        }
        throw err;
      }
      return JSON.parse(text);
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await sleep(2000);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error('FAL request failed');
}

const STUDIO_3D_SUFFIX =
  'isolated single centered 3D studio product render on pure solid flat #FFFFFF white background, crisp studio rim lighting, clean silhouette, no text, no logos, no watermark, no shadow cast on floor, ultra sharp Octane render aesthetic';

const EDITORIAL_PHOTO_SUFFIX =
  'isolated single centered hyper-realistic commercial studio product photograph on pure solid flat #FFFFFF white background, crisp softbox lighting, clean silhouette, no text, no labels, no watermark, no floor shadow, 8k macro photography';

const ASSETS = [
  // 1. AI & Spatial Tech (2)
  {
    id: 'nb3-27-ai-smart-glasses',
    prompt: `Sleek matte obsidian and bead-blasted titanium futuristic AI smart camera glasses at a crisp 3/4 floating angle with subtle iridescent cyan optical lens reflections, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-ai-humanoid-bust',
    prompt: `Sculpted matte pearl-ceramic and liquid silver chrome minimalist futuristic humanoid AI bust with a sleek glowing emerald optical visor band, ${STUDIO_3D_SUFFIX}`,
  },
  // 2. Fintech & Banking (2)
  {
    id: 'nb3-27-fintech-biometric-ring',
    prompt: `Luxury brushed obsidian titanium and 24k gold contactless NFC smart payment ring floating at an editorial 3/4 studio angle with crisp metallic specular edge highlights, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-fintech-currency-orb',
    prompt: `Translucent deep sapphire crystal glass global FX transfer sphere encircled by two sleek floating 24k gold orbital exchange rings, ${STUDIO_3D_SUFFIX}`,
  },
  // 3. Crypto & Web3 (2)
  {
    id: 'nb3-27-crypto-cold-wallet',
    prompt: `Precision machined anodized titanium hardware cryptocurrency cold-storage wallet slab at a floating 3/4 hero angle with a subtle glowing neon emerald edge indicator bar, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-crypto-staking-prism',
    prompt: `Floating faceted obsidian and 24k gold geometric diamond staking crystal prism refracting electric cyan and violet studio rim light, ${STUDIO_3D_SUFFIX}`,
  },
  // 4. Streetwear Archive (2)
  {
    id: 'nb3-27-street-gorpcore-pack',
    prompt: `High-fashion matte charcoal technical ripstop nylon gorpcore tactical sling chest bag with brushed silver aluminum carabiner clips and matte waterproof zippers, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-27-street-chrome-shades',
    prompt: `Sculptural wraparound liquid-silver metallic Y2K designer archive sunglasses with iridescent violet mirrored shield lens at a 3/4 floating angle, ${STUDIO_3D_SUFFIX}`,
  },
  // 5. Beauty & Skincare (2)
  {
    id: 'nb3-27-beauty-serum-dropper',
    prompt: `Minimalist frosted amber glass luxury botanical skincare serum dropper bottle with brushed satin gold collar and glass pipette cap, blank unlabelled bottle, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-27-beauty-sculpt-perfume',
    prompt: `Architectural smoked obsidian crystal glass niche luxury eau de parfum bottle with a heavy chamfered brushed champagne-gold geometric cap, blank unlabelled flacon, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  // 6. Food, Cafe & Matcha (2)
  {
    id: 'nb3-27-food-iced-matcha',
    prompt: `Hyper-realistic layered ceremonial iced green matcha latte in a clear fluted crystal tumbler glass with creamy white oat milk marble swirl and glistening crystal ice cubes, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-27-food-croissant-cube',
    prompt: `Artisanal golden-brown flaky laminated French cube croissant piped with vibrant emerald pistachio cream glaze and topped with crushed roasted pistachio pieces, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  // 7. Creator, Podcast & Gaming (2)
  {
    id: 'nb3-27-creator-podcast-mic',
    prompt: `Studio matte-black and brushed antique-brass broadcast condenser podcast microphone suspended in a precision metallic shock mount at a dynamic 3/4 angle, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-creator-handheld-console',
    prompt: `Futuristic translucent smoked polycarbonate and electric volt-lime ergonomic portable handheld gaming console floating at a sleek 3/4 commercial angle with glowing cyan thumbstick rings, ${STUDIO_3D_SUFFIX}`,
  },
  // 8. Afrobeats, Music & Nightlife (2)
  {
    id: 'nb3-27-music-talking-drum',
    prompt: `Luxury sculptural 3D African hourglass talking drum crafted from polished dark ebony wood, brushed 24k gold braided tension cords, and ivory leather drumheads with warm studio rim lighting, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-music-disco-headphones',
    prompt: `Iridescent liquid-gold and matte obsidian studio DJ over-ear monitor headphones floating at an iconic 3/4 hero angle with subtle prismatic studio highlights, ${STUDIO_3D_SUFFIX}`,
  },
  // 9. E-Commerce & Packaging (2)
  {
    id: 'nb3-27-shop-unboxing-mailer',
    prompt: `Open minimalist matte-alabaster luxury rigid magnetic unboxing gift box at a 3/4 isometric floating angle lined inside with softly crinkled metallic champagne-gold tissue paper, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-shop-vip-tag',
    prompt: `Brushed titanium and electric cobalt anodized metallic rounded-rectangle VIP fashion hangtag suspended from a sleek polished silver ball-chain loop, blank unlabelled surface, ${STUDIO_3D_SUFFIX}`,
  },
  // 10. Real Estate & Clean Energy (2)
  {
    id: 'nb3-27-prop-solar-tile',
    prompt: `Isometric architectural matte-obsidian monocrystalline solar energy roof panel module with precision silver micro-grid traces and warm golden specular rim light, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-prop-ev-charger',
    prompt: `Minimalist architectural matte pearl-white and brushed aluminum smart home electric vehicle wallbox charger with a sleek glowing emerald LED arc indicator, ${STUDIO_3D_SUFFIX}`,
  },
  // 11. Y2K Chrome & 2027 Trends (2)
  {
    id: 'nb3-27-y2k-liquid-heart',
    prompt: `Sculptural molten liquid-mercury chrome inflated geometric heart object floating in mid-air with vivid electric cobalt and sunset rose studio environment reflections, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-27-y2k-kinetic-ribbon',
    prompt: `Looping glossy iridescent pearl-glass and liquid chrome sculptural 3D kinetic infinity ribbon twist with razor-sharp specular highlights, ${STUDIO_3D_SUFFIX}`,
  },
];

async function generateOne(item, falKey) {
  const outPath = path.join(OUT_DIR, `${item.id}.webp`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 4000) {
    console.log(`[skip] ${item.id}.webp already exists`);
    return { id: item.id, status: 'cached' };
  }

  const endpoints = [
    'https://fal.run/fal-ai/nano-banana-3',
    'https://fal.run/google/nano-banana-3',
    'https://fal.run/fal-ai/flux-pro/v1.1',
  ];

  let rawUrl = null;
  for (const endpoint of endpoints) {
    try {
      const payload = endpoint.includes('nano-banana')
        ? { prompt: item.prompt, aspect_ratio: '1:1', num_images: 1, output_format: 'png' }
        : { prompt: item.prompt, image_size: 'square_hd', num_images: 1 };
      const gen = await callFal(endpoint, payload, falKey);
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

  let cutoutUrl = rawUrl;
  try {
    const rmbg = await callFal('https://fal.run/fal-ai/bria/background/remove', { image_url: rawUrl }, falKey);
    cutoutUrl = rmbg?.image?.url || rmbg?.images?.[0]?.url || rawUrl;
  } catch (err) {
    console.warn(`[warn] RMBG fallback for ${item.id}: ${err.message}`);
  }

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

  const concurrency = 6;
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
    console.error('Failures:', JSON.stringify(failures, null, 2));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
