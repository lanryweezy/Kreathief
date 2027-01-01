import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { BLOG_POSTS } from '../../data/blogPosts';
import { Icons } from '../../constants';

export const BlogPreview: React.FC = () => {
  const recentPosts = BLOG_POSTS.slice(0, 3);

  return (
    <section id="blog" className="py-32 border-y border-white/5">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row items-end justify-between mb-16 gap-8">
          <div className="max-w-xl">
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-4xl md:text-5xl font-bold mb-6 tracking-tight text-white"
            >
              Creative <span className="text-purple-400">Insights.</span>
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-lg text-neutral-400 font-medium"
            >
              Master the art of modern design with our latest tutorials and industry analysis.
            </motion.p>
          </div>
          <Link
            to="/blog"
            className="px-8 py-4 bg-white/5 border border-white/10 rounded-full text-xs font-bold transition-all flex items-center gap-2 group text-white hover:bg-white/10"
          >
            Visit Full Blog
            <Icons.ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {recentPosts.map((post, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="group relative bg-surface-dark-0 rounded-[32px] overflow-hidden border border-white/5 transition-all duration-700 hover:-translate-y-2 hover:border-white/20"
            >
              <div className="aspect-[16/10] overflow-hidden relative">
                <img
                  src={post.image}
                  alt={post.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-110 transition-all duration-700"
                />
                <div className="absolute top-4 left-4 px-4 py-1.5 bg-black text-white rounded-full text-[10px] font-black uppercase tracking-widest">
                  {post.category}
                </div>
              </div>
              <div className="p-10">
                <div className="text-[10px] font-bold text-neutral-400 mb-4 uppercase tracking-[0.2em]">
                  {post.date} • {post.readTime}
                </div>
                <h3 className="text-xl font-bold mb-6 leading-tight group-hover:text-purple-400 transition-colors tracking-tight text-white">
                  {post.title}
                </h3>
                <Link
                  to={`/blog/${post.id}`}
                  className="inline-flex items-center gap-2 text-[10px] font-bold text-neutral-300 hover:text-white transition-colors uppercase tracking-[0.3em]"
                >
                  Read Post <Icons.ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const Footer: React.FC = () => {
  const creativeTools: Array<{ label: string; href: string; badge?: string; highlight?: boolean }> = [
    { label: 'Magic Object Eraser', href: '/tools/magic-eraser', badge: 'Hot' },
    { label: 'AI Background Remover', href: '/tools/background-remover' },
    { label: 'Image to SVG Vectorizer', href: '/tools/vectorizer', badge: 'New' },
    { label: 'AI Image Upscaler', href: '/tools/image-upscaler' },
    { label: 'Outpaint & Canvas Expand', href: '/tools/ai-expand-image' },
    { label: 'AI Background Changer', href: '/tools/change-background' },
    { label: 'Canvas to Video Motion', href: '/tools/image-to-video' },
    { label: 'All 40+ Free AI Tools ->', href: '/tools', highlight: true },
  ];

  const designStudio = [
    { label: 'Print Design & CMYK PDFs', href: '/tools/cmyk-print-pdf' },
    { label: '3D Mockup Generator', href: '/tools/mockup-generator' },
    { label: 'Smart Format Auto-Resize', href: '/tools/smart-resize' },
    { label: '60+ Aesthetic Movements', href: '/tools/design-styles' },
    { label: 'AI Brand Poster Maker', href: '/tools/ai-brand-poster-maker' },
    { label: 'Online PSD Editor', href: '/tools/psd-editor-online' },
    { label: 'Image to Editable Layers', href: '/tools/explode-image-to-layers' },
    { label: 'AI Product Staging', href: '/tools/product-staging' },
  ];

  const useCases = [
    { label: 'For Streetwear & Apparel Labels', href: '/for/streetwear-brands' },
    { label: 'For Creative Studios & Agencies', href: '/for/creative-studios' },
    { label: 'For E-Commerce & DTC Teams', href: '/for/ecommerce-dtc' },
    { label: 'Social Posts & TikTok 9:16', href: '/tools/smart-resize' },
    { label: 'Transparent PNG Cutouts', href: '/tools/background-remover' },
    { label: 'Vector Logos & Clean SVGs', href: '/tools/vectorizer' },
    { label: 'Photo Blemish Removal', href: '/tools/magic-eraser' },
    { label: 'Historic Design Movement Posters', href: '/tools/design-styles' },
  ];

  const resources = [
    { label: 'Templates', href: '/dashboard' },
    { label: 'Blog', href: '/blog' },
    { label: 'Design Styles (68)', href: '/design-styles' },
    { label: 'Canvas & Print Sizes', href: '/sizes' },
    { label: 'Kreathief vs Canva', href: '/compare/kreathief-vs-canva' },
    { label: 'CorelDRAW Alternative (Online & Mac)', href: '/tools/coreldraw-alternative' },
    { label: 'For Print Shops & Branding Houses', href: '/for/print-shops' },
    { label: 'Design Arena (Blind Elo)', href: '/arena' },
    { label: 'Kreathief MCP (Claude & ChatGPT)', href: '/mcp' },
    { label: 'Opus 5.6 vs GPT-6.3 Benchmarks', href: '/benchmarks' },
    { label: 'Node', href: '/node' },
    { label: 'Help Center', href: '/help' },
    { label: 'Changelog', href: '/changelog' },
    { label: 'Tools', href: '/tools' },
  ];

  const company = [
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
    { label: 'Privacy', href: '/privacy' },
    { label: 'Terms', href: '/terms' },
    { label: 'Security', href: '/security' },
  ];

  return (
    <footer className="pt-24 pb-12 bg-surface-dark-0 border-t border-white/5 text-gray-400">
      <div className="max-w-7xl mx-auto px-6">
        {/* Top Brand & Status Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-16 mb-16 border-b border-white/5 gap-8">
          <div className="max-w-md">
            <Link to="/" className="flex items-center gap-3 mb-4 group inline-flex">
              <div className="w-10 h-10 aspect-square rounded-xl bg-[#09090b] border border-white/10 flex items-center justify-center shadow-lg group-hover:border-white/25 transition-colors overflow-hidden">
                <img src="/logo.svg" alt="Kreathief" className="w-7 h-7 object-contain" />
              </div>
              <span className="font-display font-bold text-xl tracking-tight text-white">Kreathief</span>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed">
              The browser-first creative studio combining multi-agent generative intelligence with precision vector
              craftsmanship.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {import.meta.env.VITE_NVIDIA_INCEPTION_APPROVED === 'true' && (
              <a
                href="https://www.nvidia.com/en-us/startups/"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="nvidia-inception-badge"
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-xs font-mono font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>NVIDIA Inception Member</span>
              </a>
            )}
            <Link
              to="/changelog"
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-dark-2 border border-white/10 text-xs text-zinc-300 hover:text-white hover:border-white/20 transition-colors"
            >
              <span>Release Notes &amp; Changelog</span>
            </Link>

            <div className="flex items-center gap-2 ml-auto lg:ml-4">
              {[
                { Icon: Icons.Twitter, label: 'Twitter / X', href: 'https://twitter.com/kreathief' },
                {
                  Icon: Icons.Linkedin,
                  label: 'LinkedIn',
                  href: 'https://ng.linkedin.com/in/sulaiman-olanrewaju-adebayo-b7b29612a',
                },
                { Icon: Icons.Instagram, label: 'Instagram', href: 'https://instagram.com/kreathief' },
                { Icon: Icons.Facebook, label: 'Facebook', href: 'https://facebook.com/kreathief' },
              ].map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-lg border border-white/5 flex items-center justify-center hover:bg-white/10 hover:border-white/20 transition-all text-gray-400 hover:text-white"
                >
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* 5-Column Navigation Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 lg:gap-10 mb-20 text-sm">
          {/* Column 1: AI Creative Tools */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-[0.2em] mb-6">AI Creative Tools</h3>
            <ul className="space-y-3">
              {creativeTools.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.href}
                    className={`transition-colors ${
                      item.highlight ? 'text-white font-bold hover:text-zinc-300' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Design Studio */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-[0.2em] mb-6">Design Studio</h3>
            <ul className="space-y-3">
              {designStudio.map((item) => (
                <li key={item.label}>
                  <Link to={item.href} className="text-gray-400 hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Use Cases */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-[0.2em] mb-6">Use Cases</h3>
            <ul className="space-y-3">
              {useCases.map((item) => (
                <li key={item.label}>
                  <Link to={item.href} className="text-gray-400 hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Resources */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-[0.2em] mb-6">Resources</h3>
            <ul className="space-y-3">
              {resources.map((item) => (
                <li key={item.label}>
                  <Link to={item.href} className="text-gray-400 hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 5: Company & Legal */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-[0.2em] mb-6">Company & Legal</h3>
            <ul className="space-y-3">
              {company.map((item) => (
                <li key={item.label}>
                  <Link to={item.href} className="text-gray-400 hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Metadata, Live MCP Endpoint & Copyright */}
        <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <div>© {new Date().getFullYear()} Street Heart Technologies (Kreathief). All rights reserved.</div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link
              to="/mcp"
              data-testid="footer-mcp-endpoint"
              className="font-mono text-[11px] text-zinc-300 hover:text-white px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/10 transition-colors"
            >
              Kreathief MCP: https://www.kreathief.com/api/mcp
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link to="/security" className="hover:text-white transition-colors">
              Security
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
