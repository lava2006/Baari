# Baari — Architectural Decisions & Assumptions

> Records every implementation choice and assumption where `docs/PRD.md` does not specify an exact detail.

## 1. Shared Config & Types Without Extra Top-Level Folder
- Place `config.ts`, `types.ts`, and pure domain rules under `api/src/` and import them in `web` via TypeScript/Vite path aliases (`@shared/*`).
- Preserves the exact PRD layout (`/web`, `/api/src`, `/api/src/logic`, `/template.yaml`, `/docs`) with zero duplicated constants or logic.

## 2. Single-Table DynamoDB Design (`baari`)
- Primary key `PK` + `SK`, secondary index `GSI1` on `GSI1PK`, on-demand billing (`PAY_PER_REQUEST`), TTL enabled on `ttl` (48h).
- EventBridge Schedule uses `cron(30 10-17 * * ? *)` UTC = hourly `16:00–23:00 IST`.

## 3. Real Mode Default for Multi-Device Use + `npm run dev:lan`
- **Decision**: `web/src/api/client.ts` defaults to **`real`** mode unless `VITE_API_MODE=mock` is explicitly set.
- **Reason**: Mock mode lives in one browser's `localStorage`, so a phone scanning a QR code can never see a queue created on a laptop.
- **LAN Dev**: `npm run dev:lan` binds both API and Vite to `0.0.0.0`, detects the machine's private IPv4, sets `VITE_PUBLIC_BASE_URL` and `VITE_API_URL`, and enables `ALLOW_LAN_CORS=true` **only in dev** for `10.x`, `172.16-31.x`, and `192.168.x` origins.

## 4. QR Code Reliability & Localhost Guard
- **Decision**: Always render QR with black modules (`#000000`) on a pure white card (`#FFFFFF`), error correction level `Q`, 4-module quiet zone (`marginSize={4}`), and `>= 280px` size on screen even in dark mode. Always display the raw join URL text underneath with **Copy link** and **Share**.
- **Guard**: Whenever the resolved QR host is `localhost` or `127.0.0.1`, Poster and Operator screens show a clear warning banner explaining that phones cannot open `localhost`.

## 5. Operator-Only `GET /queues/{id}/tokens` Endpoint & Safe `hasPhone` Flag
- **Decision**: Add an operator-authenticated endpoint `GET /queues/{id}/tokens` returning `{ queueId, placeName, tokens: [...] }` including `phone` and `alertDelivery` (`sent` | `failed` | `no_phone` | `pending`).
- **Privacy**: Public endpoints (`GET /queues/{id}` and `GET /tokens/{tokenId}`) continue to **never** include `phone`, `pinHash`, or `joinKey`. `TokenView` includes only the safe boolean `hasPhone: boolean` so the token page can kindly remind families without a phone number to keep the page open.

## 6. Real Contact Actions & Honest Automation Claims
- Automatic channels: in-app token-page alert (banner, vibration, chime, optional Notification API) and AWS SNS Transactional SMS (only when `SMS_ENABLED=true`).
- Operator-tap channels (work immediately with zero API registration): `tel:+91...`, `sms:+91...?body=...`, and `https://wa.me/91...?text=...` using the exact PRD templates in English and Hindi (Latin script).
- No automated voice calls are promised or implied.

## 7. Queue Hub Route (`/q/:queueId`) & Consistent Back Navigation
- **Decision**: Add `/q/:queueId` as a calm queue hub linking to **Operator**, **Poster**, **Board**, **Join link**, and **Share**.
- **Back Map**: `/new` → `/`, `/q/:id/join` → `/`, `/t/:tokenId` → stored join link for that queue (or `/`), `/q/:id/operator` / `poster` / `board` → `/q/:id`. Uses history-aware back when internal navigation history exists, falling back cleanly to the mapped parent.

## 8. Healthcare-Grade Visual Redesign (Deep Teal System)
- **Light**: bg `#F6F8FB`, surface `#FFFFFF`, border `#E2E8F0`, ink `#0F172A`, muted `#475569`, primary deep teal `#0F766E` (hover `#115E59`), primary-on `#FFFFFF`.
- **Dark**: bg `#0B1220`, surface `#111A2E`, border `#1E293B`, ink `#F1F5F9`, muted `#94A3B8`, primary `#2DD4BF` with `#042F2E` ink on it.
- **Status Pairs (WCAG AA)**: Waiting `#1D4ED8` on `#EFF6FF` (`#2563EB` border), Get ready `#92400E` on `#FEF3C7`, Your turn `#166534` on `#DCFCE7`, Missed `#991B1B` on `#FEE2E2`, Closed/Paused `#334155` on `#F1F5F9` (with tuned high-contrast dark equivalents). Note: `#2563EB` on `#EFF6FF` is ~4.68:1 AA; using `#1D4ED8` for text gives an even stronger ~6.0:1 ratio while keeping `#2563EB` as the crisp border/icon accent!
- **Warm Accent**: Amber/saffron is reserved strictly for small highlights (e.g. cold-night badge, get-ready pulse indicator), never large areas.

## 9. Bundle Budget & Preact Compat
- Vite aliases `react`/`react-dom` to `preact/compat`, lazily imports the Hindi dictionary (`hi.ts`), and code-splits every route plus `qrcode.react` (`QrCodeBox`).
- `npm run size` enforces Shell `<= 50 KB gz` and Join + Token `<= 80 KB gz`.
