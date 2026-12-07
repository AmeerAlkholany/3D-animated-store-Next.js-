This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Database

The ecommerce schema lives in `prisma/schema.prisma` (PostgreSQL, money in integer cents).
Copy `.env.example` to `.env`, set `DATABASE_URL`, then:

```bash
pnpm db:migrate   # create/update tables and generate the client
pnpm db:seed      # the eight pieces, five categories and their variants
pnpm db:studio    # browse the data
```

The catalogue lives in the database. `prisma/seed.mjs` is the data; it is
idempotent (categories upsert by slug, products by slug, variants by sku), so it
can be re-run after an edit. `pnpm db:prepare` runs it on boot too, but only when
the `products` table is empty.

Import the shared client from `lib/prisma.ts` in server code only:

```ts
import { prisma } from "@/lib/prisma";
```


## Backend API

A REST API over the same schema lives in `app/api` (routes) and `server`
(modules, auth, HTTP). It is not wired into the storefront yet — the pages still
read `app/_lib/catalog.ts` — so nothing above changes behaviour.

- Architecture, schema analysis, auth strategy and roadmap: [docs/backend/ARCHITECTURE.md](docs/backend/ARCHITECTURE.md)
- Every endpoint, error code and example: [docs/backend/API.md](docs/backend/API.md)
- Browsable reference: `/api/docs` (OpenAPI 3.1 document at `/api/openapi`)
- Health check: `/api/health`

Additional environment variables beyond `DATABASE_URL` (see `.env.example`):
`AUTH_SECRET` (32+ characters, required for auth), `ADMIN_EMAILS` (who is an
admin), and the optional checkout pricing policy.

```bash
pnpm db:prepare   # apply the schema and the SQL-only constraints
pnpm test         # unit tests; the checkout test runs when DATABASE_URL is set
pnpm typecheck
```

Admins are the addresses listed in `ADMIN_EMAILS`; the schema has no role column,
and this deliberately did not add one. The one table this work adds is
`refresh_sessions`, needed for revocable, rotating refresh tokens — see
[docs/backend/ARCHITECTURE.md](docs/backend/ARCHITECTURE.md).

The API is a server app, so it ships with a `Dockerfile` (the storefront alone
does not need one): the container applies the schema on boot and serves
`next start` on `$PORT`.


## Storefront roadmap

The pages still read `app/_lib/catalog.ts` and `/shop`, `/product/[slug]` and
`/cart` do not exist yet. The order in which the storefront is wired to the API
and rebuilt around the 3D pieces is in
[docs/frontend/3D-STOREFRONT-PLAN.md](docs/frontend/3D-STOREFRONT-PLAN.md).

## Agent configuration

`AGENTS.md` is the entry point. The always-on rules live in `.agents/rules` and
the task workflows in `.agents/skills`. The plan and design record behind them is
[docs/agents/IMPLEMENTATION-PLAN.md](docs/agents/IMPLEMENTATION-PLAN.md) and is
served by the app at `/docs/agents`.
