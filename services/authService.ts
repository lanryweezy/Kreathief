import { db as supabase } from '../lib/supabase/client';
import type { User } from '../types';
import type { Profile } from '../lib/supabase/types';
import { logger } from './logger';
import { log } from '../utils/log';
import { logSecurityEvent } from '../utils/securityLogger';
import { analyticsService } from './analyticsService';
import { getErrorDetails } from '../utils/errorMessages';

export interface AuthResult {
  user: User | null;
  error: string | null;
  confirmationRequired?: boolean;
}

export class AuthService {
  private authListener: (() => void) | null = null;
  private hasLoggedQaSession = false;
  private hasLoggedQaSync = false;

  /**
   * Initialize auth state listener
   * Call this once in your main app (App.tsx)
   */
  initAuthListener(onAuthChange: (user: User | null) => void): () => void {
    if (this.authListener) {
      return this.authListener;
    }

    // Listen to Supabase auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: any, session: any) => {
      log.info('[AuthService] Auth state changed', { event, hasSession: !!session });

      if (session?.user) {
        // Fetch profile from Supabase
        this.fetchProfile(session.user.id)
          .then((profile) => {
            const user: User = {
              id: session.user.id,
              email: session.user.email || '',
              name:
                profile?.name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User',
              plan: profile?.plan || 'free',
              avatar:
                profile?.avatar_url ||
                profile?.avatar ||
                session.user.user_metadata?.avatar_url ||
                session.user.user_metadata?.picture ||
                `https://api.dicebear.com/7.x/bottts/svg?seed=${session.user.id}`,
            };
            onAuthChange(user);
          })
          .catch((err) => {
            log.error('[AuthService] Failed to fetch profile; falling back to session metadata', err);
            const fallbackUser: User = {
              id: session.user.id,
              email: session.user.email || '',
              name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User',
              plan: 'free',
              avatar:
                session.user.user_metadata?.avatar_url ||
                session.user.user_metadata?.picture ||
                `https://api.dicebear.com/7.x/bottts/svg?seed=${session.user.id}`,
            };
            onAuthChange(fallbackUser);
          });
      } else if (event === 'SIGNED_OUT') {
        onAuthChange(null);
      }
    });

    const cleanup = () => {
      subscription.unsubscribe();
      if (this.authListener === cleanup) {
        this.authListener = null;
      }
    };
    this.authListener = cleanup;
    return cleanup;
  }

  /**
   * Helper to fetch user profile and reconcile authoritative paid plan from user_subscriptions
   */
  private async fetchProfile(userId: string): Promise<any> {
    let profile: any = null;
    try {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();

      if (error) {
        log.debug('[AuthService] Profile not found, will be created on first save', { userId });
      } else {
        profile = data;
      }
    } catch (err) {
      log.error('[AuthService] Error fetching profile', err);
    }

    // Reconcile with user_subscriptions so paid upgrades are reflected immediately even if profiles.plan lags
    try {
      const subQuery = (supabase as any).from?.('user_subscriptions');
      if (subQuery && typeof subQuery.select === 'function') {
        const subResult = await subQuery.select('plan_id, plan, status').eq('user_id', userId).maybeSingle?.();
        const sub = subResult?.data;
        if (sub) {
          const isCanceled = sub.status === 'canceled' || sub.status === 'cancelled' || sub.status === 'unpaid';
          const rawPlan = String(sub.plan_id || sub.plan || '').toLowerCase();
          const subPlan =
            !isCanceled && (rawPlan === 'pro' || rawPlan === 'team' || rawPlan === 'enterprise') ? rawPlan : 'free';
          if (subPlan !== 'free') {
            return { ...(profile || {}), plan: subPlan };
          }
          if (isCanceled && profile?.plan && profile.plan !== 'free') {
            return { ...profile, plan: 'free' };
          }
        }
      }
    } catch {
      // Fall back cleanly to profiles.plan if user_subscriptions is unavailable
    }

    return profile;
  }
  private isQABypassActive(): boolean {
    if (import.meta.env.VITE_QA_BYPASS === 'false' || import.meta.env.VITE_USE_QA_BYPASS === 'false') {
      return false;
    }
    return (
      (import.meta.env.DEV || import.meta.env.MODE === 'test') &&
      (import.meta.env.VITE_QA_BYPASS === 'true' ||
        import.meta.env.VITE_USE_QA_BYPASS === 'true' ||
        (typeof window !== 'undefined' && Boolean((window as any).VITE_QA_BYPASS)))
    );
  }

  /**
   * Sign in as a Guest without credentials
   */
  async signInAsGuest(name = 'Guest Creator'): Promise<AuthResult> {
    const guestUser: User = {
      id: `guest_${Date.now()}`,
      email: 'guest@kreathief.app',
      name,
      plan: 'free',
      isGuest: true,
      avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=guest',
    };
    localStorage.setItem('kreathief_guest_session', JSON.stringify(guestUser));
    log.info('[AuthService] Signed in as guest', { userId: guestUser.id });
    return { user: guestUser, error: null };
  }

  /**
   * Resend account confirmation email
   */
  async resendConfirmation(email: string): Promise<{ error: string | null }> {
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
      });
      if (error) {
        return { error: error.message };
      }
      return { error: null };
    } catch (err) {
      return { error: getErrorDetails(err).message };
    }
  }

  /**
   * Sign up with email and password
   */
  async signUp(email: string, password: string, name: string): Promise<AuthResult> {
    try {
      if (this.isQABypassActive()) {
        const mockUser: User = {
          id: `qa_${Date.now()}`,
          email,
          name: name || email.split('@')[0],
          plan: 'free',
        };
        localStorage.setItem('kreathief_qa_session', JSON.stringify(mockUser));
        return { user: mockUser, error: null };
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            name,
          },
        },
      });

      if (error) {
        logger.error('Sign up failed', { error: error.message });
        analyticsService.track('auth_signup', { success: false, method: 'email', code: getErrorDetails(error).code });
        return { user: null, error: error.message };
      }

      if (!data.user) {
        return { user: null, error: 'No user returned' };
      }

      // Create profile
      const profileInsert: any = {
        id: data.user.id,
        email,
        name,
        plan: 'free',
      };

      const { error: profileError } = await supabase.from('profiles').insert(profileInsert);

      if (profileError) {
        logger.error('Failed to create profile', { error: profileError.message });
      }

      // If Supabase did not issue an active session yet, email confirmation is required.
      // Do NOT log the user into the workspace unconfirmed, or their reload will lose all work.
      if (!data.session) {
        analyticsService.track('auth_signup', { success: true, method: 'email', confirmationRequired: true });
        return { user: null, error: null, confirmationRequired: true };
      }

      const user: User = {
        id: data.user.id,
        email,
        name,
        plan: 'free',
      };

      analyticsService.track('auth_signup', { success: true, method: 'email' });
      return { user, error: null };
    } catch (err) {
      logger.error('Sign up error', { error: err });
      analyticsService.track('auth_signup', {
        success: false,
        method: 'email',
        code: getErrorDetails(err).code,
      });
      return { user: null, error: getErrorDetails(err).message };
    }
  }

  /**
   * Sign in with email and password
   *
   * DEVELOPMENT MODE: Uses QA bypass for testing
   * PRODUCTION MODE: Uses real Supabase authentication
   */
  async signIn(email: string, password: string): Promise<AuthResult> {
    try {
      // Check if we should use QA bypass (development only)
      if (this.isQABypassActive()) {
        log.info('[AuthService] Using QA bypass for development', { email });
        const mockUser: User = {
          id: 'qa-user-id',
          email: email,
          name: email.split('@')[0],
          plan: 'pro',
        };
        localStorage.setItem('kreathief_qa_session', JSON.stringify(mockUser));
        return { user: mockUser, error: null };
      }

      // Use real Supabase authentication
      log.info('[AuthService] Attempting Supabase sign in', { email });
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        log.error('[AuthService] Sign in failed', error, { email });
        logSecurityEvent('LOGIN_ATTEMPT', 'anonymous', { email, success: false, error: error.message });
        analyticsService.track('auth_signin', { success: false, method: 'email', code: getErrorDetails(error).code });
        return { user: null, error: error.message };
      }

      if (!data.user) {
        return { user: null, error: 'No user returned' };
      }

      // Fetch profile
      const profile = await this.fetchProfile(data.user.id);

      const user: User = {
        id: data.user.id,
        email: data.user.email || email,
        name: profile?.name || email.split('@')[0],
        plan: profile?.plan || 'free',
      };

      log.info('[AuthService] Sign in successful', { userId: user.id });
      logSecurityEvent('LOGIN_ATTEMPT', user.id, { email, success: true });
      analyticsService.track('auth_signin', { success: true, method: 'email' });
      return { user, error: null };
    } catch (err) {
      log.error('[AuthService] Sign in error', err);
      analyticsService.track('auth_signin', {
        success: false,
        method: 'email',
        code: getErrorDetails(err).code,
      });
      return { user: null, error: getErrorDetails(err).message };
    }
  }

  /**
   * Sign in with Google OAuth
   */
  async signInWithGoogle(redirectPath?: string | null): Promise<AuthResult> {
    try {
      try {
        localStorage.removeItem('kreathief_guest_session');
        if (redirectPath && redirectPath.startsWith('/') && !redirectPath.startsWith('//')) {
          sessionStorage.setItem('kreathief_post_auth_redirect', redirectPath);
        }
      } catch {
        // Ignore storage restrictions
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        logger.error('Google sign in failed', { error: error.message });
        analyticsService.track('auth_signin', { success: false, method: 'google', code: getErrorDetails(error).code });
        return { user: null, error: error.message };
      }

      // User will be redirected to Google
      analyticsService.track('auth_signin', { success: true, method: 'google' });
      return { user: null, error: null };
    } catch (err) {
      logger.error('Google sign in error', { error: err });
      analyticsService.track('auth_signin', {
        success: false,
        method: 'google',
        code: getErrorDetails(err).code,
      });
      return { user: null, error: getErrorDetails(err).message };
    }
  }

  /**
   * Sign in with a Google One Tap ID token (JWT) via Supabase Auth
   */
  async signInWithGoogleIdToken(idToken: string, nonce: string): Promise<AuthResult> {
    try {
      if (!idToken) {
        return { user: null, error: 'Missing Google credential token' };
      }

      try {
        localStorage.removeItem('kreathief_guest_session');
      } catch {
        // Ignore storage restrictions
      }

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
        nonce,
      });

      if (error) {
        logger.error('Google One Tap sign in failed', { error: error.message });
        logSecurityEvent('LOGIN_ATTEMPT', 'anonymous', {
          method: 'google_one_tap',
          success: false,
          error: error.message,
        });
        analyticsService.track('auth_signin', {
          success: false,
          method: 'google_one_tap',
          code: getErrorDetails(error).code,
        });
        return { user: null, error: error.message };
      }

      if (!data.user) {
        return { user: null, error: 'No user returned from Google sign in' };
      }

      const profile = await this.fetchProfile(data.user.id);

      const user: User = {
        id: data.user.id,
        email: data.user.email || '',
        name:
          profile?.name ||
          data.user.user_metadata?.full_name ||
          data.user.user_metadata?.name ||
          data.user.email?.split('@')[0] ||
          'User',
        plan: profile?.plan || 'free',
        avatar:
          profile?.avatar ||
          data.user.user_metadata?.avatar_url ||
          data.user.user_metadata?.picture ||
          `https://api.dicebear.com/7.x/bottts/svg?seed=${data.user.id}`,
      };

      log.info('[AuthService] Google One Tap sign in successful', { userId: user.id });
      logSecurityEvent('LOGIN_ATTEMPT', user.id, { method: 'google_one_tap', success: true });
      analyticsService.track('auth_signin', { success: true, method: 'google_one_tap' });
      return { user, error: null };
    } catch (err) {
      logger.error('Google One Tap sign in error', { error: err });
      analyticsService.track('auth_signin', {
        success: false,
        method: 'google_one_tap',
        code: getErrorDetails(err).code,
      });
      return { user: null, error: getErrorDetails(err).message };
    }
  }

  /**
   * Sign out and clear session
   */
  async signOut(): Promise<void> {
    try {
      // Clear QA bypass if exists
      localStorage.removeItem('kreathief_qa_session');
      localStorage.removeItem('kreathief_guest_session');

      // Prevent Google One Tap from immediately auto-signing back in after explicit sign out
      if (typeof window !== 'undefined') {
        const gsi = (window as unknown as { google?: { accounts?: { id?: { disableAutoSelect?: () => void } } } })
          .google?.accounts?.id;
        gsi?.disableAutoSelect?.();
      }

      // Sign out from Supabase
      await supabase.auth.signOut();

      log.info('[AuthService] User signed out');
      analyticsService.track('auth_signout', { success: true });
    } catch (err) {
      log.error('[AuthService] Sign out error', err);
      analyticsService.track('auth_signout', {
        success: false,
        code: getErrorDetails(err).code,
      });
    }
  }

  /**
   * Get current user session
   * Checks both localStorage (QA bypass) and Supabase session
   */
  async getSession(): Promise<User | null> {
    try {
      // First check for QA bypass session — only honored in dev mode or while
      // the bypass flag is enabled, so a stale session never leaks into production.
      const useQABypass = this.isQABypassActive();
      const savedUser = localStorage.getItem('kreathief_qa_session');
      if (savedUser) {
        if (useQABypass) {
          if (!this.hasLoggedQaSession) {
            this.hasLoggedQaSession = true;
            log.debug('[AuthService] Found QA bypass session');
          }
          return JSON.parse(savedUser);
        }
        // Bypass disabled in production: purge the stale session
        localStorage.removeItem('kreathief_qa_session');
      }

      // Purge any legacy Guest session so it can never shadow a real authenticated account
      if (localStorage.getItem('kreathief_guest_session')) {
        localStorage.removeItem('kreathief_guest_session');
      }

      // Check Supabase session
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        return null;
      }

      // Fetch profile
      const profile = await this.fetchProfile(session.user.id);

      const user: User = {
        id: session.user.id,
        email: session.user.email || '',
        name: profile?.name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User',
        plan: profile?.plan || 'free',
        avatar:
          profile?.avatar ||
          session.user.user_metadata?.avatar_url ||
          session.user.user_metadata?.picture ||
          `https://api.dicebear.com/7.x/bottts/svg?seed=${session.user.id}`,
      };

      log.debug('[AuthService] Retrieved Supabase session', { userId: user.id });
      return user;
    } catch (err) {
      log.error('[AuthService] Error getting session', err);
      return null;
    }
  }

  /**
   * Listen for auth changes
   *
   * DEVELOPMENT: Returns empty function if using QA bypass
   * PRODUCTION: Listens to Supabase auth state changes
   */
  onAuthChange(callback: (user: User | null) => void): () => void {
    // Check if using QA bypass
    const useQABypass = this.isQABypassActive();

    if (useQABypass) {
      if (!this.hasLoggedQaSync) {
        this.hasLoggedQaSync = true;
        log.debug('[AuthService] QA bypass active - syncing QA session');
      }
      this.getSession().then((user) => {
        if (user) {
          callback(user);
        }
      });
      return () => {}; // Return empty unsubscribe function
    }

    // Use real Supabase auth listener
    return this.initAuthListener(callback);
  }

  /**
   * Update user profile
   */
  async updateProfile(updates: Partial<Profile>): Promise<{ error: string | null }> {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return { error: 'Not authenticated' };
      }

      const { error } = await (supabase as any).from('profiles').update(updates).eq('id', user.id);

      if (error) {
        logger.error('Profile update failed', { error: error.message });
        return { error: error.message };
      }

      return { error: null };
    } catch (err) {
      logger.error('Profile update error', { error: err });
      return { error: getErrorDetails(err).message };
    }
  }

  /**
   * Reset password
   */
  async resetPassword(email: string): Promise<{ error: string | null }> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });

      if (error) {
        logger.error('Password reset failed', { error: error.message });
        return { error: error.message };
      }

      return { error: null };
    } catch (err) {
      logger.error('Password reset error', { error: err });
      return { error: getErrorDetails(err).message };
    }
  }

  /**
   * Update password after clicking a recovery link or while signed in
   */
  async updatePassword(newPassword: string): Promise<{ error: string | null }> {
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        logger.error('Password update failed', { error: error.message });
        return { error: error.message };
      }
      return { error: null };
    } catch (err) {
      logger.error('Password update error', { error: err });
      return { error: getErrorDetails(err).message };
    }
  }
}

export const authService = new AuthService();
