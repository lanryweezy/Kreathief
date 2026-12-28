import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icons } from '../../constants';
import { BENCHMARK_HEADLINE_METRICS, OPUS_VS_GPT_10_BRIEF_MATRIX } from '../../data/opusVsGptBenchmarksData';

/**
 * Interactive Viral SEO & X Benchmark Page (`/benchmarks`) (Pillar 4, Item 31)
 * Compares Claude Opus 5.6 vs GPT-6.3 Astra live inside Kreathief Studio with real
 * OpenRouter telemetry, prompt-compression engineering wins, and AutoFA QA scorecards.
 */
export const BenchmarksPage: React.FC = () => {
  const [filterMode, setFilterMode] = useState<'all' | 'completed'>('all');
  const [copiedThread, setCopiedThread] = useState(false);

  const visibleRows =
    filterMode === 'completed'
      ? OPUS_VS_GPT_10_BRIEF_MATRIX.filter((r) => r.status !== 'queued')
      : OPUS_VS_GPT_10_BRIEF_MATRIX;

  const handleCopyXThread = async () => {
    const summary = [
      'We benchmarked Claude Opus 5.6 vs GPT-6.3 Astra on live graphic design briefs inside Kreathief Studio:',
      `- Brief #1 (Swiss Perfume Poster): GPT-6.3 Astra scored 93% QA (0 overlaps, 3.9% reasoning tokens) vs Claude Opus 5.6 at 87% QA (stronger editorial copy & half the per-token cost).`,
      `- After compressing Kreathief's layout prompt 5.3x-8.6x, wall time dropped 3x (93s -> 30.8s) and cost fell to $0.076/design (Opus 5.6) & $0.107/design (GPT-6.3 Astra).`,
      `- Full interactive scorecard: https://kreathief.com/benchmarks`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedThread(true);
      window.setTimeout(() => setCopiedThread(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div data-testid="benchmarks-page" className="min-h-screen bg-[#09090B] text-white">
      {/* Top Nav */}
      <header className="border-b border-white/10 bg-[#0D0E12]/90 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#09090b] border border-white/10 flex items-center justify-center overflow-hidden">
              <img src="/logo.svg" alt="Kreathief" className="w-5 h-5 object-contain" />
            </div>
            <span className="font-display font-bold text-base tracking-tight text-white">Kreathief</span>
            <span className="text-xs font-mono text-zinc-400">/ benchmarks</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/mcp"
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-xs font-semibold text-zinc-200 transition-colors"
            >
              Connect MCP
            </Link>
            <button
              type="button"
              data-testid="copy-x-benchmark-thread-btn"
              onClick={() => void handleCopyXThread()}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              {copiedThread ? 'Copied X Summary' : 'Copy X Thread'}
            </button>
            <Link
              to="/editor?tool=assistant"
              className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold transition-colors"
            >
              Try Studio Free
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-12">
        {/* Hero */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-mono text-zinc-300">
            <span>LIVE GUI BENCHMARK</span>
            <span>·</span>
            <span>OPENROUTER TELEMETRY</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.05]">
            Claude Opus 5.6 vs GPT-6.3 Astra
            <span className="block text-zinc-400 font-semibold text-xl sm:text-2xl mt-2">
              Real Editable Graphic Design Layouts, Token Economics &amp; Zero-Overlap QA
            </span>
          </h1>
          <p className="max-w-3xl text-sm text-zinc-400 leading-relaxed">
            Every run is tested end-to-end inside Kreathief Studio&apos;s real editable canvas (not flattened raster
            images). We instrument exact prompt tokens, hidden reasoning overhead, wall-clock speed, per-poster USD
            cost, and automated AutoFA overlap/brief-fact retention scores.
          </p>
        </section>

        {/* Key Metric Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-1">
            <span className="text-[10px] font-mono uppercase text-zinc-400">Opus 5.6 Post-Fix Cost</span>
            <div className="text-2xl font-black text-white">
              ${BENCHMARK_HEADLINE_METRICS.postFixOpusCostUsd.toFixed(3)}
            </div>
            <p className="text-[11px] text-zinc-400">per editable poster (~30.8s wall clock)</p>
          </div>
          <div className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-1">
            <span className="text-[10px] font-mono uppercase text-zinc-400">GPT-6.3 Astra Post-Fix Cost</span>
            <div className="text-2xl font-black text-white">
              ${BENCHMARK_HEADLINE_METRICS.postFixGpt63CostUsd.toFixed(3)}
            </div>
            <p className="text-[11px] text-zinc-400">93% Swiss QA · 0 overlaps · 3.9% reasoning</p>
          </div>
          <div className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-1">
            <span className="text-[10px] font-mono uppercase text-zinc-400">Prompt Compression Win</span>
            <div className="text-2xl font-black text-emerald-300">
              {BENCHMARK_HEADLINE_METRICS.promptCompressionFactor}
            </div>
            <p className="text-[11px] text-zinc-400">{BENCHMARK_HEADLINE_METRICS.wallClockSpeedup}</p>
          </div>
          <div className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-1">
            <span className="text-[10px] font-mono uppercase text-zinc-400">Tiered Router Savings</span>
            <div className="text-2xl font-black text-amber-300">
              ~{BENCHMARK_HEADLINE_METRICS.tieredRouterSavingsPct}%
            </div>
            <p className="text-[11px] text-zinc-400">Nemotron / Mistral 5 Flash on rewrites &amp; free tier</p>
          </div>
        </section>

        {/* Filter Bar + 10-Brief Matrix */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">10-Brief Commercial Design Scorecard</h2>
              <p className="text-xs text-zinc-400">
                {BENCHMARK_HEADLINE_METRICS.completedLiveRenders} live OpenRouter GUI renders verified · Remaining 6
                briefs wired into our 1-command CLI benchmark harness.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#111218] border border-white/10">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  filterMode === 'all' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                All 10 Briefs
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('completed')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  filterMode === 'completed' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Live Verified ({OPUS_VS_GPT_10_BRIEF_MATRIX.filter((r) => r.status !== 'queued').length})
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {visibleRows.map((row) => (
              <div
                key={row.briefNumber}
                data-testid={`benchmark-row-${row.briefNumber}`}
                className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono text-zinc-500 mr-2">
                      BRIEF #{String(row.briefNumber).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-bold text-white">{row.title}</span>
                    <span className="text-xs text-zinc-400 ml-2">· {row.domain}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border ${
                      row.status === 'live-h2h'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : row.status === 'live-opus'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                          : 'bg-white/5 text-zinc-400 border-white/10'
                    }`}
                  >
                    {row.status === 'live-h2h'
                      ? `Winner: ${row.winner}`
                      : row.status === 'live-opus'
                        ? 'Opus Verified · GPT Queued'
                        : 'Queued For Live Run'}
                  </span>
                </div>

                {(row.opus56 || row.gpt63Astra) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">Claude Opus 5.6</span>
                        {row.opus56 && (
                          <span className="font-mono text-emerald-300">
                            {row.opus56.qaScore}% QA · {row.opus56.overlaps} overlaps · ${row.opus56.costUsd.toFixed(3)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {row.opus56
                          ? `${row.opus56.notes} (${row.opus56.wallTimeSec}s · ${row.opus56.reasoningPct}% reasoning tokens)`
                          : 'Awaiting live run'}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">GPT-6.3 Astra</span>
                        {row.gpt63Astra ? (
                          <span className="font-mono text-emerald-300">
                            {row.gpt63Astra.qaScore}% QA · {row.gpt63Astra.overlaps} overlaps · $
                            {row.gpt63Astra.costUsd.toFixed(3)}
                          </span>
                        ) : (
                          <span className="font-mono text-zinc-500">Queued</span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {row.gpt63Astra
                          ? `${row.gpt63Astra.notes} (${row.gpt63Astra.wallTimeSec}s · ${row.gpt63Astra.reasoningPct}% reasoning tokens)`
                          : 'Run scripts/run-opus-vs-gpt-10brief-benchmark.mjs with OPENROUTER_API_KEY to populate live H2H telemetry.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="p-6 rounded-2xl bg-[#12131A] border border-white/15 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">Test Both Models On Your Own Brand Brief</h3>
            <p className="text-xs text-zinc-400">
              Switch between Claude Opus 5.6, Sonnet 5.6, GPT-6.3 Astra, and zero-cost 300 3D Mascots + NVIDIA SimReady
              cutouts inside Kreathief Studio.
            </p>
          </div>
          <Link
            to="/editor?tool=assistant"
            className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold flex items-center gap-2 transition-colors"
          >
            <Icons.Sparkles className="w-4 h-4" />
            <span>Launch Kreathief Studio</span>
          </Link>
        </section>
      </main>
    </div>
  );
};
