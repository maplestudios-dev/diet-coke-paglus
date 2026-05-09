# @dcc/api

Diet Coke Club backend API. Fastify + TypeScript + Drizzle (Postgres) + S3 + Gemini.

## Status

Phase 1 (this PR): skeleton with `GET /health` only. Subsequent PRs add:

- Plugins (cors, cookie, multipart, rate-limit, zod type provider, error handler) — PR #2
- Drizzle pg pool and migrations — PR #2 / PR #3
- Object storage + Gemini client — PR #2
- Session/auth middleware — PR #2 / PR #4
- Feature modules (identity, cans, feed, leaderboard, profile, settings, scan, import, waitlist) — PR #4 onwards

## Local dev

```bash
# from repo root
npm install
npm run dev:api    # tsx watch on src/server.ts
```

Then:

```bash
curl http://localhost:8787/health
# {"status":"ok","service":"@dcc/api","uptime":...,"timestamp":"..."}
```

## Layout (target by end of PR #2)

```text
src/
  server.ts             # entry point, listen()
  app.ts                # buildApp(): testable Fastify instance
  config/env.ts         # zod-validated env
  db/                   # drizzle pool + schema imports
  auth/                 # session middleware
  storage/              # S3 client wrapper
  ai/                   # Gemini wrapper
  modules/<feature>/    # routes + service + repo + schemas
  plugins/              # fastify plugins
  lib/                  # http errors, ids, time helpers
test/                   # vitest + supertest
```
