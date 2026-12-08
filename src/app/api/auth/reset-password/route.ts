import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, isSameOriginRequest } from "@/lib/auth";
import { enforceAuthRateLimit } from "@/lib/auth-rate-limit";

export const runtime = "nodejs";
const schema = z.object({ token: z.string().min(20).max(200), password: z.string().min(10).max(128) });

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Use a valid reset link and a password of at least 10 characters." }, { status: 400 });
  try {
    const limit = await enforceAuthRateLimit(request, parsed.data.token, "password-reset-complete");
    if (!limit.allowed) return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
    const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.expiresAt <= new Date()) {
      if (record) await prisma.passwordResetToken.delete({ where: { id: record.id } }).catch(() => undefined);
      return NextResponse.json({ error: "Reset link is invalid or expired. Request another link." }, { status: 400 });
    }
    const passwordHash = await hashPassword(parsed.data.password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
      prisma.session.deleteMany({ where: { userId: record.userId } }),
    ]);
    return NextResponse.json({ message: "Password reset successful. Please sign in with your new password." });
  } catch (error) {
    console.error("Password reset completion failed", error);
    return NextResponse.json({ error: "Could not reset password. Please try again." }, { status: 503 });
  }
}
