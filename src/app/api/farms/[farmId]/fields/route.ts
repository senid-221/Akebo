import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isApiAuthorized } from "@/lib/api-auth";

export const runtime = "nodejs";

const fieldSchema = z.object({
  name: z.string().trim().min(2).max(120),
  areaHectare: z.number().positive().max(100000).optional().nullable(),
  soilType: z.string().trim().max(100).optional().nullable(),
});

export async function GET(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isApiAuthorized(request)) return NextResponse.json({ error: "Unauthorized. User session auth is not configured yet." }, { status: 401 });
  const { farmId } = await context.params;
  try {
    const fields = await prisma.field.findMany({ where: { farmId }, include: { cropCycles: true }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ fields });
  } catch (error) {
    console.error("GET farm fields failed", error);
    return NextResponse.json({ error: "Could not load fields. Check database configuration." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isApiAuthorized(request)) return NextResponse.json({ error: "Unauthorized. User session auth is not configured yet." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = fieldSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid field details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const field = await prisma.field.create({ data: { ...parsed.data, farmId } });
    return NextResponse.json({ field }, { status: 201 });
  } catch (error) {
    console.error("POST farm field failed", error);
    return NextResponse.json({ error: "Could not create field. Confirm that the farm exists and the database is migrated." }, { status: 503 });
  }
}
