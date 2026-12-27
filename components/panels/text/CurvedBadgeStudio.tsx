import React, { useMemo, useState } from 'react';
import { Icons } from '../../../constants';
import { useStore } from '../../../store/useStore';
import {
  BADGE_FRAME_STYLES,
  BADGE_PRESETS,
  renderBadgeToSvgString,
  type BadgeConfig,
  type BadgeFrameStyle,
} from '../../../services/badgePathGenerator';

interface CurvedBadgeStudioProps {
  onAddEditableBadge: (badge: BadgeConfig) => void;
  onAddVectorStamp: (badge: BadgeConfig) => void;
}

/**
 * Interactive Curved Badges, Seals & Stamps Studio
 * Renders true concentric SVG <textPath> seals live as you customize copy,
 * frame geometry, transparent rubber-stamp mode, and Brand Kit colors.
 */
export const CurvedBadgeStudio: React.FC<CurvedBadgeStudioProps> = ({ onAddEditableBadge, onAddVectorStamp }) => {
  const brandKits = useStore((s) => s.brandKits || []);
  const activeBrandKitId = useStore((s) => s.activeBrandKitId);
  const activeBrandKit = brandKits.find((b) => b.id === activeBrandKitId) || brandKits[0] || null;

  const [activePresetId, setActivePresetId] = useState<string>(BADGE_PRESETS[0]!.id);
  const [draft, setDraft] = useState<BadgeConfig>(() => ({ ...BADGE_PRESETS[0]! }));

  const selectPreset = (preset: BadgeConfig) => {
    setActivePresetId(preset.id);
    setDraft({ ...preset });
  };

  const handleSyncBrandKit = () => {
    if (!activeBrandKit) {
      return;
    }
    const colors = (activeBrandKit.colors || []).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c));
    const fonts = Array.isArray(activeBrandKit.fonts) ? activeBrandKit.fonts : [];
    setDraft((prev) => ({
      ...prev,
      secondaryColor: colors[0] || prev.secondaryColor,
      primaryColor: colors[1] || '#FAFAFA',
      accentColor: colors[2] || colors[1] || prev.accentColor,
      fontFamily: fonts[0] || prev.fontFamily,
      centerText: activeBrandKit.name ? activeBrandKit.name.toUpperCase().slice(0, 16) : prev.centerText,
    }));
  };

  const livePreviewMarkup = useMemo(() => renderBadgeToSvgString(draft, 'live'), [draft]);

  const presetThumbMarkups = useMemo(
    () => Object.fromEntries(BADGE_PRESETS.map((p) => [p.id, renderBadgeToSvgString(p, `thumb_${p.id}`)])),
    []
  );

  return (
    <div className="space-y-4 pb-16" data-testid="curved-badge-studio">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Icons.Award className="w-3.5 h-3.5 text-zinc-200" />
          <label className="text-micro font-black text-white uppercase tracking-widest">
            Curved Seals &amp; Stamps
          </label>
        </div>
        <span className="text-[10px] font-mono text-zinc-400">{BADGE_PRESETS.length} Archetypes</span>
      </div>

      {/* Live True-Curved SVG Preview Stage (with checkerboard for transparent stamps) */}
      <div
        data-testid="badge-live-preview-stage"
        className="relative rounded-2xl border border-white/15 p-4 flex items-center justify-center overflow-hidden"
        style={{
          backgroundColor: '#121218',
          backgroundImage:
            'linear-gradient(45deg, rgba(255,255,255,0.04) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.04) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.04) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.04) 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        }}
      >
        <div
          data-testid="badge-live-preview-img"
          aria-label={draft.name}
          className="w-44 h-44 [&>svg]:w-full [&>svg]:h-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)] select-none"
          dangerouslySetInnerHTML={{ __html: livePreviewMarkup }}
        />
        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/70 border border-white/15 text-[9px] font-mono uppercase tracking-wider text-zinc-300">
          {draft.transparentFill ? 'Transparent Stamp' : 'Solid Seal'}
        </span>
      </div>

      {/* Primary Insert Actions */}
      <div className="grid grid-cols-5 gap-1.5">
        <button
          type="button"
          data-testid="add-editable-badge-btn"
          onClick={() => onAddEditableBadge(draft)}
          className="col-span-3 py-2.5 px-3 rounded-xl bg-white hover:bg-zinc-200 text-black text-[11px] font-black uppercase tracking-wide transition-all flex items-center justify-center gap-1.5 shadow-sm"
        >
          <Icons.Plus className="w-3.5 h-3.5" />
          <span>Add Editable Seal</span>
        </button>
        <button
          type="button"
          data-testid="add-vector-stamp-btn"
          onClick={() => onAddVectorStamp(draft)}
          title="Stamp as a single crisp SVG graphic ready for 450GSM mockups"
          className="col-span-2 py-2.5 px-2 rounded-xl bg-white/[0.07] hover:bg-white/15 border border-white/15 text-zinc-100 text-[10px] font-bold uppercase tracking-wide transition-all"
        >
          1-Layer SVG
        </button>
      </div>

      {/* Live Custom Copy Controls */}
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Live Seal Copy</span>
          {activeBrandKit && (
            <button
              type="button"
              data-testid="badge-sync-brand-btn"
              onClick={handleSyncBrandKit}
              className="px-2 py-0.5 rounded-md bg-white/[0.08] hover:bg-white/15 border border-white/15 text-[10px] font-bold text-zinc-200 transition-colors"
            >
              Sync Brand Kit
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <input
            type="text"
            data-testid="badge-input-top"
            value={draft.topText}
            onChange={(e) => setDraft((p) => ({ ...p, topText: e.target.value }))}
            placeholder="Top curved arc text"
            aria-label="Top arc text"
            className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 focus:border-white/30 text-xs text-white placeholder-zinc-500 outline-none"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              data-testid="badge-input-center"
              value={draft.centerText}
              onChange={(e) => setDraft((p) => ({ ...p, centerText: e.target.value }))}
              placeholder="Center wordmark"
              aria-label="Center wordmark"
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 focus:border-white/30 text-xs text-white font-semibold placeholder-zinc-500 outline-none"
            />
            <input
              type="text"
              data-testid="badge-input-subtitle"
              value={draft.subtitleText || ''}
              onChange={(e) => setDraft((p) => ({ ...p, subtitleText: e.target.value }))}
              placeholder="Sub tag (optional)"
              aria-label="Subtitle text"
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 focus:border-white/30 text-xs text-white placeholder-zinc-500 outline-none"
            />
          </div>
          <input
            type="text"
            data-testid="badge-input-bottom"
            value={draft.bottomText}
            onChange={(e) => setDraft((p) => ({ ...p, bottomText: e.target.value }))}
            placeholder="Bottom curved arc text"
            aria-label="Bottom arc text"
            className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 focus:border-white/30 text-xs text-white placeholder-zinc-500 outline-none"
          />
        </div>

        {/* Frame Geometry Selector */}
        <div className="pt-1 space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Outer Geometry</span>
          <div className="flex flex-wrap gap-1">
            {BADGE_FRAME_STYLES.map((frame) => {
              const active = draft.frameStyle === frame.id;
              return (
                <button
                  key={frame.id}
                  type="button"
                  data-testid={`badge-frame-${frame.id}`}
                  onClick={() => setDraft((p) => ({ ...p, frameStyle: frame.id as BadgeFrameStyle }))}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                    active
                      ? 'bg-white text-black border-white'
                      : 'bg-black/40 text-zinc-400 border-white/10 hover:text-white'
                  }`}
                >
                  {frame.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Stamp Mode + Color Swatches */}
        <div className="pt-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-[10px] text-zinc-400 cursor-pointer">
              <input
                type="color"
                aria-label="Seal ink color"
                value={draft.primaryColor}
                onChange={(e) => setDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
              />
              <span>Ink</span>
            </label>
            {!draft.transparentFill && (
              <label className="flex items-center gap-1 text-[10px] text-zinc-400 cursor-pointer">
                <input
                  type="color"
                  aria-label="Seal fill color"
                  value={draft.secondaryColor}
                  onChange={(e) => setDraft((p) => ({ ...p, secondaryColor: e.target.value }))}
                  className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                />
                <span>Fill</span>
              </label>
            )}
            <label className="flex items-center gap-1 text-[10px] text-zinc-400 cursor-pointer">
              <input
                type="color"
                aria-label="Seal accent color"
                value={draft.accentColor}
                onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
              />
              <span>Accent</span>
            </label>
          </div>

          <button
            type="button"
            data-testid="badge-transparent-toggle"
            onClick={() => setDraft((p) => ({ ...p, transparentFill: !p.transparentFill }))}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
              draft.transparentFill
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                : 'bg-black/40 text-zinc-400 border-white/10 hover:text-white'
            }`}
          >
            {draft.transparentFill ? 'Transparent: ON' : 'Transparent: OFF'}
          </button>
        </div>
      </div>

      {/* Visual Archetype Gallery (Real Curved SVG Thumbnails — 2 Columns) */}
      <div className="space-y-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
          Studio Seal Archetypes
        </span>
        <div className="grid grid-cols-2 gap-2">
          {BADGE_PRESETS.map((badge) => {
            const selected = activePresetId === badge.id;
            return (
              <button
                key={badge.id}
                type="button"
                data-testid={`badge-card-${badge.id}`}
                onClick={() => selectPreset(badge)}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col items-center gap-2 group ${
                  selected
                    ? 'bg-white/[0.09] border-white/40 shadow-lg'
                    : 'bg-surface-dark-3 border-white/10 hover:border-white/25'
                }`}
              >
                <div
                  className="w-24 h-24 rounded-lg bg-black/35 border border-white/[0.06] flex items-center justify-center p-1.5 [&>svg]:w-full [&>svg]:h-full group-hover:scale-105 transition-transform"
                  dangerouslySetInnerHTML={{ __html: presetThumbMarkups[badge.id]! }}
                />
                <div className="w-full text-center">
                  <div className="text-[11px] font-bold text-white truncate">{badge.name}</div>
                  <div className="text-[9px] font-mono uppercase text-zinc-400 truncate">
                    {badge.category} · {badge.fontFamily}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
