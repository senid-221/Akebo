import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const checkedAt = new Date().toISOString();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        service: "akebo-ai-agriculture",
        status: "ok",
        checks: { database: "ok" },
        checkedAt,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error("AKEBO health check: database unavailable", error);
    return NextResponse.json(
      {
        service: "akebo-ai-agriculture",
        status: "degraded",
        checks: { database: "unavailable" },
        checkedAt,
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
