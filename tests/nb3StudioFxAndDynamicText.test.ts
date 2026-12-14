import { describe, it, expect, beforeEach } from 'vitest';
import {
  describeLightDirection,
  buildRelightPrompt,
  buildRotateObjectPrompt,
  buildHarmonizePrompt,
  ROTATE_OBJECT_PRESETS,
  RELIGHT_COLOR_PRESETS,
} from '../services/nb3StudioFxService';
import { computeAutoFitFontSize } from '../utils/dynamicTextFit';
import { selectOpenRouterToolsForIntent } from '../services/studioToolRegistry';
import { useStore } from '../store/useStore';
import type { TextLayer } from '../types';

describe('NB3 Studio FX (Harmonize, Relight, 3D Turn Angle)', () => {
  it('maps 2D light coordinates into accurate studio direction descriptions', () => {
    expect(describeLightDirection(0.15, 0.15)).toBe('top-left 45-degree studio key light');
    expect(describeLightDirection(0.85, 0.2)).toBe('top-right 45-degree studio key light');
    expect(describeLightDirection(0.5, 0.1)).toContain('overhead');
    expect(describeLightDirection(0.5, 0.9)).toContain('under-lit');
    expect(describeLightDirection(0.1, 0.5)).toContain('left-side');
    expect(describeLightDirection(0.9, 0.5)).toContain('right-side');
    expect(describeLightDirection(0.5, 0.5)).toContain('front-centered');
  });

  it('builds physical NB3 relight prompts with clamped intensity and hex normalization', () => {
    const prompt = buildRelightPrompt({
      enabled: true,
      x: 0.12,
      y: 0.18,
      color: '#ff9d47',
      intensity: 140,
      ambientTone: 'warm',
    });

    expect(prompt).toContain('top-left 45-degree studio key light');
    expect(prompt).toContain('#FF9D47');
    expect(prompt).toContain('100% intensity');
    expect(prompt).toContain('warm ambient fill');
    expect(RELIGHT_COLOR_PRESETS.length).toBeGreaterThanOrEqual(5);
  });

  it('builds 3D angle rotation prompts for every preset with transparency toggle', () => {
    expect(ROTATE_OBJECT_PRESETS.length).toBe(7);

    const isolatedPrompt = buildRotateObjectPrompt('right-3-4', true);
    expect(isolatedPrompt).toContain('35 degrees toward the right');
    expect(isolatedPrompt).toContain('#00FF00 chroma green background');

    const scenePrompt = buildRotateObjectPrompt('low-hero', false);
    expect(scenePrompt).toContain('low-angle upward hero');
    expect(scenePrompt).toContain('surrounding studio lighting');
  });

  it('builds Generative Harmonize prompts both with and without a backdrop reference', () => {
    const withBackdrop = buildHarmonizePrompt({ hasBackdropReference: true });
    expect(withBackdrop).toContain('Image 2');
    expect(withBackdrop).toContain('Preserve Image 1');

    const withoutBackdrop = buildHarmonizePrompt({
      hasBackdropReference: false,
      ambientHex: '#10b981',
      mood: 'emerald night studio',
    });
    expect(withoutBackdrop).toContain('#10B981');
    expect(withoutBackdrop).toContain('emerald night studio');
  });

  it('routes Harmonize, Relight, and 3D Rotate user intents to the dedicated NB3 agent tools', () => {
    const harmonizeNames = selectOpenRouterToolsForIntent('harmonize this sneaker cutout into the background').map(
      (t) => t.function.name
    );
    expect(harmonizeNames).toContain('harmonize_layer_with_scene');

    const relightNames = selectOpenRouterToolsForIntent(
      'relight the hero portrait from top left with warm tungsten'
    ).map((t) => t.function.name);
    expect(relightNames).toContain('relight_image_with_nb3');

    const rotateNames = selectOpenRouterToolsForIntent('turn object angle to right 3/4 view in 3d').map(
      (t) => t.function.name
    );
    expect(rotateNames).toContain('rotate_object_with_nb3');
  });
});

describe('Dynamic Auto-Fit Text Engine and Store Reactivity', () => {
  beforeEach(() => {
    const state = useStore.getState();
    state.setArtboards([
      {
        id: 'ab-autofit',
        name: 'AutoFit Test',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        layers: [],
      },
    ]);
    state.setActiveArtboardId('ab-autofit');
  });

  it('scales fontSize up for larger boxes and down for tighter boxes within bounds', () => {
    const small = computeAutoFitFontSize('GRAND OPENING', 160, 48, { minFontSize: 10, maxFontSize: 220 });
    const large = computeAutoFitFontSize('GRAND OPENING', 720, 220, { minFontSize: 10, maxFontSize: 220 });

    expect(small).toBeGreaterThanOrEqual(10);
    expect(large).toBeLessThanOrEqual(220);
    expect(large).toBeGreaterThan(small);
  });

  it('shrinks fontSize when copy grows longer inside the same boundary', () => {
    const shortFit = computeAutoFitFontSize('SALE', 300, 100);
    const longFit = computeAutoFitFontSize('LIMITED EDITION HOLIDAY COLLECTION NOW AVAILABLE WORLDWIDE', 300, 100);
    expect(longFit).toBeLessThan(shortFit);
  });

  it('automatically recalculates fontSize on updateLayer when autoFit is enabled and keeps fixed height', () => {
    const textLayer: TextLayer = {
      id: 'txt-dyn-1',
      type: 'text',
      name: 'Dynamic Headline',
      text: 'SUMMER DROP',
      x: 100,
      y: 100,
      width: 240,
      height: 70,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontSize: 24,
      fontFamily: 'Inter',
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      color: '#ffffff',
      lineHeight: 1.15,
      letterSpacing: 0,
      autoFit: false,
    };

    useStore.getState().setLayers([textLayer]);

    // Turning on autoFit immediately fits fontSize to 240x70
    useStore.getState().updateLayer('txt-dyn-1', { autoFit: true } as Partial<TextLayer>);
    const afterEnable = useStore.getState().artboards[0].layers[0] as TextLayer;
    expect(afterEnable.autoFit).toBe(true);
    const enabledSize = afterEnable.fontSize;

    // Expanding box grows fontSize automatically
    useStore.getState().updateLayer('txt-dyn-1', { width: 680, height: 220 });
    const afterExpand = useStore.getState().artboards[0].layers[0] as TextLayer;
    expect(afterExpand.fontSize).toBeGreaterThan(enabledSize);
    expect(afterExpand.width).toBe(680);
    expect(afterExpand.height).toBe(220);

    // Making text much longer shrinks fontSize while keeping height locked at 220
    useStore.getState().updateLayer('txt-dyn-1', {
      text: 'EXCLUSIVE 2027 STUDIO ARCHIVE RELEASE — LIMITED RUN AVAILABLE IN LAGOS AND LONDON',
    } as Partial<TextLayer>);
    const afterLongCopy = useStore.getState().artboards[0].layers[0] as TextLayer;
    expect(afterLongCopy.fontSize).toBeLessThan(afterExpand.fontSize);
    expect(afterLongCopy.height).toBe(220);
  });

  it('leaves fontSize untouched on box resize when autoFit is disabled', () => {
    const textLayer: TextLayer = {
      id: 'txt-static-1',
      type: 'text',
      name: 'Static Headline',
      text: 'STATIC COPY',
      x: 50,
      y: 50,
      width: 240,
      height: 70,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontSize: 32,
      fontFamily: 'Inter',
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      color: '#ffffff',
      lineHeight: 1.2,
      letterSpacing: 0,
      autoFit: false,
    };

    useStore.getState().setLayers([textLayer]);
    useStore.getState().updateLayer('txt-static-1', { width: 640, height: 240 });
    const updated = useStore.getState().artboards[0].layers[0] as TextLayer;
    expect(updated.fontSize).toBe(32);
  });
});
