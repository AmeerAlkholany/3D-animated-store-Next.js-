# TypeScript

Applies to every `.ts` and `.tsx` file.

## Non-negotiables

- `strict` is on. Do not add `// @ts-ignore`, `@ts-expect-error` or `any` to silence
  a real type error. Use `unknown` at a boundary and narrow it.
- Validate every external input with Zod in `schemas.ts`; derive types with
  `z.output<typeof schema>` rather than declaring a parallel shape.
- Use Prisma's generated types and the `satisfies Prisma.*Select` pattern in
  `server/modules/catalog/serializers.ts`. Do not hand-write database row types.
- Use `import type` for types that are erased. Keep client and server imports
  separate; a type import must not pull server code into a client bundle.
- Exhaustive state handling is required for `OrderStatus`, `PaymentStatus`,
  `ShipmentStatus`, `InventoryReason` and `ReviewStatus`. Prefer a `switch` with a
  `never` check over a fallback that silently guesses.
- Public service functions return explicit DTO types, not inferred Prisma rows.
- Async values are awaited or returned deliberately; do not leave floating
  promises in a request path.

## Do

- Use `??` and optional chaining for nullable database fields.
- Use `satisfies` when a value must keep its literal type and still match a
  contract.
- Use discriminated unions for UI state (`idle | loading | error | ready`) instead
  of several booleans.
- Use the generated `PageProps`, `LayoutProps` and `RouteContext` helpers that
  `next typegen` produces.
- Prefer `unknown` plus a type guard for caught errors, then `normalizeError` on
  the server.

## Do not

- Do not cast with `as` unless the value has already been validated and the
  reason is obvious.
- Do not use non-null assertions on request data or database results.
- Do not duplicate DTO fields in a separate interface when a Zod schema or
  serializer type already exists.
- Do not add a new enum for values that Prisma already defines.

## Verify

- `pnpm typecheck` passes; it runs `next typegen` before `tsc --noEmit`.
- No new `any`, `@ts-ignore` or unexplained assertion appears in the diff.
- A nullable value is handled at the point where it enters the UI or service.

## Read next

`tsconfig.json`, `server/validation/common.ts`,
`server/modules/catalog/serializers.ts`, `server/http/errors.ts`.
