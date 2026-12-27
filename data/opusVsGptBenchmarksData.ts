/**
 * Verified Live GUI Benchmark Telemetry: Claude Opus 5.6 vs GPT-6.3 Astra on Kreathief Studio
 * (Pillar 4, Item 31 — powers `/benchmarks` viral SEO & X comparison page)
 */

export interface BenchmarkRunRow {
  briefNumber: number;
  title: string;
  domain: string;
  status: 'live-h2h' | 'live-opus' | 'queued';
  opus56?: {
    qaScore: number;
    overlaps: number;
    wallTimeSec: number;
    promptTokens: number;
    reasoningPct: number;
    costUsd: number;
    notes: string;
  };
  gpt63Astra?: {
    qaScore: number;
    overlaps: number;
    wallTimeSec: number;
    promptTokens: number;
    reasoningPct: number;
    costUsd: number;
    notes: string;
  };
  winner?: 'GPT-6.3 Astra' | 'Claude Opus 5.6' | 'Pending Live Run';
}

export const BENCHMARK_HEADLINE_METRICS = {
  promptCompressionFactor: '5.3x - 8.6x',
  wallClockSpeedup: '3.0x faster (93s -> 30.8s)',
  postFixOpusCostUsd: 0.076,
  postFixGpt63CostUsd: 0.107,
  tieredRouterSavingsPct: 74,
  completedLiveRenders: 4,
  totalBenchmarkBriefs: 10,
} as const;

export const OPUS_VS_GPT_10_BRIEF_MATRIX: BenchmarkRunRow[] = [
  {
    briefNumber: 1,
    title: 'Maison Noir — Eau De Cedre',
    domain: 'Swiss Modernist Luxury Perfume',
    status: 'live-h2h',
    opus56: {
      qaScore: 87,
      overlaps: 2,
      wallTimeSec: 35.5,
      promptTokens: 3640,
      reasoningPct: 38,
      costUsd: 0.076,
      notes: 'Strong editorial micro-copy & instant Supabase 3D bottle hydration (0 Fal calls); repeated subhead once.',
    },
    gpt63Astra: {
      qaScore: 93,
      overlaps: 0,
      wallTimeSec: 36.9,
      promptTokens: 2227,
      reasoningPct: 3.9,
      costUsd: 0.107,
      notes:
        'Razor-clean Swiss grid, burnt vermilion corner marker, full-width 2px rule, 0 overlaps, only 77 reasoning tokens.',
    },
    winner: 'GPT-6.3 Astra',
  },
  {
    briefNumber: 2,
    title: 'Street Heart 450GSM Heavyweight Drop',
    domain: 'Streetwear Capsule Launch',
    status: 'live-opus',
    opus56: {
      qaScore: 86,
      overlaps: 1,
      wallTimeSec: 35.8,
      promptTokens: 3642,
      reasoningPct: 39,
      costUsd: 0.079,
      notes: '4/4 brief facts kept, zero metadata leak, grounded live Supabase heavyweight hoodie cutout.',
    },
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 3,
    title: 'Payflow Africa B2B Fintech Ad',
    domain: 'Cross-Border Fintech Settlement',
    status: 'live-opus',
    opus56: {
      qaScore: 80,
      overlaps: 0,
      wallTimeSec: 30.8,
      promptTokens: 3615,
      reasoningPct: 42,
      costUsd: 0.076,
      notes: 'Fastest post-fix wall clock (30.8s), 0 overlaps, 4/4 facts retained cleanly.',
    },
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 4,
    title: 'Lagos Midnight Sessions',
    domain: 'Afrobeats Nightlife Flyer',
    status: 'queued',
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 5,
    title: 'Kano Roasters Single-Origin',
    domain: 'Artisan Coffee Packaging Poster',
    status: 'queued',
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 6,
    title: 'Night Of Grace Revival',
    domain: 'Church & Gospel Event Flyer',
    status: 'queued',
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 7,
    title: 'Ikoyi Waterfront Duplex',
    domain: 'Luxury Real Estate Campaign',
    status: 'queued',
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 8,
    title: 'Apex Digital Diagnostics',
    domain: 'Medical / Health-Tech Ad (SimReady 3D)',
    status: 'queued',
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 9,
    title: 'Swift Freight West Africa',
    domain: 'Logistics & Cargo Ad (SimReady 3D)',
    status: 'queued',
    winner: 'Pending Live Run',
  },
  {
    briefNumber: 10,
    title: 'Creator 30-Day Studio Build',
    domain: 'High-CTR YouTube Thumbnail',
    status: 'queued',
    winner: 'Pending Live Run',
  },
];
