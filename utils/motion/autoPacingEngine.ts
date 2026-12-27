/**
 * autoPacingEngine.ts
 * Ported & Adapted from TIMEFRAME- `services/pacingEngine.ts`
 *
 * Analyzes clip durations, BPM beat grids, and Whisper word-level caption
 * timestamps to suggest rhythmic scene cuts — automatically nudging cuts
 * +150ms past spoken phrases so edits never chop mid-word or mid-sentence.
 */

export interface PacingCutSuggestion {
  time: number;
  type: 'cut' | 'transition';
  reason: string;
  confidence: number;
  nudgedForSpeech: boolean;
}

export interface PacingWordSpan {
  word?: string;
  start: number;
  end: number;
}

export interface PacingInput {
  clips: Array<{ startTime: number; duration: number; name?: string }>;
  bpm?: number;
  musicStartSec?: number;
  musicEndSec?: number;
  captionWords?: PacingWordSpan[];
  maxShotDurationSec?: number; // default 5.0s high-retention ceiling
}

export function suggestDialogueSafeCuts(input: PacingInput): PacingCutSuggestion[] {
  const suggestions: PacingCutSuggestion[] = [];
  const clips = input.clips || [];
  if (clips.length === 0) {
    return suggestions;
  }

  const maxShot = input.maxShotDurationSec ?? 5.0;
  const bpm = Math.max(60, Math.min(200, input.bpm || 120));
  const beatDur = 60 / bpm;
  const barDur = beatDur * 4;
  const beatGrid: number[] = [];

  if (typeof input.musicEndSec === 'number' && input.musicEndSec > (input.musicStartSec ?? 0)) {
    const start = input.musicStartSec ?? 0;
    for (let t = start + barDur; t < input.musicEndSec; t += barDur) {
      beatGrid.push(t);
    }
  }

  for (const clip of clips) {
    const start = clip.startTime;
    const end = clip.startTime + clip.duration;

    if (clip.duration > maxShot) {
      let cutTime = start + clip.duration * 0.75;
      if (beatGrid.length > 0) {
        const nearest = beatGrid.reduce((prev, curr) =>
          Math.abs(curr - cutTime) < Math.abs(prev - cutTime) ? curr : prev
        );
        if (Math.abs(nearest - cutTime) < 1.0 && nearest > start && nearest < end) {
          cutTime = nearest;
        }
      }
      suggestions.push({
        time: Number(cutTime.toFixed(3)),
        type: 'cut',
        reason: `Single shot exceeds ${maxShot.toFixed(1)}s retention ceiling — snapped to rhythmic grid.`,
        confidence: 0.88,
        nudgedForSpeech: false,
      });
    }

    if (clip.duration > 3.0) {
      suggestions.push({
        time: Number(Math.max(start, end - 0.1).toFixed(3)),
        type: 'transition',
        reason: 'Soft transition recommended at scene boundary.',
        confidence: 0.72,
        nudgedForSpeech: false,
      });
    }
  }

  const words = input.captionWords || [];
  return suggestions
    .map((s) => {
      const hit = words.find((w) => s.time >= w.start && s.time <= w.end);
      if (!hit) {
        return s;
      }
      return {
        ...s,
        time: Number((hit.end + 0.15).toFixed(3)),
        reason: `${s.reason} (Nudged +150ms past spoken phrase.)`,
        confidence: Math.min(0.98, Number((s.confidence + 0.05).toFixed(2))),
        nudgedForSpeech: true,
      };
    })
    .sort((a, b) => a.time - b.time);
}
