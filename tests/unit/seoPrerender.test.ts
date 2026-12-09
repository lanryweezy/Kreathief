import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPrerenderRoutes,
  markdownToHtml,
  renderRobotsTxt,
  renderRouteHtml,
  renderSitemap,
} from '../../seo/prerenderPlugin';
import { canonicalUrl, isNoindexPath, normalizePath, SITE_ORIGIN } from '../../seo/siteSeo';

const template = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');

describe('SEO prerender: route registry', () => {
  const routes = buildPrerenderRoutes('2026-12-09');

  it('gives every indexable route a unique title and meta description', () => {
    const titles = routes.map((r) => r.title);
    const descriptions = routes.map((r) => r.description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    expect(routes.length).toBeGreaterThan(40);
    for (const r of routes) {
      expect(r.description.length, r.path).toBeGreaterThan(50);
      expect(r.description.length, r.path).toBeLessThanOrEqual(170);
    }
  });

  it('targets "print design" on the CMYK print page with substantial content', () => {
    const print = routes.find((r) => r.path === '/tools/cmyk-print-pdf')!;
    expect(print.title.toLowerCase()).toContain('print design');
    expect(print.description.toLowerCase()).toContain('print design');
    expect(print.h1.toLowerCase()).toContain('print design');
    expect(print.intro[0]).toContain('Kreathief is a browser-based print design studio');
    expect(print.faqs!.length).toBeGreaterThanOrEqual(8);
    const words = [...print.intro, ...print.faqs!.map((f) => `${f.question} ${f.answer}`)]
      .join(' ')
      .split(/\s+/).length;
    expect(words).toBeGreaterThan(600);
  });

  it('excludes app surfaces and the reserved /api path, and prerenders full blog articles', () => {
    const paths = routes.map((r) => r.path);
    for (const p of ['/editor', '/dashboard', '/auth', '/studio', '/api']) {
      expect(paths).not.toContain(p);
    }
    expect(paths.filter((p) => p.startsWith('/for/')).length).toBeGreaterThanOrEqual(3);
    const blog = routes.find((r) => r.path.startsWith('/blog/'))!;
    expect(blog.bodyHtml).toMatch(/<h[2-4]>/);
    expect(blog.jsonLd.some((node) => node['@type'] === 'BlogPosting')).toBe(true);
  });
});

describe('SEO prerender: HTML shells', () => {
  const routes = buildPrerenderRoutes('2026-12-09');
  const print = routes.find((r) => r.path === '/tools/cmyk-print-pdf')!;
  const html = renderRouteHtml(template, print);

  it('rewrites title, description, canonical and social tags to the page itself on www', () => {
    expect(html).toContain('<title>Print Design Tool: 300 DPI CMYK PDF Export | Kreathief</title>');
    expect(html).toContain('<link rel="canonical" href="https://www.kreathief.com/tools/cmyk-print-pdf" />');
    expect(html).toContain('<meta property="og:url" content="https://www.kreathief.com/tools/cmyk-print-pdf" />');
    expect(html).toContain(`content="${print.description}"`);
    expect(html).not.toContain('href="https://kreathief.com/');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html.match(/application\/ld\+json/g)).toHaveLength(1);
  });

  it('puts the page content in the HTML as plain text with breadcrumbs and internal links', () => {
    expect(html).toContain('<h1>Print Design, Press-Ready: 300 DPI CMYK PDFs in Your Browser.</h1>');
    expect(html).toContain('What file format and specifications do I need to provide for printing?');
    expect(html).toContain('<nav aria-label="Breadcrumb">');
    expect(html).toContain('href="/tools/psd-editor-online"');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).not.toContain('Is Kreathief really free to use?'); // homepage FAQ does not leak
  });

  it('links the homepage to the print design page in raw HTML', () => {
    const home = renderRouteHtml(template, routes.find((r) => r.path === '/')!);
    expect(home).toContain('href="/tools/cmyk-print-pdf"');
    expect(home).toContain('<link rel="canonical" href="https://www.kreathief.com/" />');
  });

  it('emits a www sitemap and robots.txt', () => {
    const sitemap = renderSitemap(routes);
    expect(sitemap).toContain('<loc>https://www.kreathief.com/tools/cmyk-print-pdf</loc>');
    expect(sitemap).not.toContain('<loc>https://kreathief.com');
    expect(sitemap).not.toContain('/editor</loc>');
    expect(renderRobotsTxt()).toContain('Sitemap: https://www.kreathief.com/sitemap.xml');
  });
});

describe('SEO helpers', () => {
  it('normalizes canonical URLs and flags app routes as noindex', () => {
    expect(canonicalUrl('/')).toBe(`${SITE_ORIGIN}/`);
    expect(canonicalUrl('/tools/vectorizer/?ref=x')).toBe(`${SITE_ORIGIN}/tools/vectorizer`);
    expect(normalizePath('/blog/')).toBe('/blog');
    expect(isNoindexPath('/editor')).toBe(true);
    expect(isNoindexPath('/dashboard/projects')).toBe(true);
    expect(isNoindexPath('/share/abc')).toBe(true);
    expect(isNoindexPath('/editorial-guide')).toBe(false);
    expect(isNoindexPath('/tools/cmyk-print-pdf')).toBe(false);
  });

  it('converts blog markdown to escaped semantic HTML', () => {
    const out = markdownToHtml('# Title\n\nIntro with **bold** & <script>.\n\n## Section\n- one\n- two', 'Title');
    expect(out).not.toContain('<h2>Title</h2>');
    expect(out).toContain('<strong>bold</strong>');
    expect(out).toContain('&amp; &lt;script&gt;');
    expect(out).toContain('<h3>Section</h3>');
    expect(out).toContain('<ul><li>one</li><li>two</li></ul>');
  });
});
