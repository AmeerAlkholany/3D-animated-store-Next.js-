import { z } from "zod";
import type { PaginationMeta } from "./response";

/** Re-exported so pagination consumers import the type from one place. */
export type { PaginationMeta } from "./response";

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1, "Page starts at 1.").default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** Translates 1-based page numbers into Prisma's skip/take. */
export function pageWindow(input: { page: number; limit: number }) {
  return {
    page: input.page,
    limit: input.limit,
    skip: (input.page - 1) * input.limit,
    take: input.limit,
  };
}

export function paginationMeta(input: { page: number; limit: number; total: number }): PaginationMeta {
  const { page, limit, total } = input;
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;

  return {
    page,
    limit,
    total,
    totalPages,
    hasMore: page * limit < total,
  };
}
