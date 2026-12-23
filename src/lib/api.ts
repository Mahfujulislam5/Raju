import type {
  AiModelId,
  AiModelStatus,
  ApiErrorLog,
  Candle,
  CurrencyPair,
  IndicatorSummary,
  MarketCategory,
  ProSignalResult,
  SystemNotification,
  TradeDuration,
  UserPreferences,
  UserProfile,
} from '../../shared/types';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

async function req<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    (err as any).status = res.status;
    (err as any).otcUnavailable = Boolean(data?.otcUnavailable);
    (err as any).modelDisconnected = Boolean(data?.modelDisconnected);
    throw err;
  }
  return data as T;
}

export interface AdminOverview {
  pairs: CurrencyPair[];
  models: AiModelStatus[];
  enabledModels: Record<AiModelId, boolean>;
  users: UserProfile[];
  apiErrors: ApiErrorLog[];
  otcFeedConfigured: boolean;
  signalCount: number;
  envStatus: {
    OPENROUTER_API_KEY: boolean;
    GEMINI_API_KEY: boolean;
    OPENAI_API_KEY: boolean;
    ANTHROPIC_API_KEY: boolean;
    OTC_FEED_URL: boolean;
  };
}

export const api = {
  getPairs: () =>
    req<{ pairs: CurrencyPair[]; otcFeedConfigured: boolean }>('/api/pairs'),

  getModels: () =>
    req<{ models: AiModelStatus[] }>('/api/models'),

  getAnalysis: (symbol: string, duration: TradeDuration) =>
    req<{
      pair: CurrencyPair;
      candles: Candle[];
      indicators: IndicatorSummary;
      provider: string;
      fetchedAt: string;
    }>(`/api/market/analysis?symbol=${encodeURIComponent(symbol)}&duration=${duration}`),

  generateSignal: (payload: {
    symbol: string;
    model: AiModelId;
    duration: TradeDuration;
    timezone: string;
  }) =>
    req<{
      signal: ProSignalResult;
      candles: Candle[];
      indicators: IndicatorSummary;
    }>('/api/signal/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSignals: () =>
    req<{ signals: ProSignalResult[] }>('/api/signals'),

  verifySignals: () =>
    req<{ verified: number; signals: ProSignalResult[] }>('/api/signals/verify', {
      method: 'POST',
    }),

  getNotifications: () =>
    req<{ notifications: SystemNotification[] }>('/api/notifications'),

  markAllNotificationsRead: () =>
    req<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  register: (payload: { email: string; password: string; displayName: string }) =>
    req<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    req<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePreferences: (prefs: Partial<UserPreferences>) =>
    req<{ user: UserProfile }>('/api/user/preferences', {
      method: 'PATCH',
      body: JSON.stringify(prefs),
    }),

  adminOverview: () => req<AdminOverview>('/api/admin/overview'),

  adminTogglePair: (symbol: string, enabled: boolean) =>
    req<{ pair: CurrencyPair }>(`/api/admin/pairs/${encodeURIComponent(symbol)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),

  adminAddPair: (payload: {
    symbol: string;
    displayName: string;
    baseCode: string;
    quoteCode: string;
    baseFlag: string;
    quoteFlag: string;
    category: MarketCategory;
    providerSymbol: string;
    decimals: number;
  }) =>
    req<{ pair: CurrencyPair }>('/api/admin/pairs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminToggleModel: (id: AiModelId, enabled: boolean) =>
    req<{ models: AiModelStatus[] }>(`/api/admin/models/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),

  adminUpdateUser: (uid: string, payload: { role?: 'user' | 'admin'; suspended?: boolean }) =>
    req<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
