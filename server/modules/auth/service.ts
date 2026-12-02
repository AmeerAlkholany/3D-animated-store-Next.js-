import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "../../http/errors";
import { hashPassword, verifyPassword } from "../../auth/password";
import { rolesForEmail, type Role } from "../../auth/policy";
import {
  issueSession,
  listSessions,
  pruneExpiredSessions,
  revokeAllSessions,
  revokeSession,
  rotateSession,
  type ClientMeta,
  type SessionSummary,
  type SessionTokens,
} from "../../auth/session";
import type { Principal } from "../../auth/guard";
import { mergeGuestCart } from "../cart/service";
import type { changePasswordSchema, loginSchema, registerSchema } from "./schemas";

export type PublicUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  roles: Role[];
};

const publicUserSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;

type PublicUserRow = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  emailVerifiedAt: Date | null;
  createdAt: Date;
};

export function toPublicUser(user: PublicUserRow): PublicUser {
  return { ...user, roles: rolesForEmail(user.email) };
}

export type AuthResult = {
  user: PublicUser;
  tokens: SessionTokens;
};

/**
 * Registration. The pre-check gives a clear error for the common case; a race
 * between two signups lands on the unique index and becomes the same 409.
 */
export async function registerUser(input: {
  data: z.output<typeof registerSchema>;
  meta: ClientMeta;
  guestToken: string | null;
}): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.data.email },
    select: { id: true },
  });

  if (existing) throw ApiError.conflict("An account with this email already exists.");

  const passwordHash = await hashPassword(input.data.password);

  const user = await prisma.user.create({
    data: {
      email: input.data.email,
      passwordHash,
      fullName: input.data.fullName,
      phone: input.data.phone ?? null,
    },
    select: publicUserSelect,
  });

  const tokens = await issueSession({ userId: user.id, email: user.email, meta: input.meta });

  // Anything the visitor put in a guest cart follows them into the account.
  await mergeGuestCart(input.guestToken, user.id);

  return { user: toPublicUser(user), tokens };
}

export async function loginUser(input: {
  data: z.output<typeof loginSchema>;
  meta: ClientMeta;
  guestToken: string | null;
}): Promise<AuthResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.data.email },
    select: { ...publicUserSelect, passwordHash: true },
  });

  const passwordMatches = await verifyPassword(input.data.password, user?.passwordHash ?? null);

  // One message for both failures: it must not reveal which emails have accounts.
  if (!user || !passwordMatches) {
    throw ApiError.unauthenticated("Email or password is incorrect.");
  }

  void pruneExpiredSessions(user.id).catch(() => undefined);

  const tokens = await issueSession({ userId: user.id, email: user.email, meta: input.meta });
  await mergeGuestCart(input.guestToken, user.id);

  // Built field by field so the password hash cannot reach a response by accident.
  return {
    user: toPublicUser({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
    }),
    tokens,
  };
}

export async function refreshSession(input: {
  refreshToken: string;
  meta: ClientMeta;
}): Promise<AuthResult> {
  const rotated = await rotateSession(input);

  const user = await prisma.user.findUnique({
    where: { id: rotated.userId },
    select: publicUserSelect,
  });

  if (!user) throw ApiError.unauthenticated("This account no longer exists.");

  return { user: toPublicUser(user), tokens: rotated.tokens };
}

export async function getProfile(principal: Principal): Promise<PublicUser> {
  const user = await prisma.user.findUnique({
    where: { id: principal.userId },
    select: publicUserSelect,
  });

  if (!user) throw ApiError.unauthenticated("This account no longer exists.");

  return toPublicUser(user);
}

export async function changePassword(input: {
  principal: Principal;
  data: z.output<typeof changePasswordSchema>;
}): Promise<{ revokedSessions: number }> {
  const user = await prisma.user.findUnique({
    where: { id: input.principal.userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) throw ApiError.unauthenticated("This account no longer exists.");

  const currentMatches = await verifyPassword(input.data.currentPassword, user.passwordHash);
  if (!currentMatches) {
    throw ApiError.validation([
      { path: "currentPassword", message: "That is not your current password." },
    ]);
  }

  const passwordHash = await hashPassword(input.data.newPassword);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

  // Changing a password ends every other session, which is what makes it useful
  // after a device is lost.
  const revokedSessions = await revokeAllSessions(user.id, input.principal.sessionId);

  return { revokedSessions };
}

export async function getSessions(principal: Principal): Promise<SessionSummary[]> {
  return listSessions(principal.userId, principal.sessionId);
}

export async function revokeOwnSession(input: {
  principal: Principal;
  sessionId: string;
}): Promise<void> {
  const revoked = await revokeSession(input.sessionId, input.principal.userId);
  if (!revoked) throw ApiError.notFound("No such session.");
}

export async function logoutSessions(input: {
  principal: Principal;
  allSessions: boolean;
}): Promise<void> {
  if (input.allSessions) {
    await revokeAllSessions(input.principal.userId);
    return;
  }

  await revokeSession(input.principal.sessionId, input.principal.userId);
}
