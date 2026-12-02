/**
 * Structured JSON logging. One line per event, so logs stay parseable by Cloud
 * Logging and friends. Anything that looks like a credential is redacted before
 * it can reach the log stream.
 */

export type LogLevel = "info" | "warn" | "error";

const SENSITIVE_KEY = /pass|token|secret|authorization|cookie|apikey|api_key|card|cvv|iban/i;
const MAX_STRING_LENGTH = 800;
const MAX_DEPTH = 5;

function serializeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }
  return { message: String(error) };
}

function sanitize(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.length > MAX_STRING_LENGTH ? `${value.slice(0, MAX_STRING_LENGTH)}…` : value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) return serializeError(value);
  if (depth >= MAX_DEPTH) return "[truncated]";

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitize(item, depth + 1));
  }

  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(source)) {
      result[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : sanitize(item, depth + 1);
    }
    return result;
  }

  return String(value);
}

export function log(level: LogLevel, event: string, fields: Record<string, unknown> = {}): void {
  const record = {
    ...(sanitize(fields) as Record<string, unknown>),
    time: new Date().toISOString(),
    level,
    event,
  };

  let line: string;
  try {
    line = JSON.stringify(record);
  } catch {
    line = JSON.stringify({ time: record.time, level, event, logError: "unserializable fields" });
  }

  if (level === "error") console.error(line);
  else console.log(line);
}

export function logRequestFailure(input: {
  requestId: string;
  method: string;
  path: string;
  status: number;
  code: string;
  message: string;
  error?: unknown;
  durationMs: number;
}): void {
  const level: LogLevel = input.status >= 500 ? "error" : "warn";
  const fields: Record<string, unknown> = {
    requestId: input.requestId,
    method: input.method,
    path: input.path,
    status: input.status,
    code: input.code,
    durationMs: input.durationMs,
    message: input.message,
  };

  if (input.status >= 500 && input.error) {
    fields.error = serializeError(input.error);
  }

  log(level, "request.failed", fields);
}
