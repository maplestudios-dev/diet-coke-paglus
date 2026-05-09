// ────────────────────────────────────────────────────────────────────────────
// Monthly Reward Eligibility Rules (mock implementation)
//
// Rules enforced:
//  1. COOLDOWN — a user who won in the last N months cannot win again
//     (default 3 months). Keeps the spotlight rotating.
//  2. ONE PRIZE PER USER PER MONTH — a user winning the global crate is
//     removed from regional contention that same month.
//  3. TIE-BREAKERS (in order):
//        a. Higher cans logged
//        b. Longer current streak
//        c. Earlier account creation (loyalty)
//        d. Lexicographic handle (deterministic final fallback)
//  4. MIN ACTIVITY — must meet a minimum cans threshold to be eligible
//     (default 50 cans / month).
//  5. FLAGGED accounts (anti-cheat) are excluded.
// ────────────────────────────────────────────────────────────────────────────

export type Contender = {
  userId: string;
  name: string;
  handle: string;
  region: string;          // e.g. "India", "Mexico", "Global"
  flag: string;
  cans: number;
  streak: number;
  joinedAt: string;        // ISO date
  lastWonAt?: string;      // ISO date of most recent win (if any)
  flagged?: boolean;
};

export type EligibilityConfig = {
  cooldownMonths: number;
  minCans: number;
  currentMonth: string;    // YYYY-MM, e.g. "2026-05"
};

export type Disqualification =
  | "cooldown"
  | "min-activity"
  | "flagged"
  | "won-global-this-month";

export type EvaluatedContender = Contender & {
  eligible: boolean;
  reason?: Disqualification;
};

export type ResolvedWinner = {
  scope: "global" | string;        // "global" or region name
  winner: EvaluatedContender;
  runnerUp?: EvaluatedContender;
  tieBrokenBy?: "cans" | "streak" | "joinedAt" | "handle";
};

const DEFAULTS: EligibilityConfig = {
  cooldownMonths: 3,
  minCans: 50,
  currentMonth: "2026-05",
};

function monthsBetween(aIso: string, bYM: string): number {
  const a = new Date(aIso);
  const [y, m] = bYM.split("-").map(Number);
  return (y - a.getFullYear()) * 12 + (m - 1 - a.getMonth());
}

export function evaluateEligibility(
  c: Contender,
  cfg: EligibilityConfig = DEFAULTS,
): EvaluatedContender {
  if (c.flagged) return { ...c, eligible: false, reason: "flagged" };
  if (c.cans < cfg.minCans) return { ...c, eligible: false, reason: "min-activity" };
  if (c.lastWonAt && monthsBetween(c.lastWonAt, cfg.currentMonth) < cfg.cooldownMonths) {
    return { ...c, eligible: false, reason: "cooldown" };
  }
  return { ...c, eligible: true };
}

// Returns 1 if a wins, -1 if b wins, 0 if truly identical.
// Also returns which field broke the tie.
function compare(
  a: Contender,
  b: Contender,
): { winner: 1 | -1 | 0; by: ResolvedWinner["tieBrokenBy"] } {
  if (a.cans !== b.cans) return { winner: a.cans > b.cans ? 1 : -1, by: "cans" };
  if (a.streak !== b.streak) return { winner: a.streak > b.streak ? 1 : -1, by: "streak" };
  const aJ = new Date(a.joinedAt).getTime();
  const bJ = new Date(b.joinedAt).getTime();
  if (aJ !== bJ) return { winner: aJ < bJ ? 1 : -1, by: "joinedAt" };
  if (a.handle !== b.handle) return { winner: a.handle < b.handle ? 1 : -1, by: "handle" };
  return { winner: 0, by: undefined };
}

function pickWinner(pool: EvaluatedContender[]): {
  winner?: EvaluatedContender;
  runnerUp?: EvaluatedContender;
  tieBrokenBy?: ResolvedWinner["tieBrokenBy"];
} {
  const eligible = pool.filter((c) => c.eligible);
  if (eligible.length === 0) return {};
  const sorted = [...eligible].sort((a, b) => -compare(a, b).winner);
  const winner = sorted[0];
  const runnerUp = sorted[1];
  const tieBrokenBy = runnerUp ? compare(winner, runnerUp).by : undefined;
  // If cans differ between #1 and #2, no tie was broken — first criterion settled it.
  const broke = runnerUp && winner.cans === runnerUp.cans ? tieBrokenBy : undefined;
  return { winner, runnerUp, tieBrokenBy: broke };
}

export function resolveMonthlyWinners(
  contenders: Contender[],
  cfg: EligibilityConfig = DEFAULTS,
): {
  global?: ResolvedWinner;
  regional: ResolvedWinner[];
  evaluated: EvaluatedContender[];
} {
  const evaluated = contenders.map((c) => evaluateEligibility(c, cfg));

  // 1) Global winner
  const g = pickWinner(evaluated);
  const global: ResolvedWinner | undefined = g.winner
    ? { scope: "global", winner: g.winner, runnerUp: g.runnerUp, tieBrokenBy: g.tieBrokenBy }
    : undefined;

  // 2) Regional winners — exclude the global winner (rule 2: one prize per user)
  const regions = Array.from(new Set(contenders.map((c) => c.region)));
  const regional: ResolvedWinner[] = [];
  for (const region of regions) {
    const pool = evaluated
      .filter((c) => c.region === region)
      .map((c) =>
        global && c.userId === global.winner.userId
          ? { ...c, eligible: false, reason: "won-global-this-month" as const }
          : c,
      );
    const r = pickWinner(pool);
    if (r.winner) {
      regional.push({
        scope: region,
        winner: r.winner,
        runnerUp: r.runnerUp,
        tieBrokenBy: r.tieBrokenBy,
      });
    }
  }

  return { global, regional, evaluated };
}

// ─── Mock data for May 2026 (India closed beta · 7 metros) ─────────────────
// "region" = city scope. Numbers tuned for a 100-seat closed beta.
export const MOCK_CONTENDERS: Contender[] = [
  // Mumbai
  { userId: "u1",  name: "Aarav Mehta",       handle: "fizzlord",   region: "Mumbai",    flag: "🇮🇳", cans: 184, streak: 38, joinedAt: "2026-02-11" },
  { userId: "u2",  name: "Meera Nair",        handle: "mumice",     region: "Mumbai",    flag: "🇮🇳", cans:  84, streak: 11, joinedAt: "2026-03-02" },
  // Bengaluru — Priya ties Aarav's tie-break path via streak
  { userId: "u3",  name: "Priya Iyer",        handle: "blrfizz",    region: "Bengaluru", flag: "🇮🇳", cans: 167, streak: 29, joinedAt: "2026-02-19", lastWonAt: "2026-04-30" }, // cooldown — won April
  { userId: "u4",  name: "Vihaan Pillai",     handle: "blrcrush",   region: "Bengaluru", flag: "🇮🇳", cans:  91, streak: 14, joinedAt: "2026-03-14" },
  // Delhi
  { userId: "u5",  name: "Rohan Kapoor",      handle: "dilliboy",   region: "Delhi",     flag: "🇮🇳", cans: 152, streak: 24, joinedAt: "2026-02-25" },
  // NCR
  { userId: "u6",  name: "Ishaan Malhotra",   handle: "ncrcrush",   region: "NCR",       flag: "🇮🇳", cans: 112, streak: 15, joinedAt: "2026-03-08" },
  // Hyderabad
  { userId: "u7",  name: "Ananya Rao",        handle: "hydcola",    region: "Hyderabad", flag: "🇮🇳", cans: 141, streak: 21, joinedAt: "2026-02-28" },
  { userId: "u8",  name: "Saanvi Reddy",      handle: "hydsip",     region: "Hyderabad", flag: "🇮🇳", cans:  38, streak:  4, joinedAt: "2026-04-12" }, // below min
  // Chennai
  { userId: "u9",  name: "Karthik Subramani", handle: "chnmfizz",   region: "Chennai",   flag: "🇮🇳", cans: 128, streak: 19, joinedAt: "2026-03-01" },
  // Pune
  { userId: "u10", name: "Aditi Joshi",       handle: "punefizz",   region: "Pune",      flag: "🇮🇳", cans: 119, streak: 17, joinedAt: "2026-03-05" },
  // Flagged (anti-cheat) — NCR
  { userId: "u11", name: "Veer Sinha",        handle: "ncrturbo",   region: "NCR",       flag: "🇮🇳", cans: 410, streak: 19, joinedAt: "2026-03-12", flagged: true },
];
