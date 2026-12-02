export const ACCESS_COOKIE = "vs_at";
export const REFRESH_COOKIE = "vs_rt";
export const GUEST_COOKIE = "vs_guest";

/** The refresh cookie is only ever sent to the auth endpoints that need it. */
export const REFRESH_COOKIE_PATH = "/api/auth";

export const GUEST_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export type CookieOptions = {
  maxAge?: number;
  path?: string;
  httpOnly?: boolean;
  sameSite?: "Lax" | "Strict" | "None";
  secure?: boolean;
};

export function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 1) continue;

    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!name) continue;

    try {
      result[name] = decodeURIComponent(value);
    } catch {
      result[name] = value;
    }
  }

  return result;
}

export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path ?? "/"}`);

  // SameSite=Lax keeps cookies off cross-site POSTs, which is what stops CSRF
  // on a cookie-authenticated JSON API. Secure is added in production only so
  // that `next dev` over plain http keeps working.
  parts.push(`SameSite=${options.sameSite ?? "Lax"}`);
  if (options.httpOnly !== false) parts.push("HttpOnly");
  if (options.secure !== false && process.env.NODE_ENV === "production") parts.push("Secure");
  if (typeof options.maxAge === "number") parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);

  return parts.join("; ");
}

export function clearCookie(name: string, path = "/"): string {
  return serializeCookie(name, "", { path, maxAge: 0 });
}
