/**
 * Build the Fastify app instance.
 *
 * Returns a fully wired Fastify instance without starting it. This shape
 * makes it easy to import in tests (no port binding) and in server.ts
 * (which calls listen()).
 *
 * Plugin registration order matters:
 *   1. cors        — every response gets CORS headers, including errors
 *   2. cookie      — session middleware needs signed cookies before any
 *                    auth-aware route runs
 *   3. rate-limit  — generic rate limiting; routes can opt out per-route
 *                    via { config: { rateLimit: false } }
 *   4. multipart   — only matters for file-upload routes (PR #6/#7a)
 */

import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";

import { env, isProd } from "./config/env.js";
import { registerErrorHandler } from "./plugins/error-handler.js";

export interface BuildAppOptions {
  logger?: boolean;
}

/**
 * The Fastify instance with the zod type provider applied. Use this
 * type when passing the app around inside modules so route schemas
 * give you automatic body/query/response typing.
 */
export type AppInstance = FastifyInstance & {
  withTypeProvider: <T = ZodTypeProvider>() => FastifyInstance;
};

export async function buildApp(opts: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: opts.logger ?? true,
    disableRequestLogging: false,
    bodyLimit: 10 * 1024 * 1024, // 10 MB; multipart enforces its own limits below
  });

  // 1. CORS — only the configured web origin, credentials enabled so the
  // session cookie crosses origins in dev (web on :8080, api on :8787).
  await app.register(cors, {
    origin: env.WEB_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    maxAge: 86400, // 1 day preflight cache
  });

  // 2. Cookies — signed cookies use SESSION_SECRET. Session middleware
  // (PR #4) reads/writes via app.signCookie / req.unsignCookie.
  await app.register(cookie, {
    secret: env.SESSION_SECRET,
    parseOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
    },
  });

  // 3. Rate limit — 100 req/min per IP by default. /health is allow-listed
  // so health checks (load balancers, dashboards) don't get throttled.
  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
    allowList: ["127.0.0.1", "::1"],
    skipOnError: true,
    addHeadersOnExceeding: {
      "x-ratelimit-limit": true,
      "x-ratelimit-remaining": true,
      "x-ratelimit-reset": true,
    },
  });

  // 4. Multipart — file uploads, capped at 10 MB. Per-route limits can
  // override (e.g. avatar 2 MB, scan 8 MB) once those routes ship.
  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
    },
  });

  // ── Validation + serialization via zod ───────────────────────────────
  // Routes declare `schema: { body: ZodSchema, response: { 200: ... } }`
  // and get validated input + typed responses for free. Cast via
  // `app.withTypeProvider<ZodTypeProvider>()` at the call site.
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // ── Error handling ────────────────────────────────────────────────────
  registerErrorHandler(app);

  // ── Routes ────────────────────────────────────────────────────────────

  app.get("/health", { config: { rateLimit: false } }, async () => ({
    status: "ok",
    service: "@dcc/api",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));

  return app;
}
