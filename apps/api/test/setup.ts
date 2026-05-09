/**
 * Vitest setup file.
 *
 * Runs once per worker before any test or app code imports. Used to
 * seed the env validation in src/config/env.ts so importing the app
 * doesn't crash on missing DATABASE_URL / SESSION_SECRET.
 *
 * Real DB-backed tests (PR #4 onwards) should override DATABASE_URL
 * here once the testcontainers wiring is in place.
 */

process.env.NODE_ENV = process.env.NODE_ENV ?? "test";
process.env.HOST = process.env.HOST ?? "127.0.0.1";
// Tests use app.inject(); no port is bound. Pick any positive value
// to satisfy the env schema's `.positive()` check.
process.env.PORT = process.env.PORT ?? "8788";
process.env.WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:8080";
process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://test:test@127.0.0.1:5432/dcc_test";
process.env.SESSION_SECRET =
  process.env.SESSION_SECRET ?? "test-session-secret-thirty-two-chars-or-more-padding";
process.env.SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "dcc_session";
