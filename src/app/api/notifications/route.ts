import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const [notifications, unreadCount] = await Promise.all([
      prisma.farmNotification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.farmNotification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    console.error("GET farmer notifications failed", error);
    return NextResponse.json({ error: "Could not load notifications. Apply the latest database migration." }, { status: 503 });
  }
}

const readSchema = z.object({ notificationId: z.string().cuid() });

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = readSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid notification." }, { status: 400 });
  try {
    await prisma.farmNotification.updateMany({
      where: { id: parsed.data.notificationId, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH farmer notification failed", error);
    return NextResponse.json({ error: "Could not update notification." }, { status: 503 });
  }
}
