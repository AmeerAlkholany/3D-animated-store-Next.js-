import { guestCookie } from "@/server/auth/http";
import { route } from "@/server/http/handler";
import { created } from "@/server/http/response";
import { readJson } from "@/server/http/validation";
import { cartOwner } from "@/server/modules/cart/owner";
import { addCartItemSchema } from "@/server/modules/cart/schemas";
import { addCartItem } from "@/server/modules/cart/service";

/**
 * Works signed in or not. An anonymous visitor gets a secure guest-cart cookie
 * holding a random token, which stops anyone guessing another cart's contents.
 */
export const POST = route(async ({ req }) => {
  const body = await readJson(req, addCartItemSchema);

  const { cart, issuedGuestToken } = await addCartItem({
    owner: await cartOwner(req),
    variantId: body.variantId,
    quantity: body.quantity,
  });

  return created(cart, { cookies: issuedGuestToken ? [guestCookie(issuedGuestToken)] : [] });
});
