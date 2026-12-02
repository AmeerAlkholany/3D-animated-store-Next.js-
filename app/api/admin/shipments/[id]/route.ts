import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { shipmentUpdateSchema } from "@/server/modules/orders/schemas";
import { updateShipment } from "@/server/modules/orders/service";

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, shipmentUpdateSchema);

  return ok(await updateShipment({ shipmentId: uuidParam(params.id), data: body }));
});
