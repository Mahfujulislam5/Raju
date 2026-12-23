import { ArrowLeft, CheckCircle2, RefreshCw, AlertTriangle } from 'lucide-react';
import type { Candle, CurrencyPair, IndicatorSummary, ProSignalResult } from '../../shared/types';
import { formatPrice } from '../lib/format';
import { AnalysisChart } from './AnalysisChart';

interface TechnicalPanelProps {
  pair: CurrencyPair | null;
  candles: Candle[];
  indicators: IndicatorSummary | null;
  signal: ProSignalResult | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onBack?: () => void;
}

export function TechnicalPanel({
  pair,
  candles,
  indicators,
  signal,
  loading,
  error,
  onRefresh,
  onBack,
}: TechnicalPanelProps) {
  const decimals = pair?.decimals ?? signal?.decimals ?? 4;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 rounded-xl border border-[#1b2640] bg-[#090f1f] flex items-center justify-center text-slate-300 hover:text-white shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-white truncate">
              {pair ? `${pair.baseFlag}${pair.quoteFlag} ${pair.displayName}` : 'Technical Analysis'}
            </h2>
            {indicators && (
              <p className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Analysis Complete · {indicators.duration}m · {indicators.provider}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="h-10 px-3 rounded-xl border border-[#1b2640] bg-[#090f1f] hover:bg-[#111a30] text-xs font-medium text-slate-200 flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 text-center space-y-2">
          <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
          <p className="text-sm font-bold text-amber-300">
            {error.includes('OTC LIVE DATA UNAVAILABLE') ? 'OTC LIVE DATA UNAVAILABLE' : 'DATA UNAVAILABLE'}
          </p>
          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">{error}</p>
        </div>
      ) : loading && !indicators ? (
        <div className="h-[320px] rounded-2xl border border-[#1b2640] bg-[#090f1f] animate-pulse" />
      ) : indicators && candles.length > 0 ? (
        <>
          <AnalysisChart candles={candles} indicators={indicators} decimals={decimals} height={290} />

          {/* Exact Indicator Values */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {[
              ['EMA 10', formatPrice(indicators.ema10, decimals), 'text-sky-400'],
              ['EMA 14', formatPrice(indicators.ema14, decimals), 'text-amber-400'],
              ['EMA 50', formatPrice(indicators.ema50, decimals), 'text-indigo-400'],
              ['RSI (14)', indicators.rsi14 !== null ? indicators.rsi14.toFixed(1) : 'N/A', 'text-blue-400'],
              [
                'Stoch %K/%D',
                indicators.stochastic
                  ? `${indicators.stochastic.k.toFixed(0)} / ${indicators.stochastic.d.toFixed(0)}`
                  : 'N/A',
                'text-cyan-400',
              ],
              [
                'MACD Hist',
                indicators.macd ? `${indicators.macd.histogram.toFixed(decimals >= 4 ? 5 : 3)} (${indicators.macd.slope})` : 'N/A',
                'text-slate-100',
              ],
              [
                'Bollinger',
                indicators.bollinger ? `${indicators.bollinger.state} (${(indicators.bollinger.percentB * 100).toFixed(0)}%)` : 'N/A',
                'text-violet-400',
              ],
              ['Support', formatPrice(indicators.supportLevel, decimals), 'text-emerald-400'],
              ['Resistance', formatPrice(indicators.resistanceLevel, decimals), 'text-rose-400'],
              [
                'Confluence',
                `${indicators.confluence.strength} · ${indicators.confluence.alignedCount}/${indicators.confluence.totalFactors}`,
                indicators.confluence.strength === 'STRONG'
                  ? 'text-emerald-400'
                  : indicators.confluence.strength === 'MODERATE'
                    ? 'text-blue-400'
                    : 'text-slate-300',
              ],
            ].map(([label, val, cls]) => (
              <div key={label} className="rounded-2xl border border-[#1b2640] bg-[#090f1f] p-3">
                <p className="text-[10px] text-slate-400">{label}</p>
                <p className={`font-mono text-xs font-bold tabular-nums mt-0.5 truncate ${cls}`}>{val}</p>
              </div>
            ))}
          </div>

          {/* 3 Verification Check Indicators */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'Market Structure',
                status: signal?.checks.marketStructure.status ?? indicators.marketStructure.status,
                detail: signal?.checks.marketStructure.detail ?? indicators.marketStructure.summary,
                ok: signal?.checks.marketStructure.aligned ?? indicators.marketStructure.confirmed,
              },
              {
                title: 'Momentum',
                status: signal?.checks.momentum.status ?? indicators.momentum.status,
                detail: signal?.checks.momentum.detail ?? indicators.momentum.summary,
                ok: signal?.checks.momentum.aligned ?? indicators.momentum.confirmed,
              },
              {
                title: 'Key Levels',
                status: signal?.checks.keyLevels.status ?? indicators.keyLevels.status,
                detail: signal?.checks.keyLevels.detail ?? indicators.keyLevels.summary,
                ok: signal?.checks.keyLevels.aligned ?? indicators.keyLevels.confirmed,
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#1b2640] bg-[#090f1f] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <CheckCircle2
                      className={`w-4 h-4 ${item.ok ? 'text-emerald-400' : 'text-amber-400'}`}
                    />
                    {item.title}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{item.status}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-[#1b2640] bg-[#090f1f] p-10 text-center text-xs text-slate-400">
          Select a live currency pair and click Refresh or generate a signal to inspect charts.
        </div>
      )}
    </div>
  );
}
