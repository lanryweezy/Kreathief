import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';

const rawSupabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
const jwtSecretRaw = (process.env.SUPABASE_JWT_SECRET || '').trim();
const SUPABASE_JWT_SECRET = jwtSecretRaw ? new TextEncoder().encode(jwtSecretRaw) : null;
const SUPABASE_JWKS = rawSupabaseUrl
  ? createRemoteJWKSet(new URL(`${rawSupabaseUrl}/auth/v1/.well-known/jwks.json`))
  : null;

if (!SUPABASE_JWKS && !SUPABASE_JWT_SECRET) {
  console.error(
    '[Auth] Neither SUPABASE_URL (JWKS) nor SUPABASE_JWT_SECRET is set — JWT verification will fail closed'
  );
}

interface AuthUser {
  id: string;
  email?: string;
  role?: string;
}

export async function requireAuth(request: Request | any): Promise<AuthUser> {
  // SECURITY: QA bypass is only allowed in development/test environments.
  // Production deployments must set VITE_USE_QA_BYPASS=false in Vercel env.
  const isDevEnv = process.env.VERCEL_ENV !== 'production' && process.env.NODE_ENV !== 'production';
  if (isDevEnv && process.env.VITE_USE_QA_BYPASS === 'true') {
    console.warn('[Auth] QA bypass active — NOT for production use');
    return { id: 'qa-bypass-user', role: 'admin' };
  }

  // Accept both native Request (edge fns) and VercelRequest (node fns, plain-object headers)
  const headers: Headers = request.headers instanceof Headers ? request.headers : new Headers(request.headers || {});

  const authHeader = headers.get('Authorization');
  const cookieHeader = headers.get('Cookie');

  let token: string | undefined;

  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else if (cookieHeader) {
    const match = cookieHeader.match(/sb-[^=]+-auth-token=([^;]+)/);
    if (match) {
      token = decodeURIComponent(match[1]);
    }
  }

  if (!token) {
    throw new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!SUPABASE_JWKS && !SUPABASE_JWT_SECRET) {
    throw new Response(JSON.stringify({ error: 'Authentication service misconfigured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const allowedIssuers = rawSupabaseUrl ? [rawSupabaseUrl, `${rawSupabaseUrl}/auth/v1`] : undefined;
    const header = decodeProtectedHeader(token);
    const verifyOpts = allowedIssuers ? { issuer: allowedIssuers } : {};

    const { payload } =
      header.alg === 'HS256' && SUPABASE_JWT_SECRET
        ? await jwtVerify(token, SUPABASE_JWT_SECRET, { algorithms: ['HS256'], ...verifyOpts })
        : SUPABASE_JWKS
          ? await jwtVerify(token, SUPABASE_JWKS, { algorithms: ['ES256', 'RS256'], ...verifyOpts })
          : await jwtVerify(token, SUPABASE_JWT_SECRET!, { algorithms: ['HS256'], ...verifyOpts });

    return {
      id: payload.sub!,
      email: payload.email as string | undefined,
      role: payload.role as string | undefined,
    };
  } catch {
    throw new Response(JSON.stringify({ error: 'Invalid or expired token' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
