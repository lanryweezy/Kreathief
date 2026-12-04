import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Auth } from './Auth';
import { analyticsService } from '../services/analyticsService';

vi.mock('../services/authService', () => ({
  authService: {
    signIn: vi.fn(),
    signUp: vi.fn(),
    resetPassword: vi.fn(),
    resendConfirmation: vi.fn(),
    signInAsGuest: vi.fn(),
    signInWithGoogle: vi.fn(),
  },
}));

vi.mock('../services/analyticsService', () => ({
  analyticsService: {
    trackFunnelStep: vi.fn(),
  },
}));

describe('Auth funnel mechanics and accessibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('tracks auth_viewed once on mount and configures mobile-friendly email and password mechanics', () => {
    render(<Auth onLogin={vi.fn()} />);

    expect(analyticsService.trackFunnelStep).toHaveBeenCalledTimes(1);
    expect(analyticsService.trackFunnelStep).toHaveBeenCalledWith('auth_viewed', { mode: 'signin' });

    const emailInput = screen.getByLabelText('Email Address');
    expect(emailInput).toHaveAttribute('name', 'email');
    expect(emailInput).toHaveAttribute('type', 'email');
    expect(emailInput).toHaveAttribute('inputmode', 'email');
    expect(emailInput).toHaveAttribute('autocomplete', 'email');
    expect(emailInput).toHaveAttribute('autocapitalize', 'none');

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('name', 'password');
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');

    const toggleBtn = screen.getByRole('button', { name: 'Show password' });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches password autoComplete to new-password and adds name autoComplete in Sign Up mode', () => {
    render(<Auth onLogin={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign Up' }));

    const nameInput = screen.getByLabelText('Full Name');
    expect(nameInput).toHaveAttribute('name', 'name');
    expect(nameInput).toHaveAttribute('autocomplete', 'name');

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('autocomplete', 'new-password');
  });
});
