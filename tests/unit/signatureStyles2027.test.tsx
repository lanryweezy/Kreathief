import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  buildRhinestoneFilterPrimitives,
  buildGemTileSvg,
  clampGemPitch,
  defaultGemPitchForFontSize,
} from '../../utils/rhinestoneFilter';
import { applyTextEffectPreset, getPresetsByCategory } from '../../services/textEffectPresets';
import {
  DESIGN_STYLE_DATABASE,
  STYLE_CATEGORIES,
  getSignatureStyleForPrompt,
  getStyleById,
} from '../../services/designStyleDatabase';
import { applySignatureStyleFinishing } from '../../services/collageFinishingEngine';
import { resolveDynamicCreativeDirections } from '../../services/designAgentOrchestrator';
import { COLLAGE_KIT_PACK } from '../../constants/collageKitPack';
import { CollageFxControls } from '../../components/toolbar/CollageFxControls';
import { exportToSvg } from '../../services/exportService';
import type { ImageLayer, Layer, TextLayer } from '../../types';

const text = (id: string, fontSize: number, extra: Partial<TextLayer> = {}): TextLayer =>
  ({
    id,
    type: 'text',
    text: id.toUpperCase(),
    x: 100,
    y: 100,
    width: 600,
    height: fontSize * 1.2,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#111111',
    fontFamily: 'Inter',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.2,
    textTransform: 'none',
    ...extra,
  }) as TextLayer;

const image = (id: string, x: number, y: number, w: number, h: number, extra: Partial<ImageLayer> = {}): ImageLayer =>
  ({
    id,
    type: 'image',
    name: id,
    src: 'https://example.com/photo.jpg',
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    ...extra,
  }) as ImageLayer;

describe('Bedazzled rhinestone filter', () => {
  it('builds a tiled gem field with setting, glint and sparkle for both variants', () => {
    const tinted = buildRhinestoneFilterPrimitives({ variant: 'rhinestone', scale: 12, intensity: 1 });
    for (const primitive of [
      '<feImage',
      '<feTile',
      'SourceAlpha',
      '<feSpecularLighting',
      '<feMerge',
      '<feDropShadow',
    ]) {
      expect(tinted).toContain(primitive);
    }
    expect(tinted).toContain('mode="multiply"'); // stones take the fill color

    const crystal = buildRhinestoneFilterPrimitives({ variant: 'crystal-pave', scale: 12 });
    expect(crystal).not.toContain('mode="multiply"');
    expect(crystal).toContain('flood-color="#1f2329"'); // dark silver setting
    expect(buildGemTileSvg(12, 'rhinestone')).toContain('viewBox="0 0 12 12"');
  });

  it('scales gem pitch with font size and clamps extremes', () => {
    expect(defaultGemPitchForFontSize(40)).toBeLessThan(defaultGemPitchForFontSize(200));
    expect(defaultGemPitchForFontSize(2000)).toBe(28);
    expect(clampGemPitch(1)).toBe(4);
    expect(clampGemPitch(undefined)).toBe(10);
  });

  it('exposes a Bedazzled text effect category whose presets size gems to the layer', () => {
    const presets = getPresetsByCategory('bedazzled');
    expect(presets.length).toBeGreaterThanOrEqual(4);
    const changes = applyTextEffectPreset(text('t', 180), 'pinkDiamante');
    expect(changes.surfaceEffect).toMatchObject({
      enabled: true,
      preset: 'rhinestone',
      scale: defaultGemPitchForFontSize(180),
    });
  });

  it('exports rhinestone text to SVG with the same filter primitives', () => {
    const svg = exportToSvg(
      [text('headline', 160, { surfaceEffect: { enabled: true, preset: 'crystal-pave', scale: 14 } })],
      true,
      1080,
      1080
    );
    expect(svg).toContain('<feTile');
    expect(svg).toContain('filter="url(#filter-headline)"');
  });
});

describe('2027 signature styles', () => {
  it('registers all seven styles under 2027 Trending with executable art direction', () => {
    for (const id of [
      'bedazzled',
      'mixedMedia',
      'photoCollage',
      'loFiXerox',
      'aiHyperrealism',
      'whimsicalEditorial',
      'editorialMagazine',
    ]) {
      const style = getStyleById(id);
      expect(style, id).toBeDefined();
      expect(style!.category).toBe('trending');
      expect(style!.artDirection?.recipe.length).toBeGreaterThanOrEqual(3);
      expect(style!.artDirection?.imagePrompt.length).toBeGreaterThan(20);
      expect(style!.icon).toMatch(/^[A-Z]{2,4}$/);
    }
    expect(STYLE_CATEGORIES.trending.name).toBe('2027 Trending');
    expect(Object.keys(DESIGN_STYLE_DATABASE).length).toBeGreaterThanOrEqual(67);
  });

  it('detects only explicitly requested signature styles', () => {
    expect(getSignatureStyleForPrompt('a bedazzled birthday flyer for Tolu')?.id).toBe('bedazzled');
    expect(getSignatureStyleForPrompt('rhinestone headline for a club night')?.id).toBe('bedazzled');
    expect(getSignatureStyleForPrompt('photocopied xerox zine for a punk gig')?.id).toBe('loFiXerox');
    expect(getSignatureStyleForPrompt('photo collage of our summer trip with ripped photo edges')?.id).toBe(
      'photoCollage'
    );
    expect(getSignatureStyleForPrompt('mixed media poster for an art fair')?.id).toBe('mixedMedia');
    expect(getSignatureStyleForPrompt('a magazine cover for our fashion label')?.id).toBe('editorialMagazine');
    expect(getSignatureStyleForPrompt('hyperrealistic sneaker launch visual')?.id).toBe('aiHyperrealism');
    expect(getSignatureStyleForPrompt('whimsical storybook bakery newsletter')?.id).toBe('whimsicalEditorial');
    expect(getSignatureStyleForPrompt('flyer for my coffee shop opening')).toBeNull();
  });

  it('injects the requested style recipe into every creative direction', () => {
    const directions = resolveDynamicCreativeDirections('bedazzled birthday flyer for Ada', undefined, {
      width: 1080,
      height: 1350,
    });
    expect(directions.length).toBeGreaterThan(0);
    for (const d of directions) {
      expect(d.brief).toContain('Signature style (explicitly requested, MANDATORY): Bedazzled');
      expect(d.imagePrompt).toContain('jewel-tone');
    }
    const plain = resolveDynamicCreativeDirections('flyer for my coffee shop', undefined, {
      width: 1080,
      height: 1080,
    });
    expect(plain.every((d) => !d.brief.includes('Signature style'))).toBe(true);
  });
});

describe('signature style finishing pass', () => {
  const canvas = { width: 1080, height: 1350 };

  it('Bedazzled sets the dominant headline in rhinestone pave with a readable fill', () => {
    const layers: Layer[] = [text('small', 28), text('big', 180, { color: '#0a0a0a' })];
    const { layers: out, notes } = applySignatureStyleFinishing(layers, getStyleById('bedazzled')!, canvas);
    const big = out.find((l) => l.id === 'big') as TextLayer;
    expect(big.surfaceEffect).toMatchObject({ enabled: true, preset: 'rhinestone' });
    expect(big.color).toBe(getStyleById('bedazzled')!.palette.primary);
    expect((out.find((l) => l.id === 'small') as TextLayer).surfaceEffect).toBeUndefined();
    expect(notes.length).toBe(1);
  });

  it('Photo Collage tears the hero photo and pins it with washi and a staple above it', () => {
    const layers: Layer[] = [image('bg', 0, 0, 1080, 1350), image('hero', 200, 300, 600, 700), text('headline', 120)];
    const { layers: out } = applySignatureStyleFinishing(layers, getStyleById('photoCollage')!, canvas);
    const hero = out.find((l) => l.id === 'hero') as ImageLayer;
    expect(hero.tornEdge).toMatchObject({ enabled: true, paperBorder: 9 });
    expect(hero.rotation).not.toBe(0);
    expect((out.find((l) => l.id === 'bg') as ImageLayer).tornEdge).toBeUndefined();

    const heroIndex = out.findIndex((l) => l.id === 'hero');
    const overlays = out.filter((l) => (l as any).aiProvenance?.role === 'collage-overlay');
    expect(overlays.map((o) => o.name)).toEqual(['Collage Washi', 'Collage Staple']);
    expect(out.indexOf(overlays[0]!)).toBe(heroIndex + 1);
    expect((overlays[0] as ImageLayer).src.startsWith('data:image/svg+xml')).toBe(true);
  });

  it('Lo-Fi Xerox bakes the print effect into every photo but skips SVG graphics', () => {
    const layers: Layer[] = [
      image('photo', 100, 100, 500, 500),
      image('sticker', 600, 600, 100, 100, { src: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E' }),
    ];
    const { layers: out } = applySignatureStyleFinishing(layers, getStyleById('loFiXerox')!, canvas);
    expect((out.find((l) => l.id === 'photo') as ImageLayer).printEffect).toMatchObject({
      enabled: true,
      mode: 'xerox',
    });
    expect((out.find((l) => l.id === 'sticker') as ImageLayer).printEffect).toBeUndefined();
  });

  it('is a no-op for styles without finishing (pure art direction)', () => {
    const layers: Layer[] = [image('hero', 0, 0, 500, 500), text('h', 100)];
    const { layers: out, notes } = applySignatureStyleFinishing(layers, getStyleById('editorialMagazine')!, canvas);
    expect(out).toBe(layers);
    expect(notes).toEqual([]);
  });

  it('ships a Collage Kit with tape, staples, pins and torn paper', () => {
    const ids = COLLAGE_KIT_PACK.items.map((i) => i.id);
    for (const id of ['ck-masking-tape', 'ck-washi-stripes', 'ck-staple', 'ck-push-pin', 'ck-torn-paper-white']) {
      expect(ids).toContain(id);
    }
  });
});

describe('CollageFxControls', () => {
  it('turns on xerox print and the torn edge through the layer update callback', () => {
    const onUpdate = vi.fn();
    const layer = image('hero', 0, 0, 400, 400);
    const { rerender } = render(<CollageFxControls layer={layer} handleUpdateLayer={onUpdate} />);

    fireEvent.click(screen.getByTestId('print-mode-xerox'));
    expect(onUpdate).toHaveBeenLastCalledWith({
      printEffect: expect.objectContaining({ enabled: true, mode: 'xerox', contrast: 1.6 }),
    });

    fireEvent.click(screen.getByTestId('torn-edge-toggle'));
    expect(onUpdate).toHaveBeenLastCalledWith({
      tornEdge: expect.objectContaining({ enabled: true, roughness: 0.55, paperBorder: 6 }),
    });

    rerender(
      <CollageFxControls
        layer={{ ...layer, tornEdge: { enabled: false, roughness: 0.3 } }}
        handleUpdateLayer={onUpdate}
      />
    );
    fireEvent.click(screen.getByTestId('torn-edge-toggle'));
    expect(onUpdate).toHaveBeenLastCalledWith({
      tornEdge: expect.objectContaining({ enabled: true, roughness: 0.3 }),
    });
  });
});
