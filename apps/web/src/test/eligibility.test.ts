import { describe, it, expect } from "vitest";
import {
  resolveMonthlyWinners,
  evaluateEligibility,
  Contender,
} from "@/lib/eligibility";

const cfg = { cooldownMonths: 3, minCans: 50, currentMonth: "2026-05" };

const base: Contender = {
  userId: "x", name: "X", handle: "x", region: "India", flag: "🇮🇳",
  cans: 100, streak: 10, joinedAt: "2024-01-01",
};

describe("eligibility rules", () => {
  it("flags users below min activity", () => {
    expect(evaluateEligibility({ ...base, cans: 10 }, cfg).reason).toBe("min-activity");
  });

  it("enforces cooldown for recent winners", () => {
    expect(evaluateEligibility({ ...base, lastWonAt: "2026-03-15" }, cfg).reason).toBe("cooldown");
    expect(evaluateEligibility({ ...base, lastWonAt: "2025-12-15" }, cfg).eligible).toBe(true);
  });

  it("excludes flagged accounts", () => {
    expect(evaluateEligibility({ ...base, flagged: true }, cfg).reason).toBe("flagged");
  });

  it("breaks cans tie by streak", () => {
    const a: Contender = { ...base, userId: "a", handle: "a", cans: 200, streak: 30 };
    const b: Contender = { ...base, userId: "b", handle: "b", cans: 200, streak: 20 };
    const r = resolveMonthlyWinners([a, b], cfg);
    expect(r.global?.winner.userId).toBe("a");
    expect(r.global?.tieBrokenBy).toBe("streak");
  });

  it("global winner is excluded from regional contention", () => {
    const top: Contender = { ...base, userId: "top", handle: "top", region: "India", cans: 500, streak: 50 };
    const second: Contender = { ...base, userId: "second", handle: "second", region: "India", cans: 200, streak: 20 };
    const other: Contender = { ...base, userId: "other", handle: "other", region: "USA", cans: 100, streak: 10 };
    const r = resolveMonthlyWinners([top, second, other], cfg);
    expect(r.global?.winner.userId).toBe("top");
    const india = r.regional.find((x) => x.scope === "India");
    expect(india?.winner.userId).toBe("second");
  });
});
