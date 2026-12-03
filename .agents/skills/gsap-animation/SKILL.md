---
name: gsap-animation
description: Add or review GSAP motion in this storefront. Use for page-load timelines, scroll-linked hero motion, hover choreography and FLIP transitions that should not run in React Three Fiber's frame loop.
---

# GSAP motion

## When to use

- A page-load entrance, a one-time reveal or a scroll-linked sequence.
- A product configurator transition, a shade swap or an add-to-cart FLIP.
- A hover effect that needs a timeline rather than a CSS transition.

## When not to use

- Continuous turntable, pointer parallax or idle sway: use `useFrame` from
  `@react-three/fiber`.
- A simple colour or opacity hover: use a CSS transition.
- The motion would obscure content, hijack scrolling or fight the canvas.

## Preflight

1. Read `.agents/rules/animation.md`, `.agents/rules/performance.md` and the
   reduced-motion block in `app/globals.css`.
2. Read the component and identify the DOM node that owns the transform. Confirm
   that no R3F `useFrame` writes the same property.
3. Check that `gsap` is installed; it is. Do not add `@gsap/react` or a plugin
   package unless it is already present or the user approves it.

## Workflow

1. State the trigger, the target, the start and end values, and the owner of the
   transform. If two systems need the same node, split the wrappers.
2. Put the animation in a `"use client"` leaf. Do not animate from a Server
   Component.
3. Create a scoped context:

```tsx
useLayoutEffect(() => {
  const ctx = gsap.context(() => {
    gsap.from(".hero-copy", { y: 24, opacity: 0, duration: 0.7 });
  }, root);

  return () => ctx.revert();
}, []);
```

4. Handle reduced motion with `gsap.matchMedia()` and set the final state. Do not
   leave the page at the "from" values when motion is disabled.
5. For scroll work, register `ScrollTrigger` once on the client, refresh after
   fonts and images settle, and revert the context on unmount.
6. For FLIP, use the installed GSAP Flip plugin if it is available; otherwise
   clone the glyph into a fixed-position layer and animate transforms.
7. Verify route changes and repeated mounts; no timeline should survive unmount.

## Project patterns

- Animate transforms and opacity only. Do not animate layout properties.
- Keep UI feedback short; reserve longer timelines for the home hero or a
  deliberate product moment.
- A single orchestrated page-load sequence is better than a fade on every
  section.
- Use `gsap.context` and a scope ref. Clean up with `ctx.revert()` and
  `matchMedia().revert()`.
- If a motion needs a React state change, update it at the end of the timeline,
  not on every frame.
- Do not add scroll-jacking or pin a section without a clear task requirement.

## Budgets and guardrails

- Motion must not block interaction; keep the critical content visible before
  the animation code loads.
- Do not add `will-change` globally or animate large blurred layers.
- One ScrollTrigger per meaningful section, not per card.
- Respect `prefers-reduced-motion` in JavaScript and CSS.
- No new dependency for a one-off effect.

## Verification

- Navigate away and back: no duplicate timelines, orphan ScrollTriggers or
  console errors.
- Reduced motion shows the final layout immediately.
- No layout shift around the animated node.
- A phone-width preview remains scrollable; no scroll-jacking.
- `pnpm typecheck` and `pnpm build` pass.

## Common failures

- A timeline is created in `useEffect` without cleanup and runs twice in
  development.
- `ScrollTrigger` measures before fonts load and pins the wrong position.
- GSAP animates the same rotation as `useFrame`, so the object drifts.
- The reduced-motion branch leaves opacity at zero.
- The animation wrapper changes layout because it animates `height` or `top`.

## Read next

`.agents/rules/animation.md`, `.agents/rules/3d-development.md`,
`docs/frontend/3D-STOREFRONT-PLAN.md` §6, `app/globals.css`.
