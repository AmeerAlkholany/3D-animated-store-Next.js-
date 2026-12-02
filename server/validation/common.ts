import { z } from "zod";

/** Emails are stored and compared lowercased, matching `users_email_unique` on lower(email). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, "Enter a valid email address.")
  .max(254, "Enter a valid email address.")
  .email("Enter a valid email address.");

export const uuidSchema = z.string().uuid("Expected a UUID.");

export const centsSchema = z
  .number()
  .int("Amounts are integer cents.")
  .min(0, "Amounts cannot be negative.")
  .max(100_000_000, "Amount is too large.");

export const positiveCentsSchema = centsSchema.min(1, "Amount must be greater than zero.");

export const booleanQuerySchema = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");

export const countryCodeSchema = z
  .string()
  .trim()
  .length(2, "Use a two-letter country code.")
  .regex(/^[A-Za-z]{2}$/, "Use a two-letter country code.")
  .transform((value) => value.toUpperCase());

export const currencySchema = z
  .string()
  .trim()
  .length(3, "Use a three-letter currency code.")
  .regex(/^[A-Za-z]{3}$/, "Use a three-letter currency code.")
  .transform((value) => value.toUpperCase());

export const postalCodeSchema = z.string().trim().min(2).max(16);

export const addressInputSchema = z.object({
  label: z.string().trim().max(40).nullish(),
  recipient: z.string().trim().min(2).max(120),
  line1: z.string().trim().min(3).max(180),
  line2: z.string().trim().max(180).nullish(),
  city: z.string().trim().min(1).max(120),
  region: z.string().trim().max(120).nullish(),
  postalCode: postalCodeSchema,
  countryCode: countryCodeSchema,
});

export type AddressInput = z.output<typeof addressInputSchema>;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens.");

export const sortOrderSchema = z.coerce.number().int().min(-1_000).max(1_000);
