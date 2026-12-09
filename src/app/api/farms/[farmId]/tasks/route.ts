import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  fieldId: z.string().cuid(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  dueDate: z.string().datetime().optional().nullable(),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  try {
    const farm = await prisma.farm.findFirst({ where: { id: farmId, ownerId: user.id }, select: { id: true } });
    if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    const tasks = await prisma.farmTask.findMany({ where: { field: { farmId } }, include: { field: { select: { id: true, name: true } } }, orderBy: [{ status: "asc" }, { dueDate: "asc" }] });
    return NextResponse.json({ tasks });
  } catch (error) {
    console.error("GET farm tasks failed", error);
    return NextResponse.json({ error: "Could not load farm tasks." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid task details.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const field = await prisma.field.findFirst({ where: { id: parsed.data.fieldId, farmId, farm: { ownerId: user.id } }, select: { id: true } });
    if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const task = await prisma.farmTask.create({ data: { ...parsed.data, dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null, fieldId: field.id } });
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("POST farm task failed", error);
    return NextResponse.json({ error: "Could not save farm task." }, { status: 503 });
  }
}

const updateSchema = z.object({
  taskId: z.string().cuid(),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});

export async function PATCH(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid task update.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const task = await prisma.farmTask.findFirst({
      where: { id: parsed.data.taskId, field: { farmId, farm: { ownerId: user.id } } },
      select: { id: true },
    });
    if (!task) return NextResponse.json({ error: "Task not found." }, { status: 404 });
    const updated = await prisma.farmTask.update({ where: { id: task.id }, data: { status: parsed.data.status } });
    return NextResponse.json({ task: updated });
  } catch (error) {
    console.error("PATCH farm task failed", error);
    return NextResponse.json({ error: "Could not update farm task." }, { status: 503 });
  }
}
