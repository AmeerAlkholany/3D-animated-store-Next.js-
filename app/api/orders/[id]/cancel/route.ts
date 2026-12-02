import { requireUser } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { uuidParam } from "@/server/http/validation";
import { cancelOrder } from "@/server/modules/orders/service";

/** Customers may cancel their own order while it is still pending; the stock goes back. */
export const POST = routeWithParams<{ id: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  return ok(await cancelOrder({ principal, orderId: uuidParam(params.id) }));
});
