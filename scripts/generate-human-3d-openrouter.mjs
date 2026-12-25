import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

/**
 * Local resume-safe OpenRouter Human 3D & Editorial Cutout Generator (3,000 Multi-Racial Edition).
 * Reads scripts/colab/human-3000-3d-jobs.json (3,000 unique multi-racial human cutouts across 25 commercial domains),
 * calls OpenRouter's image generation endpoint (default: google/gemini-nano-banana-3, 3:4 portrait),
 * strips the flat #E2E5E9 studio cyclorama backdrop via adaptive border-seeded flood-fill,
 * and writes crisp 768x1024 transparent WebP cutouts to public/images/studio-human-2027/.
 *
 * Usage:
 *   node scripts/generate-human-3d-openrouter.mjs --dry-run
 *   node scripts/generate-human-3d-openrouter.mjs --pack nb3-hum27-weddings-cultural-events --limit 16
 *   node scripts/generate-human-3d-openrouter.mjs --track ed-asian-mena --limit 30 --concurrency 4
 *   node scripts/generate-human-3d-openrouter.mjs --mode BALANCED_1000 --limit 50
 */

const ROOT = process.cwd();
const JOBS_PATH = path.join(ROOT, 'scripts', 'colab', 'human-3000-3d-jobs.json');
const OUT_DIR = path.join(ROOT, 'public', 'images', 'studio-human-2027');

const OPENROUTER_IMAGE_MODELS = {
  nb3: 'google/gemini-nano-banana-3',
  'nb3-batch': 'google/gemini-nano-banana-3:batch',
  'nb2.1': 'google/gemini-nano-banana-2.1',
  'nb2-lite': 'google/gemini-3.1-flash-lite-image',
  nb2: 'google/gemini-3.1-flash-image',
  'nb-pro': 'google/gemini-3-pro-image',
  'gpt5-image': 'openai/gpt-5.4-image-2',
  nb1: 'google/gemini-2.5-flash-image',
};

const FALLBACK_CHAIN = [
  'google/gemini-nano-banana-3',
  'google/gemini-nano-banana-2.1',
  'google/gemini-3.1-flash-image',
];

function loadEnvKey(name) {
  if (process.env[name]?.trim()) {
    return process.env[name].trim();
  }
  for (const file of ['.env.local', '.env']) {
    const p = path.join(ROOT, file);
    if (!fs.existsSync(p)) {
      continue;
    }
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(new RegExp(`^\\s*${name}\\s*=\\s*(.+?)\\s*$`));
      if (m) {
        return m[1].replace(/^['"]|['"]$/g, '').trim();
      }
    }
  }
  return '';
}

function parseArgs(argv) {
  const args = {
    limit: 20,
    pack: '',
    track: '',
    mode: 'SCALE_3000',
    concurrency: 3,
    model: OPENROUTER_IMAGE_MODELS.nb3,
    dryRun: false,
    listModels: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--limit' && argv[i + 1]) args.limit = Math.max(1, Number(argv[++i]) || 20);
    else if (a === '--pack' && argv[i + 1]) args.pack = argv[++i];
    else if (a === '--track' && argv[i + 1]) args.track = argv[++i];
    else if (a === '--mode' && argv[i + 1]) args.mode = argv[++i];
    else if (a === '--concurrency' && argv[i + 1]) args.concurrency = Math.max(1, Math.min(8, Number(argv[++i]) || 3));
    else if (a === '--model' && argv[i + 1]) {
      const raw = argv[++i];
      args.model = OPENROUTER_IMAGE_MODELS[raw] || raw;
    } else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--list-models') args.listModels = true;
  }
  return args;
}

/**
 * Corner-seeded adaptive cyclorama removal for solid neutral #E2E5E9 backdrops.
 * For production hair-strand fidelity (braids, locs, afros), prefer Cell 5 BiRefNet-portrait in Colab.
 */
async function removeStudioCyclorama(inputBuffer) {
  const { data, info } = await sharp(inputBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  const bgR = Math.round(corners.reduce((acc, o) => acc + data[o], 0) / corners.length);
  const bgG = Math.round(corners.reduce((acc, o) => acc + data[o + 1], 0) / corners.length);
  const bgB = Math.round(corners.reduce((acc, o) => acc + data[o + 2], 0) / corners.length);

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isBg = (idx) => {
    const o = idx * 4;
    const dr = data[o] - bgR;
    const dg = data[o + 1] - bgG;
    const db = data[o + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db) <= 28;
  };

  const push = (idx) => {
    if (!visited[idx] && isBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + (width - 1));
  }

  while (head < tail) {
    const cur = queue[head++];
    data[cur * 4 + 3] = 0;
    const x = cur % width;
    const y = (cur - x) / width;
    if (x > 0) push(cur - 1);
    if (x < width - 1) push(cur + 1);
    if (y > 0) push(cur - width);
    if (y < height - 1) push(cur + width);
  }

  return sharp(data, { raw: { width, height, channels: 4 } })
    .trim({ threshold: 10 })
    .resize(768, 1024, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90, alphaQuality: 95 })
    .toBuffer();
}

async function generateViaOpenRouter(prompt, apiKey, model) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://www.kreathief.com',
      'X-Title': 'Kreathief Human 3000 Cutout Factory',
    },
    body: JSON.stringify({
      model,
      modalities: ['image', 'text'],
      image_config: { aspect_ratio: '3:4' },
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter HTTP ${res.status}: ${errText.slice(0, 240)}`);
  }
  const json = await res.json();
  const msg = json?.choices?.[0]?.message;
  const imgUrl = msg?.images?.[0]?.image_url?.url || msg?.images?.[0]?.url || '';
  if (!imgUrl) {
    throw new Error('OpenRouter response did not include an image payload.');
  }
  if (imgUrl.startsWith('data:image/')) {
    const b64 = imgUrl.split(',')[1];
    return Buffer.from(b64, 'base64');
  }
  const imgResp = await fetch(imgUrl);
  if (!imgResp.ok) {
    throw new Error(`Image download failed: HTTP ${imgResp.status}`);
  }
  return Buffer.from(await imgResp.arrayBuffer());
}

async function generateViaOpenRouterWithFallback(prompt, apiKey, primaryModel) {
  const candidates = [primaryModel, ...FALLBACK_CHAIN.filter((m) => m !== primaryModel)];
  let lastErr = null;
  for (const model of candidates) {
    try {
      return await generateViaOpenRouter(prompt, apiKey, model);
    } catch (err) {
      lastErr = err;
      console.warn(`[warn] ${model} failed (${err.message}); trying next model...`);
    }
  }
  throw lastErr || new Error('All OpenRouter image models failed.');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.listModels) {
    console.log('Verified OpenRouter Image Models:');
    for (const [alias, id] of Object.entries(OPENROUTER_IMAGE_MODELS)) {
      console.log(`  --model ${alias.padEnd(11)} -> ${id}`);
    }
    return;
  }

  const manifest = JSON.parse(fs.readFileSync(JOBS_PATH, 'utf8'));
  let jobs = manifest.jobs;

  if (opts.mode === 'EDITORIAL_2250' || opts.mode === 'EDITORIAL_900' || opts.mode === 'EDITORIAL_720') {
    jobs = jobs.filter((j) => j.track !== 'clay-3d');
  } else if (opts.mode === 'CLAY3D_750' || opts.mode === 'CLAY3D_450' || opts.mode === 'CLAY3D_360') {
    jobs = jobs.filter((j) => j.track === 'clay-3d');
  } else if (opts.mode === 'BALANCED_1000') {
    const counts = new Map();
    jobs = jobs.filter((j) => {
      const key = `${j.pack_id}:${j.track}`;
      const cnt = counts.get(key) || 0;
      if (cnt < 10) {
        counts.set(key, cnt + 1);
        return true;
      }
      return false;
    });
  }
  if (opts.track) {
    jobs = jobs.filter((j) => j.track === opts.track);
  }
  if (opts.pack) {
    jobs = jobs.filter((j) => j.pack_id === opts.pack);
  }
  jobs = jobs.slice(0, opts.limit);

  console.log(`Selected ${jobs.length} unique Human Cutout jobs (mode=${opts.mode}, model=${opts.model})`);
  if (opts.dryRun) {
    console.log('Dry-run sample:', jobs.slice(0, 5).map((j) => `${j.id}: ${j.name}`));
    return;
  }

  const apiKey = loadEnvKey('OPENROUTER_API_KEY');
  if (!apiKey) {
    console.error('Missing OPENROUTER_API_KEY in .env.local or environment.');
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  let idx = 0;
  let ok = 0;
  let skipped = 0;
  const failures = [];

  async function worker() {
    while (idx < jobs.length) {
      const i = idx++;
      const job = jobs[i];
      const outPath = path.join(OUT_DIR, `${job.id}.webp`);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 5000) {
        skipped++;
        continue;
      }
      try {
        const rawBuf = await generateViaOpenRouterWithFallback(job.prompt, apiKey, opts.model);
        const webpBuf = await removeStudioCyclorama(rawBuf);
        fs.writeFileSync(outPath, webpBuf);
        ok++;
        console.log(`[${ok + skipped}/${jobs.length}] [ok] ${job.id}.webp (${(webpBuf.length / 1024).toFixed(1)} KB)`);
      } catch (err) {
        failures.push({ id: job.id, error: err.message });
        console.error(`[fail] ${job.id}: ${err.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: opts.concurrency }, () => worker()));
  console.log(`Finished: ${ok} generated, ${skipped} cached, ${failures.length} failed -> ${OUT_DIR}`);
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
