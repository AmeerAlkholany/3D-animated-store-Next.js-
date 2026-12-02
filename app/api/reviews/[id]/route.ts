import { requireUser } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { noContent, ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { reviewUpdateSchema } from "@/server/modules/catalog/schemas";
import { deleteProductReview, updateProductReview } from "@/server/modules/catalog/service";

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  const body = await readJson(req, reviewUpdateSchema);

  const review = await updateProductReview({
    reviewId: uuidParam(params.id),
    principal,
    data: body,
  });

  return ok(review);
});

export const DELETE = routeWithParams<{ id: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  await deleteProductReview({ reviewId: uuidParam(params.id), principal });

  return noContent();
});
