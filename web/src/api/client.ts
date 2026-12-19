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
 * Exact 11-endpoint Baari API contract (docs/PRD.md).
 * Switch between mock (browser) and real (AWS HTTP API) via VITE_API_MODE=mock|real.
 */
export interface BaariApiClient {
  readonly mode: 'mock' | 'real';
  createQueue(input: CreateQueueInput): Promise<CreateQueueResponse>;
  login(queueId: string, pin: string): Promise<LoginResponse>;
  getQueue(queueId: string): Promise<PublicQueue>;
  getOperatorQueue(queueId: string, operatorToken: string): Promise<OperatorQueue>;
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

const API_MODE = (import.meta.env.VITE_API_MODE as string | undefined) === 'real' ? 'real' : 'mock';

let cachedClient: BaariApiClient | null = null;

export async function getApiClient(): Promise<BaariApiClient> {
  if (cachedClient) return cachedClient;
  if (API_MODE === 'real') {
    const mod = await import('./realClient');
    cachedClient = mod.createRealClient();
  } else {
    const mod = await import('./mockClient');
    cachedClient = mod.createMockClient();
  }
  return cachedClient;
}

export function isMockMode(): boolean {
  return API_MODE === 'mock';
}
