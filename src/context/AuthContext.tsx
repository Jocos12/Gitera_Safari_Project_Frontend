import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as api from '@/api/api';
import { clearTokens, getStoredAccess, getStoredUser, setStoredUser, setTokens } from '@/api/client';
import type { UserResponse } from '@/api/types';

type AuthState = {
  user: UserResponse | null;
  loading: boolean;
  setUser: (u: UserResponse | null) => void;
  setSession: (access: string, refresh: string, user: UserResponse) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

function parseUser(): UserResponse | null {
  const raw = getStoredUser();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserResponse;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<UserResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const u = await api.me();
    setUserState(u);
    setStoredUser(JSON.stringify(u));
  }, []);

  useEffect(() => {
    const token = getStoredAccess();
    const cached = parseUser();
    if (cached) setUserState(cached);
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((u) => {
        setUserState(u);
        setStoredUser(JSON.stringify(u));
      })
      .catch(() => {
        clearTokens();
        setUserState(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const setSession = useCallback((access: string, refresh: string, u: UserResponse) => {
    setTokens(access, refresh);
    setUserState(u);
    setStoredUser(JSON.stringify(u));
  }, []);

  const setUser = useCallback((u: UserResponse | null) => {
    setUserState(u);
    if (u) setStoredUser(JSON.stringify(u));
    else clearTokens();
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    clearTokens();
    setUserState(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      setUser,
      setSession,
      logout,
      refreshProfile,
    }),
    [user, loading, setUser, setSession, logout, refreshProfile],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
