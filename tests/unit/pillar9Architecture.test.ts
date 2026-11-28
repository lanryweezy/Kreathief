import { describe, it, expect } from 'vitest';
import {
  AiToolCallSchema,
  BrandKitPayloadSchema,
  ExportOptionsSchema,
  ApiErrorPayloadSchema,
} from '../../schemas/designSchemas';
import { resolveExportNodeType } from '../../services/export/exportTypes';

describe('Pillar 9: Zod Runtime Schemas & Export Type Guards', () => {
  it('validates discriminated AI tool calls and rejects invalid payloads', () => {
    const valid = AiToolCallSchema.safeParse({
      kind: 'apply_palette',
      colors: ['#111111', '#8b5cf6'],
    });
    expect(valid.success).toBe(true);

    const invalid = AiToolCallSchema.safeParse({
      kind: 'apply_palette',
      colors: [],
    });
    expect(invalid.success).toBe(false);
  });

  it('validates ExportOptionsSchema, BrandKitPayloadSchema, and ApiErrorPayloadSchema', () => {
    expect(
      ExportOptionsSchema.safeParse({
        width: 1080,
        height: 1080,
        format: 'cmyk-pdf',
        bleedMm: 3,
        cropMarks: true,
      }).success
    ).toBe(true);

    expect(
      BrandKitPayloadSchema.safeParse({
        name: 'Kreathief Studio',
        colors: ['#8b5cf6'],
      }).success
    ).toBe(true);

    expect(
      ApiErrorPayloadSchema.safeParse({
        error: 'Rate limit exceeded',
        code: 'RATE_LIMIT',
      }).success
    ).toBe(true);
  });

  it('resolveExportNodeType maps raw layer types deterministically', () => {
    expect(resolveExportNodeType('text', {})).toBe('text');
    expect(resolveExportNodeType('shape', { shapeType: 'circle' })).toBe('ellipse');
    expect(resolveExportNodeType('shape', { shapeType: 'star' })).toBe('path');
    expect(resolveExportNodeType('shape', { shapeType: 'rectangle' })).toBe('rect');
  });
});
