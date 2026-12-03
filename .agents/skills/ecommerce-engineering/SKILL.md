---
name: ecommerce-engineering
description: Implement or review a commerce flow in this project. Use for catalogue wiring, product variants, cart behaviour, checkout, orders, coupons, inventory or admin commerce screens.
---

# Ecommerce engineering

## When to use

- Wiring the storefront to the catalogue API.
- Changing variant selection, cart lines, checkout, order history or cancellation.
- Adding an admin product, stock, review, coupon or order action.
- A bug involves totals, stock, availability, ownership or order state.

## When not to use

- A purely visual change with no commerce data or state.
- A pricing experiment without a server-side rule and tests.
- A payment integration that has not been designed; the current system stops at
  `PENDING` on purpose.

## Preflight

1. Read `.agents/rules/ecommerce.md`, `.agents/rules/architecture.md` and
   `.agents/rules/testing.md`.
2. Read `docs/backend/API.md`, `prisma/schema.prisma` and the relevant service in
   `server/modules/{catalog,cart,orders}`.
3. For storefront work, read `app/_lib/cart.ts`, `app/_components/cart-view.tsx`,
   `app/_components/add-to-cart.tsx` and the 3D plan §4–5.
4. Establish which source is live: the pages still use `app/_lib/catalog.ts`; the
   API is implemented but not wired in.

## Workflow

1. **Trace the flow.** Catalogue → product → variant → cart → checkout → order.
   Name the state at each step and the endpoint or service that owns it.
2. **Fix the contract first.** Update the Zod schema, serializer, service, route,
   OpenAPI document and `docs/backend/API.md` together.
3. **Choose identity.** Signed-in users use the principal; guests use the
   `vs_guest` cookie. Never accept a `userId`, price or total from the client.
4. **Use the service boundary.** A route calls one service function; Prisma stays
   in `server/modules/*`. Server Components read services directly.
5. **Respect the transaction.** Checkout claims the cart, re-reads lines, snapshots
   prices, claims the coupon, decrements stock conditionally, writes the order and
   movements, and marks the cart converted. Any failure rolls back.
6. **Build the UI states.** Loading, empty, unavailable variant, out of stock,
   quantity ceiling, conflict, signed out and order pending. The cart is a mirror
   of the server cart once wired; it is not a second source of truth.
7. **Test.** Unit-test pricing and schemas; integration-test checkout, stock
   shortage, double submit and cancellation when `DATABASE_URL` is available.
8. **Preview.** Add to cart, reload, update quantity, remove, checkout as a guest
   and confirm the order appears in the admin list when the database is seeded.

## Project specifics

- The sellable unit is `variantId`; `MAX_LINE_QUANTITY` is 9.
- `GET /api/cart` is safe for guests; the cookie is set only after an add.
- Cart lines expose `available`, `inStock` and `availableQuantity`.
- Checkout accepts an inline address for guests or `shippingAddressId` for signed-in
  shoppers; billing falls back to shipping.
- Orders start `PENDING`. Admin transitions are explicit; `CANCELLED` restocks and
  returns the coupon use.
- `PERCENT` coupons use basis points; `FIXED` uses cents; a discount never exceeds
  the subtotal.
- Admin access is `ADMIN_EMAILS`, not a database role.
- There is no payment provider. Do not add a fake `PAID` path or a success screen.

## Common failures

- Cart lines keyed by slug, so two finishes of one piece collide.
- The client sends a price or total and the server trusts it.
- Stock is decremented in the route before the order transaction.
- A double submit creates two orders because the cart was not claimed first.
- A guest cart is lost on login because the merge step was skipped.
- The UI says "paid" or "order confirmed" when the order is still `PENDING`.
- An admin endpoint is protected by a hidden link instead of `requireAdmin`.

## Verification

- `pnpm test` passes; with a disposable `DATABASE_URL`, the checkout integration
  suite passes.
- A stock shortage returns 409 and leaves stock unchanged.
- The same cart cannot be checked out twice.
- Cancelling restocks once and returns the coupon use.
- Totals satisfy `subtotal - discount + shipping + tax = total`.
- The UI exposes loading, empty, error and unavailable states.
- `pnpm typecheck`, `pnpm lint` and `pnpm build` pass.

## Read next

`.agents/rules/ecommerce.md`, `.agents/rules/architecture.md`,
`.agents/rules/testing.md`, `docs/backend/API.md`,
`server/modules/orders/service.ts`, `server/modules/cart/service.ts`.
