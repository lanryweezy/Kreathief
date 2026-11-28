import { z } from 'zod';

/**
 * Shared Zod runtime schemas and strict TypeScript types used across
 * AI orchestration, export pipelines, and store actions.
 */

export const LayerTypeSchema = z.enum(['text', 'image', 'shape', 'group', 'path', 'mockup']);
export type StrictLayerType = z.infer<typeof LayerTypeSchema>;

export const CanvasSizeSchema = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
  name: z.string().min(1),
});
export type StrictCanvasSize = z.infer<typeof CanvasSizeSchema>;

export const BrandKitPayloadSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  colors: z.array(z.string()).default([]),
  fonts: z
    .object({
      heading: z.string().optional(),
      body: z.string().optional(),
    })
    .optional(),
  forbiddenWords: z.array(z.string()).optional(),
  tone: z.string().optional(),
});
export type StrictBrandKitPayload = z.infer<typeof BrandKitPayloadSchema>;

export const ExportFormatSchema = z.enum(['png', 'jpeg', 'webp', 'svg', 'pdf', 'cmyk-pdf']);
export type StrictExportFormat = z.infer<typeof ExportFormatSchema>;

export const ExportOptionsSchema = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
  format: ExportFormatSchema,
  quality: z.number().min(0.1).max(1).optional(),
  background: z.boolean().optional(),
  backgroundColor: z.string().optional(),
  bleedMm: z.number().min(0).max(25).optional(),
  cropMarks: z.boolean().optional(),
});
export type StrictExportOptions = z.infer<typeof ExportOptionsSchema>;

export const AiToolCallSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('update_layer'),
    layerId: z.string(),
    patch: z.record(z.string(), z.unknown()),
  }),
  z.object({
    kind: z.literal('add_text'),
    text: z.string(),
    fontFamily: z.string().optional(),
    fontSize: z.number().positive().optional(),
    color: z.string().optional(),
  }),
  z.object({
    kind: z.literal('apply_palette'),
    colors: z.array(z.string()).min(1),
  }),
  z.object({
    kind: z.literal('resize_canvas'),
    width: z.number().positive(),
    height: z.number().positive(),
    name: z.string().optional(),
  }),
]);
export type StrictAiToolCall = z.infer<typeof AiToolCallSchema>;

export const ApiErrorPayloadSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
  remaining: z.number().optional(),
});
export type StrictApiErrorPayload = z.infer<typeof ApiErrorPayloadSchema>;
