# React and Next.js

Applies to `app/**`, layouts, pages, route segments and client components.

## Non-negotiables

- Server Components are the default. Add `"use client"` only to the leaf that
  needs state, effects, browser APIs or event handlers.
- Never import `server/modules/*`, `lib/prisma.ts` or a server-only helper into a
  client component.
- `cacheComponents` is enabled. A catalogue read is wrapped in `"use cache"` with
  `cacheLife`, or rendered inside a `<Suspense>` boundary when it is dynamic.
  Cart, account and checkout reads are never cached.
- Server Components call services directly. Browser mutations use a route
  handler with `credentials: "same-origin"`.
- Route `params` and `searchParams` are promises in this Next version; await
  them and type pages with the generated `PageProps`/`LayoutProps`.
- Three.js code is client-only and loaded with `dynamic(..., { ssr: false })`.
  Keep the server-rendered fallback visible until the canvas mounts.
- Metadata belongs in a server layout or page, not in a client component.

## Do

- Keep the page shell server-rendered; isolate the interactive counter, filter,
  picker or canvas.
- Use `next/link` for internal navigation and `<a>` only for external links.
- Give every async surface a loading, empty, error and unavailable state.
- Use the existing `display` class and Tailwind theme tokens rather than inline
  typography or colour values.
- Use `notFound()` for a missing product or order, and `redirect()` only after a
  successful mutation.
- Keep Zustand stores client-side. Once the API cart is wired, the store mirrors
  the server cart instead of becoming a second source of truth.

## Do not

- Do not turn a whole page into a client component to use one hook.
- Do not fetch the app's own API from a Server Component.
- Do not use `useEffect` to derive data that the server can render.
- Do not mount a canvas during server rendering or before it is visible.
- Do not introduce Server Actions or a new data-fetching library without a clear
  reason; the project uses route handlers and services.

## Verify

- `pnpm typecheck` and `pnpm build` pass.
- The page still renders its server fallback with JavaScript disabled.
- No server module appears in the client graph.
- Navigation, loading and error states work on a phone-width viewport.

## Read next

`app/layout.tsx`, `app/page.tsx`, `next.config.ts`,
`docs/frontend/3D-STOREFRONT-PLAN.md` §4.
