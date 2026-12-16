import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GoogleOneTap, generateGoogleNonce, __resetGoogleOneTapLoaderForTests } from './GoogleOneTap';
import { authService } from '../services/authService';

vi.mock('../config', () => ({
  config: {
    supabase: {
      url: 'https://test.supabase.co',
      anonKey: 'test-anon-key',
      useQABypass: false,
    },
    google: {
      clientId: '',
    },
  },
}));

vi.mock('../lib/supabase/client', () => ({
  isSupabaseConfigured: true,
  supabase: {},
  db: {},
}));

vi.mock('../services/authService', () => ({
  authService: {
    getSession: vi.fn(),
    signInWithGoogleIdToken: vi.fn(),
  },
}));

describe('GoogleOneTap', () => {
  const initializeMock = vi.fn();
  const promptMock = vi.fn();
  const cancelMock = vi.fn();
  const disableAutoSelectMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    __resetGoogleOneTapLoaderForTests();
    vi.mocked(authService.getSession).mockResolvedValue(null);
    (window as any).google = {
      accounts: {
        id: {
          initialize: initializeMock,
          prompt: promptMock,
          cancel: cancelMock,
          disableAutoSelect: disableAutoSelectMock,
        },
      },
    };
  });

  afterEach(() => {
    delete (window as any).google;
  });

  it('generates a 64-char raw hex nonce and distinct 64-char SHA-256 hex digest', async () => {
    const { rawNonce, hashedNonce } = await generateGoogleNonce();
    expect(rawNonce).toMatch(/^[0-9a-f]{64}$/);
    expect(hashedNonce).toMatch(/^[0-9a-f]{64}$/);
    expect(hashedNonce).not.toBe(rawNonce);
  });

  it('does not prompt when no Google client ID is configured', async () => {
    render(<GoogleOneTap clientId="" />);
    await new Promise((r) => setTimeout(r, 20));
    expect(initializeMock).not.toHaveBeenCalled();
    expect(promptMock).not.toHaveBeenCalled();
  });

  it('does not prompt when a user session is already active', async () => {
    vi.mocked(authService.getSession).mockResolvedValue({
      id: 'existing-user',
      email: 'user@example.com',
      name: 'User',
      plan: 'free',
    });

    render(<GoogleOneTap clientId="test-client-id.apps.googleusercontent.com" />);
    await waitFor(() => expect(authService.getSession).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(initializeMock).not.toHaveBeenCalled();
  });

  it('initializes GIS with hashed nonce and FedCM, exchanges ID token with raw nonce, and cancels on unmount', async () => {
    const onSuccess = vi.fn();
    const mockUser = {
      id: 'u-google-1',
      email: 'creator@example.com',
      name: 'Creator',
      plan: 'free' as const,
    };
    vi.mocked(authService.signInWithGoogleIdToken).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    const { unmount } = render(
      <GoogleOneTap clientId="test-client-id.apps.googleusercontent.com" context="signup" onSuccess={onSuccess} />
    );

    await waitFor(() => expect(initializeMock).toHaveBeenCalledTimes(1));
    expect(promptMock).toHaveBeenCalledTimes(1);

    const initOptions = initializeMock.mock.calls[0][0];
    expect(initOptions.client_id).toBe('test-client-id.apps.googleusercontent.com');
    expect(initOptions.context).toBe('signup');
    expect(initOptions.use_fedcm_for_prompt).toBe(true);
    expect(initOptions.nonce).toMatch(/^[0-9a-f]{64}$/);

    // Simulate Google returning a signed credential JWT
    await initOptions.callback({ credential: 'header.payload.signature' });

    await waitFor(() => expect(authService.signInWithGoogleIdToken).toHaveBeenCalledTimes(1));
    const [tokenArg, rawNonceArg] = vi.mocked(authService.signInWithGoogleIdToken).mock.calls[0];
    expect(tokenArg).toBe('header.payload.signature');
    expect(rawNonceArg).toMatch(/^[0-9a-f]{64}$/);
    expect(rawNonceArg).not.toBe(initOptions.nonce);
    expect(onSuccess).toHaveBeenCalledWith(mockUser);

    unmount();
    expect(cancelMock).toHaveBeenCalledTimes(1);
  });
});
