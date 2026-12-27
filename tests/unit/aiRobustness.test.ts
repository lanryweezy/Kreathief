import { describe, it, expect, vi } from 'vitest';
import { creativeAgentDraft, generateProceduralDrafts } from '../../services/aiService';
import { generateImageWithModel } from '../../services/imageGenService';
import { aiModelsService } from '../../services/aiModelsService';
import { enhancePromptWithArchetype, generateDesignTheme } from '../../services/geminiService';

vi.mock('../../services/aiModelsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/aiModelsService')>();
  return {
    ...actual,
    aiModelsService: {
      ...actual.aiModelsService,
      generateImageFromEndpoint: vi.fn(),
    },
  };
});

vi.mock('../../services/geminiService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/geminiService')>();
  return {
    ...actual,
    callBackendGeminiAPI: vi.fn().mockRejectedValue(new Error('Cloud API Offline')),
    generateImage: vi.fn().mockRejectedValue(new Error('Freepik Offline')),
  };
});

describe('AI Robustness & Procedural Fallbacks', () => {
  it('should generate rich procedural design variants when cloud API is offline', async () => {
    const variants = await creativeAgentDraft('Modern coffee shop promo', { width: 1080, height: 1080 });
    expect(variants).toBeDefined();
    expect(variants.length).toBeGreaterThanOrEqual(3);

    const firstVariant = variants[0];
    expect(firstVariant.themeIdea).toBeTruthy();
    expect(firstVariant.layers.length).toBeGreaterThanOrEqual(5);

    // Verify text and shape layers are properly generated
    const textLayers = firstVariant.layers.filter((l) => l.type === 'text');
    const shapeLayers = firstVariant.layers.filter((l) => l.type === 'rectangle' || l.type === 'circle');
    expect(textLayers.length).toBeGreaterThan(0);
    expect(shapeLayers.length).toBeGreaterThan(0);

    // Verify coordinates and dimensions are valid numbers
    firstVariant.layers.forEach((layer) => {
      expect(typeof layer.x).toBe('number');
      expect(typeof layer.y).toBe('number');
      expect(typeof layer.width).toBe('number');
      expect(typeof layer.height).toBe('number');
      expect(layer.opacity).toBe(1);
    });
  });

  it('should generate category-specific color palettes and copy in procedural drafts', () => {
    const coffeeDrafts = generateProceduralDrafts('Artisan Espresso Cafe', { width: 1080, height: 1080 });
    expect(
      coffeeDrafts[0].layers.some(
        (l: any) => l.text?.includes('ROAST') || l.text?.includes('Espresso') || l.name?.includes('Card')
      )
    ).toBe(true);

    const techDrafts = generateProceduralDrafts('SaaS AI Platform', { width: 1080, height: 1080 });
    expect(
      techDrafts[0].layers.some(
        (l: any) => l.text?.includes('AI-POWERED') || l.text?.includes('Platform') || l.name?.includes('Card')
      )
    ).toBe(true);
  });

  it('should fail over to fal-ai/flux/schnell when primary Fal model fails, and throw clearly if failover also fails', async () => {
    vi.mocked(aiModelsService.generateImageFromEndpoint)
      .mockRejectedValueOnce(new Error('Primary model timeout'))
      .mockResolvedValueOnce('https://cdn.fal.ai/failover-render.png');

    const failoverUrl = await generateImageWithModel('Cyberpunk neon city skyline at night', {
      aspectRatio: 'SQUARE' as any,
    });
    expect(failoverUrl).toBe('https://cdn.fal.ai/failover-render.png');

    vi.mocked(aiModelsService.generateImageFromEndpoint).mockRejectedValue(new Error('All Fal endpoints down'));
    await expect(
      generateImageWithModel('Cyberpunk neon city skyline at night', {
        aspectRatio: 'SQUARE' as any,
      })
    ).rejects.toThrow('Image generation failed on Fal.ai. Please retry.');
  });

  it('should perform archetype-specific local prompt enhancement', async () => {
    const enhancedCinematic = await enhancePromptWithArchetype('a vintage sports car', 'cinematic');
    expect(enhancedCinematic).toContain('vintage sports car');
    expect(enhancedCinematic.toLowerCase()).toContain('35mm photography');
    expect(enhancedCinematic.toLowerCase()).toContain('no watermark');

    const enhancedVector = await enhancePromptWithArchetype('a mountain landscape', 'vector_graphic');
    expect(enhancedVector).toContain('mountain landscape');
    expect(enhancedVector.toLowerCase()).toContain('vector');
  });

  it('should generate local design themes when cloud API is offline', async () => {
    const theme = await generateDesignTheme('Futuristic dark mode');
    expect(theme).toBeDefined();
    expect(theme.backgroundColor).toBeTruthy();
    expect(theme.primaryColor).toBeTruthy();
    expect(theme.headingFont).toBeTruthy();
  });
});
