import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  AiModelId,
  ApiErrorLog,
  CurrencyPair,
  ProSignalResult,
  SystemNotification,
  UserProfile,
} from '../shared/types';
import { DEFAULT_CURRENCY_PAIRS } from './marketData';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface ProStore {
  users: StoredUser[];
  pairs: CurrencyPair[];
  signals: ProSignalResult[];
  notifications: SystemNotification[];
  apiErrors: ApiErrorLog[];
  enabledModels: Record<AiModelId, boolean>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'mir-signal-pro.json');

const DEFAULT_STORE: ProStore = {
  users: [],
  pairs: DEFAULT_CURRENCY_PAIRS,
  signals: [],
  notifications: [
    {
      id: 'ntf_welcome',
      title: 'MIR AI SIGNAL PRO Ready',
      message: 'Select a live Forex or Crypto pair and press GET SIGNAL to analyze real market candles.',
      type: 'system',
      read: false,
      createdAt: new Date().toISOString(),
    },
  ],
  apiErrors: [],
  enabledModels: {
    chatgpt: true,
    gemini: true,
    claude: true,
  },
};

let mem: ProStore | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function loadStore(): ProStore {
  if (mem) return mem;
  ensureDir();
  if (fs.existsSync(DATA_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as Partial<ProStore>;
      const loadedPairs =
        Array.isArray(parsed.pairs) && parsed.pairs.length > 0 ? parsed.pairs : DEFAULT_CURRENCY_PAIRS;
      const existingSymbols = new Set(loadedPairs.map((p) => p.symbol));
      const mergedPairs = [
        ...loadedPairs,
        ...DEFAULT_CURRENCY_PAIRS.filter((p) => !existingSymbols.has(p.symbol)),
      ];
      const orderedPairs = [
        ...mergedPairs.filter((p) => !p.isOtc),
        ...mergedPairs.filter((p) => p.isOtc),
      ];
      mem = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        pairs: orderedPairs,
        signals: Array.isArray(parsed.signals) ? parsed.signals : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : DEFAULT_STORE.notifications,
        apiErrors: Array.isArray(parsed.apiErrors) ? parsed.apiErrors : [],
        enabledModels: parsed.enabledModels ?? DEFAULT_STORE.enabledModels,
      };
      return mem;
    } catch {
      // fall through to defaults
    }
  }
  mem = structuredClone(DEFAULT_STORE);
  saveStore(mem);
  return mem;
}

export function saveStore(store: ProStore) {
  ensureDir();
  mem = store;
  const tmp = `${DATA_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmp, DATA_FILE);
}

export function logApiError(source: string, message: string) {
  const store = loadStore();
  store.apiErrors.unshift({
    id: `err_${crypto.randomBytes(4).toString('hex')}`,
    source,
    message: message.slice(0, 400),
    timestamp: new Date().toISOString(),
  });
  if (store.apiErrors.length > 100) store.apiErrors = store.apiErrors.slice(0, 100);
  saveStore(store);
}

export function sanitizeUser(u: StoredUser): UserProfile {
  const { passwordHash: _, ...safe } = u;
  return safe;
}
