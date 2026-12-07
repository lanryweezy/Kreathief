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
import { safeParseJSON } from '../utils/errorHandling';
import { getAIErrorMessage } from '../utils/errorMessages';
import { runStudioAgentTurn } from './studioAgentRuntime';
import { SchemaType } from '@google/generative-ai';
import type { ChatQuickReply } from '../types';
import type { CopilotStreamCallbacks, CopilotTurnResult, AgenticAction } from './copilot/copilotTypes';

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
    streamCallbacks?: CopilotStreamCallbacks
  ): Promise<CopilotTurnResult> {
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
LIVING PROJECT BRIEF MEMORY (Persistently tracked across turns — ALWAYS respect these constraints):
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

    const systemPrompt = `You are the Kreathief Agentic Copilot. You have full control over the user's design canvas.
You can read the current canvas state below and dispatch JSON function calls to modify it.

${context}
${briefMemorySection}${brandGuardrailsSection}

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
        const results = parts.map((p) => this.tryExecuteDirectCommand(p, spatialPin));
        if (results.every((r) => r && r.didMutate)) {
          return this.ok(results.map((r) => r!.response).join(' '));
        }
      }
    }

    // Fast deterministic execution for direct natural-language edits and targeted clarification
    const directStart = Date.now();
    const directResult = this.tryExecuteDirectCommand(userPrompt, spatialPin);
    if (directResult) {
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
      });
      if (reactResult && (reactResult.didMutate || reactResult.needsClarification || reactResult.response)) {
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

  private ok(response: string, quickReplies?: ChatQuickReply[]): CopilotTurnResult {
    return { response, didMutate: true, needsClarification: false, quickReplies };
  }

  private ask(response: string, quickReplies?: ChatQuickReply[]): CopilotTurnResult {
    return { response, didMutate: false, needsClarification: true, quickReplies };
  }

  private askWhichLayer(
    actionVerb: string,
    originalPrompt: string,
    layers: any[],
    includeBackground = false
  ): CopilotTurnResult {
    if (layers.length === 0) {
      return this.ask('Your canvas is empty right now. Add a layer first or describe a design to generate.', [
        { label: 'Add Headline', prompt: 'add headline New Launch' },
        { label: 'Add Circle', prompt: 'add a gold circle' },
      ]);
    }
    const candidates = layers.slice(-4).reverse();
    const replies: ChatQuickReply[] = candidates.map((l) => ({
      label: `${(l.name || l.type).slice(0, 18)} (${l.type})`,
      prompt: `on layer:${l.id} ${originalPrompt}`,
    }));
    if (includeBackground) {
      replies.push({ label: 'Canvas Background', prompt: `on background ${originalPrompt}` });
    }
    return this.ask(`Which layer should I ${actionVerb}?`, replies);
  }

  /**
   * Executes clear, direct canvas instructions immediately (e.g. "make text bigger",
   * "change color to gold", "remove background", "cut out the shoe", "delete the circle")
   * or asks a targeted clarifying question when ambiguous.
   */
  private tryExecuteDirectCommand(userPrompt: string, spatialPin?: SpatialPin | null): CopilotTurnResult | null {
    let text = userPrompt.trim();
    const state = useStore.getState();
    const artboard = state.artboards.find((a) => a.id === state.activeArtboardId);
    if (!artboard) {
      return null;
    }

    const layers = artboard.layers || [];

    // Support 1-click disambiguation prefixes: "on layer:<id> <command>" or "on background <command>"
    const layerPrefix = text.match(/^on\s+layer:([^\s]+)\s+(.+)$/i);
    if (layerPrefix) {
      const matched = layers.find((l) => l.id === layerPrefix[1]);
      if (matched) {
        state.selectLayer(matched.id);
        text = layerPrefix[2].trim();
      }
    } else if (/^on\s+background\s+(.+)$/i.test(text)) {
      text = text.replace(/^on\s+background\s+/i, 'background ');
    }

    const lower = text.toLowerCase();
    const freshState = useStore.getState();
    const selectedLayers = layers.filter((l) => (freshState.selectedLayerIds || []).includes(l.id));
    const pinnedLayer = spatialPin?.targetLayerId ? layers.find((l) => l.id === spatialPin.targetLayerId) : undefined;
    const primaryTarget = pinnedLayer || selectedLayers[0] || (layers.length === 1 ? layers[0] : undefined);

    // 0-reject. Explicit rejection / negative constraint ("I reject the emerald green palette - never use green")
    if (/\b(?:reject|never\s+use|don'?t\s+use|do\s+not\s+use|avoid|ban|exclude)\b/i.test(lower)) {
      const constraintColors = [
        'emerald',
        'green',
        'blue',
        'red',
        'purple',
        'pink',
        'orange',
        'yellow',
        'neon',
        'gold',
        'amber',
        'black',
        'white',
      ].filter((c) => new RegExp(`\\b${c}\\b`, 'i').test(lower));
      const constraintText =
        constraintColors.length > 0
          ? constraintColors.join(', ')
          : text.replace(/^(?:i\s+)?reject\s+/i, '').slice(0, 80);

      const mem = (state as any).creativeBriefMemory;
      const updateMem = (state as any).updateCreativeBriefMemory;
      if (typeof updateMem === 'function') {
        const nextRejected = Array.from(new Set([...(mem?.rejected_decisions || []), text.slice(0, 120)]));
        const nextConstraints = Array.from(
          new Set([
            ...(mem?.negative_constraints || []),
            ...(constraintColors.length ? constraintColors : [constraintText]),
          ])
        );
        const filteredPalette = (mem?.palette || []).filter(
          (p: string) => !constraintColors.some((c) => p.toLowerCase().includes(c))
        );
        updateMem({
          rejected_decisions: nextRejected,
          negative_constraints: nextConstraints,
          palette: filteredPalette,
          revision_history: [
            ...(mem?.revision_history || []),
            { timestamp: Date.now(), field: 'rejected_decision', value: constraintText },
          ],
        });
      }

      // If canvas currently uses the rejected green/emerald color, revert to dark obsidian neutral
      let didRevertCanvas = false;
      const greenHexes = new Set(['#064e3b', '#059669', '#10b981', '#047857', '#16a34a']);
      if (constraintColors.some((c) => c === 'green' || c === 'emerald')) {
        if (greenHexes.has((artboard.backgroundColor || '').toLowerCase())) {
          state.updateArtboard(artboard.id, { backgroundColor: '#111317' });
          didRevertCanvas = true;
        }
        layers.forEach((l) => {
          const fill = String((l as any).fill || (l as any).color || '').toLowerCase();
          if (greenHexes.has(fill)) {
            state.updateLayer(
              l.id,
              (l.type === 'text' ? { color: '#faf7f0' } : { fill: '#1c1f26', color: '#1c1f26' }) as any
            );
            didRevertCanvas = true;
          }
        });
      }

      return {
        response: `Recorded rejection ("${constraintText}") in your project brief so Kreathief will avoid it going forward.${didRevertCanvas ? ' Reverted the active canvas away from that color.' : ''}`,
        didMutate: didRevertCanvas,
        needsClarification: false,
      };
    }

    // 0-multiformat. Generate matching social/campaign artboards ("matching Instagram Story 1080x1920 and square post 1080x1080")
    if (
      /\b(?:matching|create|generate|adapt|make)\b.*\b(?:story|1080\s*[x×]\s*1920|1080\s*[x×]\s*1080|square\s+post|portrait|social\s+formats?)\b/i.test(
        lower
      ) &&
      (/\b\d{3,4}\s*[x×]\s*\d{3,4}\b/i.test(lower) || /\bstory\b.*\bsquare\b|\bsquare\b.*\bstory\b/i.test(lower))
    ) {
      const targetSpecs: Array<{ name: string; width: number; height: number }> = [];
      if (/\b1080\s*[x×]\s*1920\b|\bstory\b/i.test(lower)) {
        targetSpecs.push({ name: 'Instagram Story (1080x1920)', width: 1080, height: 1920 });
      }
      if (/\b1080\s*[x×]\s*1080\b|\bsquare\b/i.test(lower)) {
        targetSpecs.push({ name: 'Square Post (1080x1080)', width: 1080, height: 1080 });
      }
      if (/\b1080\s*[x×]\s*1350\b|\b4:5\b/i.test(lower)) {
        targetSpecs.push({ name: 'IG Portrait (1080x1350)', width: 1080, height: 1350 });
      }
      if (targetSpecs.length > 0 && typeof (state as any).addArtboard === 'function') {
        const srcW = Math.max(1, artboard.width || 1080);
        const srcH = Math.max(1, artboard.height || 1080);
        targetSpecs.forEach((spec) => {
          const sx = spec.width / srcW;
          const sy = spec.height / srcH;
          const fontScale = Math.min(sx, sy);
          const clonedLayers = layers.map((l) => ({
            ...l,
            id: `${l.id}_${Math.random().toString(36).slice(2, 6)}`,
            x: Math.round((l.x || 0) * sx),
            y: Math.round((l.y || 0) * sy),
            width: Math.round((l.width || 100) * sx),
            height: Math.round((l.height || 50) * sy),
            ...(l.type === 'text'
              ? { fontSize: Math.max(12, Math.round(((l as any).fontSize || 24) * fontScale)) }
              : {}),
          }));
          (state as any).addArtboard(spec.name, spec.width, spec.height);
          const createdId = useStore.getState().activeArtboardId;
          if (createdId && typeof state.updateArtboard === 'function') {
            state.updateArtboard(createdId, {
              layers: clonedLayers,
              backgroundColor: artboard.backgroundColor,
            });
          }
        });
        useStore.setState({ activeArtboardId: artboard.id });
        return this.ok(
          `Generated ${targetSpecs.length} matching artboard(s): ${targetSpecs.map((s) => s.name).join(', ')}.`
        );
      }
    }

    // 0. Undo last change
    if (/^(?:undo|undo\s+that|revert\s+last)$/i.test(lower)) {
      state.undo();
      return this.ok('Reverted the last canvas change.');
    }

    // 0-redo. Redo undone change
    if (/^(?:redo|redo\s+that)$/i.test(lower)) {
      state.redo();
      return this.ok('Reapplied the undone canvas change.');
    }

    // 0-brief. Inspect active structured CreativeBriefMemory without mutating the canvas
    if (
      /^(?:show\s+(?:my\s+|the\s+)?brief|what\s+do\s+you\s+know\s+about\s+my\s+brief\??|active\s+brief|creative\s+brief)$/i.test(
        lower
      )
    ) {
      const mem = (state as any).creativeBriefMemory || (state as any).agentBrief?.memory;
      if (!mem) {
        return {
          response:
            'No active Creative Brief is stored yet. Describe what you want to create or upload a reference flyer and I will track your objective, brand, palette, and dimensions here.',
          didMutate: false,
          needsClarification: false,
        };
      }
      const lines = [
        `Objective: ${mem.objective || 'Not set'}`,
        ...(mem.brand?.name ? [`Brand: ${mem.brand.name} (${mem.brand.identity_source})`] : []),
        ...(mem.audience ? [`Audience: ${mem.audience}`] : []),
        ...(mem.creative_direction ? [`Direction: ${mem.creative_direction}`] : []),
        `Dimensions: ${mem.dimensions?.width || artboard.width}x${mem.dimensions?.height || artboard.height}`,
        ...(mem.palette?.length ? [`Palette: ${mem.palette.join(', ')}`] : []),
        ...(mem.deliverables?.length ? [`Deliverables: ${mem.deliverables.join(', ')}`] : []),
      ];
      return {
        response: `Active Creative Brief:\n${lines.join('\n')}`,
        didMutate: false,
        needsClarification: false,
      };
    }

    // 0a. Smart Reflow / Multi-Format Adaptation (e.g. "resize to 9:16", "adapt for whatsapp status")
    const reflowMatch = lower.match(
      /\b(?:resize|adapt|reflow|convert|switch)\b.*\b(9:16|whatsapp|story|vertical|4:5|portrait|1:1|square|16:9|landscape)\b/i
    );
    if (reflowMatch) {
      const token = reflowMatch[1].toLowerCase();
      const targetSize =
        token === '9:16' || token === 'whatsapp' || token === 'story' || token === 'vertical'
          ? { w: 1080, h: 1920, label: '9:16 Story / WhatsApp Status' }
          : token === '4:5' || token === 'portrait'
            ? { w: 1080, h: 1350, label: '4:5 Portrait Feed' }
            : token === '16:9' || token === 'landscape'
              ? { w: 1280, h: 720, label: '16:9 Landscape' }
              : { w: 1080, h: 1080, label: '1:1 Square' };

      const oldW = artboard.width || 1080;
      const oldH = artboard.height || 1080;
      state.updateArtboard(artboard.id, { width: targetSize.w, height: targetSize.h });

      const scaleX = targetSize.w / oldW;
      const scaleY = targetSize.h / oldH;
      layers.forEach((l) => {
        const lw = l.width || 200;
        const lh = l.height || 100;
        const isFullBleed = lw >= oldW * 0.9 && lh >= oldH * 0.9;
        if (isFullBleed) {
          state.updateLayer(l.id, { x: 0, y: 0, width: targetSize.w, height: targetSize.h });
          return;
        }
        const centerYRatio = ((l.y || 0) + lh / 2) / oldH;
        const nextX = Math.round((l.x || 0) * scaleX);
        let nextY = Math.round((l.y || 0) * scaleY);
        if (centerYRatio < 0.25) {
          nextY = Math.max(24, l.y || 24);
        } else if (centerYRatio > 0.72) {
          const bottomOffset = Math.max(24, oldH - ((l.y || 0) + lh));
          nextY = Math.max(0, targetSize.h - lh - bottomOffset);
        } else {
          nextY = Math.round(centerYRatio * targetSize.h - lh / 2);
        }
        state.updateLayer(l.id, { x: nextX, y: nextY });
      });

      return this.ok(
        `Reflowed canvas and ${layers.length} layers to ${targetSize.label} (${targetSize.w}x${targetSize.h}).`
      );
    }

    // 0b. Semantic Brand & Offer Overhaul (e.g. "rebrand to emerald and swap ₦180,000 to ₦500,000", "swap 180k to 500k")
    const swapMatch = text.match(/(?:swap|replace|change)\s+["']?(.+?)["']?\s+(?:to|with|for)\s+["']?(.+?)["']?$/i);
    const rebrandMatch = lower.match(
      /\b(?:rebrand|theme\s+colou?r|brand\s+colou?r)\s+(?:to\s+|in\s+)?(#[0-9a-f]{3,8}|[a-z]+)\b/i
    );
    if (
      rebrandMatch ||
      (swapMatch && !/\bcolou?r\b/i.test(lower) && !/\b(?:text|headline|title|copy)\s+to\b/i.test(lower))
    ) {
      const palette: Record<string, string> = {
        red: '#ef4444',
        blue: '#3b82f6',
        green: '#10b981',
        emerald: '#059669',
        yellow: '#eab308',
        gold: '#f59e0b',
        purple: '#8b5cf6',
        pink: '#ec4899',
        orange: '#f97316',
        black: '#000000',
        white: '#ffffff',
        cyan: '#06b6d4',
        teal: '#14b8a6',
        navy: '#1e3a8a',
      };
      const actionsTaken: string[] = [];

      if (rebrandMatch) {
        const raw = rebrandMatch[1].toLowerCase();
        const hex = raw.startsWith('#') ? raw : palette[raw];
        if (hex) {
          let updated = 0;
          layers.forEach((l) => {
            const isBg =
              (l.width || 0) >= (artboard.width || 1080) * 0.9 && (l.height || 0) >= (artboard.height || 1080) * 0.9;
            if (!isBg && (l.type === 'rectangle' || l.type === 'circle' || l.type === 'star')) {
              state.updateLayer(l.id, { color: hex, fill: hex } as any);
              updated++;
            }
          });
          if (updated === 0) {
            state.updateArtboard(artboard.id, { backgroundColor: hex });
          }
          actionsTaken.push(`rebranded ${updated > 0 ? `${updated} accent layer(s)` : 'canvas background'} to ${raw}`);
        }
      }

      if (swapMatch) {
        const fromText = swapMatch[1].trim();
        const toText = swapMatch[2].trim();
        let swapped = 0;
        layers.forEach((l) => {
          if (l.type === 'text' && typeof (l as any).text === 'string') {
            const cur = (l as any).text as string;
            if (cur.toLowerCase().includes(fromText.toLowerCase())) {
              const escaped = fromText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              state.updateLayer(l.id, { text: cur.replace(new RegExp(escaped, 'gi'), toText) });
              swapped++;
            }
          }
        });
        if (swapped > 0) {
          actionsTaken.push(`swapped "${fromText}" to "${toText}" across ${swapped} text layer(s)`);
        }
      }

      if (actionsTaken.length > 0) {
        return this.ok(`Done: ${actionsTaken.join(' and ')}.`);
      }
    }

    // 0b-2. Direct OCR-to-Canvas Reference Text, Subject Box & Palette Instantiation
    // (e.g. "clone reference text", "clone reference to canvas", "extract subject from reference")
    if (
      /\b(?:clone|extract|import|copy|apply)\b.*\b(?:reference|uploaded)\b.*\b(?:text|copy|layout|blocks?|subject|cutout|canvas|design)\b|^clone\s+reference(?:\s+text|\s+to\s+canvas)?$/i.test(
        lower
      )
    ) {
      const ref = (state as any).styleReference;
      if (!ref) {
        return this.ask('Attach a reference image first using the paperclip button, then ask me to clone it.');
      }
      const blocks = (ref.extracted?.textBlocks || []) as Array<{
        text: string;
        role?: string;
        x: number;
        y: number;
        width: number;
        height: number;
        color?: string;
        align?: 'left' | 'center' | 'right';
      }>;
      const subjectBox = ref.extracted?.subjectBox as
        | { label?: string; x: number; y: number; width: number; height: number }
        | undefined;
      const wantsOnlySubject =
        /\b(?:subject|cutout)\b/i.test(lower) && !/\b(?:text|copy|blocks?|canvas|design)\b/i.test(lower);
      if (blocks.length === 0 && !subjectBox) {
        return this.ask('No OCR text blocks or subject box were detected on the attached reference image yet.');
      }
      const abW = artboard.width || 1080;
      const abH = artboard.height || 1080;
      if (ref.extracted?.palette?.[0] && /^#[0-9a-f]{3,8}$/i.test(ref.extracted.palette[0])) {
        state.updateArtboard(artboard.id, { backgroundColor: ref.extracted.palette[0] });
      }
      let addedSubject = false;
      if (subjectBox && ref.image) {
        const sx = Math.round(Math.max(0, Math.min(0.95, subjectBox.x ?? 0.25)) * abW);
        const sy = Math.round(Math.max(0, Math.min(0.95, subjectBox.y ?? 0.2)) * abH);
        const sw = Math.max(160, Math.round(Math.max(0.15, Math.min(0.95, subjectBox.width ?? 0.5)) * abW));
        const sh = Math.max(160, Math.round(Math.max(0.15, Math.min(0.95, subjectBox.height ?? 0.6)) * abH));
        const subjectId = generateLayerId('image');
        state.addLayer({
          id: subjectId,
          type: 'image',
          name: subjectBox.label || 'Reference Subject Cutout',
          x: sx,
          y: sy,
          width: sw,
          height: sh,
          src: ref.image,
          naturalWidth: sw,
          naturalHeight: sh,
          flipX: false,
          flipY: false,
          opacity: 1,
          rotation: 0,
          locked: false,
          visible: true,
        } as any);
        if (wantsOnlySubject || /\b(?:cutout|remove\s+bg|matting)\b/i.test(lower)) {
          state.onRmBg?.(subjectId);
        }
        addedSubject = true;
      }
      if (!wantsOnlySubject) {
        blocks.forEach((b) => {
          const pxX = Math.round(Math.max(0, Math.min(0.95, b.x || 0.08)) * abW);
          const pxY = Math.round(Math.max(0, Math.min(0.95, b.y || 0.08)) * abH);
          const pxW = Math.max(120, Math.round(Math.max(0.1, Math.min(0.95, b.width || 0.7)) * abW));
          const pxH = Math.max(28, Math.round(Math.max(0.04, Math.min(0.5, b.height || 0.08)) * abH));
          const isHeadline = b.role === 'headline';
          const fontSize = Math.max(14, Math.min(140, Math.round(pxH * (isHeadline ? 0.72 : 0.55))));
          state.addLayer({
            id: generateLayerId('text'),
            type: 'text',
            name: (b.text || 'Reference Text').slice(0, 24),
            x: pxX,
            y: pxY,
            width: pxW,
            height: pxH,
            text: b.text,
            fontSize,
            fontFamily: isHeadline ? 'Montserrat' : 'Inter',
            color: b.color && /^#[0-9a-f]{3,8}$/i.test(b.color) ? b.color : '#ffffff',
            fontWeight: isHeadline ? '800' : '600',
            textAlign: b.align || 'left',
            opacity: 1,
            rotation: 0,
            locked: false,
            visible: true,
          } as any);
        });
      }
      return this.ok(
        `Cloned ${!wantsOnlySubject ? `${blocks.length} exact OCR text layer(s)` : ''}${!wantsOnlySubject && addedSubject ? ' and ' : ''}${addedSubject ? `hero subject cutout (${subjectBox?.label || 'subject'})` : ''} from "${ref.name || 'Visual Reference'}" onto the canvas.`
      );
    }
    // 0b-3. 1-Brief Multi-Format Campaign Pack ("campaign pack", "export all formats", "generate all formats")
    if (
      /\b(?:campaign\s+pack|all\s+formats|multi[-\s]?format\s+pack|recompose\s+campaign|generate\s+1:1\s+9:16)\b/i.test(
        lower
      )
    ) {
      (state as any).recomposeCampaignPack?.();
      return this.ok(
        'Generated a synced multi-format Campaign Pack (1:1 Feed Post, 9:16 Story / WhatsApp Status, and 16:9 Web Banner) across new artboards.'
      );
    }

    // 0b-3b. Carousel & Multi-Slide Continuity ("make this a 5-slide carousel", "create a 4-slide instagram carousel")
    const carouselMatch = lower.match(
      /\b(?:make|create|generate|build|turn\s+this\s+into)\b.*?\b(\d+)\s*[-\s]?slides?\b.*?\b(?:carousel|deck|series)\b|\b(\d+)\s*[-\s]?slides?\s+carousel\b/i
    );
    if (carouselMatch) {
      const totalSlides = Math.max(2, Math.min(10, parseInt(carouselMatch[1] || carouselMatch[2] || '5', 10)));
      const currentArtboards = useStore.getState().artboards;
      const baseAb = currentArtboards.find((a) => a.id === state.activeArtboardId) || currentArtboards[0];
      const lastAb = currentArtboards[currentArtboards.length - 1] || baseAb;
      let nextX = (lastAb.x || 0) + (lastAb.width || 1080) + 100;
      const newSlides = [];
      for (let s = 2; s <= totalSlides; s++) {
        const slideId = generateLayerId('artboard');
        const clonedLayers = (baseAb.layers || []).map((l: any) => {
          const copy = { ...l, id: generateLayerId(l.type || 'layer') };
          if (copy.type === 'text' && (copy.fontSize || 0) >= 36) {
            copy.text = `Slide ${s}: ${copy.text}`;
          }
          return copy;
        });
        newSlides.push({
          ...baseAb,
          id: slideId,
          name: `Slide ${s} of ${totalSlides}`,
          x: nextX,
          y: baseAb.y || 0,
          layers: clonedLayers,
        });
        nextX += (baseAb.width || 1080) + 100;
      }
      useStore.setState({
        artboards: [
          ...currentArtboards.map((a) => (a.id === baseAb.id ? { ...a, name: `Slide 1 of ${totalSlides}` } : a)),
          ...newSlides,
        ] as any,
      });
      return this.ok(
        `Created a ${totalSlides}-slide carousel with locked palette, typography hierarchy, and header/footer continuity across Slides 1-${totalSlides}.`
      );
    }

    // 0b-4. Persistent Brand Memory & Typography Harmonization ("use my brand", "save my brand as ...", "harmonize fonts")
    const saveBrandMatch = text.match(/^(?:save|remember|store|set)\s+(?:my\s+)?brand\s+(?:as\s+|:\s*)?(.+)$/i);
    if (saveBrandMatch) {
      const spec = saveBrandMatch[1].trim();
      const hexMatches = spec.match(/#[0-9a-f]{3,8}\b/gi) || [];
      const namedPalette: Record<string, string> = {
        emerald: '#059669',
        green: '#10b981',
        gold: '#f59e0b',
        yellow: '#eab308',
        navy: '#0a192f',
        blue: '#3b82f6',
        red: '#ef4444',
        orange: '#f97316',
        purple: '#8b5cf6',
        pink: '#ec4899',
        teal: '#14b8a6',
        black: '#090a0f',
        white: '#ffffff',
      };
      const namedColors = Object.keys(namedPalette)
        .filter((k) => new RegExp(`\\b${k}\\b`, 'i').test(spec))
        .map((k) => namedPalette[k]);
      const colors = [...new Set([...hexMatches, ...namedColors])];
      const finalColors = colors.length > 0 ? colors : ['#0a192f', '#059669', '#f59e0b', '#ffffff'];
      const namePart =
        spec
          .split(/,|#[0-9a-f]/i)[0]
          .trim()
          .slice(0, 28) || 'My Custom Brand';
      const kitId = `brand_user_${Date.now()}`;
      const newKit = {
        id: kitId,
        name: namePart,
        colors: finalColors,
        fonts: ['Montserrat', 'Inter'],
        logos: [],
      };
      (state as any).addBrandKit?.(newKit);
      (state as any).setActiveBrandKit?.(kitId);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('kreathief_saved_brand_kit', JSON.stringify(newKit));
        }
      } catch {}
      return this.ok(
        `Saved and activated Brand Kit "${newKit.name}" (${finalColors.join(', ')}). Type "use my brand" anytime to apply it.`
      );
    }

    if (/\b(?:use\s+my\s+brand|apply\s+(?:my\s+)?brand(?:\s+kit)?)\b/i.test(lower)) {
      let persistedKit: any = null;
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem('kreathief_saved_brand_kit');
          if (raw) {
            persistedKit = JSON.parse(raw);
          }
        }
      } catch {}
      const kits = ((state as any).brandKits || []) as Array<{
        id: string;
        name: string;
        colors: string[];
        fonts: string[];
      }>;
      const kit = kits.find((k) => k.id === (state as any).activeBrandKitId) || persistedKit || kits[0];
      if (!kit) {
        return this.ask(
          'No Brand Kit is configured yet. Add a Brand Kit or tell me your primary brand color (e.g. "rebrand to emerald").'
        );
      }
      if (kit.colors?.length) {
        (state as any).applyBrandColors?.(kit.colors, kit.id);
      }
      if (kit.fonts?.length) {
        (state as any).applyBrandFonts?.(kit.fonts[0], kit.fonts[1] || kit.fonts[0], kit.id);
      }
      return this.ok(
        `Applied Brand Kit "${kit.name}" (${kit.colors?.length || 0} colors, ${kit.fonts?.join(' / ') || 'default fonts'}) across the canvas.`
      );
    }

    if (/\b(?:harmonize|pair)\s+(?:the\s+)?(?:fonts?|typography)\b/i.test(lower)) {
      (state as any).harmonizeArtboardTypography?.();
      return this.ok('Harmonized heading, subheadline, and body font pairings across all text layers.');
    }

    // 0b-4b. Deterministic Offline Copy Tightening & Localization Fast-Path
    // ("shorten body copy", "make the copy punchier", "translate this flyer to Yoruba / French / Spanish")
    if (/\b(?:shorten|condense)\s+(?:the\s+)?(?:body\s+)?(?:copy|text)\b/i.test(lower)) {
      const textLayers = layers.filter((l) => l.type === 'text');
      if (textLayers.length === 0) {
        return this.ask('There are no text layers on the canvas to shorten.');
      }
      let shortened = 0;
      textLayers.forEach((l: any) => {
        const words = String(l.text || '')
          .trim()
          .split(/\s+/)
          .filter(Boolean);
        if (words.length > 4) {
          state.updateLayer(l.id, { text: words.slice(0, Math.max(3, Math.ceil(words.length * 0.65))).join(' ') });
          shortened++;
        }
      });
      if (shortened > 0) {
        return this.ok(`Shortened ${shortened} text layer(s) for mobile scannability.`);
      }
    }

    const translateMatch = lower.match(/\btranslate\b.*?\b(?:to|into)\s+(yoruba|french|spanish|pidgin|igbo|hausa)\b/i);
    if (translateMatch) {
      const lang = translateMatch[1].toLowerCase();
      const phraseDict: Record<string, Record<string, string>> = {
        yoruba: {
          'original title': 'Akole Pataki',
          'summer launch': 'Ifilole Ooru',
          'instant transfers': 'Ifiranse Kiakia',
          'zero fees forever': 'Ko Si Owoori Titilai',
          'apply now': 'Forukosile Bayii',
          'shop now': 'Ra Bayii',
        },
        french: {
          'original title': 'Titre Principal',
          'summer launch': 'Lancement Ete',
          'instant transfers': 'Transferts Instantanes',
          'zero fees forever': 'Zero Frais Toujours',
          'apply now': 'Postuler Maintenant',
          'shop now': 'Acheter Maintenant',
        },
        spanish: {
          'original title': 'Titulo Principal',
          'summer launch': 'Lanzamiento de Verano',
          'instant transfers': 'Transferencias Instantaneas',
          'zero fees forever': 'Cero Comisiones Siempre',
          'apply now': 'Aplicar Ahora',
          'shop now': 'Comprar Ahora',
        },
        pidgin: {
          'original title': 'Main Headline',
          'summer launch': 'Summer Drop Don Land',
          'instant transfers': 'Sharp Sharp Transfer',
          'zero fees forever': 'Zero Charges Forever',
          'apply now': 'Apply Sharp Sharp',
          'shop now': 'Buy Now Now',
        },
      };
      const dict = phraseDict[lang];
      const textLayers = layers.filter((l) => l.type === 'text');
      if (dict && textLayers.length > 0) {
        let translatedCount = 0;
        textLayers.forEach((l: any) => {
          const cur = String(l.text || '').trim();
          const mapped = dict[cur.toLowerCase()];
          if (mapped) {
            state.updateLayer(l.id, { text: mapped });
            translatedCount++;
          }
        });
        if (translatedCount > 0) {
          return this.ok(
            `Translated ${translatedCount} text layer(s) into ${lang.charAt(0).toUpperCase() + lang.slice(1)}.`
          );
        }
      }
    }

    // 0b-5. Conversational Image Editing, Layer Decomposition & Magic Erase Routing
    // Layer Decomposition via Qwen-Image-Layered ("decompose image into layers", "split image into 4 layers", "turn flat image into layers")
    const decomposeMatch = lower.match(
      /\b(?:decompose|unflatten|separate|split)\b.*?\b(?:image|photo|flyer|poster|design|into)\b.*?(?:(\d+)\s+)?\b(?:layers?|elements?)\b|^decompose\s+(?:this\s+)?image$/i
    );
    if (decomposeMatch) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (!imgLayer) {
        return this.ask('Select or add an image layer on the canvas first so I can decompose it into RGBA layers.');
      }
      const numLayers = Math.max(2, Math.min(8, parseInt(decomposeMatch[1] || '4', 10)));
      (state as any).decomposeImageLayer?.(imgLayer.id, numLayers);
      return this.ok(
        `Decomposing "${imgLayer.name || 'Image'}" into ${numLayers} standalone RGBA layers via Qwen-Image-Layered.`
      );
    }

    // Magic Erase / Object Removal inside an image ("erase the watermark", "remove the person in the background", "magic erase the logo")
    const magicEraseMatch =
      text.match(
        /^(?:magic\s+erase|erase|inpaint\s+out)\s+(?:the\s+)?(.+?)(?:\s+from\s+(?:the\s+)?(?:image|photo|background))?$/i
      ) ||
      text.match(/^(?:remove|clean\s+up)\s+(?:the\s+)?(.+?)\s+(?:in|from|on)\s+the\s+(?:background|image|photo)$/i);
    if (magicEraseMatch) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (!imgLayer) {
        return this.ask('Select or add an image layer on the canvas first so I can erase that object from it.');
      }
      const targetDesc = magicEraseMatch[1].trim();
      (state as any).onRemix?.(
        imgLayer.id,
        `Cleanly erase and remove ${targetDesc} and seamlessly inpaint the background behind it while preserving all other details.`
      );
      return this.ok(`Magic-erasing "${targetDesc}" from "${imgLayer.name || 'Image'}" and inpainting the background.`);
    }

    // Outpainting & Canvas Expansion ("outpaint image", "outpaint image to 16:9", "magic expand image to 9:16")
    if (/\b(?:outpaint|magic\s+expand)\b|\bexpand\s+(?:this\s+|the\s+)?(?:image|photo|background)\b/i.test(lower)) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (!imgLayer) {
        return this.ask('Select or add an image layer on the canvas first so I can outpaint and expand it.');
      }
      const targetRatio: '16:9' | '9:16' | '4:5' | '1:1' | 'auto' = /\b(?:16:9|banner|cinematic|landscape)\b/i.test(
        lower
      )
        ? '16:9'
        : /\b(?:9:16|story|whatsapp|vertical)\b/i.test(lower)
          ? '9:16'
          : /\b(?:4:5|portrait)\b/i.test(lower)
            ? '4:5'
            : /\b(?:1:1|square)\b/i.test(lower)
              ? '1:1'
              : 'auto';
      (state as any).onMagicExpand?.(imgLayer.id, targetRatio);
      return this.ok(
        `Outpainting and expanding "${imgLayer.name || 'Image'}"${targetRatio !== 'auto' ? ` to ${targetRatio}` : ' beyond its original boundaries'}.`
      );
    }

    // Conversational Image Editing Routing ("edit image: ...", "remix image to ...", "relight image ...")
    const imageEditMatch =
      text.match(
        /^(?:edit|remix|restyle|relight)\s+(?:the\s+)?(?:image|photo|subject|cutout|hero)\s*(?:to|with|:)?\s+(.+)$/i
      ) ||
      text.match(
        /^(?:add\s+dramatic\s+studio\s+rim\s+light|change\s+(?:her|his|the)\s+(?:jacket|shirt|outfit|sneaker|shoe|car|bottle|background\s+scene)\s+to\s+.+)$/i
      );
    if (imageEditMatch) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (!imgLayer) {
        return this.ask('Select or add an image layer on the canvas first so I can edit it.');
      }
      const editInstruction = (imageEditMatch[1] || text).trim();
      (state as any).onRemix?.(imgLayer.id, editInstruction);
      return this.ok(`Editing image layer "${imgLayer.name || 'Image'}" with instruction: "${editInstruction}".`);
    }

    // 0c. Missing-parameter clarification checks (ask the right question instead of guessing)
    if (/^(?:change|set|update)\s+(?:the\s+)?(?:canvas\s+)?(?:colou?r|background\s+colou?r)$/i.test(lower)) {
      const isBg = /\bbackground\b/i.test(lower);
      const prefix = isBg ? 'change background to' : 'change color to';
      return this.ask(`Which color should I apply${isBg ? ' to the canvas background' : ''}?`, [
        { label: 'Gold', prompt: `${prefix} gold` },
        { label: 'White', prompt: `${prefix} white` },
        { label: 'Black', prompt: `${prefix} black` },
        { label: 'Blue', prompt: `${prefix} blue` },
      ]);
    }

    if (/^cut\s*out$/i.test(lower)) {
      return this.ask('What object inside the image would you like me to cut out? (For example: "cut out the shoe")');
    }

    if (/^rotate(?:\s+it|\s+this)?$/i.test(lower)) {
      return this.ask('How many degrees should I rotate it?', [
        { label: '15 deg', prompt: 'rotate 15 degrees' },
        { label: '-15 deg', prompt: 'rotate -15 degrees' },
        { label: '90 deg', prompt: 'rotate 90 degrees' },
        { label: 'Straighten', prompt: 'straighten' },
      ]);
    }

    if (
      /^(?:style\s+it|improve\s+(?:it|this)|make\s+(?:it|this)\s+look\s+better|what\s+should\s+we\s+change\??)$/i.test(
        lower
      )
    ) {
      return {
        response: 'Pick one or more directions you want me to apply, or type your own:',
        didMutate: false,
        needsClarification: true,
        selectionMode: 'multi',
        quickReplies: [
          { label: 'Make text bold', prompt: 'make it bold' },
          { label: 'Gold accent', prompt: 'change color to gold' },
          { label: 'Center on canvas', prompt: 'center on canvas' },
          { label: 'Dark background', prompt: 'change background to black' },
        ],
      };
    }

    // 1. Cut out specific object inside an image
    const cutoutMatch = text.match(/cut\s*out\s+(?:the\s+)?(.+)/i);
    if (cutoutMatch) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (imgLayer) {
        (state as any).cutoutObject?.(imgLayer.id, cutoutMatch[1].trim());
        return this.ok(`Matching and cutting out "${cutoutMatch[1].trim()}" from ${imgLayer.name || 'the image'}.`);
      }
      return this.ask('I could not find an image layer on the canvas to cut out from.');
    }

    // 2. Remove background of an image
    if (/\bremove\s+(?:the\s+)?background\b/i.test(lower)) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (imgLayer) {
        state.onRmBg(imgLayer.id);
        return this.ok(`Removing the background from ${imgLayer.name || 'the image'}.`);
      }
      return this.ask('Add or select an image layer first so I can remove its background.');
    }

    // 2b. Upscale or vectorize image
    if (/\bupscale\b/i.test(lower)) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (imgLayer) {
        state.onUpscale(imgLayer.id);
        return this.ok(`Upscaling ${imgLayer.name || 'the image'}.`);
      }
      return this.ask('Add or select an image layer first so I can upscale it.');
    }
    if (/\bvectorize\b/i.test(lower)) {
      const imgLayer = primaryTarget?.type === 'image' ? primaryTarget : layers.find((l) => l.type === 'image');
      if (imgLayer) {
        state.vectorizeLayer(imgLayer.id, { numberofcolors: 16, ltres: 0.3, qtres: 0.3 });
        return this.ok(`Vectorizing ${imgLayer.name || 'the image'} into editable paths.`);
      }
      return this.ask('Add or select an image layer first so I can vectorize it.');
    }

    // 2c. Change text content (e.g. "change text to 'Summer Sale'", "set headline to New Drop")
    const textReplaceMatch = text.match(
      /(?:change|set|update|rewrite)\s+(?:the\s+)?(?:text|headline|title|copy)\s+to\s+["']?(.+?)["']?$/i
    );
    if (textReplaceMatch) {
      const textTarget =
        (primaryTarget?.type === 'text' ? primaryTarget : null) || layers.find((l) => l.type === 'text');
      if (textTarget) {
        const nextText = textReplaceMatch[1].trim();
        state.updateLayer(textTarget.id, { text: nextText });
        return this.ok(`Updated text to "${nextText}".`, [
          { label: 'Make bigger', prompt: 'make text bigger' },
          { label: 'Center', prompt: 'center on canvas' },
        ]);
      }
      return this.ask('There is no text layer on the canvas yet. Would you like me to add one?', [
        { label: 'Add text', prompt: `add text ${textReplaceMatch[1].trim()}` },
      ]);
    }

    // 2d-rel. Relational Alignment (e.g. "align the headline with the logo", "align the cta with the title")
    const relAlignMatch = lower.match(/\balign\s+(?:the\s+)?(.+?)\s+with\s+(?:the\s+)?(.+)$/i);
    if (relAlignMatch) {
      const subjectQ = relAlignMatch[1].trim();
      const anchorQ = relAlignMatch[2].trim();
      const findLayerByQuery = (q: string) =>
        layers.find(
          (l) =>
            (l.name || '').toLowerCase().includes(q) ||
            l.type.toLowerCase() === q ||
            (l.type === 'text' && ((l as any).text || '').toLowerCase().includes(q))
        );
      const subject = findLayerByQuery(subjectQ) || selectedLayers[0];
      const anchor = findLayerByQuery(anchorQ);
      if (subject && anchor && subject.id !== anchor.id) {
        state.updateLayer(subject.id, { x: anchor.x });
        return this.ok(
          `Aligned "${subject.name || subject.type}" with "${anchor.name || anchor.type}" (x: ${anchor.x}px).`
        );
      }
    }

    // 2d. Center or align layer on canvas
    if (/\b(center|align)\b/i.test(lower) && !/\bcolou?r\b/i.test(lower)) {
      const targets = selectedLayers.length > 0 ? selectedLayers : primaryTarget ? [primaryTarget] : [];
      if (targets.length === 0) {
        return this.askWhichLayer('align', text, layers);
      }
      const abW = artboard.width || 1080;
      const abH = artboard.height || 1080;
      if (/\bcenter\b/i.test(lower) && !/\b(left|right|top|bottom)\b/i.test(lower)) {
        const horizontalOnly = /\bhorizont/i.test(lower);
        const verticalOnly = /\bvertic/i.test(lower);
        targets.forEach((l) => {
          const updates: Record<string, number> = {};
          if (!verticalOnly) {
            updates.x = Math.round((abW - (l.width || 0)) / 2);
          }
          if (!horizontalOnly) {
            updates.y = Math.round((abH - (l.height || 0)) / 2);
          }
          state.updateLayer(l.id, updates);
        });
        return this.ok(
          `Centered ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`} on the canvas.`
        );
      }
      const alignDir = lower.match(/\b(left|right|top|bottom|middle)\b/i)?.[1]?.toLowerCase() as
        | 'left'
        | 'right'
        | 'top'
        | 'bottom'
        | 'middle'
        | undefined;
      if (alignDir) {
        targets.forEach((l) => {
          if (alignDir === 'left') {
            state.updateLayer(l.id, { x: 40 });
          } else if (alignDir === 'right') {
            state.updateLayer(l.id, { x: Math.max(0, abW - (l.width || 0) - 40) });
          } else if (alignDir === 'top') {
            state.updateLayer(l.id, { y: 40 });
          } else if (alignDir === 'bottom') {
            state.updateLayer(l.id, { y: Math.max(0, abH - (l.height || 0) - 40) });
          } else if (alignDir === 'middle') {
            state.updateLayer(l.id, { y: Math.round((abH - (l.height || 0)) / 2) });
          }
        });
        return this.ok(
          `Aligned ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`} to ${alignDir}.`
        );
      }
    }

    // 2e. Opacity / transparency
    const opacityMatch =
      lower.match(/\b(\d{1,3})\s*%?\s*(?:opacity|transparent|transparency)\b/i) ||
      lower.match(/\bopacity\s*(?:to)?\s*(0?\.\d+|1(?:\.0)?|\d{1,3}%?)\b/i);
    if (opacityMatch) {
      const raw = opacityMatch[1].replace('%', '');
      const num = parseFloat(raw);
      const opacity = num > 1 ? Math.min(1, Math.max(0.05, num / 100)) : Math.min(1, Math.max(0.05, num));
      const targets = selectedLayers.length > 0 ? selectedLayers : primaryTarget ? [primaryTarget] : [];
      if (targets.length === 0) {
        return this.askWhichLayer('adjust opacity on', text, layers);
      }
      if (!Number.isNaN(opacity)) {
        targets.forEach((l) => state.updateLayer(l.id, { opacity }));
        return this.ok(
          `Set opacity to ${Math.round(opacity * 100)}% on ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`}.`
        );
      }
    }

    // 2f. Typography styling (bold / italic / uppercase / font family / tracking / line height / styleType)
    const fontMatch = text.match(
      /(?:change|set|make|use)\s+(?:the\s+)?(?:(?:headline|title|subhead(?:line)?|body)\s+)?(?:font|typography)(?:\s+family)?\s+(?:to\s+)?(Inter|Montserrat|Space Grotesk|Playfair Display|Bebas Neue|Oswald|Syne|Anton|Plus Jakarta Sans|Clash Display|Lora|Cinzel|Outfit|Archivo Black|Roboto Mono|Cormorant Garamond)\b/i
    );
    if (fontMatch) {
      const fontName = fontMatch[1];
      const allTextLayers = layers.filter((l) => l.type === 'text');
      let textTargets = selectedLayers.filter((l) => l.type === 'text');
      if (textTargets.length === 0) {
        if (/\b(?:headline|title)\b/i.test(lower) && allTextLayers.length > 0) {
          const headlineLayer =
            allTextLayers.find((l) => /headline|title/i.test(l.name || '')) ||
            [...allTextLayers].sort((a: any, b: any) => (b.fontSize || 0) - (a.fontSize || 0))[0];
          textTargets = headlineLayer ? [headlineLayer] : [];
        } else {
          textTargets = allTextLayers;
        }
      }
      if (textTargets.length > 0) {
        textTargets.forEach((l) => state.updateLayer(l.id, { fontFamily: fontName }));
        return this.ok(`Changed font family to ${fontName} on ${textTargets.length} text layer(s).`);
      }
    }

    if (/\b(bold|semibold|italic|uppercase|lowercase|hollow|echo|3d\s+block|emboss|lift)\b/i.test(lower)) {
      const textTargets = (selectedLayers.length > 0 ? selectedLayers : layers).filter((l) => l.type === 'text');
      if (textTargets.length > 0) {
        const updates: Record<string, any> = {};
        if (/\bbold\b/i.test(lower)) {
          updates.fontWeight = '700';
        }
        if (/\bsemibold\b/i.test(lower)) {
          updates.fontWeight = '600';
        }
        if (/\bitalic\b/i.test(lower)) {
          updates.fontStyle = 'italic';
        }
        if (/\buppercase\b/i.test(lower)) {
          updates.textTransform = 'uppercase';
        }
        if (/\blowercase\b/i.test(lower)) {
          updates.textTransform = 'none';
        }
        if (/\bhollow\b/i.test(lower)) {
          updates.styleType = 'hollow';
        }
        if (/\b(?:echo|3d\s+block)\b/i.test(lower)) {
          updates.styleType = 'echo';
          updates.depth = 12;
        }
        if (/\bemboss\b/i.test(lower)) {
          updates.styleType = 'emboss';
        }
        if (/\blift\b/i.test(lower)) {
          updates.styleType = 'lift';
        }
        textTargets.forEach((l) => state.updateLayer(l.id, updates));
        return this.ok(
          `Updated typography style on ${textTargets.length === 1 ? textTargets[0].name || 'text layer' : `${textTargets.length} text layers`}.`
        );
      }
    }

    // 2f-2. Style controls: drop shadow, corner radius, border stroke ("add drop shadow", "round corners to 24px", "add gold border")
    if (/\b(?:add|apply)\s+(?:a\s+)?(?:drop\s+)?shadow\b|\bremove\s+(?:the\s+)?shadow\b/i.test(lower)) {
      const targets = selectedLayers.length > 0 ? selectedLayers : primaryTarget ? [primaryTarget] : [];
      if (targets.length === 0) {
        return this.askWhichLayer('update shadow on', text, layers);
      }
      const removeShadow = /\bremove\b/i.test(lower);
      targets.forEach((l) =>
        state.updateLayer(
          l.id,
          removeShadow
            ? ({ shadow: undefined, shadows: [] } as any)
            : ({
                shadow: { color: 'rgba(0,0,0,0.35)', blur: 24, offsetX: 0, offsetY: 10 },
                shadows: [{ color: 'rgba(0,0,0,0.35)', blur: 24, x: 0, y: 10 }],
              } as any)
        )
      );
      return this.ok(`${removeShadow ? 'Removed shadow from' : 'Added drop shadow to'} ${targets.length} layer(s).`);
    }

    const radiusMatch = lower.match(
      /\b(?:round\s+corners?|corner\s+radius|border\s+radius)\s*(?:to)?\s*(\d+)\s*(?:px)?\b/i
    );
    if (radiusMatch) {
      const radius = Math.max(0, Math.min(9999, parseInt(radiusMatch[1], 10)));
      const targets = (selectedLayers.length > 0 ? selectedLayers : primaryTarget ? [primaryTarget] : []).filter(
        (l) => l.type !== 'text'
      );
      if (targets.length === 0) {
        return this.askWhichLayer('round corners on', text, layers);
      }
      targets.forEach((l) => state.updateLayer(l.id, { cornerRadius: radius } as any));
      return this.ok(`Set corner radius to ${radius}px on ${targets.length} layer(s).`);
    }

    // 2g. Add text layer directly (e.g. "add text 'Summer Sale'", "add headline 50% OFF")
    const addTextMatch = text.match(
      /^add\s+(?:a\s+)?(?:text|headline|title|label|caption)(?:\s+(?:saying|with|:))?\s+["']?(.+?)["']?$/i
    );
    if (addTextMatch) {
      const content = addTextMatch[1].trim();
      const isHeadline = /\b(headline|title)\b/i.test(lower);
      const fontSize = isHeadline ? 56 : 32;
      const width = Math.max(180, Math.round(content.length * (fontSize * 0.6)));
      const height = Math.round(fontSize * 1.3);
      const x = spatialPin ? Math.round(spatialPin.x - width / 2) : Math.round(((artboard.width || 1080) - width) / 2);
      const y = spatialPin
        ? Math.round(spatialPin.y - height / 2)
        : Math.round(((artboard.height || 1080) - height) / 2);
      const layer = {
        id: generateLayerId('text'),
        type: 'text' as const,
        name: content.slice(0, 24),
        x: Math.max(0, x),
        y: Math.max(0, y),
        width,
        height,
        text: content,
        fontSize,
        fontFamily: 'Inter',
        color: '#0f172a',
        fontWeight: isHeadline ? '800' : '600',
        textAlign: 'center',
        opacity: 1,
        rotation: 0,
        locked: false,
        visible: true,
      };
      state.addLayer(layer as any);
      state.selectLayer(layer.id);
      return this.ok(`Added ${isHeadline ? 'headline' : 'text'} "${content}" to the canvas.`, [
        { label: 'Make bigger', prompt: 'make text bigger' },
        { label: 'Gold color', prompt: 'change color to gold' },
      ]);
    }

    // 2h. Add shape layer directly (e.g. "add a gold circle", "add rectangle", "add red star")
    const colorMap: Record<string, string> = {
      red: '#ef4444',
      blue: '#3b82f6',
      green: '#10b981',
      yellow: '#eab308',
      gold: '#f59e0b',
      purple: '#8b5cf6',
      pink: '#ec4899',
      orange: '#f97316',
      black: '#000000',
      white: '#ffffff',
      cyan: '#06b6d4',
      teal: '#14b8a6',
      navy: '#1e3a8a',
      gray: '#6b7280',
      grey: '#6b7280',
    };
    const addShapeMatch = lower.match(
      /^add\s+(?:a\s+|an\s+)?(?:(#[0-9a-f]{3,8}|[a-z]+)\s+)?(rectangle|rect|square|circle|star|box)\b/i
    );
    if (addShapeMatch) {
      const rawColor = addShapeMatch[1]?.toLowerCase();
      const shapeWord = addShapeMatch[2].toLowerCase();
      const fill = (rawColor && (rawColor.startsWith('#') ? rawColor : colorMap[rawColor])) || '#6366f1';
      const shapeType = shapeWord === 'circle' ? 'circle' : shapeWord === 'star' ? 'star' : 'rectangle';
      const width = shapeWord === 'square' || shapeType === 'circle' || shapeType === 'star' ? 220 : 320;
      const height = shapeWord === 'square' || shapeType === 'circle' || shapeType === 'star' ? 220 : 120;
      const x = spatialPin ? Math.round(spatialPin.x - width / 2) : Math.round(((artboard.width || 1080) - width) / 2);
      const y = spatialPin
        ? Math.round(spatialPin.y - height / 2)
        : Math.round(((artboard.height || 1080) - height) / 2);
      const shape = {
        id: generateLayerId(shapeType),
        type: shapeType as 'circle' | 'star' | 'rectangle',
        name: shapeType.charAt(0).toUpperCase() + shapeType.slice(1),
        x: Math.max(0, x),
        y: Math.max(0, y),
        width,
        height,
        shapeType,
        fill,
        color: fill,
        cornerRadius: shapeType === 'circle' ? 9999 : 16,
        opacity: 1,
        rotation: 0,
        locked: false,
        visible: true,
      };
      state.addLayer(shape as any);
      state.selectLayer(shape.id);
      return this.ok(`Added a ${rawColor && fill !== '#6366f1' ? `${rawColor} ` : ''}${shapeType} to the canvas.`, [
        { label: '50% opacity', prompt: '50% opacity' },
        { label: 'Duplicate', prompt: 'duplicate this' },
      ]);
    }

    // 2i-0. Document actions ("duplicate artboard", "duplicate page")
    if (/^(?:duplicate|clone|copy)\s+(?:this\s+|the\s+)?(?:artboard|page|canvas|slide)$/i.test(lower)) {
      const copyId = generateLayerId('artboard');
      const copyLayers = layers.map((l) => ({
        ...l,
        id: generateLayerId(l.type || 'layer'),
      }));
      useStore.setState({
        artboards: [
          ...state.artboards,
          {
            ...artboard,
            id: copyId,
            name: `${artboard.name || 'Artboard'} Copy`,
            x: (artboard.x || 0) + (artboard.width || 1080) + 100,
            layers: copyLayers,
          },
        ] as any,
        activeArtboardId: copyId,
      });
      return this.ok(`Duplicated artboard "${artboard.name || 'Artboard'}" with ${copyLayers.length} editable layers.`);
    }

    // 2i. Duplicate layer
    if (/\b(duplicate|make\s+a\s+copy|clone)\b/i.test(lower)) {
      const source = primaryTarget;
      if (!source) {
        return this.askWhichLayer('duplicate', text, layers);
      }
      const cloned = {
        ...source,
        id: generateLayerId(source.type || 'layer'),
        name: `${source.name || source.type} Copy`,
        x: (source.x || 0) + 28,
        y: (source.y || 0) + 28,
      };
      state.addLayer(cloned as any);
      state.selectLayer(cloned.id);
      return this.ok(`Duplicated "${source.name || source.type}".`);
    }

    // 2j. Move / nudge layer by direction & optional pixels (supports named target: "move the perfume bottle slightly to the right")
    const moveMatch =
      lower.match(
        /\b(?:move|nudge|shift)\s+(.+?)\s+(?:slightly\s+)?(?:to\s+the\s+)?(up|down|left|right)(?:\s+(?:by\s+)?(\d+)\s*(?:px)?)?\b/i
      ) ||
      lower.match(
        /\b(?:move|nudge|shift)\s+(?:it\s+|this\s+|the\s+layer\s+)?(?:slightly\s+)?(?:to\s+the\s+)?(up|down|left|right)(?:\s+(?:by\s+)?(\d+)\s*(?:px)?)?\b/i
      );
    if (moveMatch) {
      const hasSubject =
        moveMatch.length >= 4 &&
        /^(?:move|nudge|shift)\s+(?!(?:it|this|the\s+layer|up|down|left|right)\b)/i.test(lower);
      const subjectQuery = hasSubject ? moveMatch[1].replace(/^(?:the|a|an)\s+/i, '').trim() : '';
      const dir = (hasSubject ? moveMatch[2] : moveMatch[1]).toLowerCase();
      const rawPx = hasSubject ? moveMatch[3] : moveMatch[2];
      const px = parseInt(rawPx || (/\bslightly\b/i.test(lower) ? '24' : '40'), 10);

      let targets = selectedLayers.length > 0 ? selectedLayers : [];
      if (targets.length === 0 && subjectQuery) {
        const subjectTokens = subjectQuery.split(/\s+/).filter((t) => t.length > 2);
        const byName = layers.find(
          (l) =>
            !l.locked &&
            subjectTokens.some(
              (tok) => (l.name || '').toLowerCase().includes(tok) || l.type.toLowerCase().includes(tok)
            )
        );
        if (byName) {
          targets = [byName];
        } else if (/\b(?:bottle|product|photo|image|hero|subject|logo)\b/i.test(subjectQuery)) {
          const img = layers.find((l) => l.type === 'image' && !l.locked) || layers.find((l) => l.type === 'image');
          if (img) {
            if (img.locked) {
              state.updateLayer(img.id, { locked: false });
            }
            targets = [img];
          }
        }
      }
      if (targets.length === 0 && primaryTarget) {
        targets = [primaryTarget];
      }
      if (targets.length === 0) {
        return this.askWhichLayer(`move ${dir}`, text, layers);
      }
      targets.forEach((l) => {
        const dx = dir === 'left' ? -px : dir === 'right' ? px : 0;
        const dy = dir === 'up' ? -px : dir === 'down' ? px : 0;
        state.updateLayer(l.id, { x: (l.x || 0) + dx, y: (l.y || 0) + dy });
      });
      return this.ok(
        `Moved ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`} ${dir} by ${px}px.`
      );
    }

    // 2k. Rotate / straighten layer
    const rotateMatch = lower.match(/\brotate\s+(?:by\s+)?(-?\d+)\s*(?:deg|degrees)?\b/i);
    if (rotateMatch || /\b(straighten|reset\s+rotation)\b/i.test(lower)) {
      const targets = selectedLayers.length > 0 ? selectedLayers : primaryTarget ? [primaryTarget] : [];
      if (targets.length === 0) {
        return this.askWhichLayer('rotate', text, layers);
      }
      const angle = rotateMatch ? parseInt(rotateMatch[1], 10) : 0;
      targets.forEach((l) => state.updateLayer(l.id, { rotation: angle }));
      return this.ok(
        rotateMatch
          ? `Rotated ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`} to ${angle} deg.`
          : `Straightened ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`}.`
      );
    }

    // 2l. Visibility & lock
    if (/^(?:hide|show|lock|unlock)\b/i.test(lower)) {
      if (/\bshow\s+all\b/i.test(lower)) {
        layers.forEach((l) => state.updateLayer(l.id, { visible: true }));
        return this.ok('Made all layers visible.');
      }
      if (/\bunlock\s+all\b/i.test(lower)) {
        layers.forEach((l) => state.updateLayer(l.id, { locked: false }));
        return this.ok('Unlocked all layers.');
      }
      const targets = selectedLayers.length > 0 ? selectedLayers : primaryTarget ? [primaryTarget] : [];
      if (targets.length === 0) {
        return this.askWhichLayer(lower.split(/\s+/)[0], text, layers);
      }
      if (lower.startsWith('hide')) {
        targets.forEach((l) => state.updateLayer(l.id, { visible: false }));
        return this.ok(
          `Hid ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`}.`
        );
      }
      if (lower.startsWith('show')) {
        targets.forEach((l) => state.updateLayer(l.id, { visible: true }));
        return this.ok(
          `Showed ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`}.`
        );
      }
      if (lower.startsWith('lock')) {
        targets.forEach((l) => state.updateLayer(l.id, { locked: true }));
        return this.ok(
          `Locked ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`}.`
        );
      }
      if (lower.startsWith('unlock')) {
        targets.forEach((l) => state.updateLayer(l.id, { locked: false }));
        return this.ok(
          `Unlocked ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`}.`
        );
      }
    }

    // 2m-a0. Relational Z-Order (e.g. "send the title behind the portrait", "put the badge in front of the card")
    const relOrderMatch = lower.match(
      /\b(?:send|put|move|place|bring)\s+(?:the\s+)?(.+?)\s+(behind|under|below|in\s+front\s+of|above|over)\s+(?:the\s+)?(.+)$/i
    );
    if (relOrderMatch) {
      const subjectQ = relOrderMatch[1].trim();
      const relWord = relOrderMatch[2].toLowerCase();
      const anchorQ = relOrderMatch[3].trim();
      const findLayerByQuery = (q: string) =>
        layers.find(
          (l) =>
            (l.name || '').toLowerCase().includes(q) ||
            l.type.toLowerCase() === q ||
            (l.type === 'text' && ((l as any).text || '').toLowerCase().includes(q))
        );
      const subject = findLayerByQuery(subjectQ) || selectedLayers[0];
      const anchor = findLayerByQuery(anchorQ);
      if (subject && anchor && subject.id !== anchor.id) {
        const anchorIdx = layers.findIndex((l) => l.id === anchor.id);
        const goBehind = /behind|under|below/.test(relWord);
        const nextIndex = goBehind ? Math.max(0, anchorIdx) : Math.min(layers.length - 1, anchorIdx + 1);
        (state as any).reorderLayer?.(subject.id, nextIndex);
        return this.ok(
          `Moved "${subject.name || subject.type}" ${goBehind ? 'behind' : 'in front of'} "${anchor.name || anchor.type}".`
        );
      }
    }

    // 2m-a. Layer order (e.g. "bring to front", "send to back", "move it forward")
    const orderMatch = lower.match(
      /\b(bring\s+(?:it\s+|this\s+)?to\s+(?:the\s+)?front|send\s+(?:it\s+|this\s+)?to\s+(?:the\s+)?back|bring\s+(?:it\s+|this\s+)?forward|send\s+(?:it\s+|this\s+)?backward?s?|move\s+(?:it\s+|this\s+)?(?:forward|backward?s?))\b/i
    );
    if (orderMatch) {
      const target = selectedLayers[0] || primaryTarget;
      if (!target) {
        return this.askWhichLayer('reorder', text, layers);
      }
      const idx = layers.findIndex((l) => l.id === target.id);
      const phrase = orderMatch[1].toLowerCase();
      const toFront = /to\s+(?:the\s+)?front/.test(phrase);
      const toBack = /to\s+(?:the\s+)?back/.test(phrase);
      const forward = /forward/.test(phrase);
      const nextIndex = toFront
        ? layers.length - 1
        : toBack
          ? 0
          : forward
            ? Math.min(layers.length - 1, idx + 1)
            : Math.max(0, idx - 1);
      (state as any).reorderLayer?.(target.id, nextIndex);
      return this.ok(
        `Moved "${target.name || target.type}" ${toFront ? 'to the front' : toBack ? 'to the back' : forward ? 'forward' : 'backward'}.`
      );
    }

    // 2m-b. Distribute selected layers evenly (e.g. "space these evenly", "distribute horizontally")
    if (/\b(?:space|distribute|spread)\b.*\b(?:evenly|equally|out)\b|\b(?:distribute)\b/i.test(lower)) {
      if (selectedLayers.length < 3) {
        return this.ask('Select at least 3 layers on the canvas first, then ask me to space them evenly.');
      }
      const vertical = /\bvertical/i.test(lower);
      const sorted = [...selectedLayers].sort((a, b) => (vertical ? (a.y || 0) - (b.y || 0) : (a.x || 0) - (b.x || 0)));
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const startEdge = vertical ? first.y || 0 : first.x || 0;
      const endEdge = vertical ? (last.y || 0) + (last.height || 0) : (last.x || 0) + (last.width || 0);
      const totalSize = sorted.reduce((sum, l) => sum + (vertical ? l.height || 0 : l.width || 0), 0);
      const gap = (endEdge - startEdge - totalSize) / (sorted.length - 1);
      let cursor = startEdge;
      sorted.forEach((l) => {
        state.updateLayer(l.id, vertical ? { y: Math.round(cursor) } : { x: Math.round(cursor) });
        cursor += (vertical ? l.height || 0 : l.width || 0) + gap;
      });
      return this.ok(`Spaced ${sorted.length} layers evenly ${vertical ? 'vertically' : 'horizontally'}.`);
    }

    // 2m-c. Group selected or named layers (e.g. "group these", "group the badge and the price")
    if (/^(?:group|combine)\b/i.test(lower)) {
      const namedGroupMatch = lower.match(/^(?:group|combine)\s+(?:the\s+)?(.+?)\s+and\s+(?:the\s+)?(.+)$/i);
      if (namedGroupMatch) {
        const q1 = namedGroupMatch[1].trim();
        const q2 = namedGroupMatch[2].trim();
        const findLayer = (q: string) =>
          layers.find(
            (l) =>
              (l.name || '').toLowerCase().includes(q) ||
              l.type.toLowerCase() === q ||
              (l.type === 'text' && ((l as any).text || '').toLowerCase().includes(q))
          );
        const l1 = findLayer(q1);
        const l2 = findLayer(q2);
        if (l1 && l2 && l1.id !== l2.id) {
          useStore.setState({ selectedLayerIds: [l1.id, l2.id] });
          state.groupSelected();
          return this.ok(`Grouped "${l1.name || l1.type}" and "${l2.name || l2.type}".`);
        }
      }
      if (selectedLayers.length < 2) {
        return this.ask('Select at least 2 layers first, then ask me to group them.');
      }
      state.groupSelected();
      return this.ok(`Grouped ${selectedLayers.length} layers.`);
    }

    // 2m-d. Ungroup selected layers ("ungroup", "ungroup these")
    if (/^ungroup\b/i.test(lower)) {
      if (selectedLayers.length === 0) {
        return this.ask('Select a group or grouped layer first, then ask me to ungroup it.');
      }
      (state as any).ungroupSelected?.();
      return this.ok('Ungrouped the selected layers.');
    }

    // 2m. Select layer by name or type
    const selectMatch = lower.match(/^select\s+(?:the\s+)?(.+)$/i);
    if (selectMatch) {
      const q = selectMatch[1].trim();
      const match = layers.find((l) => (l.name || '').toLowerCase().includes(q) || l.type.toLowerCase() === q);
      if (match) {
        state.selectLayer(match.id);
        return this.ok(`Selected "${match.name || match.type}".`, [
          { label: 'Make bigger', prompt: 'make it bigger' },
          { label: 'Center', prompt: 'center on canvas' },
        ]);
      }
      return this.askWhichLayer('select', 'select', layers);
    }

    // 3. Make text / layer bigger or smaller
    if (/\b(bigger|larger|increase\s+size|scale\s+up|smaller|decrease\s+size|shrink)\b/i.test(lower)) {
      const grow = /\b(bigger|larger|increase|up)\b/i.test(lower);
      const factor = grow ? 1.25 : 0.8;
      const targets =
        selectedLayers.length > 0
          ? selectedLayers
          : /\b(text|title|headline|font)\b/i.test(lower)
            ? layers.filter((l) => l.type === 'text')
            : primaryTarget
              ? [primaryTarget]
              : [];

      if (targets.length === 0) {
        return this.askWhichLayer(`make ${grow ? 'bigger' : 'smaller'}`, text, layers);
      }

      targets.forEach((l) => {
        if (l.type === 'text') {
          const cur = (l as any).fontSize || 32;
          state.updateLayer(l.id, { fontSize: Math.max(8, Math.round(cur * factor)) });
        } else {
          state.updateLayer(l.id, {
            width: Math.max(16, Math.round((l.width || 100) * factor)),
            height: Math.max(16, Math.round((l.height || 100) * factor)),
          });
        }
      });
      return this.ok(
        `Made ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`} ${grow ? 'bigger' : 'smaller'}.`
      );
    }

    // 4a. Multi-color palette retheme ("Change the colour palette to deep emerald green, champagne gold, and warm ivory")
    if (/\b(?:change|set|update|switch|apply)\b.*\b(?:colou?r\s+palette|palette|theme)\b/i.test(lower)) {
      const paletteMap: Record<string, string> = {
        emerald: '#064e3b',
        green: '#059669',
        gold: '#d4af37',
        champagne: '#e6c98a',
        ivory: '#faf7f0',
        cream: '#f5f0e6',
        amber: '#d97706',
        obsidian: '#111317',
        black: '#0f172a',
        white: '#ffffff',
        navy: '#0f172a',
        burgundy: '#7f1d1d',
        bronze: '#b45309',
        crimson: '#dc2626',
        sand: '#e7dcc8',
      };
      const matchedNames = Object.keys(paletteMap).filter((k) => new RegExp(`\\b${k}\\b`, 'i').test(lower));
      const matchedHexes = text.match(/#[0-9a-f]{3,8}\b/gi) || [];
      const resolvedHexes = Array.from(new Set([...matchedHexes, ...matchedNames.map((n) => paletteMap[n])]));
      if (resolvedHexes.length > 0) {
        const bgHex = resolvedHexes[0];
        const accentHex = resolvedHexes[1] || bgHex;
        const textHex = resolvedHexes[2] || '#faf7f0';
        state.updateArtboard(artboard.id, { backgroundColor: bgHex });
        layers.forEach((l) => {
          if (l.type === 'text') {
            state.updateLayer(l.id, { color: textHex });
          } else if (l.type !== 'image') {
            const isFullBg =
              (l.width || 0) >= (artboard.width || 1080) * 0.85 && (l.height || 0) >= (artboard.height || 1080) * 0.85;
            const targetFill = isFullBg ? bgHex : accentHex;
            state.updateLayer(l.id, { fill: targetFill, color: targetFill } as any);
          }
        });
        const updateMem = (state as any).updateCreativeBriefMemory;
        if (typeof updateMem === 'function') {
          updateMem({ palette: resolvedHexes });
        }
        return this.ok(`Applied new palette (${resolvedHexes.join(', ')}) across artboard and layers.`);
      }
    }

    // 4. Change color to <named color or #hex>
    const colorMatch =
      lower.match(/(?:change|set|make)\s+.*?\bcolou?r\b(?:\s+to)?\s+(#[0-9a-f]{3,8}|[a-z]+)/i) ||
      lower.match(/\bcolou?r\s+to\s+(#[0-9a-f]{3,8}|[a-z]+)/i) ||
      lower.match(/(?:change|set|make)\s+(?:the\s+)?(?:canvas\s+)?background\s+(?:to\s+)?(#[0-9a-f]{3,8}|[a-z]+)/i);
    if (colorMatch) {
      const rawColor = colorMatch[1].toLowerCase();
      const hex = rawColor.startsWith('#') ? rawColor : colorMap[rawColor];
      if (hex) {
        if (/\bbackground\b/i.test(lower)) {
          state.updateArtboard(artboard.id, { backgroundColor: hex });
          return this.ok(`Changed the canvas background color to ${rawColor}.`);
        }
        const targets =
          selectedLayers.length > 0
            ? selectedLayers
            : /\b(text|title|headline|font)\b/i.test(lower)
              ? layers.filter((l) => l.type === 'text')
              : primaryTarget
                ? [primaryTarget]
                : [];
        if (targets.length === 0) {
          return this.askWhichLayer(`recolor to ${rawColor}`, text, layers, true);
        }
        targets.forEach((l) => {
          state.updateLayer(l.id, (l.type === 'text' ? { color: hex } : { fill: hex, color: hex }) as any);
        });
        return this.ok(
          `Updated color to ${rawColor} on ${targets.length === 1 ? targets[0].name || targets[0].type : `${targets.length} layers`}.`
        );
      }
    }

    // 5. Delete / remove a specific layer or selected layer
    if (/^(?:delete|remove)\b/i.test(lower) && !/\bbackground\b/i.test(lower)) {
      if (selectedLayers.length > 0) {
        selectedLayers.forEach((l) => state.deleteLayer(l.id));
        return this.ok(
          `Removed ${selectedLayers.length === 1 ? selectedLayers[0].name || selectedLayers[0].type : `${selectedLayers.length} selected layers`}.`
        );
      }
      const match = layers.find((l) => {
        const name = (l.name || '').toLowerCase();
        const type = l.type.toLowerCase();
        return (name && lower.includes(name)) || lower.includes(type);
      });
      if (match) {
        state.deleteLayer(match.id);
        return this.ok(`Removed "${match.name || match.type}" from the canvas.`);
      }
      return this.askWhichLayer('remove', text, layers);
    }

    return null;
  }
}

export const agenticCopilot = new AgenticCopilot();
