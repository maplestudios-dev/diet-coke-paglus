/**
 * @dcc/api environment configuration.
 *
 * Loads .env files (monorepo root first, then apps/api-local fallback)
 * and validates the result with zod. Importing this module is a hard
 * fail-fast: if required env vars are missing or malformed, the
 * process exits with a list of issues before any route handler ever
 * runs. This is the single source of truth for env values; downstream
 * modules import { env } from this file rather than reading
 * process.env directly.
 */

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { config as loadEnv } from "dotenv";
import { z } from "zod";

const __dirname = dirname(fileURLToPath(import.meta.url));
// apps/api/src/config/env.ts → apps/api/src/config → apps/api/src → apps/api → apps → MONOREPO ROOT
const MONOREPO_ROOT_ENV = resolve(__dirname, "../../../../.env");

// Layer .env files: monorepo root wins; local apps/api/.env fills any gaps.
// Neither call mutates already-set process.env values, so explicit env
// (e.g. from the shell or `--env-file`) always takes precedence.
loadEnv({ path: MONOREPO_ROOT_ENV });
loadEnv();

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8787),
  HOST: z.string().default("0.0.0.0"),
  WEB_ORIGIN: z.string().url().default("http://localhost:8080"),

  // Postgres — required even in dev so we fail fast on a misconfigured local.
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Sessions
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters"),
  SESSION_COOKIE_NAME: z.string().min(1).default("dcc_session"),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(180),

  // S3-compatible storage. Endpoint/credentials are optional in PR #2 because
  // storage features ship in PR #6 — but if any of S3_ACCESS_KEY_ID /
  // S3_SECRET_ACCESS_KEY is set, both must be set (enforced via .refine below).
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().min(1).default("us-east-1"),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_BUCKET_SCANS: z.string().min(1).default("dcc-scans"),
  S3_BUCKET_AVATARS: z.string().min(1).default("dcc-avatars"),
  S3_PUBLIC_BASE_URL: z.string().url().optional(),

  // AI — optional until PRs #7a/7b land scan/import features.
  GEMINI_API_KEY: z.string().optional(),
});

const refined = EnvSchema.refine(
  (e) =>
    (e.S3_ACCESS_KEY_ID === undefined && e.S3_SECRET_ACCESS_KEY === undefined) ||
    (e.S3_ACCESS_KEY_ID !== undefined && e.S3_SECRET_ACCESS_KEY !== undefined),
  {
    message: "S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY must be set together",
    path: ["S3_ACCESS_KEY_ID"],
  },
);

export type Env = z.infer<typeof EnvSchema>;

const parsed = refined.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("[env] invalid configuration — fix .env before starting:");
  for (const issue of parsed.error.issues) {
    // eslint-disable-next-line no-console
    console.error(`  - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
  }
  process.exit(1);
}

export const env: Env = parsed.data;

/** True only in NODE_ENV === "production". */
export const isProd = env.NODE_ENV === "production";
/** True only in NODE_ENV === "test". */
export const isTest = env.NODE_ENV === "test";
