import { describe, it, expect, vi, afterEach } from 'vitest';
import { runPostGenerationDesignCritic, wcagContrastRatio } from '../../../services/aiDirector/postGenerationCritic';
import {
  detectDesignVertical,
  groundBlueprintWithLiveSupabase3DCutouts,
  resolveLive3DCutoutIngredients,
} from '../../../services/aiDirector/live3DCutoutIngredientResolver';
import { remakeReferenceFlyerToEditableCanvas } from '../../../services/aiDirector/remakeFlyerEngine';
import { autoSkinProjectWithBrandKit } from '../../../services/brandAutoSkinEngine';
import { selectOpenRouterToolsForIntent } from '../../../services/studioToolRegistry';
import { compileParametricLayout } from '../../../services/parametricLayoutEngine';
import type { Artboard, BrandKit, ShapeLayer, StyleReference, TextLayer } from '../../../types';
import type { DesignBlueprint } from '../../../services/aiDesignDirector';

describe('Section E — AI Director & Smart Design Automation (Items 22–25)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Item 22: Modularized Registry/Layout + Automatic Post-Generation Critic', () => {
    it('automatically fixes overlapping text, safe-zone clipping, and low-contrast typography', () => {
      const brokenArtboard: Artboard = {
        id: 'ab-broken',
        name: 'Broken AI Output',
        x: 0,
        y: 0,
        width: 1080,
        height: 1350,
        backgroundColor: '#0A0D18',
        layers: [
          {
            id: 'txt-headline',
            type: 'text',
            name: 'Headline',
            text: 'SUNDAY MIRACLE SERVICE',
            x: 10, // violates left safe zone
            y: 12, // violates top safe zone
            width: 900,
            height: 90,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            fontSize: 72,
            fontFamily: 'Outfit',
            fontWeight: '900',
            fontStyle: 'normal',
            color: '#111827', // dark ink on dark background -> fails contrast!
            textAlign: 'left',
            lineHeight: 1.1,
            letterSpacing: 0,
          } as TextLayer,
          {
            id: 'txt-subhead',
            type: 'text',
            name: 'Subhead',
            text: 'LIVE WORSHIP & PROPHETIC ENCOUNTER',
            x: 20,
            y: 45, // collides directly with txt-headline!
            width: 880,
            height: 50,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            fontSize: 28,
            fontFamily: 'Inter',
            fontWeight: '700',
            fontStyle: 'normal',
            color: '#151926', // fails WCAG AA on #0A0D18!
            textAlign: 'left',
            lineHeight: 1.2,
            letterSpacing: 0,
          } as TextLayer,
        ],
      };

      const { artboard: repaired, report } = runPostGenerationDesignCritic(brokenArtboard);
      const h = repaired.layers[0] as TextLayer;
      const s = repaired.layers[1] as TextLayer;

      expect(report.passed).toBe(true);
      expect(report.safeZonesFixed).toBeGreaterThan(0);
      expect(report.overlapsFixed).toBeGreaterThan(0);
      expect(report.contrastFixed).toBeGreaterThanOrEqual(2);

      // Safe-zone margins respected
      expect(h.x).toBeGreaterThanOrEqual(54);
      expect(h.y).toBeGreaterThanOrEqual(67);
      // Subhead pushed cleanly below headline with zero overlap
      expect(s.y).toBeGreaterThanOrEqual(h.y + (h.height || 0));
      // Contrast upgraded to WCAG AA
      expect(wcagContrastRatio(h.color, '#0A0D18')).toBeGreaterThanOrEqual(4.5);
      expect(wcagContrastRatio(s.color, '#0A0D18')).toBeGreaterThanOrEqual(4.5);
    });

    it('keeps modularized toolIntentRouter and parametricLayoutEngine working cleanly', () => {
      const tools = selectOpenRouterToolsForIntent('remake this church flyer with a 3d bible cutout');
      const names = tools.map((t) => t.function.name);
      expect(names).toContain('remake_reference_flyer');
      expect(names).toContain('search_studio_3d_assets');

      const compiled = compileParametricLayout({
        prompt: 'Lagos Afrobeats Nightlife Club Party',
        archetype: 'event',
        width: 1080,
        height: 1350,
      });
      expect(compiled.layers.length).toBeGreaterThan(3);
    });
  });

  describe('Item 23: Wire AI Director directly to live Supabase 3D cutouts', () => {
    it('detects Nigerian Church, Club/DJ, Lagos/Abuja landmarks, Food, Tech, and Sports verticals', () => {
      expect(detectDesignVertical('Sunday Service Vigil at Shiloh Church')?.id).toBe('church-gospel');
      expect(detectDesignVertical('Detty December Lagos Club DJ Party')?.id).toBe('club-nightlife');
      expect(detectDesignVertical('Explore Lekki Bridge and Danfo in Lagos')?.id).toBe('lagos-abuja-landmarks');
      expect(detectDesignVertical('Smoky Jollof Rice and Smash Burger Menu')?.id).toBe('food-qsr');
      expect(detectDesignVertical('AI Robotics & Fintech Summit')?.id).toBe('tech-ai');
      expect(detectDesignVertical('NBA Basketball & Football Championship')?.id).toBe('sports-fitness');
    });

    it('merges live Supabase /api/assets cutouts with lazy local NB3 cutouts and grounds AI blueprints', async () => {
      const mockCloudHit = {
        id: 'chu-open-bible-gold',
        packId: 'nb3-nigeria-church-gospel-2027',
        packTitle: 'Nigeria Church & Gospel 3D',
        category: 'commerce-lifestyle',
        name: 'Gold Open Holy Bible 3D',
        src: 'https://alssgjiisoleisuvmwvd.supabase.co/storage/v1/object/public/studio-assets/nb3/nb3-nigeria-church-gospel-2027/full/chu-open-bible-gold.webp',
        thumbSrc:
          'https://alssgjiisoleisuvmwvd.supabase.co/storage/v1/object/public/studio-assets/nb3/nb3-nigeria-church-gospel-2027/thumb/chu-open-bible-gold.webp',
        keywords: ['bible', 'church', 'gospel', 'gold', 'sunday service'],
      };

      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string | URL) => {
          const u = String(url);
          if (u.includes('/api/assets')) {
            return new Response(
              JSON.stringify({
                items: [mockCloudHit],
                packs: [
                  {
                    id: mockCloudHit.packId,
                    title: mockCloudHit.packTitle,
                    items: [{ ...mockCloudHit, svgData: '' }],
                  },
                ],
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }
          return new Response('not found', { status: 404 });
        })
      );

      const hits = await resolveLive3DCutoutIngredients('Sunday Church Service Golden Bible Flyer', { limit: 6 });
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0].id).toBe('chu-open-bible-gold');
      expect(hits[0].source).toBe('cloud-nb3');

      const mockBlueprint: DesignBlueprint = {
        themeIdea: 'Sunday Glory',
        backgroundColor: '#0A0D24',
        layers: [
          {
            id: 'slot-hero',
            name: 'Hero Gold Bible 3D',
            type: 'generated-image',
            role: 'hero',
            x: 340,
            y: 420,
            width: 400,
            height: 400,
            zIndex: 2,
            properties: { prompt: '3D gold open bible church cutout', removeBackground: true },
          },
        ],
      };

      const grounded = await groundBlueprintWithLiveSupabase3DCutouts(
        mockBlueprint,
        'Nigerian Church Sunday Service flyer',
        new Set<string>()
      );
      expect(grounded.get('slot-hero')).toBe(mockCloudHit.src);
    });
  });

  describe('Item 24: 1-Click "Remake This Flyer" Reference-to-Editable-Canvas', () => {
    it('converts a reference flyer screenshot into editable layers with matched hierarchy, palette, fonts, and live 3D cutouts', async () => {
      const ref: StyleReference = {
        id: 'ref-burger-flyer',
        image:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        name: 'double-smash-burger-promo.png',
        aspects: ['palette', 'composition', 'typography'],
        analysisStatus: 'ready',
        extracted: {
          summary: 'Bold fast food double smash burger combo promo flyer on fiery dark crimson background',
          palette: ['#2D0707', '#F97316', '#FACC15'],
          composition: 'Centered 3D burger hero with oversized display headline above and yellow price bar below',
          typography: 'Condensed bold poster display',
          textures: 'clean studio glow',
          mood: 'fiery appetizing promo',
          lighting: 'warm studio rim light',
          illustrationStyle: '3D commercial food render',
          cameraAngle: 'front 3/4',
          subjectBox: { x: 0.22, y: 0.32, width: 0.56, height: 0.42, description: 'double cheese beef burger cutout' },
          textBlocks: [
            {
              text: 'SMASH BURGER DEAL',
              x: 0.08,
              y: 0.08,
              width: 0.84,
              height: 0.12,
              fontSizeRatio: 0.085,
              color: '#FFFFFF',
              align: 'center',
            },
            {
              text: 'ONLY N6,500 WITH FRIES',
              x: 0.1,
              y: 0.82,
              width: 0.8,
              height: 0.08,
              fontSizeRatio: 0.036,
              color: '#FACC15',
              align: 'center',
            },
          ],
        },
      };

      const result = await remakeReferenceFlyerToEditableCanvas(ref, { width: 1080, height: 1350 });
      expect(result.artboard.layers.length).toBeGreaterThanOrEqual(4);
      expect(result.extractedPalette.background).toBe('#2D0707');
      expect(result.matchedFonts.headline).toBe('Bebas Neue');
      expect(result.matchedCutouts.length).toBeGreaterThan(0);
      expect(result.criticReport.passed).toBe(true);

      const textLayers = result.artboard.layers.filter((l) => l.type === 'text') as TextLayer[];
      expect(textLayers.some((t) => t.text.includes('SMASH BURGER DEAL'))).toBe(true);
      expect(result.artboard.layers.some((l) => l.type === 'image' && l.name.includes('Swappable 3D'))).toBe(true);
    });
  });

  describe('Item 25: 1-Click Brand Kit Auto-Skin Across Every Artboard', () => {
    it('applies brand logo, headline/body fonts, and accessible brand colors across ALL artboards in a project', () => {
      const kit: BrandKit = {
        id: 'kit-payflow',
        name: 'PayFlow Africa',
        colors: ['#10B981', '#04121A', '#FACC15'],
        fonts: ['Syne', 'Inter'],
        logos: ['https://cdn.example.com/payflow-logo.png'],
        primaryLogo: 'https://cdn.example.com/payflow-logo.png',
      };

      const makeBoard = (id: string, w: number, h: number): Artboard => ({
        id,
        name: `Board ${id}`,
        x: 0,
        y: 0,
        width: w,
        height: h,
        backgroundColor: '#FFFFFF',
        layers: [
          {
            id: `${id}-card`,
            type: 'rectangle',
            name: 'Accent Pill',
            x: 100,
            y: 600,
            width: 300,
            height: 80,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            color: '#EF4444',
            cornerRadius: 16,
          } as ShapeLayer,
          {
            id: `${id}-h1`,
            type: 'text',
            name: 'Main Headline',
            text: 'INSTANT TRANSFERS',
            x: 80,
            y: 180,
            width: 920,
            height: 90,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            fontSize: 64,
            fontFamily: 'Arial',
            fontWeight: '900',
            fontStyle: 'normal',
            color: '#000000',
            textAlign: 'center',
            lineHeight: 1.1,
            letterSpacing: 0,
          } as TextLayer,
          {
            id: `${id}-body`,
            type: 'text',
            name: 'Body Copy',
            text: 'Send money in 2 seconds.',
            x: 80,
            y: 300,
            width: 920,
            height: 50,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            fontSize: 22,
            fontFamily: 'Georgia',
            fontWeight: '400',
            fontStyle: 'normal',
            color: '#111111',
            textAlign: 'center',
            lineHeight: 1.3,
            letterSpacing: 0,
          } as TextLayer,
        ],
      });

      const projectBoards = [makeBoard('sq', 1080, 1080), makeBoard('story', 1080, 1920), makeBoard('yt', 1920, 1080)];
      const result = autoSkinProjectWithBrandKit(projectBoards, kit);

      expect(result.skinnedArtboardCount).toBe(3);
      expect(result.logosUpdatedOrPlaced).toBe(3);

      for (const board of result.artboards) {
        expect(board.backgroundColor).toBe('#04121A');
        const h1 = board.layers.find((l) => l.name === 'Main Headline') as TextLayer;
        const body = board.layers.find((l) => l.name === 'Body Copy') as TextLayer;
        const logo = board.layers.find((l) => l.name === 'PayFlow Africa Logo');
        expect(h1.fontFamily).toBe('Syne');
        expect(body.fontFamily).toBe('Inter');
        expect(wcagContrastRatio(h1.color, '#04121A')).toBeGreaterThanOrEqual(4.5);
        expect(wcagContrastRatio(body.color, '#04121A')).toBeGreaterThanOrEqual(4.5);
        expect(logo?.type).toBe('image');
      }
    });
  });
});
