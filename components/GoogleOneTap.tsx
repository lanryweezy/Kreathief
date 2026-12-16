import React, { useEffect, useRef } from 'react';
import { config } from '../config';
import { isSupabaseConfigured } from '../lib/supabase/client';
import { authService } from '../services/authService';
import type { User } from '../types';
import { log } from '../utils/log';

interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

interface GooglePromptMomentNotification {
  isNotDisplayed?: () => boolean;
  getNotDisplayedReason?: () => string;
  isSkippedMoment?: () => boolean;
  getSkippedReason?: () => string;
  isDismissedMoment?: () => boolean;
  getDismissedReason?: () => string;
}

interface GoogleAccountsId {
  initialize: (options: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    nonce?: string;
    context?: 'signin' | 'signup' | 'use';
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    itp_support?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  prompt: (momentListener?: (notification: GooglePromptMomentNotification) => void) => void;
  cancel: () => void;
  disableAutoSelect: () => void;
}

interface WindowWithGoogle extends Window {
  google?: {
    accounts?: {
      id?: GoogleAccountsId;
    };
  };
}

export interface GoogleOneTapProps {
  /** Controls whether the prompt should initialize and display */
  enabled?: boolean;
  /** Prompt wording context shown by Google Identity Services */
  context?: 'signin' | 'signup' | 'use';
  /** Auto-select returning Google users (off by default to keep consent explicit) */
  autoSelect?: boolean;
  /** Optional explicit client ID override (defaults to VITE_GOOGLE_CLIENT_ID) */
  clientId?: string;
  /** Called once Supabase confirms the user session */
  onSuccess?: (user: User) => void;
  /** Called if credential exchange with Supabase fails */
  onError?: (errorMessage: string) => void;
}

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let gsiLoadPromise: Promise<GoogleAccountsId | null> | null = null;
let runtimeClientIdPromise: Promise<string> | null = null;

/**
 * Generates a raw cryptographic nonce for Supabase signInWithIdToken and its
 * SHA-256 hex digest for Google Identity Services initialization.
 */
export async function generateGoogleNonce(): Promise<{ rawNonce: string; hashedNonce: string }> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const rawNonce = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');

  const encoded = new TextEncoder().encode(rawNonce);
  const digestBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const hashedNonce = Array.from(new Uint8Array(digestBuffer), (b) => b.toString(16).padStart(2, '0')).join('');

  return { rawNonce, hashedNonce };
}

/**
 * Resolves the Google Web Client ID from Vite build env or /api/config fallback.
 */
async function resolveGoogleClientId(override?: string): Promise<string> {
  const direct = (override ?? config.google.clientId ?? '').trim();
  if (direct) {
    return direct;
  }

  if (typeof window === 'undefined' || import.meta.env.MODE === 'test') {
    return '';
  }

  if (!runtimeClientIdPromise) {
    runtimeClientIdPromise = fetch('/api/config?action=get_client_config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => (typeof data?.google?.clientId === 'string' ? data.google.clientId.trim() : ''))
      .catch(() => '');
  }

  return runtimeClientIdPromise;
}

/**
 * Dynamically loads Google Identity Services once on demand without blocking initial render.
 */
export function loadGoogleIdentityScript(): Promise<GoogleAccountsId | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }

  const win = window as WindowWithGoogle;
  if (win.google?.accounts?.id) {
    return Promise.resolve(win.google.accounts.id);
  }

  if (gsiLoadPromise) {
    return gsiLoadPromise;
  }

  gsiLoadPromise = new Promise<GoogleAccountsId | null>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SCRIPT_SRC}"]`);
    if (existing) {
      if (win.google?.accounts?.id) {
        resolve(win.google.accounts.id);
        return;
      }
      existing.addEventListener('load', () => resolve(win.google?.accounts?.id ?? null), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gsiLoadPromise = null;
          resolve(null);
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.kreathiefGsi = 'true';
    script.onload = () => resolve(win.google?.accounts?.id ?? null);
    script.onerror = () => {
      gsiLoadPromise = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

/** Reset internal memoized loaders (for unit tests) */
export function __resetGoogleOneTapLoaderForTests(): void {
  gsiLoadPromise = null;
  runtimeClientIdPromise = null;
}

export const GoogleOneTap: React.FC<GoogleOneTapProps> = ({
  enabled = true,
  context = 'signin',
  autoSelect = false,
  clientId,
  onSuccess,
  onError,
}) => {
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const isExchangingRef = useRef(false);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    // Do not prompt when Supabase is not configured or local dev QA bypass is enabled
    if (!isSupabaseConfigured || (import.meta.env.DEV && config.supabase.useQABypass)) {
      return;
    }

    let cancelled = false;
    let activeGsi: GoogleAccountsId | null = null;

    const initOneTap = async () => {
      try {
        const resolvedClientId = await resolveGoogleClientId(clientId);
        if (cancelled || !resolvedClientId) {
          return;
        }

        // Abort if user already has an active Supabase session
        const existingUser = await authService.getSession();
        if (cancelled || existingUser) {
          return;
        }

        const gsi = await loadGoogleIdentityScript();
        if (cancelled || !gsi) {
          return;
        }

        activeGsi = gsi;
        const { rawNonce, hashedNonce } = await generateGoogleNonce();
        if (cancelled) {
          return;
        }

        gsi.initialize({
          client_id: resolvedClientId,
          nonce: hashedNonce,
          context,
          auto_select: autoSelect,
          cancel_on_tap_outside: true,
          itp_support: true,
          use_fedcm_for_prompt: true,
          callback: async (response: GoogleCredentialResponse) => {
            if (cancelled || isExchangingRef.current || !response.credential) {
              return;
            }
            isExchangingRef.current = true;
            try {
              const result = await authService.signInWithGoogleIdToken(response.credential, rawNonce);
              if (cancelled) {
                return;
              }
              if (result.error) {
                onErrorRef.current?.(result.error);
                return;
              }
              if (result.user) {
                onSuccessRef.current?.(result.user);
              }
            } catch (err) {
              log.error('[GoogleOneTap] Failed to complete One Tap sign-in', err);
              if (!cancelled) {
                onErrorRef.current?.('Google One Tap sign-in failed. Please try Continue with Google.');
              }
            } finally {
              isExchangingRef.current = false;
            }
          },
        });

        gsi.prompt((notification) => {
          if (notification?.isNotDisplayed?.()) {
            log.debug('[GoogleOneTap] Prompt not displayed', {
              reason: notification.getNotDisplayedReason?.(),
            });
          } else if (notification?.isSkippedMoment?.()) {
            log.debug('[GoogleOneTap] Prompt skipped', {
              reason: notification.getSkippedReason?.(),
            });
          }
        });
      } catch (err) {
        log.debug('[GoogleOneTap] Initialization skipped', { error: err });
      }
    };

    void initOneTap();

    return () => {
      cancelled = true;
      try {
        activeGsi?.cancel?.();
      } catch {
        // Ignore cleanup errors if GIS is unavailable
      }
    };
  }, [enabled, context, autoSelect, clientId]);

  return null;
};

export default GoogleOneTap;
