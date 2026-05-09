/**
 * Global error handler.
 *
 * All errors raised during a request — explicit `throw new HttpError(...)`,
 * zod validation failures from the type provider, Fastify validation hooks,
 * or anything unhandled — funnel through here and become a JSON response
 * with a stable shape:
 *
 *   { code: string, message: string, details?: unknown }
 *
 * That stable shape is the contract the frontend's API client switches on.
 */

import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

import { isProd } from "../config/env.js";
import { HttpError, isHttpError } from "../lib/http-errors.js";

interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

function zodErrorBody(err: ZodError): ErrorBody {
  return {
    code: "VALIDATION_ERROR",
    message: "Request validation failed",
    details: err.issues.map((issue) => ({
      path: issue.path,
      message: issue.message,
      code: issue.code,
    })),
  };
}

function isFastifyValidationError(err: unknown): err is FastifyError {
  return (
    typeof err === "object" &&
    err !== null &&
    "validation" in err &&
    Array.isArray((err as { validation?: unknown }).validation)
  );
}

export function errorHandler(
  err: FastifyError | Error,
  req: FastifyRequest,
  reply: FastifyReply,
): FastifyReply {
  // 1. zod validation surfaced by fastify-type-provider-zod
  if (err instanceof ZodError) {
    return reply.status(400).send(zodErrorBody(err));
  }

  // 2. Fastify's built-in JSON-schema validation (rare with our type
  // provider but possible if a route declares a JSON schema directly)
  if (isFastifyValidationError(err)) {
    return reply.status(400).send({
      code: "VALIDATION_ERROR",
      message: err.message,
      details: err.validation,
    });
  }

  // 3. Our own thrown HttpErrors
  if (isHttpError(err)) {
    const body: ErrorBody = { code: err.code, message: err.message };
    if (err.details !== undefined) body.details = err.details;
    return reply.status(err.statusCode).send(body);
  }

  // 4. Anything else: log + 500. Hide internals in prod.
  req.log.error({ err }, "unhandled error");
  return reply.status(500).send({
    code: "INTERNAL_ERROR",
    message: isProd ? "Internal server error" : err.message || String(err),
  });
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler(errorHandler);

  // Default 404 → consistent JSON shape so clients don't get HTML.
  app.setNotFoundHandler((req, reply) => {
    return reply.status(404).send({
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.url} not found`,
    });
  });

  // Re-export HttpError class on the app for convenience inside route
  // handlers that don't want to import it directly. Keeps the call site
  // shorter: `throw req.server.HttpError.notFound("can")`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (app as any).HttpError = HttpError;
}
