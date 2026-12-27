import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BLOG_POSTS } from '../../data/blogPosts';
import { Icons } from '../../constants';
import { SEO } from '../SEO';
import {
  MarketingShell,
  MarketingStudioProofStrip,
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
} from '../layout/MarketingShell';

export const BlogList: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [featuredPost, ...archivePosts] = BLOG_POSTS;

  return (
    <MarketingShell
      activeSection="blog"
      ctaLabel="Launch Studio"
      heroBackdrop="/images/hero_slide_3.webp"
      finalCtaTitle="Turn craft notes"
      finalCtaAccent="into shipped work."
      finalCtaSubtitle="Put these typography, print proofing, and AI layout workflows to work inside Kreathief Studio free."
      finalCtaLabel="Open Studio Free"
    >
      <SEO
        title="Kreathief Blog: Design Trends, AI Workflows & Print Tutorials"
        description="Practical guides on graphic design trends, AI image workflows, typography, brand kits, print production and CMYK proofing from the Kreathief team."
        url="https://www.kreathief.com/blog"
        type="website"
      />

      <main className="max-w-7xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-28 space-y-14">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-200 mb-5">
            Editorial &amp; Engineering Journal
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300 mb-5">
            Creative Insights
          </h1>
          <p className="text-base sm:text-lg text-zinc-300 leading-relaxed">
            Practical tutorials, print production deep dives, and AI workflow essays from the Kreathief team.
          </p>
          <MarketingStudioProofStrip className="justify-start mt-7" />
        </div>

        {/* Featured Editorial Hero Post */}
        {featuredPost && (
          <Link
            to={`/blog/${featuredPost.id}`}
            className="group grid grid-cols-1 lg:grid-cols-12 rounded-[28px] overflow-hidden border border-white/15 hover:border-white/30 bg-[#0e0e16]/95 backdrop-blur-xl shadow-[0_32px_90px_rgba(0,0,0,0.65)] transition-all"
          >
            <div className="lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[360px] overflow-hidden relative bg-[#09090d]">
              <img
                src={featuredPost.image}
                alt={featuredPost.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute top-5 left-5 flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-white text-black text-[10px] font-black uppercase tracking-widest">
                  Featured
                </span>
                <span className="px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-widest text-white">
                  {featuredPost.category}
                </span>
              </div>
            </div>
            <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between gap-6">
              <div>
                <div className="text-[11px] font-mono text-zinc-400 uppercase tracking-widest mb-3.5">
                  {featuredPost.date} · {featuredPost.readTime}
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-[1.1] mb-4 group-hover:text-zinc-200 transition-colors">
                  {featuredPost.title}
                </h2>
                <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">{featuredPost.excerpt}</p>
              </div>
              <div className="flex items-center justify-between pt-6 border-t border-white/10">
                <span className="text-xs font-semibold text-zinc-400">By {featuredPost.author}</span>
                <span className={`${MARKETING_PRIMARY_CTA_CLASS} py-2.5 px-5 min-h-[38px] text-[11px]`}>
                  <span>Read Article</span>
                  <Icons.ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </Link>
        )}

        {/* Archive Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {archivePosts.map((post) => (
            <Link
              key={post.id}
              to={`/blog/${post.id}`}
              className={`${MARKETING_CARD_CLASS} group relative flex flex-col overflow-hidden hover:-translate-y-1`}
            >
              <div className="aspect-video overflow-hidden relative bg-[#09090d]">
                <img
                  src={post.image}
                  alt={post.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-widest text-white">
                  {post.category}
                </div>
              </div>
              <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-[11px] font-mono text-zinc-400 uppercase tracking-widest mb-3">
                    {post.date} · {post.readTime}
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight text-white mb-3 group-hover:text-zinc-200 transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-zinc-400 text-sm line-clamp-2 leading-relaxed mb-6">{post.excerpt}</p>
                </div>
                <div className="flex items-center justify-between pt-5 border-t border-white/10">
                  <div className="text-xs font-semibold text-zinc-400">By {post.author}</div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <span>Read Post</span>
                    <Icons.ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </MarketingShell>
  );
};
