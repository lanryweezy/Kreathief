/**
 * Live Layer-by-Layer Canvas Assembly Engine (Pillar 4, Item 26)
 *
 * Progressively mounts AI-generated layers onto the active artboard in 4 art-director stages:
 *   Stage 1: Backdrop & Canvas Atmosphere
 *   Stage 2: Grid Rules, Accent Frames & Structural Shapes
 *   Stage 3: Typography Masthead & Supporting Copy Hierarchy
 *   Stage 4: 3D Cutouts, Photography & Brand Identity Mark
 *
 * Eliminates the static loading spinner so users see their poster assemble live in real time.
 */

import type { Layer } from '../../types';

export interface AssemblyStageBatch {
  stageIndex: number;
  stageLabel: string;
  layers: Layer[];
}

function classifyAssemblyStage(layer: Layer, artboardWidth: number, artboardHeight: number): number {
  const name = (layer.name || '').toLowerCase();
  const area = (layer.width || 0) * (layer.height || 0);
  const boardArea = Math.max(1, artboardWidth * artboardHeight);

  // Stage 0: Full-bleed backdrops / canvas plates
  if (area >= boardArea * 0.65 || /\b(bg|background|backdrop|plate|stage)\b/.test(name)) {
    return 0;
  }
  // Stage 1: Structural rules, shapes, frames, accent blocks
  if (layer.type !== 'text' && layer.type !== 'image') {
    return 1;
  }
  // Stage 2: Typography masthead, headlines, copy blocks
  if (layer.type === 'text') {
    return 2;
  }
  // Stage 3: Hero 3D cutouts, photos, and brand logos
  return 3;
}

const STAGE_LABELS = [
  'Setting studio backdrop & canvas tone...',
  'Drawing structural grid rules & geometry...',
  'Typesetting editorial headline & copy hierarchy...',
  'Placing grounded 3D cutouts & brand marks...',
];

/**
 * Partitions any flat layer stack into ordered progressive assembly stages while preserving
 * final exact z-order at completion.
 */
export function buildLayerAssemblyStages(
  layers: Layer[],
  artboardSize: { width: number; height: number } = { width: 1080, height: 1350 }
): AssemblyStageBatch[] {
  const buckets: Layer[][] = [[], [], [], []];
  for (const layer of layers) {
    const idx = classifyAssemblyStage(layer, artboardSize.width, artboardSize.height);
    buckets[idx].push(layer);
  }
  const stages: AssemblyStageBatch[] = [];
  buckets.forEach((group, idx) => {
    if (group.length > 0) {
      stages.push({
        stageIndex: idx,
        stageLabel: STAGE_LABELS[idx],
        layers: group,
      });
    }
  });
  return stages;
}

/**
 * Streams layers progressively onto the canvas via `onEmitLayers`, guaranteeing exact final z-order.
 */
export async function streamLayersLayerByLayer(
  finalLayers: Layer[],
  options: {
    artboardSize?: { width: number; height: number };
    stepDelayMs?: number;
    signal?: AbortSignal;
    onStageStatus?: (status: string, stageNumber: number, totalStages: number) => void;
    onEmitLayers: (visibleLayers: Layer[]) => void;
  }
): Promise<Layer[]> {
  const stages = buildLayerAssemblyStages(finalLayers, options.artboardSize);
  const delayMs = options.stepDelayMs ?? 120;
  const revealedIds = new Set<string>();

  for (let i = 0; i < stages.length; i++) {
    if (options.signal?.aborted) {
      return finalLayers;
    }
    const stage = stages[i];
    options.onStageStatus?.(stage.stageLabel, i + 1, stages.length);
    for (const layer of stage.layers) {
      revealedIds.add(layer.id);
    }
    // Emit in exact original z-order so layers never jump order mid-stream
    const snapshot = finalLayers.filter((l) => revealedIds.has(l.id));
    options.onEmitLayers(snapshot);

    if (i < stages.length - 1 && delayMs > 0) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delayMs);
        options.signal?.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
    }
  }

  options.onEmitLayers(finalLayers);
  return finalLayers;
}
