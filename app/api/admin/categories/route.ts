import { requireAdmin } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { created } from "@/server/http/response";
import { readJson } from "@/server/http/validation";
import { categoryCreateSchema } from "@/server/modules/catalog/schemas";
import { createCategory } from "@/server/modules/catalog/admin-service";

/** Listing categories is public (GET /api/categories); creating one is admin-only. */
export const POST = route(async ({ req }) => {
  await requireAdmin(req);
  const body = await readJson(req, categoryCreateSchema);

  return created(await createCategory(body));
});
