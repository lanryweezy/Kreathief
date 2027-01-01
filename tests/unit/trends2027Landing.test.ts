import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { BLOG_POSTS } from '../../data/blogPosts';

describe('2027 Design Trends Landing Page, SEO Blog Post & Sales Hooks', () => {
  it('verifies every image referenced in Trends2027LandingPage.tsx exists on disk', () => {
    const pageSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/pages/Trends2027LandingPage.tsx'), 'utf-8');
    const matches = Array.from(pageSrc.matchAll(/src:\s*'(\/images\/[^']+)'/g)).map((m) => m[1]);
    expect(matches.length).toBeGreaterThanOrEqual(21);

    const publicDir = path.resolve(process.cwd(), 'public');
    for (const rel of matches) {
      const diskPath = path.join(publicDir, rel.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image asset in Trends2027LandingPage: ${rel}`).toBe(true);
    }
  });

  it('registers the 2027 Trends blog post in BLOG_POSTS covering all 7 trends with a valid hero image', () => {
    const post = BLOG_POSTS.find((p) => p.id === 'top-7-design-trends-2027-beat-ai-slop-dtc-agencies');
    expect(post).toBeDefined();
    expect(post!.slug).toBe('top-7-design-trends-2027-beat-ai-slop-dtc-agencies');

    const publicDir = path.resolve(process.cwd(), 'public');
    const heroDiskPath = path.join(publicDir, post!.image.replace(/^\//, ''));
    expect(fs.existsSync(heroDiskPath)).toBe(true);

    const requiredTopics = [
      'Handmade & Analog Craft',
      'Brand Mascots',
      'Process-Driven Design',
      'Real Physical Textures',
      'Surrealism',
      'Custom & Hand-Cut Typography',
      'Intentionally Imperfect',
    ];
    for (const topic of requiredTopics) {
      expect(post!.content).toContain(topic);
    }
  });

  it('includes both /trends-2027 and the new 2027 Trends blog post in public/sitemap.xml', () => {
    const sitemap = fs.readFileSync(path.resolve(process.cwd(), 'public/sitemap.xml'), 'utf-8');
    expect(sitemap).toContain('https://www.kreathief.com/trends-2027');
    expect(sitemap).toContain('https://www.kreathief.com/blog/top-7-design-trends-2027-beat-ai-slop-dtc-agencies');
  });
});
