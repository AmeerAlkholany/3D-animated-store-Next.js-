import { requireAdmin } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { paginated } from "@/server/http/response";
import { parseQuery } from "@/server/http/validation";
import { adminReviewListQuery } from "@/server/modules/catalog/schemas";
import { listReviewsForAdmin } from "@/server/modules/catalog/admin-service";

export const GET = route(async ({ req, url }) => {
  await requireAdmin(req);
  const query = parseQuery(url, adminReviewListQuery);

  const { items, meta } = await listReviewsForAdmin(query);
  return paginated(items, meta);
});
