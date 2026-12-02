import type { ApiError } from "./errors";

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
};

export type JsonOptions = {
  status?: number;
  meta?: PaginationMeta;
  headers?: HeadersInit;
  cookies?: string[];
  /** Overrides the default `no-store`; only public, non-personalised data is cacheable. */
  cacheControl?: string;
};

export const PUBLIC_CACHE_CONTROL = "public, max-age=30, s-maxage=60, stale-while-revalidate=300";

/** BigInt ids (order items, inventory movements) cannot be JSON encoded as-is. */
function jsonReplacer(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? value.toString() : value;
}

export function jsonResponse(body: unknown, options: JsonOptions = {}): Response {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cache-Control", options.cacheControl ?? "no-store");

  for (const cookie of options.cookies ?? []) {
    headers.append("Set-Cookie", cookie);
  }

  const payload = options.meta ? { ...(body as Record<string, unknown>), meta: options.meta } : body;

  return new Response(JSON.stringify(payload, jsonReplacer), {
    status: options.status ?? 200,
    headers,
  });
}

/** `{ "data": ... }` — the shape every successful response uses. */
export function ok<T>(data: T, options: JsonOptions = {}): Response {
  return jsonResponse({ data }, options);
}

export function created<T>(data: T, options: JsonOptions = {}): Response {
  return jsonResponse({ data }, { ...options, status: 201 });
}

/** `{ "data": [...], "meta": { page, limit, total, totalPages, hasMore } }` */
export function paginated<T>(items: T[], meta: PaginationMeta, options: JsonOptions = {}): Response {
  return jsonResponse({ data: items }, { ...options, meta });
}

export function noContent(options: { cookies?: string[]; headers?: HeadersInit } = {}): Response {
  const headers = new Headers(options.headers);
  headers.set("Cache-Control", "no-store");

  for (const cookie of options.cookies ?? []) {
    headers.append("Set-Cookie", cookie);
  }

  return new Response(null, { status: 204, headers });
}

export function errorResponse(error: ApiError, requestId: string): Response {
  const headers = new Headers(error.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Request-Id", requestId);

  return new Response(
    JSON.stringify({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
      requestId,
    }),
    { status: error.status, headers },
  );
}
