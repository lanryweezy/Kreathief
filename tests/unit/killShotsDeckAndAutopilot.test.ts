import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { exportArtboardsToPptxBlob, exportArtboardsToSwipeableDeckHtml } from '../../services/deckExportService';
import { runCampaignAutopilot } from '../../services/campaignAutopilotService';
import type { Artboard } from '../../types';

const SAMPLE_SLIDES: Artboard[] = [
  {
    id: 's1',
    name: 'Cover',
    x: 0,
    y: 0,
    width: 1280,
    height: 720,
    backgroundColor: '#09090B',
    layers: [
      {
        id: 'bg_box',
        type: 'rectangle',
        name: 'Accent Card',
        x: 80,
        y: 80,
        width: 400,
        height: 120,
        color: '#10B981',
        cornerRadius: 12,
        visible: true,
        locked: false,
      } as any,
      {
        id: 'title',
        type: 'text',
        name: 'Headline',
        text: 'Kreathief Q1 Deck <Live>',
        x: 100,
        y: 110,
        width: 800,
        height: 80,
        fontSize: 48,
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        color: '#FFFFFF',
        textAlign: 'left',
        visible: true,
        locked: false,
      } as any,
    ],
  },
  {
    id: 's2',
    name: 'Proof',
    x: 1400,
    y: 0,
    width: 1280,
    height: 720,
    backgroundColor: '#F6F4EF',
    layers: [
      {
        id: 'metric',
        type: 'text',
        name: 'Metric',
        text: '100 Brands Tested',
        x: 100,
        y: 260,
        width: 900,
        height: 100,
        fontSize: 72,
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        color: '#111113',
        textAlign: 'center',
        visible: true,
        locked: false,
      } as any,
    ],
  },
];

describe('Kill-Shot 5 — Editable PPTX & Swipeable Web Deck Exporter', () => {
  it('exports valid OpenXML .pptx ZIP containing editable native text and shapes', async () => {
    const blob = await exportArtboardsToPptxBlob(SAMPLE_SLIDES, { title: 'Pitch Deck' });
    expect(blob.size).toBeGreaterThan(500);

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('ppt/presentation.xml')).not.toBeNull();
    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    const slide2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string');

    expect(slide1Xml).toContain('Kreathief Q1 Deck &lt;Live&gt;');
    expect(slide1Xml).toContain('<a:srgbClr val="10B981"/>');
    expect(slide2Xml).toContain('100 Brands Tested');
  });

  it('exports a standalone swipeable HTML Web Deck with escaped copy and keyboard nav', () => {
    const html = exportArtboardsToSwipeableDeckHtml(SAMPLE_SLIDES, { title: 'Q1 <Deck>' });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('Q1 &lt;Deck&gt;');
    expect(html).toContain('Kreathief Q1 Deck &lt;Live&gt;');
    expect(html).toContain('ArrowRight');
    expect(html).toContain('1 / 2');
  });
});

describe('Kill-Shot 4 — Autonomous Campaign Autopilot', () => {
  it('generates 6 synchronized formats + 1 animated 9:16 Reel + QA + swipeable review deck', async () => {
    const pkg = await runCampaignAutopilot('Minimalist fintech launch campaign for Paystack checkout', {
      reelPreset: 'fintech_clean',
      bpm: 120,
    });

    expect(pkg.staticArtboards).toHaveLength(6);
    expect(pkg.reelArtboard.width).toBe(1080);
    expect(pkg.reelArtboard.height).toBe(1920);
    expect(pkg.allArtboards).toHaveLength(7);
    expect(pkg.reelDurationSec).toBeGreaterThan(0);
    expect(pkg.manifest.includesAnimatedReel).toBe(true);
    expect(pkg.manifest.formatCount).toBe(6);
    expect(pkg.reviewDeckHtml).toContain('1 / 7');
  });
});
