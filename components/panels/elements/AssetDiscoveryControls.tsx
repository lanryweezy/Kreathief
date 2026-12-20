import React from 'react';
import { Icons } from '../../../constants';
import {
  ASSET_DISCOVERY_CHIPS,
  type AssetDiscoveryFilter,
  type DiscoverableAsset,
} from '../../../utils/assetDiscoveryPrefs';

interface RecentAssetsStripProps {
  recentAssets: DiscoverableAsset[];
  onSelect: (asset: DiscoverableAsset) => void;
  onHover: (asset: DiscoverableAsset | null) => void;
}

export const RecentAssetsStrip: React.FC<RecentAssetsStripProps> = React.memo(({ recentAssets, onSelect, onHover }) => {
  if (recentAssets.length === 0) {
    return null;
  }
  return (
    <div className="px-3 pb-2 border-b border-white/[0.06]" data-testid="elements-recent-strip">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Recently Used</span>
        <span className="text-[9px] text-gray-500 font-mono">{recentAssets.length}</span>
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar no-scrollbar">
        {recentAssets.map((asset) => (
          <button
            key={asset.id}
            type="button"
            onClick={() => onSelect(asset)}
            onMouseEnter={() => onHover(asset)}
            onMouseLeave={() => onHover(null)}
            className="w-11 h-11 shrink-0 rounded-lg bg-surface-dark-3 border border-white/10 hover:border-accent/80 p-1.5 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
            title={asset.name}
          >
            <img
              src={asset.thumbSrc || asset.src}
              alt={asset.name}
              className="w-full h-full object-contain"
              loading="lazy"
            />
          </button>
        ))}
      </div>
    </div>
  );
});
RecentAssetsStrip.displayName = 'RecentAssetsStrip';

interface DiscoveryFilterChipsBarProps {
  activeFilter: AssetDiscoveryFilter;
  onChangeFilter: (filter: AssetDiscoveryFilter) => void;
  starredCount: number;
  showStarredOnly: boolean;
  onToggleStarredOnly: () => void;
}

export const DiscoveryFilterChipsBar: React.FC<DiscoveryFilterChipsBarProps> = React.memo(
  ({ activeFilter, onChangeFilter, starredCount, showStarredOnly, onToggleStarredOnly }) => {
    return (
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 min-h-[28px] custom-scrollbar no-scrollbar"
        data-testid="asset-discovery-chips"
      >
        <button
          type="button"
          onClick={onToggleStarredOnly}
          data-testid="asset-starred-filter-btn"
          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
            showStarredOnly
              ? 'bg-amber-400/20 text-amber-300 border-amber-400/60'
              : 'bg-white/[0.04] text-gray-400 hover:text-white border-white/10'
          }`}
          title="View starred favorite assets"
        >
          <Icons.Star className="w-3 h-3" />
          <span>Starred{starredCount > 0 ? ` (${starredCount})` : ''}</span>
        </button>

        {ASSET_DISCOVERY_CHIPS.map((chip) => {
          const isActive = !showStarredOnly && activeFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                if (showStarredOnly) {
                  onToggleStarredOnly();
                }
                onChangeFilter(chip.id);
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                isActive
                  ? 'bg-accent/20 text-accent-light border-accent/60'
                  : 'bg-white/[0.04] text-gray-400 hover:text-white border-white/10'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    );
  }
);
DiscoveryFilterChipsBar.displayName = 'DiscoveryFilterChipsBar';

interface AssetHoverZoomPreviewProps {
  asset: DiscoverableAsset | null;
}

export const AssetHoverZoomPreview: React.FC<AssetHoverZoomPreviewProps> = React.memo(({ asset }) => {
  if (!asset) {
    return null;
  }
  const isSmartFrame = /\b(frame|ring|arch)\b/i.test(`${asset.id} ${asset.name} ${asset.keywords.join(' ')}`);
  return (
    <div
      data-testid="asset-hover-zoom-preview"
      className="fixed bottom-4 left-[352px] z-[90] w-52 rounded-2xl bg-[#111319]/95 backdrop-blur-xl border border-white/15 shadow-2xl p-3 pointer-events-none hidden lg:flex flex-col gap-2 animate-fade-in"
    >
      <div
        className="w-full aspect-square rounded-xl border border-white/10 flex items-center justify-center p-3 overflow-hidden"
        style={{
          backgroundImage:
            'linear-gradient(45deg, #1b1e28 25%, transparent 25%), linear-gradient(-45deg, #1b1e28 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1e28 75%), linear-gradient(-45deg, transparent 75%, #1b1e28 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
          backgroundColor: '#13161f',
        }}
      >
        <img
          src={asset.src || asset.thumbSrc}
          alt={asset.name}
          className="w-full h-full object-contain drop-shadow-xl"
        />
      </div>
      <div className="flex flex-col gap-0.5">
        <div className="text-[11px] font-bold text-white leading-tight line-clamp-2">{asset.name}</div>
        <div className="flex items-center justify-between gap-1 text-[9px] text-gray-400">
          <span className="truncate">{asset.packTitle || 'Studio Library'}</span>
          <span className="px-1.5 py-0.5 rounded bg-white/10 text-white font-bold uppercase shrink-0">
            {asset.assetKind === '3d' ? '3D PNG' : 'SVG'}
          </span>
        </div>
        {isSmartFrame && (
          <div className="text-[9px] font-semibold text-amber-300 mt-0.5">Smart Photo Slot: drop portrait inside</div>
        )}
      </div>
    </div>
  );
});
AssetHoverZoomPreview.displayName = 'AssetHoverZoomPreview';
