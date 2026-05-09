/**
 * <Feature> business logic.
 *
 * Pure functions. No Fastify, no Drizzle internals, no req/reply.
 * Inputs validated by zod (in routes), outputs are DTOs the route can
 * pass straight to `reply.send`. Throw `HttpError` for problems the
 * caller should know about (NotFound, Conflict, BadRequest...).
 */

import type { TemplateGetQuery, TemplateGetResponse } from "./schema.js";
// import { HttpError } from "../../lib/http-errors.js";
// import * as repo from "./repo.js";

/**
 * Example service function. Replace with real ones when porting a
 * feature. Keep them small and composable.
 */
export async function listThings(query: TemplateGetQuery): Promise<TemplateGetResponse> {
  // const rows = await repo.listThings(query.limit);
  // return { items: rows.map((r) => ({ id: r.id, name: r.name })) };
  void query;
  return { items: [] };
}
