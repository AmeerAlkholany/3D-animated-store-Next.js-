import { randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { JWTPayload } from "jose";
import { authSecret, env } from "../env";
import { ApiError } from "../http/errors";

export type TokenType = "access" | "refresh";

export type VerifiedToken = {
  type: TokenType;
  userId: string;
  sessionId: string;
  email: string;
};

const encoder = new TextEncoder();

function secretKey(): Uint8Array {
  try {
    return encoder.encode(authSecret());
  } catch {
    throw ApiError.unavailable(
      "Authentication is not configured on this server: set AUTH_SECRET (32 characters or more).",
    );
  }
}

/**
 * HS256 tokens carry `typ` in the payload so an access token can never be
 * replayed as a refresh token. `sid` points at the `refresh_sessions` row the
 * token was issued for.
 */
function buildToken(input: {
  type: TokenType;
  userId: string;
  ttlSeconds: number;
  extraClaims: Record<string, unknown>;
}): Promise<string> {
  return new SignJWT({ typ: input.type, ...input.extraClaims })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(input.userId)
    .setIssuer(env.AUTH_ISSUER)
    .setAudience(env.AUTH_AUDIENCE)
    .setIssuedAt()
    .setJti(randomUUID())
    .setExpirationTime(`${input.ttlSeconds}s`)
    .sign(secretKey());
}

export function signAccessToken(input: {
  userId: string;
  sessionId: string;
  email: string;
}): Promise<string> {
  return buildToken({
    type: "access",
    userId: input.userId,
    ttlSeconds: env.AUTH_ACCESS_TTL_SECONDS,
    // The email rides along so role checks cost no database round trip.
    extraClaims: { sid: input.sessionId, email: input.email },
  });
}

export function signRefreshToken(input: {
  userId: string;
  sessionId: string;
}): Promise<string> {
  return buildToken({
    type: "refresh",
    userId: input.userId,
    ttlSeconds: env.AUTH_REFRESH_TTL_SECONDS,
    extraClaims: { sid: input.sessionId },
  });
}

function readString(payload: JWTPayload, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Verifies signature, issuer, audience and token class. */
export async function verifyToken(token: string, expected: TokenType): Promise<VerifiedToken> {
  const secret = secretKey();

  let payload: JWTPayload;
  try {
    const result = await jwtVerify(token, secret, {
      issuer: env.AUTH_ISSUER,
      audience: env.AUTH_AUDIENCE,
      algorithms: ["HS256"],
      clockTolerance: 5,
    });
    payload = result.payload;
  } catch {
    throw ApiError.unauthenticated("This token is invalid or has expired.");
  }

  if (readString(payload, "typ") !== expected) {
    throw ApiError.unauthenticated("This token cannot be used here.");
  }

  const userId = readString(payload, "sub");
  const sessionId = readString(payload, "sid");
  if (!userId || !sessionId) {
    throw ApiError.unauthenticated("This token is missing required claims.");
  }

  return {
    type: expected,
    userId,
    sessionId,
    email: readString(payload, "email") ?? "",
  };
}
