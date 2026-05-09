/**
 * drizzle-kit configuration.
 *
 * Schema lives next to the runtime code at apps/api/src/db/schema/*.ts —
 * the api owns it, this file just tells drizzle-kit where to look. The
 * generated SQL lives here in infra/db/migrations/ so all "infra" stays
 * in one place.
 *
 * IMPORTANT: drizzle-kit resolves the `schema` and `out` paths relative
 * to the CWD where it's invoked, NOT relative to this file. Always run
 * via the root npm scripts (which set CWD to the monorepo root and
 * inject .env via dotenv-cli):
 *   npm run db:generate
 *   npm run db:migrate
 *   npm run db:push
 *   npm run db:studio
 */

import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./apps/api/src/db/schema/*.ts",
  out: "./infra/db/migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  verbose: true,
  strict: true,
});
