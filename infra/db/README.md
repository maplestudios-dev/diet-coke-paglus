# infra/db

Drizzle schema, generated migrations, and seed scripts for the Diet Coke Club Postgres database.

Populated in PR #3 (`feat/p3-db-schema`). Until then this folder is intentionally empty.

## Layout (target)

```text
drizzle.config.ts
schema/             # one file per logical domain (identity, cans, social, ...)
migrations/         # generated SQL, hand-edited where needed
seed.ts             # deterministic dev fixtures
```

## Commands (target — wired in PR #2)

```bash
npm run db:generate    # diff schema → migration
npm run db:migrate     # apply pending migrations
npm run db:seed        # load dev fixtures
```
