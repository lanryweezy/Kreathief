import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NavTab, Toast, ToastType } from '../types';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';

interface ToastItemProps {
  toast: Toast;
  onRemove: (id: string) => void;
}

const ICONS: Record<ToastType, React.ComponentType<{ className?: string }>> = {
  success: Icons.Check,
  error: Icons.XCircle,
  info: Icons.Info,
  warning: Icons.AlertTriangle,
};

const COLORS: Record<ToastType, string> = {
  success: 'bg-surface-dark-2/95 border-emerald-500/50 text-emerald-300 shadow-emerald-500/10',
  error: 'bg-surface-dark-2/95 border-red-500/50 text-red-300 shadow-red-500/10',
  info: 'bg-surface-dark-2/95 border-blue-500/50 text-blue-300 shadow-blue-500/10',
  warning: 'bg-surface-dark-2/95 border-amber-500/50 text-amber-300 shadow-amber-500/10',
};

const ToastItem: React.FC<ToastItemProps> = ({ toast, onRemove }) => {
  const Icon = ICONS[toast.type];

  return (
    <motion.div
      initial={{ x: 50, opacity: 0, scale: 0.9 }}
      animate={{ x: 0, opacity: 1, scale: 1 }}
      exit={{ x: 20, opacity: 0, scale: 0.95 }}
      transition={{ type: 'spring', damping: 20, stiffness: 200 }}
      className={`flex flex-col gap-2 p-4 rounded-2xl border backdrop-blur-xl shadow-2xl w-full sm:min-w-[300px] sm:max-w-[400px] ${COLORS[toast.type]}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="shrink-0 mt-0.5">
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 flex flex-col gap-0.5">
          <span className="text-sm font-black tracking-tight leading-snug">{String(toast.message ?? '')}</span>
          {toast.details && <p className="text-[11px] opacity-70 leading-tight">{String(toast.details)}</p>}
        </div>
        <button
          type="button"
          onClick={() => onRemove(toast.id)}
          className="shrink-0 opacity-40 hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded"
          aria-label="Dismiss"
        >
          <Icons.X className="w-4 h-4" />
        </button>
      </div>

      {toast.action && (
        <button
          type="button"
          data-testid="toast-action-btn"
          onClick={() => {
            toast.action?.onClick();
            onRemove(toast.id);
          }}
          className="mt-1 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all text-center border border-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
        >
          {toast.action.label}
        </button>
      )}
    </motion.div>
  );
};

interface ToastContainerProps {
  toasts: Toast[];
  onRemove: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onRemove }) => {
  const activeTab = useStore((s) => s.activeTab);
  const visibleToasts = toasts.slice(-2);
  const rightOffsetClass = activeTab === NavTab.MOCKUP ? 'md:right-[320px] md:top-[68px]' : 'md:right-6 md:top-[128px]';
  return (
    <div
      data-testid="toast-container"
      className={`fixed top-[124px] inset-x-4 md:inset-x-auto ${rightOffsetClass} z-toast flex flex-col gap-2 pointer-events-none`}
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {visibleToasts.map((toast: Toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastItem toast={toast} onRemove={onRemove} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
};
