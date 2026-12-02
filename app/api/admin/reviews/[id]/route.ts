import { requireAdmin } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { reviewModerateSchema } from "@/server/modules/catalog/schemas";
import { moderateReview } from "@/server/modules/catalog/admin-service";

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  await requireAdmin(req);
  const body = await readJson(req, reviewModerateSchema);

  return ok(await moderateReview({ reviewId: uuidParam(params.id), status: body.status }));
});
