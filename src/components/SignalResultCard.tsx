import { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  Clock,
  ExternalLink,
  Globe,
  Minus,
  ShieldAlert,
} from 'lucide-react';
import type { ProSignalResult } from '../../shared/types';
import { formatPrice, formatTime } from '../lib/format';

interface SignalResultCardProps {
  signal: ProSignalResult;
  onViewAnalysis: () => void;
  onNewSignal: () => void;
}

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function SignalResultCard({ signal, onViewAnalysis, onNewSignal }: SignalResultCardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const entryMs = new Date(signal.entryTimeUtc).getTime();
  const expiryMs = entryMs + signal.duration * 60_000;
  const secsToEntry = Math.ceil((entryMs - nowMs) / 1000);
  const secsToExpiry = Math.ceil((expiryMs - nowMs) / 1000);

  const timingLabel =
    secsToEntry > 0
      ? `Entry in ${formatCountdown(secsToEntry)}`
      : secsToExpiry > 0
        ? `Active · ${formatCountdown(secsToExpiry)} left`
        : 'Expiry Passed';

  const timingClass =
    secsToEntry > 0
      ? 'text-blue-400 border-blue-500/35 bg-blue-500/10'
      : secsToExpiry > 0
        ? 'text-emerald-400 border-emerald-500/35 bg-emerald-500/10'
        : 'text-slate-400 border-slate-600/40 bg-slate-800/50';

  const isCall = signal.direction === 'CALL';
  const isPut = signal.direction === 'PUT';

  const cardAccent = isCall
    ? 'border-emerald-500/45 shadow-[0_0_40px_rgba(16,185,129,0.14)]'
    : isPut
      ? 'border-rose-500/45 shadow-[0_0_40px_rgba(244,63,94,0.14)]'
      : 'border-slate-600/50';

  const dirBanner = isCall
    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-400'
    : isPut
      ? 'bg-rose-500/15 border-rose-400/40 text-rose-400'
      : 'bg-slate-800/70 border-slate-600/50 text-slate-300';

  return (
    <div className={`rounded-3xl border bg-[#090f1f] p-5 sm:p-6 space-y-5 ${cardAccent}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono text-blue-400 tracking-wide">Signal Ready</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-lg leading-none" aria-hidden="true">
              {signal.baseFlag}
              {signal.quoteFlag}
            </span>
            <h2 className="font-display text-lg font-bold text-white">{signal.displayName}</h2>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full border font-mono text-[10px] font-bold tabular-nums ${timingClass}`}>
          {timingLabel}
        </span>
      </div>

      {/* Main Direction Banner */}
      <div className={`rounded-2xl border py-6 px-4 flex flex-col items-center justify-center ${dirBanner}`}>
        <div className="flex items-center gap-2 font-display text-4xl font-extrabold tracking-tight">
          <span>{signal.direction}</span>
          {isCall && <ArrowUpRight className="w-9 h-9" strokeWidth={2.8} />}
          {isPut && <ArrowDownRight className="w-9 h-9" strokeWidth={2.8} />}
          {!isCall && !isPut && <Minus className="w-8 h-8" />}
        </div>
        <p className="text-xs font-mono text-slate-300 mt-1.5 tabular-nums">
          Spot Price: {formatPrice(signal.currentPrice, signal.decimals)}
        </p>
        {signal.confluence && (
          <div className="mt-2.5 flex items-center gap-2 text-[11px] font-mono font-bold">
            <span
              className={`px-2.5 py-0.5 rounded-full border ${
                signal.confluence.strength === 'STRONG'
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                  : signal.confluence.strength === 'MODERATE'
                    ? 'border-blue-400/50 bg-blue-500/20 text-blue-300'
                    : 'border-slate-500/50 bg-slate-700/40 text-slate-300'
              }`}
            >
              {signal.confluence.strength} · {signal.confluence.alignedCount}/{signal.confluence.totalFactors} Aligned
            </span>
          </div>
        )}
      </div>

      {/* Entry Time, Timezone & Duration */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-[#060b16] border border-[#182238] p-3 text-center">
          <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400 mb-1">
            <Clock className="w-3 h-3" /> Entry Time
          </div>
          <p className="font-mono text-sm font-bold text-white tabular-nums">
            {signal.entryTimeDisplay}
          </p>
        </div>

        <div className="rounded-2xl bg-[#060b16] border border-[#182238] p-3 text-center">
          <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400 mb-1">
            <Globe className="w-3 h-3" /> Timezone
          </div>
          <p className="font-mono text-[11px] font-semibold text-slate-200 truncate">
            {signal.timezone}
          </p>
        </div>

        <div className="rounded-2xl bg-[#060b16] border border-[#182238] p-3 text-center">
          <div className="text-[10px] text-slate-400 mb-1">Duration</div>
          <p className="font-mono text-sm font-bold text-blue-400 tabular-nums">
            {signal.duration} min
          </p>
        </div>
      </div>

      {/* 7-Factor Confluence Breakdown */}
      {signal.confluence && (
        <div className="rounded-2xl bg-[#060b16] border border-[#182238] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-slate-400 tracking-wide">7-FACTOR ANALYSIS</span>
            <span className="text-slate-300">
              <span className="text-emerald-400">{signal.confluence.bullishCount} CALL</span>
              {' · '}
              <span className="text-rose-400">{signal.confluence.bearishCount} PUT</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {signal.confluence.factors.map((f) => (
              <div
                key={f.key}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0b1222] border border-[#152038] text-[10px]"
              >
                <span className="text-slate-400 truncate">{f.label}</span>
                <span
                  className={`font-mono font-bold truncate ${
                    f.bias === 'Bullish'
                      ? 'text-emerald-400'
                      : f.bias === 'Bearish'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }`}
                >
                  {f.bias === 'Bullish' ? '↗' : f.bias === 'Bearish' ? '↘' : '•'} {f.value}
                </span>
              </div>
            ))}
          </div>
          {signal.confluence.exhaustionNote && (
            <p className="text-[10px] text-amber-300/90 leading-relaxed">
              {signal.confluence.exhaustionNote}
            </p>
          )}
        </div>
      )}

      {/* Rationale */}
      <div className="rounded-2xl bg-[#060b16] border border-[#182238] p-4 space-y-2">
        <p className="text-xs text-slate-200 leading-relaxed">{signal.rationale}</p>
        {signal.conflictingFactors.length > 0 && (
          <p className="text-[11px] text-amber-300/90 leading-relaxed">
            Conflicts noted: {signal.conflictingFactors.join(' · ')}
          </p>
        )}
      </div>

      {/* Metadata Line */}
      <dl className="grid grid-cols-2 gap-y-2 text-[11px] pt-1 border-t border-[#182238]">
        <dt className="text-slate-400">Signal ID</dt>
        <dd className="text-right font-mono text-slate-300">{signal.id}</dd>
        <dt className="text-slate-400">AI Model</dt>
        <dd className="text-right font-mono text-slate-200">{signal.aiModelName}</dd>
        <dt className="text-slate-400">Data Source</dt>
        <dd className="text-right font-mono text-slate-200">{signal.dataSource}</dd>
        <dt className="text-slate-400">Completed</dt>
        <dd className="text-right font-mono text-slate-200 tabular-nums">
          {formatTime(signal.completedAtUtc)}
        </dd>
        <dt className="text-slate-400">Data Freshness</dt>
        <dd className={`text-right font-mono tabular-nums ${signal.isFresh ? 'text-emerald-400' : 'text-amber-400'}`}>
          {signal.isFresh ? `Fresh (${signal.freshnessSeconds}s)` : `Stale (${signal.freshnessSeconds}s)`}
        </dd>
      </dl>

      {/* Actions */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onViewAnalysis}
            className="h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <BarChart2 className="w-4 h-4" />
            View Technical Analysis
          </button>
          <button
            type="button"
            onClick={onNewSignal}
            className="h-12 rounded-2xl border border-[#1f2c47] bg-[#0b1326] hover:bg-[#111c36] text-slate-200 text-xs font-semibold transition-colors"
          >
            Generate Another
          </button>
        </div>

        <a
          href="https://market-qx.info/en"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full h-10 rounded-xl border border-[#1f2c47] bg-[#060b16] hover:border-blue-500/50 text-slate-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open Quotex (market-qx.info)
        </a>
      </div>

      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>{signal.confidenceNote}</span>
      </p>
    </div>
  );
}
