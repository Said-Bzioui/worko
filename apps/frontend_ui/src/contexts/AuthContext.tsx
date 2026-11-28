import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { authService } from '@/services/auth.service';

type Session = Awaited<ReturnType<typeof authService.getSession>>;
type AuthContextValue = {
  session: Session;
  isLoading: boolean;
  refreshSession: () => Promise<Session>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const nextSession = await authService.getSession();
      setSession(nextSession);
      return nextSession;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession().catch(() => setSession(null));
    const handleFocus = () => void refreshSession().catch(() => setSession(null));
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refreshSession]);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    isLoading,
    refreshSession,
    signIn: async (email, password) => {
      await authService.signIn(email, password);
      await refreshSession();
    },
    signUp: async (name, email, password) => {
      await authService.signUp(name, email, password);
      await refreshSession();
    },
    signOut: async () => {
      await authService.signOut();
      setSession(null);
    },
  }), [isLoading, refreshSession, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
