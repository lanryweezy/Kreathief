import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icons } from '../../constants';

interface DemoPreset {
  id: string;
  label: string;
  brand: string;
  headline: string;
  price: string;
  compareAt: string;
  cta: string;
  format: string;
  accent: string;
  editorHref: string;
}

const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'skincare',
    label: 'Skincare DTC (NGN)',
    brand: 'DANG! LIFESTYLE',
    headline: 'GLASS SKIN IN 14 DAYS.',
    price: '₦28,500',
    compareAt: '₦36,000',
    cta: 'SHOP SERUM DROP',
    format: '4:5 Meta Ad + Layered PSD',
    accent: '#f59e0b',
    editorHref: '/editor?tool=ad-batch',
  },
  {
    id: 'streetwear',
    label: '450GSM Streetwear (USD)',
    brand: 'STREET HEART',
    headline: 'HEAVYWEIGHT 450GSM FLEECE.',
    price: '$88',
    compareAt: '$130',
    cta: 'CLAIM DROP 04',
    format: '450GSM Mockup + 9:16 Reel',
    accent: '#e4e4e7',
    editorHref: '/editor?tool=mockup',
  },
  {
    id: 'print',
    label: 'Print Shop Flyer (CMYK)',
    brand: 'LAGOS AI SUMMIT 2027',
    headline: 'SEPTEMBER 18–20, LAGOS.',
    price: '300 DPI CMYK',
    compareAt: '3mm Bleed',
    cta: 'RESERVE PASS',
    format: 'FOGRA39 Print PDF + SVG',
    accent: '#38bdf8',
    editorHref: '/tools/coreldraw-alternative',
  },
];

export const EditableVsFlatDemo: React.FC = () => {
  const [presetIdx, setPresetIdx] = useState(0);
  const preset = DEMO_PRESETS[presetIdx];
  const [headline, setHeadline] = useState(preset.headline);
  const [price, setPrice] = useState(preset.price);
  const [ctaText, setCtaText] = useState(preset.cta);
  const [showCompareBadge, setShowCompareBadge] = useState(true);
  const [activeLayer, setActiveLayer] = useState<'headline' | 'price' | 'cta' | 'badge'>('headline');

  const handleSelectPreset = (idx: number) => {
    const next = DEMO_PRESETS[idx];
    setPresetIdx(idx);
    setHeadline(next.headline);
    setPrice(next.price);
    setCtaText(next.cta);
    setShowCompareBadge(true);
    setActiveLayer('headline');
  };

  return (
    <section
      id="editable-proof"
      data-testid="editable-vs-flat-demo"
      className="py-24 bg-[#09090f] border-y border-white/5 relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300 mb-3">
              Interactive Proof // Why Flat AI Images Fail Clients
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.03]">
              Edit the headline and price right here.
            </h2>
            <p className="mt-3 text-zinc-400 text-base leading-relaxed">
              Ordinary AI image tools bake typos and wrong prices into flat pixels. Kreathief keeps every text layer,
              price badge, and vector frame live — so you fix a campaign in 3 seconds instead of regenerating 12 times.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {DEMO_PRESETS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(idx)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors border ${
                  presetIdx === idx
                    ? 'bg-white text-black border-white'
                    : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/[0.08]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Locked Flat AI JPEG */}
          <div className="lg:col-span-5 rounded-3xl border border-red-500/20 bg-[#100d12] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-mono uppercase tracking-wider text-red-300">
                  Flat AI Generator Output
                </span>
                <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-red-500/15 text-red-300 border border-red-500/25">
                  LOCKED FLAT JPEG
                </span>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#16141c] p-6 relative overflow-hidden select-none opacity-85">
                <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-zinc-500 mb-2">
                  {preset.brand} · FLAT RASTER
                </div>
                <div className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-300 leading-tight mb-4 line-through decoration-red-400/70">
                  {preset.headline.replace('14', '1A').replace('450', '4S0').replace('18–20', '18-99')}
                </div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-mono text-zinc-400 mb-5">
                  <span>Baked price: $99.OO (cannot edit)</span>
                </div>
                <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/25 text-xs text-red-200 leading-relaxed">
                  Click anywhere to fix a typo or change currency to Naira? Impossible — text is fused into pixels. You
                  must re-prompt and pay again.
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-zinc-500">
              <span>Layers: 1 (Background.jpg)</span>
              <span>CMYK / PSD: Unavailable</span>
            </div>
          </div>

          {/* Right: Live Editable Kreathief Layers */}
          <div className="lg:col-span-7 rounded-3xl border border-amber-400/30 bg-[#0d0d14] p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-300">
                Kreathief Live Layer Canvas
              </span>
              <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                {preset.format}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Live Artboard Preview */}
              <div className="md:col-span-7 rounded-2xl border border-white/15 bg-gradient-to-br from-[#14141f] via-[#0c0c12] to-[#12121a] p-6 flex flex-col justify-between min-h-[250px]">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-zinc-400">
                      {preset.brand}
                    </span>
                    {showCompareBadge && (
                      <button
                        type="button"
                        onClick={() => setActiveLayer('badge')}
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-all ${
                          activeLayer === 'badge'
                            ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                            : 'border-white/15 bg-white/5 text-zinc-300'
                        }`}
                      >
                        WAS {preset.compareAt}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveLayer('headline')}
                    className={`w-full text-left rounded-lg p-1.5 -ml-1.5 transition-all ${
                      activeLayer === 'headline' ? 'ring-1 ring-amber-400 bg-amber-400/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <div
                      data-testid="live-demo-headline"
                      className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-[1.05]"
                    >
                      {headline || 'YOUR HEADLINE HERE'}
                    </div>
                  </button>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveLayer('price')}
                    className={`px-3 py-1.5 rounded-lg font-mono text-sm font-black transition-all ${
                      activeLayer === 'price' ? 'ring-1 ring-amber-400' : ''
                    }`}
                    style={{ backgroundColor: `${preset.accent}22`, color: preset.accent }}
                  >
                    <span data-testid="live-demo-price">{price || '₦0'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveLayer('cta')}
                    className={`px-4 py-2 rounded-full bg-white text-black font-black text-[11px] uppercase tracking-wider transition-all ${
                      activeLayer === 'cta' ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0c0c12]' : ''
                    }`}
                  >
                    {ctaText || 'SHOP NOW'}
                  </button>
                </div>
              </div>

              {/* Live Inspector & Layer Controls */}
              <div className="md:col-span-5 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="demo-headline-input"
                      className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1"
                    >
                      Layer 1 · Headline (Live Text)
                    </label>
                    <input
                      id="demo-headline-input"
                      data-testid="demo-headline-input"
                      type="text"
                      value={headline}
                      onFocus={() => setActiveLayer('headline')}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 focus:border-amber-400 outline-none text-xs font-semibold text-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="demo-price-input"
                      className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1"
                    >
                      Layer 2 · Price / Spec Badge
                    </label>
                    <input
                      id="demo-price-input"
                      data-testid="demo-price-input"
                      type="text"
                      value={price}
                      onFocus={() => setActiveLayer('price')}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 focus:border-amber-400 outline-none text-xs font-mono text-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="demo-cta-input"
                      className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1"
                    >
                      Layer 3 · CTA Button
                    </label>
                    <input
                      id="demo-cta-input"
                      type="text"
                      value={ctaText}
                      onFocus={() => setActiveLayer('cta')}
                      onChange={(e) => setCtaText(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 focus:border-amber-400 outline-none text-xs font-semibold text-white"
                    />
                  </div>

                  <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-zinc-300 cursor-pointer">
                    <span>Layer 4 · Compare-At Pill</span>
                    <input
                      type="checkbox"
                      checked={showCompareBadge}
                      onChange={(e) => setShowCompareBadge(e.target.checked)}
                      className="accent-amber-400"
                    />
                  </label>
                </div>

                <Link
                  to={preset.editorHref}
                  className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-200 text-black font-black text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                >
                  <span>Open Full Studio</span>
                  <Icons.ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
