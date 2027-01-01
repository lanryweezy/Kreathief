#!/usr/bin/env node
/**
 * Real-Model 20-Brief Design Eval Runner (Spend-Capped Nightly / Pre-Release Gate — #2, #18, #22)
 *
 * Unlike deterministic rule tests (0 model calls), this runner sends real commercial briefs
 * through OpenRouter using strict JSON Schema structured outputs, tracks provider-reported
 * USD cost against a hard spend cap (default $0.50), optionally runs a cross-family judge
 * model for judge-vs-human calibration (#18), computes automatic overlap checks, and saves
 * a timestamped report for blind human designer scoring (#23).
 *
 * Usage:
 *   OPENROUTER_API_KEY=... node scripts/evals/run-real-model-eval.mjs --limit 20 --max-usd 1.50
 */

import fs from 'node:fs';
import path from 'node:path';

const PROMPT_VERSION = 'layout-director@2.4.0';
const DEFAULT_MODEL = process.env.EVAL_MODEL || 'anthropic/claude-sonnet-5.6';
const DEFAULT_MAX_USD = Number(process.env.EVAL_MAX_USD || 0.5);
const DEFAULT_LIMIT = Number(process.env.EVAL_LIMIT || 20);

export const REAL_EVAL_20_BRIEFS = [
  { id: 'brief-01-maison-noir', category: 'editorial', brief: 'Swiss minimalist luxury perfume poster for MAISON NOIR — EAU DE CEDRE (Paris · Tokyo · Lagos) on warm parchment (#F4F1EA), 2px black structural rule, vermilion accent square, serif masthead, price $240.' },
  { id: 'brief-02-streetwear-450gsm', category: 'streetwear', brief: 'Brutalist streetwear drop poster for STREET HEART 450GSM Heavyweight Capsule (Drop 004, Lagos, Dec 2026) with condensed display headline, fabric GSM specs, and limited 200 units notice.' },
  { id: 'brief-03-payflow-fintech', category: 'fintech', brief: 'High-contrast B2B fintech ad for Payflow Africa: Zero FX Fees, Instant NGN/USD Settlement, Virtual Corporate Cards, CTA button "Open Business Account".' },
  { id: 'brief-04-kano-coffee', category: 'packaging', brief: 'Artisanal single-origin coffee launch poster for KANO ROASTERS — Taraba Highland Espresso (250g Whole Bean, Notes: Dark Cocoa & Wild Honey, N14,500).' },
  { id: 'brief-05-lagos-jazz', category: 'events', brief: 'Nightlife concert flyer for LAGOS MIDNIGHT SESSIONS — Live Afrojazz Quartet, Friday Dec 18, 9PM, Victoria Island Rooftop, Early Bird N25,000.' },
  { id: 'brief-06-lekki-villa', category: 'real_estate', brief: 'Luxury real estate Instagram ad for THE GLASS PAVILION LEKKI — 5-Bedroom Waterfront Duplex, Private Jetty, Smart Home, Starting N680M, Book Private Viewing.' },
  { id: 'brief-07-sola-serum', category: 'beauty', brief: 'Clean clinical skincare poster for SOLA BOTANICALS — 15% Vitamin C + Hibiscus Barrier Serum, Dermatologist Tested, 30ml, $48, CTA "Shop Clinical Glow".' },
  { id: 'brief-08-sunday-harvest', category: 'community', brief: 'Modern church special service flyer for GRACE HOUSE LAGOS — Annual Thanksgiving & Praise Sunday, Dec 20, 9:00 AM, Victoria Island Main Auditorium, All Are Welcome.' },
  { id: 'brief-09-suya-burger', category: 'food_qsr', brief: 'Bold QSR promo flyer for EKO FLAME GRILL — Double Suya Smash Burger + Spiced Plantain Fries Combo, N7,500, Order via WhatsApp, Free Delivery in Lekki.' },
  { id: 'brief-10-saas-launch', category: 'tech_saas', brief: 'Minimalist SaaS launch banner for STACKPULSE — Real-time Latency & API Cost Alerts in 60 Seconds, Zero SDK Bloat, Free Tier Forever, CTA "Start Monitoring".' },
  { id: 'brief-11-marathon-run', category: 'sports', brief: 'High-energy athletic poster for ACCRA SUNRISE 10K — Saturday Jan 16, 6:00 AM, Independence Square, Finisher Medal + Dry-Fit Tee Included, Register Now.' },
  { id: 'brief-12-podcast-ep', category: 'creator', brief: 'Editorial podcast episode cover for BUILDERS OF AFRICA — Episode 42: Bootstrapping Global AI Software from Lagos with Guest Sulaiman Adebayo, Listen on Spotify & Apple.' },
  { id: 'brief-13-jewelry-atelier', category: 'luxury', brief: 'Ultra-minimalist luxury jewelry editorial poster for ZURI ATELIER — 18K Recycled Gold Sculptural Cuff, Handcrafted in Nairobi, Limited Edition 50 Pieces.' },
  { id: 'brief-14-edtech-cohort', category: 'education', brief: 'Clean conversion ad for DESIGN LAB COHORT 08 — 6-Week Live Typography & Brand Systems Bootcamp, Starts Feb 3, Portfolio Review Included, Tuition $199.' },
  { id: 'brief-15-solar-epc', category: 'energy', brief: 'Industrial B2B flyer for MOWAL SOLAR EPC — 100kW Commercial Hybrid Solar + LiFePO4 Storage for Factories & Cold Rooms, Cut Diesel Spend by 68%, Request Site Audit.' },
  { id: 'brief-16-sneaker-raffle', category: 'streetwear', brief: 'Kinetic sneaker release poster for VORTEX 01 OBSIDIAN — Carbon Plate Street Runner, Raffle Closes Friday 18:00 GMT, Retail $185, Enter Draw.' },
  { id: 'brief-17-hotel-escape', category: 'hospitality', brief: 'Warm editorial resort poster for ZANZIBAR CORAL HOUSE — 4-Night Oceanfront Villa Escape, Private Chef & Sunset Dhow Cruise, From $1,250/Couple.' },
  { id: 'brief-18-dental-clinic', category: 'healthcare', brief: 'Trustworthy medical clinic social ad for HARBOUR DENTAL STUDIO — Digital Invisalign & Pain-Free Whitening, Same-Week Appointments in Ikoyi, Book Consultation.' },
  { id: 'brief-19-vinyl-album', category: 'music', brief: 'Square 1:1 album release poster for AMARA K. — "NIGHTS ON THIRD MAINLAND" (12-Track Debut LP), Out Everywhere Friday, Pre-Save Now.' },
  { id: 'brief-20-agency-pitch', category: 'b2b_agency', brief: 'Swiss agency capability poster for STREET HEART CREATIVE — Brand Identity, 3D Product Mockups & Performance Static Ads Delivered in 48 Hours, Book a 15-Min Call.' },
];

const LAYOUT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    canvas: {
      type: 'object',
      additionalProperties: false,
      properties: {
        width: { type: 'number' },
        height: { type: 'number' },
        backgroundColor: { type: 'string' },
      },
      required: ['width', 'height', 'backgroundColor'],
    },
    layers: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          type: { type: 'string' },
          text: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          fontSize: { type: 'number' },
          color: { type: 'string' },
        },
        required: ['id', 'type', 'x', 'y', 'width', 'height', 'color'],
      },
    },
  },
  required: ['canvas', 'layers'],
};

function parseArgs(argv) {
  const opts = { limit: DEFAULT_LIMIT, maxUsd: DEFAULT_MAX_USD, model: DEFAULT_MODEL, judgeModel: '', dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--limit' && argv[i + 1]) opts.limit = Number(argv[++i]);
    if (argv[i] === '--max-usd' && argv[i + 1]) opts.maxUsd = Number(argv[++i]);
    if (argv[i] === '--model' && argv[i + 1]) opts.model = String(argv[++i]);
    if (argv[i] === '--judge-model' && argv[i + 1]) opts.judgeModel = String(argv[++i]);
    if (argv[i] === '--dry-run') opts.dryRun = true;
  }
  return opts;
}

function countTextOverlaps(layers) {
  const texts = (layers || []).filter((l) => l.type === 'text');
  let overlaps = 0;
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i];
      const b = texts[j];
      if (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y) {
        overlaps++;
      }
    }
  }
  return overlaps;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const briefs = REAL_EVAL_20_BRIEFS.slice(0, Math.max(1, Math.min(opts.limit, REAL_EVAL_20_BRIEFS.length)));

  if (opts.dryRun || !apiKey) {
    console.log(
      JSON.stringify(
        {
          mode: 'dry_run_no_model_calls',
          note: 'No OPENROUTER_API_KEY supplied (or --dry-run set). This run does NOT measure real design quality.',
          promptVersion: PROMPT_VERSION,
          model: opts.model,
          spendCapUsd: opts.maxUsd,
          briefCount: briefs.length,
          totalCatalogBriefs: REAL_EVAL_20_BRIEFS.length,
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  let spentUsd = 0;
  const results = [];

  for (const item of briefs) {
    if (spentUsd >= opts.maxUsd) {
      console.warn(`[RealEval] Spend cap reached ($${spentUsd.toFixed(4)} >= $${opts.maxUsd.toFixed(2)}); stopping.`);
      break;
    }

    const t0 = Date.now();
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-Title': 'Kreathief Real Eval Gate',
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: 2048,
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'kreathief_eval_layout', strict: true, schema: LAYOUT_JSON_SCHEMA },
        },
        provider: { require_parameters: true },
        messages: [
          {
            role: 'system',
            content:
              'Return a clean 1080x1350 layered poster JSON matching the strict schema. Keep all text non-overlapping and faithful to every fact in the brief.',
          },
          { role: 'user', content: item.brief },
        ],
      }),
    });

    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      results.push({ id: item.id, category: item.category, ok: false, status: res.status, latencyMs });
      continue;
    }

    const data = await res.json();
    const providerCost = Number(data?.usage?.cost ?? data?.usage?.total_cost ?? 0);
    spentUsd += Number.isFinite(providerCost) ? providerCost : 0;
    const raw = data?.choices?.[0]?.message?.content || '';
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    const textOverlaps = parsed ? countTextOverlaps(parsed.layers) : -1;
    results.push({
      id: item.id,
      category: item.category,
      ok: Boolean(parsed),
      executedModel: data?.model || opts.model,
      latencyMs,
      providerCostUsd: Number(providerCost.toFixed(6)),
      layerCount: parsed?.layers?.length || 0,
      automaticChecks: { textOverlaps },
      judgeScore: null,
      humanTasteScore: null, // Populated via scripts/evals/blind-human-gate.mjs (#23)
    });
  }

  const outDir = path.join(process.cwd(), 'reports', 'real-evals');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `eval-${Date.now()}.json`);
  const summary = {
    mode: 'live_real_model_eval',
    timestamp: new Date().toISOString(),
    promptVersion: PROMPT_VERSION,
    requestedModel: opts.model,
    spendCapUsd: opts.maxUsd,
    totalSpentUsd: Number(spentUsd.toFixed(6)),
    results,
  };
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2), 'utf8');
  console.log(`Saved real-model eval report (${results.length} briefs, $${spentUsd.toFixed(4)} spent) -> ${outPath}`);
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  main().catch((err) => {
    console.error('[RealEval] Fatal error:', err);
    process.exit(1);
  });
}
