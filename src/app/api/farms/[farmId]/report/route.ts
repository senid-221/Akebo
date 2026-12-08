import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;

  try {
    const farm = await prisma.farm.findFirst({
      where: { id: farmId, ownerId: user.id },
      select: {
        id: true, name: true, district: true, sector: true, village: true, areaHectare: true,
        fields: {
          select: {
            id: true, name: true, areaHectare: true, soilType: true,
            harvests: { orderBy: { harvestDate: "desc" }, take: 5000 },
            expenses: { orderBy: { expenseDate: "desc" }, take: 5000 },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });

    const fields = farm.fields.map(field => ({
      id: field.id,
      name: field.name,
      areaHectare: field.areaHectare,
      soilType: field.soilType,
      harvests: field.harvests.map(item => ({
        id: item.id, crop: item.crop, quantityKg: item.quantityKg.toString(),
        saleAmountRwf: item.saleAmountRwf?.toString() ?? null, harvestDate: item.harvestDate.toISOString(),
      })),
      expenses: field.expenses.map(item => ({
        id: item.id, category: item.category, description: item.description,
        amountRwf: item.amountRwf.toString(), expenseDate: item.expenseDate.toISOString(),
      })),
    }));

    const harvests = fields.flatMap(field => field.harvests.map(item => ({ ...item, fieldName: field.name, areaHectare: field.areaHectare })));
    const expenses = fields.flatMap(field => field.expenses.map(item => ({ ...item, fieldName: field.name })));
    const totalHarvestKg = harvests.reduce((sum, item) => sum + Number(item.quantityKg), 0);
    const totalSalesRwf = harvests.reduce((sum, item) => sum + Number(item.saleAmountRwf ?? 0), 0);
    const totalExpensesRwf = expenses.reduce((sum, item) => sum + Number(item.amountRwf), 0);

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      farm: { id: farm.id, name: farm.name, district: farm.district, sector: farm.sector, village: farm.village, areaHectare: farm.areaHectare },
      fields,
      harvests,
      expenses,
      summary: {
        fieldCount: fields.length, harvestCount: harvests.length, expenseCount: expenses.length,
        totalHarvestKg: Math.round(totalHarvestKg * 100) / 100,
        totalSalesRwf: Math.round(totalSalesRwf * 100) / 100,
        totalExpensesRwf: Math.round(totalExpensesRwf * 100) / 100,
        recordedCashDifferenceRwf: Math.round((totalSalesRwf - totalExpensesRwf) * 100) / 100,
      },
      note: "This report reflects records saved in AKEBO only. The sales-minus-expenses difference is not verified profit and may exclude unrecorded costs, unsold harvest, unpaid labour, depreciation, loans and other cash flows. Each list is limited to 5,000 records per field.",
    });
  } catch (error) {
    console.error("GET farm report failed", error);
    return NextResponse.json({ error: "Could not generate farm report." }, { status: 503 });
  }
}
