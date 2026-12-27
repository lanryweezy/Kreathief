/**
 * bwStoryboardService.ts
 * Zero-Credit Monochrome B&W Storyboard Validation Before Video Spend
 *
 * Deterministically renders a high-contrast black-and-white storyboard sheet
 * showing shot order, rule-of-thirds composition grid, camera rig directive,
 * and duration so creators verify framing BEFORE spending credits on
 * Happy Wan / Magi 2 / Kling / Veo / Seedance video renders.
 */

import type { Artboard } from '../types';
import { renderArtboardKeyframeDataUrl } from './artboardBridgeService';

export interface StoryboardShotSpec {
  artboardId: string;
  shotNumber: number;
  label: string;
  cameraRigLabel: string;
  durationSec: number;
  note?: string;
}

export interface BwStoryboardResult {
  sheetDataUrl: string;
  shotCount: number;
  totalDurationSec: number;
  shots: StoryboardShotSpec[];
}

function loadImg(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Generates a crisp monochrome B&W contact sheet data URL ($0 video credits).
 */
export async function generateBwStoryboardSheet(
  artboards: Artboard[],
  opts: {
    cameraRigLabel?: string;
    shotDurationSec?: number;
    renderKeyframeFn?: (ab: Artboard) => Promise<string>;
  } = {}
): Promise<BwStoryboardResult> {
  const validBoards = artboards.filter(Boolean).slice(0, 8);
  if (validBoards.length === 0) {
    throw new Error('Add at least one artboard to generate a B&W storyboard.');
  }

  const rigLabel = opts.cameraRigLabel || 'Dolly Push-In';
  const defaultDur = opts.shotDurationSec || 5;
  const renderer =
    opts.renderKeyframeFn ||
    ((ab: Artboard) => renderArtboardKeyframeDataUrl(ab, { maxDimension: 640, quality: 0.85 }));

  const shots: StoryboardShotSpec[] = validBoards.map((ab, idx) => ({
    artboardId: ab.id,
    shotNumber: idx + 1,
    label: ab.name || `Shot ${idx + 1}`,
    cameraRigLabel: rigLabel,
    durationSec: Number(ab.motionSettings?.duration || defaultDur),
  }));

  const frameUrls = await Promise.all(validBoards.map((ab) => renderer(ab)));
  const imgs = await Promise.all(frameUrls.map((u) => loadImg(u)));

  const cols = Math.min(3, Math.max(1, shots.length));
  const rows = Math.ceil(shots.length / cols);
  const panelW = 360;
  const panelH = 260;
  const pad = 20;
  const headerH = 56;
  const captionH = 44;

  const canvas = document.createElement('canvas');
  canvas.width = cols * panelW + (cols + 1) * pad;
  canvas.height = headerH + rows * (panelH + captionH) + (rows + 1) * pad;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D unavailable for storyboard preview.');
  }

  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Clean editorial header
  ctx.fillStyle = '#F4F4F5';
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.fillText('B&W STORYBOARD VALIDATION SHEET', pad, 34);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 13px Inter, system-ui, sans-serif';
  const totalDurationSec = shots.reduce((s, sh) => s + sh.durationSec, 0);
  ctx.fillText(
    `${shots.length} SHOT${shots.length === 1 ? '' : 'S'}  |  ${totalDurationSec}S TOTAL  |  0 VIDEO CREDITS`,
    pad,
    50
  );

  shots.forEach((shot, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = pad + col * (panelW + pad);
    const y = headerH + pad + row * (panelH + captionH + pad);

    // Panel backdrop
    ctx.fillStyle = '#18181B';
    ctx.fillRect(x, y, panelW, panelH);

    const img = imgs[idx];
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const scale = Math.min(panelW / img.naturalWidth, panelH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.save();
      ctx.filter = 'grayscale(100%) contrast(115%)';
      ctx.drawImage(img, x + (panelW - dw) / 2, y + (panelH - dh) / 2, dw, dh);
      ctx.restore();
    }

    // Rule-of-thirds composition guide
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + panelW / 3, y);
    ctx.lineTo(x + panelW / 3, y + panelH);
    ctx.moveTo(x + (panelW * 2) / 3, y);
    ctx.lineTo(x + (panelW * 2) / 3, y + panelH);
    ctx.moveTo(x, y + panelH / 3);
    ctx.lineTo(x + panelW, y + panelH / 3);
    ctx.moveTo(x, y + (panelH * 2) / 3);
    ctx.lineTo(x + panelW, y + (panelH * 2) / 3);
    ctx.stroke();

    // Panel hairline border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, panelW, panelH);

    // Shot badge
    ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
    ctx.fillRect(x + 8, y + 8, 82, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.fillText(`SHOT 0${shot.shotNumber}`, x + 16, y + 23);

    // Caption bar
    ctx.fillStyle = '#111113';
    ctx.fillRect(x, y + panelH, panelW, captionH);
    ctx.fillStyle = '#F4F4F5';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.fillText(shot.label.slice(0, 32), x + 10, y + panelH + 18);
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.fillText(`${shot.cameraRigLabel}  ·  ${shot.durationSec}s`, x + 10, y + panelH + 34);
  });

  return {
    sheetDataUrl: canvas.toDataURL('image/png'),
    shotCount: shots.length,
    totalDurationSec,
    shots,
  };
}
