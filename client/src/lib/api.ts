import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { UseFormSetError, FieldValues, Path } from 'react-hook-form';

const baseURL = import.meta.env.VITE_API_URL ?? '/api';

export const api = axios.create({ baseURL, withCredentials: true });

// The short-lived access token lives only in memory (never localStorage) so XSS cannot steal a long-lived credential.
let accessToken: string | null = null;
export const tokenStore = {
  get: () => accessToken,
  set: (t: string | null) => {
    accessToken = t;
  },
};

let onAuthFailure: (() => void) | null = null;
export const setAuthFailureHandler = (fn: (() => void) | null) => {
  onAuthFailure = fn;
};

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// Single-flight refresh: concurrent 401s share one refresh request
let refreshing: Promise<string> | null = null;
export function refreshAccessToken(): Promise<string> {
  refreshing ??= axios
    .post(`${baseURL}/auth/refresh`, null, { withCredentials: true })
    .then((res) => {
      const token = res.data.data.accessToken as string;
      accessToken = token;
      return token;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<{ code?: string }>) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const code = error.response?.data?.code;
    const expired = error.response?.status === 401 && (code === 'TOKEN_EXPIRED' || code === 'NO_TOKEN');

    if (expired && original && !original._retry) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        accessToken = null;
        onAuthFailure?.();
      }
    }
    return Promise.reject(error);
  },
);

interface ApiErrorBody {
  message?: string;
  code?: string;
  details?: { path: string; message: string }[];
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    if (!err.response) return 'Cannot reach the server. Check your connection.';
    return err.response.data?.message ?? fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

export const getErrorCode = (err: unknown): string | undefined =>
  axios.isAxiosError<ApiErrorBody>(err) ? err.response?.data?.code : undefined;

/** Copies server-side field validation errors (422) onto react-hook-form fields. Returns true if any were applied. */
export function applyFieldErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>): boolean {
  if (!axios.isAxiosError<ApiErrorBody>(err)) return false;
  const details = err.response?.data?.details;
  if (!details?.length) return false;
  for (const d of details) setError(d.path as Path<T>, { type: 'server', message: d.message });
  return true;
}
