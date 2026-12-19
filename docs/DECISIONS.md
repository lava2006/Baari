# Baari — Architectural Decisions & Assumptions

> This document records every implementation choice and assumption where the PRD does not dictate an exact detail or where reconciliation is pending.

## 0. Pending PRD Reconciliation
- **Status**: `Baari_PRD_hold_your_place_without_standing_in_line.docx` was not present in `d:\Baari` or `.user_uploaded` during Phase 0.
- **Action**: Phase 0 uses only the exact requirements given directly in the user prompts (stack, repo layout, constants, design bar, SAM skeleton). Once the `.docx` PRD is provided, every endpoint, status code, DynamoDB key pattern, feature F7–F10, and the 3-minute demo timeline must be reconciled before Phase 1 locks down domain logic and API contracts.

## 1. Shared Config & Types Without Extra Top-Level Folder
- **Decision**: Place `config.ts` and `types.ts` under `api/src/` and import them in `web` via TypeScript/Vite path aliases (`@shared/config` and `@shared/types`).
- **Reason**: Preserves the exact required repo layout (`/web`, `/api/src`, `/api/src/logic`, `/template.yaml`, `/docs`) while guaranteeing a single source of truth for constants and domain types with zero duplication.
- **Constraint**: `api/src/config.ts` and `api/src/types.ts` must never import Node.js built-ins so browser bundles stay clean and small.

## 2. Single-Table DynamoDB Design (`baari`)
- **Decision**: Primary key `PK` (string) + `SK` (string), secondary index `GSI1` with `GSI1PK` (string) + `GSI1SK` (string), on-demand billing (`PAY_PER_REQUEST`), and TTL enabled on attribute `ttl` (Unix epoch seconds).
- **Reason**: Matches the PRD requirement (`baari`, on-demand, TTL on `ttl`, GSI1 on `GSI1PK`) and supports atomic counters, queue/token lookups, phone idempotency (`GSI1`), and cold-night active-queue scans cleanly.

## 3. EventBridge Schedule Timezone Conversion
- **Decision**: EventBridge rule uses `cron(30 10-17 * * ? *)` (UTC).
- **Reason**: AWS EventBridge cron runs in UTC. Since IST is UTC+05:30, hourly from 16:00 to 23:00 IST maps directly to 10:30 through 17:30 UTC daily (8 invocations per evening).

## 4. Design System & Typography
- **Palette**: Warm off-white (`#FAF7F2`) + crisp white surfaces (`#FFFFFF`) for light patient screens; deep indigo-night (`#0B1020` / `#141C33`) for dark mode, board, and operator surfaces; warm amber/saffron (`#B45309` light / `#F59E0B` dark) as the single signature accent ("a lit window in the cold").
- **Status Colours**: Four WCAG AA-compliant families — `waiting` (slate-indigo), `get-ready` (warm saffron-amber), `your-turn` (forest emerald), and `missed` / `closed` (muted rose-rust). Every status always renders **word + colour + inline SVG icon**.
- **Typography**: System-first stack including `"Noto Sans Devanagari", "Mukta"` so Devanagari renders crisply without downloading webfont files (protects the 80 KB gzipped budget).
- **Tailwind v4**: Uses CSS-first `@theme` tokens wired to CSS custom properties for instant light/dark switching without duplicate utility classes.

## 5. Internal Component Kit Route (`/__kit`)
- **Decision**: Expose `/__kit` in `web` to showcase every base design system component across `en` + `hi` and light + dark at 360px. It is lazy-loaded so it adds zero bytes to the patient join/token routes.

## 6. Default Locale & Theme Persistence
- **Language**: English is first-class and the default. Switch to Hindi only if the user explicitly selects it or `navigator.language` starts with `hi`. Saved under `baari:lang` and synced to `<html lang="...">`.
- **Language Toggle**: Always shows both autonyms unambiguously (`English | हिन्दी`), each in its own script, with the active option highlighted.
- **Lazy Hindi Dictionary**: `web/src/i18n/hi.ts` is dynamically imported only when Hindi is selected or detected, keeping initial English loads minimal.
- **Theme**: Defaults from `prefers-color-scheme: dark`, supports manual light/dark toggle persisted under `baari:theme`, and sets `data-theme="light|dark"` plus the `.dark` class on `<html>`.

## 7. Preact Compat Alias & Bundle Budget
- **Decision**: Alias `react`, `react-dom`, `react-dom/client`, and `react/jsx-runtime` in Vite to `preact/compat` / `preact/jsx-runtime`, and lazy-load every route page including Home and NotFound.
- **Reason**: React 19 `react-dom-client` alone accounted for **200.46 KB** minified (~60+ KB gzipped), pushing the empty Phase 0 shell to 77.11 KB gz. Preact drops the shell well below the **50 KB gz** target so Join + Token stay comfortably under **80 KB gz**.
- **Enforcement**: `npm run size` runs `scripts/check-bundle.mjs` and exits non-zero if either budget is exceeded.
