import { useState, useCallback, useMemo } from 'react';
import { WORKFLOW_PRESETS } from '../../data/workflowPresets';
import * as Icons from '../icons';
import { fuzzyMatch } from '../../utils/search';

interface WorkflowPresetsProps {
  onSelect: (presetId: string) => void;
}

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'kreathief', label: 'Featured' },
  { id: 'streetwear', label: 'Streetwear' },
  { id: 'social', label: 'Social' },
  { id: 'brand', label: 'Brand' },
  { id: 'product', label: 'Product' },
  { id: 'ai-art', label: 'AI Art' },
  { id: 'music', label: 'Music' },
] as const;

type CategoryId = (typeof CATEGORIES)[number]['id'];

const PRESET_CATEGORIES: Record<string, CategoryId[]> = {
  'drop-day-tee': ['streetwear', 'kreathief'],
  'sticker-bomb': ['streetwear', 'kreathief'],
  'embroidery-forge': ['streetwear', 'kreathief'],
  'flyer-drop': ['streetwear', 'social', 'kreathief'],
  'album-art-engine': ['music', 'kreathief'],
  'brand-in-a-box-full': ['brand', 'kreathief'],
  'thumbnail-magnet': ['social', 'kreathief'],
  'content-multiplier': ['social', 'kreathief'],
  'quote-card-factory': ['social', 'kreathief'],
  'glow-up-transformer': ['social', 'kreathief'],
  'carousel-course': ['social', 'kreathief'],
  'podcast-cover': ['music', 'social', 'kreathief'],
  'story-sequence': ['social', 'kreathief'],
  'trend-jacking': ['social', 'kreathief'],
  'logo-rescue': ['brand', 'kreathief'],
  'product-photo-glowup': ['product', 'kreathief'],
  'launch-packaging': ['product', 'kreathief'],
  'label-factory': ['product', 'kreathief'],
  'mockup-machine': ['product', 'kreathief'],
  'menu-maker': ['product', 'kreathief'],
  'vehicle-wrap': ['product', 'kreathief'],
  'logo-forge-100': ['brand', 'ai-art', 'kreathief'],
  'character-sheet': ['ai-art', 'kreathief'],
  'style-transfer': ['ai-art', 'kreathief'],
  'product-photo-pro': ['product', 'ai-art', 'kreathief'],
  'environment-concept': ['ai-art', 'kreathief'],
  'fashion-lookbook': ['ai-art', 'product', 'kreathief'],
  'texture-vault': ['ai-art', 'kreathief'],
  'social-content-blitz': ['social', 'kreathief'],
  'listing-pro': ['product', 'kreathief'],
};

function getPresetCategories(presetId: string): CategoryId[] {
  return PRESET_CATEGORIES[presetId] || ['kreathief'];
}

export function WorkflowPresets({ onSelect }: WorkflowPresetsProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPresets = useMemo(() => {
    let presets =
      activeCategory === 'all'
        ? WORKFLOW_PRESETS
        : WORKFLOW_PRESETS.filter((p) => getPresetCategories(p.id).includes(activeCategory));

    if (searchQuery.trim()) {
      presets = presets.filter((p) => fuzzyMatch(searchQuery, p.name) || fuzzyMatch(searchQuery, p.description));
    }

    return presets;
  }, [activeCategory, searchQuery]);

  const handleSelect = useCallback(
    (presetId: string) => {
      onSelect(presetId);
    },
    [onSelect]
  );

  return (
    <div className="flex flex-col h-full bg-[#0e0f13]">
      <div className="px-3 pt-3 pb-2.5">
        <div className="relative">
          <Icons.Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search workflows..."
            aria-label="Search workflows"
            className="w-full pl-8 pr-7 py-1.5 text-[12px] bg-[#15171d] border border-white/[0.08] rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear workflow search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              <Icons.X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="relative border-b border-white/[0.06]">
        <div className="flex gap-1 px-3 pb-2.5 overflow-x-auto no-scrollbar pr-6">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-2 py-1 text-[10px] font-medium rounded-md whitespace-nowrap transition-colors shrink-0 ${
                activeCategory === cat.id
                  ? 'bg-white text-zinc-950'
                  : 'bg-white/[0.04] text-zinc-400 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute right-0 top-0 bottom-2 w-6 bg-gradient-to-l from-[#0e0f13] to-transparent" />
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 custom-scrollbar">
        {filteredPresets.map((preset) => {
          const PresetIcon = (Icons as any)[preset.icon] || Icons.Box;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelect(preset.id)}
              className="w-full text-left p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.16] hover:bg-white/[0.05] transition-all group cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.07] flex items-center justify-center shrink-0 text-zinc-300 group-hover:text-white group-hover:bg-white/[0.08] transition-colors">
                  <PresetIcon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11.5px] font-medium text-zinc-100 truncate">{preset.name}</span>
                    <Icons.ChevronRight className="w-3.5 h-3.5 text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                  <div className="text-[10px] text-zinc-500 line-clamp-2 mt-0.5 leading-snug">{preset.description}</div>
                  <div className="flex gap-1 mt-2 flex-wrap">
                    {getPresetCategories(preset.id)
                      .slice(0, 2)
                      .map((cat) => (
                        <span
                          key={cat}
                          className="px-1.5 py-0.5 text-[9px] font-medium bg-white/[0.04] text-zinc-500 rounded capitalize"
                        >
                          {cat === 'kreathief' ? 'Studio' : cat}
                        </span>
                      ))}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
        {filteredPresets.length === 0 && (
          <div className="text-center py-10 px-4">
            <div className="flex justify-center mb-2">
              <Icons.Search className="w-6 h-6 text-zinc-700" />
            </div>
            <div className="text-[11px] font-medium text-zinc-400">No workflows found</div>
            <div className="text-[10px] text-zinc-600 mt-1">Try a different search or filter</div>
          </div>
        )}
      </div>

      <div className="px-3 py-2 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-600">
        <span>
          {filteredPresets.length} template{filteredPresets.length !== 1 ? 's' : ''}
        </span>
        <span>Click to load</span>
      </div>
    </div>
  );
}

export default WorkflowPresets;
