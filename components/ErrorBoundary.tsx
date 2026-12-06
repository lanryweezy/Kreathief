import React, { Component, ErrorInfo, ReactNode } from 'react';
import { log } from '../utils/log';
import { getErrorDetails } from '../utils/errorMessages';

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
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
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
    if (typeof window !== 'undefined') {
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
  }

  reset = () => {
    this.props.onReset?.();
    this.setState({ hasError: false, error: null });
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
      const { fallback, componentName, variant } = this.props;
      if (typeof fallback === 'function') {
        return fallback(this.state.error, this.reset);
      }
      if (fallback) {
        return fallback;
      }
      const details = getErrorDetails(this.state.error);
      if (variant === 'fullscreen' || variant === 'page') {
        return (
          <div className="min-h-screen w-full bg-[#09090b] text-white flex flex-col items-center justify-center p-6">
            <div className="max-w-md w-full bg-[#111114] border border-white/10 rounded-2xl p-8 text-center shadow-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-400 mb-2">
                {componentName ? `${componentName} Recovery` : 'Studio Recovery'}
              </div>
              <h1 className="text-xl font-semibold text-white mb-2" title={this.state.error.message || 'Error'}>
                {details.message}
              </h1>
              <p className="text-sm text-neutral-400 mb-6">{details.suggestion}</p>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                <button
                  type="button"
                  onClick={this.reset}
                  className="px-4 py-2 bg-white text-black hover:bg-neutral-200 rounded-lg text-xs font-semibold transition-colors"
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
          <p className="text-red-400 text-sm font-medium mb-1" title={this.state.error.message || 'Error'}>
            {componentName ? `${componentName}: ${details.message}` : details.message}
          </p>
          <p className="text-red-300/60 text-xs text-center mb-4 max-w-[260px]">{details.suggestion}</p>
          <button
            type="button"
            onClick={this.reset}
            className="px-4 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded text-xs font-medium transition-colors"
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
