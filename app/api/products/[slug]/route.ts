import { routeWithParams } from "@/server/http/handler";
import { PUBLIC_CACHE_CONTROL, ok } from "@/server/http/response";
import { getProductBySlug } from "@/server/modules/catalog/service";

export const GET = routeWithParams<{ slug: string }>(async ({ params }) => {
  const product = await getProductBySlug(params.slug);
  return ok(product, { cacheControl: PUBLIC_CACHE_CONTROL });
});
