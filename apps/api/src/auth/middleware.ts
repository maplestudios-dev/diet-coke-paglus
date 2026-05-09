/**
 * Session middleware.
 *
 * Two preHandlers:
 *   - requireSession: 401 unless a valid session is found
 *   - optionalSession: never errors; attaches session if present
 *
 * Both attach `req.session` (typed via the FastifyRequest module
 * augmentation below) so route handlers can read user identity
 * without redoing cookie parsing.
 *
 * No routes require sessions in PR #2; PR #4 adds them once the
 * identity module ships.
 */

import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from "fastify";

import { env } from "../config/env.js";
import { HttpError } from "../lib/http-errors.js";
import { getSessionStore, type Session } from "./session.js";

// ── Type augmentation ────────────────────────────────────────────────────

declare module "fastify" {
  interface FastifyRequest {
    /** Set by requireSession / optionalSession when a valid session is present. */
    session?: Session;
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────

function readToken(req: FastifyRequest): string | null {
  const raw = req.cookies[env.SESSION_COOKIE_NAME];
  if (!raw) return null;
  // @fastify/cookie exposes unsignCookie via the request when secret
  // is configured. unsignCookie returns { valid, value, renew? }.
  const result = req.unsignCookie(raw);
  if (!result.valid || !result.value) return null;
  return result.value;
}

async function loadSession(req: FastifyRequest): Promise<Session | null> {
  const token = readToken(req);
  if (!token) return null;
  return await getSessionStore().get(token);
}

// ── preHandlers ──────────────────────────────────────────────────────────

/**
 * Require a valid session. Throws 401 with code UNAUTHORIZED otherwise.
 *
 * Usage:
 *   app.get("/me", { preHandler: requireSession }, async (req) => req.session!);
 */
export const requireSession: preHandlerAsyncHookHandler = async (
  req: FastifyRequest,
  _reply: FastifyReply,
) => {
  const session = await loadSession(req);
  if (!session) {
    throw HttpError.unauthorized();
  }
  req.session = session;
};

/**
 * Attach session if present, never throw.
 *
 * Usage:
 *   app.get("/feed", { preHandler: optionalSession }, async (req) => {
 *     const userId = req.session?.userId;
 *     ...
 *   });
 */
export const optionalSession: preHandlerAsyncHookHandler = async (
  req: FastifyRequest,
  _reply: FastifyReply,
) => {
  const session = await loadSession(req);
  if (session) req.session = session;
};
