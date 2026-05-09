/**
 * Database client.
 *
 * One Pool per process; one Drizzle instance bound to it. Modules
 * import { db } from this file rather than constructing their own
 * pool, so connections are shared and transactions work cleanly.
 *
 * Schema is empty in PR #2 — populated in PR #3 (`feat/p3-db-schema`).
 * Adding tables there will make `db.query.<table>...` and
 * `db.select().from(<table>)` automatically typed.
 */

import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";

import { env, isProd } from "../config/env.js";
import * as schema from "./schema/index.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  // Production deployments behind a TLS-terminating proxy still want
  // sslmode=require — but if the URL doesn't specify it, fall back
  // to no-SSL so local dev against a plain Postgres just works.
  ssl: isProd && !/sslmode=/.test(env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined,
});

pool.on("error", (err) => {
  // Idle clients can throw network errors; surface them so we know.
  // eslint-disable-next-line no-console
  console.error("[db] idle client error", err);
});

export type Db = NodePgDatabase<typeof schema>;
export const db: Db = drizzle(pool, { schema });

/** Close the pool. Call on graceful shutdown. */
export async function closeDb(): Promise<void> {
  await pool.end();
}
