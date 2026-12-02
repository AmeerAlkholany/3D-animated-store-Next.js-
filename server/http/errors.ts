import { z } from "zod";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "UNPROCESSABLE_ENTITY"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export type FieldIssue = {
  path: string;
  message: string;
  code?: string;
};

export type ApiErrorOptions = {
  details?: unknown;
  cause?: unknown;
  /** Extra response headers, e.g. Retry-After. */
  headers?: Record<string, string>;
};

/**
 * An error that is safe to describe to the client. Anything else that escapes a
 * handler is reported as a generic 500 and logged in full.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: unknown;
  readonly headers?: Record<string, string>;

  constructor(status: number, code: ApiErrorCode, message: string, options: ApiErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = options.details;
    this.headers = options.headers;
  }

  static badRequest(message = "The request could not be understood.", options: ApiErrorOptions = {}) {
    return new ApiError(400, "BAD_REQUEST", message, options);
  }

  static validation(issues: FieldIssue[], message = "The request contains invalid fields.") {
    return new ApiError(422, "VALIDATION_ERROR", message, { details: { issues } });
  }

  static unauthenticated(message = "Authentication is required.") {
    return new ApiError(401, "UNAUTHENTICATED", message);
  }

  /** Used when a resource exists but belongs to somebody else, to avoid leaking its existence. */
  static forbidden(message = "You do not have access to this resource.") {
    return new ApiError(403, "FORBIDDEN", message);
  }

  static notFound(message = "The resource does not exist.") {
    return new ApiError(404, "NOT_FOUND", message);
  }

  static conflict(message: string, options: ApiErrorOptions = {}) {
    return new ApiError(409, "CONFLICT", message, options);
  }

  static unprocessable(message: string, options: ApiErrorOptions = {}) {
    return new ApiError(422, "UNPROCESSABLE_ENTITY", message, options);
  }

  static tooManyRequests(message = "Too many requests. Please slow down.", retryAfterSeconds = 60) {
    return new ApiError(429, "RATE_LIMITED", message, {
      details: { retryAfterSeconds },
      headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))) },
    });
  }

  static payloadTooLarge(message = "Request body is too large.") {
    return new ApiError(413, "PAYLOAD_TOO_LARGE", message);
  }

  static unsupportedMediaType(message = "Content-Type must be application/json.") {
    return new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", message);
  }

  static unavailable(message = "This feature is not configured on the server.") {
    return new ApiError(503, "SERVICE_UNAVAILABLE", message);
  }

  static internal(message = "Something went wrong.", cause?: unknown) {
    return new ApiError(500, "INTERNAL_ERROR", message, { cause });
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function toFieldIssues(error: z.ZodError): FieldIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join(".") || "(root)",
    message: issue.message,
    code: issue.code,
  }));
}

/** Reads a code such as `P2002` off a Prisma error without importing the client. */
function prismaErrorCode(error: unknown): { code: string; target: string[] } | null {
  if (typeof error !== "object" || error === null) return null;

  const candidate = error as { name?: unknown; code?: unknown; meta?: unknown };
  const name = typeof candidate.name === "string" ? candidate.name : "";
  const code = typeof candidate.code === "string" ? candidate.code : "";

  if (!name.startsWith("PrismaClient") && !/^P\d{4}$/.test(code)) return null;
  if (!/^P\d{4}$/.test(code)) return null;

  const meta = candidate.meta as { target?: unknown } | undefined;
  const target = meta?.target;
  const fields = Array.isArray(target)
    ? target.map(String)
    : typeof target === "string"
      ? [target]
      : [];

  return { code, target: fields };
}

/**
 * Maps anything thrown inside a handler onto an ApiError. Database constraint
 * violations get an honest 409 instead of a 500, and nothing internal leaks.
 */
export function normalizeError(error: unknown): ApiError {
  if (isApiError(error)) return error;

  if (error instanceof z.ZodError) return ApiError.validation(toFieldIssues(error));

  const prisma = prismaErrorCode(error);
  if (prisma) {
    switch (prisma.code) {
      case "P2002":
        return ApiError.conflict("A record with these values already exists.", {
          details: prisma.target.length > 0 ? { fields: prisma.target } : undefined,
        });
      case "P2003":
        return ApiError.conflict(
          "This change is blocked by records that reference it. Archive it instead of deleting it, or remove the references first.",
        );
      case "P2025":
        return ApiError.notFound();
      case "P2034":
        return ApiError.conflict("The request conflicted with a concurrent change. Please retry.");
      default:
        return ApiError.internal("A database error occurred.", error);
    }
  }

  if (error instanceof Error && /Invalid `prisma\./i.test(error.message)) {
    // Prisma validation errors mean we sent a query the schema rejects: a bug,
    // never the caller's fault.
    return ApiError.internal("A database error occurred.", error);
  }

  return ApiError.internal("Something went wrong.", error);
}
