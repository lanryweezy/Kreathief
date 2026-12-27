import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BLOG_POSTS } from '../../data/blogPosts';
import { Icons } from '../../constants';
import { SEO } from '../SEO';
import { clampMetaDescription } from '../../seo/siteSeo';
import { MarketingShell, MARKETING_PRIMARY_CTA_CLASS } from '../layout/MarketingShell';

export const BlogPostView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const post = BLOG_POSTS.find((p) => p.id === id);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (!post) {
    return (
      <MarketingShell activeSection="blog">
        <div className="max-w-3xl mx-auto px-6 py-28 text-center">
          <h1 className="text-4xl font-black tracking-tight mb-4 text-white">Article Not Found</h1>
          <p className="text-zinc-400 mb-8">The requested blog article could not be found in the Kreathief archive.</p>
          <Link to="/blog" className={MARKETING_PRIMARY_CTA_CLASS}>
            Return to Blog
          </Link>
        </div>
      </MarketingShell>
    );
  }

  const shareUrl = `https://www.kreathief.com/blog/${post.id}`;

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1600);
  };

  const formatText = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={index} className="text-white font-bold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return (
          <em key={index} className="text-zinc-200 italic">
            {part.slice(1, -1)}
          </em>
        );
      }
      return part;
    });
  };

  return (
    <MarketingShell
      activeSection="blog"
      ctaLabel="Launch Studio"
      heroBackdrop="/images/hero_slide_3.webp"
      finalCtaTitle="Design at the"
      finalCtaAccent="speed of thought."
      finalCtaSubtitle="Editable AI layouts, precision vector tools, 3D mockups, and 300 DPI CMYK print PDFs in one browser studio."
      finalCtaLabel="Open Kreathief Free"
    >
      <SEO
        title={post.title}
        description={clampMetaDescription(post.excerpt)}
        image={`https://www.kreathief.com${post.image}`}
        url={shareUrl}
        type="article"
      />
      <script type="application/ld+json">
        {JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          image: [`https://www.kreathief.com${post.image}`],
          datePublished: new Date(post.date).toISOString(),
          author: [
            {
              '@type': 'Person',
              name: post.author,
              url: 'https://www.kreathief.com/about',
            },
          ],
        })}
      </script>

      <div className="max-w-7xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32 flex flex-col lg:flex-row gap-12">
        {/* Sticky Left Sidebar (Meta & Share) */}
        <aside className="w-full lg:w-64 flex-shrink-0">
          <div className="lg:sticky lg:top-28 space-y-7">
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 text-zinc-400 hover:text-white transition-colors group text-xs uppercase tracking-widest font-bold"
            >
              <Icons.ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              <span>Back to Blog</span>
            </Link>

            <div className="rounded-2xl border border-white/10 bg-[#0e0e16]/85 p-5 space-y-5">
              <div>
                <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-1">Published</div>
                <div className="text-sm text-white font-semibold">{post.date}</div>
              </div>

              <div>
                <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-1">Read Time</div>
                <div className="flex items-center gap-2 text-sm text-white font-semibold">
                  <Icons.Play className="w-3 h-3 text-zinc-300" />
                  <span>{post.readTime}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10">
                <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-3">Share Article</div>
                <div className="flex items-center gap-2.5">
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Share on X"
                    className="w-9 h-9 rounded-full bg-white/[0.05] border border-white/10 hover:bg-white/15 hover:border-white/25 transition-all flex items-center justify-center text-zinc-300 hover:text-white"
                  >
                    <Icons.Twitter className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    aria-label="Copy Article Link"
                    className="h-9 px-3.5 rounded-full bg-white/[0.05] border border-white/10 hover:bg-white/15 hover:border-white/25 transition-all inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-white"
                  >
                    <Icons.Link className="w-3.5 h-3.5" />
                    <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 max-w-3xl">
          <header className="mb-10">
            <span className="inline-flex items-center px-3.5 py-1 mb-5 rounded-full bg-white/[0.07] text-zinc-200 text-[10px] font-black uppercase tracking-[0.2em] border border-white/15">
              {post.category}
            </span>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[1.02] mb-7 text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
              {post.title}
            </h1>

            <div className="flex items-center gap-4 py-4 border-y border-white/10">
              <div className="w-11 h-11 rounded-full bg-[#09090b] border border-white/20 flex items-center justify-center text-white font-black text-sm">
                {post.author.charAt(0)}
              </div>
              <div>
                <div className="font-bold text-white text-base tracking-tight">{post.author}</div>
                <div className="text-[11px] text-zinc-400 font-semibold tracking-wider uppercase">
                  Kreathief Editorial Team
                </div>
              </div>
            </div>
          </header>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="aspect-[21/9] rounded-[28px] overflow-hidden mb-14 shadow-[0_30px_70px_rgba(0,0,0,0.65)] border border-white/15 bg-[#0e0e16] relative"
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#08080d] via-transparent to-transparent z-10 opacity-50" />
            <img src={post.image} alt={post.title} className="w-full h-full object-cover relative z-0" />
          </motion.div>

          <article className="max-w-none">
            <div className="text-zinc-300 leading-[1.85] text-base sm:text-lg font-medium space-y-6">
              {post.content.split('\n').map((line, i) => {
                const trimmed = line.trim();
                if (!trimmed) {
                  return null;
                }

                if (trimmed.startsWith('# ')) {
                  return (
                    <h2 key={i} className="text-3xl sm:text-4xl font-black text-white mt-14 mb-6 tracking-tight">
                      {formatText(trimmed.replace('# ', ''))}
                    </h2>
                  );
                }
                if (trimmed.startsWith('## ')) {
                  return (
                    <h2 key={i} className="text-2xl sm:text-3xl font-black text-white mt-12 mb-5 tracking-tight">
                      {formatText(trimmed.replace('## ', ''))}
                    </h2>
                  );
                }
                if (trimmed.startsWith('### ')) {
                  return (
                    <h3 key={i} className="text-xl sm:text-2xl font-bold text-white mt-9 mb-3 tracking-tight">
                      {formatText(trimmed.replace('### ', ''))}
                    </h3>
                  );
                }
                if (trimmed.startsWith('- ')) {
                  return (
                    <li key={i} className="ml-6 mb-2.5 list-disc marker:text-zinc-500 pl-1.5">
                      {formatText(trimmed.replace('- ', ''))}
                    </li>
                  );
                }
                if (trimmed.startsWith('![') && trimmed.includes('](')) {
                  const src = trimmed.split('](')[1].split(')')[0];
                  const alt = trimmed.split('![')[1].split(']')[0];
                  return (
                    <figure key={i} className="my-12">
                      <img src={src} alt={alt} className="w-full rounded-[24px] border border-white/15 shadow-2xl" />
                      <figcaption className="text-center text-xs text-zinc-500 mt-3 font-medium">{alt}</figcaption>
                    </figure>
                  );
                }
                return (
                  <p key={i} className="mb-5">
                    {formatText(trimmed)}
                  </p>
                );
              })}
            </div>
          </article>
        </main>
      </div>
    </MarketingShell>
  );
};
