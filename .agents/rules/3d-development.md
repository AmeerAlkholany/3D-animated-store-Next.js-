# 3D development

Applies to `app/_components/lamp-scene.jsx`, `product-stage.tsx`, the planned
`app/_3d/**` tree and anything that imports `three`, `@react-three/fiber` or
`@react-three/drei`.

## Non-negotiables

- Procedural models are the default. A GLB is allowed only when a product needs
  detail that primitives cannot give and the asset pipeline has been applied.
- The planned structure is `app/_3d/kit.tsx`, `models/<slug>.tsx`,
  `models/registry.ts`, `stage.tsx` and `use-quality.ts`. Keep the model registry
  keyed by product slug with a category default.
- One stage owns the camera, lights and contact shadow. A model owns its emissive
  bulb and `pointLight`; do not add a second light rig.
- Do not use an `Environment` HDRI. It is a 1–3 MB download for a look the local
  rig already produces.
- Canvas code is client-only and loaded with `dynamic(..., { ssr: false })`.
  Keep the drawn `LampGlyph` fallback in the server-rendered tree.
- Fallback ladder: error boundary or no WebGL → glyph; `prefers-reduced-motion`
  → render once and stop; `save-data` or a visible 2G connection → glyph;
  otherwise canvas.
- Never mount a canvas below the fold. Observe visibility, unmount on leave and
  use `frameloop="demand"` for static or hover-only cards.
- Budgets: under 60k triangles per piece, `dpr={[1, 1.75]}`, one canvas on the
  home page and at most one on a product page.

## Do

- Build turned forms with `latheGeometry` or a small number of primitives; keep
  the silhouette readable at grid size.
- Define six finish materials in `kit.tsx` (brass, oak, opal glass, stoneware,
  powder-coat, terracotta enamel) and select them from variant attributes.
- Reuse the existing camera framing (`fov: 32`, camera z around 3.8) and the warm
  radial stage background unless the page brief says otherwise.
- Dispose geometries, materials and textures on unmount; avoid creating a new
  material every frame.
- Prefer `useFrame` damping for continuous motion and keep it cheap.

## Do not

- Do not render one canvas per product card.
- Do not add a canvas to a server component or to a route that never displays it.
- Do not load `three` from a shared module that pulls it into every page bundle.
- Do not animate layout properties or run a render loop for a static object.
- Do not remove the glyph fallback to simplify a scene.

## Verify

- `pnpm typecheck` and `pnpm build` pass.
- The preview shows the glyph when WebGL is disabled or the scene throws.
- Reduced motion renders a still, usable piece.
- A phone-width preview holds the frame budget; no canvas mounts below the fold.
- The page remains usable before the dynamic chunk loads.

## Read next

`app/_components/lamp-scene.jsx`, `app/_components/product-stage.tsx`,
`app/_components/lamp-glyph.tsx`, `docs/frontend/3D-STOREFRONT-PLAN.md` §4–7.
