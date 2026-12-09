import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";

export const runtime = "nodejs";

const taskSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  offsetDays: z.number().int().min(-365).max(730),
});
const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  crop: z.string().trim().max(100).optional().nullable(),
  tasks: z.array(taskSchema).min(1).max(40),
});

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const templates = await prisma.farmSeasonTemplate.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } });
    return NextResponse.json({ templates });
  } catch (error) {
    console.error("GET season templates failed", error);
    return NextResponse.json({ error: "Could not load season templates." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid season template.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const template = await prisma.farmSeasonTemplate.create({ data: {
      name: parsed.data.name,
      crop: parsed.data.crop || null,
      tasks: parsed.data.tasks,
      userId: user.id,
    } });
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    console.error("POST season template failed", error);
    return NextResponse.json({ error: "Could not save season template." }, { status: 503 });
  }
}
