import React from 'react';

export interface TourStep {
  target: string;
  title: string;
  content: string;
  position: 'top' | 'bottom' | 'left' | 'right';
}

interface GuidedTourProps {
  steps: TourStep[];
  onComplete: () => void;
  onSkip: () => void;
}

/**
 * Deprecated legacy wrapper — onboarding is unified inside OnboardingTour.tsx.
 */
export const GuidedTour: React.FC<GuidedTourProps> = () => null;
