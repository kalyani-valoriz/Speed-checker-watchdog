export type Strategy = 'MOBILE' | 'DESKTOP';
export type CheckStatus = 'SUCCESS' | 'FAILED';

export interface User {
  id: number;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface CheckRecord {
  id: number;
  siteId: number;
  runAt: string;
  status: CheckStatus;
  performanceScore: number | null;
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  errorMessage: string | null;
}

export interface DropStatus {
  hasDropWarning: boolean;
  latestScore: number | null;
  previousScore: number | null;
  dropAmount: number | null;
}

export interface SiteWithLatest {
  id: number;
  userId: number;
  url: string;
  strategy: Strategy;
  dropThreshold: number;
  createdAt: string;
  latestCheck: CheckRecord | null;
  dropStatus: DropStatus;
}

export interface SiteHistoryResponse {
  site: {
    id: number;
    userId: number;
    url: string;
    strategy: Strategy;
    dropThreshold: number;
    createdAt: string;
  };
  dropStatus: DropStatus;
  checks: CheckRecord[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const TOKEN_KEY = 'watchdog_token';
const USER_KEY = 'watchdog_user';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getSavedUser(): User | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function saveAuth(auth: AuthResponse): void {
  localStorage.setItem(TOKEN_KEY, auth.accessToken);
  localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && token) {
    clearAuth();
  }

  const data = (await res.json().catch(() => null)) as
    | { message?: string | string[]; statusCode?: number }
    | null;

  if (!res.ok) {
    const rawMsg = data?.message;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.join(', ')
      : rawMsg ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return data as T;
}

export const api = {
  register(email: string, password: string) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  login(email: string, password: string) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  listSites() {
    return request<SiteWithLatest[]>('/sites');
  },
  createSite(url: string, strategy: Strategy, dropThreshold: number) {
    return request<SiteWithLatest>('/sites', {
      method: 'POST',
      body: JSON.stringify({ url, strategy, dropThreshold }),
    });
  },
  deleteSite(id: number) {
    return request<{ deleted: true }>(`/sites/${id}`, {
      method: 'DELETE',
    });
  },
  runCheck(id: number) {
    return request<CheckRecord>(`/sites/${id}/check`, {
      method: 'POST',
    });
  },
  getHistory(id: number, days = 30) {
    return request<SiteHistoryResponse>(`/sites/${id}/history?days=${days}`);
  },
};
