import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { inventoryAdjustSchema } from "@/server/modules/catalog/schemas";
import { adjustInventory } from "@/server/modules/catalog/admin-service";

/**
 * The only way stock changes by hand. Writes an `inventory_movements` row, so
 * every count can be explained later.
 */
export const POST = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, inventoryAdjustSchema);

  return ok(await adjustInventory({ variantId: uuidParam(params.id), data: body }));
});
