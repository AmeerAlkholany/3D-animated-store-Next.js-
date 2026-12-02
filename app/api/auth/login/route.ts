import { clientMeta, consumedGuestCookies, readCookie, sessionCookies } from "@/server/auth/http";
import { GUEST_COOKIE } from "@/server/http/cookies";
import { route } from "@/server/http/handler";
import { enforceRateLimit, rateLimitKey } from "@/server/http/rate-limit";
import { ok } from "@/server/http/response";
import { readJson } from "@/server/http/validation";
import { loginSchema } from "@/server/modules/auth/schemas";
import { loginUser } from "@/server/modules/auth/service";

export const POST = route(async ({ req, ip }) => {
  const body = await readJson(req, loginSchema);

  // Two buckets: one slows a single attacker down, the other spreads attempts
  // across addresses aimed at the same account.
  enforceRateLimit(rateLimitKey("auth:login:ip", [ip]), { limit: 20, windowSeconds: 300 });
  enforceRateLimit(rateLimitKey("auth:login:account", [body.email]), {
    limit: 10,
    windowSeconds: 300,
  });

  const { user, tokens } = await loginUser({
    data: body,
    meta: clientMeta(req, ip),
    guestToken: readCookie(req, GUEST_COOKIE),
  });

  return ok({ user }, { cookies: [...sessionCookies(tokens), ...consumedGuestCookies(req)] });
});
