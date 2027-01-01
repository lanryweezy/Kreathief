import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icons } from '../constants';
import { User } from '../types';
import { authService } from '../services/authService';
import { analyticsService } from '../services/analyticsService';
import { Input } from './Input';
import { Button } from './Button';
import { getErrorDetails } from '../utils/errorMessages';
import { OptimizedPicture } from './ui/OptimizedPicture';
import { GoogleOneTap } from './GoogleOneTap';

interface AuthProps {
  onLogin: (user: User) => void;
}

export const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const redirectParam = searchParams.get('redirect');
  const authModeParam = searchParams.get('mode');
  const isResetPasswordRoute = location.pathname === '/auth/reset-password' || location.hash.includes('type=recovery');
  const [isSignUp, setIsSignUp] = useState(
    () => authModeParam === 'signup' || (authModeParam !== 'signin' && redirectParam === '/editor')
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [confirmationPendingEmail, setConfirmationPendingEmail] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const hasTrackedViewRef = useRef(false);

  useEffect(() => {
    if (!hasTrackedViewRef.current) {
      hasTrackedViewRef.current = true;
      analyticsService.trackFunnelStep('auth_viewed', { mode: isSignUp ? 'signup' : 'signin' });
    }
  }, [isSignUp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isResetPasswordRoute) {
        if (password.length < 8) {
          setError('Password must be at least 8 characters.');
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          setLoading(false);
          return;
        }
        const { error: updateErr } = await authService.updatePassword(password);
        if (updateErr) {
          setError(updateErr);
        } else {
          setPasswordUpdated(true);
        }
        setLoading(false);
        return;
      }

      if (isForgotPassword) {
        const { error: resetError } = await authService.resetPassword(email);
        if (resetError) {
          setError(resetError);
        } else {
          setResetEmailSent(true);
        }
        setLoading(false);
        return;
      }

      let result;
      if (isSignUp) {
        result = await authService.signUp(email, password, name || email.split('@')[0]);
      } else {
        result = await authService.signIn(email, password);
      }

      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      if (result.confirmationRequired) {
        setConfirmationPendingEmail(email);
        setResendMessage(null);
        setLoading(false);
        return;
      }

      if (result.user) {
        onLogin(result.user);
      }
    } catch (err) {
      setError(getErrorDetails(err).message);
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await authService.signInWithGoogle(redirectParam);
      if (result?.error) {
        setError(result.error);
        setLoading(false);
      }
      // Valid OAuth handshakes will navigate away. No further state updates needed here.
    } catch (err) {
      setError('Failed to start Google Sign In');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-surface-dark-0 flex flex-col items-center justify-center relative overflow-x-hidden px-4 py-14 sm:p-6">
      <GoogleOneTap
        enabled={!isResetPasswordRoute && !isForgotPassword && !confirmationPendingEmail && !resetEmailSent && !loading}
        context={isSignUp ? 'signup' : 'signin'}
        onSuccess={(loggedInUser) => {
          setError(null);
          onLogin(loggedInUser);
        }}
        onError={(errMessage) => {
          setError(errMessage);
        }}
      />
      {/* Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-white/[0.03] rounded-full blur-[140px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-white/[0.02] rounded-full blur-[140px]"></div>
      </div>

      {/* Back to Home */}
      <div className="w-full max-w-[1000px] mb-3 lg:mb-0 lg:absolute lg:top-6 lg:left-8 z-50">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 hover:text-white transition-colors group"
        >
          <Icons.ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Home
        </Link>
      </div>

      <div className="flex w-full max-w-[1000px] min-h-[580px] lg:max-h-[calc(100dvh-5rem)] bg-surface-dark-1 rounded-[28px] sm:rounded-[32px] border border-white/10 shadow-2xl relative z-10 overflow-y-auto">
        {/* Left Side: Illustration/Text (Desktop Only) */}
        <div className="hidden lg:flex flex-1 bg-surface-dark-1 relative overflow-hidden p-16 flex-col justify-between border-r border-white/5">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_30%_20%,_var(--tw-gradient-stops))] from-white/[0.05] via-transparent to-transparent"></div>
            <OptimizedPicture
              src="/images/hero_abstract_glass_1772614949077.webp"
              avifSrc="/images/hero_abstract_glass_1772614949077.avif"
              width={1024}
              height={1024}
              loading="lazy"
              decoding="async"
              className="absolute -right-20 -bottom-20 w-[120%] h-auto opacity-20 grayscale"
              alt="Decorative"
            />
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-12">
              <div className="w-10 h-10 aspect-square bg-[#09090b] border border-white/10 rounded-xl flex items-center justify-center shadow-lg overflow-hidden">
                <img src="/logo.svg" alt="Kreathief" className="w-7 h-7 object-contain" />
              </div>
              <span className="font-display font-bold text-xl tracking-tight text-white">Kreathief</span>
            </div>

            <h2 className="text-5xl font-black tracking-tighter text-white mb-5 leading-[0.95]">
              Editable AI <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-400">
                Built for Print.
              </span>
            </h2>
            <p className="text-zinc-400 text-base max-w-sm leading-relaxed font-medium">
              Go from prompt to editable vector layers, 3D product mockups, and 300 DPI CMYK PDFs in one browser studio.
            </p>
          </div>

          <div className="relative z-10 space-y-5">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                Included Free Forever
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {['50 AI Credits / Mo', 'Editable SVG Layers', '300 DPI CMYK PDF', '800+ Studio Assets'].map((feat) => (
                  <div key={feat} className="flex items-center gap-2">
                    <Icons.Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-xs font-medium text-zinc-200 whitespace-nowrap">{feat}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-[11px] font-medium text-zinc-500">
              No credit card required · Full commercial rights on exports
            </p>
          </div>
        </div>

        {/* Right Side: Auth Form */}
        <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-16 relative bg-surface-dark-1">
          <div className="w-full max-w-md">
            <div className="lg:hidden flex flex-col items-center mb-10">
              <div className="w-10 h-10 aspect-square bg-[#09090b] border border-white/10 rounded-xl flex items-center justify-center mb-3 shadow-lg overflow-hidden">
                <img src="/logo.svg" alt="Kreathief" className="w-7 h-7 object-contain" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">Kreathief</h1>
            </div>

            <div className="mb-10">
              <h3 className="text-3xl font-bold text-white tracking-tight mb-2">
                {isResetPasswordRoute
                  ? passwordUpdated
                    ? 'Password updated'
                    : 'Set new password'
                  : confirmationPendingEmail
                    ? 'Confirm your email'
                    : isForgotPassword
                      ? 'Reset Password'
                      : isSignUp
                        ? 'Create your account'
                        : 'Welcome back'}
              </h3>
              <p className="text-gray-400 text-sm font-medium leading-relaxed">
                {isResetPasswordRoute
                  ? passwordUpdated
                    ? 'Your password has been updated. You can now sign in to your studio workspace.'
                    : 'Enter and confirm your new password below.'
                  : confirmationPendingEmail
                    ? `We sent a confirmation link to ${confirmationPendingEmail}. Open it before signing in so your projects sync safely.`
                    : resetEmailSent
                      ? 'Check your inbox for a recovery link.'
                      : isForgotPassword
                        ? 'Enter your email to receive a password reset link.'
                        : isSignUp
                          ? 'Continue with Google for instant studio access and 50 free monthly AI credits.'
                          : 'Sign in with Google or email to access your studio workspace and cloud projects.'}
              </p>
            </div>

            {!isResetPasswordRoute && !isForgotPassword && !confirmationPendingEmail && !resetEmailSent && (
              <div className="mb-6">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  data-testid="google-signin-button"
                  className="w-full bg-[#FAFAFA] hover:bg-white border border-white/20 rounded-xl py-3.5 px-4 sm:px-6 text-[#0A0A0C] text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all flex items-center justify-center gap-3 disabled:opacity-50 group shadow-lg shadow-black/30 cursor-pointer"
                >
                  <svg className="w-5 h-5 transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-white/10"></div>
                  </div>
                  <div className="relative flex justify-center text-[9px] uppercase font-black tracking-[0.25em] leading-none">
                    <span className="bg-surface-dark-1 px-4 text-muted-light">Or continue with email</span>
                  </div>
                </div>
              </div>
            )}

            {isResetPasswordRoute ? (
              passwordUpdated ? (
                <Link
                  to="/auth"
                  className="block w-full text-center py-4 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] rounded-xl font-bold transition-all text-sm"
                >
                  Continue to Sign In
                </Link>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400 text-xs font-bold flex items-center gap-3"
                    >
                      <Icons.AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                  <div className="relative">
                    <Input
                      label="New Password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="pr-12"
                      required
                      minLength={8}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-3 bottom-2.5 p-1.5 text-muted-light hover:text-white transition-colors rounded-lg"
                    >
                      {showPassword ? <Icons.EyeOff className="w-4 h-4" /> : <Icons.Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Input
                    label="Confirm New Password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    required
                    minLength={8}
                  />
                  <Button type="submit" loading={loading} className="w-full" size="lg">
                    Update Password
                  </Button>
                  <Link
                    to="/auth?mode=signin"
                    className="block w-full text-center py-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
                  >
                    Back to Sign In
                  </Link>
                </form>
              )
            ) : confirmationPendingEmail ? (
              <div className="space-y-3">
                {resendMessage && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-emerald-300 text-xs font-semibold">
                    {resendMessage}
                  </div>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const res = await authService.resendConfirmation(confirmationPendingEmail);
                    setResendMessage(res.error ? res.error : 'Confirmation email resent. Check your inbox.');
                  }}
                  className="w-full py-3.5 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] rounded-xl font-bold transition-all text-sm"
                >
                  Resend Confirmation Email
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmationPendingEmail(null);
                    setIsSignUp(false);
                    setError(null);
                  }}
                  className="w-full py-3.5 bg-white/5 border border-white/10 text-white rounded-xl font-bold hover:bg-white/10 transition-all text-sm"
                >
                  Back to Sign In
                </button>
              </div>
            ) : resetEmailSent ? (
              <button
                onClick={() => {
                  setIsForgotPassword(false);
                  setResetEmailSent(false);
                }}
                className="w-full py-4 bg-white/5 border border-white/10 text-white rounded-xl font-bold hover:bg-white/10 transition-all"
              >
                Back to Sign In
              </button>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400 text-xs font-bold animate-shake space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <Icons.AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                    {/email not confirmed/i.test(error) && email && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await authService.resendConfirmation(email);
                          setResendMessage(res.error ? res.error : 'Confirmation email resent. Check your inbox.');
                        }}
                        className="underline text-brand-300 hover:text-white text-[11px] font-semibold"
                      >
                        Resend confirmation email
                      </button>
                    )}
                    {resendMessage && <div className="text-emerald-300 text-[11px]">{resendMessage}</div>}
                  </div>
                )}

                {isSignUp && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-[10px] font-black text-gray-400 uppercase mb-2 ml-1 tracking-[0.2em]"
                    >
                      Full Name
                    </label>
                    <div className="relative group">
                      <Icons.Bot className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-light group-focus-within:text-accent transition-colors z-10" />
                      <Input
                        id="auth-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setError(null);
                        }}
                        className="pl-12"
                        placeholder="John Doe"
                        required
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-[10px] font-black text-gray-400 uppercase mb-2 ml-1 tracking-[0.2em]"
                  >
                    Email Address
                  </label>
                  <div className="relative group">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-light text-xs font-black group-focus-within:text-accent transition-colors z-10">
                      @
                    </span>
                    <Input
                      id="auth-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                      }}
                      className="pl-12"
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                </div>

                {!isForgotPassword && (
                  <div>
                    <div className="flex justify-between items-center mb-2 ml-1">
                      <label
                        htmlFor="auth-password"
                        className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]"
                      >
                        Password
                      </label>
                      {!isSignUp && (
                        <button
                          type="button"
                          onClick={() => setIsForgotPassword(true)}
                          className="text-[10px] font-bold text-zinc-400 hover:text-white uppercase tracking-wider transition-colors cursor-pointer"
                        >
                          Forgot?
                        </button>
                      )}
                    </div>
                    <div className="relative group">
                      <Icons.Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-light group-focus-within:text-white transition-colors z-10" />
                      <Input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={isSignUp ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setError(null);
                        }}
                        className="pl-12 pr-12"
                        placeholder="••••••••"
                        required
                        minLength={isSignUp ? 8 : undefined}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-muted-light hover:text-white transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {showPassword ? <Icons.EyeOff className="w-4 h-4" /> : <Icons.Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {isSignUp && (
                      <p className="mt-2 text-[9px] text-muted-light font-medium ml-1 uppercase tracking-wider">
                        Must be at least 8 characters
                      </p>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  loading={loading}
                  variant="accent"
                  size="lg"
                  className="w-full font-black uppercase tracking-[0.12em] sm:tracking-[0.18em] whitespace-nowrap mt-6"
                >
                  {isForgotPassword ? 'Send Reset Link' : isSignUp ? 'Create Account' : 'Sign In'}
                  {!loading && <Icons.ArrowRight className="w-4 h-4 ml-2.5 shrink-0" />}
                </Button>
              </form>
            )}

            <p className="mt-6 text-center text-[11px] text-zinc-500 leading-relaxed">
              By continuing, you agree to our{' '}
              <Link to="/terms" className="text-zinc-300 hover:text-white underline underline-offset-2">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="text-zinc-300 hover:text-white underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </p>

            <div className="mt-8 text-center">
              <p className="text-xs text-muted-light font-bold uppercase tracking-widest">
                {isForgotPassword ? 'Remember your password?' : isSignUp ? 'Already a creator?' : 'New to Kreathief?'}
                <button
                  onClick={() => {
                    if (isForgotPassword) {
                      setIsForgotPassword(false);
                    } else {
                      setIsSignUp(!isSignUp);
                    }
                    setError(null);
                  }}
                  className="ml-3 text-white hover:text-accent font-black transition-all underline underline-offset-4 decoration-white/10 hover:decoration-accent/40"
                >
                  {isForgotPassword ? 'Sign In' : isSignUp ? 'Log In' : 'Sign Up'}
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
