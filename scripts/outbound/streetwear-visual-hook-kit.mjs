#!/usr/bin/env node
/**
 * Kreathief Visual-Hook Outbound Kit for Indie Streetwear Brands
 *
 * Workflow:
 *   1. Enrich up to 50 public Shopify streetwear storefronts (optional --scrape flag):
 *      reads public storefront homepage/products.json metadata to detect brand logo + public contact email.
 *   2. Render 1 custom 450GSM Heavyweight Hoodie PNG mockup per brand via Sharp (1080x1350 4:5).
 *   3. Build 25-email/day rate-limited outreach batches (Day 1: 1-25, Day 2: 26-50)
 *      with personalized HTML previews, CSV queue, and strict secondary-domain guard.
 *
 * Usage:
 *   node scripts/outbound/streetwear-visual-hook-kit.mjs --limit=50
 *   node scripts/outbound/streetwear-visual-hook-kit.mjs --scrape --limit=50
 *   node scripts/outbound/streetwear-visual-hook-kit.mjs --send --batch=1   (requires RESEND_API_KEY + OUTBOUND_SECONDARY_FROM)
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const DEFAULT_INPUT = path.join(ROOT_DIR, 'scripts', 'outbound', 'streetwear-stores-50.json');
const OUTPUT_DIR = path.join(ROOT_DIR, 'output', 'outbound-streetwear');
const MOCKUPS_DIR = path.join(OUTPUT_DIR, 'mockups');
const PREVIEWS_DIR = path.join(OUTPUT_DIR, 'email-previews');
const MAX_DAILY_SEND = 25;

function parseArgs(argv) {
  const args = {
    input: DEFAULT_INPUT,
    limit: 50,
    scrape: false,
    send: false,
    batch: 1,
    mockupBaseUrl: process.env.OUTBOUND_MOCKUP_CDN_BASE || 'https://www.kreathief.com/outbound-previews',
  };
  for (const raw of argv) {
    if (raw === '--scrape') {
      args.scrape = true;
    } else if (raw === '--send') {
      args.send = true;
    } else if (raw.startsWith('--limit=')) {
      args.limit = Math.max(1, Math.min(50, Number(raw.split('=')[1]) || 50));
    } else if (raw.startsWith('--batch=')) {
      args.batch = Math.max(1, Number(raw.split('=')[1]) || 1);
    } else if (raw.startsWith('--input=')) {
      args.input = path.resolve(raw.split('=')[1]);
    } else if (raw.startsWith('--cdn=')) {
      args.mockupBaseUrl = raw.split('=')[1].replace(/\/$/, '');
    }
  }
  return args;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCsv(str) {
  const s = String(str ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function fetchWithTimeout(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'KreathiefStudioResearchBot/1.0 (+https://www.kreathief.com)',
        Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Enriches a single public Shopify storefront using public homepage + /products.json metadata only.
 */
export async function enrichPublicShopifyStore(store) {
  const baseUrl = `https://${store.domain}`;
  const enriched = {
    ...store,
    shopifyDetected: false,
    logoUrl: null,
    contactEmail: `hello@${store.domain}`,
    emailSource: 'fallback_role',
    sampleProductTitle: null,
  };

  try {
    const prodRes = await fetchWithTimeout(`${baseUrl}/products.json?limit=2`, 5000);
    if (prodRes.ok) {
      const json = await prodRes.json().catch(() => null);
      if (json && Array.isArray(json.products)) {
        enriched.shopifyDetected = true;
        enriched.sampleProductTitle = json.products[0]?.title || null;
      }
    }
  } catch {
    // Public products.json not available or timed out
  }

  try {
    const htmlRes = await fetchWithTimeout(baseUrl, 5000);
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      if (/cdn\.shopify\.com|Shopify\.shop/i.test(html)) {
        enriched.shopifyDetected = true;
      }
      const mailMatch = html.match(/mailto:([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i);
      if (mailMatch && mailMatch[1] && !/noreply|no-reply|privacy|sentry|shopify/i.test(mailMatch[1])) {
        enriched.contactEmail = mailMatch[1].toLowerCase();
        enriched.emailSource = 'public_homepage';
      }
      const logoImgMatch =
        html.match(/<img[^>]+(?:class|alt|id)=["'][^"']*logo[^"']*["'][^>]+src=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
      if (logoImgMatch && logoImgMatch[1]) {
        const rawSrc = logoImgMatch[1].trim();
        enriched.logoUrl = rawSrc.startsWith('//')
          ? `https:${rawSrc}`
          : rawSrc.startsWith('/')
            ? `${baseUrl}${rawSrc}`
            : rawSrc;
      }
    }
  } catch {
    // Ignore unreachable store in batch enrichment
  }

  return enriched;
}

/**
 * Generates a realistic 1080x1350 (4:5) 450GSM Heavyweight Boxy Hoodie visual-hook PNG via Sharp.
 */
export async function render450GsmHoodieMockup(store, outPath) {
  const brandUpper = escapeXml(store.brand.toUpperCase());
  const tagline = escapeXml(store.tagline || `450GSM HEAVYWEIGHT · ${store.city.toUpperCase()}`);
  const finish = escapeXml(store.finish || 'Puff Ink');
  const domain = escapeXml(store.domain);
  const garment = store.garmentColor || '#1A1B1F';
  const accent = store.accentColor || '#F5F2EB';

  const words = store.brand.toUpperCase().split(/\s+/).filter(Boolean);
  const monogram = escapeXml(
    words.length >= 2 ? `${words[0][0]}${words[1][0]}` : store.brand.toUpperCase().slice(0, 2)
  );
  const chestFontSize = brandUpper.length > 16 ? 30 : brandUpper.length > 11 ? 38 : 46;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <defs>
    <radialGradient id="studioBg" cx="50%" cy="40%" r="65%">
      <stop offset="0%" stop-color="#1E1F26"/>
      <stop offset="65%" stop-color="#0E0F14"/>
      <stop offset="100%" stop-color="#07070A"/>
    </radialGradient>
    <linearGradient id="hoodieShade" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.11"/>
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.02"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.34"/>
    </linearGradient>
    <linearGradient id="sleeveShadowL" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="sleeveShadowR" x1="100%" y1="0%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <filter id="dropShadow" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="38" stdDeviation="34" flood-color="#000000" flood-opacity="0.72"/>
    </filter>
    <filter id="fabricGrain">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="saturate" values="0" in="noise" result="gray"/>
      <feComponentTransfer in="gray" result="soft">
        <feFuncA type="linear" slope="0.085"/>
      </feComponentTransfer>
      <feComposite in="soft" in2="SourceGraphic" operator="in"/>
    </filter>
    <filter id="puffEmboss" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-color="#000000" flood-opacity="0.55"/>
    </filter>
  </defs>

  <!-- Studio Cyclorama Background -->
  <rect width="1080" height="1350" fill="url(#studioBg)"/>
  <ellipse cx="540" cy="1125" rx="340" ry="44" fill="#000000" opacity="0.58"/>

  <!-- Top Editorial Metadata Rail -->
  <text x="72" y="76" fill="#A1A1AA" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="4">KREATHIEF MOCKUP STUDIO · 450GSM HEAVYWEIGHT</text>
  <rect x="850" y="54" width="158" height="32" rx="16" fill="#FFFFFF" fill-opacity="0.08" stroke="#FFFFFF" stroke-opacity="0.18"/>
  <text x="929" y="75" text-anchor="middle" fill="#F4F4F5" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="1.5">${finish.toUpperCase()}</text>

  <!-- 450GSM Boxy Heavyweight Hoodie Silhouette -->
  <g filter="url(#dropShadow)">
    <!-- Left Dropped Sleeve -->
    <path d="M 326 276 C 244 294 188 370 156 540 L 122 864 C 118 892 132 912 162 916 L 244 920 C 266 920 278 906 282 882 L 318 576 Z" fill="${garment}"/>
    <path d="M 326 276 C 244 294 188 370 156 540 L 122 864 C 118 892 132 912 162 916 L 244 920 C 266 920 278 906 282 882 L 318 576 Z" fill="url(#sleeveShadowL)"/>

    <!-- Right Dropped Sleeve -->
    <path d="M 754 276 C 836 294 892 370 924 540 L 958 864 C 962 892 948 912 918 916 L 836 920 C 814 920 802 906 798 882 L 762 576 Z" fill="${garment}"/>
    <path d="M 754 276 C 836 294 892 370 924 540 L 958 864 C 962 892 948 912 918 916 L 836 920 C 814 920 802 906 798 882 L 762 576 Z" fill="url(#sleeveShadowR)"/>

    <!-- Boxy Torso Body -->
    <path d="M 322 270 L 424 236 L 656 236 L 758 270 L 796 540 L 786 1020 C 786 1054 764 1074 726 1076 L 354 1076 C 316 1074 294 1054 294 1020 L 284 540 Z" fill="${garment}"/>
    <path d="M 322 270 L 424 236 L 656 236 L 758 270 L 796 540 L 786 1020 C 786 1054 764 1074 726 1076 L 354 1076 C 316 1074 294 1054 294 1020 L 284 540 Z" fill="url(#hoodieShade)"/>

    <!-- Double-Lined Heavyweight Hood -->
    <path d="M 404 246 C 386 164 446 118 540 118 C 634 118 694 164 676 246 C 646 286 604 316 540 316 C 476 316 434 286 404 246 Z" fill="${garment}" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="2"/>
    <path d="M 446 242 C 446 184 484 156 540 156 C 596 156 634 184 634 242 C 614 276 584 296 540 296 C 496 296 466 276 446 242 Z" fill="#0B0B0F" opacity="0.58"/>

    <!-- Neck Woven Tag -->
    <rect x="506" y="246" width="68" height="24" rx="3" fill="#121216" stroke="${accent}" stroke-opacity="0.45" stroke-width="1"/>
    <text x="540" y="262" text-anchor="middle" fill="${accent}" font-family="DejaVu Sans, Arial, sans-serif" font-size="10" font-weight="700" letter-spacing="1.5">450GSM</text>

    <!-- Subtle Vertical Heavy Fleece Folds -->
    <path d="M 378 360 C 372 560 368 780 374 995" stroke="#000000" stroke-opacity="0.22" stroke-width="10" fill="none"/>
    <path d="M 702 360 C 708 560 712 780 706 995" stroke="#000000" stroke-opacity="0.22" stroke-width="10" fill="none"/>
    <path d="M 426 330 C 420 480 424 660 428 820" stroke="#FFFFFF" stroke-opacity="0.045" stroke-width="8" fill="none"/>
    <path d="M 654 330 C 660 480 656 660 652 820" stroke="#FFFFFF" stroke-opacity="0.045" stroke-width="8" fill="none"/>

    <!-- Kangaroo Pocket -->
    <path d="M 396 766 L 684 766 L 718 968 L 362 968 Z" fill="#000000" fill-opacity="0.16" stroke="#FFFFFF" stroke-opacity="0.09" stroke-width="2"/>
    <path d="M 396 766 L 362 968" stroke="#000000" stroke-opacity="0.4" stroke-width="4"/>
    <path d="M 684 766 L 718 968" stroke="#000000" stroke-opacity="0.4" stroke-width="4"/>

    <!-- Ribbed Waistband & Sleeve Cuffs -->
    <rect x="302" y="998" width="476" height="78" rx="18" fill="#000000" fill-opacity="0.22" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5"/>
    <rect x="128" y="852" width="146" height="66" rx="14" fill="#000000" fill-opacity="0.24" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5"/>
    <rect x="806" y="852" width="146" height="66" rx="14" fill="#000000" fill-opacity="0.24" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5"/>
  </g>

  <!-- Center-Chest Brand Artwork Print Zone (Puff Ink / Embroidery Finish) -->
  <g filter="url(#puffEmboss)" opacity="0.93">
    <!-- Arch Emblem Crest -->
    <circle cx="540" cy="462" r="48" fill="none" stroke="${accent}" stroke-width="3.5" stroke-opacity="0.92"/>
    <circle cx="540" cy="462" r="39" fill="none" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.45" stroke-dasharray="4 4"/>
    <text x="540" y="476" text-anchor="middle" fill="${accent}" font-family="DejaVu Sans, Arial, sans-serif" font-size="36" font-weight="800" letter-spacing="2">${monogram}</text>

    <!-- Main Brand Wordmark -->
    <text x="540" y="568" text-anchor="middle" fill="${accent}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${chestFontSize}" font-weight="800" letter-spacing="5">${brandUpper}</text>

    <!-- Rule + Tagline -->
    <line x1="416" y1="590" x2="664" y2="590" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.5"/>
    <text x="540" y="618" text-anchor="middle" fill="${accent}" fill-opacity="0.82" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="3.5">${tagline}</text>
  </g>

  <!-- Sleeve Patch Secondary Zone -->
  <g opacity="0.82">
    <rect x="164" y="616" width="84" height="32" rx="6" fill="none" stroke="${accent}" stroke-opacity="0.7" stroke-width="1.5"/>
    <text x="206" y="637" text-anchor="middle" fill="${accent}" font-family="DejaVu Sans, Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="2">${monogram} · 01</text>
  </g>

  <!-- Subtle Heavyweight Cotton Grain Pass -->
  <rect x="120" y="120" width="840" height="970" fill="#FFFFFF" filter="url(#fabricGrain)" opacity="0.55"/>

  <!-- Bottom Editorial Footer Strip -->
  <rect x="64" y="1194" width="952" height="96" rx="20" fill="#111218" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1.5"/>
  <text x="98" y="1234" fill="#FFFFFF" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="800" letter-spacing="0.5">Custom 450GSM Preview for ${brandUpper}</text>
  <text x="98" y="1264" fill="#A1A1AA" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="500">${domain} · Dual-zone chest + sleeve · Export 4 colorways + Shopify ZIP free at kreathief.com</text>
  <rect x="826" y="1222" width="156" height="40" rx="20" fill="#FFFFFF"/>
  <text x="904" y="1247" text-anchor="middle" fill="#09090B" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1">KREATHIEF</text>
</svg>`;

  await sharp(Buffer.from(svg)).png({ compressionLevel: 8 }).toFile(outPath);
  return outPath;
}

export function buildPersonalizedStreetwearEmail(store, mockupPreviewUrl) {
  const subject = `Rendered a 450GSM hoodie mockup for ${store.brand} (8s in Kreathief)`;
  const unsubscribeUrl = `https://www.kreathief.com/unsubscribe?email=${encodeURIComponent(store.contactEmail)}`;
  const toolUrl = `https://www.kreathief.com/tools/450gsm-hoodie-mockup?utm_source=outbound&utm_medium=email&utm_campaign=streetwear_50&brand=${encodeURIComponent(store.slug)}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>${escapeXml(subject)}</title></head>
<body style="margin:0;padding:24px;background:#07070A;color:#F5F5F2;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:580px;margin:0 auto;background:#0E0F14;border:1px solid #24242E;border-radius:16px;padding:28px;">
    <div style="font-size:11px;letter-spacing:2px;color:#10B981;font-weight:700;text-transform:uppercase;margin-bottom:12px;">
      KREATHIEF MOCKUP STUDIO · 450GSM STREETWEAR PREVIEW
    </div>
    <h1 style="margin:0 0 12px 0;font-size:24px;line-height:1.2;color:#FFFFFF;">
      Made a quick 450GSM hoodie mockup for ${escapeXml(store.brand)}
    </h1>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#C4C4CC;">
      Hi ${escapeXml(store.brand)} team, I saw your storefront (${escapeXml(store.domain)}) and dropped your mark onto a 450GSM boxy heavyweight hoodie blank with ${escapeXml(store.finish || 'Puff Ink')} finish + sleeve patch in Kreathief — took 8 seconds with zero Photoshop PSDs.
    </p>
    <div style="margin:0 0 18px 0;border:1px solid #2A2A34;border-radius:12px;overflow:hidden;background:#09090D;">
      <img src="${escapeXml(mockupPreviewUrl)}" alt="${escapeXml(store.brand)} 450GSM Hoodie Mockup" style="display:block;width:100%;height:auto;" />
    </div>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#C4C4CC;">
      You can swap colorways, toggle acid wash / cotton grain, and export a 1-click Shopify ZIP (1:1 Main + 4:5 IG Feed + 9:16 Story + 4 colorways) free with zero watermarks.
    </p>
    <a href="${toolUrl}" style="display:inline-block;background:#FFFFFF;color:#09090B;text-decoration:none;font-weight:800;font-size:13px;padding:12px 22px;border-radius:999px;">
      Open 450GSM Hoodie Studio Free -&gt;
    </a>
    <p style="margin:20px 0 0 0;font-size:13px;color:#A1A1AA;">
      Want the editable 4-colorway Remix link for ${escapeXml(store.brand)}? Just reply "REMIX".<br /><br />
      <strong style="color:#FFFFFF;">Sulaiman Adebayo</strong><br />
      Founder, Kreathief (Street Heart Technologies)
    </p>
    <hr style="border:0;border-top:1px solid #22222C;margin:20px 0;" />
    <p style="margin:0;font-size:11px;color:#71717A;">
      Sent from a dedicated secondary outreach domain. <a href="${unsubscribeUrl}" style="color:#A1A1AA;">Unsubscribe</a>
    </p>
  </div>
</body>
</html>`;

  const text = [
    `Hi ${store.brand} team,`,
    '',
    `I saw ${store.domain} and dropped your mark onto a 450GSM boxy heavyweight hoodie blank (${store.finish || 'Puff Ink'} + sleeve patch) in Kreathief — took 8 seconds with zero Photoshop PSDs.`,
    '',
    `Custom mockup preview: ${mockupPreviewUrl}`,
    `Try the 450GSM Hoodie Studio free (zero watermarks): ${toolUrl}`,
    '',
    `Want the 1-click editable 4-colorway Remix link for ${store.brand}? Reply "REMIX".`,
    '',
    'Sulaiman Adebayo',
    'Founder, Kreathief (Street Heart Technologies)',
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n');

  return { subject, html, text, unsubscribeUrl };
}

/**
 * Splits processed stores into strict 25-email/day batches for safe secondary-domain sending.
 */
export function buildDailyOutreachBatches(records, maxPerDay = MAX_DAILY_SEND) {
  const safeCap = Math.max(1, Math.min(MAX_DAILY_SEND, maxPerDay));
  const batches = [];
  for (let i = 0; i < records.length; i += safeCap) {
    const slice = records.slice(i, i + safeCap);
    const dayNumber = Math.floor(i / safeCap) + 1;
    batches.push({
      batchNumber: dayNumber,
      dayLabel: `Day ${dayNumber} (${slice.length} emails max)`,
      recommendedWindow: '09:30–14:30 recipient local time (90s–180s randomized spacing)',
      count: slice.length,
      recipients: slice,
    });
  }
  return batches;
}

async function sendBatch(batch, fromAddress) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('Missing RESEND_API_KEY. Aborting --send.');
  }
  if (!fromAddress || /@kreathief\.com\b/i.test(fromAddress)) {
    throw new Error(
      'OUTBOUND_SECONDARY_FROM must be set to a dedicated secondary domain (e.g. "Sulaiman <sulaiman@trykreathief.com>"), never primary @kreathief.com.'
    );
  }
  const replyTo = process.env.OUTBOUND_REPLY_TO || 'sulaiman@kreathief.com';
  const capped = batch.recipients.slice(0, MAX_DAILY_SEND);
  let sent = 0;
  for (const rec of capped) {
    const email = buildPersonalizedStreetwearEmail(rec, rec.mockupPreviewUrl);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [rec.contactEmail],
        reply_to: replyTo,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: {
          'List-Unsubscribe': `<${email.unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error(`[FAIL] ${rec.brand} (${rec.contactEmail}): HTTP ${res.status} ${errText.slice(0, 140)}`);
    } else {
      sent += 1;
      console.log(`[SENT ${sent}/${capped.length}] ${rec.brand} -> ${rec.contactEmail}`);
    }
    // 90s–150s randomized jitter spacing between sends for inbox deliverability
    const jitterMs = 90_000 + Math.floor(Math.random() * 60_000);
    await new Promise((r) => setTimeout(r, jitterMs));
  }
  return sent;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rawStores = JSON.parse(fs.readFileSync(args.input, 'utf8'));
  const targetStores = rawStores.slice(0, args.limit);

  fs.mkdirSync(MOCKUPS_DIR, { recursive: true });
  fs.mkdirSync(PREVIEWS_DIR, { recursive: true });

  const processed = [];
  for (let i = 0; i < targetStores.length; i += 1) {
    const base = targetStores[i];
    const store = args.scrape
      ? await enrichPublicShopifyStore(base)
      : {
          ...base,
          shopifyDetected: true,
          logoUrl: null,
          contactEmail: base.contactEmail || `hello@${base.domain}`,
          emailSource: base.contactEmail ? 'seed' : 'fallback_role',
        };

    const mockupFileName = `${store.slug}-450gsm-hoodie.png`;
    const mockupAbsPath = path.join(MOCKUPS_DIR, mockupFileName);
    await render450GsmHoodieMockup(store, mockupAbsPath);

    const mockupPreviewUrl = `${args.mockupBaseUrl}/${mockupFileName}`;
    const emailPayload = buildPersonalizedStreetwearEmail(store, mockupPreviewUrl);
    fs.writeFileSync(path.join(PREVIEWS_DIR, `${store.slug}.html`), emailPayload.html, 'utf8');

    processed.push({
      index: i + 1,
      slug: store.slug,
      brand: store.brand,
      domain: store.domain,
      city: store.city,
      region: store.region,
      finish: store.finish || 'Puff Ink',
      contactEmail: store.contactEmail,
      emailSource: store.emailSource,
      shopifyDetected: store.shopifyDetected,
      logoUrl: store.logoUrl,
      mockupLocalPath: mockupAbsPath,
      mockupPreviewUrl,
      subject: emailPayload.subject,
    });
  }

  const batches = buildDailyOutreachBatches(processed, MAX_DAILY_SEND);
  const manifestPath = path.join(OUTPUT_DIR, 'campaign-batches.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalStores: processed.length,
        maxEmailsPerDay: MAX_DAILY_SEND,
        recommendedSecondaryDomain: 'sulaiman@trykreathief.com (SPF + DKIM + DMARC verified, warmed 14 days)',
        batches,
      },
      null,
      2
    ),
    'utf8'
  );

  const csvHeader = [
    'batch_day',
    'brand',
    'domain',
    'city',
    'region',
    'contact_email',
    'email_source',
    'finish',
    'subject',
    'mockup_preview_url',
    'mockup_local_file',
  ].join(',');
  const csvLines = [csvHeader];
  for (const batch of batches) {
    for (const r of batch.recipients) {
      csvLines.push(
        [
          batch.batchNumber,
          r.brand,
          r.domain,
          r.city,
          r.region,
          r.contactEmail,
          r.emailSource,
          r.finish,
          r.subject,
          r.mockupPreviewUrl,
          r.mockupLocalPath,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
  }
  const csvPath = path.join(OUTPUT_DIR, 'campaign-queue.csv');
  fs.writeFileSync(csvPath, csvLines.join('\n'), 'utf8');

  console.log(
    `[Kreathief Streetwear Visual-Hook Kit] Rendered ${processed.length} custom 450GSM hoodie mockups -> ${MOCKUPS_DIR}`
  );
  console.log(`[Batches] ${batches.length} daily batches (strict cap: ${MAX_DAILY_SEND}/day) -> ${manifestPath}`);
  console.log(`[CSV Queue] ${csvPath}`);

  if (args.send) {
    const selected = batches.find((b) => b.batchNumber === args.batch);
    if (!selected) {
      throw new Error(`Batch ${args.batch} not found (available: 1..${batches.length}).`);
    }
    const sent = await sendBatch(selected, process.env.OUTBOUND_SECONDARY_FROM || '');
    console.log(`[Done] Sent ${sent} visual-hook emails in Batch ${args.batch}.`);
  } else {
    console.log('[Dry-Run] Zero emails sent. Review HTML previews & mockups before running --send --batch=1.');
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isDirectRun) {
  main().catch((err) => {
    console.error('[Streetwear Outbound Kit Error]', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
