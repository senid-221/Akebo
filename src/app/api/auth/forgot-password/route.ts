import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { enforceAuthRateLimit } from "@/lib/auth-rate-limit";
import { createOpaqueToken, getAppUrl, sendAuthEmail } from "@/lib/auth-email";
import { isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().trim().email().max(254) });
const genericMessage = "If an account exists for that email, a password reset link will be sent.";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  try {
    const limit = await enforceAuthRateLimit(request, email, "password-reset");
    if (!limit.allowed) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
      const { token, tokenHash } = createOpaqueToken();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } });
      const url = `${getAppUrl(request.url)}/reset-password?token=${encodeURIComponent(token)}`;
      await sendAuthEmail({ to: user.email, subject: "Reset your AKEBO password", text: `Use this link to reset your AKEBO password (expires in 30 minutes): ${url}`, html: `<p>We received a request to reset your AKEBO password.</p><p><a href="${url}">Reset password</a></p><p>This link expires in 30 minutes. If you did not request this, you can ignore this email.</p>` });
    }
    return NextResponse.json({ message: genericMessage });
  } catch (error) {
    console.error("Password reset request failed", error);
    return NextResponse.json({ error: "Password reset email could not be sent. Please try again later." }, { status: 503 });
  }
}
