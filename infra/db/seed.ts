/**
 * Dev/seed fixtures.
 *
 * Populated in PR #3. Today this just verifies the DATABASE_URL is
 * reachable so the wiring can be smoke-tested before any real schema
 * exists.
 *
 * Run from the monorepo root:
 *   npm run db:seed
 */

import { Pool } from "pg";
import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: resolve(__dirname, "../../.env") });

if (!process.env.DATABASE_URL) {
  console.error("[seed] DATABASE_URL is required");
  process.exit(1);
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const { rows } = await pool.query<{ now: Date }>("select now() as now");
  console.log(`[seed] connected → ${rows[0]?.now?.toISOString() ?? "?"}`);
  console.log("[seed] no fixtures yet — schema lands in PR #3");
  await pool.end();
}

main().catch((err) => {
  console.error("[seed] failed:", err);
  process.exit(1);
});
