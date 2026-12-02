import { route } from "@/server/http/handler";
import { PUBLIC_CACHE_CONTROL, paginated } from "@/server/http/response";
import { parseQuery } from "@/server/http/validation";
import { productListQuery } from "@/server/modules/catalog/schemas";
import { listProducts } from "@/server/modules/catalog/service";

export const GET = route(async ({ url }) => {
  const query = parseQuery(url, productListQuery);
  const { items, meta } = await listProducts(query);

  // Public, non-personalised data: safe to cache at the edge for a short while.
  return paginated(items, meta, { cacheControl: PUBLIC_CACHE_CONTROL });
});
