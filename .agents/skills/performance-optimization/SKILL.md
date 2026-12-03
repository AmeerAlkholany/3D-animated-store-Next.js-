---
name: performance-optimization
description: Diagnose and improve storefront or API performance in this project. Use when a page, canvas, animation, query or bundle is slow, or before a change that risks the existing performance budget.
---

# Performance optimization

## When to use

- A page is slow to load, interact or scroll on a phone.
- A React Three Fiber scene drops frames or heats the device.
- The client bundle grows after a feature, or an API request becomes slow.
- A change is likely to add a canvas, animation, dependency or database query.

## When not to use

- The task is only visual polish with no measurable performance risk.
- The suspected cause has not been observed and there is no baseline.
- The "optimization" would remove a stock, auth or accessibility guarantee.

## Preflight

1. Read `.agents/rules/performance.md`.
2. For 3D, also read `.agents/rules/3d-development.md` and the 3D plan §6–7.
3. For API or database work, read `docs/backend/ARCHITECTURE.md` §8 and the
   relevant service.
4. Establish the device, connection, route and production build being measured.

## Workflow

1. Write the metric: LCP, INP, CLS, bundle size for a route, frame time, API
   latency, query count or memory. One primary metric.
2. Capture a baseline on a production build, not the dev server. Use browser
   performance tools, Lighthouse, React Profiler or R3F renderer info; record the
   numbers and the conditions.
3. Identify the dominant cost. Do not change three things at once.
4. Make one change: remove a client boundary, defer a chunk, reduce a texture,
   add an index, remove an N+1, cache a read or cut an animation.
5. Re-measure under the same conditions. Keep the change only if the metric
   improves without a regression elsewhere.
6. Add a guard: a budget note, a test, a lazy boundary, a query constraint or a
   comment that explains the limit.
7. Re-run `pnpm build`, `pnpm typecheck` and the relevant tests.

## Areas and project rules

### Rendering and bundle

- Server Components by default; push `"use client"` down.
- Canvas code is dynamically imported with `ssr: false` and only on routes that
  show it.
- One canvas on home, at most one on product; no canvas per shop card.
- Use `next/font` with `display: "swap"`; avoid extra font families.
- Do not add analytics or a monitoring SDK to measure.

### WebGL

- Cap DPR at 1.75; use `frameloop="demand"` for static cards.
- Under 60k triangles per piece; no HDRI environment.
- Unmount below-the-fold canvases and dispose resources.
- Check `gl.info` for draw calls, geometries and textures.

### API and database

- Explicit `select`; no whole-entity reads or passwords.
- Avoid N+1; use relation selects or `include` in the same request.
- Paginate with a maximum of 100 and pair `findMany` with `count`.
- Preserve the indexes for orders, reviews and inventory movements.
- Public catalogue responses may be cached; personal responses are `no-store`.
- The in-process rate limiter is per instance; do not present it as global.

## Budgets

- Main-thread frame time under 16 ms on a phone.
- One 3D chunk per page; no canvas below the fold.
- No route should load `three` unless it renders a canvas.
- API pages should not add a query per row.
- A changed route must not regress its measured bundle or LCP without a stated
  tradeoff.

## Verification

- The before/after numbers are recorded with the same device and build.
- The changed route still works with reduced motion and WebGL disabled.
- `pnpm build` succeeds; the route's client graph does not include server code.
- Cart, account and order responses still carry `no-store`.
- The optimization does not weaken a stock, auth, accessibility or error-state
  guarantee.

## Common failures

- Measuring in development mode and "optimizing" React's dev overhead.
- Adding `dynamic()` to a component that is already small or not on the critical
  path.
- Caching an authenticated response under a public key.
- Removing pagination or an index to make a single query faster.
- Mounting canvases for every card and calling it a visual requirement.
- Adding a large texture or model because it looks better on a laptop.

## Read next

`.agents/rules/performance.md`, `.agents/rules/3d-development.md`,
`docs/backend/ARCHITECTURE.md` §8, `docs/frontend/3D-STOREFRONT-PLAN.md` §6–7.
