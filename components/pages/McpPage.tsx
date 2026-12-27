import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icons } from '../../constants';
import { SEO } from '../SEO';
import {
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
  MarketingShell,
  MarketingStudioProofStrip,
} from '../layout/MarketingShell';

const MCP_ENDPOINT_URL = 'https://www.kreathief.com/api/mcp';

type ClientId = 'claude-code' | 'claude-desktop' | 'chatgpt' | 'cursor-n8n';

interface ClientSetupTab {
  id: ClientId;
  label: string;
  transport: string;
  steps: string[];
  snippetLabel: string;
  snippet: string;
}

const CLIENT_TABS: ClientSetupTab[] = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    transport: 'Streamable HTTP',
    steps: [
      'Run the single command below in your terminal to register Kreathief MCP.',
      'Ask Claude Opus 5.6 or Sonnet 5.6 to generate a poster, carousel, or 450GSM hoodie mockup.',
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
      'In Claude Settings -> Connectors -> Add custom connector, paste the Streamable HTTP endpoint URL.',
      'Or add the JSON block below to your claude_desktop_config.json file and restart Claude.',
      'Optional: pass Authorization: Bearer <your-jwt> to save projects straight to your cloud workspace.',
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
      'Set the MCP Server URL to https://www.kreathief.com/api/mcp with Streamable HTTP transport.',
      'Start prompting ChatGPT to build editable campaigns, carousels, and brand mockups.',
    ],
    snippetLabel: 'Connector URL',
    snippet: MCP_ENDPOINT_URL,
  },
  {
    id: 'cursor-n8n',
    label: 'Cursor, n8n & Agents',
    transport: 'JSON-RPC 2.0 / HTTP',
    steps: [
      'Add Kreathief MCP to .cursor/mcp.json or wire an HTTP MCP Client node inside n8n or Cloudflare Agents.',
      'Every call returns structured layer JSON, QA critique scores, and a live studio deep link.',
      'Use media_designer_generate_poster, media_designer_generate_carousel, and media_designer_brand_kit_mockups.',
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
];

const STARTER_PROMPTS = [
  {
    id: 'prompt-streetwear',
    title: '450GSM Streetwear Capsule Drop',
    tools: ['media_designer_brand_kit_mockups', 'media_designer_generate_poster', 'open_in_studio'],
    prompt:
      'Use Kreathief MCP to design a Swiss-brutalist launch poster and 450GSM heavyweight hoodie brand-kit mockup pack for "STREET HEART — DROP 004, Lagos". Run critique_design and auto_fix_layout, then give me the open_in_studio link.',
  },
  {
    id: 'prompt-meta-ads',
    title: 'Multi-Size Meta Ad Campaign Pack',
    tools: ['generate_campaign_pack', 'critique_design', 'auto_fix_layout'],
    prompt:
      'Use Kreathief MCP to create a 4-format paid ad campaign pack (1:1 feed, 4:5 portrait, 9:16 story, 16:9 banner) for our zero-FX fintech card "Payflow Africa" with high-contrast headline hierarchy and zero overlapping text.',
  },
  {
    id: 'prompt-carousel',
    title: '6-Slide LinkedIn / IG Carousel',
    tools: ['media_designer_generate_carousel', 'apply_brand_skin', 'export'],
    prompt:
      'Use Kreathief MCP to build a 6-slide monochrome editorial carousel explaining why editable layered design beats flat AI PNGs. Lock margins, number every slide cleanly, and open it in Kreathief Studio.',
  },
  {
    id: 'prompt-cutout-poster',
    title: '3D Cutout Product Poster',
    tools: ['search_3d_cutouts', 'create_project', 'add_layer', 'critique_design'],
    prompt:
      'Search Kreathief 3D cutouts for a luxury perfume bottle, compose an editorial Swiss poster for "MAISON NOIR — EAU DE CEDRE" on a warm parchment grid, audit contrast and overlaps, and return the editable canvas link.',
  },
];

const TOOL_GROUPS = [
  {
    group: 'Autonomous Media Designer',
    tools: [
      {
        name: 'media_designer_generate_poster',
        desc: 'Compose complete layered posters from a single structured brief.',
      },
      {
        name: 'media_designer_generate_carousel',
        desc: 'Generate 5-10 cohesive social slides with locked margins and slide numbers.',
      },
      {
        name: 'media_designer_brand_kit_mockups',
        desc: 'Generate coordinated apparel, packaging, and device brand mockups.',
      },
      { name: 'generate_campaign_pack', desc: 'Produce matched 1:1, 4:5, 9:16, and 16:9 deliverables in one call.' },
    ],
  },
  {
    group: 'Editable Canvas & Layers',
    tools: [
      { name: 'create_project', desc: 'Initialize custom-dimension artboards (social, web, or 300 DPI print).' },
      {
        name: 'add_layer / update_layers',
        desc: 'Add or mutate real typography, vector shapes, and cutout image layers.',
      },
      { name: 'search_3d_cutouts', desc: 'Query Kreathief transparent 3D objects and editorial cutout packs.' },
      {
        name: 'align_layers / reorder_layers',
        desc: 'Align grids, distribute spacing, and manage z-order deterministically.',
      },
    ],
  },
  {
    group: 'Brand DNA & Automated QA',
    tools: [
      { name: 'apply_brand_skin', desc: 'Enforce saved brand colors, typography hierarchy, and palette rules.' },
      {
        name: 'set_studio_rules',
        desc: 'Configure brand voice, forbidden words, forbidden colors, and preferred fonts.',
      },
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

interface LiveProbeState {
  status: 'idle' | 'loading' | 'ok' | 'error';
  serverName?: string;
  version?: string;
  protocolVersion?: string;
  toolCount?: number;
  promptCount?: number;
  errorMessage?: string;
}

export const McpPage: React.FC = () => {
  const [activeClient, setActiveClient] = useState<ClientId>('claude-code');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [probe, setProbe] = useState<LiveProbeState>({ status: 'idle' });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const currentTab = CLIENT_TABS.find((t) => t.id === activeClient) || CLIENT_TABS[0]!;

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
        toolCount: data?.capabilities?.toolCount ?? (Array.isArray(data?.tools) ? data.tools.length : 26),
        promptCount: data?.capabilities?.promptCount ?? (Array.isArray(data?.prompts) ? data.prompts.length : 4),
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
      activeSection="static"
      heroBackdrop="/images/hero_ai_cinematic.webp"
      showFinalCta
      finalCtaTitle="Give Your AI Agent"
      finalCtaAccent="A Real Design Studio."
      finalCtaSubtitle="Stop shipping flattened PNG slop with broken text. Connect Kreathief MCP to Claude, ChatGPT, or n8n and open every generated layer live in the browser."
      finalCtaLabel="Open Studio Free"
    >
      <SEO
        title="Kreathief MCP | Connect Claude, ChatGPT & AI Agents to Editable Graphic Design"
        description="Connect Claude Opus 5.6, ChatGPT, Cursor, and n8n to Kreathief's remote Streamable HTTP MCP server (/api/mcp). Generate editable layered posters, carousels, and 450GSM mockups."
      />

      <main data-testid="mcp-page" className="max-w-6xl mx-auto px-6 pt-10 pb-20 sm:pt-14 sm:pb-24 space-y-16">
        {/* Hero */}
        <section className="max-w-4xl space-y-6">
          <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>MCP SPEC 2025-03-26</span>
            <span className="text-zinc-500">·</span>
            <span>26 LIVE TOOLS</span>
            <span className="text-zinc-500">·</span>
            <span>STREAMABLE HTTP</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-400">
            Give Claude &amp; ChatGPT Hands for Real Graphic Design
          </h1>

          <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-3xl">
            Image models flatten everything into uneditable pixels and mangle typography. Connect{' '}
            <strong className="text-white">Kreathief MCP</strong> to Claude Opus 5.6, ChatGPT, Cursor, or n8n so your
            agent builds layered posters, multi-slide carousels, curved vector seals, and 450GSM merch mockups — then
            hands you a live link to drag and edit every layer in your browser.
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
              <span>{probe.promptCount} prompts</span>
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
            <Link to="/editor" className={MARKETING_PRIMARY_CTA_CLASS}>
              Open Studio Free
            </Link>
            <Link to="/benchmarks" className={MARKETING_SECONDARY_CTA_CLASS}>
              Opus 5.6 vs GPT-6.3 Benchmarks
            </Link>
          </div>
        </section>

        {/* 10-Second Client Setup Switcher */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Connect in 10 Seconds</h2>
              <p className="text-sm text-zinc-400 mt-1">
                Zero local Docker containers or build steps required. Pick your AI client below.
              </p>
            </div>
          </div>

          <div className="rounded-[24px] border border-white/12 bg-[#0e0f14]/95 overflow-hidden">
            {/* Client Tabs */}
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

        {/* Copyable Starter Prompts */}
        <section className="space-y-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Prompts That Run End-to-End Today
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Paste any of these straight into Claude or ChatGPT once connected. Every prompt outputs real editable
              layers you can inspect in Kreathief Studio.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STARTER_PROMPTS.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#0e0f14]/90 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <button
                      type="button"
                      onClick={() => void handleCopy(item.id, item.prompt)}
                      className="px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/15 text-[11px] font-medium text-zinc-200 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedId === item.id ? 'Copied' : 'Copy prompt'}
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed font-mono bg-black/40 border border-white/[0.06] rounded-xl p-3">
                    {item.prompt}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {item.tools.map((tool) => (
                    <span
                      key={tool}
                      className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 text-[10px] font-mono text-zinc-400"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 26-Tool Reference Grid */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">What Your Agent Can Execute</h2>
              <p className="text-sm text-zinc-400 mt-1">
                Built on the same layout engine, 3D cutout vault, and QA critic that powers Kreathief Studio.
              </p>
            </div>
            <span className="text-xs font-mono text-zinc-500">JSON-RPC 2.0 · 26 Tools · 4 Prompts · 4 Resources</span>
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
