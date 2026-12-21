import { useStore } from '../store/useStore';
import { log } from '../utils/log';
import {
  callBackendGeminiAPI,
  callBackendGeminiAPIStream,
  extractPartialJsonResponseField,
  extractStreamingActionHints,
} from './geminiService';
import { SpatialPin } from './spatialContextEngine';
import { generateLayerId } from '../utils/layers/layerUtils';
import { lintArtboardDesign, lintCanvasMutations } from './canvasDesignLinter';
import { formatBrandKitPromptDigest } from './brandGuardrailsEngine';
import { formatTasteMemoryDirective } from './copyBrandIntelligenceEngine';
import { safeParseJSON } from '../utils/errorHandling';
import { getAIErrorMessage } from '../utils/errorMessages';
import { runStudioAgentTurn } from './studioAgentRuntime';
import { SchemaType } from '@google/generative-ai';
import type { ChatQuickReply } from '../types';
import type {
  CopilotAgentRunOptions,
  CopilotStreamCallbacks,
  CopilotTurnResult,
  AgenticAction,
} from './copilot/copilotTypes';
import { tryExecuteDirectCommand } from './copilot/directCommandExecutor';

export type { CopilotStreamCallbacks, CopilotTurnResult, AgenticAction };

export class AgenticCopilot {
  /**
   * Captures the current application state (selected layers, canvas size, and optional spatial pin)
   * and serializes it into a compact Markdown summary for the LLM context.
   */
  public buildContextSnapshot(spatialPin?: SpatialPin | null): string {
    const state = useStore.getState();
    const activeArtboard = state.artboards.find((a) => a.id === state.activeArtboardId);

    if (!activeArtboard) {
      return 'No active artboard.';
    }

    let snapshot = `CANVAS CONTEXT:\n`;
    snapshot += `- Artboard: ${activeArtboard.width}x${activeArtboard.height}\n`;

    const selectedIds = new Set(state.selectedLayerIds || []);
    snapshot += `- Artboard Layers (${activeArtboard.layers.length}):\n`;

    activeArtboard.layers.forEach((layer) => {
      const selTag = selectedIds.has(layer.id) ? ' [SELECTED]' : '';
      snapshot += `  - [${layer.id}]${selTag} Type: ${layer.type}, Name: "${layer.name || layer.type}", Bounds: (x:${Math.round(layer.x)}, y:${Math.round(layer.y)}, w:${Math.round(layer.width)}, h:${Math.round(layer.height)})\n`;
      if (layer.type === 'text') {
        snapshot += `    Text: "${(layer as any).text}", Font: ${(layer as any).fontFamily}, Size: ${(layer as any).fontSize}px, Color: ${(layer as any).color}\n`;
      } else if ((layer as any).fill !== undefined || (layer as any).color !== undefined) {
        snapshot += `    Color: ${(layer as any).fill || (layer as any).color}\n`;
      }
    });

    const briefMem = (state as any).creativeBriefMemory;
    if (briefMem) {
      snapshot += `\nCREATIVE BRIEF MEMORY (AUTO-INJECTED):\n`;
      if (briefMem.objective) {
        snapshot += `- Objective: ${briefMem.objective}\n`;
      }
      if (briefMem.brand?.name) {
        snapshot += `- Brand: ${briefMem.brand.name}\n`;
      }
      if (briefMem.audience) {
        snapshot += `- Audience: ${briefMem.audience}\n`;
      }
      if (briefMem.creative_direction) {
        snapshot += `- Approved Direction: ${briefMem.creative_direction}\n`;
      }
      if (Array.isArray(briefMem.palette) && briefMem.palette.length > 0) {
        snapshot += `- Palette: ${briefMem.palette.join(', ')}\n`;
      }
      if (Array.isArray(briefMem.negative_constraints) && briefMem.negative_constraints.length > 0) {
        snapshot += `- NEVER USE / REJECTED: ${briefMem.negative_constraints.join(', ')}\n`;
      }
    }

    const lockedProduct = (state as any).lockedProductReference;
    if (lockedProduct) {
      snapshot += `\nLOCKED PRODUCT / SUBJECT REFERENCE:\n`;
      snapshot += `- Pinned Asset: "${lockedProduct.name}"\n`;
      snapshot += `- Aspect Ratio Lock: ${lockedProduct.aspectRatio ? lockedProduct.aspectRatio.toFixed(3) : 'preserved'}\n`;
      snapshot += `- Packaging Integrity: ${lockedProduct.preservePackagingLabels !== false ? 'MUST preserve exact product geometry, cutout silhouette, and packaging labels without stretching, flipping, or substituting.' : 'preserve subject'}\n`;
    }

    if (spatialPin) {
      snapshot += `\nACTIVE SPATIAL PIN CONTEXT:\n`;
      snapshot += `- Pin Coordinates: (x: ${spatialPin.x}px, y: ${spatialPin.y}px)\n`;
      snapshot += `- Zone: ${spatialPin.zoneSummary}\n`;
      if (spatialPin.targetLayerId) {
        const target = activeArtboard.layers.find((l) => l.id === spatialPin.targetLayerId);
        if (target) {
          snapshot += `- Target Layer directly under pin: [${target.id}] "${target.name || target.type}" (${target.type})\n`;
          snapshot += `  Bounds: (x: ${target.x}, y: ${target.y}, w: ${target.width}, h: ${target.height})\n`;
          if (target.type === 'text') {
            snapshot += `  Text Content: "${(target as any).text}", Font: ${(target as any).fontFamily}, Size: ${(target as any).fontSize}px\n`;
          } else if ((target as any).fill || (target as any).color) {
            snapshot += `  Color/Fill: ${(target as any).fill || (target as any).color}\n`;
          }
        }
      } else {
        snapshot += `- Target: Empty Canvas space. User wants surgical creation/positioning at (${spatialPin.x}, ${spatialPin.y})!\n`;
      }
      if (spatialPin.nearbyLayerIds?.length) {
        snapshot += `- Nearby Layers: ${spatialPin.nearbyLayerIds.join(', ')}\n`;
      }
      snapshot += `CRITICAL INSTRUCTION: When creating or modifying elements, anchor them at or near (${spatialPin.x}, ${spatialPin.y})!\n`;
    }

    return snapshot;
  }

  /**
   * Processes a natural language command from the user, feeding it the current AST and spatial context.
   * Returns a string response for backwards compatibility.
   */
  public async processCommand(userPrompt: string, spatialPin?: SpatialPin | null): Promise<string> {
    const res = await this.processCommandDetailed(userPrompt, spatialPin);
    return res.response;
  }

  /**
   * Processes a natural language command and returns structured feedback:
   * whether the canvas changed, whether clarification is needed, and optional 1-click quick replies.
   */
  public async processCommandDetailed(
    userPrompt: string,
    spatialPin?: SpatialPin | null,
    streamCallbacks?: CopilotStreamCallbacks,
    agentRunOptions?: CopilotAgentRunOptions
  ): Promise<CopilotTurnResult> {
    // Approved Plan Mode runs go straight to the autonomous ReAct agent
    if (agentRunOptions?.approvedPlan) {
      try {
        return await runStudioAgentTurn(userPrompt, {
          spatialPin,
          callbacks: streamCallbacks,
          ...agentRunOptions,
        });
      } catch (planErr: any) {
        if (planErr?.name === 'UserAbortError') {
          return { response: 'Cancelled.', didMutate: false, needsClarification: false };
        }
        throw planErr;
      }
    }
    streamCallbacks?.onStatus?.('Reading active canvas layers...');
    const context = this.buildContextSnapshot(spatialPin);

    const briefMem = (useStore.getState() as any).creativeBriefMemory;
    const rejectedItems = Array.from(
      new Set([
        ...(Array.isArray(briefMem?.rejected_decisions) ? briefMem.rejected_decisions : []),
        ...(Array.isArray(briefMem?.negative_constraints) ? briefMem.negative_constraints : []),
        ...(Array.isArray(briefMem?.user_rejected) ? briefMem.user_rejected : []),
      ])
    );
    const briefMemorySection = briefMem
      ? `
LIVING PROJECT BRIEF MEMORY (Persistently tracked across turns â€” ALWAYS respect these constraints):
- Objective: ${briefMem.objective || 'Not specified'}
- Target Audience: ${briefMem.audience || 'Not specified'}
- Approved Creative Direction: ${briefMem.creative_direction || 'None locked yet'}
- Brand / Project Palette: ${Array.isArray(briefMem.palette) && briefMem.palette.length > 0 ? briefMem.palette.join(', ') : 'None locked'}
- Approved Decisions: ${Array.isArray(briefMem.user_approved) && briefMem.user_approved.length > 0 ? briefMem.user_approved.join(' | ') : 'None'}
- Rejected Constraints (DO NOT RE-INTRODUCE): ${rejectedItems.length > 0 ? rejectedItems.join(' | ') : 'None'}
`
      : '';

    const curState = useStore.getState();
    const activeKit =
      curState.activeBrandKitId && curState.useBrandInPrompts !== false
        ? (curState.brandKits || []).find((b: any) => b.id === curState.activeBrandKitId) || null
        : null;
    const brandGuardrailsSection = activeKit ? `\n${formatBrandKitPromptDigest(activeKit)}\n` : '';
    const tasteDirective = formatTasteMemoryDirective();
    const tasteMemorySection = tasteDirective ? `\n${tasteDirective}\n` : '';

    const systemPrompt = `You are the Kreathief Agentic Copilot. You have full control over the user's design canvas.
You can read the current canvas state below and dispatch JSON function calls to modify it.

${context}
${briefMemorySection}${brandGuardrailsSection}${tasteMemorySection}

You must respond with a strict JSON object starting with a concise conversational "response" string FIRST (so it streams immediately to the user), followed by the "actions" array.
IMPORTANT: If the user's request is ambiguous (e.g. multiple layers could match and none is selected, or a key value like color/text/subject is missing), DO NOT GUESS. Instead, put one short specific question in "response", return "actions": [], set "needsClarification": true, and provide 2-4 helpful "quickReplies" options ({ "label": string, "prompt": string }) the user can click to answer.
Supported action types:
- UPDATE_LAYER: payload { id: string, updates: Record<string, any> } (use "color" for text, "fill" and "color" for shapes, "fontSize" for text size, "x"/"y"/"width"/"height")
- DELETE_LAYER: payload { id?: string } (removes a layer completely)
- REMOVE_BG: payload { id: string } (removes background of an image layer)
- CUTOUT_OBJECT: payload { id: string, prompt: string } (matches an object inside an image layer and cuts it out)
- UPSCALE_IMAGE: payload { id: string }
- VECTORIZE_LAYER: payload { id: string }
- DECOMPOSE_IMAGE: payload { id?: string, numLayers?: number } (splits a flat raster image into 2-8 editable RGBA layers via Qwen-Image-Layered)
- MAGIC_ERASE_OBJECT: payload { id?: string, prompt: string } (erases an unwanted object from an image and inpaints the background)
- OUTPAINT_IMAGE: payload { id?: string, targetAspectRatio?: "16:9" | "9:16" | "4:5" | "1:1" | "auto", prompt?: string } (expands an image beyond its borders)
- REMIX_IMAGE: payload { id?: string, prompt: string } (edits/remixes an image layer with an AI prompt, e.g. changing outfit, color, or lighting)
- RECOMPOSE_CAMPAIGN_PACK: payload {} (generates synced 1:1 Feed, 9:16 Story, and 16:9 Web Banner artboards)
- APPLY_BRAND_KIT: payload {} (applies the active Brand Kit colors and fonts across the canvas)
- SET_BACKGROUND: payload { color: string } (changes artboard background color)
- ADD_TEXT: payload { text: string, x?: number, y?: number, fontSize?: number, fontFamily?: string, color?: string, fontWeight?: string }
- ADD_SHAPE: payload { shapeType: "rectangle" | "circle" | "star", x?: number, y?: number, width?: number, height?: number, fill?: string, cornerRadius?: number }
- ALIGN_LAYERS: payload { alignment: "left" | "center" | "right" | "top" | "middle" | "bottom" }
- GROUP_SELECTED: payload {}
- UNGROUP_SELECTED: payload {}
- DUPLICATE_ARTBOARD: payload {}

IMPORTANT FOR COPYWRITING & TRANSLATION: If the user asks to translate all text on the canvas (e.g. "translate this flyer to Yoruba/French/Spanish") or rewrite/shorten the copy (e.g. "make the copy punchier and more urgent", "shorten body copy for mobile"), emit an UPDATE_LAYER action for each text layer with its rewritten/translated "text" value in updates!

Format (ALWAYS put "response" first for instant streaming):
{
  "response": "I have updated the background to red.",
  "actions": [
    { "action": "UPDATE_LAYER", "payload": { "id": "layer_123", "updates": { "fill": "#FF0000" } } }
  ],
  "needsClarification": false,
  "quickReplies": []
}
`;

    // Support multi-select checkbox combinations ("make it bold and center on canvas")
    if (/\s+and\s+/i.test(userPrompt)) {
      const parts = userPrompt
        .split(/\s+and\s+/i)
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 1) {
        const results = parts.map((p) => tryExecuteDirectCommand(p, spatialPin));
        if (results.every((r) => r && r.didMutate)) {
          return { response: results.map((r) => r!.response).join(' '), didMutate: true, needsClarification: false };
        }
      }
    }

    // Fast deterministic execution for direct natural-language edits and targeted clarification
    const directStart = Date.now();
    const directResult = tryExecuteDirectCommand(userPrompt, spatialPin);
    if (directResult) {
      if ((directResult as any).pendingPromise) {
        await (directResult as any).pendingPromise;
      }
      if (directResult.didMutate && !directResult.toolSteps) {
        const step = {
          id: `direct_${Date.now().toString(36)}`,
          toolName: 'direct_canvas_command',
          label: 'Instant studio edit',
          status: 'success' as const,
          summary: directResult.response,
          durationMs: Math.max(1, Date.now() - directStart),
          timestamp: directStart,
        };
        streamCallbacks?.onToolStep?.(step);
        return { ...directResult, toolSteps: [step] };
      }
      return directResult;
    }

    // Autonomous Multi-Step ReAct Studio Agent (native OpenRouter tool-calling loop)
    try {
      log.info('[AgenticCopilot] Launching autonomous ReAct studio turn', { userPrompt, spatialPin });
      const reactResult = await runStudioAgentTurn(userPrompt, {
        spatialPin,
        callbacks: streamCallbacks,
        ...(agentRunOptions || {}),
      });
      if (
        reactResult &&
        (reactResult.didMutate ||
          reactResult.needsClarification ||
          reactResult.awaitingPlanApproval ||
          reactResult.response)
      ) {
        return reactResult;
      }
    } catch (reactErr: any) {
      if (reactErr?.name === 'UserAbortError') {
        return {
          response: 'Cancelled.',
          didMutate: false,
          needsClarification: false,
        };
      }
      log.warn('[AgenticCopilot] ReAct tool loop failed, falling back to single-shot JSON plan', reactErr);
    }

    try {
      log.info('[AgenticCopilot] Thinking with spatial context...', { userPrompt, spatialPin });
      streamCallbacks?.onStatus?.('Streaming plan from Kreathief AI...');

      const history = (useStore.getState().conversationHistory || []).slice(-6);
      const contents = [
        ...history
          .filter((m) => m.content && m.content.trim() !== userPrompt.trim())
          .map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
        { role: 'user', parts: [{ text: userPrompt }] },
      ];

      const requestPayload = {
        systemInstruction: systemPrompt,
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: SchemaType.OBJECT,
            properties: {
              actions: {
                type: SchemaType.ARRAY,
                items: {
                  type: SchemaType.OBJECT,
                  properties: {
                    action: { type: SchemaType.STRING },
                    payload: { type: SchemaType.OBJECT },
                  },
                  required: ['action', 'payload'],
                },
              },
              response: { type: SchemaType.STRING },
              needsClarification: { type: SchemaType.BOOLEAN },
              quickReplies: {
                type: SchemaType.ARRAY,
                items: {
                  type: SchemaType.OBJECT,
                  properties: {
                    label: { type: SchemaType.STRING },
                    prompt: { type: SchemaType.STRING },
                  },
                  required: ['label', 'prompt'],
                },
              },
            },
            required: ['actions', 'response'],
          },
        },
      };

      let lastHintCount = 0;
      const result = streamCallbacks
        ? await callBackendGeminiAPIStream(requestPayload, {
            onStatus: streamCallbacks.onStatus,
            onToken: (_delta, accumulated) => {
              const hints = extractStreamingActionHints(accumulated);
              if (hints.length > lastHintCount) {
                lastHintCount = hints.length;
                const latest = hints[hints.length - 1];
                streamCallbacks.onStatus?.(`Planning ${latest.toLowerCase().replace(/_/g, ' ')}...`);
              }
              const partial = extractPartialJsonResponseField(accumulated);
              if (partial && partial.length > 0) {
                streamCallbacks.onPartialResponse?.(partial);
              }
            },
          })
        : await callBackendGeminiAPI(requestPayload);

      const text =
        typeof result === 'string'
          ? result
          : (result?.text ?? result?.candidates?.[0]?.content?.parts?.[0]?.text ?? '');
      // Passed 'null' fallback string to safeParseJSON instead of '{}' to prevent silent failures on empty LLM output and ensure error catching logic executes.
      const parsed = safeParseJSON<any>(text || 'null', null);
      if (!parsed) {
        throw new Error('Failed to parse agentic copilot actions JSON');
      }

      const actions = Array.isArray(parsed.actions) ? parsed.actions : [];
      if (actions.length > 0) {
        streamCallbacks?.onStatus?.(`Applying ${actions.length} canvas update(s)...`);
        await this.executeActions(actions, spatialPin);
      }

      return {
        response: parsed.response || (actions.length > 0 ? 'Done.' : 'Could you clarify what you want me to change?'),
        didMutate: actions.length > 0,
        needsClarification: Boolean(parsed.needsClarification) && actions.length === 0,
        quickReplies: Array.isArray(parsed.quickReplies) ? parsed.quickReplies.slice(0, 4) : undefined,
      };
    } catch (e: any) {
      log.error('[AgenticCopilot] Failed to process command', e);
      const errMsg = getAIErrorMessage(e);
      return {
        response: errMsg,
        didMutate: false,
        needsClarification: false,
        error: errMsg,
      };
    }
  }

  /**
   * Routes the LLM's requested actions to the actual Zustand state.
   */
  public async executeActions(actions: AgenticAction[], spatialPin?: SpatialPin | null) {
    const state = useStore.getState();
    const activeArtboard = state.artboards.find((a) => a.id === state.activeArtboardId);
    const mutatedLayerIds: string[] = [];

    for (const act of actions) {
      log.info(`[AgenticCopilot] Executing action: ${act.action}`, act.payload);

      switch (act.action) {
        case 'UPDATE_LAYER': {
          const targetId = act.payload?.id || spatialPin?.targetLayerId;
          if (targetId && act.payload?.updates) {
            state.updateLayer(targetId, act.payload.updates);
            mutatedLayerIds.push(targetId);
          }
          break;
        }

        case 'ADD_TEXT': {
          const text = act.payload?.text || 'New Text';
          const fontSize = act.payload?.fontSize || 36;
          const width = act.payload?.width || Math.max(140, Math.round(text.length * (fontSize * 0.6)));
          const height = act.payload?.height || Math.round(fontSize * 1.3);
          const x =
            act.payload?.x !== undefined ? act.payload.x : spatialPin ? Math.round(spatialPin.x - width / 2) : 100;
          const y =
            act.payload?.y !== undefined ? act.payload.y : spatialPin ? Math.round(spatialPin.y - height / 2) : 100;

          const newLayer = {
            id: generateLayerId('text'),
            type: 'text' as const,
            name: act.payload?.name || text.slice(0, 24),
            x: Math.max(0, x),
            y: Math.max(0, y),
            width,
            height,
            text,
            fontSize,
            fontFamily: act.payload?.fontFamily || 'Inter',
            color: act.payload?.color || act.payload?.fill || '#0f172a',
            fontWeight: act.payload?.fontWeight || 'bold',
            textAlign: act.payload?.textAlign || 'center',
            opacity: 1,
            rotation: 0,
            locked: false,
            visible: true,
          };
          state.addLayer(newLayer as any);
          mutatedLayerIds.push(newLayer.id);
          break;
        }

        case 'ADD_SHAPE': {
          const rawShapeType = String(act.payload?.shapeType || 'rectangle').toLowerCase();
          const normalizedType =
            rawShapeType === 'circle' || rawShapeType === 'ellipse'
              ? 'circle'
              : rawShapeType === 'star'
                ? 'star'
                : rawShapeType === 'triangle'
                  ? 'triangle'
                  : 'rectangle';
          const width = act.payload?.width || 200;
          const height = act.payload?.height || (normalizedType === 'circle' || normalizedType === 'star' ? 200 : 80);
          const x =
            act.payload?.x !== undefined ? act.payload.x : spatialPin ? Math.round(spatialPin.x - width / 2) : 100;
          const y =
            act.payload?.y !== undefined ? act.payload.y : spatialPin ? Math.round(spatialPin.y - height / 2) : 100;
          const shapeColor = act.payload?.color || act.payload?.fill || '#27272a';

          const newShape = {
            id: generateLayerId(normalizedType),
            type: normalizedType,
            name:
              act.payload?.name ||
              (normalizedType === 'circle'
                ? 'Circle'
                : normalizedType === 'star'
                  ? 'Star'
                  : normalizedType === 'triangle'
                    ? 'Triangle'
                    : 'Card Container'),
            x: Math.max(0, x),
            y: Math.max(0, y),
            width,
            height,
            shapeType: normalizedType,
            fill: shapeColor,
            color: shapeColor,
            cornerRadius: act.payload?.cornerRadius ?? (normalizedType === 'circle' ? 9999 : 16),
            opacity: act.payload?.opacity ?? 1,
            rotation: 0,
            locked: false,
            visible: true,
            stroke: act.payload?.stroke,
            strokeWidth: act.payload?.strokeWidth,
            shadows: act.payload?.shadow ? [{ color: 'rgba(0,0,0,0.15)', blur: 16, x: 0, y: 8 }] : [],
          };
          state.addLayer(newShape as any);
          mutatedLayerIds.push(newShape.id);
          break;
        }

        case 'APPLY_LINT_FIX': {
          if (activeArtboard) {
            const targetId = act.payload?.layerId || spatialPin?.targetLayerId;
            const lintReport = lintArtboardDesign(activeArtboard);
            const targetIssues = lintReport.issues.filter(
              (iss) => iss.autoFix && (!targetId || iss.layerId === targetId)
            );
            targetIssues.forEach((iss) => {
              if (iss.autoFix) {
                const patch =
                  (iss.autoFix as any).patch ||
                  (typeof (iss.autoFix as any).apply === 'function' ? (iss.autoFix as any).apply() : {});
                state.updateLayer(iss.layerId, patch);
              }
            });
          }
          break;
        }

        case 'GENERATE_LAYER_AWARE_DESIGN' as any: {
          const prompt = act.payload?.prompt;
          if (prompt && typeof (state as any).generateLayerAwareDesign === 'function') {
            (state as any).generateLayerAwareDesign(prompt);
          }
          break;
        }

        case 'ALIGN_LAYERS': {
          if (act.payload?.alignment && typeof state.alignLayers === 'function') {
            state.alignLayers(act.payload.alignment);
          }
          break;
        }

        case 'DELETE_LAYER': {
          const idToDelete = act.payload?.id || spatialPin?.targetLayerId;
          if (idToDelete) {
            state.deleteLayer(idToDelete);
          } else {
            state.deleteSelected();
          }
          break;
        }

        case 'GROUP_SELECTED': {
          state.groupSelected();
          break;
        }

        case 'UNGROUP_SELECTED': {
          (state as any).ungroupSelected?.();
          break;
        }

        case 'REMOVE_BG': {
          const id = act.payload?.id || spatialPin?.targetLayerId || state.selectedLayerIds?.[0];
          if (id) {
            await Promise.resolve(state.onRmBg(id));
          }
          break;
        }

        case 'CUTOUT_OBJECT': {
          const id = act.payload?.id || spatialPin?.targetLayerId || state.selectedLayerIds?.[0];
          const prompt = act.payload?.prompt;
          if (id && prompt) {
            await Promise.resolve((state as any).cutoutObject?.(id, prompt));
          }
          break;
        }

        case 'DECOMPOSE_IMAGE': {
          const id =
            act.payload?.id ||
            spatialPin?.targetLayerId ||
            state.selectedLayerIds?.[0] ||
            activeArtboard?.layers.find((l) => l.type === 'image')?.id;
          const numLayers = act.payload?.numLayers || 4;
          if (id) {
            await Promise.resolve((state as any).decomposeImageLayer?.(id, numLayers));
          }
          break;
        }

        case 'MAGIC_ERASE_OBJECT': {
          const id =
            act.payload?.id ||
            spatialPin?.targetLayerId ||
            state.selectedLayerIds?.[0] ||
            activeArtboard?.layers.find((l) => l.type === 'image')?.id;
          const targetDesc = act.payload?.prompt || act.payload?.object || 'unwanted object';
          if (id) {
            await Promise.resolve(
              (state as any).onRemix?.(
                id,
                `Cleanly erase and remove ${targetDesc} and seamlessly inpaint the background behind it while keeping all other areas untouched.`
              )
            );
          }
          break;
        }

        case 'DUPLICATE_ARTBOARD': {
          if (activeArtboard) {
            const copyId = generateLayerId('artboard');
            const copyLayers = (activeArtboard.layers || []).map((l) => ({
              ...l,
              id: generateLayerId(l.type || 'layer'),
            }));
            useStore.setState({
              artboards: [
                ...state.artboards,
                {
                  ...activeArtboard,
                  id: copyId,
                  name: `${activeArtboard.name || 'Artboard'} Copy`,
                  x: (activeArtboard.x || 0) + (activeArtboard.width || 1080) + 100,
                  layers: copyLayers,
                },
              ] as any,
              activeArtboardId: copyId,
            });
          }
          break;
        }

        case 'UPSCALE_IMAGE': {
          const id = act.payload?.id || spatialPin?.targetLayerId || state.selectedLayerIds?.[0];
          if (id) {
            state.onUpscale(id);
          }
          break;
        }

        case 'OUTPAINT_IMAGE': {
          const id =
            act.payload?.id ||
            spatialPin?.targetLayerId ||
            state.selectedLayerIds?.[0] ||
            activeArtboard?.layers.find((l) => l.type === 'image')?.id;
          if (id) {
            (state as any).onMagicExpand?.(id, act.payload?.targetAspectRatio || 'auto', act.payload?.prompt);
          }
          break;
        }

        case 'VECTORIZE_LAYER': {
          const id = act.payload?.id || spatialPin?.targetLayerId || state.selectedLayerIds?.[0];
          if (id) {
            state.vectorizeLayer(id, { numberofcolors: 16, ltres: 0.3, qtres: 0.3 });
          }
          break;
        }

        case 'REMIX_IMAGE': {
          const id =
            act.payload?.id ||
            spatialPin?.targetLayerId ||
            state.selectedLayerIds?.[0] ||
            activeArtboard?.layers.find((l) => l.type === 'image')?.id;
          const prompt = act.payload?.prompt;
          if (id && prompt) {
            (state as any).onRemix?.(id, prompt);
          }
          break;
        }

        case 'RECOMPOSE_CAMPAIGN_PACK': {
          (state as any).recomposeCampaignPack?.();
          break;
        }

        case 'APPLY_BRAND_KIT': {
          const kits = (state as any).brandKits || [];
          const kit = kits.find((k: any) => k.id === (state as any).activeBrandKitId) || kits[0];
          if (kit) {
            if (kit.colors?.length) {
              (state as any).applyBrandColors?.(kit.colors, kit.id);
            }
            if (kit.fonts?.length) {
              (state as any).applyBrandFonts?.(kit.fonts[0], kit.fonts[1] || kit.fonts[0], kit.id);
            }
          }
          break;
        }

        case 'SET_BACKGROUND': {
          if (activeArtboard && act.payload?.color) {
            state.updateArtboard(activeArtboard.id, { backgroundColor: act.payload.color });
          }
          break;
        }
      }
    }

    // Closed-Loop Vision/Geometry QA Gate: validate & auto-heal mutated layers
    if (mutatedLayerIds.length > 0) {
      const latestState = useStore.getState();
      const updatedArtboard = latestState.artboards.find((a) => a.id === latestState.activeArtboardId);
      if (updatedArtboard) {
        const qaReport = lintCanvasMutations(updatedArtboard, mutatedLayerIds);
        if (qaReport.autoFixes.length > 0) {
          qaReport.autoFixes.forEach((fix) => {
            latestState.updateLayer(fix.layerId, fix.patch);
          });
          log.info('[AgenticCopilot] Closed-loop QA auto-healed mutated layers', {
            healedCount: qaReport.autoFixes.length,
            scoreBeforeFix: qaReport.score,
            latencyMs: qaReport.latencyMs,
          });
        }
      }
    }
  }
}

export const agenticCopilot = new AgenticCopilot();
