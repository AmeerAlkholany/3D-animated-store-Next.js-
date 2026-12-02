import {
  ACCESS_COOKIE,
  GUEST_COOKIE,
  GUEST_COOKIE_MAX_AGE_SECONDS,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  clearCookie,
  parseCookies,
  serializeCookie,
} from "../http/cookies";
import type { ClientMeta, SessionTokens } from "./session";

export function readCookie(request: Request, name: string): string | null {
  return parseCookies(request.headers.get("cookie"))[name] ?? null;
}

export function clientMeta(request: Request, ip: string): ClientMeta {
  return {
    userAgent: request.headers.get("user-agent"),
    ip: ip === "unknown" ? null : ip,
  };
}

/** The access token is sent everywhere; the refresh token only to /api/auth. */
export function sessionCookies(tokens: SessionTokens): string[] {
  const refreshMaxAge = Math.floor((tokens.refreshExpiresAt.getTime() - Date.now()) / 1_000);

  return [
    serializeCookie(ACCESS_COOKIE, tokens.accessToken, { maxAge: tokens.accessExpiresInSeconds }),
    serializeCookie(REFRESH_COOKIE, tokens.refreshToken, {
      path: REFRESH_COOKIE_PATH,
      maxAge: Math.max(0, refreshMaxAge),
    }),
  ];
}

export function clearSessionCookies(): string[] {
  return [clearCookie(ACCESS_COOKIE), clearCookie(REFRESH_COOKIE, REFRESH_COOKIE_PATH)];
}

export function guestCookie(token: string): string {
  return serializeCookie(GUEST_COOKIE, token, { maxAge: GUEST_COOKIE_MAX_AGE_SECONDS });
}

export function clearGuestCookie(): string {
  return clearCookie(GUEST_COOKIE);
}

/** Once a guest cart has been merged into an account, its cookie is removed. */
export function consumedGuestCookies(request: Request): string[] {
  return readCookie(request, GUEST_COOKIE) ? [clearGuestCookie()] : [];
}
