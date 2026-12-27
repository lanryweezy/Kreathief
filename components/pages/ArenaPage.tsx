import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../SEO';
import {
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
  MarketingShell,
  MarketingStudioProofStrip,
} from '../layout/MarketingShell';
import {
  ARENA_BATTLES,
  ARENA_CATEGORIES,
  ARENA_CRITERIA_ROWS,
  ARENA_MODELS,
  ARENA_MODEL_MAP,
  applyEloVote,
  createSeedArenaState,
  type ArenaCategoryId,
  type ArenaLiveState,
  type ArenaModelId,
} from '../../data/designArenaData';

const LOCAL_STORAGE_KEY = 'kreathief_arena_local_v1';

function readLocalArenaFallback(): ArenaLiveState {
  if (typeof window === 'undefined') {
    return createSeedArenaState();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ArenaLiveState;
      if (parsed && parsed.ratings && typeof parsed.totalRounds === 'number') {
        return parsed;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return createSeedArenaState();
}

function formatRelativeAge(ts: number): string {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) {
    return 'just now';
  }
  const min = Math.floor(sec / 60);
  if (min < 60) {
    return `${min}m ago`;
  }
  const hrs = Math.floor(min / 60);
  return `${hrs}h ago`;
}

export const ArenaPage: React.FC = () => {
  const [arenaState, setArenaState] = useState<ArenaLiveState>(() => readLocalArenaFallback());
  const [category, setCategory] = useState<ArenaCategoryId>('overall');
  const [chartMetric, setChartMetric] = useState<'cost' | 'speed'>('cost');
  const [battleIndex, setBattleIndex] = useState(0);
  const [swapSides, setSwapSides] = useState(false);
  const [revealedVote, setRevealedVote] = useState<{
    outcome: 'left' | 'right' | 'tie';
    leftDelta: number;
    rightDelta: number;
  } | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const [copiedVote, setCopiedVote] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Hydrate live global Elo tallies from Edge /api/arena
  useEffect(() => {
    let active = true;
    void fetch('/api/arena', { method: 'GET', headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && data.ratings && typeof data.totalRounds === 'number') {
          setArenaState(data as ArenaLiveState);
        }
      })
      .catch(() => {
        // Keep seeded / local fallback silently
      });
    return () => {
      active = false;
    };
  }, []);

  const activeCategoryMeta = ARENA_CATEGORIES.find((c) => c.id === category) || ARENA_CATEGORIES[0]!;
  const currentBattle = ARENA_BATTLES[battleIndex % ARENA_BATTLES.length]!;
  const leftSide = swapSides ? currentBattle.right : currentBattle.left;
  const rightSide = swapSides ? currentBattle.left : currentBattle.right;

  const rankedModels = useMemo(() => {
    return ARENA_MODELS.map((model) => {
      const stats = arenaState.ratings[model.id] || {
        elo: model.baseElo,
        wins: model.baseWins,
        losses: model.baseLosses,
        ties: model.baseTies,
      };
      const adjustedElo = stats.elo + (model.categoryBoosts[category] || 0);
      const totalVotes = stats.wins + stats.losses + stats.ties;
      const winRate = totalVotes > 0 ? ((stats.wins + stats.ties * 0.5) / totalVotes) * 100 : 50;
      return {
        ...model,
        elo: adjustedElo,
        wins: stats.wins,
        losses: stats.losses,
        ties: stats.ties,
        totalVotes,
        winRate,
      };
    }).sort((a, b) => b.elo - a.elo);
  }, [arenaState.ratings, category]);

  const handleVote = async (outcome: 'left' | 'right' | 'tie') => {
    if (revealedVote || isVoting) {
      return;
    }
    setIsVoting(true);
    const { nextState, leftDelta, rightDelta } = applyEloVote(arenaState, {
      battleId: currentBattle.id,
      battleTitle: currentBattle.title,
      leftModelId: leftSide.modelId,
      rightModelId: rightSide.modelId,
      outcome,
    });

    setArenaState(nextState);
    setRevealedVote({ outcome, leftDelta, rightDelta });
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage quota errors
    }

    try {
      const res = await fetch('/api/arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          battleId: currentBattle.id,
          leftModelId: leftSide.modelId,
          rightModelId: rightSide.modelId,
          outcome,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload?.state?.ratings) {
          setArenaState(payload.state as ArenaLiveState);
        }
      }
    } catch {
      // Optimistic local state already applied cleanly
    } finally {
      setIsVoting(false);
    }
  };

  const handleNextBattle = () => {
    setBattleIndex((i) => (i + 1) % ARENA_BATTLES.length);
    setSwapSides((s) => !s);
    setRevealedVote(null);
    setCopiedVote(false);
  };

  const handleCopyVote = async () => {
    if (!revealedVote) {
      return;
    }
    const leftName = ARENA_MODEL_MAP[leftSide.modelId].name;
    const rightName = ARENA_MODEL_MAP[rightSide.modelId].name;
    const verdict =
      revealedVote.outcome === 'tie'
        ? `Tie between ${leftName} and ${rightName}`
        : `${revealedVote.outcome === 'left' ? leftName : rightName} beat ${revealedVote.outcome === 'left' ? rightName : leftName}`;
    const text = `Voted blind in Kreathief Design Arena (${currentBattle.title}): ${verdict} on real editable graphic design layers. Vote blind: https://www.kreathief.com/arena`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedVote(true);
      window.setTimeout(() => setCopiedVote(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  // Scatter chart coordinate helpers
  const chartMinElo = 940;
  const chartMaxElo = 1220;
  const maxCost = 0.12;
  const maxSpeed = 35;

  return (
    <MarketingShell
      activeSection="arena"
      heroBackdrop="/images/hero_slide_1.webp"
      showFinalCta
      finalCtaTitle="Build With the #1 Models"
      finalCtaAccent="On Real Editable Layers."
      finalCtaSubtitle="Switch between Claude Opus 5.6, GPT-6.3 Astra, and Claude Sonnet 5.6 inside Kreathief Studio or connect them via MCP."
      finalCtaLabel="Open Studio Free"
    >
      <SEO
        title="Kreathief Design Arena | Blind AI Graphic Design Leaderboard (Opus 5.6 vs GPT-6.3)"
        description="Vote blind on real editable graphic design posters generated inside Kreathief Studio. Compare Claude Opus 5.6, GPT-6.3 Astra, Sonnet 5.6, Gemini 2.5 Pro, and Mistral 5 Flash on Elo score, cost per poster, speed, and zero-overlap layout QA."
      />

      <main data-testid="arena-page" className="max-w-6xl mx-auto px-6 pt-10 pb-20 sm:pt-14 sm:pb-24 space-y-14">
        {/* Hero */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              <span>BLIND DESIGN ARENA</span>
              <span className="text-zinc-500">·</span>
              <span data-testid="arena-total-rounds">{arenaState.totalRounds.toLocaleString()} TOTAL ROUNDS</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-400">
              {activeCategoryMeta.headline}
            </h1>

            <p className="text-base sm:text-lg text-zinc-300 leading-relaxed">
              Every frontier model ranked by blind votes on{' '}
              <strong className="text-white">real editable posters</strong> rendered inside Kreathief Studio — judged on
              typography hierarchy, zero-overlap Swiss grid discipline, brief accuracy, and cost per poster.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a href="#blind-battle" className={MARKETING_PRIMARY_CTA_CLASS}>
                Start Blind Battle
              </a>
              <Link to="/mcp" className={MARKETING_SECONDARY_CTA_CLASS}>
                Connect via MCP
              </Link>
              <Link
                to="/benchmarks"
                className="text-xs font-semibold text-zinc-400 hover:text-white underline underline-offset-4 px-2"
              >
                Read raw telemetry -&gt;
              </Link>
            </div>
          </div>

          {/* Top 3 Quick Podium */}
          <div className="lg:w-80 shrink-0 rounded-2xl border border-white/12 bg-[#0e0f14]/95 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              <span>{activeCategoryMeta.label} Top 3</span>
              <span>Live Elo</span>
            </div>
            {rankedModels.slice(0, 3).map((m, i) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-mono font-bold text-zinc-400">#{i + 1}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{m.name}</div>
                    <div className="text-[10px] text-zinc-500">
                      ${m.costPerPosterUsd.toFixed(3)} · {m.medianLatencySec}s
                    </div>
                  </div>
                </div>
                <span className="text-sm font-mono font-black text-zinc-100">{m.elo}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Blind Head-to-Head Battle */}
        <section
          id="blind-battle"
          data-testid="arena-battle-section"
          className="rounded-[28px] border border-white/15 bg-[#0e0f14]/95 p-5 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                  Battle {(battleIndex % ARENA_BATTLES.length) + 1} of {ARENA_BATTLES.length}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-mono text-zinc-300">
                  {currentBattle.isSameBriefHeadToHead ? 'Same-Brief Head-to-Head' : 'Live Studio Comparison'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white">{currentBattle.title}</h2>
            </div>

            <button
              type="button"
              data-testid="arena-next-battle-btn"
              onClick={handleNextBattle}
              className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer shrink-0"
            >
              Skip / Next Battle
            </button>
          </div>

          <p className="text-xs sm:text-sm text-zinc-400 bg-black/40 border border-white/[0.06] rounded-xl px-4 py-3 leading-relaxed">
            <span className="font-mono uppercase text-[10px] text-zinc-500 mr-2">Brief:</span>
            {currentBattle.briefPrompt}
          </p>

          {/* Side-by-Side Real Studio Renders */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(
              [
                { side: 'left' as const, label: 'Model A', data: leftSide, delta: revealedVote?.leftDelta },
                { side: 'right' as const, label: 'Model B', data: rightSide, delta: revealedVote?.rightDelta },
              ] as const
            ).map(({ side, label, data, delta }) => {
              const meta = ARENA_MODEL_MAP[data.modelId];
              const isWinner = revealedVote?.outcome === side;

              return (
                <div
                  key={side}
                  data-testid={`arena-card-${side}`}
                  className={`rounded-2xl border overflow-hidden flex flex-col transition-all ${
                    isWinner ? 'border-emerald-400/70 bg-emerald-500/[0.05]' : 'border-white/10 bg-[#08090c]'
                  }`}
                >
                  <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-zinc-200">
                      {revealedVote ? meta.name : label}
                    </span>
                    {revealedVote ? (
                      <div className="flex items-center gap-2 text-[11px] font-mono">
                        <span className="text-zinc-400">${data.costUsd.toFixed(3)}</span>
                        <span className="text-zinc-500">·</span>
                        <span className="text-zinc-400">{data.latencySec}s</span>
                        <span
                          className={`font-bold ${
                            (delta || 0) > 0 ? 'text-emerald-400' : (delta || 0) < 0 ? 'text-rose-400' : 'text-zinc-400'
                          }`}
                        >
                          {(delta || 0) >= 0 ? `+${delta || 0}` : delta} Elo
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                        Identity Hidden Until Vote
                      </span>
                    )}
                  </div>

                  <div className="aspect-[4/3] bg-[#050507] flex items-center justify-center p-2 overflow-hidden">
                    <img
                      src={data.imageUrl}
                      alt={revealedVote ? `${meta.name} — ${data.briefName}` : `${label} blind poster`}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  </div>

                  {revealedVote && (
                    <div className="px-4 py-3 border-t border-white/[0.08] space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-white/10 text-white">QA {data.qaScore}%</span>
                        <span className="px-2 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                          {data.overlaps} overlaps
                        </span>
                        {isWinner && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                            Your Pick
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{data.notes}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Vote Controls / Post-Vote Actions */}
          {!revealedVote ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <button
                type="button"
                data-testid="arena-vote-left"
                disabled={isVoting}
                onClick={() => void handleVote('left')}
                className="py-3 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Model A is Better
              </button>
              <button
                type="button"
                data-testid="arena-vote-tie"
                disabled={isVoting}
                onClick={() => void handleVote('tie')}
                className="py-3 px-4 rounded-xl bg-white/[0.06] hover:bg-white/12 border border-white/15 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Tie / Both Strong
              </button>
              <button
                type="button"
                data-testid="arena-vote-right"
                disabled={isVoting}
                onClick={() => void handleVote('right')}
                className="py-3 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Model B is Better
              </button>
            </div>
          ) : (
            <div
              data-testid="arena-vote-revealed"
              className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10"
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleNextBattle}
                  className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  Next Blind Battle -&gt;
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyVote()}
                  className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copiedVote ? 'Copied for X' : 'Copy Vote for X'}
                </button>
              </div>

              <Link
                to="/editor?tool=assistant"
                className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold transition-colors"
              >
                Open This Brief in Studio
              </Link>
            </div>
          )}
        </section>

        {/* Category Filter Bar + Elo Leaderboard Table */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Live Elo Leaderboard</h2>
              <p className="text-sm text-zinc-400 mt-1">
                Seeded from verified live OpenRouter Studio runs and updated continuously by blind community votes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Arena categories">
              {ARENA_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  data-testid={`arena-cat-${cat.id}`}
                  aria-selected={category === cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    category === cat.id
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-white/[0.05] text-zinc-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/12 bg-[#0e0f14]/95 overflow-x-auto">
            <table data-testid="arena-leaderboard-table" className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  <th className="py-3.5 px-4">#</th>
                  <th className="py-3.5 px-4">Model</th>
                  <th className="py-3.5 px-4">Elo Score</th>
                  <th className="py-3.5 px-4">Win Rate</th>
                  <th className="py-3.5 px-4">AutoFA QA</th>
                  <th className="py-3.5 px-4">Cost / Poster</th>
                  <th className="py-3.5 px-4">Wall Time</th>
                  <th className="py-3.5 px-4 text-right">Votes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {rankedModels.map((m, idx) => (
                  <tr key={m.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-zinc-400">{idx + 1}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{m.name}</span>
                        <span className="text-[10px] text-zinc-500">{m.provider}</span>
                        {m.badge && (
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/10 text-[9px] font-mono text-zinc-300">
                            {m.badge}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      <span className="font-black text-white text-sm">{m.elo}</span>
                      <span className="text-[10px] text-zinc-500 ml-1.5">±{m.baseCi}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-zinc-200">{m.winRate.toFixed(1)}%</td>
                    <td className="py-3.5 px-4 font-mono text-emerald-300">{m.autoFaQaAvg}%</td>
                    <td className="py-3.5 px-4 font-mono text-zinc-200">${m.costPerPosterUsd.toFixed(3)}</td>
                    <td className="py-3.5 px-4 font-mono text-zinc-400">{m.medianLatencySec}s</td>
                    <td className="py-3.5 px-4 font-mono text-zinc-400 text-right">{m.totalVotes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Score vs Cost & Speed Chart + Recent Live Battles */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#0e0f14]/95 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {chartMetric === 'cost' ? 'Elo Score vs. Cost per Editable Poster' : 'Elo Score vs. Generation Time'}
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Top-left is optimal (higher quality at lower cost / latency).
                </p>
              </div>
              <div className="inline-flex p-0.5 rounded-lg bg-black/50 border border-white/10">
                <button
                  type="button"
                  onClick={() => setChartMetric('cost')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    chartMetric === 'cost' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Cost ($)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric('speed')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    chartMetric === 'speed' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Speed (s)
                </button>
              </div>
            </div>

            <svg
              viewBox="0 0 560 250"
              className="w-full h-auto"
              role="img"
              aria-label="Model score versus cost and speed scatter chart"
            >
              {[950, 1020, 1090, 1160, 1210].map((tick) => {
                const y = 215 - ((tick - chartMinElo) / (chartMaxElo - chartMinElo)) * 185;
                return (
                  <g key={tick}>
                    <line x1="52" y1={y} x2="536" y2={y} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 4" />
                    <text x="44" y={y + 4} textAnchor="end" fill="#71717A" fontSize="10" fontFamily="monospace">
                      {tick}
                    </text>
                  </g>
                );
              })}

              <line x1="52" y1="215" x2="536" y2="215" stroke="rgba(255,255,255,0.2)" />
              <text x="294" y="240" textAnchor="middle" fill="#A1A1AA" fontSize="10" fontFamily="monospace">
                {chartMetric === 'cost'
                  ? 'Median USD Cost per Editable Poster ($)'
                  : 'Median Wall-Clock Latency (seconds)'}
              </text>

              {rankedModels.map((m, i) => {
                const xRatio =
                  chartMetric === 'cost'
                    ? Math.min(1, m.costPerPosterUsd / maxCost)
                    : Math.min(1, m.medianLatencySec / maxSpeed);
                const cx = 64 + xRatio * 452;
                const cy =
                  215 -
                  ((Math.max(chartMinElo, Math.min(chartMaxElo, m.elo)) - chartMinElo) / (chartMaxElo - chartMinElo)) *
                    185;
                const fill = i === 0 ? '#FAFAFA' : i === 1 ? '#34D399' : '#A1A1AA';
                return (
                  <g key={m.id}>
                    <circle cx={cx} cy={cy} r={i < 2 ? 7 : 5.5} fill={fill} stroke="#09090B" strokeWidth="2" />
                    <text
                      x={cx}
                      y={cy - 11}
                      textAnchor={cx > 440 ? 'end' : 'middle'}
                      fill="#E4E4E7"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {m.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#0e0f14]/95 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Live Battles Feed</h3>
              <span className="text-[10px] font-mono text-zinc-500">Latest votes</span>
            </div>
            <div className="space-y-2">
              {arenaState.recentVotes.slice(0, 6).map((v) => {
                const leftName = ARENA_MODEL_MAP[v.leftModelId]?.name || v.leftModelId;
                const rightName = ARENA_MODEL_MAP[v.rightModelId]?.name || v.rightModelId;
                return (
                  <div
                    key={v.id}
                    className="rounded-xl border border-white/[0.07] bg-black/35 px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate">
                        <span className={v.outcome === 'left' ? 'text-emerald-300 font-bold' : 'text-zinc-400'}>
                          {leftName}
                        </span>
                        <span className="text-zinc-600 mx-1.5">vs</span>
                        <span className={v.outcome === 'right' ? 'text-emerald-300 font-bold' : 'text-zinc-400'}>
                          {rightName}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-500 truncate">{v.battleTitle}</div>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                      {v.outcome === 'tie' ? 'Tie' : formatRelativeAge(v.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* By Criteria Win-Rate Matrix */}
        <section className="space-y-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-white">By Design Criterion</h2>
            <p className="text-sm text-zinc-400 mt-1">
              Win rate across 7 commercial graphic design criteria. Best-in-row highlighted.
            </p>
          </div>
          <div className="rounded-2xl border border-white/12 bg-[#0e0f14]/95 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[660px] text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-4">Criterion</th>
                  {rankedModels.map((m) => (
                    <th key={m.id} className="py-3 px-3 text-center">
                      {m.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {ARENA_CRITERIA_ROWS.map((row) => {
                  const maxVal = Math.max(...rankedModels.map((m) => m.criteriaWinRates[row.key]));
                  return (
                    <tr key={row.key} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-semibold text-zinc-200">{row.label}</td>
                      {rankedModels.map((m) => {
                        const val = m.criteriaWinRates[row.key];
                        const isBest = val === maxVal;
                        return (
                          <td key={m.id} className="py-3 px-3 text-center font-mono">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md ${
                                isBest ? 'bg-white text-zinc-950 font-bold' : 'text-zinc-400'
                              }`}
                            >
                              {val}%
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Head-to-Head Win Matrix */}
        <section className="space-y-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-white">Head-to-Head Matrix</h2>
            <p className="text-sm text-zinc-400 mt-1">
              How often the row model beat the column model in direct battles.
            </p>
          </div>
          <div className="rounded-2xl border border-white/12 bg-[#0e0f14]/95 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px] text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-4">Model</th>
                  {rankedModels.map((col) => (
                    <th key={col.id} className="py-3 px-3 text-center">
                      {col.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rankedModels.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 px-4 font-bold text-white">{row.name}</td>
                    {rankedModels.map((col) => {
                      if (row.id === col.id) {
                        return (
                          <td key={col.id} className="py-3 px-3 text-center font-mono text-zinc-600">
                            —
                          </td>
                        );
                      }
                      const entry = arenaState.headToHead[`${row.id}::${col.id}`];
                      const pct = entry && entry.total > 0 ? Math.round((entry.wins / entry.total) * 100) : 50;
                      return (
                        <td key={col.id} className="py-3 px-3 text-center font-mono">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md ${
                              pct >= 65
                                ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                                : pct <= 35
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : 'text-zinc-300'
                            }`}
                          >
                            {pct}%
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <MarketingStudioProofStrip />
      </main>
    </MarketingShell>
  );
};
