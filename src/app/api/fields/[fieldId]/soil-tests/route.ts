import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

const optionalValue = z.number().finite().min(0).max(1000000).optional().nullable();
const schema = z.object({
  testDate: z.string().date(),
  sourceType: z.enum(["LAB_MEASURED", "FARMER_ENTERED", "ESTIMATED"]),
  labName: z.string().trim().max(160).optional().nullable(),
  sampleId: z.string().trim().max(100).optional().nullable(),
  ph: z.number().finite().min(0).max(14).optional().nullable(),
  nitrogen: optionalValue, nitrogenUnit: z.string().trim().max(30).optional().nullable(),
  phosphorus: optionalValue, phosphorusUnit: z.string().trim().max(30).optional().nullable(),
  potassium: optionalValue, potassiumUnit: z.string().trim().max(30).optional().nullable(),
  organicMatter: z.number().finite().min(0).max(100).optional().nullable(),
  organicMatterUnit: z.string().trim().max(30).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
}).superRefine((value, ctx) => {
  for (const key of ["nitrogen", "phosphorus", "potassium"] as const) {
    if (value[key] !== null && value[key] !== undefined && !value[key + "Unit" as "nitrogenUnit" | "phosphorusUnit" | "potassiumUnit"]) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key + "Unit"], message: "Choose a unit for this measurement." });
    }
  }
});

async function canInspectField(fieldId: string, userId: string) {
  return prisma.field.findFirst({
    where: { id: fieldId, OR: [{ farm: { ownerId: userId } }, { soilInspectors: { some: { userId } } }] },
    select: { id: true },
  });
}

export async function GET(_request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId } = await context.params;
  try {
    if (!(await canInspectField(fieldId, user.id))) return NextResponse.json({ error: "Field not found or access not assigned." }, { status: 404 });
    const records = await prisma.soilTestRecord.findMany({ where: { fieldId }, orderBy: { testDate: "desc" }, include: { recordedByUser: { select: { name: true } } } });
    return NextResponse.json({ records });
  } catch (error) {
    console.error("GET soil tests failed", error);
    return NextResponse.json({ error: "Could not load soil test records. Confirm the database migration has been applied." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid soil test details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    if (!(await canInspectField(fieldId, user.id))) return NextResponse.json({ error: "Field not found or access not assigned." }, { status: 404 });
    const record = await prisma.soilTestRecord.create({
      data: {
        ...parsed.data, field: { connect: { id: fieldId } },
        testDate: new Date(parsed.data.testDate + "T12:00:00.000Z"),
        labName: parsed.data.labName || null, sampleId: parsed.data.sampleId || null,
        notes: parsed.data.notes || null, recordedByUser: { connect: { id: user.id } },
      },
      include: { recordedByUser: { select: { name: true } } },
    });
    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    console.error("POST soil test failed", error);
    return NextResponse.json({ error: "Could not save soil test. Confirm the database migration has been applied." }, { status: 503 });
  }
}
