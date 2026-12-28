import { describe, expect, it } from 'vitest';
import {
  AD_BATCH_STYLES,
  buildAdBatchCsv,
  generateStaticAdBatch,
  type AdBatchStyleId,
} from '../../services/adBatchEngine';

describe('adBatchEngine (Static Ad Batch Studio)', () => {
  it('generates exactly 12 distinct editable static ad angles across 4:5, 1:1, and 9:16', () => {
    const batch = generateStaticAdBatch({
      brandName: 'Street Heart',
      productName: '450GSM Acid-Wash Boxy Hoodie',
      headline: 'Built in 450GSM combed cotton to outlast every trend.',
      offerPrice: '$88',
      compareAtPrice: '$130',
      ctaText: 'Shop Drop 04',
      productUrl: 'https://streetheart.tech/drop04',
      benefits: [
        '450GSM heavyweight French terry with structured double hood',
        'Enzyme acid-washed finish that softens without sagging',
        'Express worldwide shipping with 30-day fit guarantee',
      ],
    });

    expect(batch.ads).toHaveLength(12);
    const ids = new Set(batch.ads.map((a) => a.id));
    expect(ids.size).toBe(12);

    const aspects = new Set(batch.ads.map((a) => a.aspectLabel));
    expect(aspects.has('4:5')).toBe(true);
    expect(aspects.has('1:1')).toBe(true);
    expect(aspects.has('9:16')).toBe(true);

    for (const ad of batch.ads) {
      expect(ad.artboard.layers.length).toBeGreaterThanOrEqual(6);
      expect(ad.minContrastRatio).toBeGreaterThanOrEqual(4.5);
      expect(ad.artboard.width).toBe(ad.width);
      expect(ad.artboard.height).toBe(ad.height);
    }
  });

  it('maintains WCAG AA (>= 4.5:1) contrast across all 5 visual style presets', () => {
    const styleIds: AdBatchStyleId[] = AD_BATCH_STYLES.map((s) => s.id);
    expect(styleIds).toHaveLength(5);

    for (const styleId of styleIds) {
      const batch = generateStaticAdBatch({
        brandName: 'Kreathief',
        productName: 'Studio Pro Membership',
        headline: 'Ship 12 editable Meta ads in 10 seconds with zero AI slop.',
        offerPrice: '$15/mo',
        compareAtPrice: '$49/mo',
        styleId,
      });
      expect(batch.minContrastRatio).toBeGreaterThanOrEqual(4.5);
      expect(batch.palette.id).toBe(styleId);
    }
  });

  it('locks Brand Kit accent color and fonts when lockBrandKit is enabled', () => {
    const batch = generateStaticAdBatch({
      brandName: 'Payflow',
      productName: 'Instant B2B Payout Rails',
      headline: 'Settle NGN, USD, and GBP supplier invoices in seconds.',
      offerPrice: '$0/mo',
      styleId: 'obsidian-dtc',
      lockBrandKit: true,
      brandKit: {
        id: 'bk-1',
        name: 'Payflow Brand',
        colors: ['#F59E0B', '#09090B'],
        fonts: ['Space Grotesk', 'Inter'],
      } as any,
    });

    expect(batch.palette.accent).toBe('#F59E0B');
    expect(batch.palette.displayFont).toBe('Space Grotesk');
    expect(batch.minContrastRatio).toBeGreaterThanOrEqual(4.5);
  });

  it('produces valid RFC-4180 CSV with 12 rows + header and properly escaped quotes/commas', () => {
    const batch = generateStaticAdBatch({
      brandName: 'Maison, "Noir"',
      productName: 'Oud Elixir 50ml',
      headline: 'Small-batch, smoky oud crafted in Grasse.',
      offerPrice: '$145',
    });

    const csv = buildAdBatchCsv(batch.ads, batch.brief);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(13);
    expect(lines[0]).toContain('filename,angle_id,angle_name');
    expect(lines[1]).toContain('01-hero-offer-4x5.png');
    expect(csv).toContain('""Noir""');
  });
});
