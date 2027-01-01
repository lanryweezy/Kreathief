import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from '../../store/useStore';
import { FLAGSHIP_STUDIO_TEMPLATES } from '../../data/flagshipTemplates';
import {
  decompileArtboardToHierarchicalAST,
  extractReferenceFacets,
  buildSpeculativeLayoutSkeleton,
} from '../../services/designReverseEngine';
import { classifyUserIntentFast } from '../../services/systemOneDecisionEngine';
import { unitEconomicsTelemetry } from '../../services/unitEconomicsTelemetry';
import type { Artboard } from '../../types';

describe('60-Second Drop Architecture Verification', () => {
  beforeEach(() => {
    const heroBoard = structuredClone(FLAGSHIP_STUDIO_TEMPLATES[0].state.artboards![0]) as Artboard;
    heroBoard.id = 'drop-hero-1';
    useStore.setState({
      artboards: [heroBoard],
      activeArtboardId: heroBoard.id,
      canvasSize: { width: 1080, height: 1350, name: 'Portrait' },
      brandKits: [
        {
          id: 'kit-drop',
          name: 'Lagos Noir Streetwear',
          colors: ['#09090B', '#F8FAFC', '#D4AF37', '#18181B'],
          fonts: ['Syne', 'Inter'],
        } as any,
      ],
      activeBrandKitId: 'kit-drop',
    } as any);
  });

  it('extracts ReferenceFacets from AST and feeds System One deterministically', () => {
    const board = useStore.getState().artboards[0];
    const ast = decompileArtboardToHierarchicalAST(board);
    const facets = extractReferenceFacets(ast);

    expect(facets.layoutScore).toBeGreaterThanOrEqual(25);
    expect(facets.colorPalette.length).toBeGreaterThan(0);

    const routing = classifyUserIntentFast({
      prompt: 'Launch my new sneaker drop',
      hasStyleReference: false,
      activeLayerCount: board.layers.length,
      canvasSize: { width: 1080, height: 1350 },
      referenceFacets: facets,
    } as any);
    expect(routing.decision).toBe('steal_and_remix');
  });

  it('bypasses slow image gen when user requests deterministic local Surface FX', () => {
    const fxRoute = classifyUserIntentFast({
      prompt: 'Apply liquid chrome surface FX to the headline',
      hasStyleReference: false,
      activeLayerCount: 4,
      canvasSize: { width: 1080, height: 1350 },
    });
    expect(fxRoute.decision).toBe('text_effects_agent');
    expect(fxRoute.source).toBe('local_fast_kernel');
  });

  it('generates an editable Speculative Layout Skeleton in < 20ms with RemixFacetControls', () => {
    useStore.getState().setRemixFacetControls({
      surfaceFX: 'liquid-chrome',
      colorMatch: 'brand',
      typographyMood: 'brand',
    });

    const t0 = performance.now();
    const skeleton = useStore.getState().triggerSpeculativeSkeleton('Midnight Obsidian Hoodie Drop');
    const elapsed = performance.now() - t0;

    expect(skeleton).not.toBeNull();
    expect(elapsed).toBeLessThan(20);
    expect(skeleton!.layers.length).toBeGreaterThanOrEqual(5);

    const headline = skeleton!.layers.find((l) => l.name === 'Hero Headline') as any;
    expect(headline.fontFamily).toBe('Syne');
    expect(headline.surfaceEffect?.type).toBe('liquid-chrome');
  });

  it('applies RemixFacetControls surfaceFX live during Brand Remix (3x)', () => {
    useStore.getState().setRemixFacetControls({ surfaceFX: 'gold-chrome' });
    const drafts = useStore.getState().remixActiveCanvasWithBrandKit();
    expect(drafts.length).toBe(3);

    const headlines = drafts[0].layers.filter((l: any) => l.type === 'text' && (l.fontSize || 0) >= 40) as any[];
    expect(headlines.length).toBeGreaterThan(0);
    expect(headlines.every((h) => h.surfaceEffect?.type === 'gold-chrome')).toBe(true);
  });

  it('tracks Unit Economics & Zero-Regeneration Export Rate accurately', () => {
    unitEconomicsTelemetry.reset();
    unitEconomicsTelemetry.markGenerationStart('proj-1', false);
    unitEconomicsTelemetry.recordProviderCall({
      projectId: 'proj-1',
      provider: 'openrouter',
      model: 'google/gemini-2.5-pro',
      estimatedUsd: 0.012,
      latencyMs: 1400,
      retried: false,
      succeeded: true,
    });
    unitEconomicsTelemetry.markFirstPreviewReady('proj-1');
    unitEconomicsTelemetry.markProjectExported('proj-1');

    const summary = unitEconomicsTelemetry.getGlobalSummary();
    expect(summary.exportedProjects).toBe(1);
    expect(summary.zeroRegenExportRate).toBe(1);
    expect(summary.avgUsdPerExportedDesign).toBe(0.012);
  });
});
