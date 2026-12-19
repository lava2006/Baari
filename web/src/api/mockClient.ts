import { CONFIG, TTL_SECONDS } from '@shared/config';
import type {
  DisplayTokenState,
  OperatorQueue,
  PublicQueue,
  PublicToken,
  QueueStatus,
  TokenStatus,
  TokenView,
  WarmPlace,
  WeatherInfo,
} from '@shared/types';
import { ApiError, type BaariApiClient } from './client';

const STORE_KEY = 'baari:mock-db-v1';
const LOCKOUT_MAX_ATTEMPTS = 5;

interface MockQueueRecord {
  id: string;
  placeName: string;
  name: string;
  joinKey: string;
  pin: string;
  status: QueueStatus;
  version: number;
  nextNumber: number;
  nowServing: number;
  secondsPerToken: number | null;
  lastServedAt: string | null;
  createdAt: string;
  updatedAt: string;
  recentCalls: number[];
  failedPinAttempts: number;
  lockedUntil: number | null;
  weather: WeatherInfo;
}

interface MockTokenRecord {
  id: string;
  queueId: string;
  number: number;
  status: TokenStatus;
  firstName?: string;
  phone?: string;
  alertSent: boolean;
  recalled?: boolean;
  walkIn?: boolean;
  createdAt: string;
  updatedAt: string;
  ttl: number;
}

interface MockDb {
  queues: Record<string, MockQueueRecord>;
  tokens: Record<string, MockTokenRecord>;
  flags: {
    offline: boolean;
    conflictOnce: boolean;
    staleServing: boolean;
  };
}

const DEFAULT_WARM_PLACES: WarmPlace[] = [
  {
    id: 'wp-1',
    name: 'Gate 2 Night Shelter (Rain Basera)',
    nameHi: 'गेट 2 रैन बसेरा',
    distance: '180 m · 3 min walk',
    distanceHi: '180 मीटर · 3 मिनट पैदल',
    openHours: 'Open all night (6 PM – 8 AM)',
    openHoursHi: 'पूरी रात खुला (शाम 6 – सुबह 8)',
    note: 'Warm mats, drinking water, seating inside.',
    noteHi: 'अंदर बैठने की जगह, कंबल और पीने का पानी।',
  },
  {
    id: 'wp-2',
    name: 'OPD Waiting Hall Annex',
    nameHi: 'ओपीडी प्रतीक्षा कक्ष',
    distance: '90 m · 2 min walk',
    distanceHi: '90 मीटर · 2 मिनट पैदल',
    openHours: 'Open 24 hours',
    openHoursHi: '24 घंटे खुला',
    note: 'Covered indoor benches near pharmacy gate.',
    noteHi: 'दवा खिड़की के पास छत के नीचे बेंच।',
  },
];

function nowIso(): string {
  return new Date().toISOString();
}

function nowTtl(): number {
  return Math.floor(Date.now() / 1000) + TTL_SECONDS;
}

function createSeedDb(): MockDb {
  const ts = nowIso();
  const tokens: Record<string, MockTokenRecord> = {};

  for (let n = 1; n <= 47; n += 1) {
    let status: TokenStatus = 'waiting';
    if (n < 32) status = 'served';
    else if (n === 32) status = 'your_turn';
    else if (n <= 42) status = 'get_ready';

    const id = n === 47 ? 'tok-demo-47' : `tok-demo-${n}`;
    tokens[id] = {
      id,
      queueId: 'demo',
      number: n,
      status,
      firstName: n === 47 ? 'Meera' : n === 32 ? 'Ramesh' : undefined,
      alertSent: n <= 42,
      createdAt: ts,
      updatedAt: ts,
      ttl: nowTtl(),
    };
  }

  return {
    queues: {
      demo: {
        id: 'demo',
        placeName: 'AIIMS Gate 2 — General OPD',
        name: 'Morning Registration',
        joinKey: 'warm2026',
        pin: '1234',
        status: 'open',
        version: 32,
        nextNumber: 48,
        nowServing: 32,
        secondsPerToken: CONFIG.DEFAULT_SECONDS_PER_TOKEN,
        lastServedAt: ts,
        createdAt: ts,
        updatedAt: ts,
        recentCalls: [32, 31, 30, 29, 28],
        failedPinAttempts: 0,
        lockedUntil: null,
        weather: {
          temperatureC: 6,
          isColdNight: true,
          updatedAt: ts,
        },
      },
    },
    tokens,
    flags: {
      offline: false,
      conflictOnce: false,
      staleServing: false,
    },
  };
}

function readDb(): MockDb {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      const seed = createSeedDb();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as MockDb;
  } catch {
    return createSeedDb();
  }
}

function writeDb(db: MockDb): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(db));
    window.dispatchEvent(new CustomEvent('baari:mock-updated'));
  } catch {
    /* ignore quota errors */
  }
}

function assertOnline(db: MockDb): void {
  if (db.flags.offline) {
    throw new ApiError(0, 'NETWORK_ERROR', 'Simulated offline mode.');
  }
}

function toPublicToken(t: MockTokenRecord): PublicToken {
  const { phone: _phone, ...pub } = t;
  void _phone;
  return pub;
}

function queueTokens(db: MockDb, queueId: string): MockTokenRecord[] {
  return Object.values(db.tokens)
    .filter((t) => t.queueId === queueId)
    .sort((a, b) => {
      if (Boolean(a.recalled) !== Boolean(b.recalled)) return a.recalled ? -1 : 1;
      return a.number - b.number;
    });
}

function toPublicQueue(db: MockDb, q: MockQueueRecord): PublicQueue {
  const waitingCount = Object.values(db.tokens).filter(
    (t) =>
      t.queueId === q.id && (t.status === 'waiting' || t.status === 'get_ready')
  ).length;
  return {
    id: q.id,
    name: q.name,
    placeName: q.placeName,
    status: q.status,
    nowServing: q.nowServing,
    waitingCount,
    nextNumber: q.nextNumber,
    secondsPerToken: q.secondsPerToken,
    lastServedAt: q.lastServedAt,
    updatedAt: q.updatedAt,
  };
}

function toOperatorQueue(db: MockDb, q: MockQueueRecord): OperatorQueue {
  const all = queueTokens(db, q.id);
  const waitingTokens = all
    .filter((t) => t.status === 'waiting' || t.status === 'get_ready')
    .map((t) => ({
      number: t.number,
      firstName: t.firstName,
      recalled: t.recalled,
      walkIn: t.walkIn,
      status: t.status,
    }));
  const missedNumbers = all
    .filter((t) => t.status === 'missed')
    .map((t) => t.number)
    .sort((a, b) => a - b);
  const servedCount = all.filter((t) => t.status === 'served').length;

  return {
    ...toPublicQueue(db, q),
    version: q.version,
    joinKey: q.joinKey,
    servedCount,
    missedNumbers,
    waitingTokens,
    recentCalls: q.recentCalls.slice(0, 6),
    weather: q.weather,
    warmPlaces: DEFAULT_WARM_PLACES,
  };
}

function recomputeWaitingAlerts(db: MockDb, queueId: string): void {
  const waiting = queueTokens(db, queueId).filter(
    (t) => t.status === 'waiting' || t.status === 'get_ready'
  );
  waiting.forEach((tok, idx) => {
    const peopleAhead = idx + 1;
    if (peopleAhead <= CONFIG.ALERT_WINDOW) {
      tok.status = 'get_ready';
      tok.alertSent = true;
    } else if (!tok.alertSent) {
      tok.status = 'waiting';
    }
  });
}

function buildTokenView(db: MockDb, tok: MockTokenRecord): TokenView {
  const q = db.queues[tok.queueId];
  if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');

  const waiting = queueTokens(db, q.id).filter(
    (t) => t.status === 'waiting' || t.status === 'get_ready'
  );
  const posIdx = waiting.findIndex((t) => t.id === tok.id);
  const peopleAhead =
    tok.status === 'your_turn' || tok.status === 'served'
      ? 0
      : posIdx >= 0
        ? posIdx + 1
        : Math.max(0, tok.number - q.nowServing);

  const isTerminal =
    tok.status === 'served' || tok.status === 'missed' || tok.status === 'closed';
  const lastServedAgeMs = q.lastServedAt ? Date.now() - Date.parse(q.lastServedAt) : Infinity;
  const isStale = db.flags.staleServing || lastServedAgeMs > 15 * 60 * 1000;

  let estimatedWaitSeconds: number | null = null;
  let estimateHiddenReason: TokenView['estimateHiddenReason'] = null;

  if (q.status === 'paused') {
    estimateHiddenReason = 'paused';
  } else if (isTerminal || tok.status === 'your_turn') {
    estimateHiddenReason = 'terminal';
  } else if (q.nowServing === 0) {
    estimateHiddenReason = 'not_started';
  } else if (isStale) {
    estimateHiddenReason = 'stale';
  } else {
    const pace = q.secondsPerToken ?? CONFIG.DEFAULT_SECONDS_PER_TOKEN;
    estimatedWaitSeconds = Math.max(0, peopleAhead * pace);
  }

  const totalSpan = Math.max(1, tok.number - Math.max(1, tok.number - 20));
  const rawProgress =
    tok.status === 'your_turn' || tok.status === 'served'
      ? 1
      : tok.status === 'missed' || tok.status === 'closed'
        ? 0
        : Math.max(0.06, Math.min(0.95, 1 - peopleAhead / Math.max(totalSpan, peopleAhead + 4)));

  return {
    token: toPublicToken(tok),
    queue: toPublicQueue(db, q),
    peopleAhead,
    estimatedWaitSeconds,
    estimateHiddenReason,
    progress: rawProgress,
    weather: q.weather,
    warmPlaces: DEFAULT_WARM_PLACES,
    updatedAt: nowIso(),
  };
}

function makeShortId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${rand}`;
}

export function createMockClient(): BaariApiClient {
  return {
    mode: 'mock',

    async createQueue(input) {
      const db = readDb();
      assertOnline(db);
      const id = makeShortId('q');
      const joinKey = makeShortId('k').slice(2, 10);
      const ts = nowIso();
      const q: MockQueueRecord = {
        id,
        placeName: input.placeName.trim(),
        name: input.queueName.trim(),
        joinKey,
        pin: input.pin.trim(),
        status: 'open',
        version: 1,
        nextNumber: 1,
        nowServing: 0,
        secondsPerToken: CONFIG.DEFAULT_SECONDS_PER_TOKEN,
        lastServedAt: null,
        createdAt: ts,
        updatedAt: ts,
        recentCalls: [],
        failedPinAttempts: 0,
        lockedUntil: null,
        weather: {
          temperatureC: 6,
          isColdNight: true,
          updatedAt: ts,
        },
      };
      db.queues[id] = q;
      writeDb(db);
      return {
        queue: toOperatorQueue(db, q),
        operatorToken: `mock-op-${id}-${Date.now()}`,
        joinPath: `/q/${id}/join?k=${joinKey}`,
        posterPath: `/q/${id}/poster`,
        boardPath: `/q/${id}/board`,
        operatorPath: `/q/${id}/operator`,
      };
    },

    async getPublicQueue(queueId) {
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      return toPublicQueue(db, q);
    },

    async joinQueue(queueId, joinKey, input) {
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      if (q.joinKey !== joinKey) {
        throw new ApiError(403, 'INVALID_KEY', 'This QR link key is not valid.');
      }

      if (input.existingTokenId) {
        const existing = db.tokens[input.existingTokenId];
        if (existing && existing.queueId === queueId) {
          return {
            tokenId: existing.id,
            token: toPublicToken(existing),
            queue: toPublicQueue(db, q),
            alreadyJoined: true,
          };
        }
      }

      const cleanPhone = input.phone?.replace(/\D/g, '') || undefined;
      if (cleanPhone) {
        const byPhone = Object.values(db.tokens).find(
          (t) => t.queueId === queueId && t.phone === cleanPhone
        );
        if (byPhone) {
          return {
            tokenId: byPhone.id,
            token: toPublicToken(byPhone),
            queue: toPublicQueue(db, q),
            alreadyJoined: true,
          };
        }
      }

      if (q.status === 'closed') {
        throw new ApiError(409, 'QUEUE_CLOSED', 'This queue is closed for today.');
      }

      const num = q.nextNumber;
      q.nextNumber += 1;
      q.version += 1;
      q.updatedAt = nowIso();

      const ts = nowIso();
      const id = makeShortId('tok');
      const tok: MockTokenRecord = {
        id,
        queueId,
        number: num,
        status: 'waiting',
        firstName: input.firstName?.trim() || undefined,
        phone: cleanPhone,
        alertSent: false,
        createdAt: ts,
        updatedAt: ts,
        ttl: nowTtl(),
      };
      db.tokens[id] = tok;
      if (q.nowServing > 0) {
        recomputeWaitingAlerts(db, queueId);
      }
      writeDb(db);

      return {
        tokenId: id,
        token: toPublicToken(tok),
        queue: toPublicQueue(db, q),
        alreadyJoined: false,
      };
    },

    async getTokenView(tokenId) {
      const db = readDb();
      assertOnline(db);
      const tok = db.tokens[tokenId];
      if (!tok) throw new ApiError(404, 'TOKEN_NOT_FOUND', 'Token not found.');
      return buildTokenView(db, tok);
    },

    async loginOperator(queueId, pin) {
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');

      if (q.lockedUntil && q.lockedUntil > Date.now()) {
        throw new ApiError(429, 'LOCKED_OUT', 'Too many wrong attempts. Try again in 2 minutes.');
      }

      if (q.pin !== pin) {
        q.failedPinAttempts += 1;
        if (q.failedPinAttempts >= LOCKOUT_MAX_ATTEMPTS) {
          q.lockedUntil = Date.now() + 2 * 60 * 1000;
          q.failedPinAttempts = 0;
          writeDb(db);
          throw new ApiError(429, 'LOCKED_OUT', 'Too many wrong attempts. Locked for 2 minutes.');
        }
        writeDb(db);
        throw new ApiError(401, 'WRONG_PIN', 'Incorrect PIN. Please try again.');
      }

      q.failedPinAttempts = 0;
      q.lockedUntil = null;
      writeDb(db);
      return {
        operatorToken: `mock-op-${queueId}-${Date.now()}`,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      };
    },

    async getOperatorQueue(queueId, _operatorToken) {
      void _operatorToken;
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      return toOperatorQueue(db, q);
    },

    async startServing(queueId, _operatorToken, version) {
      void _operatorToken;
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      if (q.version !== version) {
        throw new ApiError(409, 'VERSION_CONFLICT', 'Queue updated elsewhere.');
      }
      const next = queueTokens(db, queueId).find(
        (t) => t.status === 'waiting' || t.status === 'get_ready'
      );
      if (next) {
        next.status = 'your_turn';
        next.updatedAt = nowIso();
        q.nowServing = next.number;
        q.lastServedAt = nowIso();
        q.recentCalls = [next.number, ...q.recentCalls.filter((n) => n !== next.number)].slice(0, 6);
        recomputeWaitingAlerts(db, queueId);
      }
      q.status = 'open';
      q.version += 1;
      q.updatedAt = nowIso();
      writeDb(db);
      return toOperatorQueue(db, q);
    },

    async callNext(queueId, _operatorToken, version) {
      void _operatorToken;
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');

      if (db.flags.conflictOnce) {
        db.flags.conflictOnce = false;
        writeDb(db);
        throw new ApiError(409, 'VERSION_CONFLICT', 'Queue updated on another screen.');
      }

      if (q.version !== version) {
        throw new ApiError(409, 'VERSION_CONFLICT', 'Queue updated on another screen.');
      }

      const current = Object.values(db.tokens).find(
        (t) => t.queueId === queueId && t.status === 'your_turn'
      );
      if (current) {
        current.status = 'served';
        current.updatedAt = nowIso();
      }

      const next = queueTokens(db, queueId).find(
        (t) => t.status === 'waiting' || t.status === 'get_ready'
      );
      let calledToken: PublicToken | null = null;
      if (next) {
        next.status = 'your_turn';
        next.recalled = false;
        next.updatedAt = nowIso();
        q.nowServing = next.number;
        q.lastServedAt = nowIso();
        q.recentCalls = [next.number, ...q.recentCalls.filter((n) => n !== next.number)].slice(0, 6);
        calledToken = toPublicToken(next);
        recomputeWaitingAlerts(db, queueId);
      }

      q.version += 1;
      q.updatedAt = nowIso();
      writeDb(db);
      return { queue: toOperatorQueue(db, q), calledToken };
    },

    async markMissed(queueId, _operatorToken, tokenNumber, version) {
      void _operatorToken;
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      if (q.version !== version) {
        throw new ApiError(409, 'VERSION_CONFLICT', 'Queue updated on another screen.');
      }
      const target = Object.values(db.tokens).find(
        (t) => t.queueId === queueId && t.number === tokenNumber
      );
      if (target) {
        target.status = 'missed';
        target.updatedAt = nowIso();
      }
      q.version += 1;
      q.updatedAt = nowIso();
      writeDb(db);
      return toOperatorQueue(db, q);
    },

    async recallToken(queueId, _operatorToken, tokenNumber, version) {
      void _operatorToken;
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      if (q.version !== version) {
        throw new ApiError(409, 'VERSION_CONFLICT', 'Queue updated on another screen.');
      }
      const target = Object.values(db.tokens).find(
        (t) => t.queueId === queueId && t.number === tokenNumber
      );
      if (!target) {
        throw new ApiError(404, 'TOKEN_NOT_FOUND', 'Token number not found.');
      }
      target.status = 'get_ready';
      target.recalled = true;
      target.alertSent = true;
      target.updatedAt = nowIso();
      recomputeWaitingAlerts(db, queueId);
      q.version += 1;
      q.updatedAt = nowIso();
      writeDb(db);
      return toOperatorQueue(db, q);
    },

    async issueWalkIn(queueId, _operatorToken, firstName) {
      void _operatorToken;
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      const num = q.nextNumber;
      q.nextNumber += 1;
      q.version += 1;
      q.updatedAt = nowIso();
      const ts = nowIso();
      const id = makeShortId('tok');
      const tok: MockTokenRecord = {
        id,
        queueId,
        number: num,
        status: 'waiting',
        firstName: firstName?.trim() || undefined,
        walkIn: true,
        alertSent: false,
        createdAt: ts,
        updatedAt: ts,
        ttl: nowTtl(),
      };
      db.tokens[id] = tok;
      if (q.nowServing > 0) recomputeWaitingAlerts(db, queueId);
      writeDb(db);
      return { queue: toOperatorQueue(db, q), token: toPublicToken(tok) };
    },

    async setQueueStatus(queueId, _operatorToken, status, version) {
      void _operatorToken;
      const db = readDb();
      assertOnline(db);
      const q = db.queues[queueId];
      if (!q) throw new ApiError(404, 'QUEUE_NOT_FOUND', 'Queue not found.');
      if (q.version !== version) {
        throw new ApiError(409, 'VERSION_CONFLICT', 'Queue updated on another screen.');
      }
      q.status = status;
      if (status === 'closed') {
        for (const tok of Object.values(db.tokens)) {
          if (tok.queueId === queueId && (tok.status === 'waiting' || tok.status === 'get_ready')) {
            tok.status = 'closed';
            tok.updatedAt = nowIso();
          }
        }
      }
      q.version += 1;
      q.updatedAt = nowIso();
      writeDb(db);
      return toOperatorQueue(db, q);
    },
  };
}

/** Dev-only scenario engine controls used by `?demo=1` ScenarioPanel. */
export const mockScenario = {
  getFlags() {
    return readDb().flags;
  },
  jumpTokenState(tokenId: string, state: DisplayTokenState) {
    const db = readDb();
    const tok = db.tokens[tokenId];
    if (!tok) return;
    const q = db.queues[tok.queueId];
    if (!q) return;

    const syncQueueAround = (servingNumber: number) => {
      q.nowServing = servingNumber;
      q.lastServedAt = nowIso();
      for (const item of Object.values(db.tokens)) {
        if (item.queueId !== q.id) continue;
        if (item.id === tok.id) continue;
        if (item.number < servingNumber) {
          item.status = 'served';
          item.alertSent = true;
        } else if (item.number === servingNumber) {
          item.status = 'your_turn';
          item.alertSent = true;
        } else {
          item.status = item.number - servingNumber <= CONFIG.ALERT_WINDOW ? 'get_ready' : 'waiting';
          item.alertSent = item.status === 'get_ready';
        }
      }
    };

    if (state === 'paused') {
      q.status = 'paused';
      syncQueueAround(Math.max(1, tok.number - 8));
      tok.status = 'waiting';
      tok.alertSent = false;
    } else if (state === 'closed') {
      q.status = 'closed';
      syncQueueAround(Math.max(1, tok.number - 4));
      tok.status = 'closed';
    } else {
      q.status = 'open';
      if (state === 'your_turn') {
        syncQueueAround(tok.number);
        tok.status = 'your_turn';
        tok.alertSent = true;
      } else if (state === 'waiting') {
        syncQueueAround(Math.max(1, tok.number - 15));
        tok.status = 'waiting';
        tok.alertSent = false;
      } else if (state === 'get_ready') {
        syncQueueAround(Math.max(1, tok.number - 6));
        tok.status = 'get_ready';
        tok.alertSent = true;
      } else if (state === 'served') {
        syncQueueAround(tok.number + 1);
        tok.status = 'served';
      } else if (state === 'missed') {
        syncQueueAround(tok.number + 1);
        tok.status = 'missed';
      }
    }
    q.version += 1;
    q.updatedAt = nowIso();
    tok.updatedAt = nowIso();
    writeDb(db);
  },
  toggleColdNight(queueId: string) {
    const db = readDb();
    const q = db.queues[queueId];
    if (!q) return;
    const nextCold = !q.weather.isColdNight;
    q.weather = {
      temperatureC: nextCold ? 5 : 16,
      isColdNight: nextCold,
      updatedAt: nowIso(),
    };
    writeDb(db);
  },
  toggleOffline() {
    const db = readDb();
    db.flags.offline = !db.flags.offline;
    writeDb(db);
    return db.flags.offline;
  },
  toggleStale() {
    const db = readDb();
    db.flags.staleServing = !db.flags.staleServing;
    writeDb(db);
    return db.flags.staleServing;
  },
  armConflictOnce() {
    const db = readDb();
    db.flags.conflictOnce = true;
    writeDb(db);
  },
  fastForward(queueId: string, steps = 5) {
    const db = readDb();
    const q = db.queues[queueId];
    if (!q) return;
    for (let i = 0; i < steps; i += 1) {
      const current = Object.values(db.tokens).find(
        (t) => t.queueId === queueId && t.status === 'your_turn'
      );
      if (current) current.status = 'served';
      const next = queueTokens(db, queueId).find(
        (t) => t.status === 'waiting' || t.status === 'get_ready'
      );
      if (!next) break;
      next.status = 'your_turn';
      q.nowServing = next.number;
      q.lastServedAt = nowIso();
      q.recentCalls = [next.number, ...q.recentCalls.filter((n) => n !== next.number)].slice(0, 6);
      recomputeWaitingAlerts(db, queueId);
    }
    q.version += 1;
    q.updatedAt = nowIso();
    writeDb(db);
  },
  resetDemo() {
    const seed = createSeedDb();
    writeDb(seed);
  },
};
