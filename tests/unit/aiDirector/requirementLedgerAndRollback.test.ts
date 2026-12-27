import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  buildRequirementLedger,
  enforceLedgerOnLayers,
  formatLedgerDirectiveForPrompt,
  verifyLayersAgainstLedger,
} from '../../../services/aiDirector/requirementLedger';
import {
  CanvasCheckpointManager,
  scoreLayoutGeometryAndBalance,
} from '../../../services/aiDirector/canvasCheckpointRollback';
import { generateStudioMasterpieceVariant } from '../../../services/aiDirector/studioMasterpieceEngine';
import type { ImageLayer, Layer, TextLayer } from '../../../types';

const mockGenerateImage = vi.fn();
const mockDecomposeLayers = vi.fn();

vi.mock('../../../services/aiModelsService', () => ({
  aiModelsService: {
    generateImageFromEndpoint: (...args: unknown[]) => mockGenerateImage(...args),
    decomposeImageIntoLayers: (...args: unknown[]) => mockDecomposeLayers(...args),
  },
}));

vi.mock('../../../services/assetPersistenceService', () => ({
  persistTemporaryMediaUrl: vi.fn(async (url: string) => url),
}));

vi.mock('../../../services/aiRetypeService', () => ({
  identifyFontsAndTextInImage: vi.fn(async () => []),
  eraseRasterTextWithNB3: vi.fn(async (url: string) => url),
  buildEditableTextLayersFromRetype: vi.fn(() => []),
}));

function makeText(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.id,
    x: 80,
    y: 120,
    width: 600,
    height: 70,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 48,
    fontFamily: 'Space Grotesk',
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#FFFFFF',
    letterSpacing: 0,
    lineHeight: 1.15,
    ...overrides,
  };
}

function makeLogo(x: number, y: number): ImageLayer {
  return {
    id: 'brand_logo_1',
    type: 'image',
    name: 'Brand Logo',
    src: 'https://cdn.example.com/logo.png',
    x,
    y,
    width: 120,
    height: 48,
    rotation: 0,
    opacity: 1,
    locked: true,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      blur: 0,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
    skewX: 0,
    skewY: 0,
  };
}

describe('Sprint 4.5 / 5 Core: Stateful Requirement Ledger (LedgerSVG)', () => {
  it('extracts prices, dates, times, phones, URLs, quotes, and forbidden terms across multi-turn edits', () => {
    const turn1 = buildRequirementLedger(
      'Create a flyer for "DETTY NIGHT LAGOS" on Dec 31, 2026 at 9:00 PM. Tickets ₦25,000. Call +234 813 750 2933 or visit kreathief.com. Avoid purple.',
      [makeLogo(72, 64)]
    );

    expect(turn1.turn).toBe(1);
    expect(turn1.facts.some((f) => f.kind === 'quoted_copy' && f.value === 'DETTY NIGHT LAGOS')).toBe(true);
    expect(turn1.facts.some((f) => f.kind === 'price' && f.value.includes('25,000'))).toBe(true);
    expect(turn1.facts.some((f) => f.kind === 'date' && /Dec 31/i.test(f.value))).toBe(true);
    expect(turn1.facts.some((f) => f.kind === 'time' && /9:00 PM/i.test(f.value))).toBe(true);
    expect(turn1.facts.some((f) => f.kind === 'phone')).toBe(true);
    expect(turn1.facts.some((f) => f.kind === 'url' && f.value.includes('kreathief.com'))).toBe(true);
    expect(turn1.forbiddenTerms).toContain('purple');
    expect(turn1.lockedLayers.length).toBe(1);

    // Turn 2 updates only the price -> old price retires, all other facts remain active
    const turn2 = buildRequirementLedger('Change the ticket price to ₦35,000 instead', [makeLogo(72, 64)], null, turn1);
    expect(turn2.turn).toBe(2);
    expect(turn2.facts.find((f) => f.value.includes('25,000'))?.status).toBe('retired');
    expect(turn2.facts.find((f) => f.value.includes('35,000'))?.status).toBe('active');
    expect(turn2.facts.find((f) => f.kind === 'quoted_copy')?.status).toBe('active');
    expect(formatLedgerDirectiveForPrompt(turn2)).toContain('STATEFUL REQUIREMENT LEDGER');
  });

  it('detects dropped metadata & drifted locked logos and repairs them deterministically', () => {
    const ledger = buildRequirementLedger('Event flyer "SUNSET GALA" on Dec 31, 2026 tickets $49 at kreathief.com', [
      makeLogo(72, 64),
    ]);

    const brokenLayers: Layer[] = [
      makeLogo(260, 410), // drifted!
      makeText({ id: 'hl', text: 'SUNSET GALA', y: 180, fontSize: 64 }), // missing date, price, URL!
    ];

    const auditBefore = verifyLayersAgainstLedger(brokenLayers, ledger);
    expect(auditBefore.passed).toBe(false);
    expect(auditBefore.lockedLayerDrifts.length).toBe(1);
    expect(auditBefore.missingFacts.length).toBeGreaterThanOrEqual(3);

    const repaired = enforceLedgerOnLayers(brokenLayers, ledger, { width: 1080, height: 1350 });
    expect(repaired.repairedCount).toBeGreaterThanOrEqual(4);

    const auditAfter = verifyLayersAgainstLedger(repaired.layers, ledger);
    expect(auditAfter.passed).toBe(true);
    expect(auditAfter.score).toBe(100);
  });
});

describe('Sprint 4.5 / 5 Core: DIoU Geometry Scorer & CanvasCheckpointManager Rollback', () => {
  it('scores clean hierarchical layouts higher than overlapping cluttered stacks', () => {
    const clean: Layer[] = [
      makeText({ id: 'h1', text: 'CRAFTED FOR PRINT', x: 80, y: 120, width: 700, height: 100, fontSize: 72 }),
      makeText({
        id: 'body',
        text: '300 DPI CMYK PDF and motion reels in one tab.',
        x: 80,
        y: 260,
        width: 640,
        height: 50,
        fontSize: 24,
      }),
    ];
    const messy: Layer[] = [
      makeText({ id: 'h1', text: 'CRAFTED FOR PRINT', x: 10, y: 10, width: 700, height: 100, fontSize: 28 }),
      makeText({
        id: 'body',
        text: '300 DPI CMYK PDF and motion reels in one tab.',
        x: 15,
        y: 30,
        width: 700,
        height: 90,
        fontSize: 26,
      }),
    ];

    const cleanScore = scoreLayoutGeometryAndBalance(clean, { width: 1080, height: 1350 });
    const messyScore = scoreLayoutGeometryAndBalance(messy, { width: 1080, height: 1350 });
    expect(cleanScore.overall).toBeGreaterThan(messyScore.overall + 25);
    expect(cleanScore.overlapPenalty).toBe(0);
    expect(messyScore.overlapPenalty).toBeGreaterThan(0);
  });

  it('tracks short asset handles and automatically rolls back regressions or ledger violations', () => {
    const mgr = new CanvasCheckpointManager();
    const h1 = mgr.registerAssetHandle('master', 'https://cdn.example.com/master.webp');
    expect(h1).toBe('$master_1');
    expect(mgr.resolveAssetHandle(h1)).toBe('https://cdn.example.com/master.webp');

    const ledger = buildRequirementLedger('Promo "KREATHIEF PRO" $19 at kreathief.com');
    const goodLayers: Layer[] = [
      makeText({ id: 'h1', text: 'KREATHIEF PRO', x: 80, y: 140, width: 760, height: 100, fontSize: 72 }),
      makeText({ id: 'meta', text: '$19 | kreathief.com', x: 80, y: 300, width: 620, height: 48, fontSize: 24 }),
    ];

    mgr.saveCheckpoint('baseline', goodLayers, { width: 1080, height: 1350 }, ledger);

    // Bad edit deletes the price and URL
    const regressedLayers: Layer[] = [
      makeText({ id: 'h1', text: 'KREATHIEF PRO', x: 80, y: 140, width: 760, height: 100, fontSize: 72 }),
    ];

    const verdict = mgr.evaluateOrRollback(regressedLayers, { width: 1080, height: 1350 }, ledger);
    expect(verdict.accepted).toBe(false);
    expect(verdict.rolledBackTo).toBe('cp_1');
    expect(verdict.layers.length).toBe(2);
  });
});

describe('Upgraded Studio Masterpiece Mode with Ledger & Multi-Slot Typography', () => {
  beforeEach(() => {
    mockGenerateImage.mockReset();
    mockDecomposeLayers.mockReset();
  });

  it('preserves exact date, price, and URL in Details Footer and computes EQI/performance scores', async () => {
    mockGenerateImage.mockResolvedValue({ url: 'https://cdn.example.com/master-2.webp' });
    mockDecomposeLayers.mockResolvedValue([
      'https://cdn.example.com/bg.webp',
      'https://cdn.example.com/subject.webp',
      'https://cdn.example.com/accent.webp',
    ]);

    const variant = await generateStudioMasterpieceVariant({
      prompt: 'Luxury perfume editorial poster "OUD ROYAL" launching Dec 31, 2026 at ₦45,000 — kreathief.com',
      canvasSize: { width: 1080, height: 1350 },
      plan: 'pro',
      numLayers: 3,
    });

    expect(variant).not.toBeNull();
    expect(variant?.eqiScore).toBeGreaterThanOrEqual(70);
    expect(variant?.performanceScore).toBeGreaterThanOrEqual(75);
    const allText = (variant?.layers || [])
      .filter((l): l is TextLayer => l.type === 'text')
      .map((l) => l.text)
      .join(' ');
    expect(allText).toContain('OUD ROYAL');
    expect(allText).toContain('45,000');
    expect(allText).toContain('kreathief.com');
  });
});
