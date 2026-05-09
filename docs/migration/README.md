# docs/migration

Living notes for the Supabase → custom-backend migration.

## In-flight

- `../MIGRATION_PLAN.md` — overall strategy, phases, success criteria.
- `../BRANCHING_STRATEGY.md` — PR sequence, commit conventions.

## To be added (per phase)

| File | When | Contents |
|---|---|---|
| `00-overview.md` | PR #11 | Final before/after architecture, with a single picture of "what changed". |
| `01-api-mapping.md` | grows over PRs #4–#7b | Mapping from Supabase RPC / table / storage call → custom API endpoint. |
| `02-schema-diff.md` | PR #3 | Supabase Postgres schema → Drizzle schema diff, with notes on what changed and why. |
| `03-parity-checklist.md` | PR #9 | Manual QA list, executed before declaring parity. |
| `04-deploy-runbook.md` | PR #11 | Web, API, Postgres, and storage deployment. |
