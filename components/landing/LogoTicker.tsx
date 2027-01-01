import React from 'react';
import { Link } from 'react-router-dom';
import { Icons } from '../../constants';

const OUTCOME_ROWS = [
  {
    step: '01 // DTC & E-COMMERCE',
    bring: '1 Product Photo + Offer',
    get: '12 Editable Meta & IG Ad Angles + Meta Ads CSV',
    detail: '4:5 Feed, 9:16 Reels, and 1:1 Square with editable headlines, NGN/USD/GBP/EUR pricing, and ZIP export.',
    href: '/editor?tool=ad-batch',
    cta: 'Open Ad Studio',
  },
  {
    step: '02 // LAUNCHES & MERCH',
    bring: '1 Brand Logo or Brief',
    get: '6-Piece Launch Drop + 450GSM Apparel Mockups',
    detail:
      'Coordinated launch film frame, vertical reel, feed post, X header, product card, and heavyweight garment drop.',
    href: '/editor?tool=launch-drop',
    cta: 'Open Launch Drop',
  },
  {
    step: '03 // AGENCIES & PRINT',
    bring: '1 Client Brief or Artwork',
    get: 'Non-Flattened PSD + 300 DPI CMYK Print PDF',
    detail:
      'Live editable layers, Bezier vector booleans, live-text SVG, bleed and crop marks — zero export hostage-taking.',
    href: '/editor',
    cta: 'Open Canvas Studio',
  },
];

const VERIFIED_OUTPUT_STANDARDS = [
  'Layered PSD (Editable)',
  '300 DPI CMYK Print PDF',
  'Live-Text Vector SVG',
  'Meta Ads CSV + ZIP',
  'Lottie .json Animation',
  'Interactive HTML Embed',
  'H.264 MP4 Video',
  'Remote MCP · 30 Tools',
  'Paystack NGN & Stripe USD/EUR',
];

export const LogoTicker: React.FC = () => {
  return (
    <section className="py-20 relative bg-surface-dark-0 overflow-hidden border-y border-white/5">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/5 to-transparent" />

      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl text-left">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-amber-300/90 block mb-3">
              What You Bring -&gt; What Kreathief Ships
            </span>
            <h2 className="text-white text-3xl md:text-5xl font-black tracking-tighter leading-tight text-balance">
              Built for commercial output, <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-neutral-300 to-neutral-500">
                not flat uneditable AI JPEGs.
              </span>
            </h2>
          </div>
          <p className="text-sm text-neutral-400 max-w-sm leading-relaxed">
            Built in Lagos by Street Heart Technologies for DTC brands, creative agencies, and print houses worldwide.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-12">
          {OUTCOME_ROWS.map((item) => (
            <div
              key={item.step}
              className="p-6 rounded-2xl bg-[#0e0e16] border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between gap-5"
            >
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400 mb-3">
                  {item.step}
                </div>
                <div className="text-xs font-mono text-amber-300/90 mb-1">INPUT: {item.bring}</div>
                <h3 className="text-lg font-extrabold text-white tracking-tight leading-snug mb-2">{item.get}</h3>
                <p className="text-xs text-neutral-400 leading-relaxed">{item.detail}</p>
              </div>
              <Link
                to={item.href}
                className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white hover:text-amber-300 transition-colors"
              >
                <span>{item.cta}</span>
                <Icons.ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Verified Production Format & Standard Strip (zero invented client logos) */}
      <div className="relative flex overflow-x-hidden group py-3 border-t border-white/5">
        <div className="absolute inset-y-0 left-0 w-24 md:w-44 bg-gradient-to-r from-[#08080d] via-[#08080d]/80 to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-24 md:w-44 bg-gradient-to-l from-[#08080d] via-[#08080d]/80 to-transparent z-10 pointer-events-none" />

        <div className="py-2 animate-marquee whitespace-nowrap flex items-center gap-10 md:gap-14 group-hover:[animation-play-state:paused] px-6">
          {[...Array(2)].map((_, loopIdx) => (
            <React.Fragment key={loopIdx}>
              {VERIFIED_OUTPUT_STANDARDS.map((label, idx) => (
                <div
                  key={`${loopIdx}-${idx}`}
                  className="inline-flex items-center gap-2.5 text-xs font-mono uppercase tracking-[0.18em] text-neutral-300 shrink-0 select-none"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400/80" />
                  <span>{label}</span>
                </div>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
};
