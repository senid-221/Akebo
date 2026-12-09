import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const assignments = await prisma.soilFieldInspector.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { field: { select: { id: true, name: true, farm: { select: { id: true, name: true, district: true, sector: true } } } } },
    });
    const farms = new Map<string, { id: string; name: string; fields: Array<{ id: string; name: string }> }>();
    for (const assignment of assignments) {
      const { field } = assignment;
      const farm = farms.get(field.farm.id) ?? { id: field.farm.id, name: field.farm.name, fields: [] };
      if (!farm.fields.some(item => item.id === field.id)) farm.fields.push({ id: field.id, name: field.name });
      farms.set(farm.id, farm);
    }
    return NextResponse.json({ farms: [...farms.values()], assignedFieldCount: assignments.length });
  } catch (error) {
    console.error("Soil inspector fields failed", error);
    return NextResponse.json({ error: "Could not load assigned soil inspection fields. Check database migrations." }, { status: 503 });
  }
}
