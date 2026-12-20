import React from 'react';
import type { SocialSafeZonePreset } from '../../types';

interface SocialSafeZonesOverlayProps {
  preset?: SocialSafeZonePreset;
}

/**
 * Non-exportable Social Media Safe Zone Guides (TikTok, Instagram Reels, YouTube Shorts).
 * Adapted from TIMEFRAME's SocialSafeZones so motion flyers & reels keep headlines and CTAs
 * clear of platform icons, captions, and top status bars.
 */
export const SocialSafeZonesOverlay: React.FC<SocialSafeZonesOverlayProps> = React.memo(({ preset }) => {
  if (!preset || preset === 'none') {
    return null;
  }

  const labelMap: Record<Exclude<SocialSafeZonePreset, 'none'>, string> = {
    tiktok: 'TikTok 9:16 Safe Zone',
    reels: 'Instagram Reels Safe Zone',
    shorts: 'YouTube Shorts Safe Zone',
  };

  return (
    <div
      data-testid="social-safe-zones-overlay"
      className="absolute inset-0 z-[95] pointer-events-none select-none overflow-hidden"
    >
      {/* Top header obstruction zone */}
      <div className="absolute inset-x-0 top-0 h-[11%] bg-rose-500/10 border-b border-dashed border-rose-400/50 flex items-end justify-center pb-1.5">
        <span className="px-2 py-0.5 rounded bg-black/70 text-[10px] font-mono font-bold uppercase tracking-wider text-rose-200">
          {labelMap[preset]}
        </span>
      </div>

      {/* Right-hand engagement icons column */}
      <div
        className="absolute right-0 bottom-[16%] w-[15%] h-[42%] bg-rose-500/10 border-l border-y border-dashed border-rose-400/45 flex flex-col items-center justify-center gap-4"
        aria-hidden="true"
      >
        <div className="w-9 h-9 rounded-full border-2 border-white/35 bg-white/10" />
        <div className="w-7 h-7 rounded-full border border-white/30 bg-white/10" />
        <div className="w-7 h-7 rounded-full border border-white/30 bg-white/10" />
        <div className="w-7 h-7 rounded-full border border-white/30 bg-white/10" />
      </div>

      {/* Bottom caption, handle & audio bar obstruction zone */}
      <div
        className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-rose-500/20 to-rose-500/5 border-t border-dashed border-rose-400/50 p-4 flex flex-col justify-end gap-2"
        aria-hidden="true"
      >
        <div className="h-3 w-[38%] rounded bg-white/25" />
        <div className="h-2.5 w-[64%] rounded bg-white/15" />
        <div className="h-2.5 w-[50%] rounded bg-white/15" />
      </div>

      {/* Inner clean safe-frame dashed outline */}
      <div className="absolute top-[11%] bottom-[22%] left-[5%] right-[16%] border border-dashed border-emerald-400/60 rounded-sm" />
    </div>
  );
});

SocialSafeZonesOverlay.displayName = 'SocialSafeZonesOverlay';
