import { describe, expect, it } from "vitest";
import { env } from "../server/env";
import {
  assertTotalsConsistent,
  computeCouponDiscountCents,
  computeOrderTotals,
  computeShippingCents,
  type CouponRule,
} from "../server/pricing";

const percent: CouponRule = {
  kind: "PERCENT",
  value: 1_250, // 12.5%
  minSubtotalCents: 0,
  maxDiscountCents: null,
};

describe("shipping policy", () => {
  it("is free at the free-shipping threshold", () => {
    expect(computeShippingCents(env.FREE_SHIPPING_THRESHOLD_CENTS)).toBe(0);
  });

  it("charges the flat rate below the threshold", () => {
    expect(computeShippingCents(1)).toBe(env.SHIPPING_FLAT_CENTS);
  });

  it("charges nothing for an empty basket", () => {
    expect(computeShippingCents(0)).toBe(0);
  });
});

describe("coupon discount", () => {
  it("takes basis points off the subtotal", () => {
    expect(computeCouponDiscountCents(percent, 10_000)).toBe(1_250);
  });

  it("stops at the maximum discount", () => {
    expect(computeCouponDiscountCents({ ...percent, maxDiscountCents: 500 }, 10_000)).toBe(500);
  });

  it("never discounts more than the basket is worth", () => {
    const fixed: CouponRule = {
      kind: "FIXED",
      value: 5_000,
      minSubtotalCents: 0,
      maxDiscountCents: null,
    };
    expect(computeCouponDiscountCents(fixed, 3_000)).toBe(3_000);
  });

  it("is inert below the minimum spend", () => {
    const fixed: CouponRule = {
      kind: "FIXED",
      value: 1_000,
      minSubtotalCents: 5_000,
      maxDiscountCents: null,
    };
    expect(computeCouponDiscountCents(fixed, 4_999)).toBe(0);
  });
});

describe("order totals", () => {
  it("satisfies the database invariant", () => {
    const totals = computeOrderTotals({ subtotalCents: 20_000, coupon: percent });

    expect(totals.discountCents).toBe(2_500);
    expect(totals.totalCents).toBe(
      totals.subtotalCents - totals.discountCents + totals.shippingCents + totals.taxCents,
    );
    expect(() => assertTotalsConsistent(totals)).not.toThrow();
  });

  it("rejects a total that does not add up", () => {
    const totals = computeOrderTotals({ subtotalCents: 20_000 });

    expect(() => assertTotalsConsistent({ ...totals, totalCents: totals.totalCents + 1 })).toThrow();
  });
});
