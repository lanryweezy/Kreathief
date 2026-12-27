import { describe, it, expect } from 'vitest';
import { performBooleanOnLayers } from '../../utils/booleanOperations';

const squareA = {
  x: 0,
  y: 0,
  pathData: 'M 0 0 L 100 0 L 100 100 L 0 100 Z',
};

const squareB = {
  x: 50,
  y: 50,
  pathData: 'M 0 0 L 100 0 L 100 100 L 0 100 Z',
};

describe('performBooleanOnLayers', () => {
  it('executes union, subtract, intersect, and exclude without losing static `this` binding', () => {
    for (const op of ['union', 'subtract', 'intersect', 'exclude'] as const) {
      const result = performBooleanOnLayers([squareA, squareB], op);
      expect(result, `Expected non-null result for ${op}`).not.toBeNull();
      expect(result!.pathData.length).toBeGreaterThan(0);
      expect(result!.vectorPath.points.length).toBeGreaterThan(0);
      expect(result!.width).toBeGreaterThan(0);
      expect(result!.height).toBeGreaterThan(0);
    }
  });

  it('computes expected union bounding box for two overlapping squares', () => {
    const result = performBooleanOnLayers([squareA, squareB], 'union');
    expect(result).not.toBeNull();
    expect(Math.round(result!.width)).toBe(150);
    expect(Math.round(result!.height)).toBe(150);
  });

  it('returns null when fewer than two layers are provided', () => {
    expect(performBooleanOnLayers([squareA], 'union')).toBeNull();
  });
});
