import type { ArtboardCaptionTrack, CaptionWordChunk, KaraokeCaptionStyle } from '../../types';

/**
 * CapCut-Style Karaoke Word-Highlight Caption Renderer
 * Single deterministic 2D Canvas renderer shared between:
 *  - Live 60fps Canvas (`ArtboardMotionOverlayCanvas.tsx`)
 *  - Deterministic MP4 / WebM Export (`videoExportService.ts`)
 */

export interface CaptionPhraseGroup {
  words: CaptionWordChunk[];
  start: number;
  end: number;
}

export interface EvaluatedKaraokePhrase {
  phrase: CaptionPhraseGroup;
  activeWordIndex: number; // -1 if between words
  activeWordProgress: number; // 0..1 progress within active word
}

export const KARAOKE_STYLE_PRESETS: ReadonlyArray<{
  id: KaraokeCaptionStyle;
  label: string;
  highlightColor: string;
  textColor: string;
  uppercase: boolean;
}> = [
  { id: 'capcut-pop', label: 'CapCut Pop', highlightColor: '#FFD700', textColor: '#FFFFFF', uppercase: true },
  { id: 'hormozi-gold', label: 'Hormozi Bold', highlightColor: '#4ADE80', textColor: '#FFFFFF', uppercase: true },
  { id: 'neon-pill', label: 'Neon Pill', highlightColor: '#A855F7', textColor: '#FFFFFF', uppercase: true },
  { id: 'clean-subtitle', label: 'Clean Sub', highlightColor: '#38BDF8', textColor: '#F8FAFC', uppercase: false },
];

/**
 * Groups word-level chunks into punchy short-form caption phrases (3-4 words per phrase,
 * splitting early on natural pauses > 0.45s or sentence punctuation).
 */
export function groupCaptionWordsIntoPhrases(words: CaptionWordChunk[], wordsPerLine = 4): CaptionPhraseGroup[] {
  if (!Array.isArray(words) || words.length === 0) {
    return [];
  }
  const maxWords = Math.max(1, Math.min(8, Math.round(wordsPerLine || 4)));
  const groups: CaptionPhraseGroup[] = [];
  let current: CaptionWordChunk[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = current[current.length - 1];
    const hasLongPause = prev ? w.start - prev.end > 0.45 : false;
    const prevEndsSentence = prev ? /[.!?]$/.test(prev.text) : false;

    if (current.length > 0 && (current.length >= maxWords || hasLongPause || prevEndsSentence)) {
      groups.push({
        words: current,
        start: current[0].start,
        end: current[current.length - 1].end,
      });
      current = [];
    }
    current.push(w);
  }

  if (current.length > 0) {
    groups.push({
      words: current,
      start: current[0].start,
      end: current[current.length - 1].end,
    });
  }

  return groups;
}

/**
 * Evaluates which caption phrase and which exact spoken word are active at `timeSec`.
 */
export function evaluateKaraokeCaptionAtTime(
  track: ArtboardCaptionTrack | null | undefined,
  timeSec: number
): EvaluatedKaraokePhrase | null {
  if (!track || !track.enabled || !Array.isArray(track.words) || track.words.length === 0) {
    return null;
  }

  const phrases = groupCaptionWordsIntoPhrases(track.words, track.wordsPerLine || 4);
  if (phrases.length === 0) {
    return null;
  }

  // Allow tiny 0.18s hold tail on the last word of a phrase so transitions feel smooth
  const activePhrase =
    phrases.find((p) => timeSec >= p.start - 0.05 && timeSec <= p.end + 0.18) ||
    (timeSec < phrases[0].start && phrases[0].start - timeSec < 0.25 ? phrases[0] : null);

  if (!activePhrase) {
    return null;
  }

  let activeWordIndex = -1;
  let activeWordProgress = 0;
  // Pass 1: exact half-open interval [start, end) so word transitions snap cleanly at start
  for (let i = 0; i < activePhrase.words.length; i++) {
    const w = activePhrase.words[i];
    if (timeSec >= w.start && timeSec < w.end) {
      activeWordIndex = i;
      const span = Math.max(0.05, w.end - w.start);
      activeWordProgress = Math.max(0, Math.min(1, (timeSec - w.start) / span));
      break;
    }
  }
  if (activeWordIndex === -1) {
    // Pass 2: hold the most recently spoken word across inter-word micro-gaps or phrase tail
    for (let i = activePhrase.words.length - 1; i >= 0; i--) {
      if (timeSec >= activePhrase.words[i].start) {
        activeWordIndex = i;
        activeWordProgress = 1;
        break;
      }
    }
    if (activeWordIndex === -1) {
      activeWordIndex = 0;
      activeWordProgress = 0;
    }
  }

  return {
    phrase: activePhrase,
    activeWordIndex,
    activeWordProgress,
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Renders the active karaoke caption phrase directly onto any 2D canvas context
 * (live artboard overlay or MP4/WebM export frame) with pixel-identical typography and pop animation.
 */
export function renderKaraokeCaptionsToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  track: ArtboardCaptionTrack | null | undefined,
  timeSec: number
): boolean {
  const evalState = evaluateKaraokeCaptionAtTime(track, timeSec);
  if (!evalState || !track) {
    return false;
  }

  const { phrase, activeWordIndex, activeWordProgress } = evalState;
  const style: KaraokeCaptionStyle = track.style || 'capcut-pop';
  const scaleRatio = width / 1080;
  const baseFontPx = Math.max(18, Math.round((track.fontSize || 58) * scaleRatio));
  const useUppercase = track.uppercase ?? style !== 'clean-subtitle';
  const highlightColor =
    track.highlightColor || (style === 'hormozi-gold' ? '#4ADE80' : style === 'neon-pill' ? '#A855F7' : '#FFD700');
  const textColor = track.textColor || '#FFFFFF';
  const posYRatio = Math.max(0.12, Math.min(0.92, track.positionY ?? 0.74));
  const centerY = height * posYRatio;

  const fontWeight = style === 'clean-subtitle' ? 700 : 900;
  const fontFamily = '"Montserrat", "Inter", system-ui, -apple-system, sans-serif';

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = `${fontWeight} ${baseFontPx}px ${fontFamily}`;

  const displayWords = phrase.words.map((w) => (useUppercase ? w.text.toUpperCase() : w.text));
  const spaceW = Math.max(8, baseFontPx * 0.28);
  const measuredWidths = displayWords.map((txt) => ctx.measureText(txt).width);

  // Wrap into 1 or 2 centered lines if phrase exceeds 84% of canvas width
  const maxLineW = width * 0.84;
  const lines: Array<Array<{ wordIndex: number; text: string; width: number }>> = [];
  let currLine: Array<{ wordIndex: number; text: string; width: number }> = [];
  let currW = 0;

  for (let i = 0; i < displayWords.length; i++) {
    const w = measuredWidths[i];
    const nextW = currLine.length === 0 ? w : currW + spaceW + w;
    if (currLine.length > 0 && nextW > maxLineW) {
      lines.push(currLine);
      currLine = [];
      currW = 0;
    }
    currLine.push({ wordIndex: i, text: displayWords[i], width: w });
    currW = currLine.length === 1 ? w : currW + spaceW + w;
  }
  if (currLine.length > 0) {
    lines.push(currLine);
  }

  const lineHeight = baseFontPx * 1.32;
  const totalBlockH = lines.length * lineHeight;
  const firstLineY = centerY - totalBlockH / 2 + lineHeight / 2;

  // Optional clean-subtitle full backdrop pill
  if (style === 'clean-subtitle') {
    const maxActualLineW = Math.max(
      ...lines.map((line) => line.reduce((acc, item, idx) => acc + item.width + (idx > 0 ? spaceW : 0), 0))
    );
    const padX = baseFontPx * 0.55;
    const padY = baseFontPx * 0.34;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
    drawRoundedRectPath(
      ctx,
      width / 2 - maxActualLineW / 2 - padX,
      centerY - totalBlockH / 2 - padY * 0.5,
      maxActualLineW + padX * 2,
      totalBlockH + padY,
      baseFontPx * 0.32
    );
    ctx.fill();
  }

  // Subtle spring pop factor on the active word (peaks at start of word)
  const popCurve = Math.sin(Math.min(1, activeWordProgress * 2.5) * Math.PI * 0.5);
  const popOvershoot = 1 + 0.12 * Math.sin(Math.min(1, activeWordProgress * 3.2) * Math.PI);

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const lineW = line.reduce((acc, item, idx) => acc + item.width + (idx > 0 ? spaceW : 0), 0);
    let cursorX = width / 2 - lineW / 2;
    const lineY = firstLineY + li * lineHeight;

    for (let wi = 0; wi < line.length; wi++) {
      const item = line[wi];
      const wordCenterX = cursorX + item.width / 2;
      const isActive = item.wordIndex === activeWordIndex;
      const isSpoken = item.wordIndex < activeWordIndex;

      ctx.save();
      ctx.translate(wordCenterX, lineY);

      if (isActive) {
        const scale = style === 'clean-subtitle' ? 1.04 : popOvershoot;
        const liftY = style === 'clean-subtitle' ? 0 : -baseFontPx * 0.06 * popCurve;
        ctx.translate(0, liftY);
        ctx.scale(scale, scale);

        if (style === 'capcut-pop' || style === 'neon-pill') {
          const pillPadX = baseFontPx * 0.24;
          const pillPadY = baseFontPx * 0.16;
          ctx.shadowColor = style === 'neon-pill' ? highlightColor : 'rgba(0,0,0,0.45)';
          ctx.shadowBlur = style === 'neon-pill' ? baseFontPx * 0.38 : baseFontPx * 0.18;
          ctx.fillStyle = highlightColor;
          drawRoundedRectPath(
            ctx,
            -item.width / 2 - pillPadX,
            -baseFontPx * 0.58 - pillPadY * 0.4,
            item.width + pillPadX * 2,
            baseFontPx * 1.14 + pillPadY * 0.8,
            baseFontPx * 0.24
          );
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      // Outline stroke for broadcast legibility over bright flyers
      if (style !== 'clean-subtitle') {
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, baseFontPx * 0.14);
        ctx.strokeStyle = isActive && style === 'capcut-pop' ? 'rgba(0, 0, 0, 0.28)' : 'rgba(0, 0, 0, 0.92)';
        ctx.strokeText(item.text, 0, 0);
      }

      // Drop shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = baseFontPx * 0.18;
      ctx.shadowOffsetY = Math.max(2, baseFontPx * 0.06);

      if (isActive) {
        ctx.fillStyle = style === 'capcut-pop' ? '#0B0B10' : style === 'neon-pill' ? '#FFFFFF' : highlightColor;
      } else {
        ctx.fillStyle = textColor;
        ctx.globalAlpha = isSpoken ? 0.95 : 0.86;
      }

      ctx.fillText(item.text, 0, 0);
      ctx.restore();

      cursorX += item.width + spaceW;
    }
  }

  ctx.restore();
  return true;
}
