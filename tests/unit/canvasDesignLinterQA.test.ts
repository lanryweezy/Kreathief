import { describe, it, expect } from 'vitest';
import { computeWcagContrastRatio, lintCanvasMutations } from '../../services/canvasDesignLinter';
import type { Artboard } from '../../types';

const makeArtboard = (layers: any[], backgroundColor = '#09090b'): Artboard => ({
  id: 'ab-qa-1',
  name: 'QA Artboard',
  x: 0,
  y: 0,
  width: 1080,
  height: 1080,
  backgroundColor,
  layers,
});

describe('Canvas Design Linter Closed-Loop QA (Phase 4)', () => {
  it('computes accurate WCAG 2.1 contrast ratios', () => {
    expect(computeWcagContrastRatio('#ffffff', '#000000')).toBe(21);
    expect(computeWcagContrastRatio('#111111', '#09090b')).toBeLessThan(1.5);
    expect(computeWcagContrastRatio('#ffffff', '#09090b')).toBeGreaterThan(18);
  });

  it('detects and auto-heals bounds clipping on mutated layers', () => {
    const ab = makeArtboard([
      {
        id: 't1',
        type: 'text',
        name: 'Headline',
        text: 'SUMMER DROP',
        x: -120,
        y: 1200,
        width: 400,
        height: 80,
        fontSize: 48,
        color: '#ffffff',
        visible: true,
      },
    ]);

    const report = lintCanvasMutations(ab, ['t1']);
    expect(report.passed).toBe(false);
    const boundsIssue = report.issues.find((i) => i.type === 'bounds_clipping');
    expect(boundsIssue).toBeDefined();
    expect(boundsIssue?.autoFix?.patch.x).toBeGreaterThanOrEqual(16);
    expect(boundsIssue?.autoFix?.patch.y).toBeLessThanOrEqual(1080 - 80 - 16);
  });

  it('detects and auto-heals low WCAG text contrast on dark backgrounds', () => {
    const ab = makeArtboard(
      [
        {
          id: 't-dark',
          type: 'text',
          name: 'Subcopy',
          text: 'Limited release',
          x: 80,
          y: 200,
          width: 400,
          height: 50,
          fontSize: 18,
          color: '#18181b',
          visible: true,
        },
      ],
      '#09090b'
    );

    const report = lintCanvasMutations(ab, ['t-dark']);
    const wcagIssue = report.issues.find((i) => i.type === 'wcag_contrast');
    expect(wcagIssue).toBeDefined();
    expect(wcagIssue?.autoFix?.patch.color).toBe('#ffffff');
  });

  it('detects and resolves severe text-on-text overlap', () => {
    const ab = makeArtboard([
      {
        id: 't-a',
        type: 'text',
        name: 'Title',
        text: 'MAIN TITLE',
        x: 100,
        y: 100,
        width: 500,
        height: 80,
        fontSize: 48,
        color: '#ffffff',
        visible: true,
      },
      {
        id: 't-b',
        type: 'text',
        name: 'Subtitle',
        text: 'OVERLAPPING SUBTITLE',
        x: 110,
        y: 115,
        width: 480,
        height: 60,
        fontSize: 28,
        color: '#e2e8f0',
        visible: true,
      },
    ]);

    const report = lintCanvasMutations(ab, ['t-b']);
    const overlapIssue = report.issues.find((i) => i.type === 'text_overlap');
    expect(overlapIssue).toBeDefined();
    expect(overlapIssue?.layerId).toBe('t-b');
    expect(overlapIssue?.autoFix?.patch.y).toBeGreaterThanOrEqual(196);
  });

  it('passes cleanly with score 100 when mutated layers are well-formed', () => {
    const ab = makeArtboard([
      {
        id: 't-ok',
        type: 'text',
        name: 'Clean Headline',
        text: 'KREATHIEF STUDIO',
        x: 100,
        y: 120,
        width: 600,
        height: 90,
        fontSize: 56,
        color: '#ffffff',
        visible: true,
      },
    ]);

    const report = lintCanvasMutations(ab, ['t-ok']);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
    expect(report.issues).toHaveLength(0);
  });
});
