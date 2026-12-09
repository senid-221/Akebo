import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const createSchema = z.object({
  crop: z.string().trim().min(2).max(100),
  suspectedIssue: z.string().trim().min(2).max(160),
  severity: z.enum(["LOW", "MODERATE", "HIGH"]).default("MODERATE"),
  symptoms: z.string().trim().min(5).max(2000),
  affectedArea: z.number().positive().max(100000).optional().nullable(),
  observedAt: z.string().datetime().optional(),
});

const statusSchema = z.object({
  reportId: z.string().cuid(),
  status: z.enum(["OPEN", "MONITORING", "RESOLVED"]),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  try {
    const farm = await prisma.farm.findFirst({ where: { id: farmId, ownerId: user.id }, select: { id: true } });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const reports = await prisma.diseaseReport.findMany({
      where: { farmId },
      orderBy: [{ status: "asc" }, { observedAt: "desc" }],
      take: 100,
    });
    return NextResponse.json({ reports });
  } catch (error) {
    console.error("GET farm disease reports failed", error);
    return NextResponse.json({ error: "Could not load disease reports. Apply the latest database migration." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid disease report.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const farm = await prisma.farm.findFirst({ where: { id: farmId, ownerId: user.id }, select: { id: true } });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const report = await prisma.diseaseReport.create({
      data: {
        ...parsed.data,
        observedAt: parsed.data.observedAt ? new Date(parsed.data.observedAt) : new Date(),
        farmId,
      },
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    console.error("POST farm disease report failed", error);
    return NextResponse.json({ error: "Could not save disease report." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid report status.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const existing = await prisma.diseaseReport.findFirst({
      where: { id: parsed.data.reportId, farmId, farm: { ownerId: user.id } },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: "Disease report not found." }, { status: 404 });
    const report = await prisma.diseaseReport.update({ where: { id: existing.id }, data: { status: parsed.data.status } });
    return NextResponse.json({ report });
  } catch (error) {
    console.error("PATCH farm disease report failed", error);
    return NextResponse.json({ error: "Could not update disease report." }, { status: 503 });
  }
}
