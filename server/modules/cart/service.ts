import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "../../http/errors";
import { MAX_LINE_QUANTITY } from "../../pricing";
import type { CartOwner } from "./owner";

const cartLineSelect = {
  quantity: true,
  variant: {
    select: {
      id: true,
      sku: true,
      priceCents: true,
      compareAtCents: true,
      stockQuantity: true,
      isActive: true,
      product: {
        select: {
          slug: true,
          title: true,
          status: true,
          currency: true,
          images: { select: { url: true, altText: true }, orderBy: { position: "asc" }, take: 1 },
        },
      },
      attributes: { select: { name: true, value: true }, orderBy: { position: "asc" } },
    },
  },
} satisfies Prisma.CartItemSelect;

type CartLineRow = Prisma.CartItemGetPayload<{ select: typeof cartLineSelect }>;

export type CartLineDto = {
  variantId: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  compareAtCents: number | null;
  currency: string;
  /** The piece is still listed and active. */
  available: boolean;
  /** Stock on hand covers the quantity in the cart. Checkout re-checks this. */
  inStock: boolean;
  availableQuantity: number;
  product: { slug: string; title: string; image: { url: string; altText: string | null } | null };
  attributes: { name: string; value: string }[];
};

export type CartDto = {
  id: string | null;
  lines: CartLineDto[];
  itemCount: number;
  subtotalCents: number;
  currency: string | null;
};

function emptyCart(): CartDto {
  return { id: null, lines: [], itemCount: 0, subtotalCents: 0, currency: null };
}

function toLineDto(row: CartLineRow): CartLineDto {
  const { variant } = row;
  const available = variant.isActive && variant.product.status === "ACTIVE";
  const firstImage = variant.product.images[0];

  return {
    variantId: variant.id,
    sku: variant.sku,
    quantity: row.quantity,
    unitPriceCents: variant.priceCents,
    lineTotalCents: variant.priceCents * row.quantity,
    compareAtCents: variant.compareAtCents,
    currency: variant.product.currency,
    available,
    inStock: available && variant.stockQuantity >= row.quantity,
    availableQuantity: available ? variant.stockQuantity : 0,
    product: {
      slug: variant.product.slug,
      title: variant.product.title,
      image: firstImage ? { url: firstImage.url, altText: firstImage.altText } : null,
    },
    attributes: variant.attributes,
  };
}

async function loadCart(cartId: string): Promise<CartDto> {
  const rows = await prisma.cartItem.findMany({
    where: { cartId },
    orderBy: { addedAt: "asc" },
    select: cartLineSelect,
  });

  const lines = rows.map(toLineDto);
  // Unavailable lines stay visible so the shopper can remove them, but are not priced in.
  const sellable = lines.filter((line) => line.available);

  return {
    id: cartId,
    lines,
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    subtotalCents: sellable.reduce((total, line) => total + line.lineTotalCents, 0),
    currency: lines[0]?.currency ?? null,
  };
}

export async function findOpenCart(owner: CartOwner): Promise<{ id: string } | null> {
  if ("userId" in owner) {
    return prisma.cart.findFirst({
      where: { userId: owner.userId, status: "OPEN" },
      select: { id: true },
    });
  }

  if (!owner.guestToken) return null;

  return prisma.cart.findFirst({
    where: { guestToken: owner.guestToken, status: "OPEN" },
    select: { id: true },
  });
}

/** A new guest cart gets a random token, which the caller stores in an HttpOnly cookie. */
async function findOrCreateOpenCart(owner: CartOwner): Promise<{ id: string; issuedGuestToken: string | null }> {
  const existing = await findOpenCart(owner);
  if (existing) return { id: existing.id, issuedGuestToken: null };

  if ("userId" in owner) {
    try {
      const created = await prisma.cart.create({ data: { userId: owner.userId }, select: { id: true } });
      return { id: created.id, issuedGuestToken: null };
    } catch (error) {
      // A concurrent request opened the account's cart first; the unique index picks the winner.
      const winner = await findOpenCart(owner);
      if (winner) return { id: winner.id, issuedGuestToken: null };
      throw error;
    }
  }

  const guestToken = randomBytes(32).toString("base64url");
  const created = await prisma.cart.create({ data: { guestToken }, select: { id: true } });
  return { id: created.id, issuedGuestToken: guestToken };
}

export async function getCart(owner: CartOwner): Promise<CartDto> {
  const cart = await findOpenCart(owner);
  return cart ? loadCart(cart.id) : emptyCart();
}

export async function addCartItem(input: {
  owner: CartOwner;
  variantId: string;
  quantity: number;
}): Promise<{ cart: CartDto; issuedGuestToken: string | null }> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    select: { id: true, isActive: true, stockQuantity: true, product: { select: { status: true } } },
  });

  if (!variant || !variant.isActive || variant.product.status !== "ACTIVE") {
    throw ApiError.notFound("This piece is not available.");
  }

  const { id: cartId, issuedGuestToken } = await findOrCreateOpenCart(input.owner);

  await prisma.$transaction(async (tx) => {
    const variantStock = variant.stockQuantity;

    if (variantStock === 0) {
      throw ApiError.conflict("This piece is out of stock.", { details: { availableQuantity: 0 } });
    }

    // Increment only while the line can still take the whole quantity, so two
    // concurrent clicks cannot both pass a read-then-write check.
    const ceiling = Math.min(variantStock, MAX_LINE_QUANTITY);
    const incremented = await tx.cartItem.updateMany({
      where: {
        cartId,
        variantId: variant.id,
        quantity: { lte: ceiling - input.quantity },
      },
      data: { quantity: { increment: input.quantity } },
    });

    if (incremented.count > 0) return;

    const existing = await tx.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId: variant.id } },
      select: { quantity: true },
    });

    if (existing) {
      throw ApiError.conflict(
        ceiling === variantStock
          ? `Only ${variantStock} left in stock.`
          : `You can order at most ${MAX_LINE_QUANTITY} of one piece.`,
        { details: { availableQuantity: variantStock, maxQuantity: ceiling } },
      );
    }

    await tx.cartItem.create({
      data: { cartId, variantId: variant.id, quantity: Math.min(input.quantity, ceiling) },
    });
  });

  return { cart: await loadCart(cartId), issuedGuestToken };
}

export async function setCartItemQuantity(input: {
  owner: CartOwner;
  variantId: string;
  quantity: number;
}): Promise<CartDto> {
  const cart = await findOpenCart(input.owner);
  if (!cart) throw ApiError.notFound("This piece is not in your cart.");

  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    select: { stockQuantity: true },
  });
  if (!variant) throw ApiError.notFound("This piece is not in your cart.");

  if (input.quantity > variant.stockQuantity) {
    throw ApiError.conflict(`Only ${variant.stockQuantity} left in stock.`, {
      details: { availableQuantity: variant.stockQuantity },
    });
  }

  const updated = await prisma.cartItem.updateMany({
    where: { cartId: cart.id, variantId: input.variantId },
    data: { quantity: input.quantity },
  });
  if (updated.count === 0) throw ApiError.notFound("This piece is not in your cart.");

  return loadCart(cart.id);
}

export async function removeCartItem(input: { owner: CartOwner; variantId: string }): Promise<CartDto> {
  const cart = await findOpenCart(input.owner);
  if (!cart) throw ApiError.notFound("This piece is not in your cart.");

  const removed = await prisma.cartItem.deleteMany({
    where: { cartId: cart.id, variantId: input.variantId },
  });
  if (removed.count === 0) throw ApiError.notFound("This piece is not in your cart.");

  return loadCart(cart.id);
}

/**
 * Called when a guest signs in or registers. The guest cart either becomes the
 * account's cart, or its lines are added to the cart the account already has.
 * Quantities are capped at the storefront maximum, as everywhere else.
 */
export async function mergeGuestCart(guestToken: string | null, userId: string): Promise<void> {
  if (!guestToken) return;

  await prisma.$transaction(async (tx) => {
    const guest = await tx.cart.findFirst({
      where: { guestToken, status: "OPEN" },
      select: { id: true, items: { select: { variantId: true, quantity: true } } },
    });
    if (!guest) return;

    const target = await tx.cart.findFirst({
      where: { userId, status: "OPEN" },
      select: { id: true },
    });

    if (!target) {
      await tx.cart.update({ where: { id: guest.id }, data: { userId, guestToken: null } });
      return;
    }

    if (guest.items.length > 0) {
      const existing = await tx.cartItem.findMany({
        where: { cartId: target.id, variantId: { in: guest.items.map((item) => item.variantId) } },
        select: { variantId: true, quantity: true },
      });
      const existingByVariant = new Map(existing.map((row) => [row.variantId, row.quantity]));

      for (const item of guest.items) {
        const quantity = Math.min(
          (existingByVariant.get(item.variantId) ?? 0) + item.quantity,
          MAX_LINE_QUANTITY,
        );
        await tx.cartItem.upsert({
          where: { cartId_variantId: { cartId: target.id, variantId: item.variantId } },
          create: { cartId: target.id, variantId: item.variantId, quantity },
          update: { quantity },
        });
      }
    }

    await tx.cart.delete({ where: { id: guest.id } });
  });
}
