/**
 * Layer Rendering Utilities
 * Helper functions for rendering different layer types
 */

import React from 'react';
import { Layer, ShapeLayer, AnimationSettings } from '../types';
import {
  getShapeDefinition,
  getShapeDefaultColor as registryGetShapeDefaultColor,
  parseShapePolygonPoints,
} from './layers/shapeRegistry';
import { easingToCssTimingFunction } from './motion/motionEngine';

const STANDARD_CSS_EASINGS = new Set(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out']);

function resolveCssTiming(easing?: AnimationSettings['easing']): string {
  if (!easing) {
    return 'ease-out';
  }
  return STANDARD_CSS_EASINGS.has(easing) ? easing : easingToCssTimingFunction(easing);
}

/**
 * Gets animation styles for a layer
 */
export const getAnimationStyle = (anim?: AnimationSettings): React.CSSProperties => {
  if (!anim || anim.type === 'none') {
    return {};
  }

  const timingFn = resolveCssTiming(anim.easing);

  if (anim.type === 'path' && anim.pathData) {
    return {
      offsetPath: `path('${anim.pathData}')`,
      offsetRotate: anim.autoRotate !== false ? 'auto' : '0deg',
      animationName: 'motion-path-follow',
      animationDuration: `${anim.duration || 3}s`,
      animationDelay: `${anim.delay || 0}s`,
      animationTimingFunction: timingFn,
      animationIterationCount: anim.iterationCount === 'infinite' ? 'infinite' : anim.iterationCount,
      animationFillMode: 'both',
    };
  }

  const resolvedName =
    anim.type === 'slide' &&
    (anim.direction === 'up' || anim.direction === 'down' || anim.direction === 'left' || anim.direction === 'right')
      ? `slide-${anim.direction}`
      : anim.type;

  return {
    animationName: resolvedName,
    animationDuration: `${anim.duration}s`,
    animationDelay: `${anim.delay}s`,
    animationTimingFunction: timingFn,
    animationIterationCount: anim.iterationCount === 'infinite' ? 'infinite' : anim.iterationCount,
    animationFillMode: 'both',
  };
};

/**
 * Returns the CSS clip-path for a shape layer
 */
export const getLayerClipPath = (layer: Layer): string | undefined => {
  if (layer.type === 'path') {
    const shapeLayer = layer as ShapeLayer;
    if (shapeLayer.pathData) {
      return `path('${shapeLayer.pathData}')`;
    }
    return undefined;
  }

  const clipPath = getShapeDefinition(layer.type);
  if (clipPath) {
    return clipPath;
  }

  return undefined;
};

/**
 * Gets the default color for a shape type
 */
export const getShapeDefaultColor = (type: ShapeLayer['type']): string => {
  return registryGetShapeDefaultColor(type);
};

/**
 * Calculates the aspect ratio for a layer
 */
export const getLayerAspectRatio = (layer: Layer): number => {
  if (!('width' in layer) || !('height' in layer)) {
    return 1;
  }

  const width = layer.width || 0;
  const height = layer.height || 0;

  if (height === 0) {
    return 1;
  }
  return width / height;
};

/**
 * Checks if a point is inside a layer's bounding box
 */
export const isPointInLayer = (x: number, y: number, layer: Layer): boolean => {
  if (!('width' in layer) || !('height' in layer)) {
    return false;
  }

  return x >= layer.x && x <= layer.x + layer.width && y >= layer.y && y <= layer.y + layer.height;
};

/**
 * Gets the visible bounds of a layer considering rotation
 */
export const getLayerVisibleBounds = (layer: Layer): { x: number; y: number; width: number; height: number } => {
  const width = layer.width || 0;
  const height = layer.height || 0;

  // Simple bounding box (ignores rotation for performance)
  return {
    x: layer.x,
    y: layer.y,
    width,
    height,
  };
};

/**
 * Traces a CSS polygon path onto a Canvas 2D context.
 * Coordinates are computed relative to the center of the bounding box (-width/2, -height/2 to width/2, height/2)
 */
export const applyShapePolygonToContext = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  def: string,
  width: number,
  height: number
): boolean => {
  const points = parseShapePolygonPoints(def, width, height, true);
  if (points.length === 0) {
    return false;
  }

  ctx.beginPath();
  points.forEach((pt, i) => {
    if (i === 0) {
      ctx.moveTo(pt.x, pt.y);
    } else {
      ctx.lineTo(pt.x, pt.y);
    }
  });
  ctx.closePath();

  return true;
};
