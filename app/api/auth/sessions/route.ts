import { requireUser } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { getSessions } from "@/server/modules/auth/service";

export const GET = route(async ({ req }) => {
  const principal = await requireUser(req);
  return ok(await getSessions(principal));
});
