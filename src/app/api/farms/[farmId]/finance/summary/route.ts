import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

type Totals = {
  revenueRwf: string;
  expensesRwf: string;
  netRwf: string;
  harvestKg: string;
  harvestCount: number;
  expenseCount: number;
};

function toTotals(
  revenue: Prisma.Decimal | null,
  expenses: Prisma.Decimal | null,
  harvestKg: Prisma.Decimal | null,
  harvestCount: number,
  expenseCount: number,
): Totals {
  const revenueValue = revenue ?? new Prisma.Decimal(0);
  const expenseValue = expenses ?? new Prisma.Decimal(0);
  return {
    revenueRwf: revenueValue.toFixed(2),
    expensesRwf: expenseValue.toFixed(2),
    netRwf: revenueValue.minus(expenseValue).toFixed(2),
    harvestKg: (harvestKg ?? new Prisma.Decimal(0)).toFixed(2),
    harvestCount,
    expenseCount,
  };
}

async function getTotals(farmId: string, startDate?: Date): Promise<Totals> {
  const harvestWhere = { field: { farmId }, ...(startDate ? { harvestDate: { gte: startDate } } : {}) };
  const expenseWhere = { field: { farmId }, ...(startDate ? { expenseDate: { gte: startDate } } : {}) };

  const [harvests, expenses] = await Promise.all([
    prisma.harvest.aggregate({
      where: harvestWhere,
      _sum: { saleAmountRwf: true, quantityKg: true },
      _count: { _all: true },
    }),
    prisma.farmExpense.aggregate({
      where: expenseWhere,
      _sum: { amountRwf: true },
      _count: { _all: true },
    }),
  ]);

  return toTotals(
    harvests._sum.saleAmountRwf,
    expenses._sum.amountRwf,
    harvests._sum.quantityKg,
    harvests._count._all,
    expenses._count._all,
  );
}

export async function GET(_request: Request, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { farmId } = await context.params;
  try {
    const farm = await prisma.farm.findFirst({
      where: { id: farmId, ownerId: user.id },
      select: { id: true },
    });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const [allTime, currentMonth] = await Promise.all([
      getTotals(farmId),
      getTotals(farmId, monthStart),
    ]);

    return NextResponse.json({
      currency: "RWF",
      monthStartsAt: monthStart.toISOString(),
      allTime,
      currentMonth,
      note: "Net is recorded sales minus recorded expenses; unrecorded costs and unsold harvest are not included.",
    });
  } catch (error) {
    console.error("GET farm finance summary failed", error);
    return NextResponse.json({ error: "Could not calculate farm financial summary." }, { status: 503 });
  }
}
