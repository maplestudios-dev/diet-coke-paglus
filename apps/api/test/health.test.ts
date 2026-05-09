import { describe, expect, it } from "vitest";

import { buildApp } from "../src/app.js";

describe("GET /health", () => {
  it("returns 200 with the standard payload", async () => {
    const app = await buildApp({ logger: false });
    try {
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.statusCode).toBe(200);

      const body = res.json() as {
        status: string;
        service: string;
        uptime: number;
        timestamp: string;
      };
      expect(body.status).toBe("ok");
      expect(body.service).toBe("@dcc/api");
      expect(typeof body.uptime).toBe("number");
      expect(Number.isFinite(body.uptime)).toBe(true);
      expect(new Date(body.timestamp).toString()).not.toBe("Invalid Date");
    } finally {
      await app.close();
    }
  });

  it("is exempt from the global rate limiter", async () => {
    const app = await buildApp({ logger: false });
    try {
      // 105 requests > the 100/min cap. None should 429 because /health
      // opts out via { config: { rateLimit: false } }.
      for (let i = 0; i < 105; i++) {
        const res = await app.inject({ method: "GET", url: "/health" });
        expect(res.statusCode).toBe(200);
      }
    } finally {
      await app.close();
    }
  });
});
