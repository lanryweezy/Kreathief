import type { Artboard, Layer, SemanticLayerRole } from '../types';
import type { DesignIntentGraph } from '../services/designIntentGraph';

/**
 * 2D affine transformation matrix in standard SVG column-vector order:
 *   [ a, b, c, d, e, f ]
 *   x' = a*x + c*y + e
 *   y' = b*x + d*y + f
 */
export type Matrix2D = [number, number, number, number, number, number];

export interface TransformMetadata {
  /** Authoritative transform local to the element's parent group. */
  localMatrix: Matrix2D;
  /** Authoritative composed transform in root canvas coordinates. */
  worldMatrix: Matrix2D;
  /** Convenience decomposed values (worldMatrix remains the source of truth). */
  rotationDeg?: number;
  scaleX?: number;
  scaleY?: number;
  skewXDeg?: number;
  skewYDeg?: number;
}

export type ClipPathUnits = 'userSpaceOnUse' | 'objectBoundingBox';

export interface ClipPathShape {
  kind: 'rect' | 'circle' | 'ellipse' | 'path' | 'polygon';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rx?: number;
  cx?: number;
  cy?: number;
  r?: number;
  ry?: number;
  pathData?: string;
  points?: string;
}

export interface ClipPathDefinition {
  id: string;
  units: ClipPathUnits;
  shapes: ClipPathShape[];
}

export interface SvgGroupRecord {
  id: string;
  svgId?: string;
  parentGroupId: string | null;
  transform: TransformMetadata;
  opacity: number;
  blendMode?: string;
  clipPathRef?: string;
  childNodeIds: string[];
  childGroupIds: string[];
}

export type CreativeEditability = 'native' | 'hybrid' | 'raster_only';

export interface CreativeObjectMetadata {
  layerId: string;
  editability: CreativeEditability;
  sourceGroupId?: string;
  fontFallbackStack?: string[];
  prepress?: {
    /** True ONLY when an explicit SVG Z/z closepath command was present. */
    isClosedPath?: boolean;
    outOfGamutHexes?: string[];
    effectivePrintDpi?: number;
  };
  provenance?: {
    source: 'generated' | 'stock' | 'blueprint' | 'procedural' | 'user';
    modelId?: string;
    prompt?: string;
  };
}

/**
 * Separation of concerns:
 *  1. CreativeDocumentIR  -> Authoritative document structure, transforms, clipping & layers
 *  2. DesignIntentGraph   -> Meaning, semantic roles, relationships & protection locks
 *  3. CreativeMetadata    -> Provenance, editability, prepress & validation warnings
 */
export interface CreativeDocumentIR {
  version: '2.0';
  artboardId: string;
  name: string;
  canvas: {
    width: number;
    height: number;
    backgroundColor: string;
  };
  /** Authoritative editor runtime layers (Artboard.layers compatible). */
  layers: Layer[];
  /** Authoritative 2D affine transforms keyed by layerId (groups + leaf layers). */
  transformsById: Record<string, TransformMetadata>;
  /** Explicit clipping path registry (never emitted as visible layers). */
  clipPaths: Record<string, ClipPathDefinition>;
  /** Explicit clipPath references keyed by layerId. */
  clipPathRefsById: Record<string, string>;
  brandKitId?: string;
}

export interface CreativeMetadata {
  objectsById: Record<string, CreativeObjectMetadata>;
  warnings: string[];
  metrics: {
    totalLayers: number;
    nativeEditableRatio: number;
    textCount: number;
    shapeCount: number;
    imageCount: number;
    groupCount: number;
    wcagHealedCount: number;
    openPathCount: number;
  };
}

export interface CreativeDocumentBundle {
  ir: CreativeDocumentIR;
  intentGraph: DesignIntentGraph;
  metadata: CreativeMetadata;
}

export type CreativeDocumentOperation =
  | { type: 'update_layer'; layerId: string; patch: Partial<Layer> }
  | { type: 'update_by_role'; role: SemanticLayerRole; patch: Partial<Layer> }
  | { type: 'delete_layer'; layerId: string }
  | { type: 'reorder_layer'; layerId: string; toIndex: number }
  | { type: 'restyle_layer'; layerId: string; color?: string; fontFamily?: string; opacity?: number };

export interface DocumentOperationResult {
  applied: boolean;
  blockedByProtection: boolean;
  blockedLayerIds: string[];
  reason?: string;
  ir: CreativeDocumentIR;
}

export interface KcibScoreBreakdown {
  total: number; // 0..100
  visualFidelity: number; // 0..20
  editability: number; // 0..20
  designStructure: number; // 0..15
  semanticClarity: number; // 0..15
  typography: number; // 0..10
  prepressReadiness: number; // 0..10
  safetyAndCleanliness: number; // 0..10
  notes: string[];
}

export interface ArtboardSyncProjection {
  artboardPatch: Partial<Artboard>;
  layers: Layer[];
}
