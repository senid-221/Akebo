import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  provider: z.enum(["CUSTOM_IOT", "PLANTAE", "THINGSPEAK", "OTHER"]).default("CUSTOM_IOT"),
  model: z.string().trim().max(100).optional().nullable(),
  serialNumber: z.string().trim().max(100).optional().nullable(),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId } = await context.params;
  const field = await prisma.field.findFirst({ where: { id: fieldId, OR: [{ farm: { ownerId: user.id } }, { soilInspectors: { some: { userId: user.id } } }] }, select: { id: true } });
  if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
  const devices = await prisma.soilSensorDevice.findMany({
    where: { fieldId }, orderBy: { createdAt: "desc" },
    select: { id: true, name: true, provider: true, model: true, serialNumber: true, status: true, lastSeenAt: true, createdAt: true,
      readings: { orderBy: { measuredAt: "desc" }, take: 1, select: {
        id: true, measuredAt: true, ph: true, nitrogen: true, nitrogenUnit: true,
        phosphorus: true, phosphorusUnit: true, potassium: true, potassiumUnit: true,
        moisture: true, moistureUnit: true, temperature: true, temperatureUnit: true,
        ec: true, ecUnit: true, calibrationStatus: true, measurementMethod: true,
      } } },
  });
  return NextResponse.json({ devices });
}

export async function POST(request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { fieldId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid sensor details.", details: parsed.error.flatten() }, { status: 400 });
  const field = await prisma.field.findFirst({ where: { id: fieldId, farm: { ownerId: user.id } }, select: { id: true } });
  if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
  const secret = "akb_soil_" + randomBytes(32).toString("base64url");
  const secretHash = createHash("sha256").update(secret).digest("hex");
  const device = await prisma.soilSensorDevice.create({
    data: { ...parsed.data, fieldId, secretHash },
    select: { id: true, name: true, provider: true, model: true, serialNumber: true, status: true, createdAt: true },
  });
  return NextResponse.json({
    device, ingestUrl: new URL("/api/soil-sensors/ingest", request.nextUrl.origin).toString(),
    apiToken: secret,
    instructions: "Store this token securely. It is shown only once. Send JSON readings with Authorization: Bearer <token>.",
  }, { status: 201 });
}
