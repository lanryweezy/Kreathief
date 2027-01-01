import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { Routes, Route, useNavigate, Navigate, useLocation, useParams } from 'react-router-dom';
import { ToastContainer } from './components/Toast';
import { OfflineSyncBanner } from './components/ui/OfflineSyncBanner';
import { PwaInstallBanner } from './components/ui/PwaInstallBanner';
import { useStore } from './store/useStore';
import { authService } from './services/authService';
import { storageService } from './services/storageService';
import { isSupabaseConfigured } from './lib/supabase/client';
import { User, Project } from './types';
import { performanceService } from './services/performanceService';
import { log } from './utils/log';
import { BrandLoader } from './components/BrandLoader';

const OnboardingTour = React.lazy(() =>
  import('./components/OnboardingTour').then((m) => ({ default: m.OnboardingTour }))
);
const EditorSkeleton = React.lazy(() =>
  import('./components/EditorSkeleton').then((m) => ({ default: m.EditorSkeleton }))
);

// Lazy load all route-level and modal components for code splitting
const LandingPage = React.lazy(() => import('./components/LandingPage').then((m) => ({ default: m.LandingPage })));
const BlogList = React.lazy(() => import('./components/blog/BlogList').then((m) => ({ default: m.BlogList })));
const BlogPostView = React.lazy(() =>
  import('./components/blog/BlogPostView').then((m) => ({ default: m.BlogPostView }))
);
const FeedbackModal = React.lazy(() =>
  import('./components/modals/FeedbackModal').then((m) => ({ default: m.FeedbackModal }))
);
const ProfileModal = React.lazy(() =>
  import('./components/modals/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const VersionDiffModal = React.lazy(() =>
  import('./components/modals/VersionDiffModal').then((m) => ({ default: m.VersionDiffModal }))
);
const UserProfilePage = React.lazy(() =>
  import('./components/UserProfilePage').then((m) => ({ default: m.UserProfilePage }))
);
const AboutPage = React.lazy(() => import('./components/pages/StaticPages').then((m) => ({ default: m.AboutPage })));
const PrivacyPage = React.lazy(() =>
  import('./components/pages/StaticPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = React.lazy(() => import('./components/pages/StaticPages').then((m) => ({ default: m.TermsPage })));
const SecurityPage = React.lazy(() =>
  import('./components/pages/StaticPages').then((m) => ({ default: m.SecurityPage }))
);
const ContactPage = React.lazy(() =>
  import('./components/pages/StaticPages').then((m) => ({ default: m.ContactPage }))
);
const HelpCenterPage = React.lazy(() =>
  import('./components/pages/StaticPages').then((m) => ({ default: m.HelpCenterPage }))
);
const ChangelogPage = React.lazy(() =>
  import('./components/pages/StaticPages').then((m) => ({ default: m.ChangelogPage }))
);
const APIPage = React.lazy(() => import('./components/pages/StaticPages').then((m) => ({ default: m.APIPage })));

const NodeWorkspaceLanding = React.lazy(() =>
  import('./components/pages/NodeWorkspaceLanding').then((m) => ({ default: m.NodeWorkspaceLanding }))
);
const NodeGraph = React.lazy(() => import('./components/nodes/NodeGraph').then((m) => ({ default: m.NodeGraph })));

const ToolsDirectoryPage = React.lazy(() =>
  import('./components/pages/ToolsDirectoryPage').then((m) => ({ default: m.ToolsDirectoryPage }))
);
const FeatureLandingPage = React.lazy(() =>
  import('./components/pages/FeatureLandingPage').then((m) => ({ default: m.FeatureLandingPage }))
);
const ProgrammaticSeoPage = React.lazy(() =>
  import('./components/pages/ProgrammaticSeoPage').then((m) => ({ default: m.ProgrammaticSeoPage }))
);
const CheckoutSuccessPage = React.lazy(() =>
  import('./components/CheckoutSuccessPage').then((m) => ({ default: m.CheckoutSuccessPage }))
);
const ShortShareRoute = React.lazy(() =>
  import('./components/review/ShortShareRoute').then((m) => ({ default: m.ShortShareRoute }))
);
const RemixDesignPage = React.lazy(() =>
  import('./components/pages/RemixDesignPage').then((m) => ({ default: m.RemixDesignPage }))
);

function ProfileRoute() {
  const { userId } = useParams();
  const navigate = useNavigate();
  return <UserProfilePage userId={userId || ''} onBack={() => navigate(-1)} />;
}

// Lazy load main views for code splitting
const Auth = React.lazy(() => import('./components/Auth').then((module) => ({ default: module.Auth })));
const Dashboard = React.lazy(() =>
  import('./components/Dashboard').then((module) => ({
    default: module.Dashboard,
  }))
);
const Editor = React.lazy(() => import('./components/Editor').then((module) => ({ default: module.Editor })));
const AuthCallback = React.lazy(() =>
  import('./components/AuthCallback').then((module) => ({
    default: module.AuthCallback,
  }))
);

const LoadingFallback = () => <BrandLoader fullScreen size="lg" label="Loading workspace..." />;

interface StudioShellProps {
  deferredInstallPrompt?: any;
  onClearInstallPrompt?: () => void;
}

export const StudioShell: React.FC<StudioShellProps> = ({
  deferredInstallPrompt: externalInstallPrompt,
  onClearInstallPrompt,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useStore((state) => state.user);
  const setUser = useStore((state) => state.setUser);
  const toasts = useStore((state) => state.toasts);
  const removeToast = useStore((state) => state.removeToast);
  const showFeedbackModal = useStore((state) => state.showFeedbackModal);
  const showProfileModal = useStore((state) => state.showProfileModal);
  const showVersionDiff = useStore((state) => state.showVersionDiff);
  const [currentProject, setCurrentProject] = useState<Project | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [internalInstallPrompt, setInternalInstallPrompt] = useState<any>(null);

  const deferredInstallPrompt = externalInstallPrompt ?? internalInstallPrompt;
  const handleClearInstallPrompt = () => {
    setInternalInstallPrompt(null);
    onClearInstallPrompt?.();
  };

  useEffect(() => {
    let cancelled = false;
    const initApp = async () => {
      // Safety timeout to ensure app always boots
      const safetyTimeout = setTimeout(() => {
        if (!cancelled) {
          setLoading(false);
          log.warn('App initialization timed out, forcing mount');
        }
      }, 5000);

      try {
        // Initialize performance and storage
        performanceService.init();
        await storageService.init();

        // Register toast callback for storage service
        storageService.setToastCallback((message, type) => {
          useStore.getState().addToast(message, type);
        });

        // Surface font-load failures to the user
        import('./services/FontLoader')
          .then((m) => {
            m.setFontToastCallback((message, type) => {
              useStore.getState().addToast(message, type);
            });
          })
          .catch(() => {
            // Non-critical toast callback registration
          });

        // Warn developers when Supabase creds are missing (client falls back to a placeholder endpoint)
        if (import.meta.env.DEV && !isSupabaseConfigured) {
          useStore.getState().addToast('Supabase is not configured — cloud sync and auth are disabled.', 'warning');
        }

        // Check Supabase auth session
        const savedUser = await authService.getSession();
        if (!cancelled && savedUser) {
          setUser(savedUser);
          void import('./services/copyBrandIntelligenceEngine')
            .then(({ hydrateTasteMemoryFromCloud }) => hydrateTasteMemoryFromCloud())
            .catch(() => {});
        } else if (
          !cancelled &&
          ((window.location.pathname === '/editor' &&
            (new URLSearchParams(window.location.search).get('review') === '1' ||
              new URLSearchParams(window.location.search).get('remix') === '1' ||
              new URLSearchParams(window.location.search).get('guest') === '1' ||
              new URLSearchParams(window.location.search).has('tool') ||
              new URLSearchParams(window.location.search).get('mode')?.toLowerCase() === 'comment')) ||
            (window.location.pathname === '/node' && new URLSearchParams(window.location.search).get('studio') === '1'))
        ) {
          const params = new URLSearchParams(window.location.search);
          const isRemix = params.get('remix') === '1';
          const isToolEntry = params.has('tool') || params.get('guest') === '1' || params.get('studio') === '1';
          // Preserve anonymous review, direct tool/node launches (?tool=* or /node?studio=1), or 1-click viral remix sessions without forcing an auth wall
          setUser({
            id: `${isRemix ? 'remix' : isToolEntry ? 'guest' : 'reviewer'}_${crypto.randomUUID().slice(0, 7)}`,
            email: isRemix ? 'remix@kreathief.app' : isToolEntry ? 'guest@kreathief.app' : 'reviewer@kreathief.app',
            name: isRemix ? 'Remix Creator' : isToolEntry ? 'Studio Guest' : 'Client Reviewer',
            plan: 'free',
            isGuest: true,
          });
        }

        // Load staged 1-click Remix clone if arriving at /editor?remix=1
        if (
          !cancelled &&
          window.location.pathname === '/editor' &&
          new URLSearchParams(window.location.search).get('remix') === '1'
        ) {
          const { consumePendingRemixProject } = await import('./utils/remixLinkEngine');
          const pendingRemix = consumePendingRemixProject();
          if (!cancelled && pendingRemix) {
            setCurrentProject(pendingRemix);
            useStore.getState().addToast(`Remixed "${pendingRemix.name}" — every layer is editable.`, 'success');
            log.info('Loaded staged viral remix project into editor');
          }
        }

        // Restore unsaved session mirror if landing on /editor
        if (!cancelled && window.location.pathname === '/editor') {
          const mirror = await storageService.getSessionMirror();
          if (!cancelled && mirror && mirror.state) {
            const mirrorLayerCount = Array.isArray(mirror.state.artboards)
              ? mirror.state.artboards.reduce(
                  (acc: number, ab: any) => acc + (Array.isArray(ab?.layers) ? ab.layers.length : 0),
                  0
                )
              : Array.isArray((mirror.state as any).layers)
                ? (mirror.state as any).layers.length
                : 0;
            const isDefaultPlaceholder = !mirror.projectId || mirror.projectId === 'default';

            // Never revive an empty default/unattached canvas as "Restored Session".
            if (!(isDefaultPlaceholder && mirrorLayerCount === 0)) {
              let projectName = (mirror as { projectName?: string }).projectName;
              let existingProject: Project | undefined;
              if (mirror.projectId && mirror.projectId !== 'default') {
                try {
                  existingProject = await storageService.getProject(mirror.projectId);
                  if (!existingProject) {
                    const projects = await storageService.getAllProjects();
                    existingProject = projects.find((p: { id: string }) => p.id === mirror.projectId);
                  }
                  if ((!projectName || projectName === 'Restored Session') && existingProject?.name) {
                    projectName = existingProject.name;
                  }
                } catch {
                  // Ignore storage lookup error
                }
              }
              const cloudIsNewerAndMirrorEmpty =
                existingProject && existingProject.updatedAt > (mirror.timestamp || 0) + 5000 && mirrorLayerCount === 0;
              const restoredProject: any = cloudIsNewerAndMirrorEmpty
                ? existingProject
                : {
                    id: mirror.projectId || 'default',
                    name:
                      projectName && projectName !== 'Restored Session'
                        ? projectName
                        : existingProject?.name || 'Untitled Design',
                    updatedAt: mirror.timestamp || existingProject?.updatedAt || Date.now(),
                    state: mirror.state,
                  };
              if (!cancelled) {
                setCurrentProject(restoredProject);
                log.info('Restored project from session mirror');
              }
            }
          }
        }
      } catch (error) {
        log.error('App initialization failed', error);
      } finally {
        clearTimeout(safetyTimeout);
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    initApp();
    return () => {
      cancelled = true;
    };
  }, [setUser]); // Only run on mount (setUser is stable)

  // Auto-create a zero-friction guest session if an anonymous user navigates via SPA into /editor?tool=... or /editor?guest=1
  useEffect(() => {
    if (user || loading) {
      return;
    }
    if (location.pathname !== '/editor') {
      return;
    }
    const params = new URLSearchParams(location.search);
    if (
      params.has('tool') ||
      params.get('guest') === '1' ||
      params.get('remix') === '1' ||
      params.get('review') === '1'
    ) {
      const isRemix = params.get('remix') === '1';
      const isReview = params.get('review') === '1';
      setUser({
        id: `${isRemix ? 'remix' : isReview ? 'reviewer' : 'guest'}_${crypto.randomUUID().slice(0, 7)}`,
        email: isRemix ? 'remix@kreathief.app' : isReview ? 'reviewer@kreathief.app' : 'guest@kreathief.app',
        name: isRemix ? 'Remix Creator' : isReview ? 'Client Reviewer' : 'Studio Guest',
        plan: 'free',
        isGuest: true,
      });
    }
  }, [location.pathname, location.search, user, loading, setUser]);

  // Hydrate staged 1-click viral Remix clones even on SPA transitions into /editor?remix=1
  useEffect(() => {
    if (location.pathname !== '/editor') {
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.get('remix') !== '1') {
      return;
    }
    void import('./utils/remixLinkEngine').then(({ consumePendingRemixProject }) => {
      const pendingRemix = consumePendingRemixProject();
      if (pendingRemix) {
        setCurrentProject(pendingRemix);
        useStore.getState().addToast(`Remixed "${pendingRemix.name}" — every layer is editable.`, 'success');
      }
    });
  }, [location.pathname, location.search]);

  useEffect(() => {
    // Listen for auth state changes once on mount (never re-subscribe on route transitions)
    const unsubscribe = authService.onAuthChange((updatedUser) => {
      setUser(updatedUser);
      storageService.invalidateProjectsCache();
      if (updatedUser) {
        void storageService.retryPendingSync();
        void import('./services/copyBrandIntelligenceEngine')
          .then(({ hydrateTasteMemoryFromCloud }) => hydrateTasteMemoryFromCloud())
          .catch(() => {});
        if (!updatedUser.isGuest && updatedUser.id) {
          void import('./services/referralService')
            .then(async ({ claimPendingReferralIfEligible }) => {
              const res = await claimPendingReferralIfEligible(updatedUser.id);
              if (res.claimed && res.bonusCredits > 0) {
                const storeState = useStore.getState() as any;
                if (typeof storeState.addToast === 'function') {
                  storeState.addToast(
                    `Welcome bonus: +${res.bonusCredits} free AI credits unlocked via referral!`,
                    'success'
                  );
                }
                if (typeof storeState.setCredits === 'function' && typeof storeState.credits === 'number') {
                  storeState.setCredits(storeState.credits + res.bonusCredits);
                }
              }
            })
            .catch(() => {});
        }
        if (window.location.pathname === '/auth') {
          const queryRedirect = new URLSearchParams(window.location.search).get('redirect');
          const target =
            queryRedirect && queryRedirect.startsWith('/') && !queryRedirect.startsWith('//')
              ? queryRedirect
              : '/dashboard';
          navigate(target, { replace: true });
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [navigate, setUser]);

  useEffect(() => {
    if (!location.search.includes('share=')) {
      return;
    }
    const incomingParams = new URLSearchParams(location.search);
    const isReviewMode =
      incomingParams.get('review') === '1' || incomingParams.get('mode')?.toLowerCase() === 'comment';

    const handleShare = async () => {
      try {
        const { parseShareLink } = await import('./utils/shareUtils');
        const sharedProject = await parseShareLink(window.location.href);
        if (sharedProject) {
          setCurrentProject(sharedProject);
          if (!useStore.getState().user) {
            setUser({
              id: 'guest',
              name: 'Client Reviewer',
              email: 'guest@kreathief.app',
              plan: 'free',
              isGuest: true,
            });
          }
          if (isReviewMode) {
            useStore.getState().setShowReviewPanel(true);
          }
          navigate(isReviewMode ? '/editor?review=1&mode=comment' : '/editor', { replace: true });
        }
      } catch (shareErr) {
        log.error('Failed to parse share link:', shareErr);
      }
    };
    handleShare();
  }, [location.search, navigate, setUser]);

  // Local-First: Background Persistence
  useEffect(() => {
    // Redirect if already logged in and on landing/auth pages
    if (user && (location.pathname === '/' || location.pathname === '/auth')) {
      navigate('/dashboard');
    }
  }, [user, location.pathname, navigate]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInternalInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const resolvePostAuthRedirect = () => {
    const queryRedirect = new URLSearchParams(location.search).get('redirect');
    if (queryRedirect && queryRedirect.startsWith('/') && !queryRedirect.startsWith('//')) {
      return queryRedirect;
    }
    try {
      const saved = sessionStorage.getItem('kreathief_post_auth_redirect');
      if (saved && saved.startsWith('/') && !saved.startsWith('//')) {
        sessionStorage.removeItem('kreathief_post_auth_redirect');
        return saved;
      }
    } catch {
      // Ignore storage restrictions
    }
    return '/dashboard';
  };

  const handleLogin = (loggedInUser: User) => {
    try {
      localStorage.removeItem('kreathief_guest_session');
    } catch {
      // Ignore storage restrictions
    }
    storageService.invalidateProjectsCache();
    void storageService.retryPendingSync();
    void import('./services/copyBrandIntelligenceEngine')
      .then(({ hydrateTasteMemoryFromCloud }) => hydrateTasteMemoryFromCloud())
      .catch(() => {});
    setUser(loggedInUser);
    navigate(resolvePostAuthRedirect(), { replace: true });
  };

  const handleStartAuth = () => {
    navigate('/auth?mode=signup&redirect=/editor');
  };

  const handleLogout = async () => {
    localStorage.removeItem('kreathief_guest_session');
    storageService.resetSessionStateForAuthChange();
    await storageService.clearSessionMirror().catch(() => {});
    await authService.signOut();
    setUser(null);
    navigate('/auth');
  };

  const handleOpenProject = (project: Project) => {
    setCurrentProject(project);
    navigate('/editor');
  };

  const handleCreateProject = async () => {
    const newId = await useStore.getState().createProject('Untitled Design', {
      width: 1080,
      height: 1080,
      name: 'Instagram Post',
    });
    const created = useStore.getState().projects.find((p) => p.id === newId);
    setCurrentProject(created);
    navigate('/editor');
  };

  const handleBackToDashboard = () => {
    navigate('/dashboard');
    setCurrentProject(undefined);
  };

  const defaultProject = useMemo(() => {
    if (location.pathname !== '/editor' || useStore.getState().projectId) {
      return undefined;
    }
    return {
      id: 'default',
      name: 'Untitled',
      updatedAt: Date.now(),
      state: {
        artboards: [
          {
            id: 'default',
            name: 'Artboard 1',
            x: 0,
            y: 0,
            width: 1080,
            height: 1080,
            layers: [],
          },
        ],
        activeArtboardId: 'default',
        canvasBackgroundColor: '#ffffff',
        canvasFilters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          sepia: 0,
          grayscale: 0,
          blur: 0,
          opacity: 1,
          vignette: 0,
          hueRotate: 0,
        },
        canvasSize: { width: 1080, height: 1080, name: 'Square' },
      },
    } as any;
  }, [location.pathname]);

  // Only gate authenticated workspace routes on async auth/storage init;
  // public marketing, blog, and tool routes render immediately for fast FCP/LCP.
  const requiresAuthInit =
    location.pathname.startsWith('/dashboard') ||
    location.pathname.startsWith('/studio') ||
    location.pathname.startsWith('/editor') ||
    location.pathname.startsWith('/auth/callback');

  if (loading && requiresAuthInit) {
    return <LoadingFallback />;
  }

  return (
    <>
      <Suspense fallback={<LoadingFallback />}>
        <Routes>
          <Route
            path="/"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <LandingPage onGetStarted={handleStartAuth} onTryGuest={handleStartAuth} />
              </Suspense>
            }
          />
          <Route
            path="/node"
            element={
              <Suspense fallback={<LoadingFallback />}>
                {user || new URLSearchParams(location.search).get('studio') === '1' ? (
                  <div className="fixed inset-0 z-[100] bg-surface-dark-2">
                    <NodeGraph
                      onClose={() => navigate('/editor')}
                      onExportToCanvas={async (result) => {
                        const { extractNodeVideoPayload, stageVideoShotForEditor } =
                          await import('./services/nodeVideoToCanvasService');
                        const videoPayload = extractNodeVideoPayload(result);
                        if (videoPayload) {
                          stageVideoShotForEditor(videoPayload);
                        }
                        navigate('/editor');
                      }}
                    />
                  </div>
                ) : (
                  <NodeWorkspaceLanding />
                )}
              </Suspense>
            }
          />
          <Route path="/auth" element={<Auth onLogin={handleLogin} />} />
          <Route path="/auth/reset-password" element={<Auth onLogin={handleLogin} />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route
            path="/dashboard"
            element={
              user ? (
                <Dashboard
                  onOpenProject={handleOpenProject}
                  onCreateProject={handleCreateProject}
                  onLogout={handleLogout}
                  user={user}
                />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/studio"
            element={
              user ? (
                <Suspense fallback={<EditorSkeleton />}>
                  <Editor
                    initialProject={currentProject || defaultProject}
                    onBack={handleBackToDashboard}
                    user={user}
                  />
                </Suspense>
              ) : (
                <Navigate to={`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />
              )
            }
          />
          <Route
            path="/editor"
            element={
              user ? (
                <Suspense fallback={<EditorSkeleton />}>
                  <Editor
                    initialProject={currentProject || defaultProject}
                    onBack={handleBackToDashboard}
                    user={user}
                  />
                </Suspense>
              ) : (
                <Navigate to={`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />
              )
            }
          />
          <Route
            path="/tools"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ToolsDirectoryPage />
              </Suspense>
            }
          />
          <Route
            path="/tools/:slug"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <FeatureLandingPage />
              </Suspense>
            }
          />
          <Route
            path="/for/:slug"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <FeatureLandingPage />
              </Suspense>
            }
          />
          <Route
            path="/blog"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <BlogList />
              </Suspense>
            }
          />
          <Route
            path="/blog/:id"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <BlogPostView />
              </Suspense>
            }
          />
          <Route
            path="/design-styles"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ProgrammaticSeoPage section="styles" />
              </Suspense>
            }
          />
          <Route
            path="/design-styles/:slug"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ProgrammaticSeoPage section="styles" />
              </Suspense>
            }
          />
          <Route
            path="/sizes"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ProgrammaticSeoPage section="sizes" />
              </Suspense>
            }
          />
          <Route
            path="/sizes/:slug"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ProgrammaticSeoPage section="sizes" />
              </Suspense>
            }
          />
          <Route
            path="/compare"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ProgrammaticSeoPage section="compare" />
              </Suspense>
            }
          />
          <Route
            path="/compare/:slug"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ProgrammaticSeoPage section="compare" />
              </Suspense>
            }
          />
          <Route
            path="/profile/:userId"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ProfileRoute />
              </Suspense>
            }
          />

          <Route
            path="/about"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <AboutPage />
              </Suspense>
            }
          />
          <Route
            path="/privacy"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <PrivacyPage />
              </Suspense>
            }
          />
          <Route
            path="/terms"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <TermsPage />
              </Suspense>
            }
          />
          <Route
            path="/security"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <SecurityPage />
              </Suspense>
            }
          />
          <Route
            path="/contact"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ContactPage />
              </Suspense>
            }
          />
          <Route
            path="/help"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <HelpCenterPage />
              </Suspense>
            }
          />
          <Route
            path="/changelog"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <ChangelogPage />
              </Suspense>
            }
          />
          <Route
            path="/api"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <APIPage />
              </Suspense>
            }
          />
          <Route
            path="/r/:slug"
            element={
              <Suspense fallback={<EditorSkeleton />}>
                <ShortShareRoute />
              </Suspense>
            }
          />
          <Route
            path="/share/:slug"
            element={
              <Suspense fallback={<EditorSkeleton />}>
                <ShortShareRoute />
              </Suspense>
            }
          />
          <Route
            path="/remix"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <RemixDesignPage />
              </Suspense>
            }
          />
          <Route
            path="/remix/:slug"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <RemixDesignPage />
              </Suspense>
            }
          />
          <Route
            path="/success"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <CheckoutSuccessPage />
              </Suspense>
            }
          />
          <Route path="/pricing" element={<Navigate to="/#pricing" replace />} />
          <Route path="/canvas" element={<Navigate to="/node" replace />} />
          <Route path="/nodes" element={<Navigate to="/node" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <OfflineSyncBanner />
      <PwaInstallBanner deferredPrompt={deferredInstallPrompt} onClearPrompt={handleClearInstallPrompt} />
      <Suspense fallback={null}>
        <OnboardingTour />
        {showFeedbackModal && <FeedbackModal />}
        {showProfileModal && <ProfileModal />}
        {showVersionDiff && <VersionDiffModal />}
      </Suspense>
    </>
  );
};

export default StudioShell;
