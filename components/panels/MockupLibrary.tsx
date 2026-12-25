import React, { useRef } from 'react';
import { Icons } from '../../constants';
import { MOCKUP_CATEGORIES, MockupPlacement, getMockupById } from '../../services/enhancedMockupsLibrary';

import { PanelHeader } from './PanelHeader';
import { SearchInput } from '../SearchInput';
import { AssetThumbnail } from '../AssetThumbnail';

export interface MockupLibraryProps {
  variant: 'default' | 'full';
  onClose?: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeCategory: string;
  setActiveCategory: (c: string) => void;
  filteredMockups: Array<{
    id: string;
    name: string;
    bg: string;
    category?: string;
    defaultPlacement?: MockupPlacement;
    substrateType?: string;
    surfaceTone?: 'light' | 'dark';
    studioBadge?: string;
  }>;
  previewImage?: string | null;
  isLightInkActive?: boolean;
  activeMockupId: string;
  setActiveMockupId: (id: string) => void;
  recentCount?: number;
  batchMode: boolean;
  toggleBatchMode: () => void;
  selectedMockupIds: string[];
  toggleMockupSelection: (id: string) => void;
  isBatchGenerating: boolean;
  batchProgress: { current: number; total: number; name: string };
  generateBatchMockups: (mode?: 'canvas' | 'download') => void;
  showFavoritesOnly: boolean;
  setShowFavoritesOnly: (v: boolean) => void;
  favoriteMockups: string[];
  toggleFavorite: (id: string) => void;
  suggestedMockups: string[];
  isAnalyzing: boolean;
  suggestMockups: () => void;
  customMockup: string | null;
  handleUploadMockup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDropCustomMockupFile?: (file: File) => void;
  onClearCustomMockup?: () => void;
  onClearBatchSelection?: () => void;
  vecteezyResults: { id: string; preview_url: string; thumbnail_url?: string; title?: string }[];
  isSearchingVecteezy: boolean;
  APP_STORE_PRESETS: Record<string, string[]>;
  generatePreset: (name: string) => void;
  placement: MockupPlacement;
  setPlacement: React.Dispatch<React.SetStateAction<MockupPlacement>>;
  isDetecting: boolean;
  handleAutoDetect: () => void;
  mockups: Array<{
    id: string;
    name: string;
    bg: string;
    category?: string;
    defaultPlacement?: MockupPlacement;
    substrateType?: string;
    surfaceTone?: 'light' | 'dark';
    studioBadge?: string;
  }>;
}

export const MockupLibrary: React.FC<MockupLibraryProps> = ({
  variant,
  onClose,
  searchQuery,
  setSearchQuery,
  activeCategory,
  setActiveCategory,
  filteredMockups,
  previewImage,
  isLightInkActive = false,
  activeMockupId,
  setActiveMockupId,
  recentCount = 0,
  batchMode,
  toggleBatchMode,
  selectedMockupIds,
  toggleMockupSelection,
  isBatchGenerating,
  batchProgress,
  generateBatchMockups,
  showFavoritesOnly,
  setShowFavoritesOnly,
  favoriteMockups,
  toggleFavorite,
  suggestedMockups,
  isAnalyzing,
  suggestMockups,
  customMockup,
  handleUploadMockup,
  onDropCustomMockupFile,
  onClearCustomMockup,
  onClearBatchSelection,
  vecteezyResults,
  APP_STORE_PRESETS,
  generatePreset,
  placement,
  setPlacement,
  isDetecting: _isDetecting,
  handleAutoDetect: _handleAutoDetect,
  mockups,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingProductPhoto, setIsDraggingProductPhoto] = React.useState(false);

  if (variant === 'full') {
    return (
      <div
        data-testid="mockup-library-full"
        className="w-full lg:w-[310px] h-full flex flex-col border-r border-white/[0.08] bg-surface-dark-2 shrink-0 relative"
        onDragOver={(e) => {
          if (!onDropCustomMockupFile) {
            return;
          }
          e.preventDefault();
          if (!isDraggingProductPhoto) {
            setIsDraggingProductPhoto(true);
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) {
            setIsDraggingProductPhoto(false);
          }
        }}
        onDrop={(e) => {
          if (!onDropCustomMockupFile) {
            return;
          }
          e.preventDefault();
          setIsDraggingProductPhoto(false);
          const file = e.dataTransfer?.files?.[0];
          if (file && file.type.startsWith('image/')) {
            onDropCustomMockupFile(file);
          }
        }}
      >
        {isDraggingProductPhoto && (
          <div className="absolute inset-2 z-30 rounded-xl border-2 border-dashed border-emerald-400/75 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center gap-1.5 text-center px-4 pointer-events-none">
            <Icons.Upload className="w-6 h-6 text-emerald-300" />
            <span className="text-xs font-semibold text-white">Drop product photo</span>
            <span className="text-[10px] text-zinc-300">Auto-detects print zone on any blank photo</span>
          </div>
        )}
        {/* Calm compact header */}
        <div className="px-3.5 pt-3.5 pb-2.5 border-b border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Icons.Magic className="w-3.5 h-3.5 text-zinc-200 shrink-0" />
              <h2 className="text-xs font-semibold tracking-tight text-white whitespace-nowrap">Mockups</h2>
              <span className="text-[10px] font-mono text-zinc-400 bg-white/[0.06] px-1.5 py-0.5 rounded shrink-0">
                {filteredMockups.length}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="mockup-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/15 text-zinc-300 hover:text-white border border-white/10 transition-colors"
                title="Upload your own product photo"
                aria-label="Upload custom product photo"
              >
                <Icons.Upload className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="mockup-suggest-btn"
                onClick={suggestMockups}
                disabled={isAnalyzing}
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/15 text-zinc-300 hover:text-white border border-white/10 transition-colors disabled:opacity-40"
                title="Suggest best mockups for your design"
                aria-label="Suggest mockups"
              >
                {isAnalyzing ? (
                  <div className="animate-spin w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <Icons.Magic className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                data-testid="mockup-favorites-btn"
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                className={`p-1.5 rounded-lg border text-[10px] font-semibold transition-colors flex items-center gap-1 ${
                  showFavoritesOnly
                    ? 'bg-red-500/20 border-red-400/50 text-red-300 px-2'
                    : 'bg-white/[0.05] hover:bg-white/15 text-zinc-300 hover:text-white border border-white/10'
                }`}
                title="Show favorites only"
                aria-label="Toggle favorites"
              >
                <Icons.Heart className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-current' : ''}`} />
                {favoriteMockups.length > 0 && (
                  <span data-testid="mockup-favorites-count" className="text-[9.5px] font-mono">
                    {favoriteMockups.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                data-testid="mockup-batch-btn"
                onClick={toggleBatchMode}
                className={`p-1.5 rounded-lg border text-[10px] font-semibold transition-colors flex items-center gap-1 ${
                  batchMode
                    ? 'bg-white text-zinc-950 border-white px-2'
                    : 'bg-white/[0.05] hover:bg-white/15 text-zinc-300 hover:text-white border-white/10'
                }`}
                title="Batch export multiple mockups"
                aria-label="Batch mode"
              >
                <Icons.Layers className="w-3.5 h-3.5" />
                {batchMode && <span>{selectedMockupIds.length}</span>}
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Mockup Studio"
                  className="p-1.5 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition-colors"
                >
                  <Icons.X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              handleUploadMockup(e);
              e.target.value = '';
            }}
            className="hidden"
          />

          <SearchInput
            placeholder="Search hoodies, tees, bottles, phones..."
            value={searchQuery}
            onChange={(val) => setSearchQuery(val)}
            onClear={() => setSearchQuery('')}
            className="py-1.5 text-xs"
          />

          {/* Single-row horizontal scrollable category strip (supports vertical wheel -> horizontal glide) */}
          <div
            data-testid="mockup-category-strip"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 scroll-smooth"
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft += e.deltaY;
              }
            }}
          >
            {(recentCount >= 2
              ? ['All', 'Recent', ...MOCKUP_CATEGORIES.filter((c) => c !== 'All')]
              : MOCKUP_CATEGORIES
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                data-testid={cat === 'Recent' ? 'mockup-cat-recent' : undefined}
                onClick={(e) => {
                  setActiveCategory(cat);
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }}
                className={`px-2.5 py-1 text-[10.5px] font-medium rounded-full whitespace-nowrap transition-colors shrink-0 ${
                  activeCategory === cat
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-white/[0.05] text-zinc-400 hover:bg-white/10 hover:text-zinc-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3">
          {/* Batch mode & Quick Sets drawer (only shown when Batch mode is active) */}
          {batchMode && (
            <div className="p-2.5 bg-white/[0.04] border border-white/15 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-zinc-100">Quick Sets &amp; Batch</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-400">{selectedMockupIds.length} selected</span>
                  {selectedMockupIds.length > 0 && onClearBatchSelection && (
                    <button
                      type="button"
                      data-testid="mockup-batch-clear-btn"
                      onClick={onClearBatchSelection}
                      className="text-[9.5px] text-zinc-400 hover:text-white underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {Object.keys(APP_STORE_PRESETS).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => generatePreset(preset)}
                    className="px-2 py-0.5 bg-black/40 hover:bg-white/10 border border-white/10 hover:border-white/25 rounded-md text-[9.5px] font-medium text-zinc-300 hover:text-white transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              {isBatchGenerating && (
                <div>
                  <div className="flex justify-between text-[9.5px] text-zinc-400 mb-1">
                    <span className="truncate">{batchProgress.name || 'Rendering...'}</span>
                    <span className="font-mono">
                      {batchProgress.current}/{batchProgress.total}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full transition-all duration-300"
                      style={{ width: `${(batchProgress.current / batchProgress.total) * 100 || 0}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="mockup-batch-add-canvas-btn"
                  onClick={() => generateBatchMockups('canvas')}
                  disabled={selectedMockupIds.length === 0 || isBatchGenerating}
                  className="py-1.5 px-2 bg-white/10 hover:bg-white/20 text-white border border-white/15 rounded-lg font-semibold text-[10px] flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Icons.Plus className="w-3 h-3 shrink-0" />
                  <span>Add ({selectedMockupIds.length})</span>
                </button>
                <button
                  type="button"
                  data-testid="mockup-batch-download-btn"
                  onClick={() => generateBatchMockups('download')}
                  disabled={selectedMockupIds.length === 0 || isBatchGenerating}
                  className="py-1.5 px-2 bg-white hover:bg-zinc-200 text-zinc-950 rounded-lg font-semibold text-[10px] flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {isBatchGenerating ? (
                    <div className="animate-spin w-3 h-3 border-2 border-zinc-950 border-t-transparent rounded-full" />
                  ) : (
                    <Icons.Download className="w-3 h-3 shrink-0" />
                  )}
                  <span>{selectedMockupIds.length >= 2 ? 'Download ZIP' : 'Download HD'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Live 2-Column Mockup Wall immediately visible above the fold */}
          <div className="grid grid-cols-2 gap-2" data-testid="mockup-wall-grid">
            {customMockup && (
              <div className="relative aspect-square group">
                {onClearCustomMockup && (
                  <button
                    type="button"
                    aria-label="Remove custom product photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearCustomMockup();
                    }}
                    className="absolute top-1.5 right-1.5 z-20 p-1 bg-black/70 hover:bg-red-500/80 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Remove custom photo"
                  >
                    <Icons.X className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveMockupId('custom')}
                  className={`relative w-full aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                    activeMockupId === 'custom' ? 'border-white' : 'border-transparent hover:border-gray-600'
                  }`}
                >
                  <AssetThumbnail src={customMockup} alt="Custom mockup" className="w-full h-full object-cover" />
                  {previewImage && (
                    <img
                      src={previewImage}
                      alt=""
                      aria-hidden="true"
                      className="absolute pointer-events-none object-contain"
                      style={{
                        top: `${placement.top}%`,
                        left: `${placement.left}%`,
                        width: `${placement.width}%`,
                        opacity: placement.opacity ?? 0.9,
                      }}
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-[#FAFAFA]/90 p-1.5 backdrop-blur-sm">
                    <span className="text-[8px] font-bold text-[#0A0A0C] block truncate">Your Upload</span>
                  </div>
                </button>
              </div>
            )}

            {filteredMockups.map((m) => {
              const isBatchSelected = batchMode && selectedMockupIds.includes(m.id);
              return (
                <div key={m.id} className="relative aspect-square group">
                  {batchMode && (
                    <div
                      aria-hidden="true"
                      className={`absolute top-1.5 left-1.5 z-20 w-4 h-4 rounded flex items-center justify-center border transition-colors pointer-events-none ${
                        isBatchSelected
                          ? 'bg-emerald-400 border-emerald-400 text-zinc-950'
                          : 'bg-black/60 border-white/50 text-transparent'
                      }`}
                    >
                      <Icons.Check className="w-2.5 h-2.5" />
                    </div>
                  )}

                  <button
                    type="button"
                    aria-label={`Favorite ${m.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(m.id);
                    }}
                    className={`absolute top-1.5 right-1.5 z-20 p-1 bg-black/65 hover:bg-red-500/80 rounded-full transition-opacity ${
                      favoriteMockups.includes(m.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <Icons.Heart
                      className={`w-3 h-3 ${favoriteMockups.includes(m.id) ? 'fill-red-500 text-red-500' : 'text-white'}`}
                    />
                  </button>

                  {suggestedMockups.includes(m.id) && !showFavoritesOnly && (
                    <div className="absolute bottom-8 right-1.5 z-20 px-1.5 py-0.5 bg-[#FAFAFA] text-[#0A0A0C] text-[7px] font-black uppercase rounded-sm shadow-lg">
                      Suggested
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid={`mockup-card-${m.id}`}
                    onClick={() => (batchMode ? toggleMockupSelection(m.id) : setActiveMockupId(m.id))}
                    className={`relative w-full aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                      isBatchSelected
                        ? 'border-emerald-400 ring-1 ring-emerald-400/40'
                        : activeMockupId === m.id && !batchMode
                          ? 'border-white'
                          : 'border-transparent hover:border-gray-600'
                    }`}
                  >
                    <AssetThumbnail src={m.bg} alt={m.name} className="w-full h-full object-cover" />
                    {!batchMode && m.studioBadge && (
                      <div className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 bg-black/75 border border-white/15 backdrop-blur-md rounded text-[7px] font-black uppercase tracking-wider text-gray-200 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                        {m.studioBadge}
                      </div>
                    )}
                    {/* Kittl-style Live Mockup Wall: preview active design directly on every card */}
                    {previewImage && m.defaultPlacement && (
                      <img
                        src={previewImage}
                        alt=""
                        aria-hidden="true"
                        className="absolute pointer-events-none object-contain"
                        style={{
                          top: `${m.defaultPlacement.top}%`,
                          left: `${m.defaultPlacement.left}%`,
                          width: `${m.defaultPlacement.width}%`,
                          transform: `rotate(${m.defaultPlacement.rotate || 0}deg)`,
                          opacity: m.defaultPlacement.opacity ?? 0.9,
                          mixBlendMode:
                            m.surfaceTone === 'dark' || isLightInkActive
                              ? 'normal'
                              : m.substrateType === 'fabric' || m.substrateType === 'paper'
                                ? 'multiply'
                                : 'normal',
                          filter:
                            m.surfaceTone === 'light' && isLightInkActive
                              ? 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45))'
                              : undefined,
                        }}
                      />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-black/75 p-1.5 backdrop-blur-sm">
                      <span className="text-[8px] font-bold text-white block truncate">{m.name}</span>
                    </div>
                  </button>
                </div>
              );
            })}

            {filteredMockups.length === 0 && !customMockup && (
              <div className="col-span-2 text-center py-8 text-gray-500 text-xs">
                <Icons.Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                {showFavoritesOnly ? (
                  <>
                    <p>No favorite mockups yet. Hover a mockup and tap the heart to save it.</p>
                    <button onClick={() => setShowFavoritesOnly(false)} className="mt-2 text-white hover:underline">
                      Show all mockups
                    </button>
                  </>
                ) : searchQuery ? (
                  <div className="space-y-2">
                    <p>No mockups found for &quot;{searchQuery}&quot;</p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[10.5px] font-medium transition-colors"
                      >
                        Clear search
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-[10.5px] font-semibold transition-colors"
                      >
                        Upload photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <p>No mockups available in this category. Try another category or upload your own above.</p>
                )}
              </div>
            )}

            {vecteezyResults.length > 0 && (
              <div className="col-span-2 pt-2 border-t border-gray-800 mt-2">
                <h4 className="text-[10px] font-black uppercase tracking-widest text-blue-400 mb-2 flex items-center gap-1">
                  <Icons.Globe className="w-3 h-3" /> Vecteezy Results
                </h4>
              </div>
            )}
            {vecteezyResults.map((v) => (
              <div key={v.id} className="relative aspect-square">
                <button
                  onClick={() => !batchMode && setActiveMockupId(v.id)}
                  className={`w-full aspect-square rounded-lg overflow-hidden border-2 transition-all group ${
                    activeMockupId === v.id ? 'border-blue-400' : 'border-transparent hover:border-blue-500/50'
                  }`}
                >
                  <AssetThumbnail src={v.preview_url} alt={v.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 bg-black/80 p-1.5 backdrop-blur-sm">
                    <span className="text-[8px] font-bold text-white block truncate">{v.title}</span>
                  </div>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <PanelHeader
        tabs={MOCKUP_CATEGORIES.map((cat) => ({
          id: cat,
          label: cat,
        }))}
        activeTabId={activeCategory}
        onTabChange={(id) => setActiveCategory(id)}
      />

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-6">
        <div className="p-3 bg-blue-900/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
          <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400">
            <Icons.Magic className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-blue-200 mb-1">Smart Mockups</h4>
            <p className="text-[10px] text-blue-300/80 leading-relaxed">
              Automatically places your design onto high-quality product photos. Use the controls below to perfect the
              alignment.
            </p>
          </div>
        </div>

        <div className="mb-4">
          <SearchInput
            placeholder="Search mockups (e.g., t-shirt, phone, coffee)..."
            value={searchQuery}
            onChange={(val) => setSearchQuery(val)}
            onClear={() => setSearchQuery('')}
            className="py-2.5 text-xs"
          />
        </div>

        <div className="flex items-center justify-between text-[10px] text-gray-400">
          <span>
            Showing <span className="text-white font-bold">{mockups.length}</span> mockups
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPlacement({ ...placement, skewX: 0, skewY: 0, rotate: 0 })}
              className="px-2 py-1 bg-surface-dark-3 border border-gray-700 rounded hover:border-white/30 transition-colors"
              title="Reset perspective"
            >
              Reset Perspective
            </button>
            <button
              onClick={() => {
                const current = getMockupById(activeMockupId);
                if (current) {
                  setPlacement(current.defaultPlacement);
                }
              }}
              className="px-2 py-1 bg-surface-dark-3 border border-gray-700 rounded hover:border-white/30 transition-colors"
              title="Reset all"
            >
              Reset All
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider">
            {searchQuery ? 'Search Results' : 'Select Mockup'}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {mockups.map((m) => (
              <button
                key={m.id}
                onClick={() => setActiveMockupId(m.id)}
                className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all ${
                  activeMockupId === m.id
                    ? 'border-white ring-2 ring-white/20'
                    : 'border-gray-800 hover:border-gray-600'
                }`}
              >
                <AssetThumbnail src={m.bg} alt={m.name} className="w-full h-full object-cover" />
                {m.studioBadge && (
                  <div className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 bg-black/75 border border-white/15 backdrop-blur-md rounded text-[7px] font-black uppercase tracking-wider text-gray-200 pointer-events-none">
                    {m.studioBadge}
                  </div>
                )}
                {previewImage && m.defaultPlacement && (
                  <img
                    src={previewImage}
                    alt=""
                    aria-hidden="true"
                    className="absolute pointer-events-none object-contain"
                    style={{
                      top: `${m.defaultPlacement.top}%`,
                      left: `${m.defaultPlacement.left}%`,
                      width: `${m.defaultPlacement.width}%`,
                      transform: `rotate(${m.defaultPlacement.rotate || 0}deg)`,
                      opacity: m.defaultPlacement.opacity ?? 0.9,
                      mixBlendMode:
                        m.surfaceTone === 'dark'
                          ? 'normal'
                          : m.substrateType === 'fabric' || m.substrateType === 'paper'
                            ? 'multiply'
                            : 'normal',
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent flex items-end p-2">
                  <span className="text-[10px] font-bold text-white shadow-sm">{m.name}</span>
                </div>
                {m.category && (
                  <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-black/60 backdrop-blur-sm rounded text-[8px] text-gray-300">
                    {m.category}
                  </div>
                )}
              </button>
            ))}
          </div>
          {mockups.length === 0 && (
            <div className="text-center py-8 text-gray-500 text-xs">
              <Icons.Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No mockups found for &quot;{searchQuery}&quot;</p>
              <button onClick={() => setSearchQuery('')} className="mt-2 text-white hover:underline">
                Clear search
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
