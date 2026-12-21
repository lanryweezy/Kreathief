import { describe, it, expect, beforeEach } from 'vitest';
import { getMobileCanvasProfile, setLowMemoryCanvasPreference } from '../../../utils/mobileCanvasMode';
import {
  computeSaveIndicatorLabel,
  readLocalRestorePoints,
  saveLocalRestorePoint,
} from '../../../components/header/SaveStatusAndHistoryMenu';
import { PAYSTACK_TIERS, resolvePaystackTier } from '../../../api/_paystackTiers';
import { FEATURES_DATA, resolveFeaturePage } from '../../../data/featuresData';
import { extractWorldVectorPathFromShape, buildCommittedVectorLayerPayload } from '../../../utils/penGeometry';

describe('Section F (Items 26–30) + Offline Balance & Tester Fixes', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  describe('Item 26: Mobile & Android Low-Memory Canvas Mode', () => {
    it('persists and toggles Low-Memory Canvas Mode cleanly', () => {
      const onProfile = setLowMemoryCanvasPreference(true);
      expect(onProfile.isLowMemory).toBe(true);
      expect(onProfile.maxCanvasDpr).toBe(1.25);
      expect(onProfile.disableHeavyBackdropBlur).toBe(true);
      expect(document.documentElement.getAttribute('data-low-memory-canvas')).toBe('true');

      const offProfile = setLowMemoryCanvasPreference(false);
      expect(offProfile.isLowMemory).toBe(false);
      expect(offProfile.maxCanvasDpr).toBe(2);
      expect(getMobileCanvasProfile().isLowMemory).toBe(false);
    });
  });

  describe('Item 27: Save Indicator & 1-Click Timestamped Restore Points', () => {
    it('computes accurate top-bar status labels for Saved, Syncing, Unsaved, and Offline Backup Ready', () => {
      expect(
        computeSaveIndicatorLabel({
          isSaving: true,
          hasUnsavedChanges: true,
          isOffline: false,
          pendingCount: 0,
          lastSaved: Date.now(),
        })
      ).toEqual({ text: 'Syncing...', tone: 'syncing' });

      expect(
        computeSaveIndicatorLabel({
          isSaving: false,
          hasUnsavedChanges: false,
          isOffline: true,
          pendingCount: 2,
          lastSaved: Date.now(),
        })
      ).toEqual({ text: 'Offline Backup Ready', tone: 'offline' });

      expect(
        computeSaveIndicatorLabel({
          isSaving: false,
          hasUnsavedChanges: false,
          isOffline: false,
          pendingCount: 0,
          lastSaved: Date.now(),
        })
      ).toEqual({ text: 'Saved', tone: 'saved' });
    });

    it('saves and retrieves timestamped local restore points per project', () => {
      const snapshot = {
        artboards: [{ id: 'ab-1', name: 'Main', x: 0, y: 0, width: 1080, height: 1080, layers: [] }],
        activeArtboardId: 'ab-1',
        canvasBackgroundColor: '#0B0D14',
        canvasFilters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          blur: 0,
          grayscale: 0,
          sepia: 0,
          hueRotate: 0,
          vignette: 0,
          opacity: 1,
        },
        canvasSize: { width: 1080, height: 1080, name: 'Square' },
      };

      const saved = saveLocalRestorePoint('proj_test_1', snapshot, 'Before Rebrand');
      expect(saved.label).toBe('Before Rebrand');

      const loaded = readLocalRestorePoints('proj_test_1');
      expect(loaded).toHaveLength(1);
      expect(loaded[0].id).toBe(saved.id);
      expect(loaded[0].state.artboards[0].id).toBe('ab-1');
    });
  });

  describe('Item 30: Affordable Naira Paystack Creator Passes & Viral Free Tools', () => {
    it('resolves Creator Weekly Pass (NGN 2,500), Monthly Pass (NGN 7,500), and Top-Up bundles server-side', () => {
      expect(PAYSTACK_TIERS.creator_weekly.amountKobo).toBe(250000);
      expect(PAYSTACK_TIERS.creator_weekly.credits).toBe(150);
      expect(PAYSTACK_TIERS.creator_monthly.amountKobo).toBe(750000);
      expect(PAYSTACK_TIERS.creator_monthly.credits).toBe(600);
      expect(PAYSTACK_TIERS.credit_topup_mini.amountKobo).toBe(350000);
      expect(PAYSTACK_TIERS.credit_topup_bulk.amountKobo).toBe(2500000);

      expect(resolvePaystackTier('creator_weekly').id).toBe('creator_weekly');
      expect(resolvePaystackTier('creator_monthly').id).toBe('creator_monthly');
      expect(resolvePaystackTier('credit_topup_mini').id).toBe('credit_topup_mini');
    });

    it('exposes viral free landing-page tools (Background Remover, App Icon Generator, Church & Club Flyer Maker)', () => {
      expect(FEATURES_DATA['background-remover']).toBeDefined();
      expect(FEATURES_DATA['app-icon-generator']).toBeDefined();
      expect(resolveFeaturePage('church-club-flyer-maker')?.title).toBe('Church & Club Flyer Maker');
    });
  });

  describe('Tester Fix: Re-Editing Finished Pen Tool Vector Paths & Converted Shapes', () => {
    it('reconstructs editable world-space anchor nodes from committed Pen Tool paths and AI-converted circles', () => {
      const drawn = {
        isClosed: true,
        points: [
          { id: 'p1', x: 120, y: 120, type: 'corner' as const },
          { id: 'p2', x: 320, y: 140, type: 'smooth' as const, handleIn: { x: -20, y: 0 }, handleOut: { x: 20, y: 0 } },
          { id: 'p3', x: 220, y: 340, type: 'corner' as const },
        ],
      };

      const committed = buildCommittedVectorLayerPayload(drawn, { x: 100, y: 50 });
      const reopened = extractWorldVectorPathFromShape(
        {
          type: 'path',
          x: committed.x,
          y: committed.y,
          width: committed.width,
          height: committed.height,
          viewBox: committed.viewBox,
          vectorPath: committed.vectorPath,
        },
        { x: 100, y: 50 }
      );

      expect(reopened.isClosed).toBe(true);
      expect(reopened.points).toHaveLength(3);
      expect(Math.round(reopened.points[0].x)).toBe(120);
      expect(Math.round(reopened.points[0].y)).toBe(120);

      // AI-converted circle without saved vectorPath still yields 4 editable Bezier anchor points
      const circleNodes = extractWorldVectorPathFromShape(
        { type: 'circle', x: 200, y: 200, width: 300, height: 300 },
        { x: 0, y: 0 }
      );
      expect(circleNodes.isClosed).toBe(true);
      expect(circleNodes.points).toHaveLength(4);
      expect(circleNodes.points[0].handleOut).toBeDefined();
    });
  });
});
