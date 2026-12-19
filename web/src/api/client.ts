import type {
  CallNextResponse,
  CreateQueueInput,
  CreateQueueResponse,
  IssueWalkInResponse,
  JoinQueueInput,
  JoinQueueResponse,
  LoginResponse,
  OperatorQueue,
  PublicQueue,
  QueueStatus,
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

export interface BaariApiClient {
  readonly mode: 'mock' | 'real';
  createQueue(input: CreateQueueInput): Promise<CreateQueueResponse>;
  getPublicQueue(queueId: string): Promise<PublicQueue>;
  joinQueue(queueId: string, joinKey: string, input: JoinQueueInput): Promise<JoinQueueResponse>;
  getTokenView(tokenId: string): Promise<TokenView>;
  loginOperator(queueId: string, pin: string): Promise<LoginResponse>;
  getOperatorQueue(queueId: string, operatorToken: string): Promise<OperatorQueue>;
  startServing(queueId: string, operatorToken: string, version: number): Promise<OperatorQueue>;
  callNext(queueId: string, operatorToken: string, version: number): Promise<CallNextResponse>;
  markMissed(
    queueId: string,
    operatorToken: string,
    tokenNumber: number,
    version: number
  ): Promise<OperatorQueue>;
  recallToken(
    queueId: string,
    operatorToken: string,
    tokenNumber: number,
    version: number
  ): Promise<OperatorQueue>;
  issueWalkIn(
    queueId: string,
    operatorToken: string,
    firstName?: string
  ): Promise<IssueWalkInResponse>;
  setQueueStatus(
    queueId: string,
    operatorToken: string,
    status: QueueStatus,
    version: number
  ): Promise<OperatorQueue>;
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
