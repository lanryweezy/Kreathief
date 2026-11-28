import { SchemaType } from '@google/generative-ai';
import { z } from 'zod';

export const DirectorLayerSchema = z.object({
  type: z.string(),
  name: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  rotation: z.number().optional(),
  opacity: z.number().optional(),
  color: z.string().optional(),
  text: z.string().optional(),
  fontSize: z.number().optional(),
  fontWeight: z.string().optional(),
  fontFamily: z.string().optional(),
  textAlign: z.string().optional(),
});
export type DirectorLayerPayload = z.infer<typeof DirectorLayerSchema>;

export const ARTBOARD_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    title: { type: SchemaType.STRING },
    description: { type: SchemaType.STRING },
    backgroundColor: { type: SchemaType.STRING },
    backgroundGradient: {
      type: SchemaType.OBJECT,
      properties: {
        type: { type: SchemaType.STRING },
        angle: { type: SchemaType.NUMBER },
        colors: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: { color: { type: SchemaType.STRING }, position: { type: SchemaType.NUMBER } },
            required: ['color', 'position'],
          },
        },
      },
    },
    layers: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          type: { type: SchemaType.STRING },
          name: { type: SchemaType.STRING },
          x: { type: SchemaType.NUMBER },
          y: { type: SchemaType.NUMBER },
          width: { type: SchemaType.NUMBER },
          height: { type: SchemaType.NUMBER },
          rotation: { type: SchemaType.NUMBER },
          opacity: { type: SchemaType.NUMBER },
          color: { type: SchemaType.STRING },
          gradient: {
            type: SchemaType.OBJECT,
            properties: {
              type: { type: SchemaType.STRING },
              angle: { type: SchemaType.NUMBER },
              colors: {
                type: SchemaType.ARRAY,
                items: {
                  type: SchemaType.OBJECT,
                  properties: { color: { type: SchemaType.STRING }, position: { type: SchemaType.NUMBER } },
                  required: ['color', 'position'],
                },
              },
            },
          },
          cornerRadius: {
            type: SchemaType.OBJECT,
            properties: {
              tl: { type: SchemaType.NUMBER },
              tr: { type: SchemaType.NUMBER },
              br: { type: SchemaType.NUMBER },
              bl: { type: SchemaType.NUMBER },
            },
          },
          stroke: {
            type: SchemaType.OBJECT,
            properties: { color: { type: SchemaType.STRING }, width: { type: SchemaType.NUMBER } },
          },
          shadow: {
            type: SchemaType.OBJECT,
            properties: {
              color: { type: SchemaType.STRING },
              blur: { type: SchemaType.NUMBER },
              offsetX: { type: SchemaType.NUMBER },
              offsetY: { type: SchemaType.NUMBER },
            },
          },
          blendMode: { type: SchemaType.STRING },
          text: { type: SchemaType.STRING },
          fontSize: { type: SchemaType.NUMBER },
          fontWeight: { type: SchemaType.STRING },
          fontFamily: { type: SchemaType.STRING },
          textAlign: { type: SchemaType.STRING },
          letterSpacing: { type: SchemaType.NUMBER },
          lineHeight: { type: SchemaType.NUMBER },
          textTransform: { type: SchemaType.STRING },
          textShadow: {
            type: SchemaType.OBJECT,
            properties: {
              color: { type: SchemaType.STRING },
              blur: { type: SchemaType.NUMBER },
              offsetX: { type: SchemaType.NUMBER },
              offsetY: { type: SchemaType.NUMBER },
            },
          },
        },
        required: ['type', 'name', 'x', 'y', 'width', 'height'],
      },
    },
  },
};
