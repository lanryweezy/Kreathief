import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Icons, FONT_FAMILIES, FONT_CATEGORIES } from '../../constants';
import { TextLayer } from '../../types';
import { loadFont, registerCustomFont, getVariableFontAxisSpecs } from '../../services/FontLoader';
import { useStore } from '../../store/useStore';
import { log } from '../../utils/log';
import { fuzzyMatch } from '../../utils/search';
import { PanelHeader } from './PanelHeader';
import { TextEffectsPanel } from './TextEffectsPanel';
import { TypographyPairingsPanel } from './TypographyPairingsPanel';
import { SearchInput } from '../SearchInput';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import {
  BADGE_PRESETS,
  BadgeConfig,
  generateBadgeLayers,
  generateStampImageLayer,
  renderBadgeToSvgString,
} from '../../services/badgePathGenerator';
import { CurvedBadgeStudio } from './text/CurvedBadgeStudio';
import { normalizeHexColor } from '../../utils/editableSvgElement';

const ALL_FONTS = FONT_FAMILIES;

interface QuickTextEffect {
  id: string;
  label: string;
  previewText: string;
  previewKind?: 'arc';
  previewStyle: React.CSSProperties;
  layerProps: Partial<TextLayer>;
}

const QUICK_TEXT_EFFECTS: QuickTextEffect[] = [
  {
    id: 'fx-glow',
    label: 'Glow',
    previewText: 'GLOW',
    previewStyle: {
      fontFamily: 'Montserrat, sans-serif',
      fontWeight: 800,
      fontSize: '18px',
      color: '#FFFFFF',
      textShadow: '0 0 12px rgba(0,255,255,0.85)',
      letterSpacing: '0.06em',
    },
    layerProps: {
      text: 'GLOW',
      fontSize: 64,
      fontWeight: '800',
      color: '#FFFFFF',
      fontFamily: 'Montserrat',
      letterSpacing: 3,
      textShadow: { color: '#00ffff', blur: 20, offsetX: 0, offsetY: 0 },
    },
  },
  {
    id: 'fx-retro',
    label: 'Retro',
    previewText: 'RETRO',
    previewStyle: {
      fontFamily: 'Righteous, sans-serif',
      fontWeight: 700,
      fontSize: '18px',
      color: '#FF1E8E',
      textShadow: '2px 2px 0px #00F0FF',
    },
    layerProps: {
      text: 'RETRO',
      fontSize: 60,
      fontWeight: '700',
      color: '#FF1E8E',
      fontFamily: 'Righteous',
      textShadow: { color: '#00F0FF', blur: 0, offsetX: 3, offsetY: 3 },
    },
  },
  {
    id: 'fx-3d-echo',
    label: '3D Echo',
    previewText: '3D ECHO',
    previewStyle: {
      fontFamily: 'Space Grotesk, sans-serif',
      fontWeight: 900,
      fontSize: '17px',
      color: '#FFFBEB',
      textShadow: '2px 2px 0px #DC2626, 4px 4px 0px #7F1D1D',
    },
    layerProps: {
      text: '3D ECHO',
      fontSize: 78,
      fontWeight: '900',
      color: '#FFFBEB',
      fontFamily: 'Space Grotesk',
      styleType: 'echo',
      depth: 10,
      depthColor: '#DC2626',
      textTransform: 'uppercase',
    },
  },
  {
    id: 'fx-hollow',
    label: 'Hollow',
    previewText: 'HOLLOW',
    previewStyle: {
      fontFamily: 'Inter, sans-serif',
      fontWeight: 900,
      fontSize: '18px',
      color: 'transparent',
      WebkitTextStroke: '1px #FFFFFF',
      letterSpacing: '0.04em',
    },
    layerProps: {
      text: 'HOLLOW',
      fontSize: 64,
      fontWeight: '900',
      color: 'transparent',
      styleType: 'hollow',
      fontFamily: 'Inter',
      textStroke: { color: '#FFFFFF', width: 1.5 },
    },
  },
  {
    id: 'fx-luxury',
    label: 'Luxury',
    previewText: 'LUXURY',
    previewStyle: {
      fontFamily: 'Playfair Display, serif',
      fontWeight: 700,
      fontSize: '16px',
      color: '#D4AF37',
      letterSpacing: '0.18em',
    },
    layerProps: {
      text: 'MAISON',
      fontSize: 76,
      fontWeight: '700',
      color: '#D4AF37',
      fontFamily: 'Playfair Display',
      letterSpacing: 10,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'fx-neon',
    label: 'Neon',
    previewText: 'NEON',
    previewStyle: {
      fontFamily: 'Monoton, sans-serif',
      fontWeight: 400,
      fontSize: '17px',
      color: '#F472B6',
      textShadow: '0 0 10px rgba(236,72,153,0.9)',
      letterSpacing: '0.08em',
    },
    layerProps: {
      text: 'NEON',
      fontSize: 64,
      fontWeight: '700',
      color: '#F472B6',
      fontFamily: 'Monoton',
      textShadow: { color: '#EC4899', blur: 16, offsetX: 0, offsetY: 0 },
    },
  },
  {
    id: 'fx-glitch',
    label: 'Glitch',
    previewText: 'GLITCH',
    previewStyle: {
      fontFamily: 'Rubik Glitch, monospace',
      fontWeight: 700,
      fontSize: '17px',
      color: '#FFFFFF',
      textShadow: '-2px 0 #FF2A55, 2px 0 #00F0FF',
      letterSpacing: '0.08em',
    },
    layerProps: {
      text: 'GLITCH',
      fontSize: 60,
      fontWeight: '700',
      color: '#FFFFFF',
      fontFamily: 'Rubik Glitch',
      textShadow: { color: '#FF2A55', blur: 2, offsetX: -3, offsetY: 0 },
    },
  },
  {
    id: 'fx-arched',
    label: 'Arched',
    previewText: 'ARCHED',
    previewKind: 'arc',
    previewStyle: {
      fontFamily: 'Bebas Neue, sans-serif',
      fontWeight: 700,
      fontSize: '18px',
      color: '#E4E4E7',
      letterSpacing: '0.14em',
    },
    layerProps: {
      text: 'ESTABLISHED',
      fontSize: 72,
      fontWeight: '700',
      color: '#FFFFFF',
      fontFamily: 'Bebas Neue',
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
  text,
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
  const displaySample = text || font;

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
      type="button"
      onClick={onClick}
      onMouseEnter={() => onHover(font)}
      onMouseLeave={() => onHover(null)}
      className="w-full text-left px-3 py-2.5 bg-[#141418] border border-white/[0.07] rounded-xl hover:border-white/25 hover:bg-[#1A1A20] transition-colors group overflow-hidden relative cursor-pointer"
    >
      <div className="flex justify-between items-center gap-2 relative z-10">
        <span
          className="text-[17px] text-zinc-100 truncate transition-opacity duration-300"
          style={{ fontFamily: loaded ? font : 'inherit', opacity: loaded ? 1 : 0.55 }}
        >
          {displaySample}
        </span>
        <Icons.Plus className="w-3.5 h-3.5 text-zinc-500 opacity-0 group-hover:opacity-100 group-hover:text-white transition-opacity shrink-0" />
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
  const [activeTextTab, setActiveTextTab] = useState<'add' | 'effects' | 'badges' | 'pairings'>('add');
  const [textEffects, setTextEffects] = useState<any>({});
  const [showVariableAxes, setShowVariableAxes] = useState(false);
  const fontInputRef = useRef<HTMLInputElement>(null);

  const handleAddBadge = (badge: BadgeConfig) => {
    const currentArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
    const width = currentArtboard?.width || 1080;
    const height = currentArtboard?.height || 1080;
    const layers = generateBadgeLayers(badge, width, height);
    const groupMarker = layers.find((l) => l.type === 'group');
    const st = useStore.getState();
    st.saveToHistory?.();
    layers.forEach((l) => addLayer(l));
    st.setSelectedLayerIds?.(groupMarker ? [groupMarker.id] : layers.map((l) => l.id));
    addToast(`Added editable "${badge.name}" seal (${layers.length - 1} grouped layers).`, 'success');
  };

  const handleAddBadgeStamp = (badge: BadgeConfig) => {
    const currentArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
    const width = currentArtboard?.width || 1080;
    const height = currentArtboard?.height || 1080;
    const stampLayer = generateStampImageLayer(badge, width, height);
    const st = useStore.getState();
    st.saveToHistory?.();
    addLayer(stampLayer);
    st.setSelectedLayerIds?.([stampLayer.id]);
    addToast(`Stamped "${badge.name}" as a crisp 1-layer vector SVG.`, 'success');
  };

  const badgeCalloutPreviewMarkup = useMemo(() => renderBadgeToSvgString(BADGE_PRESETS[0]!, 'callout_mini'), []);

  const selectedLayerId =
    selectedLayerIds && selectedLayerIds.length > 0 ? selectedLayerIds[selectedLayerIds.length - 1] : null;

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

  const handleAddText = (style: Partial<TextLayer>) => {
    if (style.fontFamily) {
      void loadFont(style.fontFamily);
    }
    addTextLayer(style);
    if (style.fontFamily) {
      setRecentFonts((prev) => {
        const filtered = prev.filter((f) => f !== style.fontFamily);
        const updated = [style.fontFamily!, ...filtered].slice(0, 5);
        try {
          localStorage.setItem('kreathief_recent_fonts', JSON.stringify(updated));
        } catch {
          // Ignore storage quota errors
        }
        return updated;
      });
    }
  };

  const filteredFonts = useMemo(() => {
    if (activeCategory === 'My Fonts') {
      return customFonts;
    }
    let fonts = activeCategory === 'All' ? ALL_FONTS : (FONT_CATEGORIES as any)[activeCategory] || [];
    if (fontSearch) {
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
      addToast(`Font "${fontName}" uploaded successfully.`, 'success');
    } catch (err) {
      log.error('[TextPanel] Font upload failed', err, { fileName: file.name });
      addToast('Font upload failed. The file may be corrupted or invalid.', 'error');
    }
  };

  return (
    <div data-testid="text-panel" className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader title="Text" icon={<Icons.Text className="w-5 h-5" />} />
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar flex flex-col">
        {/* Selected Text Quick Controls — shown only when a text layer is active */}
        {selectedTextLayer && (
          <div className="mb-4 p-3 rounded-xl bg-surface-dark-3 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-micro font-bold text-zinc-300 uppercase tracking-wider">Color</label>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-zinc-400 uppercase">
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
              <label className="text-micro font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">Weight</label>
              <div className="flex flex-wrap gap-1.5">
                {['300', '400', '500', '600', '700', '900'].map((weight) => (
                  <button
                    key={weight}
                    type="button"
                    onClick={() => updateLayer(selectedTextLayer.id, { fontWeight: weight })}
                    className={`px-2.5 py-1 rounded-lg text-micro font-bold transition-all cursor-pointer ${
                      (selectedTextLayer.fontWeight || '400') === weight
                        ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                        : 'bg-surface-dark-2 text-zinc-400 hover:text-white hover:bg-surface-dark-4'
                    }`}
                  >
                    {weight}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="toggle-variable-axes-btn"
                  onClick={() => setShowVariableAxes((v) => !v)}
                  aria-expanded={showVariableAxes}
                  className="text-micro font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  Variable Axes {showVariableAxes ? '-' : '+'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    useStore.getState().syncTextStyleAcrossProject(selectedTextLayer.id);
                    useStore.getState().addToast('Synced text style to matching layers across the project.', 'success');
                  }}
                  className="text-micro font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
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
                        className="text-micro font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer"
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
                          <span className="text-zinc-300 font-medium">
                            {axis.label} <span className="font-mono text-zinc-500 uppercase">({axis.tag})</span>
                          </span>
                          <span className="font-mono text-zinc-300">{rawVal}</span>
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

        {/* Clear 4-tab switcher — zero hidden overflow menu */}
        <div
          className="grid grid-cols-4 gap-1 bg-surface-dark-3 p-1 rounded-xl border border-white/10 mb-4 shrink-0"
          role="tablist"
        >
          {(
            [
              { id: 'add', label: 'Add' },
              { id: 'effects', label: 'Effects' },
              { id: 'badges', label: 'Seals' },
              { id: 'pairings', label: 'Pairings' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTextTab === tab.id}
              onClick={() => setActiveTextTab(tab.id)}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                activeTextTab === tab.id
                  ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Add Tab: Hierarchy + Unified Text Effects + Seals shortcut + Fonts */}
        {activeTextTab === 'add' && (
          <div className="space-y-5 pb-12">
            {/* Heading / Subhead / Body */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="add-heading-btn"
                onClick={() => handleAddText({ text: 'Heading', fontSize: 68, fontWeight: '900', width: 460 })}
                className="py-2.5 px-2 bg-[#141418] hover:bg-[#1A1A20] border border-white/[0.08] hover:border-white/25 rounded-xl text-center transition-colors cursor-pointer"
              >
                <span className="block text-sm font-black text-white leading-tight">Heading</span>
                <span className="block text-[9px] text-zinc-500 mt-0.5">68px</span>
              </button>
              <button
                type="button"
                data-testid="add-subheading-btn"
                onClick={() => handleAddText({ text: 'Subheading', fontSize: 38, fontWeight: '700' })}
                className="py-2.5 px-2 bg-[#141418] hover:bg-[#1A1A20] border border-white/[0.08] hover:border-white/25 rounded-xl text-center transition-colors cursor-pointer"
              >
                <span className="block text-xs font-bold text-zinc-200 leading-tight">Subhead</span>
                <span className="block text-[9px] text-zinc-500 mt-0.5">38px</span>
              </button>
              <button
                type="button"
                data-testid="add-body-text-btn"
                onClick={() => handleAddText({ text: 'Body text', fontSize: 22, fontWeight: '400' })}
                className="py-2.5 px-2 bg-[#141418] hover:bg-[#1A1A20] border border-white/[0.08] hover:border-white/25 rounded-xl text-center transition-colors cursor-pointer"
              >
                <span className="block text-xs font-medium text-zinc-300 leading-tight">Body</span>
                <span className="block text-[9px] text-zinc-500 mt-0.5">22px</span>
              </button>
            </div>

            {/* Unified Text Effects (Clean Specimen Tiles) */}
            <div data-testid="text-effects-quick-grid">
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Text Effects</h4>
                <button
                  type="button"
                  onClick={() => setActiveTextTab('effects')}
                  className="text-[11px] font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  Customize
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_TEXT_EFFECTS.map((effect) => (
                  <button
                    key={effect.id}
                    type="button"
                    title={`Add ${effect.label} text`}
                    onClick={() => handleAddText(effect.layerProps)}
                    className="h-14 bg-[#141418] hover:bg-[#1B1B22] rounded-xl border border-white/[0.08] hover:border-white/25 flex items-center justify-center px-2 overflow-hidden transition-colors cursor-pointer"
                  >
                    {effect.previewKind === 'arc' ? (
                      <svg viewBox="0 0 140 44" className="w-28 h-10 overflow-visible" aria-hidden="true">
                        <defs>
                          <path id="text-panel-arc-preview" d="M 12 36 Q 70 8 128 36" fill="none" />
                        </defs>
                        <text
                          fill="#E4E4E7"
                          fontSize="14"
                          fontWeight="700"
                          letterSpacing="2.4"
                          style={{ fontFamily: 'Bebas Neue, sans-serif' }}
                        >
                          <textPath href="#text-panel-arc-preview" startOffset="50%" textAnchor="middle">
                            {effect.previewText}
                          </textPath>
                        </text>
                      </svg>
                    ) : (
                      <span className="truncate select-none" style={effect.previewStyle}>
                        {effect.previewText}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Curved Seals & Stamps Compact Shortcut */}
            <button
              type="button"
              data-testid="explore-badges-btn"
              onClick={() => setActiveTextTab('badges')}
              className="w-full p-2.5 bg-[#141418] hover:bg-[#1B1B22] border border-white/[0.08] hover:border-white/25 rounded-xl flex items-center justify-between gap-3 text-left transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg bg-black/50 border border-white/10 flex items-center justify-center p-0.5 shrink-0 [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: badgeCalloutPreviewMarkup }}
                />
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-zinc-100 truncate">Curved Seals &amp; Stamps</span>
                  <span className="block text-[10px] text-zinc-500 truncate">Wax seals, stitch patches, stamps</span>
                </div>
              </div>
              <Icons.ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
            </button>

            {/* Fonts Library */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Fonts</h4>
                <button
                  type="button"
                  onClick={() => fontInputRef.current?.click()}
                  className="text-[11px] font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  Upload font
                </button>
                <input
                  type="file"
                  ref={fontInputRef}
                  className="hidden"
                  accept=".otf,.ttf,.woff,.woff2"
                  onChange={(e) => {
                    void handleFontUpload(e);
                    e.target.value = '';
                  }}
                />
              </div>

              <SearchInput
                placeholder="Search fonts..."
                value={fontSearch}
                onChange={(val) => setFontSearch(val)}
                onClear={() => setFontSearch('')}
                className="py-2 text-xs bg-surface-dark-0/40 border-white/10"
              />

              <div className="overflow-x-auto custom-scrollbar pb-1">
                <div className="flex gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        activeCategory === cat
                          ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                          : 'bg-surface-dark-3 text-zinc-400 hover:text-white hover:bg-surface-dark-4'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {activeCategory === 'My Fonts' && customFonts.length === 0 && (
                <button
                  type="button"
                  onClick={() => fontInputRef.current?.click()}
                  className="w-full py-5 border border-dashed border-white/15 rounded-xl hover:border-white/30 transition-colors flex flex-col items-center justify-center gap-1.5 bg-white/[0.02] cursor-pointer"
                >
                  <Icons.Uploads className="w-5 h-5 text-zinc-400" />
                  <span className="text-xs font-medium text-zinc-200">Upload OTF, TTF, WOFF, or WOFF2</span>
                </button>
              )}

              {recentFonts.length > 0 && !fontSearch && activeCategory === 'All' && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">Recent</span>
                  <div className="flex flex-col gap-1.5">
                    {recentFonts.map((font) => (
                      <FontPreviewItem
                        key={`recent-${font}`}
                        font={font}
                        onClick={() => handleAddText({ text: 'Your Text', fontFamily: font, fontSize: 32 })}
                        onHover={(f) => setPreviewFontFamily(f)}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                {filteredFonts.length > 0 ? (
                  filteredFonts.map((font: string) => (
                    <FontPreviewItem
                      key={font}
                      font={font}
                      onClick={() => handleAddText({ text: 'Your Text', fontFamily: font, fontSize: 32 })}
                      onHover={(f) => setPreviewFontFamily(f)}
                    />
                  ))
                ) : (
                  <div className="text-center py-8 text-xs text-zinc-500">No fonts found</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Effects Tab */}
        {activeTextTab === 'effects' && (
          <div className="space-y-3 pb-12">
            {!selectedTextLayer && (
              <p className="text-[11px] text-zinc-400 bg-[#141418] border border-white/[0.08] rounded-xl px-3 py-2.5">
                Select a text layer on the canvas to adjust its fill, shadow, outline, or warp.
              </p>
            )}
            <TextEffectsPanel
              embedded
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
          </div>
        )}

        {/* Seals Tab */}
        {activeTextTab === 'badges' && (
          <CurvedBadgeStudio onAddEditableBadge={handleAddBadge} onAddVectorStamp={handleAddBadgeStamp} />
        )}

        {/* Pairings Tab */}
        {activeTextTab === 'pairings' && <TypographyPairingsPanel />}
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
