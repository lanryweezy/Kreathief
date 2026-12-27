import { describe, expect, it } from 'vitest';
import {
  applyThemeSwitchToArtboard,
  intelligentReframeArtboard,
  REFRAME_PRESETS,
  STUDIO_THEME_PRESETS,
} from '../../../services/aiDirector/themeSwitchAndReframe';
import type { Artboard, ImageLayer, TextLayer } from '../../../types';

function makeSampleArtboard(): Artboard {
  const heroImg: ImageLayer = {
    id: 'hero_bottle',
    type: 'image',
    name: 'Hero Perfume Cutout',
    src: 'https://cdn.example.com/bottle.webp',
    x: 520,
    y: 340,
    width: 440,
    height: 660,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      blur: 0,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
    skewX: 0,
    skewY: 0,
  };

  const headline: TextLayer = {
    id: 'hl',
    type: 'text',
    name: 'Headline',
    text: 'OUD ROYAL LAGOS',
    x: 72,
    y: 140,
    width: 640,
    height: 120,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 72,
    fontFamily: 'Space Grotesk',
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 1.05,
    textTransform: 'uppercase',
  };

  const sub: TextLayer = {
    id: 'sub',
    type: 'text',
    name: 'Subheadline',
    text: 'Handcrafted botanical perfume.',
    x: 72,
    y: 290,
    width: 460,
    height: 54,
    rotation: 0,
    opacity: 0.9,
    locked: false,
    visible: true,
    fontSize: 26,
    fontFamily: 'Inter',
    fontWeight: '500',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#CBD5E1',
    letterSpacing: 0,
    lineHeight: 1.3,
    textTransform: 'none',
  };

  return {
    id: 'board_1',
    name: 'Oud Campaign',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#090A0F',
    layers: [heroImg, headline, sub],
  };
}

describe('PosterCopilot 1-Click Theme Switch & Intelligent Multi-Ratio Reframe', () => {
  it('switches palette and font pairing cleanly while preserving exact spatial coordinates', () => {
    const src = makeSampleArtboard();
    const res = applyThemeSwitchToArtboard(src, 'swiss-bone');

    expect(STUDIO_THEME_PRESETS.length).toBeGreaterThanOrEqual(6);
    expect(res.artboard.backgroundColor).toBe('#F5F1E8');
    expect(res.changedLayers).toBe(2);

    const hl = res.artboard.layers.find((l) => l.id === 'hl') as TextLayer;
    expect(hl.x).toBe(72);
    expect(hl.y).toBe(140);
    expect(hl.fontFamily).toBe('Space Grotesk');
    // Dark ink guaranteed on warm bone background
    expect(hl.color).not.toBe('#FFFFFF');
  });

  it('reframes cleanly across 9:16 Reels, 16:9 Widescreen, and A4 Print without stretching hero images', () => {
    const src = makeSampleArtboard();
    const origHero = src.layers[0] as ImageLayer;
    const origAspect = origHero.width / origHero.height;

    for (const preset of ['9:16', '16:9', 'a4-print'] as const) {
      const { artboard, notes } = intelligentReframeArtboard(src, preset);
      expect(artboard.width).toBe(REFRAME_PRESETS[preset].width);
      expect(artboard.height).toBe(REFRAME_PRESETS[preset].height);
      expect(notes.length).toBeGreaterThanOrEqual(1);

      const reframedHero = artboard.layers.find((l) => l.id === 'hero_bottle') as ImageLayer;
      const newAspect = reframedHero.width / reframedHero.height;
      // Preserves hero aspect ratio within 3% tolerance (zero stretching)
      expect(Math.abs(newAspect - origAspect) / origAspect).toBeLessThan(0.03);

      const hl = artboard.layers.find((l) => l.id === 'hl') as TextLayer;
      const sub = artboard.layers.find((l) => l.id === 'sub') as TextLayer;
      expect(sub.y).toBeGreaterThanOrEqual(hl.y + hl.height);
    }
  });
});
