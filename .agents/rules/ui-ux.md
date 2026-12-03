# UI and UX

Applies to pages, components, forms, navigation, empty states and copy.

## Non-negotiables

- Preserve the Vesper visual language: warm paper, ink text, a deep green accent,
  Fraunces display type, Archivo body type, hairline rules, generous spacing and
  a warm radial stage light.
- Use the theme tokens in `app/globals.css` (`paper`, `paper-deep`, `ink`,
  `ink-soft`, `accent`, `line`) and the `.display` class. Do not introduce
  arbitrary hex values or a second type system without a redesign brief.
- Mobile-first. Maintain a readable measure, 44 px touch targets, visible focus
  and a logical heading order.
- Every async surface has loading, empty, error and unavailable states. Every
  form control has a label and an accessible error message.
- Copy is honest. Checkout says it is not connected to a payment provider; a
  missing page is a 404, not a silent dead link.
- Motion supports the content and respects reduced motion. One orchestrated
  moment is better than a fade on every section.
- Do not use colour alone to communicate state; pair it with text or an icon.

## Do

- Reuse the existing widths and rhythm: `max-w-6xl`, `px-6`, `border-line`,
  `py-14`/`py-16`, and the two-column editorial grid where it fits.
- Use the `LampGlyph` and `ProductStage` as the product's visual language before
  adding photography or a new illustration style.
- Keep prices in the `.numeric` class and format them from cents at the edge.
- Use sentence case for headings and buttons; name an action by what it does.
- Give the page one clear primary action; secondary actions stay quiet.
- Test at 320 px, 390 px and a desktop width.

## Do not

- Do not turn the shop into a SaaS card grid, a neon dark theme or a generic
  gradient hero.
- Do not use an all-caps eyebrow above every section or decorative numbered
  labels that encode no real sequence.
- Do not add a second accent colour for decoration.
- Do not hide essential content behind hover, animation or a canvas.
- Do not use placeholder copy that claims a capability the system does not have.
- Do not add a modal, toast or drawer pattern when an inline state is enough.

## Verify

- Keyboard focus is visible and the tab order follows the visual order.
- Text and controls meet contrast expectations on paper and ink backgrounds.
- The layout holds at 320 px and does not produce horizontal scrolling.
- Loading, empty, error and out-of-stock states are all represented.
- Reduced motion and WebGL fallback still present the same information.
- A screenshot or preview review confirms the page reads as Vesper, not as a
  template.

## Read next

`app/globals.css`, `app/page.tsx`, `app/_components/cart-view.tsx`,
`app/_components/site-header.tsx`, `app/_components/lamp-glyph.tsx`.
