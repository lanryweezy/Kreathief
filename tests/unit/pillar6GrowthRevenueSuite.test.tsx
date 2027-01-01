import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import fs from 'node:fs';
import path from 'node:path';

import { MINI_TOOL_SEO_PAGES } from '../../data/miniToolSeoPages';
import { FEATURES_DATA, resolveFeaturePage } from '../../data/featuresData';
import { CREDIT_PACKS, PLANS, formatBillingPrice } from '../../config/plans';
import {
  buildRemixShareUrl,
  cloneProjectForRemix,
  consumePendingRemixProject,
  extractDesignSummary,
  stagePendingRemixProject,
} from '../../utils/remixLinkEngine';
import { PricingPage } from '../../components/pages/PricingPage';
import { RemixDesignPage } from '../../components/pages/RemixDesignPage';
import { buildKreathiefEmail, sendBatchViaResend } from '../../automation/resend-outreach';
import type { Project } from '../../types';

vi.mock('../../services/geoService', () => ({
  geoService: {
    detectSync: () => ({
      isAfrica: false,
      countryCode: 'US',
      currency: 'USD' as const,
      currencySymbol: '$',
      recommendedProvider: 'stripe' as const,
      detectedVia: 'default' as const,
    }),
    detectAsync: () =>
      Promise.resolve({
        isAfrica: false,
        countryCode: 'US',
        currency: 'USD' as const,
        currencySymbol: '$',
        recommendedProvider: 'stripe' as const,
        detectedVia: 'default' as const,
      }),
  },
}));

const SAMPLE_PROJECT: Project = {
  id: 'proj_street_01',
  name: 'Lagos 450GSM Heavy Drop',
  updatedAt: 1735200000000,
  state: {
    artboards: [
      {
        id: 'ab_1',
        name: 'Poster',
        x: 0,
        y: 0,
        width: 1080,
        height: 1350,
        layers: [
          {
            id: 'lyr_bg',
            type: 'rectangle',
            name: 'Backdrop',
            x: 0,
            y: 0,
            width: 1080,
            height: 1350,
            color: '#0D0D12',
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: true,
          },
          {
            id: 'lyr_title',
            type: 'text',
            name: 'Headline',
            x: 72,
            y: 120,
            width: 900,
            height: 120,
            text: 'STREET HEART 450GSM',
            fontFamily: 'Space Grotesk',
            fontSize: 72,
            fontWeight: '800',
            color: '#F5F5F2',
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
          },
        ] as any,
      },
    ],
    activeArtboardId: 'ab_1',
    canvasBackgroundColor: '#0D0D12',
    canvasSize: { width: 1080, height: 1350, name: 'Portrait 4:5' },
  } as any,
};

describe('Pillar 6: Growth, Distribution, Revenue & Outbound Suite', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('registers all 20+ high-intent free mini-tool SEO pages into FEATURES_DATA with full metadata', () => {
    const miniSlugs = Object.keys(MINI_TOOL_SEO_PAGES);
    expect(miniSlugs.length).toBeGreaterThanOrEqual(20);

    const requiredSlugs = [
      '450gsm-hoodie-mockup',
      'free-image-eraser',
      'church-flyer-maker',
      'afrobeats-poster-maker',
      'shopify-mockup-pack',
    ];
    for (const slug of requiredSlugs) {
      expect(MINI_TOOL_SEO_PAGES[slug]).toBeDefined();
      expect(FEATURES_DATA[slug]).toBeDefined();
      expect(resolveFeaturePage(slug)?.slug).toBe(slug);
    }

    for (const page of Object.values(MINI_TOOL_SEO_PAGES)) {
      expect(page.metaTitle.length).toBeGreaterThan(25);
      expect(page.metaDescription.length).toBeGreaterThan(50);
      expect(page.benefits.length).toBeGreaterThanOrEqual(4);
      expect(page.steps.length).toBe(3);
      expect(page.faqs.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('exposes Hybrid Paystack + Stripe USD/EUR/NGN plans and 3 flexible pay-as-you-go credit packs', () => {
    expect(PLANS.pro.monthlyPriceUsd).toBe(19);
    expect(PLANS.pro.monthlyPriceEur).toBeGreaterThan(0);
    expect(PLANS.pro.monthlyPriceNgn).toBe(28500);

    expect(CREDIT_PACKS).toHaveLength(3);
    expect(CREDIT_PACKS.map((p) => p.credits)).toEqual([200, 1000, 2500]);
    expect(formatBillingPrice(15000, 'NGN')).toBe('NGN 15,000');
    expect(formatBillingPrice(11, 'EUR')).toBe('EUR 11');
    expect(formatBillingPrice(12, 'USD')).toBe('$12');
  });

  it('renders PricingPage with USD/EUR Stripe + NGN Paystack switcher and live Credit Packs', () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/pricing']}>
          <PricingPage />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByTestId('pricing-credit-packs')).toBeInTheDocument();
    expect(screen.getByTestId('credit-pack-card-credit_topup_mini')).toBeInTheDocument();
    expect(screen.getByTestId('credit-pack-card-credit_pack')).toBeInTheDocument();
    expect(screen.getByTestId('credit-pack-card-credit_topup_bulk')).toBeInTheDocument();

    // Switch to EUR (Stripe)
    fireEvent.click(screen.getByTestId('pricing-currency-eur'));
    expect(screen.getByText('EUR 11')).toBeInTheDocument();

    // Switch to NGN (Paystack)
    fireEvent.click(screen.getByTestId('pricing-currency-ngn'));
    expect(screen.getByText('NGN 15,000')).toBeInTheDocument();
    expect(screen.getByText(/Active Gateway: Paystack/i)).toBeInTheDocument();
  });

  it('builds viral Remix links, deep-clones editable layers with fresh unlocked IDs, and stages/consumes cleanly', () => {
    const shortRemix = buildRemixShareUrl(
      'https://www.kreathief.com',
      { slug: 'abc1234', isServerBacked: true, url: 'https://www.kreathief.com/r/abc1234' },
      'lanre'
    );
    expect(shortRemix).toBe('https://www.kreathief.com/remix/abc1234?ref=lanre');

    const fallbackRemix = buildRemixShareUrl(
      'https://www.kreathief.com',
      'https://www.kreathief.com/editor?share=XYZ999&v=u1'
    );
    expect(fallbackRemix).toBe('https://www.kreathief.com/remix?share=XYZ999&v=u1');

    const cloned = cloneProjectForRemix(SAMPLE_PROJECT, 'abc1234');
    expect(cloned.id).not.toBe(SAMPLE_PROJECT.id);
    expect(cloned.name).toBe('Lagos 450GSM Heavy Drop (Remix)');
    expect(cloned.state.artboards[0].id).not.toBe(SAMPLE_PROJECT.state.artboards[0].id);
    expect(cloned.state.artboards[0].layers[0].id).not.toBe(SAMPLE_PROJECT.state.artboards[0].layers[0].id);
    expect(cloned.state.artboards[0].layers[0].locked).toBe(false);

    const summary = extractDesignSummary(SAMPLE_PROJECT);
    expect(summary.width).toBe(1080);
    expect(summary.height).toBe(1350);
    expect(summary.layerCount).toBe(2);
    expect(summary.fonts).toContain('Space Grotesk');
    expect(summary.swatches).toContain('#0D0D12');

    expect(stagePendingRemixProject(cloned)).toBe(true);
    const consumed = consumePendingRemixProject();
    expect(consumed?.id).toBe(cloned.id);
    expect(consumePendingRemixProject()).toBeNull();
  });

  it('renders RemixDesignPage from a portable share URL and stages a 1-click editable clone on click', async () => {
    const payload = {
      id: SAMPLE_PROJECT.id,
      name: SAMPLE_PROJECT.name,
      state: SAMPLE_PROJECT.state,
      v: 2,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    // Ensure window.location.href carries the portable remix query so parseShareLink parses it cleanly
    window.history.pushState({}, '', `/remix?share=${encoded}&v=u1`);

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[`/remix?share=${encoded}&v=u1`]}>
          <Routes>
            <Route path="/remix" element={<RemixDesignPage />} />
            <Route path="/editor" element={<div data-testid="editor-remix-landed">Editor Loaded</div>} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    const remixBtn = await screen.findByTestId('remix-in-kreathief-btn');
    expect(screen.getByTestId('remix-preview-stage')).toBeInTheDocument();
    expect(screen.getByText('Lagos 450GSM Heavy Drop')).toBeInTheDocument();

    fireEvent.click(remixBtn);
    expect(await screen.findByTestId('editor-remix-landed')).toBeInTheDocument();
    const staged = consumePendingRemixProject();
    expect(staged?.name).toBe('Lagos 450GSM Heavy Drop (Remix)');
  });

  it('builds personalized streetwear visual-hook emails, enforces secondary domain guard, and validates 50-store seed manifest', async () => {
    const email = buildKreathiefEmail({
      email: 'team@ashluxe.com',
      company: 'Ashluxe',
      city: 'Lagos',
      segment: 'streetwear_brands',
      mockupPreviewUrl: 'https://cdn.kreathief.com/outbound-previews/ashluxe-450gsm-hoodie.png',
    });
    expect(email.subject).toContain('Ashluxe');
    expect(email.html).toContain('https://cdn.kreathief.com/outbound-previews/ashluxe-450gsm-hoodie.png');
    expect(email.html).toContain('/tools/450gsm-hoodie-mockup');

    await expect(
      sendBatchViaResend([{ email: 'team@ashluxe.com', company: 'Ashluxe', segment: 'streetwear_brands' }], {
        from: 'Sulaiman <sulaiman@kreathief.com>',
        dryRun: false,
        enforceSecondaryDomain: true,
      })
    ).rejects.toThrow(/Primary domain @kreathief\.com is blocked/i);

    const storesPath = path.resolve(process.cwd(), 'scripts', 'outbound', 'streetwear-stores-50.json');
    const stores = JSON.parse(fs.readFileSync(storesPath, 'utf8'));
    expect(stores).toHaveLength(50);
    expect(new Set(stores.map((s: any) => s.slug)).size).toBe(50);

    const dry = await sendBatchViaResend(
      stores.map((s: any) => ({
        email: `hello@${s.domain}`,
        company: s.brand,
        city: s.city,
        segment: 'streetwear_brands' as const,
      })),
      { dryRun: true, maxPerDay: 25 }
    );
    expect(dry.sent).toBe(25);
    expect(dry.skipped).toBe(25);
  });
});
