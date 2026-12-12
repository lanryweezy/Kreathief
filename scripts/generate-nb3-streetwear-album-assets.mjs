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

const STREETWEAR_SUFFIX =
  'isolated single centered high-fashion luxury streetwear editorial studio product render on pure solid flat #FFFFFF white background, dramatic crisp studio rim lighting, clean sharp silhouette, completely blank with no text, no letters, no numbers, no logos, no watermark, no shadow cast on floor, ultra sharp 8k Octane render aesthetic';

const ALBUM_ART_SUFFIX =
  'isolated single centered iconic surreal music album cover 3D sculptural art object on pure solid flat #FFFFFF white background, dramatic editorial gallery rim lighting, hyper-detailed material reflections, clean sharp silhouette, no text, no letters, no numbers, no logos, no watermark, no shadow cast on floor, ultra sharp Cinema4D Octane render aesthetic';

const ASSETS = [
  // =========================================================================
  // 1. NB3 Streetwear Archive 3D (24)
  // =========================================================================
  {
    id: 'nb3-sw-heavy-hoodie',
    prompt: `Oversized boxy heavyweight washed charcoal-black acid-wash cotton fleece pullover streetwear hoodie floating cleanly with sculpted fabric folds and drop shoulders, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-balaclava',
    prompt: `Sculptural heavyweight distressed matte charcoal ribbed-knit tactical streetwear ski mask balaclava with subtle brushed titanium eyelet hardware, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-cuban-chain',
    prompt: `Heavyweight iced-out white gold and pavé diamond Miami Cuban link hip-hop luxury streetwear necklace chain coiled dynamically in 3D, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-chunky-boot',
    prompt: `Sculptural matte obsidian monolithic chunky lug-sole futuristic designer leather combat boot angled three-quarters with crisp rim reflections, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-crossbody-sling',
    prompt: `Technical matte obsidian ripstop nylon utilitarian streetwear crossbody chest sling bag with machined anodized aluminum quick-release cobra buckle and matte waterproof zippers, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-beanie-knit',
    prompt: `Thick ribbed washed charcoal-slate fisherman streetwear cuff knit beanie hat accented with a minimalist brushed silver metal bar tab, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-spray-can',
    prompt: `Sleek mirror-brushed liquid chrome and matte obsidian pressurized street-art graffiti spray paint aerosol can with crisp white fat-cap nozzle, completely blank metallic body, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-cargo-pant',
    prompt: `Sculpted heavyweight olive-drab technical parachute streetwear cargo pants standing dynamically with oversized utility pockets, matte metal zippers, and dangling woven drawcords, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-silver-rings',
    prompt: `Trio of heavy brutalist organic melted sterling silver streetwear signet rings floating cleanly in a balanced cluster, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-padlock-chain',
    prompt: `Heavy forged brushed steel industrial padlock suspended from thick interlocking distressed liquid-silver streetwear wallet chain links, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-goggles-mask',
    prompt: `Futuristic mirrored iridescent silver-chrome wrap-around ski and rave streetwear tactical goggles with thick woven matte black elastic strap, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-varsity-jacket',
    prompt: `Heavyweight boxy matte obsidian melton wool and cream pebble-grain leather sleeve cropped streetwear varsity bomber jacket with striped rib-knit collar, completely blank chest, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-bmx-wheel',
    prompt: `Angled mirror-chrome spoked BMX street bicycle wheel fitted with a chunky matte obsidian geometric tread tire, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-safety-vest',
    prompt: `Utilitarian matte obsidian technical streetwear multi-pocket tactical chest rig utility vest with subtle 3M reflective silver piping and matte black buckles, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-chrome-grillz',
    prompt: `Sculpted mirror-polished 24k gold and pavé diamond luxury hip-hop streetwear top dental grillz piece floating cleanly at isometric angle, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-leather-duffel',
    prompt: `Structured matte obsidian pebble-grain leather luxury streetwear weekender duffel travel bag with oversized brushed silver zippers and strap clips, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-bucket-hat',
    prompt: `Heavyweight raw washed dark indigo selvedge denim frayed-brim streetwear bucket hat with crisp cream contrast topstitching, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-metal-lighter',
    prompt: `Machined brushed titanium flip-top classic windproof pocket metal lighter flipped open emitting a crisp clean glowing amber-blue flame, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-traffic-cone',
    prompt: `Sculptural glossy hyper-orange and reflective metallic silver industrial brutalist streetwear aesthetic traffic cone tilted slightly, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-barbed-chain',
    prompt: `Circular sculptural loop of gleaming forged liquid-steel industrial streetwear barbed-wire chain links with razor-sharp specular highlights, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-watch-diver',
    prompt: `Heavy brushed titanium and smoked obsidian architectural luxury skeleton automatic wristwatch angled cleanly in studio rim light, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-skate-shoe',
    prompt: `Chunky 1990s puffy bone-cream suede and matte obsidian leather street skate sneaker with oversized fat woven laces in side-three-quarter view, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-keychain-dice',
    prompt: `Matte black anodized titanium streetwear belt carabiner clip dangling a brushed steel minimalist key and a pair of forged carbon fiber dice, ${STREETWEAR_SUFFIX}`,
  },
  {
    id: 'nb3-sw-shipping-tag',
    prompt: `Industrial neon-volt lime plastic security zip-tie streetwear hang-tag loop threaded through a frosted translucent acrylic rectangular tag plate, completely blank surface, ${STREETWEAR_SUFFIX}`,
  },

  // =========================================================================
  // 2. NB3 Album Art & Cover 3D (24)
  // =========================================================================
  {
    id: 'nb3-alb-marble-bust',
    prompt: `Classical carved white Carrara marble Greco-Roman sculpture bust fractured artistically with gleaming liquid 24k gold kintsugi veins wearing sleek mirrored liquid-chrome futuristic sunglasses, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-chrome-rose',
    prompt: `Single hyper-detailed long-stem blooming rose with thorny stem sculpted from mirror-polished liquid mercury chrome and deep translucent ruby crimson glass petals, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-obsidian-vinyl',
    prompt: `Translucent deep ruby-red marbled 12-inch vinyl LP record sliding halfway out of a sleek matte obsidian embossed gatefold record sleeve, completely blank cover and blank center label, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-reel-tape',
    prompt: `Vintage precision-machined brushed aluminum studio analog reel-to-reel master tape spool wound with glossy dark magnetic tape ribbon, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-mpc-sampler',
    prompt: `Iconic matte charcoal and brushed steel vintage hip-hop beatmaker MPC drum machine music sampler with glowing amber and electric cyan backlit rubber drum pads, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-chrome-dove',
    prompt: `Sculptural mid-flight white porcelain and mirror liquid-silver chrome peace dove with dramatic outstretched translucent iridescent glass wings, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-hourglass',
    prompt: `Architectural tall smoked crystal glass and brushed 24k gold luxury hourglass filled with shimmering fine metallic gold sand pouring mid-stream, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-molten-heart',
    prompt: `Sculptural anatomical human heart crafted from translucent deep ruby crystal glass entwined with gleaming molten liquid 24k gold vessels, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-synthesizer',
    prompt: `Compact boutique matte obsidian and warm walnut wood analog modular synthesizer keyboard with brushed brass knobs and glowing emerald and amber patch cables, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-crystal-moth',
    prompt: `Symmetrical hyper-detailed nocturnal moth sculpted from iridescent smoked obsidian crystal glass wings and hammered 24k liquid gold filigree veins, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-broken-halo',
    prompt: `Floating fractured sculptural angel halo ring forged from mirror-polished 24k liquid gold emitting a crisp luminous pearlescent white plasma inner glow, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-vintage-mic',
    prompt: `Iconic 1950s mirror-chrome ribbed vocal studio broadcast microphone tilted dramatically in high-contrast moody silver and gold rim lighting, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-obsidian-panther',
    prompt: `Sleek sculptural faceted matte obsidian black panther head bust with gleaming polished 24k liquid gold eyes and razor-clean architectural planes, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-melting-clock',
    prompt: `Surreal liquid mercury silver chrome melting vintage pocket watch dripping gracefully in mid-air with completely minimalist blank glossy obsidian face and gold hands, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-thorns-crown',
    prompt: `Dramatic sculptural circular crown woven from forged liquid obsidian chrome and brushed 24k gold metallic thorns with crisp specular edge highlights, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-cassette-walkman',
    prompt: `Classic brushed titanium and translucent smoked glass retro portable cassette music player paired with vintage lightweight chrome headphones featuring vivid orange foam earpads, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-glass-skull-flower',
    prompt: `Translucent smoked crystal glass human skull with lush deep crimson velvet roses and delicate 24k gold botanical stems blooming gracefully from the top, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-stage-amp',
    prompt: `Compact vintage matte black pebble-tolex guitar tube amplifier cabinet with woven metallic gold speaker grille cloth and polished chrome toggle switches, completely blank front, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-portal-arch',
    prompt: `Minimalist architectural carved travertine stone surreal miniature arched doorway framing a swirling iridescent twilight violet and cyan liquid glass portal mirror, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-serpent-gold',
    prompt: `Coiled sculptural mirror-polished 24k gold and translucent emerald crystal glass serpent twisted dynamically in a sleek S-curve, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-crt-tv-glow',
    prompt: `Vintage 1990s matte charcoal boxy studio CRT television monitor angled slightly with its curved glass screen glowing in vibrant holographic cyan magenta and violet aurora light, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-diamond-teardrop',
    prompt: `Large museum-grade faceted crystal diamond teardrop sculpture suspended in 3D refracting sharp prismatic cyan violet and gold light caustics, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-chess-king',
    prompt: `Oversized monolithic carved obsidian black marble and brushed 24k gold luxury chess king piece tilted dynamically at a dramatic angle, ${ALBUM_ART_SUFFIX}`,
  },
  {
    id: 'nb3-alb-eclipse-orb',
    prompt: `Dramatic 3D celestial total solar eclipse sculpture featuring a matte velvet-obsidian moon sphere encircled by a blazing sculpted 24k liquid gold metallic corona ring, ${ALBUM_ART_SUFFIX}`,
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
