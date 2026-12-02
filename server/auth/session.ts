import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { env } from "../env";
import { ApiError } from "../http/errors";
import { signAccessToken, signRefreshToken, verifyToken } from "./tokens";

export type ClientMeta = {
  userAgent: string | null;
  ip: string | null;
};

export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  accessExpiresInSeconds: number;
  refreshExpiresAt: Date;
};

export type SessionSummary = {
  id: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  expiresAt: Date;
  userAgent: string | null;
  ipAddress: string | null;
  current: boolean;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokensMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

function clipped(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  return value.length > max ? value.slice(0, max) : value;
}

/**
 * Starts a new login chain: one `refresh_sessions` row whose `familyId` every
 * later rotation inherits.
 */
export async function issueSession(input: {
  userId: string;
  email: string;
  meta: ClientMeta;
}): Promise<SessionTokens> {
  const sessionId = randomUUID();
  const familyId = randomUUID();
  const expiresAt = new Date(Date.now() + env.AUTH_REFRESH_TTL_SECONDS * 1_000);

  const refreshToken = await signRefreshToken({ userId: input.userId, sessionId });
  const accessToken = await signAccessToken({
    userId: input.userId,
    sessionId,
    email: input.email,
  });

  await prisma.refreshSession.create({
    data: {
      id: sessionId,
      userId: input.userId,
      familyId,
      tokenHash: hashToken(refreshToken),
      userAgent: clipped(input.meta.userAgent, 255),
      ipAddress: clipped(input.meta.ip, 64),
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken,
    sessionId,
    accessExpiresInSeconds: env.AUTH_ACCESS_TTL_SECONDS,
    refreshExpiresAt: expiresAt,
  };
}

/**
 * Rotates a refresh token: the presented token is consumed and a new one is
 * issued in the same family. Presenting an already-consumed token (a replay)
 * revokes the whole family, which is what makes theft detectable.
 */
export async function rotateSession(input: {
  refreshToken: string;
  meta: ClientMeta;
}): Promise<{ tokens: SessionTokens; userId: string; email: string }> {
  const claims = await verifyToken(input.refreshToken, "refresh");

  const session = await prisma.refreshSession.findUnique({
    where: { id: claims.sessionId },
    select: {
      id: true,
      userId: true,
      familyId: true,
      tokenHash: true,
      expiresAt: true,
      revokedAt: true,
    },
  });

  if (!session || session.userId !== claims.userId) {
    throw ApiError.unauthenticated("This session is no longer valid. Sign in again.");
  }

  if (session.revokedAt) {
    await revokeFamily(session.familyId);
    throw ApiError.unauthenticated("This refresh token was already used. Sign in again.");
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    await revokeFamily(session.familyId);
    throw ApiError.unauthenticated("This session has expired. Sign in again.");
  }

  if (!tokensMatch(hashToken(input.refreshToken), session.tokenHash)) {
    await revokeFamily(session.familyId);
    throw ApiError.unauthenticated("This refresh token is not recognised. Sign in again.");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true },
  });
  if (!user) throw ApiError.unauthenticated("This account no longer exists.");

  const nextSessionId = randomUUID();
  const refreshToken = await signRefreshToken({ userId: user.id, sessionId: nextSessionId });
  const accessToken = await signAccessToken({
    userId: user.id,
    sessionId: nextSessionId,
    email: user.email,
  });

  await prisma.$transaction(async (tx) => {
    // The conditional update makes the old token single-use even if two refreshes
    // race: only one of them can consume it.
    const consumed = await tx.refreshSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedById: nextSessionId, lastUsedAt: new Date() },
    });

    if (consumed.count === 0) {
      throw ApiError.unauthenticated("This refresh token was already used. Sign in again.");
    }

    await tx.refreshSession.create({
      data: {
        id: nextSessionId,
        userId: user.id,
        familyId: session.familyId,
        tokenHash: hashToken(refreshToken),
        userAgent: clipped(input.meta.userAgent, 255),
        ipAddress: clipped(input.meta.ip, 64),
        // Rotation never extends the absolute lifetime of the login chain.
        expiresAt: session.expiresAt,
      },
    });
  });

  return {
    userId: user.id,
    email: user.email,
    tokens: {
      accessToken,
      refreshToken,
      sessionId: nextSessionId,
      accessExpiresInSeconds: env.AUTH_ACCESS_TTL_SECONDS,
      refreshExpiresAt: session.expiresAt,
    },
  };
}

export async function revokeSession(sessionId: string, userId?: string): Promise<boolean> {
  const result = await prisma.refreshSession.updateMany({
    where: {
      id: sessionId,
      ...(userId ? { userId } : {}),
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });

  return result.count > 0;
}

export async function revokeFamily(familyId: string): Promise<void> {
  await prisma.refreshSession.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessions(userId: string, exceptSessionId?: string): Promise<number> {
  const result = await prisma.refreshSession.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });

  return result.count;
}

export async function listSessions(
  userId: string,
  currentSessionId: string,
): Promise<SessionSummary[]> {
  const now = new Date();

  const sessions = await prisma.refreshSession.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      createdAt: true,
      lastUsedAt: true,
      expiresAt: true,
      userAgent: true,
      ipAddress: true,
    },
  });

  return sessions.map((session) => ({
    ...session,
    current: session.id === currentSessionId,
  }));
}

/** Bounded housekeeping so expired rows do not accumulate forever. */
export async function pruneExpiredSessions(userId: string): Promise<void> {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1_000);
  await prisma.refreshSession.deleteMany({
    where: { userId, expiresAt: { lt: cutoff } },
  });
}
