import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { CONFIG } from './config.js';

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  };
}

/**
 * HTTP API Lambda entry point (Phase 0 skeleton).
 * Full internal router, validation, auth, and concurrency guards are added in Phase 2.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const path = event.rawPath ?? '/';
  const method = event.requestContext.http.method.toUpperCase();

  if (method === 'GET' && path === '/health') {
    return json(200, {
      ok: true,
      service: 'baari-api',
      config: {
        alertWindow: CONFIG.ALERT_WINDOW,
        pollTokenMs: CONFIG.POLL_TOKEN_MS,
      },
    });
  }

  return json(404, {
    error: 'NOT_FOUND',
    message: `Route ${method} ${path} is not implemented yet.`,
  });
}
