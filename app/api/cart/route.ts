import { route } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { cartOwner } from "@/server/modules/cart/owner";
import { getCart } from "@/server/modules/cart/service";

export const GET = route(async ({ req }) => {
  const cart = await getCart(await cartOwner(req));
  return ok(cart);
});
