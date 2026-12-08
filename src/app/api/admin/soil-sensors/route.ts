import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAKEBOAdmin } from "@/lib/admin-auth";
import { isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getAKEBOAdmin();
  if (!admin) return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  try {
    const [devices, totalReadings] = await Promise.all([
      prisma.soilSensorDevice.findMany({
        orderBy: [{ lastSeenAt: "desc" }, { createdAt: "desc" }],
        take: 500,
        select: {
          id: true, name: true, provider: true, model: true, serialNumber: true,
          status: true, lastSeenAt: true, createdAt: true,
          field: {
            select: {
              id: true, name: true,
              farm: { select: { id: true, name: true, district: true, owner: { select: { id: true, name: true, email: true } } } },
            },
          },
          readings: {
            orderBy: { measuredAt: "desc" },
            take: 1,
            select: {
              id: true, measuredAt: true, ph: true, nitrogen: true, nitrogenUnit: true,
              phosphorus: true, phosphorusUnit: true, potassium: true, potassiumUnit: true,
              moisture: true, moistureUnit: true, temperature: true, temperatureUnit: true,
              ec: true, ecUnit: true, calibrationStatus: true, measurementMethod: true,
            },
          },
          _count: { select: { readings: true } },
        },
      }),
      prisma.soilSensorReading.count(),
    ]);

    const now = Date.now();
    const summary = {
      devices: devices.length,
      active: devices.filter(device => device.status === "ACTIVE").length,
      live: devices.filter(device => device.lastSeenAt && now - device.lastSeenAt.getTime() <= 5 * 60 * 1000).length,
      readings: totalReadings,
    };
    return NextResponse.json({ devices, summary });
  } catch (error) {
    console.error("Admin soil sensor list failed", error);
    return NextResponse.json({ error: "Could not load registered soil sensors." }, { status: 503 });
  }
}

const updateSchema = z.object({
  deviceId: z.string().cuid(),
  status: z.enum(["ACTIVE", "DISABLED"]),
});

export async function PATCH(request: NextRequest) {
  const admin = await getAKEBOAdmin();
  if (!admin) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid device update.", details: parsed.error.flatten() }, { status: 400 });

  try {
    const existing = await prisma.soilSensorDevice.findUnique({ where: { id: parsed.data.deviceId }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Sensor device not found." }, { status: 404 });
    const device = await prisma.soilSensorDevice.update({
      where: { id: parsed.data.deviceId },
      data: { status: parsed.data.status },
      select: { id: true, name: true, status: true, updatedAt: true },
    });
    return NextResponse.json({ device });
  } catch (error) {
    console.error("Admin soil sensor update failed", error);
    return NextResponse.json({ error: "Could not update sensor status." }, { status: 503 });
  }
}
