import { describe, expect, it } from "vitest";

// Must be set before the env module is first evaluated.
process.env.AUTH_SECRET ??= "vitest-secret-that-is-definitely-long-enough";

const { signAccessToken, signRefreshToken, verifyToken } = await import("../server/auth/tokens");

const userId = "11111111-1111-4111-8111-111111111111";
const sessionId = "22222222-2222-4222-8222-222222222222";

describe("access tokens", () => {
  it("round-trips the claims it was signed with", async () => {
    const token = await signAccessToken({ userId, sessionId, email: "shopper@example.com" });
    const claims = await verifyToken(token, "access");

    expect(claims.userId).toBe(userId);
    expect(claims.sessionId).toBe(sessionId);
    expect(claims.email).toBe("shopper@example.com");
  });

  it("cannot be replayed as a refresh token", async () => {
    const token = await signAccessToken({ userId, sessionId, email: "shopper@example.com" });

    await expect(verifyToken(token, "refresh")).rejects.toMatchObject({ status: 401 });
  });

  it("rejects a tampered signature", async () => {
    const token = await signAccessToken({ userId, sessionId, email: "shopper@example.com" });
    // Flip the final signature character so the result can never equal the original.
    const lastCharacter = token.at(-1) === "A" ? "B" : "A";
    const tampered = `${token.slice(0, -1)}${lastCharacter}`;

    await expect(verifyToken(tampered, "access")).rejects.toMatchObject({ status: 401 });
  });

  it("rejects a token with the payload swapped out", async () => {
    const [header, , signature] = (await signAccessToken({ userId, sessionId, email: "a@example.com" })).split(
      ".",
    );
    const forgedPayload = Buffer.from(
      JSON.stringify({ sub: userId, sid: sessionId, typ: "access", email: "admin@example.com" }),
    ).toString("base64url");

    await expect(verifyToken(`${header}.${forgedPayload}.${signature}`, "access")).rejects.toMatchObject({
      status: 401,
    });
  });
});

describe("refresh tokens", () => {
  it("round-trips and is typed as refresh", async () => {
    const token = await signRefreshToken({ userId, sessionId });
    const claims = await verifyToken(token, "refresh");

    expect(claims.type).toBe("refresh");
    expect(claims.sessionId).toBe(sessionId);
  });

  it("carries no email claim", async () => {
    const token = await signRefreshToken({ userId, sessionId });
    const claims = await verifyToken(token, "refresh");

    expect(claims.email).toBe("");
  });
});
