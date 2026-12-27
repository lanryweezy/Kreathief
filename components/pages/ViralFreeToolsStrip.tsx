import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { MARKETING_CARD_CLASS, MARKETING_PRIMARY_CTA_CLASS } from '../layout/MarketingShell';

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
    note: 'Keep headlines, dates, and minister names inside the safe box so WhatsApp reply bars and Reel buttons never cover them.',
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
    note: '3mm trim plus inner safe margin so press cutters never slice off phone numbers, dates, or venues.',
  },
};

const VIRAL_FREE_TOOLS = [
  {
    slug: 'background-remover',
    badge: 'FREE CUTOUTS',
    title: 'AI Background Remover',
    desc: 'Instant studio cutouts for portraits, products, and flyer subjects with crisp hair and glass edges.',
    cta: 'Remove Background Free',
    studioHref: '/editor?tool=uploads',
  },
  {
    slug: 'church-club-flyer-maker',
    badge: 'TOP FLYER TOOL',
    title: 'Church & Club Flyer Maker',
    desc: 'Start with ready-to-edit event, Sunday Service, and concert layouts paired with 3,300+ studio cutouts.',
    cta: 'Open Flyer Maker',
    studioHref: '/editor?tool=templates',
  },
  {
    slug: 'app-icon-generator',
    badge: 'IOS + ANDROID',
    title: 'App Icon Generator',
    desc: 'Design crisp 1024px glossy or flat app icons and export all iOS App Store, Play Store, and favicon sizes cleanly.',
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
    <section data-testid="viral-free-tools-strip" className="mb-20 space-y-8">
      {/* 4 Featured Viral No-Login Entry Cards */}
      <div>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              No-Login Quick Launchers
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
              Most Popular Free Tools for Creators &amp; Media Teams
            </h2>
          </div>
          <button
            type="button"
            data-testid="viral-tools-open-studio-cta"
            onClick={() => openInStudio('/editor')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black text-xs font-black uppercase tracking-wide shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_14px_rgba(255,255,255,0.12)] hover:scale-[1.03] transition-all"
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
            <span>Open in Kreathief Studio</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {VIRAL_FREE_TOOLS.map((tool) => (
            <div
              key={tool.slug}
              className={`${MARKETING_CARD_CLASS} p-6 hover:-translate-y-1 flex flex-col justify-between gap-5`}
            >
              <div>
                <span className="inline-block text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-white/[0.08] text-zinc-200 border border-white/15 mb-4">
                  {tool.badge}
                </span>
                <h3 className="text-lg font-bold tracking-tight text-white mb-2">{tool.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{tool.desc}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-4 border-t border-white/10">
                <Link
                  to={`/tools/${tool.slug}`}
                  className="text-xs font-bold text-zinc-400 hover:text-white transition-colors"
                >
                  Details
                </Link>
                <button
                  type="button"
                  onClick={() => openInStudio(tool.studioHref)}
                  className="px-3.5 py-1.5 rounded-full bg-white text-black hover:bg-zinc-200 text-[11px] font-black transition-colors"
                >
                  Open in Studio
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live No-Login Interactive Safe-Zone Checker */}
      <div className="p-7 sm:p-9 rounded-[28px] bg-gradient-to-b from-[#14141f] to-[#0b0b12] border border-white/15 shadow-[0_30px_90px_rgba(0,0,0,0.6)] grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-7 space-y-5">
          <div>
            <span className="inline-flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Instant Browser Preview · Zero Login
            </span>
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-2">
              Interactive Safe-Zone &amp; Bleed Checker
            </h3>
            <p className="text-sm text-zinc-400 mt-2 leading-relaxed">{activeSpec.note}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(SAFE_ZONE_PRESETS) as SafeZonePreset[]).map((key) => (
              <button
                key={key}
                type="button"
                data-testid={`safe-zone-preset-${key}`}
                onClick={() => setPreset(key)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all ${
                  preset === key
                    ? 'bg-white text-black border-white shadow-md'
                    : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white hover:border-white/25'
                }`}
              >
                {SAFE_ZONE_PRESETS[key].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="px-5 py-3 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-white cursor-pointer transition-colors">
              Upload Flyer to Check
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
            <button type="button" onClick={() => openInStudio('/editor')} className={MARKETING_PRIMARY_CTA_CLASS}>
              <span>Fix Layout in Studio</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="md:col-span-5 flex justify-center">
          <div
            data-testid="safe-zone-preview-frame"
            className={`relative w-full max-w-[210px] ${activeSpec.aspect} rounded-2xl overflow-hidden border border-white/20 bg-gradient-to-b from-[#1a1a28] via-[#101018] to-[#08080d] shadow-2xl flex items-center justify-center`}
          >
            {previewImg ? (
              <img src={previewImg} alt="Uploaded flyer preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center px-4">
                <div className="w-9 h-9 rounded-xl bg-[#09090b] border border-white/15 flex items-center justify-center mx-auto mb-2.5">
                  <img src="/logo.svg" alt="Kreathief" className="w-5 h-5 object-contain" />
                </div>
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-white">SAMPLE FLYER</p>
                <p className="text-[10px] text-zinc-400 mt-1">Upload any poster to inspect margins</p>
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
              <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-[8px] font-black text-black uppercase">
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
