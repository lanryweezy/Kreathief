/**
 * Generate real, DM-ready 1080x1350 PNG visual ad cards + editable SVG + 12-angle Meta Ads CSVs
 * + ready-to-send outreach notes for top warm Kreathief sales prospects using the live standalone
 * MCP server (`dist-server/server.mjs`) and `sharp`.
 *
 * Usage:
 *   node scripts/sales/generate-prospect-samples.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import sharp from 'sharp';

const ROOT = process.cwd();
const OUT_ROOT = path.join(ROOT, 'sales-ops', 'samples');
const PORT = 3488;
const MCP_URL = `http://127.0.0.1:${PORT}/api/mcp`;

const PROSPECTS = [
  {
    slug: 'dang-lifestyle',
    decisionMaker: 'Ifedayo Agoro',
    company: 'Dang! Lifestyle',
    channel: 'LinkedIn / Instagram DM',
    brandName: 'DANG! LIFESTYLE',
    productName: 'Ageless Glow Vitamin C & Niacinamide Serum',
    headline: 'Glass skin clarity engineered for melanin-rich skin.',
    offerPrice: '₦28,500',
    compareAt: '₦36,000',
    ctaText: 'SHOP SERUM NOW',
    productUrl: 'danglifestyle.com/serum',
    styleId: 'luxury-editorial',
    palette: { bg: '#0D0B0E', card: '#17131A', accent: '#F59E0B', text: '#FAF7F2', muted: '#B8B0A4' },
    dmNote:
      'Hi Ifedayo, huge respect for how you built Dang! Lifestyle. I build Kreathief in Lagos — a browser design studio that turns 1 product photo into 12 editable Meta/IG ad angles with Naira pricing, layered PSD, and 300 DPI CMYK print exports. Attached a sample ad card + 12-angle Meta Ads CSV built for Dang! Lifestyle so your team can see the exact output. Happy to send the editable canvas link or run a 10-minute live session with your marketing team.',
  },
  {
    slug: 'daniel-onitilo-studio',
    decisionMaker: 'Daniel Onitilo',
    company: 'Daniel Onitilo Brand & Motion Studio',
    channel: 'LinkedIn DM',
    brandName: 'NUNK STUDIO',
    productName: 'Botanical Odor-Neutralizing Spray & Grooming Kit',
    headline: 'Zero synthetic cover-ups. Clean botanical odor neutralizer.',
    offerPrice: '$42',
    compareAt: '$58',
    ctaText: 'ORDER STARTER KIT',
    productUrl: 'nunk.shop/kit',
    styleId: 'swiss-minimal',
    palette: { bg: '#0B0D10', card: '#14181F', accent: '#E5E7EB', text: '#FFFFFF', muted: '#9CA3AF' },
    dmNote:
      'Hey Daniel, loved your NUNK logo-to-packaging breakdown on LinkedIn. I build Kreathief right here in Lagos (editable browser studio with Pen Tool, Vector Booleans, layered PSD, 300 DPI CMYK PDF, and 12-angle ad packs). Attached a sample NUNK-style US startup launch card + 12-angle Meta CSV so you can inspect the layer structure. Would love brutal feedback from your 7-person team and happy to give your crew free Studio Pro access on a live client sprint.',
  },
  {
    slug: 'isazeni-solutions',
    decisionMaker: 'Isazeni Business Desk',
    company: 'Isazeni Solutions (Kampala)',
    channel: 'WhatsApp / Email',
    brandName: 'ISAZENI PRINT',
    productName: 'Corporate Roll-Up Banners, Flyers & Branded Merch Pack',
    headline: 'Press-ready 300 DPI corporate branding delivered in 24 hours.',
    offerPrice: '$95',
    compareAt: '$140',
    ctaText: 'REQUEST PRINT QUOTE',
    productUrl: 'isazeni.com/branding',
    styleId: 'bold-direct-response',
    palette: { bg: '#090D14', card: '#121A26', accent: '#38BDF8', text: '#F8FAFC', muted: '#94A3B8' },
    dmNote:
      'Hello Isazeni Solutions team, saw your branding and print catalog in Kampala (roll-up banners, flyers, certificates, business cards). We built Kreathief as a browser-native CorelDRAW & Canva production alternative with Pen Tool, Vector Booleans, layered PSD, and 300 DPI FOGRA39 CMYK PDF with bleed & crop marks. Attached a sample promotional card + 12-angle Meta Ads CSV generated in under 30 seconds — happy to show your design team live in 10 minutes.',
  },
  {
    slug: 'the-entropy',
    decisionMaker: 'Ranjana Jha',
    company: 'The Entropy (Growth Agency)',
    channel: 'LinkedIn DM',
    brandName: 'THE ENTROPY',
    productName: 'Multi-Client 12-Angle Paid Social Creative Sprint',
    headline: 'Ship 12 editable Meta ad angles per client in 5 minutes.',
    offerPrice: '$199/mo',
    compareAt: '$1,500',
    ctaText: 'BOOK 10-MIN DEMO',
    productUrl: 'kreathief.com/for/ecommerce-dtc',
    styleId: 'bold-direct-response',
    palette: { bg: '#0B0B10', card: '#151520', accent: '#FBBF24', text: '#FFFFFF', muted: '#A1A1AA' },
    dmNote:
      'Hi Ranjana, great breakdown on bootstrapped profitable companies today. Running growth across 50+ brands means static ad creative bottlenecks add up fast. We built Kreathief so growth teams turn 1 client product photo into 12 editable Meta/IG ad angles + Meta Ads CSV + layered PSDs (no flat AI lock-in). Attached a sample output card + CSV — open to a quick 10-minute live demo for your creative team?',
  },
  {
    slug: 'gamoventure',
    decisionMaker: 'Gaurav Abhiman Mahajan',
    company: 'Gamoventure',
    channel: 'LinkedIn DM',
    brandName: 'GAMOVENTURE',
    productName: 'Interactive Brand Systems & Campaign Handoff Pack',
    headline: 'Editable SVG, motion, and MCP workflows for modern brand studios.',
    offerPrice: '30 MCP Tools',
    compareAt: 'Zero Lock-In',
    ctaText: 'EXPLORE MCP STUDIO',
    productUrl: 'kreathief.com/mcp',
    styleId: 'swiss-minimal',
    palette: { bg: '#09090D', card: '#13131C', accent: '#34D399', text: '#F4F4F5', muted: '#A1A1AA' },
    dmNote:
      'Hey Gaurav, loved the live 3D GLaDOS Linux rig post. Since Gamoventure builds brand systems and Next.js/WebGL sites, thought you would appreciate Kreathief — a browser design studio with Vector Booleans, HTML/Lottie motion export, and a 30-tool Streamable HTTP MCP server (kreathief.com/api/mcp) that outputs editable multi-layer canvases instead of flat JPEGs. Attached a quick sample pack generated via MCP — would love your take.',
  },
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text, maxChars) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = w;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

function buildEditorialSampleSvg(prospect, angles) {
  const { bg, card, accent, text, muted } = prospect.palette;
  const headlineLines = wrapLines(prospect.headline, 24);
  const topAngles = (angles || []).slice(0, 3);

  const headlineTspans = headlineLines
    .map((line, idx) => `<tspan x="88" dy="${idx === 0 ? 0 : 78}">${escapeXml(line)}</tspan>`)
    .join('');

  const angleCards = topAngles
    .map((a, idx) => {
      const y = 780 + idx * 116;
      const num = String(idx + 1).padStart(2, '0');
      const label = escapeXml(a.angleName || a.framework || `Angle ${num}`);
      const placement = escapeXml(`${a.aspectLabel || '4:5'} · ${a.placement || 'Meta & IG'}`);
      return `
  <rect x="88" y="${y}" width="904" height="94" rx="18" fill="${card}" stroke="#27272A" stroke-width="2" />
  <text x="122" y="${y + 42}" fill="${accent}" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="2">ANGLE ${num} · ${placement}</text>
  <text x="122" y="${y + 74}" fill="${text}" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700">${label}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}" />
      <stop offset="100%" stop-color="#050507" />
    </linearGradient>
  </defs>
  <rect width="1080" height="1350" fill="url(#bgGrad)" />
  <rect x="44" y="44" width="992" height="1262" rx="36" fill="none" stroke="#27272A" stroke-width="2" />

  <!-- Top Brand + Editable Proof Pill -->
  <text x="88" y="122" fill="${accent}" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" letter-spacing="4">${escapeXml(prospect.brandName)}</text>
  <rect x="650" y="88" width="342" height="48" rx="24" fill="${card}" stroke="${accent}" stroke-width="1.5" />
  <text x="821" y="119" text-anchor="middle" fill="${text}" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="700" letter-spacing="1.5">12 EDITABLE AD ANGLES</text>

  <!-- Main Headline -->
  <text x="88" y="250" fill="${text}" font-family="Arial, Helvetica, sans-serif" font-size="68" font-weight="900">${headlineTspans}</text>

  <!-- Product Subtitle -->
  <text x="88" y="565" fill="${muted}" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="400">${escapeXml(prospect.productName.slice(0, 56))}</text>

  <!-- Price Anchor & CTA Strip -->
  <rect x="88" y="618" width="420" height="106" rx="22" fill="${card}" stroke="${accent}" stroke-width="2" />
  <text x="122" y="656" fill="${muted}" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="700" letter-spacing="2">OFFER · COMPARE ${escapeXml(prospect.compareAt)}</text>
  <text x="122" y="700" fill="${accent}" font-family="Arial, Helvetica, sans-serif" font-size="38" font-weight="900">${escapeXml(prospect.offerPrice)}</text>

  <rect x="536" y="618" width="456" height="106" rx="22" fill="${accent}" />
  <text x="764" y="681" text-anchor="middle" fill="#09090B" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="900" letter-spacing="2">${escapeXml(prospect.ctaText)}</text>

  <!-- 3 Preview Angles From The 12-Angle Pack -->
  ${angleCards}

  <!-- Honest Footer Provenance -->
  <line x1="88" y1="1175" x2="992" y2="1175" stroke="#27272A" stroke-width="2" />
  <text x="88" y="1222" fill="${muted}" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="600">GENERATED AS EDITABLE LAYERS IN KREATHIEF STUDIO (PSD · SVG · 300 DPI CMYK PDF)</text>
  <text x="88" y="1262" fill="${accent}" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700">kreathief.com  ·  Sample pack prepared for ${escapeXml(prospect.company)}</text>
</svg>`;
}

async function callMcp(id, method, params = {}) {
  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  if (!res.ok) {
    throw new Error(`MCP HTTP ${res.status} on ${method}`);
  }
  return res.json();
}

async function waitForHealth(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/health`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Timed out waiting for dist-server/server.mjs /health');
}

async function main() {
  const serverPath = path.join(ROOT, 'dist-server', 'server.mjs');
  if (!fs.existsSync(serverPath)) {
    throw new Error('dist-server/server.mjs not found. Run npm run build first.');
  }

  const proc = spawn(process.execPath, [serverPath], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForHealth();
    await callMcp(1, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'kreathief-sales-sampler', version: '2.0.0' },
    });

    fs.mkdirSync(OUT_ROOT, { recursive: true });
    const summary = [];

    for (let i = 0; i < PROSPECTS.length; i++) {
      const p = PROSPECTS[i];
      const dir = path.join(OUT_ROOT, p.slug);
      fs.mkdirSync(dir, { recursive: true });

      const batchRes = await callMcp(10 + i * 2, 'tools/call', {
        name: 'generate_static_ad_batch',
        arguments: {
          brandName: p.brandName,
          productName: p.productName,
          headline: p.headline,
          offerPrice: `${p.offerPrice} (was ${p.compareAt})`,
          ctaText: p.ctaText,
          productUrl: p.productUrl,
          styleId: p.styleId,
        },
      });
      const payload = JSON.parse(batchRes.result.content[0].text);

      const svgMarkup = buildEditorialSampleSvg(p, payload.ads || []);
      const svgPath = path.join(dir, `${p.slug}-hero-ad-preview.svg`);
      const pngPath = path.join(dir, `${p.slug}-sample-ad.png`);
      fs.writeFileSync(svgPath, svgMarkup, 'utf8');
      await sharp(Buffer.from(svgMarkup)).png({ compressionLevel: 9 }).toFile(pngPath);

      if (payload.metaAdsCsv) {
        fs.writeFileSync(path.join(dir, `${p.slug}-meta-ads.csv`), payload.metaAdsCsv, 'utf8');
      }
      fs.writeFileSync(
        path.join(dir, `${p.slug}-ad-angles.json`),
        JSON.stringify(
          {
            prospect: p.company,
            decisionMaker: p.decisionMaker,
            adCount: payload.adCount,
            openInStudioUrl: payload.openInStudioUrl || 'https://www.kreathief.com/editor?tool=ad-batch',
            angles: (payload.ads || []).map((a) => ({
              id: a.id,
              angle: a.angleName || a.framework || a.name,
              aspect: a.aspectLabel,
              placement: a.placement,
            })),
          },
          null,
          2
        ),
        'utf8'
      );
      fs.writeFileSync(
        path.join(dir, 'OUTREACH-DM.txt'),
        `PROSPECT: ${p.company} (${p.decisionMaker})\nCHANNEL: ${p.channel}\nATTACH IMAGE: ${pngPath}\nATTACH CSV: ${path.join(dir, `${p.slug}-meta-ads.csv`)}\n\nMESSAGE:\n${p.dmNote}\n`,
        'utf8'
      );

      summary.push({
        slug: p.slug,
        company: p.company,
        adCount: payload.adCount || 0,
        csvBytes: Buffer.byteLength(payload.metaAdsCsv || '', 'utf8'),
        svgBytes: fs.statSync(svgPath).size,
        pngBytes: fs.statSync(pngPath).size,
      });
    }

    console.log(JSON.stringify({ ok: true, generatedAt: new Date().toISOString(), prospects: summary }, null, 2));
  } finally {
    proc.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
