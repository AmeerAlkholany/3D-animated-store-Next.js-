---
name: immersive-ui-design
description: Design or reshape a page in the Vesper storefront. Use for a new visual surface, product page, hero, collection layout or interaction where hierarchy, typography, imagery and motion must feel specific to the lighting studio.
---

# Immersive UI design

## When to use

- A new page or major section needs a visual direction.
- A product, collection or checkout surface needs a clearer hierarchy.
- An existing page looks generic, crowded or disconnected from the store.

## When not to use

- A small copy, spacing or bug fix that the existing patterns already answer.
- A 3D-only change with no layout or content decision.
- A request to copy another site's look without a Vesper-specific brief.

## Preflight

1. Read `.agents/rules/ui-ux.md`, `.agents/rules/performance.md` and, for a
   product surface, `.agents/rules/ecommerce.md`.
2. Read `app/globals.css`, `app/page.tsx`, the closest existing component and the
   3D plan if the page involves a stage.
3. Identify the page's one job: browse, choose a finish, add to cart, track an
   order or read a story. Do not design for several jobs at once.
4. Check the real content available. The store has eight pieces, no photography
   and a 3D/glyph visual language; do not design around assets that do not exist.

## Workflow

1. **Name the idea.** One sentence tied to the subject: for Vesper, light as an
   object in a quiet room, with the piece as the focal point. Avoid a generic
   "premium lifestyle" direction.
2. **Draw the structure.** Sketch the page in text or ASCII: what is above the
   fold, what repeats, where the stage sits, where price and action live.
3. **Set hierarchy.** One h1, a clear primary action, supporting detail below.
   Define the measure, section rhythm and mobile order before styling.
4. **Use the existing tokens.** Paper, paper-deep, ink, ink-soft, accent and line
   from `app/globals.css`; Fraunces for display and Archivo for body. Add no new
   colour or typeface without a redesign brief.
5. **Design the product moment.** Use `ProductStage` for the hero or product
   configurator, `LampGlyph` for grids and fallbacks, and the finish swatches as
   the main interaction. The 3D should answer a shopper's question, not decorate.
6. **Write the copy.** Short, specific, sentence case. State what a piece is,
   what changes when a finish changes, and what happens after adding to cart.
   Never imply a payment provider exists.
7. **Cover states.** Loading, empty, error, out of stock, signed out and
   unavailable. Design them as part of the page, not as afterthoughts.
8. **Add one motion moment.** Prefer a single entrance, a shade transition or a
   cart FLIP over fades on every section. Respect reduced motion.
9. **Critique.** Remove one decorative element. Check 320 px, 390 px and desktop.

## Project patterns

- Editorial gallery rhythm: a wide `max-w-6xl` shell, `px-6`, hairline section
  rules, generous vertical spacing and a narrow reading measure.
- The stage's warm radial light is the main visual texture. Do not add gradient
  blobs or glass panels on top.
- Prices use `.numeric`; product names stay in body or display type, not a second
  decorative face.
- Buttons are square, ink-filled primary actions with a paper label; secondary
  actions are text links. Keep that hierarchy.
- Navigation is quiet. Do not add a mega-menu or a floating action button for a
  small catalogue.

## Do not

- Do not use the SaaS-card kit, a neon dark theme, a purple gradient hero or a
  generic stats row.
- Do not put an all-caps eyebrow above every section or number sections that are
  not a sequence.
- Do not hide price, availability or the primary action behind hover or a canvas.
- Do not use placeholder photography or a stock image that implies a product the
  store does not sell.
- Do not make every card animate on scroll.

## Deliverable

A short design note covering: the idea, page structure, type and spacing roles,
the product moment, state inventory, mobile order, motion decision and the
accessibility checks. Then implement it in the existing component style.

## Verification

- The page has one clear focal point and one primary action.
- The layout holds at 320 px without horizontal scroll.
- Text and controls are readable and focus is visible.
- Loading, empty, error and out-of-stock states are present.
- Reduced motion and WebGL fallback keep the page complete.
- The result reads as Vesper, not as a template with lamps placed inside it.
- `pnpm typecheck` and `pnpm build` pass.

## Read next

`.agents/rules/ui-ux.md`, `.agents/rules/performance.md`,
`app/globals.css`, `app/page.tsx`, `app/_components/product-stage.tsx`.
