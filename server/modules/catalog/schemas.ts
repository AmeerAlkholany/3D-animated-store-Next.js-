import { z } from "zod";
import { env } from "../../env";
import { paginationQuery } from "../../http/pagination";
import {
  booleanQuerySchema,
  centsSchema,
  currencySchema,
  positiveCentsSchema,
  slugSchema,
  sortOrderSchema,
  uuidSchema,
} from "../../validation/common";

const priceRangeGuard = <T extends { minPriceCents?: number; maxPriceCents?: number }>(value: T) =>
  value.minPriceCents === undefined ||
  value.maxPriceCents === undefined ||
  value.minPriceCents <= value.maxPriceCents;

export const productListQuery = paginationQuery
  .extend({
    category: z.string().trim().min(1).max(80).optional(),
    q: z.string().trim().min(1).max(120).optional(),
    minPriceCents: z.coerce.number().int().min(0).optional(),
    maxPriceCents: z.coerce.number().int().min(0).optional(),
    inStock: booleanQuerySchema.optional(),
    sort: z.enum(["newest", "price_asc", "price_desc", "title_asc", "title_desc"]).default("newest"),
  })
  .refine(priceRangeGuard, {
    message: "minPriceCents must not be greater than maxPriceCents.",
    path: ["minPriceCents"],
  });

export type ProductListQuery = z.output<typeof productListQuery>;

export const reviewListQuery = paginationQuery.extend({
  sort: z.enum(["newest", "highest", "lowest"]).default("newest"),
});

export type ReviewListQuery = z.output<typeof reviewListQuery>;

export const reviewCreateSchema = z.object({
  rating: z.number().int().min(1, "Rate between 1 and 5.").max(5, "Rate between 1 and 5."),
  title: z.string().trim().max(120).nullish(),
  body: z.string().trim().min(10, "Write at least 10 characters.").max(5_000),
});

export const reviewUpdateSchema = z
  .object({
    rating: z.number().int().min(1).max(5).optional(),
    title: z.string().trim().max(120).nullish(),
    body: z.string().trim().min(10).max(5_000).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Send at least one field to update.",
  });

export const reviewModerateSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
});

export const adminReviewListQuery = paginationQuery.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  productId: uuidSchema.optional(),
});

const variantAttributeSchema = z.object({
  name: z.string().trim().min(1).max(40),
  value: z.string().trim().min(1).max(80),
  position: z.number().int().min(0).max(100).default(0),
});

export const variantCreateSchema = z
  .object({
    sku: z.string().trim().min(1).max(64),
    priceCents: centsSchema,
    compareAtCents: positiveCentsSchema.nullish(),
    stockQuantity: z.number().int().min(0).max(1_000_000).default(0),
    weightGrams: z.number().int().min(0).max(1_000_000).nullish(),
    isActive: z.boolean().default(true),
    attributes: z.array(variantAttributeSchema).max(10).default([]),
  })
  .refine(
    (value) => new Set(value.attributes.map((attribute) => attribute.name)).size === value.attributes.length,
    { message: "Attribute names must be unique within a variant.", path: ["attributes"] },
  );

export const variantUpdateSchema = z.object({
  sku: z.string().trim().min(1).max(64).optional(),
  priceCents: centsSchema.optional(),
  compareAtCents: positiveCentsSchema.nullish(),
  weightGrams: z.number().int().min(0).max(1_000_000).nullish(),
  isActive: z.boolean().optional(),
  attributes: z.array(variantAttributeSchema).max(10).optional(),
});

export const inventoryAdjustSchema = z.object({
  /** Signed change: negative removes stock, positive adds it. Never zero. */
  delta: z.number().int().min(-1_000_000).max(1_000_000).refine((value) => value !== 0, {
    message: "delta cannot be zero.",
  }),
  reason: z.enum(["PURCHASE", "RETURN", "ADJUSTMENT", "RESTOCK"]),
  note: z.string().trim().max(500).nullish(),
});

const productImageSchema = z.object({
  url: z.string().trim().url("Enter a valid URL.").max(1_000),
  altText: z.string().trim().max(200).nullish(),
  position: z.number().int().min(0).max(100).default(0),
});

export const productCreateSchema = z
  .object({
    slug: slugSchema,
    title: z.string().trim().min(1).max(200),
    categoryId: uuidSchema.nullish(),
    description: z.string().trim().max(20_000).default(""),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
    basePriceCents: centsSchema,
    currency: currencySchema.default(env.DEFAULT_CURRENCY),
    images: z.array(productImageSchema).max(12).default([]),
    variants: z.array(variantCreateSchema).min(1, "A product needs at least one variant.").max(50),
  })
  .refine(
    (value) => new Set(value.images.map((image) => image.position)).size === value.images.length,
    { message: "Image positions must be unique.", path: ["images"] },
  )
  .refine((value) => new Set(value.variants.map((variant) => variant.sku)).size === value.variants.length, {
    message: "Variant SKUs must be unique.",
    path: ["variants"],
  });

export const productUpdateSchema = z
  .object({
    slug: slugSchema.optional(),
    title: z.string().trim().min(1).max(200).optional(),
    categoryId: uuidSchema.nullish(),
    description: z.string().trim().max(20_000).optional(),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
    basePriceCents: centsSchema.optional(),
    currency: currencySchema.optional(),
    /** When present, replaces the whole image set. */
    images: z.array(productImageSchema).max(12).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Send at least one field to update.",
  });

export const categoryCreateSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(1).max(120),
  parentId: uuidSchema.nullish(),
  sortOrder: sortOrderSchema.default(0),
});

export const categoryUpdateSchema = z
  .object({
    slug: slugSchema.optional(),
    name: z.string().trim().min(1).max(120).optional(),
    parentId: uuidSchema.nullish(),
    sortOrder: sortOrderSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Send at least one field to update.",
  });


export const adminProductListQuery = paginationQuery.extend({
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  q: z.string().trim().min(1).max(120).optional(),
  sort: z.enum(["newest", "oldest", "title_asc", "price_asc", "price_desc"]).default("newest"),
});

export type AdminProductListQuery = z.output<typeof adminProductListQuery>;
