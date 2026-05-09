/**
 * HTTP error class used by route handlers and services.
 *
 * Throw `HttpError.notFound("can")` (or any of the named helpers) anywhere
 * inside a request lifecycle and the global error mapper turns it into a
 * `{ code, message, details? }` JSON response with the right status code.
 *
 * Why this and not Fastify's built-in error helpers? We want a stable
 * machine-readable `code` field that the frontend can switch on, and we
 * want every error response to share the same shape — including those
 * thrown from services that don't have access to the reply object.
 */

export class HttpError extends Error {
  public override readonly name = "HttpError";

  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }

  static badRequest(message = "Bad request", details?: unknown): HttpError {
    return new HttpError(400, "BAD_REQUEST", message, details);
  }

  static unauthorized(message = "Sign in required"): HttpError {
    return new HttpError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message = "Forbidden"): HttpError {
    return new HttpError(403, "FORBIDDEN", message);
  }

  static notFound(resource = "Resource"): HttpError {
    return new HttpError(404, "NOT_FOUND", `${resource} not found`);
  }

  static conflict(message = "Conflict", details?: unknown): HttpError {
    return new HttpError(409, "CONFLICT", message, details);
  }

  static unprocessable(message = "Unprocessable entity", details?: unknown): HttpError {
    return new HttpError(422, "UNPROCESSABLE_ENTITY", message, details);
  }

  static tooManyRequests(message = "Too many requests"): HttpError {
    return new HttpError(429, "TOO_MANY_REQUESTS", message);
  }

  static internal(message = "Internal server error"): HttpError {
    return new HttpError(500, "INTERNAL_ERROR", message);
  }
}

/** Type guard so handlers can pattern-match without instanceof noise. */
export function isHttpError(err: unknown): err is HttpError {
  return err instanceof HttpError;
}
