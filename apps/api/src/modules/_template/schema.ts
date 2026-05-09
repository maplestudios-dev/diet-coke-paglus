/**
 * <Feature> request/response schemas.
 *
 * In real modules these come from `@dcc/shared` so the frontend uses
 * the same definitions. Local schemas are only acceptable for things
 * the frontend never sees (internal admin endpoints, etc.).
 *
 *   import { LogCanRequestSchema } from "@dcc/shared/schemas/cans";
 */

import { z } from "zod";

// EXAMPLE — replace with real schemas (or import from @dcc/shared).
export const TemplateGetQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type TemplateGetQuery = z.infer<typeof TemplateGetQuerySchema>;

export const TemplateItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});
export type TemplateItem = z.infer<typeof TemplateItemSchema>;

export const TemplateGetResponseSchema = z.object({
  items: z.array(TemplateItemSchema),
});
export type TemplateGetResponse = z.infer<typeof TemplateGetResponseSchema>;
