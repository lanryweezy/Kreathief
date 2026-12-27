/**
 * Cross-Artboard Campaign Consistency & Drift Sync Engine
 *
 * Solves multi-format campaign drift across IG Feed (1:1 / 4:5), 9:16 Reels, 16:9 Banners,
 * A4 Print flyers, and multi-slide carousels ($0 credits, < 5ms deterministic execution):
 *   1. Extracts the Campaign Source of Truth from the Hero Artboard (canonical facts: dates,
 *      times, prices, URLs, phones, emails; display/body fonts; CTA copy & accent color; logo).
 *   2. Audits every sibling artboard across 5 dimensions (Copy/Fact Drift, Typography Drift,
 *      Accent Drift, Logo Presence, and Attention/Contrast Parity) -> Cohesion Score (0-100).
 *   3. Deterministically propagates Hero truth across all siblings while preserving each
 *      sibling's aspect-ratio geometry via `rectifyLayoutGrid` + WCAG contrast verification.
 */

import type { Artboard, ImageLayer, Layer, ShapeLayer, TextLayer } from '../../types';
import { rectifyLayoutGrid } from '../typographyFittingEngine';
import { analyzeArtboardAttention } from './attentionHeatmapEngine';
import { runPostGenerationDesignCritic } from './postGenerationCritic';
import { buildRequirementLedger } from './requirementLedger';

export type DriftCategory =
  | 'fact-drift'
  | 'cta-drift'
  | 'typography-drift'
  | 'accent-drift'
  | 'logo-missing'
  | 'clarity-drop';

export interface CampaignDriftFinding {
  id: string;
  artboardId: string;
  artboardName: string;
  category: DriftCategory;
  severity: 'error' | 'warn';
  message: string;
  autoFixable: boolean;
}

export interface HeroCampaignTruth {
  heroArtboardId: string;
  heroArtboardName: string;
  displayFont: string | null;
  bodyFont: string | null;
  accentColor: string | null;
  ctaText: string | null;
  headlineText: string | null;
  facts: Array<{ kind: string; exactValue: string }>;
  logoLayer: ImageLayer | null;
  heroClarityScore: number;
}

export interface CampaignConsistencyReport {
  cohesionScore: number;
  cohesionGrade: 'Locked' | 'Minor Drift' | 'Out of Sync';
  heroTruth: HeroCampaignTruth;
  auditedSiblingCount: number;
  findings: CampaignDriftFinding[];
  autoFixableCount: number;
}

export interface CampaignSyncOptions {
  syncFactsAndCta?: boolean;
  syncTypography?: boolean;
  syncAccent?: boolean;
  syncLogo?: boolean;
}

function isHeadlineText(layer: TextLayer): boolean {
  if (layer.visible === false) {
    return false;
  }
  return /\b(headline|title|hero|h1)\b/i.test(layer.name || '') || (layer.fontSize || 0) >= 42;
}

function isCtaText(layer: TextLayer): boolean {
  if (layer.visible === false) {
    return false;
  }
  return /\b(cta|button|action)\b/i.test(layer.name || '');
}

function isCtaShape(layer: Layer): layer is ShapeLayer {
  if (layer.type === 'text' || layer.type === 'image' || layer.visible === false) {
    return false;
  }
  return /\b(cta|button|pill|action)\b/i.test(layer.name || '');
}

function isLogoLayer(layer: Layer): layer is ImageLayer {
  return layer.type === 'image' && layer.visible !== false && /\b(logo|brandmark|wordmark)\b/i.test(layer.name || '');
}

function collectBoardTextCorpus(board: Artboard): string {
  return (board.layers || [])
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
    .map((l) => l.text || '')
    .join('\n');
}

export function extractHeroCampaignTruth(hero: Artboard): HeroCampaignTruth {
  const layers = hero.layers || [];
  const textLayers = layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);

  const sortedBySize = [...textLayers].sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));
  const headlineLayer = textLayers.find(isHeadlineText) || sortedBySize[0] || null;
  const bodyLayer =
    textLayers.find((l) => l.id !== headlineLayer?.id && !isCtaText(l) && (l.fontSize || 0) <= 36) ||
    sortedBySize[sortedBySize.length - 1] ||
    null;
  const ctaTextLayer = textLayers.find(isCtaText) || null;
  const ctaShapeLayer = layers.find(isCtaShape) || null;
  const logoLayer = layers.find(isLogoLayer) || null;

  const corpus = collectBoardTextCorpus(hero);
  const ledger = buildRequirementLedger(corpus, []);
  const facts = ledger.facts
    .filter(
      (item) => item.status === 'active' && ['price', 'date', 'time', 'url', 'phone', 'email'].includes(item.kind)
    )
    .map((item) => ({ kind: item.kind, exactValue: item.value }));

  const heroAttention = analyzeArtboardAttention(hero);

  return {
    heroArtboardId: hero.id,
    heroArtboardName: hero.name || 'Hero Artboard',
    displayFont: headlineLayer?.fontFamily || null,
    bodyFont: bodyLayer?.fontFamily || null,
    accentColor: ctaShapeLayer?.color ? ctaShapeLayer.color.toUpperCase() : null,
    ctaText: ctaTextLayer?.text?.trim() || null,
    headlineText: headlineLayer?.text?.trim() || null,
    facts,
    logoLayer: logoLayer ? { ...logoLayer } : null,
    heroClarityScore: heroAttention.clarityScore,
  };
}

/**
 * Audits all sibling artboards against the Hero Artboard's canonical Campaign Source of Truth.
 */
export function auditCampaignConsistency(artboards: Artboard[], heroArtboardId?: string): CampaignConsistencyReport {
  const hero = artboards.find((a) => a.id === heroArtboardId) || artboards[0];
  if (!hero) {
    return {
      cohesionScore: 100,
      cohesionGrade: 'Locked',
      heroTruth: {
        heroArtboardId: '',
        heroArtboardName: '',
        displayFont: null,
        bodyFont: null,
        accentColor: null,
        ctaText: null,
        headlineText: null,
        facts: [],
        logoLayer: null,
        heroClarityScore: 100,
      },
      auditedSiblingCount: 0,
      findings: [],
      autoFixableCount: 0,
    };
  }

  const truth = extractHeroCampaignTruth(hero);
  const siblings = artboards.filter((a) => a.id !== hero.id);
  const findings: CampaignDriftFinding[] = [];

  for (const sib of siblings) {
    const sibLayers = sib.layers || [];
    const sibTextLayers = sibLayers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);
    const sibCorpusLower = collectBoardTextCorpus(sib).toLowerCase();

    // 1. Immutable Fact Drift (prices, dates, times, URLs, phones, emails)
    for (const fact of truth.facts) {
      if (!sibCorpusLower.includes(fact.exactValue.toLowerCase())) {
        findings.push({
          id: `drift_fact_${sib.id}_${fact.kind}_${findings.length}`,
          artboardId: sib.id,
          artboardName: sib.name || sib.id,
          category: 'fact-drift',
          severity: 'error',
          message: `Missing or outdated ${fact.kind} "${fact.exactValue}" from ${truth.heroArtboardName}.`,
          autoFixable: true,
        });
      }
    }

    // 2. CTA Copy Drift
    if (truth.ctaText) {
      const sibCta = sibTextLayers.find(isCtaText);
      if (sibCta && sibCta.text.trim().toLowerCase() !== truth.ctaText.toLowerCase()) {
        findings.push({
          id: `drift_cta_${sib.id}`,
          artboardId: sib.id,
          artboardName: sib.name || sib.id,
          category: 'cta-drift',
          severity: 'warn',
          message: `CTA reads "${sibCta.text.trim()}" instead of Hero CTA "${truth.ctaText}".`,
          autoFixable: true,
        });
      }
    }

    // 3. Typography Drift
    if (truth.displayFont) {
      const sibHeadline =
        sibTextLayers.find(isHeadlineText) ||
        [...sibTextLayers].sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];
      if (sibHeadline && sibHeadline.fontFamily && sibHeadline.fontFamily !== truth.displayFont) {
        findings.push({
          id: `drift_font_${sib.id}`,
          artboardId: sib.id,
          artboardName: sib.name || sib.id,
          category: 'typography-drift',
          severity: 'warn',
          message: `Display font "${sibHeadline.fontFamily}" drifted from Hero "${truth.displayFont}".`,
          autoFixable: true,
        });
      }
    }

    // 4. Accent Color Drift
    if (truth.accentColor) {
      const sibCtaShape = sibLayers.find(isCtaShape);
      if (sibCtaShape && sibCtaShape.color && sibCtaShape.color.toUpperCase() !== truth.accentColor) {
        findings.push({
          id: `drift_accent_${sib.id}`,
          artboardId: sib.id,
          artboardName: sib.name || sib.id,
          category: 'accent-drift',
          severity: 'warn',
          message: `CTA accent ${sibCtaShape.color.toUpperCase()} drifted from Hero ${truth.accentColor}.`,
          autoFixable: true,
        });
      }
    }

    // 5. Missing Logo
    if (truth.logoLayer) {
      const hasSibLogo = sibLayers.some(isLogoLayer);
      if (!hasSibLogo) {
        findings.push({
          id: `drift_logo_${sib.id}`,
          artboardId: sib.id,
          artboardName: sib.name || sib.id,
          category: 'logo-missing',
          severity: 'warn',
          message: `Brand logo "${truth.logoLayer.name}" is missing on ${sib.name || sib.id}.`,
          autoFixable: true,
        });
      }
    }

    // 6. Predictive Attention Clarity Drop
    const sibAttention = analyzeArtboardAttention(sib);
    if (sibAttention.clarityScore < truth.heroClarityScore - 14) {
      findings.push({
        id: `drift_clarity_${sib.id}`,
        artboardId: sib.id,
        artboardName: sib.name || sib.id,
        category: 'clarity-drop',
        severity: 'warn',
        message: `1.7s clarity dropped to ${sibAttention.clarityScore}/100 (Hero is ${truth.heroClarityScore}/100).`,
        autoFixable: false,
      });
    }
  }

  let penalty = 0;
  for (const f of findings) {
    penalty += f.severity === 'error' ? 14 : 7;
  }
  const cohesionScore = Math.max(20, Math.min(100, 100 - penalty));
  const cohesionGrade: CampaignConsistencyReport['cohesionGrade'] =
    cohesionScore >= 90 ? 'Locked' : cohesionScore >= 72 ? 'Minor Drift' : 'Out of Sync';

  return {
    cohesionScore,
    cohesionGrade,
    heroTruth: truth,
    auditedSiblingCount: siblings.length,
    findings,
    autoFixableCount: findings.filter((f) => f.autoFixable).length,
  };
}

/**
 * Deterministically syncs Hero facts, CTA text, typography pair, CTA accent color, and missing
 * logo across all sibling artboards while preserving each sibling's aspect-ratio geometry.
 */
export function syncCampaignToHero(
  artboards: Artboard[],
  heroArtboardId?: string,
  options: CampaignSyncOptions = {}
): { artboards: Artboard[]; syncedArtboardIds: string[]; summary: string } {
  const hero = artboards.find((a) => a.id === heroArtboardId) || artboards[0];
  if (!hero || artboards.length <= 1) {
    return {
      artboards,
      syncedArtboardIds: [],
      summary: 'Only one artboard present; nothing to sync across siblings.',
    };
  }

  const syncFactsAndCta = options.syncFactsAndCta !== false;
  const syncTypography = options.syncTypography !== false;
  const syncAccent = options.syncAccent !== false;
  const syncLogo = options.syncLogo !== false;

  const truth = extractHeroCampaignTruth(hero);
  const syncedArtboardIds: string[] = [];

  const nextArtboards = artboards.map((board) => {
    if (board.id === hero.id) {
      return board;
    }

    const W = Math.max(300, board.width || 1080);
    const H = Math.max(300, board.height || 1350);
    let mutated = false;

    const sibLedger = buildRequirementLedger(collectBoardTextCorpus(board), []);

    let layers: Layer[] = (board.layers || []).map((layer) => {
      if (layer.type === 'text' && layer.visible !== false) {
        let updated: TextLayer = { ...layer };

        // Sync typography family
        if (syncTypography) {
          if (isHeadlineText(updated) && truth.displayFont && updated.fontFamily !== truth.displayFont) {
            updated = { ...updated, fontFamily: truth.displayFont };
            mutated = true;
          } else if (
            !isHeadlineText(updated) &&
            !isCtaText(updated) &&
            truth.bodyFont &&
            updated.fontFamily !== truth.bodyFont
          ) {
            updated = { ...updated, fontFamily: truth.bodyFont };
            mutated = true;
          }
        }

        // Sync CTA text
        if (syncFactsAndCta && isCtaText(updated) && truth.ctaText && updated.text.trim() !== truth.ctaText) {
          updated = { ...updated, text: truth.ctaText };
          mutated = true;
        }

        // Sync outdated fact tokens of matching kind (e.g., old price -> hero price, old date -> hero date)
        if (syncFactsAndCta && truth.facts.length > 0) {
          let nextText = updated.text;
          for (const heroFact of truth.facts) {
            if (nextText.toLowerCase().includes(heroFact.exactValue.toLowerCase())) {
              continue;
            }
            const matchingOldFact = sibLedger.facts.find(
              (item) =>
                item.kind === heroFact.kind &&
                item.value.toLowerCase() !== heroFact.exactValue.toLowerCase() &&
                nextText.includes(item.value)
            );
            if (matchingOldFact) {
              nextText = nextText.replace(matchingOldFact.value, heroFact.exactValue);
            }
          }
          if (nextText !== updated.text) {
            updated = { ...updated, text: nextText };
            mutated = true;
          }
        }

        return updated;
      }

      // Sync CTA accent color
      if (syncAccent && truth.accentColor && isCtaShape(layer)) {
        if ((layer.color || '').toUpperCase() !== truth.accentColor) {
          mutated = true;
          return { ...layer, color: truth.accentColor };
        }
      }

      return layer;
    });

    // Ensure missing facts are appended into the footer/metadata text layer or a clean safe-zone line
    if (syncFactsAndCta && truth.facts.length > 0) {
      const updatedCorpusLower = layers
        .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
        .map((l) => l.text || '')
        .join('\n')
        .toLowerCase();

      const stillMissing = truth.facts.filter((f) => !updatedCorpusLower.includes(f.exactValue.toLowerCase()));
      if (stillMissing.length > 0) {
        const missingLine = stillMissing.map((f) => f.exactValue).join('  |  ');
        const footerIdx = layers.findIndex(
          (l) => l.type === 'text' && /\b(footer|meta|date|detail|subhead|body)\b/i.test(l.name || '')
        );
        if (footerIdx >= 0) {
          const fl = layers[footerIdx] as TextLayer;
          layers[footerIdx] = { ...fl, text: `${fl.text}  |  ${missingLine}` };
        } else {
          const fSize = Math.max(15, Math.round(W * 0.02));
          const injected: TextLayer = {
            id: `sync_fact_${board.id}_${Date.now()}`,
            type: 'text',
            name: 'Synced Campaign Details',
            text: missingLine,
            x: Math.round(W * 0.06),
            y: Math.round(H * 0.91),
            width: Math.round(W * 0.88),
            height: Math.round(fSize * 1.8),
            rotation: 0,
            opacity: 0.92,
            locked: false,
            visible: true,
            fontSize: fSize,
            fontFamily: truth.bodyFont || 'Inter',
            fontWeight: '600',
            fontStyle: 'normal',
            textDecoration: 'none',
            textAlign: 'left',
            color: '#FFFFFF',
            letterSpacing: 0.4,
            lineHeight: 1.25,
            textTransform: 'none',
          };
          layers = [...layers, injected];
        }
        mutated = true;
      }
    }

    // Clone missing logo into top-right safe zone
    if (syncLogo && truth.logoLayer && !layers.some(isLogoLayer)) {
      const logoW = Math.min(Math.round(W * 0.16), Math.max(72, truth.logoLayer.width || 120));
      const aspect = (truth.logoLayer.height || 60) / Math.max(1, truth.logoLayer.width || 120);
      const logoH = Math.max(28, Math.round(logoW * aspect));
      const clonedLogo: ImageLayer = {
        ...truth.logoLayer,
        id: `sync_logo_${board.id}_${Date.now()}`,
        x: Math.round(W - logoW - W * 0.06),
        y: Math.round(H * 0.05),
        width: logoW,
        height: logoH,
      };
      layers = [...layers, clonedLogo];
      mutated = true;
    }

    if (!mutated) {
      return board;
    }

    syncedArtboardIds.push(board.id);
    const rectified = rectifyLayoutGrid(layers, { width: W, height: H });
    const critiqued = runPostGenerationDesignCritic(
      { ...board, layers: rectified.layers },
      { minBodyContrast: 4.5, minHeadingContrast: 4.5 }
    );
    return critiqued.artboard;
  });

  return {
    artboards: nextArtboards,
    syncedArtboardIds,
    summary:
      syncedArtboardIds.length > 0
        ? `Synced ${syncedArtboardIds.length} sibling artboard(s) to "${truth.heroArtboardName}" (facts, CTA, typography, accent, logo) at $0 credits.`
        : `All ${artboards.length - 1} sibling artboard(s) are already locked to "${truth.heroArtboardName}".`,
  };
}
