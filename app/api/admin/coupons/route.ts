import { requireAdmin } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { created, paginated } from "@/server/http/response";
import { parseQuery, readJson } from "@/server/http/validation";
import { couponCreateSchema, couponListQuery } from "@/server/modules/orders/schemas";
import { createCoupon, listCoupons } from "@/server/modules/orders/service";

export const GET = route(async ({ req, url }) => {
  await requireAdmin(req);
  const query = parseQuery(url, couponListQuery);

  const { items, meta } = await listCoupons(query);
  return paginated(items, meta);
});

export const POST = route(async ({ req }) => {
  await requireAdmin(req);
  const body = await readJson(req, couponCreateSchema);

  return created(await createCoupon(body));
});
