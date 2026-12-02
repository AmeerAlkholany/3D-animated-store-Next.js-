import { requireUser } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { enforceRateLimit, rateLimitKey } from "@/server/http/rate-limit";
import { ok } from "@/server/http/response";
import { readJson } from "@/server/http/validation";
import { changePasswordSchema } from "@/server/modules/auth/schemas";
import { changePassword } from "@/server/modules/auth/service";

/** Changing a password revokes every other session for the account. */
export const PATCH = route(async ({ req }) => {
  const principal = await requireUser(req);
  enforceRateLimit(rateLimitKey("auth:password", [principal.userId]), {
    limit: 5,
    windowSeconds: 3_600,
  });

  const body = await readJson(req, changePasswordSchema);
  const result = await changePassword({ principal, data: body });

  return ok(result);
});
