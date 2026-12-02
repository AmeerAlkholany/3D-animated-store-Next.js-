import { requireAdmin } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { paginated } from "@/server/http/response";
import { parseQuery } from "@/server/http/validation";
import { adminOrderListQuery } from "@/server/modules/orders/schemas";
import { listOrdersForAdmin } from "@/server/modules/orders/service";

export const GET = route(async ({ req, url }) => {
  await requireAdmin(req);
  const query = parseQuery(url, adminOrderListQuery);

  const { items, meta } = await listOrdersForAdmin(query);
  return paginated(items, meta);
});
