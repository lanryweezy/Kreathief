import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons } from '../../constants';

export function useDialogA11y(
  isOpen: boolean,
  onClose: () => void,
  dialogRef: React.RefObject<HTMLElement | null>
): void {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Depend only on [isOpen] so inline onClose callbacks never re-run the effect
  // and steal focus back to the first focusable element while typing.
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return;
    }

    const previousFocus = document.activeElement as HTMLElement | null;
    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const focusTimer = requestAnimationFrame(() => {
      if (dialogRef.current && dialogRef.current.contains(document.activeElement)) {
        return;
      }
      const focusable = dialogRef.current?.querySelectorAll(focusableSelector);
      if (focusable && focusable.length > 0) {
        (focusable[0] as HTMLElement).focus();
      } else {
        dialogRef.current?.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }

      if (e.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll(focusableSelector);
        if (!focusable || focusable.length === 0) {
          return;
        }

        const first = focusable[0] as HTMLElement;
        const last = focusable[focusable.length - 1] as HTMLElement;

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current?.contains(document.activeElement)) {
            last.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === last || !dialogRef.current?.contains(document.activeElement)) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocus?.focus?.();
    };
  }, [isOpen, dialogRef]);
}

interface ModalWrapperProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
  showCloseButton?: boolean;
  closeOnBackdropClick?: boolean;
  ariaLabel?: string;
}

export const ModalWrapper: React.FC<ModalWrapperProps> = ({
  isOpen,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
  showCloseButton = true,
  closeOnBackdropClick = true,
  ariaLabel,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  useDialogA11y(isOpen, onClose, modalRef);

  const content = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-modal flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeOnBackdropClick ? onClose : undefined}
            className="absolute inset-0 bg-black/70 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            ref={modalRef}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel || 'Dialog'}
            className={`relative w-full ${maxWidth} max-h-[calc(100dvh-2rem)] bg-surface-dark-2 border border-hairline rounded-2xl shadow-elevated-lg flex flex-col z-10`}
            onClick={(e) => e.stopPropagation()}
          >
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/5 text-content-secondary hover:text-content-primary hover:bg-white/10 transition-colors z-20"
                aria-label="Close Modal"
              >
                <Icons.X className="w-5 h-5" />
              </button>
            )}

            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }
  return content;
};
