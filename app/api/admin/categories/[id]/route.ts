import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { noContent, ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { categoryUpdateSchema } from "@/server/modules/catalog/schemas";
import { deleteCategory, updateCategory } from "@/server/modules/catalog/admin-service";

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, categoryUpdateSchema);

  return ok(await updateCategory({ id: uuidParam(params.id), data: body }));
});

export const DELETE = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  await deleteCategory(uuidParam(params.id));

  return noContent();
});
