/**
 * Deterministic unit tests (no real model call).
 * Verifies local rule-based routing, slash command registry, and automatic grid tidy-up geometry.
 * Does not measure visual design quality or taste.
 */
import { describe, expect, it } from 'vitest';
import { classifyUserIntentFast } from '../../services/systemOneDecisionEngine';
import { tidyUpLayers } from '../../utils/layoutUtils';
import { STUDIO_SLASH_COMMANDS } from '../../utils/promptEnhancer';
import type { Layer } from '../../types';

describe('Automatic Studio Rule-Based Routing & Layout Checks (no real model call)', () => {
  it('routes ad batch, launch drop, gold chrome FX, tidy up, and WCAG contrast repair deterministically', () => {
    const baseCtx = {
      hasStyleReference: false,
      activeLayerCount: 4,
      canvasSize: { width: 1080, height: 1080, name: 'Square' },
    };

    expect(
      classifyUserIntentFast({
        ...baseCtx,
        prompt: 'Create a 12-angle static ad batch for Street Heart 450GSM hoodie',
      }).decision
    ).toBe('omnichannel_campaign');

    expect(
      classifyUserIntentFast({
        ...baseCtx,
        prompt: 'Create a 6-piece launch drop kit for Kreathief',
      }).decision
    ).toBe('omnichannel_campaign');

    expect(
      classifyUserIntentFast({
        ...baseCtx,
        prompt: 'Apply gold chrome text effect to the headline',
      }).decision
    ).toBe('text_effects_agent');

    expect(
      classifyUserIntentFast({
        ...baseCtx,
        prompt: 'Tidy up spacing and align layers cleanly on this artboard',
      }).decision
    ).toBe('in_place_transform');

    expect(
      classifyUserIntentFast({
        ...baseCtx,
        prompt: 'Audit and fix WCAG text contrast across all layers',
      }).decision
    ).toBe('accessibility_audit');
  });

  it('exposes /launch-video, /launch-reel, /ad-batch, /launch-drop, /tidy-up, and /contrast slash commands', () => {
    const cmds = STUDIO_SLASH_COMMANDS.map((c) => c.command);
    expect(cmds).toContain('/launch-video');
    expect(cmds).toContain('/launch-reel');
    expect(cmds).toContain('/ad-batch');
    expect(cmds).toContain('/launch-drop');
    expect(cmds).toContain('/tidy-up');
    expect(cmds).toContain('/contrast');
  });

  it('tidyUpLayers snaps 6 staggered 260px cards into a proportional 2x3 grid without overflowing 1080px bounds', () => {
    const mockLayers: Layer[] = [
      {
        id: 'c1',
        type: 'rectangle',
        name: 'Card 1',
        x: 82,
        y: 195,
        width: 260,
        height: 290,
        rotation: 0,
        opacity: 1,
        color: '#111',
        cornerRadius: 16,
        visible: true,
        locked: false,
      },
      {
        id: 'c2',
        type: 'rectangle',
        name: 'Card 2',
        x: 410,
        y: 120,
        width: 260,
        height: 290,
        rotation: 0,
        opacity: 1,
        color: '#111',
        cornerRadius: 16,
        visible: true,
        locked: false,
      },
      {
        id: 'c3',
        type: 'rectangle',
        name: 'Card 3',
        x: 725,
        y: 255,
        width: 260,
        height: 290,
        rotation: 0,
        opacity: 1,
        color: '#111',
        cornerRadius: 16,
        visible: true,
        locked: false,
      },
      {
        id: 'c4',
        type: 'rectangle',
        name: 'Card 4',
        x: 115,
        y: 590,
        width: 240,
        height: 240,
        rotation: 0,
        opacity: 1,
        color: '#222',
        cornerRadius: 16,
        visible: true,
        locked: false,
      },
      {
        id: 'c5',
        type: 'rectangle',
        name: 'Card 5',
        x: 450,
        y: 530,
        width: 240,
        height: 240,
        rotation: 0,
        opacity: 1,
        color: '#222',
        cornerRadius: 16,
        visible: true,
        locked: false,
      },
      {
        id: 'c6',
        type: 'rectangle',
        name: 'Card 6',
        x: 740,
        y: 650,
        width: 240,
        height: 240,
        rotation: 0,
        opacity: 1,
        color: '#222',
        cornerRadius: 16,
        visible: true,
        locked: false,
      },
    ];

    const updates = tidyUpLayers(mockLayers);
    expect(updates).toHaveLength(6);

    const byId = Object.fromEntries(updates.map((u) => [u.id, u.changes]));

    // Exact original order preserved left-to-right across both rows
    expect(byId.c1.x!).toBeLessThan(byId.c2.x!);
    expect(byId.c2.x!).toBeLessThan(byId.c3.x!);
    expect(byId.c4.x!).toBeLessThan(byId.c5.x!);
    expect(byId.c5.x!).toBeLessThan(byId.c6.x!);

    // Row 1 aligned on the same y, Row 2 aligned below Row 1
    expect(byId.c1.y).toBe(byId.c2.y);
    expect(byId.c2.y).toBe(byId.c3.y);
    expect(byId.c4.y).toBe(byId.c5.y);
    expect(byId.c5.y).toBe(byId.c6.y);
    expect(byId.c4.y!).toBeGreaterThan(byId.c1.y! + 290);

    // Zero horizontal overflow past the 1080px artboard edge
    expect(byId.c3.x! + 260).toBeLessThanOrEqual(1080);
    expect(byId.c6.x! + 240).toBeLessThanOrEqual(1080);
  });
});
