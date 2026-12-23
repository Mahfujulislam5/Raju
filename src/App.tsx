import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  Bell,
  Bot,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Home,
  Minus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  SUPPORTED_TIMEZONES,
  type AiModelId,
  type AiModelStatus,
  type Candle,
  type CurrencyPair,
  type IndicatorSummary,
  type MarketCategory,
  type ProSignalResult,
  type SystemNotification,
  type TradeDuration,
  type UserPreferences,
  type UserProfile,
} from '../shared/types';
import { api, setAuthToken } from './lib/api';
import { formatDateTime, formatPrice } from './lib/format';
import { playSignalSound } from './lib/sound';
import { BrandLogo } from './components/BrandLogo';
import { AnalysisLoadingCard } from './components/AnalysisLoadingCard';
import { SignalResultCard } from './components/SignalResultCard';
import { TechnicalPanel } from './components/TechnicalPanel';
import { AdminSheet } from './components/AdminSheet';

type Screen = 'home' | 'history' | 'analysis' | 'settings' | 'admin' | 'notifications';

const DEFAULT_PREFS: UserPreferences = {
  timezone: 'Asia/Dhaka',
  defaultDuration: 1,
  preferredModel: 'gemini',
  soundEnabled: true,
  darkTheme: true,
  preferredMarket: 'all',
};

function loadLocalPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem('mir_signal_pro_prefs');
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PREFS;
}

function ModelIcon({ id, className = 'w-5 h-5' }: { id: AiModelId; className?: string }) {
  if (id === 'gemini') return <Sparkles className={className} />;
  if (id === 'chatgpt') return <Bot className={className} />;
  return <Brain className={className} />;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [prefs, setPrefs] = useState<UserPreferences>(loadLocalPrefs);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [pairs, setPairs] = useState<CurrencyPair[]>([]);
  const [models, setModels] = useState<AiModelStatus[]>([]);
  const [otcConfigured, setOtcConfigured] = useState(false);

  const [selectedSymbol, setSelectedSymbol] = useState<string>('EURUSD');
  const [selectedModel, setSelectedModel] = useState<AiModelId>(prefs.preferredModel);
  const [duration, setDuration] = useState<TradeDuration>(prefs.defaultDuration);

  const [pairSearch, setPairSearch] = useState('');
  const [marketTab, setMarketTab] = useState<'all' | MarketCategory>(prefs.preferredMarket);
  const [showAllPairs, setShowAllPairs] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [resultSignal, setResultSignal] = useState<ProSignalResult | null>(null);

  const [chartCandles, setChartCandles] = useState<Candle[]>([]);
  const [chartIndicators, setChartIndicators] = useState<IndicatorSummary | null>(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  const [history, setHistory] = useState<ProSignalResult[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<SystemNotification[]>([]);

  // Apply dark/light theme class
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.darkTheme) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('mir_signal_pro_prefs', JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  const loadMeta = useCallback(async () => {
    try {
      const [pairRes, modelRes, histRes, notifRes] = await Promise.all([
        api.getPairs(),
        api.getModels(),
        api.getSignals(),
        api.getNotifications(),
      ]);
      setPairs(pairRes.pairs);
      setOtcConfigured(pairRes.otcFeedConfigured);
      setModels(modelRes.models);
      setHistory(histRes.signals);
      setNotifications(notifRes.notifications);

      // Default to first connected model if preferred isn't connected
      const prefModel = modelRes.models.find((m) => m.id === selectedModel);
      if (prefModel && !prefModel.connected) {
        const firstConnected = modelRes.models.find((m) => m.connected);
        if (firstConnected) setSelectedModel(firstConnected.id);
      }
    } catch {
      // transient network failure
    }
  }, [selectedModel]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const loadAnalysis = useCallback(
    async (symbol = selectedSymbol, dur = duration) => {
      if (!symbol) return;
      setChartLoading(true);
      setChartError(null);
      try {
        const res = await api.getAnalysis(symbol, dur);
        setChartCandles(res.candles);
        setChartIndicators(res.indicators);
      } catch (err: any) {
        setChartCandles([]);
        setChartIndicators(null);
        setChartError(err?.message || 'DATA UNAVAILABLE');
      } finally {
        setChartLoading(false);
      }
    },
    [selectedSymbol, duration]
  );

  useEffect(() => {
    if (screen === 'analysis') {
      loadAnalysis(selectedSymbol, duration);
    }
  }, [screen, selectedSymbol, duration, loadAnalysis]);

  const selectedPair = pairs.find((p) => p.symbol === selectedSymbol) ?? null;
  const selectedModelStatus = models.find((m) => m.id === selectedModel) ?? null;

  const filteredPairs = useMemo(() => {
    const q = pairSearch.trim().toLowerCase();
    return pairs.filter((p) => {
      if (marketTab === 'all' && !otcConfigured && !q && p.isOtc) return false;
      if (marketTab !== 'all' && p.category !== marketTab) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.symbol.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [pairs, marketTab, pairSearch, otcConfigured]);

  const displayedPairs = showAllPairs || pairSearch.trim() ? filteredPairs : filteredPairs.slice(0, 8);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const updatePref = async <K extends keyof UserPreferences>(key: K, val: UserPreferences[K]) => {
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    if (key === 'defaultDuration') setDuration(val as TradeDuration);
    if (key === 'preferredModel') setSelectedModel(val as AiModelId);
    if (key === 'preferredMarket') setMarketTab(val as 'all' | MarketCategory);
    if (user) {
      api.updatePreferences({ [key]: val }).catch(() => {});
    }
  };

  const handleGetSignal = async () => {
    if (!selectedPair) return;
    setGenError(null);
    setResultSignal(null);
    setGenerating(true);

    try {
      const res = await api.generateSignal({
        symbol: selectedPair.symbol,
        model: selectedModel,
        duration,
        timezone: prefs.timezone,
      });
      setResultSignal(res.signal);
      setChartCandles(res.candles);
      setChartIndicators(res.indicators);
      if (prefs.soundEnabled) playSignalSound(res.signal.direction);
      const [histRes, notifRes] = await Promise.all([api.getSignals(), api.getNotifications()]);
      setHistory(histRes.signals);
      setNotifications(notifRes.notifications);
    } catch (err: any) {
      setGenError(err?.message || 'Unable to generate signal right now.');
    } finally {
      setGenerating(false);
    }
  };

  const handleVerifyHistory = async () => {
    setVerifying(true);
    setVerifyMsg(null);
    try {
      const res = await api.verifySignals();
      setHistory(res.signals);
      setVerifyMsg(`Verified ${res.verified} expired live signal(s) against real market candles.`);
    } catch (err: any) {
      setVerifyMsg(err?.message || 'Verification unavailable.');
    } finally {
      setVerifying(false);
    }
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res =
        authMode === 'login'
          ? await api.login({ email: authEmail, password: authPassword })
          : await api.register({ email: authEmail, password: authPassword, displayName: authName });
      setAuthToken(res.token);
      setUser(res.user);
      setPrefs(res.user.preferences);
      setShowAuthModal(false);
      setAuthPassword('');
    } catch (err: any) {
      setAuthError(err?.message || 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOpenNotifications = async () => {
    setScreen('notifications');
    if (unreadCount > 0) {
      await api.markAllNotificationsRead().catch(() => {});
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 dark:bg-[#050811] dark:text-[#e8eef8] flex flex-col">
      {/* Compact Top App Bar */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/90 dark:bg-[#070c18]/90 backdrop-blur-md border-b border-slate-200 dark:border-[#182238] flex items-center justify-between gap-4">
        <button type="button" onClick={() => setScreen('home')} className="text-left">
          <BrandLogo />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenNotifications}
            aria-label="Notifications"
            className="relative w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111a30] transition-colors"
          >
            <Bell className="w-[19px] h-[19px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-[10px] font-mono font-bold text-white flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setScreen('settings')}
            aria-label="Settings"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              screen === 'settings' || screen === 'admin'
                ? 'bg-blue-600/15 text-blue-500 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111a30]'
            }`}
          >
            <Settings className="w-[19px] h-[19px]" />
          </button>
        </div>
      </header>

      {/* Main Content Area (Mobile-first, expands cleanly to 2 columns on desktop) */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-10">
        {screen === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Pair Selection + AI Model + Duration + GET SIGNAL */}
            <div className="lg:col-span-7 space-y-6">
              {/* Market Selection Panel */}
              <section className="rounded-3xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Select Currency Pair
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Live Forex & Crypto feeds · Ready to analyze
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#060b16] border border-slate-200 dark:border-[#182238] self-start">
                    {(['all', 'forex', 'otc', 'crypto'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setMarketTab(t)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold capitalize transition-colors whitespace-nowrap ${
                          marketTab === t
                            ? 'bg-white dark:bg-[#15203a] text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {t === 'otc' ? 'OTC' : t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pairSearch}
                    onChange={(e) => setPairSearch(e.target.value)}
                    placeholder="Search EUR/USD, NZD/JPY OTC, BTC..."
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-[#060b16] border border-slate-200 dark:border-[#182238] text-xs text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Compact Pair Grid */}
                {marketTab === 'otc' && !otcConfigured && (
                  <div className="rounded-xl border border-slate-200 dark:border-[#1f2c47] bg-slate-50 dark:bg-[#060b16] p-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Quotex OTC has no official public API. Standard Forex prices are never faked as OTC.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMarketTab('forex');
                        setSelectedSymbol('EURUSD');
                        setGenError(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                    >
                      Use Live Forex
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {displayedPairs.map((pair) => {
                    const active = selectedSymbol === pair.symbol;
                    return (
                      <button
                        key={pair.symbol}
                        type="button"
                        onClick={() => {
                          setSelectedSymbol(pair.symbol);
                          setGenError(null);
                        }}
                        className={`relative min-h-[76px] p-3 rounded-2xl border text-left transition-all ${
                          active
                            ? 'border-blue-500 bg-blue-600/10 shadow-[0_0_0_1px_rgba(59,130,246,0.3)]'
                            : 'border-slate-200 dark:border-[#182238] bg-slate-50 dark:bg-[#060b16] hover:border-slate-300 dark:hover:border-[#2a3b5e]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <span className="text-base leading-none" aria-hidden="true">
                            {pair.baseFlag}
                            {pair.quoteFlag}
                          </span>
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {pair.displayName}
                        </div>
                        <div className="text-[10px] font-mono mt-0.5 text-slate-500 dark:text-slate-400">
                          {pair.isOtc ? (otcConfigured ? 'OTC Live' : 'OTC Offline') : pair.category === 'crypto' ? 'Crypto' : 'Forex'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {filteredPairs.length > 8 && !pairSearch.trim() && (
                  <button
                    type="button"
                    onClick={() => setShowAllPairs((v) => !v)}
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-[#182238] hover:bg-slate-50 dark:hover:bg-[#0d1629] text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {showAllPairs ? (
                      <>
                        Show Fewer <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        Show More ({filteredPairs.length - 8}) <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}
              </section>

              {/* CHOOSE A MODEL Section */}
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display text-xs font-bold tracking-widest text-slate-500 dark:text-slate-400">
                    CHOOSE A MODEL
                  </h2>
                  <span className="text-[11px] font-mono text-emerald-500 dark:text-emerald-400">
                    {models.some((m) => m.connected) ? 'Built-in AI ready' : 'Checking status'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {models.map((m) => {
                    const active = selectedModel === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedModel(m.id);
                          setGenError(null);
                        }}
                        className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 ${
                          active
                            ? 'border-blue-500 bg-blue-600/12 shadow-[0_0_24px_rgba(37,99,235,0.18)]'
                            : m.connected
                              ? 'border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] hover:border-slate-300 dark:hover:border-[#2a3b5e]'
                              : 'border-slate-200 dark:border-[#141e33] bg-slate-50/70 dark:bg-[#070c18] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-[#111a30] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <ModelIcon id={m.id} className="w-4 h-4" />
                          </div>
                          {active && <Check className="w-4 h-4 text-blue-400 shrink-0" />}
                        </div>

                        <div>
                          <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            {m.name}
                          </div>
                          <div
                            className={`text-[10px] font-mono mt-0.5 truncate ${
                              m.connected ? 'text-emerald-500 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {m.connected
                              ? m.providerName === 'OpenRouter'
                                ? 'OpenRouter'
                                : 'Connected'
                              : m.enabledByAdmin
                                ? 'Offline'
                                : 'Disabled'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedModelStatus && !selectedModelStatus.connected && (
                  <div className="rounded-xl border border-slate-200 dark:border-[#1f2c47] bg-slate-50 dark:bg-[#070c18] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      {selectedModelStatus.name} is offline on this server. Use{' '}
                      <strong className="text-slate-900 dark:text-white">Gemini</strong> for instant live signals.
                    </span>
                    {models.find((m) => m.connected) && (
                      <button
                        type="button"
                        onClick={() => {
                          const live = models.find((m) => m.connected);
                          if (live) {
                            setSelectedModel(live.id);
                            setGenError(null);
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
                      >
                        Use {models.find((m) => m.connected)?.name}
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Duration Selector + GET SIGNAL CTA */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] p-2">
                  <span className="pl-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Duration
                  </span>
                  <div className="flex items-center gap-1">
                    {([1, 5, 15] as TradeDuration[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDuration(d)}
                        className={`h-9 px-4 rounded-xl text-xs font-mono font-bold transition-colors ${
                          duration === d
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {d}m
                      </button>
                    ))}
                  </div>
                </div>

                {genError && (
                  <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="space-y-2 flex-1">
                      <p className="font-bold">
                        {genError.includes('OTC LIVE DATA UNAVAILABLE')
                          ? 'OTC LIVE DATA UNAVAILABLE'
                          : 'Signal Generation Unavailable'}
                      </p>
                      <p className="leading-relaxed opacity-90">{genError}</p>
                      {genError.includes('OTC LIVE DATA UNAVAILABLE') && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setMarketTab('forex');
                              setSelectedSymbol('EURUSD');
                              setGenError(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
                          >
                            Switch to EUR/USD (Live)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMarketTab('crypto');
                              setSelectedSymbol('BTCUSDT');
                              setGenError(null);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-[#090f1f] text-amber-200 text-[11px] font-semibold"
                          >
                            Switch to BTC/USDT (Live)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={generating || !selectedPair}
                  onClick={handleGetSignal}
                  className="w-full h-14 rounded-2xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-55 text-white font-display text-base font-extrabold tracking-wide shadow-[0_0_32px_rgba(37,99,235,0.48)] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-5 h-5" />
                  <span>{generating ? 'ANALYZING...' : 'GET SIGNAL'}</span>
                </button>

                <p className="text-[11px] text-center text-slate-500">
                  Timezone: <span className="font-mono text-slate-400">{prefs.timezone}</span>
                  {selectedModelStatus?.connected && (
                    <>
                      {' · '}
                      <span className="text-emerald-500 dark:text-emerald-400">
                        {selectedModelStatus.name} Ready
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Right Column: Live Loading / Signal Result / Clean Ready State */}
            <div className="lg:col-span-5 lg:sticky lg:top-20">
              {generating && selectedPair ? (
                <AnalysisLoadingCard
                  pairName={selectedPair.displayName}
                  modelId={selectedModel}
                  duration={duration}
                />
              ) : resultSignal ? (
                <SignalResultCard
                  signal={resultSignal}
                  onViewAnalysis={() => {
                    setSelectedSymbol(resultSignal.symbol);
                    setDuration(resultSignal.duration);
                    setScreen('analysis');
                  }}
                  onNewSignal={() => setResultSignal(null)}
                />
              ) : (
                <div className="rounded-3xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] p-6 sm:p-8 text-center space-y-5">
                  <div className="w-16 h-16 rounded-2xl bg-blue-600/10 border border-blue-500/25 flex items-center justify-center mx-auto">
                    <Sparkles className="w-7 h-7 text-blue-400" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Ready to Analyze
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                      Pick a live Forex or Crypto pair and press{' '}
                      <strong className="text-blue-400">GET SIGNAL</strong> to analyze real EMA 10,
                      EMA 14, RSI, MACD, and key levels with live AI.
                    </p>
                  </div>

                  {selectedPair && (
                    <div className="rounded-2xl bg-slate-50 dark:bg-[#060b16] border border-slate-200 dark:border-[#182238] p-4 flex items-center justify-between text-left">
                      <div>
                        <p className="text-[10px] text-slate-500 font-mono">Selected Pair</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                          {selectedPair.baseFlag}
                          {selectedPair.quoteFlag} {selectedPair.displayName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setScreen('analysis')}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1f2c47] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 inline-flex items-center gap-1.5"
                      >
                        <BarChart2 className="w-3.5 h-3.5" /> Chart
                      </button>
                    </div>
                  )}

                  <p className="text-[10px] text-slate-500">
                    Powered by Mahfujul Islam · Analytical signal tool only
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {screen === 'analysis' && (
          <div className="space-y-4">
            {/* Compact pair + duration selector bar */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedSymbol}
                onChange={(e) => setSelectedSymbol(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1b2640] bg-white dark:bg-[#090f1f] text-xs font-semibold text-slate-900 dark:text-white"
              >
                {pairs.map((p) => (
                  <option key={p.symbol} value={p.symbol}>
                    {p.displayName} ({p.isOtc ? 'OTC' : p.category.toUpperCase()})
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#1b2640] bg-white dark:bg-[#090f1f]">
                {([1, 5, 15] as TradeDuration[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDuration(d)}
                    className={`h-8 px-3 rounded-lg text-xs font-mono font-bold ${
                      duration === d
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {d}m
                  </button>
                ))}
              </div>
            </div>

            <TechnicalPanel
              pair={selectedPair}
              candles={chartCandles}
              indicators={chartIndicators}
              signal={resultSignal?.symbol === selectedSymbol ? resultSignal : null}
              loading={chartLoading}
              error={chartError}
              onRefresh={() => loadAnalysis(selectedSymbol, duration)}
              onBack={() => setScreen('home')}
            />
          </div>
        )}

        {screen === 'history' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Signal History
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Outcomes are verified strictly against matching live candles after expiry.
                </p>
              </div>
              <button
                type="button"
                disabled={verifying}
                onClick={handleVerifyHistory}
                className="h-10 px-3.5 rounded-xl border border-blue-500/40 bg-blue-600/15 text-xs font-semibold text-blue-500 dark:text-blue-300 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                Verify Outcomes
              </button>
            </div>

            {verifyMsg && (
              <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/10 text-xs text-blue-300">
                {verifyMsg}
              </div>
            )}

            {history.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] p-12 text-center space-y-2">
                <History className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No signals generated yet
                </p>
                <p className="text-xs text-slate-500">
                  Your generated CALL, PUT, and NO TRADE signals will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {history.map((s) => {
                  const isCall = s.direction === 'CALL';
                  const isPut = s.direction === 'PUT';
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setResultSignal(s);
                        setSelectedSymbol(s.symbol);
                        setDuration(s.duration);
                        setScreen('home');
                      }}
                      className="w-full text-left rounded-2xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] hover:border-blue-500/50 p-4 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-base leading-none">{s.baseFlag}{s.quoteFlag}</span>
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {s.displayName}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">{s.duration}m</span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 mt-1">
                          Entry {s.entryTimeDisplay} ({s.timezone}) · {s.aiModelName} · {formatDateTime(s.createdAt)}
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <div
                          className={`inline-flex items-center gap-1 font-display text-sm font-extrabold ${
                            isCall
                              ? 'text-emerald-500 dark:text-emerald-400'
                              : isPut
                                ? 'text-rose-500 dark:text-rose-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {s.direction}
                          {isCall && <ArrowUpRight className="w-4 h-4" />}
                          {isPut && <ArrowDownRight className="w-4 h-4" />}
                          {!isCall && !isPut && <Minus className="w-4 h-4" />}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {s.outcome === 'PENDING' ? 'Pending' : s.outcome}
                          {s.verifiedClosePrice !== null && ` · ${formatPrice(s.verifiedClosePrice, s.decimals)}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {screen === 'notifications' && (
          <div className="max-w-2xl mx-auto space-y-4">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Notifications
            </h1>
            <div className="rounded-3xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] divide-y divide-slate-100 dark:divide-[#141e33]">
              {notifications.length === 0 ? (
                <p className="p-10 text-center text-xs text-slate-500">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span
                        className={
                          n.type === 'signal'
                            ? 'text-emerald-400'
                            : n.type === 'warning'
                              ? 'text-amber-400'
                              : 'text-blue-400'
                        }
                      >
                        {n.type.toUpperCase()}
                      </span>
                      <span className="text-slate-500">{formatDateTime(n.createdAt)}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {screen === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Settings</h1>

            <div className="rounded-3xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Timezone
                </label>
                <select
                  value={prefs.timezone}
                  onChange={(e) => updatePref('timezone', e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#060b16] border border-slate-200 dark:border-[#182238] text-sm font-mono text-slate-900 dark:text-white"
                >
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Default Duration
                  </label>
                  <select
                    value={prefs.defaultDuration}
                    onChange={(e) => updatePref('defaultDuration', Number(e.target.value) as TradeDuration)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#060b16] border border-slate-200 dark:border-[#182238] text-sm font-mono text-slate-900 dark:text-white"
                  >
                    <option value={1}>1 Minute</option>
                    <option value={5}>5 Minutes</option>
                    <option value={15}>15 Minutes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Preferred AI Model
                  </label>
                  <select
                    value={prefs.preferredModel}
                    onChange={(e) => updatePref('preferredModel', e.target.value as AiModelId)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#060b16] border border-slate-200 dark:border-[#182238] text-sm text-slate-900 dark:text-white"
                  >
                    <option value="gemini">Gemini (Built-in)</option>
                    <option value="chatgpt">
                      ChatGPT{models.find((m) => m.id === 'chatgpt')?.connected ? '' : ' (Offline)'}
                    </option>
                    <option value="claude">
                      Claude{models.find((m) => m.id === 'claude')?.connected ? '' : ' (Offline)'}
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Preferred Market Filter
                </label>
                <select
                  value={prefs.preferredMarket}
                  onChange={(e) => updatePref('preferredMarket', e.target.value as 'all' | MarketCategory)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#060b16] border border-slate-200 dark:border-[#182238] text-sm text-slate-900 dark:text-white"
                >
                  <option value="all">All Markets</option>
                  <option value="forex">Forex</option>
                  <option value="otc">OTC</option>
                  <option value="crypto">Crypto</option>
                </select>
              </div>

              <div className="pt-2 space-y-2 border-t border-slate-200 dark:border-[#182238]">
                <button
                  type="button"
                  onClick={() => updatePref('soundEnabled', !prefs.soundEnabled)}
                  className="w-full h-12 px-3 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-[#0d1629] transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    {prefs.soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-blue-400" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-500" />
                    )}
                    Sound Notifications
                  </span>
                  <span className={`font-mono text-xs ${prefs.soundEnabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {prefs.soundEnabled ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updatePref('darkTheme', !prefs.darkTheme)}
                  className="w-full h-12 px-3 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-[#0d1629] transition-colors"
                >
                  <span className="text-sm font-medium">Dark Theme</span>
                  <span className="font-mono text-xs text-blue-400">
                    {prefs.darkTheme ? 'Dark' : 'Light'}
                  </span>
                </button>
              </div>
            </div>

            {/* Account & Admin Panel Access */}
            <div className="rounded-3xl border border-slate-200 dark:border-[#182238] bg-white dark:bg-[#090f1f] p-5 space-y-3">
              {user ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{user.displayName}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {user.email} · {user.role.toUpperCase()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthToken(null);
                        setUser(null);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-rose-500/40 text-xs font-semibold text-rose-400"
                    >
                      Sign Out
                    </button>
                  </div>

                  {user.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setScreen('admin')}
                      className="w-full h-12 rounded-2xl bg-blue-600/15 border border-blue-500/40 text-blue-400 text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <Shield className="w-4 h-4" />
                      Open Admin Panel
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <Shield className="w-4 h-4" />
                  Sign In / Admin Access
                </button>
              )}
            </div>

            <p className="text-center text-[11px] text-slate-500">
              MIR AI SIGNAL PRO · Powered by Mahfujul Islam
            </p>
          </div>
        )}

        {screen === 'admin' && (
          <div className="max-w-3xl mx-auto">
            <AdminSheet onBack={() => setScreen('settings')} onConfigUpdated={loadMeta} />
          </div>
        )}
      </main>

      {/* Mobile-First Bottom Tab Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:static lg:hidden bg-white/95 dark:bg-[#070c18]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#182238] pb-safe">
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          {(
            [
              ['home', 'Home', Home],
              ['history', 'History', History],
              ['analysis', 'Analysis', BarChart2],
              ['settings', 'Settings', Settings],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = screen === id || (id === 'settings' && screen === 'admin');
            return (
              <button
                key={id}
                type="button"
                onClick={() => setScreen(id)}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors ${
                  active ? 'text-blue-500 dark:text-blue-400' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Compact Desktop Bottom Nav Helper */}
      <footer className="hidden lg:flex items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-[#141e33] text-xs text-slate-500">
        <div className="flex items-center gap-6">
          <button type="button" onClick={() => setScreen('home')} className={screen === 'home' ? 'text-blue-400 font-semibold' : 'hover:text-slate-300'}>
            Signal Generator
          </button>
          <button type="button" onClick={() => setScreen('analysis')} className={screen === 'analysis' ? 'text-blue-400 font-semibold' : 'hover:text-slate-300'}>
            Technical Analysis
          </button>
          <button type="button" onClick={() => setScreen('history')} className={screen === 'history' ? 'text-blue-400 font-semibold' : 'hover:text-slate-300'}>
            Signal History
          </button>
          <button type="button" onClick={() => setScreen('settings')} className={screen === 'settings' ? 'text-blue-400 font-semibold' : 'hover:text-slate-300'}>
            Settings
          </button>
        </div>
        <span>MIR AI SIGNAL PRO · Powered by Mahfujul Islam</span>
      </footer>

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[#1b2640] bg-[#090f1f] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                {authMode === 'login' ? 'Sign In' : 'Create Account'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {authError && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === 'register' && (
                <input
                  required
                  placeholder="Full Name"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#060b16] border border-[#182238] text-sm text-white"
                />
              )}
              <input
                type="email"
                required
                placeholder="Email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#060b16] border border-[#182238] text-sm text-white"
              />
              <input
                type="password"
                required
                minLength={authMode === 'register' ? 8 : 1}
                placeholder="Password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#060b16] border border-[#182238] text-sm text-white"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white"
              >
                {authBusy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setAuthMode((m) => (m === 'login' ? 'register' : 'login'));
                setAuthError(null);
              }}
              className="w-full text-xs text-slate-400 hover:text-white"
            >
              {authMode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign In'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
