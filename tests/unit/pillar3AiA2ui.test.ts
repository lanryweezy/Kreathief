import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { useStore } from '../../store/useStore';
import {
  extractPartialJsonResponseField,
  extractStreamingActionHints,
  parseOpenRouterSseStream,
} from '../../services/geminiService';
import { AI_CREDIT_COSTS, formatCreditCost, getGenerationCreditCost, hasEnoughCredits } from '../../config/creditCosts';
import { buildLivePropertyA2UISurface } from '../../services/a2uiProtocol';
import { A2UISurfaceRenderer } from '../../components/agent/A2UISurfaceRenderer';
import {
  extractTextFromPdfBytes,
  isSafePublicBrandUrl,
  parseBrandTokensFromHtml,
  parseBrandTokensFromText,
} from '../../services/brandExtractorService';
import {
  enforceLockedProductReferenceOnLayers,
  fitRectPreservingAspectRatio,
} from '../../services/productReferenceLock';
import { multiplyHeroToOmnichannelCampaign } from '../../services/omnichannelMultiplier';
import type { Artboard, ImageLayer, ShapeLayer, TextLayer } from '../../types';

function makeHeadline(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: 'txt_hero',
    type: 'text',
    name: 'Headline',
    text: 'ZARIA OUD',
    x: 80,
    y: 100,
    width: 500,
    height: 90,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontFamily: 'Playfair Display',
    fontSize: 64,
    fontWeight: '700',
    fontStyle: 'normal',
    textAlign: 'left',
    letterSpacing: 2,
    color: '#FFFFFF',
    ...overrides,
  };
}

function makeProductImage(overrides: Partial<ImageLayer> = {}): ImageLayer {
  return {
    id: 'img_product',
    type: 'image',
    name: 'Oud Bottle Cutout',
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    x: 320,
    y: 260,
    width: 400,
    height: 600,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      blur: 0,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
    skewX: 0,
    skewY: 0,
    ...overrides,
  };
}

function makeBgRect(): ShapeLayer {
  return {
    id: 'bg_rect',
    type: 'rectangle',
    name: 'Backdrop',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#0B0B0D',
    cornerRadius: 0,
  };
}

function resetStoreForPillar3() {
  const headline = makeHeadline();
  const product = makeProductImage();
  const bg = makeBgRect();
  const board: Artboard = {
    id: 'ab_p3',
    name: 'Hero Poster',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#0B0B0D',
    layers: [bg, product, headline],
  };

  useStore.setState({
    artboards: [board],
    activeArtboardId: 'ab_p3',
    selectedLayerIds: ['txt_hero'],
    canvasBackgroundColor: '#0B0B0D',
    past: [],
    future: [],
    __batchDepth: 0,
    __hasPendingBatchChange: false,
    lockedProductReference: null,
  } as any);
  useStore.getState().resetUnifiedSession(false);
}

describe('Pillar 3 AI & A2UI Experience', () => {
  beforeEach(() => {
    resetStoreForPillar3();
  });

  describe('True SSE Streaming Helpers', () => {
    it('parses chunk-split OpenRouter SSE delta tokens, ignores comments, and stops on [DONE]', async () => {
      const encoder = new TextEncoder();
      const chunks = [
        encoder.encode(': OPENROUTER PROCESSING\n\ndata: {"choices":[{"delta":{"content":"{\\"actions\\":"}}]}\n\n'),
        encoder.encode('data: {"choices":[{"delta":{"content":"[{\\"action\\":\\"UPDATE_LAYER\\"}], "}}]}\n\n'),
        encoder.encode('data: {"choices":[{"delta":{"content":"\\"response\\":\\"Updated headline size.\\"}"}}]}\n\n'),
        encoder.encode('data: [DONE]\n\n'),
      ];

      let cursor = 0;
      const reader: ReadableStreamDefaultReader<Uint8Array> = {
        read: async () => {
          if (cursor < chunks.length) {
            return { done: false, value: chunks[cursor++] };
          }
          return { done: true, value: undefined };
        },
        cancel: async () => {},
        releaseLock: () => {},
        closed: Promise.resolve(undefined),
      };

      const seenSteps: string[] = [];
      const full = await parseOpenRouterSseStream(reader, (_delta, acc) => {
        seenSteps.push(acc);
      });

      expect(full).toContain('"actions":[{"action":"UPDATE_LAYER"}]');
      expect(seenSteps).toHaveLength(3);
      expect(extractStreamingActionHints(full)).toEqual(['UPDATE_LAYER']);
      expect(extractPartialJsonResponseField(full)).toBe('Updated headline size.');
    });

    it('extracts partial streaming response prose cleanly mid-JSON with escapes', () => {
      const partial = '{"actions":[{"action":"SET_BACKGROUND"}],"response":"Refining \\"Zaria Oud\\"\\nwith warm';
      expect(extractStreamingActionHints(partial)).toEqual(['SET_BACKGROUND']);
      expect(extractPartialJsonResponseField(partial)).toBe('Refining "Zaria Oud"\nwith warm');
      expect(extractPartialJsonResponseField('{"actions":[]}')).toBeNull();
    });
  });

  describe('Pre-Action Credit Cost Registry', () => {
    it('maps generation, explode, campaign, and video costs cleanly', () => {
      expect(getGenerationCreditCost({ isCopilotEdit: true })).toBe(1);
      expect(getGenerationCreditCost({ mode: 'generate', quality: 'standard' })).toBe(1);
      expect(getGenerationCreditCost({ mode: 'generate', quality: 'hd' })).toBe(3);
      expect(getGenerationCreditCost({ mode: 'multi-layer' })).toBe(3);
      expect(AI_CREDIT_COSTS.explodeFull).toBe(3);
      expect(AI_CREDIT_COSTS.explodeTextOnly).toBe(1);
      expect(AI_CREDIT_COSTS.videoReelAi).toBe(5);
      expect(AI_CREDIT_COSTS.videoReelLocal).toBe(0);
      expect(formatCreditCost(0)).toBe('Free');
      expect(formatCreditCost(1)).toBe('1 cr');
      expect(formatCreditCost(5)).toBe('5 cr');
      expect(hasEnoughCredits(2, 3)).toBe(false);
      expect(hasEnoughCredits(5, 3)).toBe(true);
      expect(hasEnoughCredits(undefined, 3)).toBe(true);
    });
  });

  describe('1-Click Revert Surface Grouped Undo for A2UI Cards', () => {
    it('collapses multiple A2UI card slider/FX edits into 1 grouped snapshot and reverts in 1 click', async () => {
      const state = useStore.getState();
      const headline = state.artboards[0].layers.find((l) => l.id === 'txt_hero') as TextLayer;
      const surface = buildLivePropertyA2UISurface({
        layer: headline,
        artboardBackgroundColor: '#0B0B0D',
      });
      state.pushA2UISurface(surface, 'Live sliders ready.');

      // Apply 4 separate mutations on the same A2UI surface
      await useStore.getState().handleA2UIAction({
        surfaceId: surface.surfaceId,
        surfaceKind: 'live_properties',
        action: 'layer.update_prop',
        payload: { propKey: 'fontSize', value: 96 },
        dataModel: surface.dataModel,
      });
      await useStore.getState().handleA2UIAction({
        surfaceId: surface.surfaceId,
        surfaceKind: 'live_properties',
        action: 'layer.update_prop',
        payload: { propKey: 'fontSize', value: 120 },
        dataModel: surface.dataModel,
      });
      await useStore.getState().handleA2UIAction({
        surfaceId: surface.surfaceId,
        surfaceKind: 'live_properties',
        action: 'layer.update_prop',
        payload: { propKey: 'color', value: '#D4AF37' },
        dataModel: surface.dataModel,
      });
      await useStore.getState().handleA2UIAction({
        surfaceId: surface.surfaceId,
        surfaceKind: 'live_properties',
        action: 'layer.apply_surface_fx',
        payload: { value: 'liquid-chrome' },
        dataModel: surface.dataModel,
      });

      const midState = useStore.getState();
      expect(midState.past).toHaveLength(1);
      expect(midState.past[0].groupTag).toBe(`a2ui:${surface.surfaceId}`);
      const updatedSurf = midState.activeA2UISurfaces.find((s) => s.surfaceId === surface.surfaceId);
      expect(updatedSurf?.hasMutations).toBe(true);

      const mutatedHeadline = midState.artboards[0].layers.find((l) => l.id === 'txt_hero') as TextLayer;
      expect(mutatedHeadline.fontSize).toBe(120);
      expect(mutatedHeadline.color).toBe('#D4AF37');

      const reverted = useStore.getState().revertA2UISurface(surface.surfaceId);
      expect(reverted).toBe(true);

      const postState = useStore.getState();
      const restoredHeadline = postState.artboards[0].layers.find((l) => l.id === 'txt_hero') as TextLayer;
      expect(restoredHeadline.fontSize).toBe(64);
      expect(restoredHeadline.color).toBe('#FFFFFF');
      expect((restoredHeadline as any).metallicFinish).toBeUndefined();
      expect(postState.past).toHaveLength(0);
      expect(postState.future).toHaveLength(1);
      const postSurf = postState.activeA2UISurfaces.find((s) => s.surfaceId === surface.surfaceId);
      expect(postSurf?.hasMutations).toBe(false);
    });

    it('renders Revert Surface button and credit badges in A2UISurfaceRenderer cleanly', () => {
      const onAction = vi.fn();
      const onRevert = vi.fn();
      const surface = buildLivePropertyA2UISurface({
        layer: makeProductImage(),
        artboardBackgroundColor: '#0B0B0D',
      });
      surface.hasMutations = true;

      render(React.createElement(A2UISurfaceRenderer, { surface, onAction, onRevertSurface: onRevert }));

      const revertBtn = screen.getByTestId('a2ui-revert-surface');
      expect(revertBtn).toBeInTheDocument();
      fireEvent.click(revertBtn);
      expect(onRevert).toHaveBeenCalledWith(surface.surfaceId);

      const badges = screen.getAllByTestId('a2ui-credit-badge');
      expect(badges[0]).toHaveTextContent('3 cr');
    });
  });

  describe('URL & PDF Brand Kit Auto-Extractor', () => {
    it('blocks private/localhost URLs (SSRF guard) and parses HTML & text brand tokens', () => {
      expect(isSafePublicBrandUrl('http://localhost:3000').safe).toBe(false);
      expect(isSafePublicBrandUrl('http://127.0.0.1/admin').safe).toBe(false);
      expect(isSafePublicBrandUrl('http://169.254.169.254/latest/meta-data').safe).toBe(false);
      expect(isSafePublicBrandUrl('192.168.1.10').safe).toBe(false);
      expect(isSafePublicBrandUrl('https://10.0.0.5').safe).toBe(false);

      const okUrl = isSafePublicBrandUrl('stripe.com/docs');
      expect(okUrl.safe).toBe(true);
      expect(okUrl.domain).toBe('stripe.com');

      const html = `
        <!doctype html>
        <html>
          <head>
            <title>Zaria Atelier | Luxury Perfumery</title>
            <meta property="og:site_name" content="Zaria Atelier" />
            <meta name="theme-color" content="#D4AF37" />
            <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;600" />
            <style>:root { --brand-primary: #0B0B0D; --brand-accent: #D4AF37; }</style>
          </head>
          <body>
            <p>Brand Voice: Regal, minimalist editorial restraint.</p>
            <p>Never use: cheap, discount, flash sale.</p>
          </body>
        </html>
      `;
      const htmlExtracted = parseBrandTokensFromHtml(html, 'https://zaria.example.com');
      expect(htmlExtracted.name).toBe('Zaria Atelier');
      expect(htmlExtracted.colors).toContain('#D4AF37');
      expect(htmlExtracted.colors).toContain('#0B0B0D');
      expect(htmlExtracted.fonts).toContain('Playfair Display');
      expect(htmlExtracted.fonts).toContain('Inter');
      expect(htmlExtracted.brandVoice).toContain('Regal');
      expect(htmlExtracted.forbiddenWords).toEqual(['cheap', 'discount', 'flash sale']);

      const textSample =
        'Brand Name: Krea Labs\nPalette: #10B981, #090D16, #F8FAFC\nAvoid color: #FF00FF\nFonts: Space Grotesk and Inter\nForbidden words: guarantee, instant cure';
      const parsedText = parseBrandTokensFromText(textSample);
      expect(parsedText.colors).toContain('#10B981');
      expect(parsedText.forbiddenColors).toContain('#FF00FF');
      expect(parsedText.fonts).toEqual(['Space Grotesk', 'Inter']);
      expect(parsedText.forbiddenWords).toEqual(['guarantee', 'instant cure']);
    });

    it('extracts text and metadata from a generated PDF file via pdf-lib', async () => {
      const pdfDoc = await PDFDocument.create();
      pdfDoc.setTitle('Lagos Botanicals');
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const page = pdfDoc.addPage([600, 400]);
      page.drawText('Primary Palette #1B4332 #D8F3DC Font Space Grotesk Forbidden words: synthetic, artificial', {
        x: 40,
        y: 340,
        size: 12,
        font,
      });
      const bytes = await pdfDoc.save();
      const rawText = await extractTextFromPdfBytes(bytes);

      expect(rawText).toContain('Lagos Botanicals');
      expect(rawText).toContain('#1B4332');
      const kitData = parseBrandTokensFromText(rawText, 'Lagos Botanicals', { source: 'pdf' });
      expect(kitData.name).toBe('Lagos Botanicals');
      expect(kitData.colors).toContain('#1B4332');
      expect(kitData.fonts).toContain('Space Grotesk');
      expect(kitData.forbiddenWords).toEqual(['synthetic', 'artificial']);
    });
  });

  describe('Consistent Product / Subject Reference Locking', () => {
    it('preserves aspect ratio and packaging labels across draft layers and 6-format campaign multiplication', () => {
      const fitted = fitRectPreservingAspectRatio({ x: 100, y: 100, width: 600, height: 300 }, 2 / 3);
      expect(fitted.width / fitted.height).toBeCloseTo(2 / 3, 2);
      expect(fitted.height).toBe(300);
      expect(fitted.width).toBe(200);

      const pinned = useStore.getState().pinProductReference({
        id: 'lock_bottle',
        name: 'Oud Reserve 100ml',
        src: 'https://cdn.kreathief.test/oud-bottle.png',
        aspectRatio: 2 / 3,
        preservePackagingLabels: true,
        sourceLayerId: 'img_product',
      });
      expect(useStore.getState().lockedProductReference?.src).toBe('https://cdn.kreathief.test/oud-bottle.png');

      // Ensure distorted flip/skew gets normalized and ratio is enforced
      const distortedHero: ImageLayer = makeProductImage({
        src: 'https://cdn.kreathief.test/wrong-bottle.png',
        width: 500,
        height: 500,
        flipX: true,
        skewX: 12,
      });
      const enforced = enforceLockedProductReferenceOnLayers([distortedHero], 1080, 1350, pinned);
      const lockedImg = enforced[0] as ImageLayer;
      expect(lockedImg.src).toBe('https://cdn.kreathief.test/oud-bottle.png');
      expect(lockedImg.flipX).toBe(false);
      expect(lockedImg.skewX).toBe(0);
      expect(lockedImg.width / lockedImg.height).toBeCloseTo(2 / 3, 2);
      expect((lockedImg as any).aiProvenance?.role).toBe('locked_product_reference');

      const campaign = multiplyHeroToOmnichannelCampaign(useStore.getState().artboards[0], null, pinned);
      expect(campaign.artboards).toHaveLength(6);
      for (const board of campaign.artboards) {
        const productLayer = board.layers.find((l) => l.type === 'image') as ImageLayer | undefined;
        expect(productLayer).toBeDefined();
        expect(productLayer!.src).toBe('https://cdn.kreathief.test/oud-bottle.png');
        expect(productLayer!.width / productLayer!.height).toBeCloseTo(2 / 3, 1);
      }

      useStore.getState().clearLockedProductReference();
      expect(useStore.getState().lockedProductReference).toBeNull();
    });
  });
});
