# 3D storefront plan

The schema and the REST API are done ([../backend/ARCHITECTURE.md](../backend/ARCHITECTURE.md),
[../backend/API.md](../backend/API.md)). The storefront is still the pre-API build:
`app/page.tsx` plus components, reading `app/_lib/catalog.ts`. This is the order in
which it becomes a 3D shop, and why in that order.

## 1. Where the storefront actually stands

| Piece | State |
| --- | --- |
| `/` | built, hard-coded data, one procedural lamp in `app/_components/lamp-scene.jsx` |
| `/shop`, `/product/[slug]`, `/cart` | **linked but missing** — `site-header.tsx` sends visitors to 404s |
| Cart | zustand store of `{ slug, quantity }` in `app/_lib/cart.ts`, tab-only; the API carts lines by `variantId` |
| Catalogue data | 8 pieces in `catalog.ts`; the database has no rows because nothing seeds it |
| 3D | `react-three-fiber` + `drei` installed; one generic lamp, no per-product model, no reduced-motion path for WebGL, no visibility gating |
| Preview | no `DATABASE_URL` registered, so the container boots with `db skipped` and any DB read fails |

Nothing in the 3D work makes sense before the last two rows are fixed: a 3D shop
with no products and no reachable database is a nicer-looking 404.

## 2. Three decisions to settle first

1. **The database is the catalogue.** `catalog.ts` becomes seed data, then goes.
   Keeping two sources guarantees they drift, and the admin endpoints already
   own writes.
2. **Parametric models now, GLB later.** Build each piece from primitives
   (`latheGeometry`, cylinders, cones) in code. It costs no assets, ships in
   kilobytes, tints per finish for free, and matches the drawn glyphs. The
   alternative — modelled and baked GLB files — gives photorealism but needs a
   download budget (3–8 MB per piece), an asset pipeline and a loader fallback,
   and the store does not have photography yet either. The scene interface
   (`<ProductModel slug variant />`) is the same either way, so this is reversible.
3. **Model reference lives in code, not the schema.** A registry keyed by product
   `slug` in `app/_3d/models/registry.ts`, with a default per category for pieces
   added later. Adding `products.modelKey` is the right move once staff pick
   models in the admin; it touches the schema, the serializers, the admin schema
   and the OpenAPI document, so it is not step one.

## 3. Phase 1 — reachable database, real rows

- Register `DATABASE_URL` (and `AUTH_SECRET`, `ADMIN_EMAILS`) for the deployment,
  so `/api/health` can answer `200`. Until then every server read fails on a
  connection error rather than on code.
- `prisma/seed.mjs`, run by `pnpm db:seed` and by `scripts/prepare-db.mjs` after
  `db push` when the `products` table is empty. Idempotent: upsert categories by
  `slug`, products by `slug`, variants by `sku`.
  - 5 categories (desk, floor, pendant, wall, portable) exactly as in `catalog.ts`.
  - 8 products: `title`, `description` from `summary` + `detail`, `basePriceCents`,
    `status: ACTIVE`, `publishedAt` set.
  - 1–3 variants each (`sku`, `priceCents`, `stockQuantity`), attributes carrying
    the finish (`Colour` / `Finish`) so the product page has something to switch.
  - `product_images` left empty: there is no photography, and the 3D stage is the
    image. `toProductSummary` already tolerates `image: null`.
- Verify: `GET /api/products?limit=8` returns eight active pieces with variants;
  `/api/health` is `200`.

Status: `prisma/seed.mjs` is written and wired — `pnpm db:seed`, and
`scripts/prepare-db.mjs` runs it on boot when `products` is empty — but it has
not been run against a live database. The deployment still has no
`DATABASE_URL`, so the boot log says `db skipped` and every catalogue read fails
on a connection error rather than on code.

## 4. Phase 2 — one data layer, no HTTP hop inside the server

Server Components read the catalogue by calling `server/modules/catalog/service.ts`
directly (`listProducts`, `getProductBySlug`, `listCategories`). Reasons: the
route handler's job is the public contract, not the internal call; a `fetch` to
our own origin needs an absolute base URL, which the preview host does not give at
build time; and going through the service keeps the `select`ed DTOs typed.

Client code (cart, checkout, reviews) keeps using `/api/*` with
`credentials: "same-origin"` and a small wrapper in `app/_lib/api.ts` that unwraps
`{ data }` and throws the `error.code` on failure. The wrapper is written;
nothing calls it yet.

Note: `cacheComponents` is on in `next.config.ts`. Catalogue reads are either
wrapped in a `"use cache"` boundary (with `cacheLife`) or done inside a
`<Suspense>` in a dynamic page. Cart and account reads are never cached.

## 5. Phase 3 — the pages that do not exist yet

Build them plain first; the 3D goes on top in phase 4. Each page takes the data it
needs from the service and renders the existing components:

- `/shop` — server-rendered grid from `listProducts` with `category` and `sort` as
  search params; `shop-filter.tsx` becomes links, not client state, so the filter
  survives a reload and is shareable.
- `/product/[slug]` — `getProductBySlug`, 404 via `notFound()`; variant picker,
  price from the selected variant, description, review list from
  `listApprovedReviews`, and `add-to-cart.tsx` switched to `variantId`.
- `/cart` — reads `GET /api/cart`; `app/_lib/cart.ts` stops holding the truth and
  becomes the client mirror of the server cart (optimistic `PATCH`, refetch on
  error). Guest carts work through the `vs_guest` cookie the API already sets.
- `/checkout` — `react-hook-form` + `zod` (both installed): guest email, shipping
  address, `POST /api/orders`. The order lands `PENDING` because there is no
  payment provider; say that in the UI exactly as `cart-view.tsx` does today.

Verify: no 404s from the header; add → reload → still in the cart; a guest order
returns 201 and appears in `/api/admin/orders`.

## 6. Phase 4 — the 3D layer

```
app/_3d/
  kit.tsx              finish materials + turned-geometry helpers (shared)
  models/<slug>.tsx    one piece each, ~40–80 lines, built from kit
  models/registry.ts   slug -> model, plus a default per category
  stage.tsx            <Canvas> host: light rig, contact shadow, camera, events
  use-quality.ts       dpr / frameloop / reduced-motion / save-data decisions
```

- **Materials from the finish, not from the product.** Brass, oak, opal glass,
  stoneware, powder-coat, terracotta enamel — six `meshStandardMaterial` presets
  in `kit.tsx`. Variant attributes select one, so ordering "Brass" changes the
  model without a second scene.
- **Turned forms with `latheGeometry`.** A profile array per piece is smaller and
  rounder than stacked cylinders, and it is how the real pieces are made. Keep
  total geometry under ~60k triangles per piece.
- **One light rig.** `stage.tsx` owns the three lights and the contact shadow; the
  emissive bulb and its `pointLight` belong to the model. No `Environment` HDRI:
  it is a 1–3 MB download for a look the rig already gives.
- **Animation, in two layers.** `useFrame` for what never stops (slow turntable,
  damped pointer parallax, a barely-there sway); GSAP for what happens once
  (entrance timeline, scroll-driven lift/rotate on the home hero, switch-shade
  transition on the product page). Do not drive per-frame rotation from GSAP.
- **Fallback ladder**, in this order: WebGL unavailable or `<SceneBoundary>`
  catches → `LampGlyph` (already wired in `product-stage.tsx`); `prefers-reduced-motion`
  → render once, no turntable, no scroll sync; `save-data` or a visible 2G
  connection → glyph; otherwise canvas.
- **Never mount a canvas below the fold.** `IntersectionObserver` in
  `product-stage.tsx`, `frameloop="demand"` for grid cards (render one frame, then
  on hover), `dpr={[1, 1.75]}`, and unmount on leave.

Budget to hold: one canvas on the home page, at most one on the product page,
three.js chunk loaded only where a canvas is (dynamic import already does this),
main-thread frame time under 16 ms on a phone.

## 7. Phase 5 — where the 3D earns its place

1. **Home hero** — the featured piece rotates once on load, then reacts to
   scroll: it lifts and turns as the copy scrolls past, ending on the collection
   grid. GSAP ScrollTrigger drives it, R3F damps it.
2. **Shop grid** — glyphs and static rendered frames, not eight live canvases.
   Hover on a card mounts its canvas and turns the piece a quarter turn, then
   freezes. This is the single biggest performance decision in the build.
3. **Product page** — the configurator: a draggable piece in a fixed stage, finish
   swatches on the left, price/add-to-cart bound to the selected variant. This is
   where the 3D is genuinely useful rather than decorative — the shopper changes
   the object before buying it.
4. **Cart transition** — the glyph from the product page flies into the header
   counter (GSAP, FLIP). Small, cheap, and it makes the add-to-cart feel real.

## 8. Phase 6 — after the store works

- Reviews: `POST /api/products/:slug/reviews` behind sign-in, with the "awaiting
  moderation" state the API returns.
- Account pages: orders, addresses, wishlist — endpoints exist, no UI.
- Admin: a products/stock screen over `/api/admin/**`, so the catalogue stops
  needing a seed script.
- `products.modelKey` and a model picker, once more pieces than models exist.

## 9. Order of work, with a definition of done

| Step | Done when |
| --- | --- |
| 1. Env + seed | `/api/health` 200; `/api/products` returns 8 pieces |
| 2. Data layer | home page renders from the DB, `catalog.ts` unused by pages |
| 3. Shop / product / cart | all three pages exist, typecheck passes, no 404s |
| 4. Scene kit + registry | one real piece renders from the registry; glyph fallback still works |
| 5. All eight models | every slug in the catalogue has a model; total home JS under budget |
| 6. Motion | entrance + scroll on home, configurator on product, reduced motion honoured |
| 7. Checkout | guest order 201, cancel restocks, UI states it honestly |

Checks available here: `pnpm typecheck`, `pnpm test`, `pnpm lint`, and the preview
build (`Run`) against `/api/health`. There is no Playwright in the repo, so
behaviour on a phone is checked by hand on the preview link.

## 10. Risks worth naming

- **Mobile GPU heat.** Two live canvases plus GSAP plus Tailwind is fine on a
  laptop and not on a phone in a warm room. The grid decision in §7.2 exists for
  this; do not relax it.
- **No photography.** 3D covers it, which raises the bar on material quality; the
  first pass will look like a diagram. Expect a modelling iteration after the
  pipeline works.
- **`db push` at boot** is additive only. Seed data is the first thing in this
  repo that is worth keeping, so `prisma migrate` history (roadmap §10.4 of the
  backend doc) becomes worth doing before more rows exist.
