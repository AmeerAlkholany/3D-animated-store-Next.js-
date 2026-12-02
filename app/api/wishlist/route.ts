import { requireUser } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { readJson } from "@/server/http/validation";
import { wishlistAddSchema } from "@/server/modules/account/schemas";
import { addWishlistItem, getWishlist } from "@/server/modules/account/service";

export const GET = route(async ({ req }) => {
  const principal = await requireUser(req);
  return ok(await getWishlist(principal.userId));
});

/** Idempotent: adding a piece twice is not an error, so this answers 200. */
export const POST = route(async ({ req }) => {
  const principal = await requireUser(req);
  const body = await readJson(req, wishlistAddSchema);

  return ok(await addWishlistItem({ userId: principal.userId, productId: body.productId }));
});
