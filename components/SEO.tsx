import React from 'react';
import { Helmet } from 'react-helmet-async';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_ORIGIN,
  canonicalUrl,
  findStaticPageSeo,
  isNoindexPath,
} from '../seo/siteSeo';

interface SEOProps {
  title?: string;
  description?: string;
  image?: string;
  /** Absolute canonical URL. Defaults to the current path on the www origin. */
  url?: string;
  type?: string;
  noindex?: boolean;
}

const FALLBACK_TITLE = 'Kreathief | AI Creative Design Software & Print Studio';
const FALLBACK_DESCRIPTION =
  'Design social campaigns, print flyers, 3D mockups and vector brand assets in your browser with an AI design director.';

function currentPath(): string {
  return typeof window !== 'undefined' ? window.location.pathname : '/';
}

export const SEO: React.FC<SEOProps> = ({ title, description, image, url, type = 'website', noindex }) => {
  const path = currentPath();
  const staticPage = findStaticPageSeo(path);
  // Curated static-page metadata wins so runtime tags always match the prerendered HTML.
  const resolvedTitle = staticPage?.title || title || FALLBACK_TITLE;
  const resolvedDescription = staticPage?.description || description || FALLBACK_DESCRIPTION;
  const resolvedUrl = url || canonicalUrl(path);
  const resolvedImage = image || DEFAULT_OG_IMAGE;
  const siteTitle = resolvedTitle.includes(SITE_NAME) ? resolvedTitle : `${resolvedTitle} | ${SITE_NAME}`;
  const robots = noindex || isNoindexPath(path) ? 'noindex, follow' : 'index, follow';

  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_ORIGIN}/#organization`,
        name: SITE_NAME,
        url: `${SITE_ORIGIN}/`,
        logo: `${SITE_ORIGIN}/logo.svg`,
        sameAs: ['https://twitter.com/kreathief'],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_ORIGIN}/#website`,
        name: SITE_NAME,
        url: `${SITE_ORIGIN}/`,
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'WebPage',
        '@id': `${resolvedUrl}#webpage`,
        url: resolvedUrl,
        name: siteTitle,
        description: resolvedDescription,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_ORIGIN}/#software`,
        name: SITE_NAME,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        url: `${SITE_ORIGIN}/`,
        description: FALLBACK_DESCRIPTION,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      },
    ],
  };

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{siteTitle}</title>
      <meta name="description" content={resolvedDescription} />
      <meta name="robots" content={robots} />
      <link rel="canonical" href={resolvedUrl} />

      {/* Open Graph / Facebook */}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={resolvedUrl} />
      <meta property="og:title" content={siteTitle} />
      <meta property="og:description" content={resolvedDescription} />
      <meta property="og:image" content={resolvedImage} />
      <meta
        property="og:image:alt"
        content="Kreathief Studio interface showing live canvas, templates, and design tools"
      />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={resolvedUrl} />
      <meta name="twitter:title" content={siteTitle} />
      <meta name="twitter:description" content={resolvedDescription} />
      <meta name="twitter:image" content={resolvedImage} />

      {/* Structured Data (Schema.org) */}
      <script type="application/ld+json">{JSON.stringify(schemaGraph)}</script>
    </Helmet>
  );
};
