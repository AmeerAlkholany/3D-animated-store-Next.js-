import { PrismaClient } from "@prisma/client";

/**
 * The catalogue, as data.
 *
 * The database is the catalogue: `app/_lib/catalog.ts` is the same eight pieces
 * in the shape the pre-API storefront could read, and it goes away once the
 * pages read from the service. This file is the one that survives, so keep the
 * two in step until then.
 *
 * Every write is an upsert keyed by a stable natural key — categories by slug,
 * products by slug, variants by sku, attributes by (variant, name) — so running
 * it twice changes nothing and running it after an edit applies the edit.
 *
 * Usage: `pnpm db:seed`. `scripts/prepare-db.mjs` also runs it on boot, but only
 * when the `products` table is empty.
 */

const log = (event, fields = {}) =>
  console.log(JSON.stringify({ ...fields, event, time: new Date().toISOString() }));

/** Newest first is the default catalogue order, so the list is dated backwards. */
const PUBLISHED_FROM = Date.UTC(2026, 0, 9, 10, 0, 0);

const CATEGORIES = [
  { slug: "desk", name: "Desk", sortOrder: 0 },
  { slug: "floor", name: "Floor", sortOrder: 1 },
  { slug: "pendant", name: "Pendant", sortOrder: 2 },
  { slug: "wall", name: "Wall", sortOrder: 3 },
  { slug: "portable", name: "Portable", sortOrder: 4 },
];

/**
 * One entry per piece. `basePriceCents` is the cheapest variant's price, which
 * is what the catalogue lists and sorts by; each variant carries the finish it
 * is made in, because that is the only thing a shopper chooses today.
 */
const PRODUCTS = [
  {
    slug: "arc-desk-lamp",
    title: "Arc Desk Lamp",
    category: "desk",
    basePriceCents: 17900,
    summary:
      "A single bent arm over a weighted base, so the head travels where the work is.",
    detail:
      "The arm pivots through 140° and holds its position without a knob. Cable runs inside the arm; the switch sits on the base where a hand falls.",
    variants: [
      { sku: "VES-ARC-COPPER", priceCents: 18900, stockQuantity: 6, finish: "Brushed copper, black steel" },
      { sku: "VES-ARC-BLACK", priceCents: 17900, stockQuantity: 4, finish: "Blackened steel" },
    ],
  },
  {
    slug: "dusk-pendant",
    title: "Dusk Pendant",
    category: "pendant",
    basePriceCents: 22600,
    summary:
      "Brass outside, opal inside. Switched on, it lights downward without showing its source.",
    detail:
      "Hung at 70 cm above a table it draws a soft circle 90 cm wide. The cord shortens on site without tools.",
    variants: [
      { sku: "VES-DUSK-BRASS", priceCents: 24000, stockQuantity: 8, finish: "Brushed brass, opal glass" },
      { sku: "VES-DUSK-BLACK", priceCents: 22600, stockQuantity: 5, finish: "Blackened brass, opal glass" },
    ],
  },
  {
    slug: "ember-floor-lamp",
    title: "Ember Floor Lamp",
    category: "floor",
    basePriceCents: 39600,
    summary:
      "A tall column that throws light at the ceiling, so the room is lit without a glare.",
    detail:
      "The shade sits deep enough to hide the bulb from a sofa. A dimmer in the cord takes it down for evenings.",
    variants: [
      { sku: "VES-EMBER-BRASS", priceCents: 42000, stockQuantity: 4, finish: "Brushed brass, terracotta enamel" },
      { sku: "VES-EMBER-BLACK", priceCents: 39600, stockQuantity: 3, finish: "Blackened steel, terracotta enamel" },
    ],
  },
  {
    slug: "halo-table-lamp",
    title: "Halo Table Lamp",
    category: "desk",
    basePriceCents: 16500,
    summary:
      "A thrown stoneware body under a linen shade. Every one closes slightly differently.",
    detail:
      "Made in a small pottery near Caldas da Rainha. The linen is unbleached and will soften over a few years of use.",
    variants: [
      { sku: "VES-HALO-STONE", priceCents: 16500, stockQuantity: 12, finish: "Stoneware, linen cord" },
      { sku: "VES-HALO-CLAY", priceCents: 17200, stockQuantity: 7, finish: "Terracotta stoneware, linen cord" },
    ],
  },
  {
    slug: "line-sconce",
    title: "Line Sconce",
    category: "wall",
    basePriceCents: 21000,
    summary:
      "A 46 cm bar that washes a wall in one direction. Corridor, stairwell, above a bed.",
    detail:
      "Hardwired or plugged, your choice — both bring cables out at the same point. Tilts 20° either way before it leaves the wall.",
    variants: [
      { sku: "VES-LINE-SAGE", priceCents: 21000, stockQuantity: 10, finish: "Powder-coated aluminium, sage" },
      { sku: "VES-LINE-BLACK", priceCents: 21000, stockQuantity: 9, finish: "Powder-coated aluminium, black" },
    ],
  },
  {
    slug: "lantern-portable",
    title: "Lantern Portable",
    category: "portable",
    basePriceCents: 9800,
    summary:
      "Carries to the table, the balcony, the bath. Charges on a brass disc, not a cable.",
    detail:
      "Rated IP44, so a wet evening outside is fine. Three brightnesses, the dimmest of which is genuinely dim.",
    variants: [
      { sku: "VES-LANTERN-OAK", priceCents: 9800, stockQuantity: 18, finish: "Oak, opal glass" },
      { sku: "VES-LANTERN-BRASS", priceCents: 11200, stockQuantity: 6, finish: "Brushed brass, opal glass" },
    ],
  },
  {
    slug: "column-floor-lamp",
    title: "Column Floor Lamp",
    category: "floor",
    basePriceCents: 38000,
    summary:
      "The base is one piece of oak, turned on a lathe, with the grain left to do what it does.",
    detail:
      "Oiled rather than lacquered — it will darken with handling. The shade is the same unbleached linen as the Halo.",
    variants: [
      { sku: "VES-COLUMN-OAK", priceCents: 38000, stockQuantity: 5, finish: "Hand-turned oak, linen shade" },
    ],
  },
  {
    slug: "moon-pendant",
    title: "Moon Pendant",
    category: "pendant",
    basePriceCents: 31000,
    summary:
      "A glass sphere that shows no filament at all. Made in Murano, one at a time.",
    detail:
      "Each sphere carries small variations in the glass — no two are identical, and we do not try to make them so.",
    variants: [
      { sku: "VES-MOON-OPAL", priceCents: 31000, stockQuantity: 3, finish: "Hand-blown opal glass, brass canopy" },
      { sku: "VES-MOON-AMBER", priceCents: 33500, stockQuantity: 2, finish: "Hand-blown amber glass, brass canopy" },
    ],
  },
];

/** The one attribute a shopper picks today, so the API's variant list is useful. */
const FINISH_ATTRIBUTE = "Finish";

function publishedAt(index) {
  return new Date(PUBLISHED_FROM - index * 24 * 60 * 60 * 1000);
}

async function seedCatalog(prisma) {
  const categoryIds = new Map();

  for (const category of CATEGORIES) {
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, sortOrder: category.sortOrder },
      create: {
        slug: category.slug,
        name: category.name,
        sortOrder: category.sortOrder,
      },
      select: { id: true },
    });

    categoryIds.set(category.slug, row.id);
  }

  for (const [index, product] of PRODUCTS.entries()) {
    const categoryId = categoryIds.get(product.category);

    const row = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        title: product.title,
        description: `${product.summary}\n\n${product.detail}`,
        status: "ACTIVE",
        basePriceCents: product.basePriceCents,
        currency: "EUR",
        categoryId,
        publishedAt: publishedAt(index),
      },
      create: {
        slug: product.slug,
        title: product.title,
        description: `${product.summary}\n\n${product.detail}`,
        status: "ACTIVE",
        basePriceCents: product.basePriceCents,
        currency: "EUR",
        categoryId,
        publishedAt: publishedAt(index),
      },
      select: { id: true },
    });

    for (const variant of product.variants) {
      const saved = await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {
          productId: row.id,
          priceCents: variant.priceCents,
          stockQuantity: variant.stockQuantity,
          isActive: true,
        },
        create: {
          productId: row.id,
          sku: variant.sku,
          priceCents: variant.priceCents,
          stockQuantity: variant.stockQuantity,
          isActive: true,
        },
        select: { id: true },
      });

      await prisma.variantAttribute.upsert({
        where: {
          variantId_name: { variantId: saved.id, name: FINISH_ATTRIBUTE },
        },
        update: { value: variant.finish },
        create: {
          variantId: saved.id,
          name: FINISH_ATTRIBUTE,
          value: variant.finish,
        },
      });
    }
  }

  return {
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
  };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    log("seed.skipped", { reason: "DATABASE_URL is not set" });
    return;
  }

  const prisma = new PrismaClient();

  try {
    log("seed.ready", await seedCatalog(prisma));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  log("seed.failed", { level: "error", message: String(error) });
  process.exitCode = 1;
});
