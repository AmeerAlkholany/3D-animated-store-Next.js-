# Architecture

Applies to route handlers, server modules, server-side reads and browser API
calls.

## Non-negotiables

- A route handler is a thin adapter: authenticate when the route requires it,
  validate, call one service, return a response. It contains no business logic
  and no Prisma.
- Business logic and every Prisma query live in `server/modules/*`. The module
  service is the boundary; there is no repository layer.
- `lib/prisma.ts` and Prisma types stay on the server. Never import them into a
  client component.
- Server Components read through services such as `listProducts` and
  `getProductBySlug`; do not `fetch` the app's own API from the server.
- Browser code uses `/api/*` with `credentials: "same-origin"` (or `"include"`)
  and unwraps the `{ data }` envelope.
- Reads name their columns. Reuse the `select` constants and DTO mappers in
  `server/modules/catalog/serializers.ts`; never select a whole entity.
- Ownership is part of the query (`where: { id, userId }`), not a check after the
  fact. A foreign id must behave like a missing id (404).
- Errors go through `ApiError` and the wrapper in `server/http/handler.ts`.
  `normalizeError` is the only place that maps Prisma and Zod failures.
- Changing an endpoint means updating its Zod schema, service, route,
  `server/openapi/document.ts` and `docs/backend/API.md`.

## Do

- Use `route()` for fixed paths and `routeWithParams<P>()` for `[param]` routes.
- Use `authenticate`, `requireUser` and `requireAdmin` from
  `server/auth/guard.ts`; never read an identity from a body or query string.
- Use transactions for operations that must be all-or-nothing, especially
  checkout, stock changes, coupon use and default-address changes.
- Use `paginationQuery` and the existing `page`/`limit` response shape.
- Keep module files split as `schemas.ts`, `service.ts` and, where shapes are
  shared, `serializers.ts`.

## Do not

- Do not add a repository abstraction, a generic CRUD layer or a second data
  source.
- Do not import server-only modules into `"use client"` files.
- Do not return raw Prisma rows, password hashes or internal columns.
- Do not duplicate pricing, stock or status rules in a route handler.

## Verify

- `pnpm typecheck` and `pnpm test` pass.
- A route with a foreign resource id returns 404 rather than leaking it.
- A changed contract is present in the route schema, OpenAPI document and
  `docs/backend/API.md`.

## Read next

`server/http/handler.ts`, `server/http/errors.ts`, `server/auth/guard.ts`,
`server/modules/catalog/service.ts`, `server/modules/orders/service.ts`,
`docs/backend/ARCHITECTURE.md`.
