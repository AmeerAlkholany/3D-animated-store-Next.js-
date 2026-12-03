# Performance

Applies to pages, client components, 3D scenes, API services and database reads.

## Non-negotiables

- Measure before changing. Record the baseline, the change and the result under
  the same conditions; revert an optimization that does not move the metric.
- Keep the server boundary: most content renders in Server Components. Push
  `"use client"` down to the smallest interactive leaf.
- Do not add a canvas per card. Home has at most one canvas, a product page at
  most one, and the shop grid uses glyphs or static frames.
- Keep `three`, `@react-three/drei` and GSAP out of routes that do not use them.
  A dynamic import is required for the canvas.
- Public catalogue reads may use the existing cache policy; personal cart,
  account and order responses are `no-store`.
- API reads name their `select`, avoid N+1, paginate with a maximum limit of 100
  and pair `findMany` with `count` in one transaction.
- Preserve the indexes in `prisma/schema.prisma` and `db/schema.sql`; add an
  index only for a real access path.

## Do

- Set a budget before work: main-thread frame time under 16 ms on a phone, no
  canvas below the fold, `dpr` capped at 1.75 and a single 3D chunk per page.
- Use `next/font` with `display: "swap"` and the existing font variables.
- Use the smallest image or geometry that still reads correctly; avoid oversized
  textures and unused material maps.
- Prefer CSS transitions for hover and simple state changes.
- Check the production build, not only the development server.

## Do not

- Do not optimize a guess. Profile first with browser performance tools, React
  Profiler or R3F's renderer info.
- Do not add analytics, a monitoring SDK or a bundle analyzer dependency unless
  the user asks for it.
- Do not cache authenticated responses or share a cache key across users.
- Do not remove pagination, indexes or stock guards to make a query look faster.
- Do not trade accessibility or reduced-motion behaviour for speed.

## Verify

- `pnpm build` succeeds and the route's client bundle has not grown unexpectedly.
- A phone-width preview scrolls smoothly and does not mount a canvas below the
  fold.
- API timings and query counts are measured for the changed endpoint.
- Cart, order and account responses still carry `no-store`.
- A before/after note is left in the task or pull request.

## Read next

`docs/backend/ARCHITECTURE.md` §8, `docs/frontend/3D-STOREFRONT-PLAN.md` §6–7,
`app/_components/product-stage.tsx`, `next.config.ts`.
