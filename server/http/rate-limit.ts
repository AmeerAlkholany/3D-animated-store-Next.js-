import { createHash } from "node:crypto";
import { ApiError } from "./errors";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 20_000;

export type RateLimitOptions = {
  /** Requests allowed per window. */
  limit: number;
  windowSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/** Hashed so that emails and IPs never sit in memory in plaintext. */
export function rateLimitKey(scope: string, identifiers: (string | null | undefined)[]): string {
  const material = identifiers.filter(Boolean).join("|").toLowerCase();
  return `${scope}:${createHash("sha256").update(material).digest("hex").slice(0, 32)}`;
}

function pruneExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Fixed-window limiter, in process. A single instance is protected precisely;
 * across several instances the effective limit is per instance, which is the
 * documented trade-off of not adding Redis for this deployment's scale.
 */
export function consumeRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const windowMs = options.windowSeconds * 1_000;

  if (buckets.size > MAX_BUCKETS) pruneExpired(now);

  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: options.limit - 1, retryAfterSeconds: options.windowSeconds };
  }

  existing.count += 1;
  const remaining = Math.max(0, options.limit - existing.count);

  return {
    allowed: existing.count <= options.limit,
    remaining,
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1_000)),
  };
}

/** Throws 429 with a Retry-After header once the caller is over the limit. */
export function enforceRateLimit(key: string, options: RateLimitOptions): void {
  const result = consumeRateLimit(key, options);
  if (!result.allowed) throw ApiError.tooManyRequests(undefined, result.retryAfterSeconds);
}
