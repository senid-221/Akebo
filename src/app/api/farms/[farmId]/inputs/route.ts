import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const createSchema = z.object({
  fieldId: z.string().cuid(),
  name: z.string().trim().min(2).max(120),
  category: z.enum(["SEEDS", "FERTILIZER", "CROP_PROTECTION", "FUEL", "TOOLS", "IRRIGATION", "OTHER"]),
  unit: z.string().trim().min(1).max(30),
  quantity: z.number().finite().positive().max(100000000),
  unitCostRwf: z.number().finite().nonnegative().max(9999999999),
  purchasedAt: z.string().datetime().optional(),
  supplier: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const updateSchema = z.object({
  inputId: z.string().cuid(),
  usedQuantity: z.number().finite().nonnegative().max(100000000),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  try {
    const farm = await prisma.farm.findFirst({ where: { id: farmId, ownerId: user.id }, select: { id: true } });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const [inputs, expenses] = await Promise.all([
      prisma.farmInput.findMany({
        where: { field: { farmId } },
        include: { field: { select: { id: true, name: true } } },
        orderBy: { purchasedAt: "desc" },
        take: 300,
      }),
      prisma.farmExpense.aggregate({
        where: { field: { farmId } },
        _sum: { amountRwf: true },
        _count: { _all: true },
      }),
    ]);
    const records = inputs.map(item => ({
      ...item,
      unitCostRwf: item.unitCostRwf.toString(),
      totalCostRwf: (item.quantity * Number(item.unitCostRwf)).toFixed(2),
      remainingQuantity: Math.max(0, item.quantity - item.usedQuantity),
      field: item.field,
    }));
    const stockValueRwf = records.reduce((sum, item) => sum + item.remainingQuantity * Number(item.unitCostRwf), 0);
    return NextResponse.json({
      inputs: records,
      summary: {
        inputCount: records.length,
        totalPurchasedValueRwf: records.reduce((sum, item) => sum + Number(item.totalCostRwf), 0).toFixed(2),
        remainingStockValueRwf: stockValueRwf.toFixed(2),
        recordedExpensesRwf: expenses._sum.amountRwf?.toString() ?? "0",
        expenseCount: expenses._count._all,
      },
    });
  } catch (error) {
    console.error("GET farm inputs failed", error);
    return NextResponse.json({ error: "Could not load farm inputs. Confirm the inventory migration is applied." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input purchase details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const field = await prisma.field.findFirst({
      where: { id: parsed.data.fieldId, farmId, farm: { ownerId: user.id } },
      select: { id: true, name: true },
    });
    if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const total = parsed.data.quantity * parsed.data.unitCostRwf;
    const result = await prisma.$transaction(async tx => {
      const input = await tx.farmInput.create({
        data: {
          ...parsed.data,
          purchasedAt: parsed.data.purchasedAt ? new Date(parsed.data.purchasedAt) : new Date(),
          unitCostRwf: parsed.data.unitCostRwf.toFixed(2),
          supplier: parsed.data.supplier ?? null,
          notes: parsed.data.notes ?? null,
        },
        include: { field: { select: { id: true, name: true } } },
      });
      if (total > 0) {
        await tx.farmExpense.create({
          data: {
            fieldId: field.id,
            category: "Agricultural inputs",
            description: `Purchase: ${parsed.data.name} (${parsed.data.quantity} ${parsed.data.unit})${parsed.data.supplier ? ` · Supplier: ${parsed.data.supplier}` : ""}`,
            amountRwf: total.toFixed(2),
            expenseDate: parsed.data.purchasedAt ? new Date(parsed.data.purchasedAt) : new Date(),
          },
        });
      }
      return input;
    });
    return NextResponse.json({
      input: { ...result, unitCostRwf: result.unitCostRwf.toString(), totalCostRwf: total.toFixed(2), remainingQuantity: result.quantity, field: result.field },
    }, { status: 201 });
  } catch (error) {
    console.error("POST farm input failed", error);
    return NextResponse.json({ error: "Could not save input purchase. Confirm the inventory migration is applied." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid stock update.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const existing = await prisma.farmInput.findFirst({
      where: { id: parsed.data.inputId, field: { farmId, farm: { ownerId: user.id } } },
      select: { id: true, quantity: true },
    });
    if (!existing) return NextResponse.json({ error: "Input record not found." }, { status: 404 });
    if (parsed.data.usedQuantity > existing.quantity) return NextResponse.json({ error: "Used quantity cannot exceed the purchased quantity." }, { status: 400 });
    const input = await prisma.farmInput.update({
      where: { id: existing.id },
      data: { usedQuantity: parsed.data.usedQuantity },
      include: { field: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ input: { ...input, unitCostRwf: input.unitCostRwf.toString(), remainingQuantity: Math.max(0, input.quantity - input.usedQuantity) } });
  } catch (error) {
    console.error("PATCH farm input failed", error);
    return NextResponse.json({ error: "Could not update input stock." }, { status: 503 });
  }
}
