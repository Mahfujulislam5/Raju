import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, RefreshCw, ShieldCheck, ShieldAlert } from 'lucide-react';
import { api, type AdminOverview } from '../lib/api';
import type { AiModelId, MarketCategory } from '../../shared/types';
import { formatDateTime } from '../lib/format';

export function AdminSheet({
  onBack,
  onConfigUpdated,
}: {
  onBack: () => void;
  onConfigUpdated: () => void;
}) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<'models' | 'pairs' | 'errors' | 'users'>('models');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [newPair, setNewPair] = useState({
    symbol: '',
    displayName: '',
    baseCode: '',
    quoteCode: '',
    baseFlag: '🇪🇺',
    quoteFlag: '🇺🇸',
    category: 'forex' as MarketCategory,
    providerSymbol: '',
    decimals: 5,
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.adminOverview());
    } catch (err: any) {
      setError(err?.message || 'Admin access required.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleModel = async (id: AiModelId, enabled: boolean) => {
    setMsg(null);
    try {
      await api.adminToggleModel(id, enabled);
      setMsg(`${id.toUpperCase()} ${enabled ? 'enabled' : 'disabled'}.`);
      onConfigUpdated();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to update model.');
    }
  };

  const togglePair = async (symbol: string, enabled: boolean) => {
    setMsg(null);
    try {
      await api.adminTogglePair(symbol, enabled);
      setMsg(`${symbol} ${enabled ? 'enabled' : 'disabled'}.`);
      onConfigUpdated();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to update pair.');
    }
  };

  const addPair = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    try {
      await api.adminAddPair({
        ...newPair,
        symbol: newPair.symbol.toUpperCase(),
        baseCode: newPair.baseCode.toUpperCase(),
        quoteCode: newPair.quoteCode.toUpperCase(),
      });
      setNewPair({
        symbol: '',
        displayName: '',
        baseCode: '',
        quoteCode: '',
        baseFlag: '🇪🇺',
        quoteFlag: '🇺🇸',
        category: 'forex',
        providerSymbol: '',
        decimals: 5,
      });
      setMsg('Currency pair added.');
      onConfigUpdated();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to add pair.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-xl border border-[#1b2640] bg-[#090f1f] flex items-center justify-center text-slate-300 hover:text-white"
            aria-label="Back to Settings"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="font-display text-lg font-bold text-white">Admin Panel</h2>
            <p className="text-[11px] text-slate-400">API credentials stay server-side only</p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="h-10 px-3 rounded-xl border border-[#1b2640] bg-[#090f1f] text-xs text-slate-200 flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs">
          {error}
        </div>
      )}
      {msg && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs">
          {msg}
        </div>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['models', 'AI Models & Keys'],
            ['pairs', 'Currency Pairs'],
            ['errors', 'API Errors'],
            ['users', 'Users'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === id
                ? 'bg-blue-600 text-white'
                : 'bg-[#090f1f] border border-[#1b2640] text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {data && tab === 'models' && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            {data.models.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-[#1b2640] bg-[#090f1f] p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {m.name} <span className="text-[11px] font-mono text-slate-400">· {m.providerName}</span>
                  </p>
                  <p
                    className={`text-xs mt-0.5 font-mono ${
                      m.connected ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {m.statusMessage}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleModel(m.id, !m.enabledByAdmin)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    m.enabledByAdmin
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-[#1b2640] bg-[#060b16] text-slate-400'
                  }`}
                >
                  {m.enabledByAdmin ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#1b2640] bg-[#090f1f] p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-white">Server Environment Keys (Read-Only)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {Object.entries(data.envStatus).map(([k, set]) => (
                <div
                  key={k}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#060b16] border border-[#182238]"
                >
                  <span className="font-mono text-[11px] text-slate-300">{k}</span>
                  {set ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
                      <ShieldCheck className="w-3.5 h-3.5" /> Configured
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500 font-mono text-[11px]">
                      <ShieldAlert className="w-3.5 h-3.5" /> Not set
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {data && tab === 'pairs' && (
        <div className="space-y-4">
          <form onSubmit={addPair} className="rounded-2xl border border-[#1b2640] bg-[#090f1f] p-4 space-y-3">
            <p className="text-xs font-semibold text-white">Add Currency Pair</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input
                required
                placeholder="Symbol (e.g. EURGBP)"
                value={newPair.symbol}
                onChange={(e) => setNewPair({ ...newPair, symbol: e.target.value })}
                className="h-10 px-3 rounded-xl bg-[#060b16] border border-[#182238] text-xs font-mono text-white"
              />
              <input
                required
                placeholder="Label (EUR/GBP)"
                value={newPair.displayName}
                onChange={(e) => setNewPair({ ...newPair, displayName: e.target.value })}
                className="h-10 px-3 rounded-xl bg-[#060b16] border border-[#182238] text-xs text-white"
              />
              <input
                required
                placeholder="Provider Sym (EURGBP=X)"
                value={newPair.providerSymbol}
                onChange={(e) => setNewPair({ ...newPair, providerSymbol: e.target.value })}
                className="h-10 px-3 rounded-xl bg-[#060b16] border border-[#182238] text-xs font-mono text-white"
              />
              <input
                required
                placeholder="Base (EUR)"
                value={newPair.baseCode}
                onChange={(e) => setNewPair({ ...newPair, baseCode: e.target.value })}
                className="h-10 px-3 rounded-xl bg-[#060b16] border border-[#182238] text-xs font-mono text-white"
              />
              <input
                required
                placeholder="Quote (GBP)"
                value={newPair.quoteCode}
                onChange={(e) => setNewPair({ ...newPair, quoteCode: e.target.value })}
                className="h-10 px-3 rounded-xl bg-[#060b16] border border-[#182238] text-xs font-mono text-white"
              />
              <select
                value={newPair.category}
                onChange={(e) => setNewPair({ ...newPair, category: e.target.value as MarketCategory })}
                className="h-10 px-3 rounded-xl bg-[#060b16] border border-[#182238] text-xs text-white"
              >
                <option value="forex">Forex</option>
                <option value="otc">OTC</option>
                <option value="crypto">Crypto</option>
              </select>
            </div>
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add Pair
            </button>
          </form>

          <div className="space-y-2">
            {data.pairs.map((p) => (
              <div
                key={p.symbol}
                className="rounded-2xl border border-[#1b2640] bg-[#090f1f] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-bold text-white">
                    {p.baseFlag}
                    {p.quoteFlag} {p.displayName}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400">
                    {p.category.toUpperCase()} · {p.provider}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => togglePair(p.symbol, !p.enabled)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    p.enabled
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-[#1b2640] bg-[#060b16] text-slate-400'
                  }`}
                >
                  {p.enabled ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {data && tab === 'errors' && (
        <div className="rounded-2xl border border-[#1b2640] bg-[#090f1f] divide-y divide-[#141e33]">
          {data.apiErrors.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-400">No API errors recorded.</p>
          ) : (
            data.apiErrors.map((e) => (
              <div key={e.id} className="p-4 space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-rose-400 font-semibold">{e.source}</span>
                  <span className="text-slate-500">{formatDateTime(e.timestamp)}</span>
                </div>
                <p className="text-xs text-slate-300">{e.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {data && tab === 'users' && (
        <div className="rounded-2xl border border-[#1b2640] bg-[#090f1f] divide-y divide-[#141e33]">
          {data.users.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-400">No registered users yet.</p>
          ) : (
            data.users.map((u) => (
              <div key={u.uid} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white">{u.displayName}</p>
                  <p className="text-[11px] font-mono text-slate-400">
                    {u.email} · {u.role.toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await api.adminUpdateUser(u.uid, { role: u.role === 'admin' ? 'user' : 'admin' });
                    await load();
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[#1b2640] text-xs text-slate-200 hover:border-slate-500"
                >
                  Make {u.role === 'admin' ? 'User' : 'Admin'}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
