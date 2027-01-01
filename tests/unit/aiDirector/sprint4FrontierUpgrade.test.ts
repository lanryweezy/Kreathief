import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AI_MODEL_ROLES } from '../../../config/aiModelRegistry';
import { MODEL_TIERS, selectModelForAgentTask } from '../../../services/aiDirector/modelRouter';
import { selectIndependentJudgeModel } from '../../../services/aiDirector/specialistSubagents';
import {
  classifyAspectBucket,
  formatCalRagDirectiveForPrompt,
  retrieveCalRagExemplars,
} from '../../../services/aiDirector/calRagExemplarRetriever';
import { rectifyLayoutGrid } from '../../../services/typographyFittingEngine';
import {
  generateStudioMasterpieceVariant,
  selectMasterpieceBaseModel,
  shouldUseStudioMasterpieceMode,
} from '../../../services/aiDirector/studioMasterpieceEngine';
import type { Layer, TextLayer } from '../../../types';

const mockGenerateImage = vi.fn();
const mockDecomposeLayers = vi.fn();

vi.mock('../../../services/aiModelsService', () => ({
  aiModelsService: {
    generateImageFromEndpoint: (...args: unknown[]) => mockGenerateImage(...args),
    decomposeImageIntoLayers: (...args: unknown[]) => mockDecomposeLayers(...args),
  },
}));

vi.mock('../../../services/assetPersistenceService', () => ({
  persistTemporaryMediaUrl: vi.fn(async (url: string) => url),
}));

vi.mock('../../../services/aiRetypeService', () => ({
  identifyFontsAndTextInImage: vi.fn(async () => []),
  eraseRasterTextWithNB3: vi.fn(async (url: string) => url),
  buildEditableTextLayersFromRetype: vi.fn(() => []),
}));

function makeTextLayer(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.id,
    x: 80,
    y: 120,
    width: 600,
    height: 80,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 48,
    fontFamily: 'Space Grotesk',
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#FFFFFF',
    letterSpacing: 0,
    lineHeight: 1.15,
    ...overrides,
  };
}

describe('Sprint 4: Model Router Hygiene', () => {
  it('routes every tier to verified OpenRouter slugs without placeholder 5.5 models', () => {
    const allModels = [
      MODEL_TIERS.tiny,
      MODEL_TIERS.fast,
      MODEL_TIERS.reasoning,
      MODEL_TIERS.visionJudgeAlt,
      selectModelForAgentTask('intent_routing').model,
      selectModelForAgentTask('copywriting').model,
      selectModelForAgentTask('planning').model,
      selectModelForAgentTask('execution').model,
      selectModelForAgentTask('judge', 'google/gemini-2.5-flash').model,
      selectModelForAgentTask('judge', 'anthropic/claude-sonnet-4').model,
    ];
    for (const m of allModels) {
      expect(m).not.toContain('5.5');
      expect(m.length).toBeGreaterThan(5);
    }
  });

  it('enforces cross-family independent judging for every generator family', () => {
    expect(selectIndependentJudgeModel('google/gemini-3.8-flash')).toBe(AI_MODEL_ROLES.reasoning);
    expect(selectIndependentJudgeModel('anthropic/claude-sonnet-5.6')).toBe(AI_MODEL_ROLES.vision);
    expect(selectIndependentJudgeModel('openai/gpt-6.2-sol')).toBe(AI_MODEL_ROLES.vision);
  });
});

describe('Sprint 4: Mathematical LayoutRectifier', () => {
  it('snaps near-aligned left columns onto a shared rail and resolves colliding vertical text stacks', () => {
    const layers: Layer[] = [
      makeTextLayer({ id: 'eyebrow', text: 'LIMITED RELEASE', x: 74, y: 100, width: 420, height: 32, fontSize: 18 }),
      makeTextLayer({
        id: 'headline',
        text: 'THE FUTURE IS EDITABLE',
        x: 86,
        y: 112,
        width: 720,
        height: 120,
        fontSize: 64,
      }),
      makeTextLayer({
        id: 'subhead',
        text: 'Precision vectors and motion in one tab.',
        x: 78,
        y: 180,
        width: 620,
        height: 56,
        fontSize: 24,
      }),
    ];

    const result = rectifyLayoutGrid(layers, { width: 1080, height: 1350 });
    const [eyebrow, headline, subhead] = result.layers as TextLayer[];

    expect(result.railsSnapped).toBeGreaterThanOrEqual(2);
    expect(eyebrow.x).toBe(headline.x);
    expect(headline.x).toBe(subhead.x);

    expect(result.collisionsResolved).toBeGreaterThanOrEqual(2);
    expect(headline.y).toBeGreaterThanOrEqual(eyebrow.y + eyebrow.height + 14);
    expect(subhead.y).toBeGreaterThanOrEqual(headline.y + headline.height + 14);
  });

  it('preserves CTA text nested inside a CTA button shape without pushing it outside', () => {
    const ctaBtn: Layer = {
      id: 'cta-button',
      type: 'rectangle',
      name: 'CTA Button',
      x: 80,
      y: 900,
      width: 260,
      height: 64,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      color: '#38BDF8',
      cornerRadius: 12,
    };
    const ctaLabel = makeTextLayer({
      id: 'cta-text',
      name: 'CTA Label',
      text: 'TRY FREE',
      x: 96,
      y: 918,
      width: 228,
      height: 28,
      fontSize: 20,
      textAlign: 'center',
    });

    const result = rectifyLayoutGrid([ctaBtn, ctaLabel], { width: 1080, height: 1350 });
    const outLabel = result.layers.find((l) => l.id === 'cta-text') as TextLayer;
    expect(outLabel.x).toBe(96);
    expect(outLabel.y).toBe(918);
  });
});

describe('Sprint 4: CAL-RAG Agency Layout Exemplar Retriever', () => {
  it('retrieves matching agency exemplars across key verticals', () => {
    expect(
      retrieveCalRagExemplars(
        'Luxury oud perfume editorial poster with gold accents',
        { width: 1080, height: 1350 },
        1
      )[0].exemplar.vertical
    ).toBe('luxury-fashion-beauty');

    expect(
      retrieveCalRagExemplars(
        'Sunday Revival Service with Pastor Adeboye Shiloh vigil flyer',
        { width: 1080, height: 1080 },
        1
      )[0].exemplar.vertical
    ).toBe('church-ministry');

    expect(
      retrieveCalRagExemplars(
        'Detty December Lagos Afrobeats club party with DJ live VIP tickets',
        { width: 1080, height: 1920 },
        1
      )[0].exemplar.vertical
    ).toBe('music-nightlife-events');

    expect(
      retrieveCalRagExemplars(
        'Smoky Jollof rice and suya grill restaurant weekend menu promo',
        { width: 1080, height: 1080 },
        1
      )[0].exemplar.vertical
    ).toBe('food-beverage');
  });

  it('scales pixel coordinates cleanly for target canvas dimensions', () => {
    expect(classifyAspectBucket(1080, 1920)).toBe('story');
    expect(classifyAspectBucket(1080, 1350)).toBe('portrait');
    expect(classifyAspectBucket(1920, 1080)).toBe('landscape');

    const directive = formatCalRagDirectiveForPrompt(
      'Fintech SaaS app launch poster',
      { width: 1920, height: 1080 },
      2
    );
    expect(directive).toContain('CAL-RAG STRUCTURAL LAYOUT GROUNDING');
    expect(directive).toContain('1920x1080');
    expect(directive).toContain('EXEMPLAR 1:');
    expect(directive).toContain('EXEMPLAR 2:');
  });
});

describe('Sprint 4: Studio Masterpiece Mode (Accordion Top-Down Synthesis)', () => {
  beforeEach(() => {
    mockGenerateImage.mockReset();
    mockDecomposeLayers.mockReset();
  });

  it('gates free plans and routes editorial vs photorealistic briefs to the right master model', () => {
    expect(shouldUseStudioMasterpieceMode('Create a luxury editorial poster', 'free')).toBe(false);
    expect(shouldUseStudioMasterpieceMode('Create a luxury editorial poster', 'pro')).toBe(true);
    expect(shouldUseStudioMasterpieceMode('Simple square flyer', 'pro', 'masterpiece')).toBe(true);
    expect(shouldUseStudioMasterpieceMode('Create a luxury editorial poster', 'pro', 'parametric')).toBe(false);

    expect(selectMasterpieceBaseModel('Minimalist Swiss luxury perfume editorial poster').modelId).toBe(
      'recraft-v4-1-pro'
    );
    expect(selectMasterpieceBaseModel('Burger restaurant Friday delivery campaign').modelId).toBe('nano-banana-3');
  });

  it('executes 3-stage top-down RGBA unfold into editable RGBA + rectified text layers', async () => {
    mockGenerateImage.mockResolvedValue({ url: 'https://cdn.example.com/master.webp' });
    mockDecomposeLayers.mockResolvedValue([
      'https://cdn.example.com/layer-bg.webp',
      'https://cdn.example.com/layer-mid.webp',
      'https://cdn.example.com/layer-hero.webp',
      'https://cdn.example.com/layer-fg.webp',
    ]);

    const variant = await generateStudioMasterpieceVariant({
      prompt: 'Luxury perfume editorial poster "OUD NOIR LAGOS" limited edition',
      canvasSize: { width: 1080, height: 1350 },
      plan: 'pro',
      numLayers: 4,
    });

    expect(variant).not.toBeNull();
    expect(variant?.source).toBe('blueprint');
    const imageLayers = (variant?.layers || []).filter((l) => l.type === 'image');
    const textLayers = (variant?.layers || []).filter((l) => l.type === 'text') as TextLayer[];

    expect(imageLayers.length).toBe(4);
    expect(textLayers.length).toBeGreaterThanOrEqual(2);
    const headlineLayer = textLayers.find((l) => l.name === 'Headline') || textLayers[0];
    expect(headlineLayer.text).toContain('OUD NOIR LAGOS');
    expect(mockDecomposeLayers).toHaveBeenCalledWith('https://cdn.example.com/master.webp', 4);
  });

  it('falls back gracefully to single persisted plate + live text when RGBA decomposition fails', async () => {
    mockGenerateImage.mockResolvedValue('https://cdn.example.com/master-fallback.webp');
    mockDecomposeLayers.mockRejectedValue(new Error('Fal timeout'));

    const variant = await generateStudioMasterpieceVariant({
      prompt: 'Detty December Concert poster in Lagos',
      canvasSize: { width: 1080, height: 1350 },
      plan: 'pro',
    });

    expect(variant).not.toBeNull();
    const imageLayers = (variant?.layers || []).filter((l) => l.type === 'image');
    const textLayers = (variant?.layers || []).filter((l) => l.type === 'text');
    expect(imageLayers.length).toBe(1);
    expect(textLayers.length).toBeGreaterThanOrEqual(2);
  });
});
