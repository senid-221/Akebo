import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

async function ownedField(fieldId: string, ownerId: string) {
  return prisma.field.findFirst({ where: { id: fieldId, farm: { ownerId } }, select: { id: true } });
}

export async function GET(_request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId } = await context.params;
  if (!(await ownedField(fieldId, user.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
  const assignments = await prisma.soilFieldInspector.findMany({
    where: { fieldId }, orderBy: { createdAt: "desc" },
    select: { id: true, createdAt: true, user: { select: { id: true, name: true, email: true } } },
  });
  return NextResponse.json({ inspectors: assignments.map(item => ({ id: item.id, createdAt: item.createdAt, user: item.user })) });
}

const assignSchema = z.object({ email: z.string().trim().email().max(254) });

export async function POST(request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const owner = await getAuthenticatedUser();
  if (!owner) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId } = await context.params;
  if (!(await ownedField(fieldId, owner.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = assignSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid registered user email." }, { status: 400 });
  const target = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() }, select: { id: true, name: true, email: true, emailVerifiedAt: true } });
  if (!target) return NextResponse.json({ error: "No AKEBO account exists for this email. Ask the user to register first." }, { status: 404 });
  if (!target.emailVerifiedAt) return NextResponse.json({ error: "This account has not verified its email yet. Ask the user to verify their email before assigning inspection access." }, { status: 400 });
  if (target.id === owner.id) return NextResponse.json({ error: "You already manage this field as its owner." }, { status: 400 });
  const assignment = await prisma.soilFieldInspector.upsert({
    where: { fieldId_userId: { fieldId, userId: target.id } },
    create: { fieldId, userId: target.id, assignedByUserId: owner.id },
    update: { assignedByUserId: owner.id },
    select: { id: true, createdAt: true },
  });
  return NextResponse.json({ assignment, user: { id: target.id, name: target.name, email: target.email } }, { status: 201 });
}

const removeSchema = z.object({ userId: z.string().cuid() });

export async function DELETE(request: NextRequest, context: { params: Promise<{ fieldId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const owner = await getAuthenticatedUser();
  if (!owner) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { fieldId } = await context.params;
  if (!(await ownedField(fieldId, owner.id))) return NextResponse.json({ error: "Field not found." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = removeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid inspector user." }, { status: 400 });
  await prisma.soilFieldInspector.deleteMany({ where: { fieldId, userId: parsed.data.userId } });
  return NextResponse.json({ removed: true });
}
