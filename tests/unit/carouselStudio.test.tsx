import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  auditCarouselStoryboard,
  clampCarouselBodyCopy,
  compileCarouselToArtboards,
  computeContrastRatio,
  expandSingleColorBrandPalette,
  generateScrollStoppingStoryboard,
  resolveMixedCover,
  type CarouselBriefInput,
} from '../../services/carouselStudioService';
import { multiplyHeroToOmnichannelCampaign } from '../../services/omnichannelMultiplier';
import { CarouselStudioModal } from '../../components/modals/CarouselStudioModal';
import { useStore } from '../../store/useStore';
import type { Artboard, TextLayer } from '../../types';

const BASE_BRIEF: CarouselBriefInput = {
  topic: '10 Dream Cities Ranked By How Hard It Is To Fly Home',
  brandName: 'VOYAGER ATELIER',
  slideCount: 6,
  formatId: 'ig-4-5',
  aestheticId: 'luxury-travel-magazine',
  emotions: ['expensive-luxury', 'excitement-joy'],
  lightingMood: 'bright-daytime',
  inclusiveRange: true,
  visualRangeEnforcement: true,
  useRealPeople: true,
  preferredModelId: 'nano-banana-pro',
  logoCorner: 'top-right',
  swipeCue: 'airplane',
  texturePreset: 'filmGrain',
  textureOpacity: 0.16,
  scrimOpacity: 0.62,
};

describe('Scroll-Stopping Carousel Studio Service', () => {
  it('generates 3 distinct cover options and visually varied inner slides with <= 3-line body discipline', async () => {
    const sb = await generateScrollStoppingStoryboard(BASE_BRIEF);
    expect(sb.coverOptions).toHaveLength(3);
    expect(new Set(sb.coverOptions.map((c) => c.archetype)).size).toBe(3);
    expect(sb.slides).toHaveLength(6);
    expect(sb.slides[0].role).toBe('cover');
    expect(sb.slides[sb.slides.length - 1].role).toBe('cta');

    // Visual range enforcement: inner content slides must have varied environments
    const contentEnvs = sb.slides.filter((s) => s.role === 'content').map((s) => s.environmentTag);
    expect(new Set(contentEnvs).size).toBeGreaterThanOrEqual(3);

    // Body copy discipline: <= 24 words per slide
    for (const s of sb.slides) {
      const words = s.body.trim().split(/\s+/).filter(Boolean).length;
      expect(words).toBeLessThanOrEqual(25);
    }
  });

  it('seeds slides directly from pasted user notes/facts when provided', async () => {
    const sb = await generateScrollStoppingStoryboard({
      ...BASE_BRIEF,
      slideCount: 4,
      rawNotes:
        'Kyoto, Japan: Autumn maple temples open at sunrise with zero crowds.\nMarrakech, Morocco: Terracotta courtyards glow warm gold at dusk.',
    });
    expect(sb.slides[1].headline).toContain('Kyoto');
    expect(sb.slides[2].headline).toContain('Marrakech');
    expect(sb.slides[1].factVerified).toBe(true);
  });

  it('mixes visual, copy, layout, and hemisphere mini-cards across 3 cover options', async () => {
    const sb = await generateScrollStoppingStoryboard(BASE_BRIEF);
    sb.coverOptions[0].imageUrl = 'https://example.com/opt-a.jpg';
    sb.coverOptions[0].generatedModelLabel = 'Nano Banana Pro';

    const mixed = resolveMixedCover(sb.coverOptions, {
      visualOptionId: sb.coverOptions[0].id,
      copyOptionId: sb.coverOptions[1].id,
      layoutOptionId: sb.coverOptions[2].id,
      includeMiniCards: true,
      emphasizeHeroNumber: true,
    });

    expect(mixed.imageUrl).toBe('https://example.com/opt-a.jpg');
    expect(mixed.headline).toBe(sb.coverOptions[1].headline);
    expect(mixed.archetype).toBe('hemisphere-cards');
    expect(mixed.includeMiniCards).toBe(true);
    expect(mixed.heroNumber).toBeDefined();
  });

  it('expands a single brand hex color into WCAG-AA readable dark and light palettes', () => {
    const dark = expandSingleColorBrandPalette('#D97706', false);
    const light = expandSingleColorBrandPalette('#D97706', true);
    expect(computeContrastRatio(dark.textColor, dark.backgroundColor)).toBeGreaterThanOrEqual(7);
    expect(computeContrastRatio(light.textColor, light.backgroundColor)).toBeGreaterThanOrEqual(7);
    expect(dark.isLightTheme).toBe(false);
    expect(light.isLightTheme).toBe(true);
  });

  it('compiles editable artboards with locked logo corner, grain overlay, edge scrim, mini-cards, and airplane swipe cue', async () => {
    const sb = await generateScrollStoppingStoryboard(BASE_BRIEF);
    sb.coverOptions[0].imageUrl = 'https://example.com/cover.jpg';
    sb.slides[0].imageUrl = 'https://example.com/cover.jpg';
    sb.coverMix.includeMiniCards = true;

    const artboards = compileCarouselToArtboards(sb, { startX: 0, gap: 96 });
    expect(artboards).toHaveLength(6);

    // Every slide has identical dimensions, filmGrain textureOverlay, and locked Brand Wordmark at identical X/Y
    const logoCoords = artboards.map((ab) => {
      const logo = ab.layers.find((l) => l.name === 'Brand Wordmark (Locked)');
      expect(logo).toBeDefined();
      expect(ab.textureOverlay?.id).toBe('filmGrain');
      return `${logo!.x},${logo!.y}`;
    });
    expect(new Set(logoCoords).size).toBe(1);

    // Cover has natural feathered edge scrim + Hemisphere Mini-Cards + Airplane swipe cue
    const coverLayers = artboards[0].layers;
    expect(coverLayers.some((l) => l.name === 'Natural Edge Scrim')).toBe(true);
    expect(coverLayers.some((l) => l.name.startsWith('Cover Preview Card Frame'))).toBe(true);
    const swipe = coverLayers.find((l) => l.name === 'Swipe Indicator') as TextLayer | undefined;
    expect(swipe?.text).toContain('JET');

    // Final CTA slide intentionally omits swipe cue
    expect(artboards[artboards.length - 1].layers.some((l) => l.name === 'Swipe Indicator')).toBe(false);
  });

  it('audits unverified facts, excessive body length, duplicate cover numbers, and low scrim opacity', async () => {
    const sb = await generateScrollStoppingStoryboard(BASE_BRIEF);
    sb.slides[1].body =
      'Over 45 million visitors travel to this city every single year and spend billions of dollars across restaurants museums beaches hotels boutiques and cultural festivals around the entire region without stopping.';
    sb.slides[1].factVerified = false;
    sb.slides[0].imageUrl = 'https://example.com/photo.jpg';
    sb.scrimOpacity = 0.2;

    const report = auditCarouselStoryboard(sb);
    expect(report.unverifiedFactSlides).toContain(2);
    expect(report.issues.some((i) => i.category === 'fact-check')).toBe(true);
    expect(report.issues.some((i) => i.category === 'density')).toBe(true);
    expect(report.issues.some((i) => i.category === 'contrast')).toBe(true);
    expect(report.score).toBeLessThan(85);
  });

  it('clamps verbose body paragraphs to disciplined 3-line length', () => {
    const clamped = clampCarouselBodyCopy(
      'One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six twenty-seven',
      20
    );
    expect(clamped.split(/\s+/).length).toBeLessThanOrEqual(20);
    expect(clamped.endsWith('.')).toBe(true);
  });

  it('omnichannel multiplier generates 3 IG carousel slides with slide counters and swipe cues', () => {
    const hero: Artboard = {
      id: 'hero_1',
      name: 'Summer Drop',
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      backgroundColor: '#0B0B0D',
      layers: [],
    };
    const res = multiplyHeroToOmnichannelCampaign(hero);
    const slides = res.artboards.slice(0, 3);
    expect(slides[0].layers.some((l) => l.name === 'Slide Counter')).toBe(true);
    expect(slides[0].layers.some((l) => l.name === 'Swipe Indicator')).toBe(true);
    expect(slides[2].layers.some((l) => l.name === 'Swipe Indicator')).toBe(false);
  });
});

describe('CarouselStudioModal Interactive Flow', () => {
  beforeEach(() => {
    useStore.setState({
      artboards: [
        {
          id: 'blank_1',
          name: 'Artboard 1',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#ffffff',
          layers: [],
        },
      ],
      activeArtboardId: 'blank_1',
      selectedLayerIds: [],
    });
  });

  it('builds storyboard, opens full-screen arrow-key lightbox, runs QA, and applies editable slides to canvas', async () => {
    let closed = false;
    render(<CarouselStudioModal isOpen onClose={() => (closed = true)} />);

    const topicInput = screen.getByTestId('carousel-topic-input');
    fireEvent.change(topicInput, { target: { value: '6 African Architecture Gems You Must Visit' } });
    fireEvent.click(screen.getByTestId('carousel-build-storyboard-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('storyboard-slide-card-1')).toBeDefined();
    });

    // Toggle Hemisphere Mini-Cards & change swipe cue to airplane
    fireEvent.click(screen.getByTestId('cover-mix-minicards-toggle'));
    fireEvent.change(screen.getByTestId('carousel-swipe-cue-select'), { target: { value: 'airplane' } });

    // Open full-screen swipe lightbox and navigate with ArrowRight key
    fireEvent.click(screen.getByTestId('carousel-open-lightbox-btn'));
    expect(screen.getByTestId('carousel-lightbox')).toBeDefined();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('carousel-lightbox').getAttribute('aria-label')).toContain('slide 2');
    fireEvent.click(screen.getByTestId('carousel-lightbox-close'));

    // Proceed to QA & Fact-Check stage
    fireEvent.click(screen.getByTestId('carousel-goto-qa-btn'));
    expect(screen.getByTestId('carousel-qa-score')).toBeDefined();

    // Apply all slides to editable Kreathief canvas (default 5 slides per QA-BUG-007)
    fireEvent.click(screen.getByTestId('carousel-apply-canvas-final-btn'));
    expect(closed).toBe(true);
    const boards = useStore.getState().artboards;
    expect(boards).toHaveLength(5);
    expect(boards[0].layers.some((l) => l.name === 'Cover Headline')).toBe(true);
    expect(boards[0].layers.some((l) => l.name === 'Swipe Indicator')).toBe(true);
  });
});
