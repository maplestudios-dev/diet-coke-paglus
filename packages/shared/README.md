# @dcc/shared

Source of truth for the request/response contract between `@dcc/web` and `@dcc/api`.

Contains:

- `schemas/<module>.ts` — Zod schemas (request bodies, query params, response shapes).
- `types/<module>.ts` — types derived from those schemas via `z.infer`.
- `constants.ts` — app-wide constants (route paths, cookie names, etc.).

## How to add a new schema

```ts
// src/schemas/cans.ts
import { z } from "zod";

export const CanSourceSchema = z.enum(["manual", "scan", "import"]);

export const LogCanRequestSchema = z.object({
  count: z.number().int().min(1).max(100),
  source: CanSourceSchema,
  image_path: z.string().optional(),
  logged_at: z.string().datetime().optional(),
});
export type LogCanRequest = z.infer<typeof LogCanRequestSchema>;
```

Then re-export from `src/index.ts`:

```ts
export * from "./schemas/cans.js";
```

Both `@dcc/api` (Fastify route validation) and `@dcc/web` (form validation, types for the API client) import from here.

## Status

Phase 1 (this PR): just the package skeleton + `constants.ts`. Schemas are added per-feature starting in PR #4.
