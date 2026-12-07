import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const collabMocks = vi.hoisted(() => {
  interface MockChannel {
    name: string;
    opts: unknown;
    subscribeCb: ((status: string) => void) | null;
    track: ReturnType<typeof vi.fn>;
    untrack: ReturnType<typeof vi.fn>;
    on: ReturnType<typeof vi.fn>;
    send: ReturnType<typeof vi.fn>;
    presenceState: ReturnType<typeof vi.fn>;
    subscribe: ReturnType<typeof vi.fn<[cb: (status: string) => void], MockChannel>>;
  }
  const createdChannels: MockChannel[] = [];

  const removeChannel = vi.fn().mockResolvedValue('ok');
  const setAuth = vi.fn().mockResolvedValue(undefined);
  const getSession = vi.fn().mockResolvedValue({
    data: { session: { access_token: 'jwt-token-123' } },
  });

  const channelFn = vi.fn((name: string, opts: unknown): MockChannel => {
    const ch: MockChannel = {
      name,
      opts,
      subscribeCb: null,
      track: vi.fn().mockResolvedValue('ok'),
      untrack: vi.fn().mockResolvedValue('ok'),
      send: vi.fn(),
      presenceState: vi.fn().mockReturnValue({}),
      on: vi.fn(),
      subscribe: vi.fn((cb: (status: string) => void): MockChannel => {
        ch.subscribeCb = cb;
        return ch;
      }),
    };
    ch.on.mockReturnValue(ch);
    createdChannels.push(ch);
    return ch;
  });

  return { createdChannels, removeChannel, setAuth, getSession, channelFn };
});

vi.mock('../../../lib/supabase/client', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: { getSession: collabMocks.getSession },
    realtime: { setAuth: collabMocks.setAuth },
    channel: collabMocks.channelFn,
    removeChannel: collabMocks.removeChannel,
  },
}));

const billingMocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  updateEq: vi.fn().mockResolvedValue({ error: null }),
  update: vi.fn(),
  upsert: vi.fn().mockResolvedValue({ error: null }),
  selectMaybeSingle: vi.fn().mockResolvedValue({
    data: { user_id: 'user-refund-1', ai_credits_balance: 1500 },
    error: null,
  }),
  selectEq: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn().mockResolvedValue({ data: 'credited', error: null }),
  audit: vi.fn().mockResolvedValue(undefined),
}));
billingMocks.update.mockReturnValue({ eq: billingMocks.updateEq });
billingMocks.selectEq.mockReturnValue({ maybeSingle: billingMocks.selectMaybeSingle });
billingMocks.select.mockReturnValue({ eq: billingMocks.selectEq });
billingMocks.from.mockImplementation(() => ({
  update: billingMocks.update,
  upsert: billingMocks.upsert,
  select: billingMocks.select,
}));

vi.mock('raw-body', () => ({
  default: async (req: { rawBody: Buffer }) => req.rawBody,
}));
vi.mock('stripe', () => ({
  default: class MockStripe {
    webhooks = { constructEvent: billingMocks.constructEvent };
  },
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: billingMocks.from,
    rpc: billingMocks.rpc,
  }),
}));
vi.mock('../../../api/_webhookAudit.js', () => ({
  recordWebhookAudit: billingMocks.audit,
}));

import { collaborationService } from '../../../services/collaborationService';
import { isLayerSoftLockedByOther } from '../../../store/slices/collaborationSlice';
import stripeWebhookHandler from '../../../api/stripe-webhook';
import webhookReplayHandler from '../../../api/webhook-replay';
import healthHandler from '../../../api/_routes/health';
import errorLogHandler from '../../../api/_routes/error-log';

function makeNodeRes() {
  let statusCode = 200;
  let body: unknown;
  const res: Record<string, unknown> = {
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      body = payload;
      return res;
    }),
    send: vi.fn((payload: unknown) => {
      body = payload;
      return res;
    }),
  };
  return { res: res as never, getStatus: () => statusCode, getBody: () => body };
}

describe('Collaboration private channels & leak prevention', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    collabMocks.createdChannels.length = 0;
  });

  afterEach(async () => {
    await collaborationService.leaveProject();
  });

  it('opens private Realtime channels with setAuth and cleans up on CHANNEL_ERROR', async () => {
    const joinPromise = collaborationService.joinProject('proj-123', { id: 'user-1', name: 'Ade', avatar: null }, {});

    await vi.waitFor(() => {
      expect(collabMocks.channelFn).toHaveBeenCalledTimes(1);
    });

    expect(collabMocks.setAuth).toHaveBeenCalledWith('jwt-token-123');
    expect(collabMocks.channelFn).toHaveBeenCalledWith(
      'project:proj-123',
      expect.objectContaining({
        config: expect.objectContaining({ private: true }),
      })
    );

    const ch = collabMocks.createdChannels[0];
    ch.subscribeCb?.('CHANNEL_ERROR');
    await joinPromise;

    expect(collabMocks.removeChannel).toHaveBeenCalledWith(ch);
  });

  it('cancels stale concurrent joinProject calls and removes orphaned channel', async () => {
    let resolveSessionA!: (v: unknown) => void;
    collabMocks.getSession
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolveSessionA = r;
          })
      )
      .mockResolvedValueOnce({ data: { session: { access_token: 'tok-b' } } });

    const joinA = collaborationService.joinProject('proj-A', { id: 'u1', name: 'A', avatar: null }, {});
    await vi.waitFor(() => {
      expect(typeof resolveSessionA).toBe('function');
    });

    const joinB = collaborationService.joinProject('proj-B', { id: 'u1', name: 'A', avatar: null }, {});

    await vi.waitFor(() => {
      expect(collabMocks.createdChannels.length).toBe(1);
    });
    expect(collabMocks.createdChannels[0].name).toBe('project:proj-B');
    collabMocks.createdChannels[0].subscribeCb?.('SUBSCRIBED');
    await joinB;

    resolveSessionA({ data: { session: { access_token: 'tok-a' } } });
    await joinA;

    expect(collabMocks.createdChannels.length).toBe(1);
  });

  it('prevents synchronous CLOSED re-entrancy recursion when removeChannel fires CLOSED', async () => {
    const joinPromise = collaborationService.joinProject(
      'proj-sync-close',
      { id: 'user-1', name: 'Ade', avatar: null },
      {}
    );

    await vi.waitFor(() => {
      expect(collabMocks.channelFn).toHaveBeenCalledTimes(1);
    });

    const ch = collabMocks.createdChannels[0];
    collabMocks.removeChannel.mockImplementationOnce(() => {
      ch.subscribeCb?.('CLOSED');
      return Promise.resolve('ok');
    });

    ch.subscribeCb?.('CHANNEL_ERROR');
    await joinPromise;

    expect(collabMocks.removeChannel).toHaveBeenCalledTimes(1);
  });

  it('skips opening private realtime channels when there is no authenticated session', async () => {
    collabMocks.getSession.mockResolvedValueOnce({ data: { session: null } });

    await collaborationService.joinProject('proj-guest', { id: 'guest', name: 'Guest', avatar: null }, {});

    expect(collabMocks.channelFn).not.toHaveBeenCalled();
  });

  it('does not create local Guest Designer locks when disconnected from realtime', () => {
    expect(collaborationService.broadcastLayerLock('layer-1', 'resizing')).toBeNull();
    expect(collaborationService.broadcastLayerLock('layer-1', 'dragging')).toBeNull();

    const phantomLocalLock = {
      layerId: 'layer-1',
      userId: 'local',
      userName: 'Guest Designer',
      color: '#ff0000',
      action: 'resizing' as const,
      acquiredAt: Date.now(),
      expiresAt: Date.now() + 15000,
    };
    expect(isLayerSoftLockedByOther({ 'layer-1': phantomLocalLock }, 'layer-1', 'guest_abc1234')).toBeNull();
  });
});

describe('Billing refunds, webhook replay plan sync, health 503 & error-log sendBeacon', () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    billingMocks.update.mockReturnValue({ eq: billingMocks.updateEq });
    billingMocks.selectEq.mockReturnValue({ maybeSingle: billingMocks.selectMaybeSingle });
    billingMocks.select.mockReturnValue({ eq: billingMocks.selectEq });
    billingMocks.from.mockImplementation(() => ({
      update: billingMocks.update,
      upsert: billingMocks.upsert,
      select: billingMocks.select,
    }));
  });

  afterEach(() => {
    process.env = { ...prevEnv };
  });

  it('claws back credits on credit_pack charge.refunded without canceling paid subscription', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_123';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_123';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

    billingMocks.constructEvent.mockReturnValue({
      id: 'evt_ref_pack_1',
      type: 'charge.refunded',
      data: {
        object: {
          id: 'ch_pack_1',
          customer: 'cus_pack_1',
          refunded: true,
          amount: 1000,
          amount_refunded: 1000,
          metadata: { type: 'credit_pack', userId: 'user-refund-1', credits: '1000' },
        },
      },
    });

    const { res, getStatus } = makeNodeRes();
    await stripeWebhookHandler(
      { method: 'POST', headers: { 'stripe-signature': 'sig' }, rawBody: Buffer.from('{}') } as never,
      res
    );

    expect(getStatus()).toBe(200);
    expect(billingMocks.update).toHaveBeenCalledWith({ ai_credits_balance: 500 });
    expect(billingMocks.update).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'canceled' }));
  });

  it('syncs paid subscription plan during webhook-replay when payload specifies a pro/team tier', async () => {
    process.env.WEBHOOK_ADMIN_SECRET = 'admin-secret-xyz';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

    billingMocks.selectEq.mockReturnValueOnce({
      eq: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: 'log-1',
            provider: 'stripe',
            event_id: 'evt_pro_1',
            event_type: 'checkout.session.completed',
            reference_id: 'cs_pro_1',
            user_id: 'user-pro-1',
            credits: 500,
            replay_count: 0,
            payload: { tierType: 'pro_monthly' },
          },
          error: null,
        }),
      }),
    });

    const { res, getStatus, getBody } = makeNodeRes();
    await webhookReplayHandler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer admin-secret-xyz' },
        body: { provider: 'stripe', eventId: 'evt_pro_1' },
      } as never,
      res
    );

    expect(getStatus()).toBe(200);
    expect(getBody()).toEqual({ replayed: true, result: 'credited', plan: 'pro' });
    expect(billingMocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 'user-pro-1', plan_id: 'pro', plan: 'pro', status: 'active' }),
      { onConflict: 'user_id' }
    );
    expect(billingMocks.update).toHaveBeenCalledWith({ plan: 'pro' });
  });

  it('/api/health returns 503 degraded when Supabase is not configured', async () => {
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.VITE_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_ANON_KEY;

    const resp = await healthHandler(new Request('https://kreathief.com/api/health', { method: 'GET' }));
    expect(resp.status).toBe(503);
    const json = (await resp.json()) as { ok: boolean; status: string };
    expect(json.ok).toBe(false);
    expect(json.status).toBe('degraded');
  });

  it('/api/error-log accepts same-origin navigator.sendBeacon requests without X-API-Key', async () => {
    process.env.VITE_FRONTEND_URL = 'https://kreathief.com';
    process.env.ERROR_LOG_KEY = 'secret-key';

    const resp = await errorLogHandler(
      new Request('https://kreathief.com/api/error-log', {
        method: 'POST',
        headers: {
          'content-type': 'text/plain;charset=UTF-8',
          'sec-fetch-site': 'same-origin',
        },
        body: JSON.stringify({ message: 'Unhandled promise rejection', filename: 'app.js', lineno: 12 }),
      })
    );

    expect(resp.status).toBe(200);
    const json = (await resp.json()) as { success: boolean };
    expect(json.success).toBe(true);
  });
});
