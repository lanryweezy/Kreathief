import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';

type SafeZonePreset = 'whatsapp-9-16' | 'instagram-4-5' | 'print-a4';

const SAFE_ZONE_PRESETS: Record<
  SafeZonePreset,
  { label: string; aspect: string; topPct: number; bottomPct: number; sidePct: number; note: string }
> = {
  'whatsapp-9-16': {
    label: 'WhatsApp Status / Reel (9:16)',
    aspect: 'aspect-[9/16] max-h-[260px]',
    topPct: 12,
    bottomPct: 18,
    sidePct: 7,
    note: 'Keep headlines, dates, and minister names inside the green box so WhatsApp reply bars and Reel buttons never cover them.',
  },
  'instagram-4-5': {
    label: 'Instagram / Church Flyer (4:5)',
    aspect: 'aspect-[4/5] max-h-[240px]',
    topPct: 8,
    bottomPct: 10,
    sidePct: 7,
    note: 'Prevents grid-crop edges on Instagram profile feeds and keeps print margins clean.',
  },
  'print-a4': {
    label: 'A4 Print Bleed (300 DPI)',
    aspect: 'aspect-[210/297] max-h-[250px]',
    topPct: 6,
    bottomPct: 6,
    sidePct: 6,
    note: '3mm trim + inner safe margin so Lagos/Abuja press cutters never slice off phone numbers or venues.',
  },
};

const VIRAL_FREE_TOOLS = [
  {
    slug: 'background-remover',
    badge: 'FREE CUTOUTS',
    title: 'AI Background Remover',
    desc: 'Instant studio cutouts for portraits, products, and church/club flyer subjects with crisp hair & glass edges.',
    cta: 'Remove Background Free',
    studioHref: '/editor?tool=uploads',
  },
  {
    slug: 'church-club-flyer-maker',
    badge: 'NIGERIA #1',
    title: 'Church & Club Flyer Maker',
    desc: 'Start with ready-to-edit Sunday Service, Night of Fire Vigil, or Detty December DJ layouts + 1,300+ 3D cutouts.',
    cta: 'Open Flyer Maker',
    studioHref: '/editor?tool=templates',
  },
  {
    slug: 'app-icon-generator',
    badge: 'IOS + ANDROID',
    title: 'App Icon Generator',
    desc: 'Design crisp 1024px glossy/flat app icons and export all iOS App Store, Play Store, and favicon sizes cleanly.',
    cta: 'Generate App Icon',
    studioHref: '/editor?tool=elements',
  },
  {
    slug: 'safe-zone-checker',
    badge: 'ZERO CROP',
    title: 'Social & Print Safe-Zone Checker',
    desc: 'Preview WhatsApp Status, Instagram Reels, TikTok, and 300 DPI A4 print trim zones before you post or print.',
    cta: 'Check Safe Zones',
    studioHref: '/editor',
  },
];

export const ViralFreeToolsStrip: React.FC = () => {
  const navigate = useNavigate();
  const [preset, setPreset] = useState<SafeZonePreset>('whatsapp-9-16');
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const openInStudio = (targetPath: string) => {
    const currentUser = useStore.getState().user;
    if (!currentUser || currentUser.isGuest) {
      navigate(`/auth?mode=signup&redirect=${encodeURIComponent(targetPath)}`);
      return;
    }
    navigate(targetPath);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewImg(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const activeSpec = SAFE_ZONE_PRESETS[preset];

  return (
    <section data-testid="viral-free-tools-strip" className="mb-16 space-y-8">
      {/* 4 Featured Viral No-Login Entry Cards */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              No-Login Quick Launchers
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              Most Popular Free Tools for Creators & Media Teams
            </h2>
          </div>
          <button
            type="button"
            data-testid="viral-tools-open-studio-cta"
            onClick={() => openInStudio('/editor')}
            className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
            Open in Kreathief Studio
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VIRAL_FREE_TOOLS.map((tool) => (
            <div
              key={tool.slug}
              className="p-5 rounded-2xl bg-surface-dark-2 border border-white/10 hover:border-amber-400/50 transition-all flex flex-col justify-between gap-4"
            >
              <div>
                <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 mb-3">
                  {tool.badge}
                </span>
                <h3 className="text-base font-bold text-white mb-1.5">{tool.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{tool.desc}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                <Link
                  to={`/tools/${tool.slug}`}
                  className="text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
                >
                  Details
                </Link>
                <button
                  type="button"
                  onClick={() => openInStudio(tool.studioHref)}
                  className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-bold transition-colors"
                >
                  Open in Studio
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live No-Login Interactive Safe-Zone Checker */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-surface-dark-2 to-black/60 border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-7 space-y-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
              Instant Browser Preview · Zero Login
            </span>
            <h3 className="text-lg sm:text-xl font-extrabold text-white mt-1">Interactive Safe-Zone & Bleed Checker</h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{activeSpec.note}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(SAFE_ZONE_PRESETS) as SafeZonePreset[]).map((key) => (
              <button
                key={key}
                type="button"
                data-testid={`safe-zone-preset-${key}`}
                onClick={() => setPreset(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  preset === key
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                }`}
              >
                {SAFE_ZONE_PRESETS[key].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer transition-colors">
              Upload Flyer to Check
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => openInStudio('/editor')}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition-colors"
            >
              Fix Layout in Kreathief Studio
            </button>
          </div>
        </div>

        <div className="md:col-span-5 flex justify-center">
          <div
            data-testid="safe-zone-preview-frame"
            className={`relative w-full max-w-[200px] ${activeSpec.aspect} rounded-xl overflow-hidden border border-white/20 bg-gradient-to-br from-purple-950 via-zinc-900 to-amber-950 flex items-center justify-center`}
          >
            {previewImg ? (
              <img src={previewImg} alt="Uploaded flyer preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center px-3">
                <p className="text-[11px] font-black uppercase tracking-wider text-amber-300">SAMPLE FLYER</p>
                <p className="text-[10px] text-zinc-300 mt-1">Drop your poster to verify margins</p>
              </div>
            )}
            {/* Green Safe-Zone Box */}
            <div
              className="absolute border-2 border-dashed border-emerald-400 pointer-events-none flex items-start justify-end p-1"
              style={{
                top: `${activeSpec.topPct}%`,
                bottom: `${activeSpec.bottomPct}%`,
                left: `${activeSpec.sidePct}%`,
                right: `${activeSpec.sidePct}%`,
              }}
            >
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/80 text-[8px] font-black text-zinc-950 uppercase">
                Safe Zone
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ViralFreeToolsStrip;
