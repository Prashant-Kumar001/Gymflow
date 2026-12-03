import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, refreshAccessToken, setAuthFailureHandler, tokenStore } from '@/lib/api';
import type { Role, User } from '@/lib/types';

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

interface AuthCtx {
  user: User | null;
  /** True only during the very first session restore on page load. */
  initializing: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<{ user: User; signedIn: boolean }>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
  reloadUser: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  const clear = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
    qc.clear();
  }, [qc]);

  // Restore the session from the httpOnly refresh cookie
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshAccessToken();
        const res = await api.get<{ data: User }>('/auth/me');
        if (!cancelled) setUser(res.data.data);
      } catch {
        tokenStore.set(null);
      } finally {
        if (!cancelled) setInitializing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // If a refresh fails mid-session (revoked/expired), drop back to the login screen
  useEffect(() => {
    setAuthFailureHandler(clear);
    return () => setAuthFailureHandler(null);
  }, [clear]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<{ data: { user: User; accessToken: string } }>('/auth/login', { email, password });
    tokenStore.set(res.data.data.accessToken);
    setUser(res.data.data.user);
    return res.data.data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const res = await api.post<{ data: { user: User; accessToken: string | null } }>('/auth/register', input);
    const { user: u, accessToken } = res.data.data;
    if (accessToken) {
      tokenStore.set(accessToken);
      setUser(u);
    }
    return { user: u, signedIn: !!accessToken };
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clear();
    }
  }, [clear]);

  const reloadUser = useCallback(async () => {
    const res = await api.get<{ data: User }>('/auth/me');
    setUser(res.data.data);
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      initializing,
      login,
      register,
      logout,
      setUser,
      reloadUser,
      hasRole: (...roles) => !!user && roles.includes(user.role),
    }),
    [user, initializing, login, register, logout, reloadUser],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
