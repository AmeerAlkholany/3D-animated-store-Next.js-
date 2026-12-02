import { authenticate } from "../../auth/guard";
import { readCookie } from "../../auth/http";
import { GUEST_COOKIE } from "../../http/cookies";

/** Whose cart a request is about: the signed-in account, or the anonymous guest cookie. */
export type CartOwner = { userId: string } | { guestToken: string | null };

export async function cartOwner(request: Request): Promise<CartOwner> {
  const principal = await authenticate(request);
  if (principal) return { userId: principal.userId };
  return { guestToken: readCookie(request, GUEST_COOKIE) };
}
