import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { created } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { shipmentCreateSchema } from "@/server/modules/orders/schemas";
import { createShipment } from "@/server/modules/orders/service";

export const POST = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, shipmentCreateSchema);

  return created(await createShipment({ orderId: uuidParam(params.id), data: body }));
});
