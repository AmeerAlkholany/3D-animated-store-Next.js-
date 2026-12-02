import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseCookies, serializeCookie, clearCookie } from "../server/http/cookies";
import { ApiError, normalizeError } from "../server/http/errors";
import { consumeRateLimit, rateLimitKey } from "../server/http/rate-limit";

describe("error normalisation", () => {
  it("passes an ApiError straight through", () => {
    const error = ApiError.forbidden("nope");
    expect(normalizeError(error)).toBe(error);
  });

  it("turns a unique-constraint violation into a 409", () => {
    const prismaError = Object.assign(new Error("Unique constraint failed"), {
      name: "PrismaClientKnownRequestError",
      code: "P2002",
      meta: { target: ["email"] },
    });

    const mapped = normalizeError(prismaError);
    expect(mapped.status).toBe(409);
    expect(mapped.details).toEqual({ fields: ["email"] });
  });

  it("turns a missing record into a 404", () => {
    const prismaError = Object.assign(new Error("Record to update not found."), {
      name: "PrismaClientKnownRequestError",
      code: "P2025",
    });

    expect(normalizeError(prismaError).status).toBe(404);
  });

  it("maps Zod failures to field issues", () => {
    const result = z.object({ email: z.string().email() }).safeParse({ email: "not-an-email" });
    expect(result.success).toBe(false);

    if (result.success) return;
    const mapped = normalizeError(result.error);

    expect(mapped.status).toBe(422);
    expect(mapped.code).toBe("VALIDATION_ERROR");
    expect(mapped.details).toMatchObject({ issues: [{ path: "email" }] });
  });

  it("never leaks an unexpected error's message", () => {
    const mapped = normalizeError(new Error("postgres://user:pw@host/db"));
    expect(mapped.status).toBe(500);
    expect(mapped.message).not.toContain("postgres://");
  });

  it("sets Retry-After on a rate-limit error", () => {
    expect(ApiError.tooManyRequests(undefined, 42).headers).toEqual({ "Retry-After": "42" });
  });
});

describe("cookies", () => {
  it("parses a cookie header", () => {
    expect(parseCookies("vs_at=abc; vs_guest=xyz")).toEqual({ vs_at: "abc", vs_guest: "xyz" });
    expect(parseCookies(null)).toEqual({});
    expect(parseCookies("garbage")).toEqual({});
  });

  it("marks session cookies HttpOnly and SameSite=Lax", () => {
    const cookie = serializeCookie("vs_at", "token", { maxAge: 900 });

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=900");
  });

  it("can scope a cookie to a path", () => {
    expect(serializeCookie("vs_rt", "token", { path: "/api/auth" })).toContain("Path=/api/auth");
  });

  it("expires a cookie by clearing it", () => {
    expect(clearCookie("vs_at")).toContain("Max-Age=0");
  });
});

describe("rate limiting", () => {
  it("allows the quota, then blocks with a retry delay", () => {
    const key = rateLimitKey("test:window", [Math.random().toString(36)]);
    const options = { limit: 2, windowSeconds: 60 };

    expect(consumeRateLimit(key, options).allowed).toBe(true);
    expect(consumeRateLimit(key, options).allowed).toBe(true);

    const blocked = consumeRateLimit(key, options);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("scopes by hashed identifier", () => {
    const first = rateLimitKey("auth:login", ["a@example.com"]);
    const second = rateLimitKey("auth:login", ["A@EXAMPLE.COM"]);

    expect(first).toBe(second);
    expect(first).not.toContain("example.com");
  });
});
