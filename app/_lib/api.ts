/**
 * The client's view of the REST API in `app/api`.
 *
 * Only client components use this: they talk to `/api/*` over HTTP, and
 * `credentials: "same-origin"` is what keeps the `vs_guest` cart cookie and the
 * access token attached. Server Components call `server/modules/**` directly
 * instead — a request out to our own origin would need an absolute base URL that
 * the deployment does not have at build time.
 *
 * Every success is `{ data }` (`server/http/response.ts`) and every failure is
 * `{ error: { code, message, details } }`, so the wrapper unwraps the first and
 * throws the second as an `ApiRequestError` carrying the machine-readable code.
 */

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

const errorCodes = new Set<string>([
  "BAD_REQUEST",
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "UNPROCESSABLE_ENTITY",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "RATE_LIMITED",
  "SERVICE_UNAVAILABLE",
  "INTERNAL_ERROR",
]);

/** The request never reached the server, so there is no status or code. */
export type RequestFailureCode = ApiErrorCode | "NETWORK_ERROR";

export class ApiRequestError extends Error {
  /** 0 when the request never got a response. */
  readonly status: number;
  readonly code: RequestFailureCode;
  readonly details?: unknown;

  constructor(status: number, code: RequestFailureCode, message: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** `details.issues` from a 422, and nothing else. */
  get fieldIssues(): { path: string; message: string }[] {
    const issues = (this.details as { issues?: unknown } | undefined)?.issues;
    return Array.isArray(issues) ? (issues as { path: string; message: string }[]) : [];
  }
}

type ErrorEnvelope = { error?: { code?: unknown; message?: unknown; details?: unknown } };

export type ApiRequestInit = Omit<RequestInit, "body"> & {
  /** Sent as a JSON body, with the header set for you. */
  json?: unknown;
  body?: BodyInit | null;
};

export async function apiRequest<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const { json, headers, ...rest } = init;

  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");
  if (json !== undefined) requestHeaders.set("Content-Type", "application/json");

  let response: Response;

  try {
    response = await fetch(path, {
      ...rest,
      headers: requestHeaders,
      credentials: "same-origin",
      body: json === undefined ? rest.body : JSON.stringify(json),
    });
  } catch (cause) {
    throw new ApiRequestError(
      0,
      "NETWORK_ERROR",
      "The request could not reach the server. Check the connection and try again.",
      cause,
    );
  }

  // A successful DELETE answers 204 with no body.
  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as
    | ({ data?: unknown } & ErrorEnvelope)
    | null;

  if (!response.ok) {
    const code = payload?.error?.code;
    const message = payload?.error?.message;

    throw new ApiRequestError(
      response.status,
      typeof code === "string" && errorCodes.has(code) ? (code as ApiErrorCode) : "INTERNAL_ERROR",
      typeof message === "string" && message ? message : `The request failed (${response.status}).`,
      payload?.error?.details,
    );
  }

  if (!payload || !("data" in payload)) {
    throw new ApiRequestError(
      response.status,
      "INTERNAL_ERROR",
      "The server returned an unexpected response.",
    );
  }

  return payload.data as T;
}
