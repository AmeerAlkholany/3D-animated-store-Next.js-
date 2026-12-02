import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { ApiError } from "../http/errors";

const COST = 12;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores anything past 72 bytes

export function assertPasswordAcceptable(password: string): void {
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    throw ApiError.unprocessable("Password is too long: 72 bytes maximum.");
  }
}

export async function hashPassword(password: string): Promise<string> {
  assertPasswordAcceptable(password);
  return bcrypt.hash(password, COST);
}

/**
 * Verifies a password. A missing hash still costs one comparison so that
 * "no such account" and "wrong password" take the same time to answer.
 */
export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) {
    await burnPasswordTime(password);
    return false;
  }

  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | null = null;

/** Equalises timing on the "no such account" path. */
export async function burnPasswordTime(password: string): Promise<void> {
  try {
    dummyHash ??= bcrypt.hash(randomUUID(), COST);
    const hash = await dummyHash;
    await bcrypt.compare(password, hash);
  } catch {
    // A timing detail is not worth failing the request over.
  }
}
