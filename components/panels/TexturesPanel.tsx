import React, { useState, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { PanelHeader } from './PanelHeader';
import { useStore } from '../../store/useStore';
import {
  ALL_TEXTURE_DEFINITIONS,
  TEXTURE_STUDIO_CATEGORIES,
  TextureStudioCategory,
  TextureDefinition,
  createTextureOverlayConfig,
  normalizeTextureCategory,
} from '../../services/textureOverlayEngine';
import { TextLayer } from '../../types';

export const TexturesPanel: React.FC = () => {
  // ⚡ Bolt Optimization: Consolidate multiple useStore hooks into a single useShallow call
  // Reduces store subscriptions from 5 to 1, minimizing CPU overhead during state updates
  const { artboards, activeArtboardId, updateArtboard, selectedLayerIds, updateLayer, addImageLayer, addToast } =
    useStore(
      useShallow((state) => ({
        artboards: state.artboards,
        activeArtboardId: state.activeArtboardId,
        updateArtboard: state.updateArtboard,
        selectedLayerIds: state.selectedLayerIds,
        updateLayer: state.updateLayer,
        addImageLayer: state.addImageLayer,
        addToast: state.addToast,
      }))
    );

  const activeArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];

  // ⚡ Bolt Optimization: Replace O(N*M) array.find(includes) with O(N) Set lookup
  const selectedLayer = useMemo(() => {
    if (!activeArtboard || !selectedLayerIds || selectedLayerIds.length === 0) {
      return undefined;
    }
    const selectedSet = new Set(selectedLayerIds);
    for (let i = 0; i < activeArtboard.layers.length; i++) {
      if (selectedSet.has(activeArtboard.layers[i].id)) {
        return activeArtboard.layers[i];
      }
    }
    return undefined;
  }, [activeArtboard, selectedLayerIds]);

  const [target, setTarget] = useState<'new-layer' | 'artboard' | 'layer'>('new-layer');
  const [activeCategory, setActiveCategory] = useState<TextureStudioCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTextureId, setSelectedTextureId] = useState<string | null>(activeArtboard?.textureOverlay?.id || null);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ALL_TEXTURE_DEFINITIONS.length };
    for (const def of ALL_TEXTURE_DEFINITIONS) {
      const cat = normalizeTextureCategory(def.category);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredTextures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_TEXTURE_DEFINITIONS.filter((def) => {
      const cat = normalizeTextureCategory(def.category);
      const matchesCat = activeCategory === 'all' || cat === activeCategory;
      const matchesQuery =
        !q || def.name.toLowerCase().includes(q) || def.description.toLowerCase().includes(q) || cat.includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activeCategory, searchQuery]);
  const [opacity, setOpacity] = useState<number>(activeArtboard?.textureOverlay?.opacity ?? 0.35);
  const [blendMode, setBlendMode] = useState<
    'overlay' | 'multiply' | 'screen' | 'soft-light' | 'hard-light' | 'normal'
  >(activeArtboard?.textureOverlay?.blendMode ?? 'multiply');
  const [scale, setScale] = useState<number>(activeArtboard?.textureOverlay?.scale ?? 1);
  const [invert, setInvert] = useState<boolean>(activeArtboard?.textureOverlay?.invert ?? false);

  const handleApplyTexture = (def: TextureDefinition) => {
    setSelectedTextureId(def.id);
    const newOpacity = def.defaultOpacity;
    const newBlend = def.defaultBlendMode;
    setOpacity(newOpacity);
    setBlendMode(newBlend);

    const config = createTextureOverlayConfig(def.id, {
      opacity: newOpacity,
      blendMode: newBlend,
      scale,
      invert,
    });

    if (!config) {
      return;
    }

    if (target === 'new-layer' && activeArtboard) {
      const w = activeArtboard.width || 1080;
      const h = activeArtboard.height || 1080;
      const normalizedCat = normalizeTextureCategory(def.category);
      const isFullBleed = normalizedCat === 'light-leak' || normalizedCat === 'gradient' || normalizedCat === 'liquid';
      const tileSize = Math.round(240 * (scale || 1));
      const renderedSvg = isFullBleed
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${config.svgDataUri}" width="${w}" height="${h}" preserveAspectRatio="none" /></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><pattern id="tex" width="${tileSize}" height="${tileSize}" patternUnits="userSpaceOnUse"><image href="${config.svgDataUri}" width="${tileSize}" height="${tileSize}" /></pattern></defs><rect width="${w}" height="${h}" fill="url(#tex)" /></svg>`;
      const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderedSvg)}`;
      addImageLayer(dataUri, `Texture: ${def.name}`, 0, 0, w, h);
      const latest = useStore.getState().selectedLayerIds?.[0];
      if (latest) {
        updateLayer(latest, {
          opacity: newOpacity,
          blendMode: newBlend as any,
          filters: invert ? ({ invert: 100 } as any) : undefined,
        });
      }
      addToast?.(`Added "${def.name}" as a single layer`, 'success');
    } else if (target === 'artboard' && activeArtboard) {
      updateArtboard(activeArtboard.id, {
        textureOverlay: config,
      });
    } else if (target === 'layer' && selectedLayer) {
      if (selectedLayer.type === 'text') {
        updateLayer(selectedLayer.id, {
          textTextureUrl: config.svgDataUri,
        } as Partial<TextLayer>);
      } else {
        updateLayer(selectedLayer.id, {
          color: `url(${config.svgDataUri})`,
        });
      }
    }
  };

  const handleUpdateControls = (updates: {
    opacity?: number;
    blendMode?: 'overlay' | 'multiply' | 'screen' | 'soft-light' | 'hard-light' | 'normal';
    scale?: number;
    invert?: boolean;
  }) => {
    if (updates.opacity !== undefined) {
      setOpacity(updates.opacity);
    }
    if (updates.blendMode !== undefined) {
      setBlendMode(updates.blendMode);
    }
    if (updates.scale !== undefined) {
      setScale(updates.scale);
    }
    if (updates.invert !== undefined) {
      setInvert(updates.invert);
    }

    if (selectedTextureId && activeArtboard && target === 'artboard') {
      const config = createTextureOverlayConfig(selectedTextureId, {
        opacity: updates.opacity ?? opacity,
        blendMode: updates.blendMode ?? blendMode,
        scale: updates.scale ?? scale,
        invert: updates.invert ?? invert,
      });
      if (config) {
        updateArtboard(activeArtboard.id, { textureOverlay: config });
      }
    }
  };

  const handleRemoveTexture = () => {
    setSelectedTextureId(null);
    if (target === 'artboard' && activeArtboard) {
      updateArtboard(activeArtboard.id, { textureOverlay: undefined });
    } else if (target === 'layer' && selectedLayer) {
      if (selectedLayer.type === 'text') {
        updateLayer(selectedLayer.id, {
          textTextureUrl: undefined,
        } as Partial<TextLayer>);
      }
    }
  };

  const isAppliedToArtboard = !!activeArtboard?.textureOverlay;

  return (
    <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader
        title="Vector Textures"
        action={
          <span className="px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-[8px] font-black text-purple-400 uppercase tracking-widest">
            SVG
          </span>
        }
      />

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar space-y-5">
        {/* Target Switcher */}
        <div className="space-y-1.5">
          <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">
            Apply Texture To
          </label>
          <div className="grid grid-cols-3 gap-1 bg-white/5 p-1 rounded-xl">
            <button
              type="button"
              data-testid="texture-target-new-layer"
              onClick={() => setTarget('new-layer')}
              className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold transition-all ${
                target === 'new-layer' ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              Single Layer
            </button>
            <button
              type="button"
              data-testid="texture-target-artboard"
              onClick={() => setTarget('artboard')}
              className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold transition-all ${
                target === 'artboard' ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              Full Overlay
            </button>
            <button
              type="button"
              data-testid="texture-target-layer"
              onClick={() => setTarget('layer')}
              className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold transition-all ${
                target === 'layer' ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              Clip Layer
            </button>
          </div>
          {target === 'layer' && !selectedLayer && (
            <p className="text-[9px] text-amber-400/80 bg-amber-500/10 px-2 py-1 rounded-lg border border-amber-500/20">
              Select a text or shape layer on the canvas to clip texture into it.
            </p>
          )}
        </div>

        {/* Adjustments (Visible when texture is active or selected) */}
        {(selectedTextureId || isAppliedToArtboard) && target === 'artboard' && (
          <div className="space-y-3 bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-purple-400 uppercase tracking-wider">
                Overlay Adjustments
              </span>
              <button
                type="button"
                onClick={handleRemoveTexture}
                className="text-[9px] font-bold text-red-400 hover:text-red-300 underline"
              >
                Clear Texture
              </button>
            </div>

            {/* Blend Mode */}
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-gray-400 uppercase">Blend Mode</label>
              <div className="grid grid-cols-3 gap-1">
                {(['multiply', 'overlay', 'screen', 'soft-light', 'hard-light', 'normal'] as const).map((bm) => (
                  <button
                    key={bm}
                    type="button"
                    data-testid={`blendmode-${bm}`}
                    onClick={() => handleUpdateControls({ blendMode: bm })}
                    className={`py-1 px-1.5 text-[8px] font-bold uppercase rounded border transition-all truncate ${
                      blendMode === bm
                        ? 'bg-purple-600 text-white border-purple-400'
                        : 'bg-black/30 border-white/5 text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {bm}
                  </button>
                ))}
              </div>
            </div>

            {/* Opacity Slider */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[9px] font-bold">
                <span className="text-gray-400 uppercase">Opacity</span>
                <span className="text-white font-mono">{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                aria-label="Texture Opacity"
                min="0.05"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(e) => handleUpdateControls({ opacity: parseFloat(e.target.value) })}
                className="w-full accent-purple-500"
              />
            </div>

            {/* Invert Polarity */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[9px] font-bold text-gray-400 uppercase">Invert Color (Dark/Light)</span>
              <input
                type="checkbox"
                checked={invert}
                onChange={(e) => handleUpdateControls({ invert: e.target.checked })}
                className="rounded accent-purple-500"
              />
            </div>
          </div>
        )}

        {/* Search & Category Pills */}
        <div className="space-y-2.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search paper, grain, light leak, liquid..."
            className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
          />

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 min-h-[30px] custom-scrollbar no-scrollbar">
            {TEXTURE_STUDIO_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`texture-cat-${cat.id}`}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1 ${
                  activeCategory === cat.id
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                }`}
              >
                <span>{cat.label}</span>
                <span className="text-[8px] opacity-70 font-mono">{categoryCounts[cat.id] || 0}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Textures Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">
              {filteredTextures.length} Vector Textures
            </label>
            <span className="text-[9px] font-mono text-purple-400">100% SVG Vector</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {filteredTextures.map((texture) => {
              const isSelected = selectedTextureId === texture.id;
              const dataUri = texture.generateSvgUri();
              const normCat = normalizeTextureCategory(texture.category);
              const isFullCoverSwatch =
                normCat === 'gradient' || normCat === 'light-leak' || normCat === 'liquid' || normCat === 'smudge';

              return (
                <button
                  key={texture.id}
                  data-testid={`texture-card-${texture.id}`}
                  onClick={() => handleApplyTexture(texture)}
                  className={`group relative flex flex-col p-2 rounded-xl border text-left transition-all duration-200 ${
                    isSelected
                      ? 'bg-purple-600/20 border-purple-500 ring-2 ring-purple-500/30'
                      : 'bg-black/30 border-white/10 hover:border-purple-500/40 hover:bg-white/5'
                  }`}
                >
                  {/* Visual SVG Pattern Swatch */}
                  <div
                    className="w-full h-14 rounded-lg mb-1.5 overflow-hidden border border-white/10 shadow-inner bg-slate-900 transition-transform group-hover:scale-[1.02]"
                    style={{
                      backgroundImage: `url("${dataUri}")`,
                      backgroundRepeat: isFullCoverSwatch ? 'no-repeat' : 'repeat',
                      backgroundSize: isFullCoverSwatch ? 'cover' : '56px',
                      backgroundPosition: 'center',
                    }}
                  />

                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-black text-white flex items-center gap-1.5 truncate">
                      <span className="px-1 py-0.5 rounded bg-white/10 text-[7px] font-mono text-purple-300 shrink-0">
                        {texture.icon}
                      </span>
                      <span className="truncate">{texture.name}</span>
                    </span>
                  </div>

                  <p className="text-[8px] text-gray-400 mt-0.5 line-clamp-1 leading-tight">{texture.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
