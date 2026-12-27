import { describe, it, expect } from 'vitest';
import { pruneClutterLayers } from '../../../services/visualCriticService';
import { collectAgentDesignViolations } from '../../../services/aiDirector/agentDesignLint';
import { applyPhase2ArtDirection } from '../../../services/artDirectionEngine';
import { runBestOfNExploration } from '../../../services/aiDirector/bestOfNDirector';
import { compileParametricLayout } from '../../../services/parametricLayoutEngine';
import { runPostGenerationDesignCritic } from '../../../services/aiDirector/postGenerationCritic';
import { DEFAULT_ARCHETYPE_LOCAL_SUFFIX, promptArchetypeStrategies } from '../../../services/promptArchetypes';
import {
  runAssetScoutSubagent,
  runCopywriterSubagent,
  runCriticPanelSubagent,
} from '../../../services/aiDirector/specialistSubagents';
import { enhanceCreativeBrief } from '../../../utils/promptEnhancer';
import type { Artboard, Layer, TextLayer } from '../../../types';

const BANNED_SLOP_RE =
  /\b(elevate\s+your|unleash\s+the\s+power|unlock\s+your\s+potential|experience\s+the\s+future|crafted\s+with\s+passion|lorem\s+ipsum)\b/i;

function makeTextLayer(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.id,
    x: 80,
    y: 100,
    width: 600,
    height: 80,
    fontSize: 48,
    fontFamily: 'Space Grotesk',
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.15,
    textTransform: 'none',
    color: '#FFFFFF',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    ...overrides,
  };
}

describe('AI Anti-Slop Sprints 2 & 3 — Clutter Pruning, Lint Rules, Niche Best-of-N & 12-Brief Eval', () => {
  it('Visual Critic pruneClutterLayers removes decorative clutter/empty images while protecting headline, hero, CTA, and background', () => {
    const layers: Layer[] = [
      {
        id: 'bg_1',
        type: 'rectangle',
        name: 'Backdrop',
        x: 0,
        y: 0,
        width: 1080,
        height: 1350,
        color: '#101113',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        aiProvenance: { source: 'blueprint', role: 'background' },
      } as any,
      {
        id: 'orb_clutter',
        type: 'circle',
        name: 'Decorative Glow Orb',
        x: 700,
        y: 100,
        width: 240,
        height: 240,
        color: '#7c3aed',
        rotation: 0,
        opacity: 0.25,
        locked: false,
        visible: true,
      } as any,
      {
        id: 'empty_img',
        type: 'image',
        name: 'Broken Placeholder',
        src: '',
        x: 100,
        y: 400,
        width: 300,
        height: 300,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any,
      {
        id: 'hero_img',
        type: 'image',
        name: 'Product Bottle',
        src: 'https://example.com/bottle.webp',
        x: 420,
        y: 300,
        width: 520,
        height: 760,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        aiProvenance: { source: 'generated', role: 'hero-cutout' },
      } as any,
      makeTextLayer({ id: 'h1', name: 'Hero Headline', text: 'ORISHA AMBER', fontSize: 120 }),
      {
        id: 'cta_btn',
        type: 'rectangle',
        name: 'CTA Button',
        x: 80,
        y: 1120,
        width: 280,
        height: 64,
        color: '#FF3B1F',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        aiProvenance: { source: 'blueprint', role: 'cta' },
      } as any,
    ];

    const res = pruneClutterLayers(
      layers,
      ['orb_clutter', 'empty_img', 'h1', 'hero_img', 'cta_btn', 'bg_1'],
      1080,
      1350
    );

    expect(res.deletedIds).toEqual(['orb_clutter', 'empty_img']);
    const remainingIds = res.layers.map((l) => l.id);
    expect(remainingIds).toContain('bg_1');
    expect(remainingIds).toContain('hero_img');
    expect(remainingIds).toContain('h1');
    expect(remainingIds).toContain('cta_btn');
  });

  it('agentDesignLint flags placeholder copy (hard), AI cliche copy (soft), font soup, and weak hierarchy', () => {
    const board: Artboard = {
      id: 'ab_slop',
      name: 'Slop Test',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#101113',
      layers: [
        makeTextLayer({
          id: 't1',
          text: 'Elevate your brand with seamless power',
          fontFamily: 'Syne',
          fontSize: 36,
          y: 100,
        }),
        makeTextLayer({
          id: 't2',
          text: 'Lorem ipsum dolor sit amet',
          fontFamily: 'Playfair Display',
          fontSize: 30,
          y: 240,
        }),
        makeTextLayer({ id: 't3', text: 'Saturday Lagos', fontFamily: 'JetBrains Mono', fontSize: 28, y: 380 }),
        makeTextLayer({ id: 't4', text: 'Reserve now', fontFamily: 'Bebas Neue', fontSize: 28, y: 520 }),
      ],
    };

    const violations = collectAgentDesignViolations(board);
    const codes = violations.map((v) => v.code);
    expect(codes).toContain('cliche_copy');
    expect(codes).toContain('font_soup');
    expect(codes).toContain('weak_hierarchy');
    expect(violations.some((v) => v.code === 'cliche_copy' && v.severity === 'hard' && v.layerIds.includes('t2'))).toBe(
      true
    );
  });

  it('Phase 2 Art Direction preserves curated LLM blueprint fonts and background when preserveBlueprintTokens is true', () => {
    const layers: Layer[] = [
      makeTextLayer({
        id: 'bp_head',
        name: 'Hero Masthead',
        text: 'ORISHA AMBER',
        fontFamily: 'Cormorant Garamond',
        fontSize: 136,
        color: '#1A1512',
        y: 140,
      }),
      makeTextLayer({
        id: 'bp_sub',
        name: 'Notes',
        text: 'Smoked cedar and vetiver oil',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 24,
        color: '#3A3128',
        y: 420,
      }),
    ];

    const res = applyPhase2ArtDirection({
      layers,
      canvasSize: { width: 1080, height: 1350 },
      prompt: 'Luxury perfume poster',
      backgroundColor: '#F4EFE6',
      preserveBlueprintTokens: true,
    });

    expect(res.backgroundColor).toBe('#F4EFE6');
    const head = res.layers.find((l) => l.id === 'bp_head') as TextLayer;
    expect(head.fontFamily).toBe('Cormorant Garamond');
    expect(head.color).toBe('#1A1512');
  });

  it('Best-of-N adapts 3 candidate palettes and fonts to the brief vertical instead of generic purple swaps', async () => {
    const makeBoard = (name: string, text: string): Artboard => ({
      id: 'ab_bon',
      name,
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      backgroundColor: '#111111',
      layers: [
        makeTextLayer({ id: 'h1', text, fontSize: 72, y: 120 }),
        makeTextLayer({ id: 's1', text: 'Victoria Island, Lagos', fontSize: 26, y: 260 }),
      ],
    });

    const luxuryBon = await runBestOfNExploration(
      'Make it better for luxury oud perfume editorial',
      makeBoard('Perfume', 'ORISHA OUD')
    );
    expect(luxuryBon.candidates).toHaveLength(3);
    expect(luxuryBon.candidates.some((c) => /Travertine|Obsidian|Alabaster/i.test(c.label))).toBe(true);

    const foodBon = await runBestOfNExploration(
      'Give me 3 options for smoky jollof grill menu',
      makeBoard('Grill Menu', 'SMOKY JOLLOF')
    );
    expect(foodBon.candidates).toHaveLength(3);
    expect(foodBon.candidates.some((c) => /Terracotta|Charcoal|Bistro/i.test(c.label))).toBe(true);
  });

  it('12-Brief Anti-Slop Benchmark passes across all core Kreathief verticals with zero hard lint errors and zero cliche copy', () => {
    const briefs: Array<{ prompt: string; archetype: string; width: number; height: number }> = [
      {
        prompt: 'Nigerian church Sunday miracle service vigil flyer in Lagos',
        archetype: 'africanMarket',
        width: 1080,
        height: 1350,
      },
      {
        prompt: 'Detty December Lagos club Afrobeats DJ concert poster',
        archetype: 'event',
        width: 1080,
        height: 1350,
      },
      { prompt: 'Smoky Jollof rice and suya weekend grill promo flyer', archetype: 'food', width: 1080, height: 1080 },
      {
        prompt: 'Limited streetwear heavyweight hoodie capsule drop poster',
        archetype: 'fashion',
        width: 1080,
        height: 1350,
      },
      { prompt: 'Zero-fee Nigerian fintech savings app launch campaign', archetype: 'saas', width: 1080, height: 1080 },
      { prompt: 'Luxury amber oud perfume editorial magazine poster', archetype: 'luxury', width: 1080, height: 1350 },
      {
        prompt: 'Lekki Phase 1 5-bedroom waterfront duplex real estate listing',
        archetype: 'realEstate',
        width: 1080,
        height: 1350,
      },
      { prompt: 'Afrobeats culture weekly podcast cover art', archetype: 'editorial', width: 1080, height: 1080 },
      {
        prompt: 'Lagos Founders AI Summit 2026 conference speaker announcement',
        archetype: 'education',
        width: 1080,
        height: 1080,
      },
      { prompt: '9:16 Reels 30-day HIIT fitness boot camp promo', archetype: 'fitness', width: 1080, height: 1920 },
      {
        prompt: 'Artisanal specialty coffee roastery Saturday tasting flyer',
        archetype: 'food',
        width: 1080,
        height: 1080,
      },
      {
        prompt: 'Tropical brutalism architecture gallery exhibition poster',
        archetype: 'editorial',
        width: 1080,
        height: 1350,
      },
    ];

    for (const brief of briefs) {
      const compiled = compileParametricLayout({
        prompt: brief.prompt,
        archetype: brief.archetype,
        width: brief.width,
        height: brief.height,
      });

      const critiqued = runPostGenerationDesignCritic({
        id: `eval_${brief.archetype}`,
        name: brief.prompt,
        x: 0,
        y: 0,
        width: brief.width,
        height: brief.height,
        backgroundColor: compiled.backgroundColor || '#101113',
        layers: compiled.layers,
      });

      const visibleTexts = critiqued.artboard.layers.filter(
        (l): l is TextLayer => l.type === 'text' && l.visible !== false && Boolean(l.text?.trim())
      );
      expect(visibleTexts.length).toBeGreaterThanOrEqual(2);

      // Zero AI buzzword clichés
      for (const tl of visibleTexts) {
        expect(tl.text).not.toMatch(BANNED_SLOP_RE);
      }

      // Max 3 distinct font families
      const fonts = new Set(visibleTexts.map((t) => String(t.fontFamily || '').toLowerCase()).filter(Boolean));
      expect(fonts.size).toBeLessThanOrEqual(3);

      // Zero hard lint errors after post-generation critic
      const violations = collectAgentDesignViolations(critiqued.artboard);
      const hardViolations = violations.filter((v) => v.severity === 'hard' && v.code !== 'safe_zone');
      expect(hardViolations).toEqual([]);
    }
  });

  it('Wave 2 & 3: Prompt archetypes, copywriter/asset subagents, critic panel, and brief enhancer reject AI slop', async () => {
    const SLOP_IMAGE_RE = /\b(8k\s+resolution|ultra\s+detailed|masterpiece|octane\s+render|award\s+winning)\b/i;
    expect(DEFAULT_ARCHETYPE_LOCAL_SUFFIX).not.toMatch(SLOP_IMAGE_RE);
    for (const [, strat] of promptArchetypeStrategies.entries()) {
      expect(strat.guidance).not.toMatch(SLOP_IMAGE_RE);
      expect(strat.localSuffix).not.toMatch(SLOP_IMAGE_RE);
    }

    const copy = await runCopywriterSubagent('Clean modern architecture studio poster', null, { useLlm: false });
    expect(copy.headline).not.toMatch(/elevate\s+your/i);

    const scout = await runAssetScoutSubagent('Lagos club nightlife party flyer');
    expect(scout.recommendedBackground).not.toMatch(/#3B0764|#1E0938/i);

    const slopBoard: Artboard = {
      id: 'ab_critic_slop',
      name: 'Slop Board',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#101113',
      layers: [
        makeTextLayer({
          id: 's1',
          text: 'Elevate your brand with seamless experience',
          fontSize: 32,
          fontFamily: 'Syne',
          y: 120,
        }),
        makeTextLayer({
          id: 's2',
          text: 'Lorem ipsum dolor sit amet',
          fontSize: 28,
          fontFamily: 'Playfair Display',
          y: 240,
        }),
        makeTextLayer({ id: 's3', text: 'Lagos', fontSize: 26, fontFamily: 'Bebas Neue', y: 360 }),
        makeTextLayer({ id: 's4', text: 'Now', fontSize: 26, fontFamily: 'JetBrains Mono', y: 480 }),
      ],
    };
    const panel = runCriticPanelSubagent(slopBoard, { generatorModel: 'anthropic/claude-sonnet-5.5' });
    expect(panel.verdict).toBe('revise');
    expect(panel.scores.brand).toBeLessThan(70);

    const churchEnhanced = enhanceCreativeBrief('Sunday miracle vigil flyer in Lagos');
    expect(churchEnhanced).toContain('zero baked image text');
    expect(churchEnhanced).toMatch(/sapphire|alabaster/i);
  });
});
