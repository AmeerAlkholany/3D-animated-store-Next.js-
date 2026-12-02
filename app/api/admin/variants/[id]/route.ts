import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { noContent, ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { variantUpdateSchema } from "@/server/modules/catalog/schemas";
import { deleteVariant, updateVariant } from "@/server/modules/catalog/admin-service";

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, variantUpdateSchema);

  return ok(await updateVariant({ variantId: uuidParam(params.id), data: body }));
});

export const DELETE = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  await deleteVariant(uuidParam(params.id));

  return noContent();
});
