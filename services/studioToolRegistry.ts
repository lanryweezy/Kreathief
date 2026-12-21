import { z } from 'zod';
import { agentRegistry, type CapabilityContext, type CapabilityResult } from './agentRegistry';
import { useStore } from '../store/useStore';
import { generateLayerId } from '../utils/layers/layerUtils';
import { lintArtboardDesign } from './canvasDesignLinter';
import { auditArtboardAgainstBrandKit, enforceBrandKitGuardrails } from './brandGuardrailsEngine';
import { extractBrandDnaFromInput, formatBrandKitApplicationExplanation } from './copyBrandIntelligenceEngine';
import {
  autoReflowSiblingsAfterTextEdit,
  deconstructReferenceImageDna,
  expandHeroToCampaignPack,
  guardLockedProductMutations,
} from './canvasSurgeryEngine';
import { inspectVisualAsset } from './visualAssetInspector';
import { sampleBackdropLuminanceForTextBoxes } from '../utils/designSnapshot';
import {
  AspectRatio,
  NavTab,
  type Artboard,
  type ChatQuickReply,
  type Layer,
  type SemanticLayerRole,
  type SpatialPin,
} from '../types';
import type { ImageLayer, PrintEffectMode } from '../types';
import { log } from '../utils/log';
import { defaultGemPitchForFontSize } from '../utils/rhinestoneFilter';
import { buildCollageOverlaysForImage } from './collageFinishingEngine';
import { applyDocumentOperation, artboardToCreativeIR, projectIRToArtboard } from './creativeIrService';
import { findStudio3DAssetById, searchStudio3DAssets } from './cloudAssetsService';
import { remakeReferenceFlyerToEditableCanvas } from './aiDirector/remakeFlyerEngine';
import {
  harmonizeLayerWithScene,
  relightImageWithNB3,
  rotateObjectWithNB3,
  type RotateObjectAngleId,
} from './nb3StudioFxService';
import { computeGenerativeRecolorUpdates, generateRecolorPalette } from './generativeRecolorService';
import { createPatternFillConfig, generateSeamlessPattern, type PatternStyleId } from './seamlessPatternService';
import {
  buildEditableTextLayersFromRetype,
  eraseRasterTextWithNB3,
  identifyFontsAndTextInImage,
} from './aiRetypeService';
import { applyMasterSkillToArtboard, auditCanvasWithMasterSkill, MASTER_DESIGN_SKILLS } from './masterDesignSkills';
import { build2027TrendWorkflowPlan, TREND_WORKFLOWS_2027, type TrendWorkflow2027Id } from './trendWorkflows2027';
import { DITHER_DUOTONE_PRESETS } from '../utils/collageFx';
import {
  applyCampaignStyleAcrossArtboards,
  cloneLayerAcrossArtboards,
  computeSafeZoneAndOverlapRepairs,
  type CloneAnchorMode,
} from './agentSuperpowers';
import {
  collectTargetedLayerIds,
  contrastRatio,
  getRelativeLuminanceFromHex,
  selectToolsFromMetasForIntent,
  type OpenRouterFunctionTool,
  type StudioToolExecutionOutcome,
  type StudioToolMeta,
  type ToolSelectionContext,
} from './studioTools/toolIntentRouter';

export type { OpenRouterFunctionTool, StudioToolExecutionOutcome, ToolSelectionContext };

const STUDIO_TOOL_METAS: StudioToolMeta[] = [];

function getActiveArtboard(): Artboard | null {
  const state = useStore.getState();
  return state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0] || null;
}

function registerStudioTool<TInput>(config: {
  name: string;
  label: string;
  description: string;
  permissionLevel: 'safe' | 'destructive' | 'external_api' | 'cost_incurring';
  baseCostEstimate?: number;
  mutatesCanvas: boolean;
  inputSchema: z.ZodType<TInput>;
  parameters: Record<string, any>;
  run: (input: TInput, context: CapabilityContext) => Promise<StudioToolExecutionOutcome>;
}) {
  STUDIO_TOOL_METAS.push({
    name: config.name,
    label: config.label,
    description: config.description,
    mutatesCanvas: config.mutatesCanvas,
    parameters: config.parameters,
  });

  agentRegistry.register({
    name: config.name,
    version: '2.0.0',
    description: config.description,
    permissionLevel: config.permissionLevel,
    baseCostEstimate: config.baseCostEstimate ?? 0,
    inputSchema: config.inputSchema,
    outputSchema: z.any(),
    execute: async (
      input: TInput,
      context: CapabilityContext
    ): Promise<CapabilityResult<StudioToolExecutionOutcome>> => {
      try {
        const outcome = await config.run(input, context);
        return {
          success: outcome.success,
          data: outcome,
          error: outcome.error,
          costIncurred: config.baseCostEstimate ?? 0,
          timestamp: Date.now(),
        };
      } catch (err: any) {
        return {
          success: false,
          error: err?.message || `Tool ${config.name} failed`,
          costIncurred: 0,
          timestamp: Date.now(),
        };
      }
    },
  });
}

let isInitialized = false;

export function ensureStudioToolsRegistered(): void {
  if (isInitialized) {
    return;
  }
  isInitialized = true;

  // 1. inspect_canvas
  registerStudioTool({
    name: 'inspect_canvas',
    label: 'Inspecting canvas layers',
    description:
      'Reads the current project artboards, every layer on the active artboard (ID, name, type, position, size, text, font, color, visibility, opacity), selected layer IDs, and active Brand Kit.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({
      includeAllArtboards: z.boolean().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        includeAllArtboards: {
          type: 'boolean',
          description: 'If true, also returns a compact summary of every artboard in the workspace.',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard found.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const selected = new Set(state.selectedLayerIds || []);
      const irBundle = artboardToCreativeIR(board);
      const intentById = new Map(irBundle.intentGraph.nodes.map((n) => [n.layerId, n]));
      const layers = (board.layers || []).map((l: any, index: number) => {
        const intentNode = intentById.get(l.id);
        const objMeta = irBundle.metadata.objectsById[l.id];
        return {
          index,
          id: l.id,
          name: l.name || l.type,
          type: l.type,
          semanticRole: intentNode?.role || 'decorative',
          importance: intentNode?.importance ?? 0.2,
          relationships: intentNode?.relationships || [],
          editability: objMeta?.editability || 'native',
          selected: selected.has(l.id),
          x: Math.round(l.x ?? 0),
          y: Math.round(l.y ?? 0),
          width: Math.round(l.width ?? 0),
          height: Math.round(l.height ?? 0),
          rotation: l.rotation ?? 0,
          opacity: l.opacity ?? 1,
          visible: l.visible !== false,
          locked: Boolean(l.locked),
          protected: Boolean(intentNode?.protected_ || l.locked),
          ...(l.groupId ? { groupId: l.groupId } : {}),
          ...(l.type === 'text'
            ? {
                text: l.text,
                fontFamily: l.fontFamily,
                fontSize: l.fontSize,
                fontWeight: l.fontWeight,
                color: l.color,
                textAlign: l.textAlign,
              }
            : {}),
          ...(l.color !== undefined && l.type !== 'text' ? { color: l.color } : {}),
          ...(l.fill !== undefined ? { fill: l.fill } : {}),
          ...(l.type === 'image' ? { hasSrc: Boolean(l.src) } : {}),
        };
      });
      const activeKit =
        state.activeBrandKitId && state.useBrandInPrompts !== false
          ? (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || null
          : null;
      return {
        success: true,
        summary: `Inspected ${layers.length} layer(s) on "${board.name || 'Artboard'}" (${board.width}x${board.height}).`,
        didMutate: false,
        touchedLayerIds: [],
        data: {
          activeArtboard: {
            id: board.id,
            name: board.name || 'Artboard',
            width: board.width || state.canvasSize?.width || 1080,
            height: board.height || state.canvasSize?.height || 1080,
            backgroundColor: (board as any).backgroundColor || state.canvasBackgroundColor || '#ffffff',
            intentHierarchy: irBundle.intentGraph.hierarchy,
            layers,
          },
          ...(input.includeAllArtboards
            ? {
                artboards: state.artboards.map((a) => ({
                  id: a.id,
                  name: a.name || a.id,
                  width: a.width,
                  height: a.height,
                  layerCount: (a.layers || []).length,
                })),
              }
            : {}),
          brandKit: activeKit
            ? {
                id: activeKit.id,
                name: activeKit.name,
                colors: activeKit.colors,
                fonts: activeKit.fonts,
              }
            : null,
        },
      };
    },
  });

  // 2. add_text_layer
  registerStudioTool({
    name: 'add_text_layer',
    label: 'Adding typography layer',
    description:
      'Creates a new editable text layer on the active artboard with explicit typography, positioning, alignment, and color.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      text: z.string().min(1),
      name: z.string().optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      fontSize: z.number().min(8).max(400).optional(),
      fontFamily: z.string().optional(),
      fontWeight: z.union([z.string(), z.number()]).optional(),
      color: z.string().optional(),
      textAlign: z.enum(['left', 'center', 'right']).optional(),
      letterSpacing: z.number().optional(),
      lineHeight: z.number().optional(),
      opacity: z.number().min(0).max(1).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['text'],
      properties: {
        text: { type: 'string', description: 'Exact text copy to place on canvas.' },
        name: { type: 'string', description: 'Semantic layer name (e.g. "Headline", "CTA Label", "Eyebrow").' },
        x: { type: 'number', description: 'X coordinate in pixels from left edge of artboard.' },
        y: { type: 'number', description: 'Y coordinate in pixels from top edge of artboard.' },
        width: { type: 'number', description: 'Bounding width in pixels.' },
        height: { type: 'number', description: 'Bounding height in pixels.' },
        fontSize: { type: 'number', description: 'Font size in pixels (e.g. 72 for headline, 24 for body).' },
        fontFamily: {
          type: 'string',
          description: 'Font family (e.g. "Syne", "Space Grotesk", "Playfair Display", "Inter").',
        },
        fontWeight: { type: 'string', description: 'Font weight (e.g. "400", "600", "700", "800").' },
        color: { type: 'string', description: 'Hex color string (e.g. "#FAFAFA" or "#0A0A0C").' },
        textAlign: { type: 'string', enum: ['left', 'center', 'right'] },
        letterSpacing: { type: 'number', description: 'Letter spacing in px or em-equivalent units.' },
        lineHeight: { type: 'number', description: 'Line height multiplier (e.g. 1.05 for display, 1.45 for body).' },
        opacity: { type: 'number', minimum: 0, maximum: 1 },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const boardW = board?.width || state.canvasSize?.width || 1080;
      const fontSize = input.fontSize ?? 48;
      const width =
        input.width ?? Math.min(boardW - 80, Math.max(180, Math.round(input.text.length * fontSize * 0.56)));
      const height = input.height ?? Math.round(fontSize * (input.lineHeight ?? 1.25));
      const newLayer: any = {
        id: generateLayerId('text'),
        type: 'text',
        name: input.name || input.text.slice(0, 28),
        x: Math.max(0, Math.round(input.x ?? Math.round((boardW - width) / 2))),
        y: Math.max(0, Math.round(input.y ?? 120)),
        width: Math.round(width),
        height: Math.round(height),
        text: input.text,
        fontSize,
        fontFamily: input.fontFamily || 'Space Grotesk',
        fontWeight: String(input.fontWeight ?? '700'),
        color: input.color || '#ffffff',
        textAlign: input.textAlign || 'left',
        letterSpacing: input.letterSpacing ?? 0,
        lineHeight: input.lineHeight ?? 1.15,
        opacity: input.opacity ?? 1,
        rotation: 0,
        locked: false,
        visible: true,
      };
      state.addLayer(newLayer);
      return {
        success: true,
        summary: `Added text layer "${newLayer.name}" (${fontSize}px ${newLayer.fontFamily}).`,
        didMutate: true,
        touchedLayerIds: [newLayer.id],
        data: { layerId: newLayer.id, name: newLayer.name },
      };
    },
  });

  // 3. add_shape_layer
  registerStudioTool({
    name: 'add_shape_layer',
    label: 'Adding vector shape',
    description:
      'Creates a geometric shape layer (rectangle, circle, star, or triangle) for cards, buttons, scrims, dividers, or badges.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      shapeType: z.enum(['rectangle', 'circle', 'star', 'triangle']),
      name: z.string().optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().min(4).optional(),
      height: z.number().min(4).optional(),
      color: z.string().optional(),
      fill: z.string().optional(),
      stroke: z.string().optional(),
      strokeWidth: z.number().min(0).optional(),
      cornerRadius: z.number().min(0).optional(),
      opacity: z.number().min(0).max(1).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['shapeType'],
      properties: {
        shapeType: { type: 'string', enum: ['rectangle', 'circle', 'star', 'triangle'] },
        name: { type: 'string' },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
        color: { type: 'string', description: 'Hex fill color.' },
        fill: { type: 'string', description: 'Alias for hex fill color.' },
        stroke: { type: 'string', description: 'Optional stroke hex color.' },
        strokeWidth: { type: 'number' },
        cornerRadius: { type: 'number' },
        opacity: { type: 'number', minimum: 0, maximum: 1 },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const shapeColor = input.color || input.fill || '#27272a';
      const width = Math.round(input.width ?? (input.shapeType === 'rectangle' ? 320 : 180));
      const height = Math.round(input.height ?? (input.shapeType === 'rectangle' ? 88 : 180));
      const newLayer: any = {
        id: generateLayerId(input.shapeType),
        type: input.shapeType,
        shapeType: input.shapeType,
        name: input.name || input.shapeType.charAt(0).toUpperCase() + input.shapeType.slice(1),
        x: Math.max(0, Math.round(input.x ?? 100)),
        y: Math.max(0, Math.round(input.y ?? 100)),
        width,
        height,
        color: shapeColor,
        fill: shapeColor,
        cornerRadius: input.cornerRadius ?? (input.shapeType === 'circle' ? 9999 : 16),
        opacity: input.opacity ?? 1,
        rotation: 0,
        locked: false,
        visible: true,
        ...(input.stroke ? { stroke: input.stroke, strokeWidth: input.strokeWidth ?? 2 } : {}),
      };
      state.addLayer(newLayer);
      return {
        success: true,
        summary: `Added ${input.shapeType} layer "${newLayer.name}" (${width}x${height}).`,
        didMutate: true,
        touchedLayerIds: [newLayer.id],
        data: { layerId: newLayer.id, name: newLayer.name },
      };
    },
  });

  // 4. add_svg_path_layer
  registerStudioTool({
    name: 'add_svg_path_layer',
    label: 'Drawing SVG vector path',
    description:
      'Draws an editable vector path layer using an SVG path `d` string (great for curves, editorial underlines, waves, custom badges, and abstract accents).',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      pathData: z.string().min(4),
      name: z.string().optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().min(8).optional(),
      height: z.number().min(8).optional(),
      color: z.string().optional(),
      stroke: z.string().optional(),
      strokeWidth: z.number().optional(),
      opacity: z.number().min(0).max(1).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['pathData'],
      properties: {
        pathData: { type: 'string', description: 'Valid SVG path d attribute (e.g. "M 0 50 Q 100 0 200 50").' },
        name: { type: 'string' },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
        color: { type: 'string', description: 'Fill hex color or "transparent".' },
        stroke: { type: 'string' },
        strokeWidth: { type: 'number' },
        opacity: { type: 'number', minimum: 0, maximum: 1 },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const newLayer: any = {
        id: generateLayerId('path'),
        type: 'path',
        name: input.name || 'Vector Accent',
        pathData: input.pathData,
        x: Math.max(0, Math.round(input.x ?? 80)),
        y: Math.max(0, Math.round(input.y ?? 80)),
        width: Math.round(input.width ?? 240),
        height: Math.round(input.height ?? 120),
        color: input.color || '#ffffff',
        fill: input.color || '#ffffff',
        ...(input.stroke ? { stroke: input.stroke, strokeWidth: input.strokeWidth ?? 3 } : {}),
        opacity: input.opacity ?? 1,
        rotation: 0,
        locked: false,
        visible: true,
      };
      state.addLayer(newLayer);
      return {
        success: true,
        summary: `Added vector path "${newLayer.name}".`,
        didMutate: true,
        touchedLayerIds: [newLayer.id],
        data: { layerId: newLayer.id },
      };
    },
  });

  // 5. update_layers_batch
  registerStudioTool({
    name: 'update_layers_batch',
    label: 'Updating canvas layers',
    description:
      'Updates properties on one or more existing layers atomically (copy/text, color, fill, fontFamily, fontSize, fontWeight, position x/y, width/height, rotation, opacity, cornerRadius, textAlign, letterSpacing, lineHeight, visible).',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      patches: z
        .array(
          z.object({
            id: z.string().min(1),
            updates: z.record(z.string(), z.any()),
          })
        )
        .min(1)
        .max(40),
    }),
    parameters: {
      type: 'object',
      required: ['patches'],
      properties: {
        patches: {
          type: 'array',
          description: 'List of layer ID + property patch objects.',
          items: {
            type: 'object',
            required: ['id', 'updates'],
            properties: {
              id: { type: 'string', description: 'Exact layer ID from inspect_canvas.' },
              updates: {
                type: 'object',
                description:
                  'Properties to change (e.g. text, color, fill, fontFamily, fontSize, fontWeight, x, y, width, height, opacity, rotation, cornerRadius, textAlign, letterSpacing, lineHeight, visible).',
              },
            },
          },
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const beforeLayers = (board?.layers || []).map((l) => ({ ...l }));
      const validIds = new Set(beforeLayers.map((l) => l.id));
      const touched: string[] = [];
      const missing: string[] = [];

      for (const patch of input.patches) {
        if (!validIds.has(patch.id)) {
          missing.push(patch.id);
          continue;
        }
        const normalizedUpdates = { ...patch.updates };
        if (normalizedUpdates.fill && !normalizedUpdates.color) {
          normalizedUpdates.color = normalizedUpdates.fill;
        }
        state.updateLayer(patch.id, normalizedUpdates as Partial<Layer>);
        touched.push(patch.id);
      }

      if (touched.length === 0) {
        return {
          success: false,
          summary: `No matching layers updated (missing: ${missing.join(', ')}).`,
          didMutate: false,
          touchedLayerIds: [],
          error: `Unknown layer IDs: ${missing.join(', ')}`,
        };
      }

      // Phase 4 #5 Product Packaging Lock + #7 Intelligent Auto-Reflow on Content Change
      const refreshedBoard = getActiveArtboard();
      const extraNotes: string[] = [];
      if (refreshedBoard) {
        const canvasDims = { width: refreshedBoard.width || 1080, height: refreshedBoard.height || 1080 };
        let nextLayers = refreshedBoard.layers;
        let replacedLayerStack = false;

        const lockedProduct = (useStore.getState() as any).lockedProductReference;
        if (lockedProduct) {
          const guarded = guardLockedProductMutations(nextLayers, canvasDims, lockedProduct);
          if (guarded.protected) {
            nextLayers = guarded.layers;
            replacedLayerStack = true;
            extraNotes.push(...guarded.adjustments);
          }
        }

        const reflowed = autoReflowSiblingsAfterTextEdit(beforeLayers, nextLayers, touched, canvasDims);
        if (reflowed.reflowedLayerIds.length > 0) {
          nextLayers = reflowed.layers;
          replacedLayerStack = true;
          for (const rid of reflowed.reflowedLayerIds) {
            if (!touched.includes(rid)) {
              touched.push(rid);
            }
          }
          extraNotes.push(...reflowed.adjustments);
        }

        if (replacedLayerStack && typeof state.setLayers === 'function') {
          state.setLayers(nextLayers);
        }
      }

      return {
        success: true,
        summary: `Updated ${touched.length} layer(s).${extraNotes.length ? ` ${extraNotes.join(' ')}` : ''}`,
        didMutate: true,
        touchedLayerIds: touched,
        data: { updatedCount: touched.length, missingIds: missing, reflowNotes: extraNotes },
      };
    },
  });

  // 6. delete_layers
  registerStudioTool({
    name: 'delete_layers',
    label: 'Removing layers',
    description: 'Deletes one or more layers from the active artboard by their exact layer IDs.',
    permissionLevel: 'destructive',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerIds: z.array(z.string().min(1)).min(1).max(30),
    }),
    parameters: {
      type: 'object',
      required: ['layerIds'],
      properties: {
        layerIds: { type: 'array', items: { type: 'string' }, description: 'Exact IDs of layers to remove.' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const existing = new Set((board?.layers || []).map((l) => l.id));
      const removed: string[] = [];
      for (const id of input.layerIds) {
        if (existing.has(id)) {
          state.deleteLayer(id);
          removed.push(id);
        }
      }
      return {
        success: removed.length > 0,
        summary: removed.length > 0 ? `Removed ${removed.length} layer(s).` : 'No matching layers found to remove.',
        didMutate: removed.length > 0,
        touchedLayerIds: removed,
        data: { removedIds: removed },
      };
    },
  });

  // 7. reorder_layer_z
  registerStudioTool({
    name: 'reorder_layer_z',
    label: 'Reordering layer depth',
    description: 'Moves a layer forward, backward, to the very front, or to the very back of the z-order stack.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      direction: z.enum(['front', 'back', 'forward', 'backward']),
    }),
    parameters: {
      type: 'object',
      required: ['layerId', 'direction'],
      properties: {
        layerId: { type: 'string' },
        direction: { type: 'string', enum: ['front', 'back', 'forward', 'backward'] },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (typeof state.moveLayer === 'function') {
        state.moveLayer(input.layerId, input.direction);
        return {
          success: true,
          summary: `Moved layer to ${input.direction}.`,
          didMutate: true,
          touchedLayerIds: [input.layerId],
        };
      }
      return {
        success: false,
        summary: 'Layer reordering unavailable.',
        didMutate: false,
        touchedLayerIds: [],
        error: 'moveLayer unavailable',
      };
    },
  });

  // 8. align_and_distribute
  registerStudioTool({
    name: 'align_and_distribute',
    label: 'Aligning & distributing layout',
    description:
      'Aligns specified layers (or currently selected layers) horizontally/vertically or distributes spacing evenly across them.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerIds: z.array(z.string()).optional(),
      alignment: z.enum(['left', 'center', 'right', 'top', 'middle', 'bottom']).optional(),
      distribute: z.enum(['horizontal', 'vertical']).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional layer IDs to select before aligning.',
        },
        alignment: { type: 'string', enum: ['left', 'center', 'right', 'top', 'middle', 'bottom'] },
        distribute: { type: 'string', enum: ['horizontal', 'vertical'] },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const targetIds = input.layerIds?.length ? input.layerIds : state.selectedLayerIds;
      if (input.layerIds?.length && typeof state.setSelectedLayerIds === 'function') {
        state.setSelectedLayerIds(input.layerIds);
      }
      if (!targetIds || targetIds.length === 0) {
        return {
          success: false,
          summary: 'No layers selected or provided to align.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No layers to align',
        };
      }
      const ops: string[] = [];
      if (input.alignment && typeof state.alignLayers === 'function') {
        state.alignLayers(input.alignment);
        ops.push(`aligned ${input.alignment}`);
      }
      if (input.distribute && typeof state.distributeLayers === 'function') {
        state.distributeLayers(input.distribute);
        ops.push(`distributed ${input.distribute}`);
      }
      return {
        success: ops.length > 0,
        summary: `${ops.join(' & ')} (${targetIds.length} layer(s)).`,
        didMutate: ops.length > 0,
        touchedLayerIds: targetIds,
      };
    },
  });

  // 9. set_artboard_background
  registerStudioTool({
    name: 'set_artboard_background',
    label: 'Updating artboard background',
    description: 'Sets the background color (hex) on the active artboard.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      color: z.string().min(3),
    }),
    parameters: {
      type: 'object',
      required: ['color'],
      properties: {
        color: { type: 'string', description: 'Hex background color (e.g. "#09090B" or "#F4F1EA").' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      state.setCanvasBackgroundColor(input.color);
      if (board && typeof state.updateArtboard === 'function') {
        state.updateArtboard(board.id, { backgroundColor: input.color } as any);
      }
      return {
        success: true,
        summary: `Set artboard background to ${input.color}.`,
        didMutate: true,
        touchedLayerIds: [],
        data: { color: input.color },
      };
    },
  });

  // 10. create_artboard
  registerStudioTool({
    name: 'create_artboard',
    label: 'Creating new artboard',
    description:
      'Adds a new artboard side-by-side on the infinite canvas with explicit name and dimensions (e.g. 1080x1920 Story, 1920x1080 Banner, 1080x1350 Portrait).',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      name: z.string().min(1),
      width: z.number().min(200).max(4096),
      height: z.number().min(200).max(4096),
      backgroundColor: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['name', 'width', 'height'],
      properties: {
        name: { type: 'string', description: 'Artboard title (e.g. "Instagram Story", "Direction B").' },
        width: { type: 'number' },
        height: { type: 'number' },
        backgroundColor: { type: 'string' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      state.addArtboard(input.name, Math.round(input.width), Math.round(input.height));
      if (typeof state.arrangeArtboardsSideBySide === 'function') {
        state.arrangeArtboardsSideBySide(96);
      }
      const nextState = useStore.getState();
      const created = nextState.artboards.find((a) => a.id === nextState.activeArtboardId);
      if (created && input.backgroundColor) {
        nextState.setCanvasBackgroundColor(input.backgroundColor);
        nextState.updateArtboard?.(created.id, { backgroundColor: input.backgroundColor } as any);
      }
      return {
        success: true,
        summary: `Created artboard "${input.name}" (${input.width}x${input.height}).`,
        didMutate: true,
        touchedLayerIds: [],
        data: { artboardId: created?.id, name: input.name },
      };
    },
  });

  // 11. switch_artboard
  registerStudioTool({
    name: 'switch_artboard',
    label: 'Switching active artboard',
    description: 'Switches the active editing focus to another artboard by ID or name.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({
      artboardIdOrName: z.string().min(1),
    }),
    parameters: {
      type: 'object',
      required: ['artboardIdOrName'],
      properties: {
        artboardIdOrName: { type: 'string' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const q = input.artboardIdOrName.toLowerCase();
      const target = state.artboards.find(
        (a) => a.id === input.artboardIdOrName || (a.name || '').toLowerCase().includes(q)
      );
      if (!target) {
        return {
          success: false,
          summary: `Artboard "${input.artboardIdOrName}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Artboard not found',
        };
      }
      state.setActiveArtboardId(target.id);
      return {
        success: true,
        summary: `Switched active artboard to "${target.name || target.id}".`,
        didMutate: false,
        touchedLayerIds: [],
        data: { artboardId: target.id, name: target.name },
      };
    },
  });

  // 12. search_stock_photos
  registerStudioTool({
    name: 'search_stock_photos',
    label: 'Searching stock photography',
    description:
      'Searches curated high-resolution stock photography (Unsplash) and returns image URLs ready to place with add_image_layer.',
    permissionLevel: 'external_api',
    mutatesCanvas: false,
    inputSchema: z.object({
      query: z.string().min(2),
      limit: z.number().min(1).max(8).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['query'],
      properties: {
        query: {
          type: 'string',
          description: 'Descriptive search query (e.g. "minimalist dark perfume bottle studio").',
        },
        limit: { type: 'number', minimum: 1, maximum: 8 },
      },
    },
    run: async (input) => {
      const { searchPhotos } = await import('./unsplashService');
      const results = await searchPhotos(input.query, 1);
      const sliced = results.slice(0, input.limit ?? 4).map((p) => ({
        id: p.id,
        url: p.url,
        alt: p.alt,
        photographer: p.user?.name,
      }));
      return {
        success: sliced.length > 0,
        summary: `Found ${sliced.length} stock photo(s) for "${input.query}".`,
        didMutate: false,
        touchedLayerIds: [],
        data: { photos: sliced },
      };
    },
  });

  // 13. search_vector_icons
  registerStudioTool({
    name: 'search_vector_icons',
    label: 'Searching vector icons',
    description:
      'Searches 300,000+ crisp SVG vector icons via Iconify and returns self-contained inline SVG data URLs ready for add_image_layer.',
    permissionLevel: 'external_api',
    mutatesCanvas: false,
    inputSchema: z.object({
      query: z.string().min(1),
      color: z.string().optional(),
      limit: z.number().min(1).max(6).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', description: 'Icon concept (e.g. "arrow-right", "crown", "coffee", "shield-check").' },
        color: { type: 'string', description: 'Optional hex tint for monochrome icons (e.g. "#FFFFFF").' },
        limit: { type: 'number', minimum: 1, maximum: 6 },
      },
    },
    run: async (input) => {
      const { searchIcons, fetchIconifyInlineDataUrl } = await import('./iconifyService');
      const found = await searchIcons(input.query, input.limit ?? 4);
      const icons = await Promise.all(
        found.slice(0, input.limit ?? 4).map(async (item) => ({
          id: item.id,
          name: item.name,
          prefix: item.prefix,
          src: await fetchIconifyInlineDataUrl(item.prefix, item.name, input.color),
        }))
      );
      return {
        success: icons.length > 0,
        summary: `Found ${icons.length} vector icon(s) for "${input.query}".`,
        didMutate: false,
        touchedLayerIds: [],
        data: { icons },
      };
    },
  });

  // 14. add_image_layer
  registerStudioTool({
    name: 'add_image_layer',
    label: 'Placing image on canvas',
    description:
      'Places an image URL or inline SVG data URL onto the active artboard at exact coordinates and dimensions.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      src: z.string().min(5),
      name: z.string().optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().min(16).optional(),
      height: z.number().min(16).optional(),
      sendToBack: z.boolean().optional(),
      replaceLayerId: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['src'],
      properties: {
        src: { type: 'string', description: 'Image URL or data:image/svg+xml URI.' },
        name: { type: 'string' },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
        sendToBack: { type: 'boolean', description: 'If true, places image behind existing typography.' },
        replaceLayerId: { type: 'string', description: 'If provided, replaces the src of an existing image layer.' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const boardW = board?.width || state.canvasSize?.width || 1080;
      const boardH = board?.height || state.canvasSize?.height || 1080;

      if (input.replaceLayerId) {
        state.updateLayer(input.replaceLayerId, { src: input.src } as any);
        return {
          success: true,
          summary: `Replaced image source on layer ${input.replaceLayerId}.`,
          didMutate: true,
          touchedLayerIds: [input.replaceLayerId],
          data: { layerId: input.replaceLayerId },
        };
      }

      const newLayer: any = {
        id: generateLayerId('img'),
        type: 'image',
        name: input.name || 'Visual Asset',
        src: input.src,
        x: Math.round(input.x ?? 0),
        y: Math.round(input.y ?? 0),
        width: Math.round(input.width ?? boardW),
        height: Math.round(input.height ?? boardH),
        opacity: 1,
        rotation: 0,
        locked: false,
        visible: true,
      };
      state.addLayer(newLayer);
      if (input.sendToBack && typeof state.moveLayer === 'function') {
        state.moveLayer(newLayer.id, 'back');
      }
      return {
        success: true,
        summary: `Placed image "${newLayer.name}" (${newLayer.width}x${newLayer.height}).`,
        didMutate: true,
        touchedLayerIds: [newLayer.id],
        data: { layerId: newLayer.id },
      };
    },
  });

  // 15. generate_image_asset
  registerStudioTool({
    name: 'generate_image_asset',
    label: 'Generating bespoke AI artwork',
    description:
      'Generates a bespoke typography-free studio photograph, 3D hero visual, or editorial illustration via Fal image models and places it directly onto the canvas (or replaces an existing image layer).',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      prompt: z.string().min(4),
      name: z.string().optional(),
      aspectRatio: z.enum(['1:1', '16:9', '9:16', '4:5', '3:4', '4:3']).optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      sendToBack: z.boolean().optional(),
      replaceLayerId: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['prompt'],
      properties: {
        prompt: {
          type: 'string',
          description:
            'Art-directed visual prompt (no text or lettering in the scene, pure photography/3D/illustration).',
        },
        name: { type: 'string' },
        aspectRatio: { type: 'string', enum: ['1:1', '16:9', '9:16', '4:5', '3:4', '4:3'] },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
        sendToBack: { type: 'boolean' },
        replaceLayerId: { type: 'string' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const boardW = board?.width || state.canvasSize?.width || 1080;
      const boardH = board?.height || state.canvasSize?.height || 1080;
      const activeKit = state.useBrandInPrompts
        ? (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId)
        : undefined;

      const { composeGenerationPrompt, generateImageWithModel } = await import('./imageGenService');
      const composedPrompt = composeGenerationPrompt({
        prompt: input.prompt,
        brandKit: activeKit,
        canvasSize: { width: boardW, height: boardH },
        assetMode: true,
      });

      const ratioMap: Record<string, AspectRatio> = {
        '1:1': AspectRatio.SQUARE,
        '16:9': AspectRatio.LANDSCAPE,
        '9:16': AspectRatio.PORTRAIT,
        '4:5': AspectRatio.TALL,
        '3:4': AspectRatio.TALL,
        '4:3': AspectRatio.WIDE,
      };
      const aspectRatio = ratioMap[input.aspectRatio || '1:1'] || AspectRatio.SQUARE;
      const src = await generateImageWithModel(composedPrompt, { aspectRatio });

      if (input.replaceLayerId) {
        state.updateLayer(input.replaceLayerId, { src } as any);
        return {
          success: true,
          summary: `Generated new artwork and replaced layer ${input.replaceLayerId}.`,
          didMutate: true,
          touchedLayerIds: [input.replaceLayerId],
          data: { layerId: input.replaceLayerId, src },
        };
      }

      const newLayer: any = {
        id: generateLayerId('img'),
        type: 'image',
        name: input.name || 'AI Generated Visual',
        src,
        x: Math.round(input.x ?? 0),
        y: Math.round(input.y ?? 0),
        width: Math.round(input.width ?? boardW),
        height: Math.round(input.height ?? boardH),
        opacity: 1,
        rotation: 0,
        locked: false,
        visible: true,
      };
      state.addLayer(newLayer);
      if (input.sendToBack && typeof state.moveLayer === 'function') {
        state.moveLayer(newLayer.id, 'back');
      }
      return {
        success: true,
        summary: `Generated bespoke AI visual "${newLayer.name}".`,
        didMutate: true,
        touchedLayerIds: [newLayer.id],
        data: { layerId: newLayer.id },
      };
    },
  });

  // 16. remove_layer_background
  registerStudioTool({
    name: 'remove_layer_background',
    label: 'Removing image background',
    description: 'Removes the background from an image layer to create a clean transparent subject cutout.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 1,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
    }),
    parameters: {
      type: 'object',
      required: ['layerId'],
      properties: {
        layerId: { type: 'string', description: 'ID of the image layer.' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (typeof state.onRmBg !== 'function') {
        return {
          success: false,
          summary: 'Background removal unavailable.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'onRmBg unavailable',
        };
      }
      await state.onRmBg(input.layerId);
      return {
        success: true,
        summary: `Removed background on layer ${input.layerId}.`,
        didMutate: true,
        touchedLayerIds: [input.layerId],
      };
    },
  });

  // 17. upscale_image_layer
  registerStudioTool({
    name: 'upscale_image_layer',
    label: 'Upscaling image sharpness',
    description: 'Upscales and sharpens a raster image layer to print-ready resolution.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
    }),
    parameters: {
      type: 'object',
      required: ['layerId'],
      properties: {
        layerId: { type: 'string' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (typeof state.onUpscale !== 'function') {
        return {
          success: false,
          summary: 'Upscaler unavailable.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'onUpscale unavailable',
        };
      }
      await state.onUpscale(input.layerId);
      return {
        success: true,
        summary: `Upscaled image layer ${input.layerId}.`,
        didMutate: true,
        touchedLayerIds: [input.layerId],
      };
    },
  });

  // 18. explode_image_layer
  registerStudioTool({
    name: 'explode_image_layer',
    label: 'Exploding raster into editable layers',
    description:
      'Decomposes a flat image/poster layer into separate editable RGBA subject, background, and typography layers.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().optional(),
      numLayers: z.number().min(2).max(8).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'Image layer ID (defaults to selected image).' },
        numLayers: { type: 'number', minimum: 2, maximum: 8 },
      },
    },
    run: async (input) => {
      const state = useStore.getState() as any;
      if (typeof state.explodeImageLayer !== 'function') {
        return {
          success: false,
          summary: 'Layer decomposition unavailable.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'explodeImageLayer unavailable',
        };
      }
      const res = await state.explodeImageLayer(input.layerId, 'auto', input.numLayers ?? 4);
      if (!res) {
        return {
          success: false,
          summary: 'Could not explode image layer.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No image layer exploded',
        };
      }
      return {
        success: true,
        summary: `Decomposed image into editable layers.`,
        didMutate: true,
        touchedLayerIds: input.layerId ? [input.layerId] : [],
      };
    },
  });

  // 19. apply_brand_kit
  registerStudioTool({
    name: 'apply_brand_kit',
    label: 'Enforcing Brand Kit tokens',
    description:
      'Applies the active Brand Kit palette, typography pairing, and guardrail rules across the active artboard.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      brandKitId: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        brandKitId: { type: 'string', description: 'Optional specific Brand Kit ID; defaults to active Brand Kit.' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const kit =
        (input.brandKitId ? (state.brandKits || []).find((b: any) => b.id === input.brandKitId) : null) ||
        (state.activeBrandKitId ? (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) : null) ||
        null;
      if (!board || !kit) {
        return {
          success: false,
          summary: 'No active Brand Kit available to apply.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No Brand Kit found',
        };
      }
      const primaryColor = kit.colors?.[0];
      const secondaryColor = kit.colors?.[1] || primaryColor;
      const headingFont = kit.fonts?.[0];
      const bodyFont = kit.fonts?.[1] || headingFont;
      const touched: string[] = [];

      for (const layer of board.layers) {
        if (layer.type === 'text') {
          const isHeadline = ((layer as any).fontSize || 24) >= 36;
          const patch: any = {};
          if (headingFont) {
            patch.fontFamily = isHeadline ? headingFont : bodyFont;
          }
          state.updateLayer(layer.id, patch);
          touched.push(layer.id);
        } else if (['rectangle', 'circle', 'star', 'triangle'].includes(layer.type) && primaryColor) {
          const isAccent = (layer.width || 0) < (board.width || 1080) * 0.7;
          const nextCol = isAccent ? primaryColor : secondaryColor;
          state.updateLayer(layer.id, { color: nextCol, fill: nextCol } as any);
          touched.push(layer.id);
        }
      }

      const refreshedBoard = getActiveArtboard();
      if (refreshedBoard) {
        const guarded = enforceBrandKitGuardrails(refreshedBoard, kit);
        if (guarded.artboard?.layers && guarded.violations.some((v) => v.autoRepaired)) {
          state.setLayers(guarded.artboard.layers);
        }
      }

      const explanation = formatBrandKitApplicationExplanation(kit, {
        ctaColor: primaryColor,
        headlineFont: headingFont,
        bodyFont: bodyFont,
      });

      return {
        success: true,
        summary: explanation,
        didMutate: touched.length > 0,
        touchedLayerIds: touched,
        data: { brandKitName: kit.name, updatedCount: touched.length, explanation },
      };
    },
  });

  // 19b. extract_brand_dna (Phase 3 #7: Auto-Extract Brand DNA from Logo or URL)
  registerStudioTool({
    name: 'extract_brand_dna',
    label: 'Extracting Brand DNA',
    description:
      'Infers a complete temporary Brand Kit (palette, contrast pair, font personality, and tone of voice) from a brand URL, brand description, or uploaded logo without hijacking saved Brand Kits.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({
      brandName: z.string().optional(),
      url: z.string().optional(),
      brandDescription: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        brandName: { type: 'string', description: 'Optional brand name.' },
        url: { type: 'string', description: 'Optional brand website URL (e.g. https://paystack.com).' },
        brandDescription: { type: 'string', description: 'Short brand/industry description.' },
      },
    },
    run: async (input) => {
      const extracted = extractBrandDnaFromInput({
        brandName: input.brandName,
        url: input.url,
        brandDescription: input.brandDescription,
      });
      return {
        success: true,
        summary: extracted.rationale,
        didMutate: false,
        touchedLayerIds: [],
        data: {
          temporary: true,
          source: extracted.source,
          brandKit: extracted.brandKit,
          tone: extracted.tone.label,
        },
      };
    },
  });

  // 20. audit_and_fix_contrast
  registerStudioTool({
    name: 'audit_and_fix_contrast',
    label: 'Auditing WCAG contrast & legibility',
    description:
      'Runs both geometric layout linting and pixel-true WCAG luminance sampling behind every text layer. Set autoFix=true to automatically repair failing contrast or clipping.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      autoFix: z.boolean().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        autoFix: {
          type: 'boolean',
          description: 'If true, automatically heals low-contrast text and geometric issues on the artboard.',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }

      const bg = (board as any).backgroundColor || state.canvasBackgroundColor || '#ffffff';
      const lint = lintArtboardDesign({ ...board, backgroundColor: bg } as any);
      const pixelFindings: Array<{ layerId: string; ratio: number; suggestedColor: string }> = [];
      const touched: string[] = [];

      // Pixel-true contrast check when running in browser DOM
      try {
        const lumMap = await sampleBackdropLuminanceForTextBoxes(
          board.layers,
          board.width || state.canvasSize?.width || 1080,
          board.height || state.canvasSize?.height || 1080,
          bg
        );
        for (const layer of board.layers) {
          if (layer.type !== 'text' || layer.visible === false) {
            continue;
          }
          const backdropLum = lumMap.get(layer.id);
          if (backdropLum === undefined) {
            continue;
          }
          const fgLum = getRelativeLuminanceFromHex(String((layer as any).color || '#ffffff'));
          const ratio = contrastRatio(fgLum, backdropLum);
          if (ratio < 4.2) {
            const suggestedColor = backdropLum < 0.45 ? '#FAFAFA' : '#0A0A0C';
            pixelFindings.push({ layerId: layer.id, ratio: Number(ratio.toFixed(2)), suggestedColor });
            if (input.autoFix) {
              state.updateLayer(layer.id, { color: suggestedColor } as any);
              touched.push(layer.id);
            }
          }
        }
      } catch (err) {
        log.debug('[StudioToolRegistry] Pixel contrast sampler skipped (headless env)', err);
      }

      if (input.autoFix) {
        for (const issue of lint.issues) {
          if (issue.autoFix && issue.layerId && !touched.includes(issue.layerId)) {
            const patch =
              (issue.autoFix as any).patch ||
              (typeof (issue.autoFix as any).apply === 'function' ? (issue.autoFix as any).apply() : null);
            if (patch && Object.keys(patch).length > 0) {
              state.updateLayer(issue.layerId, patch);
              touched.push(issue.layerId);
            }
          }
        }
      }

      return {
        success: true,
        summary: input.autoFix
          ? touched.length > 0
            ? `Healed ${touched.length} contrast/layout issue(s) (initial score ${lint.score}/100).`
            : `Design passed contrast & layout QA (${lint.score}/100, 0 fixes needed).`
          : `Audit score ${lint.score}/100: ${lint.issues.length} lint issue(s), ${pixelFindings.length} pixel contrast alert(s).`,
        didMutate: touched.length > 0,
        touchedLayerIds: touched,
        data: {
          score: lint.score,
          lintIssues: lint.issues.slice(0, 8).map((i) => ({
            layerId: i.layerId,
            severity: i.severity,
            message: i.message,
          })),
          pixelContrastAlerts: pixelFindings,
        },
      };
    },
  });

  // 21. generate_campaign_pack (Phase 4 #9: One-Command Campaign Pack Expansion)
  registerStudioTool({
    name: 'generate_campaign_pack',
    label: 'Expanding omnichannel campaign pack',
    description:
      'Autonomously re-composes (never blindly stretches) the active hero artboard into 9:16 Story (safe-zone aware), 16:9 Banner, 4:5 Portrait, and a 3D Product Mockup artboard with reflowed typography.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({}),
    parameters: { type: 'object', properties: {} },
    run: async () => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active hero artboard to expand.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const activeKit =
        state.activeBrandKitId && state.useBrandInPrompts !== false
          ? (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || null
          : null;
      const expanded = expandHeroToCampaignPack(board, activeKit, (state as any).lockedProductReference);
      useStore.setState((s: any) => ({
        artboards: [...(s.artboards || []), ...expanded.artboards],
      }));
      return {
        success: true,
        summary: expanded.summary,
        didMutate: true,
        touchedLayerIds: [],
        data: {
          formatsGenerated: expanded.formatsGenerated,
          artboardIds: expanded.artboards.map((a) => a.id),
        },
      };
    },
  });

  // 21b. deconstruct_reference_dna (Phase 4 #6: Reference-Image DNA Deconstruction)
  registerStudioTool({
    name: 'deconstruct_reference_dna',
    label: 'Deconstructing reference poster DNA',
    description:
      'Analyzes a reference poster image for layout geometry, font weight contrast, lighting mood, and 60-30-10 color ratios, then reconstructs a fresh editable composition using strictly the user content (never copying reference text or logos).',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      referenceImageUrl: z.string().optional(),
      headline: z.string().min(1),
      eyebrow: z.string().optional(),
      subhead: z.string().optional(),
      ctaText: z.string().optional(),
      prompt: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['headline'],
      properties: {
        referenceImageUrl: { type: 'string', description: 'Optional reference poster URL or data URI.' },
        headline: { type: 'string', description: 'Original user headline to place into the reconstructed DNA.' },
        eyebrow: { type: 'string', description: 'Optional original eyebrow label.' },
        subhead: { type: 'string', description: 'Optional original subhead copy.' },
        ctaText: { type: 'string', description: 'Optional original CTA button text.' },
        prompt: { type: 'string', description: 'Optional brief context for typography mood.' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const width = board?.width || 1080;
      const height = board?.height || 1080;
      const refImgLayer = (board?.layers || []).find((l) => l.type === 'image') as any;
      const srcUrl = input.referenceImageUrl || refImgLayer?.src || 'reference://poster';
      const inspection = await inspectVisualAsset(srcUrl, width, height, {
        hintPrompt: input.prompt || input.headline,
      });
      const dna = deconstructReferenceImageDna(inspection, {
        eyebrow: input.eyebrow,
        headline: input.headline,
        subhead: input.subhead,
        ctaText: input.ctaText,
        prompt: input.prompt,
      });
      if (typeof state.setLayers === 'function') {
        state.setLayers(dna.originalLayers);
      }
      if (typeof state.setCanvasBackgroundColor === 'function') {
        state.setCanvasBackgroundColor(dna.paletteRoles.ground60);
      }
      return {
        success: true,
        summary: dna.summary,
        didMutate: true,
        touchedLayerIds: dna.originalLayers.map((l) => l.id),
        data: {
          lightingMood: dna.lightingMood,
          paletteRoles: dna.paletteRoles,
          copiedReferenceTextOrLogos: dna.copiedReferenceTextOrLogos,
        },
      };
    },
  });

  // 22. choreograph_motion
  registerStudioTool({
    name: 'choreograph_motion',
    label: 'Choreographing motion sequence',
    description: 'Applies staggered editorial entrance animations across the active artboard layers.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      intent: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        intent: {
          type: 'string',
          description: 'Optional motion mood (e.g. "snappy luxury reveal", "energetic bounce").',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (typeof state.runMotionDirector !== 'function') {
        return {
          success: false,
          summary: 'Motion Director unavailable.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'runMotionDirector unavailable',
        };
      }
      await state.runMotionDirector(input.intent || '');
      return {
        success: true,
        summary: 'Choreographed staggered motion sequence across active artboard layers.',
        didMutate: true,
        touchedLayerIds: [],
      };
    },
  });

  // 22b. animate_layers_motion — Fine-grained 3-stage Enter + Idle Loop + Exit + Kinetic Typography
  registerStudioTool({
    name: 'animate_layers_motion',
    label: 'Animating layers (3-stage motion & kinetic text)',
    description:
      'Sets precise 3-stage motion graphics on specific layers: Entrance (fade, slide, zoom, rotate, bounce, pulse, shake, flip, float, path), physics easing (spring, expo-out, back-out, elastic, glitch), Idle Loop (float, pulse, bounce, shake, rotate), Exit (fade, slide, zoom, flip), and Kinetic Typography (mask-rise, word-pop, char-wave, typewriter, glitch-decode).',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      animations: z
        .array(
          z.object({
            layerId: z.string().min(1),
            type: z
              .enum(['none', 'fade', 'slide', 'zoom', 'rotate', 'bounce', 'pulse', 'shake', 'flip', 'float', 'path'])
              .optional(),
            direction: z.enum(['up', 'down', 'left', 'right']).optional(),
            duration: z.number().min(0.1).max(8).optional(),
            delay: z.number().min(0).max(30).optional(),
            easing: z
              .enum([
                'linear',
                'ease-in',
                'ease-out',
                'ease-in-out',
                'bounce',
                'spring',
                'expo-out',
                'back-out',
                'elastic',
                'glitch',
              ])
              .optional(),
            loopType: z.enum(['none', 'float', 'pulse', 'bounce', 'shake', 'rotate']).optional(),
            loopSpeed: z.number().min(0.2).max(5).optional(),
            loopIntensity: z.number().min(0.1).max(3).optional(),
            exitType: z.enum(['none', 'fade', 'slide', 'zoom', 'flip']).optional(),
            exitDuration: z.number().min(0.1).max(5).optional(),
            exitDelay: z.number().min(0).max(30).optional(),
            kineticText: z
              .enum(['none', 'mask-rise', 'word-pop', 'char-wave', 'typewriter', 'glitch-decode'])
              .optional(),
          })
        )
        .min(1)
        .max(30),
    }),
    parameters: {
      type: 'object',
      required: ['animations'],
      properties: {
        animations: {
          type: 'array',
          description: 'List of per-layer 3-stage animation specs.',
          items: {
            type: 'object',
            required: ['layerId'],
            properties: {
              layerId: { type: 'string' },
              type: {
                type: 'string',
                enum: ['none', 'fade', 'slide', 'zoom', 'rotate', 'bounce', 'pulse', 'shake', 'flip', 'float', 'path'],
              },
              direction: { type: 'string', enum: ['up', 'down', 'left', 'right'] },
              duration: { type: 'number' },
              delay: { type: 'number' },
              easing: {
                type: 'string',
                enum: [
                  'linear',
                  'ease-in',
                  'ease-out',
                  'ease-in-out',
                  'bounce',
                  'spring',
                  'expo-out',
                  'back-out',
                  'elastic',
                  'glitch',
                ],
              },
              loopType: { type: 'string', enum: ['none', 'float', 'pulse', 'bounce', 'shake', 'rotate'] },
              loopSpeed: { type: 'number' },
              loopIntensity: { type: 'number' },
              exitType: { type: 'string', enum: ['none', 'fade', 'slide', 'zoom', 'flip'] },
              exitDuration: { type: 'number' },
              exitDelay: { type: 'number' },
              kineticText: {
                type: 'string',
                enum: ['none', 'mask-rise', 'word-pop', 'char-wave', 'typewriter', 'glitch-decode'],
              },
            },
          },
        },
      },
    },
    run: async (input) => {
      const { buildMergedLayerAnimation } = await import('./aiDirector/aiMotionGraphicsEngine');
      const state = useStore.getState();
      const board = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
      if (!board) {
        return { success: false, summary: 'No active artboard.', didMutate: false, touchedLayerIds: [] };
      }
      const specMap = new Map(input.animations.map((a) => [a.layerId, a]));
      const touched: string[] = [];
      const nextLayers = board.layers.map((layer) => {
        const spec = specMap.get(layer.id);
        if (!spec) {
          return layer;
        }
        touched.push(layer.id);
        return {
          ...layer,
          animation: buildMergedLayerAnimation(layer.animation, spec),
        };
      });
      if (touched.length === 0) {
        return {
          success: false,
          summary: 'No matching layer IDs found to animate.',
          didMutate: false,
          touchedLayerIds: [],
        };
      }
      state.saveToHistory?.();
      useStore.setState({
        artboards: state.artboards.map((a) => (a.id === board.id ? { ...a, layers: nextLayers } : a)),
        hasUnsavedChanges: true,
      } as any);
      state.setShowMotionTimeline?.(true);
      state.setMotionCurrentTime?.(0);
      state.setMotionIsPlaying?.(true);
      return {
        success: true,
        summary: `Applied 3-stage motion & kinetic text settings to ${touched.length} layer(s).`,
        didMutate: true,
        touchedLayerIds: touched,
      };
    },
  });

  // 22c. direct_camera_and_fx — Virtual Camera, Animated Overlays, BPM & Duration
  registerStudioTool({
    name: 'direct_camera_and_fx',
    label: 'Directing virtual camera & motion FX',
    description:
      'Configures the active artboard Virtual Camera (static, ken-burns, dolly-push, beat-punch, handheld), Animated FX Overlay (none, gold-dust, confetti, laser-sweep, light-leak), BPM, and sequence duration in seconds.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      camera: z.enum(['static', 'ken-burns', 'dolly-push', 'beat-punch', 'handheld']).optional(),
      cameraIntensity: z.number().min(0.1).max(3).optional(),
      overlay: z.enum(['none', 'gold-dust', 'confetti', 'laser-sweep', 'light-leak']).optional(),
      overlayIntensity: z.number().min(0.1).max(3).optional(),
      bpm: z.number().min(60).max(200).optional(),
      duration: z.number().min(1).max(30).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        camera: { type: 'string', enum: ['static', 'ken-burns', 'dolly-push', 'beat-punch', 'handheld'] },
        cameraIntensity: { type: 'number', description: '0.1 to 3.0 (default 1.0).' },
        overlay: { type: 'string', enum: ['none', 'gold-dust', 'confetti', 'laser-sweep', 'light-leak'] },
        overlayIntensity: { type: 'number', description: '0.1 to 3.0 (default 1.0).' },
        bpm: { type: 'number', description: 'Tempo in beats per minute (60-200).' },
        duration: { type: 'number', description: 'Total scene duration in seconds (1-30).' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
      if (!board) {
        return { success: false, summary: 'No active artboard.', didMutate: false, touchedLayerIds: [] };
      }
      const nextMotion = {
        ...(board.motionSettings || {}),
        ...(input.camera !== undefined ? { camera: input.camera } : {}),
        ...(input.cameraIntensity !== undefined ? { cameraIntensity: input.cameraIntensity } : {}),
        ...(input.overlay !== undefined ? { overlay: input.overlay } : {}),
        ...(input.overlayIntensity !== undefined ? { overlayIntensity: input.overlayIntensity } : {}),
        ...(input.bpm !== undefined ? { bpm: Math.round(input.bpm) } : {}),
      };
      const nextStoryNode =
        input.duration !== undefined
          ? {
              ...(board.storyNode || { id: board.id, connections: [], transition: 'fade' as const }),
              duration: input.duration,
            }
          : board.storyNode;
      state.saveToHistory?.();
      useStore.setState({
        artboards: state.artboards.map((a) =>
          a.id === board.id ? { ...a, motionSettings: nextMotion, storyNode: nextStoryNode } : a
        ),
        hasUnsavedChanges: true,
      } as any);
      state.setShowMotionTimeline?.(true);
      state.setMotionCurrentTime?.(0);
      state.setMotionIsPlaying?.(true);
      return {
        success: true,
        summary: `Updated scene motion: camera=${nextMotion.camera || 'static'}, overlay=${nextMotion.overlay || 'none'}, bpm=${nextMotion.bpm || 120}, duration=${nextStoryNode?.duration || 4}s.`,
        didMutate: true,
        touchedLayerIds: [],
        data: { motionSettings: nextMotion },
      };
    },
  });

  // 22d. sync_motion_to_bpm — Quantize all layer timings to a musical BPM beat grid
  registerStudioTool({
    name: 'sync_motion_to_bpm',
    label: 'Syncing motion timeline to BPM beat grid',
    description:
      'Quantizes all animated layer delays and durations on the active artboard to a musical BPM beat grid (e.g. 96 BPM Worship, 112 BPM Afrobeats, 126 BPM Amapiano/Club) and optionally enables beat-punch camera.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      bpm: z.number().min(60).max(200),
      subdivision: z.enum(['beat', 'half-beat']).optional(),
      enableBeatPunchCamera: z.boolean().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['bpm'],
      properties: {
        bpm: { type: 'number', description: 'Tempo in BPM (60-200).' },
        subdivision: { type: 'string', enum: ['beat', 'half-beat'] },
        enableBeatPunchCamera: { type: 'boolean', description: 'Set camera to beat-punch synced to BPM.' },
      },
    },
    run: async (input) => {
      const { quantizeLayersToBpm } = await import('./aiDirector/aiMotionGraphicsEngine');
      const state = useStore.getState();
      const board = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
      if (!board) {
        return { success: false, summary: 'No active artboard.', didMutate: false, touchedLayerIds: [] };
      }
      const { layers, beatSec, quantizedCount } = quantizeLayersToBpm(
        board.layers,
        input.bpm,
        input.subdivision || 'half-beat'
      );
      const nextMotion = {
        ...(board.motionSettings || {}),
        bpm: Math.round(input.bpm),
        ...(input.enableBeatPunchCamera ? { camera: 'beat-punch' as const, cameraIntensity: 1.15 } : {}),
      };
      state.saveToHistory?.();
      useStore.setState({
        artboards: state.artboards.map((a) => (a.id === board.id ? { ...a, layers, motionSettings: nextMotion } : a)),
        hasUnsavedChanges: true,
      } as any);
      state.setShowMotionTimeline?.(true);
      state.setMotionCurrentTime?.(0);
      state.setMotionIsPlaying?.(true);
      return {
        success: true,
        summary: `Quantized ${quantizedCount} layer(s) to ${Math.round(input.bpm)} BPM (${beatSec}s/beat).`,
        didMutate: true,
        touchedLayerIds: layers.map((l) => l.id),
      };
    },
  });

  // 22e. create_motion_storyboard — Generate a complete multi-scene animated reel / promo storyboard
  registerStudioTool({
    name: 'create_motion_storyboard',
    label: 'Generating multi-scene motion graphics storyboard',
    description:
      'Creates a complete 2-5 scene animated motion graphics storyboard (Hook -> Reveal -> CTA) with kinetic typography, 3-stage Enter/Loop/Exit choreography, Virtual Camera, and Animated FX Overlays for Reels, TikTok, WhatsApp Status (9:16), Square (1:1), or YouTube (16:9).',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      title: z.string().min(2),
      style: z
        .enum(['church-glory', 'lagos-club', 'luxury-editorial', 'kinetic-promo', 'streetwear-hype', 'fintech-clean'])
        .optional(),
      format: z.enum(['9:16', '1:1', '16:9', '4:5']).optional(),
      bpm: z.number().min(60).max(200).optional(),
      scenes: z
        .array(
          z.object({
            title: z.string().min(1),
            subtitle: z.string().optional(),
            cta: z.string().optional(),
            durationSec: z.number().min(2).max(12).optional(),
            kineticText: z
              .enum(['none', 'mask-rise', 'word-pop', 'char-wave', 'typewriter', 'glitch-decode'])
              .optional(),
          })
        )
        .min(2)
        .max(5)
        .optional(),
    }),
    parameters: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string', description: 'Main event, campaign, or video title.' },
        style: {
          type: 'string',
          enum: ['church-glory', 'lagos-club', 'luxury-editorial', 'kinetic-promo', 'streetwear-hype', 'fintech-clean'],
        },
        format: { type: 'string', enum: ['9:16', '1:1', '16:9', '4:5'] },
        bpm: { type: 'number' },
        scenes: {
          type: 'array',
          description: 'Optional 2-5 custom scenes ({ title, subtitle, cta, durationSec, kineticText }).',
          items: {
            type: 'object',
            required: ['title'],
            properties: {
              title: { type: 'string' },
              subtitle: { type: 'string' },
              cta: { type: 'string' },
              durationSec: { type: 'number' },
              kineticText: {
                type: 'string',
                enum: ['none', 'mask-rise', 'word-pop', 'char-wave', 'typewriter', 'glitch-decode'],
              },
            },
          },
        },
      },
    },
    run: async (input) => {
      const { buildMotionGraphicsStoryboard } = await import('./aiDirector/aiMotionGraphicsEngine');
      const state = useStore.getState();
      const maxRight = Math.max(0, ...state.artboards.map((a) => (a.x || 0) + (a.width || 1080)));
      const {
        artboards: newScenes,
        style,
        bpm,
        totalDurationSec,
      } = buildMotionGraphicsStoryboard(
        {
          title: input.title,
          style: input.style,
          format: input.format || '9:16',
          bpm: input.bpm,
          scenes: input.scenes,
        },
        state.artboards.length > 0 ? maxRight + 140 : 0
      );
      state.saveToHistory?.();
      useStore.setState({
        artboards: [...state.artboards, ...newScenes],
        activeArtboardId: newScenes[0]?.id || state.activeArtboardId,
        hasUnsavedChanges: true,
      } as any);
      state.setShowMotionTimeline?.(true);
      state.setMotionCurrentTime?.(0);
      state.setMotionIsPlaying?.(true);
      return {
        success: true,
        summary: `Created ${newScenes.length}-scene "${style}" motion graphics storyboard (${totalDurationSec.toFixed(1)}s @ ${bpm} BPM).`,
        didMutate: true,
        touchedLayerIds: newScenes.flatMap((s) => s.layers.map((l) => l.id)),
        data: {
          sceneIds: newScenes.map((s) => s.id),
          style,
          bpm,
          totalDurationSec,
        },
      };
    },
  });

  // 23. ask_clarifying_questions
  registerStudioTool({
    name: 'ask_clarifying_questions',
    label: 'Checking creative direction',
    description:
      'Use ONLY when a request is genuinely ambiguous (e.g. multiple targets could match or a key business fact/style choice is missing). Pauses execution and shows 1 crisp question with 2-4 clickable options.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({
      question: z.string().min(4),
      quickReplies: z
        .array(
          z.object({
            label: z.string().min(1),
            prompt: z.string().min(1),
          })
        )
        .min(2)
        .max(4),
    }),
    parameters: {
      type: 'object',
      required: ['question', 'quickReplies'],
      properties: {
        question: { type: 'string', description: 'One concise, high-leverage creative question.' },
        quickReplies: {
          type: 'array',
          minItems: 2,
          maxItems: 4,
          items: {
            type: 'object',
            required: ['label', 'prompt'],
            properties: {
              label: { type: 'string', description: 'Short 2-5 word chip button label.' },
              prompt: { type: 'string', description: 'Full prompt sent when clicked.' },
            },
          },
        },
      },
    },
    run: async (input) => {
      return {
        success: true,
        summary: 'Requested clarification before editing.',
        didMutate: false,
        touchedLayerIds: [],
        clarification: {
          question: input.question,
          quickReplies: input.quickReplies.slice(0, 4),
        },
      };
    },
  });

  // 24. resize_artboard_smart
  registerStudioTool({
    name: 'resize_artboard_smart',
    label: 'Reflowing artboard dimensions',
    description:
      'Semantically resizes and reflows the active artboard to new target dimensions (e.g. 1080x1920 Story, 1920x1080 Banner, 1080x1350 Portrait) without distorting layers.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      width: z.number().min(200).max(4096),
      height: z.number().min(200).max(4096),
      name: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['width', 'height'],
      properties: {
        width: { type: 'number' },
        height: { type: 'number' },
        name: { type: 'string' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (typeof state.magicResize !== 'function') {
        return {
          success: false,
          summary: 'Smart resize unavailable.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'magicResize unavailable',
        };
      }
      state.magicResize(Math.round(input.width), Math.round(input.height), input.name);
      return {
        success: true,
        summary: `Smart-resized artboard to ${Math.round(input.width)}x${Math.round(input.height)}.`,
        didMutate: true,
        touchedLayerIds: [],
      };
    },
  });

  // 25. group_layers
  registerStudioTool({
    name: 'group_layers',
    label: 'Grouping canvas layers',
    description: 'Groups 2 or more layers together into a single movable group.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerIds: z.array(z.string().min(1)).min(2).max(30),
    }),
    parameters: {
      type: 'object',
      required: ['layerIds'],
      properties: {
        layerIds: { type: 'array', items: { type: 'string' }, minItems: 2 },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      state.setSelectedLayerIds?.(input.layerIds);
      state.groupSelected?.();
      return {
        success: true,
        summary: `Grouped ${input.layerIds.length} layers.`,
        didMutate: true,
        touchedLayerIds: input.layerIds,
      };
    },
  });

  // 26. ungroup_layers
  registerStudioTool({
    name: 'ungroup_layers',
    label: 'Ungrouping layers',
    description: 'Ungroups the selected or specified group layer.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (input.layerId) {
        state.setSelectedLayerIds?.([input.layerId]);
      }
      state.ungroupSelected?.();
      return {
        success: true,
        summary: 'Ungrouped selected layer group.',
        didMutate: true,
        touchedLayerIds: input.layerId ? [input.layerId] : [],
      };
    },
  });

  // 27. apply_clipping_mask
  registerStudioTool({
    name: 'apply_clipping_mask',
    label: 'Applying clipping mask',
    description: 'Clips a target layer (such as a photo) inside a shape mask layer, or clears an existing mask.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      targetLayerId: z.string().min(1),
      maskLayerId: z.string().nullable(),
    }),
    parameters: {
      type: 'object',
      required: ['targetLayerId', 'maskLayerId'],
      properties: {
        targetLayerId: { type: 'string' },
        maskLayerId: { type: ['string', 'null'] },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (typeof state.applyMask !== 'function') {
        return {
          success: false,
          summary: 'Masking unavailable.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'applyMask unavailable',
        };
      }
      state.applyMask(input.targetLayerId, input.maskLayerId);
      return {
        success: true,
        summary: input.maskLayerId
          ? `Clipped layer ${input.targetLayerId} to mask ${input.maskLayerId}.`
          : `Removed mask from ${input.targetLayerId}.`,
        didMutate: true,
        touchedLayerIds: [input.targetLayerId],
      };
    },
  });

  // 28. set_gradient_fill
  registerStudioTool({
    name: 'set_gradient_fill',
    label: 'Applying gradient fill',
    description: 'Applies a linear or radial multi-stop gradient to a shape, card, scrim, or display text layer.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      type: z.enum(['linear', 'radial']).optional(),
      angle: z.number().min(0).max(360).optional(),
      colors: z
        .array(
          z.object({
            color: z.string().min(3),
            position: z.number().min(0).max(100),
          })
        )
        .min(2)
        .max(6),
    }),
    parameters: {
      type: 'object',
      required: ['layerId', 'colors'],
      properties: {
        layerId: { type: 'string' },
        type: { type: 'string', enum: ['linear', 'radial'] },
        angle: { type: 'number', minimum: 0, maximum: 360 },
        colors: {
          type: 'array',
          minItems: 2,
          items: {
            type: 'object',
            required: ['color', 'position'],
            properties: {
              color: { type: 'string', description: 'Hex or rgba color stop.' },
              position: { type: 'number', description: 'Stop offset 0-100.' },
            },
          },
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const grad = {
        enabled: true,
        type: input.type || 'linear',
        angle: input.angle ?? 135,
        colors: input.colors,
      };
      state.updateLayer(input.layerId, { gradient: grad, backgroundGradient: grad } as any);
      return {
        success: true,
        summary: `Applied ${grad.type} gradient (${input.colors.length} stops) to ${input.layerId}.`,
        didMutate: true,
        touchedLayerIds: [input.layerId],
      };
    },
  });

  // 29. set_typography_style
  registerStudioTool({
    name: 'set_typography_style',
    label: 'Styling editorial typography',
    description:
      'Applies advanced typography controls: fontFamily, fontSize, fontWeight, letterSpacing, lineHeight, textTransform, textAlign, styleType (none/echo/neon/hollow/shadow/lift), curve, or outline stroke.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      fontFamily: z.string().optional(),
      fontSize: z.number().min(8).max(400).optional(),
      fontWeight: z.union([z.string(), z.number()]).optional(),
      letterSpacing: z.number().min(-10).max(60).optional(),
      lineHeight: z.number().min(0.7).max(3).optional(),
      textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
      textAlign: z.enum(['left', 'center', 'right']).optional(),
      styleType: z.enum(['none', 'echo', 'neon', 'hollow', 'shadow', 'lift']).optional(),
      curve: z.number().min(-100).max(100).optional(),
      color: z.string().optional(),
      autoFit: z.boolean().optional(),
      writingMode: z.enum(['horizontal-tb', 'vertical-rl']).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['layerId'],
      properties: {
        layerId: { type: 'string' },
        fontFamily: { type: 'string' },
        fontSize: { type: 'number' },
        fontWeight: { type: 'string' },
        letterSpacing: { type: 'number' },
        lineHeight: { type: 'number' },
        textTransform: { type: 'string', enum: ['none', 'uppercase', 'lowercase', 'capitalize'] },
        textAlign: { type: 'string', enum: ['left', 'center', 'right'] },
        styleType: { type: 'string', enum: ['none', 'echo', 'neon', 'hollow', 'shadow', 'lift'] },
        curve: { type: 'number', minimum: -100, maximum: 100 },
        color: { type: 'string' },
        autoFit: {
          type: 'boolean',
          description: 'Enable Dynamic Auto-Fit Text so fontSize automatically scales to fill the text box.',
        },
        writingMode: {
          type: 'string',
          enum: ['horizontal-tb', 'vertical-rl'],
          description: 'Use vertical-rl for vertical editorial spine/poster column text.',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const { layerId, ...rest } = input;
      const patch: Record<string, any> = {};
      for (const [k, v] of Object.entries(rest)) {
        if (v !== undefined) {
          patch[k] = k === 'fontWeight' ? String(v) : v;
        }
      }
      state.updateLayer(layerId, patch as Partial<Layer>);
      return {
        success: true,
        summary: `Updated typography styling on ${layerId}.`,
        didMutate: true,
        touchedLayerIds: [layerId],
      };
    },
  });

  // 30. apply_blend_and_filters
  registerStudioTool({
    name: 'apply_blend_and_filters',
    label: 'Applying blend mode & filters',
    description:
      'Sets blendMode (normal/multiply/screen/overlay/darken/lighten), opacity, color filters (brightness/contrast/saturation/grayscale/blur), or drop shadow on a layer.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      blendMode: z.enum(['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten']).optional(),
      opacity: z.number().min(0).max(1).optional(),
      filters: z
        .object({
          brightness: z.number().min(0).max(200).optional(),
          contrast: z.number().min(0).max(200).optional(),
          saturation: z.number().min(0).max(200).optional(),
          grayscale: z.number().min(0).max(100).optional(),
          blur: z.number().min(0).max(40).optional(),
        })
        .optional(),
      shadow: z
        .object({
          color: z.string(),
          blur: z.number().min(0).max(80),
          offsetX: z.number().min(-60).max(60),
          offsetY: z.number().min(-60).max(60),
        })
        .optional(),
    }),
    parameters: {
      type: 'object',
      required: ['layerId'],
      properties: {
        layerId: { type: 'string' },
        blendMode: { type: 'string', enum: ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten'] },
        opacity: { type: 'number', minimum: 0, maximum: 1 },
        filters: {
          type: 'object',
          properties: {
            brightness: { type: 'number' },
            contrast: { type: 'number' },
            saturation: { type: 'number' },
            grayscale: { type: 'number' },
            blur: { type: 'number' },
          },
        },
        shadow: {
          type: 'object',
          properties: {
            color: { type: 'string' },
            blur: { type: 'number' },
            offsetX: { type: 'number' },
            offsetY: { type: 'number' },
          },
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const patch: Record<string, any> = {};
      if (input.blendMode) {
        patch.blendMode = input.blendMode;
      }
      if (input.opacity !== undefined) {
        patch.opacity = input.opacity;
      }
      if (input.filters) {
        patch.filters = input.filters;
      }
      if (input.shadow) {
        patch.shadow = { enabled: true, ...input.shadow };
      }
      state.updateLayer(input.layerId, patch as Partial<Layer>);
      return {
        success: true,
        summary: `Applied visual effects to ${input.layerId}.`,
        didMutate: true,
        touchedLayerIds: [input.layerId],
      };
    },
  });

  // 31. apply_surface_fx
  registerStudioTool({
    name: 'apply_surface_fx',
    label: 'Applying metallic / surface FX',
    description:
      'Applies signature Kreathief SurfaceFX (liquid-chrome, gold-chrome, neon-glow, hard-shadow, or flat) to a display headline or shape.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      fx: z.enum(['liquid-chrome', 'gold-chrome', 'neon-glow', 'hard-shadow', 'flat']),
    }),
    parameters: {
      type: 'object',
      required: ['layerId', 'fx'],
      properties: {
        layerId: { type: 'string' },
        fx: { type: 'string', enum: ['liquid-chrome', 'gold-chrome', 'neon-glow', 'hard-shadow', 'flat'] },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const fxPatches: Record<string, Record<string, any>> = {
        'liquid-chrome': {
          metallicFinish: { enabled: true, style: 'silver', shine: 0.9 },
          gradient: {
            enabled: true,
            type: 'linear',
            angle: 135,
            colors: [
              { color: '#F8FAFC', position: 0 },
              { color: '#94A3B8', position: 45 },
              { color: '#E2E8F0', position: 75 },
              { color: '#475569', position: 100 },
            ],
          },
          shadow: { enabled: true, color: 'rgba(0,0,0,0.55)', blur: 18, offsetX: 0, offsetY: 6 },
        },
        'gold-chrome': {
          color: '#FDE047',
          metallicFinish: { enabled: true, style: 'gold', shine: 0.92 },
          gradient: {
            enabled: true,
            type: 'linear',
            angle: 135,
            colors: [
              { color: '#FEF08A', position: 0 },
              { color: '#D4AF37', position: 50 },
              { color: '#854D0E', position: 100 },
            ],
          },
          shadow: { enabled: true, color: 'rgba(133,77,14,0.5)', blur: 16, offsetX: 0, offsetY: 5 },
        },
        'neon-glow': {
          color: '#38BDF8',
          metallicFinish: undefined,
          gradient: undefined,
          shadow: { enabled: true, color: 'rgba(56,189,248,0.85)', blur: 24, offsetX: 0, offsetY: 0 },
        },
        'hard-shadow': {
          metallicFinish: undefined,
          shadow: { enabled: true, color: 'rgba(0,0,0,0.85)', blur: 0, offsetX: 6, offsetY: 6 },
        },
        flat: {
          metallicFinish: undefined,
          gradient: undefined,
          shadow: undefined,
        },
      };
      state.updateLayer(input.layerId, (fxPatches[input.fx] || fxPatches.flat) as Partial<Layer>);
      return {
        success: true,
        summary: `Applied ${input.fx} SurfaceFX to ${input.layerId}.`,
        didMutate: true,
        touchedLayerIds: [input.layerId],
      };
    },
  });

  // 32. run_brand_guardrails
  registerStudioTool({
    name: 'apply_collage_fx',
    label: 'Applying 2027 collage / print / bedazzle FX',
    description:
      'Applies 2027 tactile finishes: rhinestone or crystal-pave (bedazzled) to a text or shape layer; dither, halftone or xerox lo-fi print to an image; torn-edge paper rip to an image; tape, washi, staple or pin overlays pinned to an image; or clear to remove them.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      effect: z.enum([
        'rhinestone',
        'crystal-pave',
        'dither',
        'halftone',
        'xerox',
        'ink',
        'torn-edge',
        'tape',
        'washi',
        'staple',
        'pin',
        'clear',
      ]),
    }),
    parameters: {
      type: 'object',
      required: ['layerId', 'effect'],
      properties: {
        layerId: { type: 'string' },
        effect: {
          type: 'string',
          enum: [
            'rhinestone',
            'crystal-pave',
            'dither',
            'halftone',
            'xerox',
            'ink',
            'torn-edge',
            'tape',
            'washi',
            'staple',
            'pin',
            'clear',
          ],
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const layer = board?.layers.find((l) => l.id === input.layerId);
      if (!layer) {
        return {
          success: false,
          summary: `Layer ${input.layerId} not found on the active artboard.`,
          didMutate: false,
          touchedLayerIds: [],
        };
      }
      const effect = input.effect;
      const needsImage = ['dither', 'halftone', 'xerox', 'torn-edge', 'tape', 'washi', 'staple', 'pin'].includes(
        effect
      );
      if (needsImage && layer.type !== 'image') {
        return {
          success: false,
          summary: `${effect} needs an image layer; ${input.layerId} is ${layer.type}.`,
          didMutate: false,
          touchedLayerIds: [],
        };
      }

      if (effect === 'rhinestone' || effect === 'crystal-pave') {
        if (layer.type === 'image' || layer.type === 'group' || layer.type === 'adjustment') {
          return {
            success: false,
            summary: 'Rhinestones apply to text or shape layers.',
            didMutate: false,
            touchedLayerIds: [],
          };
        }
        const fontSize = layer.type === 'text' ? (layer as any).fontSize : undefined;
        state.updateLayer(input.layerId, {
          surfaceEffect: {
            enabled: true,
            preset: effect,
            intensity: 1.1,
            scale: layer.type === 'text' ? defaultGemPitchForFontSize(fontSize) : 10,
          },
        } as Partial<Layer>);
      } else if (effect === 'dither' || effect === 'halftone' || effect === 'xerox' || effect === 'ink') {
        const defaults: Record<PrintEffectMode, Record<string, number>> = {
          dither: { cellSize: 3, contrast: 1.1, levels: 2 },
          halftone: { cellSize: 7, contrast: 1.1, angle: 45 },
          xerox: { contrast: 1.6, noise: 0.45 },
          ink: { contrast: 1.35, noise: 0.55 },
        };
        state.updateLayer(input.layerId, {
          printEffect: { enabled: true, mode: effect, seed: Math.floor(Math.random() * 100000), ...defaults[effect] },
        } as Partial<Layer>);
      } else if (effect === 'torn-edge') {
        state.updateLayer(input.layerId, {
          tornEdge: {
            enabled: true,
            roughness: 0.55,
            paperBorder: 6,
            shadow: true,
            seed: Math.floor(Math.random() * 100000),
          },
        } as Partial<Layer>);
      } else if (effect === 'clear') {
        const patch: Record<string, unknown> = { printEffect: undefined, tornEdge: undefined };
        const preset = (layer as any).surfaceEffect?.preset;
        if (preset === 'rhinestone' || preset === 'crystal-pave') {
          patch.surfaceEffect = undefined;
        }
        state.updateLayer(input.layerId, patch as Partial<Layer>);
      } else {
        const overlays = buildCollageOverlaysForImage(layer as ImageLayer, [effect]);
        for (const overlay of overlays) {
          state.addLayer(overlay);
        }
        return {
          success: true,
          summary: `Pinned ${input.layerId} with ${effect}.`,
          didMutate: overlays.length > 0,
          touchedLayerIds: [input.layerId, ...overlays.map((o) => o.id)],
        };
      }
      return {
        success: true,
        summary: `Applied ${effect} to ${input.layerId}.`,
        didMutate: true,
        touchedLayerIds: [input.layerId],
      };
    },
  });

  // 33. run_brand_guardrails
  registerStudioTool({
    name: 'run_brand_guardrails',
    label: 'Checking Brand Kit guardrails',
    description:
      'Audits the active artboard against active Brand Kit guardrails (forbidden words, forbidden colors, logo safe zones) and reports violations.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({}),
    parameters: { type: 'object', properties: {} },
    run: async () => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const kit =
        state.activeBrandKitId && state.useBrandInPrompts !== false
          ? (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || null
          : null;
      if (!board || !kit) {
        return {
          success: true,
          summary: 'No active Brand Kit configured; skipped guardrail audit.',
          didMutate: false,
          touchedLayerIds: [],
          data: { passed: true, violations: [] },
        };
      }
      const audit = auditArtboardAgainstBrandKit(board, kit);
      return {
        success: true,
        summary: audit.passed
          ? `Passed "${kit.name}" brand guardrails (${audit.score}/100).`
          : `Found ${audit.violations.length} brand guardrail violation(s) (${audit.score}/100).`,
        didMutate: false,
        touchedLayerIds: [],
        data: audit,
      };
    },
  });

  // 33. generate_bespoke_svg
  registerStudioTool({
    name: 'generate_bespoke_svg',
    label: 'Generating bespoke vector SVG',
    description:
      'Generates a bespoke editable SVG illustration/emblem via Recraft Vector (not a stock UI icon) and places it onto the canvas.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      prompt: z.string().min(4),
      name: z.string().optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().min(32).optional(),
      height: z.number().min(32).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['prompt'],
      properties: {
        prompt: { type: 'string', description: 'Clean vector illustration description (no text).' },
        name: { type: 'string' },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const { aiModelsService } = await import('./aiModelsService');
      const svg = await aiModelsService.generateVectorRecraft(
        `${input.prompt}. Clean scalable vector graphic, zero text, zero watermark.`
      );
      if (!svg) {
        return {
          success: false,
          summary: 'Vector generation returned empty.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'Empty vector',
        };
      }
      const { sanitizeImportedSvg } = await import('../utils/svgSanitize');
      const safeSvg = svg.trim().startsWith('<svg') ? sanitizeImportedSvg(svg) : svg;
      const src = safeSvg.startsWith('<svg')
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}`
        : safeSvg;
      const newLayer: any = {
        id: generateLayerId('img'),
        type: 'image',
        name: input.name || 'Vector Artwork',
        src,
        x: Math.round(input.x ?? 120),
        y: Math.round(input.y ?? 120),
        width: Math.round(input.width ?? 360),
        height: Math.round(input.height ?? 360),
        opacity: 1,
        rotation: 0,
        locked: false,
        visible: true,
      };
      state.addLayer(newLayer);
      return {
        success: true,
        summary: `Generated bespoke vector artwork "${newLayer.name}".`,
        didMutate: true,
        touchedLayerIds: [newLayer.id],
        data: { layerId: newLayer.id },
      };
    },
  });

  // 34. edit_image_region
  registerStudioTool({
    name: 'edit_image_region',
    label: 'Editing / inpainting image',
    description:
      'Remixes an image layer with an AI prompt, erases an unwanted object, or outpaints/expands its borders to a new aspect ratio.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      mode: z.enum(['remix', 'erase', 'outpaint']),
      prompt: z.string().optional(),
      targetAspectRatio: z.enum(['16:9', '9:16', '4:5', '1:1']).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['layerId', 'mode'],
      properties: {
        layerId: { type: 'string' },
        mode: { type: 'string', enum: ['remix', 'erase', 'outpaint'] },
        prompt: { type: 'string', description: 'Object to erase or visual remix instruction.' },
        targetAspectRatio: { type: 'string', enum: ['16:9', '9:16', '4:5', '1:1'] },
      },
    },
    run: async (input) => {
      const state = useStore.getState() as any;
      if (input.mode === 'erase' && typeof state.onMagicErase === 'function') {
        await state.onMagicErase(input.layerId, input.prompt || 'unwanted object');
        return {
          success: true,
          summary: `Erased "${input.prompt || 'object'}" from ${input.layerId}.`,
          didMutate: true,
          touchedLayerIds: [input.layerId],
        };
      }
      if (input.mode === 'outpaint' && typeof state.onMagicExpand === 'function') {
        await state.onMagicExpand(input.layerId, input.targetAspectRatio || '16:9', input.prompt);
        return {
          success: true,
          summary: `Expanded image ${input.layerId} to ${input.targetAspectRatio || '16:9'}.`,
          didMutate: true,
          touchedLayerIds: [input.layerId],
        };
      }
      if (typeof state.onRemix === 'function') {
        await state.onRemix(input.layerId, input.prompt || 'enhance studio lighting and crisp editorial detail');
        return {
          success: true,
          summary: `Remixed image layer ${input.layerId}.`,
          didMutate: true,
          touchedLayerIds: [input.layerId],
        };
      }
      return {
        success: false,
        summary: 'Image editing handler unavailable.',
        didMutate: false,
        touchedLayerIds: [],
        error: 'Handler unavailable',
      };
    },
  });

  // 35. compose_3d_mockup
  registerStudioTool({
    name: 'compose_3d_mockup',
    label: 'Launching 3D Mockup Studio',
    description:
      'Opens Kreathief 3D Mockup Studio with the current active artboard staged for photorealistic packaging, apparel, or device presentation.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({}),
    parameters: { type: 'object', properties: {} },
    run: async () => {
      const state = useStore.getState();
      state.setActiveTab?.(NavTab.MOCKUP);
      return {
        success: true,
        summary: 'Opened 3D Mockup Studio with your active artboard ready to apply.',
        didMutate: false,
        touchedLayerIds: [],
      };
    },
  });

  // 36. export_deliverable
  registerStudioTool({
    name: 'export_deliverable',
    label: 'Preparing deliverable export',
    description:
      'Opens the production Export dialog (PNG, 4K, SVG, CMYK Print PDF, PSD) for the user to download their finished deliverable.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({
      formatHint: z.enum(['png', 'jpg', 'svg', 'pdf', 'cmyk', 'psd']).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        formatHint: { type: 'string', enum: ['png', 'jpg', 'svg', 'pdf', 'cmyk', 'psd'] },
      },
    },
    run: async (input) => {
      const state = useStore.getState() as any;
      state.setShowExportModal?.(true);
      return {
        success: true,
        summary: `Opened production Export panel${input.formatHint ? ` (${input.formatHint.toUpperCase()} ready)` : ''}.`,
        didMutate: false,
        touchedLayerIds: [],
      };
    },
  });

  // 39. edit_by_semantic_role (P2 Creative IR role-aware document operation)
  const SEMANTIC_ROLES = [
    'background',
    'cta_button',
    'cta_label',
    'hero_badge',
    'footer_meta',
    'headline',
    'subheadline',
    'media_focal',
    'offer_card',
    'decorative',
  ] as const;

  registerStudioTool({
    name: 'edit_by_semantic_role',
    label: 'Editing by semantic role',
    description:
      'Applies a structured Creative IR update to every layer matching a semantic role (e.g. headline, subheadline, cta_button, cta_label, hero_badge, media_focal, footer_meta, background) while strictly respecting protected and locked layers.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      role: z.enum(SEMANTIC_ROLES),
      updates: z.record(z.string(), z.any()),
    }),
    parameters: {
      type: 'object',
      required: ['role', 'updates'],
      properties: {
        role: {
          type: 'string',
          enum: [...SEMANTIC_ROLES],
          description: 'Semantic role from inspect_canvas (`semanticRole`).',
        },
        updates: {
          type: 'object',
          description:
            'Properties to apply (e.g. text, color, fill, fontFamily, fontSize, fontWeight, x, y, width, height, opacity, rotation, cornerRadius, letterSpacing, lineHeight).',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard found.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const beforeLayers = (board.layers || []).map((l) => ({ ...l }));
      const normalizedUpdates = { ...input.updates };
      if (normalizedUpdates.fill && !normalizedUpdates.color) {
        normalizedUpdates.color = normalizedUpdates.fill;
      }

      const bundle = artboardToCreativeIR(board);
      const opRes = applyDocumentOperation(bundle.ir, bundle.intentGraph, {
        type: 'update_by_role',
        role: input.role,
        patch: normalizedUpdates as Partial<Layer>,
      });

      if (!opRes.applied) {
        return {
          success: false,
          summary: opRes.reason || `Could not edit role "${input.role}".`,
          didMutate: false,
          touchedLayerIds: [],
          error: opRes.reason,
        };
      }

      const touched = bundle.intentGraph.nodes.filter((n) => n.role === input.role).map((n) => n.layerId);
      let nextLayers = projectIRToArtboard(opRes.ir).layers;
      const canvasDims = { width: board.width || 1080, height: board.height || 1080 };
      const extraNotes: string[] = [];

      const lockedProduct = (state as any).lockedProductReference;
      if (lockedProduct) {
        const guarded = guardLockedProductMutations(nextLayers, canvasDims, lockedProduct);
        if (guarded.protected) {
          nextLayers = guarded.layers;
          extraNotes.push(...guarded.adjustments);
        }
      }

      const reflowed = autoReflowSiblingsAfterTextEdit(beforeLayers, nextLayers, touched, canvasDims);
      if (reflowed.reflowedLayerIds.length > 0) {
        nextLayers = reflowed.layers;
        for (const rid of reflowed.reflowedLayerIds) {
          if (!touched.includes(rid)) {
            touched.push(rid);
          }
        }
        extraNotes.push(...reflowed.adjustments);
      }

      if (typeof state.setLayers === 'function') {
        state.setLayers(nextLayers);
      } else {
        for (const id of touched) {
          state.updateLayer(id, normalizedUpdates as Partial<Layer>);
        }
      }

      return {
        success: true,
        summary: `Updated ${touched.length} "${input.role}" layer(s).${extraNotes.length ? ` ${extraNotes.join(' ')}` : ''}`,
        didMutate: true,
        touchedLayerIds: touched,
        data: { role: input.role, updatedIds: touched, reflowNotes: extraNotes },
      };
    },
  });

  // 28. edit_image_with_nb3 — Flagship Google Nano Banana 3 prompt-driven hex-exact editing & relighting
  registerStudioTool({
    name: 'edit_image_with_nb3',
    label: 'Editing image with AI',
    description:
      'Edits an existing ImageLayer on the active artboard using Google Nano Banana 3 (hex-exact recoloring, studio relighting, background/scene replacement, material swaps, or object cleanup while preserving product labels and composition).',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      instruction: z.string().min(3),
      referenceImageUrl: z.string().optional(),
      resolution: z.enum(['1K', '2K', '4K']).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'ID of the ImageLayer to edit with Nano Banana 3.' },
        instruction: {
          type: 'string',
          description:
            'Specific visual edit instruction, including exact hex colors if recoloring or exact text replacements (e.g. "Recolor the jacket to #D4AF37 and add crisp studio rim lighting while preserving the logo").',
        },
        referenceImageUrl: {
          type: 'string',
          description: 'Optional 2nd reference image URL for multi-image lighting, material, or style transfer.',
        },
        resolution: {
          type: 'string',
          enum: ['1K', '2K', '4K'],
          description: 'Optional target output resolution.',
        },
      },
      required: ['layerId', 'instruction'],
    },
    run: async (input) => {
      const board = getActiveArtboard();
      const target = board?.layers.find((l) => l.id === input.layerId && l.type === 'image') as ImageLayer | undefined;
      if (!board || !target || !target.src) {
        return {
          success: false,
          summary: `Image layer "${input.layerId}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Image layer not found',
        };
      }
      const [{ aiModelsService }, { persistTemporaryMediaUrl }] = await Promise.all([
        import('./aiModelsService'),
        import('./assetPersistenceService'),
      ]);
      const sources = input.referenceImageUrl ? [target.src, input.referenceImageUrl] : target.src;
      const editedUrl = await aiModelsService.editImageWithNB3(sources, input.instruction, {
        ...(input.resolution ? { resolution: input.resolution } : {}),
      });
      if (!editedUrl) {
        return {
          success: false,
          summary: 'AI image edit returned no image.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No image returned',
        };
      }
      const persisted = await persistTemporaryMediaUrl(editedUrl, {
        folder: 'nb3-edits',
      }).catch(() => editedUrl);
      const state = useStore.getState();
      state.saveToHistory?.();
      state.updateLayer(target.id, { src: persisted } as Partial<Layer>);
      return {
        success: true,
        summary: `Applied AI edit to "${target.name || target.id}".`,
        didMutate: true,
        touchedLayerIds: [target.id],
        data: { layerId: target.id, src: persisted },
      };
    },
  });

  // 29. decompose_image_with_nb3 — Explode any flat ImageLayer into editable NB3 SVG vector+text layers or RGBA cutouts
  registerStudioTool({
    name: 'decompose_image_with_nb3',
    label: 'Decomposing image into editable layers',
    description:
      'Explodes a flat ImageLayer into live editable native Kreathief layers using Google Nano Banana 3: mode="svg" emits compiled W3C vector paths, nested groups, and editable TextLayers (Universal SVG Compiler 2.0); mode="rgba" splits foreground/midground/background transparent RGBA cutouts.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 3,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      mode: z.enum(['svg', 'rgba']).optional(),
      prompt: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'ID of the ImageLayer to decompose.' },
        mode: {
          type: 'string',
          enum: ['svg', 'rgba'],
          description: 'svg (default): live editable vector + text layers; rgba: separated transparent RGBA cutouts.',
        },
        prompt: { type: 'string', description: 'Optional structural guidance for Nano Banana 3 layering.' },
      },
      required: ['layerId'],
    },
    run: async (input) => {
      const board = getActiveArtboard();
      const target = board?.layers.find((l) => l.id === input.layerId && l.type === 'image') as ImageLayer | undefined;
      if (!board || !target || !target.src) {
        return {
          success: false,
          summary: `Image layer "${input.layerId}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Image layer not found',
        };
      }
      const mode = input.mode || 'svg';
      const state = useStore.getState();

      if (mode === 'svg') {
        const [{ aiModelsService }, { compileSvgToKreathiefLayers }] = await Promise.all([
          import('./aiModelsService'),
          import('./svgDocumentCompiler'),
        ]);
        const svgText = await aiModelsService.generateLayeredSvgWithNB3(target.src, input.prompt);
        if (!svgText) {
          return {
            success: false,
            summary: 'AI vector layering returned empty SVG.',
            didMutate: false,
            touchedLayerIds: [],
            error: 'Empty SVG output',
          };
        }
        const compiled = compileSvgToKreathiefLayers(
          svgText,
          target.width || board.width || 1080,
          target.height || board.height || 1080,
          {
            modelId: 'nano-banana-3-svg',
          }
        );
        const ox = target.x || 0;
        const oy = target.y || 0;
        const newLayers: Layer[] = (compiled.layers || []).map((l: Layer) =>
          ox || oy ? ({ ...l, x: (l.x || 0) + ox, y: (l.y || 0) + oy } as Layer) : l
        );
        if (newLayers.length === 0) {
          return {
            success: false,
            summary: 'Compiled vector layers produced 0 editable layers.',
            didMutate: false,
            touchedLayerIds: [],
            error: 'No layers compiled',
          };
        }
        state.saveToHistory?.();
        const idx = board.layers.findIndex((l) => l.id === target.id);
        const nextLayers = [...board.layers.slice(0, idx), ...newLayers, ...board.layers.slice(idx + 1)];
        state.setLayers?.(nextLayers);
        return {
          success: true,
          summary: `Decomposed "${target.name || target.id}" into ${newLayers.length} native editable vector layer(s).`,
          didMutate: true,
          touchedLayerIds: newLayers.map((l: Layer) => l.id),
          data: { layerCount: newLayers.length, mode: 'svg' },
        };
      }

      const { explodeImageToEditableLayers } = await import('./hybridLayerExploder');
      const exploded = await explodeImageToEditableLayers(target, {
        mode: 'full',
        numLayers: 4,
        decomposeProvider: 'nano-banana-3',
      });
      const built: Layer[] = [
        ...(exploded.backgroundLayer ? [exploded.backgroundLayer] : []),
        ...(exploded.objectLayers || []),
        ...(exploded.shapeLayers || []),
        ...(exploded.textLayers || []),
      ];
      if (built.length === 0) {
        return {
          success: false,
          summary: 'AI layer decomposition returned no layers.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No layers returned',
        };
      }
      state.saveToHistory?.();
      const idx = board.layers.findIndex((l) => l.id === target.id);
      const nextLayers = [...board.layers.slice(0, idx), ...built, ...board.layers.slice(idx + 1)];
      state.setLayers?.(nextLayers);
      return {
        success: true,
        summary: `Decomposed "${target.name || target.id}" into ${built.length} editable layer(s).`,
        didMutate: true,
        touchedLayerIds: built.map((l: Layer) => l.id),
        data: { layerCount: built.length, mode: 'rgba' },
      };
    },
  });

  // 30. upsample_image_4k_nb3 — Prepress 2x/4x upsampling via Google Nano Banana 3
  registerStudioTool({
    name: 'upsample_image_4k_nb3',
    label: 'Upsampling image to 4K',
    description:
      'Upsamples an ImageLayer to high-resolution prepress quality (2x or 4x) using Google Nano Banana 3 Upsample while preserving fine typography, textures, and packaging labels.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      scaleFactor: z.number().min(2).max(4).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'ID of the ImageLayer to upsample.' },
        scaleFactor: { type: 'number', description: 'Upsample multiplier: 2 (default) or 4.' },
      },
      required: ['layerId'],
    },
    run: async (input) => {
      const board = getActiveArtboard();
      const target = board?.layers.find((l) => l.id === input.layerId && l.type === 'image') as ImageLayer | undefined;
      if (!board || !target || !target.src) {
        return {
          success: false,
          summary: `Image layer "${input.layerId}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Image layer not found',
        };
      }
      const [{ aiModelsService }, { persistTemporaryMediaUrl }] = await Promise.all([
        import('./aiModelsService'),
        import('./assetPersistenceService'),
      ]);
      const upsampled = await aiModelsService.upsampleWithNB3(target.src, input.scaleFactor === 4 ? '8K' : '4K');
      if (!upsampled) {
        return {
          success: false,
          summary: 'AI 4K upsampling returned no image.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'Upsample failed',
        };
      }
      const persisted = await persistTemporaryMediaUrl(upsampled, {
        folder: 'upscaled-assets',
      }).catch(() => upsampled);
      const state = useStore.getState();
      state.saveToHistory?.();
      state.updateLayer(target.id, { src: persisted } as Partial<Layer>);
      return {
        success: true,
        summary: `Upsampled "${target.name || target.id}" (${input.scaleFactor === 4 ? '4x' : '2x'}).`,
        didMutate: true,
        touchedLayerIds: [target.id],
        data: { layerId: target.id, src: persisted },
      };
    },
  });

  // 31. harmonize_palette_from_hero — Sample dominant/accent pigments from the hero photo and harmonize UI accents
  registerStudioTool({
    name: 'harmonize_palette_from_hero',
    label: 'Harmonizing colors from hero image',
    description:
      'Samples the dominant, surface, and high-chroma accent pigments directly from the hero ImageLayer on the active artboard, then harmonizes CTA buttons, accent badges/shapes, and artboard background with WCAG AA contrast.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().optional(),
      updateBackground: z.boolean().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: {
          type: 'string',
          description: 'Optional ImageLayer ID to sample pigments from (defaults to hero image).',
        },
        updateBackground: {
          type: 'boolean',
          description: 'When true, also harmonize the artboard background ground color to the sampled surface pigment.',
        },
      },
    },
    run: async (input) => {
      const board = getActiveArtboard();
      if (!board || board.layers.length === 0) {
        return {
          success: false,
          summary: 'No active artboard layers to harmonize.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'Empty artboard',
        };
      }
      const heroImg = (
        input.layerId
          ? board.layers.find((l) => l.id === input.layerId && l.type === 'image')
          : board.layers.find((l) => l.type === 'image' && (l as ImageLayer).src)
      ) as ImageLayer | undefined;
      if (!heroImg?.src) {
        return {
          success: false,
          summary: 'No image layer found on the active artboard to sample colors from.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No image layer found',
        };
      }
      const inspection = await inspectVisualAsset(heroImg.src, board.width || 1080, board.height || 1080);
      const sampled = inspection?.sampledPalette;
      if (!sampled) {
        return {
          success: false,
          summary: 'Could not sample pigments from the hero image.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'Color sampling failed',
        };
      }

      const state = useStore.getState();
      state.saveToHistory?.();
      const accentLum = getRelativeLuminanceFromHex(sampled.accentHex);
      const onAccentText = contrastRatio(accentLum, 1) >= contrastRatio(accentLum, 0) ? '#FFFFFF' : '#0A0A0C';
      const touched: string[] = [];

      const nextLayers = board.layers.map((l) => {
        if (l.locked) {
          return l;
        }
        const nameLower = String(l.name || '').toLowerCase();
        if (
          (l.type === 'rectangle' || l.type === 'circle' || l.type === 'path') &&
          /cta|button|badge|pill|accent|tag|price|divider/i.test(nameLower)
        ) {
          touched.push(l.id);
          return { ...l, color: sampled.accentHex } as Layer;
        }
        if (l.type === 'text' && /cta|button|badge|pill/i.test(nameLower)) {
          touched.push(l.id);
          return { ...l, color: onAccentText } as Layer;
        }
        return l;
      });

      if (touched.length > 0) {
        state.setLayers?.(nextLayers);
      }
      if (input.updateBackground && typeof (state as any).setCanvasBackgroundColor === 'function') {
        (state as any).setCanvasBackgroundColor(sampled.surfaceHex);
      }

      return {
        success: true,
        summary: `Sampled hero pigments (accent ${sampled.accentHex}, surface ${sampled.surfaceHex}) and harmonized ${touched.length} accent/CTA layer(s).`,
        didMutate: touched.length > 0 || Boolean(input.updateBackground),
        touchedLayerIds: touched,
        data: { sampledPalette: sampled, updatedLayerIds: touched },
      };
    },
  });

  // 32. generate_new_directions — Escape hatch to launch full 3-direction artboard generation from Copilot mode
  registerStudioTool({
    name: 'generate_new_directions',
    label: 'Generating fresh artboard directions',
    description:
      'Launches the full Kreathief multi-direction Design Orchestrator to stage 3 distinct, fully editable artboard concepts side by side. Use ONLY when the user asks to create a brand-new design or start over from scratch.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 3,
    mutatesCanvas: true,
    inputSchema: z.object({
      brief: z.string().min(4),
    }),
    parameters: {
      type: 'object',
      properties: {
        brief: {
          type: 'string',
          description: 'Complete creative brief describing the new design concept, subject, tone, and copy.',
        },
      },
      required: ['brief'],
    },
    run: async (input) => {
      const state = useStore.getState();
      if (typeof state.runAgenticWorkflow !== 'function') {
        return {
          success: false,
          summary: 'Multi-direction generator is unavailable.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'Orchestrator unavailable',
        };
      }
      await state.runAgenticWorkflow(input.brief);
      const count = (useStore.getState().agentVariants || []).length;
      return {
        success: true,
        summary:
          count > 0
            ? `Staged ${count} fresh editable artboard direction(s) on the canvas.`
            : 'Started multi-direction design workflow.',
        didMutate: count > 0,
        touchedLayerIds: [],
        data: { directionCount: count },
      };
    },
  });

  // 33. search_studio_3d_assets — Zero-cost instant search across 440+ pre-rendered NB3 transparent 3D cutouts + cloud R2/Supabase catalog
  registerStudioTool({
    name: 'search_studio_3d_assets',
    label: 'Searching Studio 3D cutouts',
    description:
      "Instantly searches Kreathief's library of 440+ pre-rendered Nano Banana 3 transparent WebP 3D cutouts (Christmas, New Year 2027, Streetwear, Album Art, Y2K Chrome, Crypto, Fintech, AI, Creator, Food, Beauty, Real Estate, Afrobeats) plus cloud-hosted studio assets. ALWAYS call this before generate_image_asset when the user asks to add a 3D object, prop, holiday ornament, or cutout — it is instant and costs 0 AI credits.",
    permissionLevel: 'safe',
    baseCostEstimate: 0,
    mutatesCanvas: false,
    inputSchema: z.object({
      query: z.string().min(1),
      limit: z.number().min(1).max(20).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description:
            'Search keywords for the 3D cutout (e.g., "christmas gift box", "chrome headphones", "gold bitcoin", "streetwear hoodie", "champagne flute").',
        },
        limit: {
          type: 'number',
          description: 'Maximum number of matching cutouts to return (default 8).',
        },
      },
      required: ['query'],
    },
    run: async (input) => {
      const hits = await searchStudio3DAssets(input.query, input.limit ?? 8);
      return {
        success: true,
        summary:
          hits.length > 0
            ? `Found ${hits.length} pre-rendered NB3 3D cutout(s) matching "${input.query}".`
            : `No pre-rendered NB3 3D cutout matched "${input.query}". You can generate a custom one with generate_image_asset.`,
        didMutate: false,
        touchedLayerIds: [],
        data: {
          count: hits.length,
          assets: hits.map((h) => ({
            id: h.id,
            name: h.name,
            src: h.src,
            packTitle: h.packTitle,
            source: h.source,
          })),
        },
      };
    },
  });

  // 34. add_studio_3d_asset — Place a pre-rendered transparent NB3 3D cutout onto the active artboard
  registerStudioTool({
    name: 'add_studio_3d_asset',
    label: 'Placing Studio 3D cutout',
    description:
      'Places a transparent Nano Banana 3 studio 3D cutout (returned by search_studio_3d_assets) directly onto the active artboard as an editable transparent image layer with zero generation delay and zero credit cost.',
    permissionLevel: 'safe',
    baseCostEstimate: 0,
    mutatesCanvas: true,
    inputSchema: z.object({
      assetId: z.string().min(1).optional(),
      src: z.string().min(1).optional(),
      name: z.string().optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().min(32).max(4000).optional(),
      height: z.number().min(32).max(4000).optional(),
      rotation: z.number().optional(),
      opacity: z.number().min(0).max(1).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        assetId: {
          type: 'string',
          description: 'The asset id returned by search_studio_3d_assets (e.g., "nb3-xmas-velvet-gift").',
        },
        src: {
          type: 'string',
          description: 'Optional direct URL/path returned by search_studio_3d_assets if not using assetId.',
        },
        name: { type: 'string', description: 'Optional display name for the layer.' },
        x: { type: 'number', description: 'X position in artboard pixels (defaults to centered).' },
        y: { type: 'number', description: 'Y position in artboard pixels (defaults to centered).' },
        width: { type: 'number', description: 'Width in pixels (default 320).' },
        height: { type: 'number', description: 'Height in pixels (default matches width).' },
        rotation: { type: 'number', description: 'Optional rotation in degrees.' },
        opacity: { type: 'number', description: 'Optional opacity from 0 to 1.' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const boardW = board?.width || state.canvasSize?.width || 1080;
      const boardH = board?.height || state.canvasSize?.height || 1080;

      const resolved = input.assetId ? findStudio3DAssetById(input.assetId) : null;
      const finalSrc = resolved?.src || input.src;
      if (!finalSrc) {
        return {
          success: false,
          summary: 'Provide a valid assetId or src from search_studio_3d_assets.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'Missing assetId/src',
        };
      }

      const w = Math.round(input.width ?? Math.min(360, Math.round(boardW * 0.34)));
      const h = Math.round(input.height ?? w);
      const x = Math.round(input.x ?? (boardW - w) / 2);
      const y = Math.round(input.y ?? (boardH - h) / 2);

      const newLayer: any = {
        id: generateLayerId('img'),
        type: 'image',
        name: input.name || resolved?.name || 'NB3 3D Cutout',
        src: finalSrc,
        x,
        y,
        width: w,
        height: h,
        opacity: input.opacity ?? 1,
        rotation: input.rotation ?? 0,
        locked: false,
        visible: true,
      };
      state.addLayer(newLayer);
      return {
        success: true,
        summary: `Placed transparent 3D cutout "${newLayer.name}" (${w}x${h}) at (${x}, ${y}).`,
        didMutate: true,
        touchedLayerIds: [newLayer.id],
        data: { layerId: newLayer.id, assetId: resolved?.id || input.assetId || null, src: finalSrc },
      };
    },
  });

  // 35. harmonize_layer_with_scene — 1-click NB3 Generative Harmonize matching lighting, shadows, and color grade to the background scene
  registerStudioTool({
    name: 'harmonize_layer_with_scene',
    label: 'Harmonizing subject with scene',
    description:
      "Matches a foreground image/cutout layer's ambient lighting, rim highlights, shadows, and color grading seamlessly to the background layers behind it using Nano Banana 3 while keeping identity and packaging labels locked.",
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'ID of the foreground image layer to harmonize with the scene.' },
      },
      required: ['layerId'],
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const target = board?.layers.find((l) => l.id === input.layerId && l.type === 'image') as ImageLayer | undefined;
      if (!target || !target.src) {
        return {
          success: false,
          summary: `Image layer "${input.layerId}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Layer not found',
        };
      }
      const { src, usedBackdropReference } = await harmonizeLayerWithScene(
        target,
        board,
        state.canvasBackgroundColor || '#0E1015'
      );
      state.saveToHistory?.();
      state.updateLayer(target.id, { src } as any);
      return {
        success: true,
        summary: `Harmonized "${target.name}" to match the ${usedBackdropReference ? 'background scene lighting and shadows' : 'canvas ambient palette'}.`,
        didMutate: true,
        touchedLayerIds: [target.id],
        data: { layerId: target.id, src, usedBackdropReference },
      };
    },
  });

  // 36. relight_image_with_nb3 — Physical AI Relight with custom light direction, hex color tint, and intensity
  registerStudioTool({
    name: 'relight_image_with_nb3',
    label: 'Relighting image with AI',
    description:
      'Physically relights an image layer with a directional key/rim light at normalized position (x: 0..1, y: 0..1), custom hex color tint, and intensity (10-100) via Nano Banana 3.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      x: z.number().min(0).max(1).default(0.2),
      y: z.number().min(0).max(1).default(0.2),
      color: z.string().default('#F59E0B'),
      intensity: z.number().min(10).max(100).default(70),
      ambientTone: z.enum(['neutral', 'warm', 'cool', 'dramatic']).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'ID of the image layer to relight.' },
        x: { type: 'number', description: 'Normalized horizontal light origin (0=left, 0.5=center, 1=right).' },
        y: { type: 'number', description: 'Normalized vertical light origin (0=top, 0.5=mid, 1=bottom).' },
        color: { type: 'string', description: 'Hex light color tint (e.g., #F59E0B golden, #22D3EE cyan).' },
        intensity: { type: 'number', description: 'Lighting intensity from 10 to 100.' },
        ambientTone: { type: 'string', enum: ['neutral', 'warm', 'cool', 'dramatic'] },
      },
      required: ['layerId'],
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const target = board?.layers.find((l) => l.id === input.layerId && l.type === 'image') as ImageLayer | undefined;
      if (!target || !target.src) {
        return {
          success: false,
          summary: `Image layer "${input.layerId}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Layer not found',
        };
      }
      const relitUrl = await relightImageWithNB3(target.src, {
        enabled: true,
        x: input.x,
        y: input.y,
        color: input.color,
        intensity: input.intensity,
        ambientTone: input.ambientTone || 'neutral',
      });
      state.saveToHistory?.();
      state.updateLayer(target.id, { src: relitUrl, relight: undefined } as any);
      return {
        success: true,
        summary: `Applied AI studio relight (${input.color} at ${input.intensity}%) to "${target.name}".`,
        didMutate: true,
        touchedLayerIds: [target.id],
        data: { layerId: target.id, src: relitUrl },
      };
    },
  });

  // 37. rotate_object_with_nb3 — True 3D camera/object angle turn via Nano Banana 3
  registerStudioTool({
    name: 'rotate_object_with_nb3',
    label: 'Rotating object angle in 3D',
    description:
      'Turns a subject or product image into a new 3D angle (left-3-4, right-3-4, side-left, side-right, top-down, low-hero, floating-tilt) via Nano Banana 3 while preserving logos, labels, and optional transparent background.',
    permissionLevel: 'cost_incurring',
    baseCostEstimate: 2,
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      angle: z.enum(['left-3-4', 'right-3-4', 'side-left', 'side-right', 'top-down', 'low-hero', 'floating-tilt']),
      preserveTransparency: z.boolean().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'ID of the image layer to rotate in 3D.' },
        angle: {
          type: 'string',
          enum: ['left-3-4', 'right-3-4', 'side-left', 'side-right', 'top-down', 'low-hero', 'floating-tilt'],
          description: 'Target 3D camera/object turn angle preset.',
        },
        preserveTransparency: {
          type: 'boolean',
          description: 'When true (default), re-isolates the rotated subject onto a clean transparent cutout.',
        },
      },
      required: ['layerId', 'angle'],
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const target = board?.layers.find((l) => l.id === input.layerId && l.type === 'image') as ImageLayer | undefined;
      if (!target || !target.src) {
        return {
          success: false,
          summary: `Image layer "${input.layerId}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Layer not found',
        };
      }
      const rotatedUrl = await rotateObjectWithNB3(target.src, input.angle as RotateObjectAngleId, {
        preserveTransparency: input.preserveTransparency !== false,
      });
      state.saveToHistory?.();
      state.updateLayer(target.id, { src: rotatedUrl } as any);
      return {
        success: true,
        summary: `Rotated "${target.name}" to ${input.angle} 3D angle.`,
        didMutate: true,
        touchedLayerIds: [target.id],
        data: { layerId: target.id, src: rotatedUrl, angle: input.angle },
      };
    },
  });

  // 38. generative_recolor_artboard (Generative Recolor with WCAG AA auto-contrast)
  registerStudioTool({
    name: 'generative_recolor_artboard',
    label: 'Recoloring artboard palette (WCAG-safe)',
    description:
      'Remaps the active artboard background, vector shape fills, strokes, gradients, and text colors to a cohesive color palette derived from a mood prompt (e.g. "Lagos sunset warm terracotta", "cyberpunk neon noir", "luxury matte emerald & gold") while automatically enforcing WCAG AA text contrast.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      prompt: z.string().min(2),
      layerIds: z.array(z.string()).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['prompt'],
      properties: {
        prompt: {
          type: 'string',
          description: 'Colorway mood or theme prompt (e.g. "Lagos sunset warm terracotta").',
        },
        layerIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional subset of layer IDs to recolor. Omit to recolor the entire artboard.',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard to recolor.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const palette = await generateRecolorPalette(input.prompt);
      const useSubset = Array.isArray(input.layerIds) && input.layerIds.length > 0;
      const result = computeGenerativeRecolorUpdates(board.layers, palette, {
        targetLayerIds: useSubset ? input.layerIds : undefined,
        artboardWidth: board.width,
        artboardHeight: board.height,
        recolorBackground: !useSubset,
      });

      state.saveToHistory?.();
      if (result.backgroundColor) {
        state.setCanvasBackgroundColor(result.backgroundColor);
      }
      if (Object.keys(result.updates).length > 0) {
        state.updateLayers(result.updates);
      }

      return {
        success: true,
        summary: `Recolored ${result.recoloredLayerCount} layer(s) to "${palette.name}" (${palette.background} / ${palette.primaryAccent} / ${palette.secondaryAccent}) with WCAG AA text contrast verified.`,
        didMutate: true,
        touchedLayerIds: Object.keys(result.updates),
        data: {
          palette,
          recoloredLayerCount: result.recoloredLayerCount,
          wcagFixedCount: result.wcagFixedCount,
        },
      };
    },
  });

  // 39. generate_seamless_pattern (Text to Seamless Pattern + Live Tiled Fill)
  registerStudioTool({
    name: 'generate_seamless_pattern',
    label: 'Generating seamless repeating pattern',
    description:
      'Generates a seamlessly tileable 1:1 surface pattern from a prompt via Nano Banana 3 and applies it as a scalable, rotatable repeating pattern fill onto a target shape layer or full-bleed canvas background.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      prompt: z.string().min(2),
      style: z
        .enum([
          'afrofuturist-gold',
          'botanical-toile',
          'swiss-geometric',
          'streetwear-camo',
          'terrazzo-luxury',
          'y2k-chrome-grid',
        ])
        .optional(),
      layerId: z.string().optional(),
      scale: z.number().min(25).max(300).optional(),
      rotation: z.number().min(-180).max(180).optional(),
      opacity: z.number().min(0.1).max(1).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['prompt'],
      properties: {
        prompt: { type: 'string', description: 'Pattern motif prompt (e.g. "Afrofuturist gold geometric motif").' },
        style: {
          type: 'string',
          enum: [
            'afrofuturist-gold',
            'botanical-toile',
            'swiss-geometric',
            'streetwear-camo',
            'terrazzo-luxury',
            'y2k-chrome-grid',
          ],
        },
        layerId: { type: 'string', description: 'Optional shape layer ID to fill; omits to fill artboard background.' },
        scale: { type: 'number', description: 'Tile scale percentage (25-300, default 100).' },
        rotation: { type: 'number', description: 'Tile rotation angle in degrees (-180 to 180).' },
        opacity: { type: 'number', description: 'Pattern overlay opacity (0.1 to 1).' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard for pattern fill.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const swatch = await generateSeamlessPattern(
        input.prompt,
        (input.style || 'afrofuturist-gold') as PatternStyleId
      );
      const patternFill = createPatternFillConfig(swatch.src, {
        scale: input.scale ?? 100,
        rotation: input.rotation ?? 0,
        opacity: input.opacity ?? 1,
        prompt: input.prompt,
      });

      state.saveToHistory?.();
      if (input.layerId) {
        state.updateLayer(input.layerId, { patternFill } as any);
        return {
          success: true,
          summary: `Generated seamless pattern "${input.prompt}" and applied it to layer ${input.layerId}.`,
          didMutate: true,
          touchedLayerIds: [input.layerId],
          data: { swatch, layerId: input.layerId },
        };
      }

      const bgLayerId = generateLayerId('patbg');
      const bgLayer: Layer = {
        id: bgLayerId,
        type: 'rectangle',
        name: 'Pattern Background',
        x: 0,
        y: 0,
        width: board.width || 1080,
        height: board.height || 1080,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        color: state.canvasBackgroundColor || '#111115',
        cornerRadius: 0,
        patternFill,
      };
      state.setLayers([bgLayer, ...board.layers]);
      return {
        success: true,
        summary: `Generated seamless pattern "${input.prompt}" and applied it as the canvas background.`,
        didMutate: true,
        touchedLayerIds: [bgLayerId],
        data: { swatch, layerId: bgLayerId },
      };
    },
  });

  // 40. retype_image_to_editable_text (AI Retype: Identify Font + Replace Raster Text)
  registerStudioTool({
    name: 'retype_image_to_editable_text',
    label: 'Identifying fonts & creating editable text (AI Retype)',
    description:
      'Inspects an uploaded flyer, poster, or logo image to identify the closest Google Font, weight, color, and bounds of every text block, spawns aligned editable TextLayers, and optionally erases the baked-in raster lettering via Nano Banana 3.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string(),
      eraseOriginalText: z.boolean().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['layerId'],
      properties: {
        layerId: { type: 'string', description: 'Image layer ID containing baked-in raster typography.' },
        eraseOriginalText: {
          type: 'boolean',
          description: 'If true, erases the original baked-in raster text via NB3 before placing editable text layers.',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const target = board?.layers.find((l) => l.id === input.layerId && l.type === 'image') as ImageLayer | undefined;
      if (!board || !target || !target.src) {
        return {
          success: false,
          summary: `Image layer "${input.layerId}" not found.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Layer not found',
        };
      }

      const detected = await identifyFontsAndTextInImage(target.src);
      if (detected.length === 0) {
        return {
          success: false,
          summary: 'No readable typography detected in the selected image.',
          didMutate: false,
          touchedLayerIds: [],
        };
      }

      state.saveToHistory?.();
      if (input.eraseOriginalText) {
        const cleaned = await eraseRasterTextWithNB3(target.src);
        state.updateLayer(target.id, { src: cleaned } as any);
      }

      const textLayers = buildEditableTextLayersFromRetype(target, detected);
      const latestBoard = getActiveArtboard();
      if (latestBoard) {
        const idx = latestBoard.layers.findIndex((l) => l.id === target.id);
        const nextLayers = [...latestBoard.layers];
        if (idx === -1) {
          nextLayers.push(...textLayers);
        } else {
          nextLayers.splice(idx + 1, 0, ...textLayers);
        }
        state.setLayers(nextLayers);
      }

      const fontsSummary = [...new Set(detected.map((d) => d.fontFamily))].join(', ');
      return {
        success: true,
        summary: `AI Retype matched ${detected.length} text block(s) to Google Fonts (${fontsSummary}) and created live editable text layers.`,
        didMutate: true,
        touchedLayerIds: [target.id, ...textLayers.map((t) => t.id)],
        data: { detected, createdLayerIds: textLayers.map((t) => t.id) },
      };
    },
  });

  // 41. undo_or_redo_canvas (Conversational History Rollback)
  registerStudioTool({
    name: 'undo_or_redo_canvas',
    label: 'Stepping canvas history',
    description:
      'Undoes or redoes recent canvas mutations cleanly via the real editor history stack whenever the user says "undo that", "revert", "go back", or "redo".',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      direction: z.enum(['undo', 'redo']).default('undo'),
      steps: z.number().int().min(1).max(5).optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['undo', 'redo'], description: 'History direction.' },
        steps: { type: 'number', minimum: 1, maximum: 5, description: 'Number of history steps (default 1).' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const count = Math.max(1, Math.min(5, input.steps || 1));
      const fn = input.direction === 'redo' ? state.redo : state.undo;
      if (typeof fn !== 'function') {
        return {
          success: false,
          summary: `History ${input.direction} is unavailable.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'History action unavailable',
        };
      }
      for (let i = 0; i < count; i += 1) {
        fn();
      }
      return {
        success: true,
        summary: `${input.direction === 'redo' ? 'Redid' : 'Reverted'} ${count} recent canvas edit step(s).`,
        didMutate: true,
        touchedLayerIds: [],
      };
    },
  });

  // 42. fix_layout_and_safe_zones (Channel Safe-Zone Clamp + Overflow Auto-Fit + Text Collision Fix)
  registerStudioTool({
    name: 'fix_layout_and_safe_zones',
    label: 'Fixing safe zones & layout collisions',
    description:
      'Audits the active artboard for out-of-bounds clipping, TikTok/Reels/Shorts safe-zone intrusions, overflowing text boxes (enabling Dynamic Auto-Fit), and overlapping text layers, then repairs them deterministically.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({}),
    parameters: { type: 'object', properties: {} },
    run: async () => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard to repair.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const repair = computeSafeZoneAndOverlapRepairs(board);
      const touchedIds = Object.keys(repair.updates);
      if (touchedIds.length === 0) {
        return {
          success: true,
          summary: `All foreground elements already sit cleanly inside the ${repair.safeZone.profile} safe zone with zero text collisions.`,
          didMutate: false,
          touchedLayerIds: [],
          data: { safeZone: repair.safeZone },
        };
      }
      state.saveToHistory?.();
      state.updateLayers(repair.updates);
      return {
        success: true,
        summary: `Fixed ${touchedIds.length} layer(s) for ${repair.safeZone.profile} safe zones (${repair.clampedCount} clamped, ${repair.overlapResolvedCount} overlaps separated, ${repair.autoFitEnabledCount} text boxes auto-fitted).`,
        didMutate: true,
        touchedLayerIds: touchedIds,
        data: {
          safeZone: repair.safeZone,
          clampedCount: repair.clampedCount,
          overlapResolvedCount: repair.overlapResolvedCount,
          autoFitEnabledCount: repair.autoFitEnabledCount,
        },
      };
    },
  });

  // 43. clone_layer_to_artboards (Multi-Artboard Logo / CTA / Badge Propagation)
  registerStudioTool({
    name: 'clone_layer_to_artboards',
    label: 'Propagating layer across artboards',
    description:
      'Clones a layer (such as a logo, CTA pill, badge, or watermark) from the active artboard onto all other artboards in the project, automatically scaling and anchoring it cleanly to each artboard.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      layerId: z.string().min(1),
      anchor: z.enum(['proportional', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'center']).optional(),
      targetArtboardIds: z.array(z.string()).optional(),
      marginPx: z.number().min(8).max(200).optional(),
    }),
    parameters: {
      type: 'object',
      required: ['layerId'],
      properties: {
        layerId: { type: 'string', description: 'Source layer ID on the active artboard to propagate.' },
        anchor: {
          type: 'string',
          enum: ['proportional', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'],
          description: 'Where to anchor the cloned layer on each target artboard (default proportional).',
        },
        targetArtboardIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional subset of target artboard IDs; omit to clone to all other artboards.',
        },
        marginPx: { type: 'number', description: 'Corner safe margin in pixels (default 36).' },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      const sourceLayer = board?.layers.find((l) => l.id === input.layerId);
      if (!board || !sourceLayer) {
        return {
          success: false,
          summary: `Layer "${input.layerId}" not found on active artboard.`,
          didMutate: false,
          touchedLayerIds: [],
          error: 'Layer not found',
        };
      }
      if ((state.artboards || []).length <= 1) {
        return {
          success: false,
          summary: 'This project only has 1 artboard. Create or expand campaign artboards first.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'Only one artboard exists',
        };
      }
      const res = cloneLayerAcrossArtboards(sourceLayer, board, state.artboards, {
        anchor: (input.anchor || 'proportional') as CloneAnchorMode,
        targetArtboardIds: input.targetArtboardIds,
        marginPx: input.marginPx,
      });
      state.saveToHistory?.();
      state.setArtboards(res.artboards);
      return {
        success: true,
        summary: `Cloned "${sourceLayer.name || sourceLayer.type}" onto ${res.updatedArtboardCount} other artboard(s) using ${input.anchor || 'proportional'} anchoring.`,
        didMutate: res.updatedArtboardCount > 0,
        touchedLayerIds: res.clonedLayerIds,
        data: { updatedArtboardCount: res.updatedArtboardCount, clonedLayerIds: res.clonedLayerIds },
      };
    },
  });

  // 44. sync_style_across_all_artboards (Campaign-Wide Palette & Font Synchronization)
  registerStudioTool({
    name: 'sync_style_across_all_artboards',
    label: 'Syncing style across all artboards',
    description:
      'Applies a consistent mood recolor palette (WCAG AA checked per slide) and/or unified headline and body fonts across EVERY artboard in a multi-page pitch deck or omnichannel campaign in one turn.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      recolorPrompt: z.string().optional(),
      headlineFont: z.string().optional(),
      bodyFont: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        recolorPrompt: {
          type: 'string',
          description: 'Optional mood palette prompt to recolor all artboards (e.g. "Luxury Emerald & Gold").',
        },
        headlineFont: {
          type: 'string',
          description: 'Optional Google Font family to unify display headlines across all artboards.',
        },
        bodyFont: {
          type: 'string',
          description: 'Optional Google Font family to unify body text across all artboards.',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      if (!input.recolorPrompt && !input.headlineFont && !input.bodyFont) {
        return {
          success: false,
          summary: 'Provide at least one of recolorPrompt, headlineFont, or bodyFont to sync across artboards.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No style parameters specified',
        };
      }
      const palette = input.recolorPrompt ? await generateRecolorPalette(input.recolorPrompt) : undefined;
      const res = applyCampaignStyleAcrossArtboards(state.artboards || [], {
        palette,
        headlineFont: input.headlineFont,
        bodyFont: input.bodyFont,
      });
      state.saveToHistory?.();
      state.setArtboards(res.artboards);
      if (palette?.background) {
        state.setCanvasBackgroundColor(palette.background);
      }
      return {
        success: true,
        summary: `Synced campaign styling across ${res.updatedArtboardCount} artboard(s) (${res.touchedLayerCount} layer updates${palette ? `, palette "${palette.name}"` : ''}${input.headlineFont ? `, headlines -> ${input.headlineFont}` : ''}).`,
        didMutate: res.updatedArtboardCount > 0,
        touchedLayerIds: [],
        data: { updatedArtboardCount: res.updatedArtboardCount, touchedLayerCount: res.touchedLayerCount, palette },
      };
    },
  });

  // 45. audit_master_design_critique (Master Art Director Anti-Pattern & Thumbnail Audit)
  registerStudioTool({
    name: 'audit_master_design_critique',
    label: 'Auditing canvas with Master Art Director critique',
    description:
      'Critiques the active artboard against any of the 16 Master Art Director Skills (Saul Bass, Chip Kidd, Massimo Vignelli, Paul Rand, Paula Scher, Jessica Walsh, David Carson, Alexey Brodovitch, Herb Lubalin, Milton Glaser, April Greiman, Sachin Teng, Tibor Kalman, Pop Art Graphic, Book Cover Pro, Minimal Storyboard). Runs quantitative checks for 150px thumbnail readability, font bloat (>2 families), size-only hierarchy, palette budget, negative space, and book-cover title safe zones.',
    permissionLevel: 'safe',
    mutatesCanvas: false,
    inputSchema: z.object({
      skillId: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        skillId: {
          type: 'string',
          description: `Master skill ID or name (${MASTER_DESIGN_SKILLS.map((s) => s.id).join(', ')}). Defaults to massimo-vignelli.`,
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard to critique.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const report = auditCanvasWithMasterSkill(
        {
          width: board.width || 1080,
          height: board.height || 1080,
          layers: board.layers || [],
          backgroundColor: (board as any).backgroundColor || state.canvasBackgroundColor || '#ffffff',
        },
        input.skillId
      );
      return {
        success: true,
        summary: report.summary,
        didMutate: false,
        touchedLayerIds: [],
        data: report,
      };
    },
  });

  // 46. apply_master_art_direction (1-Click Master Art Director Transformation)
  registerStudioTool({
    name: 'apply_master_art_direction',
    label: 'Applying Master Art Director system',
    description:
      'Transforms the active artboard live layers into a cohesive Master Art Director system (curated palette, disciplined 2-font pairing, display tracking/leading, hierarchy scale, and book-cover title zone placement) in one undoable step.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      skillId: z.string().min(1),
    }),
    parameters: {
      type: 'object',
      required: ['skillId'],
      properties: {
        skillId: {
          type: 'string',
          description: `Master skill ID or name (${MASTER_DESIGN_SKILLS.map((s) => s.id).join(', ')}).`,
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard to restyle.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }
      const transformed = applyMasterSkillToArtboard(board, input.skillId);
      state.saveToHistory?.();
      state.setCanvasBackgroundColor(transformed.backgroundColor);
      if (typeof state.setLayers === 'function') {
        state.setLayers(transformed.layers);
      } else {
        for (const layer of transformed.layers) {
          if (transformed.touchedLayerIds.includes(layer.id)) {
            state.updateLayer(layer.id, layer);
          }
        }
      }
      return {
        success: true,
        summary: `Applied ${transformed.skill.name} art direction across ${transformed.touchedLayerIds.length} layer(s) (${transformed.skill.constraints.displayFont} / ${transformed.skill.constraints.bodyFont}, bg ${transformed.backgroundColor}).`,
        didMutate: true,
        touchedLayerIds: transformed.touchedLayerIds,
        data: {
          skillId: transformed.skill.id,
          masterName: transformed.skill.name,
          backgroundColor: transformed.backgroundColor,
          recommended3DQueries: transformed.skill.constraints.preferred3DAssetQueries,
        },
      };
    },
  });

  // 47. apply_2027_trend_workflow (1-Click 2027 Trend Workflows: Bedazzled, Collage Drop, Lo-Fi Dither, Whimsical, AI UGC)
  registerStudioTool({
    name: 'apply_2027_trend_workflow',
    label: 'Applying 2027 Trend Workflow',
    description:
      'Executes a 1-click 2027 visual trend workflow across the active artboard in one undoable step: "bedazzled" (rhinestone/crystal-pave headline FX + luxury gallery contrast), "collage-drop" (torn paper edge + masking tape pins + phone-native glass UI cutout), "lofi-dither" (Atkinson / Floyd-Steinberg / Bayer 1-bit bitmap dither + 2027 duotone ink palette), "whimsical" (playful mascot sticker framing + warm editorial palette), or "ai-ugc" (candid natural-daylight normalization). Returns matching 3D cutout assets for inline visual picking.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      workflowId: z.enum(['bedazzled', 'collage-drop', 'lofi-dither', 'whimsical', 'ai-ugc']),
      ditherPresetId: z.string().optional(),
      ditherAlgorithm: z.enum(['bayer', 'atkinson', 'floyd-steinberg']).optional(),
      rhinestoneVariant: z.enum(['rhinestone', 'crystal-pave']).optional(),
      addAccentCutout: z.boolean().optional(),
      targetLayerId: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      required: ['workflowId'],
      properties: {
        workflowId: {
          type: 'string',
          enum: TREND_WORKFLOWS_2027.map((w) => w.id),
          description: '2027 Trend Workflow ID to apply.',
        },
        ditherPresetId: {
          type: 'string',
          enum: DITHER_DUOTONE_PRESETS.map((p) => p.id),
          description:
            'Optional duotone ink preset for lofi-dither (mac-1984, riso-red, acid-lime, blueprint, crt-cyan, gothic-ink).',
        },
        ditherAlgorithm: {
          type: 'string',
          enum: ['atkinson', 'floyd-steinberg', 'bayer'],
          description: 'Optional 1-bit dithering algorithm for lofi-dither.',
        },
        rhinestoneVariant: {
          type: 'string',
          enum: ['rhinestone', 'crystal-pave'],
          description:
            'Optional jewel finish for bedazzled (rhinestone takes fill color; crystal-pave uses clear diamond stones).',
        },
        addAccentCutout: {
          type: 'boolean',
          description: 'When true (default), places a matching Phone-Native UI or Mascot 3D cutout in a safe zone.',
        },
        targetLayerId: {
          type: 'string',
          description: 'Optional single image layer ID to target instead of all hero images.',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const board = getActiveArtboard();
      if (!board) {
        return {
          success: false,
          summary: 'No active artboard for 2027 Trend Workflow.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No active artboard',
        };
      }

      const plan = build2027TrendWorkflowPlan(board, input.workflowId as TrendWorkflow2027Id, {
        ditherPresetId: input.ditherPresetId,
        ditherAlgorithm: input.ditherAlgorithm,
        rhinestoneVariant: input.rhinestoneVariant,
        addAccentCutout: input.addAccentCutout,
        targetLayerId: input.targetLayerId,
      });

      state.saveToHistory?.();
      state.setCanvasBackgroundColor(plan.backgroundColor);

      const touchedLayerIds: string[] = [];
      for (const upd of plan.layerUpdates) {
        state.updateLayer(upd.id, upd.patch);
        touchedLayerIds.push(upd.id);
      }
      for (const added of plan.addedLayers) {
        state.addLayer(added);
        touchedLayerIds.push(added.id);
      }

      return {
        success: true,
        summary: `${plan.workflow.name} applied (${touchedLayerIds.length} layer(s) updated/added). ${plan.notes.join(' ')}`,
        didMutate: true,
        touchedLayerIds,
        data: {
          workflowId: plan.workflow.id,
          workflowName: plan.workflow.name,
          backgroundColor: plan.backgroundColor,
          notes: plan.notes,
          assets: plan.suggestedAssets.map((a) => ({
            id: a.id,
            name: a.name,
            src: a.src,
            thumbSrc: a.thumbSrc,
            packTitle: a.packTitle,
          })),
        },
      };
    },
  });

  // 48. remake_reference_flyer (1-Click Reference-to-Editable-Canvas Remake)
  registerStudioTool({
    name: 'remake_reference_flyer',
    label: 'Remaking reference flyer into editable layers',
    description:
      'Converts the currently uploaded reference flyer screenshot into a fully editable Kreathief canvas matching its hierarchy, color palette, typography, and swappable live 3D cutouts, with automatic Overlap/Safe-Zone/Contrast Critic polish.',
    permissionLevel: 'safe',
    mutatesCanvas: true,
    inputSchema: z.object({
      customBrief: z.string().optional(),
    }),
    parameters: {
      type: 'object',
      properties: {
        customBrief: {
          type: 'string',
          description: 'Optional customization instructions (e.g. "Change headline to Sunday Miracle Service").',
        },
      },
    },
    run: async (input) => {
      const state = useStore.getState();
      const ref = state.styleReference;
      if (!ref || !ref.image) {
        return {
          success: false,
          summary: 'Upload a reference flyer screenshot first to remake it into an editable canvas.',
          didMutate: false,
          touchedLayerIds: [],
          error: 'No uploaded style reference found.',
        };
      }
      const board = getActiveArtboard();
      const width = board?.width || state.canvasSize?.width || 1080;
      const height = board?.height || state.canvasSize?.height || 1350;
      const result = await remakeReferenceFlyerToEditableCanvas(ref, {
        width,
        height,
        customBrief: input.customBrief,
      });
      state.saveToHistory?.();
      if (board) {
        useStore.setState((s) => ({
          artboards: s.artboards.map((ab) =>
            ab.id === board.id
              ? { ...ab, backgroundColor: result.artboard.backgroundColor, layers: result.artboard.layers }
              : ab
          ),
          canvasBackgroundColor: result.artboard.backgroundColor || s.canvasBackgroundColor,
        }));
      }
      return {
        success: true,
        summary: `Remade reference flyer into ${result.artboard.layers.length} editable layers (${result.matchedCutouts.length} live 3D cutouts matched, fonts ${result.matchedFonts.headline}/${result.matchedFonts.body}).`,
        didMutate: true,
        touchedLayerIds: result.artboard.layers.map((l) => l.id),
        data: {
          palette: result.extractedPalette,
          fonts: result.matchedFonts,
          criticReport: result.criticReport,
          matchedCutouts: result.matchedCutouts.slice(0, 6).map((c) => ({ id: c.id, name: c.name, src: c.src })),
        },
      };
    },
  });
}

export function getOpenRouterStudioTools(): OpenRouterFunctionTool[] {
  ensureStudioToolsRegistered();
  return STUDIO_TOOL_METAS.map((meta) => ({
    type: 'function',
    function: {
      name: meta.name,
      description: meta.description,
      parameters: meta.parameters,
    },
  }));
}

export function selectOpenRouterToolsForIntent(
  prompt: string,
  context: ToolSelectionContext = {}
): OpenRouterFunctionTool[] {
  ensureStudioToolsRegistered();
  return selectToolsFromMetasForIntent(STUDIO_TOOL_METAS, prompt, context);
}

export function getStudioToolLabel(name: string): string {
  ensureStudioToolsRegistered();
  return STUDIO_TOOL_METAS.find((m) => m.name === name)?.label || `Running ${name.replace(/_/g, ' ')}`;
}

export interface StudioToolExecOptions {
  protectedRoles?: SemanticLayerRole[];
}

export async function executeStudioTool(
  name: string,
  rawArgs: Record<string, any>,
  spatialPin?: SpatialPin | null,
  execOptions?: StudioToolExecOptions
): Promise<StudioToolExecutionOutcome> {
  ensureStudioToolsRegistered();
  const state = useStore.getState();
  const ctx: CapabilityContext = {
    projectId: state.projectId || 'project_active',
    activeArtboardId: state.activeArtboardId || state.artboards?.[0]?.id || 'default',
    userId: state.user?.id || 'guest',
  };

  const enrichedArgs = { ...(rawArgs || {}) };
  const toolMeta = STUDIO_TOOL_METAS.find((m) => m.name === name);

  // Centralized P2 Creative IR immutability gate across ALL canvas-mutating tools
  if (toolMeta?.mutatesCanvas) {
    const board = getActiveArtboard();
    if (board && Array.isArray(board.layers) && board.layers.length > 0) {
      const protectedRoles = execOptions?.protectedRoles || [];
      const bundle = artboardToCreativeIR(board, { protectedRoles });
      const intentById = new Map(bundle.intentGraph.nodes.map((n) => [n.layerId, n]));
      const layerById = new Map(board.layers.map((l) => [l.id, l]));

      const isBlockedId = (id: string): boolean => {
        let cur = layerById.get(id);
        let depth = 0;
        while (cur && depth < 12) {
          if (cur.locked || intentById.get(cur.id)?.protected_) {
            return true;
          }
          cur = cur.groupId ? layerById.get(cur.groupId) : undefined;
          depth++;
        }
        return false;
      };

      if (name === 'edit_by_semantic_role' && typeof enrichedArgs.role === 'string') {
        const roleNodes = bundle.intentGraph.nodes.filter((n) => n.role === enrichedArgs.role);
        const blocked = roleNodes.filter((n) => isBlockedId(n.layerId)).map((n) => n.layerId);
        if (blocked.length > 0) {
          const reason = `Blocked by Creative IR protection: role "${enrichedArgs.role}" contains protected/locked layer(s) (${blocked.join(', ')}).`;
          return {
            success: false,
            summary: reason,
            didMutate: false,
            touchedLayerIds: [],
            error: reason,
          };
        }
      }

      const targetedIds = collectTargetedLayerIds(name, enrichedArgs);
      const blockedIds = targetedIds.filter(isBlockedId);
      if (blockedIds.length > 0) {
        const reason = `Blocked by Creative IR protection: layer(s) ${blockedIds.join(', ')} are locked or protected by user constraints.`;
        return {
          success: false,
          summary: reason,
          didMutate: false,
          touchedLayerIds: [],
          error: reason,
        };
      }
    }
  }

  // Inject spatial pin coordinates if adding a layer without explicit x/y
  if (
    spatialPin &&
    (name === 'add_text_layer' ||
      name === 'add_shape_layer' ||
      name === 'add_svg_path_layer' ||
      name === 'add_studio_3d_asset')
  ) {
    if (enrichedArgs.x === undefined) {
      enrichedArgs.x = Math.max(0, Math.round(spatialPin.x - (enrichedArgs.width || 180) / 2));
    }
    if (enrichedArgs.y === undefined) {
      enrichedArgs.y = Math.max(0, Math.round(spatialPin.y - (enrichedArgs.height || 64) / 2));
    }
  }

  const result = await agentRegistry.executeCapability<any, StudioToolExecutionOutcome>(name, enrichedArgs, ctx);
  if (!result.success) {
    return {
      success: false,
      summary: result.error || `Tool ${name} failed`,
      didMutate: false,
      touchedLayerIds: [],
      error: result.error,
    };
  }
  return (
    result.data || {
      success: true,
      summary: `${name} completed.`,
      didMutate: false,
      touchedLayerIds: [],
    }
  );
}
