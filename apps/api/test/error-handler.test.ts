import { describe, expect, it } from "vitest";
import { z } from "zod";

import { buildApp } from "../src/app.js";
import { HttpError } from "../src/lib/http-errors.js";

describe("global error handler", () => {
  it("maps thrown HttpError to its status + code", async () => {
    const app = await buildApp({ logger: false });
    app.get("/_t/notfound", async () => {
      throw HttpError.notFound("Can");
    });
    app.get("/_t/forbidden", async () => {
      throw HttpError.forbidden("nope");
    });
    app.get("/_t/conflict", async () => {
      throw HttpError.conflict("dup", { field: "handle" });
    });

    try {
      const r1 = await app.inject({ method: "GET", url: "/_t/notfound" });
      expect(r1.statusCode).toBe(404);
      expect(r1.json()).toEqual({ code: "NOT_FOUND", message: "Can not found" });

      const r2 = await app.inject({ method: "GET", url: "/_t/forbidden" });
      expect(r2.statusCode).toBe(403);
      expect(r2.json()).toEqual({ code: "FORBIDDEN", message: "nope" });

      const r3 = await app.inject({ method: "GET", url: "/_t/conflict" });
      expect(r3.statusCode).toBe(409);
      expect(r3.json()).toEqual({
        code: "CONFLICT",
        message: "dup",
        details: { field: "handle" },
      });
    } finally {
      await app.close();
    }
  });

  it("maps unhandled errors to 500 INTERNAL_ERROR", async () => {
    const app = await buildApp({ logger: false });
    app.get("/_t/boom", async () => {
      throw new Error("uh oh");
    });

    try {
      const r = await app.inject({ method: "GET", url: "/_t/boom" });
      expect(r.statusCode).toBe(500);
      const body = r.json() as { code: string; message: string };
      expect(body.code).toBe("INTERNAL_ERROR");
      // dev/test → message visible. (In prod the message is hidden.)
      expect(body.message).toContain("uh oh");
    } finally {
      await app.close();
    }
  });

  it("returns 400 VALIDATION_ERROR for zod query failures", async () => {
    const app = await buildApp({ logger: false });
    app
      .withTypeProvider()
      .get(
        "/_t/needs-num",
        { schema: { querystring: z.object({ n: z.coerce.number().int().min(1) }) } },
        async (req) => req.query,
      );

    try {
      const bad = await app.inject({ method: "GET", url: "/_t/needs-num?n=abc" });
      expect(bad.statusCode).toBe(400);
      const body = bad.json() as { code: string; details?: unknown };
      expect(body.code).toBe("VALIDATION_ERROR");
      expect(body.details).toBeTruthy();

      const ok = await app.inject({ method: "GET", url: "/_t/needs-num?n=42" });
      expect(ok.statusCode).toBe(200);
      expect(ok.json()).toEqual({ n: 42 });
    } finally {
      await app.close();
    }
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const app = await buildApp({ logger: false });
    try {
      const r = await app.inject({ method: "GET", url: "/_does-not-exist" });
      expect(r.statusCode).toBe(404);
      expect(r.json()).toEqual({
        code: "NOT_FOUND",
        message: "Route GET /_does-not-exist not found",
      });
    } finally {
      await app.close();
    }
  });
});
