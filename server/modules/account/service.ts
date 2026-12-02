import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "../../http/errors";
import {
  productListSelect,
  toProductSummary,
  type ProductSummaryDto,
} from "../catalog/serializers";
import type { addressCreateSchema, addressUpdateSchema } from "./schemas";

const addressSelect = {
  id: true,
  label: true,
  recipient: true,
  line1: true,
  line2: true,
  city: true,
  region: true,
  postalCode: true,
  countryCode: true,
  isDefaultShipping: true,
  isDefaultBilling: true,
  createdAt: true,
} satisfies Prisma.AddressSelect;

type Tx = Prisma.TransactionClient;
type AddressCreate = z.output<typeof addressCreateSchema>;
type AddressUpdate = z.output<typeof addressUpdateSchema>;

/**
 * Only one default address per kind. The partial unique indexes in db/schema.sql
 * enforce this where they are applied; this function keeps it true either way.
 */
async function clearDefaults(
  tx: Tx,
  input: { userId: string; exceptId: string | null; shipping: boolean; billing: boolean },
): Promise<void> {
  const except = input.exceptId ? { id: { not: input.exceptId } } : {};

  if (input.shipping) {
    await tx.address.updateMany({
      where: { userId: input.userId, isDefaultShipping: true, ...except },
      data: { isDefaultShipping: false },
    });
  }
  if (input.billing) {
    await tx.address.updateMany({
      where: { userId: input.userId, isDefaultBilling: true, ...except },
      data: { isDefaultBilling: false },
    });
  }
}

export async function listAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefaultShipping: "desc" }, { createdAt: "asc" }],
    select: addressSelect,
  });
}

export async function createAddress(input: { userId: string; data: AddressCreate }) {
  const { data } = input;

  return prisma.$transaction(async (tx) => {
    await clearDefaults(tx, {
      userId: input.userId,
      exceptId: null,
      shipping: data.isDefaultShipping,
      billing: data.isDefaultBilling,
    });

    return tx.address.create({
      data: {
        userId: input.userId,
        label: data.label ?? null,
        recipient: data.recipient,
        line1: data.line1,
        line2: data.line2 ?? null,
        city: data.city,
        region: data.region ?? null,
        postalCode: data.postalCode,
        countryCode: data.countryCode,
        isDefaultShipping: data.isDefaultShipping,
        isDefaultBilling: data.isDefaultBilling,
      },
      select: addressSelect,
    });
  });
}

function addressUpdateData(data: AddressUpdate): Prisma.AddressUncheckedUpdateInput {
  const out: Prisma.AddressUncheckedUpdateInput = {};
  if (data.label !== undefined) out.label = data.label;
  if (data.recipient !== undefined) out.recipient = data.recipient;
  if (data.line1 !== undefined) out.line1 = data.line1;
  if (data.line2 !== undefined) out.line2 = data.line2;
  if (data.city !== undefined) out.city = data.city;
  if (data.region !== undefined) out.region = data.region;
  if (data.postalCode !== undefined) out.postalCode = data.postalCode;
  if (data.countryCode !== undefined) out.countryCode = data.countryCode;
  if (data.isDefaultShipping !== undefined) out.isDefaultShipping = data.isDefaultShipping;
  if (data.isDefaultBilling !== undefined) out.isDefaultBilling = data.isDefaultBilling;
  return out;
}

export async function updateAddress(input: { userId: string; addressId: string; data: AddressUpdate }) {
  const { data } = input;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({
      where: { id: input.addressId, userId: input.userId },
      select: { id: true },
    });
    if (!existing) throw ApiError.notFound("No such address.");

    await clearDefaults(tx, {
      userId: input.userId,
      exceptId: input.addressId,
      shipping: data.isDefaultShipping === true,
      billing: data.isDefaultBilling === true,
    });

    return tx.address.update({
      where: { id: input.addressId },
      data: addressUpdateData(data),
      select: addressSelect,
    });
  });
}

export async function deleteAddress(input: { userId: string; addressId: string }): Promise<void> {
  const removed = await prisma.address.deleteMany({
    where: { id: input.addressId, userId: input.userId },
  });
  if (removed.count === 0) throw ApiError.notFound("No such address.");
}

export async function getWishlist(userId: string): Promise<ProductSummaryDto[]> {
  // Products that have since been archived drop out of the list rather than appear broken.
  const rows = await prisma.wishlistItem.findMany({
    where: { wishlist: { userId }, product: { status: "ACTIVE" } },
    orderBy: { addedAt: "desc" },
    take: 200,
    select: { product: { select: productListSelect } },
  });

  return rows.map((row) => toProductSummary(row.product));
}

export async function addWishlistItem(input: {
  userId: string;
  productId: string;
}): Promise<ProductSummaryDto[]> {
  const product = await prisma.product.findFirst({
    where: { id: input.productId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!product) throw ApiError.notFound("No such product.");

  const wishlist = await prisma.wishlist.upsert({
    where: { userId: input.userId },
    create: { userId: input.userId },
    update: {},
    select: { id: true },
  });

  await prisma.wishlistItem.upsert({
    where: { wishlistId_productId: { wishlistId: wishlist.id, productId: product.id } },
    create: { wishlistId: wishlist.id, productId: product.id },
    update: {},
  });

  return getWishlist(input.userId);
}

export async function removeWishlistItem(input: { userId: string; productId: string }): Promise<void> {
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: input.userId },
    select: { id: true },
  });
  if (!wishlist) throw ApiError.notFound("This piece is not on your wishlist.");

  const removed = await prisma.wishlistItem.deleteMany({
    where: { wishlistId: wishlist.id, productId: input.productId },
  });
  if (removed.count === 0) throw ApiError.notFound("This piece is not on your wishlist.");
}
