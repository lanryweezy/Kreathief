import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from './Button';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';

const STORAGE_KEY = 'kreathief_onboarding_seen_v2';
const LEGACY_MOBILE_KEY = 'mobile-onboarding-seen';
const EXTRA_SEEN_KEYS = ['kreathief_onboarding_completed', 'kreathief_tour_completed'] as const;

function hasCompletedOnboarding(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }
  if (localStorage.getItem(STORAGE_KEY) === 'true' || localStorage.getItem(LEGACY_MOBILE_KEY) === 'true') {
    return true;
  }
  return EXTRA_SEEN_KEYS.some((k) => localStorage.getItem(k) === 'true');
}

interface OnboardingStep {
  title: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  tip?: string;
}

const DESKTOP_STEPS: OnboardingStep[] = [
  {
    title: 'Start with a Blank Canvas or Template',
    description:
      'Build from a clean canvas using the left sidebar tools or browse Templates on the left. Press Cmd/Ctrl+K anytime to jump to any tool, font, or export preset.',
    Icon: Icons.Layers,
    accentColor: '#22c55e',
    tip: 'Press Cmd/Ctrl+K for Command Palette',
  },
  {
    title: 'AI Magic & Contextual Controls',
    description:
      'Select any layer to reveal quick actions right above it, or ask the Design Agent to explode posters, fix contrast, and multiply campaigns.',
    Icon: Icons.Sparkles,
    accentColor: '#22d3ee',
    tip: 'Select a layer for quick floating actions',
  },
  {
    title: 'Short Review Links & Pin Comments',
    description:
      'Generate a /r/ short review link with optional password and expiry. Clients drop numbered pins on the artwork and approve for print.',
    Icon: Icons.Users,
    accentColor: '#34d399',
    tip: 'Click Share in the header for /r/ review links',
  },
  {
    title: 'Export Print PDF, PSD & Video',
    description: 'Export 300 DPI CMYK Print PDFs with bleed and crop marks, multi-layer PSDs, or animated MP4 reels.',
    Icon: Icons.Download,
    accentColor: '#f59e0b',
    tip: 'Press Ctrl+E to open Export',
  },
];

const MOBILE_STEPS: OnboardingStep[] = [
  {
    title: 'Touch-First Canvas Gestures',
    description: 'Pinch with two fingers to zoom smoothly, pan with one finger, and two-finger tap anytime to undo.',
    Icon: Icons.Hand,
    accentColor: '#22c55e',
    tip: 'Two-finger tap to Undo',
  },
  {
    title: 'Swipeable Inspector Sheets',
    description:
      'Tap Templates, Text, Media, or Layers at the bottom to open swipeable sheets, and swipe down to dismiss.',
    Icon: Icons.Layers,
    accentColor: '#22d3ee',
    tip: 'Tap any layer for floating quick actions',
  },
  {
    title: 'Native Share & Offline Sync',
    description:
      'Edits save safely to local browser storage when offline and can be shared straight to WhatsApp or Files from Export.',
    Icon: Icons.Share,
    accentColor: '#34d399',
    tip: 'Works offline with automatic sync retry',
  },
];

/**
 * Unified, adaptive onboarding experience consolidating WelcomeModal, GuidedTour,
 * OnboardingTour, and MobileOnboarding into a single non-blocking coach card.
 */
export const OnboardingTour: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const location = useLocation();
  const activeTab = useStore((s) => s.activeTab);
  const agentStatus = useStore((s) => s.agentStatus);
  const agentVariantsCount = useStore((s) => s.agentVariants?.length ?? 0);
  const layerCount = useStore((s) => {
    const active = s.artboards?.find((a) => a.id === s.activeArtboardId);
    return active?.layers?.length ?? 0;
  });

  const isEditorRoute = location.pathname.startsWith('/editor') || location.pathname.startsWith('/studio');
  const isAgentBusy = agentStatus !== 'idle' || agentVariantsCount > 0;
  const isBusyOrPopulated = isAgentBusy || layerCount > 0;

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isAgentBusy && visible) {
      setVisible(false);
    }
  }, [isAgentBusy, visible]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        localStorage.setItem(STORAGE_KEY, 'true');
        localStorage.setItem(LEGACY_MOBILE_KEY, 'true');
        for (const k of EXTRA_SEEN_KEYS) {
          localStorage.setItem(k, 'true');
        }
        setVisible(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  useEffect(() => {
    if (!isEditorRoute || isBusyOrPopulated) {
      return;
    }
    const params = new URLSearchParams(location.search);
    if (
      params.get('review') === '1' ||
      params.get('mode') === 'comment' ||
      params.get('remix') === '1' ||
      params.has('tool')
    ) {
      return;
    }
    if (!hasCompletedOnboarding()) {
      const timer = setTimeout(() => {
        const state = useStore.getState();
        const activeArtboard = state.artboards?.find((a) => a.id === state.activeArtboardId);
        const busyNow =
          state.agentStatus !== 'idle' ||
          (state.agentVariants?.length ?? 0) > 0 ||
          (activeArtboard?.layers?.length ?? 0) > 0;
        if (!busyNow && !hasCompletedOnboarding()) {
          setVisible(true);
        }
      }, 900);
      return () => clearTimeout(timer);
    }
    return;
  }, [isEditorRoute, isBusyOrPopulated, location.search]);

  const steps = useMemo(() => {
    const base = isMobile ? MOBILE_STEPS : DESKTOP_STEPS;
    if (layerCount > 0 && !isMobile) {
      return base.slice(1);
    }
    return base;
  }, [isMobile, layerCount]);

  const safeStepIndex = Math.min(step, Math.max(0, steps.length - 1));
  const current = steps[safeStepIndex];
  const StepIcon = current.Icon;

  const close = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    localStorage.setItem(LEGACY_MOBILE_KEY, 'true');
    for (const k of EXTRA_SEEN_KEYS) {
      localStorage.setItem(k, 'true');
    }
    setVisible(false);
  };

  const next = () => {
    if (safeStepIndex < steps.length - 1) {
      setStep(safeStepIndex + 1);
    } else {
      close();
    }
  };

  const prev = () => {
    if (safeStepIndex > 0) {
      setStep(safeStepIndex - 1);
    }
  };

  if (activeTab === 'MOCKUP' || (isAgentBusy && !visible)) {
    return null;
  }

  return (
    <div
      data-testid="unified-onboarding-tour"
      className="fixed bottom-[82px] md:bottom-5 left-1/2 -translate-x-1/2 z-[200] w-[340px] max-w-[calc(100vw-24px)] pointer-events-none"
    >
      <AnimatePresence>
        {visible && (
          <motion.div
            key={`${isMobile ? 'm' : 'd'}-${safeStepIndex}`}
            role="dialog"
            aria-label={`Onboarding step ${safeStepIndex + 1} of ${steps.length}: ${current.title}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', damping: 30, stiffness: 340 }}
            className="pointer-events-auto relative w-full bg-surface-dark-1/95 backdrop-blur-md border border-hairline rounded-2xl shadow-elevated-lg overflow-hidden"
          >
            <div
              className="absolute top-0 inset-x-0 h-px"
              style={{ background: `linear-gradient(90deg, transparent, ${current.accentColor}60, transparent)` }}
            />
            <div
              className="absolute top-0 right-0 w-[200px] h-[200px] blur-[80px] rounded-full opacity-20 pointer-events-none"
              style={{ background: current.accentColor }}
              aria-hidden="true"
            />

            <div className="relative p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-micro font-bold tracking-wider uppercase" style={{ color: current.accentColor }}>
                  {safeStepIndex + 1} / {steps.length}
                </span>
                <button
                  onClick={close}
                  aria-label="Dismiss onboarding tour"
                  className="text-gray-400 hover:text-white text-xs font-medium transition-colors px-2.5 py-1.5 min-h-[36px] rounded-lg hover:bg-white/5"
                >
                  Skip
                </button>
              </div>

              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center mb-3 border border-white/5"
                style={{ background: `${current.accentColor}18`, color: current.accentColor }}
              >
                <StepIcon className="w-5 h-5" />
              </div>

              <h3 className="text-white font-bold text-base mb-1.5 tracking-tight">{current.title}</h3>
              <p className="text-gray-300 text-[13px] leading-relaxed mb-4">{current.description}</p>

              {current.tip && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 mb-4">
                  <div className="w-1.5 h-1.5 rounded-full" style={{ background: current.accentColor }} />
                  <span className="text-[11px] text-gray-300 font-medium">{current.tip}</span>
                </div>
              )}

              <div className="flex items-center gap-1 mb-4">
                {steps.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setStep(i)}
                    aria-label={`Go to step ${i + 1}`}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1 rounded-full focus:outline-none focus-visible:ring-1 focus-visible:ring-white/50"
                  >
                    <span
                      className="transition-all duration-300 rounded-full block"
                      style={{
                        width: i === safeStepIndex ? '24px' : '6px',
                        height: '6px',
                        background: i === safeStepIndex ? current.accentColor : 'rgba(255,255,255,0.2)',
                      }}
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                {safeStepIndex > 0 && (
                  <button
                    onClick={prev}
                    className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-gray-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition-all"
                  >
                    Back
                  </button>
                )}
                <Button variant="primary" size="md" className="flex-1 min-h-[44px]" onClick={next}>
                  {safeStepIndex === steps.length - 1 ? 'Get Started' : 'Next'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
