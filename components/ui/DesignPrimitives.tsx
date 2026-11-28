import React from 'react';

interface StudioCardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  interactive?: boolean;
}

/**
 * Canonical hairline-contained surface card for Studio panels, overlays, and modals.
 */
export const StudioCard: React.FC<StudioCardProps> = ({
  children,
  elevated = false,
  interactive = false,
  className = '',
  ...props
}) => (
  <div
    className={`rounded-xl border border-hairline ${
      elevated ? 'bg-surface-dark-3 shadow-elevated' : 'bg-surface-dark-2 shadow-surface'
    } ${interactive ? 'hover:border-hairline-strong hover:bg-surface-dark-3 transition-colors duration-150' : ''} ${className}`}
    {...props}
  >
    {children}
  </div>
);

export type StudioBadgeTone =
  | 'neutral'
  | 'brand'
  | 'creative-cyan'
  | 'creative-pink'
  | 'success'
  | 'warning'
  | 'error'
  | 'info';

interface StudioBadgeProps {
  children: React.ReactNode;
  tone?: StudioBadgeTone;
  className?: string;
}

const BADGE_TONES: Record<StudioBadgeTone, string> = {
  neutral: 'bg-surface-dark-3 text-content-secondary border-hairline',
  brand: 'bg-brand-500/15 text-brand-400 border-brand-500/30',
  'creative-cyan': 'bg-creative-cyan/10 text-creative-cyan border-creative-cyan/30',
  'creative-pink': 'bg-creative-pink/10 text-creative-pink border-creative-pink/30',
  success: 'bg-success/15 text-success-light border-success/30',
  warning: 'bg-warning/15 text-warning-light border-warning/30',
  error: 'bg-error/15 text-error-light border-error/30',
  info: 'bg-info/15 text-info-light border-info/30',
};

/**
 * Semantic status badge enforcing the 11px micro typography floor.
 */
export const StudioBadge: React.FC<StudioBadgeProps> = ({ children, tone = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-micro font-medium ${BADGE_TONES[tone]} ${className}`}
  >
    {children}
  </span>
);

interface StudioSectionLabelProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Restrained section label enforcing 11px minimum readable typography.
 */
export const StudioSectionLabel: React.FC<StudioSectionLabelProps> = ({ children, className = '' }) => (
  <h4 className={`text-micro font-semibold uppercase tracking-wider text-content-tertiary ${className}`}>{children}</h4>
);
