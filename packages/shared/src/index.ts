/**
 * @dcc/shared
 *
 * Shared Zod schemas, DTO types, and constants used by both @dcc/web
 * (frontend) and @dcc/api (backend). One source of truth for the
 * request/response contract between them.
 *
 * Schemas land per-module starting in PR #4:
 *   schemas/identity.ts, schemas/cans.ts, schemas/feed.ts,
 *   schemas/leaderboard.ts, schemas/profile.ts, schemas/follows.ts,
 *   schemas/kudos.ts, schemas/scan.ts, schemas/import.ts,
 *   schemas/settings.ts, schemas/waitlist.ts.
 *
 * Until then this index re-exports just the constants module.
 */

export * from "./constants.js";
