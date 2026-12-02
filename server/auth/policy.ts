import { adminEmails } from "../env";

export const ROLES = ["customer", "admin"] as const;

export type Role = (typeof ROLES)[number];

/**
 * The schema has no role column, and the brief allows one only where the design
 * genuinely needs it, so the admin role is a deployment allowlist here. Swapping
 * this for a `users.role` column later means changing only this file.
 */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails.has(email.trim().toLowerCase());
}

export function rolesForEmail(email: string | null | undefined): Role[] {
  return isAdminEmail(email) ? ["admin", "customer"] : ["customer"];
}
