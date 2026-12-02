import { requireUser } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { enforceRateLimit, rateLimitKey } from "@/server/http/rate-limit";
import { PUBLIC_CACHE_CONTROL, created, paginated } from "@/server/http/response";
import { parseQuery, readJson } from "@/server/http/validation";
import { reviewCreateSchema, reviewListQuery } from "@/server/modules/catalog/schemas";
import { createProductReview, listProductReviews } from "@/server/modules/catalog/service";

export const GET = routeWithParams<{ slug: string }>(async ({ params, url }) => {
  const query = parseQuery(url, reviewListQuery);
  const { items, meta } = await listProductReviews(params.slug, query);

  return paginated(items, meta, { cacheControl: PUBLIC_CACHE_CONTROL });
});

export const POST = routeWithParams<{ slug: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  enforceRateLimit(rateLimitKey("reviews:create", [principal.userId]), {
    limit: 5,
    windowSeconds: 3_600,
  });

  const body = await readJson(req, reviewCreateSchema);
  const review = await createProductReview({
    slug: params.slug,
    principal,
    rating: body.rating,
    title: body.title ?? null,
    body: body.body,
  });

  return created(review);
});
