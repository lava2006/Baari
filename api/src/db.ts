import type { Queue, Token } from './types.js';

/**
 * Storage adapter interface.
 * Concrete DynamoDB and InMemory implementations are built in Phase 2.
 */
export interface BaariStore {
  getQueue(queueId: string): Promise<Queue | null>;
  getToken(tokenId: string): Promise<Token | null>;
}

export function createStoreStub(): BaariStore {
  return {
    async getQueue() {
      return null;
    },
    async getToken() {
      return null;
    },
  };
}
