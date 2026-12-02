import { z } from "zod";
import { ApiError, toFieldIssues } from "./errors";
import { uuidSchema } from "../validation/common";

/**
 * Validates a URL's query string. Unknown keys are stripped, and every field the
 * service sees has a value — defaults from the schema included.
 */
export function parseQuery<S extends z.ZodType>(url: URL, schema: S): z.output<S> {
  const raw: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    if (!(key in raw)) raw[key] = value;
  }

  const result = schema.safeParse(raw);
  if (!result.success) throw ApiError.validation(toFieldIssues(result.error), "Invalid query parameters.");

  return result.data;
}

/**
 * Reads and validates a JSON request body. Unknown keys are dropped rather than
 * passed to Prisma, which is what prevents mass assignment through extra fields.
 */
export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  let raw: unknown;

  try {
    raw = await request.json();
  } catch {
    throw ApiError.badRequest("Request body must be valid JSON.");
  }

  const result = schema.safeParse(raw);
  if (!result.success) throw ApiError.validation(toFieldIssues(result.error));

  return result.data;
}

/** For endpoints that accept an optional body, such as logout with a hint. */
export async function readOptionalJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S> | null> {
  const length = request.headers.get("content-length");
  if (length === "0") return null;

  try {
    const raw = await request.json();
    const result = schema.safeParse(raw);
    if (!result.success) throw ApiError.validation(toFieldIssues(result.error));
    return result.data;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}


/** A malformed id can never exist, so it is a 404 rather than a 400. */
export function uuidParam(value: string): string {
  const result = uuidSchema.safeParse(value);
  if (!result.success) throw ApiError.notFound();
  return result.data;
}
