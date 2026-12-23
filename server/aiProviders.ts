import { GoogleGenAI } from '@google/genai';
import type { AiModelId, AiModelStatus, IndicatorSummary, SignalDirection } from '../shared/types';

const geminiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const OPENROUTER_MODELS: Record<AiModelId, string> = {
  chatgpt: 'openai/gpt-4o-mini',
  gemini: 'google/gemini-2.5-flash-lite',
  claude: 'anthropic/claude-haiku-4.5',
};

const lastModelErrors: Record<AiModelId, string | null> = {
  gemini: null,
  chatgpt: null,
  claude: null,
};

const lastModelChecked: Record<AiModelId, string> = {
  gemini: new Date().toISOString(),
  chatgpt: new Date().toISOString(),
  claude: new Date().toISOString(),
};

export interface AiSignalDecision {
  direction: SignalDirection;
  rationale: string;
  conflictingFactors: string[];
  marketStructureNote: string;
  momentumNote: string;
  keyLevelsNote: string;
  confidenceNote: string;
}

function getOpenRouterKey(): string {
  return process.env.OPENROUTER_API_KEY?.trim() || '';
}

export function getAiModelStatuses(enabledMap: Record<AiModelId, boolean>): AiModelStatus[] {
  const openRouterKey = getOpenRouterKey();
  const hasOpenRouter = Boolean(openRouterKey);
  const gemDirect = Boolean(process.env.GEMINI_API_KEY?.trim());
  const oaiDirect = Boolean(process.env.OPENAI_API_KEY?.trim());
  const antDirect = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

  const make = (
    id: AiModelId,
    name: string,
    directProvider: string,
    directModelLabel: string,
    hasDirect: boolean
  ): AiModelStatus => {
    const enabledByAdmin = enabledMap[id] ?? true;
    const configured = hasOpenRouter || hasDirect;
    const viaOpenRouter = hasOpenRouter;
    const connected = configured && enabledByAdmin;

    let statusMessage = 'Connected';
    if (!enabledByAdmin) {
      statusMessage = 'Disabled by Admin';
    } else if (!configured) {
      statusMessage = 'Offline';
    } else if (lastModelErrors[id]) {
      statusMessage = 'Connection Error';
    } else if (viaOpenRouter) {
      statusMessage = 'Connected (OpenRouter)';
    }

    return {
      id,
      name,
      providerName: viaOpenRouter ? 'OpenRouter' : directProvider,
      modelLabel: viaOpenRouter ? OPENROUTER_MODELS[id] : directModelLabel,
      configured,
      enabledByAdmin,
      connected,
      statusMessage,
      lastError: lastModelErrors[id],
      lastChecked: lastModelChecked[id],
    };
  };

  return [
    make('chatgpt', 'ChatGPT', 'OpenAI', 'gpt-4o-mini', oaiDirect),
    make('gemini', 'Gemini', 'Google', 'gemini-helium', gemDirect),
    make('claude', 'Claude', 'Anthropic', 'claude-3-5-sonnet-latest', antDirect),
  ];
}

const SYSTEM_PROMPT = `You are a senior short-expiry technical analyst for MIR AI SIGNAL PRO (binary-options CALL / PUT format — NEVER say BUY or SELL).
Rules:
1. Analyze ONLY the verified numerical technical indicators and 7-factor confluence matrix provided. NEVER invent prices, percentages, win rates, or news.
2. Evaluate all 7 confluence factors: EMA 10/14 crossover, EMA 50 macro trend, RSI (14), MACD histogram + slope, Stochastic (%K/%D), Market Structure, and Closed-Candle Price Action, plus Bollinger Bands exhaustion risk.
3. Choose strictly one direction:
   - "CALL" when confluence bias is Bullish with strong/clear alignment (typically 4+ of 7 aligned bullish and bullish count clearly beats bearish count). In uptrends, pressing resistance is normal breakout momentum — note it in conflictingFactors rather than automatically vetoing.
   - "PUT" when confluence bias is Bearish with strong/clear alignment (typically 4+ of 7 aligned bearish and bearish count clearly beats bullish count).
   - "NO TRADE" when confluence strength is WEAK, bullish/bearish counts are mixed/close, market is squeezed/ranging, or price is severely exhausted (overbought/oversold reversal danger).
4. Always use "CALL" and "PUT" terminology (never "BUY" or "SELL") in rationale and notes.
5. Keep all text sharp, concise, and trader-focused for a mobile signal card.
6. Never guarantee profits. Return valid JSON matching the exact requested schema.`;

function buildPrompt(ind: IndicatorSummary, pairName: string): string {
  const payload = {
    pair: pairName,
    durationMinutes: ind.duration,
    provider: ind.provider,
    candleCount: ind.candleCount,
    currentPrice: ind.currentPrice,
    ema10: ind.ema10,
    ema14: ind.ema14,
    ema50: ind.ema50,
    emaCrossover: ind.emaCrossover,
    rsi14: ind.rsi14 !== null ? Number(ind.rsi14.toFixed(2)) : null,
    macd: ind.macd,
    bollinger: ind.bollinger
      ? {
          percentB: Number(ind.bollinger.percentB.toFixed(2)),
          bandwidthPct: Number(ind.bollinger.bandwidthPct.toFixed(3)),
          state: ind.bollinger.state,
        }
      : null,
    stochastic: ind.stochastic
      ? {
          k: Number(ind.stochastic.k.toFixed(1)),
          d: Number(ind.stochastic.d.toFixed(1)),
          state: ind.stochastic.state,
        }
      : null,
    supportLevel: ind.supportLevel,
    resistanceLevel: ind.resistanceLevel,
    volatilityState: ind.volatilityState,
    closedCandlePattern: ind.candlePattern,
    confluence: ind.confluence,
    marketStructure: ind.marketStructure,
    momentum: ind.momentum,
    keyLevels: ind.keyLevels,
    isStale: ind.isStale,
  };
  return `Analyze this verified 7-factor live indicator snapshot for ${pairName} (${ind.duration}m expiry) and return JSON with keys: direction ("CALL" | "PUT" | "NO TRADE"), rationale (1-2 crisp sentences mentioning key aligned indicators), conflictingFactors (string[]), marketStructureNote (short string), momentumNote (short string), keyLevelsNote (short string), confidenceNote (short risk disclaimer).\n${JSON.stringify(payload, null, 2)}`;
}

function normalizeDecision(raw: any): AiSignalDecision {
  const dirRaw = String(raw?.direction || '').toUpperCase().trim();
  const direction: SignalDirection =
    dirRaw === 'CALL' ? 'CALL' : dirRaw === 'PUT' ? 'PUT' : 'NO TRADE';
  return {
    direction,
    rationale: String(raw?.rationale || 'Structured analysis completed from computed indicators.'),
    conflictingFactors: Array.isArray(raw?.conflictingFactors)
      ? raw.conflictingFactors.map(String).slice(0, 5)
      : [],
    marketStructureNote: String(raw?.marketStructureNote || ''),
    momentumNote: String(raw?.momentumNote || ''),
    keyLevelsNote: String(raw?.keyLevelsNote || ''),
    confidenceNote: String(
      raw?.confidenceNote || 'Analytical estimate from live indicators only; not a guarantee of outcome.'
    ),
  };
}

async function callOpenRouter(modelId: AiModelId, prompt: string): Promise<AiSignalDecision> {
  const apiKey = getOpenRouterKey();
  const model = OPENROUTER_MODELS[modelId];
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
      'X-Title': 'MIR AI SIGNAL PRO',
    },
    body: JSON.stringify({
      model,
      max_tokens: modelId === 'claude' ? 700 : 450,
      ...(modelId === 'claude' ? {} : { response_format: { type: 'json_object' } }),
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content:
            modelId === 'claude'
              ? `${prompt}\nOutput ONLY the raw JSON object starting with { and ending with }.`
              : prompt,
        },
      ],
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = String(json?.error?.message || `OpenRouter API error (${res.status})`);
    if (res.status === 402 || /credit|quota|balance/i.test(errMsg)) {
      throw new Error(`OpenRouter credits insufficient for ${model}. Top up credits or use Gemini.`);
    }
    throw new Error(errMsg);
  }
  const msgContent = json?.choices?.[0]?.message?.content;
  const rawText = Array.isArray(msgContent)
    ? msgContent.map((part: any) => (typeof part === 'string' ? part : part?.text || '')).join('\n')
    : String(msgContent || '');
  const text = rawText.trim();
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error(`OpenRouter returned an invalid JSON response from ${model}.`);
  }
  lastModelErrors[modelId] = null;
  return normalizeDecision(JSON.parse(match[0]));
}

export async function runAiSignalAnalysis(
  modelId: AiModelId,
  ind: IndicatorSummary,
  pairName: string,
  enabledMap: Record<AiModelId, boolean>
): Promise<AiSignalDecision> {
  if (!(enabledMap[modelId] ?? true)) {
    throw new Error(`${modelId.toUpperCase()} is currently disabled by the administrator.`);
  }

  lastModelChecked[modelId] = new Date().toISOString();
  const prompt = buildPrompt(ind, pairName);
  const openRouterKey = getOpenRouterKey();

  try {
    // Use OpenRouter across all three models whenever OPENROUTER_API_KEY is configured.
    // For Gemini, fall back seamlessly to the built-in server Gemini key if OpenRouter credits are exhausted.
    if (openRouterKey) {
      try {
        return await callOpenRouter(modelId, prompt);
      } catch (orErr: any) {
        const msg = String(orErr?.message || '');
        if (
          modelId === 'gemini' &&
          process.env.GEMINI_API_KEY?.trim() &&
          /credit|quota|balance|402|rate|no longer available|not found/i.test(msg)
        ) {
          // Fall through to built-in Gemini SDK below
        } else {
          throw orErr;
        }
      }
    }

    if (modelId === 'gemini') {
      if (!process.env.GEMINI_API_KEY?.trim()) {
        if (openRouterKey) return await callOpenRouter('gemini', prompt);
        throw new Error('Gemini is temporarily unavailable on this server.');
      }
      const interaction = await geminiClient.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_PROMPT,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              direction: { type: 'string', enum: ['CALL', 'PUT', 'NO TRADE'] },
              rationale: { type: 'string' },
              conflictingFactors: { type: 'array', items: { type: 'string' } },
              marketStructureNote: { type: 'string' },
              momentumNote: { type: 'string' },
              keyLevelsNote: { type: 'string' },
              confidenceNote: { type: 'string' },
            },
            required: [
              'direction',
              'rationale',
              'conflictingFactors',
              'marketStructureNote',
              'momentumNote',
              'keyLevelsNote',
              'confidenceNote',
            ],
          },
        },
      });
      const text = interaction.output_text?.trim();
      if (!text) throw new Error('Gemini returned an empty response.');
      lastModelErrors.gemini = null;
      return normalizeDecision(JSON.parse(text));
    }

    if (modelId === 'chatgpt') {
      const apiKey = process.env.OPENAI_API_KEY?.trim();
      if (!apiKey) {
        throw new Error('ChatGPT is currently offline on this server. Select Gemini to analyze live market data.');
      }
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || `OpenAI API error (${res.status})`);
      const content = json?.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error('OpenAI returned an empty response.');
      lastModelErrors.chatgpt = null;
      return normalizeDecision(JSON.parse(content));
    }

    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('Claude is currently offline on this server. Select Gemini to analyze live market data.');
    }
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-latest',
        max_tokens: 600,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: `${prompt}\nRespond strictly with raw JSON only.` }],
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error?.message || `Anthropic API error (${res.status})`);
    const contentText = json?.content?.[0]?.text?.trim() || '';
    const jsonMatch = contentText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Claude returned a non-JSON response.');
    lastModelErrors.claude = null;
    return normalizeDecision(JSON.parse(jsonMatch[0]));
  } catch (err: any) {
    const msg = err?.message || String(err);
    lastModelErrors[modelId] = msg;
    throw new Error(msg);
  }
}
