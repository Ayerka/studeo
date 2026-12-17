import { createContext, useContext, useEffect, useState } from 'react';

import type { ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

export type AuthModalTab = 'login' | 'register';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  passwordRecovery: boolean;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
  finishPasswordRecovery: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('login');
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;
    let authEventVersion = 0;

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      authEventVersion++;

      if (!mounted) return;

      setUser(session?.user ?? null);
      setLoading(false);

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
        setAuthModalOpen(true);
      }
    });

    const initialVersion = authEventVersion;

    const initializeAuth = async () => {
      try {
        const { data, error } = await client.auth.getSession();

        if (error) throw error;

        // Nie nadpisujemy nowszego zdarzenia autoryzacji.
        if (!mounted || authEventVersion !== initialVersion) return;

        setUser(data.session?.user ?? null);

        const recoveryRequested = new URLSearchParams(window.location.search).get('recovery') === '1';
        if (data.session && recoveryRequested) {
          setPasswordRecovery(true);
          setAuthModalOpen(true);
        }
      } catch (error) {
        console.error('Błąd inicjalizacji autoryzacji:', error);

        if (mounted && authEventVersion === initialVersion) setUser(null);
      } finally {
        if (mounted && authEventVersion === initialVersion) setLoading(false);
      }
    };

    void initializeAuth();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const openAuthModal = (tab: AuthModalTab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
  };

  const finishPasswordRecovery = () => {
    setPasswordRecovery(false);
    setAuthModalOpen(false);
    if (new URLSearchParams(window.location.search).has('recovery')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('recovery');
      window.history.replaceState({}, '', url);
    }
  };

  const signOut = async () => {
    if (supabase) {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;
    }

    setUser(null);
    setPasswordRecovery(false);
    closeAuthModal();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authModalOpen,
        authModalTab,
        passwordRecovery,
        openAuthModal,
        closeAuthModal,
        finishPasswordRecovery,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
};
