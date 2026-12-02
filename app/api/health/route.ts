import { prisma } from "@/lib/prisma";
import { hasAuthSecret } from "@/server/env";
import { route } from "@/server/http/handler";
import { ok } from "@/server/http/response";
import { log } from "@/server/logger";

const startedAt = Date.now();

async function databaseReachable(): Promise<boolean> {
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((resolve) => setTimeout(resolve, 2_000)),
    ]);
    return true;
  } catch (error) {
    log("warn", "health.database_unavailable", { error });
    return false;
  }
}

/**
 * Liveness plus the two things the API cannot work without. A missing AUTH_SECRET
 * is reported as degraded rather than crashing the deployment.
 */
export const GET = route(async () => {
  const database = await databaseReachable();
  const auth = hasAuthSecret() ? "configured" : "missing";
  const healthy = database && auth === "configured";

  return ok(
    {
      status: healthy ? "ok" : "degraded",
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1_000),
      checks: {
        database: database ? "ok" : "unavailable",
        auth,
      },
    },
    { status: healthy ? 200 : 503 },
  );
});
