import { GUEST_COOKIE } from "@/server/http/cookies";
import { clientMeta, consumedGuestCookies, readCookie, sessionCookies } from "@/server/auth/http";
import { route } from "@/server/http/handler";
import { enforceRateLimit, rateLimitKey } from "@/server/http/rate-limit";
import { created } from "@/server/http/response";
import { readJson } from "@/server/http/validation";
import { registerSchema } from "@/server/modules/auth/schemas";
import { registerUser } from "@/server/modules/auth/service";

export const POST = route(async ({ req, ip }) => {
  enforceRateLimit(rateLimitKey("auth:register", [ip]), { limit: 5, windowSeconds: 3_600 });

  const body = await readJson(req, registerSchema);
  const guestToken = readCookie(req, GUEST_COOKIE);

  const { user, tokens } = await registerUser({
    data: body,
    meta: clientMeta(req, ip),
    guestToken,
  });

  return created(
    { user },
    { cookies: [...sessionCookies(tokens), ...consumedGuestCookies(req)] },
  );
});
