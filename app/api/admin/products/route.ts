import { requireAdmin } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { created, paginated } from "@/server/http/response";
import { parseQuery, readJson } from "@/server/http/validation";
import { adminProductListQuery, productCreateSchema } from "@/server/modules/catalog/schemas";
import { createProduct, listProductsForAdmin } from "@/server/modules/catalog/admin-service";

export const GET = route(async ({ req, url }) => {
  await requireAdmin(req);
  const query = parseQuery(url, adminProductListQuery);

  const { items, meta } = await listProductsForAdmin(query);
  return paginated(items, meta);
});

export const POST = route(async ({ req }) => {
  await requireAdmin(req);
  const body = await readJson(req, productCreateSchema);

  return created(await createProduct(body));
});
