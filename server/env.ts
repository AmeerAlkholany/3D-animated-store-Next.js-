import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("production"),
  DATABASE_URL: z.string().min(1).optional(),
  AUTH_SECRET: z.string().min(32).optional(),
  AUTH_ISSUER: z.string().min(1).default("vesper-api"),
  AUTH_AUDIENCE: z.string().min(1).default("vesper-web"),
  AUTH_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(900),
  AUTH_REFRESH_TTL_SECONDS: z.coerce.number().int().min(3_600).max(31_536_000).default(2_592_000),
  ADMIN_EMAILS: z.string().default(""),
  DEFAULT_CURRENCY: z.string().trim().length(3).default("EUR"),
  SHIPPING_FLAT_CENTS: z.coerce.number().int().min(0).default(990),
  FREE_SHIPPING_THRESHOLD_CENTS: z.coerce.number().int().min(0).default(15_000),
  TAX_RATE_BPS: z.coerce.number().int().min(0).max(10_000).default(0),
});

// An empty value (`AUTH_SECRET=""` in a copied .env file) means "not set", not an invalid secret.
const source = Object.fromEntries(
  Object.entries(process.env).map(([key, value]) => [key, value === "" ? undefined : value]),
);

const parsed = envSchema.safeParse(source);

if (!parsed.success) {
  const detail = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration — ${detail}`);
}

export const env = parsed.data;

/** Emails that hold the admin role, lowercased. */
export const adminEmails: ReadonlySet<string> = new Set(
  env.ADMIN_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

/**
 * The JWT signing key. Reading it lazily keeps the storefront (static pages,
 * catalogue reads) working on a deployment that has not configured auth yet;
 * only the auth endpoints then fail, with a clear message.
 */
export function authSecret(): string {
  if (!env.AUTH_SECRET) {
    throw new Error(
      "AUTH_SECRET is not set. Generate one with `node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"`.",
    );
  }
  return env.AUTH_SECRET;
}

export function hasAuthSecret(): boolean {
  return Boolean(env.AUTH_SECRET);
}
