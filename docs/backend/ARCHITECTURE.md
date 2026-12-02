# Backend architecture

The API is built around the database that already existed: `prisma/schema.prisma`
is treated as the source of truth, with `db/schema.sql` kept as the SQL reference.
Nothing in that schema was redefined. There is exactly one addition, explained in
[The one schema addition](#the-one-schema-addition), and one decision recorded
rather than invented: [Where the admin role lives](#where-the-admin-role-lives).

- Code lives under `server/` (modules, auth, http) and `app/api/` (route handlers).
- The OpenAPI description is served at `/api/openapi`, browsable at `/api/docs`.
- Conventions, every endpoint and error code: [API.md](./API.md).

## 1. Database analysis

### Entities and relationships

| Table | Rows are… | Key relationships | Notes |
| --- | --- | --- | --- |
| `users` | customers | 1‑n `addresses`, `carts`, `orders`, `reviews`, `refresh_sessions`; 1‑1 `wishlists` | `email` unique, `passwordHash` nullable (so OAuth-only accounts stay possible) |
| `addresses` | saved addresses | n‑1 `users` (cascade) | one default shipping and one default billing per user |
| `categories` | a category tree | self-referencing `parentId` (`SetNull`), 1‑n `products` | `slug` unique |
| `products` | catalogue entries | n‑1 `categories` (`SetNull`), 1‑n `product_images`, `product_variants`, `reviews` | `slug` unique; `status` gates visibility |
| `product_images` | images | n‑1 `products` (cascade) | unique `(productId, position)` |
| `product_variants` | the sellable unit | n‑1 `products` (cascade) | `sku` unique; `stockQuantity` is the live count |
| `variant_attributes` | `Size 48R`, `Colour Navy` | n‑1 `product_variants` (cascade) | PK `(variantId, name)` |
| `carts` | an open basket | n‑1 `users` (nullable), 1‑n `cart_items` | `guestToken` unique; either a user or a token |
| `cart_items` | a line | n‑1 `carts` (cascade), n‑1 `product_variants` (**restrict**) | PK `(cartId, variantId)`, quantity 1–9 |
| `coupons` | a discount rule | 1‑n `orders` (`SetNull`) | `code` unique; `PERCENT` value is basis points |
| `orders` | a placed order | n‑1 `users`, `coupons` (nullable); 1‑n `order_addresses`, `order_items`, `payments`, `shipments` | `orderNumber` unique; totals must add up |
| `order_addresses` | the address snapshot | n‑1 `orders` (cascade) | PK `(orderId, kind)` |
| `order_items` | the line snapshot | n‑1 `orders` (cascade), n‑1 `product_variants` (`SetNull`) | copies sku/title/price so history survives edits |
| `payments` | provider transactions | n‑1 `orders` (cascade) | `providerPaymentId` unique |
| `shipments` | fulfilment | n‑1 `orders` (cascade) | |
| `inventory_movements` | the stock ledger | n‑1 `product_variants` (cascade), n‑1 `orders` (`SetNull`) | `delta` non-zero; append-only |
| `reviews` | moderated reviews | n‑1 `products`, `users` (both cascade) | unique `(productId, userId)` |
| `wishlists` / `wishlist_items` | saved pieces | 1‑1 `users`; PK `(wishlistId, productId)` | |

### Enums and the transitions the API allows

- `ProductStatus` `DRAFT → ACTIVE → ARCHIVED`. Only `ACTIVE` is visible publicly.
- `OrderStatus`: `PENDING → PAID → PROCESSING → SHIPPED → DELIVERED`, with
  `CANCELLED` from `PENDING` and `REFUNDED` from `PAID`/`PROCESSING`/`DELIVERED`.
  Any other move is rejected with 422. `CANCELLED` restocks.
- `ReviewStatus` `PENDING → APPROVED | REJECTED`. New and **edited** reviews are
  `PENDING`, so an approved review cannot be silently rewritten.
- `PaymentStatus`, `ShipmentStatus`, `InventoryReason`, `CouponKind`, `AddressKind`,
  `CartStatus`: written, never guessed. `CartStatus.CONVERTED` is set by checkout only.

### Indexes, and the ones only SQL can express

Prisma models the plain indexes (`users.email`, `addresses.userId`,
`orders (userId)`, `orders (status, placedAt desc)`, `order_items`, `payments`,
`shipments`, `inventory_movements (variantId, createdAt desc)`,
`reviews (productId, status)`). Four rules in `db/schema.sql` cannot be written in
the Prisma schema, so the API enforces them in code and `scripts/prepare-db.mjs`
adds them to the database at boot:

| Rule | Where it comes from | How the API keeps it true |
| --- | --- | --- |
| one default shipping / billing address per user | partial unique indexes | `clearDefaults()` runs inside the same transaction as the write |
| one open cart per user | partial unique index on `carts` | `findOrCreateOpenCart` re-reads after a unique violation |
| `quantity BETWEEN 1 AND 9` on `cart_items` | CHECK | `MAX_LINE_QUANTITY` in the Zod schema **and** in the guarded SQL increment |
| `total = subtotal - discount + shipping + tax` | CHECK | `assertTotalsConsistent()` before the insert, so a bug fails loudly in code |

`scripts/prepare-db.mjs` is idempotent: it checks `pg_constraint` before adding a
CHECK, and `CREATE UNIQUE INDEX IF NOT EXISTS` for the indexes. A pre-existing row
that violates one is logged as a warning rather than crashing the deployment.

## 2. The one schema addition

`refresh_sessions` (Prisma model `RefreshSession`, table `refresh_sessions`).

The brief asks for session management, logout and refresh-token rotation with
reuse detection. Rotation and revocation are impossible to do statelessly: to
revoke one device you must know which tokens exist, and to detect a replayed
token you must remember that it was already consumed. So the token stays opaque
to the database — only its SHA-256 is stored — and the table records:

`id`, `userId`, `familyId` (one per login chain, shared by every rotation),
`tokenHash` (unique), `userAgent`, `ipAddress`, `expiresAt`, `revokedAt`,
`replacedById`, `createdAt`, `lastUsedAt`.

Nothing else was added. In particular the access token is a stateless JWT, so a
normal authenticated request does not touch this table.

## 3. Where the admin role lives

The schema has no role column, and the brief allows a schema change "only where
absolutely necessary". A `users.role` column is not necessary to *run* this API,
so authorization reads an allowlist instead: `ADMIN_EMAILS`, a comma-separated
list matched against the email inside the signed access token. One file
(`server/auth/policy.ts`) decides, so moving to a `users.role` column later is a
change to that file plus the token claim.

Consequences, stated plainly:

- an admin is whoever controls the deployment's environment, not the database;
- promoting someone needs a redeploy (or an env change) rather than a query;
- there is no audit trail of who is an admin.

For a studio shop with one or two staff that is a fair trade. A marketplace with
self-service roles would need the column.

## 4. Module structure

```
app/api/**/route.ts        thin handlers: authenticate → validate → call a service → respond
server/http/               handler wrapper, error mapping, responses, pagination, cookies, rate limits
server/auth/               tokens, sessions, password, guard (authenticate/requireUser/requireAdmin), policy
server/modules/auth/       register/login/refresh/logout/profile/sessions
server/modules/catalog/    products, categories, reviews (+ admin-service for writes)
server/modules/cart/       cart, guest identity, guest-cart merge
server/modules/account/    addresses, wishlist
server/modules/orders/     checkout, orders, shipments, coupons
server/openapi/            the OpenAPI document
server/pricing.ts          shipping, tax and coupon arithmetic
```

Each module keeps `schemas.ts` (Zod DTOs and validation), `service.ts` (business
logic and the Prisma queries it needs) and, where a shape is reused across
modules, `serializers.ts` (Prisma `select` constants + DTO mappers). Route files
hold no business logic and no SQL.

**No repository layer.** Repositories earn their keep when the persistence
mechanism might change or when queries are reused across services. Here every
query is a Prisma call with an explicit `select`, used in exactly one place;
wrapping those in another object would add indirection without adding a seam.
The module service *is* the boundary — routes never import Prisma.

## 5. Request pipeline

Every route handler is wrapped by `server/http/handler.ts`, which:

1. assigns a request id (or reuses `X-Request-Id`) and echoes it back;
2. rejects bodies over 1 MB (413) and non-JSON mutations (415) — the content-type
   rule is also what stops a cross-site HTML form from driving an endpoint;
3. runs the handler and maps anything thrown through `normalizeError`;
4. logs one structured JSON line per failure — 4xx at `warn`, 5xx at `error`,
   with stack traces only for 5xx and credentials always redacted.

`normalizeError` is the single place that turns Prisma's `P2002`/`P2003`/`P2025`
into 409/409/404 and Zod failures into a 422 with field issues. An unexpected
error becomes a generic 500: its message is logged, never returned.

Two handler factories exist because Next.js types them differently:
`route()` for fixed paths and `routeWithParams<P>()` for `[param]` segments.

## 6. Authentication and authorization

**Access token** — HS256 JWT, 15 minutes, in the HttpOnly `vs_at` cookie. Claims:
`sub`, `sid`, `typ`, `email`, plus `iss`/`aud`/`exp`/`jti`. Verified without a
database round trip, which is why it is short-lived: revocation takes effect at
the next refresh, at most 15 minutes later.

**Refresh token** — HS256 JWT, 30 days, `typ: "refresh"`, in the HttpOnly `vs_rt`
cookie scoped to `/api/auth`. The database stores only its SHA-256. `typ` is
checked on both, so an access token cannot be replayed as a refresh token.

**Rotation.** `POST /api/auth/refresh` consumes the presented token and issues a
new one in the same `familyId`, inside one transaction whose conditional update
makes the old token single-use. Presenting an already-consumed token is treated
as theft: the whole family is revoked and the caller gets 401. Rotation never
extends the family's absolute expiry, so a session cannot live forever by being
refreshed.

**Passwords** — bcrypt, cost 12, with a 72-byte guard (bcrypt silently truncates
past that). A failed login for an unknown email still runs one bcrypt comparison
so timing does not reveal whether an account exists.

**Cookies and CSRF** — everything is HttpOnly, `SameSite=Lax`, `Secure` in
production. `Lax` keeps cookies off cross-site POSTs, and mutations must be
`application/json`, so a CSRF attempt from another origin fails twice over.
Tokens are never returned in a response body.

**Authorization layers**

1. `authenticate` / `requireUser` / `requireAdmin` in `server/auth/guard.ts`.
2. Ownership is applied in the query, not after it: `where: { id, userId }`. A
   foreign id therefore behaves exactly like a missing one (404), so ids cannot
   be probed. Reviews, being public content, answer 403 instead.
3. Client-supplied identity is never trusted: the only source of `userId` is the
   signed token. Zod strips unknown keys from every body, which closes mass
   assignment.
4. SQL injection is not reachable: all reads/writes go through Prisma's query
   builder, and the few raw statements use parameters.

## 7. Concurrency and data integrity

Checkout is the operation that must be right. `POST /api/orders` runs one
transaction that:

1. claims the cart (`UPDATE … WHERE status = 'OPEN'`) — a double submit loses
   this race and gets 409 instead of creating a second order;
2. re-reads each line's variant, rejecting inactive lines rather than silently
   dropping them;
3. prices from the current variant price and snapshots sku/title/attributes onto
   the order line;
4. claims one coupon use with `UPDATE … WHERE timesUsed < usageLimit`;
5. decrements each variant with `WHERE stockQuantity >= quantity` — the update
   that matches no row aborts the whole order with 409 and the available count;
6. writes the order, its addresses, its items and one `SALE` movement per line;
7. marks the cart `CONVERTED`.

Any failure rolls back all of it, including the cart claim and the coupon use.
Stock never goes negative, and the ledger always explains the count.

Elsewhere:

- **Stock by hand** only happens through `POST /api/admin/variants/:id/inventory`,
  which uses the same conditional update and writes a movement.
- **Cart adds** use a single guarded `UPDATE … WHERE quantity <= ceiling - n`, so
  two concurrent clicks cannot lose an increment or exceed 9.
- **Cancelling** an order is guarded by `WHERE status = 'PENDING'`, so stock is
  restocked exactly once, and the coupon use is returned.

## 8. Performance

- **Only needed columns.** Every read names its `select`; no `SELECT *`, no entity
  is serialised wholesale, and passwords never leave the database layer.
- **No N+1.** Relations are fetched with `select`/`include` in the same request,
  which Prisma turns into one query per relation with `IN (…)`, not one per row.
- **Paged and paired.** Collections take `page`/`limit` (max 100) and run
  `findMany` + `count` inside one `$transaction`, so a page costs one round trip.
- **Indexes for the real access paths.** `orders (status, placedAt desc)`,
  `orders (userId)`, `reviews (productId, status)`,
  `inventory_movements (variantId, createdAt desc)`, and the partial indexes above.
- **Filtering in SQL.** Search uses `contains` with a case-insensitive mode;
  price and stock filters push down to a `variants.some(...)` predicate.
- **Caching.** Public catalogue reads send
  `public, max-age=30, s-maxage=60, stale-while-revalidate=300`. Everything
  personal is `no-store`. There is deliberately no in-process cache: with one
  writer and a 60-second edge window, a cache layer would only add staleness bugs.
- **Cheap auth.** Stateless access-token verification on the hot path; one indexed
  lookup per refresh.

The honest bottlenecks are: `contains` search without a trigram index (fine for
eight products, not for 100 000), the in-process rate limiter (per instance), and
denormalised `products.basePriceCents` as the sort key (variants are priced per
piece, so a product whose variants differ widely will sort by its base price).

## 9. Rate limits

| Endpoint | Limit | Key |
| --- | --- | --- |
| `POST /api/auth/register` | 5 / hour | IP |
| `POST /api/auth/login` | 20 / 5 min + 10 / 5 min | IP, then email |
| `POST /api/auth/refresh` | 60 / 5 min | IP |
| `PATCH /api/auth/password` | 5 / hour | user |
| `POST /api/products/:slug/reviews` | 5 / hour | user |
| `POST /api/orders` | 20 / hour | IP |

Keys are SHA-256 hashed, so emails and IPs are not held in plaintext. The limiter
is a fixed window in process memory: exact for one instance, per-instance across
several. A shared store (Redis) is the upgrade path if this ever runs on many pods.

## 10. Roadmap

Implemented and ready for the storefront to call: catalogue, reviews, auth and
sessions, guest and account carts, addresses, wishlist, checkout, order history,
order cancellation, and the admin endpoints for products, variants, stock,
categories, reviews, orders, shipments and coupons.

Deliberately not implemented, so nothing pretends to work:

1. **Payments.** `payments` is read-only in this API. No provider is connected, so
   `POST /api/orders` leaves an order `PENDING`; going to `PAID` is an admin action
   (`PATCH /api/admin/orders/:id`) or the job of a future webhook handler that
   writes a `Payment` row and moves the status. Guessing at Stripe/PayPal here
   would have meant an untested integration and a fake "payment succeeded" path.
2. **Guest order lookup.** Guests get their order in the 201 response; there is no
   public "find my order by number and email" endpoint, because it is an
   enumeration surface that deserves its own email-verification design.
3. **Email verification and password reset.** `users.emailVerifiedAt` exists and is
   modelled, but nothing sends mail yet; adding a provider is a separate decision.
4. **Database migrations.** The repo has no `prisma/migrations` history;
   `scripts/prepare-db.mjs` uses `db push` at boot, which is additive and safe but
   leaves no migration files. Before this carries data worth keeping, switch to
   `prisma migrate deploy` with committed migrations and stop pushing at boot.
5. **A role column**, if self-service admin management is ever needed (see §3).
6. **Trigram indexes** for search if the catalogue grows past a few hundred pieces.

## 11. Running it

```bash
cp .env.example .env        # set DATABASE_URL and AUTH_SECRET
pnpm install                # regenerates the Prisma client
pnpm db:prepare             # applies the schema and the SQL-only constraints
pnpm dev                    # /api/health, /api/docs
pnpm test                   # unit tests, plus the checkout test when DATABASE_URL is set
```

`AUTH_SECRET` must be 32 characters or more; generate one with
`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
Without it the catalogue still works and the auth endpoints answer 503.
