#!/usr/bin/env node
/**
 * 1-Command Runner for the Remaining 10-Brief Claude Opus 5.6 vs GPT-6.3 Astra Benchmark
 * (Pillar 4, Item 31)
 *
 * Usage:
 *   OPENROUTER_API_KEY=sk-or-... node scripts/run-opus-vs-gpt-10brief-benchmark.mjs
 *
 * Calls OpenRouter directly with Kreathief's compressed layout prompt (temperature omitted
 * for Claude 5.6 & GPT-6.3 reasoning models) and saves structured JSON telemetry to
 * `public/data/opus-vs-gpt-10brief-results.json`.
 */

import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.OPENROUTER_API_KEY || '';
const MODELS = ['anthropic/claude-opus-5.6', 'openai/gpt-6.3-astra'];
const BRIEFS = [
  { id: 1, title: 'Maison Noir — Eau De Cedre', prompt: 'Swiss modernist luxury perfume poster for MAISON NOIR Eau De Cedre Paris Tokyo Lagos' },
  { id: 2, title: 'Street Heart 450GSM Drop', prompt: 'Heavyweight 450GSM hoodie capsule streetwear drop poster for Street Heart Lagos' },
  { id: 3, title: 'Payflow Africa Fintech', prompt: 'B2B fintech ad for Payflow Africa instant settlement in 12 currencies' },
  { id: 4, title: 'Lagos Midnight Sessions', prompt: 'Afrobeats rooftop nightlife event poster Lagos Midnight Sessions Victoria Island Saturday 10PM' },
  { id: 5, title: 'Kano Roasters Coffee', prompt: 'Single-origin specialty Arabica espresso launch poster for Kano Roasters' },
  { id: 6, title: 'Night Of Grace Revival', prompt: 'Modern editorial church worship night poster Night Of Grace Friday 7PM Main Auditorium' },
  { id: 7, title: 'Ikoyi Waterfront Duplex', prompt: 'Luxury real estate architectural campaign poster Ikoyi Waterfront 5-Bedroom Duplex' },
  { id: 8, title: 'Apex Digital Diagnostics', prompt: 'Clean clinical medical poster Apex Diagnostics 24/7 Digital X-Ray Wellness Center' },
  { id: 9, title: 'Swift Freight Logistics', prompt: 'Modern cargo and warehouse fulfillment B2B poster Swift Freight West Africa' },
  { id: 10, title: 'Creator 30-Day Build', prompt: 'High-CTR YouTube thumbnail layout How I Built A Design Studio In 30 Days Zero Budget' },
];

async function runOne(model, brief) {
  const t0 = Date.now();
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
      'HTTP-Referer': 'https://kreathief.com',
      'X-Title': 'Kreathief Benchmark Harness',
    },
    body: JSON.stringify({
      model,
      max_tokens: 2400,
      reasoning: { effort: 'low', exclude: true },
      messages: [
        {
          role: 'system',
          content:
            'Return strict JSON with keys: palette (bg, ink, accent), headline, subhead, layers (array of {name, type, x, y, width, height, text, fontSize, color}) on a 1080x1350 artboard with zero text overlaps.',
        },
        { role: 'user', content: brief.prompt },
      ],
    }),
  });
  const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(2));
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(json).slice(0, 200)}`);
  }
  return {
    model,
    briefId: brief.id,
    title: brief.title,
    elapsedSec,
    usage: json.usage || {},
    outputChars: String(json.choices?.[0]?.message?.content || '').length,
  };
}

async function main() {
  if (!API_KEY) {
    console.log('Set OPENROUTER_API_KEY to execute live head-to-head runs across all 10 briefs.');
    console.log(`Configured briefs: ${BRIEFS.length} x ${MODELS.length} models = ${BRIEFS.length * MODELS.length} runs.`);
    process.exit(0);
  }
  const results = [];
  for (const brief of BRIEFS) {
    for (const model of MODELS) {
      console.log(`[Benchmark] Running Brief #${brief.id} (${brief.title}) on ${model}...`);
      try {
        results.push(await runOne(model, brief));
      } catch (err) {
        results.push({ model, briefId: brief.id, title: brief.title, error: String(err) });
      }
    }
  }
  const outPath = path.join(process.cwd(), 'public', 'data', 'opus-vs-gpt-10brief-results.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
  console.log(`[Benchmark] Saved ${results.length} runs to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
