import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  parameter: z.enum(["PH", "NITROGEN", "PHOSPHORUS", "POTASSIUM", "MOISTURE", "TEMPERATURE", "EC"]),
  sensorValue: z.number().finite(),
  referenceValue: z.number().finite(),
  unit: z.string().trim().min(1).max(30),
  referenceMethod: z.string().trim().min(3).max(120),
  observedAt: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(1000).optional().nullable(),
});

async function ownedDevice(fieldId: string, deviceId: string, userId: string) {
  return prisma.soilSensorDevice.findFirst({
    where: { id: deviceId, fieldId, field: { OR: [{ farm: { ownerId: userId } }, { soilInspectors: { some: { userId } } }] } },
    select: { id: true, name: true, status: true, lastSeenAt: true, field: { select: { farm: { select: { ownerId: true } } } } },
  });
}

export async function GET(_request: NextRequest, context: { params: Promise<{ fieldId: string; deviceId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId, deviceId } = await context.params;
  const device = await ownedDevice(fieldId, deviceId, user.id);
  if (!device) return NextResponse.json({ error: "Sensor device not found." }, { status: 404 });

  const [calibrations, readingCount, latestReading, firstReading, recentReadingsResult] = await Promise.all([
    prisma.soilSensorCalibration.findMany({
      where: { deviceId }, orderBy: { observedAt: "desc" }, take: 50,
      select: { id: true, parameter: true, sensorValue: true, referenceValue: true, unit: true, referenceMethod: true, observedAt: true, notes: true, createdAt: true },
    }),
    prisma.soilSensorReading.count({ where: { deviceId } }),
    prisma.soilSensorReading.findFirst({ where: { deviceId }, orderBy: { measuredAt: "desc" }, select: { measuredAt: true } }),
    prisma.soilSensorReading.findFirst({ where: { deviceId }, orderBy: { measuredAt: "asc" }, select: { measuredAt: true } }),
    prisma.soilSensorReading.findMany({
      where: { deviceId }, orderBy: { measuredAt: "desc" }, take: 30,
      select: { measuredAt: true, ph: true, moisture: true, moistureUnit: true, temperature: true, temperatureUnit: true, nitrogen: true, phosphorus: true, potassium: true, ec: true },
    }),
  ]);

  const recentReadings = recentReadingsResult;
  const lastSeenAgeSeconds = device.lastSeenAt ? Math.max(0, Math.floor((Date.now() - device.lastSeenAt.getTime()) / 1000)) : null;
  const faults: Array<{ code: string; severity: "WARNING" | "INFO"; message: string }> = [];
  if (lastSeenAgeSeconds === null) faults.push({ code: "NO_HEARTBEAT", severity: "WARNING", message: "This device has not reported a successful reading yet." });
  else if (lastSeenAgeSeconds > 15 * 60) faults.push({ code: "STALE_DATA", severity: "WARNING", message: "No recent sensor contact. Check power, mobile data, signal and device logs." });
  if (recentReadings.length >= 5) {
    const chronological = [...recentReadings].reverse();
    const numericKeys = ["ph", "moisture", "temperature", "nitrogen", "phosphorus", "potassium", "ec"] as const;
    for (const key of numericKeys) {
      const measured = chronological.filter(item => item[key] !== null);
      const lastFive = measured.slice(-5);
      if (lastFive.length === 5 && lastFive.every(item => item[key] === lastFive[0][key])) {
        const first = lastFive[0];
        const last = lastFive[4];
        if (last.measuredAt.getTime() - first.measuredAt.getTime() >= 20 * 60_000) {
          faults.push({ code: `FLATLINE_${key.toUpperCase()}`, severity: "WARNING", message: `${key.toUpperCase()} has repeated the exact same value across five or more readings over at least 20 minutes. Check the probe and wiring; stable conditions can also cause this.` });
        }
      }
    }
  }
  for (const item of recentReadings) {
    if (item.ph !== null && (item.ph < 0 || item.ph > 14)) faults.push({ code: "PH_OUT_OF_RANGE", severity: "WARNING", message: "A pH value outside the physical 0–14 scale was received." });
    if (item.moisture !== null && item.moistureUnit === "%" && (item.moisture < 0 || item.moisture > 100)) faults.push({ code: "MOISTURE_OUT_OF_RANGE", severity: "WARNING", message: "A moisture percentage outside 0–100% was received." });
    if (item.temperature !== null && item.temperatureUnit?.toLowerCase().includes("c") && (item.temperature < -50 || item.temperature > 100)) faults.push({ code: "TEMPERATURE_OUT_OF_RANGE", severity: "WARNING", message: "A temperature reading is outside the broad -50 to 100°C screening range." });
  }
  const uniqueFaults = [...new Map(faults.map(item => [item.code, item])).values()];
  const ownerId = device.field.farm.ownerId;
  const activeCodes = uniqueFaults.map(item => item.code);
  await prisma.$transaction(async tx => {
    const openAlerts = await tx.soilSensorAlert.findMany({ where: { deviceId, status: "OPEN" }, select: { id: true, code: true } });
    for (const oldAlert of openAlerts) {
      if (!activeCodes.includes(oldAlert.code)) {
        await tx.soilSensorAlert.update({ where: { id: oldAlert.id }, data: { status: "RESOLVED", resolvedAt: new Date() } });
      }
    }
    for (const fault of uniqueFaults) {
      const existing = await tx.soilSensorAlert.findUnique({ where: { deviceId_code: { deviceId, code: fault.code } } });
      if (existing?.status === "OPEN") {
        await tx.soilSensorAlert.update({ where: { id: existing.id }, data: { lastSeenAt: new Date(), occurrences: existing.lastSeenAt.getTime() < Date.now() - 5 * 60_000 ? { increment: 1 } : undefined, message: fault.message } });
      } else {
        await tx.soilSensorAlert.upsert({
          where: { deviceId_code: { deviceId, code: fault.code } },
          create: { deviceId, code: fault.code, severity: fault.severity, message: fault.message },
          update: { severity: fault.severity, message: fault.message, status: "OPEN", firstSeenAt: new Date(), lastSeenAt: new Date(), resolvedAt: null, occurrences: { increment: 1 } },
        });
        if (ownerId) await tx.farmNotification.create({
          data: { userId: ownerId, type: "SENSOR_ALERT", title: "AKEBO sensor alert", message: `${device.name}: ${fault.message}` },
        });
      }
    }
  });
  const alertHistory = await prisma.soilSensorAlert.findMany({
    where: { deviceId }, orderBy: { lastSeenAt: "desc" }, take: 30,
    select: { id: true, code: true, severity: true, message: true, status: true, occurrences: true, firstSeenAt: true, lastSeenAt: true, resolvedAt: true },
  });
  return NextResponse.json({
    device,
    diagnostics: {
      status: device.status,
      connection: lastSeenAgeSeconds !== null && lastSeenAgeSeconds <= 300 ? "RECENT" : lastSeenAgeSeconds === null ? "NEVER_CONNECTED" : "STALE",
      lastSeenAt: device.lastSeenAt,
      lastSeenAgeSeconds,
      readingCount,
      latestReadingAt: latestReading?.measuredAt ?? null,
      firstReadingAt: firstReading?.measuredAt ?? null,
      calibrationRecordCount: calibrations.length,
      calibrationEvidence: calibrations.length ? "REFERENCE_COMPARISONS_RECORDED" : "NO_REFERENCE_COMPARISON_RECORDED",
      faultCount: uniqueFaults.length,
    },
    faults: uniqueFaults,
    alertHistory,
    calibrations: calibrations.map(record => ({
      ...record,
      absoluteDifference: Math.abs(record.sensorValue - record.referenceValue),
      percentageDifference: record.referenceValue === 0 ? null : Math.abs((record.sensorValue - record.referenceValue) / record.referenceValue) * 100,
      verification: "RECORDED_NOT_INDEPENDENTLY_VERIFIED",
    })),
  });
}

export async function POST(request: NextRequest, context: { params: Promise<{ fieldId: string; deviceId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { fieldId, deviceId } = await context.params;
  const device = await ownedDevice(fieldId, deviceId, user.id);
  if (!device) return NextResponse.json({ error: "Sensor device not found." }, { status: 404 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid reference comparison.", details: parsed.error.flatten() }, { status: 400 });

  const record = await prisma.soilSensorCalibration.create({
    data: { ...parsed.data, observedAt: new Date(parsed.data.observedAt), deviceId, recordedByUserId: user.id },
    select: { id: true, parameter: true, sensorValue: true, referenceValue: true, unit: true, referenceMethod: true, observedAt: true, notes: true, createdAt: true },
  });
  return NextResponse.json({
    record,
    absoluteDifference: Math.abs(record.sensorValue - record.referenceValue),
    percentageDifference: record.referenceValue === 0 ? null : Math.abs((record.sensorValue - record.referenceValue) / record.referenceValue) * 100,
    verification: "RECORDED_NOT_INDEPENDENTLY_VERIFIED",
  }, { status: 201 });
}
