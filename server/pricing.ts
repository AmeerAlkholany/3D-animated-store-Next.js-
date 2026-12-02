import { env } from "./env";

/**
 * Checkout pricing policy. Prices are integer cents end to end so the arithmetic
 * in `orders` stays exact; the rules themselves are configuration, not schema.
 */

export function computeShippingCents(subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  if (env.FREE_SHIPPING_THRESHOLD_CENTS > 0 && subtotalCents >= env.FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }
  return env.SHIPPING_FLAT_CENTS;
}

export function computeTaxCents(taxableCents: number): number {
  if (env.TAX_RATE_BPS <= 0 || taxableCents <= 0) return 0;
  return Math.round((taxableCents * env.TAX_RATE_BPS) / 10_000);
}

export type CouponRule = {
  kind: "PERCENT" | "FIXED";
  /** PERCENT: basis points (1250 = 12.5%). FIXED: cents. */
  value: number;
  minSubtotalCents: number;
  maxDiscountCents: number | null;
};

export function computeCouponDiscountCents(coupon: CouponRule, subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  if (subtotalCents < coupon.minSubtotalCents) return 0;

  const raw =
    coupon.kind === "PERCENT"
      ? Math.floor((subtotalCents * coupon.value) / 10_000)
      : coupon.value;

  const capped = coupon.maxDiscountCents === null ? raw : Math.min(raw, coupon.maxDiscountCents);

  // A discount can never exceed the subtotal, and never turns negative.
  return Math.max(0, Math.min(capped, subtotalCents));
}

export type OrderTotals = {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
};

export function computeOrderTotals(input: {
  subtotalCents: number;
  coupon?: CouponRule | null;
}): OrderTotals {
  const subtotalCents = Math.max(0, input.subtotalCents);
  const discountCents = input.coupon
    ? computeCouponDiscountCents(input.coupon, subtotalCents)
    : 0;
  const shippingCents = computeShippingCents(subtotalCents);
  const taxCents = computeTaxCents(subtotalCents - discountCents);
  const totalCents = subtotalCents - discountCents + shippingCents + taxCents;

  return { subtotalCents, discountCents, shippingCents, taxCents, totalCents };
}

/**
 * Mirrors the `orders` CHECK constraint in the database
 * (total = subtotal - discount + shipping + tax) so a bug fails here with a
 * useful message instead of a raw constraint violation.
 */
export function assertTotalsConsistent(totals: OrderTotals): void {
  const expected = totals.subtotalCents - totals.discountCents + totals.shippingCents + totals.taxCents;
  if (expected !== totals.totalCents || totals.totalCents < 0) {
    throw new Error(
      `Order totals are inconsistent: total ${totals.totalCents} but components sum to ${expected}.`,
    );
  }
}

export const MAX_LINE_QUANTITY = 9; // matches cart_items CHECK (quantity BETWEEN 1 AND 9)
