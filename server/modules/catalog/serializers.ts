import type { Prisma } from "@prisma/client";

/**
 * Shared Prisma selections and the response shapes built from them. Every read
 * in the API goes through one of these, so no endpoint can accidentally select
 * a password hash or an internal column.
 */

export const productImageSelect = {
  id: true,
  url: true,
  altText: true,
  position: true,
} satisfies Prisma.ProductImageSelect;

export const variantSummarySelect = {
  id: true,
  sku: true,
  priceCents: true,
  compareAtCents: true,
  stockQuantity: true,
  isActive: true,
  weightGrams: true,
} satisfies Prisma.ProductVariantSelect;

export const variantAttributeSelect = {
  name: true,
  value: true,
  position: true,
} satisfies Prisma.VariantAttributeSelect;

export const productListSelect = {
  id: true,
  slug: true,
  title: true,
  status: true,
  basePriceCents: true,
  currency: true,
  publishedAt: true,
  category: { select: { id: true, slug: true, name: true } },
  images: { select: productImageSelect, orderBy: { position: "asc" }, take: 1 },
  variants: {
    where: { isActive: true },
    orderBy: [{ priceCents: "asc" }, { sku: "asc" }],
    select: variantSummarySelect,
  },
} satisfies Prisma.ProductSelect;

export const productDetailSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  status: true,
  basePriceCents: true,
  currency: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, slug: true, name: true } },
  images: { select: productImageSelect, orderBy: { position: "asc" } },
  variants: {
    where: { isActive: true },
    orderBy: [{ priceCents: "asc" }, { sku: "asc" }],
    select: {
      ...variantSummarySelect,
      attributes: { select: variantAttributeSelect, orderBy: { position: "asc" } },
    },
  },
} satisfies Prisma.ProductSelect;

export const productAdminListSelect = {
  id: true,
  slug: true,
  title: true,
  status: true,
  basePriceCents: true,
  currency: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, slug: true, name: true } },
  images: { select: productImageSelect, orderBy: { position: "asc" }, take: 1 },
  _count: { select: { variants: true, reviews: true } },
} satisfies Prisma.ProductSelect;

export const productAdminDetailSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  status: true,
  basePriceCents: true,
  currency: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, slug: true, name: true } },
  images: { select: productImageSelect, orderBy: { position: "asc" } },
  variants: {
    orderBy: [{ priceCents: "asc" }, { sku: "asc" }],
    select: {
      ...variantSummarySelect,
      createdAt: true,
      updatedAt: true,
      attributes: { select: variantAttributeSelect, orderBy: { position: "asc" } },
    },
  },
  _count: { select: { reviews: true } },
} satisfies Prisma.ProductSelect;

export type ProductListRow = Prisma.ProductGetPayload<{ select: typeof productListSelect }>;
export type ProductDetailRow = Prisma.ProductGetPayload<{ select: typeof productDetailSelect }>;
export type ProductAdminListRow = Prisma.ProductGetPayload<{ select: typeof productAdminListSelect }>;
export type ProductAdminDetailRow = Prisma.ProductGetPayload<{ select: typeof productAdminDetailSelect }>;

export type CategoryRef = { id: string; slug: string; name: string };

export type VariantAttributeDto = { name: string; value: string; position: number };

export type VariantDto = {
  id: string;
  sku: string;
  priceCents: number;
  compareAtCents: number | null;
  stockQuantity: number;
  inStock: boolean;
  isActive: boolean;
  weightGrams: number | null;
  attributes?: VariantAttributeDto[];
};

export type ProductImageDto = {
  id: string;
  url: string;
  altText: string | null;
  position: number;
};

export type ProductSummaryDto = {
  id: string;
  slug: string;
  title: string;
  status: string;
  basePriceCents: number;
  currency: string;
  publishedAt: Date | null;
  category: CategoryRef | null;
  image: { url: string; altText: string | null } | null;
  variants: VariantDto[];
  inStock: boolean;
};

export type RatingSummary = { average: number | null; count: number };

export type ProductDetailDto = {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: string;
  basePriceCents: number;
  currency: string;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  category: CategoryRef | null;
  images: ProductImageDto[];
  variants: VariantDto[];
  rating: RatingSummary;
};

export function toVariantDto(row: {
  id: string;
  sku: string;
  priceCents: number;
  compareAtCents: number | null;
  stockQuantity: number;
  isActive: boolean;
  weightGrams: number | null;
  attributes?: VariantAttributeDto[];
}): VariantDto {
  return {
    id: row.id,
    sku: row.sku,
    priceCents: row.priceCents,
    compareAtCents: row.compareAtCents,
    stockQuantity: row.stockQuantity,
    inStock: row.stockQuantity > 0 && row.isActive,
    isActive: row.isActive,
    weightGrams: row.weightGrams,
    ...(row.attributes ? { attributes: row.attributes } : {}),
  };
}

export function toProductSummary(row: ProductListRow): ProductSummaryDto {
  const variants = row.variants.map(toVariantDto);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    basePriceCents: row.basePriceCents,
    currency: row.currency,
    publishedAt: row.publishedAt,
    category: row.category,
    image: row.images[0] ? { url: row.images[0].url, altText: row.images[0].altText } : null,
    variants,
    inStock: variants.some((variant) => variant.inStock),
  };
}

export function toRatingSummary(average: number | null, count: number): RatingSummary {
  return {
    average: average === null ? null : Math.round(average * 10) / 10,
    count,
  };
}

/** "Marie Lefèvre" -> "Marie L." — reviews are public, full names are not. */
export function toDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Customer";
  if (parts.length === 1) return parts[0];

  const last = parts[parts.length - 1];
  return `${parts[0]} ${last.charAt(0).toUpperCase()}.`;
}
