import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import {
  constantTimeStringEqual,
  createInMemoryRateLimiter,
  hashPin,
  issueOperatorToken,
  verifyOperatorToken,
  verifyPin,
  type RateLimiter,
} from './auth.js';
import { CONFIG } from './config.js';
import { createInMemoryStore, StoreError, type BaariStore } from './db.js';
import {
  buildTurnNearSms,
  callNext,
  computeEstimate,
  computeTurnProgress,
  countWaiting,
  deriveTokenViewState,
  formatColdNightBanner,
  generateJoinKey,
  generateQueueId,
  generateTokenId,
  markMissedAndCallNext,
  nextServiceStartIso,
  normalizeIndianPhone,
  peopleAhead,
  recallToken,
  sortWaitingQueue,
  startServing,
  ttlFromNow,
} from './logic/index.js';
import { createSmsSenderFromEnv, type SmsSender } from './sms.js';
import type {
  AlertDeliveryStatus,
  Lang,
  OperatorQueue,
  OperatorTokenRow,
  OperatorTokensResponse,
  PublicQueue,
  PublicToken,
  QueueStatus,
  Token,
  TokenView,
  WarmPlace,
} from './types.js';
import { createOpenMeteoWeatherClient, type WeatherClient } from './weather.js';

export interface AppDeps {
  store: BaariStore;
  sms: SmsSender;
  weather: WeatherClient;
  signingSecret: string;
  allowedOrigins: string[];
  allowLanCors?: boolean;
  publicBaseUrl: string;
  rateLimiter: RateLimiter;
  nowFn?: () => Date;
}

const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
  'http://localhost:4173',
];

const PRIVATE_IPV4_ORIGIN_RE =
  /^https?:\/\/(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(?::\d{1,5})?$/;

function structuredLog(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, unknown> = {}
): void {
  // Never log phone numbers, PINs, joinKeys, or secrets.
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, event, ...meta }));
}

export function isAllowedOrigin(
  requestOrigin: string | undefined,
  allowedOrigins: string[],
  allowLanCors = false
): boolean {
  if (!requestOrigin) return false;
  if (allowedOrigins.includes('*')) return true;
  if (allowedOrigins.includes(requestOrigin)) return true;
  if (requestOrigin.endsWith('.amplifyapp.com')) return true;
  if (allowLanCors && PRIVATE_IPV4_ORIGIN_RE.test(requestOrigin)) return true;
  return false;
}

function resolveCorsOrigin(
  requestOrigin: string | undefined,
  allowedOrigins: string[],
  allowLanCors: boolean
): string | null {
  return isAllowedOrigin(requestOrigin, allowedOrigins, allowLanCors) ? (requestOrigin ?? null) : null;
}

function makeResponse(
  statusCode: number,
  body: unknown,
  corsOrigin: string | null
): APIGatewayProxyResultV2 {
  const headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  };
  if (corsOrigin) {
    headers['access-control-allow-origin'] = corsOrigin;
    headers['access-control-allow-headers'] = 'Content-Type, Authorization';
    headers['access-control-allow-methods'] = 'GET, POST, OPTIONS';
    headers['vary'] = 'Origin';
  }
  return {
    statusCode,
    headers,
    body: body === null ? '' : JSON.stringify(body),
  };
}

function errResp(
  statusCode: number,
  error: string,
  message: string,
  corsOrigin: string | null
): APIGatewayProxyResultV2 {
  return makeResponse(statusCode, { error, message }, corsOrigin);
}

function parseJsonBody(event: APIGatewayProxyEventV2): Record<string, unknown> | null {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function getHeader(event: APIGatewayProxyEventV2, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(event.headers ?? {})) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

function getBearerToken(event: APIGatewayProxyEventV2): string | null {
  const auth = getHeader(event, 'authorization');
  if (!auth) return null;
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return match && match[1] ? match[1].trim() : null;
}

function getClientIp(event: APIGatewayProxyEventV2): string {
  return event.requestContext.http.sourceIp || getHeader(event, 'x-forwarded-for') || 'local';
}

function toPublicToken(t: Token): PublicToken {
  const { phone: _phone, alertDelivery: _alertDelivery, ...pub } = t;
  void _phone;
  void _alertDelivery;
  return pub;
}

function toPublicQueue(
  q: {
    queueId: string;
    name: string;
    status: QueueStatus;
    nowServing: number;
    serviceStart: string;
    coldNight: boolean;
    coldLowC: number | null;
    places: WarmPlace[];
  },
  tokens: readonly Token[]
): PublicQueue {
  return {
    queueId: q.queueId,
    name: q.name,
    status: q.status,
    nowServing: q.nowServing,
    waitingCount: countWaiting(tokens),
    serviceStart: q.serviceStart,
    coldNight: q.coldNight,
    coldLowC: q.coldLowC,
    places: q.places,
  };
}

function validateWarmPlaces(raw: unknown): WarmPlace[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return null;
  const out: WarmPlace[] = [];
  for (const item of raw.slice(0, 5)) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    if (typeof rec.name !== 'string' || rec.name.trim().length === 0) return null;
    if (
      typeof rec.walkingMinutes !== 'number' ||
      !Number.isFinite(rec.walkingMinutes) ||
      rec.walkingMinutes < 0
    ) {
      return null;
    }
    out.push({
      name: rec.name.trim().slice(0, 80),
      walkingMinutes: Math.max(1, Math.round(rec.walkingMinutes)),
      note:
        typeof rec.note === 'string' && rec.note.trim().length > 0
          ? rec.note.trim().slice(0, 140)
          : undefined,
    });
  }
  return out;
}

function parseLang(raw: unknown): Lang {
  return raw === 'hi' ? 'hi' : 'en';
}

function resolveAlertDelivery(t: Token): AlertDeliveryStatus {
  if (t.alertDelivery && t.alertDelivery !== 'pending') return t.alertDelivery;
  if (!t.phone) return 'no_phone';
  return t.alertedAt ? 'sent' : 'pending';
}

async function dispatchAlertsBestEffort(
  deps: AppDeps,
  queueId: string,
  placeName: string,
  alertedTokens: readonly Token[],
  allTokensAfter: readonly Token[],
  nowIso: string
): Promise<string[]> {
  const claimedIds: string[] = [];
  for (const tok of alertedTokens) {
    const claimed = await deps.store.claimTokenAlert(queueId, tok.number, nowIso);
    if (!claimed) continue;
    claimedIds.push(tok.tokenId);
    if (!tok.phone) {
      await deps.store.recordTokenAlertDelivery(queueId, tok.number, 'no_phone');
      continue;
    }
    const ahead = peopleAhead(allTokensAfter, tok.tokenId);
    const link = `${deps.publicBaseUrl.replace(/\/$/, '')}/t/${tok.tokenId}`;
    const smsBody = buildTurnNearSms({
      lang: tok.lang,
      tokenNumber: tok.number,
      place: placeName,
      peopleAhead: ahead,
      link,
    });
    try {
      await deps.sms.send({ to: tok.phone, body: smsBody });
      await deps.store.recordTokenAlertDelivery(queueId, tok.number, 'sent');
    } catch (err) {
      await deps.store.recordTokenAlertDelivery(queueId, tok.number, 'failed');
      structuredLog('warn', 'sms_send_failed', {
        queueId,
        tokenNumber: tok.number,
        reason: err instanceof Error ? err.message : 'unknown',
      });
    }
  }
  return claimedIds;
}

export function createAppHandler(deps: AppDeps) {
  const nowFn = deps.nowFn ?? (() => new Date());
  const allowLanCors = Boolean(deps.allowLanCors);

  function requireOperator(event: APIGatewayProxyEventV2, queueId: string): boolean {
    const bearer = getBearerToken(event);
    if (!bearer) return false;
    return verifyOperatorToken(bearer, deps.signingSecret, queueId, nowFn().getTime()) !== null;
  }

  return async function handle(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
    const method = (event.requestContext.http.method || 'GET').toUpperCase();
    const rawPath = event.rawPath || '/';
    const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
    const reqOrigin = getHeader(event, 'origin');
    const corsOrigin = resolveCorsOrigin(reqOrigin, deps.allowedOrigins, allowLanCors);

    if (method === 'OPTIONS') {
      return makeResponse(204, null, corsOrigin);
    }

    if (method === 'GET' && path === '/health') {
      return makeResponse(
        200,
        {
          ok: true,
          service: 'baari-api',
          smsEnabled: process.env.SMS_ENABLED === 'true',
          config: {
            alertWindow: CONFIG.ALERT_WINDOW,
            defaultSecondsPerToken: CONFIG.DEFAULT_SECONDS_PER_TOKEN,
            coldThresholdC: CONFIG.COLD_THRESHOLD_C,
            ttlHours: CONFIG.TTL_HOURS,
            pollTokenMs: CONFIG.POLL_TOKEN_MS,
            pollOperatorMs: CONFIG.POLL_OPERATOR_MS,
          },
        },
        corsOrigin
      );
    }

    try {
      // 1. POST /queues
      if (method === 'POST' && path === '/queues') {
        const body = parseJsonBody(event);
        if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);

        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const serviceStartRaw = typeof body.serviceStart === 'string' ? body.serviceStart.trim() : '';
        const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
        if (name.length < 2 || name.length > 120) {
          return errResp(400, 'BAD_NAME', 'Place name must be 2–120 characters.', corsOrigin);
        }
        if (!serviceStartRaw) {
          return errResp(400, 'BAD_SERVICE_START', 'Serving start time is required.', corsOrigin);
        }
        if (!/^\d{4}$/.test(pin)) {
          return errResp(400, 'BAD_PIN', 'PIN must be exactly 4 digits.', corsOrigin);
        }

        let operatorPhone: string | undefined;
        if (typeof body.operatorPhone === 'string' && body.operatorPhone.trim().length > 0) {
          const norm = normalizeIndianPhone(body.operatorPhone);
          if (!norm) {
            return errResp(400, 'BAD_PHONE', 'Enter a valid 10-digit Indian mobile number.', corsOrigin);
          }
          operatorPhone = norm;
        }

        const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : undefined;
        const lon = typeof body.lon === 'number' && Number.isFinite(body.lon) ? body.lon : undefined;
        const places = validateWarmPlaces(body.places);
        if (places === null) {
          return errResp(
            400,
            'BAD_PLACES',
            'Warm places must be an array of up to 5 items with name and walkingMinutes.',
            corsOrigin
          );
        }

        const now = nowFn();
        const queueId = generateQueueId();
        const joinKey = generateJoinKey();
        const queue = {
          queueId,
          name,
          serviceStart: nextServiceStartIso(serviceStartRaw, now),
          status: 'open' as QueueStatus,
          joinKey,
          pinHash: hashPin(pin),
          nextNumber: 1,
          nowServing: 0,
          version: 1,
          operatorPhone,
          lat,
          lon,
          coldNight: false,
          coldLowC: null,
          places,
          createdAt: now.toISOString(),
          ttl: ttlFromNow(now),
          coldOperatorAlertedAt: null,
        };

        await deps.store.createQueue(queue);
        const operatorToken = issueOperatorToken(queueId, deps.signingSecret, now.getTime());
        structuredLog('info', 'queue_created', {
          queueId,
          hasLocation: lat !== undefined && lon !== undefined,
        });

        return makeResponse(
          201,
          {
            queueId,
            joinKey,
            operatorToken,
            queue: toPublicQueue(queue, []),
          },
          corsOrigin
        );
      }

      // Route matcher for /queues/{id}[/...]
      const qMatch = /^\/queues\/([A-Za-z0-9_-]{4,20})(\/.+)?$/.exec(path);
      if (qMatch && qMatch[1]) {
        const queueId = qMatch[1];
        const sub = qMatch[2] || '';

        // 2. POST /queues/{id}/login
        if (method === 'POST' && sub === '/login') {
          const ip = getClientIp(event);
          if (!deps.rateLimiter.allow(`login:${ip}:${queueId}`, 5, 2 * 60_000, nowFn().getTime())) {
            return errResp(429, 'LOCKED_OUT', 'Too many login attempts. Please wait 2 minutes.', corsOrigin);
          }

          const body = parseJsonBody(event);
          if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);
          const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
          if (!/^\d{4}$/.test(pin)) {
            return errResp(400, 'BAD_PIN', 'PIN must be exactly 4 digits.', corsOrigin);
          }

          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          if (!verifyPin(pin, q.pinHash)) {
            return errResp(401, 'BAD_PIN', 'Incorrect PIN.', corsOrigin);
          }

          const operatorToken = issueOperatorToken(queueId, deps.signingSecret, nowFn().getTime());
          structuredLog('info', 'operator_login', { queueId });
          return makeResponse(200, { operatorToken, joinKey: q.joinKey }, corsOrigin);
        }

        // 3. GET /queues/{id} (public summary; adds operator fields ONLY with valid operator bearer)
        if (method === 'GET' && sub === '') {
          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          const tokens = await deps.store.listQueueTokens(queueId);
          const pub = toPublicQueue(q, tokens);

          if (requireOperator(event, queueId)) {
            const waitingOrdered = sortWaitingQueue(tokens).map((t) => ({
              number: t.number,
              name: t.name,
              recalled: t.recalled,
              issuedBy: t.issuedBy,
            }));
            const missedNumbers = tokens
              .filter((t) => t.status === 'missed')
              .map((t) => t.number)
              .sort((a, b) => a - b);
            const opView: OperatorQueue = {
              ...pub,
              version: q.version,
              joinKey: q.joinKey,
              nextNumber: q.nextNumber,
              servedCount: tokens.filter((t) => t.status === 'served').length,
              missedNumbers,
              waitingTokens: waitingOrdered,
              updatedAt: nowFn().toISOString(),
            };
            return makeResponse(200, opView, corsOrigin);
          }

          // Public response NEVER includes phone, pinHash, or joinKey.
          return makeResponse(200, pub, corsOrigin);
        }

        // 3b. GET /queues/{id}/tokens (OPERATOR-ONLY: includes phone & alertDelivery for Contact & Alerts)
        if (method === 'GET' && sub === '/tokens') {
          if (!requireOperator(event, queueId)) {
            return errResp(401, 'UNAUTHORIZED', 'Valid operator token required.', corsOrigin);
          }
          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          const tokens = await deps.store.listQueueTokens(queueId);
          const rows: OperatorTokenRow[] = tokens.map((t) => ({
            tokenId: t.tokenId,
            number: t.number,
            name: t.name,
            phone: t.phone,
            status: t.status,
            recalled: t.recalled,
            issuedBy: t.issuedBy,
            lang: t.lang,
            joinedAt: t.joinedAt,
            calledAt: t.calledAt,
            servedAt: t.servedAt,
            alertedAt: t.alertedAt,
            alertDelivery: resolveAlertDelivery(t),
          }));
          const payload: OperatorTokensResponse = {
            queueId: q.queueId,
            placeName: q.name,
            tokens: rows,
          };
          return makeResponse(200, payload, corsOrigin);
        }

        // 4. POST /queues/{id}/tokens (join by QR, requires joinKey in body)
        if (method === 'POST' && sub === '/tokens') {
          const body = parseJsonBody(event);
          if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);

          const joinKey = typeof body.joinKey === 'string' ? body.joinKey.trim() : '';
          if (!joinKey) {
            return errResp(403, 'BAD_JOIN_KEY', 'A valid join key is required.', corsOrigin);
          }

          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          if (!constantTimeStringEqual(joinKey, q.joinKey)) {
            return errResp(403, 'BAD_JOIN_KEY', 'This QR link key is not valid.', corsOrigin);
          }

          const ip = getClientIp(event);
          if (!deps.rateLimiter.allow(`tokens:${ip}:${queueId}`, 20, 60_000, nowFn().getTime())) {
            return errResp(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment.', corsOrigin);
          }

          let phone: string | undefined;
          if (typeof body.phone === 'string' && body.phone.trim().length > 0) {
            const norm = normalizeIndianPhone(body.phone);
            if (!norm) {
              return errResp(400, 'BAD_PHONE', 'Enter a valid 10-digit Indian mobile number.', corsOrigin);
            }
            phone = norm;
          }

          const existingTokenId =
            typeof body.existingTokenId === 'string' && body.existingTokenId.trim().length > 0
              ? body.existingTokenId.trim()
              : null;
          if (existingTokenId) {
            const existing = await deps.store.getTokenById(existingTokenId);
            if (existing && existing.queueId === queueId) {
              return makeResponse(
                200,
                { tokenId: existing.tokenId, number: existing.number, alreadyJoined: true },
                corsOrigin
              );
            }
          }

          const now = nowFn();
          const name =
            typeof body.name === 'string' && body.name.trim().length > 0
              ? body.name.trim().slice(0, 60)
              : undefined;
          const result = await deps.store.issueTokenAtomic({
            queueId,
            tokenId: generateTokenId(),
            name,
            phone,
            lang: parseLang(body.lang),
            issuedBy: 'self',
            joinedAt: now.toISOString(),
            ttl: ttlFromNow(now),
          });
          structuredLog('info', 'token_joined', {
            queueId,
            number: result.token.number,
            alreadyJoined: result.alreadyJoined,
          });

          return makeResponse(
            result.alreadyJoined ? 200 : 201,
            {
              tokenId: result.token.tokenId,
              number: result.token.number,
              alreadyJoined: result.alreadyJoined,
            },
            corsOrigin
          );
        }

        // 5. POST /queues/{id}/tokens/issue (operator issued paper slip)
        if (method === 'POST' && sub === '/tokens/issue') {
          if (!requireOperator(event, queueId)) {
            return errResp(401, 'UNAUTHORIZED', 'Valid operator token required.', corsOrigin);
          }
          const body = parseJsonBody(event);
          if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);

          let phone: string | undefined;
          if (typeof body.phone === 'string' && body.phone.trim().length > 0) {
            const norm = normalizeIndianPhone(body.phone);
            if (!norm) {
              return errResp(400, 'BAD_PHONE', 'Enter a valid 10-digit Indian mobile number.', corsOrigin);
            }
            phone = norm;
          }

          const now = nowFn();
          const name =
            typeof body.name === 'string' && body.name.trim().length > 0
              ? body.name.trim().slice(0, 60)
              : undefined;
          const result = await deps.store.issueTokenAtomic({
            queueId,
            tokenId: generateTokenId(),
            name,
            phone,
            lang: parseLang(body.lang),
            issuedBy: 'operator',
            joinedAt: now.toISOString(),
            ttl: ttlFromNow(now),
          });
          structuredLog('info', 'token_issued_operator', { queueId, number: result.token.number });
          return makeResponse(
            201,
            { tokenId: result.token.tokenId, number: result.token.number },
            corsOrigin
          );
        }

        // 6. POST /queues/{id}/next
        if (method === 'POST' && sub === '/next') {
          if (!requireOperator(event, queueId)) {
            return errResp(401, 'UNAUTHORIZED', 'Valid operator token required.', corsOrigin);
          }
          const body = parseJsonBody(event);
          if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);
          const expectedVersion = body.version;
          if (typeof expectedVersion !== 'number' || !Number.isInteger(expectedVersion)) {
            return errResp(400, 'BAD_VERSION', 'Numeric queue version is required.', corsOrigin);
          }

          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          if (q.version !== expectedVersion) {
            return errResp(409, 'VERSION_CONFLICT', 'Queue was updated elsewhere.', corsOrigin);
          }

          const now = nowFn();
          const nowIso = now.toISOString();
          const tokens = await deps.store.listQueueTokens(queueId);
          const outcome = q.status === 'open' ? startServing(q, tokens, now) : callNext(q, tokens, now);

          if (!outcome.queueEmpty) {
            // Defer setting alertedAt until atomic claimTokenAlert executes below so SMS sends at most once.
            const alertNums = new Set(outcome.alertedTokens.map((t) => t.number));
            const tokensToPersist = outcome.tokens.map((t) =>
              alertNums.has(t.number) ? { ...t, alertedAt: null } : t
            );
            await deps.store.commitQueueTransition({
              queueId,
              expectedVersion,
              nextQueue: { ...q, ...outcome.queue },
              updatedTokens: tokensToPersist,
            });
          }

          const alertedIds = await dispatchAlertsBestEffort(
            deps,
            queueId,
            q.name,
            outcome.alertedTokens,
            outcome.tokens,
            nowIso
          );

          structuredLog('info', 'queue_next', {
            queueId,
            queueEmpty: outcome.queueEmpty,
            nowServing: outcome.queue.nowServing,
            alertsSent: alertedIds.length,
          });

          return makeResponse(
            200,
            {
              queueEmpty: outcome.queueEmpty,
              nowServing: outcome.queue.nowServing,
              calledToken: outcome.calledToken ? toPublicToken(outcome.calledToken) : null,
              alertedTokenIds: alertedIds,
              version: outcome.queue.version,
            },
            corsOrigin
          );
        }

        // 7. POST /queues/{id}/missed
        if (method === 'POST' && sub === '/missed') {
          if (!requireOperator(event, queueId)) {
            return errResp(401, 'UNAUTHORIZED', 'Valid operator token required.', corsOrigin);
          }
          const body = parseJsonBody(event);
          if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);
          const expectedVersion = body.version;
          if (typeof expectedVersion !== 'number' || !Number.isInteger(expectedVersion)) {
            return errResp(400, 'BAD_VERSION', 'Numeric queue version is required.', corsOrigin);
          }

          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          if (q.version !== expectedVersion) {
            return errResp(409, 'VERSION_CONFLICT', 'Queue was updated elsewhere.', corsOrigin);
          }

          const now = nowFn();
          const nowIso = now.toISOString();
          const tokens = await deps.store.listQueueTokens(queueId);
          const outcome = markMissedAndCallNext(q, tokens, now);

          const alertNums = new Set(outcome.alertedTokens.map((t) => t.number));
          const tokensToPersist = outcome.tokens.map((t) =>
            alertNums.has(t.number) ? { ...t, alertedAt: null } : t
          );

          await deps.store.commitQueueTransition({
            queueId,
            expectedVersion,
            nextQueue: { ...q, ...outcome.queue },
            updatedTokens: tokensToPersist,
          });

          const alertedIds = await dispatchAlertsBestEffort(
            deps,
            queueId,
            q.name,
            outcome.alertedTokens,
            outcome.tokens,
            nowIso
          );

          structuredLog('info', 'queue_missed', {
            queueId,
            queueEmpty: outcome.queueEmpty,
            nowServing: outcome.queue.nowServing,
          });

          return makeResponse(
            200,
            {
              queueEmpty: outcome.queueEmpty,
              nowServing: outcome.queue.nowServing,
              calledToken: outcome.calledToken ? toPublicToken(outcome.calledToken) : null,
              alertedTokenIds: alertedIds,
              version: outcome.queue.version,
            },
            corsOrigin
          );
        }

        // 8. POST /queues/{id}/recall
        if (method === 'POST' && sub === '/recall') {
          if (!requireOperator(event, queueId)) {
            return errResp(401, 'UNAUTHORIZED', 'Valid operator token required.', corsOrigin);
          }
          const body = parseJsonBody(event);
          if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);
          const tokenNumber = body.number;
          const expectedVersion = body.version;
          if (typeof tokenNumber !== 'number' || !Number.isInteger(tokenNumber) || tokenNumber <= 0) {
            return errResp(400, 'BAD_NUMBER', 'Valid positive token number is required.', corsOrigin);
          }
          if (typeof expectedVersion !== 'number' || !Number.isInteger(expectedVersion)) {
            return errResp(400, 'BAD_VERSION', 'Numeric queue version is required.', corsOrigin);
          }

          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          if (q.version !== expectedVersion) {
            return errResp(409, 'VERSION_CONFLICT', 'Queue was updated elsewhere.', corsOrigin);
          }

          const tokens = await deps.store.listQueueTokens(queueId);
          const res = recallToken(q, tokens, tokenNumber);
          if (!res.recalledToken) {
            return errResp(404, 'NOT_FOUND', 'Missed token number not found.', corsOrigin);
          }

          await deps.store.commitQueueTransition({
            queueId,
            expectedVersion,
            nextQueue: { ...q, ...res.queue },
            updatedTokens: [res.recalledToken],
          });

          structuredLog('info', 'token_recalled', { queueId, number: tokenNumber });
          return makeResponse(
            200,
            { recalledToken: toPublicToken(res.recalledToken), version: res.queue.version },
            corsOrigin
          );
        }

        // 9. POST /queues/{id}/status
        if (method === 'POST' && sub === '/status') {
          if (!requireOperator(event, queueId)) {
            return errResp(401, 'UNAUTHORIZED', 'Valid operator token required.', corsOrigin);
          }
          const body = parseJsonBody(event);
          if (!body) return errResp(400, 'BAD_JSON', 'Request body must be valid JSON.', corsOrigin);
          const rawStatus = body.status;
          const expectedVersion = body.version;
          if (rawStatus !== 'serving' && rawStatus !== 'paused' && rawStatus !== 'closed') {
            return errResp(400, 'BAD_STATUS', 'Status must be serving, paused, or closed.', corsOrigin);
          }
          const status: QueueStatus = rawStatus;
          if (typeof expectedVersion !== 'number' || !Number.isInteger(expectedVersion)) {
            return errResp(400, 'BAD_VERSION', 'Numeric queue version is required.', corsOrigin);
          }

          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);
          if (q.version !== expectedVersion) {
            return errResp(409, 'VERSION_CONFLICT', 'Queue was updated elsewhere.', corsOrigin);
          }

          const updatedQueue = { ...q, status, version: q.version + 1 };
          await deps.store.commitQueueTransition({
            queueId,
            expectedVersion,
            nextQueue: updatedQueue,
            updatedTokens: [],
          });

          const tokens = await deps.store.listQueueTokens(queueId);
          structuredLog('info', 'queue_status_changed', { queueId, status });
          return makeResponse(200, toPublicQueue(updatedQueue, tokens), corsOrigin);
        }

        // 10. POST /queues/{id}/cold-check
        if (method === 'POST' && sub === '/cold-check') {
          if (!requireOperator(event, queueId)) {
            return errResp(401, 'UNAUTHORIZED', 'Valid operator token required.', corsOrigin);
          }
          const q = await deps.store.getQueue(queueId);
          if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);

          const lat = q.lat ?? Number(process.env.WEATHER_LAT || '28.5672');
          const lon = q.lon ?? Number(process.env.WEATHER_LON || '77.2100');
          const snap = await deps.weather.getForecastLowC(lat, lon);
          let notifiedOperator = false;
          let banner: string | null = null;

          if (snap.isColdNight) {
            banner = formatColdNightBanner(snap.lowC);
            const shouldNotify = await deps.store.markColdNight(queueId, snap.lowC, nowFn().toISOString());
            if (shouldNotify && q.operatorPhone) {
              try {
                await deps.sms.send({
                  to: q.operatorPhone,
                  body: `Baari: Cold night (${snap.lowC} C) at ${q.name}. Consider opening the queue early.`,
                });
                notifiedOperator = true;
              } catch (err) {
                structuredLog('warn', 'cold_sms_failed', {
                  queueId,
                  reason: err instanceof Error ? err.message : 'unknown',
                });
              }
            }
          }

          structuredLog('info', 'cold_check', { queueId, lowC: snap.lowC, coldNight: snap.isColdNight });
          return makeResponse(
            200,
            {
              coldNight: snap.isColdNight,
              coldLowC: snap.lowC,
              banner,
              notifiedOperator,
            },
            corsOrigin
          );
        }
      }

      // 11. GET /tokens/{tokenId}
      const tokMatch = /^\/tokens\/([A-Za-z0-9_-]{4,24})$/.exec(path);
      if (method === 'GET' && tokMatch && tokMatch[1]) {
        const tokenId = tokMatch[1];
        const tok = await deps.store.getTokenById(tokenId);
        if (!tok) return errResp(404, 'NOT_FOUND', 'Token not found.', corsOrigin);

        const q = await deps.store.getQueue(tok.queueId);
        if (!q) return errResp(404, 'NOT_FOUND', 'Queue not found.', corsOrigin);

        const tokens = await deps.store.listQueueTokens(q.queueId);
        const ahead = peopleAhead(tokens, tok.tokenId);
        const displayState = deriveTokenViewState(q.status, tok, ahead);
        const waitingCount = countWaiting(tokens);
        const now = nowFn();
        const est = computeEstimate({
          queueStatus: q.status,
          serviceStart: q.serviceStart,
          peopleAhead: ahead,
          tokens,
          now,
        });

        const view: TokenView = {
          tokenId: tok.tokenId,
          number: tok.number,
          status: tok.status,
          displayState,
          recalled: tok.recalled,
          name: tok.name,
          hasPhone: Boolean(tok.phone),
          nowServing: q.nowServing,
          peopleAhead: ahead,
          estimatedAt: est.estimatedAt,
          beBackBy: est.beBackBy,
          estimatedLabel: est.estimatedLabel,
          beBackByLabel: est.beBackByLabel,
          estimateUnavailableReason: est.unavailableReason,
          secondsPerToken: est.secondsPerToken,
          alertedAt: tok.alertedAt,
          progress: computeTurnProgress(displayState, ahead, waitingCount),
          queue: toPublicQueue(q, tokens),
          updatedAt: now.toISOString(),
        };

        // Public token response NEVER includes phone, pinHash, or joinKey.
        return makeResponse(200, view, corsOrigin);
      }

      return errResp(404, 'NOT_FOUND', `Route ${method} ${path} not found.`, corsOrigin);
    } catch (err) {
      if (err instanceof StoreError) {
        if (err.code === 'QUEUE_CLOSED' || err.code === 'VERSION_CONFLICT') {
          return errResp(409, err.code, err.message, corsOrigin);
        }
        if (err.code === 'NOT_FOUND') {
          return errResp(404, err.code, err.message, corsOrigin);
        }
      }
      structuredLog('error', 'unhandled_error', {
        path,
        method,
        reason: err instanceof Error ? err.message : 'unknown',
      });
      return errResp(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.', corsOrigin);
    }
  };
}

function buildDefaultDeps(): AppDeps {
  const envOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    store: createInMemoryStore(),
    sms: createSmsSenderFromEnv(),
    weather: createOpenMeteoWeatherClient(),
    signingSecret: process.env.SIGNING_SECRET || 'local-dev-signing-secret-change-in-prod',
    allowedOrigins: envOrigins.length > 0 ? [...DEFAULT_ORIGINS, ...envOrigins] : DEFAULT_ORIGINS,
    allowLanCors: process.env.ALLOW_LAN_CORS === 'true',
    publicBaseUrl: process.env.PUBLIC_BASE_URL || 'http://localhost:5173',
    rateLimiter: createInMemoryRateLimiter(),
  };
}

export const defaultDeps = buildDefaultDeps();
export const handler = createAppHandler(defaultDeps);
