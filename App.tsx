import React, { Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandLoader } from './components/BrandLoader';
import { ToastContainer } from './components/Toast';
import { useStore } from './store/useStore';

const StudioShell = React.lazy(() => import('./StudioShell'));
const LandingPage = React.lazy(() => import('./components/LandingPage').then((m) => ({ default: m.LandingPage })));
const NodeWorkspaceLanding = React.lazy(() =>
  import('./components/pages/NodeWorkspaceLanding').then((m) => ({ default: m.NodeWorkspaceLanding }))
);
const BlogList = React.lazy(() => import('./components/blog/BlogList').then((m) => ({ default: m.BlogList })));
const BlogPostView = React.lazy(() =>
  import('./components/blog/BlogPostView').then((m) => ({ default: m.BlogPostView }))
);
const ProgrammaticSeoPage = React.lazy(() =>
  import('./components/pages/ProgrammaticSeoPage').then((m) => ({ default: m.ProgrammaticSeoPage }))
);
const ToolsDirectoryPage = React.lazy(() =>
  import('./components/pages/ToolsDirectoryPage').then((m) => ({ default: m.ToolsDirectoryPage }))
);
const FeatureLandingPage = React.lazy(() =>
  import('./components/pages/FeatureLandingPage').then((m) => ({ default: m.FeatureLandingPage }))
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
const ShowcasePage = React.lazy(() =>
  import('./components/pages/ShowcasePage').then((m) => ({ default: m.ShowcasePage }))
);
const MockupClientProofView = React.lazy(() =>
  import('./components/pages/MockupClientProofView').then((m) => ({ default: m.MockupClientProofView }))
);
const BenchmarksPage = React.lazy(() =>
  import('./components/pages/BenchmarksPage').then((m) => ({ default: m.BenchmarksPage }))
);
const McpPage = React.lazy(() => import('./components/pages/McpPage').then((m) => ({ default: m.McpPage })));
const ArenaPage = React.lazy(() => import('./components/pages/ArenaPage').then((m) => ({ default: m.ArenaPage })));
const RemixDesignPage = React.lazy(() =>
  import('./components/pages/RemixDesignPage').then((m) => ({ default: m.RemixDesignPage }))
);
const PricingPage = React.lazy(() =>
  import('./components/pages/PricingPage').then((m) => ({ default: m.PricingPage }))
);
const Trends2027LandingPage = React.lazy(() =>
  import('./components/pages/Trends2027LandingPage').then((m) => ({ default: m.Trends2027LandingPage }))
);
const PwaInstallBanner = React.lazy(() =>
  import('./components/ui/PwaInstallBanner').then((m) => ({ default: m.PwaInstallBanner }))
);
const GoogleOneTap = React.lazy(() => import('./components/GoogleOneTap').then((m) => ({ default: m.GoogleOneTap })));

const LoadingFallback = () => <BrandLoader fullScreen size="lg" />;

const PUBLIC_STATIC_PATHS = new Set([
  '/',
  '/node',
  '/blog',
  '/design-styles',
  '/sizes',
  '/compare',
  '/tools',
  '/about',
  '/privacy',
  '/terms',
  '/security',
  '/contact',
  '/help',
  '/changelog',
  '/api',
  '/pricing',
  '/trends-2027',
  '/showcase',
  '/mockup-proof',
  '/benchmarks',
  '/mcp',
  '/claude',
  '/chatgpt',
  '/arena',
  '/demo',
  '/templates',
  '/canvas',
]);

function hasPersistedSession(): boolean {
  try {
    if (localStorage.getItem('kreathief_qa_session')) {
      return true;
    }
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        return true;
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
  return false;
}

function isPublicMarketingRoute(pathname: string, search: string): boolean {
  if (pathname === '/remix' || pathname.startsWith('/remix/')) {
    return true;
  }
  if (search.includes('share=') || (pathname === '/node' && search.includes('studio=1'))) {
    return false;
  }
  // Always allow visitors (even signed-in users sharing links) to view Showcase, Pricing & Client Mockup Proofs directly.
  if (
    pathname === '/showcase' ||
    pathname === '/demo' ||
    pathname === '/pricing' ||
    pathname === '/trends-2027' ||
    pathname === '/mockup-proof' ||
    pathname === '/benchmarks' ||
    pathname === '/mcp' ||
    pathname === '/claude' ||
    pathname === '/chatgpt' ||
    pathname === '/arena'
  ) {
    return true;
  }
  if (hasPersistedSession()) {
    return false;
  }
  if (PUBLIC_STATIC_PATHS.has(pathname)) {
    return true;
  }
  return (
    pathname.startsWith('/blog/') ||
    pathname.startsWith('/design-styles/') ||
    pathname.startsWith('/sizes/') ||
    pathname.startsWith('/compare/') ||
    pathname.startsWith('/tools/') ||
    pathname.startsWith('/for/')
  );
}

const App: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const toasts = useStore((state) => state.toasts);
  const removeToast = useStore((state) => state.removeToast);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);

  useEffect(() => {
    if (location.search.includes('ref=')) {
      void import('./services/referralService')
        .then((m) => m.captureReferralCodeFromUrl(location.search))
        .catch(() => {});
    }
  }, [location.search]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleStartAuth = () => {
    navigate('/auth?mode=signup&redirect=/editor');
  };

  const handleEnterGuestStudio = () => {
    navigate('/editor?tool=studio');
  };

  if (!isPublicMarketingRoute(location.pathname, location.search)) {
    return (
      <MotionConfig reducedMotion="user">
        <ErrorBoundary componentName="Kreathief Studio" variant="fullscreen">
          <Suspense fallback={<LoadingFallback />}>
            <StudioShell
              deferredInstallPrompt={deferredInstallPrompt}
              onClearInstallPrompt={() => setDeferredInstallPrompt(null)}
            />
          </Suspense>
        </ErrorBoundary>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary componentName="Kreathief Studio" variant="fullscreen">
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            <Route
              path="/"
              element={<LandingPage onGetStarted={handleStartAuth} onTryGuest={handleEnterGuestStudio} />}
            />
            <Route path="/node" element={<NodeWorkspaceLanding />} />
            <Route path="/blog" element={<BlogList />} />
            <Route path="/blog/:id" element={<BlogPostView />} />
            <Route path="/design-styles" element={<ProgrammaticSeoPage section="styles" />} />
            <Route path="/design-styles/:slug" element={<ProgrammaticSeoPage section="styles" />} />
            <Route path="/sizes" element={<ProgrammaticSeoPage section="sizes" />} />
            <Route path="/sizes/:slug" element={<ProgrammaticSeoPage section="sizes" />} />
            <Route path="/compare" element={<ProgrammaticSeoPage section="compare" />} />
            <Route path="/compare/:slug" element={<ProgrammaticSeoPage section="compare" />} />
            <Route path="/tools" element={<ToolsDirectoryPage />} />
            <Route path="/tools/:slug" element={<FeatureLandingPage />} />
            <Route path="/for/:slug" element={<FeatureLandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/security" element={<SecurityPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/help" element={<HelpCenterPage />} />
            <Route path="/changelog" element={<ChangelogPage />} />
            <Route path="/api" element={<APIPage />} />
            <Route path="/showcase" element={<ShowcasePage />} />
            <Route path="/mockup-proof" element={<MockupClientProofView />} />
            <Route path="/benchmarks" element={<BenchmarksPage />} />
            <Route path="/mcp" element={<McpPage />} />
            <Route path="/claude" element={<McpPage defaultClient="claude-desktop" />} />
            <Route path="/chatgpt" element={<McpPage defaultClient="chatgpt" />} />
            <Route path="/arena" element={<ArenaPage />} />
            <Route path="/remix" element={<RemixDesignPage />} />
            <Route path="/remix/:slug" element={<RemixDesignPage />} />
            <Route path="/demo" element={<ShowcasePage />} />
            <Route path="/templates" element={<ProgrammaticSeoPage section="styles" />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/trends-2027" element={<Trends2027LandingPage />} />
            <Route path="/canvas" element={<Navigate to="/node" replace />} />
            <Route path="/nodes" element={<Navigate to="/node" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <Suspense fallback={null}>
          <GoogleOneTap
            context="use"
            onSuccess={() => {
              navigate('/dashboard', { replace: true });
            }}
          />
        </Suspense>
        {deferredInstallPrompt && (
          <Suspense fallback={null}>
            <PwaInstallBanner
              deferredPrompt={deferredInstallPrompt}
              onClearPrompt={() => setDeferredInstallPrompt(null)}
            />
          </Suspense>
        )}
        <ToastContainer toasts={toasts} onRemove={removeToast} />
      </ErrorBoundary>
    </MotionConfig>
  );
};

export default App;
