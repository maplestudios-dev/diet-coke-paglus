# Diet Coke Club — Monorepo

Custom-backend rewrite of the Diet Coke Club app. See [`MIGRATION_PLAN.md`](./MIGRATION_PLAN.md) and [`BRANCHING_STRATEGY.md`](./BRANCHING_STRATEGY.md).

## Layout

```text
apps/
  web/              # Vite + React + TypeScript frontend (was diet-coke-community-hub)
  api/              # Fastify + TypeScript backend
packages/
  shared/           # @dcc/shared — Zod schemas + DTOs + types
  config/           # @dcc/config — eslint, tsconfig, prettier
infra/
  db/               # Drizzle schema, migrations, seeds
  storage/          # S3 bucket policies, CORS, signed-URL TTLs
docs/
  migration/        # Migration overview, API mapping, schema diff, parity checklist
```

## Quick start

```bash
npm install
npm run dev          # boots web (:8080) and api (:8787) in parallel
```

## Workspace scripts

| Script | What |
|---|---|
| `npm run dev` | Run web + api together |
| `npm run dev:web` | Run web only |
| `npm run dev:api` | Run api only |
| `npm run build` | Build web + api |
| `npm run lint` | Lint all workspaces |
| `npm run test` | Test all workspaces |
| `npm run typecheck` | Typecheck all workspaces |

## Status

This is the migration target. Phase 1 (this PR) lands the monorepo skeleton and moves the existing Vite app under `apps/web` with no behavioral change — it still talks to Supabase. Subsequent PRs replace Supabase incrementally. See `BRANCHING_STRATEGY.md` for the full PR sequence.
