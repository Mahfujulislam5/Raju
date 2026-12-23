import type {
  Candle,
  ConfluenceFactor,
  ConfluenceSummary,
  CurrencyPair,
  IndicatorSummary,
  SignalStrength,
  TradeDuration,
} from '../shared/types';

export function computeEMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let prev = sum / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function computeRSI(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gains += d;
    else losses -= d;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    const g = d > 0 ? d : 0;
    const l = d < 0 ? -d : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function computeMACD(closes: number[], fast = 12, slow = 26, signalPeriod = 9) {
  const emaFast = computeEMA(closes, fast);
  const emaSlow = computeEMA(closes, slow);
  const macdLine = closes.map((_, i) =>
    emaFast[i] !== null && emaSlow[i] !== null ? emaFast[i]! - emaSlow[i]! : null
  );
  const validVals: number[] = [];
  const validIdx: number[] = [];
  macdLine.forEach((v, i) => {
    if (v !== null) {
      validVals.push(v);
      validIdx.push(i);
    }
  });
  const sigVals = computeEMA(validVals, signalPeriod);
  const sigLine: (number | null)[] = new Array(closes.length).fill(null);
  validIdx.forEach((idx, j) => {
    sigLine[idx] = sigVals[j];
  });
  return closes.map((_, i) => {
    const m = macdLine[i];
    const s = sigLine[i];
    return {
      macd: m,
      signal: s,
      histogram: m !== null && s !== null ? m - s : null,
    };
  });
}

export function computeATR(candles: Candle[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;
  const trs: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prev = candles[i - 1].close;
    trs.push(Math.max(c.high - c.low, Math.abs(c.high - prev), Math.abs(c.low - prev)));
  }
  let sum = 0;
  for (let i = 0; i < period; i++) sum += trs[i];
  let atr = sum / period;
  out[period - 1] = atr;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out[i] = atr;
  }
  return out;
}

export function computeBollingerBands(closes: number[], period = 20, mult = 2) {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  const middle = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((acc, v) => acc + (v - middle) ** 2, 0) / period;
  const std = Math.sqrt(variance);
  const upper = middle + mult * std;
  const lower = middle - mult * std;
  const bandRange = Math.max(upper - lower, 1e-9);
  const lastPrice = closes[closes.length - 1];
  const percentB = (lastPrice - lower) / bandRange;
  const bandwidthPct = (bandRange / Math.max(middle, 1e-9)) * 100;
  let state: 'Upper Band' | 'Lower Band' | 'Squeeze' | 'Inside Bands' = 'Inside Bands';
  if (bandwidthPct < 0.08) state = 'Squeeze';
  else if (percentB >= 0.92) state = 'Upper Band';
  else if (percentB <= 0.08) state = 'Lower Band';
  return { upper, middle, lower, percentB, bandwidthPct, state };
}

export function computeStochastic(candles: Candle[], period = 14, smoothD = 3) {
  if (candles.length < period + smoothD) return null;
  const kSeries: number[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    const window = candles.slice(i - period + 1, i + 1);
    const highest = Math.max(...window.map((c) => c.high));
    const lowest = Math.min(...window.map((c) => c.low));
    const span = Math.max(highest - lowest, 1e-9);
    kSeries.push(((candles[i].close - lowest) / span) * 100);
  }
  const k = kSeries[kSeries.length - 1];
  const dSlice = kSeries.slice(-smoothD);
  const d = dSlice.reduce((a, b) => a + b, 0) / dSlice.length;
  let state: 'Overbought' | 'Oversold' | 'Bullish' | 'Bearish' | 'Neutral' = 'Neutral';
  if (k >= 80 && d >= 80) state = 'Overbought';
  else if (k <= 20 && d <= 20) state = 'Oversold';
  else if (k > d + 2) state = 'Bullish';
  else if (k < d - 2) state = 'Bearish';
  return { k, d, state };
}

function detectCandlePattern(candles: Candle[]): string {
  // Use the last closed candle when available so a still-forming live bar does not cause noisy flips.
  const closed = candles.length >= 4 ? candles.slice(0, -1) : candles;
  if (closed.length < 3) return 'Insufficient history';
  const last = closed[closed.length - 1];
  const prev = closed[closed.length - 2];
  const body = Math.abs(last.close - last.open);
  const range = Math.max(last.high - last.low, 1e-9);
  const upperWick = last.high - Math.max(last.open, last.close);
  const lowerWick = Math.min(last.open, last.close) - last.low;
  const bull = last.close > last.open;
  const prevBull = prev.close > prev.open;

  if (!prevBull && bull && last.close >= prev.open && last.open <= prev.close) return 'Bullish Engulfing';
  if (prevBull && !bull && last.close <= prev.open && last.open >= prev.close) return 'Bearish Engulfing';
  if (lowerWick > body * 2 && upperWick < body * 0.8) return bull ? 'Bullish Hammer' : 'Lower Wick Rejection';
  if (upperWick > body * 2 && lowerWick < body * 0.8) return !bull ? 'Shooting Star' : 'Upper Wick Rejection';
  if (body / range < 0.14) return 'Doji Indecision';
  return bull ? 'Bullish Close' : 'Bearish Close';
}

export function calculateEntryBoundary(duration: TradeDuration, timezone: string): {
  entryTimeUtc: string;
  entryTimeDisplay: string;
} {
  const stepMs = duration * 60 * 1000;
  const nowMs = Date.now();
  // Next clean candle open boundary at least 15 seconds ahead so user has time to view
  let nextMs = Math.ceil(nowMs / stepMs) * stepMs;
  if (nextMs - nowMs < 15_000) {
    nextMs += stepMs;
  }
  const entryDate = new Date(nextMs);
  let formatted = '';
  try {
    formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .format(entryDate)
      .toUpperCase();
  } catch {
    formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .format(entryDate)
      .toUpperCase();
  }

  return {
    entryTimeUtc: entryDate.toISOString(),
    entryTimeDisplay: formatted,
  };
}

export function analyzeIndicators(
  candles: Candle[],
  pair: CurrencyPair,
  duration: TradeDuration,
  provider: string,
  fetchedAt: string
): IndicatorSummary {
  const closes = candles.map((c) => c.close);
  const ema10Arr = computeEMA(closes, 10);
  const ema14Arr = computeEMA(closes, 14);
  const ema50Arr = computeEMA(closes, 50);
  const rsiArr = computeRSI(closes, 14);
  const macdArr = computeMACD(closes, 12, 26, 9);
  const atrArr = computeATR(candles, 14);
  const bollinger = computeBollingerBands(closes, 20, 2);
  const stochastic = computeStochastic(candles, 14, 3);

  const last = candles.length - 1;
  const currentPrice = candles[last].close;
  const lastCandleTime = candles[last].time;

  const ema10 = ema10Arr[last];
  const ema14 = ema14Arr[last];
  const ema50 = ema50Arr[last];
  const prevEma10 = last > 0 ? ema10Arr[last - 1] : null;
  const prevEma14 = last > 0 ? ema14Arr[last - 1] : null;
  const rsi14 = rsiArr[last];
  const macdObj = macdArr[last];
  const prevMacdObj = last > 0 ? macdArr[last - 1] : null;
  const atr14 = atrArr[last];
  const macdSlope: 'Rising' | 'Falling' | 'Flat' =
    macdObj.histogram !== null && prevMacdObj !== null && prevMacdObj.histogram !== null
      ? macdObj.histogram > prevMacdObj.histogram + 1e-9
        ? 'Rising'
        : macdObj.histogram < prevMacdObj.histogram - 1e-9
          ? 'Falling'
          : 'Flat'
      : 'Flat';

  // EMA 10 / 14 relationship
  let emaCrossover: 'Bullish' | 'Bearish' | 'Neutral' = 'Neutral';
  if (ema10 !== null && ema14 !== null) {
    const diffPct = Math.abs(ema10 - ema14) / Math.max(currentPrice, 1e-9);
    if (diffPct < 0.00008) emaCrossover = 'Neutral';
    else if (ema10 > ema14) emaCrossover = 'Bullish';
    else emaCrossover = 'Bearish';
  }
  const freshCross =
    ema10 !== null &&
    ema14 !== null &&
    prevEma10 !== null &&
    prevEma14 !== null &&
    ((prevEma10 <= prevEma14 && ema10 > ema14) || (prevEma10 >= prevEma14 && ema10 < ema14));

  // Support & Resistance from recent 60 candles
  const lookback = candles.slice(-60);
  const lowsBelow = lookback.map((c) => c.low).filter((v) => v <= currentPrice);
  const highsAbove = lookback.map((c) => c.high).filter((v) => v >= currentPrice);
  const supportLevel = lowsBelow.length > 0 ? Math.min(...lowsBelow.slice(-24)) : Math.min(...lookback.map((c) => c.low));
  const resistanceLevel = highsAbove.length > 0 ? Math.max(...highsAbove.slice(-24)) : Math.max(...lookback.map((c) => c.high));

  // Volatility state
  const atrPct = atr14 !== null ? (atr14 / Math.max(currentPrice, 1e-9)) * 100 : 0.05;
  const highThreshold = pair.category === 'crypto' ? 0.35 : 0.12;
  const lowThreshold = pair.category === 'crypto' ? 0.08 : 0.025;
  const volatilityState: 'High' | 'Normal' | 'Low' =
    atrPct >= highThreshold ? 'High' : atrPct <= lowThreshold ? 'Low' : 'Normal';

  // Market structure (compare two 15-bar halves)
  const seg1 = candles.slice(-30, -15);
  const seg2 = candles.slice(-15);
  let structStatus: 'Bullish' | 'Bearish' | 'Ranging' = 'Ranging';
  let structSummary = 'Mixed swing highs and lows indicate consolidation.';
  let structConfirmed = false;
  if (seg1.length > 0 && seg2.length > 0) {
    const h1 = Math.max(...seg1.map((c) => c.high));
    const l1 = Math.min(...seg1.map((c) => c.low));
    const h2 = Math.max(...seg2.map((c) => c.high));
    const l2 = Math.min(...seg2.map((c) => c.low));
    if (h2 > h1 && l2 > l1) {
      structStatus = 'Bullish';
      structSummary = 'Higher highs and higher lows confirm an upward market structure.';
      structConfirmed = true;
    } else if (h2 < h1 && l2 < l1) {
      structStatus = 'Bearish';
      structSummary = 'Lower highs and lower lows confirm a downward market structure.';
      structConfirmed = true;
    }
  }

  // Momentum (RSI + MACD + EMA 10/14)
  let momStatus: 'Bullish' | 'Bearish' | 'Neutral' = 'Neutral';
  let momConfirmed = false;
  const macdHist = macdObj.histogram ?? 0;
  if ((rsi14 ?? 50) >= 53 && macdHist > 0 && emaCrossover === 'Bullish') {
    momStatus = 'Bullish';
    momConfirmed = true;
  } else if ((rsi14 ?? 50) <= 47 && macdHist < 0 && emaCrossover === 'Bearish') {
    momStatus = 'Bearish';
    momConfirmed = true;
  } else if (freshCross && emaCrossover === 'Bullish') {
    momStatus = 'Bullish';
    momConfirmed = true;
  } else if (freshCross && emaCrossover === 'Bearish') {
    momStatus = 'Bearish';
    momConfirmed = true;
  }
  const momSummary = `EMA 10/14 is ${emaCrossover.toLowerCase()}, RSI is ${rsi14 !== null ? rsi14.toFixed(1) : 'N/A'}, and MACD histogram is ${macdObj.histogram !== null ? (macdObj.histogram > 0 ? 'positive' : 'negative') : 'unavailable'}.`;

  // Key Levels proximity
  const range = Math.max(resistanceLevel - supportLevel, 1e-9);
  const pos = (currentPrice - supportLevel) / range;
  let keyStatus: 'Near Support' | 'Near Resistance' | 'Mid Range' = 'Mid Range';
  let keySummary = 'Price sits mid-range between recent support and resistance.';
  let keyConfirmed = true;
  if (pos <= 0.25) {
    keyStatus = 'Near Support';
    keySummary = `Price is testing lower support near ${supportLevel.toFixed(pair.decimals)}.`;
    keyConfirmed = true;
  } else if (pos >= 0.75) {
    keyStatus = 'Near Resistance';
    keySummary = `Price is testing upper resistance near ${resistanceLevel.toFixed(pair.decimals)}.`;
    keyConfirmed = true;
  }

  const candlePattern = detectCandlePattern(candles);
  const candleBias: 'Bullish' | 'Bearish' | 'Neutral' =
    /Bullish|Hammer|Lower Wick/i.test(candlePattern)
      ? 'Bullish'
      : /Bearish|Shooting Star|Upper Wick/i.test(candlePattern)
        ? 'Bearish'
        : 'Neutral';

  const factors: ConfluenceFactor[] = [
    {
      key: 'ema10_14',
      label: 'EMA 10/14',
      bias: emaCrossover,
      value: emaCrossover,
    },
    {
      key: 'ema50',
      label: 'EMA 50 Trend',
      bias:
        ema50 === null
          ? 'Neutral'
          : currentPrice > ema50 * 1.00003
            ? 'Bullish'
            : currentPrice < ema50 * 0.99997
              ? 'Bearish'
              : 'Neutral',
      value: ema50 === null ? 'N/A' : currentPrice > ema50 ? 'Above' : 'Below',
    },
    {
      key: 'rsi',
      label: 'RSI (14)',
      bias:
        rsi14 === null
          ? 'Neutral'
          : rsi14 >= 52 && rsi14 < 75
            ? 'Bullish'
            : rsi14 <= 48 && rsi14 > 25
              ? 'Bearish'
              : 'Neutral',
      value: rsi14 !== null ? rsi14.toFixed(1) : 'N/A',
    },
    {
      key: 'macd',
      label: 'MACD',
      bias:
        macdObj.histogram === null
          ? 'Neutral'
          : macdObj.histogram > 0 && macdSlope !== 'Falling'
            ? 'Bullish'
            : macdObj.histogram < 0 && macdSlope !== 'Rising'
              ? 'Bearish'
              : 'Neutral',
      value:
        macdObj.histogram === null
          ? 'N/A'
          : `${macdObj.histogram > 0 ? '+' : ''}${macdObj.histogram.toFixed(pair.decimals >= 4 ? 5 : 2)} (${macdSlope})`,
    },
    {
      key: 'stochastic',
      label: 'Stochastic',
      bias:
        !stochastic
          ? 'Neutral'
          : stochastic.state === 'Bullish'
            ? 'Bullish'
            : stochastic.state === 'Bearish'
              ? 'Bearish'
              : 'Neutral',
      value: stochastic ? `${stochastic.k.toFixed(0)}/${stochastic.d.toFixed(0)}` : 'N/A',
    },
    {
      key: 'structure',
      label: 'Structure',
      bias: structStatus === 'Ranging' ? 'Neutral' : structStatus,
      value: structStatus,
    },
    {
      key: 'candle',
      label: 'Closed Candle',
      bias: candleBias,
      value: candlePattern,
    },
  ];

  const bullishCount = factors.filter((f) => f.bias === 'Bullish').length;
  const bearishCount = factors.filter((f) => f.bias === 'Bearish').length;
  const dominantBias: 'Bullish' | 'Bearish' | 'Neutral' =
    bullishCount > bearishCount && bullishCount >= 3
      ? 'Bullish'
      : bearishCount > bullishCount && bearishCount >= 3
        ? 'Bearish'
        : 'Neutral';
  const alignedCount = dominantBias === 'Bullish' ? bullishCount : dominantBias === 'Bearish' ? bearishCount : Math.max(bullishCount, bearishCount);

  const exhaustedBull = (rsi14 !== null && rsi14 >= 75) || (bollinger !== null && bollinger.percentB >= 1.03);
  const exhaustedBear = (rsi14 !== null && rsi14 <= 25) || (bollinger !== null && bollinger.percentB <= -0.03);
  const exhausted = (dominantBias === 'Bullish' && exhaustedBull) || (dominantBias === 'Bearish' && exhaustedBear);
  const exhaustionNote = exhausted
    ? dominantBias === 'Bullish'
      ? 'Price is stretched overbought (RSI/Bollinger) — pullback risk elevated.'
      : 'Price is stretched oversold (RSI/Bollinger) — bounce risk elevated.'
    : null;

  let strength: SignalStrength = 'WEAK';
  if (dominantBias !== 'Neutral' && alignedCount >= 5 && !exhausted && Math.abs(bullishCount - bearishCount) >= 3) {
    strength = 'STRONG';
  } else if (dominantBias !== 'Neutral' && alignedCount >= 4 && Math.abs(bullishCount - bearishCount) >= 2) {
    strength = 'MODERATE';
  }

  const confluence: ConfluenceSummary = {
    strength,
    bias: dominantBias,
    alignedCount,
    totalFactors: factors.length,
    bullishCount,
    bearishCount,
    exhausted,
    exhaustionNote,
    factors,
  };

  // Freshness check
  const nowSec = Math.floor(Date.now() / 1000);
  const maxAgeSec = pair.category === 'crypto' ? duration * 60 * 3 + 120 : 60 * 60 * 72;
  const isStale = nowSec - lastCandleTime > maxAgeSec;

  return {
    symbol: pair.symbol,
    category: pair.category,
    duration,
    provider,
    candleCount: candles.length,
    lastCandleTime,
    currentPrice,
    ema10,
    ema14,
    ema50,
    emaCrossover,
    rsi14,
    macd:
      macdObj.macd !== null && macdObj.signal !== null && macdObj.histogram !== null
        ? { macd: macdObj.macd, signal: macdObj.signal, histogram: macdObj.histogram, slope: macdSlope }
        : null,
    bollinger,
    stochastic,
    supportLevel,
    resistanceLevel,
    atr14,
    volatilityState,
    candlePattern,
    confluence,
    marketStructure: {
      status: structStatus,
      summary: structSummary,
      confirmed: structConfirmed,
    },
    momentum: {
      status: momStatus,
      summary: momSummary,
      confirmed: momConfirmed,
    },
    keyLevels: {
      status: keyStatus,
      summary: keySummary,
      confirmed: keyConfirmed,
    },
    series: {
      ema10: candles
        .map((c, i) => (ema10Arr[i] !== null ? { time: c.time, value: ema10Arr[i]! } : null))
        .filter((x): x is { time: number; value: number } => x !== null),
      ema14: candles
        .map((c, i) => (ema14Arr[i] !== null ? { time: c.time, value: ema14Arr[i]! } : null))
        .filter((x): x is { time: number; value: number } => x !== null),
      rsi14: candles
        .map((c, i) => (rsiArr[i] !== null ? { time: c.time, value: rsiArr[i]! } : null))
        .filter((x): x is { time: number; value: number } => x !== null),
      macd: candles
        .map((c, i) =>
          macdArr[i].macd !== null && macdArr[i].signal !== null && macdArr[i].histogram !== null
            ? {
                time: c.time,
                macd: macdArr[i].macd!,
                signal: macdArr[i].signal!,
                histogram: macdArr[i].histogram!,
              }
            : null
        )
        .filter((x): x is { time: number; macd: number; signal: number; histogram: number } => x !== null),
    },
    fetchedAt,
    isStale,
  };
}
