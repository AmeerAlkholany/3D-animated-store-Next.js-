import { clientMeta, readCookie, sessionCookies } from "@/server/auth/http";
import { ApiError } from "@/server/http/errors";
import { REFRESH_COOKIE } from "@/server/http/cookies";
import { route } from "@/server/http/handler";
import { enforceRateLimit, rateLimitKey } from "@/server/http/rate-limit";
import { ok } from "@/server/http/response";
import { refreshSession } from "@/server/modules/auth/service";

/**
 * Rotates the refresh token and issues a new access token. Presenting an already
 * rotated token revokes the whole login chain (see rotateSession).
 */
export const POST = route(async ({ req, ip }) => {
  enforceRateLimit(rateLimitKey("auth:refresh", [ip]), { limit: 60, windowSeconds: 300 });

  const refreshToken = readCookie(req, REFRESH_COOKIE);
  if (!refreshToken) throw ApiError.unauthenticated("No refresh token was sent.");

  const { user, tokens } = await refreshSession({ refreshToken, meta: clientMeta(req, ip) });

  return ok({ user }, { cookies: sessionCookies(tokens) });
});
