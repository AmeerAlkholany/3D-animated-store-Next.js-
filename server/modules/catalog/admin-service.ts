import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "../../http/errors";
import { pageWindow, paginationMeta, type PaginationMeta } from "../../http/pagination";
import type { z } from "zod";
import type {
  categoryCreateSchema,
  categoryUpdateSchema,
  inventoryAdjustSchema,
  productCreateSchema,
  productUpdateSchema,
  variantCreateSchema,
  variantUpdateSchema,
} from "./schemas";
import {
  productAdminDetailSelect,
  productAdminListSelect,
  toDisplayName,
  toVariantDto,
  type ProductImageDto,
  type VariantDto,
} from "./serializers";

export type AdminProductSummaryDto = {
  id: string;
  slug: string;
  title: string;
  status: string;
  basePriceCents: number;
  currency: string;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  category: { id: string; slug: string; name: string } | null;
  image: { url: string; altText: string | null } | null;
  variantCount: number;
  reviewCount: number;
};

export type AdminProductDetailDto = AdminProductSummaryDto & {
  description: string;
  images: ProductImageDto[];
  variants: VariantDto[];
};

export type AdminReviewDto = {
  id: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  rating: number;
  title: string | null;
  body: string;
  status: string;
  createdAt: Date;
  author: { displayName: string; email: string } | null;
};

function productOrderBy(sort: string): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "oldest":
      return [{ createdAt: "asc" }, { id: "asc" }];
    case "title_asc":
      return [{ title: "asc" }];
    case "price_asc":
      return [{ basePriceCents: "asc" }, { id: "asc" }];
    case "price_desc":
      return [{ basePriceCents: "desc" }, { id: "asc" }];
    default:
      return [{ createdAt: "desc" }, { id: "asc" }];
  }
}

export async function listProductsForAdmin(query: {
  page: number;
  limit: number;
  sort: string;
  status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
  category?: string;
  q?: string;
}): Promise<{ items: AdminProductSummaryDto[]; meta: PaginationMeta }> {
  const where: Prisma.ProductWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.category) where.category = { slug: query.category };
  if (query.q) {
    where.OR = [
      { title: { contains: query.q, mode: "insensitive" } },
      { slug: { contains: query.q, mode: "insensitive" } },
    ];
  }

  const window = pageWindow(query);
  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: productOrderBy(query.sort),
      skip: window.skip,
      take: window.take,
      select: productAdminListSelect,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      status: row.status,
      basePriceCents: row.basePriceCents,
      currency: row.currency,
      publishedAt: row.publishedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      category: row.category,
      image: row.images[0] ? { url: row.images[0].url, altText: row.images[0].altText } : null,
      variantCount: row._count.variants,
      reviewCount: row._count.reviews,
    })),
    meta: paginationMeta({ page: query.page, limit: query.limit, total }),
  };
}

export async function getProductForAdmin(id: string): Promise<AdminProductDetailDto> {
  const row = await prisma.product.findUnique({ where: { id }, select: productAdminDetailSelect });
  if (!row) throw ApiError.notFound("No such product.");

  return toAdminDetail(row);
}

type AdminDetailRow = Prisma.ProductGetPayload<{ select: typeof productAdminDetailSelect }>;

function toAdminDetail(row: AdminDetailRow): AdminProductDetailDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    basePriceCents: row.basePriceCents,
    currency: row.currency,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    category: row.category,
    image: row.images[0] ? { url: row.images[0].url, altText: row.images[0].altText } : null,
    variantCount: row.variants.length,
    reviewCount: row._count.reviews,
    description: row.description,
    images: row.images,
    variants: row.variants.map((variant) => ({
      ...toVariantDto(variant),
      attributes: variant.attributes,
    })),
  };
}

function variantCreateData(variant: z.output<typeof variantCreateSchema>) {
  return {
    sku: variant.sku,
    priceCents: variant.priceCents,
    compareAtCents: variant.compareAtCents ?? null,
    stockQuantity: variant.stockQuantity,
    weightGrams: variant.weightGrams ?? null,
    isActive: variant.isActive,
    ...(variant.attributes.length > 0
      ? {
          attributes: {
            create: variant.attributes.map((attribute) => ({
              name: attribute.name,
              value: attribute.value,
              position: attribute.position,
            })),
          },
        }
      : {}),
  };
}

export async function createProduct(
  input: z.output<typeof productCreateSchema>,
): Promise<AdminProductDetailDto> {
  if (input.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });
    if (!category) throw ApiError.unprocessable("The category does not exist.");
  }

  const created = await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        slug: input.slug,
        title: input.title,
        categoryId: input.categoryId ?? null,
        description: input.description,
        status: input.status,
        basePriceCents: input.basePriceCents,
        currency: input.currency,
        publishedAt: input.status === "ACTIVE" ? new Date() : null,
        ...(input.images.length > 0
          ? {
              images: {
                create: input.images.map((image) => ({
                  url: image.url,
                  altText: image.altText ?? null,
                  position: image.position,
                })),
              },
            }
          : {}),
        variants: { create: input.variants.map(variantCreateData) },
      },
      select: productAdminDetailSelect,
    });

    // Opening stock is an inventory movement too, so the ledger stays complete.
    const opening = product.variants
      .filter((variant) => variant.stockQuantity > 0)
      .map((variant) => ({
        variantId: variant.id,
        delta: variant.stockQuantity,
        reason: "PURCHASE" as const,
        note: "Opening stock",
      }));

    if (opening.length > 0) {
      await tx.inventoryMovement.createMany({ data: opening });
    }

    return product;
  });

  return toAdminDetail(created);
}

export async function updateProduct(input: {
  id: string;
  data: z.output<typeof productUpdateSchema>;
}): Promise<AdminProductDetailDto> {
  const current = await prisma.product.findUnique({
    where: { id: input.id },
    select: { id: true, status: true, publishedAt: true },
  });

  if (!current) throw ApiError.notFound("No such product.");

  if (input.data.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: input.data.categoryId },
      select: { id: true },
    });
    if (!category) throw ApiError.unprocessable("The category does not exist.");
  }

  const data: Prisma.ProductUpdateInput = {
    ...(input.data.slug !== undefined ? { slug: input.data.slug } : {}),
    ...(input.data.title !== undefined ? { title: input.data.title } : {}),
    ...(input.data.description !== undefined ? { description: input.data.description } : {}),
    ...(input.data.basePriceCents !== undefined ? { basePriceCents: input.data.basePriceCents } : {}),
    ...(input.data.currency !== undefined ? { currency: input.data.currency } : {}),
    ...(input.data.categoryId !== undefined
      ? {
          category: input.data.categoryId
            ? { connect: { id: input.data.categoryId } }
            : { disconnect: true },
        }
      : {}),
    ...(input.data.images !== undefined
      ? {
          images: {
            deleteMany: {},
            ...(input.data.images.length > 0
              ? {
                  create: input.data.images.map((image) => ({
                    url: image.url,
                    altText: image.altText ?? null,
                    position: image.position,
                  })),
                }
              : {}),
          },
        }
      : {}),
  };

  if (input.data.status !== undefined) {
    data.status = input.data.status;
    // The first time a product goes live it gets a publication date; later
    // transitions keep the original so "newest" ordering stays meaningful.
    if (input.data.status === "ACTIVE" && current.publishedAt === null) {
      data.publishedAt = new Date();
    }
  }

  const updated = await prisma.product.update({
    where: { id: input.id },
    data,
    select: productAdminDetailSelect,
  });

  return toAdminDetail(updated);
}

export async function deleteProduct(id: string): Promise<void> {
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!product) throw ApiError.notFound("No such product.");

  // Cart items and order lines reference variants; the database refuses the
  // delete (P2003) and normalizeError turns that into a 409 with guidance.
  await prisma.product.delete({ where: { id } });
}

export async function createVariant(input: {
  productId: string;
  data: z.output<typeof variantCreateSchema>;
}): Promise<VariantDto> {
  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    select: { id: true },
  });
  if (!product) throw ApiError.notFound("No such product.");

  const variant = await prisma.$transaction(async (tx) => {
    const row = await tx.productVariant.create({
      data: { productId: input.productId, ...variantCreateData(input.data) },
      select: {
        id: true,
        sku: true,
        priceCents: true,
        compareAtCents: true,
        stockQuantity: true,
        isActive: true,
        weightGrams: true,
        attributes: { select: { name: true, value: true, position: true }, orderBy: { position: "asc" } },
      },
    });

    if (row.stockQuantity > 0) {
      await tx.inventoryMovement.create({
        data: {
          variantId: row.id,
          delta: row.stockQuantity,
          reason: "PURCHASE",
          note: "Opening stock",
        },
      });
    }

    return row;
  });

  return { ...toVariantDto(variant), attributes: variant.attributes };
}

export async function updateVariant(input: {
  variantId: string;
  data: z.output<typeof variantUpdateSchema>;
}): Promise<VariantDto> {
  const existing = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    select: { id: true },
  });
  if (!existing) throw ApiError.notFound("No such variant.");

  // Stock is deliberately not writable here: it only moves through
  // POST /api/admin/variants/:id/inventory so every change leaves a movement.
  const variant = await prisma.productVariant.update({
    where: { id: input.variantId },
    data: {
      ...(input.data.sku !== undefined ? { sku: input.data.sku } : {}),
      ...(input.data.priceCents !== undefined ? { priceCents: input.data.priceCents } : {}),
      ...(input.data.compareAtCents !== undefined ? { compareAtCents: input.data.compareAtCents } : {}),
      ...(input.data.weightGrams !== undefined ? { weightGrams: input.data.weightGrams } : {}),
      ...(input.data.isActive !== undefined ? { isActive: input.data.isActive } : {}),
      ...(input.data.attributes !== undefined
        ? {
            attributes: {
              deleteMany: {},
              ...(input.data.attributes.length > 0
                ? {
                    create: input.data.attributes.map((attribute) => ({
                      name: attribute.name,
                      value: attribute.value,
                      position: attribute.position,
                    })),
                  }
                : {}),
            },
          }
        : {}),
    },
    select: {
      id: true,
      sku: true,
      priceCents: true,
      compareAtCents: true,
      stockQuantity: true,
      isActive: true,
      weightGrams: true,
      attributes: { select: { name: true, value: true, position: true }, orderBy: { position: "asc" } },
    },
  });

  return { ...toVariantDto(variant), attributes: variant.attributes };
}

export async function deleteVariant(variantId: string): Promise<void> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { id: true },
  });
  if (!variant) throw ApiError.notFound("No such variant.");

  await prisma.productVariant.delete({ where: { id: variantId } });
}

/**
 * Stock only ever changes here (or as a side effect of checkout/cancellation),
 * and every change writes an `inventory_movements` row. The conditional update
 * is what prevents two concurrent adjustments from overselling.
 */
export async function adjustInventory(input: {
  variantId: string;
  data: z.output<typeof inventoryAdjustSchema>;
}): Promise<{ variantId: string; stockQuantity: number; movementId: string }> {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: input.variantId },
      select: { id: true, stockQuantity: true },
    });
    if (!variant) throw ApiError.notFound("No such variant.");

    const where: Prisma.ProductVariantWhereInput = { id: input.variantId };
    if (input.data.delta < 0) where.stockQuantity = { gte: -input.data.delta };

    const updated = await tx.productVariant.updateMany({
      where,
      data: { stockQuantity: { increment: input.data.delta } },
    });

    if (updated.count === 0) {
      throw ApiError.conflict("This adjustment would take stock below zero.", {
        details: { stockQuantity: variant.stockQuantity, delta: input.data.delta },
      });
    }

    const movement = await tx.inventoryMovement.create({
      data: {
        variantId: input.variantId,
        delta: input.data.delta,
        reason: input.data.reason,
        note: input.data.note ?? null,
      },
      select: { id: true },
    });

    return {
      variantId: input.variantId,
      stockQuantity: variant.stockQuantity + input.data.delta,
      movementId: movement.id.toString(),
    };
  });
}

/** Walks up the tree so a category can never become its own ancestor. */
async function assertCategoryParent(categoryId: string | null, parentId: string | null): Promise<void> {
  if (!parentId) return;
  if (categoryId && parentId === categoryId) {
    throw ApiError.unprocessable("A category cannot be its own parent.");
  }

  let cursor: string | null = parentId;
  let depth = 0;

  while (cursor && depth < 20) {
    if (categoryId && cursor === categoryId) {
      throw ApiError.unprocessable("That would create a cycle in the category tree.");
    }

    const row: { parentId: string | null } | null = await prisma.category.findUnique({
      where: { id: cursor },
      select: { parentId: true },
    });

    if (!row) throw ApiError.unprocessable("The parent category does not exist.");

    cursor = row.parentId;
    depth += 1;
  }
}

export async function createCategory(
  input: z.output<typeof categoryCreateSchema>,
): Promise<{ id: string; slug: string; name: string; parentId: string | null; sortOrder: number }> {
  await assertCategoryParent(null, input.parentId ?? null);

  return prisma.category.create({
    data: {
      slug: input.slug,
      name: input.name,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder,
    },
    select: { id: true, slug: true, name: true, parentId: true, sortOrder: true },
  });
}

export async function updateCategory(input: {
  id: string;
  data: z.output<typeof categoryUpdateSchema>;
}): Promise<{ id: string; slug: string; name: string; parentId: string | null; sortOrder: number }> {
  const existing = await prisma.category.findUnique({ where: { id: input.id }, select: { id: true } });
  if (!existing) throw ApiError.notFound("No such category.");

  if (input.data.parentId !== undefined) {
    await assertCategoryParent(input.id, input.data.parentId ?? null);
  }

  return prisma.category.update({
    where: { id: input.id },
    data: {
      ...(input.data.slug !== undefined ? { slug: input.data.slug } : {}),
      ...(input.data.name !== undefined ? { name: input.data.name } : {}),
      ...(input.data.parentId !== undefined ? { parentId: input.data.parentId ?? null } : {}),
      ...(input.data.sortOrder !== undefined ? { sortOrder: input.data.sortOrder } : {}),
    },
    select: { id: true, slug: true, name: true, parentId: true, sortOrder: true },
  });
}

export async function deleteCategory(id: string): Promise<void> {
  const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw ApiError.notFound("No such category.");

  // Children are re-parented (ON DELETE SET NULL) and products are detached.
  await prisma.category.delete({ where: { id } });
}

const adminReviewSelect = {
  id: true,
  productId: true,
  rating: true,
  title: true,
  body: true,
  status: true,
  createdAt: true,
  product: { select: { slug: true, title: true } },
  user: { select: { fullName: true, email: true } },
} satisfies Prisma.ReviewSelect;

export async function listReviewsForAdmin(query: {
  page: number;
  limit: number;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  productId?: string;
}): Promise<{ items: AdminReviewDto[]; meta: PaginationMeta }> {
  const where: Prisma.ReviewWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.productId) where.productId = query.productId;

  const window = pageWindow(query);
  const [rows, total] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: window.skip,
      take: window.take,
      select: adminReviewSelect,
    }),
    prisma.review.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      productId: row.productId,
      productSlug: row.product.slug,
      productTitle: row.product.title,
      rating: row.rating,
      title: row.title,
      body: row.body,
      status: row.status,
      createdAt: row.createdAt,
      author: row.user
        ? { displayName: toDisplayName(row.user.fullName), email: row.user.email }
        : null,
    })),
    meta: paginationMeta({ page: query.page, limit: query.limit, total }),
  };
}

export async function moderateReview(input: {
  reviewId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}): Promise<AdminReviewDto> {
  const existing = await prisma.review.findUnique({
    where: { id: input.reviewId },
    select: { id: true },
  });
  if (!existing) throw ApiError.notFound("No such review.");

  const row = await prisma.review.update({
    where: { id: input.reviewId },
    data: { status: input.status },
    select: adminReviewSelect,
  });

  return {
    id: row.id,
    productId: row.productId,
    productSlug: row.product.slug,
    productTitle: row.product.title,
    rating: row.rating,
    title: row.title,
    body: row.body,
    status: row.status,
    createdAt: row.createdAt,
    author: row.user
      ? { displayName: toDisplayName(row.user.fullName), email: row.user.email }
      : null,
  };
}
