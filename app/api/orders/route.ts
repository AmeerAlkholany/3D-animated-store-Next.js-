import { authenticate, requireUser } from "@/server/auth/guard";
import { readCookie } from "@/server/auth/http";
import { GUEST_COOKIE } from "@/server/http/cookies";
import { route } from "@/server/http/handler";
import { enforceRateLimit, rateLimitKey } from "@/server/http/rate-limit";
import { created, paginated } from "@/server/http/response";
import { parseQuery, readJson } from "@/server/http/validation";
import { checkoutSchema, orderListQuery } from "@/server/modules/orders/schemas";
import { checkout, listOrders } from "@/server/modules/orders/service";

export const GET = route(async ({ req, url }) => {
  const principal = await requireUser(req);
  const query = parseQuery(url, orderListQuery);

  const { items, meta } = await listOrders({ principal, query });
  return paginated(items, meta);
});

/**
 * Places an order from the open cart. Guests may check out with just the cart
 * cookie and an email; signed-in shoppers get the order attached to their account.
 */
export const POST = route(async ({ req, ip }) => {
  enforceRateLimit(rateLimitKey("orders:create", [ip]), { limit: 20, windowSeconds: 3_600 });

  const principal = await authenticate(req);
  const body = await readJson(req, checkoutSchema);

  const order = await checkout({
    principal,
    guestToken: readCookie(req, GUEST_COOKIE),
    data: body,
  });

  return created(order);
});
