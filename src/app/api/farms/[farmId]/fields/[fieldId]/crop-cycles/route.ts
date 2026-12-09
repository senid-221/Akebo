import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  crop: z.string().trim().min(2).max(100),
  variety: z.string().trim().max(100).optional().nullable(),
  plantingDate: z.string().datetime().optional().nullable(),
  expectedHarvestDate: z.string().datetime().optional().nullable(),
  growthStage: z.enum(["SEEDLING", "VEGETATIVE", "FLOWERING", "FRUITING", "MATURITY", "UNKNOWN"]).optional().nullable(),
  status: z.enum(["PLANNED", "ACTIVE", "HARVESTED", "CANCELLED"]).default("ACTIVE"),
});

async function getOwnedField(farmId: string, fieldId: string, ownerId: string) {
  return prisma.field.findFirst({ where: { id: fieldId, farmId, farm: { ownerId } }, select: { id: true } });
}

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string; fieldId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId, fieldId } = await context.params;
  try {
    if (!(await getOwnedField(farmId, fieldId, user.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const cropCycles = await prisma.cropCycle.findMany({ where: { fieldId }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ cropCycles });
  } catch (error) {
    console.error("GET crop cycles failed", error);
    return NextResponse.json({ error: "Could not load crop records." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string; fieldId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId, fieldId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid crop details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    if (!(await getOwnedField(farmId, fieldId, user.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const cropCycle = await prisma.cropCycle.create({
      data: {
        ...parsed.data,
        plantingDate: parsed.data.plantingDate ? new Date(parsed.data.plantingDate) : null,
        expectedHarvestDate: parsed.data.expectedHarvestDate ? new Date(parsed.data.expectedHarvestDate) : null,
        fieldId,
      },
    });
    return NextResponse.json({ cropCycle }, { status: 201 });
  } catch (error) {
    console.error("POST crop cycle failed", error);
    return NextResponse.json({ error: "Could not save crop record." }, { status: 503 });
  }
}


const growthStageSchema = z.object({
  cropCycleId: z.string().cuid(),
  growthStage: z.enum(["SEEDLING", "VEGETATIVE", "FLOWERING", "FRUITING", "MATURITY", "UNKNOWN"]),
});

export async function PATCH(request: NextRequest, context: { params: Promise<{ farmId: string; fieldId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId, fieldId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = growthStageSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid crop growth stage.", details: parsed.error.flatten() }, { status: 400 });
  try {
    if (!(await getOwnedField(farmId, fieldId, user.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const updated = await prisma.cropCycle.updateMany({
      where: { id: parsed.data.cropCycleId, fieldId },
      data: { growthStage: parsed.data.growthStage },
    });
    if (!updated.count) return NextResponse.json({ error: "Crop cycle not found." }, { status: 404 });
    return NextResponse.json({ success: true, cropCycleId: parsed.data.cropCycleId, growthStage: parsed.data.growthStage });
  } catch (error) {
    console.error("PATCH crop growth stage failed", error);
    return NextResponse.json({ error: "Could not update crop growth stage." }, { status: 503 });
  }
}
