import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  BADGE_FRAME_STYLES,
  BADGE_PRESETS,
  buildNotchedStampPath,
  buildScallopedSealPath,
  generateBadgeLayers,
  generateStampImageLayer,
  renderBadgeToSvgString,
} from '../../services/badgePathGenerator';
import { CurvedBadgeStudio } from '../../components/panels/text/CurvedBadgeStudio';
import { buildCurvedTextGeometry } from '../../utils/curvedTextPath';
import type { TextLayer } from '../../types';

describe('Pro Curved Seals & Stamps Studio', () => {
  it('generates 8 commercial seal archetypes and valid scalloped/notched SVG perimeters', () => {
    expect(BADGE_PRESETS).toHaveLength(8);
    expect(BADGE_FRAME_STYLES).toHaveLength(5);

    const waxPath = buildScallopedSealPath();
    expect(waxPath.startsWith('M ')).toBe(true);
    expect(waxPath.includes('Q ')).toBe(true);
    expect(waxPath.endsWith('Z')).toBe(true);

    const stampPath = buildNotchedStampPath();
    expect(stampPath.startsWith('M ')).toBe(true);
    expect(stampPath.includes('L ')).toBe(true);
    expect(stampPath.endsWith('Z')).toBe(true);
  });

  it('generates mathematically concentric grouped layers with correct upward top (+curve) and right-side-up bottom (-curve) circle paths', () => {
    const preset = BADGE_PRESETS[0]!;
    const layers = generateBadgeLayers(preset, 1080, 1080);

    // Parent group marker exists and every child references its exact groupId
    const groupMarker = layers.find((l) => l.type === 'group');
    expect(groupMarker).toBeDefined();
    expect(groupMarker!.id).toMatch(/^badge_grp_/);
    const children = layers.filter((l) => l.type !== 'group');
    expect(children.length).toBeGreaterThanOrEqual(6);
    for (const child of children) {
      expect(child.groupId).toBe(groupMarker!.id);
    }

    const topArc = layers.find((l) => l.name.includes('Top Arc')) as TextLayer | undefined;
    const bottomArc = layers.find((l) => l.name.includes('Bottom Arc')) as TextLayer | undefined;
    expect(topArc).toBeDefined();
    expect(bottomArc).toBeDefined();

    // Critical geometry check: positive circle curve arches cleanly over top, negative hugs bottom right-side-up
    expect(topArc!.warpStyle).toBe('circle');
    expect(topArc!.curve).toBeGreaterThan(0);
    expect(bottomArc!.warpStyle).toBe('circle');
    expect(bottomArc!.curve).toBeLessThan(0);

    // Outer vector frame must not carry a rectangular CSS box-shadow
    const outerFrame = children.find((l) => l.name.includes('Outer Frame'));
    expect(outerFrame).toBeDefined();
    expect(outerFrame!.shadow).toBeUndefined();

    // Both concentric circles must share the exact vertical center of the 1080x1080 canvas (540px)
    const topCenterY = topArc!.y + topArc!.height / 2;
    const bottomCenterY = bottomArc!.y + bottomArc!.height / 2;
    expect(Math.abs(topCenterY - 540)).toBeLessThanOrEqual(1);
    expect(Math.abs(bottomCenterY - 540)).toBeLessThanOrEqual(1);
  });

  it('renders live SVG previews and 1-layer vector stamps with non-degenerate circular textPath elements', () => {
    const svg = renderBadgeToSvgString(BADGE_PRESETS[1]!, 'test');
    expect(svg).toContain('<textPath href="#kt-top-test" xlink:href="#kt-top-test" startOffset="50%">MAISON DE PARFUM');
    expect(svg).toContain('<textPath href="#kt-bot-test" xlink:href="#kt-bot-test" startOffset="50%">EDITION LIMITEE');

    const topGeo = buildCurvedTextGeometry({ width: 420, fontSize: 18, mode: 'circle', curve: 71 });
    const botGeo = buildCurvedTextGeometry({ width: 420, fontSize: 17, mode: 'circle', curve: -62 });
    expect(topGeo.pathD).toMatch(/^M -?\d+\.\d+ -?\d+\.\d+ A \d+ \d+ 0 1 1 -?\d+\.\d+ -?\d+\.\d+$/);
    expect(botGeo.pathD).toMatch(/^M -?\d+\.\d+ -?\d+\.\d+ A \d+ \d+ 0 1 0 -?\d+\.\d+ -?\d+\.\d+$/);

    const stamp = generateStampImageLayer(BADGE_PRESETS[2]!, 1080, 1080);
    expect(stamp.type).toBe('image');
    expect(stamp.src.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
  });

  it('updates live CurvedBadgeStudio copy, frame geometry, and transparent stamp mode before adding to canvas', () => {
    const onAddEditableBadge = vi.fn();
    const onAddVectorStamp = vi.fn();

    render(<CurvedBadgeStudio onAddEditableBadge={onAddEditableBadge} onAddVectorStamp={onAddVectorStamp} />);

    expect(screen.getByTestId('badge-live-preview-img')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('badge-input-center'), { target: { value: 'KREATHIEF' } });
    fireEvent.click(screen.getByTestId('badge-frame-scalloped-wax'));
    fireEvent.click(screen.getByTestId('badge-transparent-toggle'));
    fireEvent.click(screen.getByTestId('add-editable-badge-btn'));

    expect(onAddEditableBadge).toHaveBeenCalledTimes(1);
    const submitted = onAddEditableBadge.mock.calls[0]![0];
    expect(submitted.centerText).toBe('KREATHIEF');
    expect(submitted.frameStyle).toBe('scalloped-wax');
    expect(submitted.transparentFill).toBe(true);

    fireEvent.click(screen.getByTestId('add-vector-stamp-btn'));
    expect(onAddVectorStamp).toHaveBeenCalledTimes(1);
  });
});
