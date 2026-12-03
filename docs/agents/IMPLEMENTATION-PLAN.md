# Agent skills and rules implementation plan

Status: implemented. The rules in `.agents/rules`, the skills in `.agents/skills`
and `AGENTS.md` now follow this plan. Keep this document as the design record and
update it when the instruction set changes.

## 1. Starting point

The project currently has:

- `.agents/rules/` with nine empty files;
- `.agents/skills/` with six skill folders, each containing an empty `SKILL.md`;
- an empty root `AGENTS.md`;
- no `.agent` folder (singular). `.agents` is the only agent-config folder and
  stays canonical.

The application is a Next.js 16 App Router project with React 19, strict
TypeScript, Tailwind CSS 4, React Three Fiber, GSAP, Zustand, Prisma/PostgreSQL
and Vitest. The storefront still reads `app/_lib/catalog.ts`; the API under
`app/api` and `server/` is implemented but not wired into the pages. `/shop`,
`/product/[slug]` and `/cart` are linked but do not exist yet. These facts matter
because the rules must describe the project as it is, not the intended end state.

## 2. Goal and success criteria

Turn the empty scaffolding into a small, project-specific instruction system
that an agent can use without reading the entire repository.

Done means:

1. `AGENTS.md` is a useful entry point, not a duplicate of every rule.
2. Every rule states non-negotiable project invariants and points to the files
   where they are enforced.
3. Every skill describes a repeatable workflow, its preconditions, its outputs
   and how to verify them.
4. No file contains placeholders, generic framework advice, invented APIs or
   claims about features that do not exist.
5. All referenced paths and commands exist, except paths explicitly marked as
   the planned target structure from `docs/frontend/3D-STOREFRONT-PLAN.md`.
6. Six dry-run scenarios route to the intended rule and skill without
   contradictions.
7. No runtime code, dependency, schema or application behaviour changes.

Non-goals: rewriting `docs/backend/ARCHITECTURE.md`, duplicating the API
reference, adding a documentation framework, creating `.agent`, or adding
`.claude`/`.codex` copies.

## 3. Design principles

### 3.1 Rules versus skills

- **Rules** are always-on constraints. They stay short, use imperative language,
  and answer "may I do this?" and "what must remain true?".
- **Skills** are on-demand procedures. They answer "how do I do this task here,
  in what order, and how do I know it is finished?".
- A fact belongs in one place. Other files link to it rather than repeating it.

### 3.2 Project facts over tutorials

Every rule and skill must name real project paths, commands, types or contracts.
Do not explain what React, GSAP or Prisma are. Prefer statements such as
"cart lines are keyed by `variantId`" over generic advice such as "use stable
keys". If a file does not exist yet (for example `app/_3d/`), label it as the
planned structure and cite the plan that defines it.

### 3.3 Current state is part of the instruction

The rules must explicitly distinguish:

- implemented API and database;
- storefront still using hard-coded `catalog.ts`;
- missing shop, product and cart pages;
- no payment provider, so orders remain `PENDING`;
- no Playwright, so WebGL and end-to-end behaviour are checked manually;
- database unseeded until the phase 1 work in the 3D plan is done.

This prevents an agent from writing UI against endpoints or pages it assumes
exist.

### 3.4 Precedence

For authored project guidance, use this order:

1. the user's explicit request for the current task;
2. `AGENTS.md`;
3. the relevant rule;
4. the relevant skill.

A skill may add stricter requirements but must not silently weaken a rule. If
two files conflict, stop and resolve the conflict in the files rather than
choosing one at random. Project sources of truth remain:

- data model: `prisma/schema.prisma` and `db/schema.sql`;
- API contract: route schemas, services and `server/openapi/document.ts`;
- API prose: `docs/backend/API.md`;
- backend design rationale: `docs/backend/ARCHITECTURE.md`;
- 3D direction and sequencing: `docs/frontend/3D-STOREFRONT-PLAN.md`;
- visual language: `app/globals.css` and existing components;
- scripts and dependency versions: `package.json`;
- CI expectations: `.github/workflows/ci.yml`.

### 3.5 Size budgets

Keep the configuration readable in one sitting:

| File type | Target | Hard ceiling |
| --- | --- | --- |
| `AGENTS.md` | 70–90 lines | 110 lines |
| each rule | 35–60 lines | 75 lines |
| each skill | 90–140 lines | 170 lines |
| total | 900–1,500 lines | 1,800 lines |

If a file needs more detail, put the detail in an existing `docs/` document and
link to it.

## 4. Format contracts

### 4.1 `AGENTS.md`

Required sections, in this order:

1. one-paragraph project description and current state;
2. "Read first" list with links to the README, backend architecture, API
   reference and 3D plan;
3. commands table copied from `package.json`, limited to `dev`, `build`, `lint`,
   `typecheck`, `test`, `db:prepare`;
4. rule and skill routing table: task signal → files to read;
5. non-negotiables that apply to every task;
6. definition of done and known verification limits.

Do not paste rule bodies into this file.

### 4.2 Rules

Use the same skeleton for all nine files:

```markdown
# <Topic>

Applies to: <paths or task types>.

## Non-negotiables
- ...

## Do
- ...

## Do not
- ...

## Verify
- ...

## Read next
- ...
```

Rules contain no YAML frontmatter. Use file paths, not line numbers, because line
numbers drift. Each rule ends with the smallest verification that catches its
most likely violation.

### 4.3 Skills

Every `SKILL.md` starts with YAML frontmatter:

```markdown
---
name: threejs-r3f
description: Build, change or review React Three Fiber scenes in this project. Use when adding a product model, stage, material, camera, lighting rig, or fixing a WebGL performance or fallback problem.
---
```

Requirements:

- `name` exactly matches the containing folder and is lowercase kebab-case;
- `description` states both capability and trigger, in third person, under 500
  characters;
- the body uses these sections:
  - **When to use** and **When not to use**;
  - **Preflight** (files to read, decisions to settle);
  - **Workflow** (numbered, with concrete output paths);
  - **Project patterns** (only the patterns this repository needs);
  - **Budgets and guardrails**;
  - **Verification**;
  - **Common failures**.

Do not add a second copy of a rule. Link to the rule and apply it.

### 4.4 Link conventions

- From `AGENTS.md`: repository-relative links such as `docs/backend/API.md`.
- From `.agents/rules/*.md`: `../../docs/...` and `../skills/...`.
- From `.agents/skills/*/SKILL.md`: `../../../docs/...`,
  `../../rules/...` and `../../../app/...`.
- Verify every link after writing. A broken link is a failed implementation.

## 5. File-by-file specification

### 5.1 `AGENTS.md`

Content to write:

- Project: Vesper, a lighting studio storefront and commerce API.
- Current state: storefront uses `app/_lib/catalog.ts`; API done but unwired;
  missing pages; no payment provider; no seed.
- Read-first order and the four source-of-truth documents.
- Commands and what each proves:
  - `pnpm lint` — lint rules;
  - `pnpm typecheck` — generated route types plus strict TypeScript;
  - `pnpm test` — Vitest; checkout integration only when `DATABASE_URL` is set;
  - `pnpm build` — production build, including Docker/server assumptions;
  - `pnpm db:prepare` — schema and SQL-only constraints.
- Routing table:
  - route handler or service change → `architecture`, `typescript`, `testing`;
  - React page or component → `react-nextjs`, `ui-ux`, `performance`;
  - cart, checkout, order, coupon → `ecommerce`, `ecommerce-engineering`;
  - canvas, model, material → `3d-development`, `threejs-r3f`;
  - GLB or texture intake → `3d-asset-pipeline`;
  - scroll or entrance motion → `animation`, `gsap-animation`;
  - slow page or frame rate → `performance`, `performance-optimization`;
  - new visual surface → `ui-ux`, `immersive-ui-design`.
- Global non-negotiables: money in integer cents; variants are the sellable unit;
  no Prisma outside server modules; no payment success claim; reduced motion and
  WebGL fallback; no new dependency without a stated reason; preserve the
  existing paper/ink/accent design language.
- Verification limits: no Playwright; WebGL and mobile behaviour need manual
  preview checks; CI is authoritative when local execution is unavailable.

### 5.2 Rules

Each row is the required emphasis. The listed project sources must be read before
writing the file.

| File | Must establish | Primary sources |
| --- | --- | --- |
| `architecture.md` | Server/client and module boundaries. Route handlers stay thin. Business logic lives in `server/modules/*`; Prisma only in server code. Server Components call services directly instead of fetching the app's own API. Client code calls `/api/*` with `credentials: "same-origin"`. No repository layer. Update OpenAPI and API docs when a contract changes. | `server/http/handler.ts`, `server/modules/*`, `app/api/*`, `docs/backend/ARCHITECTURE.md` |
| `typescript.md` | Strict mode. No `any`; use `unknown` plus narrowing at boundaries. Zod validates external input. Use Prisma-generated types and explicit DTO shapes. Type-only imports where possible. Exhaustive handling for order, payment and shipment states. `pnpm typecheck` is mandatory. | `tsconfig.json`, `server/modules/*/schemas.ts`, `server/modules/catalog/serializers.ts` |
| `react-nextjs.md` | Server Components by default; `"use client"` only at interactive leaves. Do not import server code into client components. Handle `cacheComponents`, Suspense, async `params`/`searchParams`, and dynamic import for canvas code. Use the generated `PageProps`/`LayoutProps` conventions already present. Keep Zustand as a client mirror, not a second source of truth once the API cart is wired. | `app/layout.tsx`, `app/page.tsx`, `next.config.ts`, `docs/frontend/3D-STOREFRONT-PLAN.md` §4 |
| `testing.md` | Vitest test layout under `tests/`. Unit tests for pricing, schemas and HTTP helpers; integration tests only with `DATABASE_URL`. Test behaviour and invariants, not implementation details. New API work needs schema and service/route coverage. No Playwright; manual checks for WebGL, reduced motion and mobile layout. CI order is lint → typecheck → test → build. | `vitest.config.ts`, `tests/*`, `.github/workflows/ci.yml` |
| `ecommerce.md` | Money is integer cents. Variant is the sellable unit; carts and orders use `variantId`, not slug. Quantity is 1–9. Stock changes go through guarded updates and inventory movements. Checkout is transactional. Order state transitions are explicit; cancellation restocks once. Prices come from the server, never the client. Guests use the `vs_guest` cookie. Ownership is applied in the query. No payment provider exists; never fake `PAID`. | `prisma/schema.prisma`, `server/modules/orders`, `server/modules/cart`, `server/pricing.ts`, `docs/backend/ARCHITECTURE.md` §7 |
| `performance.md` | Measure before changing. Frontend budgets: one canvas on home, at most one on product, no canvas below the fold, 3D chunk only where needed, frame time under 16 ms on a phone, `dpr` capped, `frameloop="demand"` for static cards. Backend: explicit `select`, no N+1, paged reads, public catalogue caching, personal responses `no-store`. Do not add a dependency or analytics just to measure. | `docs/frontend/3D-STOREFRONT-PLAN.md` §6–7, `docs/backend/ARCHITECTURE.md` §8, `app/_components/product-stage.tsx` |
| `3d-development.md` | Procedural models first, GLB only by explicit decision. Target structure under `app/_3d/`; registry keyed by slug with category defaults. One stage owns lights and contact shadow. Fallback ladder: error boundary → glyph; reduced motion → static; save-data/2G → glyph; otherwise canvas. Dynamic import with `ssr: false`. No `Environment` HDRI. Dispose geometries/materials. Never mount a canvas below the fold. | `app/_components/lamp-scene.jsx`, `app/_components/product-stage.tsx`, `app/_components/lamp-glyph.tsx`, 3D plan §4–7 |
| `animation.md` | Two layers: `useFrame` for continuous motion, GSAP for finite timelines and scroll-linked sequences. Never drive per-frame rotation through GSAP. Use a GSAP context and revert it on cleanup. Animate transform and opacity, not layout. Honour `prefers-reduced-motion` in both CSS and JavaScript. No scroll-jacking. Declare trigger ownership so GSAP and R3F do not fight over the same transform. | `app/globals.css` reduced-motion block, `app/_components/lamp-scene.jsx`, 3D plan §6 |
| `ui-ux.md` | Preserve the editorial gallery direction: warm paper, ink, green accent, Fraunces display, Archivo body, thin rules, generous spacing, radial stage light. Use theme tokens from `globals.css`; no arbitrary hex values. Mobile-first layout, 44 px touch targets, visible focus, semantic headings, labelled controls. Every async surface needs loading, empty, error and out-of-stock states. Copy must be honest about missing payment and unavailable features. Avoid generic SaaS cards, neon gradients and decorative motion that obscures content. | `app/globals.css`, `app/page.tsx`, `app/_components/cart-view.tsx`, `app/_components/site-header.tsx` |

### 5.3 Skills

| Skill | Workflow to encode | Required outputs | Verification |
| --- | --- | --- | --- |
| `threejs-r3f` | Decide procedural versus GLB; read the 3D plan and registry; build the model from shared kit primitives; register it; mount it through the stage; wire fallback and reduced motion; measure. | Model module, registry entry, stage integration, fallback path, performance note. | Typecheck; preview on phone; WebGL-disabled and reduced-motion paths; no canvas below fold; frame budget. |
| `3d-asset-pipeline` | Use only when a GLB or texture set is genuinely chosen. Intake and licence check; coordinate/origin/scale cleanup; mesh and texture optimization; validation; place under `public/models/<slug>/`; add manifest entry; loader and glyph fallback; review budget. | Optimized asset, provenance note, manifest entry, loader path, size budget result. | Vertex/triangle count, compressed size, texture dimensions, mobile load, fallback when load fails. |
| `gsap-animation` | Choose the trigger; keep it in a client leaf; create a scoped timeline or ScrollTrigger; match motion media; clean up; coordinate with `useFrame`; test reduced motion and route changes. | Motion module or component, cleanup, trigger map, reduced-motion branch. | No orphan ScrollTriggers after navigation; no layout shift; reduced motion renders static; no GSAP per-frame rotation. |
| `immersive-ui-design` | Translate the brief into one clear visual idea; define hierarchy, grid, type scale, colour roles, imagery and one motion moment; design mobile first; cover states; check accessibility; review against the existing store. | Page/section spec, responsive rules, state inventory, accessibility notes. | Contrast, focus order, touch targets, 320 px width, loading/empty/error states, no template defaults. |
| `performance-optimization` | Establish a baseline; identify the dominant cost; change one variable; re-measure; keep or revert; add a regression guard. Cover bundle, render, WebGL, network, API and database. | Baseline, diagnosis, change, before/after evidence, remaining risk. | `pnpm build`, production preview, frame/CPU observation, API timing, query count; no unmeasured optimization. |
| `ecommerce-engineering` | Trace catalogue → product → variant → cart → checkout → order; confirm contract and ownership; implement server logic first; wire UI states; test concurrency and failure paths. | Endpoint/service changes, UI states, tests, docs/OpenAPI updates. | Variant identity, server-side price, stock rollback, double-submit, guest cart, order state, no payment claim. |

## 6. Ownership matrix

Use this to prevent the same instruction appearing in three files.

| Fact | Owner | Referenced by |
| --- | --- | --- |
| Commands and verification order | `AGENTS.md` | all rules |
| Server/client and service boundaries | `architecture.md` | `react-nextjs.md`, `ecommerce-engineering` |
| Strict TypeScript and Zod boundaries | `typescript.md` | `architecture.md`, `testing.md` |
| Money, variants, stock, order transitions | `ecommerce.md` | `ecommerce-engineering`, `ui-ux.md` |
| Canvas lifecycle and fallback ladder | `3d-development.md` | `threejs-r3f`, `3d-asset-pipeline`, `performance.md` |
| GSAP versus `useFrame` | `animation.md` | `gsap-animation` |
| Visual language and accessible states | `ui-ux.md` | `immersive-ui-design` |
| Measured performance budgets | `performance.md` | `performance-optimization`, `threejs-r3f` |
| Test layout and CI expectations | `testing.md` | `AGENTS.md` |
| Asset intake and optimization | `3d-asset-pipeline` | `threejs-r3f` |
| End-to-end commerce workflow | `ecommerce-engineering` | `AGENTS.md` |

Rules may restate a constraint only when it changes a decision in that domain;
otherwise link.

## 7. Implementation order

### Phase 0 — Baseline

1. Confirm `.agents` remains the only config folder; do not create `.agent`.
2. Re-read `package.json`, `next.config.ts`, `tsconfig.json`,
   `docs/backend/ARCHITECTURE.md`, `docs/backend/API.md` and
   `docs/frontend/3D-STOREFRONT-PLAN.md`.
3. Record the exact command list and current-state limitations that will appear
   in `AGENTS.md`.
4. Do not edit application files.

Done when the source facts and the target-file list are fixed.

### Phase 1 — `AGENTS.md`

Write the entry point first. Use it to settle the routing table and the global
non-negotiables that the rules will elaborate. Keep it under 90 lines.

Done when every target rule and skill appears exactly once in the routing table
and every link resolves.

### Phase 2 — Foundation rules

Write in this order:

1. `architecture.md`;
2. `typescript.md`;
3. `react-nextjs.md`;
4. `testing.md`.

These four define the boundaries the remaining rules assume. After each file,
cross-check its claims against the actual imports and service structure.

Done when a route-handler change can be made using only these four rules plus
`AGENTS.md`.

### Phase 3 — Domain rules

Write in this order:

1. `ecommerce.md`;
2. `3d-development.md`;
3. `animation.md`;
4. `performance.md`;
5. `ui-ux.md`.

Start with commerce because it has the strictest invariants. Write
`3d-development.md` before `animation.md` so the split between `useFrame` and
GSAP has a concrete scene to refer to. Write `performance.md` after both so its
budgets are not duplicated. Write `ui-ux.md` last so it can reference the motion
and 3D constraints instead of restating them.

Done when each rule's "Verify" section names a check that would fail on the most
likely violation.

### Phase 4 — Skills

Write in this order:

1. `threejs-r3f`;
2. `gsap-animation`;
3. `performance-optimization`;
4. `3d-asset-pipeline`;
5. `immersive-ui-design`;
6. `ecommerce-engineering`.

`threejs-r3f` and `gsap-animation` are the narrowest and most concrete; writing
them first exposes missing details in the rules. `performance-optimization` then
uses both. `3d-asset-pipeline` is conditional and should be explicit that the
current default is procedural. `immersive-ui-design` and
`ecommerce-engineering` are broader and should link to the narrower skills
rather than absorb them.

Done when every skill has a frontmatter trigger, a numbered workflow, at least
one project-specific failure mode, and a verification step.

### Phase 5 — Reconcile and trim

1. Search all 16 files for duplicated sentences and contradictory rules.
2. Replace repeated detail with links.
3. Verify relative link depth.
4. Remove any instruction that describes a library rather than this repository.
5. Check line budgets; cut examples before cutting invariants.
6. Re-read `AGENTS.md` after all other files exist and correct its routing table.

Done when no fact has two owners and no skill contradicts a rule.

## 8. Validation

### 8.1 Structural checks

- All 16 target files are non-empty.
- Each skill's `name` matches its folder.
- Each skill has `name` and `description` frontmatter.
- No `TODO`, `TBD`, `FIXME`, placeholder angle brackets or lorem ipsum remains.
- Every relative link resolves to an existing file.
- Every referenced `pnpm` script exists in `package.json`.
- Every file path mentioned as current exists; planned paths are labelled
  "target" or "planned".
- No secrets, tokens or real environment values are included.
- No `.agent`, `.claude` or `.codex` duplicate is created.

### 8.2 Scenario dry runs

After implementation, test the instruction set against these prompts:

1. **"Add the Dusk Pendant to the 3D stage."** Must load `threejs-r3f`, read
   `3d-development` and the registry, default to a procedural model, and include
   the glyph fallback.
2. **"Make the home hero lift and turn as the page scrolls."** Must load
   `gsap-animation`, use scoped GSAP with cleanup, keep per-frame damping in
   `useFrame`, and honour reduced motion.
3. **"Wire the cart to the API."** Must load `ecommerce-engineering`, read
   `ecommerce` and `architecture`, switch identity from slug to `variantId`, keep
   server-side pricing, and preserve the honest "no payment provider" state.
4. **"Add an admin endpoint for product status."** Must follow
   `architecture`, `typescript` and `testing`, update the OpenAPI document and
   `docs/backend/API.md`, and add schema/service coverage.
5. **"The product page is slow on a phone."** Must load
   `performance-optimization`, establish a baseline before changing code, and
   respect the one-canvas and below-the-fold rules.
6. **"Design the product detail page."** Must load `immersive-ui-design` and
   `ui-ux`, preserve the Vesper visual language, and include loading, empty,
   error and out-of-stock states.

For each run, record which files were used, which were missing, and whether any
instruction was ambiguous. Fix the files, not the prompt.

### 8.3 Verification limits

These are documentation changes. There is no Markdown build step, and the app's
existing `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` do not
validate Markdown. Do not claim they did. Verification is:

- content and link review with the file tools;
- command and path checks against the repository;
- the six scenario dry runs;
- a fresh-session discovery check for skills by name, if the harness only lists
  non-empty skills.

Do not change application code just to make a documentation check pass.

## 9. Acceptance checklist

- [ ] `AGENTS.md` is a working index and contains no rule body.
- [ ] Nine rules follow the shared skeleton and stay within budget.
- [ ] Six skills have valid frontmatter and a repeatable workflow.
- [ ] Every rule names its project sources and its verification.
- [ ] Every skill names when not to use it and its common failure mode.
- [ ] Current state and planned state are clearly separated.
- [ ] The six dry runs route correctly with no contradictions.
- [ ] All links and commands resolve.
- [ ] No app code, dependency, schema or environment file changed.
- [ ] No duplicate `.agent`/`.claude`/`.codex` configuration was introduced.

## 10. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Nine always-on rules bloat context | Hard line budgets; move detail to skills and `docs/`; link instead of copy. |
| Generic advice makes the files useless | Require project paths, actual API names, real constraints and a project-specific failure mode per file. |
| Rules drift from the code | Point to source files rather than restating schemas; refresh after dependency, schema or page work. |
| Rules and skills conflict | Precedence section; ownership matrix; Phase 5 reconciliation. |
| Planned `app/_3d/` paths are mistaken for existing files | Label current versus target state; cite the 3D plan for future structure. |
| `.agent` and `.agents` diverge | Keep `.agents` canonical; explicitly forbid a duplicate. |
| Skill discovery does not pick up the files | Validate frontmatter contract and test in a fresh session; do not add code-level registration. |
| Documentation work accidentally changes behaviour | Phase 0 and acceptance checklist prohibit application edits. |

## 11. Deliberate exclusions and follow-ups

Not part of this implementation:

- rewriting the backend or frontend planning documents;
- copying the full API reference or Prisma schema into rules;
- adding a Markdown linter, documentation generator or new dependency;
- adding a CI job for documentation;
- creating examples that reference unimplemented pages as if they exist;
- adding payment, seeding, or storefront wiring while writing the instructions.

Possible follow-ups after the instruction set is in use:

1. Add a dependency-free `scripts/check-agent-docs.mjs` if empty or broken files
   recur.
2. Add a short "change log" section to `AGENTS.md` only if the rules start to
   drift between dependency upgrades.
3. Split any rule that exceeds its hard ceiling into a rule plus a linked
   reference document instead of growing it in place.
