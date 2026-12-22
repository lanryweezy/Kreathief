#!/usr/bin/env node
/**
 * Zero-Local-Disk Nano Banana 3 Cloud Asset Pipeline (R2 + Supabase Storage).
 *
 * Streams genuine Nano Banana 3 transparent WebP cutouts (512px full + 160px thumb)
 * purely in RAM via Sharp directly into Cloudflare R2 (when R2_* env vars are set)
 * or Supabase Storage ("studio-assets" bucket), and indexes metadata in `public.studio_assets`.
 *
 * Usage:
 *   node scripts/upload-nb3-to-cloud.mjs --list-packs
 *   node scripts/upload-nb3-to-cloud.mjs --migrate-local
 *   node scripts/upload-nb3-to-cloud.mjs --generate-pack=luxury-watches-jewelry-2027
 *   node scripts/upload-nb3-to-cloud.mjs --generate-all
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT, '.env.local'));
loadEnvFile(path.join(ROOT, '.env'));

function getR2Config() {
  const accountId = (process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (process.env.R2_BUCKET_NAME || 'kreathief-assets').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !publicUrl) return null;
  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucketName = (process.env.SUPABASE_ASSETS_BUCKET || 'studio-assets').trim();
  if (!url || !key) return null;
  return { url, key, bucketName };
}

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(data) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(new Uint8Array(digest));
}

async function hmacSha256(key, message) {
  const keyBytes = typeof key === 'string' ? new TextEncoder().encode(key) : key;
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message));
  return new Uint8Array(sig);
}

function encodePath(key) {
  return key
    .replace(/^\/+/, '')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function uploadBuffer(key, buffer, contentType = 'image/webp') {
  const r2 = getR2Config();
  const cleanKey = key.replace(/^\/+/, '');
  const encodedKey = encodePath(cleanKey);

  if (r2) {
    const host = `${r2.accountId}.r2.cloudflarestorage.com`;
    const canonicalUri = `/${r2.bucketName}/${encodedKey}`;
    const endpoint = `https://${host}${canonicalUri}`;
    const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = await sha256Hex(buffer);
    const canonicalHeaders =
      `content-type:${contentType}\n` +
      `host:${host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, await sha256Hex(canonicalRequest)].join('\n');
    const kDate = await hmacSha256(`AWS4${r2.secretAccessKey}`, dateStamp);
    const kRegion = await hmacSha256(kDate, 'auto');
    const kService = await hmacSha256(kRegion, 's3');
    const kSigning = await hmacSha256(kService, 'aws4_request');
    const signature = toHex(await hmacSha256(kSigning, stringToSign));

    const res = await fetch(endpoint, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: `AWS4-HMAC-SHA256 Credential=${r2.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      },
      body: buffer,
    });
    if (!res.ok) {
      throw new Error(`R2 upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    }
    return { provider: 'r2', key: cleanKey, url: `${r2.publicUrl}/${encodedKey}` };
  }

  const supa = getSupabaseConfig();
  if (!supa) {
    throw new Error('Configure R2_* env vars OR SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY first.');
  }

  const endpoint = `${supa.url}/storage/v1/object/${supa.bucketName}/${encodedKey}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${supa.key}`,
      apikey: supa.key,
      'Content-Type': contentType,
      'cache-control': '31536000',
      'x-upsert': 'true',
    },
    body: buffer,
  });
  if (!res.ok) {
    throw new Error(`Supabase Storage upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
  return {
    provider: 'supabase',
    key: cleanKey,
    url: `${supa.url}/storage/v1/object/public/${supa.bucketName}/${encodedKey}`,
  };
}

async function upsertAssetRow(row) {
  const supa = getSupabaseConfig();
  if (!supa) {
    throw new Error('SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are required to index studio_assets.');
  }
  const res = await fetch(`${supa.url}/rest/v1/studio_assets`, {
    method: 'POST',
    headers: {
      apikey: supa.key,
      Authorization: `Bearer ${supa.key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) {
    throw new Error(`Supabase studio_assets upsert failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
}

async function makeThumbAndFullWebp(rawBuffer) {
  const fullBuf = await sharp(rawBuffer)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90, alphaQuality: 100 })
    .toBuffer();

  const thumbBuf = await sharp(fullBuf)
    .resize(160, 160, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 82, alphaQuality: 95 })
    .toBuffer();

  return { fullBuf, thumbBuf };
}

async function falPost(endpoint, payload) {
  const falKey = (process.env.FAL_KEY || '').trim();
  if (!falKey) throw new Error('FAL_KEY is missing from environment.');
  const res = await fetch(`https://fal.run/${endpoint}`, {
    method: 'POST',
    headers: { Authorization: `Key ${falKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`FAL ${endpoint} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
  return res.json();
}

// Curated 100% genuine 3D studio cutout packs ready for zero-disk cloud generation
const CLOUD_GENERATION_PACKS = {
  'luxury-watches-jewelry-2027': {
    packId: 'nb3-luxury-watches-jewelry-2027',
    packTitle: 'NB3 Luxury Watches & Fine Jewelry',
    packBadge: 'NB3 ATELIER',
    packAccent: '#eab308',
    category: 'commerce-lifestyle',
    items: [
      { id: 'nb3-lux-chronograph-watch', name: 'Skeleton Rose-Gold Chronograph', subject: 'luxury skeleton tourbillon mechanical watch in brushed rose gold and sapphire glass', keywords: ['watch', 'luxury', 'gold', 'chronograph', 'jewelry'] },
      { id: 'nb3-lux-diamond-ring', name: 'Emerald-Cut Solitaire Ring', subject: 'platinum solitaire diamond ring with emerald-cut sparkling diamond and crisp light caustics', keywords: ['diamond', 'ring', 'wedding', 'jewelry', 'luxury'] },
      { id: 'nb3-lux-pearl-choker', name: 'Baroque Pearl Gold Choker', subject: 'luminous baroque pearl necklace with sculpted 18k gold clasp', keywords: ['pearl', 'necklace', 'jewelry', 'fashion', 'luxury'] },
      { id: 'nb3-lux-velvet-ring-box', name: 'Obsidian Velvet Jewelry Box', subject: 'open matte black velvet ring box with brushed gold hinge and warm interior glow', keywords: ['box', 'jewelry', 'velvet', 'gift', 'luxury'] },
      { id: 'nb3-lux-perfume-flacon', name: 'Faceted Crystal Perfume Flacon', subject: 'heavy faceted crystal luxury perfume bottle with amber liquid and sculptural gold cap', keywords: ['perfume', 'fragrance', 'beauty', 'glass', 'luxury'] },
      { id: 'nb3-lux-gold-cuff', name: 'Sculpted Molten Gold Cuff', subject: 'organic molten 24k brushed gold sculptural bracelet cuff', keywords: ['bracelet', 'gold', 'cuff', 'fashion', 'jewelry'] },
      { id: 'nb3-lux-sunglasses', name: 'Tortoiseshell Gold Aviators', subject: 'editorial designer sunglasses with amber gradient lenses and gold temple hardware', keywords: ['sunglasses', 'eyewear', 'fashion', 'luxury', 'summer'] },
      { id: 'nb3-lux-handbag', name: 'Quilted Leather Mini Bag', subject: 'structured quilted black calfskin mini handbag with polished gold chain strap', keywords: ['handbag', 'bag', 'fashion', 'leather', 'luxury'] },
      { id: 'nb3-lux-emerald-earrings', name: 'Faceted Emerald Drop Earrings', subject: 'pair of octagonal emerald gemstone drop earrings framed in micro-pave diamonds', keywords: ['earrings', 'emerald', 'gemstone', 'jewelry', 'luxury'] },
      { id: 'nb3-lux-silk-scarf', name: 'Folded Silk Twill Scarf', subject: 'artfully draped ivory and gold baroque silk twill scarf', keywords: ['scarf', 'silk', 'fashion', 'editorial', 'luxury'] },
      { id: 'nb3-lux-fountain-pen', name: 'Lacquer Gold Fountain Pen', subject: 'black resin and 18k gold nib executive fountain pen angled gracefully', keywords: ['pen', 'executive', 'stationery', 'gold', 'luxury'] },
      { id: 'nb3-lux-cufflinks', name: 'Onyx & Gold Dress Cufflinks', subject: 'pair of polished black onyx and gold bezel luxury dress cufflinks', keywords: ['cufflinks', 'menswear', 'gold', 'onyx', 'luxury'] },
    ],
  },
  'afrofuturism-gold-2027': {
    packId: 'nb3-afrofuturism-gold-2027',
    packTitle: 'NB3 Afrofuturism & Royal Gold 3D',
    packBadge: 'NB3 AFRO',
    packAccent: '#f59e0b',
    category: 'trends-2027',
    items: [
      { id: 'nb3-afro-solar-crown', name: 'Kinetic Gold Solar Crown', subject: 'afrofuturist architectural 24k gold solar crown with geometric rays and obsidian inlay', keywords: ['afrofuturism', 'crown', 'gold', 'african', 'royal'] },
      { id: 'nb3-afro-talking-drum', name: 'Gilded Studio Talking Drum', subject: 'sculptural luxury wooden and brushed brass African talking drum with braided cords', keywords: ['drum', 'afrobeats', 'music', 'african', 'gold'] },
      { id: 'nb3-afro-cyber-mask', name: 'Obsidian & Gold Cyber Mask', subject: 'futuristic ceremonial mask crafted from matte obsidian carbon fiber and inlaid 24k gold filigree', keywords: ['mask', 'afrofuturism', 'sculpture', 'gold', 'art'] },
      { id: 'nb3-afro-kente-ribbon', name: 'Sculpted Metallic Kente Ribbon', subject: 'floating 3D ribbon wave woven in metallic gold, emerald, crimson, and obsidian geometric kente weave', keywords: ['kente', 'ribbon', 'textile', 'african', 'gold'] },
      { id: 'nb3-afro-cowrie-pendant', name: '24K Cast Cowrie Pendant', subject: 'oversized polished 24k gold cast cowrie shell pendant with emerald cabochon', keywords: ['cowrie', 'pendant', 'jewelry', 'african', 'gold'] },
      { id: 'nb3-afro-bronze-bust', name: 'Neo-Benin Chrome Bronze Bust', subject: 'contemporary museum-grade cast bronze and chrome sculptural royal portrait bust', keywords: ['bronze', 'bust', 'sculpture', 'art', 'african'] },
      { id: 'nb3-afro-vinyl-gold', name: 'Afrobeats Gold Record Disc', subject: 'iridescent gold plated 12-inch vinyl record with warm emerald center label', keywords: ['vinyl', 'afrobeats', 'music', 'gold', 'record'] },
      { id: 'nb3-afro-orbital-armillary', name: 'Gold Celestial Armillary Sphere', subject: 'engraved brass and obsidian futuristic celestial orbital sphere with glowing amber core', keywords: ['celestial', 'orbit', 'gold', 'futuristic', 'sphere'] },
      { id: 'nb3-afro-beaded-necklace', name: 'Coral & Gold Ceremonial Collar', subject: 'layered deep red coral bead and hammered gold architectural necklace collar', keywords: ['coral', 'beads', 'necklace', 'royal', 'african'] },
      { id: 'nb3-afro-palm-leaf-gold', name: 'Hammered Gold Palm Frond', subject: 'sculptural hammered 24k gold tropical palm frond leaf with satin highlights', keywords: ['palm', 'leaf', 'gold', 'tropical', 'editorial'] },
      { id: 'nb3-afro-visor-shades', name: 'Afrofuturist Gold Shield Visor', subject: 'wrap-around mirror gold futuristic fashion shield sunglasses', keywords: ['visor', 'sunglasses', 'afrofuturism', 'fashion', 'gold'] },
      { id: 'nb3-afro-terracotta-vase', name: 'Geometric Gold-Inlaid Vessel', subject: 'hand-thrown matte terracotta ceramic amphora vase with geometric gold kintsugi lines', keywords: ['ceramic', 'vase', 'terracotta', 'craft', 'gold'] },
    ],
  },
  'travel-aviation-resorts-2027': {
    packId: 'nb3-travel-aviation-2027',
    packTitle: 'NB3 Travel, Aviation & Resorts 3D',
    packBadge: 'NB3 TRAVEL',
    packAccent: '#0ea5e9',
    category: 'commerce-lifestyle',
    items: [
      { id: 'nb3-trv-aluminum-suitcase', name: 'Grooved Aluminum Carry-On', subject: 'luxury ribbed silver anodized aluminum carry-on suitcase with tan leather handles', keywords: ['suitcase', 'luggage', 'travel', 'aluminum', 'vacation'] },
      { id: 'nb3-trv-jet-model', name: 'Sleek White Private Jet', subject: 'minimalist sculpted white and chrome private business jet angled in flight', keywords: ['airplane', 'jet', 'aviation', 'travel', 'flight'] },
      { id: 'nb3-trv-passport-holder', name: 'Navy Leather Passport Folio', subject: 'pebbled navy leather passport cover with gold foil globe embossing and boarding pass peeking out', keywords: ['passport', 'travel', 'boarding', 'leather', 'flight'] },
      { id: 'nb3-trv-brass-compass', name: 'Navigator Brass Pocket Compass', subject: 'precision machined solid brass expedition compass with sapphire crystal dial', keywords: ['compass', 'navigation', 'travel', 'adventure', 'brass'] },
      { id: 'nb3-trv-beach-umbrella', name: 'Riviera Striped Beach Parasol', subject: 'Italian coastal terracotta and cream striped fringe beach umbrella', keywords: ['beach', 'umbrella', 'resort', 'summer', 'vacation'] },
      { id: 'nb3-trv-vintage-camera', name: 'Silver Rangefinder Travel Camera', subject: 'classic silver metal and black leather rangefinder travel camera with glass lens', keywords: ['camera', 'photography', 'travel', 'vintage', 'vacation'] },
      { id: 'nb3-trv-tropical-cocktail', name: 'Crystal Resort Sunset Cocktail', subject: 'chilled crystal hurricane glass tropical sunset cocktail with citrus wheel and condensation', keywords: ['cocktail', 'resort', 'summer', 'beach', 'drink'] },
      { id: 'nb3-trv-straw-hat', name: 'Woven Raffia Resort Sun Hat', subject: 'wide-brim woven raffia sun hat with black grosgrain ribbon band', keywords: ['hat', 'summer', 'beach', 'resort', 'fashion'] },
      { id: 'nb3-trv-globe-terrazzo', name: 'Architectural Brass Desk Globe', subject: 'matte cobalt and brushed brass minimalist luxury world globe on sleek stand', keywords: ['globe', 'world', 'travel', 'map', 'international'] },
      { id: 'nb3-trv-yacht-mini', name: 'Sculpted Superyacht Cruiser', subject: 'sleek white teak-deck luxury motor yacht sculptural 3D model', keywords: ['yacht', 'boat', 'ocean', 'luxury', 'resort'] },
      { id: 'nb3-trv-hotel-key', name: 'Grand Hotel Brass Key Fob', subject: 'vintage boutique grand hotel diamond-shaped emerald and brass room key tag', keywords: ['hotel', 'key', 'hospitality', 'boutique', 'travel'] },
      { id: 'nb3-trv-surfboard', name: 'Glossy Retro Twin-Fin Surfboard', subject: 'glossy resin coral and cream striped retro twin-fin surfboard', keywords: ['surfboard', 'beach', 'summer', 'ocean', 'travel'] },
    ],
  },
};

async function generateCloudPack(packKey) {
  const pack = CLOUD_GENERATION_PACKS[packKey];
  if (!pack) {
    console.error(`Unknown pack key "${packKey}". Available: ${Object.keys(CLOUD_GENERATION_PACKS).join(', ')}`);
    process.exit(1);
  }
  console.log(`\nGenerating cloud pack "${pack.packTitle}" (${pack.items.length} real NB3 3D cutouts, 0 local disk files)...`);

  let done = 0;
  for (const item of pack.items) {
    const prompt = `Single isolated 3D luxury commercial studio object: ${item.subject}. Centered cleanly with generous margin, crisp studio softbox rim lighting, rich tactile reflections, solid pure #00FF00 chroma green background, no text, no watermark, no floor shadow, clean product packshot.`;
    try {
      const gen = await falPost('fal-ai/nano-banana-3', {
        prompt,
        aspect_ratio: '1:1',
        num_images: 1,
        output_format: 'png',
      });
      const rawUrl = gen?.images?.[0]?.url || gen?.image?.url;
      if (!rawUrl) throw new Error('No image URL from nano-banana-3');

      const rmbg = await falPost('fal-ai/bria/background/remove', { image_url: rawUrl });
      const cutoutUrl = rmbg?.image?.url || rawUrl;

      const imgRes = await fetch(cutoutUrl);
      if (!imgRes.ok) throw new Error(`Cutout download failed (${imgRes.status})`);
      const rawBuf = Buffer.from(await imgRes.arrayBuffer());

      const { fullBuf, thumbBuf } = await makeThumbAndFullWebp(rawBuf);
      const fullUpload = await uploadBuffer(`nb3/${pack.packId}/full/${item.id}.webp`, fullBuf, 'image/webp');
      const thumbUpload = await uploadBuffer(`nb3/${pack.packId}/thumb/${item.id}.webp`, thumbBuf, 'image/webp');

      await upsertAssetRow({
        id: item.id,
        pack_id: pack.packId,
        pack_title: pack.packTitle,
        pack_badge: pack.packBadge,
        pack_accent: pack.packAccent,
        category: pack.category,
        name: item.name,
        prompt: item.subject,
        thumb_url: thumbUpload.url,
        full_url: fullUpload.url,
        storage_provider: fullUpload.provider,
        storage_key: fullUpload.key,
        width: 512,
        height: 512,
        keywords: [...item.keywords, '3d', 'nb3'],
        source_model: 'fal-ai/nano-banana-3',
        is_public: true,
      });

      done += 1;
      console.log(`  [${done}/${pack.items.length}] Uploaded ${item.id} -> ${fullUpload.provider} (${fullUpload.url})`);
    } catch (err) {
      console.error(`  [FAILED] ${item.id}: ${err.message}`);
    }
  }
  console.log(`Completed "${pack.packTitle}": ${done}/${pack.items.length} uploaded.`);
}

async function migrateLocalWebps() {
  const dirs = [
    { dir: path.join(ROOT, 'public/images/studio-2026'), packId: 'nb3-studio-2026-archive', packTitle: 'NB3 Studio 2026/27 Cloud Archive' },
    { dir: path.join(ROOT, 'public/images/studio-holiday-2027'), packId: 'nb3-holiday-2027-cloud', packTitle: 'NB3 Holiday & NYE 2027 Cloud Archive' },
  ];

  let uploadedCount = 0;
  for (const { dir, packId, packTitle } of dirs) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.webp'));
    console.log(`Migrating ${files.length} local WebPs from ${path.relative(ROOT, dir)}...`);
    for (const file of files) {
      const id = file.replace(/\.webp$/i, '');
      const rawBuf = fs.readFileSync(path.join(dir, file));
      const { fullBuf, thumbBuf } = await makeThumbAndFullWebp(rawBuf);
      const fullUpload = await uploadBuffer(`nb3/${packId}/full/${file}`, fullBuf, 'image/webp');
      const thumbUpload = await uploadBuffer(`nb3/${packId}/thumb/${file}`, thumbBuf, 'image/webp');
      const prettyName = id
        .replace(/^nb3-/, '')
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      await upsertAssetRow({
        id,
        pack_id: packId,
        pack_title: packTitle,
        pack_badge: 'NB3 3D',
        pack_accent: '#7c3aed',
        category: packId.includes('holiday') ? 'seasonal' : 'nb3-3d',
        name: prettyName,
        thumb_url: thumbUpload.url,
        full_url: fullUpload.url,
        storage_provider: fullUpload.provider,
        storage_key: fullUpload.key,
        width: 512,
        height: 512,
        keywords: [...id.split('-').filter((w) => w.length >= 2), '3d', 'nb3'],
        source_model: 'fal-ai/nano-banana-3',
        is_public: true,
      });
      uploadedCount += 1;
      if (uploadedCount % 25 === 0) {
        console.log(`  Migrated ${uploadedCount} WebPs...`);
      }
    }
  }
  console.log(`Migration finished: ${uploadedCount} NB3 WebPs indexed in studio_assets.`);
}

async function syncPackFromCatalogJson(targetPackId) {
  const catalogPath = path.join(ROOT, 'public/data/nb3-studio-packs.json');
  if (!fs.existsSync(catalogPath)) {
    throw new Error(`Catalog JSON not found at ${catalogPath}`);
  }
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const pack = (catalog.packs || []).find((p) => p.id === targetPackId);
  if (!pack) {
    const available = (catalog.packs || []).map((p) => p.id).slice(-12).join(', ');
    throw new Error(`Pack "${targetPackId}" not found in nb3-studio-packs.json. Recent packs: ${available}`);
  }
  console.log(`\nSyncing pack "${pack.title}" (${pack.id}) — ${pack.items.length} cutouts -> cloud storage...`);
  let synced = 0;
  for (const item of pack.items) {
    const relSrc = String(item.src || '').replace(/^\/+/, '');
    const filePath = path.join(ROOT, 'public', relSrc);
    if (!fs.existsSync(filePath)) {
      console.warn(`  [SKIP] Missing file on disk: ${filePath}`);
      continue;
    }
    const rawBuf = fs.readFileSync(filePath);
    const { fullBuf, thumbBuf } = await makeThumbAndFullWebp(rawBuf);
    const fullUpload = await uploadBuffer(`nb3/${pack.id}/full/${item.id}.webp`, fullBuf, 'image/webp');
    const thumbUpload = await uploadBuffer(`nb3/${pack.id}/thumb/${item.id}.webp`, thumbBuf, 'image/webp');
    await upsertAssetRow({
      id: item.id,
      pack_id: pack.id,
      pack_title: pack.title,
      pack_badge: pack.badge || 'NB3 3D',
      pack_accent: pack.accentColor || '#7c3aed',
      category: 'nb3-3d',
      name: item.name,
      thumb_url: thumbUpload.url,
      full_url: fullUpload.url,
      storage_provider: fullUpload.provider,
      storage_key: fullUpload.key,
      width: 512,
      height: 512,
      keywords: Array.isArray(item.keywords) ? item.keywords : ['3d', 'nb3'],
      source_model: 'nano-banana-3',
      is_public: true,
    });
    synced += 1;
    if (synced % 10 === 0 || synced === pack.items.length) {
      console.log(`  Synced ${synced}/${pack.items.length} cutouts (${item.id}) -> ${fullUpload.provider}`);
    }
  }
  console.log(`Completed pack sync for "${pack.id}": ${synced}/${pack.items.length} uploaded and indexed.`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--list-packs') || args.length === 0) {
    console.log('Available zero-disk cloud NB3 packs:');
    for (const [key, pack] of Object.entries(CLOUD_GENERATION_PACKS)) {
      console.log(`  - ${key}: ${pack.packTitle} (${pack.items.length} cutouts)`);
    }
    console.log('\nActive storage provider:', getR2Config() ? 'Cloudflare R2' : getSupabaseConfig() ? 'Supabase Storage' : 'NOT CONFIGURED');
    return;
  }

  const syncPackArg = args.find((a) => a.startsWith('--sync-pack='));
  if (syncPackArg) {
    const packIds = syncPackArg
      .slice('--sync-pack='.length)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const packId of packIds) {
      await syncPackFromCatalogJson(packId);
    }
    return;
  }

  if (args.includes('--migrate-local')) {
    await migrateLocalWebps();
    return;
  }

  if (args.includes('--generate-all')) {
    for (const key of Object.keys(CLOUD_GENERATION_PACKS)) {
      await generateCloudPack(key);
    }
    return;
  }

  const packArg = args.find((a) => a.startsWith('--generate-pack='));
  if (packArg) {
    const packKey = packArg.slice('--generate-pack='.length).trim();
    await generateCloudPack(packKey);
    return;
  }

  console.error('Unrecognized arguments. Use --list-packs, --migrate-local, --generate-pack=<key>, or --generate-all.');
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
