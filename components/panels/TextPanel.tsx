import { TypographyPairingsPanel } from './TypographyPairingsPanel';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Icons, FONT_FAMILIES, FONT_CATEGORIES } from '../../constants';
import { TextLayer } from '../../types';
import * as geminiService from '../../services/geminiService';
import { loadFont, registerCustomFont, getVariableFontAxisSpecs } from '../../services/FontLoader';
import { useStore } from '../../store/useStore';
import { log } from '../../utils/log';
import { getAIErrorMessage } from '../../utils/errorMessages';
import { fuzzyMatch } from '../../utils/search';
import { TextStylesPanel, TextStyle } from './TextStylesPanel';
import { PanelHeader } from './PanelHeader';
import { TextGradientEditor } from './TextGradientEditor';
import { TextEffectsPanel } from './TextEffectsPanel';
import { TextOnPath } from './TextOnPath';
import { FindReplaceText } from './FindReplaceText';
import { SearchInput } from '../SearchInput';
import { TextSpacingControls } from './TextSpacingControls';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { Input } from '../Input';
import { Button } from '../Button';
import { BADGE_PRESETS, BadgeConfig, generateBadgeLayers } from '../../services/badgePathGenerator';
import { normalizeHexColor } from '../../utils/editableSvgElement';

// Flatten relevant fonts for "All" tab
const ALL_FONTS = FONT_FAMILIES;

interface StudioTextLockup {
  id: string;
  label: string;
  previewText: string;
  tag: string;
  bgClass: string;
  previewStyle: React.CSSProperties;
  layerProps: Partial<TextLayer>;
}

const STUDIO_TEXT_LOCKUPS: StudioTextLockup[] = [
  {
    id: 'lockup-luxury-gold',
    label: 'Luxury Gold Serif',
    previewText: 'MAISON',
    tag: 'LUXURY',
    bgClass: 'bg-gradient-to-br from-[#0e0c0a] to-[#1c1710] border-[#D4AF37]/30',
    previewStyle: { fontFamily: 'Playfair Display, serif', color: '#D4AF37', letterSpacing: '0.18em', fontWeight: 700 },
    layerProps: {
      text: 'MAISON NOIR',
      fontFamily: 'Playfair Display',
      fontSize: 84,
      fontWeight: '700',
      color: '#D4AF37',
      letterSpacing: 10,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'lockup-detty-neon',
    label: 'Detty Neon Club',
    previewText: 'DETTY DEC',
    tag: 'NIGHTLIFE',
    bgClass: 'bg-gradient-to-br from-[#05080d] to-[#0b1f16] border-[#00FF88]/30',
    previewStyle: {
      fontFamily: 'Space Grotesk, sans-serif',
      color: '#00FF88',
      fontWeight: 900,
      textShadow: '0 0 18px rgba(0,255,136,0.65)',
      letterSpacing: '-0.04em',
    },
    layerProps: {
      text: 'DETTY DEC FEST',
      fontFamily: 'Space Grotesk',
      fontSize: 96,
      fontWeight: '900',
      color: '#00FF88',
      letterSpacing: -3,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'lockup-konga-sale',
    label: 'Mega Flash Offer',
    previewText: '45% OFF',
    tag: 'PROMO',
    bgClass: 'bg-gradient-to-br from-[#14071e] to-[#2e0520] border-[#ED017F]/40',
    previewStyle: {
      fontFamily: 'Space Grotesk, sans-serif',
      color: '#FF3B9A',
      fontWeight: 900,
      letterSpacing: '-0.04em',
    },
    layerProps: {
      text: 'UP TO 45% OFF',
      fontFamily: 'Space Grotesk',
      fontSize: 96,
      fontWeight: '900',
      color: '#ED017F',
      letterSpacing: -3,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'lockup-3d-echo',
    label: '3D Extruded Pop',
    previewText: 'JUMBO',
    tag: '3D ECHO',
    bgClass: 'bg-gradient-to-br from-[#2d0a0a] to-[#450a0a] border-amber-400/30',
    previewStyle: {
      fontFamily: 'Space Grotesk, sans-serif',
      color: '#FFFBEB',
      fontWeight: 900,
      textShadow: '3px 3px 0px #DC2626, 6px 6px 0px #7F1D1D',
    },
    layerProps: {
      text: 'JUMBO SMASH',
      fontFamily: 'Space Grotesk',
      fontSize: 92,
      fontWeight: '900',
      color: '#FFFBEB',
      styleType: 'echo',
      depth: 10,
      depthColor: '#DC2626',
      textTransform: 'uppercase',
    },
  },
  {
    id: 'lockup-chrome-y2k',
    label: 'Chrome Velocity',
    previewText: 'VELOCITY',
    tag: 'AUTO',
    bgClass: 'bg-gradient-to-br from-[#0b0d12] to-[#1f2430] border-white/20',
    previewStyle: {
      fontFamily: 'Oswald, sans-serif',
      color: '#F8FAFC',
      fontWeight: 700,
      letterSpacing: '0.08em',
      textShadow: '0 2px 12px rgba(255,255,255,0.25)',
    },
    layerProps: {
      text: 'VELOCITY',
      fontFamily: 'Oswald',
      fontSize: 108,
      fontWeight: '700',
      color: '#F8FAFC',
      letterSpacing: 6,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'lockup-editorial-italic',
    label: 'Editorial Vogue',
    previewText: 'Aura 2026',
    tag: 'EDITORIAL',
    bgClass: 'bg-gradient-to-br from-[#121116] to-[#231f2e] border-white/15',
    previewStyle: { fontFamily: 'Playfair Display, serif', fontStyle: 'italic', color: '#FAF7F0', fontWeight: 700 },
    layerProps: {
      text: 'Aura Collection',
      fontFamily: 'Playfair Display',
      fontSize: 82,
      fontWeight: '700',
      fontStyle: 'italic',
      color: '#FAF7F0',
    },
  },
  {
    id: 'lockup-call-to-bar',
    label: 'Judicial Crest',
    previewText: 'ESQ. 2026',
    tag: 'CEREMONIAL',
    bgClass: 'bg-gradient-to-br from-[#0a0a0c] to-[#1a1610] border-[#D4AF37]/35',
    previewStyle: { fontFamily: 'Cinzel, serif', color: '#E6C66A', fontWeight: 700, letterSpacing: '0.14em' },
    layerProps: {
      text: 'THE BARRISTER SUITE',
      fontFamily: 'Cinzel',
      fontSize: 72,
      fontWeight: '700',
      color: '#D4AF37',
      letterSpacing: 6,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'lockup-fintech-clean',
    label: 'Fintech Crisp',
    previewText: 'ZERO FX',
    tag: 'FINTECH',
    bgClass: 'bg-gradient-to-br from-[#041410] to-[#0a2920] border-emerald-400/30',
    previewStyle: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      color: '#34D399',
      fontWeight: 800,
      letterSpacing: '-0.03em',
    },
    layerProps: {
      text: 'ZERO FX FEES.',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 84,
      fontWeight: '800',
      color: '#34D399',
      letterSpacing: -2,
    },
  },
  {
    id: 'lockup-naira-price',
    label: 'Price Callout',
    previewText: 'N95,000',
    tag: 'PRICING',
    bgClass: 'bg-gradient-to-br from-[#181204] to-[#2a1f06] border-amber-400/40',
    previewStyle: {
      fontFamily: 'Space Grotesk, sans-serif',
      color: '#FACC15',
      fontWeight: 900,
      letterSpacing: '-0.02em',
    },
    layerProps: {
      text: 'N95,000',
      fontFamily: 'Space Grotesk',
      fontSize: 88,
      fontWeight: '900',
      color: '#FACC15',
      letterSpacing: -2,
    },
  },
  {
    id: 'lockup-brutalist-stamp',
    label: 'Brutalist Stamp',
    previewText: 'SOLD OUT',
    tag: 'STREET',
    bgClass: 'bg-gradient-to-br from-[#190808] to-[#2c0d0d] border-red-500/40',
    previewStyle: {
      fontFamily: 'Anton, sans-serif',
      color: '#EF4444',
      letterSpacing: '0.06em',
      transform: 'rotate(-4deg)',
    },
    layerProps: {
      text: 'LIMITED DROP',
      fontFamily: 'Anton',
      fontSize: 86,
      fontWeight: '700',
      color: '#EF4444',
      rotation: -5,
      letterSpacing: 4,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'lockup-script-sig',
    label: 'Luxury Script',
    previewText: 'Signature',
    tag: 'SCRIPT',
    bgClass: 'bg-gradient-to-br from-[#14121a] to-[#241e2e] border-purple-400/25',
    previewStyle: { fontFamily: 'Great Vibes, cursive', color: '#F5E6CA', fontSize: '24px' },
    layerProps: { text: 'Handcrafted', fontFamily: 'Great Vibes', fontSize: 84, fontWeight: '400', color: '#F5E6CA' },
  },
  {
    id: 'lockup-curved-arc',
    label: 'Arched Vintage',
    previewText: 'EST. 2026',
    tag: 'ARC WARP',
    bgClass: 'bg-gradient-to-br from-[#0e1524] to-[#17253d] border-sky-400/30',
    previewStyle: { fontFamily: 'Bebas Neue, sans-serif', color: '#E0F2FE', letterSpacing: '0.16em', fontWeight: 700 },
    layerProps: {
      text: 'ESTABLISHED 2026',
      fontFamily: 'Bebas Neue',
      fontSize: 78,
      fontWeight: '700',
      color: '#E0F2FE',
      letterSpacing: 8,
      warpStyle: 'arc',
      curve: 35,
      textTransform: 'uppercase',
    },
  },
];

const fontPreviewCallbacks = new Map<Element, () => void>();
let sharedFontObserver: IntersectionObserver | null = null;

function observeFontPreview(el: Element, onVisible: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onVisible();
    return () => {};
  }
  if (!sharedFontObserver) {
    sharedFontObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = fontPreviewCallbacks.get(entry.target);
            if (cb) {
              fontPreviewCallbacks.delete(entry.target);
              sharedFontObserver?.unobserve(entry.target);
              cb();
            }
          }
        }
      },
      { rootMargin: '100px' }
    );
  }
  fontPreviewCallbacks.set(el, onVisible);
  sharedFontObserver.observe(el);
  return () => {
    fontPreviewCallbacks.delete(el);
    sharedFontObserver?.unobserve(el);
    if (fontPreviewCallbacks.size === 0 && sharedFontObserver) {
      sharedFontObserver.disconnect();
      sharedFontObserver = null;
    }
  };
}

export const FontPreviewItem = ({
  font,
  text = 'Hamburgevons',
  onClick,
  onHover,
}: {
  font: string;
  text?: string;
  onClick: () => void;
  onHover: (f: string | null) => void;
}) => {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    return observeFontPreview(el, () => {
      void loadFont(font).then(() => setLoaded(true));
    });
  }, [font]);

  return (
    <button
      ref={ref}
      onClick={onClick}
      onMouseEnter={() => onHover(font)}
      onMouseLeave={() => onHover(null)}
      className="w-full text-left p-3 bg-surface-dark-3 border border-gray-700/50 rounded-xl hover:border-brand-600 hover:bg-surface-dark-4 transition-all group overflow-hidden relative"
    >
      <div className="flex justify-between items-center relative z-10">
        <div className="flex flex-col gap-0.5 overflow-hidden">
          <span
            className="text-xl text-white truncate transition-opacity duration-500"
            style={{ fontFamily: loaded ? font : 'inherit', opacity: loaded ? 1 : 0.5 }}
          >
            {text}
          </span>
          <span className="text-micro text-gray-500">{font}</span>
        </div>
        <div className="w-6 h-6 rounded-full bg-white/10 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity transform translate-x-2 group-hover:translate-x-0">
          <Icons.Plus className="w-3.5 h-3.5" />
        </div>
      </div>
    </button>
  );
};

const EMPTY_IDS: string[] = [];
const EMPTY_ARTBOARDS: never[] = [];

export const TextPanel: React.FC = () => {
  const addTextLayer = useStore((state) => state.addTextLayer);
  const addLayer = useStore((state) => state.addLayer);
  const activeArtboardId = useStore((state) => state.activeArtboardId);
  const updateLayer = useStore((state) => state.updateLayer);
  const setPreviewFontFamily = useStore((state) => state.setPreviewFontFamily);
  const customFonts = useStore((state) => state.customFonts);
  const addCustomFont = useStore((state) => state.addCustomFont);
  const selectedLayerIds = useStore((state) => state.selectedLayerIds) || EMPTY_IDS;
  const artboards = useStore((state) => state.artboards) || EMPTY_ARTBOARDS;
  const addToast = useStore((state) => state.addToast);

  const [fontSearch, setFontSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [recentFonts, setRecentFonts] = useState<string[]>([]);
  const [textGenPrompt, setTextGenPrompt] = useState('');
  const [textGenResults, setTextGenResults] = useState<string[]>([]);
  const [isGeneratingText, setIsGeneratingText] = useState(false);
  const [activeTextTab, setActiveTextTab] = useState<
    'add' | 'pairings' | 'badges' | 'styles' | 'gradient' | 'effects' | 'path' | 'find' | 'spacing'
  >('add');

  const handleAddBadge = (badge: BadgeConfig) => {
    const currentArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
    const width = currentArtboard?.width || 1080;
    const height = currentArtboard?.height || 1080;
    const layers = generateBadgeLayers(badge, width, height);
    layers.forEach((l) => addLayer(l));
    addToast(`Added ${badge.name} emblem to canvas!`, 'success');
  };
  const [selectedTextStyle, setSelectedTextStyle] = useState<Partial<TextStyle> | null>(null);
  const [textGradient, setTextGradient] = useState<any>(null);
  const [textEffects, setTextEffects] = useState<any>({});
  const [selectedFontWeight, setSelectedFontWeight] = useState<string>('400');
  const [pairingFont, setPairingFont] = useState<string | null>(null);
  const [showPairings, setShowPairings] = useState(false);
  const [showMoreTextTabs, setShowMoreTextTabs] = useState(false);
  const [showVariableAxes, setShowVariableAxes] = useState(false);
  const moreTabsRef = useRef<HTMLDivElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!showMoreTextTabs) {
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (moreTabsRef.current && !moreTabsRef.current.contains(e.target as Node)) {
        setShowMoreTextTabs(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMoreTextTabs(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [showMoreTextTabs]);

  const selectedLayerId =
    selectedLayerIds && selectedLayerIds.length > 0 ? selectedLayerIds[selectedLayerIds.length - 1] : null;

  // ⚡ Bolt Optimization: Use an imperative loop within useMemo instead of `artboards.flatMap(a => a.layers).find(...)`
  // This avoids allocating a massive intermediate array on every update to `artboards` while still caching the result.
  const selectedLayer = useMemo(() => {
    if (!selectedLayerId) {
      return null;
    }
    for (let i = 0; i < artboards.length; i++) {
      const artboardLayers = artboards[i].layers;
      if (!artboardLayers) {
        continue;
      }
      for (let j = 0; j < artboardLayers.length; j++) {
        if (artboardLayers[j].id === selectedLayerId) {
          return artboardLayers[j];
        }
      }
    }
    return null;
  }, [artboards, selectedLayerId]);

  const selectedTextLayer = selectedLayer?.type === 'text' ? (selectedLayer as TextLayer) : null;

  // Load recent fonts from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('kreathief_recent_fonts');
      if (saved) {
        setRecentFonts(JSON.parse(saved));
      }
    } catch (e) {
      log.error('[TextPanel] Failed to load recent fonts', e);
    }
  }, []);

  const getFontPairings = (font: string): string[] => {
    const serifs = [
      'Playfair Display',
      'Cormorant Garamond',
      'EB Garamond',
      'Libre Baskerville',
      'Lora',
      'Merriweather',
      'PT Serif',
      'Crimson Text',
      'Zilla Slab',
      'Vollkorn',
      'Bitter',
      'Noto Serif',
      'Slabo 27px',
    ];
    const displays = [
      'Bebas Neue',
      'Anton',
      'Oswald',
      'Alfa Slab One',
      'Abril Fatface',
      'Bangers',
      'Bungee',
      'Monoton',
      'Staatliches',
      'Russo One',
      'Acme',
      'Comfortaa',
      'Fjalla One',
      'Sriracha',
      'Cinzel',
      'Teko',
    ];
    const scripts = [
      'Dancing Script',
      'Great Vibes',
      'Pacifico',
      'Satisfy',
      'Yellowtail',
      'Sacramenta',
      'Caveat',
      'Indie Flower',
      'Shadows Into Light',
      'Amatic SC',
      'Gloria Hallelujah',
      'Permanent Marker',
    ];

    if (serifs.some((f) => font.includes(f))) {
      return ['Inter', 'DM Sans', 'Work Sans'];
    } else if (displays.some((f) => font.includes(f))) {
      return ['Inter', 'Open Sans', 'Lato'];
    } else if (scripts.some((f) => font.includes(f))) {
      return ['Montserrat', 'Poppins', 'Roboto'];
    }
    return ['Playfair Display', 'Lora', 'Merriweather'];
  };

  const handleAddText = (style: Partial<TextLayer>) => {
    addTextLayer(style);
    if (style.fontFamily) {
      setPairingFont(style.fontFamily);
      setShowPairings(true);
      setRecentFonts((prev) => {
        const filtered = prev.filter((f) => f !== style.fontFamily);
        const updated = [style.fontFamily!, ...filtered].slice(0, 5);
        localStorage.setItem('kreathief_recent_fonts', JSON.stringify(updated));
        return updated;
      });
    }
  };

  const handleMagicText = async () => {
    if (!textGenPrompt.trim()) {
      return;
    }
    setIsGeneratingText(true);
    try {
      const results = await geminiService.generateTextOptions(textGenPrompt);
      setTextGenResults(results);
    } catch (e) {
      log.error('[TextPanel] Text generation failed', e, { prompt: textGenPrompt.substring(0, 100) });
      addToast(getAIErrorMessage(e), 'error');
    } finally {
      setIsGeneratingText(false);
    }
  };

  const filteredFonts = useMemo(() => {
    if (activeCategory === 'My Fonts') {
      return customFonts;
    }
    let fonts = activeCategory === 'All' ? ALL_FONTS : (FONT_CATEGORIES as any)[activeCategory] || [];
    if (fontSearch) {
      // 🌸 Bloom: Replaced exact substring matching with fuzzyMatch for typo tolerance
      fonts = fonts.filter((f: string) => fuzzyMatch(fontSearch, f));
    }
    return fonts;
  }, [activeCategory, fontSearch, customFonts]);

  const categories = ['All', 'My Fonts', ...Object.keys(FONT_CATEGORIES)];

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const validExtensions = ['.otf', '.ttf', '.woff', '.woff2'];
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!validExtensions.includes(ext)) {
      addToast(`Unsupported font format "${ext}". Please use OTF, TTF, WOFF, or WOFF2.`, 'error');
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      let fontName: string;
      try {
        const opentypeModule = await import('opentype.js');
        const opentypeLib =
          (opentypeModule as unknown as { default?: typeof opentypeModule }).default ?? opentypeModule;
        const font = opentypeLib.parse(arrayBuffer);
        fontName =
          font.names.fontFamily?.en ||
          font.names.fontFamily?.['en-US'] ||
          font.names.fontFamily?.enus ||
          file.name.split('.')[0].replace(/[^a-zA-Z0-9 ]/g, '');
      } catch {
        fontName = file.name.split('.')[0].replace(/[^a-zA-Z0-9 ]/g, '');
      }
      await registerCustomFont(fontName, arrayBuffer);
      addCustomFont(fontName);
      addToast(`Font "${fontName}" uploaded successfully!`, 'success');
    } catch (err) {
      log.error('[TextPanel] Font upload failed', err, { fileName: file.name });
      addToast(`Font upload failed. The file may be corrupted or invalid.`, 'error');
    }
  };

  return (
    <div data-testid="text-panel" className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader title="Typography" icon={<Icons.Text className="w-5 h-5" />} />
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar flex flex-col">
        {/* Quick Text Styling — shown only when a text layer is selected */}
        {selectedTextLayer && (
          <div className="mb-4 p-3 rounded-xl bg-surface-dark-3 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-micro font-bold text-gray-300 uppercase tracking-wider">Text Color</label>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-gray-400 uppercase">
                  {normalizeHexColor(selectedTextLayer.color) || 'CUSTOM'}
                </span>
                <input
                  type="color"
                  aria-label="Selected text color"
                  data-testid="text-panel-color-input"
                  value={normalizeHexColor(selectedTextLayer.color) || '#ffffff'}
                  onChange={(e) => {
                    const nextColor = e.target.value;
                    updateLayer(selectedTextLayer.id, {
                      color: nextColor,
                      gradient: {
                        ...(selectedTextLayer.gradient || { startColor: nextColor, endColor: nextColor, angle: 90 }),
                        enabled: false,
                      },
                      ...(selectedTextLayer.surfaceEffect?.enabled
                        ? { surfaceEffect: { ...selectedTextLayer.surfaceEffect, tintColor: nextColor } }
                        : {}),
                      ...(selectedTextLayer.styleType === 'hollow' && selectedTextLayer.color === 'transparent'
                        ? { textStroke: { width: selectedTextLayer.textStroke?.width || 1.5, color: nextColor } }
                        : {}),
                    });
                  }}
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['#FFFFFF', '#000000', '#EF4444', '#F59E0B', '#10B981', '#2563EB', '#8B5CF6', '#EC4899', '#D4AF37'].map(
                (swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Set text color ${swatch}`}
                    onClick={() =>
                      updateLayer(selectedTextLayer.id, {
                        color: swatch,
                        gradient: {
                          ...(selectedTextLayer.gradient || { startColor: swatch, endColor: swatch, angle: 90 }),
                          enabled: false,
                        },
                        ...(selectedTextLayer.surfaceEffect?.enabled
                          ? { surfaceEffect: { ...selectedTextLayer.surfaceEffect, tintColor: swatch } }
                          : {}),
                        ...(selectedTextLayer.styleType === 'hollow' && selectedTextLayer.color === 'transparent'
                          ? { textStroke: { width: selectedTextLayer.textStroke?.width || 1.5, color: swatch } }
                          : {}),
                      })
                    }
                    className="w-5 h-5 rounded-full border border-white/25 hover:scale-110 hover:border-white transition-transform cursor-pointer"
                    style={{ backgroundColor: swatch }}
                  />
                )
              )}
            </div>

            <div>
              <label className="text-micro font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Weight</label>
              <div className="flex flex-wrap gap-1.5">
                {['300', '400', '500', '600', '700', '900'].map((weight) => (
                  <button
                    key={weight}
                    onClick={() => {
                      setSelectedFontWeight(weight);
                      updateLayer(selectedTextLayer.id, { fontWeight: weight });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-micro font-bold transition-all ${
                      (selectedTextLayer.fontWeight || '400') === weight
                        ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                        : 'bg-surface-dark-2 text-gray-400 hover:text-white hover:bg-surface-dark-4'
                    }`}
                  >
                    {weight}
                  </button>
                ))}
              </div>
            </div>

            {/* Progressive disclosure for Variable Axes & Sync */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="toggle-variable-axes-btn"
                  onClick={() => setShowVariableAxes((v) => !v)}
                  aria-expanded={showVariableAxes}
                  className="text-micro font-semibold text-zinc-400 hover:text-white transition-colors"
                >
                  Variable Axes {showVariableAxes ? '-' : '+'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    useStore.getState().syncTextStyleAcrossProject(selectedTextLayer.id);
                    useStore.getState().addToast('Synced text style to matching layers across the project.', 'success');
                  }}
                  className="text-micro font-semibold text-zinc-300 hover:text-white transition-colors"
                  title="Apply this text style to all other text layers using the same font across the project"
                >
                  Sync matching
                </button>
              </div>

              {showVariableAxes && (
                <div data-testid="variable-font-axes" className="pt-2 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase">Live font axes</span>
                    {selectedTextLayer.variableAxes && (
                      <button
                        type="button"
                        onClick={() =>
                          updateLayer(selectedTextLayer.id, { variableAxes: undefined, fontWeight: '400' })
                        }
                        className="text-micro font-semibold text-gray-400 hover:text-white transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {getVariableFontAxisSpecs(selectedTextLayer.fontFamily).map((axis) => {
                    const rawVal =
                      selectedTextLayer.variableAxes?.[axis.tag] ??
                      (axis.tag === 'wght'
                        ? parseInt(selectedTextLayer.fontWeight || '400', 10) || axis.defaultValue
                        : axis.defaultValue);
                    return (
                      <div key={axis.tag} className="space-y-1">
                        <div className="flex items-center justify-between text-micro">
                          <span className="text-gray-300 font-medium">
                            {axis.label} <span className="font-mono text-gray-500 uppercase">({axis.tag})</span>
                          </span>
                          <span className="font-mono text-gray-300">{rawVal}</span>
                        </div>
                        <input
                          type="range"
                          aria-label={`Variable font axis ${axis.label}`}
                          min={axis.min}
                          max={axis.max}
                          step={axis.step}
                          value={rawVal}
                          onChange={(e) => {
                            const nextVal = parseFloat(e.target.value);
                            const nextAxes = {
                              ...(selectedTextLayer.variableAxes || {}),
                              [axis.tag]: nextVal,
                            };
                            updateLayer(selectedTextLayer.id, {
                              variableAxes: nextAxes,
                              ...(axis.tag === 'wght' ? { fontWeight: String(Math.round(nextVal)) } : {}),
                            });
                          }}
                          className="w-full accent-white h-1.5 cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Calm 3-tab bar + More popover for secondary tools */}
        <div className="relative mb-4" ref={moreTabsRef}>
          <div
            className="grid grid-cols-4 gap-1 bg-surface-dark-3 p-1 rounded-xl border border-white/10"
            role="tablist"
          >
            {(['add', 'styles', 'effects'] as const).map((tab) => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeTextTab === tab}
                onClick={() => {
                  setActiveTextTab(tab);
                  setShowMoreTextTabs(false);
                }}
                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold capitalize transition-all duration-150 cursor-pointer ${
                  activeTextTab === tab
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] border border-white'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab}
              </button>
            ))}
            <button
              type="button"
              data-testid="text-more-tabs-btn"
              onClick={() => setShowMoreTextTabs((v) => !v)}
              aria-expanded={showMoreTextTabs}
              className={`px-2 py-1.5 rounded-lg text-[10px] font-bold capitalize transition-all duration-150 cursor-pointer ${
                !(['add', 'styles', 'effects'] as const).includes(activeTextTab as any) || showMoreTextTabs
                  ? 'bg-white/15 text-white border border-white/20'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {!(['add', 'styles', 'effects'] as const).includes(activeTextTab as any) ? activeTextTab : 'More'}
            </button>
          </div>

          {showMoreTextTabs && (
            <div
              data-testid="text-more-tabs-menu"
              className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-[#141418] border border-white/15 shadow-2xl p-1.5 z-50 space-y-0.5"
            >
              {(['pairings', 'badges', 'gradient', 'path', 'spacing', 'find'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTextTab === tab}
                  onClick={() => {
                    setActiveTextTab(tab);
                    setShowMoreTextTabs(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                    activeTextTab === tab
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Add Text Tab */}
        {activeTextTab === 'add' && (
          <>
            <div className="grid grid-cols-3 gap-1.5 mb-4">
              <button
                data-testid="add-heading-btn"
                onClick={() => handleAddText({ text: 'Heading', fontSize: 68, fontWeight: '900', width: 460 })}
                className="py-2.5 px-2 bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/10 hover:border-white/30 rounded-xl text-center transition-all cursor-pointer"
              >
                <span className="block text-sm font-black text-white leading-tight">Heading</span>
                <span className="block text-[9px] text-gray-500 mt-0.5">68px</span>
              </button>
              <button
                data-testid="add-subheading-btn"
                onClick={() => handleAddText({ text: 'Subheading', fontSize: 38, fontWeight: '700' })}
                className="py-2.5 px-2 bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/10 hover:border-white/30 rounded-xl text-center transition-all cursor-pointer"
              >
                <span className="block text-xs font-bold text-gray-200 leading-tight">Subhead</span>
                <span className="block text-[9px] text-gray-500 mt-0.5">38px</span>
              </button>
              <button
                data-testid="add-body-text-btn"
                onClick={() => handleAddText({ text: 'Body text', fontSize: 22, fontWeight: '400' })}
                className="py-2.5 px-2 bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/10 hover:border-white/30 rounded-xl text-center transition-all cursor-pointer"
              >
                <span className="block text-xs font-medium text-gray-300 leading-tight">Body</span>
                <span className="block text-[9px] text-gray-500 mt-0.5">22px</span>
              </button>
            </div>

            {/* Studio Typography Lockups — 12 agency-grade visual presets */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-300">
                  Studio Text Lockups
                </span>
                <span className="text-[9px] font-bold text-zinc-200 px-1.5 py-0.5 rounded bg-white/10 border border-white/15">
                  12 PRO
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {STUDIO_TEXT_LOCKUPS.map((lockup) => (
                  <button
                    key={lockup.id}
                    type="button"
                    onClick={() => {
                      if (lockup.layerProps.fontFamily) {
                        loadFont(lockup.layerProps.fontFamily);
                      }
                      handleAddText(lockup.layerProps);
                      addToast(`Added "${lockup.label}" typography lockup`, 'success');
                    }}
                    className={`p-2.5 rounded-xl border ${lockup.bgClass} hover:scale-[1.02] hover:border-white/40 transition-all text-left group cursor-pointer overflow-hidden`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[8px] font-black uppercase tracking-wider text-gray-400">{lockup.tag}</span>
                      <Icons.Plus className="w-3 h-3 text-gray-500 group-hover:text-white transition-colors" />
                    </div>
                    <div className="h-9 flex items-center justify-center overflow-hidden">
                      <span className="text-base truncate" style={lockup.previewStyle}>
                        {lockup.previewText}
                      </span>
                    </div>
                    <div className="text-[9px] text-gray-400 truncate mt-1 text-center font-medium">{lockup.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Featured Badges Callout */}
            <div className="mb-6 p-3 bg-white/[0.04] border border-white/10 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Icons.Sparkles className="w-5 h-5 text-zinc-200 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>Curved Badges & Stamps</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-micro text-zinc-200 font-black">
                      NEW
                    </span>
                  </div>
                  <p className="text-micro text-gray-400">Vintage seals with curved arc typography</p>
                </div>
              </div>
              <button
                type="button"
                data-testid="explore-badges-btn"
                onClick={() => setActiveTextTab('badges')}
                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-micro font-bold uppercase transition-all"
              >
                Explore →
              </button>
            </div>

            {/* AI Text Generation */}
            <div className="mb-6 p-3 bg-surface-dark-3 border border-gray-700/50 rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <Icons.Magic className="w-4 h-4 text-zinc-200" />
                <span className="text-micro font-bold text-gray-400 uppercase tracking-wider">AI Text Generator</span>
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder="Describe what you want to write..."
                  value={textGenPrompt}
                  onChange={(e) => setTextGenPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleMagicText()}
                  className="flex-1 text-xs"
                />
                <Button
                  variant="primary"
                  size="sm"
                  className="shrink-0"
                  onClick={handleMagicText}
                  disabled={isGeneratingText || !textGenPrompt.trim()}
                >
                  {isGeneratingText ? (
                    <div className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <Icons.Magic className="w-3 h-3" />
                  )}
                  Generate
                </Button>
              </div>
              {isGeneratingText && (
                <div className="mt-2 flex items-center gap-2 text-micro text-zinc-300">
                  <div className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
                  <span>AI is generating text options...</span>
                </div>
              )}
              {textGenResults.length > 0 && !isGeneratingText && (
                <div className="mt-3 space-y-1.5">
                  {textGenResults.map((result, i) => (
                    <button
                      key={i}
                      onClick={() => handleAddText({ text: result, fontSize: 24, fontWeight: '400' })}
                      className="w-full text-left px-3 py-2 bg-surface-dark-1 border border-gray-700/50 rounded-lg text-xs text-gray-300 hover:border-white/30 hover:text-white transition-all"
                    >
                      {result}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 pb-10">
              {/* Text Presets Grid */}
              <h4 className="text-xs font-bold text-gray-400 uppercase mb-3">Text Effects</h4>
              <div className="grid grid-cols-2 gap-2 mb-6">
                <button
                  onClick={() =>
                    handleAddText({
                      text: 'GLOW',
                      fontSize: 60,
                      fontWeight: 'bold',
                      color: '#fff',
                      fontFamily: 'Montserrat',
                      textShadow: { color: '#00ffff', blur: 20, offsetX: 0, offsetY: 0 },
                    })
                  }
                  className="h-16 bg-[#1a1a1a] rounded-xl border border-gray-800 hover:border-cyan-500 group relative overflow-hidden flex items-center justify-center"
                >
                  <div className="absolute inset-0 bg-cyan-500/5 group-hover:bg-cyan-500/10 transition-colors"></div>
                  <span className="font-bold text-xl text-white drop-shadow-[0_0_8px_rgba(0,255,255,0.8)]">GLOW</span>
                </button>

                <button
                  onClick={() =>
                    handleAddText({
                      text: 'RETRO',
                      fontSize: 50,
                      fontWeight: 'bold',
                      color: '#ff0099',
                      fontFamily: 'Righteous',
                      textShadow: { color: '#00ffff', blur: 0, offsetX: 3, offsetY: 3 },
                    })
                  }
                  className="h-16 bg-[#1a1a1a] rounded-xl border border-gray-800 hover:border-pink-500 group relative overflow-hidden flex items-center justify-center"
                >
                  <span className="font-display font-bold text-xl text-pink-500 drop-shadow-[2px_2px_0px_#0ff]">
                    RETRO
                  </span>
                </button>

                <button
                  onClick={() =>
                    handleAddText({
                      text: '3D',
                      fontSize: 50,
                      fontWeight: '900',
                      color: '#ffd700',
                      fontFamily: 'Anton',
                      textShadow: { color: '#b8860b', blur: 0, offsetX: 1, offsetY: 1 },
                    })
                  }
                  className="h-16 bg-[#1a1a1a] rounded-xl border border-gray-800 hover:border-yellow-500 group relative overflow-hidden flex items-center justify-center"
                >
                  <span className="font-bold text-xl text-yellow-400 drop-shadow-[1px_1px_0px_#b8860b] shadow-yellow-700/50">
                    3D
                  </span>
                </button>

                <button
                  onClick={() =>
                    handleAddText({
                      text: 'HOLLOW',
                      fontSize: 50,
                      fontWeight: '900',
                      color: 'transparent',
                      styleType: 'hollow',
                      fontFamily: 'Inter',
                      textStroke: { color: '#ffffff', width: 1 },
                    })
                  }
                  className="h-16 bg-[#1a1a1a] rounded-xl border border-gray-800 hover:border-white group flex items-center justify-center"
                >
                  <span className="font-bold text-xl text-transparent [-webkit-text-stroke:1px_white]">HOLLOW</span>
                </button>

                <button
                  onClick={() =>
                    handleAddText({
                      text: 'GLITCH',
                      fontSize: 50,
                      fontWeight: 'bold',
                      color: '#fff',
                      fontFamily: 'Rubik Glitch',
                      textShadow: { color: '#f00', blur: 2, offsetX: -2, offsetY: 0 },
                    })
                  }
                  className="h-16 bg-[#1a1a1a] rounded-xl border border-gray-800 hover:border-red-500 group flex items-center justify-center"
                >
                  <span className="font-mono font-bold text-lg text-white tracking-widest">GLITCH</span>
                </button>

                <button
                  onClick={() =>
                    handleAddText({
                      text: 'NEON',
                      fontSize: 50,
                      fontWeight: 'bold',
                      color: '#ff00ff',
                      fontFamily: 'Monoton',
                      textShadow: { color: '#ff00ff', blur: 15, offsetX: 0, offsetY: 0 },
                    })
                  }
                  className="h-16 bg-[#1a1a1a] rounded-xl border border-gray-800 hover:border-fuchsia-500 group flex items-center justify-center"
                >
                  <span className="font-bold text-lg text-fuchsia-400 drop-shadow-[0_0_5px_rgba(255,0,255,0.8)]">
                    NEON
                  </span>
                </button>
              </div>

              {/* Font Pairing Suggestions */}
              {showPairings && pairingFont && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-micro font-bold text-gray-400 uppercase tracking-wider">Pairing Suggestions</h4>
                    <button
                      onClick={() => setShowPairings(false)}
                      className="text-micro text-gray-500 hover:text-white"
                    >
                      Dismiss
                    </button>
                  </div>
                  <p className="text-micro text-gray-500 mb-2">
                    Complementary fonts for <span className="text-white font-medium">{pairingFont}</span>
                  </p>
                  <div className="flex flex-col gap-2">
                    {getFontPairings(pairingFont).map((font) => (
                      <FontPreviewItem
                        key={`pairing-${font}`}
                        font={font}
                        text="Hamburgevons"
                        onClick={() =>
                          handleAddText({ text: 'Body Text', fontFamily: font, fontSize: 24, fontWeight: '400' })
                        }
                        onHover={(f) => setPreviewFontFamily(f)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Categories */}
              <div className="mb-4 overflow-x-auto custom-scrollbar pb-2">
                <div className="flex gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1.5 rounded-full text-micro font-bold whitespace-nowrap transition-colors ${activeCategory === cat ? 'bg-[#FAFAFA] text-[#0A0A0C] shadow-sm' : 'bg-surface-dark-4 text-gray-400 hover:text-white hover:bg-gray-700'}`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Search */}
              <div className="mb-4">
                <SearchInput
                  placeholder="Search fonts..."
                  value={fontSearch}
                  onChange={(val) => setFontSearch(val)}
                  onClear={() => setFontSearch('')}
                  className="py-2 text-xs bg-surface-dark-0/40 border-white/10"
                />
              </div>

              {/* My Fonts Section */}
              {activeCategory === 'My Fonts' && (
                <div className="mb-6">
                  <button
                    onClick={() => fontInputRef.current?.click()}
                    className="w-full py-4 border-2 border-dashed border-gray-700 rounded-xl hover:border-white/40 transition-colors flex flex-col items-center justify-center gap-2 mb-4 bg-white/[0.03]"
                  >
                    <Icons.Uploads className="w-6 h-6 text-zinc-300" />
                    <div className="text-center">
                      <span className="text-xs font-bold text-white block">Upload Custom Font</span>
                      <span className="text-micro text-gray-500">Supports OTF, TTF, WOFF</span>
                    </div>
                  </button>
                  <input
                    type="file"
                    ref={fontInputRef}
                    className="hidden"
                    accept=".otf,.ttf,.woff,.woff2"
                    onChange={(e) => {
                      handleFontUpload(e);
                      // Reset so selecting the same file again re-triggers onChange
                      e.target.value = '';
                    }}
                  />
                  <div className="flex flex-col gap-2">
                    {customFonts.map((font) => (
                      <FontPreviewItem
                        key={`custom-${font}`}
                        font={font}
                        text="Hamburgevons"
                        onClick={() => handleAddText({ text: 'Your Text', fontFamily: font, fontSize: 32 })}
                        onHover={(f) => setPreviewFontFamily(f)}
                      />
                    ))}
                    {customFonts.length === 0 && (
                      <p className="text-micro text-muted-light text-center py-8">
                        You haven&apos;t uploaded any custom fonts yet.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Recent Fonts */}
              {recentFonts.length > 0 && !fontSearch && activeCategory === 'All' && (
                <div className="mb-6">
                  <h4 className="text-micro font-bold text-gray-400 uppercase mb-2 tracking-wider">Recently Used</h4>
                  <div className="flex flex-col gap-2">
                    {recentFonts.map((font) => (
                      <FontPreviewItem
                        key={`recent-${font}`}
                        font={font}
                        text="Hamburgevons"
                        onClick={() => handleAddText({ text: 'Your Text', fontFamily: font, fontSize: 32 })}
                        onHover={(f) => setPreviewFontFamily(f)}
                      />
                    ))}
                  </div>
                  <div className="h-px bg-gray-800 my-4"></div>
                </div>
              )}

              {/* Font List */}
              <div className="flex flex-col gap-2 pb-20">
                {filteredFonts.length > 0 ? (
                  filteredFonts.map((font: string) => (
                    <FontPreviewItem
                      key={font}
                      font={font}
                      text="Hamburgevons"
                      onClick={() => handleAddText({ text: 'Your Text', fontFamily: font, fontSize: 32 })}
                      onHover={(f) => setPreviewFontFamily(f)}
                    />
                  ))
                ) : (
                  <div className="text-center py-10 opacity-40">
                    <p className="text-xs">No fonts found</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Typography Pairings Tab */}
        {activeTextTab === 'pairings' && <TypographyPairingsPanel />}

        {/* Badges Tab */}
        {activeTextTab === 'badges' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Icons.Award className="w-3.5 h-3.5 text-zinc-200" />
                <label className="text-micro font-black text-white uppercase tracking-widest">
                  Badge & Stamp Generator
                </label>
              </div>
              <span className="text-micro font-bold text-zinc-300 font-mono">4 Archetypes</span>
            </div>

            <p className="text-micro text-gray-400 leading-relaxed">
              1-click multi-layer circular stamp and emblem generator with coordinated curved arc typography and
              concentric borders.
            </p>

            <div className="grid grid-cols-1 gap-3">
              {BADGE_PRESETS.map((badge) => (
                <div
                  key={badge.id}
                  data-testid={`badge-card-${badge.id}`}
                  className="p-3 bg-surface-dark-3 border border-white/10 hover:border-white/30 rounded-xl space-y-2.5 transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0 text-zinc-200">
                        {badge.id === 'classicStamp' ? (
                          <Icons.Award className="w-3.5 h-3.5" />
                        ) : badge.id === 'retroDiner' ? (
                          <Icons.Star className="w-3.5 h-3.5" />
                        ) : badge.id === 'athleticCrest' ? (
                          <Icons.Shield className="w-3.5 h-3.5" />
                        ) : (
                          <Icons.Sparkles className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{badge.name}</h4>
                        <span className="text-micro font-bold text-gray-500 uppercase tracking-wider">
                          {badge.category} • {badge.fontFamily}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`add-badge-btn-${badge.id}`}
                      onClick={() => handleAddBadge(badge)}
                      className="px-3 py-1.5 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] rounded-lg text-micro font-black uppercase tracking-wider transition-all shadow-sm"
                    >
                      Add Emblem +
                    </button>
                  </div>

                  {/* Micro Preview of Badge Content */}
                  <div
                    className="p-2.5 rounded-lg border flex flex-col items-center justify-center text-center select-none"
                    style={{
                      backgroundColor: badge.secondaryColor,
                      borderColor: badge.primaryColor,
                    }}
                  >
                    <span
                      className="text-micro font-black tracking-widest uppercase"
                      style={{ color: badge.primaryColor, fontFamily: badge.fontFamily }}
                    >
                      {badge.topText}
                    </span>
                    <span
                      className="text-base font-black tracking-wider uppercase my-0.5"
                      style={{ color: badge.primaryColor, fontFamily: badge.fontFamily }}
                    >
                      {badge.centerText}
                    </span>
                    <span
                      className="text-micro font-bold tracking-widest uppercase opacity-80"
                      style={{ color: badge.primaryColor, fontFamily: badge.fontFamily }}
                    >
                      {badge.bottomText}
                    </span>
                  </div>

                  <p className="text-micro text-gray-400">{badge.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Styles Tab */}
        {activeTextTab === 'styles' && (
          <TextStylesPanel
            currentStyle={selectedTextStyle || undefined}
            onApplyStyle={(style) => {
              setSelectedTextStyle(style);
              if (selectedTextLayer) {
                updateLayer(selectedTextLayer.id, {
                  fontFamily: style.fontFamily,
                  fontSize: style.fontSize,
                  fontWeight: style.fontWeight,
                  fontStyle: style.fontStyle,
                  color: style.color,
                  textAlign: style.textAlign,
                  letterSpacing: style.letterSpacing,
                  lineHeight: style.lineHeight,
                  textTransform: style.textTransform,
                });
              } else {
                handleAddText({
                  text: 'Styled Text',
                  fontFamily: style.fontFamily,
                  fontSize: style.fontSize,
                  fontWeight: style.fontWeight,
                  fontStyle: style.fontStyle,
                  color: style.color,
                  textAlign: style.textAlign,
                  letterSpacing: style.letterSpacing,
                  lineHeight: style.lineHeight,
                  textTransform: style.textTransform,
                });
              }
            }}
            onSaveStyle={(_name, _style) => {
              // Save style logic
            }}
          />
        )}

        {/* Gradient Tab */}
        {activeTextTab === 'gradient' && (
          <TextGradientEditor
            gradient={textGradient}
            onChange={(gradient) => {
              setTextGradient(gradient);
              if (selectedTextLayer) {
                updateLayer(selectedTextLayer.id, { gradient });
              }
            }}
          />
        )}

        {/* Effects Tab */}
        {activeTextTab === 'effects' && (
          <TextEffectsPanel
            effects={
              selectedTextLayer
                ? {
                    ...textEffects,
                    color: selectedTextLayer.color,
                    gradient: selectedTextLayer.gradient,
                    depthColor: selectedTextLayer.depthColor,
                    surfaceEffect: selectedTextLayer.surfaceEffect,
                    fontSize: selectedTextLayer.fontSize,
                    styleType: selectedTextLayer.styleType,
                    warpStyle: selectedTextLayer.warpStyle,
                    curve: selectedTextLayer.curve,
                    depth: selectedTextLayer.depth,
                    neonGlow: selectedTextLayer.neonGlow,
                    textShadow: selectedTextLayer.textShadow,
                    textStroke: selectedTextLayer.textStroke,
                    warpParams: (selectedTextLayer as any).warpParams,
                  }
                : textEffects
            }
            onChange={(effects) => {
              setTextEffects(effects);
              if (selectedTextLayer) {
                updateLayer(selectedTextLayer.id, effects as Partial<TextLayer>);
              }
            }}
          />
        )}

        {/* Path Tab */}
        {activeTextTab === 'path' && (
          <TextOnPath
            onApply={(options) => {
              handleAddText({
                text: options.text,
                fontSize: 36,
                fontWeight: 'bold',
                warpStyle: (options.path === 'arc' || options.path === 'circle' ? 'arc' : 'wave') as any,
                curve: options.curvature || 50,
              });
              addToast(`Added curved text: "${options.text}"`, 'success');
            }}
          />
        )}

        {/* Find Tab */}
        {activeTextTab === 'find' && <FindReplaceText />}

        {/* Spacing Tab */}
        {activeTextTab === 'spacing' && <TextSpacingControls selectedLayer={selectedTextLayer || undefined} />}
      </div>
    </div>
  );
};

export default function TextPanelWrapped() {
  return (
    <PanelErrorBoundary panelName="Text">
      <TextPanel />
    </PanelErrorBoundary>
  );
}
