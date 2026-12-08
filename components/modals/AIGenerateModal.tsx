import React, { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useDialogA11y } from './ModalWrapper';
import { WORKFLOW_PRESETS } from '../../data/workflowPresets';
import { useNodeGraph } from '../../hooks/useNodeGraph';
import { getAIErrorMessage } from '../../utils/errorMessages';
import { generateDesignFromBrief, TwoStageDesignResult } from '../../services/aiDesignDirector';
import { generateTemplateWithAI } from '../../services/aiTemplateService';
import { MarketplaceTemplate, templateMarketplace } from '../../services/templateMarketplace';
import { useStore } from '../../store/useStore';

export type AIGenerateMode = 'workflow' | 'scratch' | 'template';

interface AIGenerateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate?: (result: { image?: string; text?: string; layers?: any[] }) => void;
  onApplyTemplate?: (template: MarketplaceTemplate) => void;
  onSuccess?: () => void;
  initialMode?: AIGenerateMode;
}

type GenerateState = 'idle' | 'generating' | 'preview';

const TEMPLATE_CATEGORIES = ['Social', 'Posters', 'Corporate', 'Branding', 'UI/UX', 'Print', 'Illustration'];

export const AIGenerateModal: React.FC<AIGenerateModalProps> = ({
  isOpen,
  onClose,
  onGenerate,
  onApplyTemplate,
  onSuccess,
  initialMode = 'workflow',
}) => {
  const [prompt, setPrompt] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [templateCategory, setTemplateCategory] = useState('Social');
  const [state, setState] = useState<GenerateState>('idle');
  const [generationMode, setGenerationMode] = useState<AIGenerateMode>(initialMode);
  const [result, setResult] = useState<{
    image?: string;
    text?: string;
    layers?: any[];
    template?: MarketplaceTemplate;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const { loadPreset, executeGraph } = useNodeGraph();
  const presets = WORKFLOW_PRESETS;

  const handleWorkflowGenerate = useCallback(async () => {
    if (!selectedPreset || !prompt.trim()) {
      return;
    }

    setState('generating');
    setError(null);
    setStatusMessage('Running workflow pipeline...');
    try {
      const preset = presets.find((p) => p.id === selectedPreset);
      if (!preset) {
        return;
      }

      loadPreset(preset.id);
      // Inject the user's prompt into all prompt/text input nodes of the loaded preset
      const graphState = typeof (useNodeGraph as any).getState === 'function' ? useNodeGraph.getState() : null;
      const userPrompt = prompt.trim();
      for (const node of graphState?.graph?.nodes || []) {
        const hasPromptField =
          node.type === 'prompt' ||
          node.type === 'text-input' ||
          typeof node.settings?.prompt === 'string' ||
          typeof node.settings?.text === 'string';
        if (hasPromptField) {
          graphState?.updateNodeSettings(node.id, {
            ...(typeof node.settings?.prompt === 'string' || node.type === 'prompt' ? { prompt: userPrompt } : {}),
            ...(typeof node.settings?.text === 'string' || node.type === 'text-input' ? { text: userPrompt } : {}),
          });
        }
      }
      await executeGraph();

      const freshOutputs =
        (typeof (useNodeGraph as any).getState === 'function' ? useNodeGraph.getState()?.nodeOutputs : null) || {};
      const outputs = Object.values(freshOutputs);
      const lastOutput = outputs[outputs.length - 1];
      const generated: { image?: string; text?: string; layers?: any[] } = {};

      if (lastOutput?.image) {
        generated.image = lastOutput.image.src || lastOutput.image;
      }
      if (lastOutput?.text) {
        generated.text = lastOutput.text;
      }

      setResult(generated);
      setStatusMessage(null);
      setState('preview');
    } catch (err) {
      setState('idle');
      setStatusMessage(null);
      setError(getAIErrorMessage(err));
    }
  }, [selectedPreset, prompt, loadPreset, executeGraph, presets]);

  const handleScratchGenerate = useCallback(async () => {
    if (!prompt.trim()) {
      return;
    }

    setState('generating');
    setError(null);
    setStatusMessage('Planning editable layers...');

    try {
      const { width: genW, height: genH } = useStore.getState().canvasSize || { width: 1080, height: 1080 };
      const twoStageResult: TwoStageDesignResult = await generateDesignFromBrief(prompt, genW || 1080, genH || 1080, {
        onProgress: (current, total, layerName) => {
          setStatusMessage(`Building layer ${current}/${total}: ${layerName}`);
        },
      });

      setResult({ layers: twoStageResult.layers });
      setStatusMessage(null);
      setState('preview');
    } catch (err) {
      setState('idle');
      setStatusMessage(null);
      setError(getAIErrorMessage(err));
    }
  }, [prompt]);

  const handleTemplateGenerate = useCallback(async () => {
    if (!prompt.trim()) {
      return;
    }

    setState('generating');
    setError(null);
    setStatusMessage('Generating multi-layer template...');
    try {
      const template = await generateTemplateWithAI({
        prompt: prompt.trim(),
        category: templateCategory,
      });
      setResult({ template });
      setStatusMessage('Template ready.');
      setState('preview');
    } catch (err) {
      setState('idle');
      setStatusMessage(null);
      setError(getAIErrorMessage(err));
    }
  }, [prompt, templateCategory]);

  const handleGenerate = useCallback(() => {
    if (generationMode === 'scratch') {
      void handleScratchGenerate();
    } else if (generationMode === 'template') {
      void handleTemplateGenerate();
    } else {
      void handleWorkflowGenerate();
    }
  }, [generationMode, handleScratchGenerate, handleTemplateGenerate, handleWorkflowGenerate]);

  const handleRetry = useCallback(() => {
    setError(null);
    handleGenerate();
  }, [handleGenerate]);

  const handleClose = useCallback(() => {
    setPrompt('');
    setSelectedPreset(null);
    setState('idle');
    setResult(null);
    setError(null);
    setStatusMessage(null);
    setGenerationMode(initialMode);
    onClose();
  }, [onClose, initialMode]);

  useDialogA11y(isOpen, handleClose, dialogRef);

  const handleAddToCanvas = useCallback(() => {
    if (!result) {
      return;
    }
    if (result.template && onApplyTemplate) {
      onApplyTemplate(result.template);
      handleClose();
      return;
    }
    if (onGenerate) {
      onGenerate(result);
    }
    handleClose();
  }, [result, onApplyTemplate, onGenerate, handleClose]);

  const handlePublishTemplate = async () => {
    if (!result?.template || isPublishing) {
      return;
    }
    setIsPublishing(true);
    try {
      await templateMarketplace.submitTemplate({
        title: result.template.title,
        description: result.template.description,
        category: result.template.category,
        tags: result.template.tags,
        templateData: result.template.templateData,
      });
      setStatusMessage('Published to Community Marketplace.');
      onSuccess?.();
    } catch (err) {
      setError(getAIErrorMessage(err));
    } finally {
      setIsPublishing(false);
    }
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[300] flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="AI Generate Studio"
            className="relative w-full max-w-2xl mx-4 bg-surface-dark-1 border border-white/[0.08] rounded-2xl shadow-elevated-lg overflow-hidden max-h-[90vh] overflow-y-auto"
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-bold text-white">AI Generate</h2>
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                  aria-label="Close"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="relative mb-5">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="What do you want to create?"
                  className="w-full h-28 px-4 py-3 bg-surface-dark-3 border border-white/10 rounded-xl text-white placeholder-gray-500 text-base resize-none focus:outline-none focus:border-white/35 focus:ring-1 focus:ring-white/20 transition-all"
                  disabled={state === 'generating'}
                />
              </div>

              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Generation mode</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'workflow', label: 'Workflow' },
                      { id: 'scratch', label: 'Create from Scratch' },
                      { id: 'template', label: 'AI Template' },
                    ] as const
                  ).map((modeOption) => (
                    <button
                      key={modeOption.id}
                      type="button"
                      onClick={() => setGenerationMode(modeOption.id)}
                      disabled={state === 'generating'}
                      className={`min-h-[40px] py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                        generationMode === modeOption.id
                          ? 'bg-white/12 border-white/30 text-white'
                          : 'bg-surface-dark-3 border-white/10 text-gray-300 hover:border-white/20'
                      }`}
                    >
                      {modeOption.label}
                    </button>
                  ))}
                </div>
              </div>

              {generationMode === 'workflow' && (
                <div className="mb-5">
                  <p className="text-xs text-gray-400 mb-2">Quick start workflow</p>
                  <div className="grid grid-cols-3 gap-2">
                    {presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedPreset(preset.id)}
                        disabled={state === 'generating'}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          selectedPreset === preset.id
                            ? 'bg-white/12 border-white/30 text-white'
                            : 'bg-surface-dark-3 border-white/5 text-gray-300 hover:border-white/15'
                        }`}
                      >
                        <span className="text-xs font-semibold block">{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {generationMode === 'template' && (
                <div className="mb-5">
                  <p className="text-xs text-gray-400 mb-2">Template category</p>
                  <div className="flex flex-wrap gap-1.5">
                    {TEMPLATE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTemplateCategory(cat)}
                        disabled={state === 'generating'}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          templateCategory === cat
                            ? 'bg-white text-zinc-950'
                            : 'bg-white/5 text-gray-400 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {state === 'generating' && (
                <div className="mb-5 flex items-center justify-center gap-3 py-6">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span className="text-gray-300 text-sm">{statusMessage || 'Generating your design...'}</span>
                </div>
              )}

              {error && (
                <div className="mb-5 bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                  <p className="text-red-400 text-sm">{error}</p>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="mt-2 text-sm font-medium text-white hover:text-zinc-300 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              )}

              {state === 'preview' && result && (
                <div className="mb-5">
                  <p className="text-sm text-gray-400 mb-2">Preview</p>
                  <div className="bg-surface-dark-3 border border-white/10 rounded-xl p-4 flex items-center justify-center min-h-[140px]">
                    {result.template ? (
                      <div className="w-full space-y-2 text-left">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-white">{result.template.title}</h4>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-brand-600/20 text-brand-300 font-semibold">
                            {result.template.category}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400">{result.template.description}</p>
                        <p className="text-[11px] font-mono text-gray-300">
                          {result.template.templateData?.width} x {result.template.templateData?.height} -{' '}
                          {result.template.templateData?.artboard?.layers?.length ?? 0} layers
                        </p>
                      </div>
                    ) : result.image ? (
                      <img
                        src={result.image}
                        alt="Generated"
                        className="max-h-40 max-w-full object-contain rounded-lg"
                      />
                    ) : result.text ? (
                      <p className="text-white text-sm whitespace-pre-wrap max-h-40 overflow-auto">{result.text}</p>
                    ) : (
                      <p className="text-gray-300 text-sm">Editable design layers ready</p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                {state === 'preview' && (
                  <button
                    type="button"
                    onClick={() => {
                      setState('idle');
                      setResult(null);
                      setStatusMessage(null);
                    }}
                    className="py-3 px-4 min-h-[44px] bg-surface-dark-3 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all font-medium text-sm"
                  >
                    Back
                  </button>
                )}
                {state === 'preview' && result?.template && (
                  <button
                    type="button"
                    onClick={handlePublishTemplate}
                    disabled={isPublishing}
                    className="py-3 px-4 min-h-[44px] bg-white/5 border border-white/10 rounded-xl text-gray-200 hover:text-white transition-all font-medium text-sm"
                  >
                    {isPublishing ? 'Publishing...' : 'Publish'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={state === 'preview' ? handleAddToCanvas : handleGenerate}
                  disabled={state === 'generating' || (!prompt.trim() && state !== 'preview')}
                  className="flex-1 py-3 px-4 min-h-[44px] bg-white hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-950 rounded-xl transition-all font-semibold text-sm"
                >
                  {state === 'preview' ? 'Apply to Canvas' : 'Generate'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
