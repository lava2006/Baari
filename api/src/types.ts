/**
 * Shared domain types for Baari.
 * Imported by both `api` and `web` (via `@shared/types`).
 * MUST stay pure (zero Node.js imports) so Vite bundles cleanly for browsers.
 */

export type Lang = 'en' | 'hi';

export type QueueStatus = 'open' | 'paused' | 'closed';

/**
 * Patient token lifecycle states.
 * UI adds `'paused'` derived display state when the parent queue is paused.
 */
export type TokenStatus = 'waiting' | 'get_ready' | 'your_turn' | 'served' | 'missed' | 'closed';

export type DisplayTokenState = TokenStatus | 'paused';

export interface WarmPlace {
  id: string;
  name: string;
  nameHi: string;
  distance: string;
  distanceHi: string;
  openHours: string;
  openHoursHi: string;
  note: string;
  noteHi: string;
}

export interface WeatherInfo {
  temperatureC: number;
  isColdNight: boolean;
  updatedAt: string;
}

export interface Queue {
  id: string;
  name: string;
  placeName: string;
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
  /** Issued directly by operator (paper/walk-in slip). */
  walkIn?: boolean;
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
  placeName: string;
  department?: string;
  status: QueueStatus;
  nowServing: number;
  waitingCount: number;
  nextNumber: number;
  secondsPerToken: number | null;
  lastServedAt: string | null;
  updatedAt: string;
}

export interface TokenView {
  token: PublicToken;
  queue: PublicQueue;
  peopleAhead: number;
  /** Wait estimate in seconds, or null when hidden for honesty (paused/stale/pre-start). */
  estimatedWaitSeconds: number | null;
  estimateHiddenReason: 'paused' | 'stale' | 'not_started' | 'terminal' | null;
  /** Progress from 0 (just joined) to 1 (your turn / served). */
  progress: number;
  weather: WeatherInfo;
  warmPlaces: WarmPlace[];
  updatedAt: string;
}

export interface OperatorQueue extends PublicQueue {
  version: number;
  joinKey: string;
  servedCount: number;
  missedNumbers: number[];
  waitingTokens: Array<{
    number: number;
    firstName?: string;
    recalled?: boolean;
    walkIn?: boolean;
    status: TokenStatus;
  }>;
  recentCalls: number[];
  weather: WeatherInfo;
  warmPlaces: WarmPlace[];
}

export interface CreateQueueInput {
  placeName: string;
  queueName: string;
  pin: string;
}

export interface CreateQueueResponse {
  queue: OperatorQueue;
  operatorToken: string;
  joinPath: string;
  posterPath: string;
  boardPath: string;
  operatorPath: string;
}

export interface JoinQueueInput {
  firstName?: string;
  phone?: string;
  existingTokenId?: string | null;
}

export interface JoinQueueResponse {
  tokenId: string;
  token: PublicToken;
  queue: PublicQueue;
  alreadyJoined: boolean;
}

export interface LoginResponse {
  operatorToken: string;
  expiresAt: string;
}

export interface CallNextResponse {
  queue: OperatorQueue;
  calledToken: PublicToken | null;
}

export interface IssueWalkInResponse {
  queue: OperatorQueue;
  token: PublicToken;
}

export interface ApiErrorBody {
  error: string;
  message: string;
}
