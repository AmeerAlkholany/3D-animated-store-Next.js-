import { spawnSync } from "node:child_process";

/**
 * Brings the database up to date when the container starts.
 *
 * 1. `prisma db push` applies prisma/schema.prisma. It is additive and idempotent:
 *    it will not drop or rewrite a column without --accept-data-loss, which is
 *    never passed here.
 * 2. The rules Prisma cannot express — the partial unique indexes and the CHECK
 *    constraints documented in db/schema.sql — are added if they are missing.
 *
 * Neither step failing stops the server: the storefront's static pages keep
 * working, and GET /api/health reports why the API is degraded.
 */

const INDEXES = [
  `CREATE UNIQUE INDEX IF NOT EXISTS addresses_default_shipping_idx ON addresses ("userId") WHERE "isDefaultShipping"`,
  `CREATE UNIQUE INDEX IF NOT EXISTS addresses_default_billing_idx ON addresses ("userId") WHERE "isDefaultBilling"`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email))`,
];

const CHECKS = [
  ["users_email_not_blank", "users", "length(trim(email)) > 0"],
  ["products_base_price_non_negative", "products", "basePriceCents >= 0"],
  ["product_variants_price_non_negative", "product_variants", "priceCents >= 0"],
  ["product_variants_stock_non_negative", "product_variants", "stockQuantity >= 0"],
  ["reviews_rating_range", "reviews", "rating BETWEEN 1 AND 5"],
];

function log(event, fields = {}) {
  console.log(JSON.stringify({ ...fields, event, time: new Date().toISOString() }));
}

async function attempt(label, run) {
  try {
    await run();
  } catch (error) {
    // Existing rows can legitimately violate a stricter CHECK; report and carry on.
    log("db.statement_failed", { level: "warn", statement: label, message: String(error) });
  }
}

async function main() {
  if (!process.env.DATABASE_URL) {
    log("db.skipped", { reason: "DATABASE_URL is not set" });
    return;
  }

  const push = spawnSync("./node_modules/.bin/prisma", ["db", "push", "--skip-generate"], {
    stdio: "inherit",
    env: process.env,
  });

  if (push.status !== 0) {
    log("db.push_failed", { status: push.status ?? "not started" });
    return;
  }

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();

  try {
    for (const statement of INDEXES) {
      await attempt(statement, () => prisma.$executeRawUnsafe(statement));
    }

    for (const [name, table, expression] of CHECKS) {
      const existing = await prisma.$queryRawUnsafe(
        "SELECT 1 FROM pg_constraint WHERE conname = $1",
        name,
      );
      if (Array.isArray(existing) && existing.length > 0) continue;

      await attempt(name, () =>
        prisma.$executeRawUnsafe(`ALTER TABLE "${table}" ADD CONSTRAINT "${name}" CHECK (${expression})`),
      );
    }

    log("db.ready");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  log("db.prepare_failed", { level: "error", message: String(error) });
});
