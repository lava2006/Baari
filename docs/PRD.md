# Baari PRD: hold your place without standing in line

Dec 18, 2026 · @Shivaprakash M

## Overview

**Problem.** On winter nights, families sleep on the pavement outside public hospitals because leaving would cost them their place in the morning registration queue.

**Product.** Baari is a no-install web app that turns that physical queue into a numbered one. A guard or volunteer opens tonight’s queue at the gate. Each arriving family scans a QR code and gets a number. They wait somewhere warm, and a text message calls them back when their turn is near.

**Goal of this build.** A working prototype by the hackathon deadline, Sunday 20 December 2026, that runs the full loop on real phones: open a queue, take a number, advance the queue, receive the alert.

## Users and design principles

- **Family member (patient or attendant):** Basic Android phone, low battery, reads Hindi/English. Needs a number that holds their place and a clear time to come back.
- **Gate operator (guard or volunteer):** Standing at a gate at night. Needs to issue numbers fast and one button to advance the queue.
- **Follower (relative elsewhere):** Read-only live link.

Principles: no install/login/typing required; one question per screen; works without a phone (paper slip); Hindi and English from day one; light pages (no images/heavy libs on join & token); collect almost nothing (optional first name + phone, 48h TTL); no false certainty (hide estimate when paused or stale).

## Features

| ID | Feature | Priority |
| --- | --- | --- |
| F1 | Create queue (place name, serving start time, PIN, optional operator phone, location, up to 5 warm places) | P0 |
| F2 | Join by QR (requires `joinKey`, one tap issues next number, optional name/phone) | P0 |
| F3 | Operator-issued number (for someone without a phone; optional phone for SMS) | P0 |
| F4 | Live token page (number, nowServing, peopleAhead, estimate, be-back-by, status, auto-refresh) | P0 |
| F5 | Operator console (Start serving, Call next, Not here, Recall, Issue number, Pause, Close, waiting count) | P0 |
| F6 | Turn-near alert (<= 10 ahead while serving: once-only SMS + sound + vibration + banner) | P0 |
| F7 | Cold-night flag (hourly 16:00–23:00 IST, <= 8 °C forecast low -> banner on join & token + text operator once) | P1 |
| F8 | Warm places (up to 5 nearby: name, walking minutes, note) | P1 |
| F9 | Public board (full-screen Now serving) | P1 |
| F10 | Share link (share button on token page) | P1 |

## Screens (7 routes)

| Route | Screen | Must show |
| --- | --- | --- |
| `/` | Landing | One sentence on what Baari does, "Start a queue" button, language toggle |
| `/new` | Queue setup | Place name, serving start time, PIN. Optional: operator phone, "Use my location", warm places (up to 5) |
| `/q/:queueId/operator` | Operator console | PIN prompt on first visit, nowServing (large), waiting count, Call next (primary, 1s cooldown), Not here, Recall, Issue number (with optional phone), Pause/Resume, Close (confirm) |
| `/q/:queueId/poster` | Gate poster | QR code, place name, 3 steps in Hindi & English, A4 print CSS |
| `/q/:queueId/join?k=:joinKey` | Join | Place name, waiting count, serving start time, cold-night banner, "Take a number", optional name & phone |
| `/t/:tokenId` | Token | My number largest, status, nowServing, peopleAhead, estimated time ("about 7:40 am"), "be back by" time, cold-night banner, warm places, share button |
| `/q/:queueId/board` | Public board | Number being served, full screen |

## Rules and logic

- **Queue status:** `open` (issuing, not yet serving), `serving`, `paused`, `closed`.
- **Token status:** `waiting`, `called`, `served`, `missed` (plus `recalled: boolean`, `issuedBy: 'self' | 'operator'`).
- **Display states on token page:** Waiting, Get ready (waiting + serving + <= 10 ahead: "Come to the gate now"), Your turn (called: "Your turn. Go to the counter."), Done (served: thank-you line and nothing else), Missed ("You were called. Show this number to the operator."), Paused ("Estimate unavailable"), Closed.
- **Call next:** (1) mark current `called` as `served` and record `servedAt`; (2) select lowest-numbered `recalled` waiting token, else lowest-numbered waiting token; (3) mark `called` and set `nowServing`; (4) send alerts; (5) if empty, return empty and change nothing.
- **Not here:** mark current `called` as `missed`, then run steps 2–4.
- **Start serving:** set status to `serving`, then run steps 2–4.
- **People ahead:** count of tokens called before this one, including the currently `called` token. Recalled waiting tokens are ahead of non-recalled waiting tokens.
- **Estimate:** `secondsPerToken` = median gap between last 10 served times (default 120 until 3 served). Before serving: `max(now, serviceStart) + peopleAhead * secondsPerToken`. While serving: `now + peopleAhead * secondsPerToken`. Rounded to 5 minutes ("about 7:40 am"). `beBackBy = estimate - 15 min`, never earlier than `now`. Hide ("Estimate unavailable") when paused, or serving with nobody served for 15 minutes.
- **Alert:** once per token (`!alertedAt`), only while `serving`, `peopleAhead <= 10`.
- **SMS templates (Latin script):**
  - EN: `Baari: Token {number} at {place}. About {ahead} people ahead. Please come to the gate now. {link}`
  - HI: `Baari: Token {number}, {place}. Ab lagbhag {ahead} log aage hain. Kripya abhi gate par aaiye. {link}`
- **Cold-night banner:** `Cold night: low of {low} °C. Wait indoors. Your number holds your place.`

## Constants & Repo Layout

`ALERT_WINDOW = 10`, `DEFAULT_SECONDS_PER_TOKEN = 120`, `COLD_THRESHOLD_C = 8`, `TTL_HOURS = 48`, `POLL_TOKEN_MS = 10000`, `POLL_OPERATOR_MS = 5000`.
Layout: `/web`, `/api/src` (`handler.ts`, `db.ts`, `sms.ts`, `weather.ts`), `/api/src/logic`, `/template.yaml`.

## Data Model (DynamoDB table `baari`) & API

- Queue: `PK = Q#<queueId>`, `SK = META` — `name, serviceStart, status, joinKey, pinHash, nextNumber, nowServing, version, operatorPhone, lat, lon, coldNight, coldLowC, places, createdAt, ttl`
- Token: `PK = Q#<queueId>`, `SK = T#<5-digit zero-padded>`, `GSI1PK = TOKEN#<tokenId>` — `tokenId, number, status, recalled, name, phone, lang, issuedBy, joinedAt, calledAt, servedAt, alertedAt, ttl`
- Phone lock: `PK = Q#<queueId>`, `SK = PH#<phone>` — `tokenId, ttl`
- IDs: `queueId` 6 chars (`A-Z`, `2-9`), `tokenId` 10 URL-safe chars, `joinKey` 8 URL-safe chars. Phones stored as `+91<10 digits>`.
- Endpoints:
  - `POST /queues`
  - `POST /queues/{id}/login` (returns `operatorToken` and `joinKey`)
  - `GET /queues/{id}`
  - `POST /queues/{id}/tokens`
  - `POST /queues/{id}/tokens/issue`
  - `GET /tokens/{tokenId}`
  - `POST /queues/{id}/next`
  - `POST /queues/{id}/missed`
  - `POST /queues/{id}/recall`
  - `POST /queues/{id}/status`
  - `POST /queues/{id}/cold-check`
- Errors: `{ "error": "<code>", "message": "<text>" }` with 400 / 401 / 403 / 404 / 409.
- Public responses never include `phone`, `pinHash`, or `joinKey`.
