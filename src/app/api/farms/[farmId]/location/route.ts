import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const locationSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = locationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Valid GPS coordinates are required." }, { status: 400 });
  try {
    const result = await prisma.farm.updateMany({
      where: { id: farmId, ownerId: user.id },
      data: parsed.data,
    });
    if (!result.count) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
    return NextResponse.json({ farmId, ...parsed.data, saved: true });
  } catch (error) {
    console.error("PATCH farm location failed", error);
    return NextResponse.json({ error: "Could not save farm GPS coordinates." }, { status: 503 });
  }
}
