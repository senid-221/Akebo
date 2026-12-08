import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isApiAuthorized } from "@/lib/api-auth";

export const runtime = "nodejs";

const createFarmSchema = z.object({
  name: z.string().trim().min(2).max(120),
  district: z.string().trim().max(100).optional().nullable(),
  sector: z.string().trim().max(100).optional().nullable(),
  village: z.string().trim().max(100).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  areaHectare: z.number().positive().max(100000).optional().nullable(),
});

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return NextResponse.json({ error: "Unauthorized. User session auth is not configured yet." }, { status: 401 });
  try {
    const farms = await prisma.farm.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { fields: true } } } });
    return NextResponse.json({ farms });
  } catch (error) {
    console.error("GET /api/farms failed", error);
    return NextResponse.json({ error: "Farm data is not available. Check DATABASE_URL and run migrations." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return NextResponse.json({ error: "Unauthorized. User session auth is not configured yet." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = createFarmSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid farm details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const farm = await prisma.farm.create({ data: parsed.data });
    return NextResponse.json({ farm }, { status: 201 });
  } catch (error) {
    console.error("POST /api/farms failed", error);
    return NextResponse.json({ error: "Could not save farm. Check database configuration." }, { status: 503 });
  }
}
