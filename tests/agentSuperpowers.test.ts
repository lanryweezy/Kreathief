import { describe, it, expect, beforeEach } from 'vitest';
import {
  applyCampaignStyleAcrossArtboards,
  buildToolFailureRecoveryHint,
  cloneLayerAcrossArtboards,
  computeSafeZoneAndOverlapRepairs,
  computeSafeZoneBounds,
} from '../services/agentSuperpowers';
import { resolveRecolorPaletteFromPrompt } from '../services/generativeRecolorService';
import { executeStudioTool, selectOpenRouterToolsForIntent } from '../services/studioToolRegistry';
import { useStore } from '../store/useStore';
import type { Artboard, ShapeLayer, TextLayer } from '../types';

function makeText(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: overrides.id || 'txt-1',
    type: 'text',
    name: overrides.name || 'Headline',
    text: overrides.text || 'STUDIO LAUNCH',
    x: overrides.x ?? 100,
    y: overrides.y ?? 100,
    width: overrides.width ?? 400,
    height: overrides.height ?? 90,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: overrides.fontSize ?? 48,
    fontFamily: overrides.fontFamily || 'Inter',
    fontWeight: overrides.fontWeight || '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: overrides.color || '#FFFFFF',
    letterSpacing: 0,
    lineHeight: 1.15,
    textTransform: 'none',
    ...overrides,
  };
}

function makeShape(overrides: Partial<ShapeLayer> = {}): ShapeLayer {
  return {
    id: overrides.id || 'shp-1',
    type: 'rectangle',
    name: overrides.name || 'Badge',
    x: overrides.x ?? 40,
    y: overrides.y ?? 40,
    width: overrides.width ?? 160,
    height: overrides.height ?? 56,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: overrides.color || '#E86A33',
    cornerRadius: 12,
    ...overrides,
  };
}

describe('AI Agent Superpowers (Safe Zones, Multi-Artboard Sync, Recovery & History)', () => {
  beforeEach(() => {
    const ab1: Artboard = {
      id: 'ab-feed',
      name: '1:1 Feed',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      layers: [
        makeShape({ id: 'logo-badge', name: 'Brand Badge', x: 880, y: 40, width: 160, height: 50 }),
        makeText({ id: 'hero-title', name: 'Headline', text: 'LAGOS NIGHTS', x: 80, y: 200, fontSize: 64 }),
        makeText({ id: 'body-copy', name: 'Subhead', text: 'December 2027 Edition', x: 80, y: 310, fontSize: 22 }),
      ],
    };
    const ab2: Artboard = {
      id: 'ab-reel',
      name: '9:16 Reel',
      x: 1200,
      y: 0,
      width: 1080,
      height: 1920,
      layers: [
        makeText({ id: 'reel-title', name: 'Reel Headline', text: 'LAGOS NIGHTS', x: 80, y: 40, fontSize: 64 }),
        makeText({ id: 'reel-sub', name: 'Reel Subhead', text: 'Tickets Live Now', x: 80, y: 60, fontSize: 24 }),
      ],
    };

    const store = useStore.getState();
    store.setArtboards([ab1, ab2]);
    store.setActiveArtboardId('ab-feed');
  });

  it('computes channel-aware safe zones and clamps + separates colliding 9:16 Reel layers', () => {
    const reelSafe = computeSafeZoneBounds(1080, 1920);
    expect(reelSafe.profile).toBe('vertical-reel-9-16');
    expect(reelSafe.top).toBeGreaterThan(200);
    expect(reelSafe.bottom).toBeLessThan(1600);

    const reelBoard = useStore.getState().artboards[1];
    const repair = computeSafeZoneAndOverlapRepairs(reelBoard);
    expect(repair.clampedCount).toBeGreaterThanOrEqual(2);
    expect(repair.overlapResolvedCount).toBeGreaterThanOrEqual(1);

    const newTitleY = repair.updates['reel-title']?.y ?? 0;
    const newSubY = repair.updates['reel-sub']?.y ?? 0;
    expect(newTitleY).toBeGreaterThanOrEqual(reelSafe.top);
    expect(newSubY).toBeGreaterThan(newTitleY);
  });

  it('clones a layer from the active artboard onto other campaign artboards with corner anchoring', () => {
    const state = useStore.getState();
    const res = cloneLayerAcrossArtboards(state.artboards[0].layers[0], state.artboards[0], state.artboards, {
      anchor: 'top-right',
      marginPx: 40,
    });

    expect(res.updatedArtboardCount).toBe(1);
    expect(res.clonedLayerIds.length).toBe(1);
    const clonedOnReel = res.artboards[1].layers[res.artboards[1].layers.length - 1];
    expect(clonedOnReel.name).toBe('Brand Badge');
    expect(clonedOnReel.x + clonedOnReel.width).toBe(1080 - 40);
    expect(clonedOnReel.y).toBe(40);
  });

  it('syncs colorway palette and typography across every artboard in a multi-slide campaign', () => {
    const palette = resolveRecolorPaletteFromPrompt('luxury matte emerald & gold');
    const res = applyCampaignStyleAcrossArtboards(useStore.getState().artboards, {
      palette,
      headlineFont: 'Syne',
      bodyFont: 'Plus Jakarta Sans',
    });

    expect(res.updatedArtboardCount).toBe(2);
    expect(res.touchedLayerCount).toBeGreaterThanOrEqual(5);

    const feedHeadline = res.artboards[0].layers.find((l) => l.id === 'hero-title') as TextLayer;
    const feedBody = res.artboards[0].layers.find((l) => l.id === 'body-copy') as TextLayer;
    const reelHeadline = res.artboards[1].layers.find((l) => l.id === 'reel-title') as TextLayer;
    expect(feedHeadline.fontFamily).toBe('Syne');
    expect(feedBody.fontFamily).toBe('Plus Jakarta Sans');
    expect(reelHeadline.fontFamily).toBe('Syne');
  });

  it('generates live self-healing recovery hints listing valid layer IDs when a tool fails', () => {
    const activeBoard = useStore.getState().artboards[0];
    const hint = buildToolFailureRecoveryHint('update_layers_batch', 'Layer "bad-id" not found', activeBoard);
    expect(hint).toContain('hero-title');
    expect(hint).toContain('logo-badge');

    const lockHint = buildToolFailureRecoveryHint('delete_layers', 'Layer is locked by user constraints', activeBoard);
    expect(lockHint).toContain('protected/locked');
  });

  it('executes clone_layer_to_artboards and fix_layout_and_safe_zones via executeStudioTool', async () => {
    const cloneOut = await executeStudioTool('clone_layer_to_artboards', {
      layerId: 'logo-badge',
      anchor: 'bottom-right',
    });
    expect(cloneOut.success).toBe(true);
    expect(cloneOut.didMutate).toBe(true);
    expect(useStore.getState().artboards[1].layers.length).toBe(3);

    useStore.getState().setActiveArtboardId('ab-reel');
    const safeOut = await executeStudioTool('fix_layout_and_safe_zones', {});
    expect(safeOut.success).toBe(true);
    expect(safeOut.didMutate).toBe(true);
  });

  it('routes natural language undo, safe-zone, multi-artboard sync, and cloning prompts to the right tools', () => {
    const undoTools = selectOpenRouterToolsForIntent('undo that last change please').map((t) => t.function.name);
    expect(undoTools).toContain('undo_or_redo_canvas');

    const safeTools = selectOpenRouterToolsForIntent('fix text overlap and safe zone clipping on this reel').map(
      (t) => t.function.name
    );
    expect(safeTools).toContain('fix_layout_and_safe_zones');

    const multiTools = selectOpenRouterToolsForIntent(
      'sync this palette across all artboards and clone logo to every slide'
    ).map((t) => t.function.name);
    expect(multiTools).toContain('sync_style_across_all_artboards');
    expect(multiTools).toContain('clone_layer_to_artboards');
  });
});
