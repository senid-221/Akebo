import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId } = await context.params;
  const field = await prisma.field.findFirst({ where: { id: fieldId, OR: [{ farm: { ownerId: user.id } }, { soilInspectors: { some: { userId: user.id } } }] }, select: { id: true } });
  if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
  const minutes = Math.min(1440, Math.max(1, Number(request.nextUrl.searchParams.get("minutes")) || 15));
  const since = new Date(Date.now() - minutes * 60_000);
  const devices = await prisma.soilSensorDevice.findMany({
    where: { fieldId, status: "ACTIVE" },
    select: { id: true, name: true, provider: true, model: true, serialNumber: true, lastSeenAt: true,
      readings: { where: { measuredAt: { gte: since } }, orderBy: { measuredAt: "desc" }, take: 1 } },
  });
  const now = Date.now();
  return NextResponse.json({
    fieldId,
    devices: devices.map(device => {
      const latest = device.readings[0] ?? null;
      const ageSeconds = latest ? Math.max(0, Math.floor((now - latest.measuredAt.getTime()) / 1000)) : null;
      return { id: device.id, name: device.name, provider: device.provider, model: device.model, serialNumber: device.serialNumber,
        lastSeenAt: device.lastSeenAt, status: ageSeconds !== null && ageSeconds <= 300 ? "LIVE" : "STALE",
        ageSeconds, reading: latest ? {
          measuredAt: latest.measuredAt, ph: latest.ph,
          nitrogen: latest.nitrogen, nitrogenUnit: latest.nitrogenUnit,
          phosphorus: latest.phosphorus, phosphorusUnit: latest.phosphorusUnit,
          potassium: latest.potassium, potassiumUnit: latest.potassiumUnit,
          moisture: latest.moisture, moistureUnit: latest.moistureUnit,
          temperature: latest.temperature, temperatureUnit: latest.temperatureUnit,
          ec: latest.ec, ecUnit: latest.ecUnit,
          calibrationStatus: latest.calibrationStatus, measurementMethod: latest.measurementMethod,
        } : null };
    }),
  });
}
