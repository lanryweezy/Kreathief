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
  for (let attempt = 0; attempt < 2; attempt++) {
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

const Y2K_3D_SUFFIX =
  'isolated single centered Y2K 2000s futurism 3D studio product render on pure solid flat #FFFFFF white background, mirror liquid chrome and glossy iridescent specular studio rim lighting, clean crisp silhouette, no text, no letters, no numbers, no logos, no watermark, no shadow cast on floor, ultra sharp Cinema4D Octane render aesthetic';

const ASSETS = [
  {
    id: 'nb3-y2k-flip-phone',
    prompt: `Glossy metallic baby-pink and liquid mirror chrome 2000s clamshell flip phone open at a stylish three-quarter angle with tiny crystal rhinestone hinge accents and glowing blank aqua screen, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-cd-disc',
    prompt: `Iridescent holographic mirror-silver compact disc CD tilted dynamically in 3D refracting vibrant rainbow cyan magenta and violet prismatic light rings, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-cyber-star',
    prompt: `Razor-sharp sculpted liquid mercury chrome Y2K four-point spiked cyber tribal starburst emblem with mirrored silver bevels and subtle electric cyan edge reflection, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-wireframe-globe',
    prompt: `Sculpted mirror-polished liquid silver chrome 3D latitude-longitude wireframe globe encircled diagonally by a sleek holographic metallic orbital ring, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-mini-digicam',
    prompt: `Retro 2004 brushed liquid silver compact pocket digital point-and-shoot camera with glossy multi-coated telescopic chrome lens and subtle glowing baby-blue LED indicator, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-mp3-player',
    prompt: `Translucent frosted atomic-blue polycarbonate 2000s pocket MP3 music player with mirror-polished liquid chrome circular click wheel and subtle internal metallic circuits, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-tribal-flame',
    prompt: `Sculpted symmetrical liquid silver chrome and iridescent electric cobalt 3D Y2K neo-tribal flame sigil ornament with sharp glossy aerodynamic curves, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-tamagotchi',
    prompt: `Translucent bubblegum-pink clear polycarbonate 2000s egg-shaped digital pocket pet keychain charm with glossy pearl buttons and mirror chrome ball chain loop, blank pastel screen, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-chrome-skull',
    prompt: `Sculptural mirror-polished liquid mercury silver futuristic Y2K cyber skull with smooth chrome contours and subtle iridescent violet and cyan studio reflections, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-alien-head',
    prompt: `Glossy inflated acid-lime translucent jelly and liquid mirror chrome futuristic Y2K alien head charm with deep glossy black almond eyes, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-cyber-wings',
    prompt: `Symmetrical pair of sleek sculpted liquid mercury chrome Y2K futuristic cyber angel wings with sharp layered metallic feathers and iridescent pearlescent sheen, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-cassette-tape',
    prompt: `Clear frosted translucent electric cyan polycarbonate and liquid silver chrome 2000s retro audio cassette tape showing metallic tape reels inside, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-crystal-dice',
    prompt: `Pair of floating translucent dichroic holographic pink and cyan crystal glass casino dice tumbled in mid-air with mirror-chrome recessed dots, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-eight-ball',
    prompt: `Mirror-gloss obsidian black and liquid mercury chrome swirled 3D futuristic billiard sphere encircled by a floating tilted liquid silver halo ring, completely smooth blank surface, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-barbed-heart',
    prompt: `Plump inflated glossy hot-magenta metallic chrome 3D heart wrapped diagonally in sleek sculpted liquid silver chrome barbed wire, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-cursor-arrow',
    prompt: `Chunky beveled 3D mirror-polished liquid chrome and iridescent rainbow glass retro desktop mouse pointer cursor arrow tilted dynamically, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-game-cartridge',
    prompt: `Translucent frosted atomic-purple clear polycarbonate retro handheld video game cartridge revealing gleaming 24k gold internal circuit pathways and microchip inside, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-saturn-planet',
    prompt: `Mirror-polished liquid silver chrome 3D Saturn planet orb surrounded by twin intersecting sparkling iridescent crystal and chrome orbital rings, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-chrome-carabiner',
    prompt: `Heavy sculptural organic neo-tribal liquid silver chrome Y2K streetwear carabiner clip with gleaming mirror reflections, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-lava-lamp',
    prompt: `Sleek retro-futuristic mirror chrome Y2K glass lava lamp filled with luminous glowing translucent hot-magenta and electric cyan floating wax spheres, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-jelly-handbag',
    prompt: `Glossy translucent iridescent holographic baby-pink Y2K mini baguette shoulder handbag with chunky mirror liquid chrome chain strap and heart buckle, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-crt-monitor',
    prompt: `Cute sculptural translucent frosted aqua-blue polycarbonate 2000s bubble CRT desktop computer monitor with glossy curved glass screen and chrome trim, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-chrome-crown',
    prompt: `Sharp sculptural mirror-polished liquid mercury silver Y2K cyber grunge spiked 3D crown tipped with tiny glowing diamond crystal spheres, ${Y2K_3D_SUFFIX}`,
  },
  {
    id: 'nb3-y2k-hologram-flower',
    prompt: `Plump glossy inflated five-petal iridescent pastel-pink and silver dichroic liquid glass Y2K cyber daisy flower with mirror-polished liquid chrome center dome, ${Y2K_3D_SUFFIX}`,
  },
];

async function generateOne(item, falKey) {
  const outPath = path.join(OUT_DIR, `${item.id}.webp`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 4000) {
    console.log(`[skip] ${item.id}.webp already exists`);
    return { id: item.id, status: 'cached' };
  }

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
