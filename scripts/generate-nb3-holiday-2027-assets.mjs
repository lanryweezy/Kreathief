import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'images', 'studio-holiday-2027');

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
  for (let attempt = 0; attempt < 3; attempt++) {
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
        if ((res.status === 429 || res.status >= 500) && attempt < 2) {
          lastError = err;
          await sleep(2000 * (attempt + 1));
          continue;
        }
        throw err;
      }
      return JSON.parse(text);
    } catch (err) {
      lastError = err;
      if (attempt < 2) {
        await sleep(2000 * (attempt + 1));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error('FAL request failed');
}

const HOLIDAY_3D_SUFFIX =
  'isolated single centered luxury festive 3D studio product render on pure solid flat #FFFFFF white background, crisp studio rim lighting, rich specular reflections, clean sharp silhouette, completely blank with no text, no letters, no numbers, no logos, no watermark, no shadow cast on floor, ultra sharp Cinema4D Octane render aesthetic';

const HOLIDAY_FOOD_SUFFIX =
  'isolated single centered hyper-realistic editorial food studio photograph on pure solid flat #FFFFFF white background, warm festive softbox lighting, ultra-appetizing clean silhouette, no text, no logos, no watermark, no shadow cast on floor, 8k macro photography';

const GALA_3D_SUFFIX =
  'isolated single centered luxury midnight obsidian champagne gold and crystal 3D studio render on pure solid flat #FFFFFF white background, dramatic gala rim lighting, crisp sharp silhouette, no text, no letters, no numbers, no logos, no watermark, no shadow cast on floor, ultra sharp Octane render aesthetic';

// 188 brand-new unique Christmas + New Year 2027 assets (+ 12 existing NB3 Christmas = 200 total)
const ASSETS = [
  // =========================================================================
  // Pack 1: NB3 Christmas Ornaments & Tree Decor (24)
  // =========================================================================
  { id: 'nb3-hol-emerald-bauble', prompt: `Faceted deep emerald green blown-glass Christmas bauble ornament with brushed 24k gold lattice filigree cap, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-sapphire-bauble', prompt: `Midnight sapphire velvet and frosted silver crystal beaded Christmas bauble sphere with ornate metallic crown hanger, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-pearl-bauble', prompt: `Luminous champagne pearl iridescent glass Christmas ornament ball swirled with delicate liquid gold marbling, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-glass-icicle', prompt: `Cluster of three twisted clear crystal glass winter icicle Christmas ornaments catching prismatic ice reflections, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-finial', prompt: `Elongated antique ruby glass and 24k gold Victorian teardrop finial Christmas tree ornament, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-crystal-snowflake', prompt: `Intricate symmetrical faceted diamond-crystal 3D winter snowflake sculpture refracting icy sapphire highlights, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-snowflake', prompt: `Sculpted brushed 24k solid gold geometric eight-branch luxury Christmas snowflake medallion ornament, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-velvet-bow', prompt: `Oversized sculpted deep crimson silk-velvet Christmas tree bow with graceful flowing tailored ribbon tails, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-pinecone', prompt: `Natural woodland pinecone dipped in gleaming metallic 24k gold leaf with frosted white snow tips, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-holly-sprig', prompt: `Glossy deep emerald winter holly leaves cluster accented with three plump ruby glass berries and gold dew drops, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-mistletoe-bouquet', prompt: `Delicate frosted winter mistletoe botanical sprig with translucent pearl berries tied in a champagne silk ribbon, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-silver-bells', prompt: `Pair of mirror-polished sterling silver twin Christmas church bells tied with a plush scarlet velvet ribbon, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-angel-topper', prompt: `Minimalist sculptural white porcelain and liquid 24k gold winged Christmas angel figurine tree topper, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-glass-mushroom', prompt: `Whimsical blown-glass scarlet red and pearl-polka-dot vintage Christmas mushroom tree ornament with gold cap clip, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-fairy-orb', prompt: `Translucent hand-blown glass globe ornament filled with a delicate coiled tangle of glowing warm golden micro fairy lights, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-tinsel-garland', prompt: `Swooping curved metallic 24k gold and ruby beaded luxury Christmas tree garland strand floating cleanly, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-jeweled-star', prompt: `Pave rhinestone crystal and brushed champagne gold 3D Bethlehem Christmas star ornament, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-mini-lantern', prompt: `Antique brushed brass miniature Christmas tree lantern ornament with beveled glass panes glowing warmly inside, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-acorn', prompt: `Sculptural blown amber glass and hammered 24k gold cap winter acorn Christmas ornament, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-frosted-cypress', prompt: `Miniature sculptural snow-dusted emerald cypress tabletop Christmas tree potted in a fluted matte gold ceramic vessel, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-glass-heart-orn', prompt: `Plump fluted ruby crystal glass Christmas heart ornament with ornate brushed gold hanger cap, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-carousel-orn', prompt: `Miniature sculpted pearl white and 24k gold vintage Christmas carousel horse hanging ornament, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-poinsettia-bloom', prompt: `Lush velvety scarlet crimson Christmas poinsettia flower blossom with tiny gleaming gold bead stamens at center, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-pine-bough', prompt: `Curved fresh frosted Siberian pine branch accented with miniature metallic gold baubles and tiny ruby berries, ${HOLIDAY_3D_SUFFIX}` },

  // =========================================================================
  // Pack 2: NB3 Luxury Holiday Gifts & Wrapping (24)
  // =========================================================================
  { id: 'nb3-hol-gift-tower', prompt: `Stacked trio of luxury matte ivory, ruby velvet, and forest emerald Christmas gift boxes tied together with a gleaming gold satin bow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-crimson-gift', prompt: `Square matte crimson lacquer Christmas gift box wrapped in a wide sculpted mirror-gold metallic ribbon bow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-obsidian-gift', prompt: `Ultra-luxury matte obsidian black structured holiday gift box tied with a dramatic champagne gold silk ribbon, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-hatbox-gift', prompt: `Cylindrical Parisian pearl-cream and emerald striped luxury holiday hatbox tied with a plush scarlet velvet bow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-kraft-parcel', prompt: `Artisanal brown kraft paper Christmas parcel tied neatly with red-and-white bakers twine, pine sprig, and a crimson wax seal, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-open-gift-glow', prompt: `Partially opened deep sapphire luxury Christmas gift box with its lid hovering and warm golden stardust light radiating out, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-tartan-gift', prompt: `Classic Scottish crimson and forest green plaid wool-wrapped rectangular Christmas present with antique gold ribbon, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-foil-box', prompt: `Shimmering hammered 24k gold foil cube Christmas gift box tied with a crisp matte ivory satin bow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-velvet-ring-box', prompt: `Miniature octagonal deep burgundy velvet luxury jewelry gift box open slightly revealing a gleaming diamond sparkle inside, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-holiday-hamper', prompt: `Woven dark willow luxury Christmas gift hamper basket overflowing with wrapped gold parcels, pine boughs, and a blank dark bottle, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-advent-chest', prompt: `Architectural miniature matte forest green and gold foil luxury wooden holiday advent calendar drawer chest, completely blank drawers, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-ribbon-spool', prompt: `Vintage wooden spool wound with gleaming crimson satin Christmas wrapping ribbon uncurling gracefully, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-wax-envelope', prompt: `Heavyweight emerald cotton luxury holiday greeting envelope sealed cleanly with an embossed 24k gold wax stamp, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gift-bag-red', prompt: `Structured glossy ruby red boutique holiday gift bag with gold rope handles and crisp cream tissue paper peeking out, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gift-bag-gold', prompt: `Metallic champagne gold foil holiday boutique gift bag with black satin handles and emerald tissue paper, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-candy-parcel', prompt: `Oversized glossy crimson and white striped holiday bonbon cracker gift wrapped cleanly with gold twisted ends, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-perfume-gift', prompt: `Faceted crystal luxury perfume flacon resting inside a velvet-lined emerald holiday presentation box, blank bottle, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-blank-gift-tag', prompt: `Thick ivory cotton scalloped holiday gift hang tag edged in gold foil with red satin loop cord and pine twig, completely blank, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-crystal-gift-cube', prompt: `Translucent frosted dichroic ice-glass cube gift box tied with a sculpted liquid silver chrome ribbon bow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-plush-gift-pouch', prompt: `Soft deep emerald velvet drawstring holiday luxury jewelry gift pouch cinched with braided 24k gold tassels, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-bow-top', prompt: `Oversized sculpted metallic 24k liquid gold multi-loop luxury gift topper rosette bow floating cleanly, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-striped-hatbox', prompt: `Round peppermint candy-cane red and cream striped holiday gift box topped with a glossy cherry red satin bow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-mini-trunk', prompt: `Miniature vintage forest green leather and brass-cornered luxury holiday gift steamer trunk, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-holly-parcel', prompt: `Matte white ceramic-finish luxury holiday gift box adorned with a miniature sculpted holly leaf and gold ribbon, ${HOLIDAY_3D_SUFFIX}` },

  // =========================================================================
  // Pack 3: NB3 Winter Wonderland & Cozy Cabin (24)
  // =========================================================================
  { id: 'nb3-hol-alpine-chalet', prompt: `Isometric architectural miniature 3D snow-covered Nordic timber winter cabin chalet with glowing warm amber windows and frosted pine trees, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-crystal-reindeer', prompt: `Graceful leaping stag reindeer sculpted from translucent frosted ice crystal glass with gleaming 24k brushed gold antlers, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-reindeer', prompt: `Modern geometric faceted brushed 24k gold standing Christmas reindeer sculpture, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-knit-mittens', prompt: `Pair of cozy tactile 3D cream and crimson Nordic cable-knit wool winter mittens connected by a braided yarn cord, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-knit-scarf', prompt: `Softly draped 3D deep forest green and tartan cashmere winter wool scarf with fine fringed ends, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-knit-beanie', prompt: `Cozy chunky cream cable-knit winter bobble beanie hat topped with a fluffy shearling faux-fur pom-pom, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-winter-boots', prompt: `Pair of cute sculptural caramel suede shearling-lined cozy winter snow boots dusted lightly with fresh snowflakes, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-wooden-sled', prompt: `Classic curved vintage walnut wood and brushed red-steel winter toboggan snow sled tied with rope, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-ice-skates', prompt: `Pair of vintage pearl-white leather figure ice skates with gleaming chrome blades tied together with a crimson velvet ribbon, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-brass-lantern', prompt: `Antique weathered brass and clear glass winter storm lantern with a glowing pillar candle inside and tiny pine sprig on top, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-street-lamp', prompt: `Miniature vintage cast-iron Victorian winter street lamp post dusted with snow, wrapped in pine garland and glowing warm golden light, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-pillar-candles', prompt: `Trio of staggered sculptural fluted ivory beeswax winter pillar candles with warm glowing flames and metallic gold drip accents, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-cinnamon-bundle', prompt: `Aromatic bundle of rolled Ceylon cinnamon sticks, star anise pods, and dried blood orange slice tied with twine, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-polar-bear', prompt: `Minimalist glossy pearl white ceramic modern sculptural baby polar bear wearing a tiny crimson knitted scarf, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-snowy-owl', prompt: `Sculptural matte porcelain white and subtle gold-feathered winter snowy owl perched gracefully, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-robin-bird', prompt: `Tactile sculpted ceramic European winter red-breasted robin bird perched on a tiny frosted berry twig, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-snowy-pines', prompt: `Cluster of three miniature snow-flocked alpine pine trees of varying heights standing cleanly on a tiny snow drift, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-fireplace-mini', prompt: `Cozy miniature isometric 3D carved cream stone winter fireplace hearth with crackling glowing amber logs and miniature evergreen garland, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-wool-blanket', prompt: `Neatly rolled plush crimson and cream tartan wool winter throw blanket secured with a cognac leather carrier strap, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-ski-pair', prompt: `Crossed pair of retro-luxury cream and burgundy wooden alpine snow skis with brushed chrome bindings, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gondola-cabin', prompt: `Cute minimalist red and brushed aluminum vintage Alpine winter ski gondola cable car cabin dusted with snow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-frosted-window', prompt: `Miniature arched wooden winter cottage window frame frosted with delicate ice crystals and a warm glowing golden interior, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-crystal-moon', prompt: `Translucent frosted ice-blue crystal crescent winter moon encircled by tiny floating brushed 24k gold stars, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-birch-logs', prompt: `Neat small bundle of white-bark winter birch firewood logs tied cleanly with twine and dusted with crisp snow, ${HOLIDAY_3D_SUFFIX}` },

  // =========================================================================
  // Pack 4: NB3 Festive Bakery, Feast & Drinks (24)
  // =========================================================================
  { id: 'nb3-hol-hot-cocoa', prompt: `Cozy ribbed cream stoneware mug brimming with rich hot chocolate topped with whipped cream, toasted mini marshmallows, and a candy cane, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-mulled-wine', prompt: `Clear crystal stemmed goblet of spiced ruby mulled wine garnished with a fresh orange wheel, cinnamon stick, and star anise, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-eggnog-coupe', prompt: `Fluted crystal coupe glass filled with creamy velvety holiday eggnog dusted with freshly grated nutmeg and a tiny gold rim, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-gingerbread-man', prompt: `Crisp golden-brown artisanal spiced gingerbread man cookie decorated neatly with glossy pearl-white royal icing buttons and piping, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-yule-log', prompt: `Gourmet French chocolate buche de Noel yule log cake dusted with powdered sugar snow and topped with meringue mushrooms and sugared cranberries, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-panettone', prompt: `Tall golden domed artisanal Italian Christmas panettone brioche cake dusted lightly with snow-white icing sugar and tied with red ribbon, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-star-cookies', prompt: `Neat stack of spiced cinnamon star Christmas cookies glazed with crisp white icing and delicate gold sprinkles, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-peppermint-bark', prompt: `Stacked shards of artisanal dark and white chocolate holiday peppermint bark studded with crushed ruby candy cane pieces, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-red-velvet-cupcake', prompt: `Luxury red velvet Christmas cupcake crowned with tall cream cheese frosting swirl, sugared cranberry, and tiny rosemary sprig, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-mince-pie', prompt: `Golden flaky butter-pastry festive mince pie topped with a crisp pastry star and light dusting of powdered sugar, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-candy-jar', prompt: `Clear glass apothecary holiday jar filled neatly with red-and-white peppermint candies and tied with a crimson satin bow, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-holiday-macarons', prompt: `Pyramid trio of luxury festive ruby red, emerald green, and champagne gold-leaf French macarons, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-cranberry-cocktail', prompt: `Sparkling festive crimson cranberry gin spritz cocktail in a crystal rocks glass garnished with frosted rosemary and cranberries, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-roast-feast', prompt: `Golden herb-roasted holiday centerpiece platter garnished cleanly with roasted citrus halves, fresh rosemary sprigs, and jewel-red cranberries, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-christmas-pudding', prompt: `Classic dark steamed British Christmas pudding glazed with glossy white brandy icing and crowned with a fresh holly leaf and berries, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-spiced-cider', prompt: `Warm amber spiced apple cider served in a clear glass mug with floating apple slice, cinnamon stick, and clove garnish, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-chocolate-truffles', prompt: `Luxury trio of dark chocolate holiday ganache truffles dusted in cocoa powder and gleaming edible 24k gold leaf flakes, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-gingerbread-tree', prompt: `Stacked star-shaped spiced gingerbread cookie Christmas tree tower dusted with snowy powdered sugar and tiny pearl dragees, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-berry-tart', prompt: `Artisanal holiday cranberry and pistachio tart with crisp golden pastry shell and glossy ruby glaze, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-peppermint-latte', prompt: `Tall glass mug of layered peppermint mocha holiday espresso topped with whipped cream and crushed red candy cane sprinkles, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-cheese-board', prompt: `Compact slate holiday charcuterie mini board styled with brie wedge, honeycomb, fresh figs, rosemary, and ruby pomegranate seeds, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-sugar-cookies', prompt: `Trio of iced snowy pine-tree and snowflake holiday sugar cookies arranged cleanly with delicate gold nonpareils, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-espresso-martini-xmas', prompt: `Festive gingerbread spiced espresso martini in a crystal coupe garnished with a tiny star anise and gold dust, ${HOLIDAY_FOOD_SUFFIX}` },
  { id: 'nb3-hol-citrus-garland', prompt: `Curved artisanal holiday garland of translucent dehydrated blood orange slices, cinnamon sticks, and bay leaves, ${HOLIDAY_FOOD_SUFFIX}` },

  // =========================================================================
  // Pack 5: NB3 Santa, Sleigh & North Pole Magic (24)
  // =========================================================================
  { id: 'nb3-hol-gold-sleigh', prompt: `Sculptural luxury deep crimson lacquer and ornate 24k gold filigree curved Santa Christmas sleigh, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-ceramic-snowman', prompt: `Charming minimalist glossy pearl-white ceramic 3D snowman wearing a tiny matte obsidian top hat, carrot nose, and scarlet wool scarf, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-nutcracker', prompt: `Luxury hand-painted glossy crimson, obsidian, and brushed 24k gold sculptural wooden Christmas Nutcracker soldier figurine, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-santa-sack', prompt: `Plump deep ruby velvet Santa gift sack cinched with a thick braided 24k gold rope with colorful wrapped luxury boxes peeking out, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-toy-train', prompt: `Miniature vintage gloss-red, emerald, and polished brass Christmas steam locomotive toy train dusted lightly with snow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-rocking-horse', prompt: `Heirloom sculpted cream-painted wood and 24k gold saddle vintage Christmas rocking horse toy, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-teddy-bear', prompt: `Tactile plush caramel mohair designer collectible teddy bear wearing a tiny satin crimson holiday bow tie, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-santa-boot', prompt: `Glossy matte-black leather Santa winter boot with thick fluffy cream shearling fur cuff and gleaming gold buckle, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-north-mailbox', prompt: `Classic gloss crimson vintage cast-iron North Pole letter mailbox topped with a soft cap of snow and tiny holly sprig, completely blank, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-toy-drum', prompt: `Vintage luxury scarlet lacquer and polished 24k brass miniature marching Christmas toy drum with wooden drumsticks, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gold-trumpet', prompt: `Gleaming sculpted 24k brushed gold miniature herald angel holiday trumpet tied with a flowing crimson silk tassel, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-brass-pocketwatch', prompt: `Ornate antique 24k gold hinged mechanical pocket watch opened cleanly showing a minimalist blank cream enamel dial with gold hands, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-workshop-key', prompt: `Ornate antique sculpted 24k gold skeleton holiday master key with a snowflake-shaped bow handle and crimson velvet ribbon, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-toy-soldier', prompt: `Glossy enameled emerald and gold miniature British royal guard Christmas drummer figurine, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-vintage-truck', prompt: `Cute isometric glossy cherry-red vintage 1950s pickup truck carrying a snow-dusted emerald Christmas tree in the flatbed, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-snow-compass', prompt: `Antique brushed brass and sapphire glass North Pole navigation compass with a gleaming gold star pointer, blank dial, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-elf-hat', prompt: `Playful plush forest-emerald velvet pointed elf hat trimmed with crimson cuff and a gleaming miniature gold jingle bell tip, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-music-box', prompt: `Ornate matte burgundy lacquer and brass wind-up holiday jewelry music box open with a tiny spinning gold star inside, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-brass-telescope', prompt: `Miniature polished brass and walnut stargazing Christmas Eve telescope mounted on a sleek tripod, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-wax-scroll', prompt: `Rolled ivory parchment holiday wish list scroll tied neatly with a scarlet satin ribbon and antique gold seal, completely blank, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-crystal-bell', prompt: `Hand-cut clear Bohemia crystal glass dinner bell topped with a sculpted 24k gold star handle, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-gingerbread-train', prompt: `Whimsical miniature sculpted clay and ceramic iced gingerbread holiday express train car with candy wheels, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-winter-carousel', prompt: `Miniature domed 24k gold and ruby enamel holiday tabletop carousel pavilion with tiny crystal lights, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-starlight-wand', prompt: `Magical sculpted translucent crystal glass star wand emitting a spiral ribbon of gleaming 24k gold stardust particles, ${HOLIDAY_3D_SUFFIX}` },

  // =========================================================================
  // Pack 6: NB3 New Year 2027 Gala & Champagne (24)
  // =========================================================================
  { id: 'nb3-ny-ice-bucket', prompt: `Mirror-polished 24k gold and brushed steel luxury champagne ice bucket filled with sparkling crystal ice cubes chilling a blank matte-black gold-foil champagne bottle, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-coupe-tower', prompt: `Architectural pyramid tower of gleaming cut-crystal champagne coupe glasses overflowing smoothly with sparkling golden champagne, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-masquerade-mask', prompt: `Ornate Venetian matte obsidian velvet and 24k gold filigree New Year gala masquerade eye mask accented with crystal gems, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-champagne-pop', prompt: `Dramatic tilted blank matte-obsidian champagne bottle popping its cork mid-air with a sculptural splash of golden liquid pearls and bubbles, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-midnight-clock', prompt: `Luxury architectural matte obsidian marble and brushed 24k gold minimalist round New Year clock face with gold hands poised cleanly at midnight, completely blank numeral-free dial, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-velvet-bowtie', prompt: `Sculpted plush midnight-black silk-velvet tuxedo bow tie accented with a tiny diamond bar pin at center, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-diamond-tiara', prompt: `Delicate museum-grade white gold and pave crystal diamond New Year gala crown tiara sparkling crisply, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gold-decanter', prompt: `Heavy faceted crystal whiskey and cognac decanter filled with luminous amber spirit topped with a brushed 24k gold geometric stopper, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gala-envelope', prompt: `Heavy matte obsidian black luxury New Year VIP gala invitation envelope edged in gleaming 24k gold foil with a gold starburst wax seal, completely blank, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-confetti-cannon', prompt: `Sleek matte black and metallic 24k gold luxury party popper confetti cannon bursting open with floating gold foil squares and crystal stars, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gold-cufflinks', prompt: `Pair of luxury geometric brushed obsidian onyx and 24k solid gold beveled square tuxedo cufflinks, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-cocktail-shaker', prompt: `Art Deco fluted mirror-gold and obsidian stainless steel luxury cocktail shaker paired with a matching gold jigger, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-disco-coupe', prompt: `Playful luxury mirrored silver disco-ball shaped novelty New Year cocktail vessel with a gleaming metallic gold straw, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-velvet-clutch', prompt: `Structured midnight-black velvet luxury evening minaudiere clutch handbag with a sculpted 24k gold clasp and crystal chain, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-chandelier-drop', prompt: `Sculptural tiered Art Deco cascading crystal glass and brushed 24k gold mini gala chandelier pendant, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-martini-olive', prompt: `Ultra-crisp cut-crystal stemmed martini glass filled with chilled clear cocktail garnished with a gleaming gold-skewered olive and lemon twist, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gold-ribbon-swirl', prompt: `Dynamic sweeping sculptural 3D ribbon wave of mirror-polished 24k liquid gold silk floating cleanly for gala poster framing, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-caviar-tin', prompt: `Luxury brushed 24k gold open caviar presentation tin nestled on crushed crystal ice with a mother-of-pearl spoon, completely blank lid, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gold-heels', prompt: `Sculptural architectural midnight satin and liquid 24k gold stiletto evening heel shoe angled dramatically, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gala-ticket', prompt: `Beveled metallic 24k gold and matte obsidian acrylic VIP New Year ball entry ticket slab with notched corners, completely blank surface, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-crystal-goblet', prompt: `Single dramatic black-stemmed smoky crystal wine goblet catching brilliant warm golden gala rim light, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-starburst-brooch', prompt: `Art Deco sculpted 24k gold and faceted diamond eight-ray celestial starburst medallion brooch, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gold-cork', prompt: `Floating champagne cork encased in an ornate gleaming 24k gold wire muselet cage surrounded by tiny sparkling glass bubbles, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-opera-glasses', prompt: `Vintage luxury mother-of-pearl and polished 24k gold compact gala opera binoculars, ${GALA_3D_SUFFIX}` },

  // =========================================================================
  // Pack 7: NB3 New Year 2027 Party, Fireworks & Neon (24)
  // =========================================================================
  { id: 'nb3-ny-balloon-bouquet', prompt: `Floating cluster of five glossy inflated Mylar foil party balloons in mirror champagne gold, obsidian black, and liquid silver chrome tied with curled metallic ribbons, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-star-balloons', prompt: `Trio of overlapping inflated glossy mirror-gold and holographic silver five-point Mylar foil star balloons, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-chrome-firework', prompt: `Explosive sculpted 3D liquid silver chrome and electric violet crystal firework starburst frozen mid-bloom, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-ruby-firework', prompt: `Dramatic 3D sculpted ruby crimson glass and molten 24k gold firework chrysanthemum explosion sculpture, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-confetti-burst', prompt: `Floating dynamic cluster of glossy 3D metallic 24k gold, liquid silver, and iridescent holographic foil confetti ribbons and tiny stars, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-party-horn', prompt: `Sleek matte obsidian and mirror 24k gold fluted New Year celebration party horn trumpet with metallic fringe tassel, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-party-hat', prompt: `Chic sculptural midnight-velvet and hammered 24k gold foil geometric cone New Year party hat topped with a metallic gold tinsel pom, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-disco-star', prompt: `Faceted five-point star covered completely in tiny gleaming mirrored silver and champagne gold disco mosaic tiles, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-disco-heart', prompt: `Plump 3D heart covered entirely in sparkling mirror-polished silver and rose-gold disco ball tiles, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-holo-shades', prompt: `Futuristic oversized translucent holographic iridescent visor party sunglasses with mirror-chrome frames, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-neon-star', prompt: `Sculpted glowing warm champagne-gold and electric cyan glass neon tube five-point star mounted on a sleek clear acrylic frame, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-neon-lightning', prompt: `Glowing translucent electric violet and gold 3D glass neon lightning bolt icon for midnight countdown flyers, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-countdown-orb', prompt: `Translucent crystal sphere enclosing swirling golden nebula sparks and concentric brushed 24k gold orbital countdown rings, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gold-streamer', prompt: `Pair of spiraling coiled metallic 24k gold and holographic silver celebratory party serpentine streamers floating cleanly, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-crystal-hourglass', prompt: `Futuristic liquid-silver chrome and iridescent dichroic crystal hourglass with glowing golden stardust cascading inside, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-prism-crown', prompt: `Sculpted translucent iridescent crystal glass and liquid chrome celebratory midnight festival crown, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-gold-trophy-star', prompt: `Minimalist obsidian marble pedestal crowned by a gleaming faceted 24k liquid gold New Year achievement star sculpture, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-chrome-rocket', prompt: `Playful sculptural glossy crimson, liquid chrome, and 24k gold festive New Year firework rocket with curled metallic fuse, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-glitter-sphere', prompt: `Floating transparent blown-glass bubble orb suspended with shimmering 24k gold leaf confetti flakes swirling inside, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-laser-prism', prompt: `Faceted triangular crystal glass party prism splitting a luminous gold and cyan beam of midnight club light, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-sparkler-heart', prompt: `Glowing 3D heart outline traced in shimmering liquid champagne-gold sparkler light trails and crystalline sparks, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-velvet-microphone', prompt: `Sleek matte obsidian and mirror-gold wireless stage host countdown microphone for New Year concert flyers, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-chrome-butterfly', prompt: `Symmetrical sculptural liquid 24k gold and diamond-dusted celebratory gala butterfly symbolizing fresh beginnings, ${GALA_3D_SUFFIX}` },
  { id: 'nb3-ny-sunrise-arch', prompt: `Minimalist architectural matte pearl and gleaming brushed 24k gold rising sun horizon emblem symbolizing a new year, ${GALA_3D_SUFFIX}` },

  // =========================================================================
  // Pack 8: NB3 Holiday Promo, E-Commerce & Cyber Sale (20)
  // =========================================================================
  { id: 'nb3-hol-promo-bag', prompt: `Luxury structured deep emerald and brushed 24k gold holiday shopping bag topped with a crisp scarlet satin bow, completely blank, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-giftcard', prompt: `Floating translucent ruby-frosted glass and 24k gold foil ribbon luxury holiday e-gift card tilted cleanly, completely blank surface, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-tag', prompt: `Sculpted glossy crimson enamel and 24k brushed gold beveled holiday sale hang tag with braided gold cord, completely blank, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-megaphone', prompt: `Sleek glossy ruby red, pearl white, and 24k gold 3D holiday flash-sale launch megaphone with subtle snow highlight, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-cart', prompt: `Minimalist brushed 24k gold and frosted crystal glass e-commerce shopping cart carrying two tiny wrapped emerald gift boxes, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-box', prompt: `Isometric crisp white and gold-taped holiday express shipping delivery parcel tied with a glossy red satin ribbon, completely blank, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-seal', prompt: `Faceted scalloped 24k gold and deep emerald enamel luxury holiday guarantee seal badge with twin satin ribbons, completely blank center, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-calendar', prompt: `Minimalist 3D glossy crimson and pearl ceramic desk flip calendar block adorned with a tiny brushed gold star emblem, completely blank page, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-percent', prompt: `Glossy inflated ruby crimson glass and mirror 24k gold 3D percentage symbol sculpture for holiday flash sale posters, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-coins', prompt: `Floating stack of gleaming brushed 24k gold holiday bonus coins crowned with a tiny emerald velvet bow, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-bell', prompt: `Glossy metallic 24k gold and ruby enamel 3D holiday drop alert notification bell with floating diamond dot, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-voucher', prompt: `Floating curved luxury matte emerald and 24k gold foil notched holiday gift voucher coupon card, completely blank surface, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-star-arc', prompt: `Five floating faceted crystal and 24k gold holiday review stars arranged in a gentle glowing curve, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-lightning', prompt: `Sculpted glossy ruby crimson and liquid 24k gold 3D flash-sale lightning bolt charm, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-wreath-frame', prompt: `Circular minimalist brushed 24k gold ring framed cleanly on one side with frosted evergreen pine needles and ruby berries, open center, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-vip-card', prompt: `Floating brushed obsidian metal and 24k gold trimmed luxury holiday VIP member pass card with subtle crystalline sheen, completely blank, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-wax-stamp', prompt: `Antique turned walnut wood and gleaming 24k brass wax seal stamp press resting beside a fresh crimson wax drop, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-crown', prompt: `Plush deep crimson velvet and sculpted 24k brushed gold holiday bestseller royal crown emblem, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-delivery-van', prompt: `Cute isometric glossy crimson and champagne gold electric holiday express gift delivery van with a miniature pine wreath on front, ${HOLIDAY_3D_SUFFIX}` },
  { id: 'nb3-hol-promo-wish-star', prompt: `Luminous sculpted 24k liquid gold shooting star with a sleek curved crystal stardust tail for holiday campaign headlines, ${HOLIDAY_3D_SUFFIX}` },
];

async function generateOne(item, falKey, idx, total) {
  const outPath = path.join(OUT_DIR, `${item.id}.webp`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 4000) {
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
    .webp({ quality: 85, alphaQuality: 95 })
    .toFile(outPath);

  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`[${idx + 1}/${total}] [ok] ${item.id}.webp (${kb} KB)`);
  return { id: item.id, status: 'generated' };
}

async function main() {
  const falKey = loadFalKey();
  if (!falKey) {
    console.error('Missing FAL_KEY in environment or .env.local');
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const concurrency = 8;
  let index = 0;
  let completed = 0;
  const results = [];
  const failures = [];

  async function worker() {
    while (index < ASSETS.length) {
      const currentIdx = index++;
      const current = ASSETS[currentIdx];
      try {
        const res = await generateOne(current, falKey, currentIdx, ASSETS.length);
        results.push(res);
      } catch (err) {
        console.error(`[fail] ${current.id}: ${err.message}`);
        failures.push({ id: current.id, error: err.message });
      }
      completed++;
      if (completed % 25 === 0) {
        console.log(`--- Progress: ${completed}/${ASSETS.length} (failures: ${failures.length}) ---`);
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
