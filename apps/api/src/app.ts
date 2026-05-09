/**
 * Build the Fastify app instance.
 *
 * Returns a fully wired Fastify instance without starting it. This shape
 * makes it easy to import in tests (no port binding) and in server.ts
 * (which calls listen()).
 *
 * Phase 1 ships only `GET /health`. Subsequent PRs (starting in PR #2)
 * register plugins (cors, cookie, multipart, rate-limit, zod type
 * provider, error handler) and module routes.
 */

import Fastify, { type FastifyInstance } from "fastify";

export interface BuildAppOptions {
  logger?: boolean;
}

export async function buildApp(opts: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: opts.logger ?? true,
    disableRequestLogging: false,
  });

  app.get("/health", async () => ({
    status: "ok",
    service: "@dcc/api",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));

  return app;
}
