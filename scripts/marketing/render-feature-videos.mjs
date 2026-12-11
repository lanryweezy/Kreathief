import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { prepareVideoAssets } from './prepare-video-assets.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const OUTPUT_ROOT = path.join(ROOT_DIR, 'marketing-videos');

const DEFAULT_DURATION_SEC = 12;

export const FEATURE_SPECS = [
  {
    id: '01-ai-design-director',
    indexLabel: '01',
    tag: 'AI DESIGN DIRECTOR',
    hookLines: ['Stop Generating', 'Flat AI PNGs.'],
    payoffLine: 'Direct Editable Layers.',
    subline: 'Thinks before pixels. 3 divergent directions. Zero flat lock-ins.',
    ctaLabel: 'Direct Your Next Campaign',
    captions: {
      x: `Most AI design tools dump one flat PNG you cannot edit.\n\nKreathief thinks like an Art Director first:\n- Scores your brief & asks 2 sharp taste questions\n- Generates 3 genuinely different editable directions (not color swaps)\n- Splits background, hero photo, and live typography onto real layers\n\nTry free at https://www.kreathief.com`,
      linkedin: `Flat AI images slow creative teams down because one typo means regenerating the entire poster.\n\nIn Kreathief, our 5-phase AI Design Director runs an art-direction brief first, builds 3 divergent layered compositions, and lets you edit every headline, cutout, and color token live in your browser.\n\nExplore Kreathief Studio: https://www.kreathief.com`,
      reels: `POV: You stopped regenerating flat AI flyers for one typo. Editable layered AI design at kreathief.com`,
    },
  },
  {
    id: '02-magic-expand-outpaint',
    indexLabel: '02',
    tag: 'AI MAGIC EXPAND',
    hookLines: ['1 Photo.', 'Every Aspect Ratio.'],
    payoffLine: 'Zero Awkward Cropping.',
    subline: 'Powered by Nano Banana 3 with directional anchors & artboard fill.',
    ctaLabel: 'Expand Any Photo Free',
    captions: {
      x: `Turn one square product shot into a 16:9 web banner, 9:16 story, or full artboard bleed without cropping out half your subject.\n\nMagic Expand 2.0 in Kreathief pairs Nano Banana 3 outpainting with directional subject anchors (Left, Right, Top, Bottom, Fill Board).\n\nTry it live at https://www.kreathief.com`,
      linkedin: `One hero product photograph shouldn't require five separate shoots for Feed, Stories, Banners, and Billboards.\n\nKreathief's upgraded Magic Expand lets designers pin their subject to any edge and seamlessly outpaint the surrounding environment using Nano Banana 3.\n\nStart creating at https://www.kreathief.com`,
      reels: `1 studio shot -> 16:9 widescreen banner in seconds. Zero cropping. Built inside kreathief.com`,
    },
  },
  {
    id: '03-brand-compliance-autofix',
    indexLabel: '03',
    tag: 'BRAND COMPLIANCE + WCAG',
    hookLines: ['Never Ship', 'Off-Brand Designs.'],
    payoffLine: '1-Click Brand & Contrast Fix.',
    subline: 'Real-time palette, font, forbidden-copy & WCAG AA auto-remediation.',
    ctaLabel: 'Lock Your Brand System',
    captions: {
      x: `Teams waste hours catching wrong fonts, off-brand hex codes, and unreadable contrast right before launch.\n\nKreathief scores every artboard in real time against your opted-in Brand Kit + WCAG AA contrast — and fixes violations in 1 click.\n\nAudit & design at https://www.kreathief.com`,
      linkedin: `Speed means nothing if fast designs violate your Brand Guidelines.\n\nKreathief's real-time Design Health & Brand Compliance engine audits every canvas for palette drift, unapproved fonts, restricted copy, and low contrast in under 5ms — with deterministic 1-click Auto-Fix.\n\nSee how it works: https://www.kreathief.com`,
      reels: `64% Design Health -> 100% Brand Compliant + WCAG AA in one click. Try kreathief.com`,
    },
  },
  {
    id: '04-cmyk-print-prepress',
    indexLabel: '04',
    tag: 'PRESS-READY CMYK PDF',
    hookLines: ['300 DPI CMYK PDFs.', 'In Your Browser.'],
    payoffLine: 'No Acrobat Required.',
    subline: 'Live LittleCMS2 soft-proofing, FOGRA39 / SWOP v2, 3mm bleed & crop marks.',
    ctaLabel: 'Export Print-Ready Now',
    captions: {
      x: `Most web design tools fall apart the second you send a flyer or label to a commercial printer.\n\nKreathief ships native 300 DPI CMYK PDF/X-1a export right in your browser — with live out-of-gamut soft proofing, 3mm bleed, and vector crop marks.\n\nTry it free at https://www.kreathief.com`,
      linkedin: `Vibrant RGB screens routinely surprise clients with muddy prints.\n\nKreathief brings commercial prepress into the browser: LittleCMS2 ICC soft-proofing (FOGRA39 & SWOP v2), automated bleed expansion, crop marks, and 300 DPI CMYK PDF export without Acrobat.\n\nBuild for screen and print: https://www.kreathief.com`,
      reels: `Sending AI designs to a print shop? Check CMYK gamut, bleed, and crop marks right in your browser at kreathief.com`,
    },
  },
  {
    id: '05-explode-to-layers',
    indexLabel: '05',
    tag: 'EXPLODE TO LAYERS',
    hookLines: ['Unflatten Any', 'AI Image.'],
    payoffLine: 'Edit Every Element Separately.',
    subline: 'Separates flat posters into backdrop, transparent cutout & live SVG text.',
    ctaLabel: 'Explode Any Raster Image',
    captions: {
      x: `Got a killer AI graphic or client JPEG you wish had editable layers?\n\nKreathief Explode-to-Layers decomposes flat images using Nano Banana 3 + Qwen Layered — separating the backdrop, hero cutout, and live typography into an editable stack.\n\nTry it at https://www.kreathief.com`,
      linkedin: `The biggest bottleneck in generative design is flat output.\n\nKreathief bridges raw generation and real production: unflatten any poster or AI concept into separated background plates, transparent subject cutouts, and editable vector text layers.\n\nVisit https://www.kreathief.com`,
      reels: `Watch 1 flat poster split into editable Z-depth layers in seconds. Only at kreathief.com`,
    },
  },
];

function parseCliArgs(argv) {
  const opts = {
    only: null,
    format: 'both',
    fps: 30,
    duration: DEFAULT_DURATION_SEC,
    skipAssets: false,
  };
  for (const arg of argv) {
    if (arg.startsWith('--only=')) {
      opts.only = arg.slice('--only='.length).trim();
    } else if (arg.startsWith('--format=')) {
      const f = arg.slice('--format='.length).trim();
      if (f === '16x9' || f === '9x16' || f === 'both') {
        opts.format = f;
      }
    } else if (arg.startsWith('--fps=')) {
      const n = parseInt(arg.slice('--fps='.length), 10);
      if (Number.isFinite(n) && n >= 10 && n <= 60) {
        opts.fps = n;
      }
    } else if (arg.startsWith('--duration=')) {
      const d = parseFloat(arg.slice('--duration='.length));
      if (Number.isFinite(d) && d >= 4 && d <= 30) {
        opts.duration = d;
      }
    } else if (arg === '--skip-assets') {
      opts.skipAssets = true;
    }
  }
  return opts;
}

function fileToDataUri(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return '';
  }
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:image/png;base64,${b64}`;
}

function loadSvgInline() {
  const logoPath = path.join(ROOT_DIR, 'public', 'logo.svg');
  if (fs.existsSync(logoPath)) {
    return fs.readFileSync(logoPath, 'utf8');
  }
  return '';
}

function buildSceneHtml({ spec, format, durationSec, assets, logoSvg }) {
  const isVertical = format === '9x16';
  const width = isVertical ? 1080 : 1920;
  const height = isVertical ? 1920 : 1080;

  const serializedConfig = JSON.stringify({
    specId: spec.id,
    tag: spec.tag,
    indexLabel: spec.indexLabel,
    hookLines: spec.hookLines,
    payoffLine: spec.payoffLine,
    subline: spec.subline,
    ctaLabel: spec.ctaLabel,
    isVertical,
    width,
    height,
    durationSec,
    images: {
      squareHero: assets.squareHeroDataUri,
      wideHero: assets.wideHeroDataUri,
      editorialPoster: assets.editorialPosterDataUri,
      uiLanding: assets.landingDataUri,
      uiEditor: assets.editorDataUri,
    },
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    background: #0A0A0C;
    color: #FAFAFA;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .frame {
    position: relative;
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    background:
      radial-gradient(circle at 75% 22%, rgba(255,255,255,0.08), transparent 45%),
      radial-gradient(circle at 18% 82%, rgba(212,175,55,0.09), transparent 45%),
      #0A0A0C;
  }
  .grid-bg {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px);
    background-size: 64px 64px;
    mask-image: radial-gradient(ellipse at center, black 35%, transparent 90%);
  }
  .topbar {
    position: absolute;
    top: ${isVertical ? 84 : 44}px;
    left: ${isVertical ? 64 : 68}px;
    right: ${isVertical ? 64 : 68}px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 30;
  }
  .brand-pill {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 18px 10px 12px;
    border-radius: 999px;
    background: rgba(18, 18, 22, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  }
  .brand-pill svg {
    width: 30px;
    height: 30px;
    display: block;
  }
  .brand-name {
    font-size: 18px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FAFAFA;
  }
  .tag-pill {
    padding: 10px 18px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.14);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #E4E4E7;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .content {
    position: absolute;
    inset: ${isVertical ? '180px 64px 250px 64px' : '125px 68px 80px 68px'};
    display: flex;
    flex-direction: ${isVertical ? 'column' : 'row'};
    align-items: center;
    justify-content: ${isVertical ? 'space-between' : 'space-between'};
    gap: ${isVertical ? '44px' : '56px'};
    z-index: 20;
  }
  .copy-col {
    width: ${isVertical ? '100%' : '42%'};
    display: flex;
    flex-direction: column;
    justify-content: center;
    text-align: ${isVertical ? 'center' : 'left'};
    align-items: ${isVertical ? 'center' : 'flex-start'};
  }
  .hook-eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(250, 250, 250, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.14);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #D4AF37;
    margin-bottom: 22px;
    text-transform: uppercase;
  }
  .hook-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #D4AF37;
  }
  .headline {
    font-size: ${isVertical ? '76px' : '68px'};
    font-weight: 900;
    line-height: 0.96;
    letter-spacing: -0.04em;
    color: #FAFAFA;
    margin-bottom: 18px;
  }
  .headline .muted {
    color: #71717A;
  }
  .payoff {
    font-size: ${isVertical ? '42px' : '38px'};
    font-weight: 800;
    line-height: 1.08;
    letter-spacing: -0.03em;
    color: #FAFAFA;
    margin-bottom: 18px;
  }
  .subline {
    font-size: ${isVertical ? '24px' : '21px'};
    line-height: 1.45;
    color: #A1A1AA;
    max-width: ${isVertical ? '820px' : '640px'};
    margin-bottom: 28px;
  }
  .cta-pill {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    padding: 16px 28px;
    border-radius: 16px;
    background: #FAFAFA;
    color: #0A0A0C;
    font-size: 19px;
    font-weight: 800;
    letter-spacing: -0.01em;
    box-shadow: 0 20px 50px rgba(255, 255, 255, 0.14);
  }
  .cta-url {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 15px;
    font-weight: 700;
    padding: 5px 10px;
    border-radius: 8px;
    background: #0A0A0C;
    color: #FAFAFA;
  }
  .stage-col {
    width: ${isVertical ? '100%' : '56%'};
    height: ${isVertical ? '860px' : '100%'};
    position: relative;
    border-radius: 28px;
    background: #111116;
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 36px 90px rgba(0, 0, 0, 0.78);
    overflow: hidden;
  }
  .stage-chrome {
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 48px;
    background: #16161C;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 20px;
    z-index: 25;
  }
  .chrome-dots {
    display: flex;
    gap: 8px;
  }
  .chrome-dots span {
    width: 10px; height: 10px; border-radius: 50%;
    background: rgba(255,255,255,0.18);
  }
  .chrome-title {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #A1A1AA;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    text-transform: uppercase;
  }
  .stage-body {
    position: absolute;
    inset: 48px 0 0 0;
    overflow: hidden;
  }
  .progress-track {
    position: absolute;
    bottom: 0; left: 0; right: 0;
    height: 5px;
    background: rgba(255,255,255,0.08);
    z-index: 40;
  }
  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #FAFAFA, #D4AF37);
    width: 0%;
  }
  .cta-footer-vertical {
    position: absolute;
    bottom: 108px;
    left: 64px;
    right: 64px;
    display: ${isVertical ? 'flex' : 'none'};
    justify-content: center;
    z-index: 30;
  }
  /* Shared animation helpers */
  .card {
    background: #18181F;
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 16px;
  }
</style>
</head>
<body>
<div class="frame" id="rootFrame">
  <div class="grid-bg"></div>

  <div class="topbar">
    <div class="brand-pill">
      ${logoSvg}
      <span class="brand-name">KREATHIEF STUDIO</span>
    </div>
    <div class="tag-pill">${spec.indexLabel} // ${spec.tag}</div>
  </div>

  <div class="content">
    <div class="copy-col">
      <div class="hook-eyebrow" id="eyebrow">
        <span class="hook-dot"></span>
        <span>${spec.tag}</span>
      </div>
      <div class="headline" id="headline">
        <div>${spec.hookLines[0]}</div>
        <div class="muted">${spec.hookLines[1]}</div>
      </div>
      <div class="payoff" id="payoff">${spec.payoffLine}</div>
      <p class="subline" id="subline">${spec.subline}</p>
      ${
        isVertical
          ? ''
          : `<div class="cta-pill" id="ctaDesktop"><span>${spec.ctaLabel}</span><span class="cta-url">kreathief.com</span></div>`
      }
    </div>

    <div class="stage-col">
      <div class="stage-chrome">
        <div class="chrome-dots"><span></span><span></span><span></span></div>
        <div class="chrome-title" id="chromeTitle">kreathief.com / editor</div>
        <div class="chrome-title" id="chromeStatus">LIVE</div>
      </div>
      <div class="stage-body" id="stageBody"></div>
    </div>
  </div>

  <div class="cta-footer-vertical" id="ctaVertical">
    <div class="cta-pill"><span>${spec.ctaLabel}</span><span class="cta-url">kreathief.com</span></div>
  </div>

  <div class="progress-track">
    <div class="progress-fill" id="progressFill"></div>
  </div>
</div>

<script>
(function() {
  const CFG = ${serializedConfig};

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { const x = clamp01(t); return 1 - Math.pow(1 - x, 3); }
  function easeInOutCubic(t) {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
  function win(t, start, end) { return clamp01((t - start) / (end - start)); }

  const stageBody = document.getElementById('stageBody');
  const chromeTitle = document.getElementById('chromeTitle');
  const chromeStatus = document.getElementById('chromeStatus');
  const headlineEl = document.getElementById('headline');
  const payoffEl = document.getElementById('payoff');
  const sublineEl = document.getElementById('subline');
  const ctaEl = CFG.isVertical ? document.getElementById('ctaVertical') : document.getElementById('ctaDesktop');
  const progressFill = document.getElementById('progressFill');

  function initStageDom() {
    if (CFG.specId === '01-ai-design-director') {
      chromeTitle.textContent = 'AI DESIGN DIRECTOR // PLAN -> 3 DIRECTIONS';
      stageBody.innerHTML = \`
        <div style="position:relative;width:100%;height:100%;padding:28px;display:flex;flex-direction:column;gap:18px;background:#0C0C10;">
          <div id="promptBar" style="padding:14px 18px;border-radius:14px;background:#16161D;border:1px solid rgba(255,255,255,0.14);display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:15px;color:#E4E4E7;font-weight:600;" id="promptText">"Launch poster for Midnight Oud bottle drop"</span>
            <span id="phaseBadge" style="padding:5px 12px;border-radius:999px;background:#FAFAFA;color:#0A0A0C;font-size:11px;font-weight:800;">BRIEF 5/5</span>
          </div>
          <div id="directionsGrid" style="flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;align-items:stretch;">
            <div class="dir-card" id="dir0" style="border-radius:16px;background:#141419;border:1px solid rgba(255,255,255,0.12);overflow:hidden;display:flex;flex-direction:column;padding:14px;">
              <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#A1A1AA;margin-bottom:8px;">01 / SWISS GRID</div>
              <div style="flex:1;border-radius:10px;background:#F4F4F5;color:#09090B;padding:14px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden;">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.15em;">EDITION NO. 01</div>
                <img src="\${CFG.images.squareHero}" style="width:100%;height:160px;object-fit:cover;border-radius:8px;" />
                <div style="font-size:22px;font-weight:900;line-height:0.95;letter-spacing:-0.04em;">MIDNIGHT<br/>OUD</div>
              </div>
            </div>
            <div class="dir-card" id="dir1" style="border-radius:16px;background:#141419;border:2px solid #D4AF37;overflow:hidden;display:flex;flex-direction:column;padding:14px;box-shadow:0 20px 50px rgba(212,175,55,0.18);">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <span style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#D4AF37;">02 / EDITORIAL DEPTH</span>
                <span style="font-size:10px;font-weight:800;background:#D4AF37;color:#09090B;padding:2px 8px;border-radius:999px;">SELECTED</span>
              </div>
              <div style="flex:1;border-radius:10px;background:#09090B;position:relative;overflow:hidden;padding:14px;display:flex;flex-direction:column;justify-content:space-between;">
                <img src="\${CFG.images.squareHero}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.86;" />
                <div style="position:relative;z-index:2;font-size:10px;font-weight:700;letter-spacing:0.2em;color:#D4AF37;">ATELIER DROP</div>
                <div style="position:relative;z-index:2;">
                  <div style="font-size:24px;font-weight:900;line-height:0.95;color:#FAFAFA;letter-spacing:-0.03em;">NOIR<br/>RESERVE</div>
                  <div style="margin-top:8px;display:inline-block;padding:6px 12px;border-radius:8px;background:#FAFAFA;color:#09090B;font-size:11px;font-weight:800;">SHOP NOW</div>
                </div>
              </div>
            </div>
            <div class="dir-card" id="dir2" style="border-radius:16px;background:#141419;border:1px solid rgba(255,255,255,0.12);overflow:hidden;display:flex;flex-direction:column;padding:14px;">
              <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#A1A1AA;margin-bottom:8px;">03 / KINETIC TYPE</div>
              <div style="flex:1;border-radius:10px;background:#18181B;padding:14px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden;">
                <div style="font-size:32px;font-weight:900;line-height:0.88;color:rgba(255,255,255,0.16);letter-spacing:-0.05em;">ARCHIVE<br/>ARCHIVE<br/>ARCHIVE</div>
                <img src="\${CFG.images.editorialPoster}" style="position:absolute;right:-10px;bottom:0;width:78%;height:68%;object-fit:cover;border-radius:10px;border:1px solid rgba(255,255,255,0.2);" />
                <div style="position:relative;z-index:2;font-size:13px;font-weight:800;background:#FAFAFA;color:#0A0A0C;padding:6px 10px;border-radius:8px;width:fit-content;">LIVE LAYERS</div>
              </div>
            </div>
          </div>
          <div id="layerChips" style="display:flex;gap:10px;justify-content:center;">
            <span style="padding:8px 14px;border-radius:10px;background:#18181F;border:1px solid rgba(255,255,255,0.12);font-size:12px;font-weight:700;">Background Plate</span>
            <span style="padding:8px 14px;border-radius:10px;background:#18181F;border:1px solid rgba(255,255,255,0.12);font-size:12px;font-weight:700;">Hero Subject Cutout</span>
            <span style="padding:8px 14px;border-radius:10px;background:#18181F;border:1px solid rgba(255,255,255,0.12);font-size:12px;font-weight:700;">Editable Display Text</span>
            <span style="padding:8px 14px;border-radius:10px;background:#18181F;border:1px solid rgba(255,255,255,0.12);font-size:12px;font-weight:700;">Primary CTA Group</span>
          </div>
        </div>\`;
    } else if (CFG.specId === '02-magic-expand-outpaint') {
      chromeTitle.textContent = 'AI MAGIC EXPAND 2.0 // NANO BANANA 3';
      stageBody.innerHTML = \`
        <div style="position:relative;width:100%;height:100%;background:#09090D;display:flex;flex-direction:column;padding:24px;gap:18px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:#15151C;border:1px solid rgba(255,255,255,0.12);border-radius:14px;padding:10px 14px;">
            <div style="display:flex;gap:8px;align-items:center;">
              <span style="font-size:11px;font-weight:800;color:#A1A1AA;letter-spacing:0.08em;">RATIO:</span>
              <span id="pill11" style="padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;background:#FAFAFA;color:#0A0A0C;">1:1 Source</span>
              <span id="pill169" style="padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;background:rgba(255,255,255,0.06);color:#A1A1AA;">16:9 Outpaint</span>
              <span style="padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;background:rgba(255,255,255,0.06);color:#A1A1AA;">9:16 Reels</span>
              <span style="padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;background:rgba(255,255,255,0.06);color:#A1A1AA;">Fill Board</span>
            </div>
            <span id="anchorBadge" style="font-size:11px;font-weight:700;color:#D4AF37;font-family:ui-monospace,monospace;">ANCHOR: CENTER · 1 CR</span>
          </div>
          <div style="flex:1;position:relative;border-radius:18px;background:#050507;border:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:center;overflow:hidden;">
            <!-- Checkerboard outpaint area -->
            <div style="position:absolute;inset:24px;border-radius:14px;background-image:linear-gradient(45deg,#121218 25%,transparent 25%),linear-gradient(-45deg,#121218 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#121218 75%),linear-gradient(-45deg,transparent 75%,#121218 75%);background-size:28px 28px;background-position:0 0,0 14px,14px -14px,-14px 0;border:2px dashed rgba(212,175,55,0.4);"></div>
            <!-- Wide Nano Banana 3 expanded artwork revealing outward from centered 1:1 crop -->
            <div id="wideRevealMask" style="position:relative;width:92%;aspect-ratio:16/9;border-radius:14px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;">
              <img id="wideImg" src="\${CFG.images.wideHero}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" />
              <div id="squareBoundsBox" style="position:relative;height:100%;width:56.25%;border:2px solid rgba(250,250,250,0.9);box-shadow:0 0 0 2000px rgba(9,9,13,0.94);background:transparent;"></div>
            </div>
            <div id="expandLabel" style="position:absolute;bottom:34px;right:38px;padding:8px 14px;border-radius:10px;background:rgba(12,12,16,0.9);border:1px solid rgba(255,255,255,0.2);font-size:12px;font-weight:800;color:#FAFAFA;">ORIGINAL 1:1 (1080 x 1080)</div>
          </div>
        </div>\`;
    } else if (CFG.specId === '03-brand-compliance-autofix') {
      chromeTitle.textContent = 'BRAND COMPLIANCE & WCAG AUTO-FIXER';
      stageBody.innerHTML = \`
        <div style="position:relative;width:100%;height:100%;padding:24px;display:grid;grid-template-columns:1.15fr 0.85fr;gap:20px;background:#0C0C10;">
          <div id="posterBoard" style="border-radius:18px;background:#14141B;border:1px solid rgba(255,255,255,0.14);padding:24px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden;">
            <img src="\${CFG.images.squareHero}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.42;" />
            <div id="offBrandBadge" style="position:relative;z-index:2;align-self:flex-start;padding:8px 14px;border-radius:10px;background:#FF00FF;color:#FFE6FF;font-size:12px;font-weight:900;letter-spacing:0.1em;">PROMO DROP</div>
            <div style="position:relative;z-index:2;">
              <div id="posterTitle" style="font-size:44px;font-weight:900;line-height:0.95;color:#27272A;font-family:Georgia,serif;letter-spacing:-0.02em;">CHEAP SALE<br/>NOW LIVE</div>
              <div id="posterBody" style="margin-top:12px;font-size:14px;color:#52525B;">Low contrast + off-brand font</div>
              <div id="posterCta" style="margin-top:18px;display:inline-block;padding:10px 20px;border-radius:10px;background:#FF00FF;color:#111;font-size:13px;font-weight:800;">SHOP NOW</div>
            </div>
          </div>
          <div style="border-radius:18px;background:#14141A;border:1px solid rgba(255,255,255,0.12);padding:20px;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                <span style="font-size:12px;font-weight:800;color:#A1A1AA;letter-spacing:0.1em;">AURELIA BRAND KIT</span>
                <span id="healthPill" style="padding:5px 11px;border-radius:999px;font-size:12px;font-weight:800;background:rgba(245,158,11,0.2);color:#FCD34D;border:1px solid rgba(245,158,11,0.4);">HEALTH 64%</span>
              </div>
              <div id="issuesList" style="display:flex;flex-direction:column;gap:10px;">
                <div class="issue-row" style="padding:10px 12px;border-radius:10px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.3);font-size:12px;color:#FCA5A5;font-weight:600;">Contrast 1.4:1 fails WCAG AA (4.5:1)</div>
                <div class="issue-row" style="padding:10px 12px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);font-size:12px;color:#FDE68A;font-weight:600;">Font &amp; color #FF00FF off-brand</div>
                <div class="issue-row" style="padding:10px 12px;border-radius:10px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.3);font-size:12px;color:#FCA5A5;font-weight:600;">Restricted copy word detected</div>
              </div>
            </div>
            <button id="fixAllBtn" style="width:100%;padding:14px;border-radius:12px;border:none;background:#FAFAFA;color:#0A0A0C;font-size:14px;font-weight:900;letter-spacing:0.04em;cursor:pointer;">AUTO-FIX ALL ISSUES</button>
          </div>
        </div>\`;
    } else if (CFG.specId === '04-cmyk-print-prepress') {
      chromeTitle.textContent = '300 DPI CMYK PREPRESS // FOGRA39 + PDF/X-1A';
      stageBody.innerHTML = \`
        <div style="position:relative;width:100%;height:100%;padding:26px;display:flex;flex-direction:column;gap:18px;background:#0C0C10;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-radius:14px;background:#15151C;border:1px solid rgba(255,255,255,0.12);">
            <div style="display:flex;gap:10px;align-items:center;">
              <span style="padding:5px 10px;border-radius:8px;background:#FAFAFA;color:#0A0A0C;font-size:11px;font-weight:900;">300 DPI CMYK</span>
              <span style="font-size:12px;font-weight:700;color:#E4E4E7;">ISO Coated v2 (FOGRA39)</span>
            </div>
            <span style="font-size:12px;font-weight:700;color:#34D399;font-family:ui-monospace,monospace;">3mm BLEED + CROP MARKS READY</span>
          </div>
          <div style="flex:1;position:relative;border-radius:18px;background:#07070A;border:1px solid rgba(255,255,255,0.12);display:flex;align-items:center;justify-content:center;overflow:hidden;">
            <div style="position:relative;width:82%;height:84%;border:1px dashed rgba(239,68,68,0.75);padding:16px;display:flex;align-items:center;justify-content:center;">
              <div style="position:absolute;top:-12px;left:16px;background:#07070A;padding:0 8px;font-size:10px;font-weight:800;color:#F87171;font-family:ui-monospace,monospace;">BLEED ZONE +3mm</div>
              <div style="position:relative;width:100%;height:100%;overflow:hidden;border:1px solid rgba(250,250,250,0.45);border-radius:8px;">
                <img src="\${CFG.images.editorialPoster}" style="width:100%;height:100%;object-fit:cover;filter:saturate(1.2) contrast(1.08);" />
                <div id="cmykLayer" style="position:absolute;inset:0;overflow:hidden;width:50%;">
                  <img src="\${CFG.images.editorialPoster}" style="width:100%;height:100%;object-fit:cover;filter:saturate(0.88) contrast(0.98) sepia(0.06);" />
                  <div style="position:absolute;top:14px;left:14px;padding:6px 12px;border-radius:8px;background:rgba(10,10,12,0.88);border:1px solid rgba(212,175,55,0.5);font-size:11px;font-weight:800;color:#D4AF37;">CMYK SOFT-PROOF</div>
                </div>
                <div style="position:absolute;top:14px;right:14px;padding:6px 12px;border-radius:8px;background:rgba(10,10,12,0.88);border:1px solid rgba(255,255,255,0.2);font-size:11px;font-weight:800;color:#FAFAFA;">RGB SOURCE</div>
                <div id="wipeHandle" style="position:absolute;top:0;bottom:0;left:50%;width:3px;background:#FAFAFA;box-shadow:0 0 18px rgba(255,255,255,0.8);"></div>
              </div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
            <div style="padding:10px;border-radius:10px;background:#16161C;border:1px solid rgba(255,255,255,0.1);text-align:center;font-size:11px;font-weight:800;">LittleCMS2 ICC</div>
            <div style="padding:10px;border-radius:10px;background:#16161C;border:1px solid rgba(255,255,255,0.1);text-align:center;font-size:11px;font-weight:800;">Vector Crop Marks</div>
            <div style="padding:10px;border-radius:10px;background:#16161C;border:1px solid rgba(255,255,255,0.1);text-align:center;font-size:11px;font-weight:800;">Gamut Safe-Fix</div>
            <div style="padding:10px;border-radius:10px;background:#FAFAFA;color:#0A0A0C;text-align:center;font-size:11px;font-weight:900;">Export PDF/X-1a</div>
          </div>
        </div>\`;
    } else {
      chromeTitle.textContent = 'EXPLODE IMAGE TO EDITABLE LAYERS // NB3 + QWEN';
      stageBody.innerHTML = \`
        <div style="position:relative;width:100%;height:100%;background:#09090D;display:flex;align-items:center;justify-content:center;perspective:1300px;overflow:hidden;">
          <div id="layerStack" style="position:relative;width:${isVertical ? 480 : 380}px;height:${isVertical ? 580 : 450}px;transform-style:preserve-3d;">
            <div id="zLayerBg" style="position:absolute;inset:0;border-radius:18px;background:linear-gradient(145deg,#181820,#09090B);border:1px solid rgba(255,255,255,0.2);overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.7);">
              <img src="\${CFG.images.editorialPoster}" style="width:100%;height:100%;object-fit:cover;opacity:0.45;filter:blur(2px);" />
              <div style="position:absolute;bottom:14px;left:14px;padding:5px 10px;border-radius:6px;background:rgba(10,10,12,0.85);font-size:11px;font-weight:800;color:#A1A1AA;">01 // BACKGROUND PLATE</div>
            </div>
            <div id="zLayerHero" style="position:absolute;inset:18px;border-radius:16px;border:1px solid rgba(212,175,55,0.65);overflow:hidden;box-shadow:0 26px 65px rgba(0,0,0,0.8);background:rgba(12,12,16,0.2);">
              <img src="\${CFG.images.editorialPoster}" style="width:100%;height:100%;object-fit:cover;" />
              <div style="position:absolute;bottom:14px;left:14px;padding:5px 10px;border-radius:6px;background:rgba(10,10,12,0.9);border:1px solid rgba(212,175,55,0.5);font-size:11px;font-weight:800;color:#D4AF37;">02 // RGBA HERO CUTOUT</div>
            </div>
            <div id="zLayerType" style="position:absolute;inset:0;border-radius:18px;border:1px solid rgba(250,250,250,0.45);padding:26px;display:flex;flex-direction:column;justify-content:space-between;background:rgba(10,10,12,0.22);">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:11px;font-weight:800;letter-spacing:0.18em;color:#FAFAFA;">ARCHIVE EDITION</span>
                <span style="padding:4px 10px;border-radius:6px;background:#FAFAFA;color:#0A0A0C;font-size:10px;font-weight:900;">LIVE SVG TEXT</span>
              </div>
              <div>
                <div style="font-size:52px;font-weight:900;line-height:0.9;letter-spacing:-0.04em;color:#FAFAFA;text-shadow:0 8px 30px rgba(0,0,0,0.8);">SCULPTED<br/>FORM.</div>
                <div style="margin-top:12px;display:inline-block;padding:8px 16px;border-radius:8px;background:#FAFAFA;color:#0A0A0C;font-size:12px;font-weight:900;">EDIT COPY ANYTIME</div>
              </div>
            </div>
          </div>
        </div>\`;
    }
  }

  initStageDom();

  window.__renderAt = function(tSec) {
    const t = Math.max(0, Math.min(CFG.durationSec, tSec));
    progressFill.style.width = ((t / CFG.durationSec) * 100).toFixed(2) + '%';

    // Entrance choreography for copy column
    const headIn = easeOutCubic(win(t, 0.0, 0.9));
    const payoffIn = easeOutCubic(win(t, 0.4, 1.3));
    const subIn = easeOutCubic(win(t, 0.7, 1.6));
    const ctaIn = easeOutCubic(win(t, 1.1, 2.0));

    headlineEl.style.opacity = headIn;
    headlineEl.style.transform = \`translateY(\${lerp(28, 0, headIn)}px)\`;
    payoffEl.style.opacity = payoffIn;
    payoffEl.style.transform = \`translateY(\${lerp(22, 0, payoffIn)}px)\`;
    sublineEl.style.opacity = subIn;
    sublineEl.style.transform = \`translateY(\${lerp(18, 0, subIn)}px)\`;
    if (ctaEl) {
      ctaEl.style.opacity = ctaIn;
      ctaEl.style.transform = \`translateY(\${lerp(16, 0, ctaIn)}px)\`;
    }

    if (CFG.specId === '01-ai-design-director') {
      const p1 = easeOutCubic(win(t, 1.2, 2.2));
      const p2 = easeOutCubic(win(t, 2.4, 3.6));
      const p3 = easeOutCubic(win(t, 3.6, 4.8));
      const chipsIn = easeOutCubic(win(t, 5.2, 6.4));
      const d0 = document.getElementById('dir0');
      const d1 = document.getElementById('dir1');
      const d2 = document.getElementById('dir2');
      const chips = document.getElementById('layerChips');
      if (d0) { d0.style.opacity = p1; d0.style.transform = \`translateY(\${lerp(36, 0, p1)}px)\`; }
      if (d1) {
        const lift = easeInOutCubic(win(t, 6.4, 8.0));
        d1.style.opacity = p2;
        d1.style.transform = \`translateY(\${lerp(36, 0, p2) - lift * 8}px) scale(\${lerp(0.96, 1.03, lift)})\`;
      }
      if (d2) { d2.style.opacity = p3; d2.style.transform = \`translateY(\${lerp(36, 0, p3)}px)\`; }
      if (chips) { chips.style.opacity = chipsIn; chips.style.transform = \`translateY(\${lerp(16, 0, chipsIn)}px)\`; }
      chromeStatus.textContent = t < 2.2 ? 'TRIAGING BRIEF' : t < 5.2 ? '3 DIRECTIONS LIVE' : 'EDITABLE LAYERS';
    } else if (CFG.specId === '02-magic-expand-outpaint') {
      const expand = easeInOutCubic(win(t, 2.0, 6.4));
      const settle = easeInOutCubic(win(t, 6.4, 9.2));
      const box = document.getElementById('squareBoundsBox');
      const pill11 = document.getElementById('pill11');
      const pill169 = document.getElementById('pill169');
      const expandLabel = document.getElementById('expandLabel');
      if (box) {
        const widthPct = lerp(56.25, 100, expand);
        box.style.width = widthPct.toFixed(2) + '%';
        box.style.borderColor = \`rgba(250,250,250,\${lerp(0.9, 0.25, settle)})\`;
        box.style.boxShadow = \`0 0 0 2000px rgba(9,9,13,\${lerp(0.94, 0.0, expand)})\`;
      }
      if (pill11 && pill169) {
        const activeWide = expand > 0.2;
        pill11.style.background = activeWide ? 'rgba(255,255,255,0.06)' : '#FAFAFA';
        pill11.style.color = activeWide ? '#A1A1AA' : '#0A0A0C';
        pill169.style.background = activeWide ? '#FAFAFA' : 'rgba(255,255,255,0.06)';
        pill169.style.color = activeWide ? '#0A0A0C' : '#A1A1AA';
      }
      if (expandLabel) {
        expandLabel.textContent = expand < 0.35
          ? 'ORIGINAL 1:1 (1080 x 1080)'
          : expand < 0.92
            ? 'OUTPAINTING EDGES VIA NB3...'
            : 'EXPANDED 16:9 (1920 x 1080)';
      }
      chromeStatus.textContent = expand < 0.9 ? 'OUTPAINTING' : '16:9 COMPLETE';
    } else if (CFG.specId === '03-brand-compliance-autofix') {
      const fixed = t >= 4.4;
      const pulse = easeOutCubic(win(t, 4.4, 5.4));
      const healthPill = document.getElementById('healthPill');
      const offBadge = document.getElementById('offBrandBadge');
      const posterTitle = document.getElementById('posterTitle');
      const posterBody = document.getElementById('posterBody');
      const posterCta = document.getElementById('posterCta');
      const issuesList = document.getElementById('issuesList');
      const fixAllBtn = document.getElementById('fixAllBtn');

      if (fixed) {
        if (healthPill) {
          healthPill.textContent = 'HEALTH ' + Math.round(lerp(64, 100, pulse)) + '%';
          healthPill.style.background = 'rgba(16,185,129,0.2)';
          healthPill.style.color = '#6EE7B7';
          healthPill.style.borderColor = 'rgba(16,185,129,0.4)';
        }
        if (offBadge) {
          offBadge.textContent = 'AURELIA COLLECTION';
          offBadge.style.background = '#D4AF37';
          offBadge.style.color = '#09090B';
        }
        if (posterTitle) {
          posterTitle.innerHTML = 'CURATED<br/>ARCHIVE';
          posterTitle.style.color = '#FAFAFA';
        }
        if (posterBody) {
          posterBody.textContent = 'WCAG AAA contrast · Brand tokens locked';
          posterBody.style.color = '#D4D4D8';
        }
        if (posterCta) {
          posterCta.style.background = '#FAFAFA';
          posterCta.style.color = '#09090B';
        }
        if (issuesList) {
          issuesList.innerHTML = \`
            <div style="padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);font-size:12px;color:#6EE7B7;font-weight:700;">WCAG Contrast: 16.4:1 PASS</div>
            <div style="padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);font-size:12px;color:#6EE7B7;font-weight:700;">Brand Kit Palette &amp; Typography: 100%</div>
            <div style="padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);font-size:12px;color:#6EE7B7;font-weight:700;">Copy Policy: Compliant</div>\`;
        }
        if (fixAllBtn) {
          fixAllBtn.textContent = '100% BRAND & WCAG VERIFIED';
          fixAllBtn.style.background = '#10B981';
          fixAllBtn.style.color = '#052E16';
        }
        chromeStatus.textContent = '100% COMPLIANT';
      } else {
        const press = easeInOutCubic(win(t, 3.6, 4.3));
        if (fixAllBtn) {
          fixAllBtn.style.transform = \`scale(\${lerp(1, 0.94, press)})\`;
        }
        chromeStatus.textContent = 'AUDITING BRAND';
      }
    } else if (CFG.specId === '04-cmyk-print-prepress') {
      const sweep = 0.5 + 0.38 * Math.sin((t / CFG.durationSec) * Math.PI * 2 - Math.PI / 2);
      const pct = (sweep * 100).toFixed(2) + '%';
      const cmykLayer = document.getElementById('cmykLayer');
      const wipeHandle = document.getElementById('wipeHandle');
      if (cmykLayer) cmykLayer.style.width = pct;
      if (wipeHandle) wipeHandle.style.left = pct;
      chromeStatus.textContent = '300 DPI CMYK';
    } else {
      const split = easeInOutCubic(win(t, 1.4, 5.2)) * (1 - 0.12 * easeInOutCubic(win(t, 9.2, 11.5)));
      const rotY = lerp(0, -26, split);
      const rotX = lerp(0, 12, split);
      const stack = document.getElementById('layerStack');
      const bg = document.getElementById('zLayerBg');
      const hero = document.getElementById('zLayerHero');
      const type = document.getElementById('zLayerType');
      if (stack) {
        stack.style.transform = \`rotateY(\${rotY}deg) rotateX(\${rotX}deg)\`;
      }
      if (bg) {
        bg.style.transform = \`translateZ(\${lerp(0, -110, split)}px) translateX(\${lerp(0, -90, split)}px)\`;
      }
      if (hero) {
        hero.style.transform = \`translateZ(0px)\`;
      }
      if (type) {
        type.style.transform = \`translateZ(\${lerp(0, 115, split)}px) translateX(\${lerp(0, 95, split)}px)\`;
      }
      chromeStatus.textContent = split > 0.35 ? '3 SEPARATED LAYERS' : 'FLAT RASTER';
    }
  };
})();
</script>
</body>
</html>`;
}

async function renderSingleVideo({ page, spec, format, fps, durationSec, assets, logoSvg }) {
  const isVertical = format === '9x16';
  const width = isVertical ? 1080 : 1920;
  const height = isVertical ? 1920 : 1080;

  const outDir = path.join(OUTPUT_ROOT, format);
  fs.mkdirSync(outDir, { recursive: true });
  const outMp4 = path.join(outDir, `${spec.id}.mp4`);

  await page.setViewportSize({ width, height });
  const html = buildSceneHtml({ spec, format, durationSec, assets, logoSvg });
  await page.setContent(html, { waitUntil: 'load' });

  const ffArgs = [
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-r',
    String(fps),
    '-i',
    '-',
    '-vf',
    'format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    outMp4,
  ];

  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderrTail = '';
  ff.stderr.on('data', (chunk) => {
    stderrTail = (stderrTail + chunk.toString()).slice(-1500);
  });

  const ffExitPromise = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`ffmpeg exited with code ${code}: ${stderrTail}`));
      }
    });
  });

  const totalFrames = Math.round(fps * durationSec);
  for (let i = 0; i < totalFrames; i++) {
    const tSec = i / fps;
    await page.evaluate((t) => window.__renderAt(t), tSec);
    const frameBuffer = await page.screenshot({ type: 'jpeg', quality: 95 });
    const canContinue = ff.stdin.write(frameBuffer);
    if (!canContinue) {
      await once(ff.stdin, 'drain');
    }
    if ((i + 1) % 90 === 0 || i + 1 === totalFrames) {
      console.log(`[video] ${format}/${spec.id}: frame ${i + 1}/${totalFrames}`);
    }
  }
  ff.stdin.end();
  await ffExitPromise;

  const bytes = fs.statSync(outMp4).size;
  console.log(`[video] Rendered ${format}/${spec.id}.mp4 (${(bytes / (1024 * 1024)).toFixed(2)} MB)`);
  return outMp4;
}

function writeCaptionsMarkdown() {
  const lines = [
    '# Kreathief Marketing Video Captions',
    '',
    'Ready-to-post copy for `16x9` (X, LinkedIn, YouTube, Product Hunt) and `9x16` (TikTok, Instagram Reels, YouTube Shorts, WhatsApp Status).',
    '',
  ];

  for (const spec of FEATURE_SPECS) {
    lines.push(`## ${spec.indexLabel}. ${spec.tag}`);
    lines.push(`- 16:9 file: \`marketing-videos/16x9/${spec.id}.mp4\``);
    lines.push(`- 9:16 file: \`marketing-videos/9x16/${spec.id}.mp4\``);
    lines.push('');
    lines.push('### X / Twitter');
    lines.push('```');
    lines.push(spec.captions.x);
    lines.push('```');
    lines.push('');
    lines.push('### LinkedIn');
    lines.push('```');
    lines.push(spec.captions.linkedin);
    lines.push('```');
    lines.push('');
    lines.push('### TikTok / Reels / WhatsApp Status');
    lines.push('```');
    lines.push(spec.captions.reels);
    lines.push('```');
    lines.push('');
  }

  const outPath = path.join(OUTPUT_ROOT, 'CAPTIONS.md');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(`[video] Wrote ${outPath}`);
  return outPath;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  fs.mkdirSync(OUTPUT_ROOT, { recursive: true });

  const prepared = opts.skipAssets
    ? {
        squareHeroPath: path.join(OUTPUT_ROOT, 'assets', 'nb3-hero-square.png'),
        wideHeroPath: path.join(OUTPUT_ROOT, 'assets', 'nb3-hero-wide.png'),
        editorialPosterPath: path.join(OUTPUT_ROOT, 'assets', 'nb3-editorial-poster.png'),
        landingPath: path.join(OUTPUT_ROOT, 'assets', 'ui-landing-hero.png'),
        editorPath: path.join(OUTPUT_ROOT, 'assets', 'ui-editor-studio.png'),
      }
    : await prepareVideoAssets();

  const assets = {
    squareHeroDataUri: fileToDataUri(prepared.squareHeroPath),
    wideHeroDataUri: fileToDataUri(prepared.wideHeroPath),
    editorialPosterDataUri: fileToDataUri(prepared.editorialPosterPath),
    landingDataUri: fileToDataUri(prepared.landingPath),
    editorDataUri: fileToDataUri(prepared.editorPath),
  };

  const logoSvg = loadSvgInline();
  const selectedSpecs = opts.only ? FEATURE_SPECS.filter((s) => s.id === opts.only) : FEATURE_SPECS;
  if (selectedSpecs.length === 0) {
    throw new Error(`Unknown --only id "${opts.only}". Valid IDs: ${FEATURE_SPECS.map((s) => s.id).join(', ')}`);
  }

  const formats = opts.format === 'both' ? ['16x9', '9x16'] : [opts.format];
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    for (const spec of selectedSpecs) {
      for (const format of formats) {
        await renderSingleVideo({
          page,
          spec,
          format,
          fps: opts.fps,
          durationSec: opts.duration,
          assets,
          logoSvg,
        });
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }

  writeCaptionsMarkdown();
  console.log('[video] All requested marketing videos rendered cleanly.');
}

main().catch((err) => {
  console.error('[video] Pipeline failed:', err);
  process.exit(1);
});
