import type { Candle, CurrencyPair, TradeDuration } from '../shared/types';

export const DEFAULT_CURRENCY_PAIRS: CurrencyPair[] = [
  // Live Forex Pairs (Yahoo Finance FX)
  {
    symbol: 'EURUSD',
    displayName: 'EUR/USD',
    baseCode: 'EUR',
    quoteCode: 'USD',
    baseFlag: '🇪🇺',
    quoteFlag: '🇺🇸',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'EURUSD=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'GBPUSD',
    displayName: 'GBP/USD',
    baseCode: 'GBP',
    quoteCode: 'USD',
    baseFlag: '🇬🇧',
    quoteFlag: '🇺🇸',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'GBPUSD=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'USDJPY',
    displayName: 'USD/JPY',
    baseCode: 'USD',
    quoteCode: 'JPY',
    baseFlag: '🇺🇸',
    quoteFlag: '🇯🇵',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'USDJPY=X',
    decimals: 3,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'AUDUSD',
    displayName: 'AUD/USD',
    baseCode: 'AUD',
    quoteCode: 'USD',
    baseFlag: '🇦🇺',
    quoteFlag: '🇺🇸',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'AUDUSD=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'EURJPY',
    displayName: 'EUR/JPY',
    baseCode: 'EUR',
    quoteCode: 'JPY',
    baseFlag: '🇪🇺',
    quoteFlag: '🇯🇵',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'EURJPY=X',
    decimals: 3,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'BTCUSDT',
    displayName: 'BTC/USDT',
    baseCode: 'BTC',
    quoteCode: 'USDT',
    baseFlag: '₿',
    quoteFlag: '💵',
    category: 'crypto',
    provider: 'Binance Live',
    providerSymbol: 'BTCUSDT',
    decimals: 2,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'ETHUSDT',
    displayName: 'ETH/USDT',
    baseCode: 'ETH',
    quoteCode: 'USDT',
    baseFlag: 'Ξ',
    quoteFlag: '💵',
    category: 'crypto',
    provider: 'Binance Live',
    providerSymbol: 'ETHUSDT',
    decimals: 2,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'SOLUSDT',
    displayName: 'SOL/USDT',
    baseCode: 'SOL',
    quoteCode: 'USDT',
    baseFlag: '◎',
    quoteFlag: '💵',
    category: 'crypto',
    provider: 'Binance Live',
    providerSymbol: 'SOLUSDT',
    decimals: 2,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'USDCHF',
    displayName: 'USD/CHF',
    baseCode: 'USD',
    quoteCode: 'CHF',
    baseFlag: '🇺🇸',
    quoteFlag: '🇨🇭',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'USDCHF=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'USDCAD',
    displayName: 'USD/CAD',
    baseCode: 'USD',
    quoteCode: 'CAD',
    baseFlag: '🇺🇸',
    quoteFlag: '🇨🇦',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'USDCAD=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'EURGBP',
    displayName: 'EUR/GBP',
    baseCode: 'EUR',
    quoteCode: 'GBP',
    baseFlag: '🇪🇺',
    quoteFlag: '🇬🇧',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'EURGBP=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'GBPJPY',
    displayName: 'GBP/JPY',
    baseCode: 'GBP',
    quoteCode: 'JPY',
    baseFlag: '🇬🇧',
    quoteFlag: '🇯🇵',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'GBPJPY=X',
    decimals: 3,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'EURCHF',
    displayName: 'EUR/CHF',
    baseCode: 'EUR',
    quoteCode: 'CHF',
    baseFlag: '🇪🇺',
    quoteFlag: '🇨🇭',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'EURCHF=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },
  {
    symbol: 'NZDUSD',
    displayName: 'NZD/USD',
    baseCode: 'NZD',
    quoteCode: 'USD',
    baseFlag: '🇳🇿',
    quoteFlag: '🇺🇸',
    category: 'forex',
    provider: 'Yahoo Finance FX',
    providerSymbol: 'NZDUSD=X',
    decimals: 5,
    enabled: true,
    isOtc: false,
  },

  // OTC Pairs (only live when authorized OTC_FEED_URL is configured; never faked!)
  {
    symbol: 'USDPHP-OTC',
    displayName: 'USD/PHP OTC',
    baseCode: 'USD',
    quoteCode: 'PHP',
    baseFlag: '🇺🇸',
    quoteFlag: '🇵🇭',
    category: 'otc',
    provider: 'Authorized OTC Feed',
    providerSymbol: 'USDPHP-OTC',
    decimals: 4,
    enabled: true,
    isOtc: true,
  },
  {
    symbol: 'GBPNZD-OTC',
    displayName: 'GBP/NZD OTC',
    baseCode: 'GBP',
    quoteCode: 'NZD',
    baseFlag: '🇬🇧',
    quoteFlag: '🇳🇿',
    category: 'otc',
    provider: 'Authorized OTC Feed',
    providerSymbol: 'GBPNZD-OTC',
    decimals: 5,
    enabled: true,
    isOtc: true,
  },
  {
    symbol: 'AUDNZD-OTC',
    displayName: 'AUD/NZD OTC',
    baseCode: 'AUD',
    quoteCode: 'NZD',
    baseFlag: '🇦🇺',
    quoteFlag: '🇳🇿',
    category: 'otc',
    provider: 'Authorized OTC Feed',
    providerSymbol: 'AUDNZD-OTC',
    decimals: 5,
    enabled: true,
    isOtc: true,
  },
  {
    symbol: 'NZDJPY-OTC',
    displayName: 'NZD/JPY OTC',
    baseCode: 'NZD',
    quoteCode: 'JPY',
    baseFlag: '🇳🇿',
    quoteFlag: '🇯🇵',
    category: 'otc',
    provider: 'Authorized OTC Feed',
    providerSymbol: 'NZDJPY-OTC',
    decimals: 3,
    enabled: true,
    isOtc: true,
  },
];

const candleCache = new Map<string, { data: { candles: Candle[]; provider: string; fetchedAt: string }; expiresAt: number }>();

async function fetchJson(url: string, headers: Record<string, string> = {}, timeoutMs = 8000): Promise<any> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': 'MIR-AI-SIGNAL-PRO/1.0',
      Accept: 'application/json',
      ...headers,
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  }
  return res.json();
}

export function isOtcFeedConfigured(): boolean {
  return Boolean(process.env.OTC_FEED_URL && process.env.OTC_FEED_URL.trim().length > 0);
}

async function fetchOtcCandles(
  pair: CurrencyPair,
  duration: TradeDuration
): Promise<{ candles: Candle[]; provider: string; fetchedAt: string }> {
  const baseUrl = process.env.OTC_FEED_URL?.trim();
  if (!baseUrl) {
    throw new Error(
      `OTC LIVE DATA UNAVAILABLE: Quotex (market-qx.info) does not provide an official public OTC feed for ${pair.displayName}. Standard Forex and Binance prices are never substituted for OTC assets.`
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error('OTC LIVE DATA UNAVAILABLE: Configured OTC_FEED_URL is invalid.');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('OTC LIVE DATA UNAVAILABLE: OTC_FEED_URL must use https or http.');
  }
  parsed.searchParams.set('symbol', pair.providerSymbol);
  parsed.searchParams.set('interval', `${duration}m`);

  const headers: Record<string, string> = {};
  if (process.env.OTC_FEED_API_KEY) {
    headers.Authorization = `Bearer ${process.env.OTC_FEED_API_KEY}`;
  }

  const json = await fetchJson(parsed.toString(), headers, 7000);
  const rows = Array.isArray(json?.candles) ? json.candles : Array.isArray(json) ? json : null;
  if (!rows || rows.length === 0) {
    throw new Error(`OTC LIVE DATA UNAVAILABLE: Authorized feed returned no candles for ${pair.displayName}.`);
  }

  const candles: Candle[] = rows
    .map((r: any) => ({
      time: Number(r.time),
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume ?? 0),
    }))
    .filter((c: Candle) => Number.isFinite(c.time) && Number.isFinite(c.close) && c.close > 0)
    .sort((a: Candle, b: Candle) => a.time - b.time)
    .slice(-180);

  if (candles.length < 20) {
    throw new Error(`OTC LIVE DATA UNAVAILABLE: Insufficient candle history returned for ${pair.displayName}.`);
  }

  return { candles, provider: 'Authorized OTC Feed', fetchedAt: new Date().toISOString() };
}

async function fetchBinanceCandles(
  pair: CurrencyPair,
  duration: TradeDuration
): Promise<{ candles: Candle[]; provider: string; fetchedAt: string }> {
  const interval = `${duration}m`;
  const endpoints = [
    { url: `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(pair.providerSymbol)}&interval=${interval}&limit=160`, name: 'Binance Live' },
    { url: `https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(pair.providerSymbol)}&interval=${interval}&limit=160`, name: 'Binance Vision' },
  ];
  let lastError = 'Binance API unavailable';
  for (const ep of endpoints) {
    try {
      const data = await fetchJson(ep.url, {}, 7000);
      if (!Array.isArray(data) || data.length === 0) throw new Error('Empty kline response');
      const candles: Candle[] = data
        .map((r: any[]) => ({
          time: Math.floor(Number(r[0]) / 1000),
          open: Number(r[1]),
          high: Number(r[2]),
          low: Number(r[3]),
          close: Number(r[4]),
          volume: Number(r[5]),
        }))
        .filter((c) => Number.isFinite(c.time) && Number.isFinite(c.close) && c.close > 0)
        .sort((a, b) => a.time - b.time);
      return { candles, provider: ep.name, fetchedAt: new Date().toISOString() };
    } catch (err: any) {
      lastError = err?.message || String(err);
    }
  }
  throw new Error(`Live crypto feed unavailable: ${lastError}`);
}

async function fetchYahooForexCandles(
  pair: CurrencyPair,
  duration: TradeDuration
): Promise<{ candles: Candle[]; provider: string; fetchedAt: string }> {
  const interval = `${duration}m`;
  const range = duration === 1 ? '1d' : duration === 5 ? '5d' : '1mo';
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(pair.providerSymbol)}?interval=${interval}&range=${range}&includePrePost=false`;
  const json = await fetchJson(url, {}, 8000);
  const res = json?.chart?.result?.[0];
  if (!res || !Array.isArray(res.timestamp) || !res.indicators?.quote?.[0]) {
    throw new Error(`No live Forex candles returned for ${pair.displayName}.`);
  }
  const ts: number[] = res.timestamp;
  const q = res.indicators.quote[0];
  const dedup = new Map<number, Candle>();
  for (let i = 0; i < ts.length; i++) {
    const open = Number(q.open?.[i]);
    const high = Number(q.high?.[i]);
    const low = Number(q.low?.[i]);
    const close = Number(q.close?.[i]);
    const volume = Number(q.volume?.[i] ?? 0);
    if (
      Number.isFinite(ts[i]) &&
      Number.isFinite(open) &&
      Number.isFinite(high) &&
      Number.isFinite(low) &&
      Number.isFinite(close) &&
      close > 0
    ) {
      dedup.set(ts[i], {
        time: ts[i],
        open,
        high,
        low,
        close,
        volume: Number.isFinite(volume) ? volume : 0,
      });
    }
  }
  const candles = Array.from(dedup.values()).sort((a, b) => a.time - b.time).slice(-160);
  if (candles.length < 25) {
    throw new Error(`Insufficient live Forex candles (${candles.length}) for ${pair.displayName}.`);
  }
  return { candles, provider: pair.provider, fetchedAt: new Date().toISOString() };
}

export async function getMarketCandles(
  pair: CurrencyPair,
  duration: TradeDuration,
  bypassCache = false
): Promise<{ candles: Candle[]; provider: string; fetchedAt: string }> {
  const key = `${pair.symbol}:${duration}m`;
  if (!bypassCache) {
    const hit = candleCache.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.data;
  }

  let data;
  if (pair.isOtc) {
    data = await fetchOtcCandles(pair, duration);
  } else if (pair.category === 'crypto') {
    data = await fetchBinanceCandles(pair, duration);
  } else {
    data = await fetchYahooForexCandles(pair, duration);
  }

  const ttlMs = duration === 1 ? 6_000 : duration === 5 ? 12_000 : 20_000;
  candleCache.set(key, { data, expiresAt: Date.now() + ttlMs });
  return data;
}
