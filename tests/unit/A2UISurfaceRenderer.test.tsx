import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { A2UISurfaceRenderer } from '../../components/agent/A2UISurfaceRenderer';
import {
  buildArtDirectionA2UISurface,
  buildBillingUpgradeA2UISurface,
  buildBrandGuardrailA2UISurface,
  buildLivePropertyA2UISurface,
  buildPostExplodeA2UISurface,
} from '../../services/a2uiProtocol';
import type { Artboard, BrandKit, TextLayer } from '../../types';

const BRAND_KIT: BrandKit = {
  id: 'bk_1',
  name: 'Krea Gold',
  colors: ['#0B0B0D', '#FFFFFF', '#D4AF37'],
  fonts: ['Playfair Display', 'Inter'],
  forbiddenWords: ['free'],
  forbiddenColors: ['#00ff00'],
  logoSafeZone: { corner: 'top-left', paddingPx: 24, maxWidthRatio: 0.2, enforceOnAI: true },
};

const TEXT_LAYER: TextLayer = {
  id: 'txt_1',
  type: 'text',
  name: 'Main Headline',
  text: 'ELIXIR NOIR',
  x: 100,
  y: 200,
  width: 600,
  height: 120,
  fontSize: 64,
  fontWeight: '700',
  fontFamily: 'Playfair Display',
  color: '#111111',
  textAlign: 'center',
  rotation: 0,
  opacity: 1,
  visible: true,
  locked: false,
};

describe('A2UISurfaceRenderer UI Component', () => {
  it('renders Art Direction surface and emits interactive selection + generate actions', () => {
    const onAction = vi.fn();
    const surface = buildArtDirectionA2UISurface({
      prompt: 'Luxury Oud Poster',
      brandKit: BRAND_KIT,
      currentSize: { width: 1080, height: 1350 },
    });

    render(<A2UISurfaceRenderer surface={surface} onAction={onAction} />);

    expect(screen.getByText('Art Direction Studio')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '9:16 Story' }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        surfaceId: surface.surfaceId,
        action: 'art_direction.select_ratio',
        payload: expect.objectContaining({ value: '9:16' }),
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Apply Direction & Generate' }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        surfaceId: surface.surfaceId,
        action: 'art_direction.apply_and_generate',
      })
    );
  });

  it('renders Post-Explode surface with inline copy input, translate buttons, and export shortcuts', () => {
    const onAction = vi.fn();
    const surface = buildPostExplodeA2UISurface({
      sourceLayerName: 'poster.jpg',
      brandKit: BRAND_KIT,
      result: {
        backgroundLayer: {
          id: 'bg_1',
          type: 'image',
          name: 'bg',
          src: 'bg.png',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
        },
        objectLayers: [],
        shapeLayers: [],
        textLayers: [TEXT_LAYER],
        allLayers: [TEXT_LAYER],
        stats: {
          rgbaCount: 1,
          shapeCount: 0,
          textCount: 1,
          deduplicatedRasterTextCount: 0,
          trimmedCount: 0,
          backgroundTextCleaned: true,
          animated: false,
          brandRestyled: false,
          persistedAssetCount: 0,
          usedQwen: true,
          usedVisionOCR: true,
          usedOfflineFallback: false,
          elapsedMs: 12,
        },
      },
    });

    render(<A2UISurfaceRenderer surface={surface} onAction={onAction} />);

    const copyInput = screen.getByLabelText('Edit Main Headline');
    fireEvent.change(copyInput, { target: { value: 'ZARIA RESERVE' } });
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'post_explode.edit_copy',
        payload: { layerId: 'txt_1', text: 'ZARIA RESERVE' },
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Yoruba' }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'post_explode.translate_copy',
        payload: { language: 'Yoruba' },
      })
    );

    fireEvent.click(screen.getByRole('button', { name: /Download \.PSD/i }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'post_explode.export_psd',
      })
    );
  });

  it('renders Live Property Sliders and emits fontSize + Fix Contrast actions', () => {
    const onAction = vi.fn();
    const surface = buildLivePropertyA2UISurface({
      layer: TEXT_LAYER,
      artboardBackgroundColor: '#0B0B0D',
      brandKit: BRAND_KIT,
    });

    render(<A2UISurfaceRenderer surface={surface} onAction={onAction} />);

    const slider = screen.getByLabelText('Font Size');
    fireEvent.change(slider, { target: { value: '88' } });
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'layer.update_prop',
        payload: { propKey: 'fontSize', value: 88 },
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Auto-Fix Contrast' }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'layer.fix_contrast',
      })
    );
  });

  it('renders Brand Guardrail checklist with violation details and 1-click Fix All', () => {
    const onAction = vi.fn();
    const board: Artboard = {
      id: 'ab_bad',
      name: 'Promo Card',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#00ff00',
      layers: [{ ...TEXT_LAYER, text: 'GET IT FREE' }],
    };
    const surface = buildBrandGuardrailA2UISurface({
      artboard: board,
      brandKit: BRAND_KIT,
    });

    render(<A2UISurfaceRenderer surface={surface} onAction={onAction} />);

    expect(screen.getByText('Brand Guardrails & Print Preflight')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fix All & Re-Check' }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'guardrail.fix_all',
      })
    );
  });

  it('renders embedded TextInput inside Art Direction surface and emits art_direction.answer_field', () => {
    const onAction = vi.fn();
    const surface = buildArtDirectionA2UISurface({
      prompt: 'Poster',
      brandKit: BRAND_KIT,
      currentSize: { width: 1080, height: 1350 },
      clarification: {
        status: 'needs_questions',
        executionMode: 'require_clarification',
        confidence: 0.4,
        brief: {},
        questions: [
          {
            requirementKey: 'subject',
            question: 'Featured product name?',
            options: [],
            suggestedDefault: 'Zaria Oud 100ml',
            allowFreeText: true,
          },
        ],
        assumptions: [],
        missingRequirements: [{ key: 'subject', importance: 'blocking' }],
        enrichedIntent: 'Poster',
      },
    });

    render(<A2UISurfaceRenderer surface={surface} onAction={onAction} />);

    const input = screen.getByLabelText('Featured product name?');
    fireEvent.change(input, { target: { value: 'Zaria Oud Extrait' } });
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        surfaceId: surface.surfaceId,
        action: 'art_direction.answer_field',
        payload: { fieldKey: 'subject', value: 'Zaria Oud Extrait' },
      })
    );
  });

  it('renders Billing Upgrade A2UI surface and emits tier selection + Paystack checkout actions', () => {
    const onAction = vi.fn();
    const surface = buildBillingUpgradeA2UISurface({
      remainingCredits: 0,
      requiredCredits: 4,
      isAfrica: true,
    });

    render(<A2UISurfaceRenderer surface={surface} onAction={onAction} />);

    expect(screen.getByText('AI Credits Needed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '1,000 Credits Top-Up (NGN 15,000)' }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'billing.select_tier',
        payload: expect.objectContaining({ value: 'credit_pack' }),
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pay with Paystack (NGN)' }));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'billing.checkout_paystack',
      })
    );
  });
});
