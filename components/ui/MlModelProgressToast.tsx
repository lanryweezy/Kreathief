import React, { useEffect, useState } from 'react';
import { Icons } from '../../constants';

export interface MlProgressEventDetail {
  active: boolean;
  engine?: string;
  status?: string;
  progress?: number;
}

export function dispatchMlProgress(detail: MlProgressEventDetail): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent<MlProgressEventDetail>('kreathief:ml-progress', { detail }));
}

export const MlModelProgressToast: React.FC = () => {
  const [state, setState] = useState<MlProgressEventDetail>({ active: false, progress: 0 });

  useEffect(() => {
    const onProgress = (event: Event) => {
      const detail = (event as CustomEvent<MlProgressEventDetail>).detail;
      if (!detail) {
        return;
      }
      setState(detail);
    };

    window.addEventListener('kreathief:ml-progress', onProgress);
    return () => window.removeEventListener('kreathief:ml-progress', onProgress);
  }, []);

  if (!state.active) {
    return null;
  }

  const clamped = Math.max(0, Math.min(100, Math.round(state.progress ?? 0)));

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="ml-model-progress-toast"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[180] w-[320px] max-w-[calc(100vw-24px)] rounded-xl border border-white/15 bg-[#11121b]/95 backdrop-blur-md px-3.5 py-2.5 shadow-2xl pointer-events-none"
    >
      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <Icons.Sparkles className="w-3.5 h-3.5 text-brand-400 shrink-0 animate-pulse" />
          <span className="font-semibold text-white truncate">{state.engine || 'On-Device AI'}</span>
        </div>
        <span className="font-mono text-[11px] text-brand-300 shrink-0">{clamped}%</span>
      </div>
      <div className="text-[11px] text-gray-300 truncate mb-1.5">{state.status || 'Preparing local ML runtime...'}</div>
      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-brand-500 to-cyan-400 transition-all duration-200"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
