import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, getJson } from '../api/client';

export interface Account {
  id: number;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatar: { key: string; url: string } | null;
  isPublic: boolean;
  libraryIsPublic: boolean;
  isEmailVerified: boolean;
  role: 'user' | 'admin';
}
interface AuthResult { user: Account | null; csrfToken: string | null }
interface AuthState extends AuthResult { loading: boolean; error: boolean }
interface AuthContextValue extends AuthState {
  refresh: () => Promise<void>;
  authenticate: (mode: 'login' | 'register', values: { email: string; password: string; username?: string }) => Promise<void>;
  logout: () => Promise<void>;
  clearSession: () => void;
}
const AuthContext = createContext<AuthContextValue | null>(null);

async function postAuth<T>(path: string, body: object, csrf?: string | null): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method: 'POST', credentials: 'same-origin', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json();
  if (!response.ok) throw new ApiError(response.status, typeof data.detail === 'string' ? data.detail : 'Bilgilerini kontrol edip tekrar dene.');
  return data as T;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, csrfToken: null, loading: true, error: false });
  const version = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++version.current;
    try {
      const result = await getJson<AuthResult>('/api/auth/me', new AbortController().signal);
      if (current === version.current) setState({ ...result, loading: false, error: false });
    } catch {
      if (current === version.current) setState((previous) => ({ ...previous, loading: false, error: true }));
    }
  }, []);
  useEffect(() => {
    void refresh();
    const onFocus = () => { void refresh(); };
    const onVisibility = () => { if (!document.hidden) void refresh(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { version.current++; window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onVisibility); };
  }, [refresh]);

  async function authenticate(mode: 'login' | 'register', values: { email: string; password: string; username?: string }) {
    if (mode === 'register') {
      await postAuth<{ message: string }>('register', values);
      return;
    }
    const result = await postAuth<AuthResult>(mode, values);
    version.current++;
    setState({ ...result, loading: false, error: false });
  }
  async function logout() {
    await postAuth<void>('logout', {}, state.csrfToken);
    version.current++;
    setState({ user: null, csrfToken: null, loading: false, error: false });
  }
  function clearSession() {
    // Used only after the server confirms password reset and revokes its sessions.
    version.current++;
    setState({ user: null, csrfToken: null, loading: false, error: false });
  }
  return <AuthContext.Provider value={{ ...state, refresh, authenticate, logout, clearSession }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider is missing.');
  return value;
}
