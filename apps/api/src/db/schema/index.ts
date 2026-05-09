/**
 * Drizzle schema barrel.
 *
 * One file per logical domain in the same directory:
 *   identity.ts   — device_identities, sessions
 *   cans.ts       — cans, uploaded_assets
 *   social.ts     — kudos, follows
 *   waitlist.ts   — waitlist
 *
 * Re-export all tables and relations from this file so the Drizzle
 * client (apps/api/src/db/client.ts) and drizzle-kit
 * (infra/db/drizzle.config.ts) both pick them up via a single import.
 *
 * Empty in PR #2 — populated in PR #3.
 */

export {};
