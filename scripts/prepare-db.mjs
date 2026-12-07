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
  `CREATE UNIQUE INDEX IF NOT EXISTS addresses_default_shipping_idx ON addresses (user_id) WHERE is_default_shipping`,
  `CREATE UNIQUE INDEX IF NOT EXISTS addresses_default_billing_idx ON addresses (user_id) WHERE is_default_billing`,
  `CREATE UNIQUE INDEX IF NOT EXISTS carts_open_user_idx ON carts (user_id) WHERE status = 'OPEN' AND user_id IS NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email))`,
];

const CHECKS = [
  ["users_email_not_blank", "users", "length(trim(email)) > 0"],
  ["products_base_price_non_negative", "products", "base_price_cents >= 0"],
  ["product_variants_price_non_negative", "product_variants", "price_cents >= 0"],
  ["product_variants_stock_non_negative", "product_variants", "stock_quantity >= 0"],
  ["cart_items_quantity_range", "cart_items", "quantity BETWEEN 1 AND 9"],
  ["coupons_value_positive", "coupons", "value > 0"],
  ["coupons_percent_within_10000", "coupons", "kind <> 'PERCENT' OR value <= 10000"],
  [
    "orders_totals_consistent",
    "orders",
    "total_cents = subtotal_cents - discount_cents + shipping_cents + tax_cents",
  ],
  ["order_items_line_total", "order_items", "line_total_cents = unit_price_cents * quantity"],
  ["order_items_quantity_positive", "order_items", "quantity > 0"],
  ["reviews_rating_range", "reviews", "rating BETWEEN 1 AND 5"],
  ["inventory_delta_non_zero", "inventory_movements", "delta <> 0"],
  ["categories_no_self_parent", "categories", "parent_id IS NULL OR parent_id <> id"],
];

function log(event, fields = {}) {
  console.log(JSON.stringify({ ...fields, event, time: new Date().toISOString() }));
}

/**
 * The database is the catalogue, so a database with nothing in it gets the eight
 * pieces from `prisma/seed.mjs`. Only when `products` is empty: a piece an
 * operator deliberately deleted must not come back on the next boot.
 */
async function seedIfEmpty(prisma) {
  let count;

  try {
    const rows = await prisma.$queryRawUnsafe("SELECT COUNT(*)::int AS count FROM products");
    count = Array.isArray(rows) && rows[0] ? rows[0].count : 0;
  } catch (error) {
    log("db.count_failed", { level: "warn", message: String(error) });
    return;
  }

  if (count > 0) {
    log("db.seed_skipped", { reason: "catalogue is not empty", count });
    return;
  }

  const seed = spawnSync(process.execPath, ["prisma/seed.mjs"], {
    stdio: "inherit",
    env: process.env,
  });

  if (seed.status !== 0) {
    log("db.seed_failed", { status: seed.status ?? "not started" });
  }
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

    await seedIfEmpty(prisma);

    log("db.ready");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  log("db.prepare_failed", { level: "error", message: String(error) });
});
