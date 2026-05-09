/**
 * Session primitives.
 *
 * The api issues an opaque random token (32 bytes hex), stores a row
 * with { token, userId, deviceId, createdAt, expiresAt, revokedAt },
 * and writes the token into a signed httpOnly cookie. On every
 * subsequent request, the middleware reads the cookie, looks the
 * token up in the store, and (if valid) attaches the session to
 * `req.session`.
 *
 * In PR #2 the SessionStore is interface-only with a tiny in-memory
 * implementation. PR #4 plugs in a real DB-backed store reading from
 * the `sessions` table that PR #3 creates. Until then, no api route
 * actually requires a session — this file is the contract.
 */

import { randomBytes } from "node:crypto";
import type { FastifyReply } from "fastify";

import { env, isProd } from "../config/env.js";

// ── Types ────────────────────────────────────────────────────────────────

export interface Session {
  /** The opaque token (also the primary key in the sessions table). */
  token: string;
  userId: string;
  /** SHA-256 device fingerprint that owned this session at issue time. */
  deviceId: string;
  createdAt: Date;
  expiresAt: Date;
  /** When the session was explicitly revoked (logout, security action). */
  revokedAt?: Date;
}

export interface NewSessionInput {
  userId: string;
  deviceId: string;
  /** Optional override; defaults to env.SESSION_TTL_DAYS days from now. */
  expiresAt?: Date;
}

export interface SessionStore {
  create(input: NewSessionInput): Promise<Session>;
  /** Returns session if present AND not expired AND not revoked. */
  get(token: string): Promise<Session | null>;
  revoke(token: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}

// ── Token generation ─────────────────────────────────────────────────────

/** 32 bytes of crypto randomness, hex-encoded → 64 chars. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

/** Days → milliseconds, with the env default. */
export function defaultExpiry(): Date {
  return new Date(Date.now() + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

// ── Cookie helpers ───────────────────────────────────────────────────────

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: isProd,
  path: "/",
  signed: true,
};

/** Write the session cookie on the reply with sane defaults. */
export function setSessionCookie(reply: FastifyReply, token: string, expiresAt: Date): void {
  reply.setCookie(env.SESSION_COOKIE_NAME, token, {
    ...COOKIE_OPTIONS,
    expires: expiresAt,
  });
}

/** Clear the session cookie (logout). */
export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(env.SESSION_COOKIE_NAME, { ...COOKIE_OPTIONS, expires: new Date(0) });
}

// ── In-memory store (dev/test fallback until PR #4) ──────────────────────

/**
 * Tiny in-memory store. Lives only inside one process; tokens vanish
 * on restart. Useful for unit tests and as a placeholder for PR #2
 * smoke tests. Real persistence lands in PR #4.
 */
export class InMemorySessionStore implements SessionStore {
  private readonly rows = new Map<string, Session>();

  async create(input: NewSessionInput): Promise<Session> {
    const session: Session = {
      token: generateSessionToken(),
      userId: input.userId,
      deviceId: input.deviceId,
      createdAt: new Date(),
      expiresAt: input.expiresAt ?? defaultExpiry(),
    };
    this.rows.set(session.token, session);
    return session;
  }

  async get(token: string): Promise<Session | null> {
    const row = this.rows.get(token);
    if (!row) return null;
    if (row.revokedAt) return null;
    if (row.expiresAt.getTime() <= Date.now()) return null;
    return row;
  }

  async revoke(token: string): Promise<void> {
    const row = this.rows.get(token);
    if (row) row.revokedAt = new Date();
  }

  async revokeAllForUser(userId: string): Promise<void> {
    for (const row of this.rows.values()) {
      if (row.userId === userId && !row.revokedAt) row.revokedAt = new Date();
    }
  }

  /** Test-only helper. */
  _all(): Session[] {
    return Array.from(this.rows.values());
  }
}

// ── Active store (set by app.ts; swapped in PR #4 to the DB store) ───────

let _store: SessionStore = new InMemorySessionStore();

/** Override the session store. PR #4 calls this with the DB-backed store. */
export function setSessionStore(store: SessionStore): void {
  _store = store;
}

export function getSessionStore(): SessionStore {
  return _store;
}
