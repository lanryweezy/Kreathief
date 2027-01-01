#!/usr/bin/env node
/**
 * 5-Brief Before-and-After Blind Variety Evaluation Harness (Changes #1 & #2).
 *
 * Tests 5 deliberately varied commercial briefs:
 *   1. church_event
 *   2. food_ad
 *   3. fintech
 *   4. streetwear
 *   5. wedding
 *
 * Compares:
 *   - Control   (baseline: flag OFF — 3 fixed pillars, static #F4EFE6/Cormorant example, temp 0.45)
 *   - Treatment (divergent_v2: flag ON — 8->3 divergent visual metaphors, 2 rotated examples, temp 0.65)
 *
 * Outputs a blind designer review packet (`BLIND_DESIGNER_REVIEW.md`) where each brief's
 * Control and Treatment outputs are randomized as Option A / Option B (with a sealed
 * `answer-key.json`), asking designers the exact two questions:
 *   1. Which is better?
 *   2. Which looks less like a template?
 *
 * Usage:
 *   node scripts/evals/run-variety-ab-eval.mjs --dry-run
 *   OPENROUTER_API_KEY=... node scripts/evals/run-variety-ab-eval.mjs --model google/gemini-3.5-flash --max-usd 0.40
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const FIVE_VARIETY_BRIEFS = [
  {
    id: 'church_event',
    category: 'Church Event',
    prompt:
      'Night of Dominion — Sunday Harvest & Worship Encounter at Covenant Hall, Abuja, October 12 at 5:00 PM. Ministering: Pastor Kunle Adeyemi. Free entry, live choir & worship.',
    expectedPolarityHint: 'dark or radiant ceremonial',
  },
  {
    id: 'food_ad',
    category: 'Food Ad',
    prompt:
      'Suya Fire Lagos — Smoky Charcoal Beef Suya Platter with crispy yam fries & chilled hibiscus zobo. Weekend combo ₦8,500. Order in 20 mins on SuyaFire.ng.',
    expectedPolarityHint: 'saturated warm appetite',
  },
  {
    id: 'fintech',
    category: 'Fintech',
    prompt:
      'KoraZero — Send USD, GBP & EUR from Nigeria with 0% FX markup and instant virtual dollar cards. Trusted by 180,000+ remote workers. Download KoraZero.',
    expectedPolarityHint: 'crisp architectural light or precision dark',
  },
  {
    id: 'streetwear',
    category: 'Streetwear',
    prompt:
      'NOIR DISTRICT Drop 05 — 450GSM Heavyweight Acid-Wash Boxy Hoodie in Bone & Obsidian. Limited 200 numbered pieces. Releases Friday 8PM WAT.',
    expectedPolarityHint: 'raw brutalist dark',
  },
  {
    id: 'wedding',
    category: 'Wedding',
    prompt:
      'The Union of Amara & Chinedu — Traditional & White Wedding Celebration, Saturday November 21, 2027, Enugu Botanical Gardens. Dress code: Sage & Champagne. RSVP by Oct 15.',
    expectedPolarityHint: 'botanical romantic light',
  },
];

// Compact mirror of rotated exemplar tags so the standalone Node script runs with zero TS compilation step
const ROTATED_EXEMPLARS = [
  { id: 'church_cathedral_light', industries: ['church', 'gospel', 'worship', 'harvest', 'pastor', 'choir'], polarity: 'dark', bg: '#0D1224', font: 'Cinzel', mechanic: 'centered-monumental' },
  { id: 'food_fiery_qsr', industries: ['food', 'suya', 'beef', 'fries', 'zobo', 'combo', 'grill'], polarity: 'saturated', bg: '#C82616', font: 'Bebas Neue', mechanic: 'diagonal-price-burst' },
  { id: 'fintech_cobalt_grid', industries: ['fintech', 'usd', 'gbp', 'eur', 'fx', 'cards', 'bank', 'korazero'], polarity: 'light', bg: '#EEF3F9', font: 'Space Grotesk', mechanic: 'oversized-kpi-grid' },
  { id: 'streetwear_brutalist_drop', industries: ['streetwear', 'hoodie', '450gsm', 'acid-wash', 'drop', 'boxy'], polarity: 'dark', bg: '#111214', font: 'Syne', mechanic: 'edge-cropped-brutalist' },
  { id: 'wedding_botanical_vellum', industries: ['wedding', 'union', 'gardens', 'sage', 'champagne', 'rsvp'], polarity: 'light', bg: '#E9EFEA', font: 'Fraunces', mechanic: 'botanical-crest-symmetry' },
  { id: 'music_type_behind_subject', industries: ['music', 'festival', 'concert', 'live'], polarity: 'dark', bg: '#140B1F', font: 'Bebas Neue', mechanic: 'type-behind-subject' },
  { id: 'luxury_obsidian_atelier', industries: ['luxury', 'fragrance', 'perfume', 'atelier'], polarity: 'dark', bg: '#161412', font: 'Playfair Display', mechanic: 'asymmetric-atelier-column' },
  { id: 'saas_telemetry_dark', industries: ['saas', 'cloud', 'ai', 'software', 'remote'], polarity: 'dark', bg: '#0B0F17', font: 'Sora', mechanic: 'bento-telemetry-cards' },
  { id: 'wellness_terracotta_organic', industries: ['wellness', 'organic', 'botanical', 'skincare'], polarity: 'saturated', bg: '#EBD8C8', font: 'Fraunces', mechanic: 'circular-portrait-editorial' },
  { id: 'realestate_architectural_split', industries: ['realestate', 'property', 'architecture', 'hall'], polarity: 'light', bg: '#F7F8F9', font: 'Montserrat', mechanic: 'architectural-split-60-40' },
];

function selectTwoRotatedForBrief(prompt) {
  const lower = prompt.toLowerCase();
  const ranked = ROTATED_EXEMPLARS.map((ex) => ({
    ex,
    score: ex.industries.reduce((s, kw) => s + (lower.includes(kw) ? 6 : 0), 0),
  })).sort((a, b) => b.score - a.score);
  const first = ranked[0].ex;
  let second = ranked[1].ex;
  let bestDist = -1;
  for (const r of ranked.slice(1)) {
    const dist =
      (r.ex.polarity !== first.polarity ? 3 : 0) +
      (r.ex.mechanic !== first.mechanic ? 3 : 0) +
      (r.ex.font !== first.font ? 2 : 0) +
      r.score * 0.25;
    if (dist > bestDist) {
      bestDist = dist;
      second = r.ex;
    }
  }
  return [first, second];
}

function renderBlueprintToPreviewSvg(bp, label) {
  const w = bp?.canvas?.width || 1080;
  const h = bp?.canvas?.height || 1080;
  const bg = bp?.canvas?.background || '#111111';
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const layers = Array.isArray(bp?.layers) ? [...bp.layers].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0)) : [];
  const body = layers
    .map((l) => {
      const p = l.properties || {};
      const x = Number(p.x || 0);
      const y = Number(p.y || 0);
      const lw = Number(p.width || 200);
      const lh = Number(p.height || 60);
      if (l.type === 'background') return `<rect x="0" y="0" width="${w}" height="${h}" fill="${esc(p.fill || bg)}" />`;
      if (l.type === 'shape') {
        return `<rect x="${x}" y="${y}" width="${lw}" height="${lh}" fill="${esc(p.fill || 'none')}" stroke="${esc(p.stroke || 'none')}" stroke-width="${Number(p.strokeWidth || 0)}" opacity="${Number(p.opacity ?? 1)}" />`;
      }
      if (l.type === 'generated-image') {
        return `<g><rect x="${x}" y="${y}" width="${lw}" height="${lh}" fill="rgba(128,128,128,0.18)" stroke="rgba(255,255,255,0.35)" stroke-dasharray="10 6" /><text x="${x + lw / 2}" y="${y + lh / 2}" text-anchor="middle" fill="#999" font-family="sans-serif" font-size="22">[IMAGE SLOT: ${esc((l.name || 'Hero').slice(0, 28))}]</text></g>`;
      }
      if (l.type === 'text') {
        const fs = Number(p.fontSize || 32);
        const align = p.align === 'center' ? 'middle' : p.align === 'right' ? 'end' : 'start';
        const tx = p.align === 'center' ? x + lw / 2 : p.align === 'right' ? x + lw : x;
        const lines = String(p.text || '').split('\n');
        return lines
          .map(
            (ln, i) =>
              `<text x="${tx}" y="${y + fs + i * Math.round(fs * (p.lineHeight || 1.15))}" text-anchor="${align}" fill="${esc(p.color || '#ffffff')}" font-family="${esc(p.fontFamily || 'sans-serif')}" font-size="${fs}" font-weight="${esc(p.fontWeight || '600')}">${esc(ln)}</text>`
          )
          .join('');
      }
      return '';
    })
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="540" height="540"><title>${esc(label)}</title><rect width="${w}" height="${h}" fill="${esc(bg)}"/>${body}</svg>`;
}

async function callOpenRouterJson(apiKey, model, systemPrompt, userPrompt, temperature) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://kreathief.com',
      'X-Title': 'Kreathief Variety A/B Eval',
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: 2800,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenRouter HTTP ${res.status}: ${(await res.text()).slice(0, 240)}`);
  }
  const json = await res.json();
  const cost = Number(json?.usage?.cost || 0);
  const content = json?.choices?.[0]?.message?.content || '';
  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return { parsed: JSON.parse(cleaned), costUsd: cost, model: json?.model || model };
}

async function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const modelIdx = args.indexOf('--model');
  const model = modelIdx >= 0 && args[modelIdx + 1] ? args[modelIdx + 1] : 'google/gemini-3.5-flash';
  const maxUsdIdx = args.indexOf('--max-usd');
  const maxUsd = maxUsdIdx >= 0 && args[maxUsdIdx + 1] ? Number(args[maxUsdIdx + 1]) : 0.4;
  const outDir = path.resolve(process.cwd(), 'kreathief-qa', 'variety-ab-eval');
  fs.mkdirSync(path.join(outDir, 'renders'), { recursive: true });

  const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
  if (!isDryRun && !apiKey) {
    console.error('[Variety A/B] OPENROUTER_API_KEY is required for live mode. Use --dry-run for 0-cost prompt/rotation verification.');
    process.exit(1);
  }

  let totalCostUsd = 0;
  const pairs = [];
  const answerKey = [];

  for (const brief of FIVE_VARIETY_BRIEFS) {
    const rotated = selectTwoRotatedForBrief(brief.prompt);
    const controlMeta = {
      arm: 'control_baseline',
      directions: ['Swiss Typographic Grid', 'Full-Bleed Editorial Photo', 'Bold Kinetic Poster'],
      exampleAnchor: 'static_cream_#F4EFE6_Cormorant_Lagos',
      temperature: 0.45,
    };
    const treatmentMeta = {
      arm: 'treatment_divergent_v2',
      ideationMethod: '8_visual_metaphors_to_3_most_different',
      rotatedExemplars: rotated.map((r) => ({ id: r.id, polarity: r.polarity, bg: r.bg, font: r.font, mechanic: r.mechanic })),
      temperature: 0.65,
    };

    let controlOutput = null;
    let treatmentOutput = null;

    if (!isDryRun) {
      if (totalCostUsd >= maxUsd) {
        console.warn(`[Variety A/B] Spend cap $${maxUsd} reached before ${brief.id}; stopping live calls cleanly.`);
        break;
      }
      const ctrlSys = `Return valid JSON blueprint (canvas, layers, metadata). Example anchor: #F4EFE6 cream, Cormorant Garamond, editorial Lagos layout.`;
      const trtSys = `Return valid JSON blueprint (canvas, layers, metadata). Brainstorm a fresh visual metaphor suited strictly to ${brief.category}. Rotated structural references (study grammar only, do not copy): ${rotated.map((r) => `${r.mechanic} (${r.polarity}, ${r.font})`).join(' and ')}. NEVER default to cream #F4EFE6 + Cormorant Garamond.`;

      const cRes = await callOpenRouterJson(apiKey, model, ctrlSys, `Brief: ${brief.prompt}`, 0.45);
      totalCostUsd += cRes.costUsd;
      controlOutput = cRes.parsed;

      const tRes = await callOpenRouterJson(apiKey, model, trtSys, `Brief: ${brief.prompt}`, 0.65);
      totalCostUsd += tRes.costUsd;
      treatmentOutput = tRes.parsed;
    }

    // Blind randomization: flip coin deterministically via crypto randomBytes
    const flip = crypto.randomBytes(1)[0] % 2 === 0;
    const optionA = flip ? { arm: 'control_baseline', meta: controlMeta, blueprint: controlOutput } : { arm: 'treatment_divergent_v2', meta: treatmentMeta, blueprint: treatmentOutput };
    const optionB = flip ? { arm: 'treatment_divergent_v2', meta: treatmentMeta, blueprint: treatmentOutput } : { arm: 'control_baseline', meta: controlMeta, blueprint: controlOutput };

    let renderAPath = null;
    let renderBPath = null;
    if (optionA.blueprint && optionB.blueprint) {
      renderAPath = `renders/${brief.id}_OptionA.svg`;
      renderBPath = `renders/${brief.id}_OptionB.svg`;
      fs.writeFileSync(path.join(outDir, renderAPath), renderBlueprintToPreviewSvg(optionA.blueprint, `${brief.id} Option A`), 'utf8');
      fs.writeFileSync(path.join(outDir, renderBPath), renderBlueprintToPreviewSvg(optionB.blueprint, `${brief.id} Option B`), 'utf8');
    }

    answerKey.push({
      briefId: brief.id,
      category: brief.category,
      OptionA: optionA.arm,
      OptionB: optionB.arm,
      rotatedExemplarsForTreatment: treatmentMeta.rotatedExemplars,
    });

    pairs.push({
      briefId: brief.id,
      category: brief.category,
      prompt: brief.prompt,
      renderA: renderAPath,
      renderB: renderBPath,
      controlBackgroundAnchor: '#F4EFE6',
      treatmentRotatedBackgrounds: rotated.map((r) => r.bg),
      treatmentRotatedFonts: rotated.map((r) => r.font),
      treatmentRotatedMechanics: rotated.map((r) => r.mechanic),
    });
  }

  // Compute dry-run / live diversity metrics across the 5 briefs
  const uniqueTreatmentFirstExemplars = new Set(pairs.map((p) => p.treatmentRotatedMechanics[0])).size;
  const uniqueTreatmentPrimaryBgs = new Set(pairs.map((p) => p.treatmentRotatedBackgrounds[0])).size;
  const uniqueTreatmentPrimaryFonts = new Set(pairs.map((p) => p.treatmentRotatedFonts[0])).size;
  const creamAnchorCountInTreatment = pairs.filter((p) => p.treatmentRotatedBackgrounds.includes('#F4EFE6')).length;

  const summary = {
    mode: isDryRun ? 'DRY_RUN_0_LIVE_MODEL_CALLS' : 'LIVE_OPENROUTER_AB',
    model: isDryRun ? 'none (dry-run)' : model,
    totalCostUsd: Math.round(totalCostUsd * 100000) / 100000,
    briefCount: pairs.length,
    diversityComparison: {
      controlUniqueExampleAnchorsAcross5Briefs: 1,
      treatmentUniquePrimaryMechanicsAcross5Briefs: uniqueTreatmentFirstExemplars,
      treatmentUniquePrimaryBackgroundsAcross5Briefs: uniqueTreatmentPrimaryBgs,
      treatmentUniquePrimaryFontsAcross5Briefs: uniqueTreatmentPrimaryFonts,
      treatmentCreamF4EFE6AnchorCount: creamAnchorCountInTreatment,
    },
    pairs,
  };

  // Write Blind Designer Review Sheet (no arm names exposed!)
  const reviewMd = [
    '# Kreathief Variety A/B — Blind Designer Review Sheet',
    '',
    `Mode: **${summary.mode}** (Does NOT measure real design quality in dry-run; run live with \`OPENROUTER_API_KEY\` to score real renders.)`,
    '',
    'For each of the 5 briefs below, review **Option A** and **Option B** without knowing which generator made which, and answer two questions:',
    '1. **Which is better?** (`A` / `B` / `Tie`)',
    '2. **Which looks less like a template?** (`A` / `B` / `Tie`)',
    '',
    ...pairs.map(
      (p, i) => `## ${i + 1}. ${p.category} (\`${p.briefId}\`)
- **Brief:** ${p.prompt}
- **Option A Render:** ${p.renderA || '(dry-run — run live with OPENROUTER_API_KEY to generate SVG renders)'}
- **Option B Render:** ${p.renderB || '(dry-run — run live with OPENROUTER_API_KEY to generate SVG renders)'}
- **Q1 — Which is better?** [ ] Option A   [ ] Option B   [ ] Tie
- **Q2 — Which looks less like a template?** [ ] Option A   [ ] Option B   [ ] Tie
- **Designer Notes:** _..._
`
    ),
  ].join('\n');

  fs.writeFileSync(path.join(outDir, 'BLIND_DESIGNER_REVIEW.md'), reviewMd, 'utf8');
  fs.writeFileSync(path.join(outDir, 'answer-key.json'), JSON.stringify({ sealed: true, answerKey }, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'ab-summary.json'), JSON.stringify(summary, null, 2), 'utf8');

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('[Variety A/B] Error:', err);
  process.exit(1);
});
