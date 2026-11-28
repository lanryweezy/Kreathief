import React from 'react';
import { MarketplaceTemplate } from '../../services/templateMarketplace';
import { AIGenerateModal } from './AIGenerateModal';

interface AITemplateGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyTemplate?: (template: MarketplaceTemplate) => void;
  onSuccess?: () => void;
}

/**
 * Unified alias delegating to AIGenerateModal in 'template' mode so users never
 * encounter overlapping AI generation modals.
 */
export const AITemplateGeneratorModal: React.FC<AITemplateGeneratorModalProps> = ({
  isOpen,
  onClose,
  onApplyTemplate,
  onSuccess,
}) => (
  <AIGenerateModal
    isOpen={isOpen}
    onClose={onClose}
    onApplyTemplate={onApplyTemplate}
    onSuccess={onSuccess}
    initialMode="template"
  />
);

export default AITemplateGeneratorModal;
