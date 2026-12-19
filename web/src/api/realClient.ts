import type { ApiErrorBody } from '@shared/types';
import { ApiError, type BaariApiClient } from './client';

const BASE_URL = (
  (import.meta.env.VITE_API_URL as string | undefined) ||
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  ''
).replace(/\/$/, '');

async function request<T>(path: string, init: RequestInit = {}, authToken?: string): Promise<T> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };
  if (authToken) {
    headers.authorization = `Bearer ${authToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Network request failed.');
  }

  if (!res.ok) {
    let body: ApiErrorBody = { error: 'REQUEST_FAILED', message: `HTTP ${res.status}` };
    try {
      body = (await res.json()) as ApiErrorBody;
    } catch {
      /* fallback body */
    }
    throw new ApiError(res.status, body.error, body.message);
  }

  return (await res.json()) as T;
}

export function createRealClient(): BaariApiClient {
  return {
    mode: 'real',
    createQueue(input) {
      return request('/api/queues', { method: 'POST', body: JSON.stringify(input) });
    },
    getPublicQueue(queueId) {
      return request(`/api/queues/${encodeURIComponent(queueId)}`);
    },
    joinQueue(queueId, joinKey, input) {
      return request(`/api/queues/${encodeURIComponent(queueId)}/tokens?k=${encodeURIComponent(joinKey)}`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    getTokenView(tokenId) {
      return request(`/api/tokens/${encodeURIComponent(tokenId)}`);
    },
    loginOperator(queueId, pin) {
      return request(`/api/queues/${encodeURIComponent(queueId)}/login`, {
        method: 'POST',
        body: JSON.stringify({ pin }),
      });
    },
    getOperatorQueue(queueId, operatorToken) {
      return request(`/api/queues/${encodeURIComponent(queueId)}/operator`, {}, operatorToken);
    },
    startServing(queueId, operatorToken, version) {
      return request(
        `/api/queues/${encodeURIComponent(queueId)}/start`,
        { method: 'POST', body: JSON.stringify({ version }) },
        operatorToken
      );
    },
    callNext(queueId, operatorToken, version) {
      return request(
        `/api/queues/${encodeURIComponent(queueId)}/next`,
        { method: 'POST', body: JSON.stringify({ version }) },
        operatorToken
      );
    },
    markMissed(queueId, operatorToken, tokenNumber, version) {
      return request(
        `/api/queues/${encodeURIComponent(queueId)}/tokens/${tokenNumber}/miss`,
        { method: 'POST', body: JSON.stringify({ version }) },
        operatorToken
      );
    },
    recallToken(queueId, operatorToken, tokenNumber, version) {
      return request(
        `/api/queues/${encodeURIComponent(queueId)}/tokens/${tokenNumber}/recall`,
        { method: 'POST', body: JSON.stringify({ version }) },
        operatorToken
      );
    },
    issueWalkIn(queueId, operatorToken, firstName) {
      return request(
        `/api/queues/${encodeURIComponent(queueId)}/walk-in`,
        { method: 'POST', body: JSON.stringify({ firstName }) },
        operatorToken
      );
    },
    setQueueStatus(queueId, operatorToken, status, version) {
      return request(
        `/api/queues/${encodeURIComponent(queueId)}/status`,
        { method: 'PATCH', body: JSON.stringify({ status, version }) },
        operatorToken
      );
    },
  };
}
