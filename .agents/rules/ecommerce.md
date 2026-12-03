# Ecommerce

Applies to catalogue, cart, checkout, orders, coupons, inventory and any screen
that displays money or availability.

## Non-negotiables

- Money is integer cents end to end. `currency` defaults to `EUR`. Do not use
  floating point or format a price from a client-supplied value.
- A variant is the sellable unit. Cart and order lines use `variantId`, never a
  product slug. `product_variants.stockQuantity` is the live count.
- Quantity is 1–9. `MAX_LINE_QUANTITY` in `server/pricing.ts` mirrors the database
  CHECK; both must stay in sync.
- Prices, discounts, shipping and tax are calculated on the server. The client
  may display a quote but never decides a total.
- Checkout is one transaction: claim the cart, re-read lines, snapshot prices and
  addresses, claim the coupon, decrement stock conditionally, write the order,
  its items and one inventory movement per line, then mark the cart converted.
- A stock decrement that matches no row aborts the order with 409; stock never
  goes negative. Cancelling a `PENDING` order restocks exactly once.
- Order transitions are explicit: `PENDING → PAID | CANCELLED`,
  `PAID → PROCESSING | REFUNDED`, `PROCESSING → SHIPPED | REFUNDED`,
  `SHIPPED → DELIVERED`, `DELIVERED → REFUNDED`. Terminal states stay terminal.
- A guest cart belongs to the `vs_guest` cookie. A user cart belongs to the
  signed-in principal; never trust a `userId` from the request body.
- There is no payment provider. An order remains `PENDING`; the UI must say so
  instead of implying a successful payment.

## Do

- Read availability from the API fields `available`, `inStock` and
  `availableQuantity`; show unavailable lines before checkout fails.
- Snapshot sku, title, attributes and price onto order lines so history survives
  catalogue edits.
- Use basis points for `PERCENT` coupons and cents for `FIXED`; cap discounts at
  the subtotal.
- Keep admin authorisation behind `requireAdmin` and `ADMIN_EMAILS`.
- Show pending, processing, shipped, delivered, cancelled and refunded states in
  customer language, not enum names.

## Do not

- Do not decrement stock directly from a route handler or UI action.
- Do not let a client send a price, total or `userId`.
- Do not delete a coupon that an order used; deactivate it.
- Do not promise delivery dates or payment success that the system cannot know.
- Do not change the order state machine without updating the OpenAPI document,
  `docs/backend/API.md` and the checkout tests.

## Verify

- `pnpm test` includes the pricing unit tests and, with a database, the checkout
  integration suite.
- Adding the same variant twice respects the quantity ceiling under concurrency.
- Re-submitting the same cart returns 409/422 instead of creating a second order.
- Cancelling restocks once and returns the coupon use.
- A failed stock check leaves both stock and cart unchanged.

## Read next

`prisma/schema.prisma`, `server/modules/orders/service.ts`,
`server/modules/cart/service.ts`, `server/pricing.ts`,
`docs/backend/API.md`.
