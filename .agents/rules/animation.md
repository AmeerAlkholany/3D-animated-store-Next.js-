# Animation

Applies to GSAP timelines, scroll effects, hover transitions, loading motion and
any animation that runs beside a React Three Fiber scene.

## Non-negotiables

- Use `useFrame` for continuous motion: turntables, damped pointer parallax and
  idle sway. Use GSAP for finite timelines, entrances, scroll-linked sequences
  and FLIP transitions. Do not drive per-frame rotation from GSAP.
- Keep GSAP in a client leaf. Create a `gsap.context` for every component and
  revert it on cleanup; kill ScrollTriggers and timelines explicitly.
- Animate transform and opacity. Do not animate width, height, top, left or
  other layout properties that force reflow.
- Honour `prefers-reduced-motion` in JavaScript as well as the CSS block in
  `app/globals.css`. Reduced motion must show the final, usable state.
- Do not scroll-jack. Scroll effects may add depth, but the page must remain
  scrollable and readable without them.
- One transform has one owner. Decide whether GSAP or `useFrame` controls a node;
  never let both write to the same rotation or position.

## Do

- Register ScrollTrigger once, on the client, and refresh after fonts and images
  settle.
- Use `gsap.matchMedia()` for motion and breakpoint variants, and revert the
  context when the query no longer matches.
- Keep entrance motion short and singular; a page-load timeline is better than
  fading every section in.
- Use FLIP for the add-to-cart glyph transition rather than animating layout.
- Pause or skip work when the document is hidden or the element is off-screen.

## Do not

- Do not add `will-change` to everything; it costs memory and can hurt mobile
  compositing.
- Do not animate a component that is also being rotated by R3F without an
  explicit handoff.
- Do not use scroll position to control React state on every frame.
- Do not add a GSAP plugin or a React wrapper package that is not installed.
- Do not let an animation hide content that is needed for comprehension.

## Verify

- Navigate away and back: no orphan ScrollTrigger or duplicated timeline runs.
- Reduced motion shows content at its final position with no transition.
- No layout shift appears around the animated element.
- On a phone-width preview, scrolling and the canvas remain responsive.
- The page is usable before the animation chunk loads.

## Read next

`app/globals.css`, `app/_components/lamp-scene.jsx`,
`docs/frontend/3D-STOREFRONT-PLAN.md` §6.
