import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Analytics } from '@vercel/analytics/react';
import App from './App';
import './index.css';
import './styles/cursors.css';

// Defer Sentry SDK initialization off the critical rendering path
if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN && typeof window !== 'undefined') {
  const initSentry = () => {
    import('@sentry/react')
      .then((Sentry) => {
        Sentry.init({
          dsn: import.meta.env.VITE_SENTRY_DSN,
          release: import.meta.env.VITE_SENTRY_RELEASE || 'kreathief@local',
          environment: import.meta.env.MODE,
          integrations: [Sentry.browserTracingIntegration(), Sentry.replayIntegration()],
          tracesSampleRate: 0.1,
          tracePropagationTargets: [/^https:\/\/kreathief\.vercel\.app\/api/, /^https:\/\/.*\.vercel\.app\/api/],
          replaysSessionSampleRate: 0.1,
          replaysOnErrorSampleRate: 1.0,
        });
      })
      .catch(() => {
        // Ignore telemetry load failure
      });
  };
  if ('requestIdleCallback' in window) {
    (
      window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }
    ).requestIdleCallback(initSentry, { timeout: 3000 });
  } else {
    setTimeout(initSentry, 1500);
  }
}

// Defer Core Web Vitals telemetry into browser idle time in production
if (import.meta.env.PROD && typeof window !== 'undefined') {
  const startVitals = () => {
    void import('./utils/performance').then((m) => m.initWebVitals?.()).catch(() => {});
  };
  if ('requestIdleCallback' in window) {
    (
      window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }
    ).requestIdleCallback(startVitals, { timeout: 4000 });
  } else {
    setTimeout(startVitals, 2000);
  }
}

if (typeof window !== 'undefined') {
  // Auto-recover once when a freshly deployed Vercel build invalidates old lazy-chunk hashes.
  // Clear stale Service Worker HTML precaches before reloading so the browser fetches fresh index.html.
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const now = Date.now();
      const lastReload = Number(sessionStorage.getItem('kreathief_chunk_reload_at') || '0');
      if (!Number.isFinite(lastReload) || now - lastReload > 60_000) {
        event.preventDefault();
        sessionStorage.setItem('kreathief_chunk_reload_at', String(now));
        const clearStaleSwAndReload = async () => {
          try {
            if ('serviceWorker' in navigator) {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
            }
            if ('caches' in window) {
              const keys = await window.caches.keys();
              await Promise.all(keys.map((k) => window.caches.delete(k)));
            }
          } catch {
            // Proceed with reload even if cache cleanup is blocked
          }
          window.location.reload();
        };
        void clearStaleSwAndReload();
      }
    } catch {
      // Ignore storage access restrictions
    }
  });

  // Note: console.error patched by Sentry SDK automatically via browserTracingIntegration
  window.addEventListener('error', (e) => {
    try {
      localStorage.setItem(
        'kreathief_crash',
        JSON.stringify({ time: Date.now(), message: e.message, filename: e.filename, lineno: e.lineno })
      );
    } catch {}
  });
  window.addEventListener('unhandledrejection', (e) => {
    try {
      localStorage.setItem(
        'kreathief_crash',
        JSON.stringify({ time: Date.now(), reason: String(e.reason).slice(0, 500) })
      );
    } catch {}
  });
}

const isDeployedOrigin =
  typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App />
        {isDeployedOrigin && <Analytics />}
      </BrowserRouter>
    </HelmetProvider>
  </React.StrictMode>
);
