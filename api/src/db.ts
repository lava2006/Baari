import type { AlertDeliveryStatus, Lang, Queue, Token } from './types.js';

export class StoreError extends Error {
  readonly code: 'QUEUE_CLOSED' | 'VERSION_CONFLICT' | 'NOT_FOUND';

  constructor(code: 'QUEUE_CLOSED' | 'VERSION_CONFLICT' | 'NOT_FOUND', message: string) {
    super(message);
    this.name = 'StoreError';
    this.code = code;
  }
}

export interface IssueTokenParams {
  queueId: string;
  tokenId: string;
  name?: string;
  phone?: string;
  lang: Lang;
  issuedBy: 'self' | 'operator';
  joinedAt: string;
  ttl: number;
}

export interface IssueTokenResult {
  token: Token;
  alreadyJoined: boolean;
}

export interface QueueWithColdMeta extends Queue {
  /** Tracks whether the cold-night operator SMS was already sent once. */
  coldOperatorAlertedAt?: string | null;
}

/**
 * Storage adapter interface mirroring the single-table DynamoDB `baari` semantics:
 * - Queue item:      PK=Q#<queueId>, SK=META
 * - Token item:      PK=Q#<queueId>, SK=T#<5-digit>, GSI1PK=TOKEN#<tokenId>
 * - Phone lock item: PK=Q#<queueId>, SK=PH#<phone>
 */
export interface BaariStore {
  createQueue(queue: QueueWithColdMeta): Promise<void>;
  getQueue(queueId: string): Promise<QueueWithColdMeta | null>;
  listOpenQueuesWithLocation(): Promise<QueueWithColdMeta[]>;
  /** Atomic ADD nextNumber conditional on status != 'closed' + phone lock idempotency. */
  issueTokenAtomic(params: IssueTokenParams): Promise<IssueTokenResult>;
  /** Single Query for all tokens of a queue. */
  listQueueTokens(queueId: string): Promise<Token[]>;
  /** GSI1 lookup by tokenId. */
  getTokenById(tokenId: string): Promise<Token | null>;
  /** Conditional update on queue `version` (throws VERSION_CONFLICT if stale). */
  commitQueueTransition(params: {
    queueId: string;
    expectedVersion: number;
    nextQueue: QueueWithColdMeta;
    updatedTokens: Token[];
  }): Promise<void>;
  /** Conditional write on `alertedAt === null` so alert SMS sends at most once. */
  claimTokenAlert(queueId: string, tokenNumber: number, alertedAt: string): Promise<boolean>;
  /** Persists the operator-visible alert delivery status (`sent` | `failed` | `no_phone`). */
  recordTokenAlertDelivery(
    queueId: string,
    tokenNumber: number,
    delivery: AlertDeliveryStatus
  ): Promise<void>;
  /** Persists cold-night flag & returns true only the first time operator alert should fire. */
  markColdNight(queueId: string, coldLowC: number, nowIso: string): Promise<boolean>;
}

interface PhoneLockRecord {
  tokenId: string;
  ttl: number;
}

/**
 * In-memory implementation of BaariStore preserving all single-table semantics
 * (TTL, GSI1 tokenId index, phone lock, atomic nextNumber, version-conditional writes).
 */
export function createInMemoryStore(): BaariStore {
  const queues = new Map<string, QueueWithColdMeta>();
  const tokensByQueue = new Map<string, Map<number, Token>>();
  const tokenIndex = new Map<string, { queueId: string; number: number }>(); // GSI1: TOKEN#<tokenId>
  const phoneLocks = new Map<string, Map<string, PhoneLockRecord>>(); // PH#<phone>

  function cloneQueue(q: QueueWithColdMeta): QueueWithColdMeta {
    return {
      ...q,
      places: q.places.map((p) => ({ ...p })),
    };
  }

  function cloneToken(t: Token): Token {
    return { ...t };
  }

  return {
    async createQueue(queue) {
      queues.set(queue.queueId, cloneQueue(queue));
      if (!tokensByQueue.has(queue.queueId)) {
        tokensByQueue.set(queue.queueId, new Map());
      }
      if (!phoneLocks.has(queue.queueId)) {
        phoneLocks.set(queue.queueId, new Map());
      }
    },

    async getQueue(queueId) {
      const q = queues.get(queueId);
      return q ? cloneQueue(q) : null;
    },

    async listOpenQueuesWithLocation() {
      const out: QueueWithColdMeta[] = [];
      for (const q of queues.values()) {
        if (q.status === 'open' && typeof q.lat === 'number' && typeof q.lon === 'number') {
          out.push(cloneQueue(q));
        }
      }
      return out;
    },

    async issueTokenAtomic(params) {
      const q = queues.get(params.queueId);
      if (!q) {
        throw new StoreError('NOT_FOUND', 'Queue not found.');
      }

      const locks = phoneLocks.get(params.queueId) ?? new Map<string, PhoneLockRecord>();
      phoneLocks.set(params.queueId, locks);
      const qTokens = tokensByQueue.get(params.queueId) ?? new Map<number, Token>();
      tokensByQueue.set(params.queueId, qTokens);

      // Idempotent join by phone lock (even if queue later paused, returns existing token)
      if (params.phone) {
        const existingLock = locks.get(params.phone);
        if (existingLock) {
          const ref = tokenIndex.get(existingLock.tokenId);
          if (ref) {
            const existingToken = tokensByQueue.get(ref.queueId)?.get(ref.number);
            if (existingToken) {
              return { token: cloneToken(existingToken), alreadyJoined: true };
            }
          }
        }
      }

      if (q.status === 'closed') {
        throw new StoreError('QUEUE_CLOSED', 'This queue is closed.');
      }

      // Atomic ADD nextNumber 1 conditional on status != closed
      const number = q.nextNumber;
      q.nextNumber += 1;
      q.version += 1;

      const token: Token = {
        tokenId: params.tokenId,
        queueId: params.queueId,
        number,
        status: 'waiting',
        recalled: false,
        name: params.name,
        phone: params.phone,
        lang: params.lang,
        issuedBy: params.issuedBy,
        joinedAt: params.joinedAt,
        calledAt: null,
        servedAt: null,
        alertedAt: null,
        alertDelivery: params.phone ? 'pending' : 'no_phone',
        ttl: params.ttl,
      };

      qTokens.set(number, token);
      tokenIndex.set(token.tokenId, { queueId: params.queueId, number });

      if (params.phone) {
        locks.set(params.phone, { tokenId: token.tokenId, ttl: params.ttl });
      }

      return { token: cloneToken(token), alreadyJoined: false };
    },

    async listQueueTokens(queueId) {
      const qTokens = tokensByQueue.get(queueId);
      if (!qTokens) return [];
      return Array.from(qTokens.values())
        .sort((a, b) => a.number - b.number)
        .map(cloneToken);
    },

    async getTokenById(tokenId) {
      const ref = tokenIndex.get(tokenId);
      if (!ref) return null;
      const tok = tokensByQueue.get(ref.queueId)?.get(ref.number);
      return tok ? cloneToken(tok) : null;
    },

    async commitQueueTransition({ queueId, expectedVersion, nextQueue, updatedTokens }) {
      const current = queues.get(queueId);
      if (!current) {
        throw new StoreError('NOT_FOUND', 'Queue not found.');
      }
      if (current.version !== expectedVersion) {
        throw new StoreError('VERSION_CONFLICT', 'Queue was updated elsewhere.');
      }
      queues.set(queueId, cloneQueue(nextQueue));
      const qTokens = tokensByQueue.get(queueId) ?? new Map<number, Token>();
      tokensByQueue.set(queueId, qTokens);
      for (const t of updatedTokens) {
        qTokens.set(t.number, cloneToken(t));
        tokenIndex.set(t.tokenId, { queueId, number: t.number });
      }
    },

    async claimTokenAlert(queueId, tokenNumber, alertedAt) {
      const tok = tokensByQueue.get(queueId)?.get(tokenNumber);
      if (!tok || tok.alertedAt !== null) return false;
      tok.alertedAt = alertedAt;
      return true;
    },

    async recordTokenAlertDelivery(queueId, tokenNumber, delivery) {
      const tok = tokensByQueue.get(queueId)?.get(tokenNumber);
      if (!tok) return;
      tok.alertDelivery = delivery;
    },

    async markColdNight(queueId, coldLowC, nowIso) {
      const q = queues.get(queueId);
      if (!q) throw new StoreError('NOT_FOUND', 'Queue not found.');
      q.coldNight = true;
      q.coldLowC = coldLowC;
      const shouldNotify = !q.coldOperatorAlertedAt && Boolean(q.operatorPhone);
      if (shouldNotify) {
        q.coldOperatorAlertedAt = nowIso;
      }
      return shouldNotify;
    },
  };
}
