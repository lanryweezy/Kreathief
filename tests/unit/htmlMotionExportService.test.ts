import { describe, expect, it } from 'vitest';
import { exportArtboardsToHtmlMotion } from '../../services/htmlMotionExportService';
import type { Artboard } from '../../types';

describe('htmlMotionExportService', () => {
  it('generates a self-contained HyperFrames-compatible HTML bundle with deterministic __seekTo', () => {
    const boards = [
      {
        id: 'ab-1',
        name: 'Hook',
        width: 1080,
        height: 1350,
        x: 0,
        y: 0,
        backgroundColor: '#0e0e12',
        motionSettings: { duration: 3, transition: 'flash-cut' },
        layers: [
          {
            id: 't1',
            type: 'text',
            name: 'Headline',
            x: 80,
            y: 200,
            width: 920,
            height: 140,
            text: 'Ship <script>alert(1)</script> Faster',
            fontSize: 64,
            fontFamily: 'Space Grotesk',
            fontWeight: 700,
            color: '#fafafa',
            animation: {
              type: 'slide',
              direction: 'up',
              duration: 0.6,
              delay: 0.1,
              easing: 'expo-out',
              iterationCount: 1,
            },
          },
          {
            id: 's1',
            type: 'rectangle',
            name: 'Accent Pill',
            x: 80,
            y: 380,
            width: 240,
            height: 52,
            cornerRadius: 26,
            color: '#10b981',
          },
        ],
      },
      {
        id: 'ab-2',
        name: 'CTA',
        width: 1080,
        height: 1350,
        x: 1200,
        y: 0,
        backgroundColor: '#fafafa',
        motionSettings: { duration: 2.5, transition: 'crossfade' },
        layers: [
          {
            id: 'img1',
            type: 'image',
            name: 'Bad URL',
            x: 0,
            y: 0,
            width: 400,
            height: 400,
            src: 'javascript:alert(1)',
          },
        ],
      },
    ] as unknown as Artboard[];

    const result = exportArtboardsToHtmlMotion(boards, { title: 'Launch Film', fps: 24 });

    expect(result.sceneCount).toBe(2);
    expect(result.totalDurationSec).toBe(5.5);
    expect(result.width).toBe(1080);
    expect(result.height).toBe(1350);

    // HyperFrames-compatible composition metadata & seek hook
    expect(result.html).toContain('data-duration="5.5"');
    expect(result.html).toContain('data-fps="24"');
    expect(result.html).toContain('window.__seekTo');
    expect(result.html).toContain('prefers-reduced-motion');

    // Strict XSS escaping, unsafe URL filtering & real shape layer rendering
    expect(result.html).toContain('background:#10b981');
    expect(result.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(result.html).not.toContain('<script>alert(1)</script>');
    expect(result.html).not.toContain('javascript:alert(1)');
  });
});
