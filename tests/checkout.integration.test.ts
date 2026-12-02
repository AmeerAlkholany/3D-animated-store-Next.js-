import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { checkout, updateOrderStatus } from "@/server/modules/orders/service";

/**
 * The checkout transaction is the one place where a bug costs money or stock, so
 * it gets a test against a real database. Skipped when DATABASE_URL is unset,
 * which keeps `pnpm test` green on a machine without Postgres.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

const TEST_EMAIL = "checkout-test@example.com";
const ADDRESS = {
  recipient: "Ana Silva",
  line1: "Rua das Flores 12",
  city: "Porto",
  postalCode: "4050-262",
  countryCode: "PT",
  label: null,
  line2: null,
  region: null,
};

describe.skipIf(!hasDatabase)("checkout transaction", () => {
  let productId = "";
  let variantId = "";
  let categoryId = "";
  const guestTokens: string[] = [];

  beforeAll(async () => {
    const suffix = randomUUID().slice(0, 8);

    const category = await prisma.category.create({
      data: { slug: `test-category-${suffix}`, name: "Test category" },
      select: { id: true },
    });
    categoryId = category.id;

    const product = await prisma.product.create({
      data: {
        slug: `test-product-${suffix}`,
        title: "Test sleeper",
        status: "ACTIVE",
        basePriceCents: 10_000,
        categoryId,
        variants: { create: [{ sku: `TEST-${suffix}`, priceCents: 10_000, stockQuantity: 3 }] },
      },
      select: { id: true, variants: { select: { id: true } } },
    });
    productId = product.id;
    variantId = product.variants[0].id;
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { email: TEST_EMAIL } });
    if (guestTokens.length > 0) {
      await prisma.cart.deleteMany({ where: { guestToken: { in: guestTokens } } });
    }
    if (productId) await prisma.product.delete({ where: { id: productId } }).catch(() => undefined);
    if (categoryId) await prisma.category.delete({ where: { id: categoryId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  async function cartWith(quantity: number): Promise<string> {
    const guestToken = randomUUID();
    guestTokens.push(guestToken);

    const cart = await prisma.cart.create({ data: { guestToken }, select: { id: true } });
    await prisma.cartItem.create({ data: { cartId: cart.id, variantId, quantity } });

    return guestToken;
  }

  async function stockOnHand(): Promise<number> {
    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stockQuantity: true },
    });
    return variant.stockQuantity;
  }

  let orderId = "";
  let cartToken = "";

  it("places the order, takes the stock and writes a sale movement", async () => {
    cartToken = await cartWith(2);

    const order = await checkout({
      principal: null,
      guestToken: cartToken,
      data: { email: TEST_EMAIL, shippingAddress: ADDRESS },
    });

    orderId = order.id;

    expect(order.items).toHaveLength(1);
    expect(order.subtotalCents).toBe(20_000);
    expect(order.totalCents).toBe(
      order.subtotalCents - order.discountCents + order.shippingCents + order.taxCents,
    );
    expect(order.status).toBe("PENDING");
    expect(await stockOnHand()).toBe(1);

    const movements = await prisma.inventoryMovement.count({
      where: { orderId: order.id, reason: "SALE" },
    });
    expect(movements).toBe(1);
  });

  it("refuses to sell more than is on hand and leaves stock untouched", async () => {
    const token = await cartWith(2); // only 1 remains

    await expect(
      checkout({ principal: null, guestToken: token, data: { email: TEST_EMAIL, shippingAddress: ADDRESS } }),
    ).rejects.toMatchObject({ status: 409 });

    expect(await stockOnHand()).toBe(1);
  });

  it("cannot check the same cart out twice", async () => {
    await expect(
      checkout({
        principal: null,
        guestToken: cartToken,
        data: { email: TEST_EMAIL, shippingAddress: ADDRESS },
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it("restocks the lines when the order is cancelled", async () => {
    await updateOrderStatus({ orderId, status: "CANCELLED" });

    expect(await stockOnHand()).toBe(3);
  });

  it("rejects a transition that is not allowed", async () => {
    await expect(updateOrderStatus({ orderId, status: "SHIPPED" })).rejects.toMatchObject({
      status: 422,
    });
  });
});
