import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/**
 * Renders 3 flagship, zero-API-cost Kreathief commercial MP4 ads using:
 *  - Real Kreathief UI recordings (Desktop/KREATHIEF-MARKETING-ASSETS/01-PRODUCT-VIDEOS)
 *  - High-contrast Canva/Jitter/Linear kinetic typography cards
 *  - Rhythmic studio sub-bass + pulse AAC audio bed via FFmpeg aevalsrc
 *  - Visual 3x2 QA contact sheets for every rendered ad
 */

const OUT_ROOT = 'C:\\Users\\lanry\\Desktop\\Kreathief-OpenRouter-Ads';
const FINAL_DIR = path.join(OUT_ROOT, '03-final-ads');
const QA_DIR = path.join(OUT_ROOT, '04-contact-sheets');
const TMP_DIR = path.join(OUT_ROOT, '_tmp_build');
const SRC_ROOT = 'C:\\Users\\lanry\\Desktop\\KREATHIEF-MARKETING-ASSETS\\01-PRODUCT-VIDEOS';

const SRC = {
  v1: path.join(SRC_ROOT, '01-Kreathief-Product-Film', 'kreathief-product-film-16x9.mp4'),
  v2: path.join(SRC_ROOT, '02-From-Idea-To-Design', 'kreathief-from-idea-to-design-16x9.mp4'),
  v3: path.join(SRC_ROOT, '03-Editable-Work', 'kreathief-editable-work-16x9.mp4'),
  v4: path.join(SRC_ROOT, '04-Creative-Production', 'kreathief-creative-production-16x9.mp4'),
  v5: path.join(SRC_ROOT, '05-The-Kreathief-Difference', 'kreathief-difference-16x9.mp4'),
};

const FONT_BOLD = 'C\\:/Windows/Fonts/segoeuib.ttf';
const FONT_REG = 'C\\:/Windows/Fonts/segoeui.ttf';

fs.mkdirSync(FINAL_DIR, { recursive: true });
fs.mkdirSync(QA_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

function ff(args) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
}

function escapeFilterPath(p) {
  return p.replace(/\\/g, '/').replace(/:/g, '\\:');
}

function txtFile(name, content) {
  const p = path.join(TMP_DIR, `${name}.txt`);
  fs.writeFileSync(p, content, 'utf8');
  return escapeFilterPath(p);
}

/**
 * Generates a clean, subtle, rhythmic studio audio bed (warm sub-bass + soft beat pulse).
 */
function buildAudioBed(outWav, durationSec, bpm = 120) {
  const beatHz = (bpm / 60).toFixed(4);
  // Warm 55Hz + 110Hz sub pulse modulated cleanly by beat envelope + soft harmonic shimmer
  const expr =
    `0.18*sin(2*PI*55*t)*pow(0.5+0.5*cos(2*PI*${beatHz}*t),4)` +
    `+0.07*sin(2*PI*110*t)*pow(0.5+0.5*cos(2*PI*${beatHz}*t),6)` +
    `+0.03*sin(2*PI*220*t)*pow(0.5+0.5*cos(2*PI*${(Number(beatHz) / 2).toFixed(4)}*t),2)`;

  ff([
    '-f', 'lavfi',
    '-i', `aevalsrc='${expr}|${expr}':s=44100:d=${durationSec}`,
    '-af', `lowpass=f=900,afade=t=in:st=0:d=0.35,afade=t=out:st=${Math.max(0.5, durationSec - 1.2).toFixed(2)}:d=1.2`,
    outWav,
  ]);
}

/**
 * Renders a crisp kinetic title card segment (obsidian #0A0A0C + emerald accent hairline + centered typography).
 */
function buildTitleCard({ outPath, width, height, fps, duration, eyebrow, headline, subline, accentColor = '0x10B981' }) {
  const id = path.basename(outPath, '.mp4');
  const fEyebrow = eyebrow ? txtFile(`${id}_eye`, eyebrow) : null;
  const fHead = txtFile(`${id}_head`, headline);
  const fSub = subline ? txtFile(`${id}_sub`, subline) : null;

  const isWide = width > height;
  const headSize = isWide ? 74 : height > 1600 ? 64 : 56;
  const eyeSize = isWide ? 24 : 22;
  const subSize = isWide ? 28 : 26;
  const ruleW = isWide ? 84 : 72;
  const ruleX = Math.round((width - ruleW) / 2);
  const centerY = Math.round(height * 0.48);

  const lineCount = headline.split('\n').length;
  const headY = centerY - Math.round(headSize * (lineCount > 1 ? 0.85 : 0.45));
  const subY = headY + Math.round(headSize * (lineCount * 1.25 + 0.55));
  const ruleY = headY - (fEyebrow ? 64 : 30);

  const filters = [
    `drawbox=x=${ruleX}:y=${ruleY}:w=${ruleW}:h=4:color=${accentColor}:t=fill`,
  ];
  if (fEyebrow) {
    filters.push(
      `drawtext=fontfile='${FONT_BOLD}':textfile='${fEyebrow}':fontsize=${eyeSize}:fontcolor=0x10B981:x=(w-text_w)/2:y=${ruleY + 22}`
    );
  }
  filters.push(
    `drawtext=fontfile='${FONT_BOLD}':textfile='${fHead}':fontsize=${headSize}:fontcolor=0xFAFAFA:line_spacing=14:x=(w-text_w)/2:y=${headY}`
  );
  if (fSub) {
    filters.push(
      `drawtext=fontfile='${FONT_REG}':textfile='${fSub}':fontsize=${subSize}:fontcolor=0xA1A1AA:x=(w-text_w)/2:y=${subY}`
    );
  }
  filters.push(`fade=t=in:st=0:d=0.22`, `fade=t=out:st=${Math.max(0.2, duration - 0.22).toFixed(2)}:d=0.22`);

  ff([
    '-f', 'lavfi',
    '-i', `color=c=0x0A0A0C:s=${width}x${height}:r=${fps}:d=${duration}`,
    '-vf', filters.join(','),
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', '20',
    outPath,
  ]);
}

/**
 * Renders a real Kreathief UI footage segment framed cleanly for 9:16, 4:5, or 16:9
 * with obsidian header/footer proof labels (zero UI obstruction).
 */
function buildUiProofSegment({ outPath, srcVideo, startSec, duration, width, height, fps, badge, title, subtitle }) {
  const id = path.basename(outPath, '.mp4');
  const fBadge = txtFile(`${id}_badge`, badge);
  const fTitle = txtFile(`${id}_title`, title);
  const fSub = txtFile(`${id}_sub`, subtitle);

  const isWide = width > height;

  if (isWide) {
    // 16:9 hero: keep top 964px clean UI, dedicated 116px obsidian editorial bar at bottom
    const uiH = height - 116;
    const vf = [
      `scale=${width}:${uiH}:force_original_aspect_ratio=decrease`,
      `pad=${width}:${height}:(ow-iw)/2:0:color=0x0A0A0C`,
      `drawbox=x=0:y=${uiH}:w=${width}:h=2:color=0x10B981@0.65:t=fill`,
      `drawtext=fontfile='${FONT_BOLD}':textfile='${fBadge}':fontsize=18:fontcolor=0x10B981:x=56:y=${uiH + 22}`,
      `drawtext=fontfile='${FONT_BOLD}':textfile='${fTitle}':fontsize=32:fontcolor=0xFAFAFA:x=56:y=${uiH + 50}`,
      `drawtext=fontfile='${FONT_REG}':textfile='${fSub}':fontsize=22:fontcolor=0xA1A1AA:x=w-text_w-56:y=${uiH + 56}`,
      `fps=${fps}`,
      `fade=t=in:st=0:d=0.25`,
      `fade=t=out:st=${Math.max(0.2, duration - 0.25).toFixed(2)}:d=0.25`,
    ].join(',');

    ff([
      '-ss', String(startSec),
      '-t', String(duration),
      '-i', srcVideo,
      '-an',
      '-vf', vf,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-preset', 'medium',
      '-crf', '20',
      outPath,
    ]);
    return;
  }

  // Portrait 9:16 or 4:5: center real Kreathief UI cleanly inside framed showcase stage
  const stageW = width - 72;
  const stageH = Math.round((stageW * 9) / 16);
  const stageX = 36;
  const stageY = Math.round((height - stageH) * 0.54);
  const titleY = Math.max(110, stageY - 190);
  const footY = Math.min(height - 130, stageY + stageH + 56);

  const vf = [
    `scale=${stageW}:${stageH}:force_original_aspect_ratio=decrease`,
    `pad=${width}:${height}:${stageX}:${stageY}:color=0x0A0A0C`,
    `drawbox=x=${stageX - 2}:y=${stageY - 2}:w=${stageW + 4}:h=${stageH + 4}:color=0xFFFFFF@0.18:t=2`,
    `drawbox=x=${Math.round((width - 64) / 2)}:y=${titleY - 30}:w=64:h=4:color=0x10B981:t=fill`,
    `drawtext=fontfile='${FONT_BOLD}':textfile='${fBadge}':fontsize=22:fontcolor=0x10B981:x=(w-text_w)/2:y=${titleY - 6}`,
    `drawtext=fontfile='${FONT_BOLD}':textfile='${fTitle}':fontsize=46:fontcolor=0xFAFAFA:x=(w-text_w)/2:y=${titleY + 34}`,
    `drawtext=fontfile='${FONT_REG}':textfile='${fSub}':fontsize=26:fontcolor=0xD4D4D8:x=(w-text_w)/2:y=${footY}`,
    `fps=${fps}`,
    `fade=t=in:st=0:d=0.2`,
    `fade=t=out:st=${Math.max(0.2, duration - 0.2).toFixed(2)}:d=0.2`,
  ].join(',');

  ff([
    '-ss', String(startSec),
    '-t', String(duration),
    '-i', srcVideo,
    '-an',
    '-vf', vf,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', '20',
    outPath,
  ]);
}

function concatWithAudio(segments, audioWav, finalMp4) {
  const listPath = path.join(TMP_DIR, `${path.basename(finalMp4, '.mp4')}_list.txt`);
  fs.writeFileSync(
    listPath,
    segments.map((s) => `file '${s.replace(/\\/g, '/')}'`).join('\n'),
    'utf8'
  );
  ff([
    '-f', 'concat',
    '-safe', '0',
    '-i', listPath,
    '-i', audioWav,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', '19',
    '-c:a', 'aac',
    '-b:a', '160k',
    '-shortest',
    '-movflags', '+faststart',
    finalMp4,
  ]);
}

function buildQaSheet(videoPath, outPng, durationSec) {
  const step = Math.max(1, durationSec / 6);
  const fpsVal = (1 / step).toFixed(4);
  ff([
    '-i', videoPath,
    '-vf', `fps=${fpsVal},scale=480:-1,tile=3x2:margin=10:padding=10:color=0x111114`,
    '-frames:v', '1',
    outPng,
  ]);
}

function probeVideo(p) {
  const raw = execFileSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate',
    '-of', 'json',
    p,
  ]).toString('utf8');
  const j = JSON.parse(raw);
  const v = (j.streams || []).find((s) => s.width);
  const a = (j.streams || []).find((s) => !s.width);
  return {
    file: path.basename(p),
    width: v?.width,
    height: v?.height,
    vcodec: v?.codec_name,
    acodec: a?.codec_name,
    durationSec: Number(Number(j.format?.duration || 0).toFixed(2)),
    mb: Number((Number(j.format?.size || 0) / 1024 / 1024).toFixed(2)),
  };
}

// ---------------------------------------------------------------------------
// Build Ad 01 ("The 4-App Killer") in BOTH 9:16 and 4:5
// ---------------------------------------------------------------------------
function renderAd01(tag, width, height) {
  const fps = 30;
  const segs = [
    path.join(TMP_DIR, `ad01_${tag}_01.mp4`),
    path.join(TMP_DIR, `ad01_${tag}_02.mp4`),
    path.join(TMP_DIR, `ad01_${tag}_03.mp4`),
    path.join(TMP_DIR, `ad01_${tag}_04.mp4`),
    path.join(TMP_DIR, `ad01_${tag}_05.mp4`),
    path.join(TMP_DIR, `ad01_${tag}_06.mp4`),
    path.join(TMP_DIR, `ad01_${tag}_07.mp4`),
    path.join(TMP_DIR, `ad01_${tag}_08.mp4`),
  ];

  buildTitleCard({
    outPath: segs[0], width, height, fps, duration: 2.4,
    eyebrow: 'DESIGN WORKFLOW REALITY',
    headline: 'STOP PAYING FOR\n4 DESIGN APPS.',
    subline: '$74/month just to ship one campaign',
  });
  buildTitleCard({
    outPath: segs[1], width, height, fps, duration: 1.4,
    eyebrow: 'TAB 1 + TAB 2',
    headline: 'FLYERS + VECTORS',
    subline: 'Exporting from one app into another',
    accentColor: '0xF59E0B',
  });
  buildTitleCard({
    outPath: segs[2], width, height, fps, duration: 1.4,
    eyebrow: 'TAB 3 + TAB 4',
    headline: '3D MOCKUPS + PRINT',
    subline: 'Watermarks and RGB print failures',
    accentColor: '0xF43F5E',
  });
  buildTitleCard({
    outPath: segs[3], width, height, fps, duration: 2.0,
    eyebrow: 'MEET KREATHIEF',
    headline: 'ONE BROWSER TAB.',
    subline: 'The entire creative studio in one place',
  });
  buildUiProofSegment({
    outPath: segs[4], srcVideo: SRC.v2, startSec: 36, duration: 4.8, width, height, fps,
    badge: '01 · REAL PRODUCT FOOTAGE',
    title: 'EDITABLE AI LAYERS',
    subtitle: 'Every headline, vector & 3D cutout stays editable',
  });
  buildUiProofSegment({
    outPath: segs[5], srcVideo: SRC.v3, startSec: 12, duration: 4.5, width, height, fps,
    badge: '02 · LIVE CANVAS CONTROL',
    title: 'NO FLAT AI SLOP',
    subtitle: 'Change copy, swap logos & restyle in seconds',
  });
  buildUiProofSegment({
    outPath: segs[6], srcVideo: SRC.v4, startSec: 22, duration: 4.5, width, height, fps,
    badge: '03 · PRINT & MOTION READY',
    title: '300 DPI CMYK + MP4',
    subtitle: 'Layered PSD, clean SVG, Lottie & zero watermarks',
  });
  buildTitleCard({
    outPath: segs[7], width, height, fps, duration: 3.0,
    eyebrow: 'FREE FOREVER STARTER',
    headline: 'KREATHIEF.COM',
    subline: '50 AI credits/mo · Full commercial rights',
  });

  const audioWav = path.join(TMP_DIR, `ad01_${tag}_audio.wav`);
  buildAudioBed(audioWav, 24.0, 124);
  const finalMp4 = path.join(FINAL_DIR, `Ad-01-4App-Killer-${tag}.mp4`);
  concatWithAudio(segs, audioWav, finalMp4);
  buildQaSheet(finalMp4, path.join(QA_DIR, `Ad-01-4App-Killer-${tag}-QA.png`), 24.0);
  return probeVideo(finalMp4);
}

// ---------------------------------------------------------------------------
// Build Ad 04 ("One Instrument" Hero Film — 16:9, 30s, Apple / Linear style)
// ---------------------------------------------------------------------------
function renderAd04() {
  const width = 1920;
  const height = 1080;
  const fps = 24;
  const segs = [
    path.join(TMP_DIR, 'ad04_01.mp4'),
    path.join(TMP_DIR, 'ad04_02.mp4'),
    path.join(TMP_DIR, 'ad04_03.mp4'),
    path.join(TMP_DIR, 'ad04_04.mp4'),
    path.join(TMP_DIR, 'ad04_05.mp4'),
    path.join(TMP_DIR, 'ad04_06.mp4'),
  ];

  buildTitleCard({
    outPath: segs[0], width, height, fps, duration: 4.5,
    eyebrow: 'KREATHIEF STUDIO',
    headline: "DESIGN SHOULDN'T LIVE\nIN FOUR TABS.",
    subline: 'One browser studio for vectors, AI layers, 3D mockups, motion & print',
  });
  buildUiProofSegment({
    outPath: segs[1], srcVideo: SRC.v1, startSec: 12, duration: 5.5, width, height, fps,
    badge: '01 · ONE INFINITE WORKSPACE',
    title: 'Precision Vectors & Real Typography',
    subtitle: 'kreathief.com',
  });
  buildUiProofSegment({
    outPath: segs[2], srcVideo: SRC.v3, startSec: 16, duration: 5.5, width, height, fps,
    badge: '02 · EDITABLE BY DEFAULT',
    title: 'Every AI Layer Stays Editable',
    subtitle: 'Zero flat uneditable exports',
  });
  buildUiProofSegment({
    outPath: segs[3], srcVideo: SRC.v4, startSec: 26, duration: 5.5, width, height, fps,
    badge: '03 · COMMERCIAL PRODUCTION',
    title: '300 DPI CMYK PDF, PSD, SVG, Lottie & MP4',
    subtitle: 'Zero watermarks · Commercial rights',
  });
  buildUiProofSegment({
    outPath: segs[4], srcVideo: SRC.v5, startSec: 14, duration: 5.0, width, height, fps,
    badge: '04 · MOTION IN SECONDS',
    title: 'Art-Directed Campaigns Without 3-Hour Renders',
    subtitle: 'Browser-native WebCodecs export',
  });
  buildTitleCard({
    outPath: segs[5], width, height, fps, duration: 4.0,
    eyebrow: 'THE FUTURE IS EDITABLE',
    headline: 'KREATHIEF',
    subline: 'Free to start at kreathief.com · 50 AI credits/mo · No card required',
  });

  const audioWav = path.join(TMP_DIR, 'ad04_audio.wav');
  buildAudioBed(audioWav, 30.0, 92);
  const finalMp4 = path.join(FINAL_DIR, 'Ad-04-One-Instrument-16x9.mp4');
  concatWithAudio(segs, audioWav, finalMp4);
  buildQaSheet(finalMp4, path.join(QA_DIR, 'Ad-04-One-Instrument-16x9-QA.png'), 30.0);
  return probeVideo(finalMp4);
}

const r1 = renderAd01('9x16', 1080, 1920);
const r2 = renderAd01('4x5', 1080, 1350);
const r3 = renderAd04();

// Clean temporary build segments
fs.rmSync(TMP_DIR, { recursive: true, force: true });

console.log(JSON.stringify({ rendered: [r1, r2, r3] }, null, 2));
