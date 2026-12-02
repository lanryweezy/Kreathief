import React from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../constants';
import { User, Project, AnimationSettings } from '../types';
import { DropdownMenu } from './DropdownMenu';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { PresenceBar } from './collaboration/PresenceBar';
import { Button } from './Button';
import { ConnectionStatus } from './ConnectionStatus';
import { PricingModal } from './PricingModal';
import { useI18n, type SupportedLocale } from '../utils/i18n';

const MagicPanel = React.lazy(() => import('./panels/MagicPanel'));
const AssistantPanel = React.lazy(() => import('./panels/AssistantPanel'));
const DevModeModal = React.lazy(() => import('./modals/DevModeModal').then((m) => ({ default: m.DevModeModal })));
const BulkCreateModal = React.lazy(() =>
  import('./modals/BulkCreateModal').then((m) => ({ default: m.BulkCreateModal }))
);

interface HeaderProps {
  onDownload: () => void;
  onBack?: () => void;
  isNavigating?: boolean;
  onNew?: (project: Project) => void;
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

  React.useEffect(() => {
    if (!showHeaderOverflow) {
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
        setShowHeaderOverflow(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showHeaderOverflow]);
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
  const [showDevMode, setShowDevMode] = React.useState(false);
  const [showBulkCreate, setShowBulkCreate] = React.useState(false);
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
    <header className="h-14 bg-surface-dark-1 text-white flex items-center justify-between px-4 md:px-6 z-50 shrink-0 border-b border-white/5 shadow-2xl relative gap-2">
      <div className="flex items-center gap-3 md:gap-4 shrink-0 z-30">
        <div className="flex items-center gap-2 mr-1">
          <div className="w-8 h-8 bg-surface-dark-1 border border-white/10 rounded-lg flex items-center justify-center shadow-lg">
            <img src="/logo.svg" alt="Kreathief" className="w-5 h-5 object-contain" />
          </div>
          <span className="font-black text-lg tracking-tighter uppercase hidden lg:block">Kreathief</span>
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

        <div className="flex items-center gap-0.5">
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
          <div className="flex items-center min-w-0 max-w-[140px] sm:max-w-[220px] md:max-w-[280px]">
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
                className="bg-surface-dark-3 border-b-2 border-brand-500 text-white text-sm font-bold px-2 py-0.5 outline-none w-full max-w-[240px] rounded shadow-lg text-center truncate"
              />
            ) : (
              <button
                data-testid="project-title-display"
                onClick={() => setIsEditingTitle(true)}
                className="text-sm font-medium text-white hover:text-brand-400 transition-colors px-2 py-0.5 rounded hover:bg-white/5 truncate max-w-full text-center"
                title="Click to rename"
              >
                {String(projectTitle || 'Untitled')}
              </button>
            )}
          </div>

          <div className="flex items-center justify-center w-5 h-5 ml-1 select-none shrink-0" title={getSaveStatus()}>
            {isSaving ? (
              <div className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse"></div>
            ) : hasUnsavedChanges ? (
              <div className="w-1.5 h-1.5 rounded-full bg-orange-500"></div>
            ) : (
              <Icons.Cloud className="w-3.5 h-3.5 text-gray-500" />
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 md:gap-4 shrink-0 z-30">
        {/* AI Button — prominent unified entry point for all AI features */}
        <Button
          onClick={() => setShowAIOverlay(!showAIOverlay)}
          aria-label="Open AI tools"
          title="Open Kreathief Agent (AI Design & Image Studio)"
          variant={showAIOverlay ? 'secondary' : 'ghost'}
          size="sm"
          className={`flex items-center gap-1.5 font-bold px-3 rounded-lg border transition-all ${
            showAIOverlay
              ? 'bg-brand-600 text-white border-brand-400 shadow-[0_0_20px_rgba(125,42,232,0.45)]'
              : 'bg-gradient-to-r from-brand-600/20 via-purple-600/15 to-indigo-600/20 border-brand-500/40 hover:border-brand-400 text-white shadow-[0_0_14px_rgba(125,42,232,0.2)]'
          }`}
        >
          <Icons.Sparkles className={`w-3.5 h-3.5 ${showAIOverlay ? 'text-white' : 'text-brand-400'}`} />
          <span>Agent</span>
        </Button>

        <div className="h-4 w-px bg-gray-800"></div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowDevMode(true)}
            className="hover:text-emerald-300 transition-colors"
            title="Dev Mode: Free CSS, Tailwind, JSX & Design Tokens Inspector"
            aria-label="Open Dev Mode Inspector"
          >
            <Icons.Code className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowReviewPanel(!showReviewPanel)}
            className={showReviewPanel ? 'text-cyan-300 bg-cyan-500/15' : 'hover:text-cyan-300 transition-colors'}
            title="Client Review & AI Comments"
            aria-label="Toggle client review panel"
          >
            <Icons.MessageSquare className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onShare}
            className="hover:text-accent transition-colors"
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
              <div className="absolute right-0 mt-2 w-60 rounded-xl bg-surface-dark-2 border border-white/10 shadow-2xl p-2 z-50 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowDevMode(true);
                    setShowHeaderOverflow(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-gray-200 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <span>Dev Mode (CSS / Tailwind)</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black uppercase">
                    FREE
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowBulkCreate(true);
                    setShowHeaderOverflow(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-gray-200 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <span>Bulk Create (CSV Merge)</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black uppercase">
                    FREE
                  </span>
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
          size="sm"
          onClick={onDownload}
          className="flex items-center gap-1.5 hover:bg-accent hover:text-white hover:shadow-glow-accent active:scale-95"
        >
          <Icons.Download className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{t('nav.export')}</span>
        </Button>

        {user && (
          <button
            onClick={() => useStore.getState().setShowProfileModal(true)}
            className="w-7 h-7 rounded-full border border-surface-dark-5 flex items-center justify-center overflow-hidden shadow-sm hover:border-brand-600 transition-colors cursor-pointer relative bg-brand-600/20 text-micro font-bold text-brand-300"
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
      {showDevMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <React.Suspense fallback={null}>
            <DevModeModal onClose={() => setShowDevMode(false)} />
          </React.Suspense>,
          document.body
        )}
      {showBulkCreate &&
        typeof document !== 'undefined' &&
        createPortal(
          <React.Suspense fallback={null}>
            <BulkCreateModal onClose={() => setShowBulkCreate(false)} />
          </React.Suspense>,
          document.body
        )}
    </header>
  );
};
