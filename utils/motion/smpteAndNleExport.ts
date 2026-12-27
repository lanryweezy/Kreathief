/**
 * smpteAndNleExport.ts
 * Ported & Hardened from TIMEFRAME- `components/TimecodeDisplay.tsx` and `services/nleImportService.ts`
 *
 * - Safe, pure-string SMPTE timecode formatter (`HH:MM:SS:FF`) — zero `dangerouslySetInnerHTML`.
 * - Agency handoff exporters: CMX 3600 `.edl` (DaVinci Resolve) and FCP7/Premiere `.xml`
 *   for multi-artboard Kreathief Reel sequences.
 */

import type { Artboard } from '../../types';

export function formatSmpteTimecode(seconds: number, fps = 30): string {
  const safeFps = Math.max(1, Math.round(fps));
  const safeSec = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalFrames = Math.floor(safeSec * safeFps + 1e-6);
  const frames = totalFrames % safeFps;
  const totalWholeSec = Math.floor(totalFrames / safeFps);
  const secs = totalWholeSec % 60;
  const mins = Math.floor(totalWholeSec / 60) % 60;
  const hrs = Math.floor(totalWholeSec / 3600);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}:${pad2(frames)}`;
}

function escapeXml(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a DaVinci Resolve / Avid compatible CMX 3600 `.edl` edit decision list.
 */
export function exportSequenceToEdl(
  artboards: Artboard[],
  opts: { title?: string; slideDurationSec?: number; fps?: number } = {}
): string {
  const fps = Math.max(1, Math.round(opts.fps ?? 30));
  const defaultDur = opts.slideDurationSec ?? 4;
  const title = (opts.title || 'KREATHIEF SEQUENCE').toUpperCase().replace(/[^A-Z0-9 _-]/g, '');
  const lines: string[] = [`TITLE: ${title}`, 'FCM: NON-DROP FRAME', ''];
  let cursorSec = 0;

  artboards.forEach((ab, idx) => {
    const dur = Math.max(0.5, Number(ab.motionSettings?.duration || defaultDur));
    const eventNum = String(idx + 1).padStart(3, '0');
    const srcIn = formatSmpteTimecode(0, fps);
    const srcOut = formatSmpteTimecode(dur, fps);
    const recIn = formatSmpteTimecode(cursorSec, fps);
    const recOut = formatSmpteTimecode(cursorSec + dur, fps);
    lines.push(`${eventNum}  AX       V     C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
    lines.push(`* FROM CLIP NAME: ${(ab.name || `Scene_${idx + 1}`).replace(/[\r\n]/g, ' ')}`);
    cursorSec += dur;
  });

  return lines.join('\n') + '\n';
}

/**
 * Generates a Premiere Pro / DaVinci Resolve FCP7 XML sequence (`xmeml`).
 */
export function exportSequenceToPremiereXml(
  artboards: Artboard[],
  opts: { title?: string; slideDurationSec?: number; fps?: number } = {}
): string {
  const fps = Math.max(1, Math.round(opts.fps ?? 30));
  const defaultDur = opts.slideDurationSec ?? 4;
  const width = artboards[0]?.width || 1080;
  const height = artboards[0]?.height || 1920;
  const title = escapeXml(opts.title || 'Kreathief Sequence');
  let cursorFrames = 0;

  const clipItems = artboards
    .map((ab, idx) => {
      const durSec = Math.max(0.5, Number(ab.motionSettings?.duration || defaultDur));
      const durFrames = Math.round(durSec * fps);
      const start = cursorFrames;
      const end = start + durFrames;
      cursorFrames = end;
      const name = escapeXml(ab.name || `Scene ${idx + 1}`);
      return `          <clipitem id="clip_${idx + 1}">
            <name>${name}</name>
            <duration>${durFrames}</duration>
            <start>${start}</start>
            <end>${end}</end>
            <in>0</in>
            <out>${durFrames}</out>
          </clipitem>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<xmeml version="4">
  <sequence>
    <name>${title}</name>
    <duration>${cursorFrames}</duration>
    <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
    <media>
      <video>
        <format>
          <samplecharacteristics>
            <width>${width}</width>
            <height>${height}</height>
          </samplecharacteristics>
        </format>
        <track>
${clipItems}
        </track>
      </video>
    </media>
  </sequence>
</xmeml>
`;
}
