/**
 * Shared domain types for Baari — aligned field-for-field with docs/PRD.md.
 * Imported by both `api` and `web` (via `@shared/types`).
 * MUST stay pure (zero Node.js imports) so Vite bundles cleanly for browsers.
 */

export type Lang = 'en' | 'hi';

export type QueueStatus = 'open' | 'serving' | 'paused' | 'closed';

/** Stored PRD token statuses. */
export type TokenStatus = 'waiting' | 'called' | 'served' | 'missed';

/** Alert delivery status visible ONLY to the authenticated operator. */
export type AlertDeliveryStatus = 'sent' | 'failed' | 'no_phone' | 'pending';

/**
 * UI display state derived from TokenStatus + QueueStatus + peopleAhead.
 * Maps to the 7 token view states in docs/PRD.md.
 */
export type DisplayTokenState =
  | 'waiting'
  | 'get_ready'
  | 'your_turn'
  | 'served'
  | 'missed'
  | 'paused'
  | 'closed';

export interface WarmPlace {
  name: string;
  walkingMinutes: number;
  note?: string;
}

export interface Queue {
  queueId: string;
  name: string;
  /** Next occurrence of the chosen start time in Asia/Kolkata as ISO 8601. */
  serviceStart: string;
  status: QueueStatus;
  joinKey: string;
  /** Private: NEVER included in public API responses. */
  pinHash: string;
  nextNumber: number;
  nowServing: number;
  /** Incremented on every operator mutation for optimistic concurrency control. */
  version: number;
  /** Private: NEVER included in public API responses. */
  operatorPhone?: string;
  lat?: number;
  lon?: number;
  coldNight: boolean;
  coldLowC: number | null;
  places: WarmPlace[];
  createdAt: string;
  ttl: number;
}

export interface Token {
  tokenId: string;
  queueId: string;
  number: number;
  status: TokenStatus;
  recalled: boolean;
  name?: string;
  /** Private: NEVER included in public API responses. Normalized as +91<10 digits>. */
  phone?: string;
  lang: Lang;
  issuedBy: 'self' | 'operator';
  joinedAt: string;
  calledAt: string | null;
  servedAt: string | null;
  alertedAt: string | null;
  /** Operator-only SMS delivery outcome (never exposed on public token view). */
  alertDelivery?: AlertDeliveryStatus;
  ttl: number;
}

export type PublicToken = Omit<Token, 'phone' | 'alertDelivery'>;

export interface PublicQueue {
  queueId: string;
  name: string;
  status: QueueStatus;
  nowServing: number;
  waitingCount: number;
  serviceStart: string;
  coldNight: boolean;
  coldLowC: number | null;
  places: WarmPlace[];
}

export interface OperatorTokenRow {
  tokenId: string;
  number: number;
  name?: string;
  phone?: string;
  status: TokenStatus;
  recalled: boolean;
  issuedBy: 'self' | 'operator';
  lang: Lang;
  joinedAt: string;
  calledAt: string | null;
  servedAt: string | null;
  alertedAt: string | null;
  alertDelivery: AlertDeliveryStatus;
}

export interface OperatorTokensResponse {
  queueId: string;
  placeName: string;
  tokens: OperatorTokenRow[];
}

export interface OperatorQueue extends PublicQueue {
  version: number;
  joinKey: string;
  nextNumber: number;
  servedCount: number;
  missedNumbers: number[];
  waitingTokens: Array<{
    number: number;
    name?: string;
    recalled: boolean;
    issuedBy: 'self' | 'operator';
  }>;
  operatorPhone?: string;
  lat?: number;
  lon?: number;
  updatedAt: string;
}

export type EstimateUnavailableReason = 'paused' | 'stale' | null;

export interface EstimateResult {
  secondsPerToken: number;
  estimatedAt: string | null;
  beBackBy: string | null;
  /** Formatted clock string like "about 7:40 am" (null when unavailable). */
  estimatedLabel: string | null;
  /** Formatted clock string like "7:25 am" (null when unavailable). */
  beBackByLabel: string | null;
  unavailableReason: EstimateUnavailableReason;
}

export interface TokenView {
  tokenId: string;
  number: number;
  status: TokenStatus;
  displayState: DisplayTokenState;
  recalled: boolean;
  name?: string;
  /** Safe boolean indicating whether a phone number was saved for SMS (never exposes phone). */
  hasPhone: boolean;
  nowServing: number;
  peopleAhead: number;
  estimatedAt: string | null;
  beBackBy: string | null;
  estimatedLabel: string | null;
  beBackByLabel: string | null;
  estimateUnavailableReason: EstimateUnavailableReason;
  secondsPerToken: number;
  alertedAt: string | null;
  progress: number;
  queue: PublicQueue;
  updatedAt: string;
}

export interface CreateQueueInput {
  name: string;
  serviceStart: string;
  pin: string;
  operatorPhone?: string;
  lat?: number;
  lon?: number;
  places?: WarmPlace[];
}

export interface CreateQueueResponse {
  queueId: string;
  joinKey: string;
  operatorToken: string;
  queue: PublicQueue;
}

export interface LoginResponse {
  operatorToken: string;
  joinKey: string;
}

export interface JoinQueueInput {
  joinKey: string;
  name?: string;
  phone?: string;
  lang?: Lang;
  existingTokenId?: string | null;
}

export interface JoinQueueResponse {
  tokenId: string;
  number: number;
  alreadyJoined: boolean;
}

export interface IssueTokenInput {
  name?: string;
  phone?: string;
  lang?: Lang;
}

export interface IssueTokenResponse {
  tokenId: string;
  number: number;
}

export interface CallNextResponse {
  queueEmpty: boolean;
  nowServing: number;
  calledToken: PublicToken | null;
  alertedTokenIds: string[];
  version: number;
}

export interface RecallResponse {
  recalledToken: PublicToken;
  version: number;
}

export interface ColdCheckResponse {
  coldNight: boolean;
  coldLowC: number | null;
  banner: string | null;
  notifiedOperator: boolean;
}

export interface ApiErrorBody {
  error: string;
  message: string;
}
