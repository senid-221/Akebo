import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const fieldSchema = z.object({
  name: z.string().trim().min(2).max(120),
  areaHectare: z.number().positive().max(100000).optional().nullable(),
  soilType: z.string().trim().max(100).optional().nullable(),
});

async function ownsFarm(farmId: string, ownerId: string) {
  return prisma.farm.findFirst({ where: { id: farmId, ownerId }, select: { id: true } });
}

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  try {
    if (!(await ownsFarm(farmId, user.id))) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const fields = await prisma.field.findMany({ where: { farmId }, include: { cropCycles: true }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ fields });
  } catch (error) {
    console.error("GET farm fields failed", error);
    return NextResponse.json({ error: "Could not load fields. Check database configuration." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = fieldSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid field details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    if (!(await ownsFarm(farmId, user.id))) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const field = await prisma.field.create({ data: { ...parsed.data, farmId } });
    return NextResponse.json({ field }, { status: 201 });
  } catch (error) {
    console.error("POST farm field failed", error);
    return NextResponse.json({ error: "Could not create field. Confirm database migration." }, { status: 503 });
  }
}
