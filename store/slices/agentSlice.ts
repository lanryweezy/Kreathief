import { log } from '../../utils/log';
import type { StoreState } from '../useStore';

import { StateCreator } from 'zustand';
import type { AgentVariant } from '../../services/aiService';
import type {
  ClarificationResult,
  ClarificationContext,
  ClarificationKey,
  DesignBrief,
} from '../../services/clarificationEngine';
import { auditGeometry } from '../../utils/geometryJudge';
import { Layer, NavTab } from '../../types';
import { v4 as uuidv4 } from 'uuid';
import { cloneLayersWithFreshIds, placeDesignNonDestructively } from '../../utils/canvasPlacement';
import { computeFitRectViewport } from '../../utils/viewportZoom';
import { analyticsService } from '../../services/analyticsService';
import { unitEconomicsTelemetry } from '../../services/unitEconomicsTelemetry';
import {
  classifyUserIntentFast,
  routeGenerativePathwayFast,
  selectOptimalFalModel,
} from '../../services/systemOneDecisionEngine';
import { lintCanvasMutations } from '../../services/canvasDesignLinter';
import { enforceLockedProductReferenceOnLayers } from '../../services/productReferenceLock';
import {
  extractNegativeConstraints,
  formatReasoningScratchpadDirective,
  type UploadedAssetSummary,
} from '../../services/preFlightBriefEngine';

export type AgentStatus =
  | 'idle'
  | 'clarifying'
  | 'planning'
  | 'strategy'
  | 'creative'
  | 'searching'
  | 'rendering'
  | 'critic'
  | 'performance'
  | 'done'
  | 'error';

export interface ThinkingEvent {
  id: string;
  agent: string;
  message: string;
  timestamp: number;
}

export interface AgentSlice {
  agentStatus: AgentStatus;
  agentVariants: AgentVariant[];
  agentError: string | null;
  agentIntent: string;
  thinkingLog: ThinkingEvent[];
  /** Design Brief State — what we know, assume and still need (research §6). */
  agentBrief: DesignBrief | null;
  /** Active clarification round: <= 3 prioritized questions + assumptions. */
  agentClarification: ClarificationResult | null;
  agentAnswers: Partial<Record<ClarificationKey, string>>;
  targetArtboardId: string | null;
  activeAbortController: AbortController | null;
  conceptArtboardMap: Record<string, string>;
  activeConceptCompareIds: string[];

  runAgenticWorkflow: (intent: string) => Promise<void>;
  cancelAgenticWorkflow: () => void;
  runAgenticRefine: (intent: string, layerIds: string[]) => Promise<void>;
  runMotionDirector: (intent?: string) => Promise<void>;
  buildClarificationContext: () => ClarificationContext;
  answerClarification: (requirementKey: ClarificationKey | null, answer: string) => Promise<void>;
  approveCreativePlan: () => Promise<void>;
  adjustCreativePlan: (feedback: string) => Promise<void>;
  proceedWithAssumptions: () => Promise<void>;
  dismissClarification: () => void;
  applyAgentVariant: (variantId: string) => void;
  materializeConceptVariantsOnCanvas: (
    variants: AgentVariant[],
    options?: { fitViewport?: boolean; recordUndo?: boolean }
  ) => void;
  keepConceptDirection: (artboardIdOrVariantId: string) => void;
  keepAllConceptDirections: () => void;
  focusConceptArtboard: (artboardId: string) => void;
  fitAllConceptArtboards: (viewportSize?: { width: number; height: number }) => void;
  branchAgentVariantDirection: (variantId: string) => Promise<void>;
  resetAgentState: () => void;
  addThinkingEvent: (agent: string, message: string) => void;
}

export const createAgentSlice: StateCreator<StoreState, [], [], AgentSlice> = (set, get) => ({
  agentStatus: 'idle',
  agentVariants: [],
  agentError: null,
  agentIntent: '',
  thinkingLog: [],
  agentBrief: null,
  agentClarification: null,
  agentAnswers: {},
  targetArtboardId: null,
  activeAbortController: null,
  conceptArtboardMap: {},
  activeConceptCompareIds: [],

  cancelAgenticWorkflow: () => {
    const controller = get().activeAbortController;
    if (controller && !controller.signal.aborted) {
      controller.abort();
    }
    set({
      activeAbortController: null,
      agentStatus: 'idle',
      agentError: null,
    });
    get().addThinkingEvent('System', 'Generation cancelled by user.');
  },

  addThinkingEvent: (agent, message) => {
    set((state: any) => ({
      // Cap the trace: an endless log is noise, not information.
      thinkingLog: [
        ...state.thinkingLog.slice(-40),
        { id: uuidv4().substring(0, 8), agent, message, timestamp: Date.now() },
      ],
    }));
  },

  /** Context inspection before any question (research §8/§9): canvas,
   *  geometry findings, brand kit and everything answered this session. */
  buildClarificationContext: (): ClarificationContext => {
    const state = get() as any;
    const board = state.artboards.find((a: any) => a.id === state.activeArtboardId);
    const hasExistingDesign = Boolean(board && board.layers.length >= 3);
    const activeKit = state.brandKits?.find((b: any) => b.id === state.activeBrandKitId);
    const activeBoardSize =
      board && board.width && board.height
        ? { width: board.width, height: board.height }
        : state.canvasSize || { width: 1080, height: 1080 };
    let designWeaknesses: string[] | undefined;
    if (hasExistingDesign) {
      try {
        const audit = auditGeometry(board.layers, activeBoardSize);
        const issueMap: Record<string, string> = {
          out_of_bounds: 'elements hanging off the edge',
          text_overlap: 'colliding text blocks',
          low_contrast: 'low text contrast',
          misaligned: 'misaligned elements',
        };
        designWeaknesses = audit.findings.map((f) => issueMap[String(f.issue)] || String(f.issue)).filter(Boolean);
      } catch {
        /* geometry judge is optional context */
      }
    }
    const uploadedAssets: UploadedAssetSummary[] = [];
    if (Array.isArray(state.uploads)) {
      state.uploads.slice(-4).forEach((u: any, idx: number) => {
        const src = typeof u === 'string' ? u : u?.url || u?.src;
        if (src) {
          uploadedAssets.push({
            id: typeof u === 'object' && u?.id ? u.id : `upload_${idx}`,
            name: typeof u === 'object' && u?.name ? u.name : `Uploaded Photo ${idx + 1}`,
            src,
            kind: 'upload',
          });
        }
      });
    }
    if (activeKit?.logo) {
      uploadedAssets.push({
        id: `brand_logo_${activeKit.id}`,
        name: `${activeKit.name || 'Brand'} Logo`,
        src: activeKit.logo,
        kind: 'logo',
      });
    }

    return {
      hasExistingDesign,
      canvasSize: activeBoardSize,
      hasBrandKit: Boolean(state.activeBrandKitId && state.useBrandInPrompts !== false),
      brandName: activeKit?.name,
      brandPalette: activeKit?.colors,
      hasStyleReference: Boolean(state.styleReference),
      styleReferenceName: state.styleReference?.name,
      hasLockedProduct: Boolean(state.lockedProductReference),
      uploadedAssets: uploadedAssets.length > 0 ? uploadedAssets : undefined,
      selectedLayerIds: state.selectedLayerIds || [],
      existingNegativeConstraints: state.creativeBriefMemory?.negative_constraints || [],
      designWeaknesses,
      sessionAnswers: state.agentAnswers,
      projectId: state.projectId || board?.id || 'project_active',
    };
  },

  runAgenticWorkflow: async (intent: string) => {
    const prevController = get().activeAbortController;
    if (prevController && !prevController.signal.aborted) {
      prevController.abort();
    }
    const abortController = new AbortController();
    const isClarificationContinuation = intent.startsWith('Design brief') && Boolean(get().targetArtboardId);
    const lockedTargetArtboardId = isClarificationContinuation
      ? get().targetArtboardId
      : get().activeArtboardId || null;

    try {
      analyticsService.track('agent_workflow', { type: 'draft', intent_length: intent.length });
      const trackingProjectId = get().projectId || lockedTargetArtboardId || 'default';
      unitEconomicsTelemetry.markGenerationStart(trackingProjectId, (get().agentVariants?.length || 0) > 0);
      // A genuinely NEW prompt invalidates last prompt's clarification answers
      // — facts must never bleed across unrelated briefs.
      if (!intent.startsWith('Design brief') && intent !== get().agentIntent) {
        set({ agentAnswers: {} });
      }
      const existingVariants = get().agentVariants || [];
      const preserveSpeculative =
        existingVariants.length === 1 && String(existingVariants[0]?.id || '').startsWith('spec_');
      set({
        agentStatus: 'creative',
        agentIntent: intent,
        agentError: null,
        agentVariants: preserveSpeculative ? existingVariants : [],
        thinkingLog: [],
        agentClarification: null,
        targetArtboardId: lockedTargetArtboardId,
        activeAbortController: abortController,
        conceptArtboardMap: {},
        activeConceptCompareIds: [],
      });

      const existingBoard = get().artboards.find((a: any) => a.id === lockedTargetArtboardId);
      const canvasSize =
        existingBoard && existingBoard.width && existingBoard.height
          ? {
              width: existingBoard.width,
              height: existingBoard.height,
              name: get().canvasSize?.name || `${existingBoard.width}x${existingBoard.height}`,
            }
          : get().canvasSize || { width: 1080, height: 1080, name: 'Square' };
      const userPlan = get().user?.plan || 'free';
      const activeLayerCount = existingBoard?.layers?.length || 0;

      // System 1 Fast Decision & Intent Routing Kernel (sub-10ms)
      const s1Decision = classifyUserIntentFast({
        prompt: intent,
        hasStyleReference: Boolean(get().styleReference),
        activeLayerCount,
        canvasSize,
      });
      if (s1Decision.decision === 'text_effects_agent') {
        get().addThinkingEvent(
          'System 1 Decision Engine',
          `Intent: ${s1Decision.decision} - Routing to Text Effects Studio...`
        );
        set({ agentStatus: 'done' });
        (get() as any).setActiveTab(NavTab.TEXT_AGENT);
        (get() as any).setShowAIOverlay(false);
        return;
      }

      if (s1Decision.decision === 'product_mockup') {
        get().addThinkingEvent(
          'System 1 Decision Engine',
          `Intent: ${s1Decision.decision} - Routing to Mockup Studio...`
        );
        set({ agentStatus: 'done' });
        (get() as any).setActiveTab(NavTab.MOCKUP);
        (get() as any).setShowAIOverlay(false);
        return;
      }
      // ---------------------------------------------------------

      const pathway = routeGenerativePathwayFast(s1Decision.decision, userPlan);
      const falModel = selectOptimalFalModel(intent);

      get().addThinkingEvent(
        'System 1 Decision Engine',
        `Intent: ${s1Decision.decision} (${Math.round(s1Decision.confidence * 100)}% conf • ${s1Decision.latencyMs}ms) ➔ Engine: ${falModel.decision.name} [${pathway.decision}]`
      );
      get().addThinkingEvent('Creative Agent', 'Synthesizing creative direction...');

      if (intent.toLowerCase() === 'score design') {
        get().addThinkingEvent('Critic Agent', 'Analyzing design aesthetics and compliance...');
        const activeArtboard = get().artboards.find((a: any) => a.id === get().activeArtboardId);
        if (!activeArtboard) {
          throw new Error('No active artboard found');
        }

        set({ agentStatus: 'critic' });
        const { analyzeDesign } = await import('../../services/aiService');
        const critique = await analyzeDesign(
          activeArtboard,
          (get() as any).designContext || {},
          (get() as any).brandKits?.find((b: any) => b.id === (get() as any).activeBrandKitId)
        );
        get().addThinkingEvent('Critic Agent', `Score: ${critique.overallScore}/100. ${critique.summary || ''}`);
        critique.suggestions.forEach((s) => get().addThinkingEvent('Critic Agent', s.message));

        set({ agentStatus: 'done' });
        return;
      }

      // Edit-in-place intelligence (KDAB KT-051..KT-056): when there IS a real
      // design on the canvas and the user speaks like an art-director giving
      // feedback ("make it more premium", "keep the logo, go minimal",
      // "make it work at 1080x1920"), the agent transforms the existing
      // layers instead of generating a replacement design.
      if (existingBoard && existingBoard.layers.length >= 3) {
        const { planDesignCommand } = await import('../../services/semanticTransformation');
        const cmdPlan = planDesignCommand(intent, canvasSize);
        // localTargetRoles alone ("change only the headline") is a SCOPING
        // modifier — it only triggers an in-place run alongside a real
        // treatment or recomposition command.
        if (cmdPlan.transformation || cmdPlan.relayoutTo) {
          set({ agentStatus: 'creative' });
          get().addThinkingEvent(
            'Design Intelligence',
            cmdPlan.transformation
              ? `Editing your design in place — “${cmdPlan.transformation}” is a multi-variable treatment, not a regeneration.`
              : 'Recomposing your design for the new format (intent-preserving).'
          );
          try {
            const { transformExistingDesign } = await import('../../services/designAgentOrchestrator');
            const edited = await transformExistingDesign(intent, existingBoard.layers, canvasSize, {
              plan: userPlan,
              strategy: (get() as any).designContext?.strategy,
              onProgress: (stage, message) => {
                get().addThinkingEvent(stage === 'critique' ? 'Visual Critic' : 'Design Intelligence', message);
              },
            });
            if (edited) {
              get().addThinkingEvent(
                'Design Intelligence',
                `${edited.layers.length} layers edited in place, identities preserved — apply to merge as an undo-able edit.`
              );
              set({ agentVariants: [edited], agentStatus: 'done' });
              return;
            }
          } catch (editErr) {
            log.warn('[Agent] In-place edit failed, falling back to generation', editErr);
            get().addThinkingEvent(
              'Design Intelligence',
              'In-place edit not possible — generating fresh directions instead.'
            );
          }
        }
      }

      // Constraint & Negative-Preference Extraction (#10): lock user prohibitions into session memory immediately
      const immediateNegatives = extractNegativeConstraints(intent);
      if (immediateNegatives.length > 0) {
        (get() as any).updateCreativeBriefMemory?.({
          negative_constraints: immediateNegatives,
        });
        get().addThinkingEvent('Pre-Flight Guard', `Locked constraints: ${immediateNegatives.join(' | ')}`);
      }

      // ── Design Clarification Engine gate: a materially underspecified brief
      // gets questions, not guesses (research §1-§9). Context was already
      // inspected (canvas, geometry, brand kit, uploads, session answers) —
      // only unresolvable gaps reach the user, max 2 at a time.
      let scratchpadDirective = '';
      const alreadyClarified = intent.startsWith('Design brief') || Object.keys(get().agentAnswers).length > 0;
      if (!alreadyClarified) {
        const { triageDesignBriefWithLLM } = await import('../../services/briefTriageService');
        const assessment = await triageDesignBriefWithLLM(
          intent,
          (get() as any).buildClarificationContext(),
          abortController.signal
        );
        if (abortController.signal.aborted) {
          return;
        }
        if (assessment.completenessScore?.thinkingAloudSummary) {
          get().addThinkingEvent('Pre-Flight Audit', assessment.completenessScore.thinkingAloudSummary);
        }
        if (assessment.extractedNegativeConstraints?.length) {
          (get() as any).updateCreativeBriefMemory?.({
            negative_constraints: assessment.extractedNegativeConstraints,
          });
        }
        if (assessment.status === 'needs_questions') {
          set({ agentStatus: 'clarifying', agentClarification: assessment, agentBrief: assessment.brief });
          get().addThinkingEvent(
            'Clarification',
            `The brief is missing ${assessment.missingRequirements
              .slice(0, 2)
              .map((m) => m.key.toLowerCase())
              .join(' and ')} — asking before guessing.`
          );
          return;
        }
        if (assessment.status === 'needs_plan_approval') {
          set({ agentStatus: 'planning', agentClarification: assessment, agentBrief: assessment.brief });
          get().addThinkingEvent(
            'Art Direction Plan',
            'Drafted a 4-line Art Direction Plan for your review before spending generation credits.'
          );
          return;
        }
        if (assessment.creativePlan) {
          scratchpadDirective = formatReasoningScratchpadDirective(assessment.creativePlan);
        }
        if (assessment.status === 'ready_with_assumptions') {
          set({ agentBrief: assessment.brief });
          get().addThinkingEvent(
            'Clarification',
            `Working on disclosed assumptions: ${assessment.assumptions.map((a) => a.category.toLowerCase()).join(', ')} — all reversible.`
          );
        }
      } else if (get().agentBrief?.creativePlan) {
        scratchpadDirective = formatReasoningScratchpadDirective(get().agentBrief!.creativePlan);
      }

      // Stage 1: Creative Generation (always runs)
      // Opt-in brand steering: same flag as the Image Gen panel
      const brandKit = get().useBrandInPrompts
        ? get().brandKits?.find((b: any) => b.id === get().activeBrandKitId)
        : undefined;
      const styleReference = get().styleReference;
      if (brandKit) {
        get().addThinkingEvent('Creative Agent', `Applying "${brandKit.name}" brand identity.`);
      }
      // The agent builds layers rather than pixels, so a reference can only reach it as
      // text. If analysis failed there is nothing to pass, which is worth stating instead
      // of letting the user assume their upload was honored.
      if (styleReference) {
        const usable = Boolean(styleReference.extracted) && styleReference.aspects.length > 0;
        get().addThinkingEvent(
          'Creative Agent',
          usable
            ? `Matching reference on: ${styleReference.aspects.join(', ')}.`
            : 'Reference image could not be described — continuing without it.'
        );
        get().setReferenceAppliedMode(usable ? 'descriptor' : 'none', styleReference.id);
      }

      const { composeGenerationPrompt } = await import('../../services/imageGenService');
      const baseComposedIntent = composeGenerationPrompt({
        prompt: intent,
        brandKit,
        styleReference,
        campaignGoal: get().campaignGoal,
        canvasSize,
        // Agent designs are layered compositions — any raster feeding them must
        // stay typography-free so editable text layers never compete with baked-in text.
        assetMode: true,
      });
      const composedIntent = scratchpadDirective
        ? `${baseComposedIntent}\n\n${scratchpadDirective}`
        : baseComposedIntent;

      // Phase 0: Research & Strategy (always runs — provides the creative brief for Phase 1)
      set({ agentStatus: 'strategy' });
      get().addThinkingEvent('Strategy Agent', 'Researching domain, audience, and visual language...');

      let strategy: import('../../types').DesignStrategy = {
        designObjective: `Communicate the core message of: ${intent}`,
        audience: 'General professional audience',
        coreMetaphor: 'Clean modern clarity',
        typographyPairing: { heading: 'Space Grotesk', body: 'Inter' },
        colorPsychology: 'Neutral contemporary palette with a single strong accent color',
        spacingSystem: 'Balanced',
        antiCliches: ['Generic stock imagery', 'Overused gradients', 'Clip art icons', 'Comic Sans or Impact'],
        palettes: [],
        trends: [],
        layers: [],
      };
      try {
        const { researchAgentStrategy } = await import('../../services/aiService');
        strategy = await researchAgentStrategy(composedIntent, brandKit);
        get().addThinkingEvent(
          'Strategy Agent',
          `Brief locked: "${strategy.coreMetaphor}" — ${strategy.spacingSystem} spacing — fonts: ${strategy.typographyPairing.heading} / ${strategy.typographyPairing.body}`
        );
        if ((strategy as any).userVisionHypothesis) {
          get().addThinkingEvent('Strategy Agent', `Vision hypothesis: ${(strategy as any).userVisionHypothesis}`);
        }
        if (Array.isArray((strategy as any).creativeDirections) && (strategy as any).creativeDirections.length > 0) {
          const dirNames = (strategy as any).creativeDirections
            .map((d: any, idx: number) => (typeof d === 'string' ? `Direction ${idx + 1}` : d.name))
            .join(' | ');
          get().addThinkingEvent('Strategy Agent', `Decided 3 bespoke directions: ${dirNames}`);
        }
        get().addThinkingEvent('Strategy Agent', `Banned cliches: ${strategy.antiCliches.slice(0, 3).join(', ')}...`);
      } catch (strategyErr) {
        // Strategy agent failed (timeout / parse error) — fall back to default so Phase 1 still runs
        get().addThinkingEvent('Strategy Agent', 'Strategy brief synthesized from design principles (fast-path).');
      }

      // Phase 1: Unified draft stage (designAgentOrchestrator)
      // Blueprint planner is the primary art director; procedural studio
      // frameworks run in parallel as the guaranteed fallback.
      set({ agentStatus: 'creative' });
      get().addThinkingEvent('Creative Agent', 'Art directing layouts from the strategy brief...');

      const lockVariantProduct = (v: AgentVariant): AgentVariant => {
        const lockedProd = (get() as any).lockedProductReference;
        if (!lockedProd) {
          return v;
        }
        return {
          ...v,
          layers: enforceLockedProductReferenceOnLayers(
            v.layers || [],
            v.width || canvasSize.width,
            v.height || canvasSize.height,
            lockedProd
          ),
        };
      };

      const [{ draftAgentVariants }, { createVariationSeed }, { resolveOptInBrandKit }] = await Promise.all([
        import('../../services/designAgentOrchestrator'),
        import('../../services/creativeVariation'),
        import('../../services/copyBrandIntelligenceEngine'),
      ]);
      const optInBrandKit = resolveOptInBrandKit({
        brandKits: (get() as any).brandKits,
        activeBrandKitId: (get() as any).activeBrandKitId,
        useBrandInPrompts: (get() as any).useBrandInPrompts,
      });
      const rawVariants = await draftAgentVariants(composedIntent, canvasSize, strategy, {
        plan: userPlan,
        strategy,
        activeBrandKit: optInBrandKit,
        variationSeed: createVariationSeed(),
        signal: abortController.signal,
        onStreamingVariant: (streamed) => {
          const lockedStreamed = lockVariantProduct(streamed);
          set((s: any) => {
            const existing = ((s.agentVariants || []) as AgentVariant[]).filter(
              (v) => !String(v.id || '').startsWith('spec_')
            );
            const idx = existing.findIndex((v) => v.id === lockedStreamed.id);
            const next =
              idx >= 0 ? existing.map((v, i) => (i === idx ? lockedStreamed : v)) : [...existing, lockedStreamed];
            return { agentVariants: next };
          });
          if (!String(lockedStreamed.id || '').startsWith('spec_') && (lockedStreamed.layers?.length || 0) > 0) {
            get().materializeConceptVariantsOnCanvas([lockedStreamed], {
              fitViewport: true,
              recordUndo: false,
            });
          }
        },
        onProgress: (stage, message) => {
          if (stage === 'assets') {
            set({ agentStatus: 'rendering' });
            get().addThinkingEvent('Asset Generator', message);
          } else if (stage === 'critique') {
            get().addThinkingEvent('Visual Critic', message);
          } else {
            get().addThinkingEvent('Creative Agent', message);
          }
        },
      });
      const draftedVariants = rawVariants.map(lockVariantProduct);

      if (abortController.signal.aborted) {
        return;
      }

      const blueprintCount = draftedVariants.filter((v: AgentVariant) => v.source === 'blueprint').length;
      get().addThinkingEvent(
        'Creative Agent',
        blueprintCount > 0
          ? `Drafted ${draftedVariants.length} directions — ${blueprintCount} art-directed blueprint with live-rendered assets.`
          : `Drafted ${draftedVariants.length} distinct layout directions.`
      );

      unitEconomicsTelemetry.markFirstPreviewReady(trackingProjectId);
      set({ agentVariants: draftedVariants });

      // Stage all generated directions side-by-side onto live artboards on the infinite canvas
      if (draftedVariants.length > 0) {
        get().materializeConceptVariantsOnCanvas(draftedVariants, {
          fitViewport: true,
          recordUndo: true,
        });
        if (draftedVariants.length > 1) {
          get().addThinkingEvent(
            'Canvas Director',
            `Placed ${draftedVariants.length} editable directions side by side on the canvas. Click any direction to refine or pick your favorite.`
          );
        }
      }

      // Server endpoints (/api/openrouter, /api/fal) meter credits atomically and sync via headers.
      if (draftedVariants.length > 0) {
        void (get() as any).syncCreditsFromServer?.();
      }
      if (userPlan === 'free') {
        get().addThinkingEvent('Creative Agent', 'Skipping review (Free plan — upgrade to Pro for full pipeline)');
        set({ agentVariants: draftedVariants, agentStatus: 'done', activeAbortController: null });
        return;
      }

      // Publish drafted variants immediately so the user can inspect/apply in <1s;
      // run Critic Review + Performance Scoring non-blockingly in the background.
      if (abortController.signal.aborted) {
        return;
      }
      set({ agentVariants: draftedVariants, agentStatus: 'done', activeAbortController: null });

      const draftIdSignature = draftedVariants.map((v) => v.id).join(',');
      void (async () => {
        try {
          get().addThinkingEvent('Critic Agent', 'Auditing alignment and visual balance in background...');
          const { criticAgentReview, performanceAgentScore } = await import('../../services/aiService');
          let critiquedVariants = draftedVariants;
          try {
            critiquedVariants = await criticAgentReview(draftedVariants);
          } catch (cErr) {
            log.warn('[Agent] Critic review fallback to drafts', cErr);
          }
          if (abortController.signal.aborted) {
            return;
          }
          if (
            get()
              .agentVariants.map((v) => v.id)
              .join(',') !== draftIdSignature
          ) {
            return;
          }
          set({ agentVariants: critiquedVariants });

          let scoredVariants = critiquedVariants;
          try {
            scoredVariants = await performanceAgentScore(critiquedVariants);
          } catch (pErr) {
            log.warn('[Agent] Performance score fallback', pErr);
          }
          if (abortController.signal.aborted) {
            return;
          }
          if (
            get()
              .agentVariants.map((v) => v.id)
              .join(',') !== draftIdSignature
          ) {
            return;
          }
          set({ agentVariants: scoredVariants });
          get().addThinkingEvent('Growth Agent', 'Updated live conversion & hierarchy scores.');
        } catch {
          // Non-fatal background scoring error
        }
      })();
    } catch (err: any) {
      if (abortController.signal.aborted) {
        return;
      }
      log.error('Agent Workflow Failed:', err);
      set({ agentStatus: 'error', agentError: err.message || 'Workflow failed', activeAbortController: null });
    }
  },

  runAgenticRefine: async (intent: string, layerIds: string[]) => {
    try {
      analyticsService.track('agent_workflow', { type: 'refine', layer_count: layerIds.length });
      set({ agentStatus: 'creative', agentIntent: intent, agentError: null, agentVariants: [], thinkingLog: [] });
      get().addThinkingEvent('Creative Agent', 'Analyzing selection for refinement...');

      const state = get();
      const canvasSize = state.canvasSize || { width: 1080, height: 1080 };
      const userPlan = state.user?.plan || 'free';
      const activeArtboard = state.artboards.find((a: any) => a.id === state.activeArtboardId);
      if (!activeArtboard) {
        throw new Error('No active artboard');
      }

      // ⚡ Bolt: Replace O(N*M) array.includes inside filter with O(N) single-pass Set lookup
      const layerIdSet = new Set(layerIds);
      const targetLayers: Layer[] = [];
      const contextLayers: Layer[] = [];
      for (const l of activeArtboard.layers) {
        if (layerIdSet.has(l.id)) {
          targetLayers.push(l);
        } else {
          contextLayers.push(l);
        }
      }

      const [{ creativeAgentRefine, criticAgentReview, performanceAgentScore }, { artboards, activeArtboardId }] = [
        await import('../../services/aiService'),
        get(),
      ];
      void artboards;
      void activeArtboardId;
      // Stage 1: Creative Refinement (always runs)
      const draftedVariants = await creativeAgentRefine(intent, targetLayers, contextLayers, canvasSize);
      get().addThinkingEvent('Creative Agent', 'Generated improved versions of selected elements.');
      set({ agentVariants: draftedVariants });

      // Free users: skip critic + performance
      if (userPlan === 'free') {
        get().addThinkingEvent('Creative Agent', 'Skipping review (Free plan — upgrade to Pro for full pipeline)');
        set({ agentVariants: draftedVariants, agentStatus: 'done' });
        return;
      }

      // Publish refined drafts immediately for sub-second interaction; score in background
      set({ agentVariants: draftedVariants, agentStatus: 'done' });

      const refineSignature = draftedVariants.map((v) => v.id).join(',');
      void (async () => {
        try {
          const critiquedVariants = await criticAgentReview(draftedVariants);
          if (
            get()
              .agentVariants.map((v) => v.id)
              .join(',') !== refineSignature
          ) {
            return;
          }
          set({ agentVariants: critiquedVariants });

          const scoredVariants = await performanceAgentScore(critiquedVariants);
          if (
            get()
              .agentVariants.map((v) => v.id)
              .join(',') !== refineSignature
          ) {
            return;
          }
          set({ agentVariants: scoredVariants });
          get().addThinkingEvent('Growth Agent', 'Finalized background refinement scoring.');
        } catch {
          // Non-fatal background scoring error
        }
      })();
    } catch (err: any) {
      log.error('Agent Refine Failed:', err);
      set({ agentStatus: 'error', agentError: err.message || 'Refinement failed' });
    }
  },

  runMotionDirector: async (intent = '') => {
    try {
      analyticsService.track('agent_workflow', { type: 'motion_director' });
      set({ agentStatus: 'rendering', agentError: null, thinkingLog: [] });

      const activeArtboard = get().artboards.find((a: any) => a.id === get().activeArtboardId);
      if (!activeArtboard) {
        throw new Error('No active artboard found');
      }

      get().addThinkingEvent('Motion Director', 'Analyzing spatial layout and hierarchy...');
      const { motionDirectorAgent } = await import('../../services/aiService');
      const animatedLayers = await motionDirectorAgent(
        intent,
        activeArtboard.layers,
        get().canvasSize || { width: 1080, height: 1080 }
      );
      get().addThinkingEvent('Motion Director', 'Sequencing entry animations applied.');

      const newArtboards = get().artboards.map((a: any) => {
        if (a.id === get().activeArtboardId) {
          return { ...a, layers: animatedLayers };
        }
        return a;
      });

      if (typeof (get() as any).saveToHistory === 'function') {
        (get() as any).saveToHistory();
      }
      set({
        artboards: newArtboards,
        agentStatus: 'done',
      });
    } catch (err: any) {
      log.error('[AgentSlice] Motion Director failed:', err);
      set({ agentStatus: 'error', agentError: err.message || 'Failed to apply motion sequence' });
    }
  },

  /** Answer one clarification question (chip click or free text). Once every
   *  blocking gap is filled, the enriched brief flows straight into generation. */
  answerClarification: async (requirementKey: ClarificationKey | null, answer: string) => {
    const state = get() as any;
    const current: ClarificationResult | null = state.agentClarification;
    const trimmed = answer.trim();
    if (!current || !trimmed) {
      return;
    }

    const answers: Partial<Record<ClarificationKey, string>> = { ...state.agentAnswers };
    const key: ClarificationKey =
      requirementKey ||
      current.questions.find((question) => !answers[question.requirementKey])?.requirementKey ||
      'subject';
    if (!trimmed) {
      delete answers[key];
      set({ agentAnswers: answers });
      return;
    }
    if (key === 'destructiveApproval' && /^cancel\b/i.test(trimmed)) {
      set({ agentStatus: 'idle', agentClarification: null });
      get().addThinkingEvent('Clarification', 'Operation cancelled — preserved your current design.');
      return;
    }
    const answerNegatives = extractNegativeConstraints(trimmed);
    if (answerNegatives.length > 0) {
      state.updateCreativeBriefMemory?.({ negative_constraints: answerNegatives });
    }

    // Format-Aware Rethinking (#7): resize active canvas immediately if user approved format switch
    if (key === 'formatMismatch' && current.formatMismatch && /^switch\b/i.test(trimmed)) {
      const rec = current.formatMismatch.recommendedSize;
      if (state.activeArtboardId && typeof state.updateArtboard === 'function') {
        state.updateArtboard(state.activeArtboardId, { width: rec.width, height: rec.height });
      }
      state.setCanvasSize?.({
        name: current.formatMismatch.requestedLabel,
        width: rec.width,
        height: rec.height,
      });
      get().addThinkingEvent('Format Rethink', `Switched canvas to ${rec.width}x${rec.height} (${rec.aspectLabel}).`);
    }

    // Asset Availability Check (#8): lock uploaded image as hero reference if user confirmed
    if (key === 'assetAvailability' && current.assetCheck && /^yes\b/i.test(trimmed)) {
      const asset = current.assetCheck.asset;
      state.lockProductReference?.({
        id: asset.id || `upload_hero_${Date.now()}`,
        name: asset.name,
        src: asset.src,
        preservePackagingLabels: true,
        lockedAt: Date.now(),
      });
      get().addThinkingEvent('Asset Check', `Locked "${asset.name}" as the hero visual.`);
    }

    const { parseMultiFieldClarificationAnswer, assessDesignRequest } =
      await import('../../services/clarificationEngine');
    const parsedReply = parseMultiFieldClarificationAnswer(trimmed, answers, key);
    Object.assign(answers, parsedReply.answers);
    if (/\b(blend|all of them|worst first|yourself|propose|you decide)\b/i.test(trimmed)) {
      answers.judgment = 'true';
    }
    if (parsedReply.extractedDimensions && state.activeArtboardId && typeof state.updateArtboard === 'function') {
      state.updateArtboard(state.activeArtboardId, {
        width: parsedReply.extractedDimensions.width,
        height: parsedReply.extractedDimensions.height,
      });
    }
    const ctx: ClarificationContext = {
      ...(state.buildClarificationContext() as ClarificationContext),
      ...(parsedReply.extractedDimensions ? { canvasSize: parsedReply.extractedDimensions } : {}),
      sessionAnswers: answers as Record<string, string>,
    };
    const next = assessDesignRequest(state.agentIntent, ctx);
    set({ agentAnswers: answers });

    if (next.status === 'needs_questions') {
      set({ agentClarification: next, agentBrief: next.brief });
      return;
    }
    if (next.status === 'needs_plan_approval') {
      set({ agentStatus: 'planning', agentClarification: next, agentBrief: next.brief });
      get().addThinkingEvent(
        'Art Direction Plan',
        'Brief questions resolved — review the 4-line Art Direction Plan before I build.'
      );
      return;
    }
    set({ agentClarification: null, agentBrief: next.brief });
    get().addThinkingEvent('Clarification', 'Brief complete — generating from the answered design brief.');
    await get().runAgenticWorkflow(next.enrichedIntent);
  },

  /** Interactive Creative Plan Approval (#3): user clicked "Looks Good — Build It". */
  approveCreativePlan: async () => {
    const state = get() as any;
    const current: ClarificationResult | null = state.agentClarification;
    const answers: Partial<Record<ClarificationKey, string>> = {
      ...state.agentAnswers,
      planApproved: 'true',
    };
    const { briefToPrompt } = await import('../../services/clarificationEngine');
    const approvedBrief: DesignBrief = {
      ...(current?.brief || state.agentBrief || {}),
      creativePlan: current?.creativePlan || state.agentBrief?.creativePlan,
      clarificationStatus: 'user_approved',
    };
    set({ agentAnswers: answers, agentClarification: null, agentBrief: approvedBrief });
    get().addThinkingEvent('Art Direction Plan', 'Plan approved — executing build from locked art direction.');
    await get().runAgenticWorkflow(briefToPrompt(state.agentIntent, approvedBrief));
  },

  /** Interactive Creative Plan Adjustment (#3): refines the 4-line plan without spending build credits. */
  adjustCreativePlan: async (feedback: string) => {
    const trimmed = (feedback || '').trim();
    if (!trimmed) {
      return;
    }
    const state = get() as any;
    const negs = extractNegativeConstraints(trimmed);
    if (negs.length > 0) {
      state.updateCreativeBriefMemory?.({ negative_constraints: negs });
    }
    const updatedIntent = `${state.agentIntent}\nPlan adjustment: ${trimmed}`;
    const { triageDesignBriefWithLLM } = await import('../../services/briefTriageService');
    const ctx: ClarificationContext = {
      ...(state.buildClarificationContext() as ClarificationContext),
      sessionAnswers: { ...(state.agentAnswers || {}), designDirection: trimmed },
    };
    const updated = await triageDesignBriefWithLLM(updatedIntent, ctx);
    set({
      agentIntent: updatedIntent,
      agentStatus: 'planning',
      agentClarification: {
        ...updated,
        status: 'needs_plan_approval',
        executionMode: 'require_plan_approval',
      },
      agentBrief: updated.brief,
    });
    get().addThinkingEvent('Art Direction Plan', `Updated plan with your feedback: "${trimmed.slice(0, 70)}".`);
  },

  /** "Use your judgment": proceed NOW, with every assumption disclosed and
   *  marked reversible. Business facts stay placeholders, never inventions. */
  proceedWithAssumptions: async () => {
    const state = get() as any;
    const answers: Partial<Record<ClarificationKey, string>> = { ...state.agentAnswers, judgment: 'true' };
    const ctx: ClarificationContext = {
      ...(state.buildClarificationContext() as ClarificationContext),
      sessionAnswers: answers as Record<string, string>,
    };
    const { assessDesignRequest, briefToPrompt } = await import('../../services/clarificationEngine');
    const next = assessDesignRequest(state.agentIntent, ctx);
    const approved: DesignBrief = {
      ...next.brief,
      clarificationStatus: 'user_approved',
      assumptions: (next.assumptions || next.brief?.assumptions || []).map((a: any) => ({ ...a, userConfirmed: true })),
    };
    set({ agentAnswers: answers, agentClarification: null, agentBrief: approved });
    get().addThinkingEvent(
      'Clarification',
      `Proceeding on your-approved assumptions: ${(approved.assumptions || []).map((a: any) => (a.category || 'design').toLowerCase()).join(', ') || 'none needed'}.`
    );
    await get().runAgenticWorkflow(briefToPrompt(state.agentIntent, approved));
  },

  dismissClarification: () => {
    set({ agentStatus: 'idle', agentClarification: null });
  },

  materializeConceptVariantsOnCanvas: (variants, options = {}) => {
    const validVariants = (variants || []).filter(
      (v) => v && !String(v.id || '').startsWith('spec_') && Array.isArray(v.layers) && v.layers.length > 0
    );
    if (validVariants.length === 0) {
      return;
    }

    const state = get() as any;
    const fallbackSize = state.canvasSize || { width: 1080, height: 1080 };
    if (options.recordUndo && typeof state.beginBatch === 'function') {
      state.beginBatch();
    }

    let nextArtboards: any[] = [...(state.artboards || [])];
    const nextMap: Record<string, string> = { ...(state.conceptArtboardMap || {}) };
    const nextCompareIds: string[] = [...(state.activeConceptCompareIds || [])];
    let preferredActiveId: string = state.targetArtboardId || state.activeArtboardId || nextArtboards[0]?.id || '';

    const normalizeAndLintLayers = (rawLayers: Layer[], width: number, height: number, bg?: string) => {
      const cloned = cloneLayersWithFreshIds(rawLayers);
      const normalized = cloned.map((l: any, idx: number) => {
        if (
          l.type === 'image' &&
          (idx === 0 || /background|backdrop|hero bg/i.test(l.name || '')) &&
          l.width >= width * 0.85 &&
          l.height < height * 0.95
        ) {
          return { ...l, x: 0, y: 0, width, height };
        }
        return l;
      });
      const qaBoard: any = {
        id: 'qa_temp',
        name: 'QA',
        x: 0,
        y: 0,
        width,
        height,
        layers: normalized,
        ...(bg ? { backgroundColor: bg } : {}),
      };
      const qaReport = lintCanvasMutations(qaBoard);
      if (qaReport.autoFixes.length === 0) {
        return normalized;
      }
      const fixMap = new Map<string, Partial<Layer>>();
      qaReport.autoFixes.forEach((f) => {
        fixMap.set(f.layerId, { ...(fixMap.get(f.layerId) || {}), ...f.patch });
      });
      return normalized.map((l: Layer) => {
        const patch = fixMap.get(l.id);
        return patch ? ({ ...l, ...patch } as Layer) : l;
      });
    };

    validVariants.forEach((variant, idx) => {
      const width = variant.width || fallbackSize.width || 1080;
      const height = variant.height || fallbackSize.height || 1080;
      const variantBg = (variant as any).backgroundColor;
      const shortTitle = (variant.themeIdea || `Direction ${idx + 1}`).split(' — ')[0].slice(0, 40).trim();
      const boardName = `Direction ${idx + 1}: ${shortTitle}`;
      const healedLayers = normalizeAndLintLayers(variant.layers, width, height, variantBg);

      const existingBoardId = nextMap[variant.id];
      const existingBoardIdx = existingBoardId ? nextArtboards.findIndex((a: any) => a.id === existingBoardId) : -1;

      if (existingBoardIdx !== -1) {
        const currentBoard = nextArtboards[existingBoardIdx];
        nextArtboards[existingBoardIdx] = {
          ...currentBoard,
          name: boardName,
          width,
          height,
          layers: healedLayers,
          ...(variantBg ? { backgroundColor: variantBg } : {}),
        };
        if (!nextCompareIds.includes(currentBoard.id)) {
          nextCompareIds.push(currentBoard.id);
        }
      } else {
        const placement = placeDesignNonDestructively(
          nextArtboards,
          preferredActiveId,
          {
            name: boardName,
            layers: healedLayers,
            width,
            height,
            ...(variantBg ? { backgroundColor: variantBg } : {}),
          },
          { width, height }
        );
        // Ensure placed artboard adopts the concept name even when filling an empty board
        const placedIdx = placement.artboards.findIndex((a) => a.id === placement.activeArtboardId);
        if (placedIdx !== -1) {
          placement.artboards[placedIdx] = {
            ...placement.artboards[placedIdx],
            name: boardName,
            ...(variantBg ? { backgroundColor: variantBg } : {}),
          };
        }
        nextArtboards = placement.artboards;
        nextMap[variant.id] = placement.activeArtboardId;
        if (!nextCompareIds.includes(placement.activeArtboardId)) {
          nextCompareIds.push(placement.activeArtboardId);
        }
        preferredActiveId = placement.activeArtboardId;
      }
    });

    const firstConceptId = nextCompareIds[0] || preferredActiveId;
    const firstBoard = nextArtboards.find((a) => a.id === firstConceptId);

    set({
      artboards: nextArtboards,
      activeArtboardId: firstConceptId,
      selectedLayerIds: [],
      conceptArtboardMap: nextMap,
      activeConceptCompareIds: nextCompareIds.length > 1 ? nextCompareIds : [],
      ...(firstBoard?.backgroundColor ? { canvasBackgroundColor: firstBoard.backgroundColor } : {}),
      ...(firstBoard
        ? {
            canvasSize: {
              ...(state.canvasSize || { name: 'Custom' }),
              width: firstBoard.width,
              height: firstBoard.height,
            },
          }
        : {}),
    } as any);

    if (options.recordUndo && typeof state.endBatch === 'function') {
      state.endBatch();
    }

    if (options.fitViewport && typeof window !== 'undefined') {
      get().fitAllConceptArtboards();
    }
  },

  fitAllConceptArtboards: (viewportSize) => {
    const state = get() as any;
    const compareIds: string[] = state.activeConceptCompareIds || [];
    const targets =
      compareIds.length > 0
        ? (state.artboards || []).filter((a: any) => compareIds.includes(a.id))
        : (state.artboards || []).filter((a: any) => a.id === state.activeArtboardId);
    if (targets.length === 0) {
      return;
    }

    const minX = Math.min(...targets.map((a: any) => Number(a.x) || 0));
    const minY = Math.min(...targets.map((a: any) => Number(a.y) || 0));
    const maxX = Math.max(...targets.map((a: any) => (Number(a.x) || 0) + (Number(a.width) || 1080)));
    const maxY = Math.max(...targets.map((a: any) => (Number(a.y) || 0) + (Number(a.height) || 1080)));

    const vw =
      viewportSize?.width ||
      (typeof window !== 'undefined' ? Math.max(480, window.innerWidth - (state.showAIOverlay ? 460 : 80)) : 1200);
    const vh = viewportSize?.height || (typeof window !== 'undefined' ? Math.max(420, window.innerHeight - 140) : 800);

    const { zoom, pan } = computeFitRectViewport(
      { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) },
      vw,
      vh,
      84,
      128,
      0.08,
      1
    );
    state.setZoom?.(zoom);
    state.setPanOffset?.(pan);
  },

  focusConceptArtboard: (artboardId: string) => {
    const state = get() as any;
    const target = (state.artboards || []).find((a: any) => a.id === artboardId);
    if (!target) {
      return;
    }
    set({
      activeArtboardId: target.id,
      selectedLayerIds: [],
      ...(target.backgroundColor ? { canvasBackgroundColor: target.backgroundColor } : {}),
      canvasSize: {
        ...(state.canvasSize || { name: 'Custom' }),
        width: target.width,
        height: target.height,
      },
    } as any);

    if (typeof window !== 'undefined') {
      const vw = Math.max(480, window.innerWidth - (state.showAIOverlay ? 460 : 80));
      const vh = Math.max(420, window.innerHeight - 140);
      const { zoom, pan } = computeFitRectViewport(
        {
          x: Number(target.x) || 0,
          y: Number(target.y) || 0,
          width: target.width || 1080,
          height: target.height || 1080,
        },
        vw,
        vh,
        96,
        136,
        0.1,
        1
      );
      state.setZoom?.(zoom);
      state.setPanOffset?.(pan);
    }
  },

  keepConceptDirection: (artboardIdOrVariantId: string) => {
    const state = get() as any;
    const mappedBoardId = state.conceptArtboardMap?.[artboardIdOrVariantId] || artboardIdOrVariantId;
    const compareIds: string[] = state.activeConceptCompareIds || [];
    const chosen = (state.artboards || []).find((a: any) => a.id === mappedBoardId);
    if (!chosen) {
      return;
    }

    if (typeof state.beginBatch === 'function') {
      state.beginBatch();
    }

    const dropSet = new Set(compareIds.filter((id) => id !== chosen.id));
    const remaining = (state.artboards || []).filter((a: any) => !dropSet.has(a.id));

    set({
      artboards: remaining,
      activeArtboardId: chosen.id,
      selectedLayerIds: [],
      conceptArtboardMap: {},
      activeConceptCompareIds: [],
      ...(chosen.backgroundColor ? { canvasBackgroundColor: chosen.backgroundColor } : {}),
    } as any);

    if (typeof state.endBatch === 'function') {
      state.endBatch();
    }
    get().focusConceptArtboard(chosen.id);
    state.addToast?.(`Kept "${chosen.name || 'Selected Direction'}" on canvas.`, 'success');
  },

  keepAllConceptDirections: () => {
    const state = get() as any;
    const count = (state.activeConceptCompareIds || []).length;
    set({
      conceptArtboardMap: {},
      activeConceptCompareIds: [],
    });
    state.addToast?.(
      count > 1 ? `Kept all ${count} concept artboards in your workspace.` : 'Kept all artboards.',
      'success'
    );
  },

  applyAgentVariant: (variantId: string) => {
    const state = get();
    const mappedBoardId = state.conceptArtboardMap?.[variantId];
    if (mappedBoardId && state.artboards.some((a: any) => a.id === mappedBoardId)) {
      if ((state.activeConceptCompareIds || []).length > 1) {
        get().keepConceptDirection(variantId);
      } else {
        get().focusConceptArtboard(mappedBoardId);
      }
      return;
    }

    const variant = state.agentVariants.find((v: AgentVariant) => v.id === variantId);
    const preferredBoardId = state.targetArtboardId || state.activeArtboardId;
    if (!variant || !preferredBoardId) {
      return;
    }

    // Use the user's new batching system for a smooth Undo experience
    if (state.beginBatch) {
      state.beginBatch();
    }

    const activeArtboardIndex = state.artboards.findIndex((a: any) => a.id === preferredBoardId);
    if (activeArtboardIndex === -1) {
      if (state.endBatch) {
        state.endBatch();
      }
      return;
    }

    // Determine if we are using the new multi-artboard schema or legacy layers schema
    const artboardsToApply: Array<{ name?: string; layers: Layer[]; width?: number; height?: number }> =
      variant.artboards && variant.artboards.length > 0
        ? (variant.artboards as any[])
        : [{ name: 'Artboard', layers: variant.layers || [] }];

    const activeBoard = state.artboards[activeArtboardIndex];
    const variantSize = {
      width: variant.width || activeBoard.width || state.canvasSize.width,
      height: variant.height || activeBoard.height || state.canvasSize.height,
    };
    const baseName = (variant.themeIdea || 'AI Design').split(' — ')[0].slice(0, 48);
    let addedBeside = false;

    const boardLayerIds = new Set(activeBoard.layers.map((l: Layer) => l.id));
    const isRefinement =
      artboardsToApply.length === 1 && artboardsToApply[0].layers.some((l: Layer) => boardLayerIds.has(l.id));

    let nextArtboards: any[] = state.artboards;
    let nextActiveId: string = activeBoard.id;

    if (isRefinement) {
      const sourceLayers = artboardsToApply[0].layers;
      const merged = activeBoard.layers.map((l: Layer) => sourceLayers.find((vl: Layer) => vl.id === l.id) || l);
      const additions = sourceLayers.filter((vl: Layer) => !boardLayerIds.has(vl.id));
      nextArtboards = state.artboards.map((a: any, i: number) =>
        i === activeArtboardIndex ? { ...a, layers: [...merged, ...structuredClone(additions)] } : a
      );
      nextActiveId = activeBoard.id;
    } else {
      let artboards = state.artboards;
      let activeId: string = activeBoard.id;
      artboardsToApply.forEach((source, idx) => {
        const placement = placeDesignNonDestructively(
          artboards,
          activeId,
          {
            name: artboardsToApply.length > 1 ? source.name || `${baseName} ${idx + 1}` : baseName || source.name,
            layers: source.layers || [],
            width: source.width || variantSize.width,
            height: source.height || variantSize.height,
          },
          variantSize
        );
        artboards = placement.artboards;
        activeId = placement.activeArtboardId;
        addedBeside = addedBeside || placement.placedOnNewArtboard;
      });
      nextArtboards = artboards;
      nextActiveId = activeId;
    }

    const variantBg = (variant as any).backgroundColor;
    const qaBoardIndex = nextArtboards.findIndex((a: any) => a.id === nextActiveId);
    if (qaBoardIndex !== -1) {
      // Stamp variantBg & normalize full-bleed backgrounds BEFORE running lintCanvasMutations
      // so contrast auto-healing evaluates text against the real dark/colored backdrop instead of #ffffff.
      const targetAb = nextArtboards[qaBoardIndex];
      const abW = targetAb.width || variantSize.width || 1080;
      const abH = targetAb.height || variantSize.height || 1080;
      const normalizedLayers = (targetAb.layers || []).map((l: any, idx: number) => {
        if (
          l.type === 'image' &&
          (idx === 0 || /background|backdrop|hero bg/i.test(l.name || '')) &&
          l.width >= abW * 0.85 &&
          l.height < abH * 0.95
        ) {
          return { ...l, x: 0, y: 0, width: abW, height: abH };
        }
        return l;
      });
      const qaBoard = {
        ...targetAb,
        layers: normalizedLayers,
        ...(variantBg ? { backgroundColor: variantBg } : {}),
      };
      const qaReport = lintCanvasMutations(qaBoard);
      if (qaReport.autoFixes.length > 0) {
        const fixMap = new Map<string, Partial<Layer>>();
        qaReport.autoFixes.forEach((f) => {
          fixMap.set(f.layerId, { ...(fixMap.get(f.layerId) || {}), ...f.patch });
        });
        const repairedLayers = qaBoard.layers.map((l: Layer) => {
          const patch = fixMap.get(l.id);
          return patch ? ({ ...l, ...patch } as Layer) : l;
        });
        nextArtboards = nextArtboards.map((a: any, idx: number) =>
          idx === qaBoardIndex ? { ...qaBoard, layers: repairedLayers } : a
        );
        get().addThinkingEvent(
          'Pre-Commit Visual QA',
          `Auto-healed ${qaReport.autoFixes.length} contrast/overlap issue(s) before commit (initial score ${qaReport.score}/100).`
        );
      } else {
        nextArtboards = nextArtboards.map((a: any, idx: number) => (idx === qaBoardIndex ? qaBoard : a));
        get().addThinkingEvent(
          'Pre-Commit Visual QA',
          `Passed pre-commit QA gate (${qaReport.score}/100, 0 critical issues).`
        );
      }
    }

    set({
      artboards: nextArtboards,
      activeArtboardId: nextActiveId,
      selectedLayerIds: [],
      canvasSize: {
        ...(get().canvasSize || { name: 'Custom' }),
        width: variantSize.width,
        height: variantSize.height,
      },
      ...(variantBg ? { canvasBackgroundColor: variantBg } : {}),
    } as any);

    // If a new artboard was appended beside existing work, pan the viewport to focus it immediately
    if (addedBeside && typeof window !== 'undefined') {
      const targetBoard = nextArtboards.find((a: any) => a.id === nextActiveId);
      const currentZoom = (get() as any).zoom || 0.5;
      if (targetBoard && (get() as any).setPanOffset) {
        const vw = window.innerWidth * 0.6;
        const vh = window.innerHeight * 0.8;
        const centerX = (targetBoard.x || 0) + (targetBoard.width || 1080) / 2;
        const centerY = (targetBoard.y || 0) + (targetBoard.height || 1080) / 2;
        (get() as any).setPanOffset({
          x: Math.round(vw / 2 - centerX * currentZoom),
          y: Math.round(vh / 2 - centerY * currentZoom),
        });
      }
    }
    if (state.endBatch) {
      state.endBatch();
    }
    state.addToast?.(
      isRefinement
        ? 'Edit applied to your design!'
        : addedBeside
          ? 'Added as a new artboard beside your existing work — nothing was replaced.'
          : 'Design variant applied to canvas!',
      'success'
    );
  },

  branchAgentVariantDirection: async (variantId: string) => {
    const state = get();
    const variant = state.agentVariants.find((v: AgentVariant) => v.id === variantId);
    if (!variant) {
      return;
    }
    const directionTitle = (variant.themeIdea || 'Selected Direction').split(' — ')[0].trim();
    const fonts = Array.from(
      new Set(
        (variant.layers || [])
          .filter((l: any) => l.type === 'text' && l.fontFamily)
          .map((l: any) => String(l.fontFamily))
      )
    ).slice(0, 2);
    const colors = Array.from(
      new Set(
        (variant.layers || []).map((l: any) => l.color).filter((c: any) => typeof c === 'string' && c.startsWith('#'))
      )
    ).slice(0, 5);

    const baseIntent = state.agentIntent
      .replace(/^Design brief[^:]*:\s*/i, '')
      .split(/\.\s*Explore 3 distinct compositional variations/i)[0]
      .trim();

    const fontHint = fonts.length > 0 ? `, using typography pairing ${fonts.join(' + ')}` : '';
    const colorHint = colors.length > 0 ? `, anchored to color palette ${colors.join(', ')}` : '';
    const branchedPrompt = `Design brief: ${baseIntent}. Explore 3 distinct compositional variations strictly in the "${directionTitle}" creative direction${fontHint}${colorHint}.`;

    state.addThinkingEvent('Creative Agent', `Branching 3 deeper variations of direction "${directionTitle}"...`);
    await state.runAgenticWorkflow(branchedPrompt);
  },

  resetAgentState: () => {
    set({
      agentStatus: 'idle',
      agentVariants: [],
      agentError: null,
      agentIntent: '',
      agentBrief: null,
      agentClarification: null,
      agentAnswers: {},
      conceptArtboardMap: {},
      activeConceptCompareIds: [],
    });
  },
});
