import { Artboard, HistoryState, Layer } from '../types';

const IGNORED_DIFF_KEYS = new Set(['dirty', 'isProcessing']);

/**
 * Zero-allocation deep structural equality comparator for canvas state values.
 * Short-circuits in O(1) on identical references (including large immutable base64
 * image URLs and SVG pathData strings) and exits on the first differing property.
 */
function deepValuesEqual(a: unknown, b: unknown, depth: number = 0): boolean {
  if (a === b) {
    return true;
  }
  const aNil = a === null || a === undefined;
  const bNil = b === null || b === undefined;
  if (aNil || bNil) {
    return aNil && bNil;
  }
  if (typeof a !== 'object' || typeof b !== 'object') {
    // Handle NaN === NaN cleanly
    return Number.isNaN(a) && Number.isNaN(b);
  }
  if (depth > 8) {
    return false;
  }

  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!deepValuesEqual(a[i], b[i], depth + 1)) {
        return false;
      }
    }
    return true;
  }
  if (Array.isArray(b)) {
    return false;
  }

  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB);

  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i]!;
    if (IGNORED_DIFF_KEYS.has(key)) {
      continue;
    }
    const valA = objA[key];
    const valB = objB[key];
    if (valA === undefined && valB === undefined) {
      continue;
    }
    if (!deepValuesEqual(valA, valB, depth + 1)) {
      return false;
    }
  }

  for (let i = 0; i < keysB.length; i++) {
    const key = keysB[i]!;
    if (IGNORED_DIFF_KEYS.has(key)) {
      continue;
    }
    if (objB[key] !== undefined && objA[key] === undefined) {
      return false;
    }
  }

  return true;
}

/**
 * Fast structural layer comparator checking hot geometric/visual primitives first
 * before recursively verifying nested style/filter/vector structures.
 */
export function areLayersEqual(a: Layer, b: Layer): boolean {
  if (a === b) {
    return true;
  }
  if (
    a.id !== b.id ||
    a.type !== b.type ||
    a.x !== b.x ||
    a.y !== b.y ||
    a.width !== b.width ||
    a.height !== b.height ||
    a.rotation !== b.rotation ||
    a.opacity !== b.opacity ||
    a.visible !== b.visible ||
    a.locked !== b.locked ||
    a.groupId !== b.groupId ||
    a.name !== b.name
  ) {
    return false;
  }
  return deepValuesEqual(a, b, 0);
}

/**
 * Zero-allocation structural comparator for artboard arrays.
 */
export function areArtboardsEqual(a: Artboard[], b: Artboard[]): boolean {
  if (a === b) {
    return true;
  }
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    const abA = a[i]!;
    const abB = b[i]!;
    if (abA === abB) {
      continue;
    }
    if (
      abA.id !== abB.id ||
      abA.name !== abB.name ||
      abA.x !== abB.x ||
      abA.y !== abB.y ||
      abA.width !== abB.width ||
      abA.height !== abB.height ||
      abA.backgroundColor !== abB.backgroundColor
    ) {
      return false;
    }
    const layersA = abA.layers || [];
    const layersB = abB.layers || [];
    if (layersA === layersB) {
      continue;
    }
    if (layersA.length !== layersB.length) {
      return false;
    }
    for (let j = 0; j < layersA.length; j++) {
      if (!areLayersEqual(layersA[j]!, layersB[j]!)) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Zero-allocation structural comparator for `HistoryState` snapshots (replaces
 * `JSON.stringify(artboards)` to prevent multi-megabyte main-thread GC stalls).
 */
export function areHistoryStatesEqual(a: HistoryState, b: HistoryState): boolean {
  if (a === b) {
    return true;
  }
  if (a.activeArtboardId !== b.activeArtboardId || a.canvasBackgroundColor !== b.canvasBackgroundColor) {
    return false;
  }
  if (!deepValuesEqual(a.canvasSize ?? null, b.canvasSize ?? null, 0)) {
    return false;
  }
  if (!deepValuesEqual(a.canvasFilters ?? null, b.canvasFilters ?? null, 0)) {
    return false;
  }
  return areArtboardsEqual(a.artboards, b.artboards);
}
