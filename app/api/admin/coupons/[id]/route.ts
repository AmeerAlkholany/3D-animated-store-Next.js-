import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { couponUpdateSchema } from "@/server/modules/orders/schemas";
import { updateCoupon } from "@/server/modules/orders/service";

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, couponUpdateSchema);

  return ok(await updateCoupon({ couponId: uuidParam(params.id), data: body }));
});
