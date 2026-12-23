export type MarketCategory = 'forex' | 'otc' | 'crypto';

export type AiModelId = 'gemini' | 'chatgpt' | 'claude';

export type TradeDuration = 1 | 5 | 15; // minutes

export type SignalDirection = 'CALL' | 'PUT' | 'NO TRADE';

export type SignalStrength = 'STRONG' | 'MODERATE' | 'WEAK';

export type SignalOutcome = 'PENDING' | 'WIN' | 'LOSS' | 'DRAW' | 'UNVERIFIED';

export interface ConfluenceFactor {
  key: string;
  label: string;
  bias: 'Bullish' | 'Bearish' | 'Neutral';
  value: string;
}

export interface ConfluenceSummary {
  strength: SignalStrength;
  bias: 'Bullish' | 'Bearish' | 'Neutral';
  alignedCount: number;
  totalFactors: number;
  bullishCount: number;
  bearishCount: number;
  exhausted: boolean;
  exhaustionNote: string | null;
  factors: ConfluenceFactor[];
}

export type UserRole = 'user' | 'admin';

export interface UserPreferences {
  timezone: string;
  defaultDuration: TradeDuration;
  preferredModel: AiModelId;
  soundEnabled: boolean;
  darkTheme: boolean;
  preferredMarket: 'all' | MarketCategory;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  preferences: UserPreferences;
  suspended?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CurrencyPair {
  symbol: string;
  displayName: string;
  baseCode: string;
  quoteCode: string;
  baseFlag: string;
  quoteFlag: string;
  category: MarketCategory;
  provider: string;
  providerSymbol: string;
  decimals: number;
  enabled: boolean;
  isOtc: boolean;
}

export interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface AiModelStatus {
  id: AiModelId;
  name: string;
  providerName: string;
  modelLabel: string;
  configured: boolean;
  enabledByAdmin: boolean;
  connected: boolean;
  statusMessage: string;
  lastError: string | null;
  lastChecked: string;
}

export interface IndicatorSummary {
  symbol: string;
  category: MarketCategory;
  duration: TradeDuration;
  provider: string;
  candleCount: number;
  lastCandleTime: number;
  currentPrice: number;
  ema10: number | null;
  ema14: number | null;
  ema50: number | null;
  emaCrossover: 'Bullish' | 'Bearish' | 'Neutral';
  rsi14: number | null;
  macd: {
    macd: number;
    signal: number;
    histogram: number;
    slope: 'Rising' | 'Falling' | 'Flat';
  } | null;
  bollinger: {
    upper: number;
    middle: number;
    lower: number;
    percentB: number;
    bandwidthPct: number;
    state: 'Upper Band' | 'Lower Band' | 'Squeeze' | 'Inside Bands';
  } | null;
  stochastic: {
    k: number;
    d: number;
    state: 'Overbought' | 'Oversold' | 'Bullish' | 'Bearish' | 'Neutral';
  } | null;
  supportLevel: number | null;
  resistanceLevel: number | null;
  atr14: number | null;
  volatilityState: 'High' | 'Normal' | 'Low';
  candlePattern: string;
  confluence: ConfluenceSummary;
  marketStructure: {
    status: 'Bullish' | 'Bearish' | 'Ranging';
    summary: string;
    confirmed: boolean;
  };
  momentum: {
    status: 'Bullish' | 'Bearish' | 'Neutral';
    summary: string;
    confirmed: boolean;
  };
  keyLevels: {
    status: 'Near Support' | 'Near Resistance' | 'Mid Range';
    summary: string;
    confirmed: boolean;
  };
  series: {
    ema10: { time: number; value: number }[];
    ema14: { time: number; value: number }[];
    rsi14: { time: number; value: number }[];
    macd: { time: number; macd: number; signal: number; histogram: number }[];
  };
  fetchedAt: string;
  isStale: boolean;
}

export interface ProSignalResult {
  id: string;
  symbol: string;
  displayName: string;
  baseFlag: string;
  quoteFlag: string;
  category: MarketCategory;
  isOtc: boolean;
  direction: SignalDirection;
  duration: TradeDuration;
  entryTimeUtc: string; // ISO UTC exact boundary time
  entryTimeDisplay: string; // Formatted in chosen timezone
  timezone: string;
  completedAtUtc: string;
  aiModel: AiModelId;
  aiModelName: string;
  dataSource: string;
  freshnessSeconds: number;
  isFresh: boolean;
  currentPrice: number;
  decimals: number;
  confidenceNote: string;
  rationale: string;
  conflictingFactors: string[];
  checks: {
    marketStructure: { label: string; status: string; detail: string; aligned: boolean };
    momentum: { label: string; status: string; detail: string; aligned: boolean };
    keyLevels: { label: string; status: string; detail: string; aligned: boolean };
  };
  indicators: {
    ema10: number | null;
    ema14: number | null;
    ema50?: number | null;
    emaCrossover: string;
    rsi14: number | null;
    macdHistogram: number | null;
    stochK?: number | null;
    stochD?: number | null;
    bollingerPercentB?: number | null;
    supportLevel: number | null;
    resistanceLevel: number | null;
    volatilityState: string;
    candlePattern: string;
  };
  confluence?: ConfluenceSummary;
  outcome: SignalOutcome;
  verifiedClosePrice: number | null;
  verifiedAt: string | null;
  createdAt: string;
  ownerId: string;
}

export interface ApiErrorLog {
  id: string;
  source: string;
  message: string;
  timestamp: string;
}

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  type: 'signal' | 'warning' | 'system';
  read: boolean;
  createdAt: string;
}

export const SUPPORTED_TIMEZONES = [
  'Asia/Dhaka',
  'UTC',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Sao_Paulo',
];
