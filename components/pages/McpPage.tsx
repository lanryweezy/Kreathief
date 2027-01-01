import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icons } from '../../constants';
import { SEO } from '../SEO';
import {
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
  MarketingShell,
  MarketingStudioProofStrip,
} from '../layout/MarketingShell';

const MCP_ENDPOINT_URL = 'https://www.kreathief.com/api/mcp';
const MCP_INSTALL_FALLBACK =
  'If Kreathief MCP is not connected yet, ask me to connect https://www.kreathief.com/api/mcp (setup guide at https://www.kreathief.com/mcp) before continuing.';

export type McpClientId =
  | 'claude-code'
  | 'claude-desktop'
  | 'chatgpt'
  | 'codex'
  | 'cursor-n8n'
  | 'six-bot-stack'
  | 'self-host';
type SkillCategory = 'all' | 'trending' | 'ads' | 'brand' | 'social';

interface ClientSetupTab {
  id: McpClientId;
  label: string;
  transport: string;
  steps: string[];
  snippetLabel: string;
  snippet: string;
}

interface McpSkillCard {
  id: string;
  slash: string;
  title: string;
  category: Exclude<SkillCategory, 'all'>;
  trending?: boolean;
  isNew?: boolean;
  summary: string;
  promptBody: string;
  tools: string[];
}

const CLIENT_TABS: ClientSetupTab[] = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    transport: 'Streamable HTTP',
    steps: [
      'Run the single command below in your terminal to register Kreathief MCP.',
      'Ask Claude Opus 5.6 or Sonnet 5.6 to run any skill like /headline-multiplier or /streetwear-drop.',
      'Click the returned open_in_studio link to edit every layer live in your browser.',
    ],
    snippetLabel: 'Terminal command',
    snippet: `claude mcp add --transport http kreathief ${MCP_ENDPOINT_URL}`,
  },
  {
    id: 'claude-desktop',
    label: 'Claude Web & Desktop',
    transport: 'Remote MCP Connector',
    steps: [
      'In Claude Settings -> Connectors -> Add custom connector, paste https://www.kreathief.com/api/mcp.',
      'Or add the JSON block below to claude_desktop_config.json and restart Claude.',
      'Optional: pass Authorization: Bearer <your-jwt> to save directly into your cloud workspace.',
    ],
    snippetLabel: 'claude_desktop_config.json',
    snippet: JSON.stringify(
      {
        mcpServers: {
          kreathief: {
            url: MCP_ENDPOINT_URL,
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    transport: 'MCP App / Connector',
    steps: [
      'Open ChatGPT Settings -> Connectors / Developer Mode -> Create MCP Connector.',
      'Set the MCP Server URL to https://www.kreathief.com/api/mcp using Streamable HTTP transport.',
      'Describe your campaign in chat, let ChatGPT build the editable draft, then open it in Kreathief for the finishing touches.',
    ],
    snippetLabel: 'Connector URL',
    snippet: MCP_ENDPOINT_URL,
  },
  {
    id: 'codex',
    label: 'OpenAI Codex CLI',
    transport: 'Streamable HTTP',
    steps: [
      'Register Kreathief MCP in Codex CLI using the single command below.',
      'Ask Codex to generate a 12-angle ad batch, launch drop, or CMYK print layout directly from your product repo or brief.',
      'Click the returned open_in_studio link to polish typography, pricing, and export layered PSD or 300 DPI CMYK PDF.',
    ],
    snippetLabel: 'Codex CLI command',
    snippet: `codex mcp add kreathief --url ${MCP_ENDPOINT_URL}`,
  },
  {
    id: 'cursor-n8n',
    label: 'Cursor, n8n & Agents',
    transport: 'JSON-RPC 2.0 / HTTP',
    steps: [
      'Add Kreathief MCP to .cursor/mcp.json or connect an HTTP MCP Client node in n8n or Cloudflare Agents.',
      'Every call returns structured layer JSON, AutoFA QA scores, and a live studio URL.',
      'Chain Kreathief MCP with Buffer MCP to automate design, layout QA, and multi-channel publishing.',
    ],
    snippetLabel: '.cursor/mcp.json',
    snippet: JSON.stringify(
      {
        mcpServers: {
          kreathief: {
            url: MCP_ENDPOINT_URL,
            transport: 'streamable-http',
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: 'six-bot-stack',
    label: '6-Bot Marketing Team',
    transport: 'Bot #5 Creative Designer',
    steps: [
      'Wire Kreathief MCP as Bot #5 (Creative Designer) in OpenSoul, Stark AI, Claude Code teams, or n8n.',
      'Pass structured campaign briefs from Bot #4 (Writer) straight into generate_static_ad_batch (12 editable ads + Meta CSV).',
      'Hand the rendered PNGs and CSV directly to Bot #6 (Postiz, Mixpost, PostSider, or Buffer MCP) for multi-channel scheduling.',
    ],
    snippetLabel: 'Bot #5 JSON-RPC Tool Call Example',
    snippet: JSON.stringify(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'generate_static_ad_batch',
          arguments: {
            brandName: 'Street Heart',
            productName: '450GSM Acid-Wash Boxy Hoodie',
            headline: 'Heavyweight 450GSM cotton engineered to hold its boxy silhouette.',
            offerPrice: '$88',
            compareAtPrice: '$130',
            styleId: 'streetwear-drop',
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: 'self-host',
    label: 'Self-Host (Docker)',
    transport: 'Standalone Node 20 HTTP',
    steps: [
      'Prefer running Kreathief MCP inside your own VPC, Railway, Fly.io, or Render cluster?',
      'Build the included Dockerfile.mcp which bundles dist-server/server.mjs with /api/mcp and /health.',
      'Point Claude Code, ChatGPT, or internal agents to your private endpoint in under 30 seconds.',
    ],
    snippetLabel: 'Docker 30-second deploy',
    snippet: `git clone https://github.com/lanryweezy/Kreathief.git
cd Kreathief
docker build -f Dockerfile.mcp -t kreathief-mcp .
docker run -p 3000:3000 kreathief-mcp
# Live at http://localhost:3000/api/mcp  (health: /health)`,
  },
];

const SKILL_CATEGORIES: Array<{ id: SkillCategory; label: string }> = [
  { id: 'all', label: 'All Skills' },
  { id: 'trending', label: 'Trending' },
  { id: 'ads', label: 'Performance Ads' },
  { id: 'brand', label: 'Brand & Merch' },
  { id: 'social', label: 'Social & Print' },
];

export const MCP_SKILL_CARDS: McpSkillCard[] = [
  {
    id: 'static-ad-batch',
    slash: '/static-ad-batch',
    title: '12-Angle Static Ad Batch (Meta/IG)',
    category: 'ads',
    trending: true,
    isNew: true,
    summary:
      'Turn 1 product photo, headline, and offer price into 12 proven editable ad angles (4:5, 1:1, 9:16) + Meta Ads CSV at $0 image regen.',
    promptBody:
      'Use @Kreathief to run /static-ad-batch. Ask me for my brand, product name, main hook, and offer price, then call generate_static_ad_batch to build all 12 editable Meta/IG static ad angles across 4:5, 1:1, and 9:16 with Meta Ads CSV and return open_in_studio.',
    tools: ['generate_static_ad_batch', 'critique_design', 'open_in_studio'],
  },
  {
    id: 'launch-drop',
    slash: '/launch-drop',
    title: '1-Click 6-Piece Launch Drop',
    category: 'brand',
    trending: true,
    isNew: true,
    summary:
      'Turn 1 product URL or brief into a coordinated 16:9 Launch Film, 9:16 Reel, 4:5 Feed Post, X Header, Product Hunt Card, and 450GSM Mockup.',
    promptBody:
      'Use @Kreathief to run /launch-drop. Ask me for my product URL and 3 value points, then generate a coordinated editable launch campaign pack plus 450GSM merch mockup blueprint and return open_in_studio.',
    tools: ['media_designer_generate_poster', 'generate_campaign_pack', 'media_designer_brand_kit_mockups'],
  },
  {
    id: 'headline-multiplier',
    slash: '/headline-multiplier',
    title: 'Headline Multiplier (10x Variants)',
    category: 'ads',
    trending: true,
    isNew: true,
    summary: 'Clone one static ad 10 times changing ONLY the headline layer — zero product drift and $0 image regen.',
    promptBody:
      'Use @Kreathief to run /headline-multiplier. Create 10 editable versions of this static ad, changing only the headline layer while keeping the product, layout, and brand styling locked. Run critique_design and return the open_in_studio link.',
    tools: ['generate_headline_variants', 'critique_design', 'open_in_studio'],
  },
  {
    id: 'ad-resizer',
    slash: '/ad-resizer',
    title: 'Multi-Placement Ad Resizer',
    category: 'ads',
    trending: true,
    summary:
      'Adapt any static ad cleanly across 1:1 Feed, 4:5 Portrait, and 9:16 Story placements without clipping copy.',
    promptBody:
      'Use @Kreathief to run /ad-resizer. Adapt this static ad across 1:1, 4:5, and 9:16 placements while keeping headlines readable, margins locked, and zero overlapping text.',
    tools: ['generate_campaign_pack', 'auto_fix_layout', 'open_in_studio'],
  },
  {
    id: 'ad-localizer',
    slash: '/ad-localizer',
    title: 'Static Ad Localizer',
    category: 'ads',
    summary:
      'Translate editable text layers into Spanish, French, German, or Pidgin while preserving exact brand design.',
    promptBody:
      'Use @Kreathief to run /ad-localizer. Localize all editable text layers on this static ad into Spanish and French while preserving the exact layout, typography hierarchy, and offer.',
    tools: ['inspect_canvas', 'manage_artboards', 'update_layers'],
  },
  {
    id: 'url-to-ad',
    slash: '/url-to-ad',
    title: 'URL to Editable Ad Pack',
    category: 'ads',
    trending: true,
    isNew: true,
    summary: 'Turn any Shopify or product URL into a brand-locked 4-format paid ad pack plus product mockup.',
    promptBody:
      'Use @Kreathief to run /url-to-ad. Ask me for my product URL, then build a brand-locked 4-format editable Meta ad pack (1:1, 4:5, 9:16, 16:9) with contrast and overlap verification.',
    tools: ['media_designer_generate_poster', 'generate_campaign_pack', 'critique_design'],
  },
  {
    id: 'research-to-ads',
    slash: '/research-to-ads',
    title: 'Research to 5 Static Ad Angles',
    category: 'ads',
    summary: 'Research a product and competitors, then generate 5 distinct static Meta ad angles in editable layers.',
    promptBody:
      'Use @Kreathief to run /research-to-ads. Research this product and its competitors, then create 5 editable static Meta ads with distinct positioning angles and return the open_in_studio link.',
    tools: ['media_designer_generate_poster', 'generate_headline_variants', 'critique_design'],
  },
  {
    id: 'customer-voice-ads',
    slash: '/customer-voice-ads',
    title: 'Customer Voice Social Proof Ads',
    category: 'ads',
    summary: 'Turn real customer reviews or comment screenshots into sharp 1:1 social proof Meta ads.',
    promptBody:
      'Use @Kreathief to run /customer-voice-ads. Ask me for customer reviews or comments and a product photo, then create a high-contrast square Meta ad highlighting the strongest customer quote.',
    tools: ['media_designer_generate_poster', 'auto_fix_layout', 'open_in_studio'],
  },
  {
    id: 'streetwear-drop',
    slash: '/streetwear-drop',
    title: '450GSM Streetwear Capsule Drop',
    category: 'brand',
    trending: true,
    summary: 'Generate a Swiss launch poster + 10-piece 450GSM hoodie & merch mockup blueprint with 300 DPI preflight.',
    promptBody:
      'Use @Kreathief to run /streetwear-drop. Design a Swiss-brutalist launch poster and 10-piece 450GSM heavyweight hoodie mockup blueprint for "STREET HEART — DROP 004, Lagos", audit print DPI and contrast, then return open_in_studio.',
    tools: ['media_designer_generate_poster', 'media_designer_brand_kit_mockups', 'critique_design'],
  },
  {
    id: 'buffer-publish',
    slash: '/buffer-publish',
    title: 'Kreathief MCP + Buffer Auto-Publish',
    category: 'social',
    trending: true,
    isNew: true,
    summary: 'Design an editable carousel in Kreathief MCP, pass layout QA, and schedule directly via Buffer MCP.',
    promptBody:
      'Use @Kreathief to run /buffer-publish. Build a 6-slide monochrome editorial carousel in Kreathief MCP, run critique_design and auto_fix_layout, export the slides, and prepare them to schedule across X, Instagram, and LinkedIn with Buffer MCP.',
    tools: ['media_designer_generate_carousel', 'critique_design', 'export'],
  },
  {
    id: 'carousel-director',
    slash: '/carousel-director',
    title: '6-Slide Editorial Carousel Director',
    category: 'social',
    summary: 'Create a cohesive LinkedIn or Instagram carousel with locked 72px margins and automatic slide numbering.',
    promptBody:
      'Use @Kreathief to run /carousel-director. Build a 6-slide monochrome editorial carousel explaining why editable layered design beats flat AI PNGs, with locked margins and slide numbers.',
    tools: ['media_designer_generate_carousel', 'apply_brand_skin', 'open_in_studio'],
  },
  {
    id: 'cmyk-preflight',
    slash: '/cmyk-preflight',
    title: '300 DPI CMYK Print Preflight',
    category: 'brand',
    summary: 'Check bleed margins, contrast ratios, overlaps, and logo DPI before exporting print-shop CMYK PDF/X.',
    promptBody:
      'Use @Kreathief to run /cmyk-preflight. Inspect the active canvas, run critique_design, fix any overlap or safe-zone issues with auto_fix_layout, and confirm print readiness.',
    tools: ['inspect_canvas', 'critique_design', 'auto_fix_layout'],
  },
];

const TOOL_GROUPS = [
  {
    group: 'Autonomous Media Designer (Bot #5)',
    tools: [
      {
        name: 'generate_static_ad_batch',
        desc: 'Turn 1 product brief + price into 12 editable high-ROAS Meta/IG static ad angles + Meta CSV ($0 regen).',
      },
      {
        name: 'media_designer_generate_poster',
        desc: 'Compose complete layered posters from a single structured brief.',
      },
      {
        name: 'generate_headline_variants',
        desc: 'Clone an artboard up to 12x mutating ONLY the headline layer ($0 regen).',
      },
      {
        name: 'media_designer_generate_carousel',
        desc: 'Generate 5-10 cohesive social slides with locked margins and slide numbers.',
      },
      {
        name: 'media_designer_brand_kit_mockups',
        desc: 'Generate 10-piece apparel, packaging, and device brand mockup blueprints.',
      },
    ],
  },
  {
    group: 'Editable Canvas & Licensed Assets',
    tools: [
      {
        name: 'create_project / generate_campaign_pack',
        desc: 'Build 1:1, 4:5, 9:16, 16:9, or 300 DPI print artboards in one call.',
      },
      {
        name: 'add_layer / update_layers',
        desc: 'Add or mutate real typography, vector shapes, and cutout image layers.',
      },
      {
        name: 'search_3d_cutouts',
        desc: 'Query licensed NVIDIA SimReady 3D objects, Iconify SVGs, and studio cutouts.',
      },
      {
        name: 'align_layers / reorder_layers',
        desc: 'Align grids, distribute spacing, and control z-order deterministically.',
      },
    ],
  },
  {
    group: 'Brand DNA & Automated QA',
    tools: [
      { name: 'apply_brand_skin', desc: 'Enforce saved brand colors, typography hierarchy, and palette rules.' },
      { name: 'set_studio_rules', desc: 'Lock brand voice, forbidden words, forbidden colors, and preferred fonts.' },
      {
        name: 'critique_design',
        desc: 'Lint the canvas for text overlaps, contrast failures, and safe-zone violations.',
      },
      { name: 'auto_fix_layout', desc: 'Automatically resolve detected overlaps and margin collisions before export.' },
    ],
  },
  {
    group: 'Live Handoff & Export',
    tools: [
      { name: 'open_in_studio', desc: 'Return a direct URL opening the exact editable canvas in Kreathief Studio.' },
      { name: 'sync_to_live_canvas', desc: 'Stream agent edits live into an open Kreathief browser session.' },
      {
        name: 'save_to_cloud / load_from_cloud',
        desc: 'Persist and resume designs inside an authenticated Kreathief workspace.',
      },
      { name: 'export', desc: 'Export production-ready SVG, PNG, JSON layout specs, and print payloads.' },
    ],
  },
];

function resolveInitialClient(propClient: McpClientId | undefined, tabParam: string | null): McpClientId {
  const raw = (tabParam || '').toLowerCase();
  if (raw === 'chatgpt' || raw === 'openai') {
    return 'chatgpt';
  }
  if (raw === 'codex') {
    return 'codex';
  }
  if (raw === 'claude-desktop' || raw === 'claude') {
    return 'claude-desktop';
  }
  if (raw === 'claude-code' || raw === 'cli') {
    return 'claude-code';
  }
  if (raw === 'cursor' || raw === 'n8n' || raw === 'agents') {
    return 'cursor-n8n';
  }
  if (raw === '6bot' || raw === 'six-bot' || raw === 'marketing') {
    return 'six-bot-stack';
  }
  if (raw === 'docker' || raw === 'self-host') {
    return 'self-host';
  }
  return propClient || 'claude-code';
}

function buildFullSkillPrompt(skill: McpSkillCard): string {
  return `${skill.promptBody}\n\n${MCP_INSTALL_FALLBACK}`;
}

interface LiveProbeState {
  status: 'idle' | 'loading' | 'ok' | 'error';
  serverName?: string;
  version?: string;
  protocolVersion?: string;
  toolCount?: number;
  promptCount?: number;
  errorMessage?: string;
}

export const McpPage: React.FC<{ defaultClient?: McpClientId }> = ({ defaultClient }) => {
  const [searchParams] = useSearchParams();
  const [activeClient, setActiveClient] = useState<McpClientId>(() =>
    resolveInitialClient(defaultClient, searchParams.get('tab'))
  );
  const [skillCategory, setSkillCategory] = useState<SkillCategory>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [probe, setProbe] = useState<LiveProbeState>({ status: 'idle' });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const resolved = resolveInitialClient(defaultClient, searchParams.get('tab'));
    setActiveClient(resolved);
  }, [defaultClient, searchParams]);

  const currentTab = CLIENT_TABS.find((t) => t.id === activeClient) || CLIENT_TABS[0]!;

  const visibleSkills = useMemo(() => {
    if (skillCategory === 'all') {
      return MCP_SKILL_CARDS;
    }
    if (skillCategory === 'trending') {
      return MCP_SKILL_CARDS.filter((s) => s.trending);
    }
    return MCP_SKILL_CARDS.filter((s) => s.category === skillCategory);
  }, [skillCategory]);

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  const handleLiveProbe = async () => {
    setProbe({ status: 'loading' });
    try {
      const res = await fetch('/api/mcp', { method: 'GET', headers: { Accept: 'application/json' } });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setProbe({
        status: 'ok',
        serverName: data?.server?.name || 'kreathief-mcp',
        version: data?.server?.version || '4.0.0',
        protocolVersion: data?.protocolVersion || '2025-03-26',
        toolCount: data?.capabilities?.toolCount ?? (Array.isArray(data?.tools) ? data.tools.length : 30),
        promptCount: data?.capabilities?.promptCount ?? (Array.isArray(data?.prompts) ? data.prompts.length : 16),
      });
    } catch (err: any) {
      setProbe({
        status: 'error',
        errorMessage: err?.message || 'Could not reach /api/mcp',
      });
    }
  };

  return (
    <MarketingShell
      activeSection="mcp"
      heroBackdrop="/images/hero_ai_cinematic.webp"
      showFinalCta
      finalCtaTitle="Give Your AI Agent"
      finalCtaAccent="A Real Design Studio."
      finalCtaSubtitle="Stop shipping flattened PNG slop with broken text. Connect Kreathief MCP to Claude, ChatGPT, or n8n and open every generated layer live in the browser."
      finalCtaLabel="Open Studio Free"
    >
      <SEO
        title="Kreathief MCP | Connect Claude, ChatGPT & AI Marketing Teams to Editable Design"
        description="Connect Claude Opus 5.6, ChatGPT, Cursor, n8n, and 6-bot AI marketing stacks to Kreathief's live Streamable HTTP MCP server (/api/mcp). 30 live tools & 16 slash skills for 12-angle static ad batches, 300 3D mascots, carousels, and 450GSM mockups."
      />

      <main data-testid="mcp-page" className="max-w-6xl mx-auto px-6 pt-10 pb-20 sm:pt-14 sm:pb-24 space-y-16">
        {/* Hero */}
        <section className="max-w-4xl space-y-6">
          <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>MCP SPEC 2025-03-26</span>
            <span className="text-zinc-500">·</span>
            <span>30 LIVE TOOLS</span>
            <span className="text-zinc-500">·</span>
            <span>16 SLASH SKILLS</span>
            <span className="text-zinc-500">·</span>
            <span>BOT #5 CREATIVE DESIGNER</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-400">
            Give Claude &amp; ChatGPT Hands for Real Graphic Design
          </h1>

          <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-3xl">
            Image models flatten everything into uneditable pixels and mangle typography. Connect{' '}
            <strong className="text-white">Kreathief MCP</strong> to Claude Opus 5.6, ChatGPT, Cursor, or n8n to ship
            editable posters, 10x headline ad variants, multi-slide carousels, curved vector seals, and 450GSM merch
            mockups — with every layer live in your browser.
          </p>

          {/* Endpoint Bar + Live Health Probe */}
          <div className="rounded-2xl border border-white/15 bg-[#0e0f14]/95 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
                Remote Streamable HTTP Endpoint
              </span>
              <code data-testid="mcp-endpoint-url" className="text-xs sm:text-sm font-mono text-zinc-100 break-all">
                {MCP_ENDPOINT_URL}
              </code>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="copy-mcp-url-btn"
                onClick={() => void handleCopy('endpoint', MCP_ENDPOINT_URL)}
                className="px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedId === 'endpoint' ? 'Copied URL' : 'Copy URL'}
              </button>
              <button
                type="button"
                data-testid="probe-mcp-endpoint-btn"
                onClick={() => void handleLiveProbe()}
                disabled={probe.status === 'loading'}
                className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {probe.status === 'loading' ? 'Testing...' : 'Test Endpoint'}
              </button>
            </div>
          </div>

          {probe.status === 'ok' && (
            <div
              data-testid="mcp-probe-result"
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-emerald-200"
            >
              <span className="font-bold text-emerald-300">LIVE 200 OK</span>
              <span>
                {probe.serverName} v{probe.version}
              </span>
              <span>protocol {probe.protocolVersion}</span>
              <span>{probe.toolCount} tools ready</span>
              <span>{probe.promptCount} slash skills</span>
            </div>
          )}

          {probe.status === 'error' && (
            <div
              data-testid="mcp-probe-error"
              className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] px-4 py-3 text-xs font-mono text-amber-200"
            >
              Live probe returned: {probe.errorMessage}. Connect remotely via {MCP_ENDPOINT_URL} from Claude or ChatGPT.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/editor?tool=ad-batch" className={MARKETING_PRIMARY_CTA_CLASS}>
              Try 12-Ad Batch Studio
            </Link>
            <Link to="/editor" className={MARKETING_SECONDARY_CTA_CLASS}>
              Open Studio Free
            </Link>
          </div>
        </section>

        {/* Bot #5 Architecture Strip for 6-Bot AI Marketing Teams */}
        <section className="rounded-[24px] border border-white/12 bg-[#0e0f14]/95 p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-emerald-300 block mb-1">
                Built for 6-Bot AI Marketing Teams
              </span>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Plug Kreathief In as Bot #5: Your Editable Creative Designer
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveClient('six-bot-stack')}
              className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/15 text-xs font-semibold text-zinc-100 transition-colors cursor-pointer self-start sm:self-auto"
            >
              View Bot #5 Config
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { num: '01', role: 'Brand Strategist', sub: 'Positioning & ICP', active: false },
              { num: '02', role: 'Trend Scout', sub: 'Hooks & Competitor Ads', active: false },
              { num: '03', role: 'Content Planner', sub: '7-Day Calendar', active: false },
              { num: '04', role: 'Copywriter', sub: 'Angles & Scripts', active: false },
              { num: '05', role: 'Kreathief MCP', sub: '12 Ads · Mascots · Mockups', active: true },
              { num: '06', role: 'Social Publisher', sub: 'Postiz / Mixpost / Buffer', active: false },
            ].map((bot) => (
              <div
                key={bot.num}
                className={`rounded-xl p-3 border ${
                  bot.active
                    ? 'bg-zinc-100 text-zinc-950 border-white shadow-lg'
                    : 'bg-black/40 text-zinc-200 border-white/10'
                }`}
              >
                <span
                  className={`text-[10px] font-mono font-bold block ${bot.active ? 'text-zinc-600' : 'text-zinc-500'}`}
                >
                  BOT {bot.num}
                </span>
                <span className="text-xs font-bold block mt-0.5">{bot.role}</span>
                <span className={`text-[10px] block mt-0.5 ${bot.active ? 'text-zinc-700' : 'text-zinc-400'}`}>
                  {bot.sub}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 10-Second Client Setup Switcher */}
        <section className="space-y-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Connect in 10 Seconds</h2>
            <p className="text-sm text-zinc-400 mt-1">
              Zero local Docker containers or build steps required. Pick your AI client below.
            </p>
          </div>

          <div className="rounded-[24px] border border-white/12 bg-[#0e0f14]/95 overflow-hidden">
            <div
              role="tablist"
              aria-label="MCP client setup"
              className="flex flex-wrap items-center gap-1.5 p-3 border-b border-white/10 bg-black/30"
            >
              {CLIENT_TABS.map((tab) => {
                const isActive = tab.id === activeClient;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`mcp-client-tab-${tab.id}`}
                    aria-selected={isActive}
                    onClick={() => setActiveClient(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isActive ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-4">
                <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  <span>Transport:</span>
                  <span className="text-zinc-200">{currentTab.transport}</span>
                </div>
                <ol className="space-y-3">
                  {currentTab.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-zinc-300 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-white/10 text-zinc-100 text-[11px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#08090c] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-white/[0.02]">
                  <span className="text-[11px] font-mono text-zinc-400">{currentTab.snippetLabel}</span>
                  <button
                    type="button"
                    data-testid="copy-mcp-snippet-btn"
                    onClick={() => void handleCopy(`snippet-${currentTab.id}`, currentTab.snippet)}
                    className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-zinc-100 transition-colors cursor-pointer"
                  >
                    {copiedId === `snippet-${currentTab.id}` ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre
                  data-testid="mcp-config-snippet"
                  className="p-4 text-xs sm:text-sm font-mono text-zinc-200 overflow-x-auto leading-relaxed"
                >
                  <code>{currentTab.snippet}</code>
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* 1-Click Slash-Command Skill Gallery (Launch directly in Claude or ChatGPT) */}
        <section id="skills" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Explore MCP Skills — Launch in 1 Click
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Launch any workflow straight into Claude or ChatGPT. Each prompt includes automatic MCP connection
                guidance if your client is not linked yet.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SKILL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`mcp-skill-cat-${cat.id}`}
                  onClick={() => setSkillCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    skillCategory === cat.id
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-white/[0.05] text-zinc-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div data-testid="mcp-skills-grid" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleSkills.map((skill) => {
              const fullPrompt = buildFullSkillPrompt(skill);
              const claudeUrl = `https://claude.ai/new?q=${encodeURIComponent(fullPrompt)}`;
              const chatgptUrl = `https://chatgpt.com/?q=${encodeURIComponent(fullPrompt)}`;

              return (
                <div
                  key={skill.id}
                  data-testid={`mcp-skill-card-${skill.id}`}
                  className="rounded-2xl border border-white/10 hover:border-white/25 bg-[#0e0f14]/90 p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <code className="text-xs font-mono font-bold text-white bg-white/10 px-2 py-0.5 rounded-md">
                            {skill.slash}
                          </code>
                          {skill.isNew && (
                            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">New</span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-zinc-100">{skill.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(skill.id, fullPrompt)}
                        className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/15 text-[11px] font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer shrink-0"
                      >
                        {copiedId === skill.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <p className="text-xs text-zinc-400 leading-relaxed">{skill.summary}</p>

                    <div className="flex flex-wrap gap-1.5">
                      {skill.tools.map((tool) => (
                        <span
                          key={tool}
                          className="px-2 py-0.5 rounded-md bg-black/50 border border-white/[0.08] text-[10px] font-mono text-zinc-400"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.07]">
                    <a
                      href={claudeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`open-claude-${skill.id}`}
                      className="flex-1 text-center px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors"
                    >
                      Open in Claude
                    </a>
                    <a
                      href={chatgptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`open-chatgpt-${skill.id}`}
                      className="flex-1 text-center px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/15 border border-white/15 text-zinc-100 text-xs font-semibold transition-colors"
                    >
                      Open in ChatGPT
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Licensed Assets Built Directly Into MCP */}
        <section className="rounded-[24px] border border-white/12 bg-[#0e0f14]/95 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Built Into search_3d_cutouts
            </span>
            <h3 className="text-base font-bold text-white">300 3D Mascots + Studio 3D Vault</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              300 transparent matte-vinyl 3D brand mascots across 12 packs (Tech, Lagos/Africa, Sports, Music/DJ,
              Science/STEM, Holidays, Commerce & Living Props) plus NVIDIA SimReady cutouts grounded directly onto
              layouts at $0 API cost.
            </p>
          </div>
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Zero Broken Typography</span>
            <h3 className="text-base font-bold text-white">300K+ Open-Source Vector Icons</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Clean SVG icons, brand marks, and parametric curved seals — editable down to individual anchor points and
              vector paths.
            </p>
          </div>
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Deterministic QA</span>
            <h3 className="text-base font-bold text-white">Auto-Fix Overlaps &amp; Contrast</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Every agent call can lint its own layout with <code className="text-zinc-200">critique_design</code> and
              resolve text collisions via <code className="text-zinc-200">auto_fix_layout</code> before export.
            </p>
          </div>
        </section>

        {/* 29-Tool Reference Grid */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">What Your Agent Can Execute</h2>
              <p className="text-sm text-zinc-400 mt-1">
                Powered by the exact layout engine, 3D cutout vault, and QA critic inside Kreathief Studio.
              </p>
            </div>
            <span className="text-xs font-mono text-zinc-500">
              JSON-RPC 2.0 · 30 Tools · 16 Slash Skills · 4 Resources
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {TOOL_GROUPS.map((cat) => (
              <div key={cat.group} className="rounded-2xl border border-white/10 bg-[#0e0f14]/90 p-5 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-white/[0.08]">
                  <Icons.Terminal className="w-4 h-4 text-zinc-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">{cat.group}</h3>
                </div>
                <div className="space-y-3">
                  {cat.tools.map((tool) => (
                    <div key={tool.name} className="space-y-0.5">
                      <code className="text-xs font-mono font-semibold text-white">{tool.name}</code>
                      <p className="text-xs text-zinc-400 leading-relaxed">{tool.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <MarketingStudioProofStrip />
      </main>
    </MarketingShell>
  );
};
