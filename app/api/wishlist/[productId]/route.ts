import { requireUser } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { noContent } from "@/server/http/response";
import { uuidParam } from "@/server/http/validation";
import { removeWishlistItem } from "@/server/modules/account/service";

export const DELETE = routeWithParams<{ productId: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  await removeWishlistItem({ userId: principal.userId, productId: uuidParam(params.productId) });

  return noContent();
});
