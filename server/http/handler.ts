import { randomUUID } from "node:crypto";
import { ApiError, normalizeError } from "./errors";
import { errorResponse } from "./response";
import { logRequestFailure } from "../logger";

const MAX_BODY_BYTES = 1_048_576; // 1 MB is far more than any endpoint here needs.

export type BaseContext = {
  req: Request;
  requestId: string;
  ip: string;
  url: URL;
};

export type Handler = (ctx: BaseContext) => Promise<Response> | Response;

export type ParamsHandler<P extends Record<string, string>> = (
  ctx: BaseContext & { params: P },
) => Promise<Response> | Response;

/**
 * The client's address, for rate limiting only. Behind a proxy (Cloud Run, Vercel)
 * the left-most X-Forwarded-For entry is the caller.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return (
    request.headers.get("x-real-ip")?.trim() ??
    request.headers.get("cf-connecting-ip")?.trim() ??
    "unknown"
  );
}

/**
 * Rejects oversized bodies and non-JSON payloads. Requiring `application/json`
 * also means a cross-site HTML form cannot drive a state-changing endpoint.
 */
function assertRequestShape(request: Request): void {
  const method = request.method.toUpperCase();
  if (method !== "POST" && method !== "PUT" && method !== "PATCH") return;

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw ApiError.payloadTooLarge();
  }

  const contentType = request.headers.get("content-type");
  if (contentType && !contentType.toLowerCase().startsWith("application/json")) {
    throw ApiError.unsupportedMediaType();
  }
  if (!contentType && declaredLength > 0) {
    throw ApiError.unsupportedMediaType();
  }
}

function withRequestId(response: Response, requestId: string): Response {
  try {
    response.headers.set("X-Request-Id", requestId);
    return response;
  } catch {
    const headers = new Headers(response.headers);
    headers.set("X-Request-Id", requestId);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

async function execute<P extends Record<string, string>>(
  handler: (ctx: BaseContext & { params: P }) => Promise<Response> | Response,
  request: Request,
  params: P,
): Promise<Response> {
  const requestId = request.headers.get("x-request-id")?.slice(0, 64) || randomUUID();
  const startedAt = Date.now();
  const path = new URL(request.url).pathname;

  try {
    assertRequestShape(request);

    const response = await handler({
      req: request,
      params,
      requestId,
      ip: clientIp(request),
      url: new URL(request.url),
    });

    return withRequestId(response, requestId);
  } catch (error) {
    const normalized = normalizeError(error);

    logRequestFailure({
      requestId,
      method: request.method.toUpperCase(),
      path,
      status: normalized.status,
      code: normalized.code,
      message: normalized.message,
      error: normalized.cause ?? error,
      durationMs: Date.now() - startedAt,
    });

    return withRequestId(errorResponse(normalized, requestId), requestId);
  }
}

/** Route handlers without dynamic segments. */
export function route(handler: Handler): (request: Request) => Promise<Response> {
  return (request: Request) => execute<Record<string, string>>(handler, request, {});
}

/** Route handlers for paths such as `/api/products/[slug]`. */
export function routeWithParams<P extends Record<string, string>>(
  handler: ParamsHandler<P>,
): (request: Request, context: { params: Promise<P> }) => Promise<Response> {
  return (request: Request, context: { params: Promise<P> }) =>
    context.params.then((params) => execute<P>(handler, request, params));
}
