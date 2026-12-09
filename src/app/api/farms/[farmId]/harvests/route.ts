import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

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
        include: { field: { select: { id: true, name: true, areaHectare: true } } },
        orderBy: { harvestDate: "desc" },
        take: 250,
      }),
      prisma.harvest.aggregate({
        where: { field: { farmId } },
        _sum: { quantityKg: true, saleAmountRwf: true },
        _count: { _all: true },
      }),
    ]);
    const harvestRecords = harvests.map(record => ({
      ...record,
      quantityKg: record.quantityKg.toString(),
      saleAmountRwf: record.saleAmountRwf?.toString() ?? null,
      field: record.field,
      yieldKgPerHectare: record.field.areaHectare && record.field.areaHectare > 0
        ? Number(record.quantityKg) / record.field.areaHectare
        : null,
    }));
    const annualByCrop = new Map<string, { crop: string; year: number; quantityKg: number; salesRwf: number; fieldAreas: Map<string, number> }>();
    for (const record of harvests) {
      const year = record.harvestDate.getUTCFullYear();
      const key = record.crop.toLocaleLowerCase() + "::" + year;
      const group = annualByCrop.get(key) ?? { crop: record.crop, year, quantityKg: 0, salesRwf: 0, fieldAreas: new Map<string, number>() };
      group.quantityKg += Number(record.quantityKg);
      group.salesRwf += Number(record.saleAmountRwf ?? 0);
      if (record.field.areaHectare && record.field.areaHectare > 0) group.fieldAreas.set(record.field.id, record.field.areaHectare);
      annualByCrop.set(key, group);
    }
    const cropYearSummary = [...annualByCrop.values()].map(group => {
      const area = [...group.fieldAreas.values()].reduce((sum, value) => sum + value, 0);
      return { crop: group.crop, year: group.year, quantityKg: Math.round(group.quantityKg * 100) / 100, salesRwf: Math.round(group.salesRwf * 100) / 100, recordedFieldAreaHectares: area || null, yieldKgPerHectare: area > 0 ? Math.round((group.quantityKg / area) * 100) / 100 : null };
    }).sort((a, b) => b.year - a.year || a.crop.localeCompare(b.crop));
    return NextResponse.json({
      harvests: harvestRecords,
      cropYearSummary,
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
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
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
