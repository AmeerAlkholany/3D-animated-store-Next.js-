import { ApiError, isApiError } from "../http/errors";
import { ACCESS_COOKIE, parseCookies } from "../http/cookies";
import { isAdminEmail } from "./policy";
import { verifyToken } from "./tokens";

export type Principal = {
  userId: string;
  sessionId: string;
  email: string;
  isAdmin: boolean;
};

function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;

  const [scheme, value] = header.split(" ");
  if (!value || scheme.toLowerCase() !== "bearer") return null;

  return value.trim() || null;
}

/**
 * Reads the caller from an `Authorization: Bearer` token or the HttpOnly access
 * cookie. Verification is stateless on purpose: no database round trip on the
 * hot path, so a short access-token lifetime bounds revocation delay.
 */
export async function authenticate(request: Request): Promise<Principal | null> {
  const cookies = parseCookies(request.headers.get("cookie"));
  const token = bearerToken(request) ?? cookies[ACCESS_COOKIE] ?? null;
  if (!token) return null;

  try {
    const claims = await verifyToken(token, "access");
    return {
      userId: claims.userId,
      sessionId: claims.sessionId,
      email: claims.email,
      isAdmin: isAdminEmail(claims.email),
    };
  } catch (error) {
    // A missing AUTH_SECRET is a server problem (503), not a bad credential.
    if (isApiError(error) && error.status >= 500) throw error;
    return null;
  }
}

export async function requireUser(request: Request): Promise<Principal> {
  const principal = await authenticate(request);
  if (!principal) throw ApiError.unauthenticated("Sign in to continue.");
  return principal;
}

export async function requireAdmin(request: Request): Promise<Principal> {
  const principal = await requireUser(request);
  if (!principal.isAdmin) throw ApiError.forbidden("This endpoint requires an administrator.");
  return principal;
}
