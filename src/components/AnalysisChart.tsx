import { useEffect, useRef } from 'react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Bar, BarChart, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Candle, IndicatorSummary } from '../../shared/types';

interface AnalysisChartProps {
  candles: Candle[];
  indicators: IndicatorSummary;
  decimals: number;
  height?: number;
}

export function AnalysisChart({ candles, indicators, decimals, height = 300 }: AnalysisChartProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || candles.length === 0) return;

    const chart = createChart(el, {
      width: el.clientWidth || 360,
      height,
      layout: {
        background: { type: ColorType.Solid, color: '#080e1c' },
        textColor: '#8ea0bc',
        fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
        fontSize: 10,
      },
      grid: {
        vertLines: { color: '#111a2e' },
        horzLines: { color: '#111a2e' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#1b2640' },
      timeScale: { borderColor: '#1b2640', timeVisible: true, secondsVisible: false },
    });
    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#f43f5e',
      borderVisible: false,
      wickUpColor: '#34d399',
      wickDownColor: '#fb7185',
      priceFormat: {
        type: 'price',
        precision: Math.min(Math.max(decimals, 2), 6),
        minMove: 1 / Math.pow(10, Math.min(Math.max(decimals, 2), 6)),
      },
    });
    candleSeries.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    if (indicators.series.ema10.length > 0) {
      const ema10Series = chart.addSeries(LineSeries, {
        color: '#38bdf8',
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      ema10Series.setData(
        indicators.series.ema10.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
    }

    if (indicators.series.ema14.length > 0) {
      const ema14Series = chart.addSeries(LineSeries, {
        color: '#f59e0b',
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      ema14Series.setData(
        indicators.series.ema14.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
    }

    if (indicators.supportLevel !== null) {
      candleSeries.createPriceLine({
        price: indicators.supportLevel,
        color: '#10b981',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'Support',
      });
    }

    if (indicators.resistanceLevel !== null) {
      candleSeries.createPriceLine({
        price: indicators.resistanceLevel,
        color: '#f43f5e',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'Resist',
      });
    }

    chart.timeScale().fitContent();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) chart.applyOptions({ width: entry.contentRect.width });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [candles, indicators, decimals, height]);

  const rsiData = indicators.series.rsi14.slice(-45).map((p) => ({
    t: new Date(p.time * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
    rsi: Number(p.value.toFixed(1)),
  }));

  const macdData = indicators.series.macd.slice(-45).map((p) => ({
    t: new Date(p.time * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
    hist: Number(p.histogram.toFixed(decimals >= 4 ? 5 : 3)),
  }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex items-center gap-3">
          <span className="text-sky-400">— EMA 10</span>
          <span className="text-amber-400">— EMA 14</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-emerald-400">-- Support</span>
          <span className="text-rose-400">-- Resistance</span>
        </div>
      </div>

      <div ref={ref} className="w-full rounded-2xl overflow-hidden border border-[#1b2640]" style={{ height }} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#1b2640] bg-[#080e1c] p-3.5">
          <div className="flex items-center justify-between text-[11px] mb-2">
            <span className="text-slate-400 font-medium">RSI (14)</span>
            <span className="font-mono font-semibold text-blue-400 tabular-nums">
              {indicators.rsi14 !== null ? indicators.rsi14.toFixed(1) : 'N/A'}
            </span>
          </div>
          <div className="h-24 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rsiData}>
                <XAxis dataKey="t" hide />
                <YAxis domain={[0, 100]} hide />
                <Tooltip contentStyle={{ backgroundColor: '#0a1224', borderColor: '#1b2640', fontSize: 11 }} />
                <ReferenceLine y={70} stroke="#f43f5e" strokeDasharray="3 3" />
                <ReferenceLine y={30} stroke="#10b981" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="rsi" stroke="#3b82f6" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#1b2640] bg-[#080e1c] p-3.5">
          <div className="flex items-center justify-between text-[11px] mb-2">
            <span className="text-slate-400 font-medium">MACD Histogram</span>
            <span className="font-mono font-semibold text-slate-200 tabular-nums">
              {indicators.macd ? indicators.macd.histogram.toFixed(decimals >= 4 ? 5 : 3) : 'N/A'}
            </span>
          </div>
          <div className="h-24 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={macdData}>
                <XAxis dataKey="t" hide />
                <YAxis hide />
                <Tooltip contentStyle={{ backgroundColor: '#0a1224', borderColor: '#1b2640', fontSize: 11 }} />
                <ReferenceLine y={0} stroke="#475569" />
                <Bar dataKey="hist" radius={[2, 2, 0, 0]}>
                  {macdData.map((d, i) => (
                    <Cell key={i} fill={d.hist >= 0 ? '#10b981' : '#f43f5e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
