import { describe, it, expect, beforeEach, vi } from 'vitest';
import { authService } from './authService';
import { supabase } from '../lib/supabase/client';
import { analyticsService } from './analyticsService';

// Mock Supabase client
vi.mock('../lib/supabase/client', () => {
  const mockSupabase = {
    auth: {
      signInWithPassword: vi.fn(),
      signInWithIdToken: vi.fn(),
      signUp: vi.fn(),
      getSession: vi.fn(),
      signOut: vi.fn(),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: {
          subscription: {
            unsubscribe: vi.fn(),
          },
        },
      }),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn(),
      insert: vi.fn().mockReturnThis(),
    }),
  };
  return {
    supabase: mockSupabase,
    db: mockSupabase,
  };
});

describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('signIn', () => {
    it('should return user with valid credentials in QA bypass mode', async () => {
      // Set QA bypass mode
      const originalEnv = import.meta.env.MODE;
      // @ts-expect-error -- testing env mutation
      import.meta.env.MODE = 'test';
      import.meta.env.VITE_QA_BYPASS = 'true';

      const result = await authService.signIn('test@example.com', 'password');

      expect(result.user).toBeDefined();
      expect(result.user?.email).toBe('test@example.com');
      expect(result.user?.id).toBe('qa-user-id');
      expect(result.error).toBeNull();

      // Restore
      // @ts-expect-error -- testing env mutation
      import.meta.env.MODE = originalEnv;
      import.meta.env.VITE_QA_BYPASS = undefined;
    });

    it('should authenticate with real Supabase when QA bypass disabled', async () => {
      // Disable QA bypass
      import.meta.env.VITE_QA_BYPASS = 'false';

      const mockUser = { id: 'real-user-id', email: 'user@example.com' };
      const mockProfile = { name: 'Test User', plan: 'free' as const };

      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: mockUser },
        error: null,
      } as any);

      vi.mocked(supabase.from('').select('').eq('').single).mockResolvedValue({
        data: mockProfile,
        error: null,
      } as any);

      const result = await authService.signIn('user@example.com', 'Password123');

      expect(result.user).toBeDefined();
      expect(result.user?.id).toBe('real-user-id');
      expect(result.error).toBeNull();
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'user@example.com',
        password: 'Password123',
      });
    });

    it('should handle authentication errors gracefully', async () => {
      import.meta.env.VITE_QA_BYPASS = 'false';

      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null },
        error: new Error('Invalid credentials'),
      } as any);

      const result = await authService.signIn('wrong@email.com', 'wrongpass');

      expect(result.user).toBeNull();
      expect(result.error).toContain('Invalid credentials');
    });

    it('should handle network errors and emit safe analytics error code without raw error text', async () => {
      import.meta.env.VITE_QA_BYPASS = 'false';
      const trackSpy = vi.spyOn(analyticsService, 'track');

      vi.mocked(supabase.auth.signInWithPassword).mockRejectedValue(new Error('Network error for user@secret.com'));

      const result = await authService.signIn('test@example.com', 'password');

      expect(result.user).toBeNull();
      expect(result.error).toBe('Network connection error');
      expect(trackSpy).toHaveBeenCalledWith('auth_signin', {
        success: false,
        method: 'email',
        code: 'NETWORK_ERROR',
      });
      expect(JSON.stringify(trackSpy.mock.calls)).not.toContain('user@secret.com');
      trackSpy.mockRestore();
    });
  });

  describe('signUp', () => {
    it('should create new user with valid credentials', async () => {
      const mockUser = { id: 'new-user-id', email: 'newuser@example.com' };

      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: mockUser, session: { access_token: 'mock-session-token' } },
        error: null,
      } as any);

      const result = await authService.signUp('newuser@example.com', 'SecurePass123', 'New User');

      expect(result.user).toBeDefined();
      expect(result.user?.id).toBe('new-user-id');
      expect(result.error).toBeNull();
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: 'newuser@example.com',
        password: 'SecurePass123',
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: { name: 'New User' },
        },
      });
    });

    it('should require email confirmation when signUp returns no session', async () => {
      const mockUser = { id: 'pending-user-id', email: 'pending@example.com' };

      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: mockUser, session: null },
        error: null,
      } as any);

      const result = await authService.signUp('pending@example.com', 'SecurePass123', 'Pending User');

      expect(result.user).toBeNull();
      expect(result.error).toBeNull();
      expect(result.confirmationRequired).toBe(true);
    });

    it('should handle signup errors', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: null },
        error: new Error('Email already registered'),
      } as any);

      const result = await authService.signUp('existing@example.com', 'Password123', 'Test User');

      expect(result.user).toBeNull();
      expect(result.error).toContain('Email already registered');
    });
  });

  describe('getSession', () => {
    it('should return QA session when bypass active', async () => {
      import.meta.env.VITE_QA_BYPASS = 'true';
      localStorage.setItem(
        'kreathief_qa_session',
        JSON.stringify({
          id: 'qa-user-id',
          email: 'qa@test.com',
          name: 'QA User',
          plan: 'pro',
        })
      );

      const session = await authService.getSession();

      expect(session).toBeDefined();
      expect(session?.id).toBe('qa-user-id');
    });

    it('should return Supabase session when QA bypass disabled', async () => {
      import.meta.env.VITE_QA_BYPASS = 'false';

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'real-user-id', email: 'user@example.com' },
          },
        },
        error: null,
      } as any);

      const session = await authService.getSession();

      expect(session).toBeDefined();
      expect(session?.id).toBe('real-user-id');
      expect(supabase.auth.getSession).toHaveBeenCalled();
    });

    it('should reconcile active paid plan from user_subscriptions when profiles.plan is stale', async () => {
      import.meta.env.VITE_QA_BYPASS = 'false';

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'paid-user-id', email: 'paid@example.com' },
          },
        },
        error: null,
      } as any);

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { name: 'Paid User', plan: 'free' }, error: null }),
          } as any;
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: { plan_id: 'pro', plan: 'pro', status: 'active' }, error: null }),
        } as any;
      });

      const session = await authService.getSession();

      expect(session?.plan).toBe('pro');
    });

    it('should return null when no session exists', async () => {
      import.meta.env.VITE_QA_BYPASS = 'false';

      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: null },
        error: null,
      } as any);

      const session = await authService.getSession();

      expect(session).toBeNull();
    });
  });

  describe('signInWithGoogleIdToken', () => {
    it('authenticates via Supabase signInWithIdToken with nonce and returns hydrated user', async () => {
      localStorage.setItem('kreathief_guest_session', '{"id":"guest_1"}');
      vi.mocked(supabase.auth.signInWithIdToken).mockResolvedValue({
        data: {
          user: {
            id: 'google-user-123',
            email: 'creator@example.com',
            user_metadata: { full_name: 'Ada Creator', picture: 'https://lh3.googleusercontent.com/a/avatar' },
          },
        },
        error: null,
      } as any);

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { name: 'Ada Creator', plan: 'pro' }, error: null }),
          } as any;
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          insert: vi.fn().mockResolvedValue({ error: null }),
        } as any;
      });

      const result = await authService.signInWithGoogleIdToken('mock-google-jwt', 'raw-nonce-abc');

      expect(supabase.auth.signInWithIdToken).toHaveBeenCalledWith({
        provider: 'google',
        token: 'mock-google-jwt',
        nonce: 'raw-nonce-abc',
      });
      expect(localStorage.getItem('kreathief_guest_session')).toBeNull();
      expect(result.error).toBeNull();
      expect(result.user).toEqual({
        id: 'google-user-123',
        email: 'creator@example.com',
        name: 'Ada Creator',
        plan: 'pro',
        avatar: 'https://lh3.googleusercontent.com/a/avatar',
      });
    });

    it('returns an error when Supabase rejects the Google ID token', async () => {
      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn(),
        insert: vi.fn().mockResolvedValue({ error: null }),
      } as any);
      vi.mocked(supabase.auth.signInWithIdToken).mockResolvedValue({
        data: { user: null },
        error: new Error('Invalid nonce'),
      } as any);

      const result = await authService.signInWithGoogleIdToken('bad-token', 'bad-nonce');

      expect(result.user).toBeNull();
      expect(result.error).toContain('Invalid nonce');
    });
  });

  describe('signOut', () => {
    it('should clear both QA and Supabase sessions and disable Google One Tap auto-select', async () => {
      localStorage.setItem('kreathief_qa_session', 'mock-data');
      const disableAutoSelect = vi.fn();
      (window as any).google = { accounts: { id: { disableAutoSelect } } };

      await authService.signOut();

      expect(localStorage.getItem('kreathief_qa_session')).toBeNull();
      expect(disableAutoSelect).toHaveBeenCalledTimes(1);
      expect(supabase.auth.signOut).toHaveBeenCalled();

      delete (window as any).google;
    });
  });

  describe('onAuthChange', () => {
    it('should return empty unsubscribe function in QA bypass mode', () => {
      // @ts-expect-error -- testing env mutation
      import.meta.env.MODE = 'test';
      import.meta.env.VITE_QA_BYPASS = 'true';

      const unsubscribe = authService.onAuthChange(vi.fn());

      expect(unsubscribe).toBeInstanceOf(Function);
      expect(unsubscribe()).toBeUndefined();
    });

    it('should setup Supabase listener when QA bypass disabled', () => {
      import.meta.env.VITE_QA_BYPASS = 'false';

      const mockUnsubscribe = vi.fn();
      vi.mocked(supabase.auth.onAuthStateChange).mockReturnValue({
        data: {
          subscription: {
            unsubscribe: mockUnsubscribe,
          },
        },
      } as any);

      const callback = vi.fn();
      const unsubscribe = authService.onAuthChange(callback);

      expect(supabase.auth.onAuthStateChange).toHaveBeenCalled();
      expect(unsubscribe).toBeInstanceOf(Function);

      unsubscribe();
      expect(mockUnsubscribe).toHaveBeenCalled();
    });
  });
});
