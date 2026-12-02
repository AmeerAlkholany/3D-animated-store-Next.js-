import { z } from "zod";
import { addressInputSchema, uuidSchema } from "../../validation/common";

export const addressCreateSchema = addressInputSchema.extend({
  isDefaultShipping: z.boolean().default(false),
  isDefaultBilling: z.boolean().default(false),
});

export const addressUpdateSchema = addressInputSchema
  .partial()
  .extend({
    isDefaultShipping: z.boolean().optional(),
    isDefaultBilling: z.boolean().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Send at least one field to update.",
  });

export const wishlistAddSchema = z.object({
  productId: uuidSchema,
});
