import { v4 as uuidv4 } from '../../../utils/uuid';
import type { SpatialPin } from '../../../types';
import { registerAiArtboardBaseline } from '../../../services/aiDirector/evoDesignBrandBrain';
import { recordAgentTurnTrace } from '../../../services/aiDirector/onlineEvalTelemetry';
import { getPromptVersion } from '../../../config/promptVersions';
import { buildProactiveNextStepChips, createAtomicTurnCheckpoint } from '../../../services/visionUxCoachingEngine';
import type { UnifiedStoreGet } from './sharedHelpers';

/**
 * Route Handler: `orchestrator_generate`
 * Handles multi-format adaptation, targeted selection refinement, and full
 * multi-variant agentic layout generation with atomic undo checkpoints and
 * keep/edit/export/delete eval telemetry.
 */
export async function handleOrchestratorGenerateRoute(params: {
  trimmed: string;
  effectivePrompt: string;
  finalPrompt: string;
  activeLayerCount: number;
  selectedLayerIds: string[];
  overridePin?: SpatialPin | null;
  get: UnifiedStoreGet;
}): Promise<void> {
  const { trimmed, effectivePrompt, finalPrompt, activeLayerCount, selectedLayerIds, overridePin, get } = params;

  const isMultiformatAdaptation =
    activeLayerCount > 0 &&
    /\b(matching|adapt|repurpose|resize)\b.*\b(story|square|1080x1920|1080x1080|instagram|social|format|post|reel)\b/i.test(
      trimmed
    );
  if (isMultiformatAdaptation) {
    await get().sendMessage(trimmed, overridePin);
    return;
  }

  const isCreationRequest = /\b(create|design|generate|build|make)\s+(a|an|me\s+a|some|new)\b/i.test(trimmed);
  const isExplicitLayerRefine =
    selectedLayerIds.length > 0 &&
    !isCreationRequest &&
    /\b(this|selected|layer|it|change|edit|make\s+it|replace|remove|recolor|resize|rewrite)\b/i.test(trimmed);

  if (isExplicitLayerRefine) {
    get().addMessage({
      id: uuidv4(),
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    });
    await get().runAgenticRefine(finalPrompt, selectedLayerIds);
    return;
  }

  const beforeGenArtboards = structuredClone(get().artboards || []);
  const beforeGenBoard = (get().artboards || []).find((a: any) => a.id === get().activeArtboardId);
  const beforeGenLayers = beforeGenBoard ? structuredClone(beforeGenBoard.layers) : [];
  const beforeGenBg = beforeGenBoard?.backgroundColor || get().canvasBackgroundColor || '#0E1015';

  get().addMessage({
    id: uuidv4(),
    role: 'user',
    content: effectivePrompt,
    timestamp: Date.now(),
  });
  await get().runAgenticWorkflow(finalPrompt);

  if (get().agentStatus === 'done') {
    const variants = get().agentVariants || [];
    const count = variants.length;
    if (count > 0) {
      const primaryVariant = variants[0];
      const rationaleNote = primaryVariant?.creativeRationale ? `\n\n${primaryVariant.creativeRationale}` : '';
      const brandNote = primaryVariant?.brandKitExplanation ? ` ${primaryVariant.brandKitExplanation}` : '';
      const afterBoard = (get().artboards || []).find((a: any) => a.id === get().activeArtboardId);
      if (afterBoard && (afterBoard.layers || []).length > 0) {
        registerAiArtboardBaseline(afterBoard.id, afterBoard.layers, {
          brandKey: get().activeBrandKitId || undefined,
        });
      }
      const turnCheckpoint = afterBoard
        ? createAtomicTurnCheckpoint({
            artboardId: afterBoard.id,
            beforeArtboards: beforeGenArtboards,
            selectedLayerIds: get().selectedLayerIds || [],
            beforeLayers: beforeGenLayers,
            beforeBackground: beforeGenBg,
            afterLayers: afterBoard.layers || [],
            afterBackground: afterBoard.backgroundColor || '#0E1015',
          })
        : undefined;

      const nextStepChips = buildProactiveNextStepChips(afterBoard || null, (get().artboards || []).length);
      const copyChips = (primaryVariant?.copyAbSuggestions || []).slice(0, 2).map((alt) => ({
        label: alt.label,
        prompt: alt.prompt,
      }));
      const combinedChips = [...nextStepChips, ...copyChips].slice(0, 5);
      const assistantMessageId = uuidv4();

      recordAgentTurnTrace({
        messageId: assistantMessageId,
        promptSnippet: effectivePrompt,
        promptVersion: getPromptVersion('layout_director'),
        executedModel: (get() as any).selectedAiModel || undefined,
        didMutate: true,
        toolCount: count,
        hadLintFailure: false,
        changeCount: afterBoard?.layers?.length || 0,
        outcome: 'kept',
      });

      get().addMessage({
        id: assistantMessageId,
        role: 'assistant',
        content:
          (count > 1
            ? `Staged ${count} distinct editable directions side by side on the canvas. Use the comparison bar above the canvas to focus, refine, or keep your favorite direction.`
            : `Placed the generated design directly onto the canvas. Every layer is live and editable.`) +
          brandNote +
          rationaleNote,
        timestamp: Date.now(),
        didMutate: true,
        ...(turnCheckpoint ? { turnCheckpoint } : {}),
        ...(combinedChips.length > 0 ? { quickReplies: combinedChips } : {}),
      });
    }
  }
}
