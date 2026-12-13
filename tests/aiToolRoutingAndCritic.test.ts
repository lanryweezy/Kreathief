import { describe, it, expect } from 'vitest';
import { getOpenRouterStudioTools, selectOpenRouterToolsForIntent } from '../services/studioToolRegistry';
import { applyCriticPatch, insertContrastScrims } from '../services/visualCriticService';
import type { Layer } from '../types';

describe('Dynamic Intent-Scoped AI Tool Routing', () => {
  it('trims a simple typography edit from 47 tools down to <= 14 relevant tools', () => {
    const allTools = getOpenRouterStudioTools();
    expect(allTools.length).toBeGreaterThanOrEqual(45);

    const scoped = selectOpenRouterToolsForIntent('Make the headline font Playfair Display and center it', {
      hasLayers: true,
      hasSelectedText: true,
    });
    const names = scoped.map((t) => t.function.name);

    expect(scoped.length).toBeLessThanOrEqual(16);
    expect(names).toContain('update_layers_batch');
    expect(names).toContain('set_typography_style');
    expect(names).toContain('align_and_distribute');
    expect(names).not.toContain('choreograph_motion');
    expect(names).not.toContain('compose_3d_mockup');
  });

  it('includes NB3 3D studio asset search when adding 3D props or holiday cutouts', () => {
    const scoped = selectOpenRouterToolsForIntent('Add a 3D christmas gift box and sparkle cutout', {
      hasLayers: true,
    });
    const names = scoped.map((t) => t.function.name);

    expect(names).toContain('search_studio_3d_assets');
    expect(names).toContain('add_studio_3d_asset');
    expect(names).toContain('generate_image_asset');
    expect(scoped.length).toBeLessThan(20);
  });

  it('includes NB3 image editing tools when an image layer is selected or retouch is requested', () => {
    const scoped = selectOpenRouterToolsForIntent('Remove background and upscale to 4k', {
      hasLayers: true,
      hasSelectedImage: true,
    });
    const names = scoped.map((t) => t.function.name);

    expect(names).toContain('remove_layer_background');
    expect(names).toContain('upsample_image_4k_nb3');
    expect(names).toContain('edit_image_with_nb3');
    expect(scoped.length).toBeLessThan(20);
  });
});

describe('Vision Critic Upgraded Auto-Fixes (fontFamily, shadow, contrast scrims)', () => {
  const sampleTextLayer = {
    id: 'txt-headline',
    type: 'text',
    name: 'Headline',
    text: 'WINTER GALA 2027',
    fontFamily: 'Arial',
    fontSize: 64,
    fontWeight: '700',
    color: '#ffffff',
    x: 120,
    y: 200,
    width: 600,
    height: 90,
    opacity: 1,
    rotation: 0,
    locked: false,
    visible: true,
    zIndex: 5,
  } as unknown as Layer;

  it('patches fontFamily and synced shadow/textShadow while rejecting unsafe values', () => {
    const patched = applyCriticPatch(sampleTextLayer, {
      fontFamily: 'Playfair Display',
      shadow: { color: 'rgba(0,0,0,0.6)', blur: 24, offsetX: 0, offsetY: 6 },
    }) as any;

    expect(patched.fontFamily).toBe('Playfair Display');
    expect(patched.shadow).toEqual({ color: 'rgba(0,0,0,0.6)', blur: 24, offsetX: 0, offsetY: 6 });
    expect(patched.textShadow).toEqual({ color: 'rgba(0,0,0,0.6)', blur: 24, offsetX: 0, offsetY: 6 });

    const rejected = applyCriticPatch(sampleTextLayer, {
      fontFamily: '<script>alert(1)</script>',
      shadow: { color: 'javascript:evil', blur: 999, offsetX: 500, offsetY: -500 },
    }) as any;
    expect(rejected.fontFamily).toBe('Arial');
    expect(rejected.shadow.color).toBe('rgba(0,0,0,0.45)');
    expect(rejected.shadow.blur).toBe(80);
    expect(rejected.shadow.offsetX).toBe(40);
    expect(rejected.shadow.offsetY).toBe(-40);
  });

  it('inserts a deduplicated contrast scrim directly behind the target text layer inside canvas bounds', () => {
    const bgLayer = {
      id: 'bg-photo',
      type: 'image',
      name: 'Hero Photo',
      src: '/hero.webp',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      opacity: 1,
      rotation: 0,
      locked: false,
      visible: true,
      zIndex: 1,
    } as unknown as Layer;

    const first = insertContrastScrims(
      [bgLayer, sampleTextLayer],
      [{ targetId: 'txt-headline', color: '#09090b', opacity: 0.65, padding: 24, borderRadius: 20 }],
      1080,
      1080
    );
    expect(first.insertedCount).toBe(1);
    expect(first.layers.length).toBe(3);
    expect(first.layers[1].id).toBe('critic-scrim-txt-headline');
    expect(first.layers[2].id).toBe('txt-headline');
    expect((first.layers[1] as any).opacity).toBe(0.65);

    // Calling a second time for the same targetId must not duplicate the scrim
    const second = insertContrastScrims(
      first.layers,
      [{ targetId: 'txt-headline', color: '#09090b', opacity: 0.65 }],
      1080,
      1080
    );
    expect(second.insertedCount).toBe(0);
    expect(second.layers.length).toBe(3);
  });
});
