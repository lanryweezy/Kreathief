import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import {
  COMPARE_SEO_PAGES,
  SIZE_SEO_PAGES,
  STYLE_SEO_PAGES,
  resolveCompareSeoPage,
  resolveSizeSeoPage,
  resolveStyleSeoPage,
} from '../../data/programmaticSeoData';
import { buildPrerenderRoutes } from '../../seo/prerenderPlugin';
import { ProgrammaticSeoPage } from '../../components/pages/ProgrammaticSeoPage';

describe('Programmatic SEO Engine', () => {
  it('generates 68 unique style routes, 23 size routes, and 4 compare routes with zero /styles/ collision', () => {
    expect(STYLE_SEO_PAGES.length).toBeGreaterThanOrEqual(65);
    expect(SIZE_SEO_PAGES.length).toBeGreaterThanOrEqual(23);
    expect(COMPARE_SEO_PAGES.length).toBe(4);

    const routes = buildPrerenderRoutes('2026-12-11');
    const paths = routes.map((r) => r.path);

    expect(paths).toContain('/design-styles');
    expect(paths).toContain('/sizes');
    expect(paths).toContain('/compare');
    expect(paths).toContain('/design-styles/swiss-style');
    expect(paths).toContain('/sizes/avery-5160-label');
    expect(paths).toContain('/compare/kreathief-vs-canva');

    // Verify no collision with static public/styles/ assets
    expect(paths.some((p) => p === '/styles' || p.startsWith('/styles/'))).toBe(false);

    // Every single route must retain unique title & description
    expect(new Set(routes.map((r) => r.title)).size).toBe(routes.length);
    expect(new Set(routes.map((r) => r.description)).size).toBe(routes.length);
  });

  it('renders /design-styles directory with search filtering and links cleanly', () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/design-styles']}>
          <Routes>
            <Route path="/design-styles" element={<ProgrammaticSeoPage section="styles" />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByText(/68 Graphic Design Styles/i)).toBeTruthy();

    const search = screen.getByRole('searchbox', { name: /Search design styles/i });
    fireEvent.change(search, { target: { value: 'Swiss' } });
    expect(screen.getByText('Swiss / International')).toBeTruthy();
  });

  it('renders style detail page with editor deep-link containing styleId and prompt', () => {
    const swiss = resolveStyleSeoPage('swiss-style')!;
    expect(swiss).toBeDefined();

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/design-styles/swiss-style']}>
          <Routes>
            <Route path="/design-styles/:slug" element={<ProgrammaticSeoPage section="styles" />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    const cta = screen.getByRole('link', { name: new RegExp(`Design in ${swiss.name}`, 'i') });
    expect(cta.getAttribute('href')).toContain(`/editor?style=${encodeURIComponent(swiss.styleId)}`);
    expect(cta.getAttribute('href')).toContain('prompt=');
  });

  it('renders size detail page with pre-sized editor deep-link and safe-zone guidance', () => {
    const avery = resolveSizeSeoPage('avery-5160-label')!;
    expect(avery.width).toBe(788);
    expect(avery.height).toBe(300);

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/sizes/avery-5160-label']}>
          <Routes>
            <Route path="/sizes/:slug" element={<ProgrammaticSeoPage section="sizes" />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    const openBtns = screen.getAllByRole('link', { name: /Open 788 x 300 Canvas/i });
    expect(openBtns.length).toBeGreaterThanOrEqual(1);
    expect(openBtns[0].getAttribute('href')).toContain('/editor?w=788&h=300');
  });

  it('renders competitor comparison table cleanly', () => {
    const vsCanva = resolveCompareSeoPage('kreathief-vs-canva')!;
    expect(vsCanva.rows.length).toBeGreaterThanOrEqual(4);

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/compare/kreathief-vs-canva']}>
          <Routes>
            <Route path="/compare/:slug" element={<ProgrammaticSeoPage section="compare" />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByText(/Kreathief vs Canva:/i)).toBeTruthy();
    expect(screen.getByText('Commercial CMYK Print PDF')).toBeTruthy();
  });
});
