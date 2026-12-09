import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

type RateLimitRow = { count: number };
type AuthRateLimitAction = "login" | "register" | "password-reset" | "password-reset-complete" | "verify-resend";

function keyDigest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

let rateLimitTableReady: Promise<void> | undefined;

/** Ensure the operational limiter table exists in the runtime database. */
async function ensureRateLimitTable() {
  if (!rateLimitTableReady) {
    rateLimitTableReady = (async () => {
      await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "public"."AuthRateLimit" (
        "key" TEXT NOT NULL PRIMARY KEY,
        "count" INTEGER NOT NULL DEFAULT 0,
        "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`;
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS "AuthRateLimit_updatedAt_idx"
        ON "public"."AuthRateLimit" ("updatedAt")`;
    })().catch((error) => {
      rateLimitTableReady = undefined;
      throw error;
    });
  }
  await rateLimitTableReady;
}

function requestAddress(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

/**
 * Uses PostgreSQL upsert so limits persist across serverless instances and
 * increments remain atomic under concurrent requests.
 */
export async function enforceAuthRateLimit(
  request: Request,
  email: string,
  action: AuthRateLimitAction,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  await ensureRateLimitTable();
  const windowMinutes = action === "login" || action === "password-reset-complete" ? 15 : action === "register" || action === "verify-resend" ? 60 : 30;
  const limits =
    action === "login"
      ? { ip: 30, email: 8 }
      : action === "register"
        ? { ip: 8, email: 4 }
        : action === "password-reset"
          ? { ip: 10, email: 5 }
          : { ip: 8, email: 4 };
  const keys = [
    { type: "ip", value: requestAddress(request), limit: limits.ip },
    { type: "email", value: email.trim().toLowerCase(), limit: limits.email },
  ];

  let allowed = true;
  for (const item of keys) {
    const key = keyDigest(`akebo-auth:${action}:${item.type}:${item.value}`);
    const rows = await prisma.$queryRaw<RateLimitRow[]>`
      INSERT INTO "public"."AuthRateLimit" AS rate_limit ("key", "count", "windowStart", "updatedAt")
      VALUES (${key}, 1, NOW(), NOW())
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN rate_limit."windowStart" <= NOW() - (${windowMinutes} * INTERVAL '1 minute')
          THEN 1 ELSE rate_limit."count" + 1
        END,
        "windowStart" = CASE
          WHEN rate_limit."windowStart" <= NOW() - (${windowMinutes} * INTERVAL '1 minute')
          THEN NOW() ELSE rate_limit."windowStart"
        END,
        "updatedAt" = NOW()
      RETURNING "count"
    `;
    if ((rows[0]?.count ?? item.limit + 1) > item.limit) allowed = false;
  }

  return { allowed, retryAfterSeconds: windowMinutes * 60 };
}


type AILimitAction = "ai-advisor" | "ai-crop-doctor" | "ai-yield-analysis";

/** Persistent per-user and per-IP limits for paid AI requests. */
export async function enforceAIUsageLimit(
  request: Request,
  userId: string,
  action: AILimitAction,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  await ensureRateLimitTable();
  const windowMinutes = 60;
  const userLimit = action === "ai-advisor" ? 20 : action === "ai-crop-doctor" ? 6 : 10;
  const ipLimit = action === "ai-advisor" ? 40 : action === "ai-crop-doctor" ? 12 : 20;
  const keys = [
    { type: "user", value: userId, limit: userLimit },
    { type: "ip", value: requestAddress(request), limit: ipLimit },
  ];

  let allowed = true;
  for (const item of keys) {
    const key = keyDigest(`akebo-ai:${action}:${item.type}:${item.value}`);
    const rows = await prisma.$queryRaw<RateLimitRow[]> `
      INSERT INTO "public"."AuthRateLimit" AS rate_limit ("key", "count", "windowStart", "updatedAt")
      VALUES (${key}, 1, NOW(), NOW())
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN rate_limit."windowStart" <= NOW() - (${windowMinutes} * INTERVAL '1 minute')
          THEN 1 ELSE rate_limit."count" + 1
        END,
        "windowStart" = CASE
          WHEN rate_limit."windowStart" <= NOW() - (${windowMinutes} * INTERVAL '1 minute')
          THEN NOW() ELSE rate_limit."windowStart"
        END,
        "updatedAt" = NOW()
      RETURNING "count"
    `;
    if ((rows[0]?.count ?? item.limit + 1) > item.limit) allowed = false;
  }

  return { allowed, retryAfterSeconds: windowMinutes * 60 };
}
