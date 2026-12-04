import crypto from 'crypto';
import { describe, it, expect, vi, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  updateEq: vi.fn().mockResolvedValue({ error: null }),
  update: vi.fn(),
  rpc: vi.fn(),
  audit: vi.fn().mockResolvedValue(undefined),
}));
mocks.update.mockReturnValue({ eq: mocks.updateEq });

vi.mock('raw-body', () => ({
  default: async (req: { rawBody: Buffer }) => req.rawBody,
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

import handler from './paystack-webhook';

function makeSignedEvent(dataOverrides: Record<string, unknown>, eventName = 'charge.success') {
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_ledger';
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

  const payload = JSON.stringify({
    event: eventName,
    data: {
      id: 998877,
      reference: 'ref_998877',
      status: 'success',
      amount: 2850000,
      currency: 'NGN',
      customer: { customer_code: 'CUS_123' },
      metadata: { userId: 'user-1', type: 'pro_monthly' },
      ...dataOverrides,
    },
  });
  const sig = crypto.createHmac('sha512', 'sk_test_ledger').update(payload).digest('hex');

  let statusCode = 200;
  let jsonBody: unknown;
  const req = { method: 'POST', headers: { 'x-paystack-signature': sig }, rawBody: Buffer.from(payload) } as never;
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

describe('paystack-webhook billing integrity', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.clearAllMocks();
    mocks.update.mockReturnValue({ eq: mocks.updateEq });
  });

  it('rejects underpaid charge with 400 and never mutates subscription or credits', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { req, res, getStatus } = makeSignedEvent({ amount: 100 });
    await handler(req, res);

    expect(getStatus()).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('rejects wrong currency with 400 and never mutates subscription or credits', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { req, res, getStatus } = makeSignedEvent({ currency: 'USD' });
    await handler(req, res);

    expect(getStatus()).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('rejects missing payment reference with 400 and performs zero DB mutations', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { req, res, getStatus } = makeSignedEvent({ id: undefined, reference: undefined });
    await handler(req, res);

    expect(getStatus()).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('skips subscription mutation when apply_paid_event_credits reports duplicate', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: 'duplicate', error: null });

    const { req, res, getStatus, getBody } = makeSignedEvent({});
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(getBody()).toEqual({ received: true });
    expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: 'duplicate' }));
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('grants plan entitlement only after apply_paid_event_credits returns credited', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: 'credited', error: null });

    const { req, res, getStatus } = makeSignedEvent({});
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      'apply_paid_event_credits',
      expect.objectContaining({
        p_idempotency_key: 'paystack:charge.success:998877',
        p_credits: 500,
      })
    );
    expect(mocks.update).toHaveBeenCalledWith({
      paystack_customer_id: 'CUS_123',
      plan_id: 'pro',
      plan: 'pro',
      status: 'active',
    });
  });

  it('supports team_annual tier pricing and grants 24,000 credits on credited charge', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: 'credited', error: null });

    const { req, res, getStatus } = makeSignedEvent({
      amount: 70200000,
      metadata: { userId: 'user-team', type: 'team_annual' },
    });
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      'apply_paid_event_credits',
      expect.objectContaining({
        p_user_id: 'user-team',
        p_credits: 24000,
      })
    );
    expect(mocks.update).toHaveBeenCalledWith({
      paystack_customer_id: 'CUS_123',
      plan_id: 'team',
      plan: 'team',
      status: 'active',
    });
  });

  it('downgrades subscription to free and canceled on subscription.disable', async () => {
    const { req, res, getStatus } = makeSignedEvent(
      { id: 5511, subscription_code: 'SUB_5511', customer: { customer_code: 'CUS_5511' }, metadata: {} },
      'subscription.disable'
    );
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ plan_id: 'free', plan: 'free', status: 'canceled' });
    expect(mocks.updateEq).toHaveBeenCalledWith('paystack_customer_id', 'CUS_5511');
  });

  it('marks subscription past_due on invoice.payment_failed without stripping plan', async () => {
    const { req, res, getStatus } = makeSignedEvent(
      { id: 6622, customer: { customer_code: 'CUS_6622' }, metadata: {} },
      'invoice.payment_failed'
    );
    await handler(req, res);

    expect(getStatus()).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ status: 'past_due' });
    expect(mocks.updateEq).toHaveBeenCalledWith('paystack_customer_id', 'CUS_6622');
  });
});
