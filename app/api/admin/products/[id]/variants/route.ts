import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { created } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { variantCreateSchema } from "@/server/modules/catalog/schemas";
import { createVariant } from "@/server/modules/catalog/admin-service";

export const POST = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, variantCreateSchema);

  return created(await createVariant({ productId: uuidParam(params.id), data: body }));
});
