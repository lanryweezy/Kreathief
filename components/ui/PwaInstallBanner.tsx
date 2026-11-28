import React, { useEffect, useState } from 'react';
import { Icons } from '../../constants';

const DISMISS_KEY = 'kreathief_pwa_install_dismissed_at';
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaInstallBannerProps {
  deferredPrompt: BeforeInstallPromptEvent | null;
  onClearPrompt: () => void;
}

export const PwaInstallBanner: React.FC<PwaInstallBannerProps> = ({ deferredPrompt, onClearPrompt }) => {
  const [dismissed, setDismissed] = useState(() => {
    if (typeof localStorage === 'undefined') {
      return false;
    }
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) {
      return false;
    }
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < COOLDOWN_MS;
  });

  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
    setIsStandalone(Boolean(standalone));
  }, []);

  if (!deferredPrompt || dismissed || isStandalone) {
    return null;
  }

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // Prompt rejected or unavailable
    } finally {
      onClearPrompt();
    }
  };

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setDismissed(true);
    onClearPrompt();
  };

  return (
    <div
      data-testid="pwa-install-banner"
      className="fixed bottom-20 md:bottom-5 right-4 z-overlay w-[min(340px,calc(100vw-32px))] rounded-2xl bg-surface-dark-2/95 backdrop-blur-md border border-hairline p-3.5 shadow-elevated flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-brand-600/20 border border-brand-500/30 flex items-center justify-center shrink-0">
          <Icons.Download className="w-4 h-4 text-brand-400" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-content-primary truncate">Install Kreathief App</p>
          <p className="text-micro text-content-secondary truncate">Offline-ready studio on your home screen</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="px-2 py-1.5 min-h-[36px] text-micro text-content-secondary hover:text-content-primary rounded-lg"
        >
          Later
        </button>
        <button
          type="button"
          data-testid="pwa-install-btn"
          onClick={handleInstall}
          className="px-3 py-1.5 min-h-[36px] rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-micro font-bold transition-colors"
        >
          Install
        </button>
      </div>
    </div>
  );
};
