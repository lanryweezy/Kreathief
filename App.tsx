import React, { Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { User } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';

const StudioShell = React.lazy(() => import('./StudioShell'));
const LandingPage = React.lazy(() => import('./components/LandingPage').then((m) => ({ default: m.LandingPage })));
const NodeWorkspaceLanding = React.lazy(() =>
  import('./components/pages/NodeWorkspaceLanding').then((m) => ({ default: m.NodeWorkspaceLanding }))
);
const BlogList = React.lazy(() => import('./components/blog/BlogList').then((m) => ({ default: m.BlogList })));
const BlogPostView = React.lazy(() =>
  import('./components/blog/BlogPostView').then((m) => ({ default: m.BlogPostView }))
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
const PwaInstallBanner = React.lazy(() =>
  import('./components/ui/PwaInstallBanner').then((m) => ({ default: m.PwaInstallBanner }))
);

const LoadingFallback = () => (
  <div className="flex h-dvh w-full items-center justify-center bg-surface-dark-0 flex-col gap-3">
    <div className="w-7 h-7 rounded-full border-2 border-brand-500 border-t-transparent animate-spin"></div>
    <div className="text-xs text-gray-400 font-medium tracking-wide">Loading workspace...</div>
  </div>
);

const PUBLIC_STATIC_PATHS = new Set([
  '/',
  '/node',
  '/blog',
  '/about',
  '/privacy',
  '/terms',
  '/security',
  '/contact',
  '/help',
  '/changelog',
  '/api',
  '/pricing',
  '/canvas',
]);

function hasPersistedSession(): boolean {
  try {
    if (localStorage.getItem('kreathief_guest_session') || localStorage.getItem('kreathief_qa_session')) {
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
  if (search.includes('share=')) {
    return false;
  }
  if (hasPersistedSession()) {
    return false;
  }
  if (PUBLIC_STATIC_PATHS.has(pathname)) {
    return true;
  }
  return pathname.startsWith('/blog/');
}

const App: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handlePublicGuestEntry = () => {
    const guestUser: User = {
      id: `guest_${crypto.randomUUID().slice(0, 7)}`,
      email: 'guest@kreathief.local',
      name: 'Guest Creator',
      avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=guest`,
      plan: 'free',
      isGuest: true,
    };
    localStorage.setItem('kreathief_guest_session', JSON.stringify(guestUser));
    navigate('/editor');
  };

  if (!isPublicMarketingRoute(location.pathname, location.search)) {
    return (
      <ErrorBoundary componentName="Kreathief Studio" variant="fullscreen">
        <Suspense fallback={<LoadingFallback />}>
          <StudioShell
            deferredInstallPrompt={deferredInstallPrompt}
            onClearInstallPrompt={() => setDeferredInstallPrompt(null)}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary componentName="Kreathief Studio" variant="fullscreen">
      <Suspense fallback={<LoadingFallback />}>
        <Routes>
          <Route
            path="/"
            element={<LandingPage onGetStarted={handlePublicGuestEntry} onTryGuest={handlePublicGuestEntry} />}
          />
          <Route path="/node" element={<NodeWorkspaceLanding />} />
          <Route path="/blog" element={<BlogList />} />
          <Route path="/blog/:id" element={<BlogPostView />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/help" element={<HelpCenterPage />} />
          <Route path="/changelog" element={<ChangelogPage />} />
          <Route path="/api" element={<APIPage />} />
          <Route path="/pricing" element={<Navigate to="/#pricing" replace />} />
          <Route path="/canvas" element={<Navigate to="/node" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {deferredInstallPrompt && (
        <Suspense fallback={null}>
          <PwaInstallBanner
            deferredPrompt={deferredInstallPrompt}
            onClearPrompt={() => setDeferredInstallPrompt(null)}
          />
        </Suspense>
      )}
    </ErrorBoundary>
  );
};

export default App;
