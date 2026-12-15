import React, { Component, ErrorInfo, ReactNode } from 'react';
import { log } from '../utils/log';
import { getErrorDetails } from '../utils/errorMessages';
import { BrandLoader } from './BrandLoader';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode | ((error: Error, reset: () => void) => ReactNode);
  onReset?: () => void;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  componentName?: string;
  variant?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  isAutoReloading: boolean;
}

const REACT_185_PATTERN = /#185|maximum update depth|objects are not valid as a react child/i;
const CHUNK_LOAD_ERROR_PATTERN =
  /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror|loading chunk .* failed|error loading dynamically imported module|unable to preload css|expected a javascript(?:-or-wasm)? module script|mime type of "text\/html"/i;
const CHUNK_RELOAD_STORAGE_KEY = 'kreathief_chunk_reload_at';

function isReact185Error(error: Error | null): boolean {
  if (!error) {
    return false;
  }
  return REACT_185_PATTERN.test(error.message || '') || REACT_185_PATTERN.test(error.stack || '');
}

export function isChunkLoadError(error: Error | null): boolean {
  if (!error) {
    return false;
  }
  const msg = error.message || '';
  const name = error.name || '';
  const stack = error.stack || '';
  if (
    CHUNK_LOAD_ERROR_PATTERN.test(msg) ||
    CHUNK_LOAD_ERROR_PATTERN.test(name) ||
    CHUNK_LOAD_ERROR_PATTERN.test(stack)
  ) {
    return true;
  }
  // Safari/Chromium dynamic import errors sometimes surface as plain "Failed to fetch" or "Load failed"
  if (/^(?:failed to fetch|load failed)$/i.test(msg.trim()) && /\/assets\/|lazy|preload|import/i.test(stack)) {
    return true;
  }
  return false;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, isAutoReloading: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let shouldAutoReload = false;
    if (typeof window !== 'undefined' && isChunkLoadError(error)) {
      try {
        const now = Date.now();
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
        shouldAutoReload = !Number.isFinite(lastReload) || now - lastReload > 60_000;
      } catch {
        shouldAutoReload = false;
      }
    }
    return { hasError: true, error, isAutoReloading: shouldAutoReload };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const componentName = this.props.componentName || 'unknown';
    const variant = this.props.variant || 'inline';
    log.error(`[ErrorBoundary:${componentName}] Caught error`, error, {
      componentName,
      variant,
      componentStack: errorInfo.componentStack,
    });
    try {
      localStorage.setItem(
        'kreathief_crash',
        JSON.stringify({
          message: error.message,
          name: error.name,
          componentName,
          time: new Date().toISOString(),
        })
      );
    } catch {}
    if (typeof window !== 'undefined' && import.meta.env.PROD && Boolean(import.meta.env.VITE_SENTRY_DSN)) {
      void import('@sentry/react')
        .then((Sentry) => {
          Sentry.captureException(error, {
            tags: { componentName, variant },
            extra: { componentStack: errorInfo.componentStack },
          });
        })
        .catch(() => {
          // Ignore telemetry reporting failures
        });
    }
    this.props.onError?.(error, errorInfo);

    // If a new production deploy replaced hashed lazy chunks, flush stale SW precaches
    // and trigger a single guarded reload so the browser loads the new index.html.
    if (typeof window !== 'undefined' && isChunkLoadError(error)) {
      try {
        const now = Date.now();
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
        if (!Number.isFinite(lastReload) || now - lastReload > 60_000) {
          sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
          void this.clearCacheAndReload();
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  reset = () => {
    this.props.onReset?.();
    this.setState({ hasError: false, error: null, isAutoReloading: false });
  };

  resetEditorState = async () => {
    try {
      const { useStore } = await import('../store/useStore');
      const state = useStore.getState() as Record<string, any>;
      state.setSelectedLayerIds?.([]);
      state.setShowAIOverlay?.(false);
      state.setPendingCommentPin?.(null);
      state.setSpatialPin?.(null);
      state.cancelAgenticWorkflow?.();
      if (typeof state.zoom !== 'number' || !Number.isFinite(state.zoom) || state.zoom <= 0) {
        state.setZoom?.(1);
      }
    } catch {
      // Proceed with boundary reset even if store recovery fails
    }
    try {
      localStorage.removeItem('kreathief_crash');
    } catch {}
    this.reset();
  };

  reloadStudio = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  clearCacheAndReload = async () => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      localStorage.removeItem('kreathief_crash');
    } catch {}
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
      // Ignore cache cleanup failures and proceed with reload
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError && this.state.error) {
      if (this.state.isAutoReloading) {
        return (
          <div className="min-h-screen w-full bg-[#09090b] flex items-center justify-center">
            <BrandLoader size="lg" />
          </div>
        );
      }
      const { fallback, componentName, variant } = this.props;
      if (typeof fallback === 'function') {
        return fallback(this.state.error, this.reset);
      }
      if (fallback) {
        return fallback;
      }
      const details = getErrorDetails(this.state.error);
      const isRenderLoopError = isReact185Error(this.state.error);
      const isStaleChunkError = isChunkLoadError(this.state.error);
      const showEditorReset =
        !isStaleChunkError && (isRenderLoopError || /editor|canvas|panel|studio/i.test(componentName || ''));
      const heading = isStaleChunkError
        ? 'New Studio Version Available'
        : isRenderLoopError
          ? 'Editor Render Loop Detected'
          : details.message;
      const suggestion = isStaleChunkError
        ? 'Kreathief was just updated. Reload once to fetch the latest studio assets safely.'
        : isRenderLoopError
          ? 'Your projects are safe. Resetting transient editor state clears stuck selections or overlays without losing your artwork.'
          : details.suggestion;

      if (variant === 'fullscreen' || variant === 'page') {
        return (
          <div className="min-h-screen w-full bg-[#09090b] text-white flex flex-col items-center justify-center p-6">
            <div className="max-w-md w-full bg-[#111114] border border-white/10 rounded-2xl p-8 text-center shadow-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-400 mb-2">
                {componentName ? `${componentName} Recovery` : 'Studio Recovery'}
              </div>
              <h1 className="text-xl font-semibold text-white mb-2" title={this.state.error.message || 'Error'}>
                {heading}
              </h1>
              <p className="text-sm text-neutral-400 mb-4">{suggestion}</p>
              {this.state.error.message && (
                <p className="text-[11px] font-mono text-neutral-500 bg-white/[0.03] border border-white/5 rounded-lg px-3 py-2 mb-5 break-words line-clamp-2">
                  {this.state.error.name ? `${this.state.error.name}: ` : ''}
                  {this.state.error.message}
                </p>
              )}
              <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 justify-center">
                {showEditorReset && (
                  <button
                    type="button"
                    onClick={() => void this.resetEditorState()}
                    className="px-4 py-2 bg-white text-black hover:bg-neutral-200 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Reset Editor State
                  </button>
                )}
                <button
                  type="button"
                  onClick={this.reset}
                  className={
                    showEditorReset
                      ? 'px-4 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg text-xs font-medium transition-colors'
                      : 'px-4 py-2 bg-white text-black hover:bg-neutral-200 rounded-lg text-xs font-semibold transition-colors'
                  }
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={this.reloadStudio}
                  className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg text-xs font-medium transition-colors"
                >
                  Reload Studio
                </button>
                <button
                  type="button"
                  onClick={() => void this.clearCacheAndReload()}
                  className="px-4 py-2 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 rounded-lg text-xs font-medium transition-colors"
                >
                  Clear Cache &amp; Reload
                </button>
              </div>
            </div>
          </div>
        );
      }
      return (
        <div className="flex flex-col items-center justify-center p-6 bg-red-500/10 border border-red-500/20 rounded-lg min-h-[200px]">
          <p className="text-red-400 text-sm font-medium mb-1 text-center" title={this.state.error.message || 'Error'}>
            {componentName ? `${componentName}: ${heading}` : heading}
          </p>
          <p className="text-red-300/60 text-xs text-center mb-4 max-w-[260px]">{suggestion}</p>
          <div className="flex items-center gap-2">
            {showEditorReset && (
              <button
                type="button"
                onClick={() => void this.resetEditorState()}
                className="px-3.5 py-1.5 bg-white text-black hover:bg-neutral-200 rounded text-xs font-semibold transition-colors"
              >
                Reset Editor State
              </button>
            )}
            <button
              type="button"
              onClick={this.reset}
              className="px-4 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded text-xs font-medium transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
