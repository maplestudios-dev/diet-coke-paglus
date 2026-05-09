# Diet Coke Club — Branching & Commit Strategy

> Repo: `diet-coke-paglus/` (new monorepo)
> Source of work: this migration plan in `MIGRATION_PLAN.md`
> Default branch: `main` (protected, PR-only, squash-merge)

---

## Principles

1. **Trunk-based with short-lived branches.** Nothing lives longer than a few commits. No long-running release branch.
2. **One branch = one reviewable unit.** A reviewer should be able to read a branch in 15 minutes and confidently merge.
3. **Vertical slices for features.** A "feature" branch contains the backend endpoint, the shared schema, and the frontend swap that retires it from Supabase. Merging the branch removes one Supabase touchpoint completely.
4. **Infrastructure branches stand alone.** Monorepo bootstrap, API scaffold, DB schema, storage, and tooling each get their own branch.
5. **Supabase code is not deleted until parity is signed off.** Every feature branch leaves the old Supabase code path intact and adds a feature flag (or a simple "new client" import switch). The cleanup branch at the end removes everything.
6. **Commits inside a branch tell a story.** Logical, atomic, present-tense imperative messages (`feat(api/cans): add POST /cans` not `wip cans`).

---

## Naming convention

```text
<type>/<phase>-<short-slug>
```

- `chore/` — tooling, monorepo, config
- `feat/` — new behavior shipping
- `refactor/` — internal change, no behavior delta
- `fix/`, `docs/`, `test/` — as you'd expect

`<phase>` is `pX` matching the migration plan (e.g. `p1`, `p4-cans`). Optional but it makes the repo timeline self-documenting.

Examples: `chore/p1-monorepo-bootstrap`, `feat/p4-cans`, `refactor/p10-remove-supabase-client`.

---

## The full branch sequence

Each row is one PR. Branches with the same number can be opened in parallel; otherwise they're sequential. Per-branch commit lists are below the table.

| #  | Branch | What it lands | Depends on |
|----|--------|----------------|------------|
| 1  | `chore/p1-monorepo-bootstrap` | npm-workspaces root, `apps/web` (moved), `apps/api` skeleton with `/health`, `packages/shared`, `packages/config`, root scripts, vite proxy. App still works against Supabase. | — |
| 2  | `chore/p2-api-scaffold` | Fastify app, plugins (cors/cookie/multipart/rate-limit), zod type provider, error handler, env validation, drizzle pg pool, drizzle-kit, S3 client wrapper, Gemini wrapper, sessions table + middleware, module template. | 1 |
| 3  | `feat/p3-db-schema` | Drizzle schema for `device_identities`, `sessions`, `cans`, `kudos`, `follows`, `waitlist`, `uploaded_assets`. Migrations + seed. Parity SQL test against the supabase migrations. | 2 |
| 4  | `feat/p4-identity` | `/api/identity/*`, `/api/auth/logout` + frontend `useDeviceIdentity` swap. Cookie-based session live. Anonymous Supabase auth removed from web. | 3 |
| 5a | `feat/p4-waitlist` | `/api/waitlist*` + `Waitlist.tsx` swap. | 4 |
| 5b | `feat/p4-cans` | `/api/cans*` + `LogSipModal` and counter swap on `Index.tsx`. | 4 |
| 5c | `feat/p4-feed` | `/api/feed`, `/api/kudos*` + `Feed.tsx` swap. | 5b |
| 5d | `feat/p4-leaderboard` | `/api/leaderboard*`, `/api/me/rank`, `/api/me/month-summary` + `Leaderboard.tsx` swap. | 5b |
| 5e | `feat/p4-profile` | `/api/users/:handle`, `/api/follows*` + `Profile.tsx` swap. | 4, 5b |
| 5f | `feat/p4-settings` | `/api/settings`, `/api/avatar` + `Settings.tsx` swap. | 4 |
| 6  | `feat/p7-storage` | S3 bucket conventions, presigned PUT, ownership-by-prefix check, `uploaded_assets` writes. | 2 |
| 7a | `feat/p5-scan-cans` | `/api/uploads/scan`, `/api/scan-cans` (Gemini Vision) + `Scan.tsx` swap. | 6, 5b |
| 7b | `feat/p5-import` | `/api/import/parse-orders`, `/api/import/confirm` + `Import.tsx` swap. | 5b |
| 8  | `feat/p8-realtime-polling` | React Query polling + invalidate-on-mutation; remove all `supabase.channel()` listeners. | 5b, 5c, 5d |
| 9  | `test/p10-parity-suite` | Vitest module suites + a parity script that runs the manual checklist headlessly. | all 5*, 7* |
| 10 | `refactor/p10-remove-supabase` | Delete `@supabase/supabase-js`, `src/integrations/supabase/`, dead `useAuth`, supabase-cli devDep. Final cleanup. | 9 |
| 11 | `docs/p10-migration-notes` | Final write-up in `docs/migration/`, runbook, env table, deployment notes. | 10 |

That's 13 PRs end-to-end (Phase 9 data migration dropped — fresh start, no prod data to move). Roughly half are infrastructure (1–3, 6, 9–11), half are vertical features (4, 5a–f, 7a–b, 8).

---

## Per-branch commit plans

Each branch ships in 3–7 commits. Below is the planned commit list per branch — these become the commit messages and the PR description's checklist.

### 1. `chore/p1-monorepo-bootstrap`

```text
chore: scaffold npm-workspaces monorepo root
chore(web): move existing Vite app into apps/web with no behavior change
chore(api): add Fastify skeleton with GET /health
chore(shared): scaffold @dcc/shared package
chore(config): scaffold shared eslint, tsconfig, prettier in @dcc/config
chore: add root scripts (dev, dev:web, dev:api, build, lint, test, typecheck)
chore(web): proxy /api to localhost:8787 in vite.config.ts
docs: add MIGRATION_PLAN.md and BRANCHING_STRATEGY.md to repo root
```

PR exit criteria: `npm run dev` starts both apps; `apps/web` still works against Supabase exactly as before.

### 2. `chore/p2-api-scaffold`

```text
chore(api): add @fastify/cors, cookie, multipart, rate-limit
feat(api): add zod type provider + error mapper
feat(api): add env validation with zod (DATABASE_URL, SESSION_SECRET, S3_*, GEMINI_API_KEY, WEB_ORIGIN)
feat(api): add drizzle pg pool + drizzle-kit config
feat(api/storage): add S3 client wrapper (put, getSignedUrl, getObjectStream)
feat(api/ai): add Gemini wrapper with safe JSON parse + timeout
feat(api/auth): scaffold sessions module (issueSession/verifySession/cookie helpers)
chore(api): add module template under modules/_template
test(api): smoke test for /health and error handler
```

### 3. `feat/p3-db-schema`

```text
feat(db): drizzle schema for device_identities + sessions
feat(db): drizzle schema for cans + uploaded_assets
feat(db): drizzle schema for kudos + follows + waitlist
feat(db): generate initial migration
feat(db): add dev seed script with deterministic fixtures
test(db): parity test comparing schema row counts vs supabase dump
```

### 4. `feat/p4-identity`

```text
feat(shared): zod schemas for /identity and /auth
feat(api/identity): repo + service + routes for init/recover/logout
feat(api/identity): patch handle, patch city, camera-consent
test(api/identity): full module suite
feat(web): API client foundation (lib/api/client.ts)
refactor(web/useDeviceIdentity): swap Supabase RPCs for /api/identity
chore(web): remove supabase.auth.signInAnonymously paths from identity flow
```

### 5a. `feat/p4-waitlist`

```text
feat(shared): waitlist schemas
feat(api/waitlist): GET /count, POST /
test(api/waitlist): module suite
refactor(web/Waitlist): swap to /api/waitlist*
```

### 5b. `feat/p4-cans`

```text
feat(shared): cans schemas
feat(api/cans): POST /cans, GET /cans/recent, GET /cans/total
test(api/cans): module suite incl. count > 0 check
refactor(web/LogSipModal): swap insert to POST /api/cans
refactor(web/Index): swap counter to GET /api/cans/total
```

### 5c. `feat/p4-feed`

```text
feat(shared): feed + kudos schemas
feat(api/feed): GET /feed (port of activity_feed RPC to TS)
feat(api/kudos): POST /, DELETE /:canId
test(api/feed,kudos): module suite
refactor(web/Feed): swap reads + kudos toggles
```

### 5d. `feat/p4-leaderboard`

```text
feat(shared): leaderboard + me schemas
feat(api/leaderboard): GET /leaderboard, /leaderboard/monthly (port of leaderboard_monthly)
feat(api/me): rank + month-summary
test(api/leaderboard,me): module suite incl. city + month filters
refactor(web/Leaderboard): swap reads
```

### 5e. `feat/p4-profile`

```text
feat(shared): profile + follows schemas
feat(api/profile): GET /users/:handle (port of get_member_profile)
feat(api/follows): POST /, DELETE /:userId
test(api/profile,follows): module suite
refactor(web/Profile): swap reads + follow toggle
```

### 5f. `feat/p4-settings`

```text
feat(shared): settings schemas
feat(api/settings): GET, PATCH
feat(api/avatar): POST /avatar (multipart -> S3 -> public URL)
test(api/settings): module suite
refactor(web/Settings): swap reads + avatar upload
```

### 6. `feat/p7-storage`

```text
feat(api/storage): presigned PUT for scans + avatars
feat(api/storage): ownership-by-prefix middleware
feat(db): record asset rows on presign
docs(infra/storage): bucket policies, CORS, signed-URL TTLs
test(api/storage): presign + ownership unit tests
```

### 7a. `feat/p5-scan-cans`

```text
feat(api/uploads): POST /uploads/scan returning presigned PUT + image_path
feat(api/scan-cans): port Edge Function to Fastify route with Gemini Vision
test(api/scan-cans): module suite with mocked Gemini
refactor(web/Scan): swap upload + AI count to new endpoints
```

### 7b. `feat/p5-import`

```text
feat(api/import): POST /parse-orders (Gemini text)
feat(api/import): POST /confirm (batch insert cans)
test(api/import): module suite with mocked Gemini
refactor(web/Import): swap parse + confirm flow
```

### 8. `feat/p8-realtime-polling`

```text
refactor(web): replace supabase.channel listeners with React Query polling
refactor(web): invalidate cans/feed/leaderboard queries on mutation
docs: note SSE upgrade path for future
```

### 9. `chore/p9-data-migration` (only if real prod data)

```text
chore(scripts): pg_dump + transform script
chore(scripts): import into new Postgres
chore(scripts): parity report (totals, leaderboard, feed, kudos, follows)
docs(migration): runbook with rollback steps
```

### 10. `test/p10-parity-suite`

```text
test(api): cross-module integration tests against testcontainers Postgres
test(web): mock @dcc/shared schemas in component tests
test: headless parity walkthrough script
```

### 11. `refactor/p10-remove-supabase`

```text
refactor(web): delete src/integrations/supabase/*
refactor(web): delete useAuth.tsx and Auth.tsx if dead
chore: drop @supabase/supabase-js + supabase devDep
chore: remove VITE_SUPABASE_* from .env.example
chore: delete supabase/ folder from new repo (keep in source repo until cutover)
```

### 12. `docs/p10-migration-notes`

```text
docs(migration): final overview, before/after diagrams
docs(migration): API mapping (RPC → endpoint)
docs(migration): schema diff
docs(migration): parity checklist (manual QA)
docs(deploy): web + api + db + storage runbooks
```

---

## PR template (copy-paste into `.github/pull_request_template.md` later)

```markdown
## What
<one paragraph>

## Why
<one paragraph linking to MIGRATION_PLAN.md phase + section>

## Scope
- Phase: pN
- Module(s): <list>
- Supabase touchpoint(s) retired: <list, or "none">

## Verification
- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run test`
- [ ] Manual parity check on the swapped page (if applicable)

## Rollback
<one sentence — usually "revert the merge commit; supabase code path still in place">
```

---

## Conventions inside commits

- **Conventional commits** — `feat`, `fix`, `chore`, `refactor`, `test`, `docs`. Optional scope in parens.
- **Subject ≤ 72 chars**, imperative, no trailing period.
- **Body when non-obvious**: what changed, why, anything reviewer should know. Skip if the diff speaks for itself.
- **One concern per commit.** A commit that mixes "rename file" with "change behavior" is two commits.
- **No commits to `main`** outside merges.

---

## Parallelism guide

If we have one developer (you + me), we go strictly top-to-bottom.

If two people work this:

- Lane A: 1 → 2 → 3 → 4 → 5b → 5c → 5d → 8 → 10 → 11 → 12
- Lane B: (after 2) 6 → 7a → 7b ; (after 4) 5a, 5e, 5f

Lane A owns the spine; Lane B fans out on independent verticals once the auth + cans foundation is in.

---

## What this strategy intentionally avoids

- **Long-running migration branch.** No `migration` branch we keep rebasing. Each PR lands on `main`.
- **Big-bang frontend swap.** Each frontend page swaps in its own PR, gated by the corresponding API PR.
- **Premature deletion of Supabase.** The Supabase client stays installed and importable until PR #11. This means rollback at any point is `git revert` of one merge commit.
