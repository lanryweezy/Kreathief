import fs from 'node:fs';
import path from 'node:path';

/**
 * Kreathief OpenRouter Ad Asset Producer
 *
 * Uses live verified OpenRouter models:
 *  - Image Keyframes: google/gemini-nano-banana-3 (fallback: google/gemini-nano-banana-2.1)
 *  - Video Clips:     google/gemini-omni-1.2-flash (optional --video flag)
 *
 * Usage:
 *   node scripts/produce-openrouter-ads.mjs --out "C:\Users\lanry\Desktop\Kreathief-OpenRouter-Ads"
 *   node scripts/produce-openrouter-ads.mjs --video
 */

const ROOT = process.cwd();
const DEFAULT_OUT = 'C:\\Users\\lanry\\Desktop\\Kreathief-OpenRouter-Ads';

const SCENES = [
  {
    id: 'ad01-hook-4app-chaos',
    model: 'google/gemini-nano-banana-3',
    prompt:
      '9:16 vertical commercial studio hero image: Four floating translucent frosted-glass software interface cards tilted in chaotic overlapping layers above a dark matte obsidian architectural desk, illuminated by a single sharp diagonal white rim beam with subtle emerald #10B981 glass edge reflection, deep #0A0A0C studio backdrop, ultra-sharp Cinema4D Octane render, strictly zero text, zero letters, zero logos.',
  },
  {
    id: 'ad02-hook-shattering-poster',
    model: 'google/gemini-nano-banana-3',
    prompt:
      '9:16 vertical commercial photography hero: Glossy flat poster pinned on a dark brutalist concrete studio wall shattering into clean sculptural floating glass shards under a dramatic hard directional studio spotlight, deep obsidian #0A0A0C shadows, subtle emerald and amber rim highlights, 35mm cinema lens depth of field, strictly zero text, zero letters, zero logos.',
  },
  {
    id: 'ad02-mid-3d-layer-explosion',
    model: 'google/gemini-nano-banana-3',
    prompt:
      '9:16 vertical Higgsfield-style 3D commercial render: Dramatic exploded-view Z-axis floating layers suspended in dark obsidian #0A0A0C studio void, five crisp separated transparent glass design planes stacked in perspective holding a glossy metallic sphere, sleek geometric emerald prism, crisp silver architectural grid hairlines, and sculptural abstract shapes, dramatic top-left rim lighting, ultra-sharp Octane render, strictly zero text, zero letters.',
  },
  {
    id: 'ad02-payoff-print-hoodie',
    model: 'google/gemini-nano-banana-3',
    prompt:
      '9:16 vertical commercial studio product photograph: Heavyweight matte-black luxury streetwear hoodie folded sculpturally beside crisp glossy thick cardstock print proof sheets featuring subtle cyan magenta yellow black color calibration bars on a dark obsidian slate press table, dramatic directional softbox lighting, subtle emerald rim accent, strictly zero text, zero words, zero logos.',
  },
];

function loadEnvKey(name) {
  if (process.env[name]?.trim()) return process.env[name].trim();
  for (const file of ['.env.local', '.env']) {
    const p = path.join(ROOT, file);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(new RegExp(`^\\s*${name}\\s*=\\s*(.+?)\\s*$`));
      if (m) return m[1].replace(/^['"]|['"]$/g, '').trim();
    }
  }
  return '';
}

async function generateImage(scene, apiKey, outDir) {
  const outPath = path.join(outDir, `${scene.id}.png`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 20_000) {
    console.log(`[cached] ${scene.id}.png`);
    return outPath;
  }
  const models = [scene.model, 'google/gemini-nano-banana-2.1', 'google/gemini-3.1-flash-image'];
  let lastErr = null;
  for (const model of models) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://www.kreathief.com',
          'X-Title': 'Kreathief Ad Studio',
        },
        body: JSON.stringify({
          model,
          modalities: ['image', 'text'],
          messages: [{ role: 'user', content: scene.prompt }],
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 220)}`);
      }
      const json = await res.json();
      const msg = json?.choices?.[0]?.message;
      const imgUrl = msg?.images?.[0]?.image_url?.url || msg?.images?.[0]?.url || '';
      if (!imgUrl) throw new Error('No image payload returned.');
      const buf = imgUrl.startsWith('data:image/')
        ? Buffer.from(imgUrl.split(',')[1], 'base64')
        : Buffer.from(await (await fetch(imgUrl)).arrayBuffer());
      fs.writeFileSync(outPath, buf);
      console.log(`[ok] ${scene.id}.png via ${model} (${(buf.length / 1024).toFixed(1)} KB)`);
      return outPath;
    } catch (err) {
      lastErr = err;
      console.warn(`[warn] ${scene.id} on ${model}: ${err.message}`);
    }
  }
  throw lastErr || new Error(`Failed to generate ${scene.id}`);
}

async function main() {
  const apiKey = loadEnvKey('OPENROUTER_API_KEY');
  if (!apiKey || apiKey === '[SENSITIVE]' || !apiKey.startsWith('sk-or-')) {
    console.error('Set a valid OPENROUTER_API_KEY (sk-or-v1-...) in .env.local before running.');
    process.exit(1);
  }
  const outIdx = process.argv.indexOf('--out');
  const outRoot = outIdx >= 0 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : DEFAULT_OUT;
  const keyframeDir = path.join(outRoot, '01-keyframes');
  fs.mkdirSync(keyframeDir, { recursive: true });

  for (const scene of SCENES) {
    await generateImage(scene, apiKey, keyframeDir);
  }
  console.log(`All keyframes ready in ${keyframeDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
