import type {
  CallNextResponse,
  ColdCheckResponse,
  CreateQueueInput,
  CreateQueueResponse,
  IssueTokenInput,
  IssueTokenResponse,
  JoinQueueInput,
  JoinQueueResponse,
  LoginResponse,
  OperatorQueue,
  OperatorTokensResponse,
  PublicQueue,
  QueueStatus,
  RecallResponse,
  TokenView,
} from '@shared/types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Baari API contract (docs/PRD.md + operator-only GET /queues/{id}/tokens).
 * Defaults to `real` so shared/multi-device flows always work across phones.
 * Opt into browser-only mock mode explicitly with `VITE_API_MODE=mock`.
 */
export interface BaariApiClient {
  readonly mode: 'mock' | 'real';
  createQueue(input: CreateQueueInput): Promise<CreateQueueResponse>;
  login(queueId: string, pin: string): Promise<LoginResponse>;
  getQueue(queueId: string): Promise<PublicQueue>;
  getOperatorQueue(queueId: string, operatorToken: string): Promise<OperatorQueue>;
  getOperatorTokens(queueId: string, operatorToken: string): Promise<OperatorTokensResponse>;
  joinQueue(queueId: string, input: JoinQueueInput): Promise<JoinQueueResponse>;
  issueToken(
    queueId: string,
    operatorToken: string,
    input: IssueTokenInput
  ): Promise<IssueTokenResponse>;
  getToken(tokenId: string): Promise<TokenView>;
  callNext(queueId: string, operatorToken: string, version: number): Promise<CallNextResponse>;
  markMissed(queueId: string, operatorToken: string, version: number): Promise<CallNextResponse>;
  recall(
    queueId: string,
    operatorToken: string,
    number: number,
    version: number
  ): Promise<RecallResponse>;
  setStatus(
    queueId: string,
    operatorToken: string,
    status: Exclude<QueueStatus, 'open'>,
    version: number
  ): Promise<PublicQueue>;
  coldCheck(queueId: string, operatorToken: string): Promise<ColdCheckResponse>;
}

const API_MODE = (import.meta.env.VITE_API_MODE as string | undefined) === 'mock' ? 'mock' : 'real';

let cachedClient: BaariApiClient | null = null;

export async function getApiClient(): Promise<BaariApiClient> {
  if (cachedClient) return cachedClient;
  if (API_MODE === 'mock') {
    const mod = await import('./mockClient');
    cachedClient = mod.createMockClient();
  } else {
    const mod = await import('./realClient');
    cachedClient = mod.createRealClient();
  }
  return cachedClient;
}

export function isMockMode(): boolean {
  return API_MODE === 'mock';
}
