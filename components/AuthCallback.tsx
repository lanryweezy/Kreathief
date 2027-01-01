import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db as supabase } from '../lib/supabase/client';
import { useStore } from '../store/useStore';
import { BrandLoader } from './BrandLoader';

export const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const setUser = useStore((state) => state.setUser);
  const addToast = useStore((state) => state.addToast);

  useEffect(() => {
    const handleCallback = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        addToast('Authentication failed. Please try again.', 'error');
        navigate('/auth');
        return;
      }

      if (data.session?.user) {
        try {
          localStorage.removeItem('kreathief_guest_session');
        } catch {
          // Ignore storage restrictions
        }

        // Fetch profile
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.session.user.id).single();

        const p = profile as any;

        setUser({
          id: data.session.user.id,
          email: data.session.user.email || '',
          name:
            p?.name || data.session.user.user_metadata?.full_name || data.session.user.email?.split('@')[0] || 'User',
          plan: p?.plan || 'free',
          avatar:
            p?.avatar_url ||
            data.session.user.user_metadata?.avatar_url ||
            data.session.user.user_metadata?.picture ||
            undefined,
        });

        let targetRoute = '/dashboard';
        try {
          const savedRedirect = sessionStorage.getItem('kreathief_post_auth_redirect');
          if (savedRedirect && savedRedirect.startsWith('/') && !savedRedirect.startsWith('//')) {
            targetRoute = savedRedirect;
          }
          sessionStorage.removeItem('kreathief_post_auth_redirect');
        } catch {
          // Ignore storage restrictions
        }

        addToast('Signed in with Google.', 'success');
        navigate(targetRoute, { replace: true });
      } else {
        addToast('Sign-in session expired or was cancelled. Please sign in again.', 'info');
        navigate('/auth');
      }
    };

    handleCallback();
  }, [navigate, setUser, addToast]);

  return (
    <div className="min-h-dvh w-full bg-surface-dark-0 flex flex-col items-center justify-center gap-6">
      <BrandLoader size="lg" />
      <div className="flex flex-col items-center gap-2">
        <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">Finalizing Login</h2>
        <p className="text-gray-500 font-medium animate-pulse">Syncing your creative workspace...</p>
      </div>
    </div>
  );
};
