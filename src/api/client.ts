import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { AuthResponse } from './types';

const baseURL = import.meta.env.VITE_API_BASE ?? '';

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

const ACCESS = 'tt_access';
const REFRESH = 'tt_refresh';
const USER = 'tt_user';

export function getStoredAccess(): string | null {
  return localStorage.getItem(ACCESS);
}
export function getStoredRefresh(): string | null {
  return localStorage.getItem(REFRESH);
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS, access);
  localStorage.setItem(REFRESH, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
  localStorage.removeItem(USER);
}

export function setStoredUser(json: string) {
  localStorage.setItem(USER, json);
}
export function getStoredUser(): string | null {
  return localStorage.getItem(USER);
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const r = getStoredRefresh();
  if (!r) return null;
  const { data } = await axios.post<AuthResponse>(
    `${baseURL}/api/v1/auth/refresh-token`,
    { refreshToken: r },
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (data.accessToken && data.refreshToken) {
    setTokens(data.accessToken, data.refreshToken);
    if (data.user) setStoredUser(JSON.stringify(data.user));
    return data.accessToken;
  }
  return null;
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const t = getStoredAccess();
  if (t && config.headers) {
    config.headers.Authorization = `Bearer ${t}`;
  }
  // Default axios Content-Type is application/json; FormData needs multipart with boundary.
  if (config.data instanceof FormData && config.headers) {
    const h = config.headers as { delete?: (name: string) => void } & Record<string, unknown>;
    if (typeof h.delete === 'function') {
      h.delete('Content-Type');
    } else {
      delete h['Content-Type'];
    }
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (status === 401 && original && !original._retry) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newAccess = await refreshPromise;
      if (newAccess && original.headers) {
        original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original);
      }
      clearTokens();
    }
    return Promise.reject(error);
  },
);

export type InsufficientStockProductDetail = {
  woodProductId: number;
  productName: string;
  allowPreorder: boolean;
  allowBackorder: boolean;
};

/** When the API returns {@code INSUFFICIENT_STOCK}, lists affected products and catalog flags. */
export function getInsufficientStockProducts(err: unknown): InsufficientStockProductDetail[] | null {
  if (!axios.isAxiosError(err)) return null;
  const d = err.response?.data as
    | {
        code?: string;
        details?: { products?: InsufficientStockProductDetail[] };
      }
    | undefined;
  if (d?.code !== 'INSUFFICIENT_STOCK' || !Array.isArray(d.details?.products)) return null;
  return d.details!.products!;
}

export function apiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const d = err.response?.data as
      | {
          message?: string;
          code?: string;
          details?: {
            fields?: Record<string, string>;
            availableCredit?: string | number;
            orderTotal?: string | number;
            shortfall?: string | number;
            products?: InsufficientStockProductDetail[];
          };
        }
      | undefined;
    if (d?.code === 'CREDIT_LIMIT_EXCEEDED' && d.details) {
      const { availableCredit, orderTotal, shortfall } = d.details;
      return `Crédit insuffisant. Crédit disponible : ${availableCredit ?? '—'} | Total commande : ${orderTotal ?? '—'} | Manque : ${shortfall ?? '—'}`;
    }
    if (d?.message && d.message !== 'Validation failed') return d.message;
    const fields = d?.details?.fields;
    if (fields && typeof fields === 'object') {
      const first = Object.values(fields).find((v) => v && String(v).trim());
      if (first) return String(first);
    }
    if (d?.message) return d.message;
    if (typeof err.response?.data === 'string') return err.response.data;
  }
  if (err instanceof Error) return err.message;
  return 'An error occurred';
}
