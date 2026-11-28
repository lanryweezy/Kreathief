import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildArtDirectionA2UISurface,
  buildLivePropertyA2UISurface,
  buildPostExplodeA2UISurface,
  validateA2UISurface,
  type A2UISurface,
} from '../../services/a2uiProtocol';
import type { HybridExplodeResult } from '../../services/hybridLayerExploder';
import type { Artboard, BrandKit, ImageLayer, TextLayer } from '../../types';
import { useStore } from '../../store/useStore';

const SAMPLE_BRAND_KIT: BrandKit = {
  id: 'bk_zaria',
  name: 'Zaria Oud House',
  colors: ['#0B0B0D', '#F8FAFC', '#D4AF37', '#1C1917'],
  fonts: ['Playfair Display', 'Inter'],
  forbiddenWords: ['cheap', 'discount'],
  forbiddenColors: ['#00ff00'],
  logoSafeZone: {
    corner: 'top-left',
    paddingPx: 24,
    maxWidthRatio: 0.2,
    enforceOnAI: true,
  },
};

const makeTextLayer = (overrides: Partial<TextLayer> = {}): TextLayer => ({
  id: 'txt_headline',
  type: 'text',
  name: 'Headline',
  text: 'ZARIA OUD',
  x: 100,
  y: 260,
  width: 600,
  height: 120,
  fontSize: 64,
  fontWeight: '700',
  fontFamily: 'Playfair Display',
  color: '#111111',
  textAlign: 'left',
  rotation: 0,
  opacity: 1,
  visible: true,
  locked: false,
  ...overrides,
});

describe('Kreathief A2UI Protocol & Store Action Dispatcher', () => {
  beforeEach(() => {
    useStore.getState().reset();
    useStore.setState({
      artboards: [
        {
          id: 'ab_main',
          name: 'Zaria Oud Poster',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#0B0B0D',
          layers: [
            makeTextLayer({
              id: 'txt_headline',
              text: 'cheap discount oud',
              color: '#0B0B0D',
              x: 24,
              y: 24,
              width: 220,
              height: 80,
            }),
            {
              id: 'rect_bad',
              type: 'rectangle',
              name: 'Green Accent',
              x: 300,
              y: 500,
              width: 180,
              height: 60,
              color: '#00ff00',
              rotation: 0,
              opacity: 1,
              visible: true,
              locked: false,
              cornerRadius: 12,
            } as any,
          ],
        },
      ],
      activeArtboardId: 'ab_main',
      selectedLayerIds: ['txt_headline'],
      brandKits: [SAMPLE_BRAND_KIT],
      activeBrandKitId: SAMPLE_BRAND_KIT.id,
      activeA2UISurfaces: [],
      conversationHistory: [],
    } as any);
  });

  it('validates trusted A2UI catalog nodes and rejects untrusted component types', () => {
    const validSurface = buildArtDirectionA2UISurface({
      prompt: 'Make a luxury perfume poster for Zaria Oud',
      brandKit: SAMPLE_BRAND_KIT,
      currentSize: { width: 1080, height: 1350 },
    });
    expect(validateA2UISurface(validSurface)).toEqual({ valid: true, errors: [] });

    const malicious: A2UISurface = {
      ...validSurface,
      components: {
        ...validSurface.components,
        evil: { id: 'evil', type: 'ScriptTag' as any, props: {} },
      },
    };
    const check = validateA2UISurface(malicious);
    expect(check.valid).toBe(false);
    expect(check.errors.some((e) => e.includes('Untrusted component type'))).toBe(true);
  });

  it('builds Art Direction surface with Brand Kit palette first, aspect ratios, moods, and generate action', () => {
    const surface = buildArtDirectionA2UISurface({
      prompt: 'Make a luxury perfume poster for Zaria Oud',
      brandKit: SAMPLE_BRAND_KIT,
      currentSize: { width: 1080, height: 1350 },
    });

    expect(surface.kind).toBe('art_direction');
    expect(surface.dataModel.aspectRatio).toBe('4:5');
    expect(String(surface.dataModel.paletteId)).toBe(`brand:${SAMPLE_BRAND_KIT.id}`);
    expect(surface.components.palette.type).toBe('ColorSwatchPicker');
    expect(surface.components.ratio.type).toBe('ChoicePills');
    expect(surface.components.actions.type).toBe('ActionBar');
  });

  it('builds context-aware Post-Explode surface omitting CopyEditorList when no text was extracted', () => {
    const bgLayer: ImageLayer = {
      id: 'bg_1',
      type: 'image',
      name: 'bg',
      src: 'https://example.com/bg.png',
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
    };
    const noTextResult: HybridExplodeResult = {
      backgroundLayer: bgLayer,
      objectLayers: [bgLayer],
      shapeLayers: [],
      textLayers: [],
      allLayers: [bgLayer],
      stats: {
        rgbaCount: 1,
        shapeCount: 0,
        textCount: 0,
        deduplicatedRasterTextCount: 0,
        trimmedCount: 0,
        backgroundTextCleaned: false,
        animated: false,
        brandRestyled: false,
        persistedAssetCount: 0,
        usedQwen: true,
        usedVisionOCR: false,
        usedOfflineFallback: false,
        elapsedMs: 10,
      },
    };

    const surfNoText = buildPostExplodeA2UISurface({
      result: noTextResult,
      sourceLayerName: 'bottle.png',
      brandKit: null,
    });
    expect(surfNoText.components.copyEditor).toBeUndefined();
    expect(surfNoText.components.brandBar).toBeUndefined();
    expect(surfNoText.components.exportCard).toBeDefined();

    const withTextResult: HybridExplodeResult = {
      ...noTextResult,
      textLayers: [makeTextLayer({ id: 't_ext_1', text: 'LIMITED DROP' })],
      stats: { ...noTextResult.stats, textCount: 1, usedVisionOCR: true },
    };
    const surfWithText = buildPostExplodeA2UISurface({
      result: withTextResult,
      sourceLayerName: 'poster.jpg',
      brandKit: SAMPLE_BRAND_KIT,
    });
    expect(surfWithText.components.copyEditor).toBeDefined();
    expect(surfWithText.components.brandBar).toBeDefined();
  });

  it('builds Live Property sliders with WCAG ContrastBadge and executes live store mutations + contrast fix', async () => {
    const store = useStore.getState();
    const textLayer = store.artboards[0].layers[0];
    const surface = buildLivePropertyA2UISurface({
      layer: textLayer,
      artboardBackgroundColor: '#0B0B0D',
      brandKit: SAMPLE_BRAND_KIT,
    });

    expect(surface.components.contrast.props.passesAA).toBe(false);
    expect(surface.components.contrast.props.fixAction).toBe('layer.fix_contrast');

    store.pushA2UISurface(surface, 'Adjusted layer properties.');

    await store.handleA2UIAction({
      surfaceId: surface.surfaceId,
      surfaceKind: 'live_properties',
      action: 'layer.update_prop',
      payload: { propKey: 'fontSize', value: 96 },
      dataModel: { ...surface.dataModel, fontSize: 96 },
    });

    const afterSize = useStore.getState().artboards[0].layers[0] as TextLayer;
    expect(afterSize.fontSize).toBe(96);

    await useStore.getState().handleA2UIAction({
      surfaceId: surface.surfaceId,
      surfaceKind: 'live_properties',
      action: 'layer.apply_surface_fx',
      payload: { value: 'liquid-chrome' },
      dataModel: surface.dataModel,
    });
    const afterFx = useStore.getState().artboards[0].layers[0] as any;
    expect(afterFx.metallicFinish?.enabled).toBe(true);

    await useStore.getState().handleA2UIAction({
      surfaceId: surface.surfaceId,
      surfaceKind: 'live_properties',
      action: 'layer.fix_contrast',
      payload: {},
      dataModel: surface.dataModel,
    });
    const afterFix = useStore.getState().artboards[0].layers[0] as TextLayer;
    expect(afterFix.color).toBe('#FFFFFF');
    const updatedSurface = useStore.getState().activeA2UISurfaces.find((s) => s.surfaceId === surface.surfaceId)!;
    expect(updatedSurface.components.contrast.props.passesAA).toBe(true);
  });

  it('audits Brand Guardrails + Print Preflight in <5ms via prompt and repairs colors/safe-zones via guardrail.fix_all', async () => {
    const decision = await useStore.getState().submitUnifiedPrompt('run brand guardrails check');
    expect(decision?.route).toBe('critique_audit');

    const surfaces = useStore.getState().activeA2UISurfaces;
    const guardrailSurface = surfaces.find((s) => s.kind === 'brand_guardrail');
    expect(guardrailSurface).toBeDefined();
    expect(Number(guardrailSurface!.dataModel.errorCount)).toBeGreaterThanOrEqual(2);

    await useStore.getState().handleA2UIAction({
      surfaceId: guardrailSurface!.surfaceId,
      surfaceKind: 'brand_guardrail',
      action: 'guardrail.fix_all',
      payload: {},
      dataModel: guardrailSurface!.dataModel,
    });

    const boardAfterFix: Artboard = useStore.getState().artboards[0];
    const shapeLayer = boardAfterFix.layers.find((l) => l.id === 'rect_bad') as any;
    expect(shapeLayer.color).not.toBe('#00ff00');

    const refreshed = useStore.getState().activeA2UISurfaces.find((s) => s.surfaceId === guardrailSurface!.surfaceId)!;
    expect(Number(refreshed.dataModel.score)).toBeGreaterThan(Number(guardrailSurface!.dataModel.score));
  });

  it('edits extracted copy inline via post_explode.edit_copy', async () => {
    const postSurface = buildPostExplodeA2UISurface({
      result: {
        backgroundLayer: {
          id: 'bg_x',
          type: 'image',
          name: 'bg',
          src: 'x.png',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
        },
        objectLayers: [],
        shapeLayers: [],
        textLayers: [makeTextLayer({ id: 'txt_headline', text: 'OLD COPY' })],
        allLayers: [makeTextLayer({ id: 'txt_headline', text: 'OLD COPY' })],
        stats: {
          rgbaCount: 0,
          shapeCount: 0,
          textCount: 1,
          deduplicatedRasterTextCount: 0,
          trimmedCount: 0,
          backgroundTextCleaned: true,
          animated: false,
          brandRestyled: false,
          persistedAssetCount: 0,
          usedQwen: false,
          usedVisionOCR: true,
          usedOfflineFallback: false,
          elapsedMs: 5,
        },
      },
      sourceLayerName: 'poster.jpg',
      brandKit: SAMPLE_BRAND_KIT,
    });

    useStore.getState().pushA2UISurface(postSurface);
    await useStore.getState().handleA2UIAction({
      surfaceId: postSurface.surfaceId,
      surfaceKind: 'post_explode',
      action: 'post_explode.edit_copy',
      payload: { layerId: 'txt_headline', text: 'ZARIA OUD RESERVE' },
      dataModel: postSurface.dataModel,
    });

    const updatedLayer = useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_headline') as TextLayer;
    expect(updatedLayer.text).toBe('ZARIA OUD RESERVE');
  });

  it('embeds non-visual clarification questions inside Art Direction A2UI and clears state on dismiss/answer_field', async () => {
    const artSurface = buildArtDirectionA2UISurface({
      prompt: 'Design a product poster',
      brandKit: SAMPLE_BRAND_KIT,
      currentSize: { width: 1080, height: 1350 },
      clarification: {
        status: 'needs_questions',
        executionMode: 'require_clarification',
        confidence: 0.45,
        brief: { subject: '' },
        questions: [
          {
            requirementKey: 'subject',
            question: 'What brand or product is featured?',
            options: ['Luxury Fragrance', 'Streetwear Drop'],
            allowFreeText: true,
          },
          {
            requirementKey: 'palette',
            question: 'Should be skipped because visual palette picker already exists',
            options: ['Gold', 'Blue'],
          },
        ],
        assumptions: [],
        missingRequirements: [{ key: 'subject', importance: 'blocking' }],
        enrichedIntent: 'Design a product poster',
      },
    });

    expect(validateA2UISurface(artSurface)).toEqual({ valid: true, errors: [] });
    expect(artSurface.components.q_choice_subject).toBeDefined();
    expect(artSurface.components.q_input_subject).toBeDefined();
    expect(artSurface.components.q_input_subject.type).toBe('TextInput');
    expect(artSurface.components.q_choice_palette).toBeUndefined();

    useStore.getState().pushA2UISurface(artSurface);
    await useStore.getState().handleA2UIAction({
      surfaceId: artSurface.surfaceId,
      surfaceKind: 'art_direction',
      action: 'art_direction.answer_field',
      payload: { fieldKey: 'subject', value: 'Zaria Oud Extrait' },
      dataModel: artSurface.dataModel,
    });

    const afterAnswer = useStore.getState().activeA2UISurfaces.find((s) => s.surfaceId === artSurface.surfaceId)!;
    expect((afterAnswer.dataModel.answers as Record<string, string>).subject).toBe('Zaria Oud Extrait');

    await useStore.getState().handleA2UIAction({
      surfaceId: artSurface.surfaceId,
      surfaceKind: 'art_direction',
      action: 'art_direction.dismiss',
      payload: {},
      dataModel: afterAnswer.dataModel,
    });
    expect(useStore.getState().activeA2UISurfaces.find((s) => s.surfaceId === artSurface.surfaceId)).toBeUndefined();
    expect(useStore.getState().agentStatus).toBe('idle');
  });
});
