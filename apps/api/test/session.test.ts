import { describe, expect, it } from "vitest";

import { buildApp } from "../src/app.js";
import {
  InMemorySessionStore,
  defaultExpiry,
  generateSessionToken,
  setSessionCookie,
  setSessionStore,
} from "../src/auth/session.js";
import { optionalSession, requireSession } from "../src/auth/middleware.js";

function makeApp(store: InMemorySessionStore) {
  setSessionStore(store);
  return buildApp({ logger: false }).then((app) => {
    app.post("/_login/:userId/:deviceId", async (req, reply) => {
      const { userId, deviceId } = req.params as { userId: string; deviceId: string };
      const session = await store.create({ userId, deviceId });
      setSessionCookie(reply, session.token, session.expiresAt);
      return { ok: true };
    });
    app.get("/_me", { preHandler: requireSession }, async (req) => req.session);
    app.get("/_who", { preHandler: optionalSession }, async (req) => ({
      signed_in: Boolean(req.session),
      userId: req.session?.userId ?? null,
    }));
    return app;
  });
}

describe("session middleware", () => {
  it("rejects /_me without a cookie", async () => {
    const app = await makeApp(new InMemorySessionStore());
    try {
      const r = await app.inject({ method: "GET", url: "/_me" });
      expect(r.statusCode).toBe(401);
      expect(r.json()).toEqual({ code: "UNAUTHORIZED", message: "Sign in required" });
    } finally {
      await app.close();
    }
  });

  it("attaches session on /_me with a valid signed cookie", async () => {
    const app = await makeApp(new InMemorySessionStore());
    try {
      const login = await app.inject({ method: "POST", url: "/_login/user-1/device-x" });
      expect(login.statusCode).toBe(200);
      const setCookie = login.headers["set-cookie"];
      const cookieHeader = Array.isArray(setCookie) ? setCookie.join("; ") : setCookie!;
      expect(cookieHeader.startsWith("dcc_session=")).toBe(true);

      const r = await app.inject({
        method: "GET",
        url: "/_me",
        headers: { cookie: cookieHeader },
      });
      expect(r.statusCode).toBe(200);
      const body = r.json() as { userId: string; deviceId: string; token: string };
      expect(body.userId).toBe("user-1");
      expect(body.deviceId).toBe("device-x");
      expect(body.token).toMatch(/^[0-9a-f]{64}$/);
    } finally {
      await app.close();
    }
  });

  it("rejects a tampered cookie", async () => {
    const app = await makeApp(new InMemorySessionStore());
    try {
      const r = await app.inject({
        method: "GET",
        url: "/_me",
        headers: { cookie: "dcc_session=tampered.signature" },
      });
      expect(r.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it("optionalSession reports anonymous and authenticated cleanly", async () => {
    const app = await makeApp(new InMemorySessionStore());
    try {
      const anon = await app.inject({ method: "GET", url: "/_who" });
      expect(anon.statusCode).toBe(200);
      expect(anon.json()).toEqual({ signed_in: false, userId: null });

      const login = await app.inject({ method: "POST", url: "/_login/u-2/d-2" });
      const setCookie = login.headers["set-cookie"];
      const cookieHeader = Array.isArray(setCookie) ? setCookie.join("; ") : setCookie!;

      const auth = await app.inject({
        method: "GET",
        url: "/_who",
        headers: { cookie: cookieHeader },
      });
      expect(auth.json()).toEqual({ signed_in: true, userId: "u-2" });
    } finally {
      await app.close();
    }
  });

  it("revoke() invalidates the session", async () => {
    const store = new InMemorySessionStore();
    const app = await makeApp(store);
    try {
      const login = await app.inject({ method: "POST", url: "/_login/u-3/d-3" });
      const setCookie = login.headers["set-cookie"];
      const cookieHeader = Array.isArray(setCookie) ? setCookie.join("; ") : setCookie!;

      const before = await app.inject({
        method: "GET",
        url: "/_me",
        headers: { cookie: cookieHeader },
      });
      expect(before.statusCode).toBe(200);

      // Revoke directly via the store (simulating logout) and re-check.
      const all = store._all();
      expect(all.length).toBe(1);
      await store.revoke(all[0]!.token);

      const after = await app.inject({
        method: "GET",
        url: "/_me",
        headers: { cookie: cookieHeader },
      });
      expect(after.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });
});

describe("session token + expiry", () => {
  it("generateSessionToken produces 64-char hex", () => {
    const t = generateSessionToken();
    expect(t).toMatch(/^[0-9a-f]{64}$/);
  });

  it("defaultExpiry is roughly SESSION_TTL_DAYS in the future", () => {
    const exp = defaultExpiry();
    const ttlMs = 180 * 24 * 60 * 60 * 1000; // env default
    const diff = exp.getTime() - Date.now();
    // within 5 seconds of expected
    expect(Math.abs(diff - ttlMs)).toBeLessThan(5_000);
  });
});
