export const prismaSchemaPrompt = `You are working in a Next.js 16 project (App Router, TypeScript, pnpm, Tailwind 4) named \`interactive-store\`, a 3D interactive web store. Your task is ONLY to add Prisma and design the initial database schema. Do not build pages, components or API routes in this task.

## 1. Setup

1. Install: \`pnpm add -D prisma\` and \`pnpm add @prisma/client\`. Report the exact versions installed.
2. Run \`pnpm prisma init --datasource-provider postgresql\`. Keep the schema at \`prisma/schema.prisma\`.
3. In \`.env\`, set \`DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DBNAME?sslmode=require"\` as a placeholder and add a comment saying where the real value comes from.
4. Confirm \`.env\` is listed in \`.gitignore\`. Create \`.env.example\` with the same key and an empty value. Never commit a real connection string.

## 2. Schema

Write the schema in \`prisma/schema.prisma\`. It is for a physical + digital store, so include the models needed for a first working storefront:

- \`User\` — customers and admins; a \`Role\` enum (\`CUSTOMER\`, \`ADMIN\`).
- \`Address\` — belongs to a user; used for shipping and billing.
- \`Category\` — self-referencing \`parentId\` so categories can nest.
- \`Product\` — the sellable concept: name, slug, description, \`priceCents\`, \`currency\`, \`status\` (\`DRAFT\`, \`ACTIVE\`, \`ARCHIVED\`), \`stock\`.
- \`ProductImage\` — ordered gallery images for a product.
- \`ProductCategory\` — explicit many-to-many join between \`Product\` and \`Category\`.
- \`Product3DAsset\` — an optional GLB/GLTF asset for the 3D viewer: \`url\`, \`format\`, file size in bytes. One-to-one with \`Product\`.
- \`Cart\` and \`CartItem\` — a cart per user, line items with quantity.
- \`Order\` and \`OrderItem\` — an \`OrderStatus\` enum (\`PENDING\`, \`PAID\`, \`SHIPPED\`, \`DELIVERED\`, \`CANCELLED\`, \`REFUNDED\`), plus a snapshot of price and product name on each line item so past orders stay correct after a product is edited.

## 3. Rules the schema must follow

- Every model: \`id String @id @default(cuid())\`, \`createdAt DateTime @default(now())\`, \`updatedAt DateTime @updatedAt\`.
- Money is always an integer in the smallest unit (\`priceCents\`, \`totalCents\`, \`subtotalCents\`). Never \`Float\`/\`Decimal\` for money in this schema.
- \`slug\` is \`@unique\` on \`Product\` and \`Category\`.
- Use \`@map\` / \`@@map\` to give snake_case table and column names in the database while keeping camelCase in TypeScript.
- Add \`@@index\` on every foreign key and on any field used for filtering or sorting (\`Order.status\`, \`Product.status\`, \`Product.slug\` is already unique).
- State the \`onDelete\` behaviour explicitly on every relation and pick it deliberately (e.g. cart items cascade with the cart; deleting a category must not delete its products; order items must never be deletable out from under an order).
- Use enums, not free-text strings, for anything with a fixed set of values.
- Add a short comment above any field whose purpose is not obvious.

## 4. Client and seed

1. Add the singleton Prisma client in \`lib/db.ts\`, using the standard \`globalThis\` guard so Next.js hot reload does not exhaust connections. Match the import alias used in \`tsconfig.json\`.
2. Configure \`"seed"\` under a \`"prisma"\` block in \`package.json\` to run \`tsx prisma/seed.ts\`, and add \`tsx\` as a dev dependency.
3. Write \`prisma/seed.ts\` that is idempotent (safe to run twice): 3 categories, 6 products with images, one admin user and one customer.
4. Run \`pnpm prisma migrate dev --name init\` and \`pnpm prisma db seed\`.

## 5. Flag, do not invent

- If something is unclear — auth library, whether carts are guest or user-only, tax and shipping modelling, multi-currency — do not guess silently. Keep the schema minimal, and list each open question with your recommended default at the end of your report.
- No auth tables (\`Account\`, \`Session\`, \`VerificationToken\`) in this task unless the project already has an auth library installed.
- Do not run \`prisma db push\`; the migration history must be real.

## 6. Report

When finished, report:
- The models and relations you created, with a one-line reason for each relation's \`onDelete\`.
- The exact commands you ran and whether each succeeded.
- Anything you could not run (e.g. no database reachable from this machine) and the exact command the developer must run themselves.
- The open questions from step 5, with your recommended default for each.
`;
