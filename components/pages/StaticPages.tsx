import { ContentPage } from './ContentPage';

export const AboutPage = () => (
  <ContentPage
    eyebrow="About Kreathief"
    title="The Future of AI-Native Graphic Design"
    subtitle="Engineered by Street Heart Technologies to put editable vector architecture, physical 3D mockups, and print-ready CMYK craft in every creator's browser."
    heroBackdrop="/images/hero_slide_1.webp"
  >
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-2">
      {[
        { metric: '68+', label: 'Curated Design Movements' },
        { metric: '300 DPI', label: 'CMYK Print & Multi-Layer PSD' },
        { metric: '100%', label: 'Commercial Ownership Rights' },
      ].map((stat) => (
        <div key={stat.label} className="p-5 rounded-2xl bg-black/40 border border-white/10">
          <div className="text-2xl sm:text-3xl font-black tracking-tight text-white">{stat.metric}</div>
          <div className="text-xs text-zinc-400 mt-1">{stat.label}</div>
        </div>
      ))}
    </div>

    <div className="space-y-6 text-base sm:text-lg text-zinc-300 leading-relaxed">
      <p>
        Founded by the engineering team at <strong className="text-white">Street Heart Technologies</strong>, Kreathief
        was born from a singular, uncompromising vision: to eliminate the friction between creative direction and
        production-ready design deliverables. Too many teams waste hours rebuilding flattened AI images from scratch
        just to fix a headline, resize a flyer, or export CMYK print PDFs.
      </p>

      <p>
        By deeply embedding multi-model <strong className="text-white">Generative AI synthesis</strong> directly inside
        a high-performance vector, typography, and 3D mockup canvas, Kreathief brings autonomous generation and manual
        art direction onto the exact same layer stack.
      </p>

      <div className="p-6 sm:p-8 rounded-2xl bg-black/40 border border-white/10 space-y-4">
        <h2 className="text-xl font-black tracking-tight text-white">
          Precision Vector Architecture &amp; Open Standards
        </h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          Creative professionals require deterministic control over every deliverable. Layouts generated in Kreathief
          decompose into editable Bezier paths, live Google Fonts typography layers, and non-destructive blend modes.
          Whether you are exporting clean SVG code for production web interfaces, multi-layer Photoshop (.PSD) files, or
          CMYK-ready PDF/X documents for press, your assets remain portable and standards-compliant.
        </p>
      </div>

      <p className="text-zinc-400">
        Today, independent art directors, brand studios, and product teams use Kreathief to compress multi-day concept
        and production cycles into minutes — without sacrificing typographic or structural rigor.
      </p>
    </div>
  </ContentPage>
);

export const PrivacyPage = () => (
  <ContentPage
    eyebrow="Legal & Trust"
    title="Privacy Policy"
    subtitle="Effective Date: December 1, 2026 — Street Heart Technologies (operating Kreathief)."
    heroBackdrop="/images/hero_slide_3.webp"
  >
    <div className="space-y-8 text-zinc-300">
      <section className="p-6 rounded-2xl bg-black/40 border border-white/10 space-y-3">
        <h2 className="text-xl font-black tracking-tight text-white">1. Zero-Training &amp; Intellectual Property</h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          At Kreathief, your designs, prompts, uploaded brand assets, and exports belong exclusively to you. We employ a
          strict <strong className="text-white">Zero-Training Policy</strong>: we do not use your private projects,
          brand kits, or creative assets to train or fine-tune foundational AI models.
        </p>
      </section>

      <section className="p-6 rounded-2xl bg-black/40 border border-white/10 space-y-3">
        <h2 className="text-xl font-black tracking-tight text-white">2. Data We Collect &amp; Sub-Processors</h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          We collect account information (name, email, OAuth profile), project data you choose to save, and minimal
          product diagnostics needed to keep the studio reliable. To operate Kreathief, we rely on vetted infrastructure
          and sub-processors: <strong className="text-white">Supabase</strong> (PostgreSQL database, authentication, and
          file storage), <strong className="text-white">Vercel</strong> (global application hosting),{' '}
          <strong className="text-white">Stripe</strong> and <strong className="text-white">Paystack</strong>{' '}
          (PCI-compliant payment processing; we never store card numbers), and AI inference providers (
          <strong className="text-white">OpenRouter</strong>, <strong className="text-white">Google Gemini</strong>, and{' '}
          <strong className="text-white">Fal.ai</strong>) strictly to fulfill your generation requests.
        </p>
      </section>

      <section className="p-6 rounded-2xl bg-black/40 border border-white/10 space-y-3">
        <h2 className="text-xl font-black tracking-tight text-white">
          3. Security, Retention &amp; Your Privacy Rights
        </h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          All data is encrypted in transit via TLS 1.3 and encrypted at rest via AES-256 on managed cloud
          infrastructure. Under GDPR, NDPR, and CCPA, you have the right to access, export, correct, or permanently
          delete your account and stored projects at any time by contacting{' '}
          <a href="mailto:support@kreathief.com" className="text-white underline underline-offset-4">
            support@kreathief.com
          </a>
          . Account deletion requests are completed within 7 business days.
        </p>
      </section>
    </div>
  </ContentPage>
);

export const TermsPage = () => (
  <ContentPage
    eyebrow="Legal & Licensing"
    title="Terms of Service & Licensing"
    subtitle="Effective Date: December 1, 2026 — Street Heart Technologies (operating Kreathief)."
    heroBackdrop="/images/hero_slide_3.webp"
  >
    <p className="text-sm sm:text-base text-zinc-300">
      By creating an account or using Kreathief (operated by Street Heart Technologies), you agree to these Terms of
      Service.
    </p>

    <div className="space-y-6">
      <section className="p-6 rounded-2xl bg-black/40 border border-white/10 space-y-3">
        <h2 className="text-xl font-black tracking-tight text-white">1. Unrestricted Commercial Ownership</h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          <strong className="text-white">
            All visual assets, SVG vectors, typography combinations, and PNG/PDF/PSD exports generated natively by you
            using Kreathief become your immediate property.
          </strong>{' '}
          You may use them for commercial client campaigns, merchandise, print, or software products with zero royalties
          and zero attribution requirements.
        </p>
      </section>

      <section className="p-6 rounded-2xl bg-black/40 border border-white/10 space-y-3">
        <h2 className="text-xl font-black tracking-tight text-white">
          2. Subscriptions, Auto-Renewal &amp; Cancellation
        </h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          Paid plans (Studio Pro Monthly or Annual) renew automatically at the end of each billing cycle unless canceled
          prior to the renewal date. You may cancel anytime from{' '}
          <strong className="text-white">Profile &gt; Manage Billing</strong> (Stripe Billing Portal) or by emailing{' '}
          <a href="mailto:support@kreathief.com" className="text-white underline underline-offset-4">
            support@kreathief.com
          </a>
          . Cancellations take effect at the end of the current paid period, and your projects remain accessible on the
          free Starter plan.
        </p>
      </section>

      <section className="p-6 rounded-2xl bg-black/40 border border-white/10 space-y-3">
        <h2 className="text-xl font-black tracking-tight text-white">3. AI Credits &amp; Refund Policy</h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          Free Starter accounts receive 50 monthly AI credits that reset each calendar month. Studio Pro accounts
          receive 500 monthly AI credits (or 6,000 upfront on Annual). One-time Credit Packs (+1,000 credits) do not
          expire while your account remains active. If you are unsatisfied with a new subscription or experienced a
          billing error, request a full refund within <strong className="text-white">14 days</strong> of purchase by
          emailing{' '}
          <a href="mailto:support@kreathief.com" className="text-white underline underline-offset-4">
            support@kreathief.com
          </a>{' '}
          (provided less than 20% of the plan&apos;s AI credits have been consumed).
        </p>
      </section>

      <section className="p-6 rounded-2xl bg-black/40 border border-white/10 space-y-3">
        <h2 className="text-xl font-black tracking-tight text-white">
          4. Acceptable Use &amp; Limitation of Liability
        </h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          Automated scraping, credential sharing, bypassing credit/rate limits, or generating unlawful content may
          result in account suspension. Kreathief is provided &quot;as is&quot;; to the maximum extent permitted by law,
          Street Heart Technologies&apos; aggregate liability is limited to the fees paid by you in the 12 months
          preceding a claim.
        </p>
      </section>
    </div>
  </ContentPage>
);

export const SecurityPage = () => (
  <ContentPage
    eyebrow="Security & Infrastructure"
    title="Security Architecture"
    subtitle="Enterprise-grade tenant isolation, signed billing webhooks, and strict zero-training data handling across every layer."
    heroBackdrop="/images/hero_ai_cinematic.webp"
  >
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {[
        {
          tag: '01 · EDGE RUNTIME',
          title: 'Edge Serverless Infrastructure',
          body: 'Kreathief runs on globally distributed Vercel edge infrastructure with strict Content Security Policy (CSP) headers and authenticated server-side proxies for every AI and payment API key.',
        },
        {
          tag: '02 · DATABASE ISOLATION',
          title: 'Row-Level Data Isolation',
          body: 'Every project, brand kit, and subscription record in PostgreSQL is protected by Supabase Row-Level Security (RLS) policies scoped strictly to your authenticated user identity.',
        },
        {
          tag: '03 · PAYMENTS',
          title: 'PCI-Compliant Billing',
          body: 'Card details and bank transfers are handled directly by Stripe and Paystack via hosted checkout and signed webhook verification. Payment credentials never touch Kreathief servers.',
        },
        {
          tag: '04 · CRYPTOGRAPHY',
          title: 'Encryption in Transit & At Rest',
          body: 'All network traffic uses TLS 1.3 and stored database and asset records are encrypted at rest with AES-256.',
        },
      ].map((card) => (
        <div
          key={card.title}
          className="p-7 rounded-2xl bg-black/45 border border-white/10 hover:border-white/25 transition-colors space-y-3"
        >
          <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-zinc-500">{card.tag}</span>
          <h2 className="text-xl font-black tracking-tight text-white">{card.title}</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">{card.body}</p>
        </div>
      ))}
    </div>
  </ContentPage>
);

export const ContactPage = () => (
  <ContentPage
    eyebrow="Contact Street Heart Technologies"
    title="Get in Touch with Kreathief"
    subtitle="Whether you are planning an enterprise rollout, need technical support, or want to explore custom API integrations, our core engineering team is ready."
    heroBackdrop="/images/hero_slide_6.webp"
  >
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        {
          tag: 'SUPPORT',
          title: 'Technical Support & General Inquiries',
          desc: 'Need help with SVG/PSD exports, CMYK print proofs, or workspace syncing? Reach our engineering team directly.',
          email: 'support@kreathief.com',
        },
        {
          tag: 'ENTERPRISE',
          title: 'Enterprise API & Custom Models',
          desc: 'Integrate Kreathief generative layouts, brand guardrails, and mockup pipelines directly into your product or CMS.',
          email: 'enterprise@streetheart.tech',
        },
        {
          tag: 'PARTNERSHIPS',
          title: 'Press & Partnerships',
          desc: 'For media inquiries, agency partnerships, brand kit requests, and co-marketing opportunities.',
          email: 'ceo@streetheart.tech',
        },
      ].map((channel) => (
        <div
          key={channel.email}
          className="p-6 rounded-2xl bg-black/45 border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between gap-5"
        >
          <div className="space-y-3">
            <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-zinc-400">
              {channel.tag}
            </span>
            <h2 className="text-lg font-black tracking-tight text-white">{channel.title}</h2>
            <p className="text-sm text-zinc-400 leading-relaxed">{channel.desc}</p>
          </div>
          <a
            href={`mailto:${channel.email}`}
            className="text-sm font-bold text-white underline underline-offset-4 hover:text-zinc-300 transition-colors break-all"
          >
            {channel.email}
          </a>
        </div>
      ))}
    </div>
  </ContentPage>
);

export const HelpCenterPage = () => (
  <ContentPage
    eyebrow="Documentation & Guides"
    title="AI Design Help Center"
    subtitle="Master prompt-driven layout engineering, 300 DPI print proofing, multi-zone apparel mockups, and real-time studio workflows."
    heroBackdrop="/images/hero_slide_1.webp"
  >
    <div className="space-y-6">
      <section className="p-7 rounded-2xl bg-black/45 border border-white/10 space-y-4">
        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-zinc-400">
          GUIDE 01 · PROMPT ARCHITECTURE
        </span>
        <h2 className="text-2xl font-black tracking-tight text-white">Generating Editable Vectors &amp; Layouts</h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          Prompt engineering for graphic design works best with explicit structure. Follow this formula for clean
          separation and editable hierarchy:{' '}
          <code className="bg-white/10 border border-white/15 px-2.5 py-1 rounded-md text-white font-mono text-xs">
            [Subject] + [Art Style] + [Color Palette] + [Background]
          </code>
          .
        </p>
        <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-zinc-300 font-mono">
          &quot;Minimalist geometric futuristic city skyline, Swiss modernist editorial poster, bone white and vermilion
          accent, clean obsidian background, flat vector.&quot;
        </div>
      </section>

      <section className="p-7 rounded-2xl bg-black/45 border border-white/10 space-y-3">
        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-zinc-400">
          GUIDE 02 · PRODUCTION EXPORTS
        </span>
        <h2 className="text-2xl font-black tracking-tight text-white">Exporting High-Resolution &amp; Print Assets</h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          Kreathief exports infinite-resolution SVGs, multi-layer PSDs, 8-file Shopify mockup ZIP packs, and 300 DPI
          CMYK PDF/X-4 press proofs with crop and bleed marks. Press <strong className="text-white">Cmd/Ctrl+E</strong>{' '}
          inside the studio to configure exact ICC profiles and output dimensions.
        </p>
      </section>

      <section className="p-7 rounded-2xl bg-black/45 border border-white/10 space-y-3">
        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-zinc-400">
          GUIDE 03 · COLLABORATION
        </span>
        <h2 className="text-2xl font-black tracking-tight text-white">Real-Time Team Collaboration</h2>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          Click <strong className="text-white">Share</strong> in the studio top bar to invite teammates with live
          cursors and synced comments. Every artboard revision is preserved in your version timeline so teams can
          iterate without losing approved layouts.
        </p>
      </section>
    </div>
  </ContentPage>
);

export const ChangelogPage = () => (
  <ContentPage
    eyebrow="Release Notes"
    title="Product Changelog"
    subtitle="New studio capabilities, physical mockup upgrades, model integrations, and canvas performance shipped continuously."
    heroBackdrop="/images/hero_ai_cinematic.webp"
  >
    <div className="space-y-6">
      {[
        {
          version: 'v2.3.0',
          date: 'Latest Release',
          active: true,
          title: 'Multi-Zone Apparel Mockups, Fabric Physics & 8-File Shopify Packs',
          items: [
            {
              lead: 'Multi-Zone Garment Prints:',
              body: 'Place independent front/chest, sleeve, back, or neck prints with per-zone Puff Ink, Embroidery, Foil, and Screen Print finishes.',
            },
            {
              lead: 'Fabric Wash & GSM Surface Physics:',
              body: 'One-click Heavy 450GSM Cotton Grain, Acid Wash, and Heather Fleece shaders calibrated to real streetwear blanks.',
            },
            {
              lead: '1-Click Shopify Multi-Variant ZIP Pack:',
              body: 'Export 1:1 Shopify Main, 4:5 IG Feed, 9:16 Story, Transparent PNG, and 4 Colorways in one organized ZIP.',
            },
          ],
        },
        {
          version: 'v2.2.0',
          date: 'Q3 2026',
          active: false,
          title: 'Multi-Model Node Graph & Brand Conditioning',
          items: [
            {
              lead: 'Node Workspace 2.0:',
              body: 'Chain prompt, style transfer, upscaling, and background removal nodes and send rendered outputs directly to new artboards.',
            },
            {
              lead: 'Brand Kit Conditioning:',
              body: 'Automatically lock generative outputs to your saved brand palettes and headline/body font pairings.',
            },
            {
              lead: 'Visual Reference Remixing:',
              body: 'Attach reference imagery in the Design Agent panel to reverse-engineer composition and lighting into editable layers.',
            },
          ],
        },
        {
          version: 'v2.1.0',
          date: 'Q2 2026',
          active: false,
          title: 'Multi-Layer PSD Support & Print Proofing',
          items: [
            {
              lead: 'Native PSD Import & Export:',
              body: 'Drag-and-drop Photoshop files onto the canvas with full layer hierarchy preservation and export multi-layer PSDs.',
            },
            {
              lead: 'Print & CMYK Export Pipeline:',
              body: 'Added PDF/X-4 export with customizable bleed marks, crop marks, and 300 DPI ICC soft-proofing.',
            },
            {
              lead: 'WCAG Contrast Linter:',
              body: 'Real-time accessibility auditing across text layers with one-click contrast remediation.',
            },
          ],
        },
      ].map((release) => (
        <article
          key={release.version}
          className={`p-7 rounded-2xl border transition-colors ${
            release.active
              ? 'bg-gradient-to-b from-[#161622] to-[#0d0d15] border-white/25'
              : 'bg-black/40 border-white/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <span
                className={`px-3 py-1 rounded-full text-xs font-mono font-black ${
                  release.active ? 'bg-white text-black' : 'bg-white/10 text-zinc-200 border border-white/15'
                }`}
              >
                {release.version}
              </span>
              <h2 className="text-lg sm:text-xl font-black tracking-tight text-white">{release.title}</h2>
            </div>
            <time className="font-mono text-xs uppercase tracking-widest text-zinc-400">{release.date}</time>
          </div>
          <ul className="space-y-2.5 text-sm text-zinc-400 list-disc pl-5">
            {release.items.map((item) => (
              <li key={item.lead}>
                <strong className="text-zinc-100">{item.lead}</strong> {item.body}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  </ContentPage>
);

export const APIPage = () => (
  <ContentPage
    eyebrow="Developers & Enterprise"
    title="Kreathief Generative REST API"
    subtitle="Programmatic, headless control over vector generation, brand-conditioned poster layouts, and mockup rendering."
    heroBackdrop="/images/hero_ai_cinematic.webp"
  >
    <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
          Live Now · MCP 2025-03-26
        </span>
        <h2 className="text-base font-bold text-white">Connect Claude, ChatGPT &amp; AI Agents via Kreathief MCP</h2>
        <p className="text-xs text-zinc-400">
          26 remote Streamable HTTP tools ready today at <code className="text-zinc-200">/api/mcp</code> with zero
          waitlist.
        </p>
      </div>
      <a
        href="/mcp"
        className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors shrink-0 text-center"
      >
        Open MCP Setup
      </a>
    </div>

    <p className="text-sm sm:text-base text-zinc-300">
      The Kreathief REST API is currently in <strong className="text-white">Private Developer Preview</strong> for
      enterprise partners building automated campaign, brand-token, and SVG pipelines. Request early access via{' '}
      <a href="mailto:enterprise@streetheart.tech" className="text-white underline underline-offset-4">
        enterprise@streetheart.tech
      </a>
      .
    </p>

    <div className="bg-[#09090f] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
      <div className="bg-white/[0.04] border-b border-white/10 px-6 py-3.5 flex items-center justify-between gap-3">
        <span className="font-mono text-xs text-white uppercase tracking-widest">POST /v1/generations/vector</span>
        <span className="bg-white/10 border border-white/15 text-zinc-200 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
          Developer Preview
        </span>
      </div>
      <div className="p-6 font-mono text-xs sm:text-sm overflow-x-auto text-zinc-300 space-y-1">
        <p className="text-zinc-500 mb-3"># Generate an editable vector asset via cURL</p>
        <p className="text-white">curl -X POST https://api.kreathief.com/v1/generations/vector \</p>
        <p className="pl-4 text-zinc-300">-H &quot;Authorization: Bearer kt_live_secret_key&quot; \</p>
        <p className="pl-4 text-zinc-300">-H &quot;Content-Type: application/json&quot; \</p>
        <p className="pl-4 text-zinc-300">-d &apos;{'{'}</p>
        <p className="pl-8 text-emerald-300">
          &quot;prompt&quot;: &quot;minimalist geometric chart, editorial Swiss grid&quot;,
        </p>
        <p className="pl-8 text-emerald-300">&quot;style_preset&quot;: &quot;corporate_dashboard&quot;,</p>
        <p className="pl-8 text-emerald-300">&quot;format&quot;: &quot;svg&quot;,</p>
        <p className="pl-8 text-emerald-300">&quot;background&quot;: &quot;transparent&quot;</p>
        <p className="pl-4 text-zinc-300">{'}'}&apos;</p>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="p-6 rounded-2xl bg-black/45 border border-white/10 space-y-2.5">
        <h2 className="text-lg font-black tracking-tight text-white">Rate Limits &amp; Pagination</h2>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Enterprise API keys support sustained concurrency up to 500 requests per minute with burst capability up to
          1,000 RPM. Standard JSON offset/limit pagination is supported on all{' '}
          <code className="text-zinc-200 font-mono text-xs">GET /v1/assets</code> and{' '}
          <code className="text-zinc-200 font-mono text-xs">GET /v1/projects</code> endpoints.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-gradient-to-b from-[#161622] to-[#0d0d15] border border-white/15 space-y-2.5">
        <h2 className="text-lg font-black tracking-tight text-white">Dedicated Enterprise Throughput</h2>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Need higher throughput, webhook callbacks, or dedicated GPU reservation nodes? Contact{' '}
          <a href="mailto:enterprise@streetheart.tech" className="text-white underline underline-offset-4">
            enterprise@streetheart.tech
          </a>{' '}
          to configure your team SLA.
        </p>
      </div>
    </div>
  </ContentPage>
);
