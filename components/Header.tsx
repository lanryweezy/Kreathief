import React, { Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../constants';
import { MULTI_FORMAT_CAMPAIGN_PACK } from './toolbar/CanvasTools';
import { User } from '../types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { PresenceBar } from './collaboration/PresenceBar';
import { Button } from './Button';
import { SaveStatusAndHistoryMenu } from './header/SaveStatusAndHistoryMenu';
import { useI18n, type SupportedLocale } from '../utils/i18n';

const PricingModal = React.lazy(() => import('./PricingModal').then((m) => ({ default: m.PricingModal })));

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
  const navigate = useNavigate();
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
  const [confirmClearCanvas, setConfirmClearCanvas] = React.useState(false);
  const overflowRef = React.useRef<HTMLDivElement>(null);
  const [showFileMenu, setShowFileMenu] = React.useState(false);
  const fileMenuRef = React.useRef<HTMLDivElement>(null);
  const [showShareMenu, setShowShareMenu] = React.useState(false);
  const shareMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!showHeaderOverflow && !showFileMenu && !showShareMenu) {
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
        setShowHeaderOverflow(false);
        setConfirmClearCanvas(false);
      }
      if (fileMenuRef.current && !fileMenuRef.current.contains(e.target as Node)) {
        setShowFileMenu(false);
      }
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShowShareMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHeaderOverflow(false);
        setConfirmClearCanvas(false);
        setShowFileMenu(false);
        setShowShareMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showHeaderOverflow, showFileMenu, showShareMenu]);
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
        <button
          type="button"
          onClick={onBack}
          disabled={!onBack || isNavigating}
          title={onBack ? 'Back to Dashboard' : 'Kreathief Studio'}
          className="flex items-center gap-2 mr-1 rounded-lg px-1 py-0.5 hover:bg-white/[0.06] transition-colors disabled:hover:bg-transparent"
        >
          <div className="w-8 h-8 bg-surface-dark-1 border border-white/10 rounded-lg flex items-center justify-center shadow-lg overflow-hidden">
            <img src="/logo.svg" alt="Kreathief" className="w-6 h-6 object-contain" />
          </div>
          <span className="font-display font-bold text-lg tracking-tight hidden lg:block">Kreathief</span>
        </button>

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
          <div className="relative flex items-center gap-0.5" ref={fileMenuRef}>
            <Button
              variant="ghost"
              size="icon"
              data-testid="header-file-menu-btn"
              onClick={() => setShowFileMenu((v) => !v)}
              title="File menu — New Blank Workspace, Custom Size, Campaign Pack, Node Graph, Export"
              aria-label="File menu"
              className="hidden sm:flex text-zinc-300 hover:text-white"
            >
              <Icons.Folder className="w-4 h-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              data-testid="header-new-project-btn"
              onClick={onNew}
              title="New blank project"
              aria-label="New project"
              className="text-zinc-300 hover:text-white"
            >
              <Icons.Plus className="w-4 h-4" />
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
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-100 hover:bg-white/10 transition-colors text-left"
                >
                  <span>Multi-Format Campaign Pack</span>
                  <span className="text-[9px] font-mono text-zinc-400">9:16+16:9+A4</span>
                </button>
                <button
                  type="button"
                  data-testid="header-node-graph-btn"
                  onClick={() => {
                    setShowFileMenu(false);
                    void saveProject().catch(() => {});
                    navigate('/node');
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-100 hover:bg-white/10 transition-colors text-left"
                >
                  <span>Node Graph Studio</span>
                  <span className="text-[9px] font-mono text-zinc-400">/node</span>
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
      <div className="min-w-0 flex-1 flex items-center justify-center px-2 z-20">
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

          <div className="flex items-center shrink-0">
            <SaveStatusAndHistoryMenu
              isSaving={Boolean(isSaving)}
              hasUnsavedChanges={Boolean(hasUnsavedChanges)}
              lastSaved={lastSaved}
              tooltip={getSaveStatus()}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 sm:gap-2 md:gap-3 shrink-0 z-30">
        {/* Live AI Credits Balance Pill */}
        <button
          type="button"
          onClick={() => setShowPricingModal?.(true)}
          data-testid="header-credits-pill"
          title="AI credits remaining — click to top up or upgrade"
          className="hidden md:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-mono font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer"
        >
          <span>{credits} cr</span>
        </button>

        {/* AI Agent Trigger Pill */}
        <button
          type="button"
          onClick={() => setShowAIOverlay(!showAIOverlay)}
          aria-label="Open AI tools"
          aria-pressed={showAIOverlay}
          title="Open Kreathief Agent (Ctrl+J for Quick AI)"
          className={`hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
            showAIOverlay
              ? 'bg-[#F4F4F5] text-[#09090B] border-white'
              : 'bg-white/[0.06] text-zinc-100 border-white/15 hover:bg-white/[0.12] hover:text-white'
          }`}
        >
          <Icons.Sparkles className="w-3.5 h-3.5" />
          <span>Agent</span>
        </button>

        <div className="hidden sm:block h-4 w-px bg-white/10"></div>

        <div className="flex items-center gap-1">
          <div className="relative hidden sm:block" ref={shareMenuRef}>
            <Button
              variant="ghost"
              size="icon"
              data-testid="header-share-menu-btn"
              onClick={() => setShowShareMenu((v) => !v)}
              aria-expanded={showShareMenu}
              aria-label="Share and review options"
              title="Share"
              className={`relative ${
                showShareMenu || showReviewPanel ? 'text-white bg-white/12' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Icons.Share className="w-4 h-4" />
              {showReviewPanel && (
                <span
                  className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400"
                  aria-hidden="true"
                />
              )}
            </Button>

            {showShareMenu && (
              <div
                data-testid="header-share-menu-dropdown"
                className="absolute top-full right-0 mt-2 w-56 bg-surface-dark-3 border border-white/10 rounded-xl shadow-2xl p-1.5 z-[250] space-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowShareMenu(false);
                    onShare();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition-colors text-left"
                >
                  <span>Share Design Link...</span>
                  <Icons.Share className="w-3.5 h-3.5 text-zinc-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowShareMenu(false);
                    setShowReviewPanel(!showReviewPanel);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors text-left"
                >
                  <span>{showReviewPanel ? 'Hide Client Review' : 'Client Review & Comments'}</span>
                  <Icons.MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                </button>
              </div>
            )}
          </div>

          <PresenceBar />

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
              <div className="absolute right-0 mt-2 w-56 rounded-xl bg-surface-dark-2 border border-white/10 shadow-2xl p-2 z-50 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowHeaderOverflow(false);
                    onShare();
                  }}
                  className="sm:hidden w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-zinc-200 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <span>Share Design Link</span>
                  <Icons.Share className="w-3.5 h-3.5 text-zinc-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowHeaderOverflow(false);
                    setShowReviewPanel(!showReviewPanel);
                  }}
                  className="sm:hidden w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-zinc-200 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <span>Client Review Comments</span>
                  <Icons.MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmClearCanvas) {
                      setConfirmClearCanvas(true);
                      return;
                    }
                    setConfirmClearCanvas(false);
                    setShowHeaderOverflow(false);
                    const st = useStore.getState();
                    st.saveToHistory?.();
                    st.setLayers([]);
                    st.addToast?.('Canvas cleared (press Undo to restore).', 'info');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    confirmClearCanvas
                      ? 'bg-red-500/20 text-red-200 border border-red-500/40'
                      : 'text-red-400 hover:bg-red-500/10'
                  }`}
                >
                  <span>{confirmClearCanvas ? 'Click again to confirm clear' : 'Clear Canvas Layers'}</span>
                  <Icons.Trash className="w-3.5 h-3.5" />
                </button>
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
          size="xs"
          onClick={onDownload}
          aria-label={t('nav.export') || 'Export'}
          title={t('nav.export') || 'Export'}
          className="flex items-center gap-1.5 h-7 px-2.5 active:scale-95"
        >
          <Icons.Download className="w-3 h-3" />
          <span className="hidden md:inline">{t('nav.export')}</span>
        </Button>

        {user && (
          <button
            onClick={() => useStore.getState().setShowProfileModal(true)}
            className="w-9 h-9 rounded-full border border-surface-dark-5 flex items-center justify-center overflow-hidden shadow-sm hover:border-white/40 transition-colors cursor-pointer relative bg-surface-dark-3 text-xs font-bold text-zinc-200"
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

      {showPricingModal && (
        <Suspense fallback={null}>
          <PricingModal onClose={() => setShowPricingModal(false)} />
        </Suspense>
      )}
    </header>
  );
};
