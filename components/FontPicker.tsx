import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Icons, FONT_CATEGORIES } from '../constants';
import { loadFont } from '../services/FontLoader';
import { fuzzyMatch } from '../utils/search';
import {
  deleteCustomFont,
  hydratePersistedCustomFonts,
  loadPersistedCustomFonts,
  uploadCustomFontFile,
  type UploadedCustomFont,
} from '../utils/customFontUpload';

export interface SmartFontPairing {
  id: string;
  name: string;
  domain: string;
  heading: string;
  body: string;
  sampleTitle: string;
  sampleBody: string;
}

export const SMART_FONT_PAIRINGS: SmartFontPairing[] = [
  {
    id: 'swiss-editorial',
    name: 'Swiss Editorial',
    domain: 'Editorial',
    heading: 'Playfair Display',
    body: 'Inter',
    sampleTitle: 'MODERN FORM',
    sampleBody: 'Clean grid hierarchy & calm contrast',
  },
  {
    id: 'bold-streetwear',
    name: 'Heavyweight Drop',
    domain: 'Streetwear',
    heading: 'Syne',
    body: 'Space Grotesk',
    sampleTitle: 'DROP 004',
    sampleBody: '450GSM cotton fleece · Lagos edition',
  },
  {
    id: 'luxury-fashion',
    name: 'Maison Luxury',
    domain: 'Fashion',
    heading: 'Cormorant Garamond',
    body: 'Montserrat',
    sampleTitle: 'MAISON NOIR',
    sampleBody: 'Autumn capsule collection 2027',
  },
  {
    id: 'church-event',
    name: 'Summit & Worship',
    domain: 'Church / Event',
    heading: 'Cinzel',
    body: 'DM Sans',
    sampleTitle: 'NIGHT OF GRACE',
    sampleBody: 'Friday 7PM · Main Auditorium',
  },
  {
    id: 'modern-fintech',
    name: 'Fintech Clarity',
    domain: 'Corporate',
    heading: 'Plus Jakarta Sans',
    body: 'Inter',
    sampleTitle: 'INSTANT PAY',
    sampleBody: 'Zero-fee global settlement in seconds',
  },
  {
    id: 'afrobeats-nightlife',
    name: 'Headline Night',
    domain: 'Music / Club',
    heading: 'Bebas Neue',
    body: 'Outfit',
    sampleTitle: 'MIDNIGHT LIVE',
    sampleBody: 'Victoria Island · Doors open 10PM',
  },
  {
    id: 'brutalist-poster',
    name: 'Poster Impact',
    domain: 'Poster',
    heading: 'Anton',
    body: 'IBM Plex Mono',
    sampleTitle: 'LOUD & CLEAR',
    sampleBody: 'ISSUE 09 // LIMITED EDITION PRINT',
  },
  {
    id: 'agency-minimal',
    name: 'Studio Minimal',
    domain: 'Agency',
    heading: 'Oswald',
    body: 'Work Sans',
    sampleTitle: 'BRAND SYSTEM',
    sampleBody: 'Crafted visual identity & packaging',
  },
];

interface FontPickerProps {
  currentFont: string;
  onSelectFont: (font: string) => void;
  onApplyPairing?: (pairing: SmartFontPairing) => void;
  onHoverFont?: (font: string | null) => void;
  onClose: () => void;
  search: string;
  setSearch: (s: string) => void;
}

const FontItem = React.memo(
  ({
    font,
    isSelected,
    onSelect,
    onHover,
  }: {
    font: string;
    isSelected: boolean;
    onSelect: (f: string) => void;
    onHover?: (f: string | null) => void;
  }) => {
    const [isLoaded, setIsLoaded] = useState(false);
    const ref = useRef<HTMLButtonElement>(null);

    useEffect(() => {
      if (typeof IntersectionObserver === 'undefined') {
        loadFont(font).then(() => setIsLoaded(true));
        return;
      }
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            loadFont(font).then(() => setIsLoaded(true));
            observer.disconnect();
          }
        },
        { rootMargin: '100px' }
      );

      if (ref.current) {
        observer.observe(ref.current);
      }

      return () => observer.disconnect();
    }, [font]);

    return (
      <button
        ref={ref}
        type="button"
        onClick={() => onSelect(font)}
        onMouseEnter={() => {
          void loadFont(font);
          onHover?.(font);
        }}
        onMouseLeave={() => onHover?.(null)}
        className={`w-full text-left px-3 py-2 hover:bg-white/10 hover:text-white rounded-lg flex flex-col group transition-colors relative cursor-pointer ${
          isSelected ? 'bg-white/[0.12] border border-white/25 text-white' : 'text-zinc-300 border border-transparent'
        }`}
      >
        <span
          className={`text-base truncate transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-60'}`}
          style={{ fontFamily: isLoaded ? `"${font}", sans-serif` : 'inherit' }}
        >
          {font}
        </span>
        <div className="flex items-center justify-between w-full mt-0.5">
          <span className={`text-[10px] ${isSelected ? 'text-zinc-200' : 'text-zinc-500 group-hover:text-zinc-300'}`}>
            {font}
          </span>
          {isSelected && <Icons.Check className="w-3 h-3 text-white" />}
        </div>
      </button>
    );
  }
);
FontItem.displayName = 'FontItem';

export const FontPicker: React.FC<FontPickerProps> = ({
  currentFont,
  onSelectFont,
  onApplyPairing,
  onHoverFont,
  onClose,
  search,
  setSearch,
}) => {
  const [activeTab, setActiveTab] = useState<'fonts' | 'pairings'>('fonts');
  const [customFonts, setCustomFonts] = useState<UploadedCustomFont[]>(() => loadPersistedCustomFonts());
  const [uploadError, setUploadError] = useState<string>('');
  const fontFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void hydratePersistedCustomFonts().then(setCustomFonts);
  }, []);

  useEffect(() => {
    if (activeTab === 'pairings') {
      SMART_FONT_PAIRINGS.forEach((p) => {
        void loadFont(p.heading);
        void loadFont(p.body);
      });
    }
  }, [activeTab]);

  const filteredCategories = useMemo(() => {
    const result: { [key: string]: string[] } = {};
    Object.entries(FONT_CATEGORIES).forEach(([category, fonts]) => {
      const matches = fonts.filter((f) => fuzzyMatch(search, f));
      if (matches.length > 0) {
        result[category] = matches;
      }
    });
    return result;
  }, [search]);

  const filteredPairings = useMemo(() => {
    const q = search.trim();
    if (!q) {
      return SMART_FONT_PAIRINGS;
    }
    return SMART_FONT_PAIRINGS.filter(
      (p) => fuzzyMatch(q, p.name) || fuzzyMatch(q, p.domain) || fuzzyMatch(q, p.heading) || fuzzyMatch(q, p.body)
    );
  }, [search]);

  return (
    <div
      className="bg-[#101013] border border-white/15 rounded-xl shadow-2xl p-1.5 animate-fadeIn min-w-[290px] max-h-[60vh] overflow-y-auto custom-scrollbar"
      onMouseLeave={() => onHoverFont?.(null)}
    >
      <div className="sticky top-0 bg-[#101013] p-1 mb-1 border-b border-white/10 z-10 shrink-0 space-y-1.5">
        <div className="grid grid-cols-2 gap-1 bg-black/40 p-0.5 rounded-lg border border-white/10">
          <button
            type="button"
            data-testid="font-picker-tab-fonts"
            onClick={() => setActiveTab('fonts')}
            className={`py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
              activeTab === 'fonts' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            All Fonts
          </button>
          <button
            type="button"
            data-testid="font-picker-tab-pairings"
            onClick={() => setActiveTab('pairings')}
            className={`py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
              activeTab === 'pairings' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Smart Pairings ({SMART_FONT_PAIRINGS.length})
          </button>
        </div>

        <div className="relative">
          <Icons.Search className="w-3 h-3 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={activeTab === 'pairings' ? 'Filter pairings (e.g. Streetwear)...' : 'Search fonts...'}
            className="w-full bg-black/40 border border-white/10 rounded-lg pl-7 pr-2 py-1.5 text-xs text-white focus:border-white/35 outline-none placeholder:text-zinc-500"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>

        {activeTab === 'fonts' && (
          <div>
            <input
              ref={fontFileInputRef}
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) {
                  return;
                }
                try {
                  setUploadError('');
                  const { font, allFonts } = await uploadCustomFontFile(file);
                  setCustomFonts(allFonts);
                  onSelectFont(font.family);
                  onClose();
                } catch (err: any) {
                  setUploadError(err?.message || 'Could not upload custom font.');
                }
              }}
            />
            <button
              type="button"
              data-testid="font-picker-upload-btn"
              onClick={() => fontFileInputRef.current?.click()}
              className="w-full py-1.5 px-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-dashed border-white/20 text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Icons.Upload className="w-3 h-3" />
              <span>Upload Font (.ttf / .otf / .woff2)</span>
            </button>
            {uploadError && <p className="text-[10px] text-rose-400 mt-1 px-1">{uploadError}</p>}
          </div>
        )}
      </div>

      {activeTab === 'pairings' ? (
        <div className="space-y-1.5 p-1" data-testid="smart-font-pairings-list">
          {filteredPairings.length === 0 ? (
            <div className="p-4 text-center text-xs text-zinc-500">No font pairings match</div>
          ) : (
            filteredPairings.map((pair) => (
              <button
                key={pair.id}
                type="button"
                data-testid={`font-pairing-${pair.id}`}
                onMouseEnter={() => onHoverFont?.(pair.heading)}
                onMouseLeave={() => onHoverFont?.(null)}
                onClick={() => {
                  void loadFont(pair.heading);
                  void loadFont(pair.body);
                  if (onApplyPairing) {
                    onApplyPairing(pair);
                  } else {
                    onSelectFont(pair.heading);
                  }
                  onClose();
                }}
                className="w-full text-left p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.09] border border-white/10 hover:border-white/25 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">
                    {pair.domain}
                  </span>
                  <span className="text-[9px] text-zinc-500 group-hover:text-zinc-300 truncate">
                    {pair.heading} + {pair.body}
                  </span>
                </div>
                <div
                  className="text-sm font-bold text-white leading-tight truncate"
                  style={{ fontFamily: `"${pair.heading}", serif` }}
                >
                  {pair.sampleTitle}
                </div>
                <div
                  className="text-[11px] text-zinc-400 leading-snug truncate mt-0.5"
                  style={{ fontFamily: `"${pair.body}", sans-serif` }}
                >
                  {pair.sampleBody}
                </div>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-1">
          {customFonts.length > 0 && (
            <div className="mb-3">
              <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-widest px-2 py-1 block mb-1">
                Uploaded Brand Fonts ({customFonts.length})
              </span>
              <div className="space-y-0.5">
                {customFonts
                  .filter((cf) => !search.trim() || fuzzyMatch(search, cf.family))
                  .map((cf) => (
                    <div
                      key={cf.id}
                      className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg hover:bg-white/10"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectFont(cf.family);
                          onClose();
                        }}
                        className="flex-1 text-left text-sm text-white truncate cursor-pointer"
                        style={{ fontFamily: `"${cf.family}", sans-serif` }}
                      >
                        {cf.family}
                      </button>
                      <span className="text-[9px] font-mono uppercase text-zinc-500">{cf.format}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${cf.family}`}
                        onClick={() => setCustomFonts(deleteCustomFont(cf.id))}
                        className="p-0.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Icons.X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}
          {Object.keys(filteredCategories).length === 0 ? (
            <div className="p-4 text-center text-xs text-zinc-500">No fonts found</div>
          ) : (
            Object.entries(filteredCategories).map(([category, fonts]) => (
              <div key={category} className="mb-3 last:mb-0">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-2 py-1 block mb-1">
                  {category}
                </span>
                <div className="space-y-0.5">
                  {fonts.map((font) => (
                    <FontItem
                      key={font}
                      font={font}
                      isSelected={currentFont === font}
                      onSelect={(f) => {
                        onSelectFont(f);
                        onClose();
                      }}
                      onHover={onHoverFont}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
