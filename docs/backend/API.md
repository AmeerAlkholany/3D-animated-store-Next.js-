# API reference

Base path: `/api`. OpenAPI 3.1: [`/api/openapi`](/api/openapi) (UI at `/api/docs`).

## Conventions

**Success**

```json
{ "data": { … } }
```

Collections add a page cursor:

```json
{ "data": [ … ], "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3, "hasMore": true } }
```

Deletes answer `204` with no body.

**Failure**

```json
{
  "error": { "code": "VALIDATION_ERROR", "message": "…", "details": { "issues": [ … ] } },
  "requestId": "8f3c…"
}
```

`requestId` also comes back in the `X-Request-Id` header and is the string to quote
when reading the logs.

| Code | Status | Meaning |
| --- | --- | --- |
| `BAD_REQUEST` | 400 | the body was not valid JSON |
| `UNAUTHENTICATED` | 401 | no session, or it expired |
| `FORBIDDEN` | 403 | signed in, not allowed |
| `NOT_FOUND` | 404 | missing, or not yours |
| `CONFLICT` | 409 | duplicate, stock, or blocked by references |
| `PAYLOAD_TOO_LARGE` | 413 | body over 1 MB |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | mutations must be `application/json` |
| `VALIDATION_ERROR` | 422 | field issues in `details.issues` |
| `UNPROCESSABLE_ENTITY` | 422 | understood, but not allowed in this state |
| `RATE_LIMITED` | 429 | see `Retry-After` |
| `INTERNAL_ERROR` | 500 | logged with the request id |
| `SERVICE_UNAVAILABLE` | 503 | a feature is not configured (`AUTH_SECRET`) |

**Money** is integer minor units (cents) everywhere. **Pagination** is
`?page=1&limit=20`, limit capped at 100. **Sorting and filters** are per endpoint
and listed below.

## Authentication

Two HttpOnly cookies, set by the auth endpoints and never returned in a body:

| Cookie | Lifetime | Path | Purpose |
| --- | --- | --- | --- |
| `vs_at` | 15 min | `/` | access token (HS256 JWT) |
| `vs_rt` | 30 days | `/api/auth` | refresh token, rotated on every use |
| `vs_guest` | 180 days | `/` | identifies a guest cart |

Flow:

1. `POST /api/auth/register` or `POST /api/auth/login` → cookies set; a guest cart
   is merged into the account and `vs_guest` is cleared.
2. Call the API; `vs_at` authenticates every request.
3. When a request answers 401, `POST /api/auth/refresh` → new pair, same family.
   A reused (already rotated) refresh token revokes that entire login chain.
4. `POST /api/auth/logout` → session revoked, both cookies cleared.

`SameSite=Lax` plus the JSON content-type requirement covers CSRF. Clients must
send `credentials: "include"` (or `credentials: "same-origin"`) with `fetch`.

Roles: `customer` (every account) and `admin` (emails listed in `ADMIN_EMAILS`).
Admin endpoints live under `/api/admin/**` and answer 403 for anyone else.

## Catalogue

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/api/products` | – | active only. `category` (slug), `q`, `minPriceCents`, `maxPriceCents`, `inStock=true`, `sort=newest\|price_asc\|price_desc\|title_asc\|title_desc`, `page`, `limit` |
| GET | `/api/products/:slug` | – | detail with images, active variants, attributes and approved-review rating |
| GET | `/api/categories` | – | `{ items, tree }` with active product counts |
| GET | `/api/products/:slug/reviews` | – | approved only; `sort=newest\|highest\|lowest` |
| POST | `/api/products/:slug/reviews` | customer | `{ rating 1-5, title?, body }`; one per product; created `PENDING` |
| PATCH | `/api/reviews/:id` | owner | edits allowed; status returns to `PENDING` |
| DELETE | `/api/reviews/:id` | owner or admin | |

```bash
curl -s "$BASE/api/products?category=pendant&inStock=true&sort=price_asc&limit=4"
```

## Cart

The cart is identified by the session, or by the `vs_guest` cookie for anonymous
visitors. The cookie is only issued once something is added.

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/api/cart` | optional | empty cart when nothing exists; no row is created |
| POST | `/api/cart/items` | optional | `{ variantId, quantity? }`; sets `vs_guest` when new |
| PATCH | `/api/cart/items/:variantId` | optional | `{ quantity }` 1–9 |
| DELETE | `/api/cart/items/:variantId` | optional | |

Lines report `available` (piece still on sale), `inStock` (stock covers the
quantity) and `availableQuantity`, so the storefront can flag a line before
checkout fails on it. `subtotalCents` counts only available lines.

## Addresses and wishlist

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/api/addresses` | customer | defaults first |
| POST | `/api/addresses` | customer | `isDefaultShipping` / `isDefaultBilling` clear the previous default in the same transaction |
| PATCH | `/api/addresses/:id` | owner | partial |
| DELETE | `/api/addresses/:id` | owner | |
| GET | `/api/wishlist` | customer | active pieces only, newest first |
| POST | `/api/wishlist` | customer | `{ productId }`, idempotent |
| DELETE | `/api/wishlist/:productId` | customer | |

## Orders

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/api/orders` | optional | place an order from the cart |
| GET | `/api/orders` | customer | `status`, `page`, `limit` |
| GET | `/api/orders/:id` | owner or admin | full order with items, addresses, paperwork |
| POST | `/api/orders/:id/cancel` | owner | `PENDING` only; restocks and returns the coupon use |

```jsonc
// POST /api/orders — guest
{
  "email": "ana@example.com",
  "shippingAddress": {
    "recipient": "Ana Silva", "line1": "Rua das Flores 12", "city": "Porto",
    "postalCode": "4050-262", "countryCode": "PT"
  },
  "couponCode": "WELCOME10"
}
```

Signed-in shoppers may send `shippingAddressId` (one of their saved addresses)
instead of an inline address. Billing falls back to shipping. Either way the
address is **snapshotted** onto the order, so later edits to the address book do
not rewrite history.

What the endpoint guarantees: the cart is claimed first (a double submit gets
409), stock is re-checked and decremented conditionally (a shortage gets 409 with
the available count and nothing is taken), prices are read inside the transaction
and copied onto the lines, one inventory movement is written per line, and the
cart is marked `CONVERTED`. All or nothing.

Shipping is free from `FREE_SHIPPING_THRESHOLD_CENTS`, otherwise
`SHIPPING_FLAT_CENTS`. `TAX_RATE_BPS` applies to the discounted subtotal
(`0` = VAT-inclusive pricing). Coupons: `PERCENT` in basis points (1250 = 12.5%),
`FIXED` in cents, capped by `maxDiscountCents` and never above the subtotal.

## Admin

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `/api/admin/products` | all statuses; `status`, `category`, `q`, `sort`, paging. Create takes `variants[]` (at least one) and records opening stock as a movement |
| GET/PATCH/DELETE | `/api/admin/products/:id` | `images[]` replaces the whole set. Delete is refused with 409 while variants sit in a cart or order |
| POST | `/api/admin/products/:id/variants` | |
| PATCH/DELETE | `/api/admin/variants/:id` | stock is **not** writable here |
| POST | `/api/admin/variants/:id/inventory` | `{ delta, reason: PURCHASE\|RETURN\|ADJUSTMENT\|RESTOCK, note? }`; writes a movement, refuses to go below zero |
| POST | `/api/admin/categories` | `{ slug, name, parentId?, sortOrder? }` |
| PATCH/DELETE | `/api/admin/categories/:id` | cycles rejected; delete detaches children and products |
| GET | `/api/admin/reviews` | `status`, `productId` |
| PATCH | `/api/admin/reviews/:id` | `{ status: PENDING\|APPROVED\|REJECTED }` |
| GET | `/api/admin/orders` | `status`, `q` (order number or email) |
| GET/PATCH | `/api/admin/orders/:id` | transition table below |
| POST | `/api/admin/orders/:id/shipments` | `{ carrier, trackingNumber?, status? }` |
| PATCH | `/api/admin/shipments/:id` | `{ status?, trackingNumber? }` |
| GET/POST | `/api/admin/coupons` | list and create |
| PATCH | `/api/admin/coupons/:id` | `isActive`, `endsAt`, `usageLimit`, `maxDiscountCents` |

Order status transitions: `PENDING → PAID | CANCELLED`, `PAID → PROCESSING |
REFUNDED`, `PROCESSING → SHIPPED | REFUNDED`, `SHIPPED → DELIVERED`,
`DELIVERED → REFUNDED`. `CANCELLED` and `REFUNDED` are terminal, and `CANCELLED`
restocks. Coupons are deactivated rather than deleted, so an order that used one
keeps its history.

## System

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `200` when the database answers and `AUTH_SECRET` is set, else `503` with the failing check |
| GET | `/api/openapi` | the OpenAPI 3.1 document |
| GET | `/api/docs` | Swagger UI over it |

## Status codes used

`200` read or update · `201` created · `204` deleted or no content · `400` bad JSON
· `401` unauthenticated · `403` forbidden · `404` missing or not yours · `409`
conflict · `413` too large · `415` not JSON · `422` invalid or not allowed in this
state · `429` rate limited · `500` unexpected · `503` not configured.
