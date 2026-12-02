import { describe, expect, it } from "vitest";
import {
  inventoryAdjustSchema,
  productCreateSchema,
  productListQuery,
} from "../server/modules/catalog/schemas";
import { checkoutSchema } from "../server/modules/orders/schemas";

describe("product list query", () => {
  it("applies defaults for an empty query", () => {
    const parsed = productListQuery.parse({});

    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
    expect(parsed.sort).toBe("newest");
  });

  it("coerces query-string numbers and flags", () => {
    const parsed = productListQuery.parse({ minPriceCents: "1000", inStock: "true" });

    expect(parsed.minPriceCents).toBe(1_000);
    expect(parsed.inStock).toBe(true);
  });

  it("rejects an inverted price range", () => {
    const result = productListQuery.safeParse({ minPriceCents: "2000", maxPriceCents: "1000" });
    expect(result.success).toBe(false);
  });

  it("rejects a page below one", () => {
    expect(productListQuery.safeParse({ page: "0" }).success).toBe(false);
  });
});

describe("product creation", () => {
  it("requires at least one variant", () => {
    const result = productCreateSchema.safeParse({
      slug: "arc-desk-lamp",
      title: "Arc Desk Lamp",
      basePriceCents: 18_900,
      variants: [],
    });

    expect(result.success).toBe(false);
  });

  it("fills in currency, description and opening stock", () => {
    const result = productCreateSchema.safeParse({
      slug: "arc-desk-lamp",
      title: "Arc Desk Lamp",
      basePriceCents: 18_900,
      variants: [{ sku: "ARC-01", priceCents: 18_900 }],
    });

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.currency).toBe("EUR");
    expect(result.data.description).toBe("");
    expect(result.data.status).toBe("DRAFT");
    expect(result.data.variants[0].stockQuantity).toBe(0);
  });

  it("rejects duplicate image positions", () => {
    const result = productCreateSchema.safeParse({
      slug: "arc-desk-lamp",
      title: "Arc Desk Lamp",
      basePriceCents: 1_000,
      images: [
        { url: "https://example.com/a.jpg", position: 0 },
        { url: "https://example.com/b.jpg", position: 0 },
      ],
      variants: [{ sku: "ARC-01", priceCents: 1_000 }],
    });

    expect(result.success).toBe(false);
  });
});

describe("inventory adjustments", () => {
  it("rejects a zero delta", () => {
    expect(inventoryAdjustSchema.safeParse({ delta: 0, reason: "ADJUSTMENT" }).success).toBe(false);
  });

  it("accepts a signed delta with a reason", () => {
    const result = inventoryAdjustSchema.safeParse({ delta: -3, reason: "ADJUSTMENT" });
    expect(result.success).toBe(true);
  });
});

describe("checkout input", () => {
  const address = {
    recipient: "Ana Silva",
    line1: "Rua das Flores 12",
    city: "Porto",
    postalCode: "4050-262",
    countryCode: "PT",
  };

  it("accepts an inline shipping address", () => {
    expect(checkoutSchema.safeParse({ shippingAddress: address }).success).toBe(true);
  });

  it("rejects a one-letter country code", () => {
    expect(checkoutSchema.safeParse({ shippingAddress: { ...address, countryCode: "P" } }).success).toBe(
      false,
    );
  });

  it("rejects an invalid email when one is given", () => {
    expect(
      checkoutSchema.safeParse({ email: "not-an-email", shippingAddress: address }).success,
    ).toBe(false);
  });
});
