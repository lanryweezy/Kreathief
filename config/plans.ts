export type BillingCurrency = 'USD' | 'EUR' | 'NGN';

export interface CreditPackConfig {
  id: 'credit_topup_mini' | 'credit_pack' | 'credit_topup_bulk';
  name: string;
  badge?: string;
  credits: number;
  priceUsd: number;
  priceEur: number;
  priceNgn: number;
  stripePriceKey: 'price_credit_topup_mini' | 'price_credit_pack' | 'price_credit_topup_bulk';
  paystackTier: 'credit_topup_mini' | 'credit_pack' | 'credit_topup_bulk';
  description: string;
}

export const CREDIT_PACKS: CreditPackConfig[] = [
  {
    id: 'credit_topup_mini',
    name: 'Starter Top-Up',
    credits: 200,
    priceUsd: 5,
    priceEur: 5,
    priceNgn: 3500,
    stripePriceKey: 'price_credit_topup_mini',
    paystackTier: 'credit_topup_mini',
    description: 'Low-friction pay-as-you-go boost for weekend drops, flyers, and quick cutouts. Credits never expire.',
  },
  {
    id: 'credit_pack',
    name: 'Creator Credit Pack',
    badge: 'Best Value',
    credits: 1000,
    priceUsd: 12,
    priceEur: 11,
    priceNgn: 15000,
    stripePriceKey: 'price_credit_pack',
    paystackTier: 'credit_pack',
    description:
      '1,000 rollover AI credits for full client campaigns, AI retouching, and mockup staging. No subscription.',
  },
  {
    id: 'credit_topup_bulk',
    name: 'Studio Bulk Pack',
    badge: 'Agency Scale',
    credits: 2500,
    priceUsd: 25,
    priceEur: 23,
    priceNgn: 25000,
    stripePriceKey: 'price_credit_topup_bulk',
    paystackTier: 'credit_topup_bulk',
    description: 'High-volume credit reserve built for print shops, creative studios, and eCommerce brands.',
  },
];

export function formatBillingPrice(amount: number, currency: BillingCurrency): string {
  if (currency === 'NGN') {
    return `NGN ${amount.toLocaleString('en-US')}`;
  }
  if (currency === 'EUR') {
    return `EUR ${amount.toLocaleString('en-US')}`;
  }
  return `$${amount.toLocaleString('en-US')}`;
}

export interface PlanConfig {
  id: 'free' | 'pro' | 'team';
  name: string;
  badge?: string;
  description: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  monthlyPriceEur: number;
  annualPriceEur: number;
  monthlyPriceNgn: number;
  annualPriceNgn: number;
  paystackMonthlyKobo: number;
  paystackAnnualKobo: number;
  monthlyCredits: number;
  maxProjects: number | 'Unlimited';
  storageGb: number;
  features: string[];
  ctaText: string;
  popular?: boolean;
}

export const PLATFORM_METRICS = {
  activeCreatorsCount: 10000,
  activeCreatorsLabel: '10,000+',
  generationsRunCount: 2500000,
  projectsSavedCount: 850000,
  workflowTimeSavedPercent: 73,
} as const;

export const PLANS: Record<'free' | 'pro' | 'team', PlanConfig> = {
  free: {
    id: 'free',
    name: 'Starter',
    description: 'Every pro design & export tool free forever — pay only when you need more AI credits.',
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    monthlyPriceEur: 0,
    annualPriceEur: 0,
    monthlyPriceNgn: 0,
    annualPriceNgn: 0,
    paystackMonthlyKobo: 0,
    paystackAnnualKobo: 0,
    monthlyCredits: 50,
    maxProjects: 'Unlimited',
    storageGb: 5.0,
    features: [
      'Unlimited canvas projects, Brand Kits & custom font uploads (.ttf, .otf, .woff2)',
      '12-Angle Static Ad Batch Studio (4:5, 1:1, 9:16 + Meta Ads CSV) & 1-Click Launch Drop',
      '200 Studio 3D Mascots (Tech, Lagos/Africa, Holidays, Objects) + 450GSM Streetwear Mockups',
      'All Pro Exports Free: Transparent PNG, 4K, SVG, CMYK Print PDF, PSD & Motion.md MP4',
      'Live Remote MCP Server (/api/mcp — 30 tools for Claude, ChatGPT, Cursor & 6-Bot teams)',
      '50 AI credits/mo included (1-5 credits per AI action) — full commercial license, zero watermarks',
    ],
    ctaText: 'Start Free',
    popular: false,
  },
  pro: {
    id: 'pro',
    name: 'Studio Pro',
    badge: 'Most Popular',
    description: 'High-volume AI generation, neural photo retouching, and priority GPU rendering.',
    monthlyPriceUsd: 19,
    annualPriceUsd: 15,
    monthlyPriceEur: 17,
    annualPriceEur: 14,
    monthlyPriceNgn: 28500,
    annualPriceNgn: 23750,
    paystackMonthlyKobo: 2850000,
    paystackAnnualKobo: 28500000,
    monthlyCredits: 500,
    maxProjects: 'Unlimited',
    storageGb: 20.0,
    features: [
      '500 fast-queue AI credits/mo with Claude Opus 5.6, Sonnet 5.6 & GPT-6.3 Astra routing',
      'AI Background Removal, Precision Soft-Feathered Eraser & Generative Inpainting',
      'AI Auto-Upscale to 300+ DPI, 450GSM Multi-Colorway Lookbooks & AI Video Reels',
      'Priority GPU rendering queue & full MCP cloud workspace sync',
      '20 GB cloud asset sync across devices + flexible rollover credit packs',
      'Everything in Starter included forever',
    ],
    ctaText: 'Unlock Studio Pro',
    popular: true,
  },
  team: {
    id: 'team',
    name: 'Team Studio',
    badge: 'Coming Soon',
    description: 'Multiplayer collaboration, shared workspaces, and 2,000 monthly AI credits for studios.',
    monthlyPriceUsd: 49,
    annualPriceUsd: 39,
    monthlyPriceEur: 45,
    annualPriceEur: 36,
    monthlyPriceNgn: 73500,
    annualPriceNgn: 58500,
    paystackMonthlyKobo: 7350000,
    paystackAnnualKobo: 70200000,
    monthlyCredits: 2000,
    maxProjects: 'Unlimited',
    storageGb: 100.0,
    features: [
      'Everything in Studio Pro included',
      '2,000 fast-queue AI credits/mo',
      'Shared workspace asset & component libraries (in development)',
      'Team role permissions & approval audit logs (in development)',
      '100 GB cloud storage & priority studio support',
    ],
    ctaText: 'Join Team Waitlist',
    popular: false,
  },
};

export const PLAN_LIST: PlanConfig[] = [PLANS.free, PLANS.pro, PLANS.team];
