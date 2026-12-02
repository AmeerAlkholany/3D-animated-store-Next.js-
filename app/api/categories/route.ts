import { route } from "@/server/http/handler";
import { PUBLIC_CACHE_CONTROL, ok } from "@/server/http/response";
import { listCategories } from "@/server/modules/catalog/service";

export const GET = route(async () => {
  const categories = await listCategories();
  return ok(categories, { cacheControl: PUBLIC_CACHE_CONTROL });
});
