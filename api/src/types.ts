/**
 * Shared domain types for Baari.
 * Imported by both `api` and `web` (via `@shared/types`).
 * MUST stay pure (zero Node.js imports) so Vite bundles cleanly for browsers.
 */

export type Lang = 'en' | 'hi';

export type QueueStatus = 'open' | 'paused' | 'closed';

/**
 * Patient-facing token lifecycle states.
 * Maps to the four visual status families:
 * - waiting (slate-indigo)
 * - get_ready (warm saffron-amber)
 * - your_turn (forest emerald)
 * - missed / closed (muted rose-rust)
 */
export type TokenStatus = 'waiting' | 'get_ready' | 'your_turn' | 'missed' | 'closed';

export interface Queue {
  id: string;
  name: string;
  department?: string;
  status: QueueStatus;
  /** Optimistic concurrency guard incremented on every state transition. */
  version: number;
  /** Atomic counter for the next issued token number. */
  nextNumber: number;
  /** Currently called token number (0 before serving starts). */
  nowServing: number;
  /** Rolling measured pace in seconds per token; null if not yet established. */
  secondsPerToken: number | null;
  /** ISO timestamp of the last serving update (for staleness honesty). */
  lastServedAt: string | null;
  /** ISO timestamp when queue was created. */
  createdAt: string;
  /** Unix epoch seconds for DynamoDB TTL. */
  ttl: number;
}

export interface Token {
  id: string;
  queueId: string;
  number: number;
  status: TokenStatus;
  firstName?: string;
  /** Private: NEVER included in public API responses. */
  phone?: string;
  /** Whether the one-time "Get ready" alert has already fired. */
  alertSent: boolean;
  /** Recalled tokens jump ahead of waiting tokens. */
  recalled?: boolean;
  /** ISO timestamp when token was created. */
  createdAt: string;
  /** ISO timestamp of last status change. */
  updatedAt: string;
  /** Unix epoch seconds for DynamoDB TTL. */
  ttl: number;
}

/** Public-safe token payload returned to patient devices (no PII like phone). */
export type PublicToken = Omit<Token, 'phone'>;

/** Public-safe queue payload returned to patients and display boards. */
export interface PublicQueue {
  id: string;
  name: string;
  department?: string;
  status: QueueStatus;
  nowServing: number;
  waitingCount: number;
  secondsPerToken: number | null;
  lastServedAt: string | null;
}

export interface ApiErrorBody {
  error: string;
  message: string;
}
