import { describe, expect, it } from 'vitest';
import {
  generateLaunchDropKit,
  LAUNCH_DROP_MASCOT_PRESETS,
  parseLaunchDropBrief,
} from '../../services/launchDropEngine';
import type { BrandKit, ImageLayer, TextLayer } from '../../types';

describe('launchDropEngine (1-Click Launch Drop 6-Piece Kit)', () => {
  it('parses a URL + bulleted product brief into structured brand metadata and proof stat', () => {
    const parsed = parseLaunchDropBrief({
      rawInput: `https://streetheart.tech
Heavyweight 450GSM boxy capsule drop built to outlast trends.
Engineered in combed cotton with enzyme acid wash and puff prints.
- Pre-shrunk 450GSM heavyweight fleece
- Multi-zone chest and back artwork
- Ships globally from launch night`,
    });

    expect(parsed.productUrl).toBe('streetheart.tech');
    expect(parsed.brandName).toBe('Streetheart');
    expect(parsed.statValue).toBe('450GSM');
    expect(parsed.ctaText).toBe('SHOP DROP');
    expect(parsed.featurePoints).toHaveLength(3);
    expect(parsed.tagline).not.toContain('https://');
  });

  it('builds a complete 6-piece coordinated Launch Drop kit locked to Brand Kit with WCAG >= 4.5:1', () => {
    const mockKit: BrandKit = {
      id: 'kit_kreathief',
      name: 'Kreathief',
      colors: ['#09090B', '#18181B', '#10B981', '#F5F5F2'],
      fonts: ['Syne', 'Inter'],
      primaryLogo: 'https://cdn.example.com/kreathief-mark.png',
      domain: 'kreathief.com',
    };

    const kit = generateLaunchDropKit({
      rawInput: `https://kreathief.com
Design, animate, and launch from one editable browser studio.
10x faster campaign shipping with editable layers, 450GSM mockups, and 100 3D mascots.`,
      brandKit: mockKit,
      lockBrandKit: true,
      heroImageUrl: LAUNCH_DROP_MASCOT_PRESETS[0].src,
      mockupBlank: 'hoodie',
      fabricWash: 'acid-wash',
    });

    expect(kit.pieces).toHaveLength(6);
    expect(kit.palette.brandKitApplied).toBe(true);
    expect(kit.minContrastRatio).toBeGreaterThanOrEqual(4.5);

    const byId = Object.fromEntries(kit.pieces.map((p) => [p.id, p]));
    expect(byId['launch-film-16x9'].width).toBe(1920);
    expect(byId['launch-film-16x9'].height).toBe(1080);
    expect(byId['launch-film-16x9'].artboards.length).toBeGreaterThanOrEqual(4);
    expect(byId['launch-film-16x9'].motionMd).toContain('## Shot 01:');

    expect(byId['vertical-reel-9x16'].width).toBe(1080);
    expect(byId['vertical-reel-9x16'].height).toBe(1920);
    expect(byId['vertical-reel-9x16'].artboards.length).toBeGreaterThanOrEqual(4);
    expect(byId['vertical-reel-9x16'].motionMd).toContain('## Shot 01:');

    expect(byId['ig-feed-4x5'].width).toBe(1080);
    expect(byId['ig-feed-4x5'].height).toBe(1350);

    expect(byId['x-header-1500x500'].width).toBe(1500);
    expect(byId['x-header-1500x500'].height).toBe(500);

    expect(byId['product-hunt-card'].width).toBe(1270);
    expect(byId['product-hunt-card'].height).toBe(760);

    const mockupPiece = byId['merch-mockup-450gsm'];
    expect(mockupPiece.width).toBe(1080);
    expect(mockupPiece.height).toBe(1080);
    const mockupImages = mockupPiece.artboards[0].layers.filter((l): l is ImageLayer => l.type === 'image');
    expect(mockupImages.some((img) => img.src === '/mockups/streetwear-hoodie-flatlay-cutout.webp')).toBe(true);
    expect(mockupImages.some((img) => img.src === 'https://cdn.example.com/kreathief-mark.png')).toBe(true);

    // Ensure zero leaked template variables across every text layer of all 6 pieces
    const allTexts = kit.pieces.flatMap((p) =>
      p.artboards.flatMap((ab) => ab.layers.filter((l): l is TextLayer => l.type === 'text'))
    );
    expect(allTexts.length).toBeGreaterThan(40);
    for (const t of allTexts) {
      expect(t.text).not.toMatch(/\{\{.*\}\}/);
    }
  });
});
