import { requireUser } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { uuidParam } from "@/server/http/validation";
import { getOrder } from "@/server/modules/orders/service";

export const GET = routeWithParams<{ id: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  return ok(await getOrder({ principal, orderId: uuidParam(params.id) }));
});
