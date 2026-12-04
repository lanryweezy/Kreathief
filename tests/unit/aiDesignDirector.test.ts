import { describe, it, expect, vi } from 'vitest';
import { generateMultiLayerDesign } from '../../services/aiDesignDirector';

vi.mock('../../services/geminiService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/geminiService')>();
  return {
    ...actual,
    callBackendGeminiAPI: vi.fn().mockImplementation(async (params: any) => {
      const textPrompt = String(params?.contents?.[0]?.parts?.[0]?.text || '');
      const isMinimal = /Minimalist Architecture/i.test(textPrompt);
      const payload = {
        title: isMinimal ? 'Minimalist Architecture Monograph' : 'AI Studio Banner',
        description: textPrompt.slice(0, 80),
        backgroundColor: isMinimal ? '#111111' : '#090a0f',
        layers: [
          { id: 'bg-card', type: 'rect', name: 'Card', x: 60, y: 60, width: 960, height: 680, color: '#181829' },
          {
            id: 'eyebrow',
            type: 'text',
            name: 'Eyebrow',
            x: 100,
            y: 120,
            width: 600,
            height: 40,
            text: 'EDITION 01',
            fontSize: 18,
            fontWeight: '700',
            color: '#38bdf8',
          },
          {
            id: 'headline',
            type: 'text',
            name: 'Headline',
            x: 100,
            y: 180,
            width: 800,
            height: 140,
            text: 'STUDIO DROP',
            fontSize: 72,
            fontWeight: '900',
            color: '#ffffff',
          },
          {
            id: 'subhead',
            type: 'text',
            name: 'Subhead',
            x: 100,
            y: 340,
            width: 700,
            height: 60,
            text: 'Precision editorial layout system.',
            fontSize: 24,
            fontWeight: '500',
            color: '#cbd5e1',
          },
          {
            id: 'cta-bg',
            type: 'rect',
            name: 'CTA Button',
            x: 100,
            y: 440,
            width: 220,
            height: 56,
            color: '#3b82f6',
            cornerRadius: 12,
          },
          {
            id: 'cta-txt',
            type: 'text',
            name: 'CTA Text',
            x: 120,
            y: 454,
            width: 180,
            height: 28,
            text: 'EXPLORE NOW',
            fontSize: 18,
            fontWeight: '700',
            color: '#ffffff',
          },
        ],
      };
      return { candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] };
    }),
  };
});

describe('aiDesignDirector', () => {
  it('generates multi-layer cyberpunk artboard with proper typography hierarchy and badges', async () => {
    const result = await generateMultiLayerDesign('Modern Cyberpunk Neon Sale Banner for Instagram', 1080, 1080);
    expect(result).toBeDefined();
    expect(result.width).toBe(1080);
    expect(result.height).toBe(1080);
    expect(result.layers.length).toBeGreaterThanOrEqual(5);

    const hasText = result.layers.some((l) => l.type === 'text');
    const hasShape = result.layers.some(
      (l) => l.type === 'rect' || l.type === 'rectangle' || l.type === 'ellipse' || l.type === 'circle'
    );
    expect(hasText).toBe(true);
    expect(hasShape).toBe(true);
  });

  it('generates multi-layer editorial artboard for minimalism prompts', async () => {
    const result = await generateMultiLayerDesign('Minimalist Architecture Magazine Cover', 1200, 800);
    expect(result).toBeDefined();
    expect(result.width).toBe(1200);
    expect(result.height).toBe(800);
    expect(result.layers.length).toBeGreaterThanOrEqual(4);
  });

  it('generates SaaS product header for cloud/software prompts', async () => {
    const result = await generateMultiLayerDesign('NextGen AI Cloud SaaS Platform Launch', 1920, 1080);
    expect(result).toBeDefined();
    expect(result.width).toBe(1920);
    expect(result.height).toBe(1080);
    expect(result.layers.length).toBeGreaterThanOrEqual(5);
  });
});
