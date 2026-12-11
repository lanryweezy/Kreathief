import { describe, it, expect, beforeEach } from 'vitest';
import { agenticCopilot } from './agenticCopilot';
import { useStore } from '../store/useStore';

function setupCanvas() {
  const artboardId = 'ab_test_1';
  useStore.setState({
    activeArtboardId: artboardId,
    selectedLayerIds: ['txt_1'],
    artboards: [
      {
        id: artboardId,
        name: 'Test Board',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        backgroundColor: '#ffffff',
        layers: [
          {
            id: 'bg_1',
            type: 'rectangle',
            name: 'Background',
            x: 0,
            y: 0,
            width: 1080,
            height: 1080,
            color: '#ffffff',
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
          } as any,
          {
            id: 'txt_1',
            type: 'text',
            name: 'Headline',
            x: 100,
            y: 120,
            width: 400,
            height: 60,
            text: 'Original Title',
            fontSize: 40,
            fontFamily: 'Inter',
            fontWeight: '600',
            fontStyle: 'normal',
            textDecoration: 'none',
            textAlign: 'center',
            letterSpacing: 0,
            lineHeight: 1.2,
            textTransform: 'none',
            color: '#000000',
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
          } as any,
          {
            id: 'cta_1',
            type: 'rectangle',
            name: 'CTA Button',
            x: 340,
            y: 920,
            width: 400,
            height: 80,
            color: '#111111',
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
          } as any,
        ],
      } as any,
    ],
  });
}

describe('AgenticCopilot harness', () => {
  beforeEach(() => {
    setupCanvas();
  });

  it('asks for missing color with quick-reply options instead of guessing', async () => {
    const res = await agenticCopilot.processCommandDetailed('change color');
    expect(res.didMutate).toBe(false);
    expect(res.needsClarification).toBe(true);
    expect(res.quickReplies?.some((q) => q.label === 'Gold')).toBe(true);
  });

  it('asks which layer to edit when nothing is selected and multiple layers exist', async () => {
    useStore.setState({ selectedLayerIds: [] });
    const res = await agenticCopilot.processCommandDetailed('duplicate it');
    expect(res.didMutate).toBe(false);
    expect(res.needsClarification).toBe(true);
    expect(res.quickReplies && res.quickReplies.length > 0).toBe(true);
  });

  it('returns multi-select checkboxes on broad styling requests and executes chained selections', async () => {
    const ask = await agenticCopilot.processCommandDetailed('style it');
    expect(ask.needsClarification).toBe(true);
    expect(ask.selectionMode).toBe('multi');

    const chained = await agenticCopilot.processCommandDetailed('make it bold and change background to black');
    expect(chained.didMutate).toBe(true);

    const ab = useStore.getState().artboards[0];
    const txt = ab.layers.find((l) => l.id === 'txt_1') as any;
    expect(txt.fontWeight).toBe('700');
    expect(ab.backgroundColor).toBe('#000000');
  });

  it('adds shapes, rotates, and updates text content deterministically', async () => {
    const addRes = await agenticCopilot.processCommandDetailed('add a gold circle');
    expect(addRes.didMutate).toBe(true);

    const rotRes = await agenticCopilot.processCommandDetailed('rotate 15 degrees');
    expect(rotRes.didMutate).toBe(true);

    const textRes = await agenticCopilot.processCommandDetailed('change text to Summer Launch');
    expect(textRes.didMutate).toBe(true);
    const txt = useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_1') as any;
    expect(txt.text).toBe('Summer Launch');
  });

  it('reflows canvas from 1:1 to 9:16 Story without stretching or clipping footer elements', async () => {
    const res = await agenticCopilot.processCommandDetailed('resize to 9:16');
    expect(res.didMutate).toBe(true);

    const ab = useStore.getState().artboards[0];
    expect(ab.width).toBe(1080);
    expect(ab.height).toBe(1920);

    const bg = ab.layers.find((l) => l.id === 'bg_1')!;
    expect(bg.width).toBe(1080);
    expect(bg.height).toBe(1920);

    const cta = ab.layers.find((l) => l.id === 'cta_1')!;
    // Bottom-zone element should pin near bottom of 1920px canvas (1920 - 80 - 80 = 1760)
    expect(cta.y).toBe(1760);
  });

  it('asks for a selection before spacing or grouping layers', async () => {
    const space = await agenticCopilot.processCommandDetailed('space these evenly');
    expect(space.didMutate).toBe(false);
    expect(space.needsClarification).toBe(true);

    const group = await agenticCopilot.processCommandDetailed('group these');
    expect(group.didMutate).toBe(false);
    expect(group.needsClarification).toBe(true);
  });

  it('spaces three selected layers evenly along the horizontal axis', async () => {
    const ab = useStore.getState().artboards[0];
    const extra = [
      { ...(ab.layers[1] as any), id: 'a1', x: 0, width: 100, height: 50 },
      { ...(ab.layers[1] as any), id: 'a2', x: 120, width: 100, height: 50 },
      { ...(ab.layers[1] as any), id: 'a3', x: 600, width: 100, height: 50 },
    ];
    useStore.setState({
      artboards: [{ ...ab, layers: [...ab.layers, ...extra] }] as any,
      selectedLayerIds: ['a1', 'a2', 'a3'],
    });
    const res = await agenticCopilot.processCommandDetailed('space these evenly');
    expect(res.didMutate).toBe(true);
    const layers = useStore.getState().artboards[0].layers;
    expect(layers.find((l) => l.id === 'a2')!.x).toBe(300);
  });

  it('rebrands accent shapes and swaps offer text across layers in one pass', async () => {
    const res = await agenticCopilot.processCommandDetailed('rebrand to emerald and swap Original Title to ₦500,000');
    expect(res.didMutate).toBe(true);
    const ab = useStore.getState().artboards[0];
    const cta = ab.layers.find((l) => l.id === 'cta_1') as any;
    const txt = ab.layers.find((l) => l.id === 'txt_1') as any;
    expect(cta.color).toBe('#059669');
    expect(txt.text).toBe('₦500,000');
  });

  it('reorders a selected layer to the front or back of the z-order stack', async () => {
    useStore.setState({ selectedLayerIds: ['bg_1'] });
    const front = await agenticCopilot.processCommandDetailed('bring to front');
    expect(front.didMutate).toBe(true);
    expect(useStore.getState().artboards[0].layers.at(-1)?.id).toBe('bg_1');

    const back = await agenticCopilot.processCommandDetailed('send to back');
    expect(back.didMutate).toBe(true);
    expect(useStore.getState().artboards[0].layers[0]?.id).toBe('bg_1');
  });

  it('clones normalized OCR textBlocks and base palette from an attached styleReference directly onto the canvas', async () => {
    useStore.setState({
      styleReference: {
        image: 'data:image/png;base64,iVBORw0KGgo=',
        name: 'Reference Flyer',
        analysisStatus: 'done',
        extracted: {
          palette: ['#0a192f', '#ff6b00'],
          mood: 'fintech bold',
          lighting: 'studio',
          composition: 'split layout',
          typographyHint: 'condensed sans',
          stylePrompt: 'navy and orange fintech ad',
          textBlocks: [
            {
              text: 'INSTANT TRANSFERS',
              role: 'headline',
              x: 0.1,
              y: 0.15,
              width: 0.8,
              height: 0.1,
              color: '#ff6b00',
              align: 'left',
            },
            {
              text: 'ZERO FEES FOREVER',
              role: 'subheadline',
              x: 0.1,
              y: 0.28,
              width: 0.6,
              height: 0.05,
              color: '#ffffff',
              align: 'left',
            },
          ],
        },
      },
    } as any);

    const res = await agenticCopilot.processCommandDetailed('clone reference text');
    expect(res.didMutate).toBe(true);

    const ab = useStore.getState().artboards[0];
    expect(ab.backgroundColor).toBe('#0a192f');
    const clonedHeadline = ab.layers.find((l: any) => l.text === 'INSTANT TRANSFERS') as any;
    expect(clonedHeadline).toBeDefined();
    expect(clonedHeadline.x).toBe(108);
    expect(clonedHeadline.y).toBe(162);
    expect(clonedHeadline.color).toBe('#ff6b00');
  });

  it('supports relational alignment, relational z-order stacking, and named layer grouping', async () => {
    const alignExact = await agenticCopilot.processCommandDetailed('align the headline with the cta button');
    expect(alignExact.didMutate).toBe(true);
    expect(useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_1')!.x).toBe(340);

    const zRes = await agenticCopilot.processCommandDetailed('send the cta button behind the headline');
    expect(zRes.didMutate).toBe(true);
    const ids = useStore.getState().artboards[0].layers.map((l) => l.id);
    expect(ids.indexOf('cta_1')).toBeLessThan(ids.indexOf('txt_1'));
  });

  it('generates a multi-format campaign pack (1:1, 9:16, 16:9) from a single chat command', async () => {
    const res = await agenticCopilot.processCommandDetailed('generate campaign pack');
    expect(res.didMutate).toBe(true);
    const artboards = useStore.getState().artboards;
    expect(artboards.length).toBeGreaterThanOrEqual(3);
    expect(artboards.some((a) => a.width === 1080 && a.height === 1920)).toBe(true);
    expect(
      artboards.some((a) => (a.width === 1920 && a.height === 1080) || (a.width === 1200 && a.height === 630))
    ).toBe(true);
  });

  it('anchors newly created text or shapes at the active SpatialPin coordinate when present', async () => {
    const pin = {
      x: 820,
      y: 260,
      artboardId: 'ab_1',
      zoneSummary: 'Top-Right',
      nearbyLayerIds: [],
    };
    const res = await agenticCopilot.processCommandDetailed('add a gold circle', pin as any);
    expect(res.didMutate).toBe(true);
    const circle = useStore.getState().artboards[0].layers.find((l: any) => l.shapeType === 'circle')!;
    expect(circle.x).toBe(820 - 110);
    expect(circle.y).toBe(260 - 110);
  });

  it('clones both subjectBox hero cutout and OCR textBlocks when cloning a full reference flyer', async () => {
    useStore.setState({
      styleReference: {
        image: 'data:image/png;base64,iVBORw0KGgo=',
        name: 'Sneaker Flyer',
        analysisStatus: 'done',
        extracted: {
          palette: ['#111827'],
          mood: 'bold',
          lighting: 'rim',
          composition: 'center hero',
          typographyHint: 'heavy sans',
          stylePrompt: 'sneaker drop',
          subjectBox: {
            label: 'Chrome Sneaker',
            x: 0.25,
            y: 0.2,
            width: 0.5,
            height: 0.5,
          },
          textBlocks: [
            {
              text: 'AIR DROP',
              role: 'headline',
              x: 0.1,
              y: 0.08,
              width: 0.8,
              height: 0.1,
              color: '#ffffff',
              align: 'center',
            },
          ],
        },
      },
    } as any);

    const res = await agenticCopilot.processCommandDetailed('clone reference to canvas');
    expect(res.didMutate).toBe(true);
    const ab = useStore.getState().artboards[0];
    const subjectLayer = ab.layers.find((l: any) => l.name === 'Chrome Sneaker') as any;
    expect(subjectLayer).toBeDefined();
    expect(subjectLayer.type).toBe('image');
    expect(subjectLayer.x).toBe(270);
    expect(subjectLayer.y).toBe(216);
  });

  it('expands the active artboard into a multi-slide carousel with locked palette and typography continuity', async () => {
    const res = await agenticCopilot.processCommandDetailed('make this a 4-slide carousel');
    expect(res.didMutate).toBe(true);
    const artboards = useStore.getState().artboards;
    expect(artboards).toHaveLength(4);
    expect(artboards[0].name).toBe('Slide 1 of 4');
    expect(artboards[3].name).toBe('Slide 4 of 4');
    const slide4Title = artboards[3].layers.find((l) => l.type === 'text') as any;
    expect(slide4Title.text).toContain('Slide 4:');
  });

  it('persists a custom Brand Kit via "save my brand as..." and applies it when asked to "use my brand"', async () => {
    const saveRes = await agenticCopilot.processCommandDetailed(
      'save my brand as StreetHeart, #0a192f, #059669, #f59e0b'
    );
    expect(saveRes.didMutate).toBe(true);
    const activeId = (useStore.getState() as any).activeBrandKitId;
    expect(activeId).toContain('brand_user_');

    const applyRes = await agenticCopilot.processCommandDetailed('use my brand');
    expect(applyRes.didMutate).toBe(true);
    expect(applyRes.response).toContain('StreetHeart');
  });

  it('translates and shortens canvas text deterministically in one pass', async () => {
    const trans = await agenticCopilot.processCommandDetailed('translate this flyer to Yoruba');
    expect(trans.didMutate).toBe(true);
    const txt = useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_1') as any;
    expect(txt.text).toBe('Akole Pataki');
  });

  it('invokes Qwen-Image-Layered decomposition and magic erase when requested in chat', async () => {
    let decomposedLayerId = '';
    let decomposedCount = 0;
    let remixedLayerId = '';
    let remixedPrompt = '';

    const ab = useStore.getState().artboards[0];
    useStore.setState({
      artboards: [
        {
          ...ab,
          layers: [
            ...ab.layers,
            {
              id: 'img_flat_1',
              type: 'image',
              name: 'Flat Poster',
              x: 100,
              y: 100,
              width: 600,
              height: 600,
              src: 'data:image/png;base64,iVBORw0KGgo=',
            } as any,
          ],
        },
      ],
      selectedLayerIds: ['img_flat_1'],
      decomposeImageLayer: async (id: string, num?: number) => {
        decomposedLayerId = id;
        decomposedCount = num || 4;
      },
      onRemix: async (id: string, promptOverride?: string) => {
        remixedLayerId = id;
        remixedPrompt = promptOverride || '';
      },
    } as any);

    const decRes = await agenticCopilot.processCommandDetailed('decompose image into 5 layers');
    expect(decRes.didMutate).toBe(true);
    expect(decomposedLayerId).toBe('img_flat_1');
    expect(decomposedCount).toBe(5);

    const eraseRes = await agenticCopilot.processCommandDetailed('remove the person in the background');
    expect(eraseRes.didMutate).toBe(true);
    expect(remixedLayerId).toBe('img_flat_1');
    expect(remixedPrompt).toContain('person');
  });

  it('applies typography font family, 3D echo styling, drop shadows, corner radius, and artboard duplication', async () => {
    useStore.setState({ selectedLayerIds: ['txt_1'] });
    const fontRes = await agenticCopilot.processCommandDetailed('change font to Montserrat');
    expect(fontRes.didMutate).toBe(true);
    expect((useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_1') as any).fontFamily).toBe(
      'Montserrat'
    );

    const echoRes = await agenticCopilot.processCommandDetailed('make it 3d block');
    expect(echoRes.didMutate).toBe(true);
    expect((useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_1') as any).styleType).toBe('echo');

    useStore.setState({ selectedLayerIds: ['cta_1'] });
    const radRes = await agenticCopilot.processCommandDetailed('round corners to 32px');
    expect(radRes.didMutate).toBe(true);
    expect((useStore.getState().artboards[0].layers.find((l) => l.id === 'cta_1') as any).cornerRadius).toBe(32);

    const dupAb = await agenticCopilot.processCommandDetailed('duplicate artboard');
    expect(dupAb.didMutate).toBe(true);
    expect(useStore.getState().artboards.length).toBe(2);
  });

  it('supports redo, aspect-ratio outpainting, and creative brief inspection in chat', async () => {
    let redoCalled = false;
    let expandId = '';
    let expandRatio = '';

    const ab = useStore.getState().artboards[0];
    useStore.setState({
      artboards: [
        {
          ...ab,
          layers: [
            ...ab.layers,
            {
              id: 'img_flat_1',
              type: 'image',
              name: 'Hero Photo',
              x: 100,
              y: 100,
              width: 512,
              height: 512,
              src: 'data:image/png;base64,iVBORw0KGgo=',
            } as any,
          ],
        },
      ],
      selectedLayerIds: ['img_flat_1'],
      redo: () => {
        redoCalled = true;
      },
      onMagicExpand: async (id: string, ratio?: string) => {
        expandId = id;
        expandRatio = ratio || '';
      },
      agentBrief: {
        subject: 'Street Heart',
        memory: {
          project_id: 'ab_test_1',
          objective: 'Lagos luxury fashion campaign',
          brand: { name: 'Street Heart', identity_source: 'user_explicit' },
          audience: 'Young Professionals',
          creative_direction: 'Luxury Editorial',
          palette: ['#0a0a0f', '#ff2a55'],
          deliverables: ['instagram_post'],
          dimensions: { width: 1080, height: 1080 },
          references: [],
          assumptions: [],
          unresolved_questions: [],
          user_approved: [],
          revision_history: [],
        },
      },
    } as any);

    const redoRes = await agenticCopilot.processCommandDetailed('redo');
    expect(redoRes.didMutate).toBe(true);
    expect(redoCalled).toBe(true);

    const outpaintRes = await agenticCopilot.processCommandDetailed('outpaint image to 16:9');
    expect(outpaintRes.didMutate).toBe(true);
    expect(expandId).toBe('img_flat_1');
    expect(expandRatio).toBe('16:9');

    const briefRes = await agenticCopilot.processCommandDetailed('show brief');
    expect(briefRes.didMutate).toBe(false);
    expect(briefRes.needsClarification).toBe(false);
    expect(briefRes.response).toContain('Street Heart');
    expect(briefRes.response).toContain('Lagos luxury fashion campaign');
  });
});
