import { describe, it, expect, beforeEach } from 'vitest';
import {
  RECOLOR_PRESETS,
  computeGenerativeRecolorUpdates,
  contrastRatio,
  ensureWcagContrastColor,
  resolveRecolorPaletteFromPrompt,
} from '../services/generativeRecolorService';
import {
  PATTERN_STYLE_OPTIONS,
  buildSeamlessPatternPrompt,
  createPatternFillConfig,
  loadSavedPatternSwatches,
  savePatternSwatch,
} from '../services/seamlessPatternService';
import {
  buildEditableTextLayersFromRetype,
  matchClosestKreathiefFont,
  type RetypeDetectedBlock,
} from '../services/aiRetypeService';
import { selectOpenRouterToolsForIntent } from '../services/studioToolRegistry';
import { exportToSvg } from '../services/exportService';
import type { Artboard, ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';

describe('Generative Recolor Engine (WCAG-Safe Palette Remapping)', () => {
  it('matches mood prompts to curated high-craft palettes', () => {
    const lagos = resolveRecolorPaletteFromPrompt('Lagos sunset warm terracotta');
    expect(lagos.name).toContain('Lagos Sunset');

    const cyber = resolveRecolorPaletteFromPrompt('cyberpunk neon noir');
    expect(cyber.name).toContain('Cyberpunk');

    const luxury = resolveRecolorPaletteFromPrompt('luxury matte emerald & gold');
    expect(luxury.name).toContain('Emerald');
    expect(RECOLOR_PRESETS.length).toBeGreaterThanOrEqual(8);
  });

  it('auto-heals low-contrast text colors to pass W3C WCAG AA (>= 4.5:1)', () => {
    const fixedOnDark = ensureWcagContrastColor('#222222', '#111111', 4.5);
    expect(contrastRatio(fixedOnDark, '#111111')).toBeGreaterThanOrEqual(4.5);

    const fixedOnLight = ensureWcagContrastColor('#EEEEEE', '#F4F1EA', 4.5);
    expect(contrastRatio(fixedOnLight, '#F4F1EA')).toBeGreaterThanOrEqual(4.5);
  });

  it('remaps vector shapes, strokes, and text layers with WCAG contrast verified against overlapping cards', () => {
    const card: ShapeLayer = {
      id: 'card-1',
      type: 'rectangle',
      name: 'CTA Card',
      x: 100,
      y: 100,
      width: 400,
      height: 180,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      color: '#cccccc',
      cornerRadius: 16,
      stroke: { color: '#999999', width: 2 },
    };

    const bodyText: TextLayer = {
      id: 'txt-body',
      type: 'text',
      name: 'Body Copy',
      text: 'Limited studio drop in Lagos',
      x: 120,
      y: 130,
      width: 340,
      height: 60,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontSize: 18,
      fontFamily: 'Inter',
      fontWeight: '600',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      color: '#333333',
      letterSpacing: 0,
      lineHeight: 1.3,
      textTransform: 'none',
    };

    const layers: Layer[] = [card, bodyText];
    const palette = resolveRecolorPaletteFromPrompt('luxury matte emerald & gold');
    const res = computeGenerativeRecolorUpdates(layers, palette, {
      artboardWidth: 1080,
      artboardHeight: 1080,
    });

    expect(res.recoloredLayerCount).toBe(2);
    expect(res.backgroundColor).toBe(palette.background);

    const newCardColor = (res.updates['card-1'] as Partial<ShapeLayer>).color as string;
    const newTextColor = (res.updates['txt-body'] as Partial<TextLayer>).color as string;
    expect(newCardColor).toBeTruthy();
    expect(contrastRatio(newTextColor, newCardColor)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Text-to-Seamless-Pattern Engine & Swatch Library', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('builds seamless orthographic tile prompts and clamps pattern fill parameters', () => {
    expect(PATTERN_STYLE_OPTIONS.length).toBe(6);
    const prompt = buildSeamlessPatternPrompt('Afrofuturist gold geometric motif', 'afrofuturist-gold');
    expect(prompt).toContain('Seamless tileable');
    expect(prompt).toContain('Afrofuturist gold geometric motif');
    expect(prompt).toContain('Adinkra');

    const cfg = createPatternFillConfig('https://assets.kreathief.com/p1.webp', {
      scale: 999,
      rotation: -400,
      opacity: 2,
    });
    expect(cfg.scale).toBe(300);
    expect(cfg.rotation).toBe(-180);
    expect(cfg.opacity).toBe(1);
    expect(cfg.enabled).toBe(true);
  });

  it('persists and deduplicates saved pattern swatches in localStorage', () => {
    const saved1 = savePatternSwatch({
      prompt: 'Botanical toile',
      style: 'botanical-toile',
      src: 'https://assets.kreathief.com/toile.webp',
    });
    const saved2 = savePatternSwatch({
      prompt: 'Gold motif',
      style: 'afrofuturist-gold',
      src: 'https://assets.kreathief.com/gold.webp',
    });
    const list = loadSavedPatternSwatches();
    expect(list.length).toBe(2);
    expect(list[0].id).toBe(saved2.id);
    expect(list[1].id).toBe(saved1.id);
  });
});

describe('Vertical Type & Seamless Pattern SVG Export', () => {
  it('emits W3C SVG <pattern> for patternFill shapes and vertical writing-mode for vertical text', () => {
    const patternShape: ShapeLayer = {
      id: 'pat-rect-1',
      type: 'rectangle',
      name: 'Pattern BG',
      x: 0,
      y: 0,
      width: 600,
      height: 600,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      color: '#111111',
      cornerRadius: 0,
      patternFill: {
        enabled: true,
        src: 'https://assets.kreathief.com/motif.webp',
        scale: 120,
        rotation: 30,
        opacity: 0.85,
      },
    };

    const verticalTitle: TextLayer = {
      id: 'vert-txt-1',
      type: 'text',
      name: 'Spine Title',
      text: 'ARCHIVE 2027',
      x: 500,
      y: 40,
      width: 64,
      height: 420,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontSize: 36,
      fontFamily: 'Syne',
      fontWeight: '800',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      color: '#FFFFFF',
      letterSpacing: 4,
      lineHeight: 1.1,
      textTransform: 'uppercase',
      writingMode: 'vertical-rl',
    };

    const artboard: Artboard = {
      id: 'ab-svg-1',
      name: 'Editorial',
      x: 0,
      y: 0,
      width: 600,
      height: 600,
      layers: [patternShape, verticalTitle],
    };

    const svg = exportToSvg(artboard.layers, '#111111', 600, 600);
    expect(svg).toContain('<pattern id="pat-rect-pat-rect-1"');
    expect(svg).toContain('patternTransform="rotate(30)"');
    expect(svg).toContain('fill="url(#pat-rect-pat-rect-1)"');
    expect(svg).toContain('writing-mode="tb"');
    expect(svg).toContain('writing-mode: vertical-rl');
  });
});

describe('AI Retype Font Matching & Agent Tool Routing', () => {
  it('matches commercial/foundry font names to real Google Fonts and projects normalized blocks', () => {
    expect(matchClosestKreathiefFont('Didot High Contrast Serif')).toBe('Playfair Display');
    expect(matchClosestKreathiefFont('Helvetica Neue Bold')).toBe('Inter');
    expect(matchClosestKreathiefFont('Gotham Geometric')).toBe('Montserrat');
    expect(matchClosestKreathiefFont('Druk Wide Extended')).toBe('Syne');
    expect(matchClosestKreathiefFont('Courier Code Mono')).toBe('JetBrains Mono');

    const img: Pick<ImageLayer, 'x' | 'y' | 'width' | 'height'> = {
      x: 100,
      y: 50,
      width: 800,
      height: 1000,
    };
    const blocks: RetypeDetectedBlock[] = [
      {
        text: 'DETTY DECEMBER 2027',
        fontFamily: 'Druk Wide',
        fontWeight: '800',
        fontStyle: 'normal',
        color: '#f6b856',
        textAlign: 'center',
        letterSpacing: 2,
        xPct: 0.1,
        yPct: 0.2,
        widthPct: 0.8,
        heightPct: 0.12,
      },
    ];

    const layers = buildEditableTextLayersFromRetype(img, blocks);
    expect(layers.length).toBe(1);
    expect(layers[0].fontFamily).toBe('Syne');
    expect(layers[0].x).toBe(180);
    expect(layers[0].y).toBe(250);
    expect(layers[0].width).toBe(640);
    expect(layers[0].height).toBe(120);
    expect(layers[0].color).toBe('#F6B856');
    expect(layers[0].autoFit).toBe(true);
  });

  it('routes natural language Recolor, Pattern, and Retype prompts to the dedicated AI agent tools', () => {
    const recolorTools = selectOpenRouterToolsForIntent('recolor this whole flyer to Lagos sunset warm terracotta').map(
      (t) => t.function.name
    );
    expect(recolorTools).toContain('generative_recolor_artboard');

    const patternTools = selectOpenRouterToolsForIntent('generate a seamless Afrofuturist gold geometric pattern').map(
      (t) => t.function.name
    );
    expect(patternTools).toContain('generate_seamless_pattern');

    const retypeTools = selectOpenRouterToolsForIntent('identify font on this flyer and retype into editable text').map(
      (t) => t.function.name
    );
    expect(retypeTools).toContain('retype_image_to_editable_text');
  });
});
