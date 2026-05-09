# Migration progress log

Running log of the Supabase → custom-backend migration. Updated as PRs land.

Each entry: PR number, branch, commit range, decisions taken, verification done.

---

## PR #1 — `chore/p1-monorepo-bootstrap` ✅

**Branch:** `chore/p1-monorepo-bootstrap`
**Commit range:** `73028e2..8e9caa4` (10 commits incl. initial + post-merge .env doc fix)
**Status:** merged to `main` via fast-forward.

### What landed

- npm-workspaces monorepo (`apps/*`, `packages/*`).
- `apps/web/` = the Vite app moved verbatim, renamed `@dcc/web`, with `/api` proxy added in `vite.config.ts` (server target `http://localhost:8787`).
- `apps/api/` = Fastify skeleton, `GET /health`, ESM, TypeScript.
- `packages/shared/` (`@dcc/shared`) = stub for zod schemas + types.
- `packages/config/` (`@dcc/config`) = shared eslint flat config, prettier, three tsconfig presets.
- `infra/db/`, `infra/storage/`, `docs/migration/` placeholders.
- `supabase/` (legacy) at monorepo root — kept as-is until PR #10 deletes it.
- `.env.example` covering web (VITE_*) and api (DB, sessions, S3, Gemini).
- `MIGRATION_PLAN.md` and `BRANCHING_STRATEGY.md` at repo root.
- `package-lock.json` (588 packages).

### Decisions

- Tooling: npm workspaces, Fastify, Drizzle, Zod, S3-compatible storage, opaque session cookie. (User confirmed defaults.)
- Production data: fresh start, no prod data migration → Phase 9 dropped from the plan.
- Avatars: public-read with random keys.
- Vite reads env from `apps/web/.env`, NOT the monorepo root — documented in `.env.example`.

### Verification

- `npm install` → 588 packages.
- `npm run typecheck -w @dcc/api` → pass.
- `npm run typecheck -w @dcc/web` → pass.
- `npm run build -w @dcc/api` → emits `dist/{server,app}.js`.
- `node dist/server.js` + `curl /health` → 200, `{ status: "ok", ... }`.
- Browser at `:8080` → app renders (after restoring `apps/web/.env` with `VITE_SUPABASE_*`).

### Followups noted

- Vitest harness for api lands in PR #2 commit 9.
- Legacy `supabase/` at repo root is intentionally untouched until PR #10.

---

## PR #2 — `chore/p2-api-scaffold` ✅

**Branch:** `chore/p2-api-scaffold` (off `main`)
**Status:** ready for review.

### Planned commit list

1. **env validation** — `src/config/env.ts` with zod schema + dotenv loader (monorepo-root + app-local fallback). Fail-fast on missing/invalid env.
2. **plugins** — `@fastify/cors`, `@fastify/cookie`, `@fastify/multipart`, `@fastify/rate-limit` wired in `app.ts`.
3. **zod type provider + error mapper** — `fastify-type-provider-zod`, `HttpError` class, global error handler.
4. **Drizzle pg pool + drizzle-kit + docker-compose for postgres** — `src/db/client.ts`, `infra/db/drizzle.config.ts`, `infra/docker-compose.yml`.
5. **S3 client wrapper** — `src/storage/s3.ts` (AWS SDK v3, presign helpers).
6. **Gemini client wrapper** — `src/ai/gemini.ts` (raw fetch matching the existing edge function, safe JSON, timeouts).
7. **sessions skeleton** — `src/auth/session.ts` (token issue/verify, cookie helpers), `src/auth/middleware.ts` (`requireSession`, `optionalSession`). DB calls land in PR #4 once `sessions` table exists.
8. **module template** — `src/modules/_template/{routes,service,repo,schema}.ts` for copy-paste-rename in feature PRs.
9. **vitest smoke tests** — `/health` 200, error mapper produces well-shaped JSON, env validation rejects bad input.

### Decisions made for this PR

- Local infra: docker-compose ships only Postgres 16; S3 stays unprovisioned until PR #6. (User pick.)
- Postgres driver: `pg` (node-postgres) — most mature, Drizzle-native.
- AWS SDK: v3 modular packages.
- Gemini: raw fetch (matches the existing Supabase edge function), not the `@google/generative-ai` SDK — keeps the migration parity tight.
- Tests: Fastify's built-in `app.inject()`, no supertest dep.

### Commit log (filled as we go)

1. `feat(api): add env validation with zod + dotenv` — `e4b6d8a`. layered .env loader, zod schema, fail-fast on bad config. server.ts now reads typed env.PORT/HOST.
2. `feat(api): wire fastify plugins (cors, cookie, rate-limit, multipart)` — `00f5ac8`. /health stays 200, CORS preflight responds 204 with `access-control-allow-origin: http://localhost:8080`, credentials enabled. Cookies signed via SESSION_SECRET. Rate limit 100/min, /health allow-listed. Multipart capped at 10MB, 1 file.
3. `feat(api): zod type provider + global error mapper` — `0fff747`. Stable error shape `{ code, message, details? }`. Cases verified via app.inject(): /health → 200; thrown HttpError → 404 NOT_FOUND; unhandled Error → 500 INTERNAL_ERROR (full message in dev, hidden in prod); zod validation fail → 400 VALIDATION_ERROR with details; unknown route → 404 with consistent JSON.
4. `feat(api,db): drizzle pg pool + drizzle-kit + postgres compose file` — `eb99f9f`. Wires the database layer end-to-end without any tables yet. Decisions: schema files live at `apps/api/src/db/schema/` (close to runtime), generated migrations at `infra/db/migrations/` (close to infra). drizzle-kit's path resolution is CWD-relative, so always run via root npm scripts. Env loading at the script level via `dotenv-cli` (drizzle-kit's TS loader chokes on dotenv imports inside the config). Postgres 16 in `infra/docker-compose.yml` (no MinIO yet — PR #6).
5. `feat(api/storage): s3 client wrapper (aws sdk v3)` — `b7aa220`. Lazy `S3Client` honoring `S3_ENDPOINT` for MinIO/R2 path-style. Primitives: `putObject`, `getObjectStream`, `getSignedPutUrl`, `getSignedGetUrl`, `objectExists`, `deleteObject`, plus `_setClientForTesting` test seam. Verified: presigned URLs generate against `http://localhost:9000` with proper `X-Amz-Signature` query params (sig v4) — no real S3 needed for the smoke test.
6. `feat(api/ai): gemini wrapper (raw fetch, parity with edge function)` — `1b9f84b`. `generate({ model, parts, generationConfig?, timeoutMs? })` calls v1beta `generateContent`, normalizes to `{ text, finishReason, raw }`. Maps non-2xx to HttpError: 429 → 429 TOO_MANY_REQUESTS, abort/timeout → 504 GATEWAY_TIMEOUT, other → 502 BAD_GATEWAY. Default model `gemini-2.0-flash`, default timeout 30s. Companion `parseJsonText(raw) → { ok, data | error }` strips markdown fences before JSON.parse. Verified all four parse cases (fenced, plain, empty, garbage) and the missing-API-key error path.
7. `feat(api/auth): sessions skeleton (token + cookie + middleware)` — `1950023`. Opaque 32-byte hex tokens via `randomBytes`, signed httpOnly+sameSite=lax cookie (`secure` flag flips on in prod), default TTL = `env.SESSION_TTL_DAYS` (180). `SessionStore` interface with `InMemorySessionStore` placeholder; PR #4 plugs in the DB-backed store once the `sessions` table exists. `requireSession`/`optionalSession` Fastify preHandlers attach `req.session` (typed via module augmentation). End-to-end round-trip verified: no cookie → 401, login → set-cookie, /_me with cookie → 200 + session payload, tampered cookie → 401.
8. `chore(api): module template under modules/_template` — `7cbc998`. Reference scaffold for feature modules: `schema.ts` (zod), `repo.ts` (Drizzle), `service.ts` (pure logic, throws HttpError), `routes.ts` (Fastify plugin with `withTypeProvider<ZodTypeProvider>()`), `README.md` (layering rules + how to copy-rename for a new feature). Verified: registering under `/_tmpl` returns 200 on valid query, 400 VALIDATION_ERROR with full details for non-numeric and out-of-range limits.
9. `test(api): vitest harness + smoke suites for health, error handler, sessions` — pending. `vitest.config.ts` with `setup.ts` that seeds env so importing the app doesn't crash on missing DATABASE_URL/SESSION_SECRET. 13 tests across 3 files: 2 in `health.test.ts` (200 + rate-limit exemption), 4 in `error-handler.test.ts` (HttpError → 4xx, unhandled → 500, zod validation → 400 with details, unknown route → 404), 7 in `session.test.ts` (no cookie → 401, valid cookie attaches session, tampered → 401, optionalSession reports anon and authed, revoke invalidates, token format, default expiry). `npm run test` from the repo root runs api (13) + web (6) = 19 total green.

### PR #2 final state

- **Branch:** `chore/p2-api-scaffold`
- **Commits:** 9 (e4b6d8a..7cbc998 + the test commit)
- **Verification:** `npm run typecheck` + `npm run test` both green for all workspaces.
- **What's now testable end-to-end:**
  - `npm run dev:api` boots, `/health` returns 200, all plugins active, CORS preflight works.
  - Error handler emits stable `{ code, message, details? }` shape across all paths.
  - Sessions: cookie issue → middleware reads → routes get `req.session`. Storage is in-memory until PR #4.
  - Drizzle pool, S3 wrapper, Gemini wrapper all imported cleanly with no runtime errors.
  - Module template registers and validates under any prefix.
- **Decisions captured in code:**
  - Root package.json now has `"type": "module"` (drizzle-kit ESM compat).
  - drizzle-kit invoked via `dotenv-cli` wrappers (`npm run db:*`).
  - Schema files at `apps/api/src/db/schema/` (close to runtime), generated SQL at `infra/db/migrations/`.
  - `_setClientForTesting` and `setSessionStore` are the test seams the next PRs use.

### Followups noted

- PR #3 fills `apps/api/src/db/schema/` and runs `db:generate` for the first real migration.
- PR #4 swaps `InMemorySessionStore` for the DB-backed implementation.
- PR #6 wires real MinIO into `infra/docker-compose.yml` and exercises the S3 presign helpers.
