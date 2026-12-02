import { z } from "zod";
import { MAX_LINE_QUANTITY } from "../../pricing";
import { uuidSchema } from "../../validation/common";

export const addCartItemSchema = z.object({
  variantId: uuidSchema,
  quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY),
});
