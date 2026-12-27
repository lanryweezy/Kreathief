import React, { useEffect, useState } from 'react';
import { Icons } from '../../../constants';
import { useStore } from '../../../store/useStore';
import {
  generateThreeCreativeDirections,
  type CreativeDirectionConcept,
} from '../../../services/aiDirector/creativeDirectionsEngine';
import { streamLayersLayerByLayer } from '../../../services/aiDirector/liveLayerAssembler';
import { generateOnePromptCarouselDeck } from '../../../services/aiDirector/carouselDeckDirector';

interface CreativeDirectionsStudioCardProps {
  promptText: string;
  autoTriggerToken?: number;
}

/**
 * Compact AI Creative Director 2.0 Launcher (Pillar 4: Items 26, 27, 28, 30)
 * Gives users 1-click access to:
 *  - 3 Creative Directions Picker (Swiss Editorial / Bold Streetwear / Luxury Minimal)
 *  - Strict Brand Kit DNA Lock toggle
 *  - Live Layer-by-Layer progressive canvas assembly
 *  - 1-Prompt Multi-Slide Carousel Deck (5-10 slides)
 */
export const CreativeDirectionsStudioCard: React.FC<CreativeDirectionsStudioCardProps> = ({
  promptText,
  autoTriggerToken = 0,
}) => {
  const brandKits = useStore((s) => s.brandKits || []);
  const activeBrandKitId = useStore((s) => s.activeBrandKitId);
  const addToast = useStore((s) => s.addToast);

  const activeBrandKit = brandKits.find((b) => b.id === activeBrandKitId) || brandKits[0] || null;
  const [strictBrandDna, setStrictBrandDna] = useState<boolean>(Boolean(activeBrandKit));
  const [directions, setDirections] = useState<CreativeDirectionConcept[]>([]);
  const [isAssembling, setIsAssembling] = useState<boolean>(false);
  const [assemblyStageText, setAssemblyStageText] = useState<string>('');
  const [carouselSlides, setCarouselSlides] = useState<number>(7);

  const handleGenerateDirections = () => {
    const brief = promptText.trim() || 'MAISON NOIR Autumn Capsule Launch 2027';
    const state = useStore.getState();
    const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
    const concepts = generateThreeCreativeDirections(brief, {
      width: activeBoard?.width || state.canvasSize.width || 1080,
      height: activeBoard?.height || state.canvasSize.height || 1350,
      brandKit: activeBrandKit,
      strictBrandLock: strictBrandDna && Boolean(activeBrandKit),
    });
    setDirections(concepts);
  };

  useEffect(() => {
    if (autoTriggerToken > 0) {
      handleGenerateDirections();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTriggerToken]);

  const handleExpandDirectionLive = async (concept: CreativeDirectionConcept) => {
    const state = useStore.getState();
    const activeBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
    if (!activeBoard || isAssembling) {
      return;
    }
    setIsAssembling(true);
    state.saveToHistory?.();
    await streamLayersLayerByLayer(concept.layers, {
      artboardSize: { width: activeBoard.width, height: activeBoard.height },
      stepDelayMs: 110,
      onStageStatus: (label) => setAssemblyStageText(label),
      onEmitLayers: (visibleLayers) => {
        const cur = useStore.getState();
        cur.setArtboards(
          cur.artboards.map((b) =>
            b.id === activeBoard.id ? { ...b, backgroundColor: concept.palette.bg, layers: visibleLayers } : b
          )
        );
      },
    });
    setIsAssembling(false);
    setAssemblyStageText('');
    addToast?.(`Assembled "${concept.title}" live layer-by-layer ($0).`, 'success');
  };

  const handleBuildCarouselDeck = () => {
    const topic = promptText.trim() || '7 Visual Design Habits That Make Small Brands Look Worth 10x More';
    const deck = generateOnePromptCarouselDeck({
      topic,
      slideCount: carouselSlides,
      format: 'linkedin-4-5',
      brandKit: strictBrandDna ? activeBrandKit : null,
      authorHandle: activeBrandKit?.name ? `@${activeBrandKit.name.replace(/\s+/g, '')}` : '@KREATHIEF',
    });
    const st = useStore.getState();
    st.saveToHistory?.();
    st.setArtboards(deck.artboards);
    st.setActiveArtboardId?.(deck.artboards[0].id);
    addToast?.(`Generated ${deck.slideCount}-slide cohesive carousel deck with locked 72px margins ($0).`, 'success');
  };

  return (
    <div
      data-testid="creative-directions-studio-card"
      className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="generate-3-directions-btn"
            onClick={handleGenerateDirections}
            className="px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[10px] font-bold cursor-pointer flex items-center gap-1"
          >
            <Icons.Sparkles className="w-3 h-3" />
            <span>3 Directions</span>
          </button>
          <button
            type="button"
            data-testid="generate-1prompt-carousel-btn"
            onClick={handleBuildCarouselDeck}
            className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/14 border border-white/15 text-zinc-200 hover:text-white text-[10px] font-semibold cursor-pointer flex items-center gap-1"
          >
            <Icons.Layers className="w-3 h-3" />
            <span>{carouselSlides}-Slide Carousel</span>
          </button>
          <select
            aria-label="Carousel slide count"
            value={carouselSlides}
            onChange={(e) => setCarouselSlides(Number(e.target.value))}
            className="bg-black/50 border border-white/10 rounded-md px-1 py-1 text-[10px] font-mono text-zinc-300 outline-none"
          >
            {[5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n}s
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-1 text-[10px] text-zinc-300 cursor-pointer select-none">
          <input
            type="checkbox"
            data-testid="strict-brand-dna-toggle"
            checked={strictBrandDna}
            disabled={!activeBrandKit}
            onChange={(e) => setStrictBrandDna(e.target.checked)}
            className="w-3 h-3 accent-white rounded"
          />
          <span>Brand DNA Lock</span>
        </label>
      </div>

      {isAssembling && assemblyStageText && (
        <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-200 font-mono">
          Live Assembly: {assemblyStageText}
        </div>
      )}

      {directions.length > 0 && (
        <div data-testid="creative-directions-grid" className="grid grid-cols-3 gap-1.5 pt-1">
          {directions.map((concept) => (
            <button
              key={concept.id}
              type="button"
              data-testid={`creative-direction-${concept.id}`}
              disabled={isAssembling}
              onClick={() => void handleExpandDirectionLive(concept)}
              className="group rounded-lg bg-[#12131A] border border-white/10 hover:border-white/40 p-1.5 text-left transition-all cursor-pointer space-y-1"
            >
              <div className="aspect-[10/13] rounded overflow-hidden bg-black/40">
                <img
                  src={concept.thumbnailSvgDataUri}
                  alt={concept.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              </div>
              <div className="text-[10px] font-bold text-white truncate">{concept.title}</div>
              <div className="text-[8.5px] text-zinc-400 truncate">Click to assemble live</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
