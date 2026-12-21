/**
 * Build-time SEO prerender (Vite plugin).
 *
 * Kreathief is a client-rendered SPA, so without this every URL served the homepage's
 * <title>, description, canonical and body text to crawlers that do not execute JavaScript
 * (and to Google's first indexing pass). After `vite build`, this writes one static HTML shell
 * per indexable marketing route with its own head tags, JSON-LD and plain-text content, then
 * regenerates sitemap.xml and robots.txt from the same route data. React replaces the static
 * markup on mount, so users see the normal app.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { FEATURES_DATA, type FeaturePageData } from '../data/featuresData';
import { BLOG_POSTS, type BlogPost } from '../data/blogPosts';
import {
  COMPARE_SEO_PAGES,
  SIZE_SEO_PAGES,
  STYLE_SEO_PAGES,
  resolveCompareSeoPage,
  resolveSizeSeoPage,
  resolveStyleSeoPage,
} from '../data/programmaticSeoData';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_ORIGIN,
  STATIC_PAGE_SEO,
  canonicalUrl,
  clampMetaDescription,
} from './siteSeo';

interface LinkItem {
  label: string;
  path: string;
}

export interface PrerenderRoute {
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string[];
  bodyHtml?: string;
  sections?: Array<{ heading: string; items: Array<{ title: string; text: string }> }>;
  faqs?: Array<{ question: string; answer: string }>;
  breadcrumbs?: LinkItem[];
  related?: LinkItem[];
  type: 'website' | 'article';
  image?: string;
  jsonLd: Record<string, unknown>[];
  lastmod?: string;
  priority: number;
}

// ---------------------------------------------------------------------------
// HTML helpers
// ---------------------------------------------------------------------------

export function escapeHtml(value: string): string {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inlineMarkdown(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, href: string) => {
    const safeHref = /^(https?:\/\/|\/)/.test(href) ? href : '#';
    return `<a href="${safeHref}">${label}</a>`;
  });
  return out;
}

/** Minimal markdown to semantic HTML for blog articles (headings, paragraphs, lists, quotes). */
export function markdownToHtml(markdown: string, skipHeading?: string): string {
  const lines = String(markdown || '')
    .replace(/\r/g, '')
    .split('\n');
  const html: string[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      html.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      const tag = list.ordered ? 'ol' : 'ul';
      html.push(`<${tag}>${list.items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</${tag}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (/^!\[/.test(line) || /^-{3,}$/.test(line)) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const text = heading[2]!.trim();
      if (skipHeading && heading[1]!.length === 1 && text.toLowerCase() === skipHeading.toLowerCase()) {
        continue;
      }
      const level = Math.min(4, heading[1]!.length + 1);
      html.push(`<h${level}>${inlineMarkdown(text)}</h${level}>`);
      continue;
    }
    const bullet = line.match(/^[-*+]\s+(.*)$/);
    const ordered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || ordered) {
      flushParagraph();
      const isOrdered = Boolean(ordered);
      if (!list || list.ordered !== isOrdered) {
        flushList();
        list = { ordered: isOrdered, items: [] };
      }
      list.items.push((bullet || ordered)![1]!);
      continue;
    }
    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      flushList();
      html.push(`<blockquote><p>${inlineMarkdown(quote[1]!)}</p></blockquote>`);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return html.join('\n');
}

function plainText(markdown: string): string {
  return String(markdown || '')
    .replace(/[#*`>]/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// Route registry
// ---------------------------------------------------------------------------

function featurePath(feature: FeaturePageData): string {
  return feature.segmentAlias ? `/for/${feature.segmentAlias}` : `/tools/${feature.slug}`;
}

function toolLinks(): LinkItem[] {
  return Object.values(FEATURES_DATA).map((feature) => ({ label: feature.title, path: featurePath(feature) }));
}

function isoDate(input: string | undefined): string | undefined {
  if (!input) {
    return undefined;
  }
  const time = Date.parse(input);
  return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : undefined;
}

function breadcrumbJsonLd(crumbs: LinkItem[]): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.label,
      item: canonicalUrl(crumb.path),
    })),
  };
}

function faqJsonLd(faqs: Array<{ question: string; answer: string }>): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}

const ORGANIZATION_JSON_LD = {
  '@type': 'Organization',
  '@id': `${SITE_ORIGIN}/#organization`,
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
  logo: `${SITE_ORIGIN}/logo.svg`,
  sameAs: ['https://twitter.com/kreathief'],
};

const WEBSITE_JSON_LD = {
  '@type': 'WebSite',
  '@id': `${SITE_ORIGIN}/#website`,
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
  publisher: { '@id': `${SITE_ORIGIN}/#organization` },
};

const HOME_FAQS = [
  {
    question: 'Is Kreathief really free to use?',
    answer:
      'Yes. The free Starter plan includes 50 AI credits every month, unlimited canvas projects, core vector and typography tools, and full PNG, JPG, SVG, PSD and CMYK PDF exports with no credit card required.',
  },
  {
    question: 'Can I use Kreathief for commercial projects?',
    answer:
      'Yes. All designs, exports and AI-generated assets created in Kreathief belong to you with full commercial rights for client work, products and marketing.',
  },
  {
    question: 'What export formats do you support?',
    answer:
      'Kreathief exports transparent PNG, JPG, WebP, SVG, layered PSD and 300 DPI CMYK print-ready PDFs with bleed and crop marks across all plans with zero watermarks.',
  },
];

export function buildPrerenderRoutes(buildDate = new Date().toISOString().slice(0, 10)): PrerenderRoute[] {
  const routes: PrerenderRoute[] = [];
  const tools = toolLinks();

  for (const page of STATIC_PAGE_SEO) {
    if (page.path === '/api') {
      continue; // /api is reserved for serverless functions on Vercel
    }
    const isHome = page.path === '/';
    const crumbs: LinkItem[] = isHome
      ? []
      : [
          { label: 'Home', path: '/' },
          { label: page.h1, path: page.path },
        ];
    routes.push({
      path: page.path,
      title: page.title,
      description: page.description,
      h1: page.h1,
      intro: page.intro,
      faqs: isHome ? HOME_FAQS : undefined,
      breadcrumbs: crumbs.length > 0 ? crumbs : undefined,
      related:
        page.path === '/blog'
          ? BLOG_POSTS.map((post) => ({ label: post.title, path: `/blog/${post.id}` }))
          : page.path === '/design-styles'
            ? STYLE_SEO_PAGES.map((s) => ({ label: s.name, path: `/design-styles/${s.slug}` }))
            : page.path === '/sizes'
              ? SIZE_SEO_PAGES.map((sz) => ({
                  label: `${sz.name} (${sz.width}x${sz.height})`,
                  path: `/sizes/${sz.slug}`,
                }))
              : page.path === '/compare'
                ? COMPARE_SEO_PAGES.map((c) => ({
                    label: `Kreathief vs ${c.competitorName}`,
                    path: `/compare/${c.slug}`,
                  }))
                : page.path === '/' || page.path === '/tools'
                  ? tools
                  : undefined,
      type: 'website',
      jsonLd: [
        ORGANIZATION_JSON_LD,
        WEBSITE_JSON_LD,
        ...(isHome ? [faqJsonLd(HOME_FAQS)] : [breadcrumbJsonLd(crumbs)]),
      ],
      lastmod: buildDate,
      priority: isHome
        ? 1
        : page.path === '/tools' || page.path === '/design-styles' || page.path === '/sizes'
          ? 0.9
          : page.path === '/blog' || page.path === '/compare'
            ? 0.8
            : 0.4,
    });
  }

  for (const feature of Object.values(FEATURES_DATA)) {
    const routePath = featurePath(feature);
    const isSegment = feature.category === 'segment' || Boolean(feature.segmentAlias);
    const crumbs: LinkItem[] = [
      { label: 'Home', path: '/' },
      { label: isSegment ? 'Solutions' : 'Tools', path: '/tools' },
      { label: feature.title, path: routePath },
    ];
    const related = feature.relatedSlugs
      .map((slug) => FEATURES_DATA[slug])
      .filter((rel): rel is FeaturePageData => Boolean(rel))
      .map((rel) => ({ label: rel.title, path: featurePath(rel) }));
    routes.push({
      path: routePath,
      title: feature.metaTitle,
      description: clampMetaDescription(feature.metaDescription),
      h1: feature.headline,
      intro: [feature.subheadline, ...(feature.overview || [])],
      sections: [
        {
          heading: `Why creators use the ${feature.title}`,
          items: feature.benefits.map((b) => ({ title: b.title, text: b.description })),
        },
        {
          heading: `How to use the ${feature.title}`,
          items: feature.steps.map((s) => ({ title: `${s.step}. ${s.title}`, text: s.description })),
        },
      ],
      faqs: feature.faqs,
      breadcrumbs: crumbs,
      related,
      type: 'article',
      jsonLd: [ORGANIZATION_JSON_LD, WEBSITE_JSON_LD, breadcrumbJsonLd(crumbs), faqJsonLd(feature.faqs)],
      lastmod: buildDate,
      priority: 0.8,
    });
  }

  for (const post of BLOG_POSTS as BlogPost[]) {
    const routePath = `/blog/${post.id}`;
    const crumbs: LinkItem[] = [
      { label: 'Home', path: '/' },
      { label: 'Blog', path: '/blog' },
      { label: post.title, path: routePath },
    ];
    const published = isoDate(post.date);
    const image = post.image ? `${SITE_ORIGIN}${post.image}` : DEFAULT_OG_IMAGE;
    routes.push({
      path: routePath,
      title: post.title,
      description: clampMetaDescription(post.excerpt),
      h1: post.title,
      intro: [post.excerpt],
      bodyHtml: markdownToHtml(post.content, post.title),
      breadcrumbs: crumbs,
      related: BLOG_POSTS.filter((p) => p.id !== post.id && p.category === post.category)
        .slice(0, 4)
        .map((p) => ({ label: p.title, path: `/blog/${p.id}` })),
      type: 'article',
      image,
      jsonLd: [
        ORGANIZATION_JSON_LD,
        WEBSITE_JSON_LD,
        breadcrumbJsonLd(crumbs),
        {
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt,
          image: [image],
          ...(published ? { datePublished: published, dateModified: published } : {}),
          author: { '@type': 'Person', name: post.author, url: canonicalUrl('/about') },
          publisher: { '@id': `${SITE_ORIGIN}/#organization` },
          mainEntityOfPage: canonicalUrl(routePath),
          wordCount: plainText(post.content).split(' ').length,
        },
      ],
      lastmod: published || buildDate,
      priority: 0.7,
    });
  }

  for (const stylePage of STYLE_SEO_PAGES) {
    const routePath = `/design-styles/${stylePage.slug}`;
    const crumbs: LinkItem[] = [
      { label: 'Home', path: '/' },
      { label: 'Design Styles', path: '/design-styles' },
      { label: stylePage.name, path: routePath },
    ];
    routes.push({
      path: routePath,
      title: stylePage.metaTitle,
      description: stylePage.metaDescription,
      h1: stylePage.h1,
      intro: [
        stylePage.description,
        `Palette: ${stylePage.palette.primary}, ${stylePage.palette.accent}, ${stylePage.palette.background}.`,
      ],
      sections: [
        {
          heading: `${stylePage.name} Art Direction & Typography`,
          items: [
            {
              title: 'Recommended Font Pairing',
              text: `${stylePage.typography.headlineFont} display paired with ${stylePage.typography.bodyFont} body and ${stylePage.typography.accentFont} accent metadata.`,
            },
            ...stylePage.recipe.map((step, i) => ({
              title: `Step ${i + 1}`,
              text: step,
            })),
          ],
        },
      ],
      faqs: stylePage.faqs,
      breadcrumbs: crumbs,
      related: stylePage.relatedSlugs
        .map((relSlug) => resolveStyleSeoPage(relSlug))
        .filter((rel): rel is NonNullable<typeof rel> => Boolean(rel))
        .map((rel) => ({ label: rel.name, path: `/design-styles/${rel.slug}` })),
      type: 'article',
      jsonLd: [ORGANIZATION_JSON_LD, WEBSITE_JSON_LD, breadcrumbJsonLd(crumbs), faqJsonLd(stylePage.faqs)],
      lastmod: buildDate,
      priority: 0.7,
    });
  }

  for (const sizePage of SIZE_SEO_PAGES) {
    const routePath = `/sizes/${sizePage.slug}`;
    const crumbs: LinkItem[] = [
      { label: 'Home', path: '/' },
      { label: 'Canvas Sizes', path: '/sizes' },
      { label: sizePage.name, path: routePath },
    ];
    routes.push({
      path: routePath,
      title: sizePage.metaTitle,
      description: sizePage.metaDescription,
      h1: sizePage.h1,
      intro: [sizePage.summary],
      sections: [
        {
          heading: `${sizePage.name} Technical Specifications`,
          items: [
            {
              title: 'Exact Dimensions',
              text: `${sizePage.width} x ${sizePage.height} pixels (${sizePage.aspectRatio} ratio, ${sizePage.dpi} DPI).`,
            },
            { title: 'Safe Zone Guidance', text: sizePage.safeZoneNote },
            { title: 'Bleed & Export Spec', text: sizePage.bleedNote },
          ],
        },
      ],
      faqs: sizePage.faqs,
      breadcrumbs: crumbs,
      related: sizePage.relatedSlugs
        .map((relSlug) => resolveSizeSeoPage(relSlug))
        .filter((rel): rel is NonNullable<typeof rel> => Boolean(rel))
        .map((rel) => ({ label: `${rel.name} (${rel.width}x${rel.height})`, path: `/sizes/${rel.slug}` })),
      type: 'article',
      jsonLd: [ORGANIZATION_JSON_LD, WEBSITE_JSON_LD, breadcrumbJsonLd(crumbs), faqJsonLd(sizePage.faqs)],
      lastmod: buildDate,
      priority: 0.7,
    });
  }

  for (const cmpPage of COMPARE_SEO_PAGES) {
    const routePath = `/compare/${cmpPage.slug}`;
    const crumbs: LinkItem[] = [
      { label: 'Home', path: '/' },
      { label: 'Compare', path: '/compare' },
      { label: `Kreathief vs ${cmpPage.competitorName}`, path: routePath },
    ];
    routes.push({
      path: routePath,
      title: cmpPage.metaTitle,
      description: cmpPage.metaDescription,
      h1: cmpPage.h1,
      intro: [cmpPage.intro, cmpPage.verdictSummary],
      sections: [
        {
          heading: `Kreathief vs ${cmpPage.competitorName}: Key Differences`,
          items: cmpPage.rows.map((r) => ({
            title: r.capability,
            text: `Kreathief: ${r.kreathief}. ${cmpPage.competitorName}: ${r.competitor}.`,
          })),
        },
      ],
      faqs: cmpPage.faqs,
      breadcrumbs: crumbs,
      related: cmpPage.relatedSlugs
        .map((relSlug) => resolveCompareSeoPage(relSlug))
        .filter((rel): rel is NonNullable<typeof rel> => Boolean(rel))
        .map((rel) => ({ label: `Kreathief vs ${rel.competitorName}`, path: `/compare/${rel.slug}` })),
      type: 'article',
      jsonLd: [ORGANIZATION_JSON_LD, WEBSITE_JSON_LD, breadcrumbJsonLd(crumbs), faqJsonLd(cmpPage.faqs)],
      lastmod: buildDate,
      priority: 0.8,
    });
  }

  return routes;
}

// ---------------------------------------------------------------------------
// Shell rendering
// ---------------------------------------------------------------------------

function upsertTag(html: string, pattern: RegExp, tag: string): string {
  if (pattern.test(html)) {
    return html.replace(pattern, tag);
  }
  return html.replace('</head>', `  ${tag}\n</head>`);
}

function metaPattern(attr: 'name' | 'property', key: string): RegExp {
  return new RegExp(`<meta\\s+${attr}="${key.replace(/[.:]/g, '\\$&')}"[\\s\\S]*?\\/?>`);
}

function renderMain(route: PrerenderRoute): string {
  const parts: string[] = ['<main>'];
  if (route.breadcrumbs && route.breadcrumbs.length > 1) {
    parts.push(
      `<nav aria-label="Breadcrumb"><ol>${route.breadcrumbs
        .map((c) => `<li><a href="${escapeHtml(c.path)}">${escapeHtml(c.label)}</a></li>`)
        .join('')}</ol></nav>`
    );
  }
  parts.push(`<h1>${escapeHtml(route.h1)}</h1>`);
  for (const paragraph of route.intro) {
    parts.push(`<p>${escapeHtml(paragraph)}</p>`);
  }
  if (route.bodyHtml) {
    parts.push(`<article>${route.bodyHtml}</article>`);
  }
  for (const section of route.sections || []) {
    if (section.items.length === 0) {
      continue;
    }
    parts.push(`<h2>${escapeHtml(section.heading)}</h2>`);
    for (const item of section.items) {
      parts.push(`<h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p>`);
    }
  }
  if (route.faqs && route.faqs.length > 0) {
    parts.push('<h2>Frequently Asked Questions</h2>');
    for (const faq of route.faqs) {
      parts.push(`<h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p>`);
    }
  }
  if (route.related && route.related.length > 0) {
    const heading = route.path.startsWith('/blog')
      ? 'Related articles'
      : route.path === '/'
        ? 'Creative tools'
        : 'Related';
    parts.push(
      `<h2>${heading}</h2><ul>${route.related
        .map((r) => `<li><a href="${escapeHtml(r.path)}">${escapeHtml(r.label)}</a></li>`)
        .join('')}</ul>`
    );
  }
  parts.push(
    '<nav aria-label="Explore Kreathief"><ul>' +
      [
        { label: 'Home', path: '/' },
        { label: 'All creative tools', path: '/tools' },
        { label: '68 Design styles', path: '/design-styles' },
        { label: 'Canvas and print sizes', path: '/sizes' },
        { label: 'Compare Kreathief', path: '/compare' },
        { label: 'Print design and CMYK PDF export', path: '/tools/cmyk-print-pdf' },
        { label: 'AI brand poster maker', path: '/tools/ai-brand-poster-maker' },
        { label: '3D mockup generator', path: '/tools/mockup-generator' },
        { label: 'Blog', path: '/blog' },
        { label: 'About', path: '/about' },
      ]
        .filter((link) => link.path !== route.path)
        .map((link) => `<li><a href="${link.path}">${escapeHtml(link.label)}</a></li>`)
        .join('') +
      '</ul></nav>'
  );
  parts.push('</main>');
  return parts.join('\n');
}

export function renderRouteHtml(template: string, route: PrerenderRoute): string {
  const url = canonicalUrl(route.path);
  const title = route.title.includes(SITE_NAME) ? route.title : `${route.title} | ${SITE_NAME}`;
  const image = route.image || DEFAULT_OG_IMAGE;
  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = upsertTag(
    html,
    metaPattern('name', 'description'),
    `<meta name="description" content="${escapeHtml(route.description)}" />`
  );
  html = upsertTag(html, metaPattern('name', 'robots'), `<meta name="robots" content="index, follow" />`);
  html = upsertTag(html, /<link\s+rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`);
  html = upsertTag(
    html,
    metaPattern('property', 'og:site_name'),
    `<meta property="og:site_name" content="${SITE_NAME}" />`
  );
  html = upsertTag(html, metaPattern('property', 'og:type'), `<meta property="og:type" content="${route.type}" />`);
  html = upsertTag(html, metaPattern('property', 'og:url'), `<meta property="og:url" content="${url}" />`);
  html = upsertTag(
    html,
    metaPattern('property', 'og:title'),
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = upsertTag(
    html,
    metaPattern('property', 'og:description'),
    `<meta property="og:description" content="${escapeHtml(route.description)}" />`
  );
  html = upsertTag(
    html,
    metaPattern('property', 'og:image'),
    `<meta property="og:image" content="${escapeHtml(image)}" />`
  );
  html = upsertTag(html, metaPattern('name', 'twitter:url'), `<meta name="twitter:url" content="${url}" />`);
  html = upsertTag(
    html,
    metaPattern('name', 'twitter:title'),
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = upsertTag(
    html,
    metaPattern('name', 'twitter:description'),
    `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`
  );
  html = upsertTag(
    html,
    metaPattern('name', 'twitter:image'),
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`
  );

  const jsonLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': route.jsonLd }).replace(/</g, '\\u003c');
  html = upsertTag(
    html,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${jsonLd}</script>`
  );

  if (/<noscript>\s*<main>[\s\S]*?<\/main>\s*<\/noscript>/.test(html)) {
    html = html.replace(
      /<noscript>\s*<main>[\s\S]*?<\/main>\s*<\/noscript>/,
      `<noscript>\n${renderMain(route)}\n</noscript>`
    );
  } else {
    html = html.replace(
      /<div id="root">\s*<main>[\s\S]*?<\/main>\s*<\/div>/,
      `<div id="root">\n${renderMain(route)}\n</div>`
    );
  }

  if (!html.includes('id="root"') || !html.includes('</head>')) {
    throw new Error(
      `[seoPrerenderPlugin] Refusing to emit corrupted HTML for route ${route.path}: missing #root or </head>.`
    );
  }
  return html;
}

export function renderSitemap(routes: PrerenderRoute[]): string {
  const entries = routes
    .map(
      (route) =>
        `  <url>\n    <loc>${canonicalUrl(route.path)}</loc>\n${route.lastmod ? `    <lastmod>${route.lastmod}</lastmod>\n` : ''}    <priority>${route.priority.toFixed(1)}</priority>\n  </url>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export function renderRobotsTxt(): string {
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
}

export function seoPrerenderPlugin(): Plugin {
  let outDir = 'dist';
  let root = process.cwd();
  return {
    name: 'kreathief-seo-prerender',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    // writeBundle (sequential, pre) runs after HTML is emitted and before closeBundle-based
    // plugins such as the PWA service worker generator.
    writeBundle: {
      sequential: true,
      order: 'pre',
      handler() {
        const templatePath = path.join(outDir, 'index.html');
        if (!fs.existsSync(templatePath)) {
          return;
        }
        const template = fs.readFileSync(templatePath, 'utf8');
        const routes = buildPrerenderRoutes();
        for (const route of routes) {
          const html = renderRouteHtml(template, route);
          const target =
            route.path === '/' ? templatePath : path.join(outDir, route.path.replace(/^\//, ''), 'index.html');
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target, html, 'utf8');
        }
        fs.writeFileSync(path.join(outDir, 'sitemap.xml'), renderSitemap(routes), 'utf8');
        fs.writeFileSync(path.join(outDir, 'robots.txt'), renderRobotsTxt(), 'utf8');
        fs.writeFileSync(
          path.join(outDir, 'indexnow-urls.json'),
          JSON.stringify(
            {
              host: new URL(SITE_ORIGIN).host,
              generatedAt: new Date().toISOString(),
              urlList: routes.map((r) => canonicalUrl(r.path)),
            },
            null,
            2
          ),
          'utf8'
        );
        // eslint-disable-next-line no-console
        console.log(
          `[seo-prerender] Wrote ${routes.length} static route shells + sitemap.xml + indexnow-urls.json (${path.relative(root, outDir)})`
        );
      },
    },
  };
}
