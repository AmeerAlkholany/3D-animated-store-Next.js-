---
name: 3d-asset-pipeline
description: Bring an external 3D model or texture set into the storefront safely. Use only when a product genuinely needs a GLB rather than the procedural models, including optimization, provenance, loading and fallback.
---

# 3D asset pipeline

## When to use

- A product needs detail that procedural primitives cannot provide.
- A GLB, texture set or material scan is being introduced or replaced.
- An existing 3D asset is too large, has the wrong scale or fails to load on a
  phone.

## When not to use

- The current procedural approach can express the piece. That is the default in
  `docs/frontend/3D-STOREFRONT-PLAN.md` and should stay the default.
- The task is only a camera, light or material tweak on an existing model.
- The asset has no clear licence or provenance.

## Preflight

1. Read `.agents/rules/3d-development.md`, `.agents/rules/performance.md` and the
   3D plan §2 and §6.
2. Confirm the product slug, finish variants, budget and the page that will show
   the model.
3. Check whether `app/_3d/models/registry.ts` exists. If it does not, the model
   integration is part of this task, not a separate assumption.
4. Record the licence, source and attribution before touching the file.

## Workflow

1. **Justify the asset.** Write one sentence explaining why primitives are not
   enough. If the answer is "more realistic", confirm that the extra download is
   worth it on a phone.
2. **Set a budget.** Default target is a compressed model at or below 2 MB,
   under 60k triangles, no texture above 2048 px and no unused material maps.
   A larger asset needs a measured exception recorded in the task.
3. **Clean the source.** Apply scale, rotation and origin in the modelling tool;
   units are meters, Y is up, the base sits at the origin and the front faces
   +Z. Name the object and materials clearly.
4. **Optimize.** Remove hidden geometry and unused nodes, weld vertices, merge
   materials where possible, and compress geometry (Draco or Meshopt) and
   textures (KTX2 or the smallest viable WebP/PNG). Use a desktop or CI tool such
   as `gltf-transform` or Blender; do not add a runtime optimizer dependency.
5. **Place the asset.** Put the runtime file under
   `public/models/<slug>/model.glb` with its textures beside it. Keep source
   files and provenance outside the client bundle, for example in
   `docs/assets/<slug>.md`; follow the licence if attribution must be public.
6. **Integrate.** Add the loader in the model module using drei's `useGLTF` (or
   the installed loader), register the slug, preload only on the product page and
   keep the `LampGlyph` fallback for load failure, no WebGL, save-data and
   reduced motion.
7. **Validate.** Check triangle count, draw calls, texture dimensions, bounds and
   mobile load time. Compare against the procedural version.

## Project patterns

- Do not add an `Environment` HDRI; the stage light rig already provides the
  look.
- Finish variants should tint or swap materials where possible instead of
  shipping a second GLB.
- The stage owns the camera and contact shadow; the model does not add its own
  scene-wide lights.
- Load only on the route that needs the model. The shop grid should not preload
  eight GLBs.
- Keep the fallback path server-rendered; the GLB is an enhancement.

## Budgets and guardrails

| Item | Default |
| --- | --- |
| Compressed model | 2 MB or less |
| Triangles | 60k or fewer |
| Texture edge | 2048 px or less |
| Draw calls | As few as the silhouette allows |
| Canvas | One per product page |

A model over budget must have a measured reason and a fallback that keeps the
page usable on a slow connection.

## Verification

- `pnpm build` succeeds and the model chunk is only on the intended route.
- A phone-width preview loads the model and keeps the page responsive.
- WebGL disabled, save-data and a failed request all show the glyph.
- The model's scale and origin match the procedural stage; it does not float or
  clip.
- Provenance and licence are recorded; no unlicensed asset is committed.
- The asset is not larger than the budget without a written exception.

## Common failures

- The GLB is committed at source resolution and becomes the largest request.
- The model is authored in centimetres and arrives 100 times too large.
- Textures are 4K and duplicated per material.
- The loader is added to the home page, pulling the model into every visit.
- The fallback is tested only with JavaScript enabled and a fast connection.
- A licence is assumed because the asset was found in a marketplace preview.

## Read next

`docs/frontend/3D-STOREFRONT-PLAN.md` §2 and §6,
`.agents/rules/3d-development.md`, `.agents/skills/threejs-r3f/SKILL.md`.
