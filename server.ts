import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import type {
  AiModelId,
  CurrencyPair,
  ProSignalResult,
  TradeDuration,
} from './shared/types';
import { getMarketCandles, isOtcFeedConfigured } from './server/marketData';
import { analyzeIndicators, calculateEntryBoundary } from './server/indicators';
import { getAiModelStatuses, runAiSignalAnalysis } from './server/aiProviders';
import { loadStore, logApiError, sanitizeUser, saveStore, type StoredUser } from './server/store';
import {
  attachOptionalUser,
  hashPassword,
  requireAdmin,
  requireAuth,
  signToken,
  verifyPassword,
  type AuthedRequest,
} from './server/auth';

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = 'mahfujul848@gmail.com';

const ModelSchema = z.enum(['gemini', 'chatgpt', 'claude']);
const DurationSchema = z.union([z.literal(1), z.literal(5), z.literal(15)]);

function pushNotification(title: string, message: string, type: 'signal' | 'warning' | 'system') {
  const store = loadStore();
  store.notifications.unshift({
    id: `ntf_${crypto.randomBytes(5).toString('hex')}`,
    title: title.slice(0, 120),
    message: message.slice(0, 360),
    type,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (store.notifications.length > 100) store.notifications = store.notifications.slice(0, 100);
  saveStore(store);
}

// ============================================================
// Public Meta, Pairs & Model Statuses
// ============================================================
app.get('/api/health', (_req, res) => {
  const store = loadStore();
  res.json({
    ok: true,
    brand: 'MIR AI SIGNAL PRO',
    owner: 'Mahfujul Islam',
    otcFeedConfigured: isOtcFeedConfigured(),
    models: getAiModelStatuses(store.enabledModels),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/pairs', (req, res) => {
  const includeDisabled = req.query.all === 'true';
  const store = loadStore();
  const pairs = includeDisabled ? store.pairs : store.pairs.filter((p) => p.enabled);
  res.json({ pairs, otcFeedConfigured: isOtcFeedConfigured() });
});

app.get('/api/models', (_req, res) => {
  const store = loadStore();
  res.json({ models: getAiModelStatuses(store.enabledModels) });
});

// ============================================================
// Auth & Preferences
// ============================================================
app.post('/api/auth/register', (req, res) => {
  const schema = z.object({
    email: z.string().email().max(180),
    password: z.string().min(8).max(128),
    displayName: z.string().trim().min(2).max(80),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Provide a valid name, email, and 8+ character password.' });
  }
  const store = loadStore();
  const email = parsed.data.email.trim().toLowerCase();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    return res.status(409).json({ error: 'Account already exists with this email.' });
  }
  const now = new Date().toISOString();
  const role: 'user' | 'admin' = store.users.length === 0 || email === ADMIN_EMAIL ? 'admin' : 'user';
  const user: StoredUser = {
    uid: `usr_${crypto.randomBytes(6).toString('hex')}`,
    email,
    displayName: parsed.data.displayName,
    passwordHash: hashPassword(parsed.data.password),
    role,
    preferences: {
      timezone: 'Asia/Dhaka',
      defaultDuration: 1,
      preferredModel: 'gemini',
      soundEnabled: true,
      darkTheme: true,
      preferredMarket: 'all',
    },
    createdAt: now,
    updatedAt: now,
  };
  store.users.push(user);
  saveStore(store);
  return res.status(201).json({ token: signToken(user), user: sanitizeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const schema = z.object({
    email: z.string().email().max(180),
    password: z.string().min(1).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid email and password required.' });
  const store = loadStore();
  const email = parsed.data.email.trim().toLowerCase();
  const user = store.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (user.suspended) return res.status(403).json({ error: 'Account suspended by administrator.' });
  return res.json({ token: signToken(user), user: sanitizeUser(user) });
});

app.patch('/api/user/preferences', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    timezone: z.string().min(2).max(64).optional(),
    defaultDuration: DurationSchema.optional(),
    preferredModel: ModelSchema.optional(),
    soundEnabled: z.boolean().optional(),
    darkTheme: z.boolean().optional(),
    preferredMarket: z.enum(['all', 'forex', 'otc', 'crypto']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid preferences.' });
  const store = loadStore();
  const u = store.users.find((x) => x.uid === req.user!.uid);
  if (!u) return res.status(404).json({ error: 'User not found.' });
  u.preferences = { ...u.preferences, ...parsed.data };
  u.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ user: sanitizeUser(u) });
});

// ============================================================
// Market Candles & Technical Analysis Preview
// ============================================================
app.get('/api/market/analysis', async (req, res) => {
  const symbol = String(req.query.symbol || '').trim().toUpperCase();
  const rawDur = Number(req.query.duration || 1);
  const durParsed = DurationSchema.safeParse(rawDur);
  if (!symbol || !durParsed.success) {
    return res.status(400).json({ error: 'Valid symbol and duration (1, 5, or 15) required.' });
  }
  const store = loadStore();
  const pair = store.pairs.find((p) => p.symbol === symbol && p.enabled);
  if (!pair) return res.status(404).json({ error: `Pair ${symbol} is unavailable or disabled.` });

  try {
    const { candles, provider, fetchedAt } = await getMarketCandles(pair, durParsed.data);
    const indicators = analyzeIndicators(candles, pair, durParsed.data, provider, fetchedAt);
    return res.json({ pair, candles, indicators, provider, fetchedAt });
  } catch (err: any) {
    const msg = err?.message || 'Market data unavailable.';
    logApiError(pair.isOtc ? 'OTC Feed' : pair.provider, msg);
    return res.status(502).json({
      error: msg,
      otcUnavailable: pair.isOtc,
    });
  }
});

// ============================================================
// Core Action: GET SIGNAL (Real Data -> Indicators -> Selected AI Model)
// ============================================================
app.post('/api/signal/generate', attachOptionalUser, async (req: AuthedRequest, res) => {
  const schema = z.object({
    symbol: z.string().trim().min(2).max(32),
    model: ModelSchema,
    duration: DurationSchema,
    timezone: z.string().min(2).max(64).default('Asia/Dhaka'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Select a valid currency pair, AI model, and duration.' });
  }

  const store = loadStore();
  const pair = store.pairs.find((p) => p.symbol === parsed.data.symbol.toUpperCase() && p.enabled);
  if (!pair) {
    return res.status(404).json({ error: 'Selected currency pair is not enabled.' });
  }

  // Verify selected AI model is actually connected before fetching
  const models = getAiModelStatuses(store.enabledModels);
  const selectedModel = models.find((m) => m.id === parsed.data.model);
  if (!selectedModel || !selectedModel.connected) {
    return res.status(503).json({
      error: `${selectedModel?.name ?? parsed.data.model} is not connected. ${selectedModel?.statusMessage ?? ''}`.trim(),
      modelDisconnected: true,
    });
  }

  // Step 1 & 2: Retrieve real market candles (strict OTC check!)
  let marketResult;
  try {
    marketResult = await getMarketCandles(pair, parsed.data.duration, true);
  } catch (err: any) {
    const msg = err?.message || 'Live market data unavailable.';
    logApiError(pair.isOtc ? 'OTC Feed' : pair.provider, msg);
    return res.status(502).json({
      error: msg,
      otcUnavailable: pair.isOtc,
    });
  }

  // Step 3: Compute deterministic indicators
  const indicators = analyzeIndicators(
    marketResult.candles,
    pair,
    parsed.data.duration as TradeDuration,
    marketResult.provider,
    marketResult.fetchedAt
  );

  // Guard against insufficient candles
  if (indicators.candleCount < 25) {
    return res.status(422).json({
      error: `Insufficient historical candles (${indicators.candleCount}) for ${pair.displayName}.`,
    });
  }

  // Step 4: Send structured indicators to the selected AI model
  let aiDecision;
  try {
    aiDecision = await runAiSignalAnalysis(
      parsed.data.model as AiModelId,
      indicators,
      pair.displayName,
      store.enabledModels
    );
  } catch (err: any) {
    const msg = err?.message || 'AI model request failed.';
    logApiError(selectedModel.name, msg);
    return res.status(502).json({ error: msg });
  }

  // Override to NO TRADE if stale market data
  const finalDirection = indicators.isStale ? 'NO TRADE' : aiDecision.direction;
  const finalRationale = indicators.isStale
    ? `Market data for ${pair.displayName} is stale (${Math.round(Date.now() / 1000 - indicators.lastCandleTime)}s old). Returning NO TRADE for safety.`
    : aiDecision.rationale;

  // Step 5: Compute actual market-aligned entry time
  const { entryTimeUtc, entryTimeDisplay } = calculateEntryBoundary(
    parsed.data.duration as TradeDuration,
    parsed.data.timezone
  );

  const freshnessSeconds = Math.max(0, Math.round(Date.now() / 1000 - indicators.lastCandleTime));
  const nowIso = new Date().toISOString();

  const signal: ProSignalResult = {
    id: `MIR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    symbol: pair.symbol,
    displayName: pair.displayName,
    baseFlag: pair.baseFlag,
    quoteFlag: pair.quoteFlag,
    category: pair.category,
    isOtc: pair.isOtc,
    direction: finalDirection,
    duration: parsed.data.duration as TradeDuration,
    entryTimeUtc,
    entryTimeDisplay,
    timezone: parsed.data.timezone,
    completedAtUtc: nowIso,
    aiModel: parsed.data.model,
    aiModelName: selectedModel.name,
    dataSource: marketResult.provider,
    freshnessSeconds,
    isFresh: !indicators.isStale,
    currentPrice: indicators.currentPrice,
    decimals: pair.decimals,
    confidenceNote: aiDecision.confidenceNote,
    rationale: finalRationale,
    conflictingFactors: aiDecision.conflictingFactors,
    checks: {
      marketStructure: {
        label: 'Market Structure',
        status: indicators.marketStructure.status,
        detail: aiDecision.marketStructureNote || indicators.marketStructure.summary,
        aligned: indicators.marketStructure.confirmed,
      },
      momentum: {
        label: 'Momentum',
        status: indicators.momentum.status,
        detail: aiDecision.momentumNote || indicators.momentum.summary,
        aligned: indicators.momentum.confirmed,
      },
      keyLevels: {
        label: 'Key Levels',
        status: indicators.keyLevels.status,
        detail: aiDecision.keyLevelsNote || indicators.keyLevels.summary,
        aligned: indicators.keyLevels.confirmed,
      },
    },
    indicators: {
      ema10: indicators.ema10,
      ema14: indicators.ema14,
      ema50: indicators.ema50,
      emaCrossover: indicators.emaCrossover,
      rsi14: indicators.rsi14 !== null ? Number(indicators.rsi14.toFixed(2)) : null,
      macdHistogram: indicators.macd ? indicators.macd.histogram : null,
      stochK: indicators.stochastic ? Number(indicators.stochastic.k.toFixed(1)) : null,
      stochD: indicators.stochastic ? Number(indicators.stochastic.d.toFixed(1)) : null,
      bollingerPercentB: indicators.bollinger ? Number(indicators.bollinger.percentB.toFixed(2)) : null,
      supportLevel: indicators.supportLevel,
      resistanceLevel: indicators.resistanceLevel,
      volatilityState: indicators.volatilityState,
      candlePattern: indicators.candlePattern,
    },
    confluence: indicators.confluence,
    outcome: 'PENDING',
    verifiedClosePrice: null,
    verifiedAt: null,
    createdAt: nowIso,
    ownerId: req.user?.uid ?? 'guest',
  };

  store.signals.unshift(signal);
  if (store.signals.length > 200) store.signals = store.signals.slice(0, 200);
  saveStore(store);

  pushNotification(
    `${signal.direction} · ${pair.displayName}`,
    `Entry ${signal.entryTimeDisplay} (${signal.timezone}) · ${signal.duration} min · ${signal.aiModelName}`,
    signal.direction === 'NO TRADE' ? 'warning' : 'signal'
  );

  return res.json({
    signal,
    candles: marketResult.candles,
    indicators,
  });
});

// ============================================================
// Signal History & Outcome Verification
// ============================================================
app.get('/api/signals', (_req, res) => {
  const store = loadStore();
  res.json({ signals: store.signals.slice(0, 100) });
});

app.post('/api/signals/verify', async (_req, res) => {
  const store = loadStore();
  const pending = store.signals.filter((s) => s.outcome === 'PENDING').slice(0, 15);
  let verified = 0;

  for (const sig of pending) {
    const entryMs = new Date(sig.entryTimeUtc).getTime();
    const expiryMs = entryMs + sig.duration * 60 * 1000;
    if (Date.now() < expiryMs + 10_000) continue; // trade duration not yet completed

    const pair = store.pairs.find((p) => p.symbol === sig.symbol);
    if (!pair || pair.isOtc) continue; // never verify OTC without authorized matching feed

    if (sig.direction === 'NO TRADE') {
      sig.outcome = 'UNVERIFIED';
      sig.verifiedAt = new Date().toISOString();
      continue;
    }

    try {
      const { candles } = await getMarketCandles(pair, sig.duration, true);
      const entrySec = Math.floor(entryMs / 1000);
      const match = candles.find((c) => Math.abs(c.time - entrySec) <= sig.duration * 60);
      if (!match) continue;
      sig.verifiedClosePrice = match.close;
      sig.verifiedAt = new Date().toISOString();
      if (match.close === match.open) {
        sig.outcome = 'DRAW';
      } else if (sig.direction === 'CALL') {
        sig.outcome = match.close > match.open ? 'WIN' : 'LOSS';
      } else {
        sig.outcome = match.close < match.open ? 'WIN' : 'LOSS';
      }
      verified++;
    } catch {
      // leave pending if feed unavailable
    }
  }

  saveStore(store);
  res.json({ verified, signals: store.signals.slice(0, 100) });
});

// ============================================================
// Notifications
// ============================================================
app.get('/api/notifications', (_req, res) => {
  const store = loadStore();
  res.json({ notifications: store.notifications.slice(0, 50) });
});

app.post('/api/notifications/read-all', (_req, res) => {
  const store = loadStore();
  store.notifications.forEach((n) => {
    n.read = true;
  });
  saveStore(store);
  res.json({ ok: true });
});

// ============================================================
// Admin Console Routes (Strictly Admin Role Gated)
// ============================================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const store = loadStore();
  res.json({
    pairs: store.pairs,
    models: getAiModelStatuses(store.enabledModels),
    enabledModels: store.enabledModels,
    users: store.users.map(sanitizeUser),
    apiErrors: store.apiErrors.slice(0, 30),
    otcFeedConfigured: isOtcFeedConfigured(),
    signalCount: store.signals.length,
    envStatus: {
      OPENROUTER_API_KEY: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY),
      OPENAI_API_KEY: Boolean(process.env.OPENAI_API_KEY),
      ANTHROPIC_API_KEY: Boolean(process.env.ANTHROPIC_API_KEY),
      OTC_FEED_URL: isOtcFeedConfigured(),
    },
  });
});

app.patch('/api/admin/pairs/:symbol', requireAdmin, (req, res) => {
  const parsed = z.object({ enabled: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid toggle payload.' });
  const store = loadStore();
  const pair = store.pairs.find((p) => p.symbol === String(req.params.symbol).toUpperCase());
  if (!pair) return res.status(404).json({ error: 'Pair not found.' });
  pair.enabled = parsed.data.enabled;
  saveStore(store);
  res.json({ pair });
});

app.post('/api/admin/pairs', requireAdmin, (req, res) => {
  const schema = z.object({
    symbol: z.string().trim().min(2).max(24).regex(/^[A-Z0-9-]+$/),
    displayName: z.string().trim().min(2).max(32),
    baseCode: z.string().trim().min(2).max(8),
    quoteCode: z.string().trim().min(2).max(8),
    baseFlag: z.string().min(1).max(8),
    quoteFlag: z.string().min(1).max(8),
    category: z.enum(['forex', 'otc', 'crypto']),
    providerSymbol: z.string().trim().min(1).max(24),
    decimals: z.number().int().min(0).max(8),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid currency pair fields.' });
  const store = loadStore();
  if (store.pairs.some((p) => p.symbol === parsed.data.symbol)) {
    return res.status(409).json({ error: 'Pair symbol already exists.' });
  }
  const isOtc = parsed.data.category === 'otc';
  const provider = isOtc
    ? 'Authorized OTC Feed'
    : parsed.data.category === 'crypto'
      ? 'Binance Live'
      : 'Yahoo Finance FX';
  const created: CurrencyPair = {
    ...parsed.data,
    provider,
    enabled: true,
    isOtc,
  };
  store.pairs.push(created);
  saveStore(store);
  res.status(201).json({ pair: created });
});

app.patch('/api/admin/models/:id', requireAdmin, (req, res) => {
  const idParsed = ModelSchema.safeParse(req.params.id);
  const bodyParsed = z.object({ enabled: z.boolean() }).safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    return res.status(400).json({ error: 'Invalid model update.' });
  }
  const store = loadStore();
  store.enabledModels[idParsed.data] = bodyParsed.data.enabled;
  saveStore(store);
  res.json({ models: getAiModelStatuses(store.enabledModels) });
});

app.patch('/api/admin/users/:uid', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z.object({ role: z.enum(['user', 'admin']).optional(), suspended: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user update.' });
  const store = loadStore();
  const u = store.users.find((x) => x.uid === req.params.uid);
  if (!u) return res.status(404).json({ error: 'User not found.' });
  if (u.uid === req.user!.uid && parsed.data.suspended) {
    return res.status(400).json({ error: 'Cannot suspend your own admin account.' });
  }
  if (parsed.data.role !== undefined) u.role = parsed.data.role;
  if (parsed.data.suspended !== undefined) u.suspended = parsed.data.suspended;
  u.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ user: sanitizeUser(u) });
});

// ============================================================
// Vite Dev / Static Prod Server
// ============================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MIR AI SIGNAL PRO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot failed:', err);
  process.exit(1);
});
