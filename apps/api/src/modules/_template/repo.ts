/**
 * <Feature> data access.
 *
 * One function per query. Functions return raw rows (or arrays of
 * rows), never HTTP errors and never DTOs. Conversions happen in
 * service.ts.
 *
 * Pull `db` and your tables in:
 *
 *   import { db } from "../../db/client.js";
 *   import { templateThings } from "../../db/schema/template.js";
 *
 * Examples for after PR #3 lands:
 *
 *   export async function listThings(limit: number) {
 *     return db.select().from(templateThings).limit(limit);
 *   }
 *
 *   export async function findThingById(id: string) {
 *     const rows = await db.select().from(templateThings)
 *       .where(eq(templateThings.id, id)).limit(1);
 *     return rows[0] ?? null;
 *   }
 */

// import { db } from "../../db/client.js";
// import type { Db } from "../../db/client.js";

// PR #2 stub — replace with real Drizzle queries when porting a feature.
export async function _placeholder(): Promise<void> {
  return;
}
