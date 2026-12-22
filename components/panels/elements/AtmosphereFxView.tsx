import React, { useState, useMemo } from 'react';
import { CHURCH_ATMOSPHERE_OVERLAY_PACKS } from '../../../constants/churchAtmospherePack';
import { STAGE_ATMOSPHERE_OVERLAY_PACKS } from '../../../constants/stageAtmosphereOverlaysPack';
import { svgToDataUrl } from './ElementsPanelPrimitives';
import type { ImageLayer } from '../../../types';

interface AtmosphereFxViewProps {
  canvasWidth: number;
  canvasHeight: number;
  onAddAtmosphereLayer: (opts: {
    src: string;
    name: string;
    width: number;
    height: number;
    x: number;
    y: number;
    blendMode?: ImageLayer['blendMode'];
    isBackdrop?: boolean;
  }) => void;
}

type AtmosphereSubTab = 'all' | 'church' | 'club' | 'rays-smoke' | 'backdrops';

export const AtmosphereFxView: React.FC<AtmosphereFxViewProps> = React.memo(
  ({ canvasWidth, canvasHeight, onAddAtmosphereLayer }) => {
    const [subTab, setSubTab] = useState<AtmosphereSubTab>('all');

    const items = useMemo(() => {
      const churchItems = (CHURCH_ATMOSPHERE_OVERLAY_PACKS[0]?.items || []).map((item) => ({
        ...item,
        group: 'church' as const,
        isBackdrop: item.id.includes('-bg-') || item.id.includes('backdrop'),
      }));
      const clubItems = (STAGE_ATMOSPHERE_OVERLAY_PACKS[0]?.items || []).map((item) => ({
        ...item,
        group: 'club' as const,
        isBackdrop: item.id.includes('-bg-') || item.id.includes('backdrop'),
      }));
      const all = [...churchItems, ...clubItems];
      if (subTab === 'church') {
        return churchItems;
      }
      if (subTab === 'club') {
        return clubItems;
      }
      if (subTab === 'backdrops') {
        return all.filter((i) => i.isBackdrop);
      }
      if (subTab === 'rays-smoke') {
        return all.filter((i) => !i.isBackdrop);
      }
      return all;
    }, [subTab]);

    const handleInsert = (item: (typeof items)[number]) => {
      const src = svgToDataUrl(item.svgData || '');
      if (item.isBackdrop) {
        onAddAtmosphereLayer({
          src,
          name: item.name,
          width: canvasWidth,
          height: canvasHeight,
          x: 0,
          y: 0,
          blendMode: 'normal',
          isBackdrop: true,
        });
        return;
      }
      const isSmokePlume = item.id.includes('smoke') || item.id.includes('cloud-glory-mist');
      const isHorizontalBar =
        item.id.includes('divider') || item.id.includes('flare-streak') || item.id.includes('info-pill');
      const w = canvasWidth;
      const h = isSmokePlume
        ? Math.round(canvasHeight * 0.5)
        : isHorizontalBar
          ? Math.round(canvasHeight * 0.22)
          : canvasHeight;
      const y = isSmokePlume ? canvasHeight - h : isHorizontalBar ? Math.round((canvasHeight - h) / 2) : 0;
      const shouldScreen =
        !item.id.includes('border') && !item.id.includes('info-pill') && !item.id.includes('divider');
      onAddAtmosphereLayer({
        src,
        name: item.name,
        width: w,
        height: h,
        x: 0,
        y,
        blendMode: shouldScreen ? 'screen' : 'normal',
        isBackdrop: false,
      });
    };

    return (
      <div className="flex flex-col gap-3" data-testid="atmosphere-fx-view">
        <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500/15 via-purple-600/10 to-cyan-500/10 border border-white/10">
          <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
            Church &amp; Club Backdrops, Light Rays &amp; Stage Smoke
          </div>
          <p className="text-[10px] text-gray-300 mt-0.5 leading-relaxed">
            52 scalable vector backdrops, Heavenly Light Rays, Gold Dust, Stage Smoke plumes &amp; RGB club lasers.
            Overlays auto-blend cleanly on click.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          {(
            [
              { id: 'all', label: 'All (52)' },
              { id: 'church', label: 'Church FX (24)' },
              { id: 'club', label: 'Club & Stage (28)' },
              { id: 'rays-smoke', label: 'Rays & Smoke' },
              { id: 'backdrops', label: 'Backdrops' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`atmosphere-subtab-${tab.id}`}
              onClick={() => setSubTab(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 transition-all cursor-pointer ${
                subTab === tab.id
                  ? 'bg-amber-400 text-black'
                  : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {items.map((item) => {
            const previewUrl = svgToDataUrl(item.svgData || '');
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`atmosphere-item-${item.id}`}
                onClick={() => handleInsert(item)}
                className="group flex flex-col rounded-xl bg-surface-dark-3 border border-gray-800 hover:border-amber-400/70 overflow-hidden text-left transition-all hover:scale-[1.02] cursor-pointer"
                title={`Click to apply ${item.name}`}
              >
                <div className="w-full h-24 bg-[#07070b] relative flex items-center justify-center overflow-hidden">
                  <img src={previewUrl} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
                  <span
                    className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[8px] font-black uppercase rounded tracking-wider ${
                      item.isBackdrop
                        ? 'bg-indigo-600/90 text-white'
                        : item.group === 'church'
                          ? 'bg-amber-500/90 text-black'
                          : 'bg-fuchsia-600/90 text-white'
                    }`}
                  >
                    {item.isBackdrop ? 'BACKDROP' : item.group === 'church' ? 'LIGHT FX' : 'STAGE FX'}
                  </span>
                </div>
                <div className="p-2">
                  <span className="block text-[10px] font-bold text-white line-clamp-1 group-hover:text-amber-200">
                    {item.name}
                  </span>
                  <span className="block text-[9px] text-gray-400 mt-0.5">
                    {item.isBackdrop ? 'Full-bleed background' : 'Auto screen-blend overlay'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
);
AtmosphereFxView.displayName = 'AtmosphereFxView';
