import { routeWithParams } from "@/server/http/handler";
import { noContent, ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { cartOwner } from "@/server/modules/cart/owner";
import { updateCartItemSchema } from "@/server/modules/cart/schemas";
import { removeCartItem, setCartItemQuantity } from "@/server/modules/cart/service";

export const PATCH = routeWithParams<{ variantId: string }>(async ({ req, params }) => {
  const body = await readJson(req, updateCartItemSchema);

  const cart = await setCartItemQuantity({
    owner: await cartOwner(req),
    variantId: uuidParam(params.variantId),
    quantity: body.quantity,
  });

  return ok(cart);
});

export const DELETE = routeWithParams<{ variantId: string }>(async ({ req, params }) => {
  const cart = await removeCartItem({
    owner: await cartOwner(req),
    variantId: uuidParam(params.variantId),
  });

  return ok(cart);
});
