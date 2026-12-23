import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { AiModelId } from '../../shared/types';

const STEPS = [
  'ANALYZING MARKET...',
  'CHECKING MOMENTUM...',
  'CHECKING MARKET STRUCTURE...',
  'CHECKING KEY LEVELS...',
  'GENERATING SIGNAL...',
];

export function AnalysisLoadingCard({
  pairName,
  modelId,
  duration,
}: {
  pairName: string;
  modelId: AiModelId;
  duration: number;
}) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const timers = STEPS.slice(1).map((_, idx) =>
      window.setTimeout(() => {
        setActiveStep(idx + 1);
      }, (idx + 1) * 850)
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const modelLabel =
    modelId === 'gemini' ? 'Gemini' : modelId === 'chatgpt' ? 'ChatGPT' : 'Claude';

  return (
    <div className="rounded-3xl border border-blue-500/35 bg-[#090f1f] p-6 sm:p-8 flex flex-col items-center text-center shadow-[0_0_40px_rgba(37,99,235,0.12)]">
      <div className="w-16 h-16 rounded-2xl bg-blue-600/15 border border-blue-500/35 flex items-center justify-center mb-5 animate-scan">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
      </div>

      <h3 className="font-display text-lg font-bold text-white tracking-tight">
        {STEPS[activeStep]}
      </h3>
      <p className="text-xs text-slate-400 mt-1.5 font-mono">
        {pairName} · {duration} min · {modelLabel}
      </p>

      <div className="w-full max-w-xs mt-7 space-y-2.5 text-left">
        {STEPS.map((label, idx) => {
          const isCurrent = idx === activeStep;
          const isPast = idx < activeStep;
          return (
            <div
              key={label}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-[11px] font-mono transition-colors ${
                isCurrent
                  ? 'border-blue-500/50 bg-blue-500/10 text-blue-300'
                  : isPast
                    ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-400'
                    : 'border-[#182238] bg-[#060b16] text-slate-500'
              }`}
            >
              {isPast ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : isCurrent ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <span className="w-3.5 h-3.5 rounded-full border border-slate-700 shrink-0" />
              )}
              <span>{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
