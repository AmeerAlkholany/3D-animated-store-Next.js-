import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { orderStatusSchema } from "@/server/modules/orders/schemas";
import { getOrderForAdmin, updateOrderStatus } from "@/server/modules/orders/service";

export const GET = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  return ok(await getOrderForAdmin(uuidParam(params.id)));
});

/** Status changes follow an explicit transition table; CANCELLED restocks the lines. */
export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, orderStatusSchema);

  return ok(await updateOrderStatus({ orderId: uuidParam(params.id), status: body.status }));
});
