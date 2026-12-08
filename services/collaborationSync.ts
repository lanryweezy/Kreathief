/**
 * Collaboration Sync Core (Stage 1 integrity bridge)
 *
 * Pure, dependency-free document sync primitives shared by realtime multiplayer
 * and cloud persistence:
 *  - diffArtboards:          minimal per-artboard / per-layer ops between two document states
 *  - applySyncOps:           immutable application of remote ops onto a document
 *  - mergeArtboardsThreeWay: structured per-layer, per-property merge (base / local / remote)
 *  - ArtboardSyncEngine:     coalesces local store mutations into broadcast batches and applies
 *                            remote batches without echoing them back to the room
 */
import type { Artboard, Layer } from '../types';

export type SyncOpType = 'create' | 'update' | 'delete' | 'reorder' | 'artboard_update';

export interface SyncOp {
  type: SyncOpType;
  artboardId: string;
  layerId?: string;
  /**
   * create: full Layer | update: changed props | reorder: { order: string[] }
   * artboard_update: ArtboardUpdateData
   */
  data?: unknown;
  /** Final index for created layers / artboards. */
  index?: number;
  /** Property keys removed by an update. */
  unset?: string[];
}

export interface ArtboardUpdateData {
  artboard?: Artboard;
  patch?: Record<string, unknown>;
  unset?: string[];
  deleted?: boolean;
  order?: string[];
}

/** artboardId used by the artboard_update op that carries the artboard ordering. */
export const ARTBOARD_ORDER_KEY = '*';

/** Local-only bookkeeping keys that must never travel over the wire. */
const TRANSIENT_LAYER_KEYS = new Set(['dirty']);
const ARTBOARD_STRUCTURAL_KEYS = new Set(['id', 'layers']);

// ---------------------------------------------------------------------------
// Equality helpers
// ---------------------------------------------------------------------------

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'undefined';
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
}

/** Deep structural equality, independent of object key order. */
export function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }
  try {
    return stableStringify(a) === stableStringify(b);
  } catch {
    return false;
  }
}

function sameIdSequence(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function shallowDiff(
  prev: Record<string, unknown>,
  next: Record<string, unknown>,
  skipKeys: Set<string>
): { patch: Record<string, unknown>; unset: string[] } {
  const patch: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const key of Object.keys(next)) {
    if (skipKeys.has(key)) {
      continue;
    }
    if (next[key] === undefined) {
      if (prev[key] !== undefined) {
        unset.push(key);
      }
      continue;
    }
    if (!valuesEqual(prev[key], next[key])) {
      patch[key] = next[key];
    }
  }
  for (const key of Object.keys(prev)) {
    if (!skipKeys.has(key) && prev[key] !== undefined && !(key in next)) {
      unset.push(key);
    }
  }
  return { patch, unset };
}

function stripTransient(layer: Layer): Layer {
  let stripped: Record<string, unknown> | null = null;
  for (const key of TRANSIENT_LAYER_KEYS) {
    if (key in (layer as unknown as Record<string, unknown>)) {
      stripped = stripped || { ...(layer as unknown as Record<string, unknown>) };
      delete stripped[key];
    }
  }
  return (stripped as unknown as Layer) || layer;
}

// ---------------------------------------------------------------------------
// Diff
// ---------------------------------------------------------------------------

function diffLayers(artboardId: string, prev: Layer[], next: Layer[]): SyncOp[] {
  const ops: SyncOp[] = [];
  const prevMap = new Map(prev.map((l) => [l.id, l]));
  const nextIds = new Set(next.map((l) => l.id));

  // Deletes first so receivers can insert creates at their final indices.
  for (const layer of prev) {
    if (!nextIds.has(layer.id)) {
      ops.push({ type: 'delete', artboardId, layerId: layer.id });
    }
  }

  for (let i = 0; i < next.length; i++) {
    const layer = next[i]!;
    const before = prevMap.get(layer.id);
    if (!before) {
      ops.push({ type: 'create', artboardId, layerId: layer.id, index: i, data: stripTransient(layer) });
      continue;
    }
    if (before === layer) {
      continue;
    }
    const { patch, unset } = shallowDiff(
      before as unknown as Record<string, unknown>,
      layer as unknown as Record<string, unknown>,
      TRANSIENT_LAYER_KEYS
    );
    if (Object.keys(patch).length > 0 || unset.length > 0) {
      ops.push({ type: 'update', artboardId, layerId: layer.id, data: patch, ...(unset.length ? { unset } : {}) });
    }
  }

  // Survivors changed relative order -> ship the authoritative order.
  const survivorsBefore = prev.filter((l) => nextIds.has(l.id)).map((l) => l.id);
  const survivorsAfter = next.filter((l) => prevMap.has(l.id)).map((l) => l.id);
  if (!sameIdSequence(survivorsBefore, survivorsAfter)) {
    ops.push({ type: 'reorder', artboardId, data: { order: next.map((l) => l.id) } });
  }
  return ops;
}

/** Minimal ops that transform `prev` into `next`. Unchanged references are skipped in O(1). */
export function diffArtboards(prev: Artboard[], next: Artboard[]): SyncOp[] {
  if (prev === next) {
    return [];
  }
  const ops: SyncOp[] = [];
  const prevMap = new Map(prev.map((a) => [a.id, a]));
  const nextMap = new Map(next.map((a) => [a.id, a]));

  // Deletes first so receivers insert created artboards at their final indices.
  for (const board of prev) {
    if (!nextMap.has(board.id)) {
      const data: ArtboardUpdateData = { deleted: true };
      ops.push({ type: 'artboard_update', artboardId: board.id, data });
    }
  }

  for (let i = 0; i < next.length; i++) {
    const board = next[i]!;
    const before = prevMap.get(board.id);
    if (!before) {
      const data: ArtboardUpdateData = {
        artboard: { ...board, layers: (board.layers || []).map(stripTransient) },
      };
      ops.push({ type: 'artboard_update', artboardId: board.id, index: i, data });
      continue;
    }
    if (before === board) {
      continue;
    }
    const { patch, unset } = shallowDiff(
      before as unknown as Record<string, unknown>,
      board as unknown as Record<string, unknown>,
      ARTBOARD_STRUCTURAL_KEYS
    );
    if (Object.keys(patch).length > 0 || unset.length > 0) {
      const data: ArtboardUpdateData = { patch, ...(unset.length ? { unset } : {}) };
      ops.push({ type: 'artboard_update', artboardId: board.id, data });
    }
    if (before.layers !== board.layers) {
      ops.push(...diffLayers(board.id, before.layers || [], board.layers || []));
    }
  }

  const survivorsBefore = prev.filter((a) => nextMap.has(a.id)).map((a) => a.id);
  const survivorsAfter = next.filter((a) => prevMap.has(a.id)).map((a) => a.id);
  if (!sameIdSequence(survivorsBefore, survivorsAfter)) {
    const data: ArtboardUpdateData = { order: next.map((a) => a.id) };
    ops.push({ type: 'artboard_update', artboardId: ARTBOARD_ORDER_KEY, data });
  }
  return ops;
}

/**
 * True when `next` shares no artboards with `prev` -- i.e. a project load / switch rather than an
 * edit. Those must never be broadcast as edits into a live room.
 */
export function isDocumentReplacement(prev: Artboard[], next: Artboard[]): boolean {
  if (prev.length === 0 || next.length === 0) {
    return false;
  }
  const prevIds = new Set(prev.map((a) => a.id));
  return !next.some((a) => prevIds.has(a.id));
}

// ---------------------------------------------------------------------------
// Apply
// ---------------------------------------------------------------------------

export interface ApplySyncOpsOptions {
  /** Layers this session is actively manipulating; remote writes to them are ignored. */
  skipLayerIds?: Set<string>;
  /** Legacy single-op messages without artboardId create into this artboard. */
  fallbackArtboardId?: string | null;
}

function clampIndex(index: number | undefined, length: number): number {
  if (typeof index !== 'number' || !Number.isFinite(index)) {
    return length;
  }
  return Math.max(0, Math.min(length, Math.floor(index)));
}

function reorderById<T extends { id: string }>(items: T[], order: unknown): T[] {
  if (!Array.isArray(order)) {
    return items;
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  const placed = new Set<string>();
  const ordered: T[] = [];
  for (const id of order) {
    const item = typeof id === 'string' ? byId.get(id) : undefined;
    if (item && !placed.has(item.id)) {
      ordered.push(item);
      placed.add(item.id);
    }
  }
  for (const item of items) {
    if (!placed.has(item.id)) {
      ordered.push(item);
    }
  }
  return ordered;
}

function applyArtboardUpdate(boards: Artboard[], op: SyncOp): Artboard[] {
  const data = (op.data || {}) as ArtboardUpdateData;
  if (op.artboardId === ARTBOARD_ORDER_KEY) {
    return data.order ? reorderById(boards, data.order) : boards;
  }
  const index = boards.findIndex((b) => b.id === op.artboardId);
  if (data.deleted) {
    return index === -1 ? boards : boards.filter((b) => b.id !== op.artboardId);
  }
  if (data.artboard && data.artboard.id === op.artboardId) {
    const incoming: Artboard = {
      ...data.artboard,
      layers: Array.isArray(data.artboard.layers) ? data.artboard.layers : [],
    };
    if (index === -1) {
      const next = boards.slice();
      next.splice(clampIndex(op.index, next.length), 0, incoming);
      return next;
    }
    const next = boards.slice();
    next[index] = incoming;
    return next;
  }
  if (index === -1 || (!data.patch && !data.unset)) {
    return boards;
  }
  const patched: Record<string, unknown> = { ...(boards[index] as unknown as Record<string, unknown>) };
  for (const [key, value] of Object.entries(data.patch || {})) {
    if (!ARTBOARD_STRUCTURAL_KEYS.has(key)) {
      patched[key] = value;
    }
  }
  for (const key of data.unset || []) {
    if (!ARTBOARD_STRUCTURAL_KEYS.has(key)) {
      delete patched[key];
    }
  }
  const next = boards.slice();
  next[index] = patched as unknown as Artboard;
  return next;
}

/** Applies remote ops immutably. Returns the same reference when nothing changed. */
export function applySyncOps(artboards: Artboard[], ops: SyncOp[], options: ApplySyncOpsOptions = {}): Artboard[] {
  let boards = artboards;
  const skip = options.skipLayerIds;

  for (const op of ops) {
    if (!op || typeof op !== 'object' || typeof op.type !== 'string') {
      continue;
    }
    if (op.type === 'artboard_update') {
      boards = applyArtboardUpdate(boards, op);
      continue;
    }

    let boardIndex = op.artboardId ? boards.findIndex((b) => b.id === op.artboardId) : -1;
    if (boardIndex === -1 && op.layerId) {
      boardIndex = boards.findIndex((b) => (b.layers || []).some((l) => l.id === op.layerId));
    }
    if (boardIndex === -1 && op.type === 'create' && options.fallbackArtboardId) {
      boardIndex = boards.findIndex((b) => b.id === options.fallbackArtboardId);
    }
    if (boardIndex === -1) {
      continue;
    }

    const board = boards[boardIndex]!;
    const layers = board.layers || [];
    let nextLayers: Layer[] = layers;

    if (op.type === 'create') {
      const layer = op.data as Layer | undefined;
      if (!layer || typeof layer.id !== 'string') {
        continue;
      }
      const existing = layers.findIndex((l) => l.id === layer.id);
      if (existing !== -1) {
        if (skip?.has(layer.id)) {
          continue;
        }
        nextLayers = layers.slice();
        nextLayers[existing] = layer;
      } else {
        nextLayers = layers.slice();
        nextLayers.splice(clampIndex(op.index, nextLayers.length), 0, layer);
      }
    } else if (op.type === 'update') {
      if (!op.layerId || skip?.has(op.layerId)) {
        continue;
      }
      const existing = layers.findIndex((l) => l.id === op.layerId);
      if (existing === -1) {
        continue;
      }
      const updated: Record<string, unknown> = {
        ...(layers[existing] as unknown as Record<string, unknown>),
        ...((op.data as Record<string, unknown>) || {}),
      };
      for (const key of op.unset || []) {
        delete updated[key];
      }
      updated.id = op.layerId;
      nextLayers = layers.slice();
      nextLayers[existing] = updated as unknown as Layer;
    } else if (op.type === 'delete') {
      if (!op.layerId || skip?.has(op.layerId) || !layers.some((l) => l.id === op.layerId)) {
        continue;
      }
      nextLayers = layers.filter((l) => l.id !== op.layerId);
    } else if (op.type === 'reorder') {
      nextLayers = reorderById(layers, (op.data as { order?: unknown } | undefined)?.order);
    }

    if (nextLayers !== layers) {
      if (boards === artboards) {
        boards = artboards.slice();
      }
      boards[boardIndex] = { ...board, layers: nextLayers };
    }
  }
  return boards;
}

// ---------------------------------------------------------------------------
// Three-way merge (used to resolve concurrent cloud saves without overwriting)
// ---------------------------------------------------------------------------

function mergeProps(
  base: Record<string, unknown>,
  local: Record<string, unknown>,
  remote: Record<string, unknown>,
  skipKeys: Set<string>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base)]);
  for (const key of keys) {
    if (skipKeys.has(key)) {
      continue;
    }
    const value = valuesEqual(local[key], base[key]) ? remote[key] : local[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function mergeById<T extends { id: string }>(
  base: T[] | null,
  local: T[],
  remote: T[],
  mergeItem: (b: T | undefined, l: T, r: T) => T
): T[] {
  const baseMap = base ? new Map(base.map((item) => [item.id, item])) : null;
  const localIds = new Set(local.map((item) => item.id));
  const remoteMap = new Map(remote.map((item) => [item.id, item]));
  const result: T[] = [];

  for (const item of local) {
    const remoteItem = remoteMap.get(item.id);
    const baseItem = baseMap?.get(item.id);
    if (remoteItem) {
      result.push(mergeItem(baseItem, item, remoteItem));
    } else if (!(baseMap && baseItem && valuesEqual(baseItem, item))) {
      // Created locally, edited locally after a remote delete, or no base (union).
      result.push(item);
    }
    // else: deleted remotely and untouched locally -> drop
  }

  for (let i = 0; i < remote.length; i++) {
    const item = remote[i]!;
    if (localIds.has(item.id)) {
      continue;
    }
    const baseItem = baseMap?.get(item.id);
    if (baseMap && baseItem && valuesEqual(baseItem, item)) {
      continue; // deleted locally and untouched remotely
    }
    let insertAt = 0;
    for (let k = i - 1; k >= 0; k--) {
      const pos = result.findIndex((r) => r.id === remote[k]!.id);
      if (pos !== -1) {
        insertAt = pos + 1;
        break;
      }
    }
    result.splice(insertAt, 0, item);
  }
  return result;
}

function mergeLayer(base: Layer | undefined, local: Layer, remote: Layer): Layer {
  if (valuesEqual(local, remote)) {
    return local;
  }
  if (!base) {
    return local;
  }
  if (valuesEqual(base, local)) {
    return remote;
  }
  if (valuesEqual(base, remote)) {
    return local;
  }
  const merged = mergeProps(
    base as unknown as Record<string, unknown>,
    local as unknown as Record<string, unknown>,
    remote as unknown as Record<string, unknown>,
    TRANSIENT_LAYER_KEYS
  );
  merged.id = local.id;
  return merged as unknown as Layer;
}

function mergeArtboard(base: Artboard | undefined, local: Artboard, remote: Artboard): Artboard {
  const props = base
    ? mergeProps(
        base as unknown as Record<string, unknown>,
        local as unknown as Record<string, unknown>,
        remote as unknown as Record<string, unknown>,
        ARTBOARD_STRUCTURAL_KEYS
      )
    : (() => {
        const { layers: _layers, ...rest } = local as unknown as Record<string, unknown>;
        return rest;
      })();
  const layers = mergeById(base ? base.layers || [] : null, local.layers || [], remote.layers || [], mergeLayer);
  return { ...(props as unknown as Artboard), id: local.id, layers };
}

/**
 * Structured merge of two concurrently edited documents against their common ancestor.
 * Property-level: a side wins a property only if it changed it. When both changed the same
 * property, local wins. With `base === null` the merge is a local-wins union that never drops
 * layers created on either side.
 */
export function mergeArtboardsThreeWay(base: Artboard[] | null, local: Artboard[], remote: Artboard[]): Artboard[] {
  return mergeById(base, local, remote, mergeArtboard);
}

// ---------------------------------------------------------------------------
// Sync engine
// ---------------------------------------------------------------------------

export interface ArtboardSyncEngineOptions {
  getArtboards: () => Artboard[];
  /** Commit remote artboards into the store. Must not be re-broadcast. */
  commitRemoteArtboards: (artboards: Artboard[]) => void;
  /** True only while joined to the room of the currently open project and late-join sync resolved. */
  isLive: () => boolean;
  broadcast: (ops: SyncOp[]) => void;
  flushDelayMs?: number;
}

export class ArtboardSyncEngine {
  private baseline: Artboard[] | null = null;
  private applyingRemote = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly options: ArtboardSyncEngineOptions) {}

  /** Adopt the current document as the synced baseline (after join / late-join snapshot). */
  rebaseline(): void {
    this.clearTimer();
    this.baseline = this.safeGetArtboards();
  }

  reset(): void {
    this.clearTimer();
    this.baseline = null;
  }

  /** Called on every local artboards mutation. Coalesces bursts into one batch. */
  notifyLocalChange(): void {
    if (this.applyingRemote || this.timer) {
      return;
    }
    this.timer = setTimeout(() => this.flush(), this.options.flushDelayMs ?? 40);
  }

  flush(): void {
    this.clearTimer();
    const current = this.safeGetArtboards();
    if (!this.safeIsLive()) {
      this.baseline = null;
      return;
    }
    const base = this.baseline;
    this.baseline = current;
    if (!base || base === current || isDocumentReplacement(base, current)) {
      return;
    }
    const ops = diffArtboards(base, current);
    if (ops.length > 0) {
      try {
        this.options.broadcast(ops);
      } catch {
        // Transport failures must never break local editing
      }
    }
  }

  /** Apply a remote change. Pending local edits are flushed first so they are never lost. */
  applyRemote(updater: (current: Artboard[]) => Artboard[]): void {
    this.flush();
    const current = this.safeGetArtboards();
    const next = updater(current);
    if (next !== current) {
      this.applyingRemote = true;
      try {
        this.options.commitRemoteArtboards(next);
      } finally {
        this.applyingRemote = false;
      }
    }
    if (this.safeIsLive()) {
      this.baseline = this.safeGetArtboards();
    }
  }

  private safeGetArtboards(): Artboard[] {
    try {
      return this.options.getArtboards() || [];
    } catch {
      return [];
    }
  }

  private safeIsLive(): boolean {
    try {
      return this.options.isLive() === true;
    } catch {
      return false;
    }
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
