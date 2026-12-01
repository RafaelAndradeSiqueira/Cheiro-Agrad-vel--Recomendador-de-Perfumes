import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, json, refreshSession, setAccessToken, subscribeSession } from '../api/client';
import type { AuthResponse, User } from '../api/types';

interface AuthState {
  user: User | null;
  restoring: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (displayName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(true);

  const applySession = useCallback((session: AuthResponse | null) => {
    setAccessToken(session?.accessToken ?? null);
    setUser(session?.user ?? null);
  }, []);

  useEffect(() => {
    subscribeSession((session) => setUser(session?.user ?? null));
    refreshSession().finally(() => setRestoring(false));
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      restoring,
      async login(email, password) {
        applySession(
          await api<AuthResponse>('/auth/login', {
            method: 'POST',
            body: json({ email, password }),
          }),
        );
      },
      async register(displayName, email, password) {
        applySession(
          await api<AuthResponse>('/auth/register', {
            method: 'POST',
            body: json({ displayName, email, password }),
          }),
        );
      },
      async logout() {
        await api<void>('/auth/logout', { method: 'POST' }).catch(() => undefined);
        applySession(null);
        queryClient.clear();
      },
    }),
    [user, restoring, applySession, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return context;
}
