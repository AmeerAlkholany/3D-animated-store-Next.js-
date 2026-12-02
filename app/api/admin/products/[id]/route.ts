import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { noContent, ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { productUpdateSchema } from "@/server/modules/catalog/schemas";
import {
  deleteProduct,
  getProductForAdmin,
  updateProduct,
} from "@/server/modules/catalog/admin-service";

export const GET = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  return ok(await getProductForAdmin(uuidParam(params.id)));
});

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, productUpdateSchema);

  return ok(await updateProduct({ id: uuidParam(params.id), data: body }));
});

export const DELETE = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  await deleteProduct(uuidParam(params.id));

  return noContent();
});
