import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../SEO';
import { Icons } from '../../constants';
import { MarketingShell, MARKETING_PRIMARY_CTA_CLASS, MARKETING_SECONDARY_CTA_CLASS } from '../layout/MarketingShell';

interface ChapterItem {
  id: string;
  number: string;
  title: string;
  format: string;
  goal: string;
  duration: string;
  summary: string;
  src: string;
  poster: string;
}

const CHAPTERS: ChapterItem[] = [
  {
    id: '00',
    number: 'LAUNCH FILM',
    title: 'Master Launch Film (2027)',
    format: 'Flagship keynote sizzle reel',
    goal: 'Complete platform overview',
    duration: '39s',
    summary:
      'All flagship workflows in one launch film: 1-Click Launch Drop, 12-Angle Ad Batch, 3D Puff-Ink Mockups, 40-Node Pipelines, Motion.md + SFX, automatic slash commands, and 300 DPI CMYK Print.',
    src: '/showcase/videos/00-master-launch-film.mp4',
    poster: '/showcase/thumbs/00.png',
  },
  {
    id: '01',
    number: '01 / 13',
    title: 'The Product',
    format: 'Cinematic product film',
    goal: 'Brand awareness',
    duration: '52s',
    summary:
      'From the landing hero to the dashboard, canvas size picker, live editor, 4-scene campaign, and exported contact sheet.',
    src: '/showcase/videos/01-the-product.mp4',
    poster: '/showcase/thumbs/01.png',
  },
  {
    id: '02',
    number: '02 / 13',
    title: 'The Creation',
    format: 'Creative case study',
    goal: 'Product discovery',
    duration: '68s',
    summary:
      'One real brief ("THE FUTURE IS EDITABLE.") built inside Kreathief and finished by playing the actual exported 12s MP4.',
    src: '/showcase/videos/02-the-creation.mp4',
    poster: '/showcase/thumbs/02.png',
  },
  {
    id: '03',
    number: '03 / 13',
    title: 'The Control',
    format: 'Uninterrupted product demo',
    goal: 'Differentiation',
    duration: '52s',
    summary:
      'One continuous take with zero jump cuts: live layer toggles, typography styles, undo/redo, transitions, and grayscale contrast QA.',
    src: '/showcase/videos/03-the-control.mp4',
    poster: '/showcase/thumbs/03.png',
  },
  {
    id: '04',
    number: '04 / 13',
    title: 'The Production',
    format: 'Creative case study',
    goal: 'Customer acquisition',
    duration: '66s',
    summary:
      'Adapt one campaign across 4:5, 16:9, 9:16, and 1:1, apply Brand Kits, review CMYK preflight, and open Node Graph Studio.',
    src: '/showcase/videos/04-the-production.mp4',
    poster: '/showcase/thumbs/04.png',
  },
  {
    id: '05',
    number: '05 / 13',
    title: 'The Difference',
    format: 'Cinematic product film',
    goal: 'Conversion',
    duration: '52s',
    summary:
      "The strongest real moments compressed into one launch film, ending with Kreathief's own exported MP4 proof.",
    src: '/showcase/videos/05-the-difference.mp4',
    poster: '/showcase/thumbs/05.png',
  },
  {
    id: '06',
    number: '06 / 13',
    title: '1-Click Launch Drop',
    format: 'Launch workflow film',
    goal: 'Campaign velocity',
    duration: '31s',
    summary:
      'Turn one URL or brief into a coordinated 6-piece campaign kit: 16:9 Launch Film, 9:16 Reel, 4:5 Post, X Header, Product Hunt Card, and 450GSM Mockup.',
    src: '/showcase/videos/06-launch-drop.mp4',
    poster: '/showcase/thumbs/06.png',
  },
  {
    id: '07',
    number: '07 / 13',
    title: '12-Angle Ad Batch',
    format: 'Performance creative film',
    goal: 'ROAS & ad testing',
    duration: '32s',
    summary:
      'Generate 12 distinct editable Meta & TikTok static ads across 5 pro art directions with studio-matted cutouts and Meta Ads CSV export.',
    src: '/showcase/videos/07-ad-batch-studio.mp4',
    poster: '/showcase/thumbs/07.png',
  },
  {
    id: '08',
    number: '08 / 13',
    title: 'Motion.md + SFX',
    format: 'Motion design system film',
    goal: 'Launch motion',
    duration: '31s',
    summary:
      'Drop real app screenshots into 11 portable Motion.md blueprints with macOS browser frames and 0-credit frame-synced procedural SFX waveforms.',
    src: '/showcase/videos/08-motion-remix-sfx.mp4',
    poster: '/showcase/thumbs/08.png',
  },
  {
    id: '09',
    number: '09 / 14',
    title: 'Slash Commands + 3D',
    format: 'Automatic workflow film',
    goal: 'Rule-based studio builders',
    duration: '31s',
    summary:
      'Run /launch-video to trigger the local rule-based Motion.md builder (0 credits, no model call) with procedural SFX and 300 pre-matted 3D mascots.',
    src: '/showcase/videos/09-ai-director-3d.mp4',
    poster: '/showcase/thumbs/09.png',
  },
  {
    id: '10',
    number: '10 / 14',
    title: '3D Mockup Studio',
    format: 'Apparel & 3D mockup film',
    goal: 'Streetwear & packaging',
    duration: '31s',
    summary:
      'Stage artwork on 93 studio garments and packaging blanks with 3D Puff Ink, Embroidery, live Blank vs Mockup split QA, and automatic 300 DPI warnings.',
    src: '/showcase/videos/10-3d-mockup-studio.mp4',
    poster: '/showcase/thumbs/10.png',
  },
  {
    id: '11',
    number: '11 / 14',
    title: 'Node Workflow Studio',
    format: 'Visual node pipeline film',
    goal: 'Repeatable automation',
    duration: '26s',
    summary:
      'Wire 40 creative nodes across 32 studio templates—including 0-credit 3D cutout + Brand Kit pipelines—and send outputs straight to editable canvas layers.',
    src: '/showcase/videos/11-node-workflow-studio.mp4',
    poster: '/showcase/thumbs/11.png',
  },
  {
    id: '12',
    number: '12 / 14',
    title: 'Command to CMYK Print',
    format: 'End-to-end production film',
    goal: 'Automatic batch to print handoff',
    duration: '31s',
    summary:
      'Run /ad-batch for 12 editable ads via local rule-based templates, apply automatic 0-credit Gold Chrome FX, and pass automatic 300 DPI ICC CMYK print preflight.',
    src: '/showcase/videos/12-ai-adbatch-cmyk.mp4',
    poster: '/showcase/thumbs/12.png',
  },
  {
    id: '13',
    number: '13 / 14',
    title: 'Brand Kit + Automatic Tidy Up',
    format: 'Precision layout film',
    goal: 'Brand DNA & automatic spacing',
    duration: '24s',
    summary:
      'Lock Brand Kit palettes and fonts, then run /tidy-up (local rule-based grid check, 0 credits, no model call) to snap misaligned layers into a proportional grid.',
    src: '/showcase/videos/13-brandkit-tidyup.mp4',
    poster: '/showcase/thumbs/13.png',
  },
  {
    id: '14',
    number: '14 / 14',
    title: 'Automatic WCAG Contrast Check',
    format: 'Automatic accessibility check film',
    goal: 'Rule-based contrast verification',
    duration: '23s',
    summary:
      'Run /contrast for a local rule-based WCAG contrast check (0 credits, no model call) that measures text against its real card or button surface and repairs failing ratios.',
    src: '/showcase/videos/14-wcag-contrast-qa.mp4',
    poster: '/showcase/thumbs/14.png',
  },
];

const VERTICAL_REELS = [
  {
    label: '9:16 Master Launch Trailer (2027)',
    spec: '1080 x 1920  |  H.264 + Stereo SFX  |  30 fps  |  19s',
    desc: 'All-in-one vertical flagship trailer cutting across Launch Drop, 12-Angle Ad Batch, 93 3D Mockups, AI Director + SFX, and 40-Node Pipelines.',
    src: '/showcase/videos/reel-master-launch-9x16.mp4',
    filename: 'kreathief-master-launch-trailer-9x16.mp4',
  },
  {
    label: '9:16 Before / After Studio Upgrades Reel',
    spec: '1080 x 1920  |  H.264 + Stereo SFX  |  30 fps  |  16s',
    desc: 'Side-by-side 0-credit transformations: Messy canvas to /tidy-up grid, 1.34:1 fail to 17.69:1 WCAG AAA, and Launch Brief to 450GSM 3D Puff Ink.',
    src: '/showcase/videos/reel-before-after-9x16.mp4',
    filename: 'kreathief-before-after-reel-9x16.mp4',
  },
  {
    label: '9:16 Launch Drop + Ad Batch Reel',
    spec: '1080 x 1920  |  H.264 + Stereo SFX  |  30 fps  |  21s',
    desc: 'Fast-cut vertical launch film built from live Kreathief screen recordings and real campaign screenshots for X, TikTok, Reels, and Shorts.',
    src: '/showcase/videos/reel-launch-drop-9x16.mp4',
    filename: 'kreathief-launch-drop-reel-9x16.mp4',
  },
  {
    label: '9:16 AI Director + Motion.md Reel',
    spec: '1080 x 1920  |  H.264 + Stereo SFX  |  30 fps  |  21s',
    desc: 'Watch Kreathief Agent turn a single prompt into a 6-scene browser-framed launch film with live synthesized SFX waveforms.',
    src: '/showcase/videos/reel-ai-motion-9x16.mp4',
    filename: 'kreathief-ai-motion-reel-9x16.mp4',
  },
  {
    label: '9:16 3D Mockup & 450GSM Streetwear Reel',
    spec: '1080 x 1920  |  H.264 + Stereo SFX  |  30 fps  |  20s',
    desc: '93 heavyweight garments and packaging blanks with live 3D Puff Ink, studio lighting, and Blank vs Mockup split QA.',
    src: '/showcase/videos/reel-3d-mockups-9x16.mp4',
    filename: 'kreathief-3d-mockups-reel-9x16.mp4',
  },
  {
    label: '9:16 Prompt to 12 Ads + CMYK PDF Reel',
    spec: '1080 x 1920  |  H.264 + Stereo SFX  |  30 fps  |  20s',
    desc: 'Prompt /ad-batch for 12 editable ads, apply live Gold Chrome FX, wire 40-node workflows, and export 300 DPI ICC CMYK PDF.',
    src: '/showcase/videos/reel-node-cmyk-9x16.mp4',
    filename: 'kreathief-node-cmyk-reel-9x16.mp4',
  },
];

const EXPORT_PROOF = [
  {
    label: '12s Motion Film (MP4)',
    spec: '1080 x 1350  |  H.264  |  24 fps  |  2.88 MB',
    desc: 'Exported straight from Kreathief with zero external video editors.',
    href: '/showcase/exports/future-is-editable-12s.mp4',
    filename: 'kreathief-future-is-editable-film-4x5-12s.mp4',
    type: 'video' as const,
  },
  {
    label: 'Obsidian 4:5 Storyboard',
    spec: '4 scenes  |  PNG  |  WCAG 18.21:1  |  108 KB',
    desc: 'Zero-watermark contact sheet ready for review, social, or deck.',
    href: '/showcase/exports/storyboard-obsidian-4x5.png',
    filename: 'kreathief-storyboard-obsidian-4x5.png',
    type: 'image' as const,
  },
  {
    label: 'Paper 16:9 Storyboard',
    spec: '4 scenes  |  PNG  |  WCAG 17.16:1  |  51 KB',
    desc: 'Same engine switched to editorial Paper palette for decks and web.',
    href: '/showcase/exports/storyboard-paper-16x9.png',
    filename: 'kreathief-storyboard-paper-16x9.png',
    type: 'image' as const,
  },
  {
    label: 'Interactive Lottie JSON',
    spec: '1080 x 1350  |  30 fps  |  10 layers  |  19 KB',
    desc: 'Lightweight vector runtime JSON for web, React, iOS, and Android.',
    href: '/showcase/exports/scene1-lottie.json',
    filename: 'kreathief-scene1-lottie.json',
    type: 'json' as const,
  },
];

const PROOF_SHOTS = [
  {
    src: '/showcase/shots/launch-drop-modal.png',
    title: '1-Click Launch Drop (6 Pieces)',
    caption: 'Generate Launch Film, 9:16 Reel, Feed Post, X Header, Product Hunt Card, and 450GSM Mockup from 1 brief.',
  },
  {
    src: '/showcase/shots/ad-batch-studio.png',
    title: '12-Angle Static Ad Batch Studio',
    caption:
      '12 high-ROAS Meta and TikTok ad angles across 5 art directions with studio-matted cutouts and CSV export.',
  },
  {
    src: '/showcase/shots/motion-procedural-sfx.png',
    title: 'Motion.md Browser Frames + 0-Credit SFX',
    caption:
      'Drop app screenshots into macOS browser frames with live synthesized frame-synced procedural SFX waveforms.',
  },
  {
    src: '/showcase/shots/ai-director-launch-film.png',
    title: 'Automatic Launch Film Builder (/launch-video)',
    caption: 'Local rule-based Motion.md builder generating 6 browser-framed scenes with procedural SFX at 0 credits.',
  },
  {
    src: '/showcase/shots/mascots-300-gallery.png',
    title: '300 Zero-Cost 3D Mascots',
    caption: 'Studio-matted Nano Banana 3 characters grounded directly by the AI Creative Director at zero API cost.',
  },
  {
    src: '/showcase/shots/ad-batch-canvas.png',
    title: '100% Editable Ad Artboards',
    caption:
      'Every price badge, comparison card, headline, and garment cutout opens live on canvas with zero raster traps.',
  },
  {
    src: '/showcase/shots/mockup-studio-stage.png',
    title: '3D Mockup Studio (3D Puff Ink)',
    caption:
      '93 heavyweight garments & packaging blanks with real-time 3D Puff Ink, studio lighting, and DPI guardrails.',
  },
  {
    src: '/showcase/shots/node-studio-live.png',
    title: 'Node Workflow Studio (40 Nodes)',
    caption: 'Wire prompts, AI models, 3D cutouts, Brand Kits, and Mockups across 32 repeatable studio templates.',
  },
  {
    src: '/showcase/shots/cmyk-preflight-live.png',
    title: '300 DPI ICC CMYK Preflight',
    caption: 'Live Gold Chrome FX in the WYSIWYG export buffer with RGB-to-CMYK conversion, 3mm bleed, and crop marks.',
  },
  {
    src: '/showcase/shots/ai-tidy-up-live.png',
    title: 'Brand Kit + Automatic Tidy Up',
    caption:
      'Local rule-based grid check (/tidy-up or AlignmentPalette) snapping misaligned layers into proportional spacing.',
  },
  {
    src: '/showcase/shots/wcag-after-contrast.png',
    title: 'Automatic WCAG Contrast Check (/contrast)',
    caption:
      'Local rule-based contrast check measuring text against its underlying card or button surface (0 credits).',
  },
  {
    src: '/showcase/shots/dashboard.png',
    title: 'Studio Dashboard',
    caption: 'Start from a prompt, a template, or a custom print/social canvas.',
  },
];

export const ShowcasePage: React.FC = () => {
  const [activeId, setActiveId] = useState<string>('00');
  const [splitPct, setSplitPct] = useState<number>(50);
  const active = CHAPTERS.find((c) => c.id === activeId) || CHAPTERS[0];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <MarketingShell
      activeSection="showcase"
      ctaLabel="Start Free"
      heroBackdrop="/images/hero_slide_6.webp"
      finalCtaTitle="Stop paying for four tools"
      finalCtaAccent="to ship one campaign."
      finalCtaSubtitle="Unlimited canvas projects, 50 AI credits per month, transparent PNG, SVG, layered PSD, and 300 DPI CMYK PDF exports. Zero watermarks."
      finalCtaLabel="Launch Kreathief Free"
    >
      <SEO
        title="Product Showcase & Launch Film Series | Kreathief"
        description="Watch Kreathief build editable campaigns, 12-angle ad batches, 3D mockups, 40-node workflows, and automatic rule-based Motion.md films across 15 showcase videos and 6 vertical 9:16 reels."
        url="https://www.kreathief.com/showcase"
      />

      <main className="max-w-7xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32 space-y-24">
        {/* Hero */}
        <section className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15">
            <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-200">
              Real Interface. Real Exports. Zero Paid Credits Spent.
            </span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
            Watch Kreathief build the proof.
          </h1>
          <p className="text-zinc-300 text-lg leading-relaxed max-w-2xl">
            Every video, screenshot, storyboard, MP4, and Lottie file on this page was produced inside the real
            Kreathief application. Compare cinematic launch films with an uninterrupted single-take editing demo, then
            download the actual exported files.
          </p>
          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <Link to="/auth?mode=signup&redirect=/editor" className={MARKETING_PRIMARY_CTA_CLASS}>
              <span>Start Free — No Credit Card</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/pricing" className={MARKETING_SECONDARY_CTA_CLASS}>
              View Plans &amp; Pricing
            </Link>
          </div>
        </section>

        {/* Twelve-Chapter Story Player */}
        <section id="films" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-2">
                Thirteen-Chapter Launch Series
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {active.number} — {active.title}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-zinc-400">
              <span className="px-2.5 py-1 rounded border border-white/10 bg-zinc-900">{active.format}</span>
              <span>{active.duration}</span>
              <span>1920x1080</span>
              <a
                href={active.src}
                download={`kreathief-${active.id}-${active.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`}
                className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors"
              >
                Download 1080p MP4
              </a>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-white/10 bg-black">
            <video
              key={active.src}
              src={active.src}
              poster={active.poster}
              controls
              playsInline
              preload="metadata"
              className="w-full aspect-video bg-black"
            />
          </div>
          <p className="text-zinc-400 text-sm max-w-3xl">{active.summary}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {CHAPTERS.map((ch) => {
              const selected = ch.id === active.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveId(ch.id)}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'border-emerald-500/70 bg-zinc-900 text-white'
                      : 'border-white/10 bg-zinc-950/60 text-zinc-400 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono mb-2">
                    <span className={selected ? 'text-emerald-400' : 'text-zinc-500'}>{ch.number}</span>
                    <span className="text-zinc-500">{ch.duration}</span>
                  </div>
                  <div className="font-semibold text-sm text-white">{ch.title}</div>
                  <div className="text-xs text-zinc-400 mt-1">{ch.format}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Vertical 9:16 Social Launch Reels */}
        <section id="reels" className="space-y-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-2">Vertical Launch Reels</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              9:16 launch reels built for X, TikTok, Reels &amp; Shorts
            </h2>
            <p className="text-zinc-400 text-sm mt-2">
              Fast-cut vertical launch videos combining real live screen recordings, browser-framed app screenshots, and
              synthesized stereo SFX.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {VERTICAL_REELS.map((reel) => (
              <div
                key={reel.src}
                className="rounded-2xl border border-white/10 bg-zinc-950 overflow-hidden flex flex-col justify-between"
              >
                <div className="bg-black border-b border-white/10 p-4 flex items-center justify-center">
                  <video
                    src={reel.src}
                    controls
                    playsInline
                    preload="metadata"
                    className="h-[460px] rounded-xl bg-black border border-white/10"
                  />
                </div>
                <div className="p-6 space-y-2">
                  <h3 className="font-semibold text-white">{reel.label}</h3>
                  <p className="font-mono text-[11px] text-emerald-400">{reel.spec}</p>
                  <p className="text-sm text-zinc-400">{reel.desc}</p>
                  <div className="pt-2">
                    <a
                      href={reel.src}
                      download={reel.filename}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-emerald-500/60 hover:text-emerald-300 transition-colors"
                    >
                      Download 9:16 MP4
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Downloadable Real Export Proof */}
        <section id="exports" className="space-y-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-2">Download The Proof</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Real files exported directly from the canvas
            </h2>
            <p className="text-zinc-400 text-sm mt-2">
              Inspect resolution, frame rate, layer count, and zero-watermark output yourself before creating an
              account.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {EXPORT_PROOF.map((item) => (
              <div
                key={item.href}
                className="rounded-2xl border border-white/10 bg-zinc-950 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="bg-black border-b border-white/10 aspect-[16/9] flex items-center justify-center overflow-hidden p-3">
                    {item.type === 'video' ? (
                      <video
                        src={item.href}
                        controls
                        playsInline
                        preload="metadata"
                        className="h-full max-h-72 rounded-lg"
                      />
                    ) : item.type === 'image' ? (
                      <img src={item.href} alt={item.label} loading="lazy" className="w-full h-full object-contain" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 font-mono text-xs text-zinc-300 space-y-2">
                        <span className="text-emerald-400 uppercase tracking-widest">Lottie Runtime JSON</span>
                        <span className="text-lg font-bold text-white">10 Editable Animated Layers</span>
                        <span className="text-zinc-500">w=1080 h=1350 fr=30 op=90 19 KB</span>
                      </div>
                    )}
                  </div>
                  <div className="p-6 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-semibold text-white">{item.label}</h3>
                    </div>
                    <p className="font-mono text-[11px] text-emerald-400">{item.spec}</p>
                    <p className="text-sm text-zinc-400">{item.desc}</p>
                  </div>
                </div>
                <div className="px-6 pb-6">
                  <a
                    href={item.href}
                    download={item.filename}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-emerald-500/60 hover:text-emerald-300 transition-colors"
                  >
                    Download {item.type.toUpperCase()}
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Grayscale Contrast Audit Slider */}
        <section id="contrast-audit" className="space-y-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-2">Built-In Quality Gate</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Interactive Grayscale Contrast Audit</h2>
            <p className="text-zinc-400 text-sm mt-2">
              Drag the slider to compare the live campaign canvas in full color versus Kreathief&apos;s one-click
              monochrome luminance audit.
            </p>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black aspect-[16/9]">
            <img
              src="/showcase/shots/qa-color.png"
              alt="Kreathief campaign in full color"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />
            <div
              className="absolute inset-0 overflow-hidden select-none pointer-events-none"
              style={{ width: `${splitPct}%` }}
            >
              <img
                src="/showcase/shots/qa-grayscale.png"
                alt="Kreathief campaign under live grayscale contrast audit"
                loading="lazy"
                className="absolute inset-0 w-full h-full max-w-none object-cover"
                style={{ width: splitPct > 0 ? `${(100 / splitPct) * 100}%` : '100%' }}
              />
            </div>
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-emerald-400 pointer-events-none"
              style={{ left: `${splitPct}%` }}
            />
            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Compare color campaign and grayscale contrast audit"
              className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
            />
            <div className="absolute top-4 left-4 px-2.5 py-1 rounded bg-[#09090B]/85 border border-white/10 font-mono text-[11px] text-emerald-400 pointer-events-none">
              GRAYSCALE AUDIT
            </div>
            <div className="absolute top-4 right-4 px-2.5 py-1 rounded bg-[#09090B]/85 border border-white/10 font-mono text-[11px] text-zinc-200 pointer-events-none">
              FULL COLOR
            </div>
          </div>
        </section>

        {/* Studio Screenshot Gallery */}
        <section id="workspace" className="space-y-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-2">Inside The Studio</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              One browser workspace from brief to final delivery
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PROOF_SHOTS.map((shot) => (
              <figure
                key={shot.src}
                className="rounded-[22px] overflow-hidden border border-white/10 hover:border-white/25 transition-colors bg-[#0e0e16]/90 shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
              >
                <img
                  src={shot.src}
                  alt={shot.title}
                  loading="lazy"
                  className="w-full aspect-video object-cover border-b border-white/10"
                />
                <figcaption className="p-5 space-y-1.5">
                  <div className="font-bold text-sm text-white">{shot.title}</div>
                  <div className="text-xs text-zinc-400 leading-relaxed">{shot.caption}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      </main>
    </MarketingShell>
  );
};
