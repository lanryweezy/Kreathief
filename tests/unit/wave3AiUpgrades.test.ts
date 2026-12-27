import { describe, it, expect, vi, afterEach } from 'vitest';
import { suggestTypographyForText } from '../../services/geminiService';
import { buildRoleChoreography } from '../../services/aiMotionDirector';
import { remakeReferenceFlyerToEditableCanvas } from '../../services/aiDirector/remakeFlyerEngine';
import type { Layer, StyleReference } from '../../types';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Wave 3 AI Upgrades — Gemini, Motion Director, and Remake Flyer', () => {
  it('suggestTypographyForText rejects hallucinated fonts outside the curated whitelist', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ text: JSON.stringify('FakeSlopSans99') }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const font = await suggestTypographyForText('Executive Annual Report');
    expect(font).toBe('Inter');
  });

  it('buildRoleChoreography staggers multiple headlines and applies cubicBezier easing', () => {
    const layers: Layer[] = [
      {
        id: 'h1',
        type: 'text',
        name: 'Headline 1',
        text: 'FIRST LINE',
        x: 60,
        y: 120,
        width: 900,
        height: 100,
        fontSize: 64,
        visible: true,
      } as any,
      {
        id: 'h2',
        type: 'text',
        name: 'Headline 2',
        text: 'SECOND LINE',
        x: 60,
        y: 240,
        width: 900,
        height: 100,
        fontSize: 56,
        visible: true,
      } as any,
    ];

    const adMap = buildRoleChoreography(layers, 1080, 1350, 'ad_hook');
    expect(adMap.get('h2')!.delay).toBeGreaterThan(adMap.get('h1')!.delay);
    expect(adMap.get('h1')!.cubicBezier).toEqual([0.16, 1, 0.3, 1]);

    const luxMap = buildRoleChoreography(layers, 1080, 1350, 'luxury');
    expect(luxMap.get('h2')!.delay).toBeGreaterThan(luxMap.get('h1')!.delay);
    expect(luxMap.get('h1')!.cubicBezier).toEqual([0.22, 1, 0.36, 1]);
  });

  it('remakeReferenceFlyerToEditableCanvas picks neutral background over saturated accent and pairs fintech fonts', async () => {
    const ref: StyleReference = {
      id: 'ref_fintech',
      name: 'stripe-checkout-poster.png',
      image: '',
      extracted: {
        palette: ['#FF3B1F', '#101113', '#F5F5F2'],
        typography: 'Minimal Swiss geometric sans',
        mood: 'clean fintech',
        summary: 'Modern payment checkout announcement',
        textBlocks: [{ text: 'PAY FASTER', x: 0.1, y: 0.15, width: 0.8, height: 0.12, fontSizeRatio: 0.08 }],
      },
    };
    const result = await remakeReferenceFlyerToEditableCanvas(ref, { width: 1080, height: 1350 });
    expect(result.extractedPalette.background).not.toBe('#FF3B1F');
    expect(result.extractedPalette.background).toBe('#101113');
    expect(result.matchedFonts).toEqual({ headline: 'Space Grotesk', body: 'Inter' });
  });
});
