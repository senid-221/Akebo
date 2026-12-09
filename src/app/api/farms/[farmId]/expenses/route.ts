import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const expenseSchema = z.object({
  fieldId: z.string().cuid(),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).optional().nullable(),
  amountRwf: z.number().finite().positive().max(9999999999),
  expenseDate: z.string().datetime().optional(),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  try {
    const farm = await prisma.farm.findFirst({ where: { id: farmId, ownerId: user.id }, select: { id: true } });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const [expenses, total] = await Promise.all([
      prisma.farmExpense.findMany({
        where: { field: { farmId } },
        include: { field: { select: { id: true, name: true } } },
        orderBy: { expenseDate: "desc" },
        take: 250,
      }),
      prisma.farmExpense.aggregate({ where: { field: { farmId } }, _sum: { amountRwf: true }, _count: { _all: true } }),
    ]);
    return NextResponse.json({
      expenses,
      summary: { totalRwf: total._sum.amountRwf?.toString() ?? "0", count: total._count._all },
    });
  } catch (error) {
    console.error("GET farm expenses failed", error);
    return NextResponse.json({ error: "Could not load farm expenses." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid expense details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const field = await prisma.field.findFirst({
      where: { id: parsed.data.fieldId, farmId, farm: { ownerId: user.id } },
      select: { id: true },
    });
    if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const expense = await prisma.farmExpense.create({
      data: {
        fieldId: field.id,
        category: parsed.data.category,
        description: parsed.data.description ?? null,
        amountRwf: parsed.data.amountRwf.toFixed(2),
        expenseDate: parsed.data.expenseDate ? new Date(parsed.data.expenseDate) : new Date(),
      },
      include: { field: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    console.error("POST farm expense failed", error);
    return NextResponse.json({ error: "Could not save farm expense." }, { status: 503 });
  }
}
