import { requireUser } from "@/server/auth/guard";
import { clearSessionCookies } from "@/server/auth/http";
import { routeWithParams } from "@/server/http/handler";
import { noContent } from "@/server/http/response";
import { uuidParam } from "@/server/http/validation";
import { revokeOwnSession } from "@/server/modules/auth/service";

export const DELETE = routeWithParams<{ id: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  const sessionId = uuidParam(params.id);

  await revokeOwnSession({ principal, sessionId });

  // Revoking the session you are using also signs this browser out.
  return noContent({ cookies: sessionId === principal.sessionId ? clearSessionCookies() : [] });
});
