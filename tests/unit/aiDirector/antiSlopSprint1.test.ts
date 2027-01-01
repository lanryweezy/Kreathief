import { describe, it, expect, beforeAll } from 'vitest';
import { healGeneratedLayers, type DesignBlueprint } from '../../../services/aiDesignDirector';
import { groundBlueprintLayersWithNb3Cutouts } from '../../../services/designAgentOrchestrator';
import { loadNb3Catalog } from '../../../services/nb3PackCatalogLoader';
import { buildRuntimeSystemPromptParts } from '../../../services/studioAgentRuntime';
import { buildCacheableSystemPrompt, MODEL_TIERS } from '../../../services/aiDirector/modelRouter';
import { AI_MODEL_ROLES } from '../../../config/aiModelRegistry';
import type { Layer } from '../../../types';

describe('AI Anti-Slop Sprint 1 Regressions', () => {
  beforeAll(async () => {
    await loadNb3Catalog();
  });

  it('grounds hero-cutout blueprint slots even when removeBackground is false', () => {
    const bp = {
      canvas: { width: 1080, height: 1080, background: '#101113' },
      layers: [
        {
          id: 'hero_cutout_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Gift Box Cutout',
          zIndex: 6,
          properties: {
            x: 240,
            y: 240,
            width: 600,
            height: 600,
            prompt: 'luxury christmas velvet gift box with gold bow',
            removeBackground: false,
          },
        },
      ],
      metadata: { title: 'Holiday Sale', description: 'Gift box promo', archetype: 'ecommerce', colorPalette: [] },
    } as unknown as DesignBlueprint;

    const grounded = groundBlueprintLayersWithNb3Cutouts(bp, 'Christmas holiday gift sale flyer', new Set());
    expect(grounded.get('hero_cutout_1')).toBeTruthy();
    expect(grounded.get('hero_cutout_1')?.endsWith('.webp')).toBe(true);
  });

  it('heals full-bleed photo headlines with a single edge gradient scrim instead of chunky rounded boxes', () => {
    const layers = [
      {
        id: 'bg_img',
        type: 'image',
        name: 'Backdrop Photo',
        src: 'https://example.com/photo.jpg',
        x: 0,
        y: 0,
        width: 1080,
        height: 1350,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        aiProvenance: { source: 'generated', role: 'background' },
      },
      {
        id: 'h1',
        type: 'text',
        name: 'Headline',
        text: 'AFRO NOCTURNE',
        fontFamily: 'Bebas Neue',
        fontSize: 120,
        fontWeight: '900',
        color: '#111111',
        x: 80,
        y: 120,
        width: 900,
        height: 140,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      },
      {
        id: 'h2',
        type: 'text',
        name: 'Subheadline',
        text: 'LAGOS LIVE',
        fontFamily: 'Space Grotesk',
        fontSize: 44,
        fontWeight: '700',
        color: '#F5F3EF',
        x: 80,
        y: 280,
        width: 700,
        height: 60,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      },
    ] as unknown as Layer[];

    const healed = healGeneratedLayers(layers, 1080, 1350, '#101113', false);
    const scrims = healed.filter((l) => l.id.startsWith('scrim_'));
    expect(scrims).toHaveLength(1);
    expect(scrims[0].id).toBe('scrim_edge_top');
    expect((scrims[0] as any).cornerRadius).toBe(0);
    expect((scrims[0] as any).gradient?.type).toBe('linear');
    expect(scrims[0].width).toBe(1080);
  });

  it('builds a concise anti-slop static prefix compatible with ephemeral prompt prefix caching', () => {
    const { staticPrefix, dynamicContext } = buildRuntimeSystemPromptParts('Tighten headline spacing');
    expect(staticPrefix).toContain('ANTI-SLOP CRAFT');
    expect(staticPrefix).toContain('Elevate');
    expect(staticPrefix.length).toBeLessThan(2600);

    const parts = buildCacheableSystemPrompt(staticPrefix, dynamicContext);
    expect(parts.length).toBeGreaterThanOrEqual(1);
    expect(parts[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(MODEL_TIERS.tiny).toBe(AI_MODEL_ROLES.tiny);
  });
});
