import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createUserSession, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const token = typeof body === "object" && body !== null && "token" in body && typeof body.token === "string" ? body.token : "";
  if (token.length < 20 || token.length > 200) return NextResponse.json({ error: "Verification link is invalid or expired." }, { status: 400 });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  try {
    const record = await prisma.emailVerificationToken.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!record || record.expiresAt <= new Date()) {
      if (record) await prisma.emailVerificationToken.delete({ where: { id: record.id } }).catch(() => undefined);
      return NextResponse.json({ error: "Verification link is invalid or expired. Request a new one." }, { status: 400 });
    }
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } }),
      prisma.emailVerificationToken.deleteMany({ where: { userId: record.userId } }),
    ]);
    await createUserSession(record.userId);
    return NextResponse.json({ message: "Email verified.", user: { id: record.user.id, name: record.user.name, email: record.user.email } });
  } catch (error) {
    console.error("Email verification failed", error);
    return NextResponse.json({ error: "Could not verify email. Please try again." }, { status: 503 });
  }
}
