import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const applySchema = z.object({
  farmId: z.string().cuid(),
  fieldId: z.string().cuid(),
  anchorDate: z.string().datetime(),
});
const storedTaskSchema = z.array(z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(500).nullable().optional(),
  offsetDays: z.number().int().min(-365).max(730),
})).min(1).max(40);

export async function POST(request: NextRequest, context: { params: Promise<{ templateId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { templateId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = applySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid target field or anchor date.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const [template, field] = await Promise.all([
      prisma.farmSeasonTemplate.findFirst({ where: { id: templateId, userId: user.id } }),
      prisma.field.findFirst({ where: { id: parsed.data.fieldId, farmId: parsed.data.farmId, farm: { ownerId: user.id } }, select: { id: true } }),
    ]);
    if (!template) return NextResponse.json({ error: "Season template not found." }, { status: 404 });
    if (!field) return NextResponse.json({ error: "Field not found." }, { status: 404 });
    const tasks = storedTaskSchema.safeParse(template.tasks);
    if (!tasks.success) return NextResponse.json({ error: "This saved template has invalid task data." }, { status: 409 });
    const anchor = new Date(parsed.data.anchorDate);
    const created = await prisma.$transaction(tasks.data.map(task => {
      const dueDate = new Date(anchor);
      dueDate.setUTCDate(dueDate.getUTCDate() + task.offsetDays);
      return prisma.farmTask.create({ data: { title: task.title, description: task.description || null, dueDate, fieldId: field.id } });
    }));
    return NextResponse.json({ createdCount: created.length, tasks: created }, { status: 201 });
  } catch (error) {
    console.error("Apply season template failed", error);
    return NextResponse.json({ error: "Could not apply season template." }, { status: 503 });
  }
}
