import { describe, it, expect } from 'vitest';
import {
  BENCHMARK_20_REGRESSION_BRIEFS,
  runAutomatedDesignRegressionHarness,
} from '../../services/aiDirector/designRegressionHarness';
import type { BrandKit } from '../../types';

const STRICT_TEST_BRAND_KIT: BrandKit = {
  id: 'bk_autofa_gate',
  name: 'Street Heart Studio',
  colors: ['#0E0E14', '#E6FF00', '#1B1D26', '#FAFAFA'],
  fonts: ['Space Grotesk', 'Inter'],
  primaryLogo: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>',
};

describe('Automated AI Design Regression Gate (NVIDIA AutoFA 20-Brief Pattern)', () => {
  it('passes all 20 commercial briefs with zero text overlaps, zero margin bleeds, and >= 95% pass rate', () => {
    expect(BENCHMARK_20_REGRESSION_BRIEFS).toHaveLength(20);

    const report = runAutomatedDesignRegressionHarness({
      width: 1080,
      height: 1350,
    });

    expect(report.totalBriefs).toBe(20);
    expect(report.totalOverlaps).toBe(0);
    expect(report.passRatePct).toBeGreaterThanOrEqual(95);
    expect(report.avgScore).toBeGreaterThanOrEqual(85);
    expect(report.failureClusters.find((c) => c.code === 'TEXT_OVERLAP')).toBeUndefined();
    expect(report.failureClusters.find((c) => c.code === 'MARGIN_BLEED')).toBeUndefined();
  });

  it('maintains 100% Brand Kit DNA compliance across all 20 briefs when Strict Brand DNA Lock is enabled', () => {
    const report = runAutomatedDesignRegressionHarness({
      width: 1080,
      height: 1350,
      brandKit: STRICT_TEST_BRAND_KIT,
    });

    expect(report.totalBriefs).toBe(20);
    expect(report.totalOverlaps).toBe(0);
    expect(report.failureClusters.find((c) => c.code === 'BRAND_DNA_VIOLATION')).toBeUndefined();
    expect(report.passRatePct).toBeGreaterThanOrEqual(95);
  });
});
