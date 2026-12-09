import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const createSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(1000).optional().nullable(),
  dueDate: z.string().datetime().optional().nullable(),
});
const updateSchema = z.object({
  taskId: z.string().cuid(),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});

async function ownedField(farmId: string, fieldId: string, ownerId: string) {
  return prisma.field.findFirst({ where: { id: fieldId, farmId, farm: { ownerId } }, select: { id: true } });
}

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string; fieldId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId, fieldId } = await context.params;
  try {
    if (!(await ownedField(farmId, fieldId, user.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const tasks = await prisma.farmTask.findMany({ where: { fieldId }, orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }] });
    return NextResponse.json({ tasks });
  } catch (error) {
    console.error("GET farm tasks failed", error);
    return NextResponse.json({ error: "Could not load farm tasks." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string; fieldId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId, fieldId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid task details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    if (!(await ownedField(farmId, fieldId, user.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const task = await prisma.farmTask.create({ data: {
      title: parsed.data.title,
      description: parsed.data.description || null,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      fieldId,
    } });
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("POST farm task failed", error);
    return NextResponse.json({ error: "Could not save farm task." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ farmId: string; fieldId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId, fieldId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid task update.", details: parsed.error.flatten() }, { status: 400 });
  try {
    if (!(await ownedField(farmId, fieldId, user.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const result = await prisma.farmTask.updateMany({ where: { id: parsed.data.taskId, fieldId }, data: { status: parsed.data.status } });
    if (!result.count) return NextResponse.json({ error: "Task not found." }, { status: 404 });
    return NextResponse.json({ success: true, taskId: parsed.data.taskId, status: parsed.data.status });
  } catch (error) {
    console.error("PATCH farm task failed", error);
    return NextResponse.json({ error: "Could not update farm task." }, { status: 503 });
  }
}
