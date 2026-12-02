import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "../../http/errors";
import { pageWindow, paginationMeta, type PaginationMeta } from "../../http/pagination";
import type { PaginationMeta as Meta } from "../../http/response";
import type { Principal } from "../../auth/guard";
import type { ReviewListQuery } from "./schemas";
import {
  productDetailSelect,
  productListSelect,
  toDisplayName,
  toProductSummary,
  toRatingSummary,
  type ProductDetailDto,
  type ProductSummaryDto,
} from "./serializers";

export type CategoryNode = {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  productCount: number;
  children: CategoryNode[];
};

export type ReviewDto = {
  id: string;
  productId: string;
  rating: number;
  title: string | null;
  body: string;
  status: string;
  createdAt: Date;
  author: { displayName: string } | null;
};

const reviewSelect = {
  id: true,
  productId: true,
  rating: true,
  title: true,
  body: true,
  status: true,
  createdAt: true,
  user: { select: { fullName: true } },
} satisfies Prisma.ReviewSelect;

type ReviewRow = Prisma.ReviewGetPayload<{ select: typeof reviewSelect }>;

function toReviewDto(row: ReviewRow): ReviewDto {
  return {
    id: row.id,
    productId: row.productId,
    rating: row.rating,
    title: row.title,
    body: row.body,
    status: row.status,
    createdAt: row.createdAt,
    author: row.user ? { displayName: toDisplayName(row.user.fullName) } : null,
  };
}

function productOrderBy(sort: string): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ basePriceCents: "asc" }, { title: "asc" }];
    case "price_desc":
      return [{ basePriceCents: "desc" }, { title: "asc" }];
    case "title_asc":
      return [{ title: "asc" }];
    case "title_desc":
      return [{ title: "desc" }];
    default:
      // Newest first, with a stable tie-breaker so pages never shuffle.
      return [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }];
  }
}

/** Only ACTIVE products are ever reachable from the public catalogue. */
function buildPublicProductWhere(input: {
  category?: string;
  q?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  inStock?: boolean;
}): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { status: "ACTIVE" };

  if (input.category) where.category = { slug: input.category };

  if (input.q) {
    where.OR = [
      { title: { contains: input.q, mode: "insensitive" } },
      { description: { contains: input.q, mode: "insensitive" } },
    ];
  }

  const priceFilter: Prisma.IntFilter = {};
  if (input.minPriceCents !== undefined) priceFilter.gte = input.minPriceCents;
  if (input.maxPriceCents !== undefined) priceFilter.lte = input.maxPriceCents;

  const variantFilter: Prisma.ProductVariantWhereInput = { isActive: true };
  if (Object.keys(priceFilter).length > 0) variantFilter.priceCents = priceFilter;
  if (input.inStock) variantFilter.stockQuantity = { gt: 0 };

  if (Object.keys(variantFilter).length > 1) where.variants = { some: variantFilter };

  return where;
}

export async function listProducts(query: {
  page: number;
  limit: number;
  sort: string;
  category?: string;
  q?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  inStock?: boolean;
}): Promise<{ items: ProductSummaryDto[]; meta: PaginationMeta }> {
  const where = buildPublicProductWhere(query);
  const window = pageWindow(query);

  // One round trip for the page and the count.
  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: productOrderBy(query.sort),
      skip: window.skip,
      take: window.take,
      select: productListSelect,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: rows.map(toProductSummary),
    meta: paginationMeta({ page: query.page, limit: query.limit, total }),
  };
}

export async function getProductBySlug(slug: string): Promise<ProductDetailDto> {
  const row = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE" },
    select: productDetailSelect,
  });

  if (!row) throw ApiError.notFound("No such product.");

  const rating = await prisma.review.aggregate({
    where: { productId: row.id, status: "APPROVED" },
    _avg: { rating: true },
    _count: { _all: true },
  });

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    status: row.status,
    basePriceCents: row.basePriceCents,
    currency: row.currency,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    category: row.category,
    images: row.images,
    variants: row.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      priceCents: variant.priceCents,
      compareAtCents: variant.compareAtCents,
      stockQuantity: variant.stockQuantity,
      inStock: variant.stockQuantity > 0 && variant.isActive,
      isActive: variant.isActive,
      weightGrams: variant.weightGrams,
      attributes: variant.attributes,
    })),
    rating: toRatingSummary(rating._avg.rating, rating._count._all),
  };
}

/**
 * Flat list plus a tree. Two queries' worth of data, assembled once in memory:
 * a recursive CTE would save nothing at this catalogue's size.
 */
export async function listCategories(): Promise<{ items: CategoryNode[]; tree: CategoryNode[] }> {
  const rows = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      parentId: true,
      sortOrder: true,
      _count: { select: { products: { where: { status: "ACTIVE" } } } },
    },
  });

  const nodes = new Map<string, CategoryNode & { parentId: string | null }>();
  for (const row of rows) {
    nodes.set(row.id, {
      id: row.id,
      slug: row.slug,
      name: row.name,
      sortOrder: row.sortOrder,
      productCount: row._count.products,
      children: [],
      parentId: row.parentId,
    });
  }

  const tree: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else tree.push(node);
  }

  const items = [...nodes.values()].map(({ parentId: _parentId, ...node }) => node);

  return { items, tree };
}

export async function listProductReviews(
  slug: string,
  query: ReviewListQuery,
): Promise<{ items: ReviewDto[]; meta: Meta }> {
  const product = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE" },
    select: { id: true },
  });

  if (!product) throw ApiError.notFound("No such product.");

  const where: Prisma.ReviewWhereInput = { productId: product.id, status: "APPROVED" };
  const orderBy: Prisma.ReviewOrderByWithRelationInput =
    query.sort === "highest"
      ? { rating: "desc" }
      : query.sort === "lowest"
        ? { rating: "asc" }
        : { createdAt: "desc" };

  const window = pageWindow(query);
  const [rows, total] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      orderBy: [orderBy, { id: "asc" }],
      skip: window.skip,
      take: window.take,
      select: reviewSelect,
    }),
    prisma.review.count({ where }),
  ]);

  return {
    items: rows.map(toReviewDto),
    meta: paginationMeta({ page: query.page, limit: query.limit, total }),
  };
}

export async function createProductReview(input: {
  slug: string;
  principal: Principal;
  rating: number;
  title: string | null;
  body: string;
}): Promise<ReviewDto> {
  const product = await prisma.product.findFirst({
    where: { slug: input.slug, status: "ACTIVE" },
    select: { id: true },
  });

  if (!product) throw ApiError.notFound("No such product.");

  const existing = await prisma.review.findUnique({
    where: { productId_userId: { productId: product.id, userId: input.principal.userId } },
    select: { id: true, status: true },
  });

  if (existing) {
    throw ApiError.conflict("You have already reviewed this piece.", {
      details: { reviewId: existing.id, status: existing.status },
    });
  }

  // New and edited reviews wait for moderation, matching the schema default.
  const row = await prisma.review.create({
    data: {
      productId: product.id,
      userId: input.principal.userId,
      rating: input.rating,
      title: input.title,
      body: input.body,
      status: "PENDING",
    },
    select: reviewSelect,
  });

  return toReviewDto(row);
}

/** Reviews are public content, so a wrong owner is a 403 rather than a 404. */
async function loadOwnedReview(reviewId: string, principal: Principal): Promise<{ id: string }> {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { id: true, userId: true },
  });

  if (!review) throw ApiError.notFound("No such review.");
  if (review.userId !== principal.userId) {
    throw ApiError.forbidden("You can only change your own review.");
  }

  return review;
}

export async function updateProductReview(input: {
  reviewId: string;
  principal: Principal;
  data: { rating?: number; title?: string | null; body?: string };
}): Promise<ReviewDto> {
  await loadOwnedReview(input.reviewId, input.principal);

  const row = await prisma.review.update({
    where: { id: input.reviewId },
    data: {
      ...(input.data.rating !== undefined ? { rating: input.data.rating } : {}),
      ...(input.data.title !== undefined ? { title: input.data.title } : {}),
      ...(input.data.body !== undefined ? { body: input.data.body } : {}),
      // An edited review has to be looked at again.
      status: "PENDING",
    },
    select: reviewSelect,
  });

  return toReviewDto(row);
}

export async function deleteProductReview(input: {
  reviewId: string;
  principal: Principal;
}): Promise<void> {
  const review = await prisma.review.findUnique({
    where: { id: input.reviewId },
    select: { id: true, userId: true },
  });

  if (!review) throw ApiError.notFound("No such review.");

  if (review.userId !== input.principal.userId && !input.principal.isAdmin) {
    throw ApiError.forbidden("You can only delete your own review.");
  }

  await prisma.review.delete({ where: { id: review.id } });
}

export async function listMyReviews(principal: Principal): Promise<ReviewDto[]> {
  const rows = await prisma.review.findMany({
    where: { userId: principal.userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: reviewSelect,
  });

  return rows.map(toReviewDto);
}
