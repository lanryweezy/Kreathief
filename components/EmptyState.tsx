import React from 'react';
import { motion } from 'framer-motion';
import { Icons } from '../constants';

export interface EmptyStateRecipeCard {
  id?: string;
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  shortcut?: string;
  onClick?: () => void;
}

export interface EmptyStateProps {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  onboardingCards?: EmptyStateRecipeCard[];
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  onboardingCards,
}) => {
  return (
    <div
      data-testid="empty-state"
      className="flex flex-col items-center justify-center py-12 px-6 text-center h-full w-full max-w-2xl mx-auto overflow-hidden relative"
    >
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-brand-600/5 blur-[120px] rounded-full motion-safe:animate-pulse" />
        <div className="absolute top-1/4 left-1/4 w-[300px] h-[300px] bg-cyan-500/5 blur-[80px] rounded-full" />
        <div className="absolute bottom-1/4 right-1/4 w-[200px] h-[200px] bg-purple-600/5 blur-[60px] rounded-full" />
      </div>

      {Icon && (
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 100 }}
          className="relative mb-8"
        >
          <div className="absolute inset-0 bg-brand-600/20 blur-[40px] rounded-full" />
          <div className="relative w-20 h-20 rounded-[28px] bg-gradient-to-br from-surface-dark-3 to-[#0a0a0c] border border-white/10 flex items-center justify-center shadow-2xl transform rotate-6 hover:rotate-0 transition-transform duration-700 group">
            <Icon className="w-9 h-9 text-brand-600 group-hover:scale-110 group-hover:text-white transition-all duration-500" />
          </div>
        </motion.div>
      )}

      <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }}>
        <h3 className="text-2xl sm:text-3xl font-black text-white mb-3 tracking-tighter uppercase italic">{title}</h3>
        <p className="text-gray-400 mb-8 text-sm sm:text-base leading-relaxed max-w-md mx-auto font-medium">
          {description}
        </p>
      </motion.div>

      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto mb-10 relative z-10"
      >
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="min-h-[44px] px-8 py-3 bg-white text-black font-black uppercase tracking-[0.18em] text-[11px] rounded-2xl hover:bg-accent hover:text-white hover:shadow-[0_0_30px_rgba(0,196,204,0.3)] transition-all transform hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
          >
            {action.label}
          </button>
        )}
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="min-h-[44px] px-8 py-3 bg-surface-dark-2 text-gray-300 font-black uppercase tracking-[0.18em] text-[11px] rounded-2xl border border-white/10 hover:border-white/25 hover:text-white transition-all active:scale-95 whitespace-nowrap"
          >
            {secondaryAction.label}
          </button>
        )}
      </motion.div>

      {onboardingCards && onboardingCards.length > 0 && (
        <div className="w-full relative px-1 z-10">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-[10px] font-black text-gray-500 uppercase tracking-[0.25em]">
              1-Click Starter Recipes
            </span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            {onboardingCards.map((card, idx) => {
              const CardIcon = card.icon || Icons.Sparkles;
              return (
                <motion.button
                  key={card.id || card.title}
                  type="button"
                  data-testid={`starter-recipe-${card.id || idx}`}
                  initial={{ x: idx % 2 === 0 ? -12 : 12, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.15 + idx * 0.06, type: 'spring' }}
                  onClick={card.onClick}
                  aria-label={`${card.title}. ${card.description}${card.shortcut ? `. ${card.shortcut}` : ''}`}
                  className="group relative p-4 min-h-[76px] bg-surface-dark-2/80 border border-white/10 rounded-2xl hover:border-brand-500/50 hover:bg-brand-600/10 transition-all overflow-hidden text-left"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-brand-400 group-hover:text-white group-hover:bg-brand-600/30 transition-colors shrink-0">
                      <CardIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white tracking-wide mb-1 flex items-center justify-between gap-2">
                        <span className="truncate">{card.title}</span>
                        <Icons.ArrowRight className="w-3.5 h-3.5 text-brand-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </div>
                      <p className="text-[11px] text-gray-400 font-medium leading-snug">{card.description}</p>
                      {card.shortcut && (
                        <span className="inline-block mt-2 px-2 py-0.5 bg-black/50 border border-white/10 rounded text-[9px] text-gray-400 font-mono">
                          {card.shortcut}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
