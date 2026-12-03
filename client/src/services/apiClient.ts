import axios, { type AxiosRequestConfig } from 'axios';
import type { FieldError, User } from '../types';

const TOKEN_KEY = 'hl.auth.token';
const USER_KEY = 'hl.auth.user';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/**
 * A cached copy of the last known account lets the app paint the signed-in UI immediately on a
 * return visit. It is never trusted for authorization: the API still checks the token and account
 * on every request.
 */
export const userStore = {
  get: (): User | null => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      localStorage.removeItem(USER_KEY);
      return null;
    }
  },
  set: (user: User) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => localStorage.removeItem(USER_KEY),
};

export const AUTH_INVALID_EVENT = 'hl:auth-invalid';

/** Explicit logout also removes the cached account so the next visit starts signed out. */
export function clearStoredSession(): void {
  tokenStore.clear();
  userStore.clear();
}

export class ApiRequestError extends Error {
  readonly status?: number;
  readonly code: string;
  readonly fieldErrors: FieldError[];

  constructor(message: string, code: string, status?: number, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  /** Per-field messages for the inline errors a form shows under its inputs. */
  errorFor(field: string): string | undefined {
    return this.fieldErrors.find((entry) => entry.field === field)?.message;
  }

  /** A 401 is the only failure that means the stored session itself is no longer valid. */
  isUnauthorized(): boolean {
    return this.status === 401 || this.code === 'UNAUTHORIZED';
  }
}

/**
 * Same origin by default so the dev proxy and a reverse proxy in production both work. Set
 * VITE_API_BASE_URL when the API is deployed on its own host.
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '') || '/api/v1';

export const api = axios.create({ baseURL: API_BASE_URL });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Sign-in and password-reset attempts can return 401 without invalidating an existing session. */
function isAuthEntryRequest(url?: string): boolean {
  return Boolean(
    url &&
      /^\/auth\/(login|register|forgot-password|resend-verification|reset-password|verify-email)(\/|$)/.test(url)
  );
}

// Any other 401 means the API rejected the stored token (expired, suspended, deleted account or a
// password reset), so clear it and let the AuthProvider move the UI to signed-out.
api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !isAuthEntryRequest(error.config?.url)
    ) {
      clearStoredSession();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(AUTH_INVALID_EVENT));
      }
    }
    return Promise.reject(error);
  }
);

/** Calls the API and unwraps the server's { success, data } envelope. */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await api.request<{ success: boolean; data: T }>(config);
    return response.data.data;
  } catch (err) {
    throw normalizeError(err);
  }
}

function normalizeError(err: unknown): ApiRequestError {
  if (err instanceof ApiRequestError) return err;

  if (axios.isAxiosError(err)) {
    const body = err.response?.data as { error?: { code?: string; message?: string; details?: FieldError[] } } | undefined;
    return new ApiRequestError(
      body?.error?.message ?? 'Cannot reach the API. Check that the server is running.',
      body?.error?.code ?? 'NETWORK_ERROR',
      err.response?.status,
      body?.error?.details ?? []
    );
  }

  return new ApiRequestError(err instanceof Error ? err.message : 'Unexpected error', 'UNKNOWN_ERROR');
}
