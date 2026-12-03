# AGENTS.md

Vesper is a Next.js 16 storefront for a lighting studio, with a PostgreSQL
commerce API underneath it. React 19, strict TypeScript, Tailwind 4, React Three
Fiber, GSAP and Vitest are already installed; add a dependency only when the task
cannot be done with them.

The files in `.agents/rules` are always-on project rules. The files in
`.agents/skills` are on-demand workflows. Read the relevant rule before editing,
and load the relevant skill before starting a multi-step task in its domain.

## Read first

1. `README.md` for setup and the current roadmap.
2. [docs/backend/ARCHITECTURE.md](docs/backend/ARCHITECTURE.md) for data model,
   auth, transactions and module boundaries.
3. [docs/backend/API.md](docs/backend/API.md) for every endpoint and error code.
4. [docs/frontend/3D-STOREFRONT-PLAN.md](docs/frontend/3D-STOREFRONT-PLAN.md)
   for the storefront sequence and 3D decisions.
5. `prisma/schema.prisma` before changing data; it is the schema source of truth.

## Current state

- `/` renders from `app/_lib/catalog.ts`; the database is not the storefront
  source yet and has no seed data.
- `/shop`, `/product/[slug]` and `/cart` are linked but missing; `/checkout` does
  not exist yet.
- The API in `app/api` and `server` is implemented but not wired into the pages.
- Checkout leaves orders `PENDING`; there is no payment provider. Never claim a
  payment succeeded.
- Admin access is the `ADMIN_EMAILS` allowlist, not a database role.
- There is no Playwright. WebGL, reduced motion and mobile layout are checked by
  hand on the preview link.
- `cacheComponents` is enabled in `next.config.ts`; uncached runtime data needs a
  cache boundary or a Suspense boundary.

## Commands

| Command | Use |
| --- | --- |
| `pnpm lint` | ESLint over the repository. |
| `pnpm typecheck` | Generates Next route types, then runs `tsc --noEmit`. |
| `pnpm test` | Vitest. The checkout integration test runs only with `DATABASE_URL`. |
| `pnpm build` | Production build; use this before calling a change done. |
| `pnpm db:prepare` | Applies the Prisma schema and the SQL-only constraints. |
| `pnpm dev` | Local development server. |

## Route the task

| Task signal | Read |
| --- | --- |
| Route handler, service, Prisma query | `architecture`, `typescript`, `testing` |
| React page, client component, cache boundary | `react-nextjs`, `ui-ux`, `performance` |
| Cart, checkout, order, coupon, stock | `ecommerce`, `ecommerce-engineering` |
| Canvas, model, material, stage | `3d-development`, `threejs-r3f` |
| GLB or texture intake | `3d-asset-pipeline` |
| Scroll, entrance or FLIP motion | `animation`, `gsap-animation` |
| Slow page, frame rate or bundle | `performance`, `performance-optimization` |
| New visual surface or redesign | `ui-ux`, `immersive-ui-design` |

## Non-negotiables

- Money is integer cents; `currency` defaults to `EUR`. Never use floats.
- A variant is the sellable unit. Carts and orders use `variantId`, not slug.
- Prices and totals are computed on the server; client-supplied money is ignored.
- Route handlers authenticate when required, validate, call a service and respond.
  Business logic and Prisma live in `server/modules/*`, not in `app/api`.
- Server Components call services directly. Browser code calls `/api/*` with
  `credentials: "same-origin"` or `"include"`.
- Never fake `PAID`, stock, delivery, or a working checkout.
- WebGL is optional: keep the glyph fallback and honour reduced motion.
- Preserve the paper/ink/accent visual language and the existing component
  conventions unless the task is explicitly a redesign.
- Update `docs/backend/API.md` and `server/openapi/document.ts` when an API
  contract changes.
- Do not commit secrets. Environment variables belong in `.env` or the deployment
  configuration, never in source.

## Definition of done

Run the smallest check that covers the change, then the broader ones when the
change crosses a boundary: `pnpm typecheck`, `pnpm test`, `pnpm lint`, and
`pnpm build`. For UI, also verify the relevant loading, empty, error and mobile
states on the preview. For 3D and motion, test with WebGL disabled and with
reduced motion enabled.
