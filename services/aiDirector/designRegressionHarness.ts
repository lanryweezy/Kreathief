/**
 * Automated AI Design Regression Harness — NVIDIA AutoFA Pattern (Pillar 4, Item 32)
 *
 * Runs an automated suite of 20 real commercial design briefs after prompt or layout engine changes:
 *   1. Checks geometric text-on-text overlap counts
 *   2. Checks safe margin clipping (layers bleeding past canvas bounds)
 *   3. Checks brief fact retention (key brand/date/offer tokens kept on canvas)
 *   4. Checks typography hierarchy ratio (headline vs body contrast)
 *   5. Checks Brand Kit DNA compliance when a Brand Kit is supplied
 *   6. Clusters recurring failure patterns (AutoFA pattern) into actionable diagnostic signatures
 */

import type { BrandKit, Layer, TextLayer } from '../../types';
import { generateThreeCreativeDirections, type CreativeDirectionId } from './creativeDirectionsEngine';
import { extractBrandKitFonts } from './strictBrandDnaLock';

export interface RegressionBriefCase {
  id: string;
  domain: string;
  prompt: string;
  requiredFacts: string[];
  preferredDirection: CreativeDirectionId;
}

export interface RegressionFailureSignature {
  code: 'TEXT_OVERLAP' | 'MARGIN_BLEED' | 'MISSING_BRIEF_FACT' | 'WEAK_TYPE_HIERARCHY' | 'BRAND_DNA_VIOLATION';
  count: number;
  affectedBriefIds: string[];
  remediation: string;
}

export interface RegressionBriefResult {
  briefId: string;
  domain: string;
  passed: boolean;
  score: number;
  overlapCount: number;
  bleedCount: number;
  factRetentionRatio: number;
  hierarchyRatio: number;
  failureCodes: RegressionFailureSignature['code'][];
}

export interface DesignRegressionReport {
  totalBriefs: number;
  passedBriefs: number;
  passRatePct: number;
  avgScore: number;
  totalOverlaps: number;
  failureClusters: RegressionFailureSignature[];
  results: RegressionBriefResult[];
}

export const BENCHMARK_20_REGRESSION_BRIEFS: RegressionBriefCase[] = [
  {
    id: 'b01',
    domain: 'luxury-perfume',
    prompt: 'MAISON NOIR Eau De Cedre Paris Tokyo Lagos luxury fragrance launch',
    requiredFacts: ['MAISON', 'NOIR'],
    preferredDirection: 'swiss-editorial',
  },
  {
    id: 'b02',
    domain: 'streetwear-drop',
    prompt: 'STREET HEART 450GSM Heavyweight Hoodie Capsule Drop 004 Lagos',
    requiredFacts: ['STREET', 'HEART'],
    preferredDirection: 'bold-streetwear',
  },
  {
    id: 'b03',
    domain: 'fintech-b2b',
    prompt: 'PAYFLOW AFRICA Instant Cross-Border Settlement In 12 Currencies',
    requiredFacts: ['PAYFLOW', 'AFRICA'],
    preferredDirection: 'swiss-editorial',
  },
  {
    id: 'b04',
    domain: 'church-event',
    prompt: 'NIGHT OF GRACE Worship Revival Friday 7PM Main Auditorium',
    requiredFacts: ['NIGHT', 'GRACE'],
    preferredDirection: 'luxury-minimal',
  },
  {
    id: 'b05',
    domain: 'club-nightlife',
    prompt: 'MIDNIGHT SESSIONS Afrobeats Rooftop Party Victoria Island Saturday',
    requiredFacts: ['MIDNIGHT', 'SESSIONS'],
    preferredDirection: 'bold-streetwear',
  },
  {
    id: 'b06',
    domain: 'specialty-coffee',
    prompt: 'KANO ROASTERS Single Origin Espresso Arabica Cold Brew Launch',
    requiredFacts: ['KANO', 'ROASTERS'],
    preferredDirection: 'luxury-minimal',
  },
  {
    id: 'b07',
    domain: 'medical-clinic',
    prompt: 'APEX DIAGNOSTICS 24/7 Digital X-Ray And Clinical Wellness Center',
    requiredFacts: ['APEX', 'DIAGNOSTICS'],
    preferredDirection: 'swiss-editorial',
  },
  {
    id: 'b08',
    domain: 'automotive-garage',
    prompt: 'TORQUE LAB Precision Engine Tuning Brake Service Lagos Garage',
    requiredFacts: ['TORQUE', 'LAB'],
    preferredDirection: 'bold-streetwear',
  },
  {
    id: 'b09',
    domain: 'logistics-cargo',
    prompt: 'SWIFT FREIGHT Same-Day Warehouse Pallet Fulfillment West Africa',
    requiredFacts: ['SWIFT', 'FREIGHT'],
    preferredDirection: 'swiss-editorial',
  },
  {
    id: 'b10',
    domain: 'youtube-creator',
    prompt: 'HOW I BUILT A DESIGN STUDIO IN 30 DAYS Zero Budget Creator Story',
    requiredFacts: ['BUILT', 'DESIGN'],
    preferredDirection: 'bold-streetwear',
  },
  {
    id: 'b11',
    domain: 'real-estate',
    prompt: 'IKOYI RESIDENCES Waterfront 5-Bedroom Duplex Private Viewing',
    requiredFacts: ['IKOYI', 'RESIDENCES'],
    preferredDirection: 'luxury-minimal',
  },
  {
    id: 'b12',
    domain: 'beauty-skincare',
    prompt: 'SOLA BOTANICALS Vitamin C Glow Serum Cold Pressed Skincare',
    requiredFacts: ['SOLA', 'BOTANICALS'],
    preferredDirection: 'luxury-minimal',
  },
  {
    id: 'b13',
    domain: 'sports-matchday',
    prompt: 'EAGLES MATCHDAY Championship Finals Sunday 8PM Live Arena',
    requiredFacts: ['EAGLES', 'MATCHDAY'],
    preferredDirection: 'bold-streetwear',
  },
  {
    id: 'b14',
    domain: 'wedding-editorial',
    prompt: 'ADAEZE & TUNDE Traditional Engagement Gala Lekki December 2027',
    requiredFacts: ['ADAEZE', 'TUNDE'],
    preferredDirection: 'luxury-minimal',
  },
  {
    id: 'b15',
    domain: 'saas-launch',
    prompt: 'SIGNALOPS Real-Time Infrastructure Monitoring Zero Downtime Alerts',
    requiredFacts: ['SIGNALOPS', 'INFRASTRUCTURE'],
    preferredDirection: 'swiss-editorial',
  },
  {
    id: 'b16',
    domain: 'food-qsr',
    prompt: 'SMOKY JOLLOF & SUYA Weekend Grill Platter Free Island Delivery',
    requiredFacts: ['SMOKY', 'JOLLOF'],
    preferredDirection: 'bold-streetwear',
  },
  {
    id: 'b17',
    domain: 'conference-summit',
    prompt: 'AFRICA TECH FOUNDERS SUMMIT 2027 Keynote Speakers Tickets Open',
    requiredFacts: ['AFRICA', 'TECH'],
    preferredDirection: 'swiss-editorial',
  },
  {
    id: 'b18',
    domain: 'podcast-cover',
    prompt: 'FOUNDER UNFILTERED Weekly Stories On Building Bootstrapped AI',
    requiredFacts: ['FOUNDER', 'UNFILTERED'],
    preferredDirection: 'bold-streetwear',
  },
  {
    id: 'b19',
    domain: 'eco-packaging',
    prompt: 'TERRA CRAFT 100% Compostable Shipping Boxes For Modern D2C Brands',
    requiredFacts: ['TERRA', 'CRAFT'],
    preferredDirection: 'swiss-editorial',
  },
  {
    id: 'b20',
    domain: 'book-launch',
    prompt: 'SYSTEMS OF TASTE Editorial Monograph Hardcover Release 2027',
    requiredFacts: ['SYSTEMS', 'TASTE'],
    preferredDirection: 'luxury-minimal',
  },
];

function rectsOverlap(a: Layer, b: Layer): boolean {
  const pad = 2;
  const ax1 = a.x + pad;
  const ay1 = a.y + pad;
  const ax2 = a.x + Math.max(10, a.width) - pad;
  const ay2 = a.y + Math.max(10, a.height) - pad;
  const bx1 = b.x + pad;
  const by1 = b.y + pad;
  const bx2 = b.x + Math.max(10, b.width) - pad;
  const by2 = b.y + Math.max(10, b.height) - pad;
  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
}

export function auditDesignLayers(
  layers: Layer[],
  requiredFacts: string[],
  options: { width?: number; height?: number; brandKit?: BrandKit | null } = {}
): Omit<RegressionBriefResult, 'briefId' | 'domain'> {
  const W = options.width || 1080;
  const H = options.height || 1350;
  const textLayers = layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);

  let overlapCount = 0;
  for (let i = 0; i < textLayers.length; i++) {
    for (let j = i + 1; j < textLayers.length; j++) {
      if (rectsOverlap(textLayers[i], textLayers[j])) {
        overlapCount += 1;
      }
    }
  }

  let bleedCount = 0;
  for (const t of textLayers) {
    if (t.x < 0 || t.y < 0 || t.x + t.width > W + 4 || t.y + t.height > H + 4) {
      bleedCount += 1;
    }
  }

  const combinedText = textLayers
    .map((t) => t.text || '')
    .join(' ')
    .toUpperCase();
  const keptFacts = requiredFacts.filter((f) => combinedText.includes(f.toUpperCase())).length;
  const factRetentionRatio = requiredFacts.length > 0 ? keptFacts / requiredFacts.length : 1;

  const fontSizes = textLayers.map((t) => t.fontSize || 16).sort((a, b) => b - a);
  const maxFont = fontSizes[0] || 24;
  const minFont = fontSizes[fontSizes.length - 1] || 16;
  const hierarchyRatio = Number((maxFont / Math.max(1, minFont)).toFixed(2));

  const failureCodes: RegressionFailureSignature['code'][] = [];
  if (overlapCount > 0) {
    failureCodes.push('TEXT_OVERLAP');
  }
  if (bleedCount > 0) {
    failureCodes.push('MARGIN_BLEED');
  }
  if (factRetentionRatio < 1) {
    failureCodes.push('MISSING_BRIEF_FACT');
  }
  if (hierarchyRatio < 1.8) {
    failureCodes.push('WEAK_TYPE_HIERARCHY');
  }
  if (options.brandKit) {
    const kitFonts = extractBrandKitFonts(options.brandKit);
    const allowedFonts = new Set([kitFonts.heading, kitFonts.body]);
    const hasOffBrandFont = textLayers.some((t) => !allowedFonts.has(t.fontFamily));
    if (hasOffBrandFont) {
      failureCodes.push('BRAND_DNA_VIOLATION');
    }
  }

  let score = 100;
  score -= overlapCount * 18;
  score -= bleedCount * 12;
  score -= Math.round((1 - factRetentionRatio) * 30);
  if (hierarchyRatio < 1.8) {
    score -= 10;
  }
  if (failureCodes.includes('BRAND_DNA_VIOLATION')) {
    score -= 15;
  }
  score = Math.max(0, Math.min(100, score));

  return {
    passed: failureCodes.length === 0 && score >= 85,
    score,
    overlapCount,
    bleedCount,
    factRetentionRatio: Number(factRetentionRatio.toFixed(2)),
    hierarchyRatio,
    failureCodes,
  };
}

const REMEDIATION_BY_CODE: Record<RegressionFailureSignature['code'], string> = {
  TEXT_OVERLAP: 'Increase vertical stack gap in layout solver or enforce typographyFittingEngine box reflow.',
  MARGIN_BLEED: 'Clamp text box width to canvasWidth - 144px safe margin before emission.',
  MISSING_BRIEF_FACT: 'Preserve headline/subhead entity tokens verbatim inside brief extraction step.',
  WEAK_TYPE_HIERARCHY: 'Enforce >= 2.2x display-to-body font size ratio across all archetypes.',
  BRAND_DNA_VIOLATION: 'Run enforceStrictBrandDna() post-pass before mounting generated layers.',
};

/**
 * Runs the full 20-brief Automated AI Design Regression Harness and outputs AutoFA failure clusters.
 */
export function runAutomatedDesignRegressionHarness(
  options: {
    briefs?: RegressionBriefCase[];
    brandKit?: BrandKit | null;
  } = {}
): DesignRegressionReport {
  const briefs = options.briefs || BENCHMARK_20_REGRESSION_BRIEFS;
  const results: RegressionBriefResult[] = [];
  const clusterMap = new Map<RegressionFailureSignature['code'], string[]>();

  for (const brief of briefs) {
    const concepts = generateThreeCreativeDirections(brief.prompt, {
      width: 1080,
      height: 1350,
      brandKit: options.brandKit || null,
      strictBrandLock: Boolean(options.brandKit),
    });
    const chosen = concepts.find((c) => c.id === brief.preferredDirection) || concepts[0];
    const audit = auditDesignLayers(chosen.layers, brief.requiredFacts, {
      width: 1080,
      height: 1350,
      brandKit: options.brandKit || null,
    });
    for (const code of audit.failureCodes) {
      const list = clusterMap.get(code) || [];
      list.push(brief.id);
      clusterMap.set(code, list);
    }
    results.push({
      briefId: brief.id,
      domain: brief.domain,
      ...audit,
    });
  }

  const passedBriefs = results.filter((r) => r.passed).length;
  const totalOverlaps = results.reduce((sum, r) => sum + r.overlapCount, 0);
  const avgScore = Number((results.reduce((sum, r) => sum + r.score, 0) / Math.max(1, results.length)).toFixed(1));
  const failureClusters: RegressionFailureSignature[] = Array.from(clusterMap.entries())
    .map(([code, affectedBriefIds]) => ({
      code,
      count: affectedBriefIds.length,
      affectedBriefIds,
      remediation: REMEDIATION_BY_CODE[code],
    }))
    .sort((a, b) => b.count - a.count);

  return {
    totalBriefs: results.length,
    passedBriefs,
    passRatePct: Number(((passedBriefs / Math.max(1, results.length)) * 100).toFixed(1)),
    avgScore,
    totalOverlaps,
    failureClusters,
    results,
  };
}
