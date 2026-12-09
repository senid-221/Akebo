import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const nonNegativeReading = z.number().finite().min(0).max(1_000_000).optional().nullable();
const moistureReading = z.number().finite().min(0).max(100).optional().nullable();
const temperatureReading = z.number().finite().min(-80).max(100).optional().nullable();
const schema = z.object({
  measuredAt: z.string().datetime({ offset: true }).optional(),
  ph: z.number().finite().min(0).max(14).optional().nullable(),
  nitrogen: nonNegativeReading, nitrogenUnit: z.string().trim().min(1).max(30).optional().nullable(),
  phosphorus: nonNegativeReading, phosphorusUnit: z.string().trim().min(1).max(30).optional().nullable(),
  potassium: nonNegativeReading, potassiumUnit: z.string().trim().min(1).max(30).optional().nullable(),
  moisture: moistureReading, moistureUnit: z.string().trim().min(1).max(30).optional().nullable(),
  temperature: temperatureReading, temperatureUnit: z.string().trim().min(1).max(30).optional().nullable(),
  ec: nonNegativeReading, ecUnit: z.string().trim().min(1).max(30).optional().nullable(),
  calibrationStatus: z.string().trim().max(60).optional().nullable(),
  measurementMethod: z.string().trim().max(120).optional().nullable(),
}).superRefine((value, ctx) => {
  for (const key of ["nitrogen", "phosphorus", "potassium"] as const) {
    if (value[key] !== undefined && value[key] !== null && !value[key + "Unit" as "nitrogenUnit" | "phosphorusUnit" | "potassiumUnit"]) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key + "Unit"], message: "A unit is required for each N/P/K reading." });
    }
  }
});

export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token || token.length > 200) return NextResponse.json({ error: "A valid device bearer token is required." }, { status: 401 });
  const secretHash = createHash("sha256").update(token).digest("hex");
  const device = await prisma.soilSensorDevice.findUnique({ where: { secretHash }, select: { id: true, status: true } });
  if (!device || device.status !== "ACTIVE") return NextResponse.json({ error: "Unknown or inactive sensor device." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid sensor reading.", details: parsed.error.flatten() }, { status: 400 });
  const value = parsed.data;
  const hasMeasurement = [value.ph, value.nitrogen, value.phosphorus, value.potassium, value.moisture, value.temperature, value.ec].some(item => item !== undefined && item !== null);
  if (!hasMeasurement) return NextResponse.json({ error: "At least one measurement is required." }, { status: 400 });
  const measuredAt = value.measuredAt ? new Date(value.measuredAt) : new Date();
  if (measuredAt.getTime() > Date.now() + 5 * 60 * 1000) {
    return NextResponse.json({ error: "Measurement timestamp cannot be more than 5 minutes in the future." }, { status: 400 });
  }
  const reading = await prisma.$transaction(async tx => {
    const saved = await tx.soilSensorReading.create({ data: {
      deviceId: device.id, measuredAt,
      ph: value.ph ?? null, nitrogen: value.nitrogen ?? null, nitrogenUnit: value.nitrogenUnit ?? null,
      phosphorus: value.phosphorus ?? null, phosphorusUnit: value.phosphorusUnit ?? null,
      potassium: value.potassium ?? null, potassiumUnit: value.potassiumUnit ?? null,
      moisture: value.moisture ?? null, moistureUnit: value.moistureUnit ?? null,
      temperature: value.temperature ?? null, temperatureUnit: value.temperatureUnit ?? null,
      ec: value.ec ?? null, ecUnit: value.ecUnit ?? null,
      calibrationStatus: value.calibrationStatus ?? null, measurementMethod: value.measurementMethod ?? null,
      rawPayload: JSON.parse(JSON.stringify(value)),
    } });
    await tx.soilSensorDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });
    return saved;
  });
  return NextResponse.json({ accepted: true, readingId: reading.id, measuredAt: reading.measuredAt }, { status: 201 });
}
