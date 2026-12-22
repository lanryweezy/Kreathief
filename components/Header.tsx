import React from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../constants';
import { MULTI_FORMAT_CAMPAIGN_PACK } from './toolbar/CanvasTools';
import { User, Project, AnimationSettings } from '../types';
import { DropdownMenu } from './DropdownMenu';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { PresenceBar } from './collaboration/PresenceBar';
import { Button } from './Button';
import { ConnectionStatus } from './ConnectionStatus';
import { PricingModal } from './PricingModal';
import { SaveStatusAndHistoryMenu } from './header/SaveStatusAndHistoryMenu';
import { useI18n, type SupportedLocale } from '../utils/i18n';

interface HeaderProps {
  onDownload: () => void;
  onBack?: () => void;
  isNavigating?: boolean;
  onNew?: () => void;
  onAddArtboard?: () => void;
  onDeleteArtboard?: () => void;
  onOpenCommunity?: () => void;
  user?: User;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  showGrid: boolean;
  onToggleGrid: (show: boolean) => void;
  showRulers: boolean;
  onToggleRulers: (show: boolean) => void;
  onGenerate?: () => void;
  uploadedImage?: string | null;
  getCanvasSnapshot?: () => Promise<string>;
  onStartDesign?: (prompt: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onDownload,
  onBack,
  isNavigating,
  onNew,
  onAddArtboard,
  onDeleteArtboard,
  onOpenCommunity,
  user,
  zoom,
  onZoomChange,
  showGrid,
  onToggleGrid,
  showRulers,
  onToggleRulers,
  onGenerate,
  uploadedImage,
  getCanvasSnapshot,
  onStartDesign,
}) => {
  const s = useStore.getState();
  const undo = s.undo;
  const redo = s.redo;
  const saveProject = s.saveProject;
  const showShortcuts = s.showShortcuts;
  const setShowShortcuts = s.setShowShortcuts;
  const setShowShareModal = s.setShowShareModal;
  const setProjectTitle = s.setProjectTitle;

  const showPricingModal = useStore((state) => (state as any).showPricingModal);
  const setShowPricingModal = useStore((state) => (state as any).setShowPricingModal);
  const [showHeaderOverflow, setShowHeaderOverflow] = React.useState(false);
  const overflowRef = React.useRef<HTMLDivElement>(null);
  const [showFileMenu, setShowFileMenu] = React.useState(false);
  const fileMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!showHeaderOverflow && !showFileMenu) {
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
        setShowHeaderOverflow(false);
      }
      if (fileMenuRef.current && !fileMenuRef.current.contains(e.target as Node)) {
        setShowFileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showHeaderOverflow, showFileMenu]);
  const showReviewPanel = useStore((state) => state.showReviewPanel);
  const setShowReviewPanel = useStore((state) => state.setShowReviewPanel);
  const cmykSoftProof = useStore((state) => state.cmykSoftProof);
  const setCmykSoftProof = useStore((state) => state.setCmykSoftProof);
  const credits = useStore((state) => (state as any).credits ?? 50);

  const { past, future, isSaving, lastSaved, hasUnsavedChanges, projectTitle, showAIOverlay, aiTab } = useStore(
    useShallow((state) => ({
      past: state.past,
      future: state.future,
      isSaving: state.isSaving,
      lastSaved: state.lastSaved,
      hasUnsavedChanges: state.hasUnsavedChanges,
      projectTitle: state.projectTitle,
      // AI overlay state lives in the store so Command Palette / other surfaces can open it
      showAIOverlay: state.showAIOverlay,
      aiTab: state.aiOverlayTab,
    }))
  );

  const [isEditingTitle, setIsEditingTitle] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState(false);
  // AI overlay state lives in the store so Command Palette / other surfaces can open it
  const setShowAIOverlay = s.setShowAIOverlay;
  const setAiTab = s.setAIOverlayTab;

  const titleSnapshotRef = React.useRef<string>(String(projectTitle || ''));

  const onShare = () => setShowShareModal(true);

  const canUndo = past.length > 0;
  const { locale, setLocale, locales, t } = useI18n();
  const canRedo = future.length > 0;
  const onShowShortcuts = () => setShowShortcuts(!showShortcuts);

  const getSaveStatus = () => {
    if (isSaving) {
      return 'Saving...';
    }
    if (hasUnsavedChanges) {
      return 'Unsaved changes';
    }
    if (lastSaved) {
      const now = Date.now();
      const lastTime =
        typeof lastSaved === 'number'
          ? lastSaved
          : (lastSaved as Date).getTime
            ? (lastSaved as Date).getTime()
            : Number(lastSaved);
      const diff = now - lastTime;
      const minutes = Math.floor(diff / 60000);
      if (minutes < 1) {
        return 'Saved just now';
      }
      if (minutes === 1) {
        return 'Saved 1 min ago';
      }
      if (minutes < 60) {
        return `Saved ${minutes} mins ago`;
      }
      return 'Saved';
    }
    return 'Not saved';
  };

  return (
    <header className="h-14 bg-surface-dark-1 text-white flex items-center justify-between px-2.5 sm:px-4 md:px-6 z-50 shrink-0 border-b border-white/5 shadow-2xl relative gap-1.5 sm:gap-2">
      <div className="flex items-center gap-1.5 sm:gap-3 md:gap-4 shrink-0 z-30">
        <div className="flex items-center gap-2 mr-1">
          <div className="w-8 h-8 bg-surface-dark-1 border border-white/10 rounded-lg flex items-center justify-center shadow-lg overflow-hidden">
            <img src="/logo.svg" alt="Kreathief" className="w-6 h-6 object-contain" />
          </div>
          <span className="font-display font-bold text-lg tracking-tight hidden lg:block">Kreathief</span>
        </div>

        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            disabled={isNavigating}
            title="Back to Dashboard"
            aria-label="Go back to Dashboard"
          >
            {isNavigating ? (
              <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <Icons.ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            )}
          </Button>
        )}

        {onNew && (
          <div className="relative flex items-center gap-1" ref={fileMenuRef}>
            <Button
              variant="ghost"
              size="sm"
              data-testid="header-file-menu-btn"
              onClick={() => setShowFileMenu((v) => !v)}
              title="File menu — New Blank Workspace, Custom Size, Campaign Pack, Export"
              aria-label="File menu"
              className="hidden sm:flex items-center gap-1 px-2.5 rounded-lg text-xs font-semibold text-zinc-200 hover:text-white"
            >
              <span>File</span>
              <Icons.ChevronDown className="w-3 h-3 opacity-70" />
            </Button>

            <Button
              variant="secondary"
              size="sm"
              data-testid="header-new-project-btn"
              onClick={onNew}
              title="Save current design and start a brand-new blank canvas/project"
              aria-label="New project"
              className="flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold"
            >
              <Icons.Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New</span>
            </Button>

            {showFileMenu && (
              <div
                data-testid="header-file-menu-dropdown"
                className="absolute top-full left-0 mt-2 w-64 bg-surface-dark-3 border border-white/10 rounded-xl shadow-2xl p-1.5 z-[250]"
              >
                <div className="px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-zinc-500">
                  Workspace &amp; Canvas
                </div>
                <button
                  type="button"
                  data-testid="file-menu-new-blank-btn"
                  onClick={() => {
                    setShowFileMenu(false);
                    onNew();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-bold text-white hover:bg-white/10 transition-colors text-left"
                >
                  <span>New Blank Workspace...</span>
                  <span className="text-[10px] font-mono text-zinc-400">px/mm/in</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowFileMenu(false);
                    const st = useStore.getState();
                    st.magicResizeAll(MULTI_FORMAT_CAMPAIGN_PACK);
                    st.addToast?.('Created 9:16 Reel, 16:9 YouTube, and A4 Print Flyer pack', 'success');
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-bold text-emerald-300 hover:bg-emerald-500/15 transition-colors text-left"
                >
                  <span>Multi-Format Campaign Pack</span>
                  <span className="text-[9px] font-mono text-emerald-200">9:16+16:9+A4</span>
                </button>
                <div className="h-px bg-white/10 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setShowFileMenu(false);
                    saveProject();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-zinc-200 hover:bg-white/10 transition-colors text-left"
                >
                  <span>Save Workspace</span>
                  <span className="text-[10px] font-mono text-zinc-500">Ctrl+S</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowFileMenu(false);
                    onDownload();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-zinc-200 hover:bg-white/10 transition-colors text-left"
                >
                  <span>Export Design...</span>
                  <span className="text-[10px] font-mono text-zinc-500">PNG/PDF/MP4</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div className="hidden sm:flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo last action"
            aria-keyshortcuts="Control+z"
          >
            <Icons.Undo className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo last action"
            aria-keyshortcuts="Control+y"
          >
            <Icons.Redo className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Center Section: Project Title & Save Status (Flex-contained, no absolute collision) */}
      <div className="min-w-0 flex-1 flex items-center justify-center px-2 overflow-hidden z-20">
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          {/* Project Title */}
          <div className="flex items-center min-w-0 max-w-[96px] sm:max-w-[220px] md:max-w-[280px]">
            {isEditingTitle ? (
              <input
                data-testid="project-title-input"
                type="text"
                value={String(projectTitle || 'Untitled')}
                onChange={(e) => setProjectTitle(e.target.value)}
                onFocus={(e) => {
                  e.target.select();
                  titleSnapshotRef.current = String(projectTitle || '');
                }}
                onBlur={() => setIsEditingTitle(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setIsEditingTitle(false);
                  }
                  if (e.key === 'Escape') {
                    setProjectTitle(String(titleSnapshotRef.current || 'Untitled'));
                    setIsEditingTitle(false);
                  }
                }}
                autoFocus
                className="bg-surface-dark-3 border-b-2 border-white text-white text-sm font-bold px-2 py-0.5 outline-none w-full max-w-[240px] rounded shadow-lg text-center truncate"
              />
            ) : (
              <button
                data-testid="project-title-display"
                onClick={() => setIsEditingTitle(true)}
                className="text-sm font-medium text-white hover:text-zinc-300 transition-colors px-2 py-0.5 rounded hover:bg-white/5 truncate max-w-full text-center"
                title="Click to rename"
              >
                {String(projectTitle || 'Untitled')}
              </button>
            )}
          </div>

          <div className="hidden sm:flex items-center">
            <SaveStatusAndHistoryMenu
              isSaving={Boolean(isSaving)}
              hasUnsavedChanges={Boolean(hasUnsavedChanges)}
              lastSaved={lastSaved}
              tooltip={getSaveStatus()}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 sm:gap-2 md:gap-4 shrink-0 z-30">
        {/* Node Graph Switcher — 1-click jump to Visual AI Pipeline Studio */}
        <Button
          onClick={() => {
            window.location.assign('/node');
          }}
          aria-label="Open Node Graph Studio"
          title="Open Node Graph Studio (/node)"
          data-testid="header-node-graph-btn"
          variant="secondary"
          size="sm"
          className="hidden sm:flex items-center gap-1.5 font-semibold px-2.5 rounded-lg transition-all"
        >
          <Icons.Layers className="w-3.5 h-3.5 text-zinc-300" />
          <span>Nodes</span>
        </Button>

        {/* AI Button — clean monochrome toggle for whole-canvas direction (mobile uses MobileNavBar thumb trigger) */}
        <Button
          onClick={() => setShowAIOverlay(!showAIOverlay)}
          aria-label="Open AI tools"
          title="Open Kreathief Agent (AI Design & Image Studio)"
          variant={showAIOverlay ? 'primary' : 'secondary'}
          size="sm"
          className="hidden sm:flex items-center gap-1.5 font-semibold px-3 rounded-lg transition-all"
        >
          <Icons.Sparkles className={`w-3.5 h-3.5 ${showAIOverlay ? 'text-zinc-950' : 'text-zinc-300'}`} />
          <span>Agent</span>
        </Button>

        <div className="hidden sm:block h-4 w-px bg-white/10"></div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowReviewPanel(!showReviewPanel)}
            className={`hidden sm:inline-flex ${showReviewPanel ? 'text-white bg-white/12' : 'text-zinc-400 hover:text-white transition-colors'}`}
            title="Client Review & AI Comments"
            aria-label="Toggle client review panel"
          >
            <Icons.MessageSquare className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onShare}
            className="hidden sm:inline-flex text-zinc-400 hover:text-white transition-colors"
            title="Share Design"
            aria-label="Share design"
          >
            <Icons.Share className="w-4 h-4" />
          </Button>

          <PresenceBar />
          <ConnectionStatus />

          {/* Overflow Menu: CMYK Soft-Proof, Language, Keyboard Shortcuts */}
          <div className="relative" ref={overflowRef}>
            <Button
              variant="ghost"
              size="icon"
              data-testid="header-overflow-btn"
              onClick={() => setShowHeaderOverflow((prev) => !prev)}
              title="More workspace options"
              aria-label="More workspace options"
              aria-expanded={showHeaderOverflow}
            >
              <Icons.MoreHorizontal className="w-4 h-4" />
            </Button>

            {showHeaderOverflow && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl bg-surface-dark-2 border border-white/10 shadow-2xl p-2 z-50 flex flex-col gap-1.5">
                {onNew && (
                  <button
                    type="button"
                    data-testid="overflow-new-project-btn"
                    onClick={() => {
                      setShowHeaderOverflow(false);
                      onNew();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-white bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <span>Save &amp; New Canvas...</span>
                    <Icons.Plus className="w-3.5 h-3.5 text-zinc-300" />
                  </button>
                )}
                <button
                  type="button"
                  data-testid="cmyk-soft-proof-toggle"
                  aria-pressed={cmykSoftProof}
                  onClick={() => setCmykSoftProof(!cmykSoftProof)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    cmykSoftProof
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      : 'text-gray-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span>CMYK Soft-Proof</span>
                  <span className="text-[10px] font-mono uppercase">{cmykSoftProof ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onShowShortcuts();
                    setShowHeaderOverflow(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <span>Keyboard Shortcuts</span>
                  <span className="text-[10px] font-mono text-gray-500">?</span>
                </button>

                <div className="pt-1 border-t border-white/10 px-1.5 pb-0.5">
                  <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1">
                    {t('nav.language')}
                  </label>
                  <select
                    data-testid="locale-switcher"
                    aria-label={t('nav.language')}
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as SupportedLocale)}
                    className="w-full bg-surface-dark-3 border border-white/10 rounded-lg px-2 py-1.5 text-xs font-semibold text-gray-200 focus:outline-none focus:border-brand-500 cursor-pointer"
                  >
                    {locales.map((loc) => (
                      <option key={loc.code} value={loc.code} className="bg-surface-dark-2 text-content-primary">
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        <Button
          id="export-btn"
          data-testid="export-btn"
          variant="primary"
          size="sm"
          onClick={onDownload}
          aria-label={t('nav.export') || 'Export'}
          title={t('nav.export') || 'Export'}
          className="flex items-center gap-1.5 active:scale-95 min-w-[36px] min-h-[36px]"
        >
          <Icons.Download className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{t('nav.export')}</span>
        </Button>

        {user && (
          <button
            onClick={() => useStore.getState().setShowProfileModal(true)}
            className="w-7 h-7 rounded-full border border-surface-dark-5 flex items-center justify-center overflow-hidden shadow-sm hover:border-white/40 transition-colors cursor-pointer relative bg-surface-dark-3 text-micro font-bold text-zinc-200"
            title="Click to open Account Hub & Profile"
            aria-label="Open Account Hub"
          >
            {user.avatar && !avatarError ? (
              <img
                src={user.avatar}
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
                alt={user.name}
              />
            ) : (
              <span>{(user.name || user.email || 'U').slice(0, 2).toUpperCase()}</span>
            )}
          </button>
        )}
      </div>

      {showPricingModal && <PricingModal onClose={() => setShowPricingModal(false)} />}
    </header>
  );
};
