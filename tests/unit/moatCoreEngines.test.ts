import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from '../../store/useStore';
import { FLAGSHIP_STUDIO_TEMPLATES } from '../../data/flagshipTemplates';
import { detectUserSkillProfile } from '../../services/skillLevelDetector';
import { inferDesignConstraints, solveConstraintsAfterMove } from '../../services/designConstraintSolver';
import { multiplyHeroToOmnichannelCampaign } from '../../services/omnichannelMultiplier';
import type { Artboard } from '../../types';

describe('Next-Gen Kreathief Moat Core Engines', () => {
  beforeEach(() => {
    const heroBoard = structuredClone(FLAGSHIP_STUDIO_TEMPLATES[0].state.artboards![0]) as Artboard;
    heroBoard.id = 'hero-flagship-1';
    useStore.setState({
      artboards: [heroBoard],
      activeArtboardId: heroBoard.id,
      canvasSize: { width: heroBoard.width || 1080, height: heroBoard.height || 1350, name: 'Portrait' },
      brandKits: [
        {
          id: 'kit-zaria',
          name: 'Zaria Oud Luxury',
          colors: ['#0A0A0D', '#F5F0E6', '#D4AF37', '#1C1A17'],
          fonts: { heading: 'Playfair Display', body: 'Inter' },
        } as any,
      ],
      activeBrandKitId: 'kit-zaria',
      selectedLayerIds: [],
      past: [],
      future: [],
    } as any);
  });

  it('Pillar 1 (Steal Like an Artist): remixActiveCanvasWithBrandKit synthesizes 3 editable Brand Kit drafts preserving FX & frames', () => {
    const remixed = useStore.getState().remixActiveCanvasWithBrandKit();
    expect(remixed.length).toBe(3);
    expect(useStore.getState().agentVariants.length).toBe(3);
    expect(remixed[0].themeIdea).toContain('Zaria Oud Luxury');

    const textLayers = remixed[0].layers.filter((l: any) => l.type === 'text');
    expect(textLayers.length).toBeGreaterThan(0);
    expect(textLayers.some((t: any) => t.fontFamily === 'Playfair Display' || t.fontFamily === 'Inter')).toBe(true);
  });

  it('Pillar 5 (Omnichannel Multiplier): multiplyActiveArtboardCampaign expands 1 hero into 6 synced campaign artboards', () => {
    const result = useStore.getState().multiplyActiveArtboardCampaign();
    expect(result).not.toBeNull();
    expect(result!.artboards.length).toBe(6);
    expect(result!.formatsGenerated.length).toBe(4);
    expect(useStore.getState().artboards.length).toBe(7);

    const reel = result!.artboards.find((a) => a.width === 1080 && a.height === 1920);
    expect(reel).toBeDefined();
    expect(reel!.layers.every((l: any) => Boolean(l.animation?.type))).toBe(true);
    expect(result!.artboards.some((a) => a.width === 1280 && a.height === 720)).toBe(true);
    expect(result!.artboards.some((a) => a.width === 1240 && a.height === 1754)).toBe(true);
  });

  it('Pillar 7 (Adaptive Skill-Level Intelligence): distinguishes beginner vs pro briefs accurately', () => {
    const beginner = detectUserSkillProfile('I want to launch a shoe brand. Make it look expensive.');
    expect(beginner.level).toBe('beginner');
    expect(beginner.recommendedUiMode).toBe('art_director_cards');

    const pro = detectUserSkillProfile(
      'Create an editorial campaign for a premium footwear label targeting urban professionals. Use sculptural photography, restrained typography and a sophisticated taupe palette.'
    );
    expect(pro.level).toBe('pro');
    expect(pro.recommendedUiMode).toBe('studio_inspector');
    expect(pro.proSignals.length).toBeGreaterThanOrEqual(3);
  });

  it('Pillar 8 (Deterministic Design Grammar & Constraint Solver): moving hero re-balances overlapping headline and pins badge', () => {
    const sampleLayers: any[] = [
      {
        id: 'hero-img',
        type: 'image',
        name: 'Product Hero',
        src: '/styles/chrome_editorial.jpg',
        x: 200,
        y: 120,
        width: 680,
        height: 520,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
      },
      {
        id: 'price-badge',
        type: 'rectangle',
        name: 'Price Starburst Badge',
        x: 50,
        y: 50,
        width: 140,
        height: 60,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        color: '#D4AF37',
      },
      {
        id: 'headline-1',
        type: 'text',
        name: 'Main Headline',
        text: 'OBSIDIAN RUNNER',
        x: 100,
        y: 180,
        width: 720,
        height: 110,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        color: '#ffffff',
        fontFamily: 'Playfair Display',
        fontSize: 78,
      },
      {
        id: 'subhead-1',
        type: 'text',
        name: 'Supporting Subhead',
        text: 'Hand-sculpted Italian leather.',
        x: 100,
        y: 310,
        width: 600,
        height: 44,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        color: '#e2e8f0',
        fontFamily: 'Inter',
        fontSize: 24,
      },
    ];

    const constraints = inferDesignConstraints(sampleLayers, { width: 1080, height: 1350 });
    expect(constraints.some((c) => c.type === 'vertical_stack')).toBe(true);
    expect(constraints.some((c) => c.type === 'top_right_pin')).toBe(true);
    expect(constraints.some((c) => c.type === 'avoid_overlap')).toBe(true);

    const solved = solveConstraintsAfterMove(sampleLayers, 'hero-img', { width: 1080, height: 1350 });
    const movedBadge = solved.layers.find((l) => l.id === 'price-badge')!;
    const movedHeadline = solved.layers.find((l) => l.id === 'headline-1')!;
    const movedSubhead = solved.layers.find((l) => l.id === 'subhead-1')!;

    expect(movedBadge.x).toBe(724);
    expect(movedBadge.y).toBe(136);
    expect(movedHeadline.y).toBe(668);
    expect(movedSubhead.y).toBe(802);
  });

  it('Pillar 5 Direct Unit Check: multiplyHeroToOmnichannelCampaign executes in < 50ms', () => {
    const hero = useStore.getState().artboards[0];
    const res = multiplyHeroToOmnichannelCampaign(hero);
    expect(res.latencyMs).toBeLessThan(50);
  });
});
