import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icons } from '../../constants';

const MCP_ENDPOINT = 'https://www.kreathief.com/api/mcp';

const WORKSPACE_FILES = [
  { name: 'product-shot.png', meta: 'Source upload' },
  { name: 'brand-kit.json', meta: 'Logo, palette, fonts' },
  { name: 'meta-ads-12-angles.zip', meta: '4:5 · 9:16 · 1:1 + CSV' },
  { name: 'flyer-press-ready.pdf', meta: '300 DPI FOGRA39 CMYK' },
  { name: 'client-handoff.psd', meta: 'Editable layered PSD' },
];

const AGENT_SKILLS = [
  {
    cmd: '/static-ad-batch',
    steps: ['1 product photo', '12 ad angles', 'Editable layers'],
    result: '12 PNGs + Meta CSV ready',
  },
  {
    cmd: '/streetwear-drop',
    steps: ['Logo upload', '450GSM blank', '6-piece launch kit'],
    result: 'Mockups + 9:16 reel ready',
  },
  {
    cmd: '/cmyk-print-flyer',
    steps: ['Brief facts locked', '3mm bleed + marks', 'Preflight check'],
    result: '300 DPI CMYK PDF ready',
  },
];

const AGENT_CLIENTS = ['ChatGPT', 'Claude Code', 'Claude Desktop', 'Cursor', 'Codex', 'n8n'];

export const McpAgentShowcase: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(MCP_ENDPOINT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <section
      id="mcp-workspace"
      data-testid="landing-mcp-workspace"
      className="py-24 sm:py-28 bg-[#08080d] border-t border-white/5 relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6 relative z-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300 mb-5">
              <span>Kreathief MCP · 30 Live Tools · 16 Skills</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.03]">
              Describe it in ChatGPT or Claude.
              <br />
              <span className="text-zinc-400">Open it in Kreathief for the finishing touches.</span>
            </h2>
            <p className="mt-4 text-zinc-400 text-base sm:text-lg leading-relaxed max-w-2xl">
              Give your AI agent a real design workspace instead of flat uneditable JPEGs. Your agent builds the
              structured layers, brand palette, and multi-format layouts via Streamable HTTP MCP — then hands you a live
              canvas link to edit every headline, price, and vector path.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <Link
              to="/mcp"
              className="px-6 py-3.5 rounded-full bg-white text-black font-black text-xs sm:text-sm uppercase tracking-wider hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>Connect Your AI Agent</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={handleCopy}
              data-testid="copy-mcp-endpoint-btn"
              className="px-4 py-3.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-200 font-mono text-xs transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>{copied ? 'Copied endpoint' : MCP_ENDPOINT}</span>
            </button>
          </div>
        </div>

        {/* Supported Clients Strip */}
        <div className="flex flex-wrap items-center gap-2 mb-10">
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-zinc-500 mr-2">Works with</span>
          {AGENT_CLIENTS.map((client) => (
            <span
              key={client}
              className="px-3 py-1 rounded-full bg-white/[0.03] border border-white/10 text-xs font-semibold text-zinc-300"
            >
              {client}
            </span>
          ))}
        </div>

        {/* 3-Pillar Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 01 Models + Deterministic Engines */}
          <div className="rounded-3xl border border-white/10 bg-[#0d0d14] p-7 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-300 mb-3">
                01 · Models & Engines
              </div>
              <h3 className="text-xl font-black text-white mb-2">Pick any model or run deterministic studios.</h3>
              <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                Route frontier models for creative direction, or invoke deterministic 0-credit ad batches, carousels,
                and layout audits without regenerating pixels.
              </p>
              <div className="space-y-2.5">
                {[
                  { name: '12-Angle Static Ad Engine', tag: '4:5 · 9:16 · 1:1' },
                  { name: 'Vector Boolean & Pen Engine', tag: 'Live SVG' },
                  { name: 'FOGRA39 CMYK Prepress Engine', tag: '300 DPI PDF' },
                  { name: 'Motion.md HTML-to-MP4 Engine', tag: 'Lottie + MP4' },
                  { name: 'Frontier LLM Router', tag: 'Claude · GPT · Gemini' },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-xs"
                  >
                    <span className="font-semibold text-zinc-100">{row.name}</span>
                    <span className="font-mono text-[11px] text-zinc-400">{row.tag}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 02 Persistent Brand Workspace */}
          <div className="rounded-3xl border border-white/10 bg-[#0d0d14] p-7 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-300 mb-3">
                02 · Your Workspace
              </div>
              <h3 className="text-xl font-black text-white mb-2">Brand kit, layers, and exports in every chat.</h3>
              <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                Every MCP tool writes to real Kreathief artboards and returns an{' '}
                <code className="text-zinc-200">open_in_studio</code> link so designers keep complete layer control.
              </p>
              <div className="rounded-2xl border border-white/10 bg-black/50 p-4 font-mono text-xs">
                <div className="text-zinc-400 pb-2.5 mb-2.5 border-b border-white/10 flex items-center justify-between">
                  <span>~/kreathief-launch-drop</span>
                  <span className="text-emerald-400">editable layers</span>
                </div>
                <div className="space-y-2">
                  {WORKSPACE_FILES.map((file) => (
                    <div key={file.name} className="flex items-center justify-between gap-2">
                      <span className="text-zinc-100 truncate">{file.name}</span>
                      <span className="text-[11px] text-zinc-500 shrink-0">{file.meta}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 03 Reusable Slash Skills */}
          <div className="rounded-3xl border border-white/10 bg-[#0d0d14] p-7 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-300 mb-3">03 · Design Skills</div>
              <h3 className="text-xl font-black text-white mb-2">Reusable recipes your agent runs in one command.</h3>
              <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                Invoke built-in campaign workflows from Claude, ChatGPT, or Cursor with automatic overlap and contrast
                checks before handoff.
              </p>
              <div className="space-y-3">
                {AGENT_SKILLS.map((skill) => (
                  <div key={skill.cmd} className="rounded-2xl border border-white/10 bg-black/45 p-3.5">
                    <div className="font-mono text-xs font-bold text-white mb-1.5">&gt; {skill.cmd}</div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400 mb-2">
                      {skill.steps.map((st, idx) => (
                        <React.Fragment key={st}>
                          <span>{st}</span>
                          {idx < skill.steps.length - 1 && <span className="text-zinc-600">-&gt;</span>}
                        </React.Fragment>
                      ))}
                    </div>
                    <div className="text-[11px] font-mono text-emerald-400">{skill.result}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
