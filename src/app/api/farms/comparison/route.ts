import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  try {
    const farms = await prisma.farm.findMany({
      where: { ownerId: user.id },
      select: {
        id: true, name: true, district: true,
        fields: {
          select: {
            id: true, name: true, areaHectare: true,
            harvests: {
              select: { crop: true, quantityKg: true, saleAmountRwf: true, harvestDate: true },
              orderBy: { harvestDate: "desc" },
              take: 5000,
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const groups = new Map<string, {
      farmId: string; farmName: string; district: string | null; crop: string; year: number;
      quantityKg: number; salesRwf: number; fieldAreas: Map<string, number>;
      harvestRecordCount: number;
    }>();

    for (const farm of farms) {
      for (const field of farm.fields) {
        for (const harvest of field.harvests) {
          const crop = harvest.crop.trim();
          const year = harvest.harvestDate.getUTCFullYear();
          const key = [farm.id, crop.toLocaleLowerCase(), year].join("::");
          const group = groups.get(key) ?? {
            farmId: farm.id, farmName: farm.name, district: farm.district, crop, year,
            quantityKg: 0, salesRwf: 0, fieldAreas: new Map<string, number>(), harvestRecordCount: 0,
          };
          group.quantityKg += Number(harvest.quantityKg);
          group.salesRwf += Number(harvest.saleAmountRwf ?? 0);
          group.harvestRecordCount += 1;
          if (field.areaHectare && field.areaHectare > 0) group.fieldAreas.set(field.id, field.areaHectare);
          groups.set(key, group);
        }
      }
    }

    const comparisons = [...groups.values()].map(group => {
      const area = [...group.fieldAreas.values()].reduce((sum, value) => sum + value, 0);
      return {
        farmId: group.farmId, farmName: group.farmName, district: group.district,
        crop: group.crop, year: group.year,
        quantityKg: Math.round(group.quantityKg * 100) / 100,
        salesRwf: Math.round(group.salesRwf * 100) / 100,
        recordedFieldAreaHectares: area > 0 ? Math.round(area * 10000) / 10000 : null,
        yieldKgPerHectare: area > 0 ? Math.round((group.quantityKg / area) * 100) / 100 : null,
        harvestRecordCount: group.harvestRecordCount,
      };
    }).sort((a, b) => a.farmName.localeCompare(b.farmName) || b.year - a.year || a.crop.localeCompare(b.crop));

    return NextResponse.json({
      comparisons,
      farmCount: farms.length,
      note: "Comparisons use saved harvest records only. Yield is calculated from the unique recorded field areas that had harvest records for each farm, crop and year. Missing area means yield is unavailable, not zero. Up to 5,000 harvest records per field are included.",
    });
  } catch (error) {
    console.error("GET farm performance comparison failed", error);
    return NextResponse.json({ error: "Could not load farm performance comparisons." }, { status: 503 });
  }
}
