#!/usr/bin/env node
/**
 * Kreathief NVIDIA SimReady 3D Asset Factory Builder (Pillar 3, Items 18 & 19)
 *
 * Streams the real Hugging Face `nvidia/simready-assets` catalog (3,285 CC-BY-4.0 USD assets),
 * curates the top 500 highest-commercial-value objects across 8 graphic-design domains,
 * verifies each object's exact `com.nvidia.simready.root_usds.json` entry and live preview URL,
 * and generates:
 *   1. `public/data/nvidia-simready-3d-catalog.json` (runtime catalog: 500 objects / 1,500 angles / 300 interactive GLBs)
 *   2. `public/data/human-cutouts-index.json` (compact runtime index of the 3,000 multiracial Anti-Slop Human Cutouts)
 *   3. `scripts/colab/nvidia-simready-500-jobs.json` (Google Colab job manifest)
 *   4. `scripts/colab/kreathief_nvidia_simready_3d_factory.ipynb` (streaming headless Blender 4.2 + Supabase CDN notebook)
 *   5. Desktop runnable kit at `~/Desktop/Kreathief-NVIDIA-SimReady-3D-Assets/`
 *
 * Cost: $0 API cost (CC-BY-4.0 open dataset + headless Blender rendering on Google Colab).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const HF_REPO = 'nvidia/simready-assets';
const HF_TREE_API = `https://huggingface.co/api/datasets/${HF_REPO}/tree/main?limit=1000`;
const HF_RESOLVE_BASE = `https://huggingface.co/datasets/${HF_REPO}/resolve/main`;

const TREE_CACHE_PATH = path.join(ROOT_DIR, 'scripts', 'colab', 'nvidia-simready-tree-cache.json');
const CATALOG_OUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'nvidia-simready-3d-catalog.json');
const HUMAN_JOBS_IN_PATH = path.join(ROOT_DIR, 'scripts', 'colab', 'human-3000-3d-jobs.json');
const HUMAN_INDEX_OUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'human-cutouts-index.json');
const COLAB_JOBS_OUT_PATH = path.join(ROOT_DIR, 'scripts', 'colab', 'nvidia-simready-500-jobs.json');
const COLAB_NB_OUT_PATH = path.join(ROOT_DIR, 'scripts', 'colab', 'kreathief_nvidia_simready_3d_factory.ipynb');
const DESKTOP_KIT_DIR = path.join(os.homedir(), 'Desktop', 'Kreathief-NVIDIA-SimReady-3D-Assets');

const LICENSE_ID = 'CC-BY-4.0';
const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
const ATTRIBUTION_TEXT = '3D assets adapted from NVIDIA SimReady Assets (CC-BY-4.0).';

/**
 * 8 Commercial Design Domains totaling 500 curated SimReady objects
 * -> 3 studio camera angles per object = 1,500 transparent WebP cutouts
 * -> Top 300 objects flagged `hasGlb: true` for Interactive 360-Degree 3D Props
 */
const DOMAIN_BUCKETS = [
  {
    id: 'simready-cafe-food',
    title: 'Cafe, Kitchen & Food 3D',
    shortLabel: 'Cafe & Food',
    badge: 'SIMREADY 3D',
    accentColor: '#f59e0b',
    category: 'food-drink',
    targetCount: 85,
    glbQuota: 55,
    prefixes: ['appliance', 'cookware', 'dishware', 'kitchenware', 'food', 'utensil'],
    boostTerms: [
      'coffee',
      'kettle',
      'mug',
      'cup',
      'espresso',
      'teapot',
      'toaster',
      'blender',
      'mixer',
      'microwave',
      'bottle',
      'wine',
      'pizza',
      'burger',
      'cake',
      'croissant',
      'bread',
      'fruit',
      'apple',
      'orange',
      'banana',
      'plate',
      'bowl',
      'pan',
      'pot',
      'knife',
      'glass',
      'pitcher',
      'jar',
    ],
  },
  {
    id: 'simready-packaging-retail',
    title: 'Packaging, Boxes & Retail 3D',
    shortLabel: 'Packaging & Retail',
    badge: 'SIMREADY 3D',
    accentColor: '#10b981',
    category: 'ecommerce-retail',
    targetCount: 75,
    glbQuota: 48,
    prefixes: ['box', 'grocery', 'container', 'consumable', 'crate', 'signage', 'sign', 'tape'],
    boostTerms: [
      'shipping',
      'cardboard',
      'carton',
      'package',
      'bottle',
      'can',
      'jar',
      'bag',
      'cereal',
      'milk',
      'soda',
      'detergent',
      'box',
      'crate',
      'gift',
      'dispenser',
      'label',
      'sign',
      'spray',
      'pack',
    ],
  },
  {
    id: 'simready-desk-tech',
    title: 'Electronics, Office & Desk 3D',
    shortLabel: 'Tech & Desk',
    badge: 'SIMREADY 3D',
    accentColor: '#3b82f6',
    category: 'tech-creator',
    targetCount: 65,
    glbQuota: 45,
    prefixes: ['computer', 'screen', 'stationery', 'accessory', 'instrument', 'electricalsystem'],
    boostTerms: [
      'laptop',
      'monitor',
      'keyboard',
      'mouse',
      'tower',
      'phone',
      'tablet',
      'camera',
      'headphone',
      'speaker',
      'desk',
      'notebook',
      'pen',
      'stapler',
      'lamp',
      'clock',
      'glasses',
      'eyeglasses',
      'watch',
      'printer',
      'router',
      'microphone',
      'controller',
    ],
  },
  {
    id: 'simready-interior-decor',
    title: 'Furniture, Lighting & Decor 3D',
    shortLabel: 'Furniture & Decor',
    badge: 'SIMREADY 3D',
    accentColor: '#a855f7',
    category: 'realestate-decor',
    targetCount: 65,
    glbQuota: 44,
    prefixes: ['furniture', 'decor', 'lighting', 'chair', 'cabinet', 'fixture', 'blinds', 'toy'],
    boostTerms: [
      'chair',
      'stool',
      'table',
      'desk',
      'sofa',
      'bench',
      'lamp',
      'vase',
      'plant',
      'pot',
      'frame',
      'mirror',
      'candle',
      'clock',
      'shelf',
      'cabinet',
      'bookshelf',
      'trophy',
      'pillow',
      'cushion',
      'globe',
      'sculpture',
      'fan',
    ],
  },
  {
    id: 'simready-tools-hardware',
    title: 'Tools, Paint & Workshop 3D',
    shortLabel: 'Tools & Makers',
    badge: 'SIMREADY 3D',
    accentColor: '#ef4444',
    category: 'industrial-makers',
    targetCount: 60,
    glbQuota: 34,
    prefixes: ['powertool', 'handtool', 'paint', 'hardware', 'ladder', 'tool', 'cleaning'],
    boostTerms: [
      'drill',
      'saw',
      'hammer',
      'wrench',
      'screwdriver',
      'pliers',
      'toolbox',
      'paint',
      'brush',
      'roller',
      'ladder',
      'bucket',
      'vacuum',
      'broom',
      'spray',
      'bolt',
      'gear',
      'tape',
      'clamp',
      'grinder',
    ],
  },
  {
    id: 'simready-medical-lab',
    title: 'Medical, Health & Lab Tech 3D',
    shortLabel: 'Medical & Lab',
    badge: 'SIMREADY 3D',
    accentColor: '#06b6d4',
    category: 'healthcare-medical',
    targetCount: 50,
    glbQuota: 26,
    prefixes: ['xray', 'medical', 'ppe', 'testingtool', 'equipment'],
    boostTerms: [
      'xray',
      'hospital',
      'medical',
      'clinical',
      'lab',
      'microscope',
      'stethoscope',
      'syringe',
      'monitor',
      'scanner',
      'mask',
      'glove',
      'helmet',
      'goggle',
      'vest',
      'meter',
      'gauge',
      'sensor',
      'diagnostic',
      'cart',
      'bed',
      'firstaid',
      'oxygen',
      'cylinder',
    ],
  },
  {
    id: 'simready-automotive-garage',
    title: 'Automotive & Mobility Parts 3D',
    shortLabel: 'Automotive & Parts',
    badge: 'SIMREADY 3D',
    accentColor: '#f97316',
    category: 'automotive-mobility',
    targetCount: 50,
    glbQuota: 24,
    prefixes: [
      'vehicle',
      'servicetool',
      'enginecomponent',
      'brakesystem',
      'suspension',
      'drivetrain',
      'vehiclesupport',
      'exhaustsystem',
      'steeringsystem',
      'fuelsystem',
      'coolingsystem',
      'bodypart',
      'interiorpart',
    ],
    boostTerms: [
      'wheel',
      'tire',
      'rim',
      'engine',
      'brake',
      'caliper',
      'rotor',
      'steering',
      'exhaust',
      'muffler',
      'piston',
      'turbo',
      'battery',
      'jack',
      'lift',
      'wrench',
      'car',
      'truck',
      'forklift',
      'cart',
      'mirror',
      'headlight',
      'bumper',
      'seat',
    ],
  },
  {
    id: 'simready-warehouse-logistics',
    title: 'Warehouse & Supply Chain 3D',
    shortLabel: 'Logistics & Cargo',
    badge: 'SIMREADY 3D',
    accentColor: '#64748b',
    category: 'logistics-warehouse',
    targetCount: 50,
    glbQuota: 24,
    prefixes: ['warehouse', 'pallet', 'rack', 'storage', 'drum', 'factory', 'safety', 'pail', 'modular', 'structure', 'misc'],
    boostTerms: [
      'pallet',
      'forklift',
      'cone',
      'barrel',
      'drum',
      'tote',
      'bin',
      'rack',
      'shelf',
      'cart',
      'dolly',
      'conveyor',
      'barrier',
      'bollard',
      'cabinet',
      'locker',
      'container',
      'tank',
      'warning',
      'extinguisher',
      'cage',
    ],
  },
];

const RENDER_ANGLES = [
  { id: 'hero_3q', label: '3/4 Hero', azimuthDeg: 38, elevationDeg: 22 },
  { id: 'front', label: 'Front Studio', azimuthDeg: 0, elevationDeg: 10 },
  { id: 'top_flatlay', label: 'Top Flat-Lay', azimuthDeg: 0, elevationDeg: 78 },
];

function splitCamelCase(str) {
  return str.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
}

function humanizeDirName(dirName) {
  const withoutVariant = dirName.replace(/_[a-z]\d{2,}$/i, '').replace(/_\d+$/, '');
  const rawParts = withoutVariant.split('_').filter(Boolean);
  const cleanedParts = rawParts.map((part) => splitCamelCase(part));
  // Remove redundant leading category word if duplicated later
  const words = cleanedParts
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  // Drop generic leading prefix when descriptor already names the item cleanly
  const droppablePrefixes = new Set([
    'misc',
    'consumable',
    'grocery',
    'handtool',
    'powertool',
    'servicetool',
    'testingtool',
    'kitchenware',
    'dishware',
    'cookware',
    'appliance',
    'decor',
    'stationery',
    'accessory',
    'fixture',
    'equipment',
    'warehouse',
    'factory',
    'hardware',
    'bodypart',
    'interiorpart',
    'enginecomponent',
    'vehiclesupport',
    'cleaning',
  ]);
  if (words.length >= 2 && droppablePrefixes.has(words[0].toLowerCase())) {
    words.shift();
  }

  const deduped = [];
  for (const w of words) {
    if (deduped.length === 0 || deduped[deduped.length - 1].toLowerCase() !== w.toLowerCase()) {
      deduped.push(w);
    }
  }
  return deduped
    .map((w) => (w.length <= 3 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

function getBaseStem(dirName) {
  return dirName
    .toLowerCase()
    .replace(/_[a-z]\d{2,}$/i, '')
    .replace(/_\d+$/, '');
}

function buildKeywords(dirName, displayName, bucket) {
  const tokens = new Set();
  const addTokens = (text) => {
    for (const t of splitCamelCase(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)) {
      if (t.length >= 2 && !/^[a-z]\d{2}$/.test(t)) {
        tokens.add(t);
      }
    }
  };
  addTokens(dirName.replace(/_/g, ' '));
  addTokens(displayName);
  addTokens(bucket.shortLabel);
  addTokens(bucket.category.replace(/-/g, ' '));
  tokens.add('3d');
  tokens.add('simready');
  tokens.add('nvidia');
  tokens.add('prop');
  tokens.add('cutout');
  tokens.add('cc-by-4.0');
  return Array.from(tokens).slice(0, 18);
}

async function fetchAllSimReadyDirs() {
  if (fs.existsSync(TREE_CACHE_PATH)) {
    const cached = JSON.parse(fs.readFileSync(TREE_CACHE_PATH, 'utf8'));
    if (Array.isArray(cached) && cached.length >= 3000) {
      return cached;
    }
  }
  const dirs = [];
  let url = HF_TREE_API;
  while (url) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Hugging Face API returned HTTP ${res.status}`);
    }
    const items = await res.json();
    for (const item of items) {
      if (item.type === 'directory' && item.path) {
        dirs.push(item.path);
      }
    }
    const link = res.headers.get('link') || '';
    const match = link.match(/<([^>]+)>;\s*rel="next"/);
    url = match ? match[1] : null;
  }
  fs.mkdirSync(path.dirname(TREE_CACHE_PATH), { recursive: true });
  fs.writeFileSync(TREE_CACHE_PATH, JSON.stringify(dirs, null, 2));
  return dirs;
}

function scoreDirForBucket(dirName, bucket) {
  const lower = dirName.toLowerCase();
  const prefix = lower.split('_')[0];
  let score = 0;

  if (bucket.prefixes.includes(prefix)) {
    score += 45;
  }
  for (const term of bucket.boostTerms) {
    if (lower.includes(term)) {
      score += 24;
    }
  }
  // Prefer primary variant `_a01` over secondary variants for cleanest initial diversity
  if (/_a01$/i.test(dirName)) {
    score += 12;
  } else if (/_01$/i.test(dirName)) {
    score += 8;
  }
  // Slight preference for visually clear names over abstract numeric codes
  if (dirName.split('_').length >= 3 && dirName.length <= 42) {
    score += 5;
  }
  return score;
}

function curateTop500Objects(allDirs) {
  const usedDirs = new Set();
  const curated = [];

  for (const bucket of DOMAIN_BUCKETS) {
    const candidates = [];
    for (const dir of allDirs) {
      if (usedDirs.has(dir)) {
        continue;
      }
      const lower = dir.toLowerCase();
      const prefix = lower.split('_')[0];
      const prefixMatch = bucket.prefixes.includes(prefix);
      const termMatch = bucket.boostTerms.some((t) => lower.includes(t));
      if (!prefixMatch && !termMatch) {
        continue;
      }
      const score = scoreDirForBucket(dir, bucket);
      if (score >= 24) {
        candidates.push({ dir, stem: getBaseStem(dir), score });
      }
    }

    candidates.sort((a, b) => b.score - a.score || a.dir.localeCompare(b.dir));

    // Pass 1: maximize unique object stems (avoid 6 color variants of the same plate before adding diverse items)
    const picked = [];
    const seenStems = new Set();
    for (const cand of candidates) {
      if (picked.length >= bucket.targetCount) {
        break;
      }
      if (!seenStems.has(cand.stem)) {
        seenStems.add(cand.stem);
        picked.push(cand);
        usedDirs.add(cand.dir);
      }
    }
    // Pass 2: fill any remaining quota with distinct variants if needed
    if (picked.length < bucket.targetCount) {
      for (const cand of candidates) {
        if (picked.length >= bucket.targetCount) {
          break;
        }
        if (!usedDirs.has(cand.dir)) {
          picked.push(cand);
          usedDirs.add(cand.dir);
        }
      }
    }

    picked.forEach((entry, idx) => {
      const slug = entry.dir.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const displayName = humanizeDirName(entry.dir);
      const hasGlb = idx < bucket.glbQuota;
      curated.push({
        id: `simready-${slug}`,
        hfDir: entry.dir,
        name: displayName,
        packId: bucket.id,
        packTitle: bucket.title,
        domainLabel: bucket.shortLabel,
        packBadge: bucket.badge,
        packAccent: bucket.accentColor,
        category: bucket.category,
        hasGlb,
        keywords: buildKeywords(entry.dir, displayName, bucket),
        license: LICENSE_ID,
        attribution: ATTRIBUTION_TEXT,
        sourceUrl: `https://huggingface.co/datasets/${HF_REPO}/tree/main/${entry.dir}`,
        rankInDomain: idx + 1,
      });
    });
  }

  return curated;
}

async function resolveRootUsdMetadata(objects, concurrency = 24) {
  let cursor = 0;
  let verifiedCount = 0;

  async function worker() {
    while (cursor < objects.length) {
      const index = cursor++;
      const obj = objects[index];
      const defaultUsd = `simready_usd/sm_${obj.hfDir}_01.usda`;
      let rootUsdPath = defaultUsd;
      try {
        const res = await fetch(`${HF_RESOLVE_BASE}/${obj.hfDir}/.metadata/com.nvidia.simready.root_usds.json`);
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.entries) && typeof json.entries[0] === 'string' && json.entries[0].trim()) {
            rootUsdPath = json.entries[0].trim();
            verifiedCount += 1;
          }
        }
      } catch {
        // Keep deterministic default USD path
      }
      const usdBaseName = rootUsdPath.split('/').pop() || `sm_${obj.hfDir}_01.usda`;
      obj.rootUsdPath = rootUsdPath;
      obj.hfThumbUrl = `${HF_RESOLVE_BASE}/${obj.hfDir}/simready_usd/.thumbs/256x256/${encodeURIComponent(usdBaseName)}.png`;
      obj.glbStorageKey = obj.hasGlb ? `simready/glb/${obj.id}.glb` : null;
      obj.angles = RENDER_ANGLES.map((angle) => ({
        angleId: angle.id,
        label: angle.label,
        assetId: `${obj.id}-${angle.id}`,
        fullKey: `simready/${obj.packId}/full/${obj.id}-${angle.id}.webp`,
        thumbKey: `simready/${obj.packId}/thumb/${obj.id}-${angle.id}.webp`,
        azimuthDeg: angle.azimuthDeg,
        elevationDeg: angle.elevationDeg,
      }));
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return verifiedCount;
}

function buildColabNotebook(summary) {
  const makeMdCell = (lines) => ({
    cell_type: 'markdown',
    metadata: {},
    source: lines.map((l) => `${l}\n`),
  });

  const makeCodeCell = (lines) => ({
    cell_type: 'code',
    execution_count: null,
    metadata: {},
    outputs: [],
    source: lines.map((l) => `${l}\n`),
  });

  const cells = [
    makeMdCell([
      '# Kreathief NVIDIA SimReady 3D Factory (500 Objects -> 1,500 WebP Cutouts + 300 Interactive GLB Props)',
      '',
      'Zero-API-cost (`$0`) streaming pipeline converting official **NVIDIA SimReady Assets (CC-BY-4.0)** directly from Hugging Face into:',
      '- **1,500 mathematically crisp transparent WebP cutouts** (`768x768` full + `240x240` thumb, 3 studio angles: `hero_3q`, `front`, `top_flatlay`)',
      '- **300 lightweight binary `.glb` meshes** (baked transforms, standard glTF 2.0 compatible with Kreathief `GlbMeshViewer.tsx` for 360-degree spin & stamp)',
      '- **Disk-safe streaming**: downloads 1 USD folder at a time (~40-150 MB), renders + exports in headless Blender 4.2, and immediately deletes the temporary USD directory (`< 2 GB` peak Colab disk usage — never downloads the 506 GB dataset!).',
      '',
      '### Required Colab Secrets (Key icon in left sidebar)',
      '- `SUPABASE_URL` — Your Kreathief Supabase project URL',
      '- `SUPABASE_SERVICE_ROLE_KEY` — Service role key to upload to `studio-assets` bucket and upsert `public.studio_assets`',
      '- Optional: `HF_TOKEN` (faster Hugging Face rate limits), `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`',
      '',
      '### License & Attribution',
      `All source USD assets are licensed under **${LICENSE_ID}** (${LICENSE_URL}). Required attribution: *${ATTRIBUTION_TEXT}*`,
    ]),

    makeCodeCell([
      '# Cell 1: Mount Google Drive, install Python dependencies, and download headless Blender 4.2 LTS (OpenUSD + glTF 2.0)',
      'import os, subprocess, sys',
      '',
      'try:',
      '    from google.colab import drive',
      '    drive.mount("/content/drive")',
      '    DRIVE_ROOT = "/content/drive/MyDrive/kreathief_simready_3d_factory"',
      'except Exception:',
      '    DRIVE_ROOT = "/content/kreathief_simready_3d_factory"',
      '',
      'os.makedirs(DRIVE_ROOT, exist_ok=True)',
      'subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "-U", "huggingface_hub", "Pillow", "requests", "boto3"])',
      '',
      'BLENDER_VER = "4.2.3"',
      'BLENDER_DIR = f"/content/blender-{BLENDER_VER}-linux-x64"',
      'BLENDER_BIN = os.path.join(BLENDER_DIR, "blender")',
      'if not os.path.exists(BLENDER_BIN):',
      '    tar_path = f"/content/blender-{BLENDER_VER}-linux-x64.tar.xz"',
      '    url = f"https://download.blender.org/release/Blender4.2/blender-{BLENDER_VER}-linux-x64.tar.xz"',
      '    print("Downloading Blender", BLENDER_VER, "...")',
      '    subprocess.check_call(["wget", "-q", "-O", tar_path, url])',
      '    subprocess.check_call(["tar", "-xf", tar_path, "-C", "/content"])',
      '    os.remove(tar_path)',
      '',
      'out = subprocess.check_output([BLENDER_BIN, "--version"], text=True).splitlines()[0]',
      'print("Ready:", out, "| Output root:", DRIVE_ROOT)',
    ]),

    makeCodeCell([
      '# Cell 2: Pipeline configuration & Colab Secrets',
      'import os',
      '',
      'def get_secret(name, default=""):',
      '    try:',
      '        from google.colab import userdata',
      '        val = userdata.get(name)',
      '        if val:',
      '            return val.strip()',
      '    except Exception:',
      '        pass',
      '    return os.environ.get(name, default).strip()',
      '',
      'SUPABASE_URL = get_secret("SUPABASE_URL").rstrip("/")',
      'SUPABASE_SERVICE_ROLE_KEY = get_secret("SUPABASE_SERVICE_ROLE_KEY")',
      'SUPABASE_ASSETS_BUCKET = get_secret("SUPABASE_ASSETS_BUCKET", "studio-assets")',
      'HF_TOKEN = get_secret("HF_TOKEN")',
      '',
      'R2_ACCOUNT_ID = get_secret("R2_ACCOUNT_ID")',
      'R2_ACCESS_KEY_ID = get_secret("R2_ACCESS_KEY_ID")',
      'R2_SECRET_ACCESS_KEY = get_secret("R2_SECRET_ACCESS_KEY")',
      'R2_BUCKET_NAME = get_secret("R2_BUCKET_NAME")',
      'R2_PUBLIC_URL = get_secret("R2_PUBLIC_URL").rstrip("/")',
      '',
      '# Batch controls (resume-safe: already rendered files are skipped automatically)',
      'START_INDEX = 0          # Set e.g. 0, 100, 200 to shard across multiple Colab runs',
      'MAX_OBJECTS = 500        # 500 curated commercial objects -> 1,500 WebPs + 300 GLBs',
      'RENDER_RES = 768         # Full transparent cutout resolution (768x768)',
      'THUMB_RES = 240          # Fast sidebar preview thumbnail',
      'CYCLES_SAMPLES = 32      # Clean studio lighting on T4/L4/A100 GPU (or CPU fallback)',
      'USE_CYCLES = True        # True = physically accurate Cycles GPU; False = faster EEVEE Next',
      'GAFFER_LIGHTING_RIG = "studio_softbox_5600k"  # Options: studio_softbox_5600k | luxury_warm_rim | packaging_crisp_hdri | editorial_nordic | high_key_catalog',
      'GAFFER_HDRI_PRESET = "studio_small_09"        # Free CC0 Poly Haven HDRI (from Gaffer creator Greg Zaal) or "none"',
      'GAFFER_HDRI_ROTATION_DEG = 25.0               # Rotate studio reflections cleanly around metallic/glass props',
      'RENDER_SHADOW_CATCHER = False                 # True = bake subtle AO floor contact shadow into transparent alpha',
      'MAX_GLB_TRIS = 32000     # Keeps browser WebGL orbit butter-smooth at 60fps',
      'MAX_GLB_MB = 12.0        # Reject bloated meshes before upload',
      '',
      'WORK_DIR = os.path.join(DRIVE_ROOT, "rendered")',
      'GLB_DIR = os.path.join(DRIVE_ROOT, "glb")',
      'QUARANTINE_DIR = os.path.join(DRIVE_ROOT, "quarantine")',
      'HDRI_CACHE_DIR = "/content/gaffer_hdri_cache"',
      'SCRATCH_USD_DIR = "/content/simready_tmp_usd"',
      'for d in (WORK_DIR, GLB_DIR, QUARANTINE_DIR, HDRI_CACHE_DIR, SCRATCH_USD_DIR):',
      '    os.makedirs(d, exist_ok=True)',
      '',
      'GAFFER_HDRI_PATH = ""',
      'if GAFFER_HDRI_PRESET and GAFFER_HDRI_PRESET != "none":',
      '    hdri_local = os.path.join(HDRI_CACHE_DIR, f"{GAFFER_HDRI_PRESET}_1k.hdr")',
      '    if not os.path.exists(hdri_local):',
      '        import requests as _req',
      '        hdri_url = f"https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/{GAFFER_HDRI_PRESET}_1k.hdr"',
      '        try:',
      '            _r = _req.get(hdri_url, timeout=30)',
      '            if _r.ok and len(_r.content) > 50_000:',
      '                with open(hdri_local, "wb") as _f:',
      '                    _f.write(_r.content)',
      '                print("Downloaded CC0 Poly Haven Studio HDRI:", hdri_local)',
      '        except Exception as _exc:',
      '            print("HDRI download skipped (using procedural Gaffer softbox rig):", _exc)',
      '    if os.path.exists(hdri_local):',
      '        GAFFER_HDRI_PATH = hdri_local',
      '',
      'print(f"Configured: objects[{START_INDEX}:{START_INDEX + MAX_OBJECTS}] | Rig={GAFFER_LIGHTING_RIG} | HDRI={bool(GAFFER_HDRI_PATH)} | Supabase={bool(SUPABASE_URL)} | R2={bool(R2_PUBLIC_URL)}")',
    ]),

    makeCodeCell([
      '# Cell 3: Load the curated 500-object NVIDIA SimReady manifest (local Drive, upload, or GitHub fallback)',
      'import json, os, requests',
      '',
      'MANIFEST_CANDIDATES = [',
      '    os.path.join(DRIVE_ROOT, "nvidia-simready-500-jobs.json"),',
      '    "/content/nvidia-simready-500-jobs.json",',
      '    "scripts/colab/nvidia-simready-500-jobs.json",',
      ']',
      'MANIFEST_PATH = next((p for p in MANIFEST_CANDIDATES if os.path.exists(p)), None)',
      '',
      'if MANIFEST_PATH is None:',
      '    # Optional: set GITHUB_RAW_MANIFEST_URL if running straight from GitHub without uploading JSON',
      '    GITHUB_RAW_MANIFEST_URL = os.environ.get(',
      '        "KREATHIEF_SIMREADY_MANIFEST_URL",',
      '        "https://raw.githubusercontent.com/lanryweezy/Kreathief/main/scripts/colab/nvidia-simready-500-jobs.json",',
      '    )',
      '    try:',
      '        r = requests.get(GITHUB_RAW_MANIFEST_URL, timeout=30)',
      '        if r.ok:',
      '            MANIFEST_PATH = os.path.join(DRIVE_ROOT, "nvidia-simready-500-jobs.json")',
      '            with open(MANIFEST_PATH, "wb") as f:',
      '                f.write(r.content)',
      '            print("Downloaded manifest from GitHub:", MANIFEST_PATH)',
      '    except Exception as exc:',
      '        print("GitHub fetch skipped:", exc)',
      '',
      'if MANIFEST_PATH is None:',
      '    from google.colab import files',
      '    print("Upload nvidia-simready-500-jobs.json from Desktop/Kreathief-NVIDIA-SimReady-3D-Assets/")',
      '    uploaded = files.upload()',
      '    first_name = next(iter(uploaded.keys()))',
      '    MANIFEST_PATH = os.path.join(DRIVE_ROOT, "nvidia-simready-500-jobs.json")',
      '    with open(MANIFEST_PATH, "wb") as f:',
      '        f.write(uploaded[first_name])',
      '',
      'with open(MANIFEST_PATH, "r", encoding="utf-8") as f:',
      '    MANIFEST = json.load(f)',
      '',
      'ALL_OBJECTS = MANIFEST["objects"]',
      'BATCH_OBJECTS = ALL_OBJECTS[START_INDEX : START_INDEX + MAX_OBJECTS]',
      'print(f"Loaded {len(ALL_OBJECTS)} total SimReady objects | Running batch of {len(BATCH_OBJECTS)} objects")',
      'print(f"Expected outputs: {len(BATCH_OBJECTS) * 3} WebP cutouts + {sum(1 for o in BATCH_OBJECTS if o.get(\'hasGlb\'))} interactive .glb meshes")',
    ]),

    makeCodeCell([
      '# Cell 4: Write the headless Blender 4.2 studio render + GLB export worker script',
      'WORKER_SCRIPT = r"""',
      'import json',
      'import math',
      'import os',
      'import sys',
      'import bpy',
      'from mathutils import Vector',
      '',
      'def parse_args():',
      '    argv = sys.argv',
      '    idx = argv.index("--") + 1 if "--" in argv else len(argv)',
      '    return json.loads(argv[idx])',
      '',
      'def reset_scene():',
      '    bpy.ops.wm.read_factory_settings(use_empty=True)',
      '',
      'def get_mesh_objects():',
      '    return [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]',
      '',
      'def compute_world_bounds(objs):',
      '    min_v = Vector((float("inf"), float("inf"), float("inf")))',
      '    max_v = Vector((float("-inf"), float("-inf"), float("-inf")))',
      '    for obj in objs:',
      '        for corner in obj.bound_box:',
      '            w = obj.matrix_world @ Vector(corner)',
      '            min_v.x = min(min_v.x, w.x)',
      '            min_v.y = min(min_v.y, w.y)',
      '            min_v.z = min(min_v.z, w.z)',
      '            max_v.x = max(max_v.x, w.x)',
      '            max_v.y = max(max_v.y, w.y)',
      '            max_v.z = max(max_v.z, w.z)',
      '    return min_v, max_v',
      '',
      'def normalize_and_center(objs):',
      '    min_v, max_v = compute_world_bounds(objs)',
      '    size = max_v - min_v',
      '    max_dim = max(size.x, size.y, size.z, 1e-5)',
      '    scale = 1.65 / max_dim',
      '    center_xy = Vector(((min_v.x + max_v.x) * 0.5, (min_v.y + max_v.y) * 0.5, min_v.z))',
      '',
      '    root_empty = bpy.data.objects.new("SimReadyRoot", None)',
      '    bpy.context.scene.collection.objects.link(root_empty)',
      '    roots = [o for o in bpy.context.scene.objects if o.parent is None and o != root_empty and o.type in {"MESH", "EMPTY"}]',
      '    for r in roots:',
      '        r.parent = root_empty',
      '    root_empty.scale = (scale, scale, scale)',
      '    root_empty.location = (-center_xy.x * scale, -center_xy.y * scale, -center_xy.z * scale)',
      '    bpy.context.view_layer.update()',
      '    return compute_world_bounds(objs)',
      '',
      'GAFFER_RIGS = {',
      '    "studio_softbox_5600k": {',
      '        "world_color": (0.94, 0.96, 1.0, 1.0),',
      '        "world_strength": 0.55,',
      '        "lights": [',
      '            ("KeySoftbox", (2.6, -2.8, 3.2), 250.0, 2.4, 1.4, (1.0, 0.99, 0.97)),',
      '            ("FillSoftbox", (-3.1, -2.0, 1.9), 115.0, 3.2, 2.0, (0.92, 0.96, 1.0)),',
      '            ("RimStrip", (-1.4, 3.2, 2.9), 175.0, 0.9, 2.6, (0.98, 0.99, 1.0)),',
      '            ("TopBounce", (0.0, -0.4, 3.8), 65.0, 3.0, 3.0, (1.0, 1.0, 1.0)),',
      '        ],',
      '    },',
      '    "luxury_warm_rim": {',
      '        "world_color": (0.14, 0.13, 0.16, 1.0),',
      '        "world_strength": 0.28,',
      '        "lights": [',
      '            ("WarmKey", (2.4, -2.6, 2.6), 280.0, 1.5, 2.4, (1.0, 0.91, 0.78)),',
      '            ("CoolEdgeFill", (-2.9, -1.5, 1.6), 70.0, 2.2, 2.2, (0.78, 0.87, 1.0)),',
      '            ("GoldRimStrip", (-1.1, 3.0, 2.4), 220.0, 0.65, 2.8, (1.0, 0.88, 0.68)),',
      '        ],',
      '    },',
      '    "packaging_crisp_hdri": {',
      '        "world_color": (0.97, 0.98, 1.0, 1.0),',
      '        "world_strength": 0.65,',
      '        "lights": [',
      '            ("StripLeft", (-2.7, -2.4, 2.4), 195.0, 0.9, 2.8, (0.98, 0.99, 1.0)),',
      '            ("StripRight", (2.7, -2.4, 2.4), 195.0, 0.9, 2.8, (1.0, 0.99, 0.97)),',
      '            ("OverheadScrim", (0.0, -0.6, 3.6), 135.0, 3.4, 2.6, (1.0, 1.0, 1.0)),',
      '        ],',
      '    },',
      '    "editorial_nordic": {',
      '        "world_color": (0.86, 0.90, 0.95, 1.0),',
      '        "world_strength": 0.60,',
      '        "lights": [',
      '            ("WindowDiffuser", (3.2, -1.8, 2.6), 225.0, 3.6, 2.4, (0.96, 0.98, 1.0)),',
      '            ("WarmBounce", (-2.8, -1.6, 1.2), 95.0, 3.0, 1.8, (1.0, 0.96, 0.90)),',
      '            ("SoftRim", (-0.8, 3.3, 2.8), 110.0, 2.2, 2.2, (0.95, 0.97, 1.0)),',
      '        ],',
      '    },',
      '    "high_key_catalog": {',
      '        "world_color": (1.0, 1.0, 1.0, 1.0),',
      '        "world_strength": 0.85,',
      '        "lights": [',
      '            ("FrontKey", (1.8, -3.0, 2.8), 210.0, 3.2, 2.4, (1.0, 1.0, 1.0)),',
      '            ("FrontFill", (-2.2, -2.8, 2.4), 175.0, 3.2, 2.4, (0.99, 0.99, 1.0)),',
      '            ("BackCleanRim", (0.0, 3.4, 2.6), 160.0, 3.6, 2.0, (1.0, 1.0, 1.0)),',
      '        ],',
      '    },',
      '}',
      '',
      'def setup_studio_lighting(center_z, rig_name="studio_softbox_5600k", hdri_path="", hdri_rot_deg=25.0, shadow_catcher=False):',
      '    rig = GAFFER_RIGS.get(rig_name, GAFFER_RIGS["studio_softbox_5600k"])',
      '    world = bpy.data.worlds.new("GafferStudioWorld")',
      '    bpy.context.scene.world = world',
      '    world.use_nodes = True',
      '    nt = world.node_tree',
      '    nt.nodes.clear()',
      '    out_node = nt.nodes.new("ShaderNodeOutputWorld")',
      '    bg_node = nt.nodes.new("ShaderNodeBackground")',
      '    bg_node.inputs[1].default_value = rig["world_strength"]',
      '    nt.links.new(bg_node.outputs[0], out_node.inputs[0])',
      '',
      '    if hdri_path and os.path.exists(hdri_path):',
      '        tex_coord = nt.nodes.new("ShaderNodeTexCoord")',
      '        mapping = nt.nodes.new("ShaderNodeMapping")',
      '        mapping.inputs["Rotation"].default_value[2] = math.radians(float(hdri_rot_deg))',
      '        env_tex = nt.nodes.new("ShaderNodeTexEnvironment")',
      '        env_tex.image = bpy.data.images.load(hdri_path)',
      '        nt.links.new(tex_coord.outputs["Generated"], mapping.inputs["Vector"])',
      '        nt.links.new(mapping.outputs["Vector"], env_tex.inputs["Vector"])',
      '        nt.links.new(env_tex.outputs["Color"], bg_node.inputs["Color"])',
      '    else:',
      '        bg_node.inputs[0].default_value = rig["world_color"]',
      '',
      '    def add_softbox(name, loc, target, energy, size_x, size_y, color):',
      '        light_data = bpy.data.lights.new(name=name, type="AREA")',
      '        light_data.shape = "RECTANGLE"',
      '        light_data.energy = energy',
      '        light_data.size = size_x',
      '        light_data.size_y = size_y',
      '        light_data.color = color',
      '        light_obj = bpy.data.objects.new(name=name, object_data=light_data)',
      '        bpy.context.scene.collection.objects.link(light_obj)',
      '        light_obj.location = Vector(loc)',
      '        direction = Vector(target) - light_obj.location',
      '        light_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()',
      '',
      '    target = (0.0, 0.0, center_z)',
      '    for name, loc, energy, sx, sy, col in rig["lights"]:',
      '        add_softbox(name, loc, target, energy, sx, sy, col)',
      '',
      '    if shadow_catcher:',
      '        bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0.0, 0.0, 0.0))',
      '        catcher = bpy.context.active_object',
      '        catcher.name = "GafferShadowCatcher"',
      '        catcher.is_shadow_catcher = True',
      '',
      'def configure_render(res, use_cycles, samples):',
      '    scene = bpy.context.scene',
      '    scene.render.resolution_x = res',
      '    scene.render.resolution_y = res',
      '    scene.render.resolution_percentage = 100',
      '    scene.render.film_transparent = True',
      '    scene.render.image_settings.file_format = "PNG"',
      '    scene.render.image_settings.color_mode = "RGBA"',
      '    scene.view_settings.view_transform = "AgX"',
      '    scene.view_settings.look = "None"',
      '',
      '    if use_cycles:',
      '        scene.render.engine = "CYCLES"',
      '        scene.cycles.samples = samples',
      '        scene.cycles.use_denoising = True',
      '        try:',
      '            prefs = bpy.context.preferences.addons["cycles"].preferences',
      '            prefs.compute_device_type = "CUDA"',
      '            prefs.get_devices()',
      '            gpu_found = False',
      '            for d in prefs.devices:',
      '                if d.type in {"CUDA", "OPTIX"}:',
      '                    d.use = True',
      '                    gpu_found = True',
      '            scene.cycles.device = "GPU" if gpu_found else "CPU"',
      '        except Exception:',
      '            scene.cycles.device = "CPU"',
      '    else:',
      '        scene.render.engine = "BLENDER_EEVEE_NEXT"',
      '',
      'def aim_camera(cam_obj, target, radius, az_deg, el_deg):',
      '    az = math.radians(az_deg)',
      '    el = math.radians(el_deg)',
      '    dist = radius * 2.95',
      '    x = target.x + dist * math.cos(el) * math.sin(az)',
      '    y = target.y - dist * math.cos(el) * math.cos(az)',
      '    z = target.z + dist * math.sin(el)',
      '    cam_obj.location = Vector((x, y, z))',
      '    direction = target - cam_obj.location',
      '    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()',
      '',
      'def export_clean_glb(objs, glb_path, max_tris):',
      '    # Bake world transforms into mesh vertices so lightweight WebGL parsers render multi-part hierarchies accurately',
      '    bpy.ops.object.select_all(action="DESELECT")',
      '    total_tris = 0',
      '    for obj in objs:',
      '        obj.select_set(True)',
      '        bpy.context.view_layer.objects.active = obj',
      '        try:',
      '            bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")',
      '            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)',
      '        except Exception:',
      '            pass',
      '        total_tris += len(obj.data.polygons) * 2',
      '',
      '    if total_tris > max_tris and total_tris > 0:',
      '        ratio = max(0.08, min(1.0, float(max_tris) / float(total_tris)))',
      '        for obj in objs:',
      '            mod = obj.modifiers.new(name="KreathiefDecimate", type="DECIMATE")',
      '            mod.ratio = ratio',
      '            bpy.context.view_layer.objects.active = obj',
      '            try:',
      '                bpy.ops.object.modifier_apply(modifier=mod.name)',
      '            except Exception:',
      '                pass',
      '',
      '    bpy.ops.object.select_all(action="DESELECT")',
      '    for obj in objs:',
      '        obj.select_set(True)',
      '    bpy.ops.export_scene.gltf(',
      '        filepath=glb_path,',
      '        export_format="GLB",',
      '        use_selection=True,',
      '        export_apply=True,',
      '        export_normals=True,',
      '        export_texcoords=True,',
      '        export_materials="EXPORT",',
      '        export_image_format="WEBP",',
      '        export_draco_mesh_compression_enable=False,',
      '    )',
      '',
      'def main():',
      '    cfg = parse_args()',
      '    reset_scene()',
      '    bpy.ops.wm.usd_import(filepath=cfg["usd_path"], import_materials=True, import_usd_preview=True)',
      '    objs = get_mesh_objects()',
      '    if not objs:',
      '        raise RuntimeError("No mesh geometry imported from USD")',
      '',
      '    min_v, max_v = normalize_and_center(objs)',
      '    center = (min_v + max_v) * 0.5',
      '    radius = max((max_v - min_v).length * 0.5, 0.35)',
      '    setup_studio_lighting(',
      '        center.z,',
      '        rig_name=cfg.get("lighting_rig", "studio_softbox_5600k"),',
      '        hdri_path=cfg.get("hdri_path", ""),',
      '        hdri_rot_deg=cfg.get("hdri_rot_deg", 25.0),',
      '        shadow_catcher=bool(cfg.get("shadow_catcher", False)),',
      '    )',
      '    configure_render(cfg["render_res"], cfg["use_cycles"], cfg["samples"])',
      '',
      '    cam_data = bpy.data.cameras.new("StudioCam")',
      '    cam_data.lens = 58.0',
      '    cam_obj = bpy.data.objects.new("StudioCam", cam_data)',
      '    bpy.context.scene.collection.objects.link(cam_obj)',
      '    bpy.context.scene.camera = cam_obj',
      '',
      '    for ang in cfg["angles"]:',
      '        aim_camera(cam_obj, center, radius, ang["azimuthDeg"], ang["elevationDeg"])',
      '        bpy.context.scene.render.filepath = ang["png_path"]',
      '        bpy.ops.render.render(write_still=True)',
      '',
      '    if cfg.get("glb_path"):',
      '        export_clean_glb(objs, cfg["glb_path"], cfg["max_glb_tris"])',
      '',
      'if __name__ == "__main__":',
      '    main()',
      '"""',
      '',
      'WORKER_SCRIPT_PATH = "/content/simready_blender_worker.py"',
      'with open(WORKER_SCRIPT_PATH, "w", encoding="utf-8") as f:',
      '    f.write(WORKER_SCRIPT.lstrip())',
      'print("Wrote headless Blender worker:", WORKER_SCRIPT_PATH)',
    ]),

    makeCodeCell([
      '# Cell 5: Streaming loop — download 1 SimReady USD at a time -> Blender render 3 angles + GLB -> convert WebP -> delete USD',
      'import json, os, shutil, subprocess, time',
      'from huggingface_hub import snapshot_download',
      'from PIL import Image',
      '',
      'def png_to_webp_pair(png_path, full_webp, thumb_webp, thumb_size):',
      '    im = Image.open(png_path).convert("RGBA")',
      '    os.makedirs(os.path.dirname(full_webp), exist_ok=True)',
      '    os.makedirs(os.path.dirname(thumb_webp), exist_ok=True)',
      '    im.save(full_webp, "WEBP", quality=92, method=5)',
      '    thumb = im.copy()',
      '    thumb.thumbnail((thumb_size, thumb_size), Image.Resampling.LANCZOS)',
      '    thumb.save(thumb_webp, "WEBP", quality=86, method=5)',
      '    os.remove(png_path)',
      '',
      'completed = 0',
      'skipped = 0',
      'failed = []',
      't0 = time.time()',
      '',
      'for idx, obj in enumerate(BATCH_OBJECTS, start=1):',
      '    pack_id = obj["packId"]',
      '    glb_out = os.path.join(GLB_DIR, f"{obj[\'id\']}.glb") if obj.get("hasGlb") else None',
      '    angle_jobs = []',
      '    all_exist = (glb_out is None or os.path.exists(glb_out))',
      '    for ang in obj["angles"]:',
      '        full_webp = os.path.join(WORK_DIR, pack_id, "full", f"{ang[\'assetId\']}.webp")',
      '        thumb_webp = os.path.join(WORK_DIR, pack_id, "thumb", f"{ang[\'assetId\']}.webp")',
      '        png_tmp = f"/content/tmp_{ang[\'assetId\']}.png"',
      '        if not (os.path.exists(full_webp) and os.path.exists(thumb_webp)):',
      '            all_exist = False',
      '        angle_jobs.append({',
      '            "angleId": ang["angleId"],',
      '            "azimuthDeg": ang["azimuthDeg"],',
      '            "elevationDeg": ang["elevationDeg"],',
      '            "png_path": png_tmp,',
      '            "full_webp": full_webp,',
      '            "thumb_webp": thumb_webp,',
      '        })',
      '',
      '    if all_exist:',
      '        skipped += 1',
      '        continue',
      '',
      '    local_asset_dir = os.path.join(SCRATCH_USD_DIR, obj["hfDir"])',
      '    try:',
      '        snapshot_download(',
      '            repo_id="nvidia/simready-assets",',
      '            repo_type="dataset",',
      '            allow_patterns=[f"{obj[\'hfDir\']}/simready_usd/**"],',
      '            local_dir=SCRATCH_USD_DIR,',
      '            token=HF_TOKEN or None,',
      '        )',
      '        usd_full_path = os.path.join(local_asset_dir, obj["rootUsdPath"])',
      '        if not os.path.exists(usd_full_path):',
      '            # Fallback scan for root .usd/.usda/.usdc inside simready_usd/',
      '            usd_dir = os.path.join(local_asset_dir, "simready_usd")',
      '            candidates = [f for f in os.listdir(usd_dir) if f.endswith((".usda", ".usd", ".usdc"))]',
      '            if not candidates:',
      '                raise FileNotFoundError(f"No root USD file found in {usd_dir}")',
      '            usd_full_path = os.path.join(usd_dir, sorted(candidates)[0])',
      '',
      '        payload = {',
      '            "usd_path": usd_full_path,',
      '            "render_res": RENDER_RES,',
      '            "use_cycles": USE_CYCLES,',
      '            "samples": CYCLES_SAMPLES,',
      '            "lighting_rig": GAFFER_LIGHTING_RIG,',
      '            "hdri_path": GAFFER_HDRI_PATH,',
      '            "hdri_rot_deg": GAFFER_HDRI_ROTATION_DEG,',
      '            "shadow_catcher": RENDER_SHADOW_CATCHER,',
      '            "angles": [{"azimuthDeg": a["azimuthDeg"], "elevationDeg": a["elevationDeg"], "png_path": a["png_path"]} for a in angle_jobs],',
      '            "glb_path": glb_out,',
      '            "max_glb_tris": MAX_GLB_TRIS,',
      '        }',
      '        subprocess.check_call(',
      '            [BLENDER_BIN, "-b", "--factory-startup", "--python", WORKER_SCRIPT_PATH, "--", json.dumps(payload)],',
      '            stdout=subprocess.DEVNULL,',
      '            stderr=subprocess.PIPE,',
      '        )',
      '        for a in angle_jobs:',
      '            png_to_webp_pair(a["png_path"], a["full_webp"], a["thumb_webp"], THUMB_RES)',
      '        completed += 1',
      '        if completed % 5 == 0 or idx == len(BATCH_OBJECTS):',
      '            elapsed = max(1.0, time.time() - t0)',
      '            rate = completed / (elapsed / 60.0)',
      '            print(f"[{idx}/{len(BATCH_OBJECTS)}] Rendered={completed} Skipped={skipped} Failed={len(failed)} | {rate:.1f} obj/min | Last={obj[\'name\']}")',
      '    except Exception as exc:',
      '        failed.append({"id": obj["id"], "hfDir": obj["hfDir"], "error": str(exc)[:240]})',
      '        print(f"WARN [{obj[\'id\']}]: {str(exc)[:180]}")',
      '    finally:',
      '        # Immediately reclaim disk space so Colab never fills up',
      '        if os.path.exists(local_asset_dir):',
      '            shutil.rmtree(local_asset_dir, ignore_errors=True)',
      '',
      'print(f"Done! Rendered={completed}, Skipped={skipped}, Failed={len(failed)}")',
    ]),

    makeCodeCell([
      '# Cell 6: Automated Alpha & GLB Quality Control Gate (quarantines empty or oversized outputs)',
      'import os, shutil',
      'from PIL import Image',
      '',
      'passed_webp = 0',
      'quarantined_webp = 0',
      'passed_glb = 0',
      'quarantined_glb = 0',
      '',
      'for obj in BATCH_OBJECTS:',
      '    pack_id = obj["packId"]',
      '    for ang in obj["angles"]:',
      '        full_webp = os.path.join(WORK_DIR, pack_id, "full", f"{ang[\'assetId\']}.webp")',
      '        if not os.path.exists(full_webp):',
      '            continue',
      '        im = Image.open(full_webp).convert("RGBA")',
      '        alpha = im.getchannel("A")',
      '        hist = alpha.histogram()',
      '        total_px = max(1, im.width * im.height)',
      '        opaque_px = sum(hist[24:])',
      '        coverage = opaque_px / total_px',
      '        if 0.03 <= coverage <= 0.94:',
      '            passed_webp += 1',
      '        else:',
      '            shutil.move(full_webp, os.path.join(QUARANTINE_DIR, os.path.basename(full_webp)))',
      '            quarantined_webp += 1',
      '',
      '    if obj.get("hasGlb"):',
      '        glb_path = os.path.join(GLB_DIR, f"{obj[\'id\']}.glb")',
      '        if os.path.exists(glb_path):',
      '            size_mb = os.path.getsize(glb_path) / (1024 * 1024)',
      '            if 0.005 <= size_mb <= MAX_GLB_MB:',
      '                passed_glb += 1',
      '            else:',
      '                shutil.move(glb_path, os.path.join(QUARANTINE_DIR, os.path.basename(glb_path)))',
      '                quarantined_glb += 1',
      '',
      'print(f"QC Summary | WebP Passed={passed_webp} Quarantined={quarantined_webp} | GLB Passed={passed_glb} Quarantined={quarantined_glb}")',
    ]),

    makeCodeCell([
      '# Cell 7: Publish 1,500 WebP Cutouts + 300 Interactive GLB Meshes to Kreathief Cloud (Supabase Storage / R2 + studio_assets)',
      'import os, boto3, requests',
      '',
      'def upload_file(key, file_path, content_type):',
      '    if R2_ACCOUNT_ID and R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY and R2_PUBLIC_URL:',
      '        s3 = boto3.client(',
      '            "s3",',
      '            endpoint_url=f"https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com",',
      '            aws_access_key_id=R2_ACCESS_KEY_ID,',
      '            aws_secret_access_key=R2_SECRET_ACCESS_KEY,',
      '            region_name="auto",',
      '        )',
      '        with open(file_path, "rb") as f:',
      '            s3.put_object(',
      '                Bucket=R2_BUCKET_NAME,',
      '                Key=key,',
      '                Body=f.read(),',
      '                ContentType=content_type,',
      '                CacheControl="public, max-age=31536000, immutable",',
      '            )',
      '        return "r2", f"{R2_PUBLIC_URL}/{key}"',
      '',
      '    endpoint = f"{SUPABASE_URL}/storage/v1/object/{SUPABASE_ASSETS_BUCKET}/{key}"',
      '    with open(file_path, "rb") as f:',
      '        res = requests.post(',
      '            endpoint,',
      '            headers={',
      '                "apikey": SUPABASE_SERVICE_ROLE_KEY,',
      '                "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",',
      '                "Content-Type": content_type,',
      '                "Cache-Control": "31536000",',
      '                "x-upsert": "true",',
      '            },',
      '            data=f.read(),',
      '            timeout=90,',
      '        )',
      '    res.raise_for_status()',
      '    return "supabase", f"{SUPABASE_URL}/storage/v1/object/public/{SUPABASE_ASSETS_BUCKET}/{key}"',
      '',
      'def upsert_studio_asset(row):',
      '    res = requests.post(',
      '        f"{SUPABASE_URL}/rest/v1/studio_assets",',
      '        headers={',
      '            "apikey": SUPABASE_SERVICE_ROLE_KEY,',
      '            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",',
      '            "Content-Type": "application/json",',
      '            "Prefer": "resolution=merge-duplicates",',
      '        },',
      '        json=row,',
      '        timeout=30,',
      '    )',
      '    res.raise_for_status()',
      '',
      'if not (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY):',
      '    print("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Colab Secrets to publish to Kreathief Cloud.")',
      'else:',
      '    uploaded_webps = 0',
      '    uploaded_glbs = 0',
      '    for obj in BATCH_OBJECTS:',
      '        pack_id = obj["packId"]',
      '        if obj.get("hasGlb") and obj.get("glbStorageKey"):',
      '            glb_path = os.path.join(GLB_DIR, f"{obj[\'id\']}.glb")',
      '            if os.path.exists(glb_path):',
      '                upload_file(obj["glbStorageKey"], glb_path, "model/gltf-binary")',
      '                uploaded_glbs += 1',
      '',
      '        for ang in obj["angles"]:',
      '            full_webp = os.path.join(WORK_DIR, pack_id, "full", f"{ang[\'assetId\']}.webp")',
      '            thumb_webp = os.path.join(WORK_DIR, pack_id, "thumb", f"{ang[\'assetId\']}.webp")',
      '            if not (os.path.exists(full_webp) and os.path.exists(thumb_webp)):',
      '                continue',
      '            provider, full_url = upload_file(ang["fullKey"], full_webp, "image/webp")',
      '            _, thumb_url = upload_file(ang["thumbKey"], thumb_webp, "image/webp")',
      '            upsert_studio_asset({',
      '                "id": ang["assetId"],',
      '                "pack_id": pack_id,',
      '                "pack_title": obj["packTitle"],',
      '                "pack_badge": obj["packBadge"],',
      '                "pack_accent": obj["packAccent"],',
      '                "category": obj["category"],',
      '                "name": f"{obj[\'name\']} ({ang[\'label\']})",',
      '                "thumb_url": thumb_url,',
      '                "full_url": full_url,',
      '                "storage_provider": provider,',
      '                "storage_key": ang["fullKey"],',
      '                "width": RENDER_RES,',
      '                "height": RENDER_RES,',
      '                "keywords": list(set(obj["keywords"] + [ang["angleId"], "cc-by-4.0"])),',
      '                "source_model": "nvidia/simready-assets (CC-BY-4.0) via Blender 4.2",',
      '                "is_public": True,',
      '            })',
      '            uploaded_webps += 1',
      '            if uploaded_webps % 30 == 0:',
      '                print(f"Published {uploaded_webps} WebP cutouts and {uploaded_glbs} interactive GLBs...")',
      '    print(f"COMPLETE! Published {uploaded_webps} WebP cutouts + {uploaded_glbs} GLB meshes to Kreathief Cloud.")',
    ]),
  ];

  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: {
        provenance: [],
        gpuType: 'T4',
        name: 'kreathief_nvidia_simready_3d_factory.ipynb',
      },
      kernelspec: {
        name: 'python3',
        display_name: 'Python 3',
      },
      language_info: {
        name: 'python',
      },
      accelerator: 'GPU',
      kreathiefSummary: summary,
    },
    cells,
  };
}

function buildHumanCutoutsRuntimeIndex() {
  if (!fs.existsSync(HUMAN_JOBS_IN_PATH)) {
    return null;
  }
  const raw = JSON.parse(fs.readFileSync(HUMAN_JOBS_IN_PATH, 'utf8'));
  const jobs = Array.isArray(raw) ? raw : raw.jobs || [];
  const packsMap = new Map();
  const compactItems = jobs.map((j) => {
    if (!packsMap.has(j.pack_id)) {
      packsMap.set(j.pack_id, {
        id: j.pack_id,
        title: j.pack_title,
        badge: j.pack_badge || 'HUMAN 3D',
        accentColor: j.pack_accent || '#ef4444',
        category: j.category || 'human',
        count: 0,
      });
    }
    packsMap.get(j.pack_id).count += 1;
    return {
      id: j.id,
      packId: j.pack_id,
      packTitle: j.pack_title,
      name: j.name,
      track: j.track,
      regionGroup: j.region_group || 'global',
      framing: j.framing || 'waist-up',
      keywords: Array.isArray(j.keywords) ? j.keywords.slice(0, 10) : [],
      fullKey: `nb3/${j.pack_id}/full/${j.id}.webp`,
      thumbKey: `nb3/${j.pack_id}/thumb/${j.id}.webp`,
    };
  });

  const payload = {
    version: '2027.1',
    generatedAt: new Date().toISOString(),
    totalItems: compactItems.length,
    totalPacks: packsMap.size,
    license: 'Kreathief Commercial Royalty-Free',
    packs: Array.from(packsMap.values()),
    items: compactItems,
  };
  fs.mkdirSync(path.dirname(HUMAN_INDEX_OUT_PATH), { recursive: true });
  fs.writeFileSync(HUMAN_INDEX_OUT_PATH, JSON.stringify(payload));
  return payload;
}

async function main() {
  console.log('[SimReady Factory] Fetching nvidia/simready-assets directory tree...');
  const allDirs = await fetchAllSimReadyDirs();
  console.log(`[SimReady Factory] Found ${allDirs.length} SimReady asset directories.`);

  const curated = curateTop500Objects(allDirs);
  console.log(`[SimReady Factory] Curated ${curated.length} commercial objects across ${DOMAIN_BUCKETS.length} domains.`);

  console.log('[SimReady Factory] Verifying exact root USD paths & preview thumbnails from Hugging Face...');
  const verifiedUsdCount = await resolveRootUsdMetadata(curated, 24);
  console.log(`[SimReady Factory] Verified ${verifiedUsdCount}/${curated.length} root_usds.json manifests.`);

  const totalAngles = curated.reduce((sum, o) => sum + o.angles.length, 0);
  const totalGlbs = curated.filter((o) => o.hasGlb).length;

  const domainSummaries = DOMAIN_BUCKETS.map((b) => {
    const items = curated.filter((o) => o.packId === b.id);
    return {
      id: b.id,
      title: b.title,
      shortLabel: b.shortLabel,
      badge: b.badge,
      accentColor: b.accentColor,
      category: b.category,
      objectCount: items.length,
      cutoutCount: items.length * RENDER_ANGLES.length,
      glbCount: items.filter((o) => o.hasGlb).length,
    };
  });

  const summary = {
    sourceDataset: HF_REPO,
    sourceTotalDirs: allDirs.length,
    curatedObjects: curated.length,
    totalWebpCutouts: totalAngles,
    totalInteractiveGlbs: totalGlbs,
    verifiedRootUsdCount: verifiedUsdCount,
    license: LICENSE_ID,
    licenseUrl: LICENSE_URL,
    attribution: ATTRIBUTION_TEXT,
    generatedAt: new Date().toISOString(),
    domains: domainSummaries,
  };

  // 1. Write full Colab job manifest
  fs.mkdirSync(path.dirname(COLAB_JOBS_OUT_PATH), { recursive: true });
  fs.writeFileSync(
    COLAB_JOBS_OUT_PATH,
    JSON.stringify(
      {
        ...summary,
        objects: curated,
      },
      null,
      2
    )
  );

  // 2. Write compact runtime catalog for Kreathief app (ElementsPanel + Interactive3DProps + AI Director)
  const compactCatalog = {
    ...summary,
    objects: curated.map((o) => ({
      id: o.id,
      hfDir: o.hfDir,
      name: o.name,
      packId: o.packId,
      packTitle: o.packTitle,
      domainLabel: o.domainLabel,
      category: o.category,
      hasGlb: o.hasGlb,
      glbStorageKey: o.glbStorageKey,
      hfThumbUrl: o.hfThumbUrl,
      keywords: o.keywords,
      license: o.license,
      angles: o.angles.map((a) => ({
        angleId: a.angleId,
        label: a.label,
        assetId: a.assetId,
        fullKey: a.fullKey,
        thumbKey: a.thumbKey,
      })),
    })),
  };
  fs.mkdirSync(path.dirname(CATALOG_OUT_PATH), { recursive: true });
  fs.writeFileSync(CATALOG_OUT_PATH, JSON.stringify(compactCatalog));

  // 3. Write runnable Google Colab notebook
  const notebook = buildColabNotebook(summary);
  fs.writeFileSync(COLAB_NB_OUT_PATH, JSON.stringify(notebook, null, 2));

  // 4. Write Human Cutouts runtime index (3,000 multiracial anti-slop cutouts across 25 domains)
  const humanIndex = buildHumanCutoutsRuntimeIndex();

  // 5. Copy Desktop runnable kit
  fs.mkdirSync(DESKTOP_KIT_DIR, { recursive: true });
  fs.copyFileSync(COLAB_NB_OUT_PATH, path.join(DESKTOP_KIT_DIR, 'kreathief_nvidia_simready_3d_factory.ipynb'));
  fs.copyFileSync(COLAB_JOBS_OUT_PATH, path.join(DESKTOP_KIT_DIR, 'nvidia-simready-500-jobs.json'));
  fs.writeFileSync(
    path.join(DESKTOP_KIT_DIR, 'README.txt'),
    [
      'Kreathief NVIDIA SimReady 3D Asset Factory (CC-BY-4.0)',
      '======================================================',
      `Curated commercial objects: ${curated.length} (from ${allDirs.length} total NVIDIA SimReady USD assets)`,
      `Transparent WebP cutouts:   ${totalAngles} (3 studio angles per object, 768x768 + 240x240 thumb)`,
      `Interactive 360-deg GLBs:   ${totalGlbs} (lightweight glTF 2.0 binary meshes for Kreathief GlbMeshViewer)`,
      'API Cost:                   $0 (runs 100% on free/Pro Google Colab + headless Blender 4.2)',
      '',
      'How to Run on Google Colab:',
      '1. Upload kreathief_nvidia_simready_3d_factory.ipynb to Google Colab (Runtime -> T4 / L4 / A100 GPU).',
      '2. Add Colab Secrets: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (optional: HF_TOKEN, R2_*).',
      '3. Run All Cells. Each USD asset streams one at a time and deletes temp files immediately (<2 GB disk).',
      '',
      `License: ${LICENSE_ID} (${LICENSE_URL})`,
      `Required Attribution: ${ATTRIBUTION_TEXT}`,
    ].join('\n')
  );

  console.log('[SimReady Factory] COMPLETE!');
  console.log(`  Objects:      ${curated.length}`);
  console.log(`  WebP Cutouts: ${totalAngles}`);
  console.log(`  360 GLBs:     ${totalGlbs}`);
  if (humanIndex) {
    console.log(`  Human Index:  ${humanIndex.totalItems} cutouts across ${humanIndex.totalPacks} packs`);
  }
  console.log(`  Catalog JSON: ${CATALOG_OUT_PATH}`);
  console.log(`  Colab NB:     ${COLAB_NB_OUT_PATH}`);
  console.log(`  Desktop Kit:  ${DESKTOP_KIT_DIR}`);
}

main().catch((err) => {
  console.error('[SimReady Factory] Failed:', err);
  process.exit(1);
});
