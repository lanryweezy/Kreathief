import React, { useState } from 'react';
import type { Artboard } from '../../../types';
import { Icons } from '../../../constants';
import { useStore } from '../../../store/useStore';
import {
  buildConsistencySheetPrompt,
  deleteLockedElement,
  loadLockedElements,
  normalizeElementTag,
  packReferenceMegaSheet,
  upsertLockedElement,
  type LockedElementKind,
  type LockedElementRecord,
} from '../../../services/elementConsistencyService';
import {
  buildContinueEpisodePrompt,
  loadSeriesStyleLocks,
  upsertSeriesStyleLock,
  type SeriesStyleLock,
} from '../../../services/seriesStyleLockAndQc';

interface ElementAndSeriesLockerSectionProps {
  activeArtboard: Artboard | undefined;
  onInsertPrompt?: (prompt: string) => void;
}

const KIND_OPTIONS: ReadonlyArray<{ id: LockedElementKind; label: string }> = [
  { id: 'character', label: 'Character' },
  { id: 'outfit', label: 'Outfit' },
  { id: 'prop', label: 'Prop' },
  { id: 'location', label: 'Location' },
];

export const ElementAndSeriesLockerSection: React.FC<ElementAndSeriesLockerSectionProps> = ({
  activeArtboard,
  onInsertPrompt,
}) => {
  const [tab, setTab] = useState<'elements' | 'series'>('elements');
  const [elements, setElements] = useState<LockedElementRecord[]>(() => loadLockedElements());
  const [tag, setTag] = useState('');
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<LockedElementKind>('character');
  const [notes, setNotes] = useState('');
  const [refUrl, setRefUrl] = useState('');
  const [megaSheetPreview, setMegaSheetPreview] = useState<string | null>(null);
  const [megaManifest, setMegaManifest] = useState<string>('');

  const [seriesList, setSeriesList] = useState<SeriesStyleLock[]>(() => loadSeriesStyleLocks());
  const [seriesName, setSeriesName] = useState('');
  const [lightingPreset, setLightingPreset] = useState('Warm Tungsten Rim');
  const [hexPaletteText, setHexPaletteText] = useState('#070709, #E8C58E, #F4F4F5');
  const [episodeAction, setEpisodeAction] = useState('');
  const [lastContinuedPrompt, setLastContinuedPrompt] = useState('');

  const handleSaveElement = () => {
    const cleanTag = normalizeElementTag(tag || label);
    if (!cleanTag) {
      useStore.getState().addToast?.('Enter a short @tag or label first.', 'info');
      return;
    }
    const next = upsertLockedElement({
      tag: cleanTag,
      label: label.trim() || cleanTag,
      kind,
      referenceUrls: refUrl.trim() ? [refUrl.trim()] : [],
      notes,
    });
    setElements(next);
    setTag('');
    setLabel('');
    setNotes('');
    setRefUrl('');
    useStore.getState().addToast?.(`Locked @${cleanTag} (${kind}) for Agent, Motion & /node.`, 'success');
  };

  const handleCopySheetPrompt = async (el: LockedElementRecord) => {
    const prompt = buildConsistencySheetPrompt(el.kind, el.label, el.notes || '');
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      // Ignore clipboard permission failures
    }
    onInsertPrompt?.(prompt);
    useStore.getState().addToast?.(`Copied 3-panel ${el.kind} sheet prompt for @${el.tag}.`, 'info');
  };

  const handlePackMegaSheet = async () => {
    if (elements.length === 0) {
      return;
    }
    const packed = await packReferenceMegaSheet(elements, 1);
    setMegaSheetPreview(packed.megaSheetDataUrl);
    setMegaManifest(packed.promptAppendix);
    useStore
      .getState()
      .addToast?.(
        packed.megaSheetDataUrl
          ? `Packed ${elements.length} locked @elements into 1 numbered neutral-gray Mega-Sheet.`
          : 'Add reference image URLs to generate a visual Mega-Sheet.',
        packed.megaSheetDataUrl ? 'success' : 'info'
      );
  };

  const handleSaveSeries = () => {
    if (!seriesName.trim()) {
      useStore.getState().addToast?.('Enter a series or client campaign name.', 'info');
      return;
    }
    const hexMoodPalette = hexPaletteText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^#[0-9a-fA-F]{3,8}$/.test(s));
    const activeW = activeArtboard?.width || 1080;
    const activeH = activeArtboard?.height || 1920;
    const ratio = activeW / Math.max(1, activeH);
    const aspectRatio = ratio >= 1.4 ? '16:9' : ratio <= 0.68 ? '9:16' : ratio < 0.9 ? '4:5' : '1:1';
    const next = upsertSeriesStyleLock({
      seriesName: seriesName.trim(),
      castTags: elements.slice(0, 5).map((e) => e.tag),
      hexMoodPalette: hexMoodPalette.length > 0 ? hexMoodPalette : ['#070709', '#F4F4F5'],
      lightingPreset: lightingPreset.trim() || 'Studio Key Light',
      typographyPairing: { display: 'Inter', body: 'Inter' },
      aspectRatio,
      episodeCount: 1,
    });
    setSeriesList(next);
    setSeriesName('');
    useStore.getState().addToast?.('Saved Series Style-Lock preset.', 'success');
  };

  const handleContinueSeries = (lock: SeriesStyleLock) => {
    const { nextEpisodeNumber, prompt } = buildContinueEpisodePrompt(
      lock,
      episodeAction.trim() || 'Continue narrative with matched framing, wardrobe, and pacing.'
    );
    const next = upsertSeriesStyleLock({
      ...lock,
      episodeCount: nextEpisodeNumber,
    });
    setSeriesList(next);
    setLastContinuedPrompt(prompt);
    onInsertPrompt?.(prompt);
    try {
      navigator.clipboard?.writeText(prompt);
    } catch {
      // Ignore clipboard failures
    }
    useStore.getState().addToast?.(`Prepared Episode ${nextEpisodeNumber} continuity prompt (copied).`, 'success');
  };

  return (
    <div
      data-testid="element-series-locker-section"
      className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
          <Icons.Layers className="w-3.5 h-3.5 text-zinc-400" /> Consistency Locker
        </span>
        <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400">
          {tab === 'elements' ? `${elements.length} @tags` : `${seriesList.length} series`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/40 border border-white/[0.08]">
        <button
          type="button"
          data-testid="locker-tab-elements"
          onClick={() => setTab('elements')}
          className={`py-1 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
            tab === 'elements' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
          }`}
        >
          @Elements
        </button>
        <button
          type="button"
          data-testid="locker-tab-series"
          onClick={() => setTab('series')}
          className={`py-1 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
            tab === 'series' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Series Lock
        </button>
      </div>

      {tab === 'elements' ? (
        <div className="space-y-2.5">
          <p className="text-[10px] text-zinc-400 leading-relaxed">
            Lock characters (3-panel neutral-gray turnaround), outfits, props, and 3/4 locations reusable via @tag.
          </p>

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              aria-label="Element tag"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="@amara"
              className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
            />
            <select
              aria-label="Element kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as LockedElementKind)}
              className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1.5 text-[10px] text-zinc-100 focus:outline-none cursor-pointer"
            >
              {KIND_OPTIONS.map((k) => (
                <option key={k.id} value={k.id} className="bg-[#111113] text-white">
                  {k.label}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            aria-label="Element label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g., Amara black blazer)"
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
          />

          <input
            type="text"
            aria-label="Reference image URL"
            value={refUrl}
            onChange={(e) => setRefUrl(e.target.value)}
            placeholder="Optional reference image URL (https://...)"
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
          />

          <div className="flex gap-1.5">
            <button
              type="button"
              data-testid="locker-save-element-btn"
              onClick={handleSaveElement}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[10.5px] font-semibold cursor-pointer transition-colors"
            >
              Lock @Element
            </button>
            {elements.length > 0 && (
              <button
                type="button"
                data-testid="locker-pack-megasheet-btn"
                onClick={handlePackMegaSheet}
                className="py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 text-[10px] font-medium cursor-pointer shrink-0"
              >
                Mega-Sheet
              </button>
            )}
          </div>

          {elements.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-0.5">
              {elements.map((el) => (
                <div
                  key={el.id}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-black/30 border border-white/[0.06]"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-zinc-100 truncate">@{el.tag}</div>
                    <div className="text-[9px] text-zinc-500 truncate">
                      {el.kind} · {el.referenceUrls.length} ref{el.referenceUrls.length === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopySheetPrompt(el)}
                      className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[9px] text-zinc-200 cursor-pointer"
                    >
                      Sheet
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete @${el.tag}`}
                      onClick={() => setElements(deleteLockedElement(el.id))}
                      className="p-0.5 text-zinc-500 hover:text-red-300 cursor-pointer"
                    >
                      <Icons.X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {megaSheetPreview && (
            <div className="p-2 rounded-lg bg-black/50 border border-white/[0.1] space-y-1">
              <img src={megaSheetPreview} alt="Numbered Composite Reference Mega-Sheet" className="w-full rounded" />
              {megaManifest && <p className="text-[9px] text-zinc-400 leading-snug">{megaManifest}</p>}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-[10px] text-zinc-400 leading-relaxed">
            Lock cast @tags, HEX mood palette, lighting preset, and typography to continue episodes/ads seamlessly.
          </p>
          <input
            type="text"
            aria-label="Series Name"
            value={seriesName}
            onChange={(e) => setSeriesName(e.target.value)}
            placeholder="Series name (e.g., Lagos Noir Ads)"
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              aria-label="Lighting Preset"
              value={lightingPreset}
              onChange={(e) => setLightingPreset(e.target.value)}
              placeholder="Lighting preset"
              className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none"
            />
            <input
              type="text"
              aria-label="HEX Mood Palette"
              value={hexPaletteText}
              onChange={(e) => setHexPaletteText(e.target.value)}
              placeholder="#070709, #E8C58E"
              className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 font-mono focus:outline-none"
            />
          </div>
          <button
            type="button"
            data-testid="series-lock-save-btn"
            onClick={handleSaveSeries}
            className="w-full py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[10.5px] font-semibold cursor-pointer transition-colors"
          >
            Save Series Style-Lock
          </button>

          {seriesList.length > 0 && (
            <div className="space-y-1.5">
              <input
                type="text"
                aria-label="Next Episode Action"
                value={episodeAction}
                onChange={(e) => setEpisodeAction(e.target.value)}
                placeholder="Next episode scene direction..."
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none"
              />
              {seriesList.map((lock) => (
                <div
                  key={lock.id}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-black/30 border border-white/[0.06]"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-zinc-100 truncate">{lock.seriesName}</div>
                    <div className="text-[9px] text-zinc-500 truncate">
                      Ep {lock.episodeCount} · {lock.lightingPreset}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="series-continue-btn"
                    onClick={() => handleContinueSeries(lock)}
                    className="px-2 py-1 rounded bg-white/[0.08] hover:bg-white/[0.16] text-[9.5px] font-medium text-zinc-100 cursor-pointer shrink-0"
                  >
                    Continue Ep {lock.episodeCount + 1}
                  </button>
                </div>
              ))}
            </div>
          )}

          {lastContinuedPrompt && (
            <p className="p-2 rounded-lg bg-black/40 border border-white/[0.08] text-[9px] text-zinc-300 leading-relaxed">
              {lastContinuedPrompt}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
