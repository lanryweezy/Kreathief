import { describe, it, expect, vi, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  updateEq: vi.fn().mockResolvedValue({ error: null }),
  update: vi.fn(),
  upsert: vi.fn().mockResolvedValue({ error: null }),
  selectMaybeSingle: vi.fn().mockResolvedValue({ data: { user_id: 'user-lookup-1', plan_id: 'pro' }, error: null }),
  selectEq: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  audit: vi.fn().mockResolvedValue(undefined),
}));
mocks.update.mockReturnValue({ eq: mocks.updateEq });
mocks.selectEq.mockReturnValue({ maybeSingle: mocks.selectMaybeSingle });
mocks.select.mockReturnValue({ eq: mocks.selectEq });
mocks.from.mockImplementation(() => ({
  update: mocks.update,
  upsert: mocks.upsert,
  select: mocks.select,
}));

vi.mock('raw-body', () => ({
  default: async (req: { rawBody: Buffer }) => req.rawBody,
}));
vi.mock('stripe', () => ({
  default: class MockStripe {
    webhooks = { constructEvent: mocks.constructEvent };
  },
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: mocks.from,
    rpc: mocks.rpc,
  }),
}));
vi.mock('./_webhookAudit.js', () => ({
  recordWebhookAudit: mocks.audit,
}));

import handler from './stripe-webhook';

function makeRequest(event: Record<string, unknown>) {
  process.env.STRIPE_SECRET_KEY = 'sk_test_123';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_123';
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

  mocks.constructEvent.mockReturnValue(event);

  let statusCode = 200;
  let jsonBody: unknown;
  const req = { method: 'POST', headers: { 'stripe-signature': 'sig_ok' }, rawBody: Buffer.from('{}') } as never;
  const res = {
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((body: unknown) => {
      jsonBody = body;
      return res;
    }),
  } as never;

  return { req, res, getStatus: () => statusCode, getBody: () => jsonBody };
}

describe('stripe-webhook billing lifecycle, renewals, and plan sync', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.clearAllMocks();
    mocks.update.mockReturnValue({ eq: mocks.updateEq });
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.selectEq.mockReturnValue({ maybeSingle: mocks.selectMaybeSingle });
    mocks.select.mockReturnValue({ eq: mocks.selectEq });
    mocks.from.mockImplementation(() => ({
      update: mocks.update,
      upsert: mocks.upsert,
      select: mocks.select,
    }));
  });

  it('skips subscription upgrade when checkout.session.completed is duplicate', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: 'duplicate', error: null });

    const { req, res, getStatus, getBody } = makeRequest({
      id: 'evt_dup_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_123',
          payment_status: 'paid',
          amount_total: 1900,
          customer: 'cus_123',
          metadata: { userId: 'user-1', type: 'pro_monthly' },
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(getBody()).toEqual({ received: true });
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('upserts user_subscriptions and syncs profiles.plan when checkout.session.completed is credited', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: 'credited', error: null });

    const { req, res, getStatus } = makeRequest({
      id: 'evt_ok_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_456',
          payment_status: 'paid',
          amount_total: 1900,
          customer: 'cus_456',
          subscription: 'sub_456',
          metadata: { userId: 'user-1', type: 'pro_monthly' },
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(
      {
        user_id: 'user-1',
        plan_id: 'pro',
        plan: 'pro',
        status: 'active',
        stripe_customer_id: 'cus_456',
        stripe_subscription_id: 'sub_456',
      },
      { onConflict: 'user_id' }
    );
    expect(mocks.from).toHaveBeenCalledWith('profiles');
    expect(mocks.update).toHaveBeenCalledWith({ plan: 'pro' });
    expect(mocks.updateEq).toHaveBeenCalledWith('id', 'user-1');
  });

  it('handles invoice.paid renewals by crediting, extending period, and syncing profiles.plan', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: 'credited', error: null });

    const { req, res, getStatus } = makeRequest({
      id: 'evt_renew_1',
      type: 'invoice.paid',
      data: {
        object: {
          id: 'in_renew_1',
          billing_reason: 'subscription_cycle',
          amount_paid: 1900,
          customer: 'cus_renew_1',
          subscription: 'sub_renew_1',
          period_end: 1800000000,
          subscription_details: {
            metadata: { userId: 'user-renew-1', type: 'pro_monthly' },
          },
          lines: { data: [] },
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      'apply_paid_event_credits',
      expect.objectContaining({
        p_idempotency_key: 'stripe:invoice.paid:in_renew_1',
        p_event_type: 'invoice.paid',
        p_reference_id: 'in_renew_1',
        p_user_id: 'user-renew-1',
        p_credits: 500,
      })
    );
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-renew-1',
        plan_id: 'pro',
        plan: 'pro',
        status: 'active',
        stripe_customer_id: 'cus_renew_1',
        stripe_subscription_id: 'sub_renew_1',
        current_period_end: new Date(1800000000 * 1000).toISOString(),
      }),
      { onConflict: 'user_id' }
    );
    expect(mocks.update).toHaveBeenCalledWith({ plan: 'pro' });
    expect(mocks.updateEq).toHaveBeenCalledWith('id', 'user-renew-1');
  });

  it('skips invoice.paid with billing_reason=subscription_create to prevent double-crediting initial checkout', async () => {
    const { req, res, getStatus } = makeRequest({
      id: 'evt_initial_inv',
      type: 'invoice.paid',
      data: {
        object: {
          id: 'in_init_1',
          billing_reason: 'subscription_create',
          amount_paid: 1900,
          customer: 'cus_init_1',
          subscription_details: {
            metadata: { userId: 'user-init', type: 'pro_monthly' },
          },
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('marks subscription past_due on invoice.payment_failed without stripping plan_id', async () => {
    const { req, res, getStatus } = makeRequest({
      id: 'evt_fail_1',
      type: 'invoice.payment_failed',
      data: {
        object: {
          id: 'in_fail_1',
          customer: 'cus_fail_1',
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ status: 'past_due' });
    expect(mocks.updateEq).toHaveBeenCalledWith('stripe_customer_id', 'cus_fail_1');
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ eventType: 'invoice.payment_failed', referenceId: 'in_fail_1' })
    );
  });

  it('reverts plan to free and canceled on full charge.refunded and syncs profiles.plan to free', async () => {
    const { req, res, getStatus } = makeRequest({
      id: 'evt_refund_1',
      type: 'charge.refunded',
      data: {
        object: {
          id: 'ch_ref_1',
          customer: 'cus_ref_1',
          refunded: true,
          amount_refunded: 1900,
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ plan_id: 'free', plan: 'free', status: 'canceled' });
    expect(mocks.updateEq).toHaveBeenCalledWith('stripe_customer_id', 'cus_ref_1');
    expect(mocks.update).toHaveBeenCalledWith({ plan: 'free' });
    expect(mocks.updateEq).toHaveBeenCalledWith('id', 'user-lookup-1');
  });

  it('updates both plan_id and plan on customer.subscription.deleted and syncs profiles.plan to free', async () => {
    const { req, res, getStatus } = makeRequest({
      id: 'evt_del_1',
      type: 'customer.subscription.deleted',
      data: {
        object: {
          customer: 'cus_del_1',
          metadata: {},
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ plan_id: 'free', plan: 'free', status: 'canceled' });
    expect(mocks.updateEq).toHaveBeenCalledWith('stripe_customer_id', 'cus_del_1');
    expect(mocks.update).toHaveBeenCalledWith({ plan: 'free' });
    expect(mocks.updateEq).toHaveBeenCalledWith('id', 'user-lookup-1');
  });
});
