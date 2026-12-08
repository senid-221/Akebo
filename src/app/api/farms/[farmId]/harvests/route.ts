import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

const harvestSchema = z.object({
  fieldId: z.string().cuid(),
  crop: z.string().trim().min(2).max(100),
  quantityKg: z.number().finite().positive().max(9999999999),
  saleAmountRwf: z.number().finite().nonnegative().max(9999999999).optional().nullable(),
  harvestDate: z.string().datetime().optional(),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  try {
    const farm = await prisma.farm.findFirst({ where: { id: farmId, ownerId: user.id }, select: { id: true } });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const [harvests, totals] = await Promise.all([
      prisma.harvest.findMany({
        where: { field: { farmId } },
        include: { field: { select: { id: true, name: true } } },
        orderBy: { harvestDate: "desc" },
        take: 250,
      }),
      prisma.harvest.aggregate({
        where: { field: { farmId } },
        _sum: { quantityKg: true, saleAmountRwf: true },
        _count: { _all: true },
      }),
    ]);
    return NextResponse.json({
      harvests,
      summary: {
        quantityKg: totals._sum.quantityKg?.toString() ?? "0",
        salesRwf: totals._sum.saleAmountRwf?.toString() ?? "0",
        count: totals._count._all,
      },
    });
  } catch (error) {
    console.error("GET farm harvests failed", error);
    return NextResponse.json({ error: "Could not load harvest records." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = harvestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid harvest details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const field = await prisma.field.findFirst({
      where: { id: parsed.data.fieldId, farmId, farm: { ownerId: user.id } },
      select: { id: true },
    });
    if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const harvest = await prisma.harvest.create({
      data: {
        fieldId: field.id,
        crop: parsed.data.crop,
        quantityKg: parsed.data.quantityKg.toFixed(2),
        saleAmountRwf: parsed.data.saleAmountRwf == null ? null : parsed.data.saleAmountRwf.toFixed(2),
        harvestDate: parsed.data.harvestDate ? new Date(parsed.data.harvestDate) : new Date(),
      },
      include: { field: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ harvest }, { status: 201 });
  } catch (error) {
    console.error("POST farm harvest failed", error);
    return NextResponse.json({ error: "Could not save harvest record." }, { status: 503 });
  }
}
