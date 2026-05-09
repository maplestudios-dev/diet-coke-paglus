# `modules/_template`

Template for feature modules. Each feature (cans, feed, leaderboard, …) lands as one folder following this pattern:

```text
modules/<feature>/
├── schema.ts    # request/response zod schemas (re-export from @dcc/shared)
├── repo.ts      # database access, one function per query (Drizzle)
├── service.ts   # pure business logic; depends on repo + helpers
├── routes.ts    # Fastify route registration + handlers
└── README.md    # what this module owns and which Supabase RPC it replaces
```

## How to add a new module

```bash
cp -r apps/api/src/modules/_template apps/api/src/modules/<feature>
# rename TemplateXxx → <Feature>Xxx everywhere
```

Then in `app.ts`:

```ts
import { registerTemplateRoutes } from "./modules/_template/routes.js";

await app.register(registerTemplateRoutes, { prefix: "/template" });
```

## Layering rules

- **routes** know about Fastify, http codes, validation, sessions. Nothing else.
- **service** knows business rules. Returns DTOs, throws `HttpError`. Has zero Fastify imports.
- **repo** knows Drizzle and the schema. Returns rows. Throws nothing.
- **schema** is just types + zod. Importable from anywhere, no side effects.

If you find a layer reaching past its neighbor (a route doing SQL, a service formatting an HTTP response), the module is wrong.

## Testing

Each module ships with a vitest file at `apps/api/test/<feature>.test.ts`:

```ts
import { buildApp } from "../src/app.js";
import { describe, it, expect } from "vitest";

describe("<feature>", () => {
  it("rejects bad input", async () => {
    const app = await buildApp({ logger: false });
    const r = await app.inject({ method: "POST", url: "/api/<feature>", payload: {} });
    expect(r.statusCode).toBe(400);
    expect(r.json().code).toBe("VALIDATION_ERROR");
    await app.close();
  });
});
```
