import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { User } from '../../types';
import { resolveShortShareLink, type ResolvedShortShare } from '../../utils/shareUtils';
import { cloneProjectForRemix, stagePendingRemixProject } from '../../utils/remixLinkEngine';
import { EditorSkeleton } from '../EditorSkeleton';
import { BrandLoader } from '../BrandLoader';

const Editor = React.lazy(() => import('../Editor').then((m) => ({ default: m.Editor })));

export const ShortShareRoute: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);

  const [resolution, setResolution] = useState<ResolvedShortShare | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);

  const queryMode = searchParams.get('mode')?.toLowerCase();

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setPasswordError('');

    resolveShortShareLink(slug)
      .then((res) => {
        if (!active) {
          return;
        }
        setResolution(res);
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!resolution || resolution.status !== 'ok') {
      return;
    }

    const store = useStore.getState();
    const effectiveMode = queryMode === 'view' ? 'view' : queryMode === 'comment' ? 'comment' : resolution.mode;
    store.setActiveShareSession({
      ...resolution.session,
      mode: effectiveMode,
    });
    store.setReviewApproval(resolution.approval || null);
    store.setShowReviewPanel(effectiveMode !== 'view');

    if (!store.user) {
      setUser({
        id: `guest_review_${resolution.slug}`,
        name: 'Client Reviewer',
        email: 'reviewer@kreathief.app',
        plan: 'free',
        isGuest: true,
      } as User);
    }
  }, [resolution, queryMode, setUser]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || isUnlocking) {
      return;
    }
    setIsUnlocking(true);
    setPasswordError('');
    try {
      const unlocked = await resolveShortShareLink(slug, password);
      if (unlocked.status === 'invalid_password') {
        setPasswordError(unlocked.error || 'Incorrect password.');
      } else {
        setResolution(unlocked);
      }
    } finally {
      setIsUnlocking(false);
    }
  };

  if (isLoading) {
    return <BrandLoader fullScreen size="lg" />;
  }

  if (resolution?.status === 'ok') {
    const editorUser: User = user || {
      id: `guest_review_${resolution.slug}`,
      name: 'Client Reviewer',
      email: 'reviewer@kreathief.app',
      plan: 'free',
      isGuest: true,
    };

    const pendingRef = searchParams.get('ref');
    const signupHref = pendingRef
      ? `/auth?mode=signup&redirect=/editor&ref=${encodeURIComponent(pendingRef)}`
      : '/auth?mode=signup&redirect=/editor';

    const handleRemixInKreathief = () => {
      const cloned = cloneProjectForRemix(resolution.project, resolution.slug);
      stagePendingRemixProject(cloned);
      const remixParams = new URLSearchParams({ remix: '1' });
      if (pendingRef) {
        remixParams.set('ref', pendingRef);
      }
      navigate(`/editor?${remixParams.toString()}`);
    };

    return (
      <React.Suspense fallback={<EditorSkeleton />}>
        <Editor initialProject={resolution.project} onBack={() => navigate('/')} user={editorUser} />
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2">
          <button
            type="button"
            data-testid="share-remix-cta"
            onClick={handleRemixInKreathief}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-zinc-200 text-black shadow-2xl text-[11px] font-black uppercase tracking-wide transition-all"
          >
            <span>Remix in Kreathief</span>
            <Icons.ArrowRight className="w-3.5 h-3.5" />
          </button>
          {editorUser.isGuest && (
            <a
              href={signupHref}
              data-testid="share-viral-cta"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0A0A0C]/90 hover:bg-[#14141A] border border-white/15 shadow-2xl backdrop-blur-md text-[11px] font-semibold text-zinc-200 hover:text-white transition-all"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span>Designed in Kreathief</span>
              <span className="text-zinc-500">·</span>
              <span className="text-white font-bold underline underline-offset-2">Start Free</span>
            </a>
          )}
        </div>
      </React.Suspense>
    );
  }

  if (resolution?.status === 'password_required' || resolution?.status === 'invalid_password') {
    const projectLabel = resolution.status === 'password_required' ? resolution.projectName : 'Protected Design';
    return (
      <div
        data-testid="share-password-gate"
        className="flex min-h-dvh w-full items-center justify-center bg-[#09090d] text-white p-4"
      >
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm rounded-2xl bg-[#13141a] border border-white/10 p-6 shadow-2xl space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600/20 border border-brand-500/30 flex items-center justify-center text-brand-400 shrink-0">
              <Icons.Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">Protected Review Link</p>
              <h1 className="text-base font-bold text-white truncate">{projectLabel}</h1>
            </div>
          </div>

          <p className="text-xs text-gray-400">
            Enter the password shared by the designer to inspect this design and leave feedback.
          </p>

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter link password"
            aria-label="Share link password"
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-400"
          />

          {passwordError && (
            <p role="alert" className="text-xs text-red-400 font-medium">
              {passwordError}
            </p>
          )}

          <button
            type="submit"
            disabled={!password || isUnlocking}
            className="w-full min-h-[40px] rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-bold transition-colors disabled:opacity-40"
          >
            {isUnlocking ? 'Verifying...' : 'Unlock Design'}
          </button>
        </form>
      </div>
    );
  }

  const isExpired = resolution?.status === 'expired';
  return (
    <div
      data-testid={isExpired ? 'share-expired-view' : 'share-not-found-view'}
      className="flex min-h-dvh w-full items-center justify-center bg-[#09090d] text-white p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#13141a] border border-white/10 p-6 shadow-2xl text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-amber-400">
          {isExpired ? <Icons.Clock className="w-6 h-6" /> : <Icons.AlertTriangle className="w-6 h-6" />}
        </div>
        <h1 className="text-lg font-bold text-white">{isExpired ? 'Review Link Expired' : 'Review Link Not Found'}</h1>
        <p className="text-xs text-gray-400 leading-relaxed">
          {isExpired
            ? 'This shared review link has passed its expiration date. Ask the designer to generate a fresh link.'
            : 'We could not find a design at this short link. Check the URL or open a fresh link from the designer.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-gray-200 transition-colors"
        >
          Back to Kreathief
        </button>
      </div>
    </div>
  );
};

export default ShortShareRoute;
