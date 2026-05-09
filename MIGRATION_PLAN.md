# Diet Coke Club — Supabase → Custom Backend Migration Plan

> Source repo: `diet-coke-club/diet-coke-community-hub` (Vite + React + TS + Supabase)
> Target repo: `diet-coke-club/diet-coke-paglus` (npm-workspace monorepo, custom Node API + managed Postgres)
> Constraint: keep frontend UI/behavior visually and functionally identical. No product redesign.

---

## 0. Pre-flight decisions (need confirmation before code is written)

These choices materially shape every subsequent commit. I'm proposing defaults; flag anything you want changed.

| Area | Proposal | Why | Alternatives |
|---|---|---|---|
| Workspace tool | **npm workspaces** | Already familiar, zero new tooling, fits scale (2 apps + 2 packages) | pnpm (faster installs, stricter hoisting), Turborepo (only if remote cache becomes valuable) |
| API framework | **Fastify** | Native TS types, mature plugin ecosystem (multipart, rate-limit, cors), faster than Express, lighter than Nest | Hono (great DX but smaller plugin coverage for multipart/file uploads), Express (familiar but no built-in schema/typing) |
| ORM | **Drizzle** | SQL-first, owns its migration tool, no codegen lock-in, type-safe, plays nicely with existing hand-written Postgres functions if we keep them | Prisma (heavier, opinionated migrations, limited raw SQL ergonomics for the leaderboard windowed queries), Kysely (great but no migration tool — would need node-pg-migrate) |
| Validation | **Zod** in `packages/shared` | Already a dep on the frontend; one schema definition serves request validation + types + frontend forms | — |
| Auth model | **Backend-issued opaque session tokens** stored in `httpOnly` cookie + a device-bound user row. No more Supabase anonymous JWTs. | Removes Supabase Auth entirely while preserving "anonymous device identity" UX | Keep JWTs (more moving parts), keep anonymous JWTs via a self-hosted issuer (overkill) |
| DB host | Managed Postgres (Neon / Supabase Postgres-only / RDS) | Keep options open; the schema is portable | — |
| Object storage | **S3-compatible** (R2 / S3 / Backblaze B2) via AWS SDK v3 | One driver fits all providers; lets us defer the choice | Keep Supabase Storage (defeats the purpose) |
| Realtime | **Polling + invalidate-on-mutation via React Query** for v1; SSE/WebSocket later | Lowest infra cost, parity with current behavior is fine | — |
| Where the new repo lives | `/Users/adityaagrawal/Desktop/diet-coke-club/diet-coke-paglus/` (sibling of community-hub) | Matches your instruction | — |

**One environmental thing I'll need from you when we start executing**: my workspace is currently scoped to `diet-coke-community-hub`. To create `diet-coke-paglus` as a sibling I'll need either (a) you to mount the parent `diet-coke-club/` folder, or (b) I scaffold the monorepo into `diet-coke-community-hub/diet-coke-paglus/` and we move it after. (a) is cleaner.

---

## 1. Inventory of what we're replacing

Pulled from a quick read of the current repo. Numbers are approximate; we'll firm up on day one of execution.

**Frontend Supabase touchpoints**

- `src/integrations/supabase/client.ts` — singleton client.
- `src/integrations/supabase/types.ts` — generated DB types.
- `src/hooks/useDeviceIdentity.tsx` — calls `upsert_device_identity`, `link_device_to_user`, `record_camera_consent`, `find_device_by_username`, `update_device_handle`, `auth.signInAnonymously`, `auth.getSession`, `auth.signOut`.
- `src/hooks/useAuth.tsx` — legacy auth hook (likely dead post-migration).
- Pages: `Index.tsx`, `Welcome.tsx`, `Feed.tsx`, `Leaderboard.tsx`, `Scan.tsx`, `Import.tsx`, `Profile.tsx`, `Settings.tsx`, `Auth.tsx`.
- Components: `LogSipModal.tsx`, `Waitlist.tsx`.

**Supabase backend artifacts**

- 14 SQL migrations in `supabase/migrations/` defining: `device_identities`, `cans`, `kudos`, `follows`, `waitlist`, plus RPCs `upsert_device_identity`, `link_device_to_user`, `find_device_by_username`, `record_camera_consent`, `update_device_handle`, `activity_feed`, `leaderboard_monthly`, `get_member_profile`, `waitlist_count`, my-rank/month-summary, etc.
- Storage bucket: `can-scans` (private, path-prefixed by `userId/`).
- Edge Functions: `scan-cans` (Gemini Vision), `parse-orders` (Gemini text).
- Supabase anonymous auth.

**Existing tests**

- `src/test/eligibility.test.ts`, `src/test/example.test.ts`, vitest setup in place.

---

## 2. Target monorepo layout

```text
diet-coke-paglus/
├── package.json              # npm workspaces root, scripts, devDeps
├── tsconfig.base.json
├── .nvmrc / .node-version
├── .editorconfig / .prettierrc / .gitignore / .env.example
├── apps/
│   ├── web/                  # = current Vite app, moved as-is (minus supabase coupling)
│   │   ├── src/
│   │   ├── index.html
│   │   ├── vite.config.ts    # adds /api dev proxy
│   │   └── package.json
│   └── api/                  # new Fastify backend
│       ├── src/
│       │   ├── server.ts             # bootstrap
│       │   ├── app.ts                # build Fastify instance (testable)
│       │   ├── config/env.ts         # zod-validated env
│       │   ├── db/
│       │   │   ├── client.ts         # drizzle pg pool
│       │   │   └── schema/           # drizzle table defs (mirrors infra/db)
│       │   ├── auth/
│       │   │   ├── session.ts        # issue/verify session token, cookie helpers
│       │   │   └── middleware.ts     # requireSession, optionalSession
│       │   ├── storage/
│       │   │   └── s3.ts             # putObject, getSignedUrl, getObjectStream
│       │   ├── ai/
│       │   │   └── gemini.ts         # safe JSON parse, retry, prompt templates
│       │   ├── modules/
│       │   │   ├── identity/         # routes + service + repo + zod schemas
│       │   │   ├── cans/
│       │   │   ├── feed/
│       │   │   ├── leaderboard/
│       │   │   ├── profile/
│       │   │   ├── follows/
│       │   │   ├── kudos/
│       │   │   ├── scan/
│       │   │   ├── import/
│       │   │   ├── waitlist/
│       │   │   ├── settings/
│       │   │   └── uploads/
│       │   ├── plugins/              # fastify plugins: cors, cookie, multipart, rate-limit, error
│       │   └── lib/                  # small helpers (http errors, ids, time)
│       ├── test/                     # vitest + supertest
│       └── package.json
├── packages/
│   ├── shared/                        # @dcc/shared
│   │   ├── src/
│   │   │   ├── schemas/               # zod request/response schemas, one file per module
│   │   │   ├── types/                 # types derived from schemas
│   │   │   └── constants.ts
│   │   └── package.json
│   └── config/                        # @dcc/config (eslint, tsconfig, prettier)
│       ├── eslint/
│       ├── tsconfig/
│       └── package.json
├── infra/
│   ├── db/
│   │   ├── drizzle.config.ts
│   │   ├── migrations/                # generated, hand-edited where needed
│   │   └── seed.ts                    # local dev fixtures
│   └── storage/
│       └── README.md                  # bucket policies, CORS, signed-URL TTLs
└── docs/
    └── migration/
        ├── 00-overview.md
        ├── 01-api-mapping.md          # rpc/table/storage call → endpoint mapping
        ├── 02-schema-diff.md          # supabase schema → drizzle schema diff
        ├── 03-parity-checklist.md     # the manual QA list from your spec
        └── 04-data-export-import.md   # if we end up migrating prod data
```

Why this shape, briefly: each module is a self-contained vertical (route → service → repo → schema), so we can land them one-at-a-time without touching unrelated modules. `packages/shared` is the contract — both frontend and backend import the same Zod schemas, so the API client is type-safe by construction.

---

## 3. Phase plan with concrete deliverables

Each phase ends with the app still working end-to-end. No phase is a flag day.

### Phase 1 — Monorepo foundation (target: ~half a day)

1. `mkdir diet-coke-paglus`, init root `package.json` with workspaces.
2. Move current Vite app → `apps/web/`. Verify `npm run dev:web` boots the same as `npm run dev` does today.
3. Scaffold `apps/api` with Fastify + a `GET /health` route. `npm run dev:api` should print "listening on :8787" or similar.
4. Add `packages/shared` (empty `index.ts` plus a `schemas/` folder).
5. Add `packages/config` (shared eslint flat config, base tsconfig, prettier).
6. Wire root scripts:
   - `dev` → run web + api concurrently
   - `dev:web`, `dev:api`
   - `build`, `lint`, `test`, `typecheck`
   - `db:migrate`, `db:seed`, `db:generate` (drizzle)
7. Vite dev proxy: `/api` → `http://localhost:8787`.
8. **No frontend code changes yet** beyond the path move. App still talks to Supabase. Commit is reversible.

### Phase 2 — API scaffold (target: ~1 day)

1. Fastify instance built in `app.ts` (so tests can import it without listening).
2. Plugins: `@fastify/cors`, `@fastify/cookie`, `@fastify/multipart`, `@fastify/rate-limit`, error-handler plugin that maps thrown `HttpError` to JSON.
3. Zod-based request validation via `fastify-type-provider-zod`.
4. `config/env.ts` validates: `DATABASE_URL`, `SESSION_SECRET`, `S3_*`, `GEMINI_API_KEY`, `WEB_ORIGIN`.
5. Drizzle pg pool client.
6. Migration tooling (`drizzle-kit`).
7. S3 client wrapper (put, getSignedUrl, getObjectStream).
8. Gemini client wrapper with safe JSON extraction and timeout.
9. Auth module skeleton: `sessions` table, `issueSession`, `verifySession`, cookie helpers, `requireSession` middleware (no real endpoints yet).
10. Module template (`modules/_template/`) so subsequent feature work is copy-paste-rename.

### Phase 3 — Postgres schema (target: ~1 day)

Port the Supabase schema to vendor-neutral Postgres via Drizzle. Keep table/column names identical so we minimise frontend churn.

Tables we'll create (definitive list, derived from current migrations):

- `device_identities` — drops `auth.users` FK; `user_id` becomes the primary user identifier itself, generated by us. `username`, `city`, `avatar_url`, `bio`, `consent_camera`, `consent_given_at`, `first_seen_at`, `last_seen_at`, `visit_count`, `ip_country`. Unique on `device_id`, unique citext on `username`.
- `sessions` — `id` (random 32-byte hex), `user_id` FK, `device_id`, `created_at`, `last_seen_at`, `expires_at`, `revoked_at`. Indexed on `user_id`.
- `cans` — `id`, `user_id`, `count`, `source` (enum: manual/scan/import), `image_path`, `calories`, `logged_at`, `created_at`. Indexes: `user_id`, `logged_at`, composite `(user_id, logged_at)`.
- `kudos` — `(can_id, user_id)` PK, `created_at`. Index on `can_id`.
- `follows` — `(follower_id, followee_id)` PK, `created_at`. Indexes both directions.
- `waitlist` — `id`, `email` unique, optional `city`, `created_at`. (Currently `waitlist_count` reads from `device_identities`; we'll keep that behavior but introduce a real `waitlist` table for actual signups going forward.)
- `uploaded_assets` (optional but recommended) — tracks every uploaded image with `key`, `user_id`, `kind` (scan/avatar), `bytes`, `created_at`. Useful for cleanup and audit.

Indexes/constraints we keep verbatim: unique `device_id`, unique `username` (citext, lower), indexed `cans.user_id`, indexed `cans.logged_at`, follows uniqueness, kudos uniqueness, `cans.count > 0` check.

The Supabase RPCs (`activity_feed`, `leaderboard_monthly`, `get_member_profile`, my-rank/month-summary) become **TypeScript service functions** on the API, not pgsql functions. Same SQL, but written via Drizzle (with raw fragments where a window function or `date_trunc('month', ...)` is cleaner). This makes the queries grep-able, version-controlled in TS, and unit-testable.

### Phase 4 — API endpoints, module by module

Order matters: identity is a hard dependency for almost everything else.

Each module ships in this order: schema → repo → service → route → tests → frontend swap. We do **not** delete the old Supabase code path until the new endpoint passes parity tests.

Endpoint map (all under `/api`):

```text
Identity / session
  POST   /identity/init           # body: { fingerprint } → sets cookie, returns identity
  POST   /identity/recover        # body: { handle } → reclaim by username
  POST   /identity/camera-consent
  PATCH  /identity/handle         # body: { handle }
  PATCH  /identity/city           # body: { city }
  POST   /auth/logout

Cans
  POST   /cans                    # { count, source, image_path?, logged_at? }
  GET    /cans/recent?limit=…
  GET    /cans/total

Feed & social
  GET    /feed?limit=…
  POST   /kudos                   # { can_id }
  DELETE /kudos/:canId
  POST   /follows                 # { user_id }
  DELETE /follows/:userId

Leaderboard / me
  GET    /leaderboard?city=…&month=YYYY-MM
  GET    /leaderboard/monthly?city=…&month=YYYY-MM
  GET    /me/rank?city=…&month=…
  GET    /me/month-summary?month=…

Profiles
  GET    /users/:handle

Scan / import (the AI ones)
  POST   /uploads/scan            # multipart → returns { image_path }
  POST   /scan-cans               # { image_path } → { count, confidence, notes }
  POST   /import/parse-orders     # { text, source } → structured entries
  POST   /import/confirm          # { entries[] } → batch insert cans

Settings & avatar
  GET    /settings
  PATCH  /settings
  POST   /avatar                  # multipart → returns { avatar_url }

Waitlist
  GET    /waitlist/count
  POST   /waitlist                # { email, city? }
```

For each endpoint:

- Request/response schema in `packages/shared/schemas/<module>.ts`.
- Drizzle query in `apps/api/src/modules/<module>/repo.ts`.
- Pure logic in `service.ts`.
- Route bound in `routes.ts` with zod schemas as type provider.
- Vitest covering happy path + 1–2 failure modes.

### Phase 5 — Edge Functions → backend modules

`scan-cans`: identical pipeline (auth → ownership check → S3 getObject → Gemini Vision → JSON parse → response), just in Node + Fastify. Key differences from the Deno version:

- Auth via session cookie, not a Supabase JWT.
- Ownership check is "key starts with `scans/<userId>/`" (we'll standardise that prefix).
- Stream the image instead of base64-buffering when feasible (Gemini still wants base64, but we keep the buffer scoped).
- Gemini key never leaves the API.

`parse-orders`: same shape — accept text + source, length-limit, prompt Gemini, parse JSON safely, return structured entries. Frontend then calls `/api/import/confirm` to actually insert.

### Phase 6 — Frontend swap

Replace Supabase calls page-by-page using a typed API client built from the shared schemas. Order of swap chosen so each step is self-contained and demoable:

1. **API client foundation**: `apps/web/src/lib/api/client.ts` (fetch wrapper: base URL, credentials: 'include', JSON, error mapping).
2. `useDeviceIdentity.tsx` → uses `/api/identity/init` and `/api/identity/recover`. Anonymous Supabase auth code deleted. Cookie does the session work.
3. `Waitlist.tsx` (smallest change, good warmup).
4. `Index.tsx` total-cans counter.
5. `LogSipModal.tsx` → `POST /api/cans`.
6. `Leaderboard.tsx` → `/api/leaderboard*`, `/api/me/rank`.
7. `Feed.tsx` → `/api/feed`, `/api/kudos`.
8. `Scan.tsx` → `/api/uploads/scan` then `/api/scan-cans`.
9. `Import.tsx` → `/api/import/parse-orders` then `/api/import/confirm`.
10. `Profile.tsx` → `/api/users/:handle`, follows endpoints.
11. `Settings.tsx` → `/api/settings`, `/api/avatar`.

After step 11 the frontend has zero `import { supabase }` left. We then remove `@supabase/supabase-js`, `src/integrations/supabase/`, and the now-dead `useAuth.tsx`.

**UI is not touched** beyond what's required to consume new shapes. Where shapes diverge, we adapt at the API layer (return the same field names the frontend already uses) rather than refactoring components.

### Phase 7 — Storage migration

- Buckets: `dcc-scans` (private, signed URLs only), `dcc-avatars` (public-read or signed depending on product call — proposing public-read with cache-busted keys).
- Key conventions: `scans/<userId>/<yyyy>/<mm>/<uuid>.jpg`, `avatars/<userId>/<uuid>.jpg`.
- Backend mints upload via either presigned PUT (preferred — frontend uploads directly to S3, never streams through us) or multipart-through-API for environments where direct upload is awkward. Default: **presigned PUT** for scans and avatars, with the API recording the asset row before issuing the URL.
- Ownership check on every read: derive `userId` from session, compare to key prefix.

### Phase 8 — Realtime parity

For v1 the counter and leaderboard refresh via React Query:

- `staleTime: 0` for counter, `refetchInterval: 15000` while the scan/log flow is active.
- `queryClient.invalidateQueries(['cans:total'])` after a successful POST.

We design the API responses to be compatible with a future SSE upgrade (add an `If-None-Match` / `Last-Event-ID` story when needed) but ship polling first.

### Phase 9 — Data migration (only if migrating production data)

If there's no real prod data yet, skip this entirely and seed fresh in dev.

If we do need it: `pg_dump --data-only` from Supabase, transform `auth.users` references (we no longer have that table) by joining on `device_identities.user_id`, load into the new DB, rebuild indexes, then run a parity check script that compares: total cans, per-user totals, leaderboard order for current month, feed top 50, kudos/follow counts, waitlist count. Any divergence blocks the cutover.

### Phase 10 — Testing & parity sign-off

Automated (vitest):

- One test file per module (`apps/api/test/<module>.test.ts`) using supertest against the in-memory Fastify instance and a disposable Postgres schema (`pg-mem` for unit-y bits, real Postgres in CI via testcontainers for the queries that need real SQL semantics).
- Frontend tests stay; we add a few that mock `apps/web/src/lib/api/*` instead of Supabase.

Manual parity checklist (lives in `docs/migration/03-parity-checklist.md`):

- Landing page loads, waitlist count visible.
- Consent banner appears on first visit; consent persists.
- Onboarding (handle generation, city select) works.
- Manual can log appears immediately on Feed and Leaderboard.
- Scan upload + AI count returns a number with confidence.
- Import paste → parse → confirm inserts cans.
- Leaderboard filters by city, month.
- Feed shows kudos count, kudos toggle works.
- Profile by handle loads stats and recent cans.
- Follow / unfollow toggles.
- Settings updates handle, city, avatar.
- Logout / reset returns to fresh-device state.

---

## 4. Risks and how we de-risk them

| Risk | Mitigation |
|---|---|
| Frontend has subtle reliance on Supabase realtime channel timing | Polling + invalidate-on-mutation covers all observable behavior; if a screen feels laggy we tune `refetchInterval` per query, no UI change needed |
| Anonymous-auth edge cases (returning users, cleared storage) | `recover-by-handle` flow already exists; we replicate it byte-for-byte and add a test that cycles through "fresh device → log can → clear cookies → recover via handle → see can". |
| RPC SQL has subtle semantics we miss | Each leaderboard/feed RPC gets a parity test that runs the same query against a seeded snapshot and compares row-for-row before we cut the frontend over. |
| Storage path changes break old image references | Keep `image_path` column as-is; old paths still resolve via a thin compatibility resolver in `storage/s3.ts` that knows both the old (`<userId>/...`) and new (`scans/<userId>/...`) layouts during the transition. |
| Gemini API key leaks | Only the backend ever holds it; frontend `import.meta.env` no longer carries any AI key. |
| Big-bang regression on cutover day | We never have a cutover day — module-by-module swap means the worst bad commit reverts one feature, not the whole app. |

---

## 5. What I'll deliver, when you say go

1. New `diet-coke-paglus/` monorepo, scaffolded through Phase 2 (boots `dev:web` + `dev:api`).
2. `infra/db/` migrations producing the full schema (Phase 3).
3. Endpoints landed module-by-module (Phase 4–5), each one followed immediately by the corresponding frontend swap (Phase 6).
4. `docs/migration/` populated as we go (overview, API mapping, schema diff, parity checklist).
5. PR-sized commits with messages tagged `[phase-N][module]` so review stays cheap.

---

## 6. Open questions for you

1. **Folder access**: confirm I should scaffold into `/Users/adityaagrawal/Desktop/diet-coke-club/diet-coke-paglus/` as a sibling — and grant me access to the parent `diet-coke-club/` folder so I can write there. Otherwise I'll scaffold into a subfolder of community-hub and we move it after.
2. **Stack confirmations**: npm workspaces, Fastify, Drizzle, Zod, S3-compatible storage — anything you want overridden? (No prior preferences from you that conflict, but worth a yes.)
3. **Production data**: is there real user data on the existing Supabase project that has to come along, or is this a fresh start?
4. **Hosting target** (informational only — doesn't block code): any preferred host for the API and Postgres? Knowing now lets me match the env conventions.
5. **Avatar privacy**: public-read or signed? I'm assuming public-read with random keys; flag if you'd rather everything be signed.

Once those are answered I'll start with Phase 1 and check in after the monorepo boots.
