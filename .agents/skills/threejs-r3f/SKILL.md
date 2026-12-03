---
name: threejs-r3f
description: Build, change or review React Three Fiber scenes in this project. Use when adding a product model, stage, material, camera, lighting rig, or when fixing a WebGL performance or fallback problem.
---

# React Three Fiber scenes

## When to use

- Adding or changing a product model, material, camera or light rig.
- Moving the current lamp scene toward the planned `app/_3d/` structure.
- Fixing a canvas that fails, renders too often, or mounts below the fold.
- Wiring the configurator on a product page.

## When not to use

- The task is only a GLB or texture intake: use `3d-asset-pipeline` first.
- The task is only a finite entrance or scroll sequence: use `gsap-animation`.
- A static glyph or image communicates the product better than a live canvas.

## Preflight

1. Read `.agents/rules/3d-development.md`, `.agents/rules/performance.md` and
   `docs/frontend/3D-STOREFRONT-PLAN.md` §4–7.
2. Read `app/_components/lamp-scene.jsx`, `app/_components/product-stage.tsx` and
   `app/_components/lamp-glyph.tsx`.
3. Check whether `app/_3d/` exists. If it does, read its kit, registry and stage
   before adding a model. If it does not, create only the files the task needs;
   do not create an empty registry before there is a second model.
4. Decide procedural versus GLB. Procedural is the default; a GLB needs a
   documented reason and a budget.

## Workflow

1. Write a one-paragraph visual spec: silhouette, proportions, finish, bulb,
   height and the glyph it must resemble. Use the product data in
   `app/_lib/catalog.ts` or the API DTO.
2. Build the model from shared primitives in `app/_3d/kit.tsx` (or the current
   `lamp-scene.jsx` while the kit does not exist). Use `latheGeometry` for turned
   forms and a small number of cylinders and cones for hardware.
3. Add the model as `app/_3d/models/<slug>.tsx` and register it in
   `app/_3d/models/registry.ts` with a category default. Do not encode a model
   key in the database for this step.
4. Mount it through the stage. `ProductStage` is the fallback owner; keep
   `SceneBoundary` and `LampGlyph` wired around the dynamic import.
5. Add quality decisions in `use-quality.ts`: reduced motion, save-data, DPR and
   frameloop. A static card renders one frame and then waits for hover.
6. Observe visibility with `IntersectionObserver`; unmount the canvas on leave.
7. Build, preview on a phone, then test fallback, reduced motion and frame time.

## Project patterns

- Units are meters, Y is up. Keep the current camera framing (`fov: 32`, camera
  z around 3.8) unless the page composition requires a change.
- The stage owns the ambient and key lights plus the contact shadow. The model
  owns its emissive bulb and `pointLight`.
- Define finish materials once: brass, oak, opal glass, stoneware, powder-coat and
  terracotta enamel. Variant attributes select a material; they do not create a
  second scene.
- Keep the warm radial background from `product-stage.tsx`. Do not add an
  `Environment` HDRI.
- `ProductStage` uses `dynamic(..., { ssr: false })`; preserve that boundary.

## Budgets and guardrails

- Under 60k triangles per piece; prefer primitives and lathed profiles.
- One canvas on the home page, at most one on a product page. No canvas per shop
  card.
- `dpr={[1, 1.75]}`, anti-aliasing on, `powerPreference: "default"`.
- No canvas below the fold. Demand rendering for static cards.
- Dispose geometries, materials and textures on unmount.
- No `three` import in a shared server module or a page that never renders 3D.

## Verification

- `pnpm typecheck` and `pnpm build` pass.
- The glyph appears with WebGL disabled, a thrown scene, save-data or a visible
  2G connection.
- Reduced motion renders a still, readable piece.
- A phone-width preview holds the frame budget and does not mount a canvas below
  the fold.
- The page is usable before the dynamic chunk arrives.

## Common failures

- A second canvas appears in the shop grid because each card received a scene.
- A model creates a new material every frame or never disposes its geometry.
- GSAP and `useFrame` both write rotation, producing drift or jitter.
- The fallback is removed during a refactor, leaving a blank stage on old phones.
- A GLB is added without compression and becomes the largest request on the page.

## Read next

`.agents/rules/3d-development.md`, `.agents/rules/performance.md`,
`.agents/rules/animation.md`, `docs/frontend/3D-STOREFRONT-PLAN.md`,
`app/_components/product-stage.tsx`.
