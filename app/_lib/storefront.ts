import { cacheLife } from "next/cache";
import { ApiError } from "@/server/http/errors";
import { log } from "@/server/logger";
import {
  getProductBySlug,
  listCategories,
  listProductReviews,
  listProducts,
  type CategoryNode,
  type ReviewDto,
} from "@/server/modules/catalog/service";
import type {
  ProductDetailDto,
  ProductSummaryDto,
} from "@/server/modules/catalog/serializers";
import type { Product } from "./catalog";

export type Catalogue = {
  products: Product[];
  categories: CategoryNode[];
  pageError: boolean;
};

export type ProductPageData = {
  product: Product;
  variants: ProductDetailDto["variants"];
  reviews: ReviewDto[];
};

type Presentation = Pick<Product, "color" | "height" | "bulb" | "glyph" | "stem">;

/** Visual details until the model registry owns them; commercial data comes from Prisma. */
const presentation: Record<string, Presentation> = {
  "arc-desk-lamp": { color: "#c9762f", height: "54 cm", bulb: "E14, 5 W warm LED included", glyph: "upright", stem: 0.62 },
  "dusk-pendant": { color: "#b98c4e", height: "28 cm shade, 2.4 m cord", bulb: "E27, 7 W dimmable", glyph: "hanging", stem: 0.55 },
  "ember-floor-lamp": { color: "#a4552a", height: "162 cm", bulb: "E27, 9 W warm LED included", glyph: "upright", stem: 0.78 },
  "halo-table-lamp": { color: "#b8b2a4", height: "38 cm", bulb: "E14, 4 W warm LED included", glyph: "upright", stem: 0.42 },
  "line-sconce": { color: "#6e7a72", height: "46 cm", bulb: "Integrated 6 W LED, 2700 K", glyph: "wall", stem: 0.5 },
  "lantern-portable": { color: "#c4a57a", height: "22 cm", bulb: "Integrated, 40 hours per charge", glyph: "upright", stem: 0.3 },
  "column-floor-lamp": { color: "#8a6a4b", height: "148 cm", bulb: "E27, 7 W dimmable", glyph: "upright", stem: 0.7 },
  "moon-pendant": { color: "#9aa3a8", height: "42 cm diameter", bulb: "E27, 7 W dimmable", glyph: "hanging", stem: 0.62 },
};

const fallbackPresentation: Presentation = {
  color: "#8a6a4b",
  height: "Dimensions available on request",
  bulb: "See the care notes supplied with the piece",
  glyph: "upright",
  stem: 0.5,
};

function finish(variant: ProductSummaryDto["variants"][number] | undefined): string {
  return variant?.attributes?.find((attribute) => attribute.name === "Finish")?.value ??
    "Made in the Vesper workshop";
}

export function toStorefrontProduct(product: ProductDetailDto | ProductSummaryDto): Product {
  const variant = product.variants.find((item) => item.priceCents === product.basePriceCents) ?? product.variants[0];
  const [summary = "", ...rest] = "description" in product ? product.description.split("\n\n") : [""];

  return {
    slug: product.slug,
    name: product.title,
    category: (product.category?.slug ?? "desk") as Product["category"],
    priceCents: product.basePriceCents,
    ...presentation[product.slug] ?? fallbackPresentation,
    finish: finish(variant),
    summary,
    detail: rest.join("\n\n"),
  };
}

async function readCatalogue(category?: string): Promise<Omit<Catalogue, "pageError">> {
  "use cache";
  cacheLife("minutes");

  const [page, categories] = await Promise.all([
    listProducts({ page: 1, limit: 100, sort: "newest", category }),
    listCategories(),
  ]);

  return {
    products: page.items.map(toStorefrontProduct),
    // The tree's roots are the top-level categories; `items` is flat.
    categories: categories.tree,
  };
}

export async function getCatalogue(category?: string): Promise<Catalogue> {
  try {
    return { ...await readCatalogue(category), pageError: false };
  } catch (error) {
    log("error", "storefront.catalogue_unavailable", { error });
    return { products: [], categories: [], pageError: true };
  }
}

async function readProduct(slug: string): Promise<ProductPageData> {
  "use cache";
  cacheLife("minutes");

  const [product, reviews] = await Promise.all([
    getProductBySlug(slug),
    listProductReviews(slug, { page: 1, limit: 20, sort: "newest" }),
  ]);

  return { product: toStorefrontProduct(product), variants: product.variants, reviews: reviews.items };
}

/** A missing piece is a 404; an unavailable database is an honest service error. */
export async function getStorefrontProduct(slug: string): Promise<ProductPageData> {
  try {
    return await readProduct(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) throw error;
    log("error", "storefront.product_unavailable", { error, slug });
    throw new Error("The catalogue is temporarily unavailable.", { cause: error });
  }
}

export const categoryOptions = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price, low to high" },
  { value: "price_desc", label: "Price, high to low" },
  { value: "title_asc", label: "Name, A to Z" },
] as const;
