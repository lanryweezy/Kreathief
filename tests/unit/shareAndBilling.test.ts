import { describe, it, expect, beforeEach } from 'vitest';
import { generateShareLink, parseShareLink } from '../../utils/shareUtils';
import { PAYSTACK_TIERS, resolvePaystackTier } from '../../api/_paystackTiers';
import { buildBillingUpgradeA2UISurface, validateA2UISurface } from '../../services/a2uiProtocol';
import { useStore } from '../../store/useStore';
import type { Project } from '../../types';

describe('Share Review Links, Multi-Tier Paystack & A2UI Billing Surface', () => {
  beforeEach(() => {
    useStore.getState().reset();
    useStore.setState({
      credits: 0,
      activeA2UISurfaces: [],
      conversationHistory: [],
    } as any);
  });

  it('preserves projectId in generateShareLink / parseShareLink round-trip and supports ?review=1', async () => {
    const project: Project = {
      id: 'proj_zaria_001',
      name: 'Zaria Oud Launch',
      updatedAt: 1700000000000,
      state: {
        artboards: [
          {
            id: 'ab_1',
            name: 'Poster',
            x: 0,
            y: 0,
            width: 1080,
            height: 1350,
            backgroundColor: '#0B0B0D',
            layers: [],
          },
        ],
        activeArtboardId: 'ab_1',
        selectedLayerIds: [],
        canvasSize: { width: 1080, height: 1350, name: 'Portrait' },
        canvasBackgroundColor: '#0B0B0D',
        brandKits: [],
        activeBrandKitId: 'default',
      },
    };

    const link = await generateShareLink(project);
    expect(link).toContain('/editor');
    expect(link).toContain('share=');

    const reviewUrl = new URL(link);
    reviewUrl.searchParams.set('review', '1');
    reviewUrl.searchParams.set('mode', 'comment');

    const parsed = await parseShareLink(reviewUrl.toString());
    expect(parsed).not.toBeNull();
    expect(parsed!.id).toBe('proj_zaria_001');
    expect(parsed!.name).toBe('Zaria Oud Launch');
    expect(parsed!.state.artboards?.[0]?.width).toBe(1080);
  });

  it('enforces authoritative server-side Paystack tier prices and falls back safely', () => {
    expect(resolvePaystackTier('pro_monthly').amountKobo).toBe(PAYSTACK_TIERS.pro_monthly.amountKobo);
    expect(resolvePaystackTier('pro_monthly').targetPlan).toBe('pro');
    expect(resolvePaystackTier('pro_annual').credits).toBe(6000);
    expect(resolvePaystackTier('team_monthly').targetPlan).toBe('team');
    expect(resolvePaystackTier('credit_pack').credits).toBe(1000);

    // Tampered unknown tier & tampered custom amount never lower/override server price
    const fallback = resolvePaystackTier('tampered_tier', 100);
    expect(fallback.id).toBe('credit_pack');
    expect(fallback.amountKobo).toBe(PAYSTACK_TIERS.credit_pack.amountKobo);
  });

  it('builds valid billing_upgrade A2UI surface prioritizing Paystack for Africa and Stripe globally', () => {
    const africaSurface = buildBillingUpgradeA2UISurface({
      remainingCredits: 0,
      requiredCredits: 5,
      isAfrica: true,
    });
    expect(validateA2UISurface(africaSurface)).toEqual({ valid: true, errors: [] });
    const africaBtns = africaSurface.components.actions.props.buttons as Array<{ id: string; variant: string }>;
    expect(africaBtns.find((b) => b.id === 'pay_paystack')?.variant).toBe('primary');
    expect(africaBtns.find((b) => b.id === 'pay_stripe')?.variant).toBe('secondary');

    const globalSurface = buildBillingUpgradeA2UISurface({
      remainingCredits: 1,
      isAfrica: false,
    });
    const globalBtns = globalSurface.components.actions.props.buttons as Array<{ id: string; variant: string }>;
    expect(globalBtns.find((b) => b.id === 'pay_stripe')?.variant).toBe('primary');
    expect(globalBtns.find((b) => b.id === 'pay_paystack')?.variant).toBe('secondary');
  });

  it('emits billing_upgrade A2UI surface into store and updates selected planTier via handleA2UIAction', async () => {
    useStore.getState().emitBillingUpgradeA2UISurface({ remaining: 0, required: 4 });
    const surf = useStore.getState().activeA2UISurfaces.find((s) => s.kind === 'billing_upgrade');
    expect(surf).toBeDefined();
    expect(surf!.dataModel.planTier).toBe('pro_monthly');

    await useStore.getState().handleA2UIAction({
      surfaceId: surf!.surfaceId,
      surfaceKind: 'billing_upgrade',
      action: 'billing.select_tier',
      payload: { value: 'pro_annual' },
      dataModel: { ...surf!.dataModel, planTier: 'pro_annual' },
    });

    const updated = useStore.getState().activeA2UISurfaces.find((s) => s.surfaceId === surf!.surfaceId)!;
    expect(updated.dataModel.planTier).toBe('pro_annual');
  });
});
