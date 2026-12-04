import { describe, it, expect, vi, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  updateEq: vi.fn().mockResolvedValue({ error: null }),
  update: vi.fn(),
  rpc: vi.fn(),
  audit: vi.fn().mockResolvedValue(undefined),
}));
mocks.update.mockReturnValue({ eq: mocks.updateEq });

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
    from: () => ({ update: mocks.update }),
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

describe('stripe-webhook billing lifecycle and dunning', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.clearAllMocks();
    mocks.update.mockReturnValue({ eq: mocks.updateEq });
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
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('grants plan entitlement and customer id when checkout.session.completed is credited', async () => {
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
          metadata: { userId: 'user-1', type: 'pro_monthly' },
        },
      },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({
      plan_id: 'pro',
      plan: 'pro',
      status: 'active',
      stripe_customer_id: 'cus_456',
    });
    expect(mocks.updateEq).toHaveBeenCalledWith('user_id', 'user-1');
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

  it('reverts plan to free and canceled on full charge.refunded', async () => {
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
  });

  it('updates both plan_id and plan on customer.subscription.deleted', async () => {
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
  });
});
