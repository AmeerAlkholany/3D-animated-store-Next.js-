import { randomBytes } from "node:crypto";
import type { OrderStatus, Prisma } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Principal } from "../../auth/guard";
import { ApiError } from "../../http/errors";
import { pageWindow, paginationMeta, type PaginationMeta } from "../../http/pagination";
import {
  assertTotalsConsistent,
  computeOrderTotals,
  type CouponRule,
} from "../../pricing";
import type { AddressInput } from "../../validation/common";
import type { CartOwner } from "../cart/owner";
import { findOpenCart } from "../cart/service";
import type {
  CheckoutInput,
  OrderListQuery,
  couponCreateSchema,
  couponUpdateSchema,
  shipmentCreateSchema,
  shipmentUpdateSchema,
} from "./schemas";

const orderSelect = {
  id: true,
  orderNumber: true,
  userId: true,
  email: true,
  status: true,
  currency: true,
  subtotalCents: true,
  discountCents: true,
  shippingCents: true,
  taxCents: true,
  totalCents: true,
  placedAt: true,
  updatedAt: true,
  coupon: { select: { code: true } },
  addresses: {
    select: {
      kind: true,
      recipient: true,
      line1: true,
      line2: true,
      city: true,
      region: true,
      postalCode: true,
      countryCode: true,
    },
    orderBy: { kind: "asc" },
  },
  items: {
    select: {
      id: true,
      variantId: true,
      sku: true,
      title: true,
      attributes: true,
      quantity: true,
      unitPriceCents: true,
      lineTotalCents: true,
    },
    orderBy: { id: "asc" },
  },
  shipments: {
    select: {
      id: true,
      carrier: true,
      trackingNumber: true,
      status: true,
      shippedAt: true,
      deliveredAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  },
  payments: {
    // provider payment ids are internal and never returned
    select: { id: true, provider: true, status: true, amountCents: true, currency: true, paidAt: true },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.OrderSelect;

const orderSummarySelect = {
  id: true,
  orderNumber: true,
  userId: true,
  email: true,
  status: true,
  currency: true,
  totalCents: true,
  placedAt: true,
} satisfies Prisma.OrderSelect;

type OrderSummaryRow = Prisma.OrderGetPayload<{ select: typeof orderSummarySelect }>;

const couponSelect = {
  id: true,
  code: true,
  kind: true,
  value: true,
  minSubtotalCents: true,
  maxDiscountCents: true,
  usageLimit: true,
  timesUsed: true,
  startsAt: true,
  endsAt: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.CouponSelect;

type OrderRow = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

export function toOrderDto(row: OrderRow) {
  const { coupon, ...order } = row;
  return { ...order, couponCode: coupon?.code ?? null };
}

export type OrderDto = ReturnType<typeof toOrderDto>;

/**
 * Allowed admin transitions. CANCELLED is reached only from PENDING, through the
 * cancel path that restocks, so it is never set by a plain status update.
 */
const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "REFUNDED"],
  PROCESSING: ["SHIPPED", "REFUNDED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

function orderScope(principal: Principal, orderId: string): Prisma.OrderWhereInput {
  // Customers only ever see their own orders; a missing or foreign id is the same 404.
  return principal.isAdmin ? { id: orderId } : { id: orderId, userId: principal.userId };
}

async function getOrderById(orderId: string): Promise<OrderDto> {
  const row = await prisma.order.findUnique({ where: { id: orderId }, select: orderSelect });
  if (!row) throw ApiError.notFound("No such order.");
  return toOrderDto(row);
}

function generateOrderNumber(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  return `VS-${stamp}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function attributeLabel(attributes: { name: string; value: string }[]): string {
  return attributes.map((attribute) => `${attribute.name} ${attribute.value}`).join(" / ");
}

type OrderAddressFields = {
  recipient: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string;
  countryCode: string;
};

async function resolveAddress(input: {
  userId: string | null;
  addressId?: string;
  inline?: AddressInput;
  field: string;
}): Promise<OrderAddressFields | null> {
  if (input.addressId && input.inline) {
    throw ApiError.validation([{ path: input.field, message: "Send either a saved address or a new one, not both." }]);
  }

  if (input.addressId) {
    if (!input.userId) {
      throw ApiError.validation([{ path: input.field, message: "Sign in to use a saved address." }]);
    }

    const row = await prisma.address.findFirst({
      where: { id: input.addressId, userId: input.userId },
      select: {
        recipient: true,
        line1: true,
        line2: true,
        city: true,
        region: true,
        postalCode: true,
        countryCode: true,
      },
    });
    if (!row) {
      throw ApiError.validation([{ path: input.field, message: "That address is not on your account." }]);
    }
    return row;
  }

  if (!input.inline) return null;

  return {
    recipient: input.inline.recipient,
    line1: input.inline.line1,
    line2: input.inline.line2 ?? null,
    city: input.inline.city,
    region: input.inline.region ?? null,
    postalCode: input.inline.postalCode,
    countryCode: input.inline.countryCode,
  };
}

/**
 * Turns the open cart into an order in one transaction.
 *
 * - The cart is claimed first (OPEN -> CONVERTED), so a double submit cannot
 *   produce two orders.
 * - Each stock decrement is conditional on enough stock remaining, so two
 *   shoppers cannot both buy the last piece.
 * - Prices are read inside the transaction and snapshotted onto the order lines.
 * - Any failure rolls the whole thing back, including the cart claim.
 */
export async function checkout(input: {
  principal: Principal | null;
  guestToken: string | null;
  data: CheckoutInput;
}): Promise<OrderDto> {
  const { principal, data } = input;
  const email = principal?.email || data.email;
  if (!email) {
    throw ApiError.validation([{ path: "email", message: "Enter an email address for the order." }]);
  }

  const owner: CartOwner = principal ? { userId: principal.userId } : { guestToken: input.guestToken };
  const cart = await findOpenCart(owner);
  if (!cart) throw ApiError.unprocessable("Your cart is empty.");

  const userId = principal?.userId ?? null;

  const shipping = await resolveAddress({
    userId,
    addressId: data.shippingAddressId,
    inline: data.shippingAddress,
    field: "shippingAddressId",
  });
  if (!shipping) {
    throw ApiError.validation([{ path: "shippingAddress", message: "Add a shipping address." }]);
  }

  const billing =
    (await resolveAddress({
      userId,
      addressId: data.billingAddressId,
      inline: data.billingAddress,
      field: "billingAddressId",
    })) ?? shipping;

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.cart.updateMany({
      where: { id: cart.id, status: "OPEN" },
      data: { status: "CONVERTED" },
    });
    if (claimed.count === 0) {
      throw ApiError.conflict("This cart was already checked out. Refresh your cart and try again.");
    }

    const lines = await tx.cartItem.findMany({
      where: { cartId: cart.id },
      orderBy: { addedAt: "asc" },
      select: {
        quantity: true,
        variant: {
          select: {
            id: true,
            sku: true,
            priceCents: true,
            stockQuantity: true,
            isActive: true,
            product: { select: { title: true, status: true, currency: true } },
            attributes: { select: { name: true, value: true }, orderBy: { position: "asc" } },
          },
        },
      },
    });
    if (lines.length === 0) throw ApiError.unprocessable("Your cart is empty.");

    for (const line of lines) {
      if (!line.variant.isActive || line.variant.product.status !== "ACTIVE") {
        throw ApiError.conflict(
          `${line.variant.product.title} (${line.variant.sku}) is no longer available. Remove it from your cart to continue.`,
          { details: { variantId: line.variant.id } },
        );
      }
    }

    const currencies = new Set(lines.map((line) => line.variant.product.currency));
    if (currencies.size > 1) {
      throw ApiError.unprocessable("Items in one order must share a currency.");
    }
    const currency = lines[0].variant.product.currency;

    const subtotalCents = lines.reduce((total, line) => total + line.variant.priceCents * line.quantity, 0);

    let coupon: (CouponRule & { id: string }) | null = null;
    if (data.couponCode) {
      const found = await tx.coupon.findUnique({
        where: { code: data.couponCode.toUpperCase() },
        select: {
          id: true,
          kind: true,
          value: true,
          minSubtotalCents: true,
          maxDiscountCents: true,
          usageLimit: true,
          timesUsed: true,
          startsAt: true,
          endsAt: true,
          isActive: true,
        },
      });

      const now = new Date();
      if (!found || !found.isActive || found.startsAt > now || (found.endsAt !== null && found.endsAt <= now)) {
        throw ApiError.unprocessable("This coupon code is not valid.");
      }
      if (subtotalCents < found.minSubtotalCents) {
        throw ApiError.unprocessable("Your basket does not reach this coupon's minimum spend.");
      }
      if (found.usageLimit !== null && found.timesUsed >= found.usageLimit) {
        throw ApiError.unprocessable("This coupon has been fully used.");
      }

      const bumped = await tx.coupon.updateMany({
        where: {
          id: found.id,
          ...(found.usageLimit !== null ? { timesUsed: { lt: found.usageLimit } } : {}),
        },
        data: { timesUsed: { increment: 1 } },
      });
      if (bumped.count === 0) throw ApiError.unprocessable("This coupon has been fully used.");

      coupon = {
        id: found.id,
        kind: found.kind,
        value: found.value,
        minSubtotalCents: found.minSubtotalCents,
        maxDiscountCents: found.maxDiscountCents,
      };
    }

    const totals = computeOrderTotals({ subtotalCents, coupon });
    assertTotalsConsistent(totals);

    for (const line of lines) {
      const decremented = await tx.productVariant.updateMany({
        where: { id: line.variant.id, stockQuantity: { gte: line.quantity } },
        data: { stockQuantity: { decrement: line.quantity } },
      });
      if (decremented.count === 0) {
        throw ApiError.conflict(
          `Not enough stock for ${line.variant.sku}. Only ${line.variant.stockQuantity} may remain; reduce the quantity and try again.`,
          { details: { variantId: line.variant.id, availableQuantity: line.variant.stockQuantity } },
        );
      }
    }

    const order = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        email,
        status: "PENDING",
        currency,
        subtotalCents: totals.subtotalCents,
        discountCents: totals.discountCents,
        shippingCents: totals.shippingCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        couponId: coupon?.id ?? null,
        addresses: {
          create: [
            { kind: "SHIPPING" as const, ...shipping },
            { kind: "BILLING" as const, ...billing },
          ],
        },
        items: {
          create: lines.map((line) => ({
            variantId: line.variant.id,
            sku: line.variant.sku,
            title: line.variant.product.title,
            attributes: attributeLabel(line.variant.attributes),
            quantity: line.quantity,
            unitPriceCents: line.variant.priceCents,
            lineTotalCents: line.variant.priceCents * line.quantity,
          })),
        },
      },
      select: { id: true },
    });

    await tx.inventoryMovement.createMany({
      data: lines.map((line) => ({
        variantId: line.variant.id,
        delta: -line.quantity,
        reason: "SALE" as const,
        orderId: order.id,
      })),
    });

    const row = await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: orderSelect });
    return toOrderDto(row);
  });
}

export async function listOrders(input: {
  principal: Principal;
  query: OrderListQuery;
}): Promise<{ items: OrderSummaryRow[]; meta: PaginationMeta }> {
  const where: Prisma.OrderWhereInput = { userId: input.principal.userId };
  if (input.query.status) where.status = input.query.status;

  const window = pageWindow(input.query);
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: [{ placedAt: "desc" }, { id: "asc" }],
      skip: window.skip,
      take: window.take,
      select: orderSummarySelect,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    items: rows,
    meta: paginationMeta({ page: input.query.page, limit: input.query.limit, total }),
  };
}

export async function getOrder(input: { principal: Principal; orderId: string }): Promise<OrderDto> {
  const row = await prisma.order.findFirst({
    where: orderScope(input.principal, input.orderId),
    select: orderSelect,
  });
  if (!row) throw ApiError.notFound("No such order.");
  return toOrderDto(row);
}

/** Cancelling restocks the lines and releases the coupon use. Only pending orders qualify. */
async function cancelPendingOrder(orderId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
    if (claimed.count === 0) {
      throw ApiError.conflict("Only pending orders can be cancelled.");
    }

    const items = await tx.orderItem.findMany({
      where: { orderId, variantId: { not: null } },
      select: { variantId: true, quantity: true },
    });
    const restock = items.filter(
      (item): item is { variantId: string; quantity: number } => item.variantId !== null,
    );

    for (const item of restock) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stockQuantity: { increment: item.quantity } },
      });
    }

    if (restock.length > 0) {
      await tx.inventoryMovement.createMany({
        data: restock.map((item) => ({
          variantId: item.variantId,
          delta: item.quantity,
          reason: "RESTOCK" as const,
          orderId,
        })),
      });
    }

    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { couponId: true },
    });
    if (order.couponId) {
      await tx.coupon.updateMany({
        where: { id: order.couponId, timesUsed: { gt: 0 } },
        data: { timesUsed: { decrement: 1 } },
      });
    }
  });
}

export async function cancelOrder(input: { principal: Principal; orderId: string }): Promise<OrderDto> {
  const order = await prisma.order.findFirst({
    where: orderScope(input.principal, input.orderId),
    select: { id: true },
  });
  if (!order) throw ApiError.notFound("No such order.");

  await cancelPendingOrder(order.id);
  return getOrderById(order.id);
}

export async function listOrdersForAdmin(query: {
  page: number;
  limit: number;
  status?: OrderStatus;
  q?: string;
}): Promise<{ items: OrderSummaryRow[]; meta: PaginationMeta }> {
  const where: Prisma.OrderWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.q) {
    where.OR = [
      { orderNumber: { contains: query.q, mode: "insensitive" } },
      { email: { contains: query.q, mode: "insensitive" } },
    ];
  }

  const window = pageWindow(query);
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: [{ placedAt: "desc" }, { id: "asc" }],
      skip: window.skip,
      take: window.take,
      select: orderSummarySelect,
    }),
    prisma.order.count({ where }),
  ]);

  return { items: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

export async function getOrderForAdmin(orderId: string): Promise<OrderDto> {
  return getOrderById(orderId);
}

export async function updateOrderStatus(input: { orderId: string; status: OrderStatus }): Promise<OrderDto> {
  const current = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: { id: true, status: true },
  });
  if (!current) throw ApiError.notFound("No such order.");

  const allowed = ORDER_TRANSITIONS[current.status];
  if (!allowed.includes(input.status)) {
    throw ApiError.unprocessable(`An order cannot move from ${current.status} to ${input.status}.`, {
      details: { allowed },
    });
  }

  if (input.status === "CANCELLED") {
    await cancelPendingOrder(current.id);
  } else {
    const moved = await prisma.order.updateMany({
      where: { id: current.id, status: current.status },
      data: { status: input.status },
    });
    if (moved.count === 0) {
      throw ApiError.conflict("The order changed while you were updating it. Reload and try again.");
    }
  }

  return getOrderById(current.id);
}

export async function createShipment(input: {
  orderId: string;
  data: z.output<typeof shipmentCreateSchema>;
}): Promise<OrderDto> {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: { id: true, status: true },
  });
  if (!order) throw ApiError.notFound("No such order.");

  if (order.status === "PENDING" || order.status === "CANCELLED") {
    throw ApiError.unprocessable("Shipments can only be added to paid orders.");
  }

  const now = new Date();
  await prisma.shipment.create({
    data: {
      orderId: order.id,
      carrier: input.data.carrier,
      trackingNumber: input.data.trackingNumber ?? null,
      status: input.data.status,
      shippedAt: input.data.status === "PENDING" ? null : now,
      deliveredAt: input.data.status === "DELIVERED" ? now : null,
    },
  });

  return getOrderById(order.id);
}

export async function updateShipment(input: {
  shipmentId: string;
  data: z.output<typeof shipmentUpdateSchema>;
}): Promise<OrderDto> {
  const shipment = await prisma.shipment.findUnique({
    where: { id: input.shipmentId },
    select: { id: true, orderId: true, shippedAt: true, deliveredAt: true },
  });
  if (!shipment) throw ApiError.notFound("No such shipment.");

  const { data } = input;
  const now = new Date();

  await prisma.shipment.update({
    where: { id: shipment.id },
    data: {
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.trackingNumber !== undefined ? { trackingNumber: data.trackingNumber } : {}),
      ...(data.status !== undefined && data.status !== "PENDING" && !shipment.shippedAt
        ? { shippedAt: now }
        : {}),
      ...(data.status === "DELIVERED" && !shipment.deliveredAt ? { deliveredAt: now } : {}),
    },
  });

  return getOrderById(shipment.orderId);
}

export type CouponDto = Prisma.CouponGetPayload<{ select: typeof couponSelect }>;

export async function listCoupons(query: { page: number; limit: number }): Promise<{
  items: CouponDto[];
  meta: PaginationMeta;
}> {
  const window = pageWindow(query);
  const [rows, total] = await prisma.$transaction([
    prisma.coupon.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: window.skip,
      take: window.take,
      select: couponSelect,
    }),
    prisma.coupon.count(),
  ]);

  return { items: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

export async function createCoupon(data: z.output<typeof couponCreateSchema>): Promise<CouponDto> {
  return prisma.coupon.create({
    data: {
      code: data.code,
      kind: data.kind,
      value: data.value,
      minSubtotalCents: data.minSubtotalCents,
      maxDiscountCents: data.maxDiscountCents ?? null,
      usageLimit: data.usageLimit ?? null,
      startsAt: data.startsAt,
      endsAt: data.endsAt ?? null,
      isActive: data.isActive,
    },
    select: couponSelect,
  });
}

export async function updateCoupon(input: {
  couponId: string;
  data: z.output<typeof couponUpdateSchema>;
}): Promise<CouponDto> {
  const { data } = input;
  const existing = await prisma.coupon.findUnique({ where: { id: input.couponId }, select: { id: true } });
  if (!existing) throw ApiError.notFound("No such coupon.");

  return prisma.coupon.update({
    where: { id: input.couponId },
    data: {
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.endsAt !== undefined ? { endsAt: data.endsAt } : {}),
      ...(data.usageLimit !== undefined ? { usageLimit: data.usageLimit } : {}),
      ...(data.maxDiscountCents !== undefined ? { maxDiscountCents: data.maxDiscountCents } : {}),
    },
    select: couponSelect,
  });
}
