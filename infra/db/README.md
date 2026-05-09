# infra/db

Drizzle schema, generated migrations, and seed scripts for the Diet Coke Club Postgres database.

## Layout

```text
drizzle.config.ts    # drizzle-kit config — points at apps/api/src/db/schema/*.ts
migrations/          # generated SQL (one folder per migration after PR #3)
seed.ts              # dev fixtures (placeholder — populated in PR #3)
```

Schema files live next to the runtime code at `apps/api/src/db/schema/`. The api owns them; this folder is purely the migration / tooling output side.

## Commands (run from monorepo root)

| Command | What |
|---|---|
| `npm run db:up` | Start Postgres 16 in Docker (uses `infra/docker-compose.yml`) |
| `npm run db:down` | Stop Postgres |
| `npm run db:logs` | Follow Postgres logs |
| `npm run db:generate` | Diff `apps/api/src/db/schema/*.ts` → emit a new migration in `migrations/` |
| `npm run db:migrate` | Apply pending migrations to `DATABASE_URL` |
| `npm run db:push` | Dev-only: skip migrations, sync schema directly. **Don't use in prod.** |
| `npm run db:studio` | Web UI for browsing the DB |
| `npm run db:seed` | Run `seed.ts` against `DATABASE_URL` |

## Local dev quickstart

```bash
# 1. Make sure DATABASE_URL is set (.env at repo root). Default:
#    postgres://postgres:postgres@localhost:5432/diet_coke_club

# 2. Boot Postgres
npm run db:up

# 3. (after PR #3 lands) Generate + apply migrations
npm run db:generate
npm run db:migrate
npm run db:seed
```

## Migration workflow

1. Edit a schema file in `apps/api/src/db/schema/`.
2. `npm run db:generate` — drizzle-kit emits a new migration folder under `migrations/`.
3. Review the generated SQL. Hand-edit if needed (e.g. add a comment, split a destructive change).
4. `npm run db:migrate` — apply against the target DB.
5. Commit the schema change + the generated migration in the same commit.
