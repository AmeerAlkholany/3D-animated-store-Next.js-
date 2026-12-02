import { z } from "zod";
import { paginationQuery } from "../../http/pagination";
import {
  addressInputSchema,
  centsSchema,
  emailSchema,
  positiveCentsSchema,
  uuidSchema,
} from "../../validation/common";

export const ORDER_STATUSES = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
] as const;

export const SHIPMENT_STATUSES = ["PENDING", "SHIPPED", "IN_TRANSIT", "DELIVERED", "RETURNED"] as const;

const isoDate = z.string().datetime().transform((value) => new Date(value));

/**
 * Either `shippingAddressId` (signed-in shoppers only) or an inline `shippingAddress`.
 * The service enforces "exactly one" and the email rule, since they depend on who is asking.
 */
export const checkoutSchema = z.object({
  email: emailSchema.optional(),
  shippingAddressId: uuidSchema.optional(),
  shippingAddress: addressInputSchema.optional(),
  billingAddressId: uuidSchema.optional(),
  billingAddress: addressInputSchema.optional(),
  couponCode: z.string().trim().min(1).max(64).optional(),
});

export type CheckoutInput = z.output<typeof checkoutSchema>;

export const orderListQuery = paginationQuery.extend({
  status: z.enum(ORDER_STATUSES).optional(),
});

export type OrderListQuery = z.output<typeof orderListQuery>;

export const adminOrderListQuery = orderListQuery.extend({
  q: z.string().trim().min(1).max(120).optional(),
});

export const orderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

export const shipmentCreateSchema = z.object({
  carrier: z.string().trim().min(1).max(80),
  trackingNumber: z.string().trim().min(1).max(120).nullish(),
  status: z.enum(SHIPMENT_STATUSES).default("PENDING"),
});

export const shipmentUpdateSchema = z
  .object({
    status: z.enum(SHIPMENT_STATUSES).optional(),
    trackingNumber: z.string().trim().min(1).max(120).nullish(),
  })
  .refine((value) => value.status !== undefined || value.trackingNumber !== undefined, {
    message: "Send status or trackingNumber.",
  });

export const couponListQuery = paginationQuery;

export const couponCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, "Use letters, digits, hyphens or underscores."),
    kind: z.enum(["PERCENT", "FIXED"]),
    /** PERCENT: basis points (1250 = 12.5%). FIXED: cents. */
    value: z.number().int().min(1),
    minSubtotalCents: centsSchema.default(0),
    maxDiscountCents: positiveCentsSchema.nullish(),
    usageLimit: z.number().int().min(1).nullish(),
    startsAt: isoDate.optional(),
    endsAt: isoDate.nullish(),
    isActive: z.boolean().default(true),
  })
  .refine((value) => value.kind !== "PERCENT" || value.value <= 10_000, {
    message: "Percent coupons are basis points: at most 10000.",
    path: ["value"],
  });

export const couponUpdateSchema = z
  .object({
    isActive: z.boolean().optional(),
    endsAt: isoDate.nullish(),
    usageLimit: z.number().int().min(1).nullish(),
    maxDiscountCents: positiveCentsSchema.nullish(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Send at least one field to update.",
  });
