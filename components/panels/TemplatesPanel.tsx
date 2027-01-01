import React, { useMemo, useState } from 'react';
import { AppMode, AspectRatio, ShapeLayer } from '../../types';
import { useStore } from '../../store/useStore';
import { fuzzyMatch } from '../../utils/search';
import { Icons } from '../../constants';
import { STARTER_TEMPLATES } from '../../data/templates';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { ConfirmModal } from '../modals/ConfirmModal';
import { Input } from '../Input';
import { PanelHeader } from './PanelHeader';
import { TemplatePreview } from '../TemplatePreview';
import { SmartTemplatesPanel } from './SmartTemplatesPanel';
import { AIGenerateModal } from '../modals/AIGenerateModal';
import { smartTemplateService } from '../../services/smartTemplateService';
import { createProjectFromTemplate } from '../../data/templates';
import { TEMPLATE_COLOR_THEMES, COLOR_THEME_VIBES, type ColorThemeVibe } from '../../data/templateColorThemes';
import { generateStyleTemplates, type StyleTemplate } from '../../services/styleTemplateGenerator';
import {
  STYLE_CATEGORIES,
  getAllStyles,
  getStylesByCategory,
  searchStyles,
  type StyleCategory,
} from '../../services/designStyleDatabase';

interface TemplatesPanelProps {
  setPrompt: (s: string) => void;
  setAspectRatio: (a: AspectRatio) => void;
  onSetMode: (m: AppMode) => void;
  onApplyLayout?: (shapes: Partial<ShapeLayer>[]) => void;
  onApplyTemplate?: (templateId: string, confirmReplace?: boolean) => void;
  onApplyTheme?: (colors: string[]) => void;
}

const DESIGN_CATEGORIES = [
  { id: 'All', label: 'All Designs', icon: Icons.Grid, color: 'from-gray-700 to-gray-900' },
  {
    id: 'Studio Masterpieces',
    label: 'Studio Masterpieces',
    icon: Icons.Magic,
    color: 'bg-white/[0.1]',
  },
  { id: 'New Year 2027', label: 'New Year 2027', icon: Icons.Sparkles, color: 'bg-white/[0.1]' },
  { id: 'Anti-Slop 2027', label: 'Anti-Slop 2027', icon: Icons.Scissors, color: 'bg-white/[0.1]' },
  { id: 'Album Art & Music', label: 'Album Art & Music', icon: Icons.Disc, color: 'bg-white/[0.1]' },
  { id: 'African Market', label: 'African Market', icon: Icons.Globe, color: 'bg-white/[0.1]' },
  { id: 'Church & Gospel', label: 'Church & Gospel', icon: Icons.Sparkles, color: 'bg-white/[0.1]' },
  { id: 'Club & Nightlife', label: 'Club & Nightlife', icon: Icons.Sparkles, color: 'bg-white/[0.1]' },
  { id: 'Food & QSR', label: 'Food & QSR', icon: Icons.Star, color: 'bg-white/[0.1]' },
  { id: 'Streetwear', label: 'Streetwear', icon: Icons.Zap, color: 'bg-white/[0.1]' },
  { id: 'Real Estate', label: 'Real Estate', icon: Icons.Home, color: 'bg-white/[0.1]' },
  { id: 'Fintech & Crypto', label: 'Fintech & Crypto', icon: Icons.TrendingUp, color: 'bg-white/[0.1]' },
  { id: 'Christmas', label: 'Christmas & Holiday', icon: Icons.Sparkles, color: 'bg-white/[0.1]' },
  { id: 'Social', label: 'Social Media', icon: Icons.Image, color: 'bg-white/[0.1]' },
  { id: 'Business', label: 'Business', icon: Icons.Briefcase, color: 'bg-white/[0.1]' },
  { id: 'Video', label: 'Video & Thumbnails', icon: Icons.Monitor, color: 'bg-white/[0.1]' },
  { id: 'Personal', label: 'Personal', icon: Icons.User, color: 'bg-white/[0.1]' },
];

export const TemplatesPanel: React.FC<TemplatesPanelProps> = ({
  setPrompt: _setPrompt,
  setAspectRatio: _setAspectRatio,
  onSetMode: _onSetMode,
  onApplyLayout,
  onApplyTemplate,
  onApplyTheme,
}) => {
  const [category, setCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showReplaceWarning, setShowReplaceWarning] = useState(true);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<'starter' | 'styles' | 'smart'>('starter');
  const [showAiGenerator, setShowAiGenerator] = useState(false);
  const [styleFormat, setStyleFormat] = useState<'instagram' | 'story' | 'presentation'>('instagram');
  const [styleCategory, setStyleCategory] = useState<StyleCategory | 'all'>('all');
  const [visibleStylesLimit, setVisibleStylesLimit] = useState(15);
  const [visibleStarterLimit, setVisibleStarterLimit] = useState(20);
  const [showAllThemes, setShowAllThemes] = useState(false);
  const [themeVibe, setThemeVibe] = useState<ColorThemeVibe>('all');
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const favoriteTemplates = useStore((state) => state.favoriteTemplates);
  const initializeProject = useStore((state) => state.initializeProject);

  const filteredStyleEntries = useMemo(() => {
    if (searchQuery.trim()) {
      return searchStyles(searchQuery.trim());
    }
    if (styleCategory === 'all') {
      return getAllStyles();
    }
    return getStylesByCategory(styleCategory);
  }, [searchQuery, styleCategory]);

  const handleApplyStyleTemplate = (tmpl: StyleTemplate) => {
    const applyFn = () => {
      const now = new Date().toISOString();
      initializeProject({
        id: `proj_${Date.now()}`,
        name: tmpl.name,
        createdAt: now,
        updatedAt: now,
        state: {
          canvasSize: { width: tmpl.width, height: tmpl.height },
          canvasBackgroundColor: tmpl.backgroundColor,
          canvasFilters: {
            brightness: 100,
            contrast: 100,
            saturation: 100,
            blur: 0,
            opacity: 1,
            vignette: 0,
            sepia: 0,
            grayscale: 0,
            hueRotate: 0,
          },
          activeArtboardId: 'artboard-1',
          artboards: [
            {
              id: 'artboard-1',
              name: tmpl.name,
              x: 0,
              y: 0,
              width: tmpl.width,
              height: tmpl.height,
              backgroundColor: tmpl.backgroundColor,
              backgroundGradient: tmpl.backgroundGradient,
              layers: tmpl.layers,
              isLocked: false,
              isVisible: true,
              opacity: 1,
            },
          ],
        } as any,
      } as any);
    };

    if (!showReplaceWarning || (typeof window !== 'undefined' && (window as any).VITE_QA_BYPASS)) {
      applyFn();
    } else {
      setConfirmModal({
        isOpen: true,
        title: 'Apply Style Template?',
        message: `Apply "${tmpl.name}"? This will replace your current canvas.`,
        onConfirm: applyFn,
      });
    }
  };

  const filteredThemes = useMemo(() => {
    if (themeVibe === 'all') {
      return TEMPLATE_COLOR_THEMES;
    }
    return TEMPLATE_COLOR_THEMES.filter((t) => t.vibe === themeVibe);
  }, [themeVibe]);

  const visibleThemes = useMemo(
    () => (showAllThemes ? filteredThemes : filteredThemes.slice(0, 12)),
    [showAllThemes, filteredThemes]
  );

  const activeCategoryLabel = DESIGN_CATEGORIES.find((c) => c.id === category)?.label || 'All Designs';

  const grids = [
    {
      name: '2-Up Horizontal',
      icon: Icons.LayoutRow,
      shapes: [
        { type: 'rectangle', x: 20, y: 20, width: 226, height: 472, color: '#2a2a2a' },
        { type: 'rectangle', x: 266, y: 20, width: 226, height: 472, color: '#2a2a2a' },
      ],
    },
    {
      name: '3-Column',
      icon: Icons.LayoutCol,
      shapes: [
        { type: 'rectangle', x: 20, y: 20, width: 144, height: 472, color: '#2a2a2a' },
        { type: 'rectangle', x: 184, y: 20, width: 144, height: 472, color: '#333' },
        { type: 'rectangle', x: 348, y: 20, width: 144, height: 472, color: '#2a2a2a' },
      ],
    },
    {
      name: 'Hero Split',
      icon: Icons.LayoutRow,
      shapes: [
        { type: 'rectangle', x: 20, y: 20, width: 472, height: 226, color: '#222' },
        { type: 'rectangle', x: 20, y: 266, width: 226, height: 226, color: '#333' },
        { type: 'rectangle', x: 266, y: 266, width: 226, height: 226, color: '#444' },
      ],
    },
    {
      name: 'Grid 4',
      icon: Icons.Grid,
      shapes: [
        { type: 'rectangle', x: 20, y: 20, width: 226, height: 226, color: '#2a2a2a' },
        { type: 'rectangle', x: 266, y: 20, width: 226, height: 226, color: '#333' },
        { type: 'rectangle', x: 20, y: 266, width: 226, height: 226, color: '#333' },
        { type: 'rectangle', x: 266, y: 266, width: 226, height: 226, color: '#2a2a2a' },
      ],
    },
    { name: 'Golden Vertical', shortLabel: 'Golden V', icon: Icons.LayoutCol, layout: 'golden_v' },
    { name: 'Golden Horizontal', shortLabel: 'Golden H', icon: Icons.LayoutRow, layout: 'golden_h' },
    { name: 'Golden Grid', shortLabel: 'Golden 3x', icon: Icons.Grid, layout: 'golden_grid' },
  ];

  const starterTemplates = useMemo(() => {
    let filtered = STARTER_TEMPLATES;
    if (category !== 'All') {
      filtered = filtered.filter((t) => t.category === category);
    }
    if (showFavoritesOnly) {
      filtered = filtered.filter((t) => favoriteTemplates.includes(t.id));
    }
    if (searchQuery.trim()) {
      // 🌸 Bloom: Replaced exact substring matching with fuzzyMatch for typo tolerance
      filtered = filtered.filter(
        (t) =>
          fuzzyMatch(searchQuery, t.name) ||
          fuzzyMatch(searchQuery, t.category) ||
          fuzzyMatch(searchQuery, (t as any).description || '')
      );
    }
    return filtered;
  }, [category, showFavoritesOnly, favoriteTemplates, searchQuery]);

  return (
    <div data-testid="templates-panel" className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader
        title={
          activeTab === 'styles'
            ? 'Style Library'
            : activeTab === 'smart'
              ? 'Smart Templates'
              : category === 'All'
                ? 'Templates'
                : activeCategoryLabel
        }
        icon={<Icons.Layout className="w-5 h-5" />}
        action={
          <div className="flex items-center gap-1.5">
            {activeTab === 'starter' && category !== 'All' && (
              <button
                type="button"
                data-testid="template-panel-back-btn"
                onClick={() => setCategory('All')}
                className="flex items-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-white px-2 py-1 rounded-lg bg-white/5 transition-colors"
              >
                <Icons.ArrowLeft className="w-3 h-3" /> All
              </button>
            )}
            <button
              type="button"
              data-testid="template-panel-ai-gen-btn"
              onClick={() => setShowAiGenerator(true)}
              className="flex items-center gap-1 text-[11px] font-semibold text-[#0A0A0C] bg-[#FAFAFA] hover:bg-white px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              title="Generate a custom editable template with AI"
            >
              <Icons.Sparkles className="w-3 h-3" /> AI
            </button>
          </div>
        }
      />
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {/* Header: Mode Switcher + Search + Category Filter Row */}
        <div className="p-4 border-b border-white/10 bg-surface-dark-2 shrink-0 space-y-2.5">
          <div
            role="tablist"
            aria-label="Template library mode"
            className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-black/30 border border-white/[0.08]"
          >
            {(
              [
                { id: 'starter', label: 'Templates' },
                { id: 'styles', label: 'Styles (195)' },
                { id: 'smart', label: 'Smart' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                data-testid={`template-mode-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeTab === tab.id ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Icons.Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400 z-10" />
              <Input
                data-testid="template-panel-search-input"
                type="text"
                placeholder={activeTab === 'styles' ? 'Search 65 design movements...' : 'Search templates...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-8 text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-gray-500 hover:text-white z-10"
                >
                  <Icons.X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {activeTab === 'starter' && (
              <button
                type="button"
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                title="Favorites Only"
                aria-label="Toggle favorites only"
                aria-pressed={showFavoritesOnly}
                className={`h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  showFavoritesOnly
                    ? 'bg-red-500/15 border-red-500/50 text-red-400'
                    : 'bg-surface-dark-3 border-white/10 text-gray-400 hover:text-white hover:border-white/25'
                }`}
              >
                <Icons.Heart className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>

          {activeTab === 'starter' && (
            <div
              data-testid="template-panel-category-filters"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            >
              {DESIGN_CATEGORIES.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`template-panel-category-btn-${c.id.toLowerCase()}`}
                    onClick={() => setCategory(c.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                        : 'bg-surface-dark-3 border-white/10 hover:border-white/30 text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar space-y-6">
          {activeTab === 'starter' && (
            <>
              {/* Starter Templates — Shown First in a Crisp 2-Column Visual Gallery */}
              <div data-testid="template-panel-grid">
                {starterTemplates.length > 0 ? (
                  <>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                        {category === 'All' ? 'Curated Studio Templates' : activeCategoryLabel} (
                        {starterTemplates.length})
                      </h4>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {starterTemplates.slice(0, visibleStarterLimit).map((tmpl) => {
                        const isWide = tmpl.size.width > tmpl.size.height * 1.25;
                        const isPortrait = tmpl.size.height > tmpl.size.width * 1.1;
                        return (
                          <button
                            key={tmpl.id}
                            type="button"
                            style={{ contentVisibility: 'auto', containIntrinsicSize: '0 210px' }}
                            data-testid={`template-panel-btn-${tmpl.id}`}
                            onClick={() => {
                              if (!onApplyTemplate) {
                                return;
                              }
                              if (
                                !showReplaceWarning ||
                                (typeof window !== 'undefined' && (window as any).VITE_QA_BYPASS)
                              ) {
                                onApplyTemplate(tmpl.id, showReplaceWarning);
                              } else {
                                setConfirmModal({
                                  isOpen: true,
                                  title: 'Apply Template?',
                                  message: 'Apply template? This will replace your current design.',
                                  onConfirm: () => onApplyTemplate(tmpl.id, showReplaceWarning),
                                });
                              }
                            }}
                            className={`cursor-pointer group relative rounded-xl overflow-hidden bg-[#101116] border border-white/[0.1] hover:border-amber-300/60 hover:-translate-y-0.5 transition-all duration-200 shadow-lg text-left flex flex-col ${
                              isWide ? 'col-span-2' : ''
                            }`}
                          >
                            <div
                              className={`relative w-full overflow-hidden bg-[#0A0B0F] ${
                                isWide ? 'aspect-video' : isPortrait ? 'aspect-[4/5]' : 'aspect-square'
                              }`}
                            >
                              <TemplatePreview
                                template={tmpl}
                                containerWidth={isWide ? 316 : 154}
                                containerHeight={isWide ? 178 : isPortrait ? 192 : 154}
                                className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="px-2.5 py-1 rounded-full bg-white text-black text-[9.5px] font-black uppercase tracking-wider shadow-lg">
                                  Use Template
                                </span>
                              </div>
                              {(tmpl.state?.artboards?.length || 1) > 1 && (
                                <div className="absolute top-1.5 right-1.5 pointer-events-none">
                                  <span className="px-1.5 py-0.5 rounded bg-black/85 border border-white/20 text-[8px] font-black uppercase tracking-wider text-amber-300 shadow">
                                    {tmpl.state.artboards?.length} SLIDES
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="px-2 py-1.5 bg-[#12131A] border-t border-white/[0.06] flex flex-col gap-0.5">
                              <span className="font-semibold text-[10.5px] leading-tight text-white truncate">
                                {tmpl.name}
                              </span>
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[9px] font-mono text-zinc-400">
                                  {tmpl.size.width}x{tmpl.size.height}
                                </span>
                                {tmpl.id.startsWith('ny27-') ? (
                                  <span className="px-1.5 py-0.2 rounded bg-yellow-400/20 border border-yellow-400/50 text-[7.5px] font-black uppercase tracking-wider text-yellow-200">
                                    2027 NYE
                                  </span>
                                ) : tmpl.id.startsWith('spot27-') ? (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-400/20 border border-amber-400/40 text-[7.5px] font-black uppercase tracking-wider text-amber-300">
                                    2027
                                  </span>
                                ) : tmpl.id.startsWith('as27-') ? (
                                  <span className="px-1.5 py-0.2 rounded bg-orange-400/20 border border-orange-400/40 text-[7.5px] font-black uppercase tracking-wider text-orange-200">
                                    ANTI-SLOP
                                  </span>
                                ) : tmpl.id.startsWith('alb27-') ? (
                                  <span className="px-1.5 py-0.2 rounded bg-fuchsia-400/20 border border-fuchsia-400/40 text-[7.5px] font-black uppercase tracking-wider text-fuchsia-200">
                                    ALBUM
                                  </span>
                                ) : (
                                  (tmpl.id.startsWith('mp-') || tmpl.id.startsWith('flagship_')) && (
                                    <span className="px-1 py-0.2 rounded bg-white/10 text-[7.5px] font-bold uppercase tracking-wider text-zinc-200">
                                      STUDIO
                                    </span>
                                  )
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {starterTemplates.length > visibleStarterLimit && (
                      <button
                        type="button"
                        data-testid="template-panel-show-more"
                        onClick={() => setVisibleStarterLimit((prev) => prev + 20)}
                        className="mt-3 w-full py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold rounded-xl transition-all border border-white/10 cursor-pointer"
                      >
                        Show More Templates ({starterTemplates.length - visibleStarterLimit} remaining)
                      </button>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8 border border-dashed border-white/10 rounded-2xl px-4">
                    <Icons.Search className="w-7 h-7 text-zinc-600 mx-auto mb-2" />
                    <p className="text-zinc-400 text-xs font-semibold">
                      {showFavoritesOnly && !searchQuery.trim()
                        ? 'No favorite templates yet'
                        : 'No templates match your search'}
                    </p>
                  </div>
                )}
              </div>

              {/* Color Themes Section */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-xs font-bold text-gray-400 uppercase">
                    Color Themes ({TEMPLATE_COLOR_THEMES.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAllThemes((prev) => !prev)}
                    className="text-[10px] font-semibold text-zinc-400 hover:text-white transition-colors"
                  >
                    {showAllThemes ? 'Collapse' : `View All (${TEMPLATE_COLOR_THEMES.length})`}
                  </button>
                </div>

                {showAllThemes && (
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3 pb-0.5">
                    {COLOR_THEME_VIBES.map((vibe) => (
                      <button
                        key={vibe.id}
                        type="button"
                        onClick={() => setThemeVibe(vibe.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 border transition-colors ${
                          themeVibe === vibe.id
                            ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                            : 'bg-surface-dark-3 text-zinc-400 border-white/10 hover:text-white'
                        }`}
                      >
                        {vibe.label}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  className={
                    showAllThemes ? 'grid grid-cols-4 gap-2.5' : 'flex gap-2.5 overflow-x-auto no-scrollbar pb-1'
                  }
                >
                  {visibleThemes.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onApplyTheme && onApplyTheme(theme.colors)}
                      className="flex-shrink-0 group flex flex-col items-center gap-1 w-12"
                      title={`${theme.name} (${theme.colors.join(', ')})`}
                    >
                      <div className="h-11 w-11 rounded-full overflow-hidden border border-white/15 group-hover:border-white transition-colors relative flex flex-wrap shadow-sm">
                        {theme.colors.map((c, ci) => (
                          <div key={ci} style={{ backgroundColor: c }} className="w-1/2 h-1/2" />
                        ))}
                      </div>
                      <span className="text-micro text-gray-400 text-center truncate w-full group-hover:text-white">
                        {theme.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Layouts Section */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase mb-3">Quick Layouts</h4>
                <div className="grid grid-cols-4 gap-2">
                  {grids.map((g, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        if (g.layout) {
                          onApplyLayout && (onApplyLayout as any)(g.layout);
                        } else {
                          onApplyLayout && onApplyLayout(g.shapes as any);
                        }
                      }}
                      className="aspect-square bg-surface-dark-3 border border-gray-700 rounded hover:border-accent flex flex-col items-center justify-center text-gray-500 hover:text-white transition-all hover:bg-surface-dark-4 gap-1"
                      title={g.name}
                    >
                      <g.icon className="w-5 h-5" />
                      <span className="text-micro font-medium hidden sm:block truncate w-full text-center px-1">
                        {'shortLabel' in g && g.shortLabel ? g.shortLabel : g.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'styles' && (
            <div className="space-y-4">
              {/* Format Switcher */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-micro font-black text-gray-400 uppercase tracking-wider">Canvas Format</span>
                  <span className="text-micro text-zinc-300 font-mono">
                    {styleFormat === 'instagram'
                      ? '1080×1080 (Square)'
                      : styleFormat === 'story'
                        ? '1080×1920 (Story/Reel)'
                        : '1920×1080 (Slide)'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 p-0.5 bg-black/30 rounded-xl border border-white/5 text-micro font-bold">
                  {[
                    { id: 'instagram', label: 'Square 1:1' },
                    { id: 'story', label: 'Story 9:16' },
                    { id: 'presentation', label: 'Slide 16:9' },
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      onClick={() => setStyleFormat(fmt.id as any)}
                      className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
                        styleFormat === fmt.id
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] shadow-sm'
                          : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Movement / Category Filter Chips */}
              <div>
                <span className="text-micro font-black text-gray-400 uppercase tracking-wider block mb-1.5">
                  Movement Category
                </span>
                <div className="flex gap-1.5 overflow-x-auto custom-scrollbar pb-1 text-micro font-bold">
                  <button
                    onClick={() => setStyleCategory('all')}
                    className={`px-2.5 py-1 rounded-lg shrink-0 transition-all cursor-pointer ${
                      styleCategory === 'all'
                        ? 'bg-[#FAFAFA] text-[#0A0A0C] shadow-sm'
                        : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-gray-200'
                    }`}
                  >
                    All (65)
                  </button>
                  {Object.entries(STYLE_CATEGORIES).map(([catKey, catMeta]) => (
                    <button
                      key={catKey}
                      onClick={() => setStyleCategory(catKey as any)}
                      className={`px-2.5 py-1 rounded-lg shrink-0 flex items-center gap-1 transition-all cursor-pointer ${
                        styleCategory === catKey
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] shadow-sm'
                          : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-gray-200'
                      }`}
                    >
                      <span>{catMeta.icon}</span>
                      <span>{catMeta.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Matching Styles & Their 3 Templates */}
              <div className="space-y-3 pt-1">
                {filteredStyleEntries.length > 0 ? (
                  <>
                    {filteredStyleEntries.slice(0, visibleStylesLimit).map((style) => {
                      const templates = generateStyleTemplates(style, styleFormat);
                      return (
                        <div
                          key={style.id}
                          className="p-3 bg-surface-dark-2/90 border border-white/5 hover:border-white/25 rounded-2xl space-y-2.5 transition-all group"
                        >
                          {/* Style Info Header */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base shrink-0">{style.icon}</span>
                              <div className="min-w-0">
                                <h5 className="text-xs font-bold text-white truncate transition-colors">
                                  {style.name}
                                </h5>
                                <p className="text-micro text-gray-400 truncate">{style.tagline}</p>
                              </div>
                            </div>
                            <span className="text-micro font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-full shrink-0">
                              {style.era}
                            </span>
                          </div>

                          {/* Palette Strip */}
                          <div className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-black/40 p-0.5">
                            {[
                              style.palette.primary,
                              style.palette.secondary,
                              style.palette.accent,
                              style.palette.background,
                              style.palette.surface,
                            ].map((c, i) => (
                              <div
                                key={i}
                                style={{ backgroundColor: c }}
                                className="h-full flex-1 rounded-full shadow-xs"
                                title={c}
                              />
                            ))}
                          </div>

                          {/* 3 Layout Archetypes */}
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            {templates.map((tmpl, tIdx) => {
                              const layoutName = tIdx === 0 ? 'Bold Hero' : tIdx === 1 ? 'Split' : 'Minimal';
                              return (
                                <button
                                  key={tmpl.id}
                                  onClick={() => handleApplyStyleTemplate(tmpl)}
                                  className="group/btn relative p-1.5 bg-black/40 hover:bg-white/10 border border-white/5 hover:border-white/25 rounded-xl flex flex-col items-center gap-1 transition-all text-center cursor-pointer"
                                  title={`Apply ${tmpl.name}`}
                                >
                                  {/* Wireframe Thumbnail Preview */}
                                  <div
                                    className="w-full aspect-square rounded-lg relative overflow-hidden flex flex-col items-center justify-center p-1 shadow-inner"
                                    style={{ backgroundColor: tmpl.backgroundColor }}
                                  >
                                    {tIdx === 0 && (
                                      <>
                                        <div
                                          className="w-full h-2/5 absolute top-0 left-0"
                                          style={{ backgroundColor: style.palette.primary, opacity: 0.85 }}
                                        />
                                        <div
                                          className="w-3/4 h-1 rounded-full relative z-10 my-0.5"
                                          style={{ backgroundColor: style.palette.accent }}
                                        />
                                        <div
                                          className="w-1/2 h-1 rounded-full relative z-10"
                                          style={{ backgroundColor: style.palette.text }}
                                        />
                                        <div
                                          className="w-2/5 h-2 rounded absolute bottom-1.5 left-2"
                                          style={{ backgroundColor: style.palette.primary }}
                                        />
                                      </>
                                    )}
                                    {tIdx === 1 && (
                                      <>
                                        <div
                                          className="w-1/2 h-full absolute top-0 left-0"
                                          style={{ backgroundColor: style.palette.primary, opacity: 0.7 }}
                                        />
                                        <div
                                          className="w-2/5 h-1/2 rounded absolute top-2 right-1"
                                          style={{
                                            backgroundColor: style.palette.surface,
                                            border: `1px solid ${style.palette.accent}`,
                                          }}
                                        />
                                        <div
                                          className="w-1/3 h-1 rounded absolute bottom-2 right-1.5"
                                          style={{ backgroundColor: style.palette.textMuted }}
                                        />
                                      </>
                                    )}
                                    {tIdx === 2 && (
                                      <>
                                        <div
                                          className="w-3/4 h-3/4 rounded-md border relative z-10 flex flex-col items-center justify-center p-1 shadow-sm"
                                          style={{
                                            borderColor: style.palette.primary,
                                            backgroundColor: style.palette.surface,
                                          }}
                                        >
                                          <div
                                            className="w-2/3 h-1 rounded-full mb-1"
                                            style={{ backgroundColor: style.palette.primary }}
                                          />
                                          <div
                                            className="w-1/2 h-0.5 rounded-full"
                                            style={{ backgroundColor: style.palette.accent }}
                                          />
                                        </div>
                                      </>
                                    )}
                                  </div>
                                  <span className="text-micro font-bold text-gray-300 group-hover/btn:text-white truncate w-full">
                                    {layoutName}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {filteredStyleEntries.length > visibleStylesLimit && (
                      <button
                        onClick={() => setVisibleStylesLimit((prev) => prev + 20)}
                        className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold rounded-xl transition-all border border-white/5 cursor-pointer"
                      >
                        Show More Styles ({filteredStyleEntries.length - visibleStylesLimit} remaining)
                      </button>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8 border-2 border-dashed border-gray-800 rounded-2xl">
                    <Icons.Search className="w-8 h-8 text-gray-700 mx-auto mb-2" />
                    <p className="text-gray-500 text-xs font-bold">No style templates match your search</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'smart' && (
            <div className="-m-4">
              <SmartTemplatesPanel
                onApplyTemplate={(templateId, variables) => {
                  const tmpl = STARTER_TEMPLATES.find((t) => t.id === templateId);
                  if (tmpl) {
                    const stateWithVars = smartTemplateService.applyVariables(templateId, variables);
                    const baseProject = createProjectFromTemplate(tmpl);
                    initializeProject({
                      ...baseProject,
                      ...stateWithVars,
                      artboards: [
                        {
                          id: 'artboard-1',
                          name: 'Artboard 1',
                          x: 0,
                          y: 0,
                          width: tmpl.size.width,
                          height: tmpl.size.height,
                          backgroundColor:
                            (stateWithVars as any).canvasBackgroundColor ||
                            tmpl.state?.canvasBackgroundColor ||
                            '#ffffff',
                          layers:
                            (stateWithVars as any).layers ||
                            (baseProject as any).artboards?.[0]?.layers ||
                            (baseProject as any).layers ||
                            [],
                          isLocked: false,
                          isVisible: true,
                          opacity: 1,
                        },
                      ],
                    } as any);
                  }
                }}
              />
            </div>
          )}

          <div className="flex items-center gap-2 p-2 bg-black/20 rounded border border-white/5">
            <input
              id="warn-replace"
              type="checkbox"
              checked={showReplaceWarning}
              onChange={(e) => setShowReplaceWarning(e.target.checked)}
              className="accent-white"
            />
            <label htmlFor="warn-replace" className="text-micro text-gray-500 cursor-pointer select-none">
              Confirm before replacing design
            </label>
          </div>
        </div>

        <ConfirmModal
          isOpen={confirmModal.isOpen}
          onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={() => {
            confirmModal.onConfirm();
            setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          }}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel="Apply"
          cancelLabel="Cancel"
          variant="warning"
        />

        <AIGenerateModal
          isOpen={showAiGenerator}
          onClose={() => setShowAiGenerator(false)}
          initialMode="template"
          onApplyTemplate={(tpl) => {
            onApplyTemplate?.(tpl.templateData);
            setShowAiGenerator(false);
          }}
        />
      </div>
    </div>
  );
};

export default function TemplatesPanelWrapped(props: React.ComponentProps<typeof TemplatesPanel>) {
  return (
    <PanelErrorBoundary panelName="Templates">
      <TemplatesPanel {...props} />
    </PanelErrorBoundary>
  );
}
