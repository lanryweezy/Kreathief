import React, { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

export interface MorphingNavItem {
  label: string;
  to: string;
  isAnchor?: boolean;
  active?: boolean;
}

interface MorphingNavPillProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  primaryItems: MorphingNavItem[];
  secondaryItems?: MorphingNavItem[];
  onBrandClick?: () => void;
  ctaLabel?: string;
  onCtaClick?: () => void;
  ctaHref?: string;
}

const SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.9,
};

export const MorphingNavPill: React.FC<MorphingNavPillProps> = ({
  isOpen,
  onToggle,
  onClose,
  primaryItems,
  secondaryItems = [],
  onBrandClick,
  ctaLabel,
  onCtaClick,
  ctaHref,
}) => {
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="morphing-nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden="true"
            className="md:hidden fixed inset-0 z-[55] bg-black/55 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      <div
        ref={containerRef}
        className="md:hidden fixed inset-x-0 z-[60] flex justify-center px-4 pointer-events-none"
        style={{ bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))' }}
      >
        <motion.div
          layout
          transition={SPRING_TRANSITION}
          style={{ borderRadius: isOpen ? 26 : 9999 }}
          className={`pointer-events-auto smoked-glass shadow-[0_20px_60px_rgba(0,0,0,0.75)] overflow-hidden ${
            isOpen ? 'w-full max-w-[360px]' : 'w-[248px]'
          }`}
        >
          <AnimatePresence initial={false}>
            {isOpen && (
              <motion.div
                id={menuId}
                key="morphing-nav-sheet"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={SPRING_TRANSITION}
                className="overflow-hidden"
              >
                <div className="px-6 pt-6 pb-4">
                  <div className="flex flex-col gap-1.5">
                    {primaryItems.map((item) => {
                      const cls = `block py-1 text-[34px] sm:text-[38px] leading-[1.08] font-semibold tracking-tight transition-colors ${
                        item.active ? 'text-white' : 'text-zinc-200 hover:text-white'
                      }`;
                      if (item.isAnchor) {
                        return (
                          <a key={item.label} href={item.to} onClick={onClose} className={cls}>
                            {item.label}
                          </a>
                        );
                      }
                      return (
                        <Link key={item.label} to={item.to} onClick={onClose} className={cls}>
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>

                  {(secondaryItems.length > 0 || ctaLabel) && (
                    <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-4">
                        {secondaryItems.map((item) =>
                          item.isAnchor ? (
                            <a
                              key={item.label}
                              href={item.to}
                              onClick={onClose}
                              className="text-[13px] font-medium text-zinc-400 hover:text-white transition-colors"
                            >
                              {item.label}
                            </a>
                          ) : (
                            <Link
                              key={item.label}
                              to={item.to}
                              onClick={onClose}
                              className="text-[13px] font-medium text-zinc-400 hover:text-white transition-colors"
                            >
                              {item.label}
                            </Link>
                          )
                        )}
                      </div>

                      {ctaLabel &&
                        (onCtaClick ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onCtaClick();
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-xs font-semibold text-white transition-colors"
                          >
                            {ctaLabel}
                          </button>
                        ) : ctaHref ? (
                          <Link
                            to={ctaHref}
                            onClick={onClose}
                            className="px-3.5 py-1.5 rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-xs font-semibold text-white transition-colors"
                          >
                            {ctaLabel}
                          </Link>
                        ) : null)}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Persistent Bottom Anchor Bar inside the SAME morphing container */}
          <div className="flex items-center justify-between px-2.5 py-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onBrandClick) {
                  onBrandClick();
                } else {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              aria-label="Kreathief home"
              className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full text-white hover:bg-white/[0.06] transition-colors"
            >
              <img src="/logo.svg" alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
              <span className="font-display text-sm font-semibold tracking-tight text-white">Kreathief</span>
            </button>

            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={menuId}
              aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={onToggle}
              className="h-9 min-w-[78px] px-4 rounded-full bg-[#F4F4F5] hover:bg-white text-[#09090B] text-[13px] font-semibold tracking-tight transition-colors overflow-hidden relative flex items-center justify-center"
            >
              <span className="relative block h-[18px] w-full overflow-hidden">
                <motion.span
                  initial={false}
                  animate={{ y: isOpen ? -20 : 0, opacity: isOpen ? 0 : 1 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 flex items-center justify-center"
                  aria-hidden={isOpen}
                >
                  Menu
                </motion.span>
                <motion.span
                  initial={false}
                  animate={{ y: isOpen ? 0 : 20, opacity: isOpen ? 1 : 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 flex items-center justify-center"
                  aria-hidden={!isOpen}
                >
                  Close
                </motion.span>
              </span>
            </button>
          </div>
        </motion.div>
      </div>
    </>
  );
};
