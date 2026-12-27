// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SignJWT } from 'jose';
import { requireAuth, extractSupabaseAccessTokenFromCookie } from './_auth';
import { getOrigin, isOriginAllowed } from './_cors';
import { createPinnedLookup, setDefaultDnsLookupForTests } from './_ssrf';
import { isPrivateIp, isPrivateOrBlockedHostname } from '../utils/ssrfGuard';
import { dispatchDesignerNotification } from './_notifications';
import { issueReviewAccessToken } from './_reviewToken';
import { clearLocalJobOwnershipForTests } from './_jobOwnership';
import { hashSharePassword } from '../utils/reviewUtils';
import validateUploadHandler from './_routes/validate-upload';
import shareLinkHandler from './_routes/share-link';
import reviewFeedbackHandler from './_routes/review-feedback';
import freepikHandler from './_routes/freepik';
import falHandler from './fal';
import replicateHandler from './_routes/replicate';
import openrouterHandler from './openrouter';
import exportCmykHandler from './export-cmyk';
import sharp from 'sharp';

const JWT_SECRET = 'super-secret-test-jwt-key-32-chars-min!';
const TEST_SUPABASE_URL = 'https://test-project.supabase.co';

async function mintJwt(claims: { sub?: string; email?: string; aud?: string; role?: string; iss?: string } = {}) {
  const builder = new SignJWT({
    email: claims.email ?? 'designer@kreathief.com',
    role: claims.role ?? 'authenticated',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(claims.iss ?? `${TEST_SUPABASE_URL}/auth/v1`)
    .setIssuedAt()
    .setExpirationTime('1h');

  if (claims.sub !== undefined) {
    builder.setSubject(claims.sub);
  } else {
    builder.setSubject('user-owner-1');
  }
  if (claims.aud !== undefined) {
    builder.setAudience(claims.aud);
  } else {
    builder.setAudience('authenticated');
  }
  return builder.sign(new TextEncoder().encode(JWT_SECRET));
}

function createNodeRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: any = null;
  const res: any = {
    setHeader: vi.fn((k: string, v: string | number) => {
      headers[k.toLowerCase()] = String(v);
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: any) => {
      body = payload;
      return res;
    }),
    send: vi.fn((payload: any) => {
      body = payload;
      return res;
    }),
    end: vi.fn(() => res),
    getStatus: () => statusCode,
    getHeaders: () => headers,
    getBody: () => body,
  };
  return res;
}

describe('P0/P1 Backend Security, Auth, SSRF, Review & AI Proxy Hardening', () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...prevEnv,
      NODE_ENV: 'test',
      VERCEL_ENV: 'production',
      VITE_USE_QA_BYPASS: 'false',
      SUPABASE_JWT_SECRET: JWT_SECRET,
      VITE_SUPABASE_URL: TEST_SUPABASE_URL,
      SUPABASE_URL: TEST_SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: 'srv-role-secret-key',
      REVIEW_TOKEN_SECRET: 'review-token-hmac-secret',
      JOB_TOKEN_SECRET: 'job-token-hmac-secret',
      FREEPIK_API_KEY: 'fpk_test_key',
      FAL_KEY: 'fal_test_key',
      REPLICATE_API_KEY: 'r8_test_key',
      OPENROUTER_API_KEY: 'or_test_key',
      VITE_FRONTEND_URL: 'https://kreathief.com',
      ALLOWED_ORIGINS: 'https://www.kreathief.com,https://studio.kreathief.com',
    };
    clearLocalJobOwnershipForTests();
    setDefaultDnsLookupForTests(null);
  });

  afterEach(() => {
    process.env = { ...prevEnv };
    clearLocalJobOwnershipForTests();
    setDefaultDnsLookupForTests(null);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Item 1 & Item 9: _auth.ts, _cors.ts, createPinnedLookup & validate-upload.ts', () => {
    it('accepts Node plain-object headers, { get } header wrappers, base64/JSON/chunked Supabase cookies, and enforces aud=authenticated', async () => {
      const validJwt = await mintJwt({ sub: 'user-abc', aud: 'authenticated' });

      // Plain Node IncomingHttpHeaders object (what export-cmyk.ts receives)
      const userFromNode = await requireAuth({ headers: { authorization: `Bearer ${validJwt}` } });
      expect(userFromNode.id).toBe('user-abc');

      // Custom { get } wrapper (regression guard for the old export-cmyk 401 bug)
      const userFromWrapper = await requireAuth({
        headers: { get: (n: string) => (n.toLowerCase() === 'authorization' ? `Bearer ${validJwt}` : null) },
      });
      expect(userFromWrapper.id).toBe('user-abc');

      // Base64-prefixed Supabase SSR JSON cookie
      const sessionJson = JSON.stringify({ access_token: validJwt, refresh_token: 'ref-1' });
      const base64Cookie = `sb-proj-auth-token=base64-${Buffer.from(sessionJson).toString('base64')}`;
      expect(extractSupabaseAccessTokenFromCookie(base64Cookie)).toBe(validJwt);
      const userFromB64Cookie = await requireAuth(
        new Request('https://kreathief.com/api/test', { headers: { Cookie: base64Cookie } })
      );
      expect(userFromB64Cookie.id).toBe('user-abc');

      // Chunked Supabase cookies (.0 + .1)
      const encodedArr = encodeURIComponent(JSON.stringify([validJwt, 'ref-2']));
      const mid = Math.floor(encodedArr.length / 2);
      const chunkedHeader = `sb-proj-auth-token.0=${encodedArr.slice(0, mid)}; sb-proj-auth-token.1=${encodedArr.slice(mid)}`;
      expect(extractSupabaseAccessTokenFromCookie(chunkedHeader)).toBe(validJwt);

      // Wrong audience MUST fail with 401 AND attach CORS headers
      const wrongAudJwt = await mintJwt({ sub: 'user-abc', aud: 'anon' });
      const badReq = new Request('https://kreathief.com/api/test', {
        headers: {
          Authorization: `Bearer ${wrongAudJwt}`,
          Origin: 'https://www.kreathief.com',
        },
      });
      let thrown: Response | null = null;
      try {
        await requireAuth(badReq);
      } catch (err) {
        thrown = err as Response;
      }
      expect(thrown).toBeInstanceOf(Response);
      expect(thrown!.status).toBe(401);
      expect(thrown!.headers.get('Access-Control-Allow-Origin')).toBe('https://www.kreathief.com');
      expect(thrown!.headers.get('Vary')).toBe('Origin');
    });

    it('resolves multi-origin CORS allowlist and never reflects arbitrary untrusted origins', () => {
      expect(isOriginAllowed('https://kreathief.com')).toBe(true);
      expect(isOriginAllowed('https://www.kreathief.com')).toBe(true);
      expect(isOriginAllowed('https://studio.kreathief.com')).toBe(true);
      expect(isOriginAllowed('https://evil.attacker.example')).toBe(false);

      const okOrigin = getOrigin(
        new Request('https://kreathief.com/api/x', { headers: { Origin: 'https://studio.kreathief.com' } })
      );
      expect(okOrigin).toBe('https://studio.kreathief.com');

      const blockedOrigin = getOrigin(
        new Request('https://kreathief.com/api/x', { headers: { Origin: 'https://evil.attacker.example' } })
      );
      expect(blockedOrigin).toBe('https://kreathief.com');
    });

    it('export-cmyk authenticates real HS256 JWTs on Node plain-object req.headers without returning 401', async () => {
      const jwt = await mintJwt({ sub: 'cmyk-real-user' });
      const pngBuffer = await sharp({
        create: {
          width: 8,
          height: 8,
          channels: 4,
          background: { r: 200, g: 50, b: 60, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      const res = createNodeRes();
      await exportCmykHandler(
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${jwt}`,
            origin: 'https://www.kreathief.com',
          },
          body: {
            imageDataUrl: `data:image/png;base64,${pngBuffer.toString('base64')}`,
            profile: 'FOGRA39',
            output: 'jpeg',
          },
        },
        res
      );

      expect(res.getStatus()).toBe(200);
      expect(res.getHeaders()['content-type']).toBe('image/jpeg');
      expect(res.getHeaders()['access-control-allow-origin']).toBe('https://www.kreathief.com');
    });

    it('handles both Node <20 and Node 20/22 { all: true } lookup callbacks in createPinnedLookup', () => {
      const lookup = createPinnedLookup('93.184.216.34', 4);

      let singleResult: any = null;
      (lookup as any)('example.com', { family: 4 }, (_err: unknown, address: string, family: number) => {
        singleResult = { address, family };
      });
      expect(singleResult).toEqual({ address: '93.184.216.34', family: 4 });

      let allResult: any = null;
      (lookup as any)('example.com', { all: true }, (_err: unknown, addresses: unknown) => {
        allResult = addresses;
      });
      expect(allResult).toEqual([{ address: '93.184.216.34', family: 4 }]);
    });

    it('validate-upload enforces auth (401), strict CORS allowlist, and 20 MB body cap (413)', async () => {
      // Unauthenticated request rejected with 401 and does NOT echo evil origin
      const unauthRes = await validateUploadHandler(
        new Request('https://kreathief.com/api/validate-upload', {
          method: 'POST',
          headers: { Origin: 'https://evil.attacker.example', 'Content-Type': 'image/png' },
          body: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
        })
      );
      expect(unauthRes.status).toBe(401);
      expect(unauthRes.headers.get('Access-Control-Allow-Origin')).toBe('https://kreathief.com');

      // Oversized Content-Length rejected with 413 before buffering
      const jwt = await mintJwt({ sub: 'uploader-1' });
      const bigHeaderRes = await validateUploadHandler(
        new Request('https://kreathief.com/api/validate-upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${jwt}`,
            Origin: 'https://www.kreathief.com',
            'Content-Type': 'image/png',
            'Content-Length': String(25 * 1024 * 1024),
          },
          body: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
        })
      );
      expect(bigHeaderRes.status).toBe(413);
      expect(bigHeaderRes.headers.get('Access-Control-Allow-Origin')).toBe('https://www.kreathief.com');
    });
  });

  describe('Item 6: SSRF guards (::ffff:, 100.64.0.0/10, DNS) & share-link email relay block', () => {
    it('blocks CGNAT 100.64.0.0/10, IPv4-mapped IPv6 ::ffff:, hex/octal/integer IPs, and allows public IPs', () => {
      expect(isPrivateIp('100.64.0.1')).toBe(true);
      expect(isPrivateIp('100.127.255.254')).toBe(true);
      expect(isPrivateIp('::ffff:127.0.0.1')).toBe(true);
      expect(isPrivateIp('::ffff:169.254.169.254')).toBe(true);
      expect(isPrivateIp('::ffff:100.64.0.5')).toBe(true);
      expect(isPrivateIp('::ffff:7f00:1')).toBe(true);
      expect(isPrivateIp('0:0:0:0:0:ffff:a9fe:a9fe')).toBe(true);
      expect(isPrivateIp('64:ff9b::127.0.0.1')).toBe(true);
      expect(isPrivateOrBlockedHostname('2130706433')).toBe(true);
      expect(isPrivateOrBlockedHostname('0x7f000001')).toBe(true);
      expect(isPrivateOrBlockedHostname('0177.0.0.1')).toBe(true);

      expect(isPrivateIp('93.184.216.34')).toBe(false);
      expect(isPrivateIp('2606:2800:220:1:248:1893:25c8:1946')).toBe(false);
    });

    it('blocks notification webhooks whose DNS resolves to CGNAT or ::ffff: loopback before fetch', async () => {
      const mockFetch = vi.fn();
      const res = await dispatchDesignerNotification({
        event: {
          eventType: 'comment_added',
          projectName: 'Brand Launch',
          projectId: 'proj-1',
          actorName: 'Client',
          commentText: 'Looks great',
        },
        notifyWebhookUrl: 'https://hooks.rebind.example/notify',
        fetchImpl: mockFetch as any,
        dnsLookupImpl: async () => [{ address: '::ffff:127.0.0.1', family: 6 }],
      });

      expect(res.webhookSent).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('blocks unauthenticated guests from setting notifyEmail/notifyWebhookUrl and blocks mismatched emails on share-link', async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      // Guest trying to attach victim email -> 401
      const guestEmailRes = await shareLinkHandler(
        new Request('https://kreathief.com/api/share-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: 'proj-1',
            state: { artboards: [] },
            notifyEmail: 'victim@example.org',
          }),
        })
      );
      expect(guestEmailRes.status).toBe(401);
      expect(fetchMock).not.toHaveBeenCalled();

      // Authenticated user trying to relay email to someone else's address -> 403
      const jwt = await mintJwt({ sub: 'user-1', email: 'designer@kreathief.com' });
      const relayRes = await shareLinkHandler(
        new Request('https://kreathief.com/api/share-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
          body: JSON.stringify({
            projectId: 'proj-1',
            state: { artboards: [] },
            notifyEmail: 'victim@external.com',
          }),
        })
      );
      expect(relayRes.status).toBe(403);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('Item 4: review-feedback.ts Auth, Password Gate, and View-Only Mode Enforcement', () => {
    it('blocks unauthenticated projectId access (401) and non-owner access (403), while allowing project owner', async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/rest/v1/projects?')) {
          if (url.includes('user_id=eq.user-owner-1')) {
            return new Response(JSON.stringify([{ id: 'proj-secret-1' }]), { status: 200 });
          }
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.includes('/rest/v1/review_comments?')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        return new Response('[]', { status: 200 });
      });
      vi.stubGlobal('fetch', fetchMock);

      // 1. Unauthenticated GET ?projectId=... -> 401
      const unauthGet = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback?projectId=proj-secret-1')
      );
      expect(unauthGet.status).toBe(401);

      // 2. Authenticated non-owner GET ?projectId=... -> 403
      const attackerJwt = await mintJwt({ sub: 'attacker-99' });
      const nonOwnerGet = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback?projectId=proj-secret-1', {
          headers: { Authorization: `Bearer ${attackerJwt}` },
        })
      );
      expect(nonOwnerGet.status).toBe(403);

      // 3. Authenticated owner GET ?projectId=... -> 200
      const ownerJwt = await mintJwt({ sub: 'user-owner-1' });
      const ownerGet = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback?projectId=proj-secret-1', {
          headers: { Authorization: `Bearer ${ownerJwt}` },
        })
      );
      expect(ownerGet.status).toBe(200);

      // 4. Unauthenticated POST signoff with raw projectId -> 401
      const forgedSignoff = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'signoff',
            projectId: 'proj-secret-1',
            decision: 'approved',
            clientName: 'Forged Client',
          }),
        })
      );
      expect(forgedSignoff.status).toBe(401);
    });

    it('enforces password_hash gate and mode=view read-only restrictions on share slugs', async () => {
      const passwordHash = await hashSharePassword('secret-review-pass');
      const viewShareRow = {
        slug: 'view1234',
        project_id: 'proj-1',
        project_name: 'Client Deck',
        owner_user_id: 'user-owner-1',
        mode: 'view',
        password_hash: null,
        version_hash: 'a'.repeat(64),
        expires_at: null,
      };
      const protectedShareRow = {
        slug: 'lock1234',
        project_id: 'proj-1',
        project_name: 'Secret Deck',
        owner_user_id: 'user-owner-1',
        mode: 'comment',
        password_hash: passwordHash,
        version_hash: 'b'.repeat(64),
        expires_at: null,
      };

      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url.includes('slug=eq.view1234')) {
            return new Response(JSON.stringify([viewShareRow]), { status: 200 });
          }
          if (url.includes('slug=eq.lock1234')) {
            return new Response(JSON.stringify([protectedShareRow]), { status: 200 });
          }
          if (url.includes('/rest/v1/review_comments')) {
            return new Response(JSON.stringify([]), { status: 200 });
          }
          return new Response(JSON.stringify([]), { status: 200 });
        })
      );

      // Password-protected share without token -> 401
      const lockedGet = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback?slug=lock1234')
      );
      expect(lockedGet.status).toBe(401);

      // Password-protected share WITH valid HMAC reviewToken -> 200
      const validToken = await issueReviewAccessToken({ slug: 'lock1234', passwordHash });
      const unlockedGet = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback?slug=lock1234', {
          headers: { 'X-Review-Token': validToken! },
        })
      );
      expect(unlockedGet.status).toBe(200);

      // View-only share attempting comment or signoff -> 403
      const viewCommentPost = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'comment',
            shareSlug: 'view1234',
            content: 'Should be blocked on view-only link',
          }),
        })
      );
      expect(viewCommentPost.status).toBe(403);

      const viewSignoffPost = await reviewFeedbackHandler(
        new Request('https://kreathief.com/api/review-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'signoff',
            shareSlug: 'view1234',
            decision: 'approved',
          }),
        })
      );
      expect(viewSignoffPost.status).toBe(403);
    });
  });

  describe('Item 5 & Item 10: Freepik metering/validation, AI credit refunds, Fal 4x arbitrage, Replicate model endpoint & polling IDOR', () => {
    it('meters Freepik paid endpoints, validates payloads, refunds on failure, and blocks polling IDOR', async () => {
      const ownerJwt = await mintJwt({ sub: 'user-fp-1' });
      const otherJwt = await mintJwt({ sub: 'user-fp-2' });

      const deductedCosts: number[] = [];
      const refundedCosts: number[] = [];

      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url.includes('/rest/v1/user_subscriptions')) {
            return new Response(JSON.stringify([{ plan_id: 'pro', status: 'active' }]), { status: 200 });
          }
          if (url.includes('/rpc/deduct_user_credits')) {
            const parsed = JSON.parse(String(init?.body || '{}'));
            deductedCosts.push(parsed.p_cost);
            return new Response(JSON.stringify([{ allowed: true, remaining: 48 }]), { status: 200 });
          }
          if (url.includes('/rpc/refund_user_credits')) {
            const parsed = JSON.parse(String(init?.body || '{}'));
            refundedCosts.push(parsed.p_cost);
            return new Response(JSON.stringify([{ refunded: true, remaining: 50 }]), { status: 200 });
          }
          if (url.includes('api.freepik.com/v1/ai/mystic/task_fp_owned')) {
            return new Response(JSON.stringify({ data: { status: 'COMPLETED' } }), { status: 200 });
          }
          if (url.includes('api.freepik.com/v1/ai/mystic')) {
            return new Response(JSON.stringify({ data: { task_id: 'task_fp_owned' } }), { status: 200 });
          }
          if (url.includes('api.freepik.com/v1/ai/beta/remove-background')) {
            return new Response('Upstream error', { status: 500 });
          }
          return new Response('{}', { status: 200 });
        })
      );

      // 1. Invalid payload rejected with 400 BEFORE deducting credits
      const badGen = await freepikHandler(
        new Request('https://kreathief.com/api/freepik?action=generate', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerJwt}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: '', injected_key: 'bad' }),
        })
      );
      expect(badGen.status).toBe(400);
      expect(deductedCosts).toEqual([]);

      // 2. Valid generate deducts 2 credits and registers task ownership
      const okGen = await freepikHandler(
        new Request('https://kreathief.com/api/freepik?action=generate', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerJwt}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: 'Luxury perfume poster', resolution: '2k' }),
        })
      );
      expect(okGen.status).toBe(200);
      expect(deductedCosts).toEqual([2]);
      const okGenData = await okGen.json();
      expect(okGenData.jobOwnerToken).toBeTruthy();

      // 3. Another user trying to poll task_fp_owned -> 403 (IDOR blocked)
      const idorPoll = await freepikHandler(
        new Request('https://kreathief.com/api/freepik?action=poll&taskId=task_fp_owned&basePath=/ai/mystic', {
          method: 'GET',
          headers: { Authorization: `Bearer ${otherJwt}` },
        })
      );
      expect(idorPoll.status).toBe(403);

      // 4. Owner polling task_fp_owned via GET -> 200
      const ownerPoll = await freepikHandler(
        new Request('https://kreathief.com/api/freepik?action=poll&taskId=task_fp_owned&basePath=/ai/mystic', {
          method: 'GET',
          headers: { Authorization: `Bearer ${ownerJwt}`, 'X-Job-Owner-Token': okGenData.jobOwnerToken },
        })
      );
      expect(ownerPoll.status).toBe(200);

      // 5. Upstream 500 on remove_bg refunds 1 credit automatically
      const failBg = await freepikHandler(
        new Request('https://kreathief.com/api/freepik?action=remove_bg', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerJwt}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_url: 'https://cdn.example.com/photo.png' }),
        })
      );
      expect(failBg.status).toBe(502);
      expect(deductedCosts).toEqual([2, 1]);
      expect(refundedCosts).toEqual([1]);
    });

    it('scales Fal credits by num_images (no 4x arbitrage), refunds on upstream errors, and blocks queue polling IDOR', async () => {
      const user1Jwt = await mintJwt({ sub: 'user-fal-1' });
      const user2Jwt = await mintJwt({ sub: 'user-fal-2' });
      const deductedCosts: number[] = [];
      const refundedCosts: number[] = [];

      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url.includes('/rest/v1/user_subscriptions')) {
            return new Response(JSON.stringify([{ plan_id: 'pro', status: 'active' }]), { status: 200 });
          }
          if (url.includes('/rpc/deduct_user_credits')) {
            const parsed = JSON.parse(String(init?.body || '{}'));
            deductedCosts.push(parsed.p_cost);
            return new Response(JSON.stringify([{ allowed: true, remaining: 38 }]), { status: 200 });
          }
          if (url.includes('/rpc/refund_user_credits')) {
            const parsed = JSON.parse(String(init?.body || '{}'));
            refundedCosts.push(parsed.p_cost);
            return new Response(JSON.stringify([{ refunded: true, remaining: 50 }]), { status: 200 });
          }
          if (url === 'https://fal.run/fal-ai/flux-pro') {
            return new Response('GPU OOM', { status: 500 });
          }
          if (url.startsWith('https://queue.fal.run/fal-ai/kling-video/v3/pro') && init?.method === 'POST') {
            return new Response(JSON.stringify({ request_id: 'fal_req_12345678' }), { status: 200 });
          }
          if (url.includes('/requests/fal_req_12345678/status')) {
            return new Response(JSON.stringify({ status: 'COMPLETED' }), { status: 200 });
          }
          return new Response('{}', { status: 200 });
        })
      );

      // 1. flux-pro (base 3 credits) * num_images: 4 = 12 credits deducted, then 12 credits refunded on Fal 500!
      const resFail = createNodeRes();
      await falHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${user1Jwt}` },
          body: {
            endpoint: 'https://fal.run/fal-ai/flux-pro',
            body: { prompt: 'Watch editorial', num_images: 4 },
          },
        },
        resFail
      );
      expect(resFail.getStatus()).toBe(502);
      expect(deductedCosts).toEqual([12]);
      expect(refundedCosts).toEqual([12]);

      // 2. Queue submit registers ownership for user-fal-1
      const resSubmit = createNodeRes();
      await falHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${user1Jwt}` },
          body: {
            mode: 'queue_submit',
            queueModel: 'fal-ai/kling-video/v3/pro',
            body: { prompt: 'Slow pan over watch' },
          },
        },
        resSubmit
      );
      expect(resSubmit.getStatus()).toBe(200);
      const token = resSubmit.getBody().jobOwnerToken;
      expect(token).toBeTruthy();

      // 3. User 2 attempting to poll User 1's requestId -> 403 IDOR blocked
      const resIdor = createNodeRes();
      await falHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${user2Jwt}` },
          body: {
            mode: 'queue_status',
            queueModel: 'fal-ai/kling-video/v3/pro',
            requestId: 'fal_req_12345678',
          },
        },
        resIdor
      );
      expect(resIdor.getStatus()).toBe(403);

      // 4. User 1 polling own job -> 200
      const resOwner = createNodeRes();
      await falHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${user1Jwt}` },
          body: {
            mode: 'queue_status',
            queueModel: 'fal-ai/kling-video/v3/pro',
            requestId: 'fal_req_12345678',
            jobOwnerToken: token,
          },
        },
        resOwner
      );
      expect(resOwner.getStatus()).toBe(200);
    });

    it('uses official Replicate model endpoint (no fake hash), refunds on error, and enforces prediction polling ownership', async () => {
      const user1Jwt = await mintJwt({ sub: 'user-rep-1' });
      const user2Jwt = await mintJwt({ sub: 'user-rep-2' });
      const calledUrls: string[] = [];
      const refundedCosts: number[] = [];

      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          calledUrls.push(url);
          if (url.includes('/rest/v1/user_subscriptions')) {
            return new Response(JSON.stringify([{ plan_id: 'pro', status: 'active' }]), { status: 200 });
          }
          if (url.includes('/rpc/deduct_user_credits')) {
            return new Response(JSON.stringify([{ allowed: true, remaining: 48 }]), { status: 200 });
          }
          if (url.includes('/rpc/refund_user_credits')) {
            const parsed = JSON.parse(String(init?.body || '{}'));
            refundedCosts.push(parsed.p_cost);
            return new Response(JSON.stringify([{ refunded: true, remaining: 50 }]), { status: 200 });
          }
          if (url === 'https://api.replicate.com/v1/models/nightmareai/real-esrgan/predictions') {
            const parsed = JSON.parse(String(init?.body || '{}'));
            if (parsed.input?.scale === 4) {
              return new Response('Replicate 503', { status: 503 });
            }
            return new Response(JSON.stringify({ id: 'pred_owned_999', status: 'starting' }), { status: 200 });
          }
          if (url === 'https://api.replicate.com/v1/predictions/pred_owned_999') {
            return new Response(JSON.stringify({ id: 'pred_owned_999', status: 'succeeded' }), { status: 200 });
          }
          return new Response('{}', { status: 200 });
        })
      );

      // 1. Start prediction uses official model endpoint (no fake version hash!)
      const startRes = await replicateHandler(
        new Request('https://kreathief.com/api/replicate?action=start', {
          method: 'POST',
          headers: { Authorization: `Bearer ${user1Jwt}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: 'https://cdn.example.com/photo.png', scale: 2 }),
        })
      );
      expect(startRes.status).toBe(200);
      expect(calledUrls).toContain('https://api.replicate.com/v1/models/nightmareai/real-esrgan/predictions');
      const startData = await startRes.json();
      expect(startData.jobOwnerToken).toBeTruthy();

      // 2. User 2 attempting to poll User 1's prediction -> 403
      const idorRes = await replicateHandler(
        new Request('https://kreathief.com/api/replicate?action=poll&id=pred_owned_999', {
          method: 'GET',
          headers: { Authorization: `Bearer ${user2Jwt}` },
        })
      );
      expect(idorRes.status).toBe(403);

      // 3. User 1 polling own prediction -> 200
      const ownerRes = await replicateHandler(
        new Request('https://kreathief.com/api/replicate?action=poll&id=pred_owned_999', {
          method: 'GET',
          headers: { Authorization: `Bearer ${user1Jwt}`, 'X-Job-Owner-Token': startData.jobOwnerToken },
        })
      );
      expect(ownerRes.status).toBe(200);

      // 4. Upstream Replicate failure refunds 2 credits
      const failRes = await replicateHandler(
        new Request('https://kreathief.com/api/replicate?action=start', {
          method: 'POST',
          headers: { Authorization: `Bearer ${user1Jwt}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: 'https://cdn.example.com/photo.png', scale: 4 }),
        })
      );
      expect(failRes.status).toBe(502);
      expect(refundedCosts).toEqual([2]);
    });

    it('refunds 1 credit in api/openrouter.ts when upstream OpenRouter returns an error', async () => {
      const jwt = await mintJwt({ sub: 'user-or-1' });
      const refundedCosts: number[] = [];

      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url.includes('/rest/v1/user_subscriptions')) {
            return new Response(JSON.stringify([{ plan_id: 'pro', status: 'active' }]), { status: 200 });
          }
          if (url.includes('/rpc/deduct_user_credits')) {
            return new Response(JSON.stringify([{ allowed: true, remaining: 49 }]), { status: 200 });
          }
          if (url.includes('/rpc/refund_user_credits')) {
            const parsed = JSON.parse(String(init?.body || '{}'));
            refundedCosts.push(parsed.p_cost);
            return new Response(JSON.stringify([{ refunded: true, remaining: 50 }]), { status: 200 });
          }
          if (url.includes('openrouter.ai')) {
            return new Response('Upstream overloaded', { status: 503 });
          }
          return new Response('{}', { status: 200 });
        })
      );

      const res = createNodeRes();
      await openrouterHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${jwt}` },
          body: {
            model: 'google/gemini-2.5-flash',
            messages: [{ role: 'user', content: 'Hello' }],
          },
        },
        res
      );

      expect(res.getStatus()).toBe(503);
      expect(refundedCosts).toEqual([1]);
    });
  });
});
