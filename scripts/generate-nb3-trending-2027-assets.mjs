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

const STUDIO_3D_SUFFIX =
  'isolated single centered 3D studio product render on pure solid flat #FFFFFF white background, crisp studio rim lighting, clean silhouette, no text, no logos, no watermark, no shadow cast on floor, ultra sharp Octane render aesthetic';

const EDITORIAL_PHOTO_SUFFIX =
  'isolated single centered hyper-realistic commercial studio product photograph on pure solid flat #FFFFFF white background, crisp softbox lighting, appetizing clean silhouette, no text, no labels, no watermark, no floor shadow, 8k macro photography';

const ASSETS = [
  // =========================================================================
  // 1. AI Agents, Robotics & Spatial Tech (12)
  // =========================================================================
  {
    id: 'nb3-ai-neural-core',
    prompt: `Translucent obsidian crystal sphere housing an intricate glowing electric cobalt and cyan 3D neural lattice core, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-robot-hand',
    prompt: `Sleek matte pearl white and brushed titanium articulated humanoid robotic hand gently holding a floating glowing cyan glass orb, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-gpu-chip',
    prompt: `Precision machined brushed titanium and 24k gold neural AI processor microchip isometric render with luminous emerald optical circuit traces, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-spatial-visor',
    prompt: `Futuristic curved liquid glass spatial computing mixed-reality AR visor headset with bead-blasted aluminum frame and subtle holographic lens sheen, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-voice-orb',
    prompt: `Suspended iridescent plasma glass AI voice assistant waveform sphere surrounded by concentric translucent acoustic ripple rings, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-prompt-spark',
    prompt: `Sculpted 3D holographic four-point AI intelligence star prism crafted from liquid silver chrome and electric violet dichroic glass, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-server-blade',
    prompt: `Isometric matte obsidian and frosted glass cloud AI supercomputer compute tower cube with glowing cyan optical status light strips, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-agent-bot',
    prompt: `Minimalist friendly matte ceramic white and anodized titanium cute futuristic AI companion mini robot head with glossy black visor and aqua eyes, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-code-terminal',
    prompt: `Floating translucent frosted glass 3D floating software terminal window slab displaying abstract glowing neon mint geometric syntax bars, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-quantum-ring',
    prompt: `Nested brushed 24k gold and sapphire crystal gyroscope quantum computing rings floating around a glowing silver core, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-holo-eye',
    prompt: `Precision anodized titanium AI computer vision optical camera lens aperture with glowing sapphire multi-coated glass elements, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ai-workflow-nodes',
    prompt: `Three floating frosted glass hexagonal AI automation nodes linked cleanly by glowing liquid silver chrome energy conduits, ${STUDIO_3D_SUFFIX}`,
  },

  // =========================================================================
  // 2. Creator Economy, Podcast & Gaming (12)
  // =========================================================================
  {
    id: 'nb3-creator-podcast-mic',
    prompt: `Luxury studio matte obsidian and brushed 24k gold broadcast condenser podcast microphone mounted on a minimalist metal shock mount, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-play-button',
    prompt: `Sculpted faceted ruby crystal and brushed liquid silver 3D video creator play button award plaque tilted slightly, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-gamepad',
    prompt: `Sleek translucent frosted polycarbonate and chrome next-gen wireless gaming controller with subtle glowing neon cyan thumbstick rings, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-cinema-cam',
    prompt: `Compact matte obsidian and crimson-ring mirrorless cinema production camera with glossy multi-coated prime glass lens, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-ring-light',
    prompt: `Minimalist studio frosted opal glass LED creator halo ring light on a sleek brushed aluminum desk mount, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-clapperboard',
    prompt: `Luxury crystal clear acrylic and matte black cinema director clapperboard with crisp geometric monochrome hinge stripes, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-trophy',
    prompt: `Sculpted liquid 24k gold and faceted crystal modern esports championship trophy cup, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-neon-boombox',
    prompt: `Retro-futuristic brushed liquid chrome and translucent electric violet glass portable stereo boombox, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-vr-joystick',
    prompt: `Pair of ergonomic pearl white and cobalt glass spatial VR motion controllers arranged symmetrically in 3D, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-sound-wave',
    prompt: `Floating 3D sculpted glossy holographic equalizer audio frequency bars transitioning from electric cyan to vibrant magenta glass, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-crown-badge',
    prompt: `Heavy polished 24k gold and glossy obsidian enamel VIP creator royal crown emblem, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-creator-notification-bell',
    prompt: `Glossy inflated 3D crimson ceramic and brushed gold studio alert notification bell with floating translucent red glass sphere dot, ${STUDIO_3D_SUFFIX}`,
  },

  // =========================================================================
  // 3. E-Commerce, Flash Sale & Luxury Packaging (12)
  // =========================================================================
  {
    id: 'nb3-ecom-shopping-bag',
    prompt: `Minimalist structured matte obsidian luxury boutique shopping bag with woven black satin cord handles and brushed gold grommets, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-shipping-box',
    prompt: `Crisp isometric matte cream and warm kraft DTC unboxing mailer box slightly ajar emitting a soft warm golden inner glow, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-price-tag',
    prompt: `Sculpted glossy ruby crimson enamel and brushed 24k gold 3D luxury retail hang tag with braided metallic gold cord, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-megaphone',
    prompt: `Sleek matte coral orange and pearl white 3D brand launch megaphone with polished chrome acoustic rim, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-gift-card',
    prompt: `Floating iridescent pearl ceramic and sculpted 24k gold ribbon bow luxury digital gift card tilted at isometric angle, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-5star-cluster',
    prompt: `Five sculpted brushed 24k gold 3D five-point review stars floating in a graceful balanced arc, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-express-van',
    prompt: `Minimalist glossy pearl white and emerald green futuristic electric express delivery cargo van in clean isometric 3D render, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-shopping-cart',
    prompt: `Sleek liquid silver chrome and frosted aqua glass minimalist luxury e-commerce shopping cart tilted slightly, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-percent-badge',
    prompt: `Sculpted glossy inflated hot crimson and liquid silver chrome 3D percentage symbol charm for flash sale campaigns, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-barcode-scanner',
    prompt: `Modern minimalist pearl ceramic white and electric cobalt handheld boutique retail checkout scanner with glowing cyan scan beam lens, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-wax-box',
    prompt: `Matte terracotta clay and brushed 24k gold luxury rigid square jewelry presentation box with bevelled lid, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-ecom-verified-check',
    prompt: `Faceted translucent emerald crystal glass scalloped seal emblem enclosing a crisp glossy white 3D checkmark, ${STUDIO_3D_SUFFIX}`,
  },

  // =========================================================================
  // 4. Food, Specialty Cafe & QSR Delivery (12)
  // =========================================================================
  {
    id: 'nb3-food-smash-burger',
    prompt: `Ultra-appetizing gourmet double smash burger with melted aged cheddar, crisp green lettuce, ripe tomato, and glossy toasted brioche bun, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-iced-latte',
    prompt: `Aesthetic clear ribbed glass tumbler filled with layered iced caramel espresso latte, swirling cold milk clouds, crystal ice cubes, and glass straw, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-croissant',
    prompt: `Golden flaky artisanal French butter croissant with crisp laminated layers dusted lightly with fine powdered sugar, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-boba-tea',
    prompt: `Aesthetic frosted clear cup of tiger brown sugar boba milk tea with glossy dark tapioca pearls at bottom and wide pastel straw, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-neapolitan-slice',
    prompt: `Artisanal wood-fired Neapolitan margherita pizza slice with leopard-spotted blistered crust, San Marzano tomato sauce, melted mozzarella, and fresh green basil leaf, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-sushi-nigiri',
    prompt: `Precision-styled glossy salmon and bluefin tuna sushi nigiri pair arranged on a sleek minimalist matte black slate mini stone, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-glazed-donut',
    prompt: `Glossy ceremonial matcha green and strawberry swirl glazed artisanal brioche donut accented with delicate edible 24k gold leaf flakes, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-ramen-bowl',
    prompt: `Minimalist matte obsidian ceramic Japanese ramen bowl angled at three-quarter view filled with rich golden broth, seared chashu pork, jammy soft-boiled egg, nori, and fresh scallions, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-espresso-cup',
    prompt: `Sculptural warm terracotta ceramic espresso demitasse cup and saucer filled with rich espresso topped with thick golden tiger-stripe crema, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-taco-duo',
    prompt: `Vibrant gourmet street taco in toasted corn tortilla filled with seared carne asada, fresh avocado crema, pickled red onion, and lime wedge, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-acai-bowl',
    prompt: `Three-quarter overhead view of a matte stoneware bowl of deep violet acai smoothie topped neatly with sliced strawberries, blueberries, banana coins, and toasted granola, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-food-craft-soda',
    prompt: `Chilled sleek brushed silver blank aluminum craft sparkling beverage can covered in crisp crystal cold condensation droplets, completely blank metallic surface, ${EDITORIAL_PHOTO_SUFFIX}`,
  },

  // =========================================================================
  // 5. Skincare, Beauty & Clean Wellness (12)
  // =========================================================================
  {
    id: 'nb3-beauty-serum-dropper',
    prompt: `Luxury frosted warm amber glass facial serum dropper bottle with brushed gold collar and a suspended glowing golden botanical oil droplet at the glass pipette tip, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-cream-jar',
    prompt: `Minimalist sculpted travertine stone and pearl ceramic luxury moisturizer jar slightly open revealing a glossy silky whipped cream swirl inside, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-gua-sha',
    prompt: `Translucent rose quartz crystal heart-shaped gua sha facial sculpting stone with soft luminous pink crystal veining, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-jade-roller',
    prompt: `Polished translucent emerald green nephrite jade and brushed 24k gold double-ended luxury facial massage roller, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-matcha-whisk',
    prompt: `Handcrafted natural bamboo ceremonial matcha chasen whisk resting cleanly beside a minimalist frosted sage ceramic matcha bowl, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-dumbbells',
    prompt: `Pair of aesthetic soft-touch matte sage green and brushed brass hexagonal boutique pilates studio hand weights, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-pilates-ring',
    prompt: `Minimalist sculptural warm oat cream and soft sandstone matte pilates resistance magic circle ring with ergonomic pads, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-water-bottle',
    prompt: `Sleek matte dusty blush pink insulated minimalist stainless steel wellness hydration bottle with brushed gold carry loop cap, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-scented-candle',
    prompt: `Luxury fluted smoked amber glass apothecary scented candle with warm natural soy wax and a clean glowing candle flame, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-vitamin-capsules',
    prompt: `Floating cluster of five translucent glowing golden amber omega-3 and marine collagen softgel wellness capsules catching studio rim light, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-silk-mask',
    prompt: `Softly sculpted champagne pearl 22-momme mulberry silk luxury sleep eye mask with delicate satin piping, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-beauty-botanical-sprig',
    prompt: `Fresh dewy silver dollar eucalyptus branch paired with a crisp white phalaenopsis orchid blossom covered in tiny water droplets, ${EDITORIAL_PHOTO_SUFFIX}`,
  },

  // =========================================================================
  // 6. Real Estate, Architecture & Clean Energy (12)
  // =========================================================================
  {
    id: 'nb3-prop-modern-villa',
    prompt: `Architectural miniature 3D luxury modern minimalist travertine concrete and warm teak wood glass villa with glowing turquoise infinity pool in crisp isometric diorama cut-out, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-gold-keys',
    prompt: `Sculpted brushed 24k gold architectural house key attached to a sleek matte obsidian leather and brass minimalist keyring fob, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-glass-tower',
    prompt: `Isometric architectural scale model of a curved crystal sapphire glass luxury residential tower with warm golden illuminated balconies, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-solar-panel',
    prompt: `Precision machined deep sapphire monocrystalline photovoltaic solar panel tilted at sleek isometric angle with brushed anodized aluminum frame, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-ev-charger',
    prompt: `Minimalist matte pearl white and obsidian glass smart electric vehicle wallbox charger with subtle glowing emerald LED arc and neat coiled cable, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-wind-turbine',
    prompt: `Sleek sculptural minimalist matte white aerodynamic clean-energy wind turbine in crisp architectural 3D render, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-smart-thermostat',
    prompt: `Precision machined brushed steel and smoked glass circular smart-home wall thermostat dial emitting a subtle soft teal halo ring, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-floorplan-pin',
    prompt: `Translucent ruby glass and polished chrome 3D map location pin hovering cleanly above a frosted architectural grid tile, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-armchair',
    prompt: `Iconic sculptural mid-century cream bouclé upholstered designer lounge armchair with sculpted solid walnut timber legs, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-battery-cube',
    prompt: `Sleek matte obsidian and brushed aluminum home solar energy storage wall battery unit with glowing emerald charge bar, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-arch-compass',
    prompt: `Precision brushed solid brass architectural drafting compass crossed cleanly with a matte steel minimalist triangular scale ruler, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-prop-sold-ribbon',
    prompt: `Luxury matte deep emerald enamel and 24k gold scalloped geometric real estate seal rosette with twin satin tails, completely blank center, ${STUDIO_3D_SUFFIX}`,
  },

  // =========================================================================
  // 7. Afrobeats, Music Festival & Nightlife (12)
  // =========================================================================
  {
    id: 'nb3-music-dj-turntable',
    prompt: `Sleek matte obsidian and brushed chrome pro club DJ turntable deck with glossy black vinyl record, gold tonearm, and warm amber strobe dots, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-talking-drum',
    prompt: `Sculptural luxury 3D West African hourglass talking drum gangan crafted from polished dark ebony wood, warm cognac leather drumhead, and gleaming 24k gold tension cords, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-velvet-rope',
    prompt: `Pair of gleaming 24k gold luxury VIP nightclub stanchion posts connected by a plush draped deep crimson velvet rope, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-champagne-bottle',
    prompt: `Matte obsidian black and metallic 24k gold foil luxury VIP celebration champagne bottle with fine chilled frost droplets, completely blank label surface, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-music-stage-spotlight',
    prompt: `Industrial matte black and chrome concert moving-head stage beam spotlight housing with luminous electric cyan optical glass lens, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-speaker-stack',
    prompt: `Compact luxury glossy obsidian and brushed copper studio sound system subwoofer speaker cabinet with sculpted acoustic cone, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-vip-lanyard',
    prompt: `Iridescent holographic dichroic festival VIP all-access pass card suspended from a sleek woven black and gold lanyard clip, completely blank holographic front, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-electric-guitar',
    prompt: `Sculptural liquid chrome and obsidian metallic modern electric guitar angled dynamically in crisp studio rim light, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-cocktail-glass',
    prompt: `Vibrant golden sunset passionfruit craft cocktail in fluted crystal coupe glass garnished with a dehydrated blood orange citrus wheel, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-music-festival-wristband',
    prompt: `Woven vibrant gold, emerald, and electric magenta geometric textile music festival wristband loop with matte black lock bead, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-music-sunglasses-gold',
    prompt: `Bold geometric luxury 24k gold-rimmed tinted warm amber nightlife fashion sunglasses angled slightly in studio light, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-music-saxophone',
    prompt: `Gleaming polished 24k brass and glossy obsidian jazz and afrobeat alto saxophone sculpted in dramatic studio rim lighting, ${STUDIO_3D_SUFFIX}`,
  },

  // =========================================================================
  // 8. 2027 New Year, Sports & Streetwear Culture (12)
  // =========================================================================
  {
    id: 'nb3-street-puffer-jacket',
    prompt: `Sculptural glossy liquid metallic silver-chrome cropped high-fashion streetwear puffer jacket floating cleanly in 3D, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-street-fitted-cap',
    prompt: `Structured matte obsidian wool luxury streetwear baseball cap with a minimalist brushed gold geometric bar hardware accent, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-street-tote-bag',
    prompt: `Heavyweight raw natural ecru canvas designer streetwear tote bag featuring a chunky polished silver industrial carabiner clip, completely blank surface, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-street-skateboard',
    prompt: `Tilted minimalist matte black and holographic chrome mirror streetwear skateboard deck with polished cast aluminum trucks and translucent wheels, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-street-basketball',
    prompt: `Luxury matte obsidian pebbled leather basketball accented with gleaming recessed 24k liquid gold channel seams, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-street-football',
    prompt: `Modern geometric paneled pearl white and iridescent electric cobalt metallic match soccer football, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-street-running-shoe',
    prompt: `Ultra-modern aerodynamic carbon-plated neon volt lime and frosted translucent technical mesh marathon running shoe in crisp side-three-quarter angle, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-street-boxing-glove',
    prompt: `Sleek matte crimson and 24k gold stitched luxury leather pro boxing glove angled dynamically, ${EDITORIAL_PHOTO_SUFFIX}`,
  },
  {
    id: 'nb3-street-stopwatch',
    prompt: `Precision machined brushed titanium and matte obsidian mechanical sports chronograph stopwatch with bright orange sweep second hand, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-street-firework-burst',
    prompt: `Sculpted 3D metallic 24k gold and iridescent crystal celebratory New Year firework starburst sculpture frozen mid-bloom, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-street-sparkler-wand',
    prompt: `Gleaming 3D champagne gold celebratory sparkler wand emitting crisp faceted diamond-like golden light rays, ${STUDIO_3D_SUFFIX}`,
  },
  {
    id: 'nb3-street-helmet',
    prompt: `Aerodynamic glossy forged carbon fiber and iridescent mirrored gold visor motorsport racing helmet in three-quarter studio view, ${STUDIO_3D_SUFFIX}`,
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
