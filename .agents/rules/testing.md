# Testing

Applies to new behaviour, bug fixes and changes to pricing, schemas, auth, cart
or checkout.

## Non-negotiables

- Tests are Vitest files under `tests/`, using the `@` alias configured in
  `vitest.config.ts`. Do not add a second test runner.
- Test behaviour and invariants, not private implementation details.
- Pure functions such as `server/pricing.ts` get focused unit tests.
- Database-backed tests are skipped when `DATABASE_URL` is unset. They create
  unique rows, clean up after themselves, and never run against production data.
- Checkout, stock, coupon use and order transitions need integration coverage
  because their correctness depends on transaction behaviour.
- A schema change needs a schema test; a route change needs a route or service
  test plus the relevant error cases.
- The checkout test is the contract for double submits, stock shortages and
  cancellation restock. Do not weaken it to make a change pass.

## Do

- Cover the happy path and at least one failure path: validation, 401/403/404,
  conflict, insufficient stock or an invalid status transition.
- Use `describe.skipIf(!hasDatabase)` for integration suites, following
  `tests/checkout.integration.test.ts`.
- Clean up rows in `afterAll` even when an assertion fails.
- Test cents arithmetic at boundaries: zero, threshold, cap and over-subtotal.
- Keep tests deterministic; do not depend on wall-clock dates or random ordering.

## Do not

- Do not mock Prisma for a transaction that the test is meant to verify.
- Do not assert on entire serialized objects when a few fields express the
  behaviour.
- Do not make `pnpm test` require a database on a fresh machine.
- Do not add Playwright or a browser runner unless the user asks; WebGL,
  reduced motion and mobile layout are manual preview checks.

## Verify

- `pnpm test` passes without a database.
- With `DATABASE_URL` set to a disposable database, the integration suite passes.
- `pnpm lint`, `pnpm typecheck` and `pnpm build` pass before completion.
- CI order in `.github/workflows/ci.yml` remains `lint → typecheck → test → build`.

## Read next

`tests/pricing.test.ts`, `tests/checkout.integration.test.ts`,
`tests/schemas.test.ts`, `.github/workflows/ci.yml`.
