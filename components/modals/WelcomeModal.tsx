import React from 'react';

interface WelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTour: () => void;
}

/**
 * Deprecated legacy wrapper — onboarding is unified inside OnboardingTour.tsx.
 */
export const WelcomeModal: React.FC<WelcomeModalProps> = () => null;
