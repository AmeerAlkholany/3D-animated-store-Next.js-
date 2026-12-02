import { authenticate } from "@/server/auth/guard";
import { clearSessionCookies, readCookie } from "@/server/auth/http";
import { revokeSession } from "@/server/auth/session";
import { verifyToken } from "@/server/auth/tokens";
import { REFRESH_COOKIE } from "@/server/http/cookies";
import { route } from "@/server/http/handler";
import { noContent } from "@/server/http/response";
import { logoutSessions } from "@/server/modules/auth/service";

/**
 * Revokes the current session and clears both cookies. Works with only a refresh
 * token too, so a browser whose access token already expired can still sign out.
 */
export const POST = route(async ({ req }) => {
  const principal = await authenticate(req);

  if (principal) {
    await logoutSessions({ principal, allSessions: false });
  } else {
    const refreshToken = readCookie(req, REFRESH_COOKIE);
    if (refreshToken) {
      try {
        const claims = await verifyToken(refreshToken, "refresh");
        await revokeSession(claims.sessionId, claims.userId);
      } catch {
        // The token is already unusable; clearing the cookie is enough.
      }
    }
  }

  return noContent({ cookies: clearSessionCookies() });
});
