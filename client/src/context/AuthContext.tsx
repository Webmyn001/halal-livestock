import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authService } from '../services/authService';
import {
  ApiRequestError,
  AUTH_INVALID_EVENT,
  clearStoredSession,
  tokenStore,
  userStore,
} from '../services/apiClient';
import type { LoginPayload, RegisterPayload, User } from '../types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  updateProfile: (payload: { fullName?: string; phoneNumber?: string }) => Promise<User>;
  refresh: () => Promise<User | null>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);

  const endSession = useCallback(() => {
    clearStoredSession();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  // Restore the session from a stored token on first paint.
  useEffect(() => {
    if (!tokenStore.get()) {
      clearStoredSession();
      setStatus('unauthenticated');
      return;
    }

    const cachedUser = userStore.get();
    if (cachedUser) {
      setUser(cachedUser);
      setStatus('authenticated');
    }

    let active = true;
    authService
      .me()
      .then((restored) => {
        if (!active) return;
        userStore.set(restored);
        setUser(restored);
        setStatus('authenticated');
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiRequestError && err.isUnauthorized()) {
          endSession();
          return;
        }
        // The API may be briefly unreachable. A network error is not a sign-out: keep the
        // stored token and cached account so the next visit/request can recover.
      });

    return () => {
      active = false;
    };
  }, [endSession]);

  // The interceptor fires this when the API definitely rejects the stored session.
  useEffect(() => {
    const handleInvalidSession = () => endSession();
    window.addEventListener(AUTH_INVALID_EVENT, handleInvalidSession);
    return () => window.removeEventListener(AUTH_INVALID_EVENT, handleInvalidSession);
  }, [endSession]);

  const login = useCallback(async (payload: LoginPayload) => {
    const session = await authService.login(payload);
    setUser(session.user);
    setStatus('authenticated');
    return session.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const session = await authService.register(payload);
    setUser(session.user);
    setStatus('authenticated');
    return session.user;
  }, []);

  const updateProfile = useCallback(async (payload: { fullName?: string; phoneNumber?: string }) => {
    const updated = await authService.updateProfile(payload);
    userStore.set(updated);
    setUser(updated);
    return updated;
  }, []);

  // Verification changes happen server side, so the session is re-read rather than patched locally.
  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      endSession();
      return null;
    }
    try {
      const current = await authService.me();
      userStore.set(current);
      setUser(current);
      setStatus('authenticated');
      return current;
    } catch (err) {
      if (err instanceof ApiRequestError && err.isUnauthorized()) {
        endSession();
        return null;
      }
      // Keep the existing session during a transient API/network failure.
      return userStore.get();
    }
  }, [endSession]);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo(
    () => ({ status, user, login, register, updateProfile, refresh, logout }),
    [status, user, login, register, updateProfile, refresh, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
